"use client";

import React, { useEffect, useState, useCallback, useMemo, useRef, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/components/providers/auth-provider";
import { createClient } from "@/lib/supabase/client";
import { CoupleBeansMascot } from "@/components/couple-mascot";
import { PairfectLogo } from "@/components/ui/pairfect-logo";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { toast } from "@/components/ui/toast";
import { PikaIcon } from "@pikaicons/react";
import {
  ArrowLeftDuoStrokeIcon,
  ArrowRightDuoStrokeIcon,
  BookmarkDuoStrokeIcon,
  CheckTickCircleDuoStrokeIcon,
  CopyDuoStrokeIcon,
  HeartDuoStrokeIcon,
  MultipleCrossCancelDuoStrokeIcon,
  MusicBeamNoteDuoStrokeIcon,
  PlusDuoStrokeIcon,
  RefreshDuoStrokeIcon,
  SparkleAi01DuoStrokeIcon,
} from "@pikaicons/core-free";
import { CASSETTE_PATTERNS } from "@/components/mixtape/cassette-patterns";
import { CoverExport } from "@/components/mixtape/cover-export";
import { CassetteShell } from "@/components/mixtape/cassette-shell";
import { StudioObject } from "@/components/ui/studio-object";
import { CassetteJewelCase } from "@/components/mixtape/cassette-jewel-case";
import { NotebookNoteCard } from "@/components/mixtape/notebook-note-card";
import { RetroAudioPlayer, RetroAudioPlayerHandle, MixtapePlayerTrack, extractYouTubeId } from "@/components/mixtape/retro-audio-player";
import { PocketListeningDeck } from "@/components/mixtape/pocket-listening-deck";
import { beginMaterialSound } from "@/components/rituals/ritual-audio";
import { Loader2, Trash2, ArrowUp, ArrowDown } from "lucide-react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";

const MAX_TRACKS = 6;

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
  dedication?: string;
}

