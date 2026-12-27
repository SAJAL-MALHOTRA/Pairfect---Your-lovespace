"use client";

import React, { useState, useEffect, useRef, useMemo, useCallback, Suspense } from "react";
import Link from "next/link";
import { useAuth } from "@/components/providers/auth-provider";
import {
  ArrowLeft,
  Radio,
  Mic,
  ListMusic,
  Play,
  Pause,
  RotateCcw,
  Loader2,
  Plus,
} from "lucide-react";
import { PairfectLogo } from "@/components/ui/pairfect-logo";
import { toast } from "@/components/ui/toast";
import { PikaIcon } from "@pikaicons/react";
import {
  ArrowLeftDuoStrokeIcon,
  BookmarkDuoStrokeIcon,
  PlusDuoStrokeIcon,
} from "@pikaicons/core-free";
import { RetroRadio } from "@/components/whisper/retro-radio";
import { WhisperRecorderModal } from "@/components/whisper/whisper-recorder-modal";
import { WhisperArchiveDrawer } from "@/components/whisper/whisper-archive-drawer";
import { WhisperNote, DEFAULT_FREQUENCY, PRESET_STATIONS, MOOD_TAG_LABELS } from "@/lib/whisper/types";
import { playRadioClick, setRadioMuted } from "@/lib/whisper/audio-fx";
import {
  decryptAudioBuffer,
  fetchTransportPairKey,
  notifyVaultUnlocked,
  resolvePairKey,
  savePairKey,
  syncCodeTransportEnvelope,
  VAULT_UNLOCKED_EVENT,
} from "@/lib/crypto/e2ee";
import { RecoveryPhraseModal } from "@/components/vault/recovery-phrase-modal";

function sanitizeWhisper(raw: Record<string, unknown>): WhisperNote | null {
  if (typeof raw.id !== "string" || raw.id.startsWith("seed-") ||
      typeof raw.audio_url !== "string" || raw.audio_url === "/whisper-chime.wav" ||
      typeof raw.pair_id !== "string") return null;
  return {
    id: raw.id, pair_id: raw.pair_id, sender_id: String(raw.sender_id || ""),
    sender_name: String(raw.sender_name || "Partner"), frequency: Number.isFinite(Number(raw.frequency)) ? Math.round(Number(raw.frequency) * 10) / 10 : DEFAULT_FREQUENCY,
    title: String(raw.title || "Whisper"), audio_url: raw.audio_url, duration: Number(raw.duration) || 0,
    mood_tag: Object.hasOwn(MOOD_TAG_LABELS, String(raw.mood_tag)) ? raw.mood_tag as WhisperNote["mood_tag"] : "romantic",
    listened_at: typeof raw.listened_at === "string" ? raw.listened_at : null,
    created_at: typeof raw.created_at === "string" ? raw.created_at : "",
  };
}

