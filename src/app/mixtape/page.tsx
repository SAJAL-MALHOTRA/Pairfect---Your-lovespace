"use client";

import React, { useEffect, useState, useCallback, useMemo, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/components/providers/auth-provider";
import { createClient } from "@/lib/supabase/client";
import Navigation from "@/components/navigation";
import { CoupleBeansMascot } from "@/components/couple-mascot";
import { PairfectLogo } from "@/components/ui/pairfect-logo";
import { PikaIcon } from "@pikaicons/react";
import {
  ArrowLeftDuoStrokeIcon,
  ArrowRightDuoStrokeIcon,
  BookmarkDuoStrokeIcon,
  CheckTickCircleDuoStrokeIcon,
  CopyDuoStrokeIcon,
  MultipleCrossCancelDuoStrokeIcon,
  MusicBeamNoteDuoStrokeIcon,
  PlusDuoStrokeIcon,
  RefreshDuoStrokeIcon,
  SparkleAi01DuoStrokeIcon,
} from "@pikaicons/core-free";
import { UnpairedPrompt } from "@/components/unpaired-prompt";
import { CASSETTE_PATTERNS, CassettePatternConfig } from "@/components/mixtape/cassette-patterns";
import { CassetteShell } from "@/components/mixtape/cassette-shell";
import { CassetteJewelCase, CassetteSongItem } from "@/components/mixtape/cassette-jewel-case";
import { NotebookNoteCard } from "@/components/mixtape/notebook-note-card";
import { RetroAudioPlayer, MixtapePlayerTrack, extractYouTubeId } from "@/components/mixtape/retro-audio-player";
import {
  Play,
  Pause,
  Plus,
  Trash2,
  ArrowLeft,
  ArrowRight,
  Check,
  Share2,
  Copy,
  Sparkles,
  Music,
  Loader2,
  ExternalLink,
  FolderHeart,
  RotateCcw,
  Heart,
  Disc,
  X,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

interface SavedMixtape {
  id: string;
  pair_id?: string;
  title: string;
  cover_theme: string;
  created_by: string | null;
  created_at: string;
  songs?: MixtapeSongRow[];
}

interface MixtapeSongRow {
  id?: string;
  mixtape_id?: string;
  title: string;
  artist?: string | null;
  youtube_url?: string | null;
  position: number;
  story?: string | null;
  created_at?: string;
}

interface DraftTrack {
  title: string;
  artist: string;
  youtube_url: string;
  thumbnail_url?: string;
  duration?: string;
}

function MixtapeContent() {
  const { user, pair, partner, loading: authLoading } = useAuth();
  const supabase = createClient();
  const searchParams = useSearchParams();
  const router = useRouter();

  // Mode: "wizard" (creating/editing) vs "collection" vs "player" (listening to a tape)
  const [currentStep, setCurrentStep] = useState<1 | 2 | 3 | 4>(1);
  const [showCollection, setShowCollection] = useState(false);
  const [savedTapes, setSavedTapes] = useState<SavedMixtape[]>([]);
  const [loadingTapes, setLoadingTapes] = useState(false);

  // Wizard state
  const [selectedPatternId, setSelectedPatternId] = useState<string>("clover");
  const [tapeTitle, setTapeTitle] = useState<string>("Late Night Drives");
  const [recipientName, setRecipientName] = useState<string>("");
  const [draftTracks, setDraftTracks] = useState<DraftTrack[]>([]);
  const [noteContent, setNoteContent] = useState<string>("Made with all my love, just for you.");

  // Track input state
  const [youtubeInput, setYoutubeInput] = useState("");
  const [fetchingMeta, setFetchingMeta] = useState(false);
  const [manualTitle, setManualTitle] = useState("");
  const [manualArtist, setManualArtist] = useState("");

  // Playback state
  const [activeSongIndex, setActiveSongIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);

  // Active / Loaded mixtape in player mode
  const [activeMixtape, setActiveMixtape] = useState<SavedMixtape | null>(null);
  const [savingMixtape, setSavingMixtape] = useState(false);
  const [copyToast, setCopyToast] = useState(false);
  const [showFullNoteModal, setShowFullNoteModal] = useState(false);

  // Hide global navigation on the dedicated mixtape studio
  useEffect(() => {
    window.dispatchEvent(new CustomEvent("navigation-hide"));
    return () => {
      window.dispatchEvent(new CustomEvent("navigation-show"));
    };
  }, []);

  // Set default recipient to Title-Cased partner name
  useEffect(() => {
    if (partner?.display_name && !recipientName) {
      const formatted = partner.display_name
        .trim()
        .toLowerCase()
        .replace(/\b\w/g, (c) => c.toUpperCase());
      setRecipientName(formatted);
    }
  }, [partner, recipientName]);

  // Fetch couple's saved mixtapes
  const fetchMixtapes = useCallback(async () => {
    if (!pair) return;
    setLoadingTapes(true);
    try {
      const { data: tapes } = await supabase
        .from("mixtapes")
        .select("id, title, cover_theme, created_by, created_at, pair_id")
        .eq("pair_id", pair.id)
        .order("created_at", { ascending: false });

      if (tapes && tapes.length > 0) {
        const tapeIds = tapes.map((t: any) => t.id);
        const { data: songsData } = await supabase
          .from("mixtape_songs")
          .select("*")
          .in("mixtape_id", tapeIds)
          .order("position", { ascending: true });

        const enriched = tapes.map((t: any) => ({
          ...t,
          songs: songsData?.filter((s: any) => s.mixtape_id === t.id) || [],
        }));
        setSavedTapes(enriched);
      } else {
        setSavedTapes([]);
      }
    } catch (e) {
      console.error("Failed to fetch mixtapes:", e);
    } finally {
      setLoadingTapes(false);
    }
  }, [pair, supabase]);

  useEffect(() => {
    if (pair && !authLoading) {
      fetchMixtapes();
    }
  }, [pair, authLoading, fetchMixtapes]);

  // Handle direct share URL `?id=...`
  const sharedId = searchParams.get("id");
  useEffect(() => {
    if (!sharedId) return;

    async function loadSharedTape() {
      try {
        const { data: tape } = await supabase
          .from("mixtapes")
          .select("id, title, cover_theme, created_by, created_at, pair_id")
          .eq("id", sharedId)
          .single();

        if (tape) {
          const { data: songs } = await supabase
            .from("mixtape_songs")
            .select("*")
            .eq("mixtape_id", tape.id)
            .order("position", { ascending: true });

          const fullTape: SavedMixtape = { ...tape, songs: songs || [] };
          setActiveMixtape(fullTape);

          // Parse metadata
          try {
            const parsed = JSON.parse(tape.cover_theme);
            if (parsed.patternId) setSelectedPatternId(parsed.patternId);
            if (parsed.note) setNoteContent(parsed.note);
            if (parsed.recipientName) setRecipientName(parsed.recipientName);
          } catch {
            // fallback
          }
          setTapeTitle(tape.title);
          setDraftTracks(
            (songs || []).map((s: any) => ({
              title: s.title,
              artist: (s.artist || "").toLowerCase() === "unknown artist" ? "" : (s.artist || ""),
              youtube_url: s.youtube_url || "",
              thumbnail_url: s.story || "",
            }))
          );
          setCurrentStep(4);
        }
      } catch (err) {
        console.error("Failed to load shared mixtape:", err);
      }
    }

    loadSharedTape();
  }, [sharedId, supabase]);

  // YouTube Link metadata auto-fetcher
  const handleFetchYoutubeMeta = async () => {
    if (!youtubeInput.trim()) return;
    setFetchingMeta(true);
    try {
      const res = await fetch(`/api/youtube/meta?url=${encodeURIComponent(youtubeInput.trim())}`);
      const data = await res.json();
      if (data.title) {
        setManualTitle(data.title);
      }
      if (data.artist) {
        setManualArtist(data.artist);
      }
    } catch (e) {
      console.error("Meta fetch error:", e);
    } finally {
      setFetchingMeta(false);
    }
  };

  const handleAddTrack = () => {
    if (!manualTitle.trim() && !youtubeInput.trim()) return;
    if (draftTracks.length >= 4) return;

    const videoId = extractYouTubeId(youtubeInput.trim());
    const thumb = videoId ? `https://img.youtube.com/vi/${videoId}/hqdefault.jpg` : "";

    const newTrack: DraftTrack = {
      title: manualTitle.trim() || "Untitled Track",
      artist: manualArtist.trim().toLowerCase() === "unknown artist" ? "" : manualArtist.trim(),
      youtube_url: youtubeInput.trim(),
      thumbnail_url: thumb,
    };

    setDraftTracks((prev) => [...prev, newTrack]);
    setYoutubeInput("");
    setManualTitle("");
    setManualArtist("");
  };

  const handleRemoveTrack = (index: number) => {
    setDraftTracks((prev) => prev.filter((_, i) => i !== index));
  };

  // Save Mixtape to Supabase
  const handleSaveAndShare = async () => {
    if (!user) {
      setCurrentStep(4);
      return;
    }
    setSavingMixtape(true);

    try {
      const themePayload = JSON.stringify({
        patternId: selectedPatternId,
        note: noteContent,
        recipientName: recipientName,
      });

      let tapeId = activeMixtape?.id;

      if (!tapeId) {
        const { data: newTape, error: tapeErr } = await supabase
          .from("mixtapes")
          .insert({
            pair_id: pair?.id || null,
            title: tapeTitle.trim() || "My Mixtape",
            cover_theme: themePayload,
            created_by: user.id,
          })
          .select("id, title, cover_theme, created_by, created_at, pair_id")
          .single();

        if (tapeErr || !newTape) throw tapeErr;
        tapeId = newTape.id;
        setActiveMixtape(newTape);
      } else {
        await supabase
          .from("mixtapes")
          .update({
            title: tapeTitle.trim() || "My Mixtape",
            cover_theme: themePayload,
          })
          .eq("id", tapeId);
      }

      // Re-insert songs
      await supabase.from("mixtape_songs").delete().eq("mixtape_id", tapeId);

      const songRows = draftTracks.map((tr, idx) => ({
        mixtape_id: tapeId,
        title: tr.title,
        artist: tr.artist || null,
        youtube_url: tr.youtube_url || null,
        position: idx,
        story: tr.thumbnail_url || null,
        added_by: user.id,
      }));

      if (songRows.length > 0) {
        await supabase.from("mixtape_songs").insert(songRows);
      }

      // Update URL query param quietly
      router.replace(`/mixtape?id=${tapeId}`);
      setCurrentStep(4);
      fetchMixtapes();
    } catch (err) {
      console.error("Save mixtape error:", err);
    } finally {
      setSavingMixtape(false);
    }
  };

  const handleCopyLink = () => {
    const tapeId = activeMixtape?.id || sharedId;
    const url = tapeId
      ? `${window.location.origin}/mixtape?id=${tapeId}`
      : window.location.href;

    navigator.clipboard.writeText(url);
    setCopyToast(true);
    setTimeout(() => setCopyToast(false), 2500);
  };

  const handleOpenSavedTape = (tape: SavedMixtape) => {
    setActiveMixtape(tape);
    setTapeTitle(tape.title);
    try {
      const parsed = JSON.parse(tape.cover_theme);
      if (parsed.patternId) setSelectedPatternId(parsed.patternId);
      if (parsed.note) setNoteContent(parsed.note);
      if (parsed.recipientName) setRecipientName(parsed.recipientName);
    } catch {
      // ignore
    }

    setDraftTracks(
      (tape.songs || []).map((s) => ({
        title: s.title,
        artist: (s.artist || "").toLowerCase() === "unknown artist" ? "" : (s.artist || ""),
        youtube_url: s.youtube_url || "",
        thumbnail_url: s.story || "",
      }))
    );
    setShowCollection(false);
    setCurrentStep(4);
  };

  const handleCreateNew = () => {
    setActiveMixtape(null);
    setDraftTracks([]);
    setTapeTitle("Late Night Drives");
    setNoteContent("Made with all my love, just for you.");
    setSelectedPatternId("clover");
    setCurrentStep(1);
    setShowCollection(false);
    router.replace("/mixtape");
  };

  const selectedPattern = useMemo(() => {
    return (
      CASSETTE_PATTERNS.find((p) => p.id === selectedPatternId) ||
      CASSETTE_PATTERNS[0]
    );
  }, [selectedPatternId]);

  const playerTracks: MixtapePlayerTrack[] = useMemo(() => {
    return draftTracks.map((t, idx) => ({
      id: `track-${idx}`,
      title: t.title,
      artist: t.artist,
      youtube_url: t.youtube_url,
      thumbnail_url: t.thumbnail_url,
    }));
  }, [draftTracks]);

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[#24141E] pb-36 sm:pb-40">
      {/* Warm Frosted Sanctuary Header (Zero harsh neobrutalist black borders) */}
      <header className="sticky top-0 z-30 backdrop-blur-md bg-white/90 border-b border-[#F5CAD6]/80 px-4 py-3 sm:px-8">
        <div className="max-w-5xl mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              href="/dashboard"
              className="w-9 h-9 rounded-full bg-[#FFF4F7] border border-[#F5CAD6] hover:border-[#E8527D]/60 text-[#573846] hover:text-[#24141E] flex items-center justify-center transition-colors shrink-0"
              title="Back to Dashboard"
              aria-label="Back to Dashboard"
            >
              <PikaIcon icon={ArrowLeftDuoStrokeIcon} size={16} />
            </Link>

            <Link href="/dashboard" className="group inline-flex items-center gap-2.5 min-w-0">
              <PairfectLogo size="sm" />
              <span className="hidden sm:inline-block h-4 w-px bg-[#F5CAD6]" />
              <span className="hidden sm:inline text-xs font-semibold text-[#6E495B] tracking-tight truncate">
                Mixtape Studio
              </span>
            </Link>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowCollection(!showCollection)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white hover:bg-[#FFF4F7] text-xs font-semibold text-[#24141E] border border-[#F5CAD6] hover:border-[#E8527D]/60 transition-colors shadow-2xs cursor-pointer"
            >
              <PikaIcon icon={BookmarkDuoStrokeIcon} size={14} className="text-[#E8527D]" />
              <span>Our Tapes ({savedTapes.length})</span>
            </button>

            {currentStep === 4 && (
              <button
                type="button"
                onClick={handleCreateNew}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-gradient-to-b from-[#EC5884] to-[#D43B68] text-white text-xs font-semibold shadow-xs transition-transform active:scale-95 cursor-pointer"
              >
                <PikaIcon icon={PlusDuoStrokeIcon} size={14} />
                <span>New tape</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Mixtape Collection Drawer */}
      <AnimatePresence>
        {showCollection && (
          <motion.div
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
            className="max-w-5xl mx-auto px-4 sm:px-8 mt-4"
          >
            <div className="bg-white rounded-[24px] border border-[#F5CAD6] shadow-[0_18px_40px_-16px_rgba(180,62,99,0.2)] p-5">
              <div className="flex items-center justify-between mb-4 pb-3 border-b border-[#F5CAD6]/70">
                <div className="flex items-center gap-2">
                  <PikaIcon icon={MusicBeamNoteDuoStrokeIcon} size={17} className="text-[#E8527D]" />
                  <h2 className="font-heading font-bold text-[#24141E] text-base">
                    Saved Mixtapes
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setShowCollection(false)}
                  className="text-xs font-semibold text-[#6E495B] hover:text-[#24141E] cursor-pointer"
                >
                  Close
                </button>
              </div>

              {loadingTapes ? (
                <div className="py-8 flex justify-center items-center gap-2 text-[#6E495B] text-sm">
                  <Loader2 className="w-4 h-4 animate-spin text-[#E8527D]" /> Loading your collection...
                </div>
              ) : savedTapes.length === 0 ? (
                <div className="text-center py-8 text-[#6E495B] text-sm">
                  No mixtapes saved yet. Create your first one below.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                  {savedTapes.map((tape) => (
                    <button
                      type="button"
                      key={tape.id}
                      onClick={() => handleOpenSavedTape(tape)}
                      className="group text-left p-3.5 rounded-2xl bg-[#FFF9FB] border border-[#F5CAD6] hover:border-[#E8527D] hover:bg-white transition-all cursor-pointer flex flex-col justify-between gap-1.5"
                    >
                      <div className="flex items-center gap-2">
                        <PikaIcon icon={MusicBeamNoteDuoStrokeIcon} size={15} className="text-[#E8527D] shrink-0" />
                        <h4 className="font-heading font-bold text-sm text-[#24141E] truncate">
                          {tape.title}
                        </h4>
                      </div>
                      <p className="text-xs text-[#6E495B] tabular-nums">
                        {tape.songs?.length || 0} songs ·{" "}
                        {new Date(tape.created_at).toLocaleDateString()}
                      </p>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Content Area */}
      <main className="max-w-5xl mx-auto px-4 sm:px-8 pt-6 sm:pt-8">
        {/* Clean Roobert Stepper */}
        <div className="flex items-center justify-center mb-7">
          <div className="inline-flex items-center gap-1 p-1 rounded-full bg-white border border-[#F5CAD6] shadow-2xs max-w-full overflow-x-auto">
            {[
              { num: 1, label: "1. Style" },
              { num: 2, label: "2. Tracklist" },
              { num: 3, label: "3. Note" },
              { num: 4, label: "4. Case" },
            ].map((step) => {
              const isPassed = currentStep > step.num;
              const isActive = currentStep === step.num;

              return (
                <button
                  type="button"
                  key={step.num}
                  onClick={() => {
                    if (step.num <= currentStep || activeMixtape) {
                      setCurrentStep(step.num as 1 | 2 | 3 | 4);
                    }
                  }}
                  className={`flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                    isActive
                      ? "bg-[#E8527D] text-white shadow-xs"
                      : isPassed
                      ? "bg-[#FFEBF0] text-[#C93563] hover:bg-[#FFE0E9]"
                      : "text-[#6E495B] hover:text-[#24141E]"
                  }`}
                >
                  {isPassed && (
                    <PikaIcon icon={CheckTickCircleDuoStrokeIcon} size={13} className="text-[#E8527D]" />
                  )}
                  <span>{step.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Clean Roobert Step Heading (Zero harsh pixel font) */}
        <div className="text-center mb-7 space-y-1.5">
          <div className="flex items-center justify-center gap-2.5">
            <CoupleBeansMascot className="w-12 h-9 mx-0 shrink-0 hidden sm:flex" interactive={false} />
            <motion.h2
              key={currentStep}
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              className="font-heading font-bold text-2xl sm:text-3xl tracking-[-0.03em] text-[#24141E]"
            >
              {currentStep === 1 && "Design your cassette"}
              {currentStep === 2 && "Build your tracklist"}
              {currentStep === 3 && "Write a liner note"}
              {currentStep === 4 && "Your mixtape is ready"}
            </motion.h2>
          </div>
          <p className="text-xs sm:text-sm text-[#573846]">
            {currentStep === 1 && "Choose a vintage shell pattern and label it for your favorite person."}
            {currentStep === 2 && "Paste YouTube links to add up to 4 songs to Side A & Side B."}
            {currentStep === 3 && "Tuck a handwritten-style liner note inside the jewel case."}
            {currentStep === 4 && "Listen together or copy the link to gift your finished tape."}
          </p>
        </div>

        {/* ── STEP 1: DESIGN YOUR CASSETTE ── */}
        {currentStep === 1 && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, ease: [0.23, 1, 0.32, 1] }}
            className="space-y-6"
          >
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Left Column: Title + Cassette Shell + Pattern Swatches */}
              <div className="lg:col-span-7 space-y-5">
                <div className="bg-white p-4 sm:p-5 rounded-[24px] border border-[#F5CAD6] shadow-2xs grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="text-xs font-semibold text-[#573846] block mb-1.5">
                      Mixtape title
                    </label>
                    <input
                      type="text"
                      value={tapeTitle}
                      onChange={(e) => setTapeTitle(e.target.value)}
                      placeholder="e.g. Late Night Drives"
                      maxLength={40}
                      className="w-full px-3.5 py-2 rounded-xl bg-[#FFF9FB] border border-[#F2C9D6] text-sm font-medium text-[#24141E] outline-none focus:border-[#E8527D] transition-colors"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-[#573846] block mb-1.5">
                      Made for
                    </label>
                    <input
                      type="text"
                      value={recipientName}
                      onChange={(e) => setRecipientName(e.target.value)}
                      placeholder="e.g. My Favorite Person"
                      maxLength={30}
                      className="w-full px-3.5 py-2 rounded-xl bg-[#FFF9FB] border border-[#F2C9D6] text-sm font-medium text-[#24141E] outline-none focus:border-[#E8527D] transition-colors"
                    />
                  </div>
                </div>

                {/* Physical Cassette Shell Preview */}
                <div className="py-2 flex justify-center">
                  <CassetteShell
                    patternId={selectedPatternId}
                    tapeTitle={tapeTitle}
                    recipientName={recipientName}
                    isPlaying={isPlaying}
                    size="md"
                  />
                </div>

                {/* 18 Expressive Pattern Swatches (Visually distinct motifs, no slop badge) */}
                <div className="bg-white p-4 sm:p-5 rounded-[24px] border border-[#F5CAD6] shadow-2xs space-y-3.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-[#6E495B]">
                      Pattern:{" "}
                      <span className="font-bold text-[#24141E]">{selectedPattern.name}</span>
                    </span>
                    <span className="text-xs font-medium text-[#8C6878] tabular-nums">
                      {CASSETTE_PATTERNS.length} styles
                    </span>
                  </div>

                  <div className="grid grid-cols-6 sm:grid-cols-9 gap-2.5 place-items-center">
                    {CASSETTE_PATTERNS.map((pattern) => {
                      const isSelected = pattern.id === selectedPatternId;

                      return (
                        <button
                          type="button"
                          key={pattern.id}
                          onClick={() => setSelectedPatternId(pattern.id)}
                          title={pattern.name}
                          aria-label={pattern.name}
                          style={{
                            backgroundColor: pattern.swatchBg,
                            borderColor: isSelected ? "#E8527D" : pattern.swatchBorder,
                            backgroundImage: `radial-gradient(${pattern.textColor}33 1.4px, transparent 1.4px)`,
                            backgroundSize: "7px 7px",
                          }}
                          className={`relative w-8 h-8 sm:w-9 sm:h-9 rounded-full border-2 transition-transform shadow-2xs hover:scale-110 active:scale-95 cursor-pointer flex items-center justify-center ${
                            isSelected
                              ? "ring-2 ring-[#E8527D] ring-offset-2 scale-110 shadow-sm"
                              : ""
                          }`}
                        >
                          <span
                            className="w-2.5 h-2.5 rounded-full transition-transform"
                            style={{
                              backgroundColor: isSelected ? "#E8527D" : pattern.textColor,
                              opacity: isSelected ? 1 : 0.72,
                            }}
                          />
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Right Column: Warm J-Card Tracklist & Attached Liner Note */}
              <div className="lg:col-span-5 space-y-4">
                <div className="relative rounded-[24px] bg-[#FFFDF7] border border-[#E6D6BE] shadow-[0_14px_34px_-16px_rgba(92,56,34,0.16)] p-5 overflow-hidden">
                  {/* Subtle binder holes */}
                  <div className="absolute top-0 bottom-0 left-2.5 w-4 flex flex-col justify-around py-5 pointer-events-none">
                    {[0, 1, 2, 3].map((idx) => (
                      <div
                        key={idx}
                        className="w-2.5 h-2.5 rounded-full bg-[#EFE4D2] border border-[#DBCBB2]"
                      />
                    ))}
                  </div>
                  <div className="absolute top-0 bottom-0 left-8 w-px bg-[#E8527D]/25 pointer-events-none" />

                  <div className="pl-6">
                    <div className="flex items-center justify-between pb-2.5 border-b border-[#EFE3D0]">
                      <div className="min-w-0">
                        <p className="text-[11px] font-medium text-[#8C6D56]">
                          Tracklist J-Card
                        </p>
                        <h4 className="font-heading font-bold text-base text-[#24141E] truncate">
                          {tapeTitle || "Late Night Drives"}
                        </h4>
                      </div>
                      <span className="text-xs font-semibold text-[#C93563] tabular-nums shrink-0">
                        {draftTracks.length} / 4
                      </span>
                    </div>

                    <div className="mt-3 space-y-2 text-xs">
                      {draftTracks.length > 0 ? (
                        draftTracks.map((tr, i) => (
                          <div
                            key={i}
                            className="flex items-center justify-between py-1.5 border-b border-dashed border-[#E8DACA]"
                          >
                            <div className="flex items-center gap-2 truncate pr-2">
                              <span className="font-mono font-bold text-[#E8527D]">
                                {i < 2 ? `A${i + 1}` : `B${i - 1}`}
                              </span>
                              <span className="font-semibold text-[#24141E] truncate">
                                {tr.title}
                              </span>
                            </div>
                            <span className="text-[11px] text-[#8C6D56] shrink-0">
                              {tr.artist || "Track"}
                            </span>
                          </div>
                        ))
                      ) : (
                        ["A1", "A2", "B1", "B2"].map((slot, i) => (
                          <div
                            key={slot}
                            className="flex items-center justify-between py-1.5 border-b border-dashed border-[#E8DACA] text-[#9A7E68]"
                          >
                            <span className="font-mono font-semibold text-[#C2A48B]">
                              {slot}
                            </span>
                            <span className="font-medium">
                              {i === 0 ? "First song" : i === 1 ? "Second song" : i === 2 ? "Third song" : "Fourth song"}
                            </span>
                            <span className="font-mono text-[10px] text-[#C2A48B]">--:--</span>
                          </div>
                        ))
                      )}
                    </div>

                    <div className="mt-4 pt-1">
                      <button
                        type="button"
                        onClick={() => setCurrentStep(2)}
                        className="w-full py-2.5 rounded-full bg-white hover:bg-[#FFF4F7] border border-[#E5D2B8] hover:border-[#E8527D]/55 text-[#24141E] text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                      >
                        <PikaIcon icon={PlusDuoStrokeIcon} size={14} className="text-[#E8527D]" />
                        <span>{draftTracks.length > 0 ? "Edit tracklist" : "Add songs to tracklist"}</span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* Attached Liner Note Preview */}
                <div className="p-4 rounded-[22px] bg-white border border-[#F5CAD6] flex items-center justify-between gap-3 shadow-2xs">
                  <div className="min-w-0">
                    <p className="text-[11px] font-medium text-[#8C6878]">
                      Attached liner note
                    </p>
                    <p className="text-sm font-medium text-[#24141E] truncate mt-0.5">
                      &ldquo;{noteContent}&rdquo;
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setCurrentStep(3)}
                    className="text-xs font-semibold text-[#E8527D] hover:underline shrink-0 cursor-pointer"
                  >
                    Edit note
                  </button>
                </div>
              </div>
            </div>

            <div className="flex justify-center pt-2">
              <motion.button
                type="button"
                whileHover={{ scale: 1.02, y: -1 }}
                whileTap={{ scale: 0.97 }}
                onClick={() => setCurrentStep(2)}
                className="inline-flex items-center gap-2 px-8 py-3.5 rounded-full bg-gradient-to-b from-[#EC5884] to-[#D43B68] text-white font-semibold text-sm tracking-tight shadow-[0_12px_26px_-8px_rgba(212,59,104,0.48)] cursor-pointer"
              >
                <span>Next: Add songs</span>
                <PikaIcon icon={ArrowRightDuoStrokeIcon} size={16} />
              </motion.button>
            </div>
          </motion.div>
        )}

        {/* ── STEP 2: ADD YOUR SONGS ── */}
        {currentStep === 2 && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-6"
          >
            <div className="py-2">
              <CassetteJewelCase
                patternId={selectedPatternId}
                title={tapeTitle}
                recipientName={recipientName}
                songs={draftTracks}
              />
            </div>

            <div className="max-w-md mx-auto bg-white p-5 sm:p-6 rounded-[26px] border border-[#F5CAD6] shadow-[0_12px_30px_-14px_rgba(180,62,99,0.16)] space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-[#24141E]">
                  Add a song from YouTube
                </span>
                <span className="text-xs font-semibold text-[#C93563] tabular-nums">
                  {draftTracks.length} / 4 tracks
                </span>
              </div>

              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <input
                    type="url"
                    value={youtubeInput}
                    onChange={(e) => setYoutubeInput(e.target.value)}
                    onBlur={handleFetchYoutubeMeta}
                    placeholder="Paste YouTube link..."
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FFF9FB] border border-[#F2C9D6] text-sm text-[#24141E] outline-none focus:border-[#E8527D] transition-colors"
                  />
                  {fetchingMeta && (
                    <div className="absolute right-3 top-2.5 text-[#E8527D]">
                      <Loader2 className="w-4 h-4 animate-spin" />
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={handleFetchYoutubeMeta}
                  disabled={!youtubeInput || fetchingMeta}
                  className="px-4 py-2.5 rounded-xl bg-[#FFF4F7] hover:bg-[#FFE4EC] border border-[#F5CAD6] disabled:opacity-40 text-xs font-semibold text-[#24141E] transition-colors cursor-pointer"
                >
                  Fetch
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <input
                  type="text"
                  value={manualTitle}
                  onChange={(e) => setManualTitle(e.target.value)}
                  placeholder="Song title"
                  className="px-3.5 py-2 rounded-xl bg-[#FFF9FB] border border-[#F2C9D6] text-xs font-medium text-[#24141E] outline-none focus:border-[#E8527D]"
                />
                <input
                  type="text"
                  value={manualArtist}
                  onChange={(e) => setManualArtist(e.target.value)}
                  placeholder="Artist"
                  className="px-3.5 py-2 rounded-xl bg-[#FFF9FB] border border-[#F2C9D6] text-xs font-medium text-[#24141E] outline-none focus:border-[#E8527D]"
                />
              </div>

              <button
                type="button"
                onClick={handleAddTrack}
                disabled={draftTracks.length >= 4 || (!manualTitle && !youtubeInput)}
                className="w-full py-2.5 rounded-full bg-gradient-to-b from-[#EC5884] to-[#D43B68] disabled:opacity-40 text-white text-xs font-semibold flex items-center justify-center gap-1.5 shadow-xs transition-all cursor-pointer"
              >
                <PikaIcon icon={PlusDuoStrokeIcon} size={15} />
                <span>Add track to J-Card</span>
              </button>

              {draftTracks.length > 0 && (
                <div className="space-y-2 pt-3 border-t border-[#F5CAD6]/70">
                  {draftTracks.map((tr, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between px-3 py-2 rounded-xl bg-[#FFF9FB] border border-[#F5CAD6] text-xs"
                    >
                      <div className="flex items-center gap-2 truncate flex-1 min-w-0">
                        <span className="font-mono text-[#E8527D] font-bold">{idx + 1}.</span>
                        <span className="font-semibold text-[#24141E] truncate">{tr.title}</span>
                        {tr.artist && tr.artist.toLowerCase() !== "unknown artist" && (
                          <span className="text-[#6E495B] truncate">· {tr.artist}</span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveTrack(idx)}
                        className="text-[#8C6878] hover:text-rose-600 p-1 transition-colors cursor-pointer"
                        title="Remove track"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="flex items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => setCurrentStep(1)}
                className="inline-flex items-center gap-1.5 px-6 py-3 rounded-full bg-white border border-[#F5CAD6] text-[#573846] hover:text-[#24141E] font-semibold text-sm transition-colors cursor-pointer"
              >
                <PikaIcon icon={ArrowLeftDuoStrokeIcon} size={15} />
                <span>Back</span>
              </button>

              <motion.button
                type="button"
                whileHover={draftTracks.length > 0 ? { scale: 1.02 } : undefined}
                whileTap={draftTracks.length > 0 ? { scale: 0.97 } : undefined}
                onClick={() => setCurrentStep(3)}
                disabled={draftTracks.length === 0}
                className="inline-flex items-center gap-2 px-8 py-3 rounded-full bg-gradient-to-b from-[#EC5884] to-[#D43B68] disabled:opacity-40 text-white font-semibold text-sm shadow-[0_10px_24px_-8px_rgba(212,59,104,0.48)] cursor-pointer"
              >
                <span>Next: Liner note</span>
                <PikaIcon icon={ArrowRightDuoStrokeIcon} size={15} />
              </motion.button>
            </div>
          </motion.div>
        )}

        {/* ── STEP 3: WRITE A LINER NOTE ── */}
        {currentStep === 3 && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-6"
          >
            <div className="py-2">
              <NotebookNoteCard
                value={noteContent}
                onChange={setNoteContent}
                maxLength={280}
                placeholder="Write a sweet liner note for your favorite person..."
                senderName={user?.user_metadata?.name || user?.email?.split("@")[0]}
              />
            </div>

            <div className="flex items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => setCurrentStep(2)}
                className="inline-flex items-center gap-1.5 px-6 py-3 rounded-full bg-white border border-[#F5CAD6] text-[#573846] hover:text-[#24141E] font-semibold text-sm transition-colors cursor-pointer"
              >
                <PikaIcon icon={ArrowLeftDuoStrokeIcon} size={15} />
                <span>Back</span>
              </button>

              <motion.button
                type="button"
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.97 }}
                onClick={handleSaveAndShare}
                disabled={savingMixtape}
                className="inline-flex items-center gap-2 px-8 py-3 rounded-full bg-gradient-to-b from-[#EC5884] to-[#D43B68] disabled:opacity-60 text-white font-semibold text-sm shadow-[0_10px_24px_-8px_rgba(212,59,104,0.48)] cursor-pointer"
              >
                {savingMixtape ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Saving mixtape...</span>
                  </>
                ) : (
                  <>
                    <span>Finish &amp; share</span>
                    <PikaIcon icon={SparkleAi01DuoStrokeIcon} size={16} />
                  </>
                )}
              </motion.button>
            </div>
          </motion.div>
        )}

        {/* ── STEP 4: SHARE & LISTEN ── */}
        {currentStep === 4 && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-6"
          >
            <div className="relative pt-8">
              <CassetteJewelCase
                patternId={selectedPatternId}
                title={tapeTitle}
                recipientName={recipientName}
                songs={draftTracks}
                activeSongIndex={activeSongIndex}
                onSelectSong={(idx) => setActiveSongIndex(idx)}
                peekingNote={noteContent}
                onPeekingNoteClick={() => setShowFullNoteModal(true)}
              />
            </div>

            {playerTracks.length > 0 ? (
              <RetroAudioPlayer
                tracks={playerTracks}
                currentIndex={activeSongIndex}
                onTrackChange={(idx) => setActiveSongIndex(idx)}
                onPlaybackStateChange={(playing) => setIsPlaying(playing)}
              />
            ) : (
              <div className="max-w-md mx-auto p-4 rounded-2xl bg-white border border-[#F5CAD6] text-center text-sm text-[#6E495B]">
                No songs in this mixtape yet. Click &ldquo;Edit mixtape&rdquo; to add tracks.
              </div>
            )}

            <div className="max-w-md mx-auto flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={handleCopyLink}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full bg-gradient-to-b from-[#EC5884] to-[#D43B68] text-white font-semibold text-sm shadow-[0_10px_24px_-8px_rgba(212,59,104,0.48)] transition-transform active:scale-95 cursor-pointer"
              >
                {copyToast ? (
                  <>
                    <PikaIcon icon={CheckTickCircleDuoStrokeIcon} size={16} />
                    <span>Link copied</span>
                  </>
                ) : (
                  <>
                    <PikaIcon icon={CopyDuoStrokeIcon} size={16} />
                    <span>Copy share link</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => setCurrentStep(1)}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full bg-white hover:bg-[#FFF4F7] text-[#24141E] font-semibold text-sm border border-[#F5CAD6] transition-colors cursor-pointer"
              >
                <PikaIcon icon={RefreshDuoStrokeIcon} size={15} className="text-[#E8527D]" />
                <span>Edit mixtape</span>
              </button>
            </div>
          </motion.div>
        )}

        {/* Full Liner Note Modal */}
        <AnimatePresence>
          {showFullNoteModal && (
            <div
              className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs"
              onClick={() => setShowFullNoteModal(false)}
            >
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                onClick={(e) => e.stopPropagation()}
                className="relative max-w-lg w-full"
              >
                <button
                  type="button"
                  onClick={() => setShowFullNoteModal(false)}
                  aria-label="Close note"
                  className="absolute -top-3 -right-3 z-30 w-9 h-9 rounded-full bg-[#24141E] text-white flex items-center justify-center shadow-md cursor-pointer"
                >
                  <PikaIcon icon={MultipleCrossCancelDuoStrokeIcon} size={16} />
                </button>
                <NotebookNoteCard
                  readOnly
                  value={noteContent}
                  senderName={recipientName ? `for ${recipientName}` : undefined}
                />
              </motion.div>
            </div>
          )}
        </AnimatePresence>
      </main>
    </div>
  );
}

export default function MixtapePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[var(--bg)] flex items-center justify-center">
          <Loader2 className="w-6 h-6 animate-spin text-[var(--burgundy)]" />
        </div>
      }
    >
      <MixtapeContent />
    </Suspense>
  );
}