function extractStoredDedication(story?: string | null): string {
  if (!story) return "";
  const trimmed = story.trim();
  // Legacy rows stored YouTube thumbnail URLs in `story`
  if (/^https?:\/\//i.test(trimmed)) return "";
  return trimmed;
}

function MixtapeContent() {
  const { user, profile, pair, partner, loading: authLoading } = useAuth();
  const supabase = useMemo(() => createClient(), []);
  const searchParams = useSearchParams();
  const router = useRouter();
  const prefersReducedMotion = useReducedMotion();

  const [currentStep, setCurrentStep] = useState<1 | 2 | 3 | 4>(1);
  const [showCollection, setShowCollection] = useState(false);
  const [savedTapes, setSavedTapes] = useState<SavedMixtape[]>([]);
  const [loadingTapes, setLoadingTapes] = useState(false);
  const [deletingTapeId, setDeletingTapeId] = useState<string | null>(null);
  const [pendingDeleteTapeId, setPendingDeleteTapeId] = useState<string | null>(null);

  // Wizard state
  const [selectedPatternId, setSelectedPatternId] = useState<string>("clover");
  const [tapeTitle, setTapeTitle] = useState<string>("Late Night Drives");
  const [recipientName, setRecipientName] = useState<string>("");
  const [draftTracks, setDraftTracks] = useState<DraftTrack[]>([]);
  const [noteContent, setNoteContent] = useState<string>("Made with all my love, just for you.");

  // Track input state
  const [youtubeInput, setYoutubeInput] = useState("");
  const [fetchingMeta, setFetchingMeta] = useState(false);
  const [metaError, setMetaError] = useState<string | null>(null);
  const [manualTitle, setManualTitle] = useState("");
  const [manualArtist, setManualArtist] = useState("");
  const [manualDedication, setManualDedication] = useState("");
  const lastFetchedUrlRef = useRef<string>("");

  // Playback & gift-unwrap state
  const [activeSongIndex, setActiveSongIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [deckMode, setDeckMode] = useState<"pocket" | "cassette">("pocket");
  const [partnerListening, setPartnerListening] = useState(false);
  const audioControlRef = useRef<RetroAudioPlayerHandle | null>(null);
  const [isCaseOpened, setIsCaseOpened] = useState(true);

  // Active / Loaded mixtape
  const [activeMixtape, setActiveMixtape] = useState<SavedMixtape | null>(null);
  const [savingMixtape, setSavingMixtape] = useState(false);
  const [pageError, setPageError] = useState<string | null>(null);
  const [copyToast, setCopyToast] = useState(false);
  const [deliveredNotice, setDeliveredNotice] = useState(false);
  const [showFullNoteModal, setShowFullNoteModal] = useState(false);

  // Hide global navigation on the dedicated mixtape studio
  useEffect(() => {
    window.dispatchEvent(new CustomEvent("navigation-hide"));
    return () => {
      window.dispatchEvent(new CustomEvent("navigation-show"));
    };
  }, []);

  // Default recipient name from partner profile, while still letting user clear the input freely
  const [recipientTouched, setRecipientTouched] = useState(false);
  const partnerFormattedName = useMemo(() => {
    const raw = partner?.display_name?.trim();
    if (!raw) return "";
    return raw.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
  }, [partner?.display_name]);

  const effectiveRecipientName = recipientTouched ? recipientName : recipientName || partnerFormattedName;

  // Fetch couple's saved mixtapes
  const fetchMixtapes = useCallback(async () => {
    if (!pair) return;
    setLoadingTapes(true);
    try {
      const { data: tapes, error: tapesErr } = await supabase
        .from("mixtapes")
        .select("id, title, cover_theme, created_by, created_at, pair_id")
        .eq("pair_id", pair.id)
        .order("created_at", { ascending: false });

      if (tapesErr) throw tapesErr;

      if (tapes && tapes.length > 0) {
        const tapeIds = tapes.map((t: SavedMixtape) => t.id);
        const { data: songsData, error: songsErr } = await supabase
          .from("mixtape_songs")
          .select("*")
          .in("mixtape_id", tapeIds)
          .order("position", { ascending: true });

        if (songsErr) throw songsErr;

        const enriched: SavedMixtape[] = tapes.map((t: SavedMixtape) => ({
          ...t,
          songs: (songsData as MixtapeSongRow[] | null)?.filter((s) => s.mixtape_id === t.id) || [],
        }));
        setSavedTapes(enriched);
      } else {
        setSavedTapes([]);
      }
    } catch (e) {
      console.error("Failed to fetch mixtapes:", e);
      setPageError("Could not load your saved mixtapes right now.");
    } finally {
      setLoadingTapes(false);
    }
  }, [pair, supabase]);

  useEffect(() => {
    if (pair && !authLoading) {
      queueMicrotask(() => {
        void fetchMixtapes();
      });
    }
  }, [pair, authLoading, fetchMixtapes]);

  const hydrateTape = useCallback(
    (tape: SavedMixtape, isIncomingGift: boolean) => {
      setActiveMixtape(tape);
      setTapeTitle(tape.title);
      try {
        const parsed = JSON.parse(tape.cover_theme);
        if (parsed.patternId) setSelectedPatternId(parsed.patternId);
        if (typeof parsed.note === "string") setNoteContent(parsed.note);
        if (typeof parsed.recipientName === "string") setRecipientName(parsed.recipientName);
      } catch {
        // Fallback to defaults for legacy theme values
      }
      setDraftTracks(
        (tape.songs || []).map((s) => {
          const vid = extractYouTubeId(s.youtube_url || undefined);
          return {
            title: s.title,
            artist: (s.artist || "").toLowerCase() === "unknown artist" ? "" : s.artist || "",
            youtube_url: s.youtube_url || "",
            thumbnail_url: vid ? `https://i.ytimg.com/vi/${vid}/hqdefault.jpg` : "",
            dedication: extractStoredDedication(s.story),
          };
        })
      );
      setActiveSongIndex(0);
      setIsPlaying(false);
      setIsCaseOpened(!isIncomingGift);
      setCurrentStep(4);
    },
    []
  );

  // Handle direct share URL `?id=...` cleanly after auth resolves
  const sharedId = searchParams.get("id");
  const lastSavedTapeIdRef = useRef<string | null>(null);
  const [needsSignInForShared, setNeedsSignInForShared] = useState(false);

  useEffect(() => {
    if (!sharedId || authLoading) return;
    if (lastSavedTapeIdRef.current === sharedId) return;

    if (!user) {
      queueMicrotask(() => {
        setNeedsSignInForShared(true);
        setPageError(null);
      });
      return;
    }

    let cancelled = false;
    queueMicrotask(() => setNeedsSignInForShared(false));

    async function loadSharedTape() {
      try {
        const { data: tape, error: tapeErr } = await supabase
          .from("mixtapes")
          .select("id, title, cover_theme, created_by, created_at, pair_id")
          .eq("id", sharedId)
          .single();

        if (tapeErr || !tape || cancelled) {
          if (!cancelled) setPageError("We couldn't find that mixtape in your shared space.");
          return;
        }

        const { data: songs } = await supabase
          .from("mixtape_songs")
          .select("*")
          .eq("mixtape_id", tape.id)
          .order("position", { ascending: true });

        if (cancelled) return;
        const fullTape: SavedMixtape = { ...tape, songs: (songs as MixtapeSongRow[]) || [] };
        const incoming = Boolean(fullTape.created_by && fullTape.created_by !== user?.id);
        hydrateTape(fullTape, incoming);
      } catch {
        if (!cancelled) setPageError("Could not open this shared mixtape.");
      }
    }

    void loadSharedTape();
    return () => {
      cancelled = true;
    };
  }, [sharedId, authLoading, supabase, user, hydrateTape]);

  const metaFetchControllerRef = useRef<AbortController | null>(null);
  const metaFetchSeqRef = useRef(0);

  // Fixed YouTube metadata auto-fetcher (parses nested `data.data ?? data`, aborts stale requests)
  const fetchYoutubeMetaFor = useCallback(async (rawUrl: string) => {
    const trimmed = rawUrl.trim();
    if (!trimmed) {
      metaFetchControllerRef.current?.abort();
      metaFetchSeqRef.current += 1;
      setMetaError(null);
      setFetchingMeta(false);
      return;
    }
    const vid = extractYouTubeId(trimmed);
    if (!vid) {
      setMetaError("Paste a valid YouTube or YouTube Music link.");
      return;
    }
    if (lastFetchedUrlRef.current === trimmed) return;

    metaFetchControllerRef.current?.abort();
    const controller = new AbortController();
    metaFetchControllerRef.current = controller;
    const seq = ++metaFetchSeqRef.current;

    lastFetchedUrlRef.current = trimmed;
    setFetchingMeta(true);
    setMetaError(null);
    try {
      const res = await fetch(`/api/youtube/meta?url=${encodeURIComponent(trimmed)}`, {
        signal: controller.signal,
      });
      const json = await res.json();
      if (seq !== metaFetchSeqRef.current) return;
      if (!res.ok) {
        setMetaError(json?.error || "Could not read that YouTube link.");
        lastFetchedUrlRef.current = "";
        return;
      }
      const meta = json?.data ?? json;
      if (typeof meta?.title === "string" && meta.title.trim()) {
        setManualTitle(meta.title.trim());
      }
      if (typeof meta?.artist === "string") {
        setManualArtist(meta.artist.trim());
      }
    } catch (err) {
      if ((err as { name?: string })?.name === "AbortError" || seq !== metaFetchSeqRef.current) return;
      setMetaError("Could not reach YouTube right now. You can still type the title manually.");
      lastFetchedUrlRef.current = "";
    } finally {
      if (seq === metaFetchSeqRef.current) {
        setFetchingMeta(false);
      }
    }
  }, []);

  const handleYoutubeInputChange = (val: string) => {
    setYoutubeInput(val);
    setMetaError(null);
    if (extractYouTubeId(val.trim())) {
      void fetchYoutubeMetaFor(val);
    }
  };

  const handleAddTrack = () => {
    if (draftTracks.length >= MAX_TRACKS) return;
    metaFetchControllerRef.current?.abort();
    metaFetchSeqRef.current += 1;
    setFetchingMeta(false);
    const trimmedUrl = youtubeInput.trim();
    const videoId = extractYouTubeId(trimmedUrl);

    if (!manualTitle.trim() && !videoId) {
      setMetaError("Add a YouTube link or song title first.");
      return;
    }
    if (trimmedUrl && !videoId) {
      setMetaError("That doesn’t look like a valid YouTube link.");
      return;
    }

    const thumb = videoId ? `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg` : "";
    const newTrack: DraftTrack = {
      title: manualTitle.trim() || "Untitled Track",
      artist: manualArtist.trim().toLowerCase() === "unknown artist" ? "" : manualArtist.trim(),
      youtube_url: videoId ? `https://www.youtube.com/watch?v=${videoId}` : "",
      thumbnail_url: thumb,
      dedication: manualDedication.trim().slice(0, 140),
    };

    const sound = beginMaterialSound();
    sound("paper");

    setDraftTracks((prev) => [...prev, newTrack]);
    setYoutubeInput("");
    setManualTitle("");
    setManualArtist("");
    setManualDedication("");
    setMetaError(null);
    lastFetchedUrlRef.current = "";
  };

  const handleRemoveTrack = (index: number) => {
    setDraftTracks((prev) => prev.filter((_, i) => i !== index));
    if (activeSongIndex >= index && activeSongIndex > 0) {
      setActiveSongIndex((prev) => prev - 1);
    }
  };

  const handleMoveTrack = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= draftTracks.length) return;
    setDraftTracks((prev) => {
      const next = [...prev];
      const [item] = next.splice(index, 1);
      next.splice(target, 0, item);
      return next;
    });
  };

  // Save Mixtape to Supabase & notify partner on new gift
  const handleSaveAndShare = async () => {
    setPageError(null);
    if (!user) {
      setIsCaseOpened(true);
      setCurrentStep(4);
      return;
    }
    if (!pair?.id) {
      setIsCaseOpened(true);
      setCurrentStep(4);
      return;
    }
    setSavingMixtape(true);

    try {
      const themePayload = JSON.stringify({
        patternId: selectedPatternId,
        note: noteContent,
        recipientName: effectiveRecipientName,
      });

      const isCreatingNew = !activeMixtape?.id;
      let tapeId = activeMixtape?.id;

      if (!tapeId) {
        const { data: newTape, error: tapeErr } = await supabase
          .from("mixtapes")
          .insert({
            pair_id: pair.id,
            title: tapeTitle.trim() || "Our Mixtape",
            cover_theme: themePayload,
            created_by: user.id,
          })
          .select("id, title, cover_theme, created_by, created_at, pair_id")
          .single();

        if (tapeErr || !newTape) throw tapeErr || new Error("Could not save mixtape.");
        tapeId = newTape.id;
        setActiveMixtape(newTape);
      } else {
        const { error: updErr } = await supabase
          .from("mixtapes")
          .update({
            title: tapeTitle.trim() || "Our Mixtape",
            cover_theme: themePayload,
          })
          .eq("id", tapeId);

        if (updErr) throw updErr;
      }

      // Insert replacement songs BEFORE deleting previous ones so a mid-save error never wipes the tracklist
      const { data: existingSongs } = await supabase
        .from("mixtape_songs")
        .select("id")
        .eq("mixtape_id", tapeId);
      const oldSongIds = ((existingSongs as Array<{ id: string }> | null) || []).map((s) => s.id);

      const songRows = draftTracks.map((tr, idx) => ({
        mixtape_id: tapeId,
        title: tr.title,
        artist: tr.artist || null,
        youtube_url: tr.youtube_url || null,
        position: idx,
        story: tr.dedication?.trim() || null,
        added_by: user.id,
      }));

      if (songRows.length > 0) {
        const { error: insErr } = await supabase.from("mixtape_songs").insert(songRows);
        if (insErr) throw insErr;
      }

      if (oldSongIds.length > 0) {
        const { error: delErr } = await supabase
          .from("mixtape_songs")
          .delete()
          .in("id", oldSongIds);
        if (delErr) {
          console.warn("Could not prune superseded mixtape songs:", delErr);
        }
      }

      // Notify partner when gifting a brand-new mixtape
      const partnerId = pair.user_a_id === user.id ? pair.user_b_id : pair.user_a_id;
      if (isCreatingNew && partnerId) {
        const senderName =
          profile?.display_name?.trim() ||
          (typeof user.user_metadata?.name === "string" ? user.user_metadata.name : "Your partner");
        try {
          await supabase.from("notifications").insert({
            pair_id: pair.id,
            recipient_id: partnerId,
            sender_id: user.id,
            type: "letter_sent",
            title: `${senderName} made a mixtape for you`,
            body: `"${tapeTitle.trim() || "Our Mixtape"}" · ${draftTracks.length} songs`,
            metadata: {
              route: `/mixtape?id=${tapeId}`,
              mixtapeId: tapeId,
            },
          });
          setDeliveredNotice(true);
          setTimeout(() => setDeliveredNotice(false), 4000);
        } catch (notifErr) {
          console.warn("Mixtape notification skipped:", notifErr);
        }
      }

      const sound = beginMaterialSound();
      sound("wax");

      lastSavedTapeIdRef.current = tapeId ?? null;
      router.replace(`/mixtape?id=${tapeId}`);
      setActiveSongIndex(0);
      setIsCaseOpened(true);
      setCurrentStep(4);
      void fetchMixtapes();
    } catch (err) {
      console.error("Save mixtape error:", err);
      setPageError("Could not save your mixtape right now. Please try again.");
    } finally {
      setSavingMixtape(false);
    }
  };

  const handleDeleteSavedTape = (tapeId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (deletingTapeId) return;
    setPendingDeleteTapeId(tapeId);
  };

  const executeDeleteSavedTape = async () => {
    const tapeId = pendingDeleteTapeId;
    if (!tapeId || deletingTapeId) return;
    setDeletingTapeId(tapeId);
    setPageError(null);
    try {
      const { error } = await supabase.from("mixtapes").delete().eq("id", tapeId);
      if (error) throw error;
      setSavedTapes((prev) => prev.filter((t) => t.id !== tapeId));
      toast.success("Mixtape removed.");
      if (activeMixtape?.id === tapeId) {
        setActiveMixtape(null);
        setCurrentStep(1);
        router.replace("/mixtape");
      }
    } catch {
      setPageError("Could not delete that mixtape right now.");
      toast.error("Could not delete that mixtape right now.");
    } finally {
      setDeletingTapeId(null);
      setPendingDeleteTapeId(null);
    }
  };

  const handleCopyLink = async () => {
    const tapeId = activeMixtape?.id || sharedId;
    if (!tapeId) {
      toast.info("Save this mixtape first to get a shareable link.");
      return;
    }
    const url = `${window.location.origin}/mixtape?id=${tapeId}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopyToast(true);
      toast.success("Mixtape link copied!");
      setTimeout(() => setCopyToast(false), 2500);
    } catch {
      toast.error("Couldn't copy link automatically — copy it from your browser bar.");
    }
  };

  const handleOpenSavedTape = (tape: SavedMixtape) => {
    const incoming = Boolean(tape.created_by && user?.id && tape.created_by !== user.id);
    lastSavedTapeIdRef.current = tape.id;
    hydrateTape(tape, incoming);
    setShowCollection(false);
    router.replace(`/mixtape?id=${tape.id}`);
  };

  const handleCreateNew = () => {
    lastSavedTapeIdRef.current = null;
    lastFetchedUrlRef.current = "";
    setActiveMixtape(null);
    setDraftTracks([]);
    setTapeTitle("Late Night Drives");
    setNoteContent("Made with all my love, just for you.");
    setRecipientName("");
    setRecipientTouched(false);
    setYoutubeInput("");
    setManualTitle("");
    setManualArtist("");
    setManualDedication("");
    setMetaError(null);
    setSelectedPatternId("clover");
    setActiveSongIndex(0);
    setIsPlaying(false);
    setIsCaseOpened(true);
    setCurrentStep(1);
    setShowCollection(false);
    setPageError(null);
    router.replace("/mixtape");
  };

  const selectedPattern = useMemo(() => {
    return CASSETTE_PATTERNS.find((p) => p.id === selectedPatternId) || CASSETTE_PATTERNS[0];
  }, [selectedPatternId]);

  const playerTracks: MixtapePlayerTrack[] = useMemo(() => {
    return draftTracks.map((t, idx) => ({
      id: `track-${idx}`,
      title: t.title,
      artist: t.artist,
      youtube_url: t.youtube_url,
      thumbnail_url: t.thumbnail_url,
      dedication: t.dedication,
    }));
  }, [draftTracks]);

  const isRecipientView = Boolean(
    activeMixtape?.created_by && (!user?.id || activeMixtape.created_by !== user.id)
  );
  const activeSide: "A" | "B" = activeSongIndex >= 3 ? "B" : "A";
  const hasSideB = draftTracks.length > 3;
  const activeTrack = draftTracks[activeSongIndex];

  useEffect(() => {
    if (!pair?.id || !user?.id) return;
    const ch = supabase.channel(`mixtape-listen-${pair.id}`, {
      config: { presence: { key: user.id } },
    });
    ch.on("presence", { event: "sync" }, () => {
      const state = ch.presenceState();
      const others = Object.keys(state).filter((k) => k !== user.id);
      setPartnerListening(others.length > 0);
    }).subscribe((status: string) => {
      if (status === "SUBSCRIBED") {
        void ch.track({ listening_at: new Date().toISOString() });
      }
    });
    return () => {
      setPartnerListening(false);
      supabase.removeChannel(ch);
    };
  }, [pair?.id, user?.id, supabase]);

  const handleFlipTapeSide = () => {
    if (!hasSideB) return;
    const sound = beginMaterialSound();
    sound("wax");
    setActiveSongIndex(activeSide === "A" ? 3 : 0);
  };

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[#1F1619] pb-36 sm:pb-40">
      {/* Frosted Sanctuary Header */}
      <header className="sticky top-0 z-30 backdrop-blur-md bg-white/90 border-b border-[#F5CAD6]/80 px-3.5 py-3 sm:px-8">
        <div className="max-w-5xl mx-auto flex items-center justify-between gap-2 sm:gap-3">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0 shrink-0">
            <Link
              href="/dashboard"
              className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-[#FFF4F7] border border-[#F5CAD6] hover:border-[#E8527D]/60 text-[#59474C] hover:text-[#1F1619] flex items-center justify-center transition-colors shrink-0"
              title="Back to Dashboard"
              aria-label="Back to Dashboard"
            >
              <PikaIcon icon={ArrowLeftDuoStrokeIcon} size={16} />
            </Link>

            <Link href="/dashboard" className="group inline-flex items-center gap-2.5 shrink-0">
              <PairfectLogo size="sm" />
              <span className="hidden sm:inline-block h-4 w-px bg-[#F5CAD6]" />
              <span className="hidden sm:inline text-xs font-semibold text-[#736065] tracking-tight truncate">
                Mixtape Studio
              </span>
            </Link>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowCollection(!showCollection)}
              className="inline-flex items-center gap-1.5 px-3 sm:px-4 py-1.5 sm:py-2 rounded-full bg-white hover:bg-[#FFF4F7] text-[11px] sm:text-xs font-semibold text-[#1F1619] border border-[#F5CAD6] hover:border-[#E8527D]/60 transition-colors shadow-2xs cursor-pointer whitespace-nowrap"
            >
              <PikaIcon icon={BookmarkDuoStrokeIcon} size={13} className="text-[#E8527D] shrink-0" />
              <span className="sm:hidden">Tapes ({savedTapes.length})</span>
              <span className="hidden sm:inline">Our Tapes ({savedTapes.length})</span>
            </button>

            {currentStep === 4 && (
              <button
                type="button"
                onClick={handleCreateNew}
                className="inline-flex items-center gap-1 sm:gap-1.5 px-3 sm:px-4 py-1.5 sm:py-2 rounded-full bg-gradient-to-b from-[#F0628C] to-[#D13D68] text-white text-[11px] sm:text-xs font-semibold shadow-xs transition-transform active:scale-95 cursor-pointer whitespace-nowrap"
              >
                <PikaIcon icon={PlusDuoStrokeIcon} size={13} className="shrink-0" />
                <span className="sm:hidden">New</span>
                <span className="hidden sm:inline">New tape</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Sign-in Prompt for Shared Tape Links */}
      {needsSignInForShared && sharedId && (
        <div className="max-w-5xl mx-auto px-4 sm:px-8 pt-4">
          <div className="rounded-2xl bg-white border border-[#F5CAD6] shadow-xs px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs sm:text-sm font-medium text-[#1F1619]">
              Someone made a private Pairfect mixtape for you. Sign in to unwrap and listen to it.
            </div>
            <Link
              href={`/login?redirect=${encodeURIComponent(`/mixtape?id=${sharedId}`)}`}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-gradient-to-b from-[#F0628C] to-[#D13D68] text-white text-xs font-semibold shadow-xs shrink-0"
            >
              Sign in to listen
            </Link>
          </div>
        </div>
      )}

      {/* Error Banner */}
      {pageError && (
        <div className="max-w-5xl mx-auto px-4 sm:px-8 pt-4">
          <div
            role="alert"
            className="rounded-2xl bg-[#FFF2F5] border border-[#F2A7BD] px-4 py-3 flex items-center justify-between gap-3 text-xs font-medium text-[#9F1F48]"
          >
            <span>{pageError}</span>
            <button
              type="button"
              onClick={() => setPageError(null)}
              className="font-semibold underline cursor-pointer shrink-0"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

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
            <div className="bg-white rounded-[24px] border border-[#F5CAD6] shadow-[0_18px_40px_-16px_rgba(54,28,22,0.2)] p-5">
              <div className="flex items-center justify-between mb-4 pb-3 border-b border-[#F5CAD6]/70">
                <div className="flex items-center gap-2">
                  <PikaIcon icon={MusicBeamNoteDuoStrokeIcon} size={17} className="text-[#E8527D]" />
                  <h2 className="font-heading font-bold text-[#1F1619] text-base">
                    Saved Mixtapes
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setShowCollection(false)}
                  className="text-xs font-semibold text-[#736065] hover:text-[#1F1619] cursor-pointer"
                >
                  Close
                </button>
              </div>

              {loadingTapes ? (
                <div className="py-8 flex justify-center items-center gap-2 text-[#736065] text-sm">
                  <Loader2 className="w-4 h-4 animate-spin text-[#E8527D]" /> Loading your collection...
                </div>
              ) : savedTapes.length === 0 ? (
                <div className="text-center py-8 text-[#736065] text-sm flex flex-col items-center gap-2.5">
                  <StudioObject name="cassette" animated size={96} className="w-20 h-20" />
                  <p>No mixtapes saved yet. Create your first one below.</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                  {savedTapes.map((tape) => {
                    const isMine = !tape.created_by || tape.created_by === user?.id;
                    return (
                      <div
                        key={tape.id}
                        role="button"
                        tabIndex={0}
                        onClick={() => handleOpenSavedTape(tape)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            handleOpenSavedTape(tape);
                          }
                        }}
                        className="group text-left p-3.5 rounded-2xl bg-[#FFF5F8] border border-[#F5CAD6] hover:border-[#E8527D] hover:bg-white transition-all cursor-pointer flex flex-col justify-between gap-2"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <PikaIcon icon={MusicBeamNoteDuoStrokeIcon} size={15} className="text-[#E8527D] shrink-0" />
                            <h4 className="font-heading font-bold text-sm text-[#1F1619] truncate">
                              {tape.title}
                            </h4>
                          </div>
                          {isMine && (
                            <button
                              type="button"
                              onClick={(e) => void handleDeleteSavedTape(tape.id, e)}
                              disabled={deletingTapeId === tape.id}
                              aria-label={`Delete ${tape.title}`}
                              title="Delete mixtape"
                              className="p-1 rounded-lg text-[#9A7A89] hover:text-[#D13D68] hover:bg-[#FFF0F4] transition-colors cursor-pointer shrink-0"
                            >
                              {deletingTapeId === tape.id ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <Trash2 className="w-3.5 h-3.5" />
                              )}
                            </button>
                          )}
                        </div>
                        <div className="flex items-center justify-between text-xs text-[#736065] tabular-nums">
                          <span>
                            {tape.songs?.length || 0} songs · {new Date(tape.created_at).toLocaleDateString()}
                          </span>
                          <span className="text-[10px] font-semibold text-[#D13D68]">
                            {isMine ? "Made by you" : `From ${partnerFormattedName || "partner"}`}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Content Area */}
      <main id="main-content" className="max-w-5xl mx-auto px-4 sm:px-8 pt-6 sm:pt-8">
        {/* Stepper (hidden when recipient is unwrapping/listening to a gifted tape) */}
        {!(currentStep === 4 && isRecipientView) && (
          <div className="flex items-center justify-center mb-7">
            <div className="inline-flex items-center gap-0.5 sm:gap-1 p-1 rounded-full bg-white border border-[#F5CAD6] shadow-2xs max-w-full">
              {[
                { num: 1, short: "1. Style", label: "1. Style" },
                { num: 2, short: "2. Songs", label: "2. Tracklist" },
                { num: 3, short: "3. Note", label: "3. Note" },
                { num: 4, short: "4. Deck", label: "4. Deck" },
              ].map((step) => {
                const isPassed = currentStep > step.num;
                const isActive = currentStep === step.num;
                const needsTracks = step.num >= 3 && draftTracks.length === 0;
                const canJump =
                  !needsTracks && (step.num <= currentStep || Boolean(activeMixtape));

                return (
                  <button
                    type="button"
                    key={step.num}
                    disabled={!canJump}
                    aria-current={isActive ? "step" : undefined}
                    onClick={() => {
                      if (canJump) {
                        setCurrentStep(step.num as 1 | 2 | 3 | 4);
                      }
                    }}
                    className={`flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-4 py-1.5 rounded-full text-[11px] sm:text-xs font-semibold whitespace-nowrap transition-all disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer ${
                      isActive
                        ? "bg-[#E8527D] text-white shadow-xs"
                        : isPassed
                        ? "bg-[#FFE8F0] text-[#D13D68] hover:bg-[#FFE0E9]"
                        : "text-[#736065] hover:text-[#1F1619]"
                    }`}
                  >
                    {isPassed && (
                      <PikaIcon icon={CheckTickCircleDuoStrokeIcon} size={12} className="hidden sm:inline-block text-[#E8527D]" />
                    )}
                    <span className="sm:hidden">{step.short}</span>
                    <span className="hidden sm:inline">{step.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Step Heading */}
        <div className="text-center mb-7 space-y-1.5">
          <div className="flex items-center justify-center gap-2.5">
            <CoupleBeansMascot className="w-12 h-9 mx-0 shrink-0 hidden sm:flex" interactive={false} />
            <motion.h2
              key={`${currentStep}-${isRecipientView}-${isCaseOpened}`}
              initial={prefersReducedMotion ? false : { opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              className="font-heading font-bold text-2xl sm:text-3xl tracking-[-0.03em] text-[#1F1619]"
            >
              {currentStep === 1 && "Design your cassette"}
              {currentStep === 2 && "Build your tracklist"}
              {currentStep === 3 && "Write a liner note"}
              {currentStep === 4 &&
                (isRecipientView && !isCaseOpened
                  ? `A mixtape for ${effectiveRecipientName || "you"}`
                  : tapeTitle || "Your mixtape")}
            </motion.h2>
          </div>
          <p className="text-xs sm:text-sm text-[#59474C]">
            {currentStep === 1 && "Choose a vintage shell pattern and label it for your favorite person."}
            {currentStep === 2 && "Paste YouTube or YouTube Music links for up to 6 songs across Side A & Side B."}
            {currentStep === 3 && "Tuck a personal liner note inside the jewel case."}
            {currentStep === 4 &&
              (isRecipientView && !isCaseOpened
                ? `Made with love by ${partnerFormattedName || "your partner"} · ${draftTracks.length} songs inside`
                : deliveredNotice
                ? `Sent to ${partnerFormattedName || "your partner"} — press play to listen now.`
                : "Press play to spin the tape, flip sides, or share the link.")}
          </p>
        </div>

        {/* ── STEP 1: DESIGN YOUR CASSETTE ── */}
        {currentStep === 1 && (
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, ease: [0.23, 1, 0.32, 1] }}
            className="space-y-6"
          >
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-7 space-y-5">
                <div className="bg-white p-4 sm:p-5 rounded-[24px] border border-[#F5CAD6] shadow-2xs grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label htmlFor="tape-title" className="text-xs font-semibold text-[#59474C] block mb-1.5">
                      Mixtape title
                    </label>
                    <input
                      id="tape-title"
                      type="text"
                      value={tapeTitle}
                      onChange={(e) => setTapeTitle(e.target.value)}
                      placeholder="e.g. Late Night Drives"
                      maxLength={40}
                      className="w-full px-3.5 py-2 rounded-xl bg-[#FFF5F8] border border-[#DFD3C3] text-sm font-medium text-[#1F1619] outline-none focus:border-[#E8527D] transition-colors"
                    />
                  </div>

                  <div>
                    <label htmlFor="tape-recipient" className="text-xs font-semibold text-[#59474C] block mb-1.5">
                      Made for
                    </label>
                    <input
                      id="tape-recipient"
                      type="text"
                      value={effectiveRecipientName}
                      onChange={(e) => {
                        setRecipientTouched(true);
                        setRecipientName(e.target.value);
                      }}
                      placeholder="e.g. My Favorite Person"
                      maxLength={30}
                      className="w-full px-3.5 py-2 rounded-xl bg-[#FFF5F8] border border-[#DFD3C3] text-sm font-medium text-[#1F1619] outline-none focus:border-[#E8527D] transition-colors"
                    />
                  </div>
                </div>

                <div className="py-2 flex justify-center">
                  <CassetteShell
                    patternId={selectedPatternId}
                    tapeTitle={tapeTitle}
                    recipientName={effectiveRecipientName}
                    isPlaying={false}
                    size="md"
                  />
                </div>

                {/* 18 Pattern Swatches */}
                <div className="bg-white p-4 sm:p-5 rounded-[24px] border border-[#F5CAD6] shadow-2xs space-y-3.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-[#736065]">
                      Pattern:{" "}
                      <span className="font-bold text-[#1F1619]">{selectedPattern.name}</span>
                    </span>
                    <span className="text-xs font-medium text-[#857276] tabular-nums">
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
                            isSelected ? "ring-2 ring-[#E8527D] ring-offset-2 scale-110 shadow-sm" : ""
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

              {/* Right Column: J-Card Tracklist Preview & Liner Note */}
              <div className="lg:col-span-5 space-y-4">
                <div className="relative rounded-[24px] bg-[#FFFDF7] border border-[#E6D6BE] shadow-[0_14px_34px_-16px_rgba(92,56,34,0.16)] p-5 overflow-hidden">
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
                        <p className="text-[11px] font-medium text-[#8C6D56]">Tracklist J-Card</p>
                        <h4 className="font-heading font-bold text-base text-[#1F1619] truncate">
                          {tapeTitle || "Late Night Drives"}
                        </h4>
                      </div>
                      <span className="text-xs font-semibold text-[#D13D68] tabular-nums shrink-0">
                        {draftTracks.length} / {MAX_TRACKS}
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
                                {i < 3 ? `A${i + 1}` : `B${i - 2}`}
                              </span>
                              <span className="font-semibold text-[#1F1619] truncate">{tr.title}</span>
                            </div>
                            <span className="text-[11px] text-[#8C6D56] shrink-0">
                              {tr.artist || "Track"}
                            </span>
                          </div>
                        ))
                      ) : (
                        ["A1", "A2", "A3", "B1", "B2", "B3"].map((slot, i) => (
                          <div
                            key={slot}
                            className="flex items-center justify-between py-1.5 border-b border-dashed border-[#E8DACA] text-[#9A7E68]"
                          >
                            <span className="font-mono font-semibold text-[#C2A48B]">{slot}</span>
                            <span className="font-medium">
                              {i < 3 ? `Side A · Song ${i + 1}` : `Side B · Song ${i - 2}`}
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
                        className="w-full py-2.5 rounded-full bg-white hover:bg-[#FFF4F7] border border-[#E5D2B8] hover:border-[#E8527D]/55 text-[#1F1619] text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                      >
                        <PikaIcon icon={PlusDuoStrokeIcon} size={14} className="text-[#E8527D]" />
                        <span>{draftTracks.length > 0 ? "Edit tracklist" : "Add songs to tracklist"}</span>
                      </button>
                    </div>
                  </div>
                </div>

                <div className="p-4 rounded-[22px] bg-white border border-[#F5CAD6] flex items-center justify-between gap-3 shadow-2xs">
                  <div className="min-w-0">
                    <p className="text-[11px] font-medium text-[#857276]">Attached liner note</p>
                    <p className="text-sm font-medium text-[#1F1619] truncate mt-0.5">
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
                whileHover={prefersReducedMotion ? undefined : { scale: 1.02, y: -1 }}
                whileTap={prefersReducedMotion ? undefined : { scale: 0.97 }}
                onClick={() => setCurrentStep(2)}
                className="inline-flex items-center gap-2 px-8 py-3.5 rounded-full bg-gradient-to-b from-[#F0628C] to-[#D13D68] text-white font-semibold text-sm tracking-tight shadow-[0_12px_26px_-8px_rgba(209,61,104,0.48)] cursor-pointer"
              >
                <span>Next: Add songs</span>
                <PikaIcon icon={ArrowRightDuoStrokeIcon} size={16} />
              </motion.button>
            </div>
          </motion.div>
        )}

        {/* ── STEP 2: BUILD YOUR TRACKLIST ── */}
        {currentStep === 2 && (
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-6"
          >
            <div className="py-2">
              <CassetteJewelCase
                patternId={selectedPatternId}
                title={tapeTitle}
                recipientName={effectiveRecipientName}
                songs={draftTracks}
              />
            </div>

            <div className="max-w-lg mx-auto bg-white p-5 sm:p-6 rounded-[26px] border border-[#F5CAD6] shadow-[0_12px_30px_-14px_rgba(54,28,22,0.16)] space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-[#1F1619]">
                  Add a song (YouTube or YouTube Music)
                </span>
                <span className="text-xs font-semibold text-[#D13D68] tabular-nums">
                  {draftTracks.length} / {MAX_TRACKS} tracks
                </span>
              </div>

              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <input
                    type="url"
                    value={youtubeInput}
                    onChange={(e) => handleYoutubeInputChange(e.target.value)}
                    onBlur={() => void fetchYoutubeMetaFor(youtubeInput)}
                    placeholder="Paste YouTube link (auto-fills title & artist)..."
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FFF5F8] border border-[#DFD3C3] text-sm text-[#1F1619] outline-none focus:border-[#E8527D] transition-colors pr-9"
                  />
                  {fetchingMeta && (
                    <div className="absolute right-3 top-3 text-[#E8527D]">
                      <Loader2 className="w-4 h-4 animate-spin" />
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    lastFetchedUrlRef.current = "";
                    void fetchYoutubeMetaFor(youtubeInput);
                  }}
                  disabled={!youtubeInput.trim() || fetchingMeta}
                  className="px-4 py-2.5 rounded-xl bg-[#FFF4F7] hover:bg-[#FFE4EC] border border-[#F5CAD6] disabled:opacity-40 text-xs font-semibold text-[#1F1619] transition-colors cursor-pointer"
                >
                  Fetch
                </button>
              </div>

              {metaError && (
                <p role="alert" className="text-xs font-medium text-[#D13D68]">
                  {metaError}
                </p>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  value={manualTitle}
                  onChange={(e) => setManualTitle(e.target.value)}
                  placeholder="Song title"
                  maxLength={120}
                  className="px-3.5 py-2.5 rounded-xl bg-[#FFF5F8] border border-[#DFD3C3] text-base sm:text-xs font-medium text-[#1F1619] outline-none focus:border-[#E8527D]"
                />
                <input
                  type="text"
                  value={manualArtist}
                  onChange={(e) => setManualArtist(e.target.value)}
                  placeholder="Artist"
                  maxLength={80}
                  className="px-3.5 py-2.5 rounded-xl bg-[#FFF5F8] border border-[#DFD3C3] text-xs font-medium text-[#1F1619] outline-none focus:border-[#E8527D]"
                />
              </div>

              <input
                type="text"
                value={manualDedication}
                onChange={(e) => setManualDedication(e.target.value)}
                placeholder="Optional: why you picked this song for them..."
                maxLength={140}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#FFFDF8] border border-[#E6D6BE] text-xs text-[#1F1619] placeholder:text-[#9A7E68] outline-none focus:border-[#E8527D]"
              />

              <button
                type="button"
                onClick={handleAddTrack}
                disabled={draftTracks.length >= MAX_TRACKS || (!manualTitle.trim() && !youtubeInput.trim())}
                className="w-full py-2.5 rounded-full bg-gradient-to-b from-[#F0628C] to-[#D13D68] disabled:opacity-40 text-white text-xs font-semibold flex items-center justify-center gap-1.5 shadow-xs transition-all cursor-pointer"
              >
                <PikaIcon icon={PlusDuoStrokeIcon} size={15} />
                <span>Add to {draftTracks.length < 3 ? `Side A (A${draftTracks.length + 1})` : `Side B (B${draftTracks.length - 2})`}</span>
              </button>

              {draftTracks.length > 0 && (
                <div className="space-y-2 pt-3 border-t border-[#F5CAD6]/70">
                  {draftTracks.map((tr, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-[#FFF5F8] border border-[#F5CAD6] text-xs"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 truncate">
                          <span className="font-mono text-[#E8527D] font-bold shrink-0">
                            {idx < 3 ? `A${idx + 1}` : `B${idx - 2}`}
                          </span>
                          <span className="font-semibold text-[#1F1619] truncate">{tr.title}</span>
                          {tr.artist && (
                            <span className="text-[#736065] truncate">· {tr.artist}</span>
                          )}
                        </div>
                        {tr.dedication && (
                          <p className="text-[11px] text-[#8C6D56] truncate mt-0.5 pl-6">
                            &ldquo;{tr.dedication}&rdquo;
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-0.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleMoveTrack(idx, -1)}
                          disabled={idx === 0}
                          className="p-1 text-[#857276] hover:text-[#1F1619] disabled:opacity-25 cursor-pointer"
                          title="Move up"
                          aria-label={`Move ${tr.title} up`}
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleMoveTrack(idx, 1)}
                          disabled={idx === draftTracks.length - 1}
                          className="p-1 text-[#857276] hover:text-[#1F1619] disabled:opacity-25 cursor-pointer"
                          title="Move down"
                          aria-label={`Move ${tr.title} down`}
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRemoveTrack(idx)}
                          className="p-1 text-[#857276] hover:text-[#D13D68] transition-colors cursor-pointer"
                          title="Remove track"
                          aria-label={`Remove ${tr.title}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="flex items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => setCurrentStep(1)}
                className="inline-flex items-center gap-1.5 px-6 py-3 rounded-full bg-white border border-[#F5CAD6] text-[#59474C] hover:text-[#1F1619] font-semibold text-sm transition-colors cursor-pointer"
              >
                <PikaIcon icon={ArrowLeftDuoStrokeIcon} size={15} />
                <span>Back</span>
              </button>

              <motion.button
                type="button"
                whileHover={draftTracks.length > 0 && !prefersReducedMotion ? { scale: 1.02 } : undefined}
                whileTap={draftTracks.length > 0 && !prefersReducedMotion ? { scale: 0.97 } : undefined}
                onClick={() => setCurrentStep(3)}
                disabled={draftTracks.length === 0}
                className="inline-flex items-center gap-2 px-8 py-3 rounded-full bg-gradient-to-b from-[#F0628C] to-[#D13D68] disabled:opacity-40 text-white font-semibold text-sm shadow-[0_10px_24px_-8px_rgba(209,61,104,0.48)] cursor-pointer"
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
            initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-6"
          >
            <div className="py-2">
              <NotebookNoteCard
                value={noteContent}
                onChange={setNoteContent}
                maxLength={280}
                placeholder="Write a personal liner note for your favorite person..."
                senderName={profile?.display_name || user?.user_metadata?.name || user?.email?.split("@")[0]}
              />
            </div>

            <div className="flex items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => setCurrentStep(2)}
                className="inline-flex items-center gap-1.5 px-6 py-3 rounded-full bg-white border border-[#F5CAD6] text-[#59474C] hover:text-[#1F1619] font-semibold text-sm transition-colors cursor-pointer"
              >
                <PikaIcon icon={ArrowLeftDuoStrokeIcon} size={15} />
                <span>Back</span>
              </button>

              <motion.button
                type="button"
                whileHover={prefersReducedMotion ? undefined : { scale: 1.02 }}
                whileTap={prefersReducedMotion ? undefined : { scale: 0.97 }}
                onClick={() => void handleSaveAndShare()}
                disabled={savingMixtape || draftTracks.length === 0}
                className="inline-flex items-center gap-2 px-8 py-3 rounded-full bg-gradient-to-b from-[#F0628C] to-[#D13D68] disabled:opacity-60 text-white font-semibold text-sm shadow-[0_10px_24px_-8px_rgba(209,61,104,0.48)] cursor-pointer"
              >
                {savingMixtape ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Saving mixtape...</span>
                  </>
                ) : (
                  <>
                    <span>{pair ? "Save & gift to partner" : "Finish & load deck"}</span>
                    <PikaIcon icon={SparkleAi01DuoStrokeIcon} size={16} />
                  </>
                )}
              </motion.button>
            </div>
          </motion.div>
        )}

        {/* ── STEP 4: GIFT UNWRAP & LIVE CASSETTE DECK ── */}
        {currentStep === 4 && (
          <AnimatePresence mode="wait">
            {isRecipientView && !isCaseOpened ? (
              /* Recipient Closed Acrylic Jewel Case Unwrap */
              <motion.div
                key="recipient-case-closed"
                initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: -12 }}
                transition={{ duration: 0.36, ease: [0.22, 1, 0.36, 1] }}
                className="max-w-md mx-auto flex flex-col items-center gap-6 pt-6"
              >
                <CassetteJewelCase
                  patternId={selectedPatternId}
                  title={tapeTitle}
                  recipientName={effectiveRecipientName}
                  songs={draftTracks}
                  peekingNote={noteContent}
                  onPeekingNoteClick={() => setShowFullNoteModal(true)}
                />

                <motion.button
                  type="button"
                  whileHover={prefersReducedMotion ? undefined : { scale: 1.02 }}
                  whileTap={prefersReducedMotion ? undefined : { scale: 0.97 }}
                  onClick={() => {
                    const sound = beginMaterialSound();
                    sound("wax");
                    setIsCaseOpened(true);
                  }}
                  className="inline-flex items-center gap-2 px-8 py-3.5 rounded-full bg-gradient-to-b from-[#F0628C] to-[#D13D68] text-white font-semibold text-sm shadow-[0_12px_28px_-8px_rgba(209,61,104,0.5)] cursor-pointer"
                >
                  <PikaIcon icon={MusicBeamNoteDuoStrokeIcon} size={16} />
                  <span>Open case &amp; load tape</span>
                </motion.button>
              </motion.div>
            ) : (
              /* Live Cassette Listening Deck (Shows YOUR custom spinning CassetteShell!) */
              <motion.div
                key="live-cassette-deck"
                initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
                className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start pt-2"
              >
                {/* Left Column: Shared Earbuds Pocket Player / Live Cassette Deck + Retro Audio Player */}
                <div className="lg:col-span-6 space-y-4">
                  {/* Tactile Deck View Switcher + Side Flip */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div
                      role="tablist"
                      aria-label="Listening deck style"
                      className="inline-flex p-1 rounded-full bg-white border border-[#F5CAD6] shadow-2xs"
                    >
                      <button
                        type="button"
                        role="tab"
                        aria-selected={deckMode === "pocket"}
                        onClick={() => setDeckMode("pocket")}
                        className={`px-3.5 py-1.5 rounded-full text-xs font-heading font-bold transition-colors cursor-pointer ${
                          deckMode === "pocket"
                            ? "bg-[#E8527D] text-white shadow-2xs"
                            : "text-[#736065] hover:text-[#1F1619]"
                        }`}
                      >
                        Shared Player
                      </button>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={deckMode === "cassette"}
                        onClick={() => setDeckMode("cassette")}
                        className={`px-3.5 py-1.5 rounded-full text-xs font-heading font-bold transition-colors cursor-pointer ${
                          deckMode === "cassette"
                            ? "bg-[#E8527D] text-white shadow-2xs"
                            : "text-[#736065] hover:text-[#1F1619]"
                        }`}
                      >
                        Cassette
                      </button>
                    </div>

                    {hasSideB && (
                      <button
                        type="button"
                        onClick={handleFlipTapeSide}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#FFF4F7] hover:bg-[#FFE4EC] border border-[#F5CAD6] text-xs font-semibold text-[#D13D68] transition-colors cursor-pointer"
                      >
                        <PikaIcon icon={RefreshDuoStrokeIcon} size={13} />
                        <span>Flip to Side {activeSide === "A" ? "B" : "A"}</span>
                      </button>
                    )}
                  </div>

                  {deckMode === "pocket" ? (
                    <PocketListeningDeck
                      tapeTitle={tapeTitle || "Mixtape for you"}
                      trackTitle={activeTrack?.title || tapeTitle || "Your Mixtape"}
                      trackArtist={activeTrack?.artist}
                      trackDedication={activeTrack?.dedication}
                      thumbnailUrl={
                        activeTrack?.thumbnail_url ||
                        (extractYouTubeId(activeTrack?.youtube_url)
                          ? `https://i.ytimg.com/vi/${extractYouTubeId(activeTrack?.youtube_url)}/hqdefault.jpg`
                          : null)
                      }
                      side={activeSide}
                      trackSlotLabel={
                        activeSongIndex < 3
                          ? `SIDE A · TRACK ${activeSongIndex + 1}`
                          : `SIDE B · TRACK ${activeSongIndex - 2}`
                      }
                      isPlaying={isPlaying}
                      selfName={profile?.display_name || "You"}
                      partnerName={partner?.display_name || effectiveRecipientName || "Partner"}
                      partnerListening={partnerListening}
                      onTogglePlay={() => audioControlRef.current?.togglePlay()}
                      onPrev={() => audioControlRef.current?.prev()}
                      onNext={() => audioControlRef.current?.next()}
                    />
                  ) : (
                    <div className="rounded-[28px] bg-white/85 border border-[#F5CAD6] p-5 sm:p-6 shadow-[0_16px_40px_-18px_rgba(54,28,22,0.18)] flex flex-col items-center gap-4">
                      <CassetteShell
                        patternId={selectedPatternId}
                        tapeTitle={tapeTitle}
                        recipientName={effectiveRecipientName}
                        isPlaying={isPlaying}
                        side={activeSide}
                        size="md"
                      />

                      <div className="w-full flex items-center justify-between gap-3 pt-1">
                        <span className="text-xs font-semibold text-[#736065]">
                          Playing <strong className="text-[#1F1619]">Side {activeSide}</strong>
                        </span>
                        <span className="text-[11px] font-mono text-[#857276]">
                          {partnerListening
                            ? `${partner?.display_name || "Partner"} is listening`
                            : "Stereo · Pairfect Deck"}
                        </span>
                      </div>

                      {activeTrack?.dedication && (
                        <div className="w-full rounded-2xl bg-[#FFFDF8] border border-[#E6D6BE] px-4 py-3 text-center">
                          <p className="text-xs font-medium text-[#59474C] leading-relaxed">
                            &ldquo;{activeTrack.dedication}&rdquo;
                          </p>
                        </div>
                      )}
                    </div>
                  )}

                  {playerTracks.length > 0 ? (
                    <RetroAudioPlayer
                      controlRef={audioControlRef}
                      tracks={playerTracks}
                      currentIndex={activeSongIndex}
                      onTrackChange={(idx) => setActiveSongIndex(idx)}
                      onPlaybackStateChange={(playing) => setIsPlaying(playing)}
                    />
                  ) : (
                    <div className="max-w-md mx-auto p-4 rounded-2xl bg-white border border-[#F5CAD6] text-center text-sm text-[#736065]">
                      No songs in this mixtape yet. Click &ldquo;Edit mixtape&rdquo; to add tracks.
                    </div>
                  )}
                </div>

                {/* Right Column: Interactive J-Card Tracklist + Peeking Liner Note + Actions */}
                <div className="lg:col-span-6 space-y-6 pt-8 lg:pt-10">
                  <CassetteJewelCase
                    patternId={selectedPatternId}
                    title={tapeTitle}
                    recipientName={effectiveRecipientName}
                    songs={draftTracks}
                    activeSongIndex={activeSongIndex}
                    isPlaying={isPlaying}
                    onSelectSong={(idx) => setActiveSongIndex(idx)}
                    peekingNote={noteContent}
                    onPeekingNoteClick={() => setShowFullNoteModal(true)}
                  />

                  <CoverExport key={activeMixtape?.id ?? "draft"} title={tapeTitle}
                    recipient={effectiveRecipientName} pattern={selectedPattern} tracks={draftTracks.length} />

                  <div className="max-w-[460px] mx-auto flex flex-col sm:flex-row items-center justify-center gap-3">
                    {isRecipientView ? (
                      <button
                        type="button"
                        onClick={handleCreateNew}
                        className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3 rounded-full bg-gradient-to-b from-[#F0628C] to-[#D13D68] text-white font-semibold text-sm shadow-[0_10px_24px_-8px_rgba(209,61,104,0.48)] transition-transform active:scale-95 cursor-pointer"
                      >
                        <PikaIcon icon={HeartDuoStrokeIcon} size={15} />
                        <span>Make a mixtape in return</span>
                      </button>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={handleCopyLink}
                          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full bg-gradient-to-b from-[#F0628C] to-[#D13D68] text-white font-semibold text-sm shadow-[0_10px_24px_-8px_rgba(209,61,104,0.48)] transition-transform active:scale-95 cursor-pointer"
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
                          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full bg-white hover:bg-[#FFF4F7] text-[#1F1619] font-semibold text-sm border border-[#F5CAD6] transition-colors cursor-pointer"
                        >
                          <PikaIcon icon={RefreshDuoStrokeIcon} size={15} className="text-[#E8527D]" />
                          <span>Edit mixtape</span>
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        )}

        {/* Full Liner Note Modal */}
        <AnimatePresence>
          {showFullNoteModal && (
            <div
              className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs"
              onClick={() => setShowFullNoteModal(false)}
            >
              <motion.div
                initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                onClick={(e) => e.stopPropagation()}
                className="relative max-w-lg w-full"
              >
                <button
                  type="button"
                  onClick={() => setShowFullNoteModal(false)}
                  aria-label="Close liner note"
                  className="absolute -top-3 -right-3 z-30 w-9 h-9 rounded-full bg-[#1F1619] text-white flex items-center justify-center shadow-md cursor-pointer"
                >
                  <PikaIcon icon={MultipleCrossCancelDuoStrokeIcon} size={16} />
                </button>
                <NotebookNoteCard
                  readOnly
                  value={noteContent}
                  senderName={isRecipientView ? (partner?.display_name || "Your partner") : (profile?.display_name || user?.user_metadata?.name || "You")}
                />
              </motion.div>
            </div>
          )}
        </AnimatePresence>
      </main>
      <ConfirmDialog
        open={Boolean(pendingDeleteTapeId)}
        title="Delete this mixtape?"
        description="This cassette and its tracklist will be permanently removed from your shared collection."
        confirmLabel="Delete mixtape"
        destructive
        busy={Boolean(deletingTapeId)}
        onConfirm={executeDeleteSavedTape}
        onCancel={() => setPendingDeleteTapeId(null)}
      />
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