function WhisperContent() {
  const { user, profile, pair, loading: authLoading } = useAuth();
  const pairId = user && pair?.status === "active" && (pair.user_a_id === user.id || pair.user_b_id === user.id) ? pair.id : undefined;
  const [frequency, setFrequency] = useState(DEFAULT_FREQUENCY);
  const [whispers, setWhispers] = useState<WhisperNote[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isMuted, setIsMuted] = useState(false);
  const [audioState, setAudioState] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const [playbackAttempt, setPlaybackAttempt] = useState(0);
  const [isRecorderOpen, setIsRecorderOpen] = useState(false);
  const [isArchiveOpen, setIsArchiveOpen] = useState(false);
  const [showVaultModal, setShowVaultModal] = useState(false);
  const [audioErrorReason, setAudioErrorReason] = useState<string | null>(null);
  const syncedTransportRef = useRef<string | null>(null);
  const suppressSelfUnlockRef = useRef(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const fetchController = useRef<AbortController | null>(null);
  const revision = useRef(0);
  const scopedWhispers = useMemo(() => user ? whispers.filter(note => note.pair_id === pairId) : [], [whispers, pairId, user]);

  const fetchWhispers = useCallback(async () => {
    if (!pairId || !user) return;
    fetchController.current?.abort();
    const controller = new AbortController();
    fetchController.current = controller;
    const currentRevision = revision.current;
    try {
      const response = await fetch(`/api/whisper?pairId=${encodeURIComponent(pairId)}`, { cache: "no-store", signal: controller.signal });
      const data = await response.json();
      if (!response.ok || !Array.isArray(data)) throw new Error(data.error || "Could not load your whispers.");
      if (controller.signal.aborted || currentRevision !== revision.current) return;
      setWhispers(data.map(sanitizeWhisper).filter((note): note is WhisperNote => note !== null && note.pair_id === pairId));
      setLoadError(null);
    } catch (error) {
      if (!controller.signal.aborted) setLoadError(error instanceof Error ? error.message : "Could not load your whispers.");
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, [pairId, user]);

  useEffect(() => {
    revision.current += 1;
    const initial = window.setTimeout(() => { void fetchWhispers(); }, 0);
    const refresh = () => { if (document.visibilityState === "visible") void fetchWhispers(); };
    const timer = window.setInterval(refresh, 15000);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      fetchController.current?.abort();
      window.clearTimeout(initial);
      window.clearInterval(timer);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [fetchWhispers]);

  const activeWhisper = useMemo(() => {
    const matches = scopedWhispers.filter(note => Math.abs(note.frequency - frequency) < 0.05);
    return matches.find(note => note.id === selectedId) || matches[0] || null;
  }, [scopedWhispers, frequency, selectedId]);
  const currentStation = PRESET_STATIONS.find(station => Math.abs(station.frequency - frequency) < 0.05);
  const handleFrequencyChange = (value: number) => {
    if (!Number.isFinite(value)) return;
    setFrequency(value);
    setSelectedId(null);
  };
  const handleSelectWhisper = (note: WhisperNote) => {
    setSelectedId(note.id);
    if (Number.isFinite(note.frequency)) setFrequency(note.frequency);
  };
  const handleMarkListened = useCallback(async (note: WhisperNote) => {
    if (note.sender_id === user?.id || note.listened_at) return;
    try {
      const response = await fetch("/api/whisper", {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: note.id, listened: true }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not save the listen receipt.");
      revision.current += 1;
      setWhispers(previous => previous.map(item => item.id === note.id ? { ...item, listened_at: data.listened_at } : item));
    } catch (error) { setActionError(error instanceof Error ? error.message : "Could not save the listen receipt."); }
  }, [user?.id]);

  // Keep refreshed URLs and receipts available without restarting the same recording on every poll.
  const latestNote = useRef<WhisperNote | null>(null);
  const receiptHandler = useRef(handleMarkListened);
  useEffect(() => { latestNote.current = activeWhisper; receiptHandler.current = handleMarkListened; }, [activeWhisper, handleMarkListened]);
  useEffect(() => {
    if (!pairId) return;
    const onUnlocked = (e: Event) => {
      if (suppressSelfUnlockRef.current) return;
      const detail = (e as CustomEvent<{ pairId?: string }>).detail;
      if (detail?.pairId && detail.pairId !== pairId) return;
      setAudioErrorReason(null);
      setPlaybackAttempt((n) => n + 1);
    };
    window.addEventListener(VAULT_UNLOCKED_EVENT, onUnlocked);
    return () => window.removeEventListener(VAULT_UNLOCKED_EVENT, onUnlocked);
  }, [pairId]);

  const activeId = activeWhisper?.id;
  useEffect(() => {
    const audio = new Audio();
    audioRef.current = audio;
    const note = latestNote.current;
    let cancelled = false;
    let objectUrl: string | null = null;
    const controller = new AbortController();
    const onFailure = () => { if (!cancelled) { setAudioState("error"); setIsPlaying(false); } };
    audio.onloadedmetadata = () => {
      if (cancelled) return;
      if (Number.isFinite(audio.duration) && audio.duration > 0) setDuration(audio.duration);
      setAudioState("ready");
    };
    audio.ontimeupdate = () => { if (!cancelled) setCurrentTime(audio.currentTime); };
    audio.onplay = () => { if (!cancelled) setIsPlaying(true); };
    audio.onpause = () => { if (!cancelled) setIsPlaying(false); };
    audio.onended = () => { if (!cancelled && note) { setIsPlaying(false); void receiptHandler.current(note); } };
    audio.onerror = onFailure;
    const load = async () => {
      if (!note) return;
      try {
        const url = note.audio_url;
        if (url.startsWith("enc:v1:") || url.includes(".enc")) {
          if (!pairId) throw new Error("Missing private space");
          suppressSelfUnlockRef.current = true;
          const key = await resolvePairKey(pairId, pair?.invite_code);
          suppressSelfUnlockRef.current = false;
          if (!key) {
            if (!cancelled) setAudioErrorReason("vault");
            throw new Error("Missing vault key");
          }
          let encrypted: ArrayBuffer;
          if (url.startsWith("enc:v1:")) {
            encrypted = Uint8Array.from(atob(url.slice(7)), character => character.charCodeAt(0)).buffer;
          } else {
            const response = await fetch(url, { signal: controller.signal });
            if (!response.ok) throw new Error("Audio download failed");
            encrypted = await response.arrayBuffer();
          }
          let decrypted: Blob;
          try {
            decrypted = await decryptAudioBuffer(encrypted, key);
            if (
              note.sender_id === user?.id &&
              pair?.invite_code &&
              syncedTransportRef.current !== pairId
            ) {
              syncedTransportRef.current = pairId;
              void syncCodeTransportEnvelope(pairId, pair.invite_code, key);
            }
          } catch (decryptErr) {
            const transportKey = await fetchTransportPairKey(pairId, pair?.invite_code);
            if (transportKey) {
              decrypted = await decryptAudioBuffer(encrypted, transportKey);
              await savePairKey(pairId, transportKey);
              suppressSelfUnlockRef.current = true;
              notifyVaultUnlocked(pairId);
              suppressSelfUnlockRef.current = false;
            } else {
              if (!cancelled) setAudioErrorReason("vault");
              throw decryptErr;
            }
          }
          if (cancelled) return;
          // Detect container by raw magic bytes (avoids UTF-8 multi-byte offset shifting on MP4 box sizes).
          const header = new Uint8Array(await decrypted.slice(0, 12).arrayBuffer());
          const isMp4 = header.length >= 8 && header[4] === 0x66 && header[5] === 0x74 && header[6] === 0x79 && header[7] === 0x70; // "ftyp"
          const isOgg = header.length >= 4 && header[0] === 0x4f && header[1] === 0x67 && header[2] === 0x67 && header[3] === 0x53; // "OggS"
          const mime = isMp4 ? "audio/mp4" : isOgg ? "audio/ogg" : "audio/webm";
          objectUrl = URL.createObjectURL(new Blob([decrypted], { type: mime }));
          if (cancelled) { URL.revokeObjectURL(objectUrl); return; }
          audio.src = objectUrl;
        } else {
          if (!url.startsWith("https://") && !url.startsWith("data:audio/")) throw new Error("Invalid audio source");
          audio.src = url;
        }
        if (!cancelled) {
          audio.load();
          setAudioState("ready");
        }
      } catch { onFailure(); }
    };
    const timer = window.setTimeout(() => {
      setIsPlaying(false); setCurrentTime(0); setDuration(note?.duration || 0);
      setAudioErrorReason(null);
      setAudioState(note ? "loading" : "idle");
      void load();
    }, 0);
    return () => {
      window.clearTimeout(timer);
      cancelled = true;
      controller.abort();
      audio.onplay = audio.onpause = audio.onended = audio.onerror = audio.ontimeupdate = audio.onloadedmetadata = null;
      audio.pause();
      audio.removeAttribute("src");
      audio.load();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [activeId, pairId, pair?.invite_code, user?.id, playbackAttempt]);

  useEffect(() => {
    if (audioRef.current) audioRef.current.muted = isMuted;
    setRadioMuted(isMuted);
    return () => setRadioMuted(false);
  }, [isMuted, activeId, playbackAttempt]);
  const playAudio = async (restart = false) => {
    const audio = audioRef.current;
    if (!audio || audioState !== "ready") return;
    if (restart) audio.currentTime = 0;
    try { await audio.play(); }
    catch (err: unknown) {
      if ((err as { name?: string })?.name === "AbortError") return;
      if (audioRef.current === audio) setAudioState("error");
    }
  };
  const handleTogglePlay = () => {
    if (isPlaying) audioRef.current?.pause();
    else void playAudio();
  };
  const handleReplay = () => { void playAudio(true); };
  const handleSeek = (event: React.ChangeEvent<HTMLInputElement>) => {
    const audio = audioRef.current;
    if (!audio || audioState !== "ready") return;
    const value = Math.min(duration, Math.max(0, Number(event.target.value)));
    if (Number.isFinite(value)) { audio.currentTime = value; setCurrentTime(value); }
  };
  const handleDeleteWhisper = async (id: string): Promise<boolean> => {
    setActionError(null);
    try {
      const response = await fetch(`/api/whisper?id=${encodeURIComponent(id)}`, { method: "DELETE" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not delete this whisper.");
      revision.current += 1;
      setWhispers(previous => previous.filter(note => note.id !== id));
      return true;
    } catch (error) {
      const msg = error instanceof Error ? error.message : "Could not delete this whisper.";
      setActionError(msg);
      toast.error(msg);
      return false;
    }
  };
  const handleBroadcastSuccess = (note: WhisperNote) => {
    revision.current += 1;
    setWhispers(previous => [note, ...previous.filter(item => item.id !== note.id)]);
    handleSelectWhisper(note);
    toast.success(`Whisper broadcast on ${Number(note.frequency || 91.7).toFixed(1)} FM!`);
  };
  const openRecorder = () => {
    audioRef.current?.pause();
    if (pairId) {
      setIsRecorderOpen(true);
    } else {
      toast.info("Connect with your partner first to broadcast voice whispers on Whisper Radio.");
    }
  };
  const formatTime = (seconds: number) => {
    if (isNaN(seconds) || seconds < 0) return "00:00";
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  };

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)] pb-36 sm:pb-40 paper-grain">
      {/* Clean Sanctuary Sticky Header with PairfectLogo */}
      <header className="sticky top-0 z-30 backdrop-blur-md bg-white/90 border-b border-[#F5CAD6]/80 px-4 py-3 sm:px-8">
        <div className="max-w-4xl mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              href="/dashboard"
              className="w-9 h-9 rounded-full bg-[#FFF4F7] border border-[#F5CAD6] hover:border-[#E8527D]/60 text-[#59474C] hover:text-[#1F1619] flex items-center justify-center transition-colors shrink-0"
              title="Back to Dashboard"
              aria-label="Back to Dashboard"
            >
              <PikaIcon icon={ArrowLeftDuoStrokeIcon} size={16} />
            </Link>
            <Link href="/dashboard" className="group inline-flex items-center gap-2.5 min-w-0">
              <PairfectLogo size="sm" />
              <span className="hidden sm:inline-block h-4 w-px bg-[#F5CAD6]" />
              <span className="hidden sm:inline text-xs font-semibold text-[#736065] tracking-tight truncate">
                Whisper Radio
              </span>
            </Link>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                playRadioClick();
                setIsArchiveOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white hover:bg-[#FFF4F7] text-xs font-semibold text-[#1F1619] shadow-2xs border border-[#F5CAD6] hover:border-[#E8527D]/60 transition-colors cursor-pointer"
            >
              <PikaIcon icon={BookmarkDuoStrokeIcon} size={14} className="text-[#E8527D]" />
              <span>Whispers ({scopedWhispers.length})</span>
            </button>

            <button
              type="button"
              onClick={() => {
                playRadioClick();
                openRecorder();
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-gradient-to-b from-[#F0628C] to-[#D13D68] text-white text-xs font-semibold shadow-xs transition-transform active:scale-95 cursor-pointer"
            >
              <PikaIcon icon={PlusDuoStrokeIcon} size={14} />
              <span>Drop whisper</span>
            </button>
          </div>
        </div>
      </header>

      {/* ─── MAIN STAGE: RETRO RADIO ATOP COZY DESK ─── */}
      {(loadError || actionError) && <div role="alert" className="max-w-3xl mx-auto mt-4 px-4 text-sm text-red-700">
        {loadError || actionError} <button type="button" className="underline" onClick={() => { setActionError(null); void fetchWhispers(); }}>Try again</button>
      </div>}
      {!pairId && <p role="status" className="text-center mt-4 text-sm"><Link href="/onboarding" className="underline">Connect with your partner</Link> to send and receive whispers.</p>}
      {loading && pairId && <p role="status" className="text-center mt-4 text-sm">Loading whispers…</p>}
      <main className="max-w-3xl mx-auto px-4 pt-6 sm:pt-10 flex flex-col items-center">
        {/* Clean Intro */}
        <div className="text-center mb-6 space-y-1.5">
          <h2 className="font-heading font-bold text-2xl sm:text-3xl tracking-[-0.03em] text-[#1F1619]">
            Tune in to your loved one&apos;s voice
          </h2>
          <p className="text-xs sm:text-sm text-[#59474C] max-w-md mx-auto leading-relaxed">
            Turn the dial to find a whisper, then press play to hear your partner.
          </p>
        </div>

        {/* ─── RETRO RADIO DEVICE ─── */}
        <div className="w-full flex justify-center py-2">
          <RetroRadio
            frequency={frequency}
            onFrequencyChange={handleFrequencyChange}
            activeWhisper={activeWhisper}
            isPlaying={isPlaying}
            onOpenRecorder={openRecorder}
            onOpenArchive={() => setIsArchiveOpen(true)}
            whispers={scopedWhispers}
            isMuted={isMuted}
            onToggleMute={() => setIsMuted(value => !value)}
          />
        </div>

        {/* ─── ACTIVE FREQUENCY STATUS & AUDIO CONTROLS ─── */}
        {/* ─── ACTIVE FREQUENCY STATUS & AUDIO CONTROLS CAPSULE ─── */}
        <div className="w-full max-w-[560px] mt-6">
          {activeWhisper ? (
            <div className="p-5 sm:p-6 rounded-[32px] bg-white/95 backdrop-blur-xl border border-[#F5CAD6]/70 shadow-[0_16px_40px_rgba(232,82,125,0.1)] transition-all">
              {/* Header Info */}
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                    <span className="font-mono font-bold text-xs bg-[var(--burgundy)] text-white px-3 py-0.5 rounded-full shadow-xs">
                      {(Number(frequency) || 91.7).toFixed(1)} FM
                    </span>
                    <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-rose-50 text-[var(--burgundy)] border border-rose-200/80 flex items-center gap-1">
                      {(activeWhisper.mood_tag && MOOD_TAG_LABELS[activeWhisper.mood_tag]?.icon) || "♡"} {(activeWhisper.mood_tag && MOOD_TAG_LABELS[activeWhisper.mood_tag]?.label) || "Romantic Vibe"}
                    </span>
                  </div>

                  <h3 className="font-heading font-extrabold text-xl text-[var(--text)] truncate tracking-tight">
                    {activeWhisper.title}
                  </h3>

                  <p className="text-xs text-[var(--text-soft)] mt-1 flex items-center gap-2">
                    <span>From <strong className="font-semibold text-[var(--text)]">{activeWhisper.sender_name || "Partner"}</strong></span>
                    <span>•</span>
                    <span>{activeWhisper.created_at ? new Date(activeWhisper.created_at).toLocaleDateString() : "Recent"}</span>
                  </p>
                </div>

                <span className="text-xs text-[var(--text-soft)]">
                  {activeWhisper.listened_at ? "Heard ♡" : activeWhisper.sender_id === user?.id ? "Sent" : "Unheard"}
                </span>
              </div>

              <div className="mt-5">
                <label htmlFor="whisper-position" className="sr-only">Playback position</label>
                <input id="whisper-position" type="range" min="0" max={duration || 1} step="0.1"
                  value={Math.min(currentTime, duration || 1)} onChange={handleSeek} disabled={audioState !== "ready"}
                  aria-valuetext={`${formatTime(currentTime)} of ${formatTime(duration)}`}
                  className="w-full accent-[var(--burgundy)]" />
                <div className="flex justify-between text-xs font-mono tabular-nums mt-1"><span>{formatTime(currentTime)}</span><span>{formatTime(duration)}</span></div>
                {audioState === "loading" && <p role="status" className="mt-2 text-xs">Loading your recording…</p>}
                {audioState === "error" && <div role="alert" className="mt-2 text-xs text-red-700 flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
                  <span>
                    {audioErrorReason === "vault"
                      ? "This recording needs your shared Private Vault key to unlock on this device."
                      : "This recording couldn’t play. Check your connection or unlock your Private Vault if needed."}
                  </span>
                  {pairId && (
                    <button
                      type="button"
                      className="px-2.5 py-1 rounded-full bg-[#E8527D] hover:bg-[#D13D68] text-white font-semibold cursor-pointer transition-colors"
                      onClick={() => setShowVaultModal(true)}
                    >
                      Unlock Vault
                    </button>
                  )}
                  <button type="button" className="underline cursor-pointer" onClick={async () => { await fetchWhispers(); setPlaybackAttempt(value => value + 1); }}>Try again</button>
                </div>}
              </div>
              {/* Playback Actions Bar */}
              <div className="flex items-center justify-between mt-4 pt-3.5 border-t border-[var(--border)]/70">
                <div className="flex items-center gap-1.5 text-[11px] font-mono font-medium text-emerald-600 bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200/60">
                  <div className={`w-1.5 h-1.5 rounded-full ${audioState === "error" ? "bg-red-500" : "bg-emerald-500 motion-safe:animate-pulse"}`} />
                  <span>Recording selected</span>
                </div>

                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    aria-label="Replay recording from start"
                    onClick={handleReplay}
                    disabled={audioState !== "ready"}
                    className="w-9 h-9 rounded-full bg-white border border-[#F5CAD6] text-zinc-600 hover:text-[var(--text)] hover:bg-[#FFE8F0] disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center transition-transform active:scale-95 cursor-pointer shadow-xs"
                    title="Replay from start"
                  >
                    <RotateCcw className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    aria-label={isPlaying ? "Pause recording" : "Play recording"}
                    onClick={handleTogglePlay}
                    disabled={audioState !== "ready"}
                    className="w-12 h-12 rounded-full bg-[var(--burgundy)] hover:bg-[#D13D68] disabled:opacity-40 disabled:cursor-not-allowed text-white flex items-center justify-center transition-transform active:scale-95 shadow-md cursor-pointer"
                    title={isPlaying ? "Pause" : "Play"}
                  >
                    {isPlaying ? <Pause className="w-5 h-5 fill-current" /> : <Play className="w-5 h-5 fill-current ml-0.5" />}
                  </button>
                </div>

                <button
                  type="button"
                  onClick={openRecorder}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-rose-50 hover:bg-rose-100/70 border border-rose-200 text-xs font-semibold text-[var(--burgundy)] transition-all cursor-pointer"
                >
                  <Mic className="w-3.5 h-3.5" />
                  <span>Reply</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="p-6 sm:p-7 rounded-[26px] bg-white border border-[#F5CAD6] text-center shadow-2xs space-y-2.5">
              <h3 className="font-heading font-bold text-base text-[#1F1619] tabular-nums">
                {(Number(frequency) || 91.7).toFixed(1)} FM · {currentStation ? currentStation.name : "Open Airwave"}
              </h3>
              <p className="text-xs sm:text-sm text-[#59474C] max-w-sm mx-auto leading-relaxed">
                No whispers on this frequency yet. Record a voice note for your partner or dial another station.
              </p>
              <div className="pt-1">
                <button
                  type="button"
                  onClick={openRecorder}
                  className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-gradient-to-b from-[#F0628C] to-[#D13D68] text-white text-xs font-semibold shadow-[0_10px_22px_-8px_rgba(209,61,104,0.48)] transition-transform hover:scale-[1.02] active:scale-95 cursor-pointer"
                >
                  <PikaIcon icon={PlusDuoStrokeIcon} size={14} />
                  <span>Record on {(Number(frequency) || 91.7).toFixed(1)} FM</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </main>

      {/* ─── MODALS & DRAWERS ─── */}
      <WhisperRecorderModal
        key={pairId || "unpaired"}
        isOpen={isRecorderOpen}
        onClose={() => setIsRecorderOpen(false)}
        defaultFrequency={frequency}
        onBroadcastSuccess={handleBroadcastSuccess}
        pairId={pairId}
        senderName={profile?.display_name || "Partner"}
        inviteCode={pair?.invite_code}
      />

      <RecoveryPhraseModal
        isOpen={showVaultModal}
        onClose={() => setShowVaultModal(false)}
        pairId={pairId}
        inviteCode={pair?.invite_code}
        initialTab="restore"
        keyMismatch={audioErrorReason === "vault"}
        onUnlocked={() => {
          setAudioErrorReason(null);
          setPlaybackAttempt((n) => n + 1);
        }}
      />

      <WhisperArchiveDrawer
        isOpen={isArchiveOpen}
        onClose={() => setIsArchiveOpen(false)}
        whispers={scopedWhispers}
        activeWhisperId={activeId}
        onSelectWhisper={handleSelectWhisper}
        currentFrequency={frequency}
        onTuneToFrequency={handleFrequencyChange}
        onDeleteWhisper={handleDeleteWhisper}
        currentUserId={user?.id}
      />
    </div>
  );
}

class WhisperErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: Error | null }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error("Whisper error caught by boundary:", error, errorInfo);
  }

  handleReset = () => {
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[var(--bg)] flex items-center justify-center p-4">
          <div className="max-w-md w-full p-8 rounded-3xl bg-white border border-[#F5CAD6] shadow-xl text-center space-y-4">
            <div className="w-12 h-12 rounded-full bg-rose-50 border border-rose-200 flex items-center justify-center text-[var(--burgundy)] mx-auto">
              <Radio className="w-6 h-6" />
            </div>
            <h2 className="font-heading font-bold text-xl text-[var(--text)]">
              Radio Tuner Recalibrating
            </h2>
            <p className="text-xs text-[var(--text-soft)] leading-relaxed">
              We encountered a minor static blip while scanning the airwaves. Click below to recalibrate and reset your radio frequency.
            </p>
            <div className="pt-2 flex items-center justify-center gap-3">
              <button
                onClick={this.handleReset}
                className="btn-journal py-2.5 px-6 text-xs font-mono font-bold cursor-pointer"
              >
                Reset & Tune In
              </button>
              <Link
                href="/dashboard"
                className="btn-journal-ghost py-2.5 px-5 text-xs font-mono font-bold"
              >
                Dashboard
              </Link>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function WhisperPage() {
  const { user, pair } = useAuth();
  return (
    <WhisperErrorBoundary>
      <Suspense
        fallback={
          <div className="min-h-screen bg-[var(--bg)] flex items-center justify-center">
            <Loader2 className="w-6 h-6 animate-spin text-[var(--burgundy)]" />
          </div>
        }
      >
        <WhisperContent key={`${user?.id || "guest"}:${pair?.id || "unpaired"}`} />
      </Suspense>
    </WhisperErrorBoundary>
  );
}
