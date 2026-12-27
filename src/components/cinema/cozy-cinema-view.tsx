"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import { PikaIcon } from "@pikaicons/react";
import {
  ArrowRightDuoStrokeIcon,
  HeartDuoStrokeIcon,
  KeyLeftDuoStrokeIcon,
  UserLoveHeartDuoStrokeIcon,
} from "@pikaicons/core-free";
import {
  ArrowLeft,
  Check,
  Copy,
  Film,
  FolderOpen,
  Link2,
  ListVideo,
  MessageCircle,
  Mic,
  MicOff,
  Moon,
  PhoneOff,
  Play,
  Plus,
  Send,
  Share2,
  Sun,
  Trash2,
  Video,
  VideoOff,
  Volume2,
  X,
} from "lucide-react";
import { PairfectMark } from "@/components/ui/pairfect-logo";
import { CoupleBeansMascot } from "@/components/couple-mascot";
import { useAuth } from "@/components/providers/auth-provider";
import { useCinemaSync } from "@/hooks/use-cinema-sync";
import { useCinemaCall } from "@/hooks/use-cinema-call";
import { CinemaPlayer } from "./cinema-player";
import {
  CINEMA_ROOM_CODE_LENGTH,
  COZY_CINEMA_PICKS,
  derivePairCinemaCode,
  generateCinemaRoomCode,
  normalizeCinemaRoomCode,
  parseCinemaInput,
  type CinemaReactionType,
  type CinemaSource,
} from "@/lib/cinema/types";

type LoungeTab = "chat" | "queue" | "add";

const REACTION_BUTTONS: { type: CinemaReactionType; glyph: string; label: string }[] = [
  { type: "heart", glyph: "💖", label: "Love" },
  { type: "popcorn", glyph: "🍿", label: "Popcorn" },
  { type: "laugh", glyph: "😂", label: "Laugh" },
  { type: "cry", glyph: "🥹", label: "Tears" },
  { type: "clap", glyph: "👏", label: "Clap" },
];

function readHashRoomCode(): string | null {
  if (typeof window === "undefined") return null;
  const hash = window.location.hash || "";
  const match = hash.match(/room=([A-Za-z0-9]+)/i);
  return match ? normalizeCinemaRoomCode(match[1]) : null;
}

/** Derives a deterministic 4-character couple cinema room code (never leaks pair UUID) */
function deriveOpaquePairRoomCode(pairId: string): string {
  return derivePairCinemaCode(pairId);
}

export default function CozyCinemaView() {
  const { profile, partner, pair, loading: authLoading } = useAuth();
  const prefersReducedMotion = useReducedMotion();
  const explicitCodeJoinRef = useRef(false);

  const myDisplayName = profile?.display_name?.trim() || "You";
  const partnerFallbackName = partner?.display_name?.trim() || "Partner";

  // Ticket booth vs. seated screening room
  const [seated, setSeated] = useState(false);
  const [roomId, setRoomId] = useState<string>("");
  const [joinInput, setJoinInput] = useState<string>(() => readHashRoomCode() || "");
  const [joinError, setJoinError] = useState<string | null>(null);

  // Cozy screening room UI state
  const [dimLights, setDimLights] = useState(false);
  const [loungeTab, setLoungeTab] = useState<LoungeTab>("queue");
  const [urlInput, setUrlInput] = useState("");
  const [urlError, setUrlError] = useState<string | null>(null);
  const [isAddingUrl, setIsAddingUrl] = useState(false);
  const [chatDraft, setChatDraft] = useState("");
  const [lastReadMessageId, setLastReadMessageId] = useState<string | null>(null);

  // Local file playback blob URL + size for mismatch detection
  const [localFileUrl, setLocalFileUrl] = useState<string | null>(null);
  const [localFileName, setLocalFileName] = useState<string | null>(null);
  const [localFileSize, setLocalFileSize] = useState<number | null>(null);
  const localFileInputRef = useRef<HTMLInputElement | null>(null);

  // Invite modal & refs
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const copyTimerRef = useRef<number | null>(null);
  const inviteDialogRef = useRef<HTMLDialogElement | null>(null);
  const inviteInputRef = useRef<HTMLInputElement | null>(null);
  const chatScrollRef = useRef<HTMLDivElement | null>(null);
  const loungeRef = useRef<HTMLElement | null>(null);

  // Revoke local file blob URL on change/unmount
  useEffect(() => {
    return () => {
      if (localFileUrl) URL.revokeObjectURL(localFileUrl);
    };
  }, [localFileUrl]);

  // Clear copy feedback timer on unmount
  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    };
  }, []);

  // Sync document.body background color while Dim Lights is active (prevents pink flash on iOS overscroll)
  useEffect(() => {
    if (typeof document === "undefined") return;
    if (!dimLights) return;
    const prevBg = document.body.style.backgroundColor;
    document.body.style.backgroundColor = "#161014";
    return () => {
      document.body.style.backgroundColor = prevBg;
    };
  }, [dimLights]);

  const sync = useCinemaSync({
    roomId: seated && roomId ? roomId : null,
    displayName: myDisplayName,
    enabled: seated && Boolean(roomId),
  });

  const {
    callMode,
    micMuted,
    isConnecting,
    remoteHasVideo,
    callError,
    partnerVolume,
    setPartnerVolume,
    startCall,
    leaveCall,
    toggleCamera,
    toggleMicMute,
    attachLocalVideo,
    attachRemoteVideo,
    attachRemoteAudio,
  } = useCinemaCall({
    roomId: seated && roomId ? roomId : null,
    clientId: sync.clientId,
    enabled: seated && Boolean(roomId),
    onPresenceChange: sync.setCallPresence,
  });

  // Sync dialog open/close
  useEffect(() => {
    const dialog = inviteDialogRef.current;
    if (!dialog) return;
    if (showInviteModal) {
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [showInviteModal]);

  // Auto-scroll chat & track latest read message ID while viewing Chat tab
  const latestMessageId =
    sync.messages.length > 0 ? sync.messages[sync.messages.length - 1].id : null;

  useEffect(() => {
    if (loungeTab === "chat" && chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
    if (loungeTab === "chat" && latestMessageId && latestMessageId !== lastReadMessageId) {
      const rafId = window.requestAnimationFrame(() => setLastReadMessageId(latestMessageId));
      return () => window.cancelAnimationFrame(rafId);
    }
  }, [loungeTab, latestMessageId, lastReadMessageId, sync.messages.length]);

  const unreadChatCount = (() => {
    if (loungeTab === "chat" || sync.messages.length === 0) return 0;
    if (!lastReadMessageId) return sync.messages.length;
    const idx = sync.messages.findIndex((m) => m.id === lastReadMessageId);
    return idx === -1 ? sync.messages.length : Math.max(0, sync.messages.length - 1 - idx);
  })();

  const handleSelectLoungeTab = (tab: LoungeTab) => {
    setLoungeTab(tab);
    if (tab === "chat" && latestMessageId) {
      setLastReadMessageId(latestMessageId);
    }
  };

  const handleOpenLibraryFromPlayer = () => {
    handleSelectLoungeTab("add");
    if (typeof window !== "undefined" && window.innerWidth < 1024) {
      loungeRef.current?.scrollIntoView({ behavior: prefersReducedMotion ? "auto" : "smooth", block: "start" });
    }
  };

  // Auto-upgrade into the couple's deterministic shared 4-char room if auth/pair finishes loading
  // after the user already clicked "Take Your Seats".
  useEffect(() => {
    if (!seated || explicitCodeJoinRef.current) return;
    if (pair?.status !== "active" || !pair.id) return;
    const pairRoom = deriveOpaquePairRoomCode(pair.id);
    if (roomId !== pairRoom) {
      setRoomId(pairRoom);
      if (typeof window !== "undefined") {
        window.history.replaceState(null, "", `${window.location.pathname}#room=${pairRoom}`);
      }
    }
  }, [seated, pair?.status, pair?.id, roomId]);

  // Clicking "Take Seats with [Partner]" ALWAYS enters the couple's deterministic 4-char room
  // (never trapped by a stale #room= left in the browser URL bar; use Join below for custom codes).
  const handleTakeSeats = () => {
    const fromHash = readHashRoomCode();
    const isPaired = pair?.status === "active" && Boolean(pair.id);
    const pairRoom = isPaired && pair?.id ? deriveOpaquePairRoomCode(pair.id) : null;
    const targetRoom = pairRoom || fromHash || generateCinemaRoomCode();
    explicitCodeJoinRef.current = Boolean(!pairRoom && fromHash);

    setRoomId(targetRoom);
    setSeated(true);
    setLastReadMessageId(null);
    if (typeof window !== "undefined") {
      window.history.replaceState(null, "", `${window.location.pathname}#room=${targetRoom}`);
    }
  };

  const handleJoinWithCode = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = normalizeCinemaRoomCode(joinInput);
    if (!clean) {
      setJoinError("Enter a valid cinema room code (at least 4 characters).");
      return;
    }
    explicitCodeJoinRef.current = true;
    setJoinError(null);
    setRoomId(clean);
    setSeated(true);
    setLastReadMessageId(null);
    if (typeof window !== "undefined") {
      window.history.replaceState(null, "", `${window.location.pathname}#room=${clean}`);
    }
  };

  const handleLeaveTheater = () => {
    explicitCodeJoinRef.current = false;
    leaveCall();
    setSeated(false);
    setDimLights(false);
    setLocalFileUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
    setLocalFileName(null);
    setLocalFileSize(null);
    setLastReadMessageId(null);
    setJoinInput("");
    if (typeof window !== "undefined") {
      window.history.replaceState(null, "", window.location.pathname);
    }
  };

  const resolveSourceWithMetadata = useCallback(async (raw: string): Promise<CinemaSource | null> => {
    const parsed = parseCinemaInput(raw);
    if (!parsed.ok) {
      setUrlError(parsed.error);
      return null;
    }
    setUrlError(null);
    if (!parsed.needsMetaFetch || parsed.source.kind !== "youtube") {
      return parsed.source;
    }

    try {
      const res = await fetch(`/api/youtube/meta?id=${encodeURIComponent(parsed.source.videoId)}`);
      if (res.ok) {
        const data = await res.json();
        return {
          kind: "youtube",
          videoId: parsed.source.videoId,
          title: typeof data.title === "string" && data.title.trim() ? data.title : "YouTube Video",
          channel: typeof data.artist === "string" ? data.artist : undefined,
          thumbnail: typeof data.thumbnail === "string" ? data.thumbnail : parsed.source.thumbnail,
        };
      }
    } catch {
      // Fall back to base YouTube source if metadata endpoint is unreachable
    }
    return parsed.source;
  }, []);

  const handleSubmitUrl = async (mode: "play" | "queue") => {
    if (!urlInput.trim()) return;
    setIsAddingUrl(true);
    try {
      const source = await resolveSourceWithMetadata(urlInput);
      if (!source) return;
      if (mode === "play" || !sync.anchor.source) {
        sync.loadSource(source, true);
      } else {
        sync.addToQueue(source);
      }
      setUrlInput("");
      setLoungeTab("queue");
    } finally {
      setIsAddingUrl(false);
    }
  };

  const handlePickLocalFile = useCallback(
    (file: File, broadcastAsSource = false) => {
      const nextUrl = URL.createObjectURL(file);
      setLocalFileUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return nextUrl;
      });
      setLocalFileName(file.name);
      setLocalFileSize(file.size);
      sync.setLocalFilePresence(file.name);

      if (broadcastAsSource) {
        const cleanTitle = file.name.replace(/\.[^.]+$/, "");
        sync.loadSource(
          {
            kind: "local",
            fileName: file.name,
            fileSize: file.size,
            title: cleanTitle || "Local Movie",
          },
          false
        );
      }
    },
    [sync]
  );

  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatDraft.trim()) return;
    sync.sendChatMessage(chatDraft);
    setChatDraft("");
  };

  const getInviteUrl = () => {
    if (typeof window === "undefined") return "";
    return `${window.location.origin}/cinema#room=${roomId}`;
  };

  const handleCopyRoomCode = async () => {
    if (!roomId) return;
    try {
      await navigator.clipboard.writeText(roomId);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      setShowInviteModal(true);
    }
  };

  const handleCopyInviteLink = async () => {
    const url = getInviteUrl();
    let ok = false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
        ok = true;
      }
    } catch {
      ok = false;
    }
    if (!ok && inviteInputRef.current) {
      inviteInputRef.current.select();
      try {
        ok = document.execCommand("copy");
      } catch {
        ok = false;
      }
    }
    if (ok) {
      setCopiedLink(true);
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = window.setTimeout(() => setCopiedLink(false), 2400);
    }
  };

  const activePartnerName = sync.partnerParticipant?.displayName || partnerFallbackName;
  const isPartnerSeated = Boolean(sync.partnerParticipant);

  return (
    <div
      className={`min-h-dvh w-full flex flex-col transition-colors duration-500 ${
        dimLights
          ? "bg-[#161014] text-[#FFF5F8]"
          : "bg-[#FFF4F7] text-[#1F1619]"
      }`}
    >
      {/* Hidden remote audio element — single audio sink for Voice & Face-Cam */}
      <audio ref={attachRemoteAudio} autoPlay playsInline className="hidden" />

      {/* Top Cinema Header */}
      <header className="w-full max-w-[1320px] mx-auto px-3 sm:px-4 py-3 sm:py-3.5 flex items-center justify-between gap-2 z-30">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          {seated ? (
            <button
              type="button"
              onClick={handleLeaveTheater}
              aria-label="Return to cinema ticket booth"
              className={`w-9 h-9 rounded-full border flex items-center justify-center shadow-2xs cursor-pointer transition-transform active:scale-95 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F29AB2] ${
                dimLights
                  ? "bg-white/10 border-white/15 text-white hover:bg-white/15"
                  : "bg-white border-[#F5CAD6] text-[#26161F] hover:border-[#E8527D]"
              }`}
              title="Back to Ticket Booth"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
          ) : (
            <Link
              href="/dashboard"
              aria-label="Back to dashboard"
              className="w-9 h-9 rounded-full bg-white border border-[#F5CAD6] hover:border-[#E8527D] text-[#26161F] flex items-center justify-center shadow-2xs transition-transform active:scale-95 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F29AB2]"
              title="Back to Dashboard"
            >
              <ArrowLeft className="w-4 h-4" />
            </Link>
          )}
          <PairfectMark size={22} className="shrink-0" />
          <div className="flex items-center gap-2 min-w-0">
            <h1 className="font-heading text-sm sm:text-lg font-bold tracking-tight whitespace-nowrap">
              Cozy Cinema
            </h1>
            {seated && sync.anchor.source && (
              <span
                className={`hidden md:inline-block max-w-[260px] truncate text-xs font-sans ${
                  dimLights ? "text-[#D4B6C4]" : "text-[#6B4E5D]"
                }`}
              >
                · {sync.anchor.source.title}
              </span>
            )}
          </div>
        </div>

        {/* Right Controls */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {!seated ? (
            partner?.display_name ? (
              <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#FFE8F0] border border-[#F5CAD6] text-[#B8325C] text-xs font-sans font-semibold max-sm:hidden">
                <PikaIcon icon={HeartDuoStrokeIcon} size={14} className="text-[#E8527D]" />
                <span>Seats reserved for {partner.display_name}</span>
              </div>
            ) : null
          ) : (
            <>
              {/* Live Partner Seat / Reconnecting Indicator */}
              <div
                className={`hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-sans font-medium border ${
                  sync.connectionStatus === "connecting"
                    ? dimLights
                      ? "bg-amber-950/70 border-amber-400/35 text-amber-200"
                      : "bg-amber-50 border-amber-200 text-amber-800"
                    : isPartnerSeated
                    ? dimLights
                      ? "bg-emerald-950/70 border-emerald-500/35 text-emerald-200"
                      : "bg-emerald-50 border-emerald-200 text-emerald-800"
                    : dimLights
                    ? "bg-white/8 border-white/15 text-[#E5C9D6]"
                    : "bg-white border-[#F0D5DF] text-[#6B4E5D]"
                }`}
              >
                <span
                  className={`w-2 h-2 rounded-full shrink-0 ${
                    sync.connectionStatus === "connecting"
                      ? "bg-amber-400 motion-safe:animate-pulse"
                      : isPartnerSeated
                      ? "bg-emerald-500"
                      : "bg-amber-400 motion-safe:animate-pulse"
                  }`}
                />
                <span>
                  {sync.connectionStatus === "connecting"
                    ? "Reconnecting…"
                    : sync.participants.length > 2
                    ? `${sync.participants.length} seated`
                    : isPartnerSeated
                    ? `${activePartnerName} is seated`
                    : "Waiting for partner"}
                </span>
              </div>

              {/* Opt-in Voice & Face-Cam Controls (with mid-call camera toggle!) */}
              {callMode === "off" ? (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={isConnecting}
                    onClick={() => void startCall("voice")}
                    aria-label="Join voice chat"
                    className={`h-9 w-9 sm:w-auto sm:px-3 rounded-full border text-xs font-sans font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F29AB2] ${
                      dimLights
                        ? "bg-white/10 border-white/15 text-white hover:bg-white/15"
                        : "bg-white border-[#F5CAD6] text-[#3D2432] hover:bg-[#FFE8F0]"
                    }`}
                    title="Join voice chat"
                  >
                    <Mic className="w-3.5 h-3.5 text-[#E8527D]" />
                    <span className="max-md:hidden">Voice</span>
                  </button>
                  <button
                    type="button"
                    disabled={isConnecting}
                    onClick={() => void startCall("video")}
                    aria-label="Join mini face-cam"
                    className={`h-9 w-9 sm:w-auto sm:px-3 rounded-full border text-xs font-sans font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F29AB2] ${
                      dimLights
                        ? "bg-white/10 border-white/15 text-white hover:bg-white/15"
                        : "bg-white border-[#F5CAD6] text-[#3D2432] hover:bg-[#FFE8F0]"
                    }`}
                    title="Join mini face-cam"
                  >
                    <Video className="w-3.5 h-3.5 text-[#E8527D]" />
                    <span className="max-md:hidden">Face-Cam</span>
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={toggleMicMute}
                    aria-label={micMuted ? "Unmute microphone" : "Mute microphone"}
                    aria-pressed={micMuted}
                    className={`w-9 h-9 rounded-full border flex items-center justify-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F29AB2] ${
                      micMuted
                        ? "bg-[#E8527D] border-[#E8527D] text-white"
                        : dimLights
                        ? "bg-white/10 border-white/15 text-white"
                        : "bg-white border-[#F5CAD6] text-[#26161F]"
                    }`}
                    title={micMuted ? "Unmute mic" : "Mute mic"}
                  >
                    {micMuted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => void toggleCamera()}
                    aria-label={callMode === "video" ? "Turn camera off" : "Turn camera on"}
                    aria-pressed={callMode === "video"}
                    className={`w-9 h-9 rounded-full border flex items-center justify-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F29AB2] ${
                      callMode === "video"
                        ? dimLights
                          ? "bg-[#F29AB2]/18 border-[#F29AB2]/45 text-[#FFD2E0]"
                          : "bg-[#FFE8F0] border-[#E8527D] text-[#E8527D]"
                        : dimLights
                        ? "bg-white/10 border-white/15 text-white"
                        : "bg-white border-[#F5CAD6] text-[#26161F]"
                    }`}
                    title={callMode === "video" ? "Switch to voice only" : "Turn face-cam on"}
                  >
                    {callMode === "video" ? <Video className="w-4 h-4" /> : <VideoOff className="w-4 h-4" />}
                  </button>
                  <button
                    type="button"
                    onClick={leaveCall}
                    aria-label="Leave voice or face-cam"
                    className="h-9 px-2.5 sm:px-3 rounded-full bg-[#E8527D] hover:bg-[#D13D68] text-white text-xs font-sans font-semibold inline-flex items-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F29AB2]"
                  >
                    <PhoneOff className="w-3.5 h-3.5" />
                    <span className="max-sm:hidden">End</span>
                  </button>
                </div>
              )}

              {/* Dim the Lights Toggle */}
              <button
                type="button"
                onClick={() => setDimLights((d) => !d)}
                aria-label={dimLights ? "Lights on" : "Dim lights"}
                aria-pressed={dimLights}
                className={`h-9 w-9 sm:w-auto sm:px-3 rounded-full border text-xs font-sans font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F29AB2] ${
                  dimLights
                    ? "bg-[#F29AB2]/15 border-[#F29AB2]/40 text-[#FFD2E0]"
                    : "bg-white border-[#F5CAD6] text-[#3D2432] hover:bg-[#FFE8F0]"
                }`}
                title="Toggle cozy theater lighting"
              >
                {dimLights ? (
                  <Sun className="w-3.5 h-3.5 text-[#FFD2E0]" />
                ) : (
                  <Moon className="w-3.5 h-3.5 text-[#E8527D]" />
                )}
                <span className="max-md:hidden">{dimLights ? "Lights on" : "Dim lights"}</span>
              </button>

              {/* Visible Room Code Pill (instant confirmation both devices are in the same room) */}
              {roomId && (
                <button
                  type="button"
                  onClick={() => void handleCopyRoomCode()}
                  title="Copy cinema room code"
                  aria-label={`Copy cinema room code ${roomId}`}
                  className={`h-9 px-2.5 sm:px-3 rounded-full border text-xs font-mono font-bold tracking-widest inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                    dimLights
                      ? "bg-white/10 border-white/15 text-[#FFD2E0] hover:bg-white/15"
                      : "bg-[#FFF5F8] border-[#F0CAD6] text-[#B8325C] hover:bg-[#FFE8F0]"
                  }`}
                >
                  <span>{roomId}</span>
                  {copiedCode ? (
                    <Check className="w-3.5 h-3.5 text-emerald-500" />
                  ) : (
                    <Copy className="w-3 h-3 text-[#E8527D]" />
                  )}
                </button>
              )}

              {/* Invite Button */}
              <button
                type="button"
                onClick={() => setShowInviteModal(true)}
                aria-label="Invite partner"
                className={`h-9 w-9 sm:w-auto sm:px-3 rounded-full border text-xs font-sans font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F29AB2] ${
                  dimLights
                    ? "bg-white/10 border-white/15 text-white hover:bg-white/15"
                    : "bg-white border-[#F5CAD6] text-[#3D2432] hover:bg-[#FFE8F0]"
                }`}
              >
                <Share2 className="w-3.5 h-3.5 text-[#E8527D]" />
                <span className="max-sm:hidden">Invite</span>
              </button>
            </>
          )}
        </div>
      </header>

      {/* Mobile Compact Seat & Movie Status Strip (since header hides pill & title on < sm) */}
      {seated && (
        <div className="sm:hidden w-full max-w-[1320px] mx-auto px-3 pb-2 flex items-center justify-between gap-2 text-[11px] font-sans">
          <span
            className={`inline-flex items-center gap-1.5 shrink-0 ${
              dimLights ? "text-[#E5C9D6]" : "text-[#6B4E5D]"
            }`}
          >
            <span
              className={`w-2 h-2 rounded-full ${
                sync.connectionStatus === "connecting"
                  ? "bg-amber-400 motion-safe:animate-pulse"
                  : isPartnerSeated
                  ? "bg-emerald-500"
                  : "bg-amber-400 motion-safe:animate-pulse"
              }`}
            />
            {sync.connectionStatus === "connecting"
              ? "Reconnecting…"
              : sync.participants.length > 2
              ? `${sync.participants.length} seated`
              : isPartnerSeated
              ? `${activePartnerName} seated`
              : "Waiting for partner"}
          </span>
          {sync.anchor.source && (
            <span className={`truncate ${dimLights ? "text-[#CFAFBE]" : "text-[#6B4E5D]"}`}>
              {sync.anchor.source.title}
            </span>
          )}
        </div>
      )}

      {/* =====================================================================
          STAGE 1: PAIRFECT TICKET BOOTH ENTRANCE (Unlocks Audio Cleanly!)
          ===================================================================== */}
      {!seated ? (
        <main id="main-content" className="flex-1 flex items-center justify-center px-4 py-6 sm:py-10 max-w-5xl mx-auto w-full">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center w-full">
            {/* Left: Physical Pairfect Cinema Ticket Stub */}
            <motion.section
              initial={prefersReducedMotion ? false : { opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.36, ease: [0.23, 1, 0.32, 1] }}
              className="lg:col-span-6 w-full max-w-[440px] mx-auto"
            >
              <div className="relative rounded-[18px] bg-[#FFFDFB] border border-[#F5CAD6] shadow-[0_24px_60px_-20px_rgba(36,20,18,0.18),0_4px_14px_rgba(36,20,18,0.06)] overflow-hidden">
                {/* Vintage Oxblood & Cream Cinema Marquee Awning */}
                <div aria-hidden="true" className="flex h-4 overflow-hidden">
                  {Array.from({ length: 11 }).map((_, idx) => (
                    <div
                      key={idx}
                      className={`flex-1 h-full rounded-b-full border-b border-[#7D182F]/35 ${
                        idx % 2 === 0 ? "bg-[#E8527D]" : "bg-[#FFF5F8]"
                      }`}
                    />
                  ))}
                </div>

                {/* Illuminated Marquee Header */}
                <div className="px-4 pt-3.5">
                  <div className="rounded-[18px] bg-[#1E171C] px-4 py-2.5 flex items-center justify-between border border-white/10">
                    <div className="flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-[#FFD9A8] shadow-[0_0_8px_rgba(255,217,168,0.85)]" />
                      <span className="font-heading text-[11px] font-bold tracking-[0.22em] text-[#FFF5F8] uppercase">
                        Now Showing
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[10px] tracking-[0.14em] text-[#F4B8CB] uppercase">
                        Admit Two
                      </span>
                      <span className="w-2 h-2 rounded-full bg-[#FFD9A8] shadow-[0_0_8px_rgba(255,217,168,0.85)]" />
                    </div>
                  </div>
                </div>

                {/* Warm Ticket Illustration Stage */}
                <div className="p-5 sm:p-6">
                  <div className="rounded-[22px] bg-gradient-to-b from-[#2A1D24] via-[#20161C] to-[#161014] border border-[#3B2933] p-5 text-center relative overflow-hidden">
                    {/* Soft projector light cone */}
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute -top-10 left-1/2 -translate-x-1/2 w-56 h-32 rounded-full bg-[#FF9EBB]/20 blur-2xl"
                    />
                    <div className="relative z-10 flex flex-col items-center">
                      <CoupleBeansMascot interactive={false} className="w-32 h-24" />
                      <p className="mt-2 font-heading text-lg font-bold text-[#FFF4F7]">
                        Row A · Seats 1 &amp; 2
                      </p>
                      <p className="mt-1 text-xs font-sans text-[#D9BCC9] max-w-[260px] leading-relaxed">
                        Clock-locked YouTube &amp; local movie playback, mini face-cam, and warm hand squeezes.
                      </p>
                    </div>
                  </div>

                  {/* Perforated Ticket Tear Line */}
                  <div className="relative my-5 flex items-center">
                    <span className="absolute -left-7 sm:-left-8 w-5 h-5 rounded-full bg-[#FFF4F7] border-r border-[#F5CAD6]" />
                    <div className="flex-1 border-t-2 border-dashed border-[#DFD3C3]" />
                    <span className="absolute -right-7 sm:-right-8 w-5 h-5 rounded-full bg-[#FFF4F7] border-l border-[#F5CAD6]" />
                  </div>

                  {/* Ticket Stub Details */}
                  <div className="grid grid-cols-3 divide-x divide-[#E8DECF] text-center">
                    <div className="px-2">
                      <p className="text-[11px] font-sans text-[#6B4E5D]">Sources</p>
                      <p className="text-xs font-heading font-bold text-[#26161F] mt-0.5">
                        YT &amp; Local
                      </p>
                    </div>
                    <div className="px-2">
                      <p className="text-[11px] font-sans text-[#6B4E5D]">Voice &amp; Cam</p>
                      <p className="text-xs font-heading font-bold text-[#26161F] mt-0.5">
                        Built-in
                      </p>
                    </div>
                    <div className="px-2">
                      <p className="text-[11px] font-sans text-[#6B4E5D]">Sync</p>
                      <p className="text-xs font-heading font-bold text-[#26161F] mt-0.5">
                        Lockstep
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </motion.section>

            {/* Right: Enter Screening Room Console */}
            <motion.section
              initial={prefersReducedMotion ? false : { opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.36, delay: 0.05, ease: [0.23, 1, 0.32, 1] }}
              className="lg:col-span-6 w-full max-w-[470px] mx-auto lg:mx-0"
            >
              <div className="mb-6">
                <h2 className="text-3xl sm:text-[42px] font-heading font-extrabold text-[#26161F] tracking-tight leading-[1.08]">
                  Movie night, side by side.
                </h2>
                <p className="mt-3 text-[15px] text-[#6B4E5D] font-sans leading-relaxed">
                  Watch YouTube or matching local movies in lockstep, whisper in persistent chat, and pop on mini face-cam without switching apps.
                </p>
              </div>

              <div className="rounded-[28px] bg-white/95 border border-[#F0D5DF] shadow-[0_18px_46px_-22px_rgba(61,28,44,0.14)] p-5 sm:p-6 space-y-4">
                <button
                  type="button"
                  disabled={authLoading}
                  onClick={() => void handleTakeSeats()}
                  className="w-full py-3.5 px-5 rounded-2xl bg-[#E8527D] hover:bg-[#D13D68] text-white text-[15px] font-heading font-bold flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-65 shadow-[0_10px_24px_-8px_rgba(232,82,125,0.6)] transition-[transform,background-color] duration-150 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F29AB2] focus-visible:ring-offset-2"
                >
                  <PikaIcon icon={UserLoveHeartDuoStrokeIcon} size={18} className="text-white" />
                  <span>
                    {authLoading
                      ? "Preparing your seats…"
                      : partner?.display_name
                      ? `Take Seats with ${partner.display_name}`
                      : "Take Your Seats"}
                  </span>
                  <PikaIcon icon={ArrowRightDuoStrokeIcon} size={16} className="text-white/90" />
                </button>

                <div className="relative flex items-center py-1">
                  <div className="flex-1 border-t border-[#F1DFE6]" />
                  <span className="px-3 text-xs font-sans text-[#6B4E5D]">
                    or join with a cinema room code
                  </span>
                  <div className="flex-1 border-t border-[#F1DFE6]" />
                </div>

                <form onSubmit={handleJoinWithCode} className="space-y-1.5">
                  <div className="flex items-center gap-2 p-1.5 pl-3.5 rounded-2xl bg-[#FAF3F6] border border-[#ECD5DF] focus-within:border-[#E8527D] focus-within:ring-2 focus-within:ring-[#E8527D]/20 transition-all">
                    <PikaIcon icon={KeyLeftDuoStrokeIcon} size={16} className="text-[#6B4E5D] shrink-0" />
                    <input
                      type="text"
                      maxLength={Math.max(CINEMA_ROOM_CODE_LENGTH, 16) + 8}
                      aria-label="Cinema room code"
                      autoComplete="off"
                      value={joinInput}
                      onChange={(e) => {
                        setJoinInput(e.target.value.toUpperCase());
                        setJoinError(null);
                      }}
                      placeholder="Paste cinema room code"
                      className="min-w-0 flex-1 bg-transparent text-base sm:text-sm font-mono font-semibold uppercase tracking-wider text-[#26161F] placeholder:font-sans placeholder:font-normal placeholder:normal-case placeholder:tracking-normal placeholder:text-[#6B4E5D]/80 focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={!normalizeCinemaRoomCode(joinInput)}
                      className="px-4 py-2 rounded-xl bg-[#1E171C] hover:bg-[#32262E] text-white text-xs font-sans font-semibold disabled:opacity-35 cursor-pointer transition-[transform,background-color] duration-150 active:scale-[0.97]"
                    >
                      Join
                    </button>
                  </div>
                  {joinError && (
                    <p role="alert" className="text-xs text-[#D13D68] pl-1">
                      {joinError}
                    </p>
                  )}
                </form>
              </div>

              <p className="mt-4 text-center lg:text-left text-xs font-sans text-[#6B4E5D]">
                Auto-synced playback · Private room link · Separate movie &amp; voice volume
              </p>
            </motion.section>
          </div>
        </main>
      ) : (
        /* =====================================================================
           STAGE 2: THE COZY SCREENING ROOM
           ===================================================================== */
        <main id="main-content" className="flex-1 w-full max-w-[1320px] mx-auto px-3 sm:px-4 pb-8 pt-1">
          {callError && (
            <div
              role="alert"
              className={`mb-3 px-4 py-2.5 rounded-2xl border text-xs font-sans flex items-center justify-between gap-3 ${
                dimLights
                  ? "bg-[#2A1923] border-[#E8527D]/40 text-[#FFD2E0]"
                  : "bg-[#FFE8F0] border-[#F5CAD6] text-[#B8325C]"
              }`}
            >
              <span>{callError}</span>
              <button
                type="button"
                onClick={leaveCall}
                className="text-xs font-semibold underline cursor-pointer shrink-0"
              >
                Dismiss
              </button>
            </div>
          )}

          {/* Live Partner Voice/Face-Cam Nudge Banner */}
          {callMode === "off" && sync.partnerCallMode !== "off" && (
            <div
              className={`mb-3 px-4 py-2.5 rounded-2xl border flex items-center justify-between gap-3 ${
                dimLights
                  ? "bg-[#2A1923] border-[#E8527D]/40 text-[#FFE4EE]"
                  : "bg-[#FFE8F0] border-[#F5CAD6] text-[#26161F]"
              }`}
            >
              <span className="text-xs font-sans font-medium">
                {activePartnerName} opened {sync.partnerCallMode === "video" ? "Face-Cam" : "Voice Chat"} — hop in?
              </span>
              <button
                type="button"
                disabled={isConnecting}
                onClick={() => void startCall(sync.partnerCallMode === "video" ? "video" : "voice")}
                className="px-3.5 py-1.5 rounded-xl bg-[#E8527D] hover:bg-[#D13D68] text-white text-xs font-heading font-bold cursor-pointer shrink-0"
              >
                Join {sync.partnerCallMode === "video" ? "Face-Cam" : "Voice"}
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* LEFT: Cinema Screen + Reactions & Audio Mixer Bar */}
            <div className="lg:col-span-8 flex flex-col gap-3">
              <CinemaPlayer
                anchor={sync.anchor}
                isLeader={sync.isLeader}
                serverNow={sync.serverNow}
                bufferingPartnerName={sync.bufferingPartnerName}
                reactions={sync.reactions}
                whispers={sync.whispers}
                handSqueezePulse={sync.handSqueezePulse}
                localFileUrl={localFileUrl}
                localFileName={localFileName}
                localFileSize={localFileSize}
                dimLights={dimLights}
                onPlayAt={sync.playAt}
                onPauseAt={sync.pauseAt}
                onSeekTo={sync.seekTo}
                onBufferingChange={sync.setBuffering}
                onVideoEnded={sync.handleVideoEnded}
                isPartnerSeated={isPartnerSeated}
                onRequestResync={sync.requestResync}
                onPickLocalFile={(file) => handlePickLocalFile(file, false)}
                onOpenLibrary={handleOpenLibraryFromPlayer}
                callMode={callMode}
                remoteHasVideo={remoteHasVideo}
                partnerName={activePartnerName}
                myName={myDisplayName}
                attachLocalVideo={attachLocalVideo}
                attachRemoteVideo={attachRemoteVideo}
              />

              {/* Couple Reaction & Hand-Squeeze Bar + Partner Voice Mixer */}
              <div
                className={`rounded-2xl border px-3 sm:px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5 transition-colors duration-300 ${
                  dimLights
                    ? "bg-[#20171E] border-white/10"
                    : "bg-white/95 border-[#F0D5DF]"
                }`}
              >
                <div className="flex items-center justify-between sm:justify-start gap-1 sm:gap-1.5 w-full sm:w-auto">
                  <div className="flex items-center gap-1 sm:gap-1.5">
                    {REACTION_BUTTONS.map((r) => (
                      <button
                        key={r.type}
                        type="button"
                        onClick={() => sync.sendReaction(r.type)}
                        aria-label={`Send ${r.label} reaction`}
                        className={`h-9 w-9 sm:w-auto sm:px-2.5 rounded-xl border text-sm inline-flex items-center justify-center gap-1 cursor-pointer transition-transform active:scale-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F29AB2] ${
                          dimLights
                            ? "bg-white/6 border-white/10 hover:bg-white/12 text-white"
                            : "bg-[#FAF3F6] border-[#F0DCE4] hover:bg-[#F5E3EA] text-[#26161F]"
                        }`}
                        title={r.label}
                      >
                        <span>{r.glyph}</span>
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={sync.sendHandSqueeze}
                    className="h-9 px-3 sm:px-3.5 rounded-xl bg-[#E8527D] hover:bg-[#D13D68] text-white text-xs font-heading font-bold inline-flex items-center gap-1 cursor-pointer shadow-xs transition-[transform,background-color] duration-150 active:scale-95 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F29AB2]"
                  >
                    <span className="sm:hidden">Squeeze ♡</span>
                    <span className="hidden sm:inline">Squeeze hand ♡</span>
                  </button>
                </div>

                {/* Independent Partner Voice Volume Mixer OR Cozy Shortcut Hint */}
                {callMode !== "off" ? (
                  <div className="flex items-center gap-2">
                    <Volume2 className="w-3.5 h-3.5 text-[#E8527D] shrink-0" />
                    <span className={`text-[11px] font-sans font-medium truncate max-w-[90px] ${dimLights ? "text-[#D9BCC9]" : "text-[#6B4E5D]"}`}>
                      {activePartnerName}
                    </span>
                    <input
                      type="range"
                      aria-label="Partner voice volume"
                      min={0}
                      max={1}
                      step={0.05}
                      value={partnerVolume}
                      onChange={(e) => setPartnerVolume(Number(e.target.value))}
                      className="w-24 h-8 py-2.5 accent-[#E8527D] cursor-pointer"
                    />
                  </div>
                ) : (
                  <span className={`hidden md:inline-block text-[11px] font-sans ${dimLights ? "text-[#A78B9A]" : "text-[#8A6D7B]"}`}>
                    Space play · ←/→ seek · M mute · F fullscreen
                  </span>
                )}
              </div>
            </div>

            {/* RIGHT: Persistent Couple Lounge (Up Next | Chat | Add Video) */}
            <aside
              ref={loungeRef}
              aria-label="Cinema lounge"
              className={`lg:col-span-4 rounded-[26px] border flex flex-col overflow-hidden transition-colors duration-300 h-[520px] lg:h-[600px] ${
                dimLights
                  ? "bg-[#1E161C] border-white/10 text-[#FFF4F7]"
                  : "bg-white/95 border-[#F0D5DF] text-[#26161F] shadow-[0_16px_44px_-22px_rgba(61,28,44,0.14)]"
              }`}
            >
              {/* Segmented Lounge Switch */}
              <div className={`p-3 border-b ${dimLights ? "border-white/10" : "border-[#F3E2E8]"}`}>
                <div
                  role="tablist"
                  aria-label="Cinema lounge panels"
                  onKeyDown={(e) => {
                    const order: LoungeTab[] = ["queue", "chat", "add"];
                    const idx = order.indexOf(loungeTab);
                    if (e.key === "ArrowRight") {
                      e.preventDefault();
                      e.stopPropagation();
                      handleSelectLoungeTab(order[(idx + 1) % order.length]);
                    } else if (e.key === "ArrowLeft") {
                      e.preventDefault();
                      e.stopPropagation();
                      handleSelectLoungeTab(order[(idx - 1 + order.length) % order.length]);
                    }
                  }}
                  className={`grid grid-cols-3 gap-1 p-1 rounded-2xl border ${
                    dimLights ? "bg-black/30 border-white/10" : "bg-[#F9EEF2] border-[#F1D8E1]"
                  }`}
                >
                  {(
                    [
                      { id: "queue", label: "Up Next", icon: ListVideo },
                      { id: "chat", label: "Chat", icon: MessageCircle },
                      { id: "add", label: "Add Video", icon: Plus },
                    ] as const
                  ).map((tab) => {
                    const Icon = tab.icon;
                    const active = loungeTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => handleSelectLoungeTab(tab.id)}
                        className={`relative py-2 px-2 rounded-xl text-xs font-heading font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F29AB2] ${
                          active
                            ? dimLights
                              ? "text-[#FFF4F7]"
                              : "text-[#26161F]"
                            : dimLights
                            ? "text-[#D4B6C4] hover:text-white"
                            : "text-[#6B4E5D] hover:text-[#26161F]"
                        }`}
                      >
                        {active && (
                          <motion.span
                            layoutId="cinemaLoungeTab"
                            transition={
                              prefersReducedMotion
                                ? { duration: 0 }
                                : { duration: 0.18, ease: [0.23, 1, 0.32, 1] }
                            }
                            className={`absolute inset-0 rounded-xl shadow-2xs ${
                              dimLights
                                ? "bg-[#352430] border border-[#E8527D]/35"
                                : "bg-white"
                            }`}
                          />
                        )}
                        <Icon className="w-3.5 h-3.5 relative z-10 shrink-0" />
                        <span className="relative z-10">{tab.label}</span>
                        {tab.id === "chat" && unreadChatCount > 0 && (
                          <span className="relative z-10 w-2 h-2 rounded-full bg-[#E8527D]" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* TAB 1: UP NEXT QUEUE + COZY PICKS */}
              {loungeTab === "queue" && (
                <div className="flex-1 overflow-y-auto p-3.5 space-y-4">
                  {/* Active Queue */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between px-1">
                      <span className={`text-xs font-sans font-semibold ${dimLights ? "text-[#D4B6C4]" : "text-[#6B4E5D]"}`}>
                        Up Next ({sync.queue.length})
                      </span>
                      <button
                        type="button"
                        onClick={() => handleSelectLoungeTab("add")}
                        className={`text-xs font-sans font-semibold hover:underline cursor-pointer ${
                          dimLights ? "text-[#FF8FAB]" : "text-[#E8527D]"
                        }`}
                      >
                        + Add link
                      </button>
                    </div>

                    {sync.queue.length === 0 ? (
                      <div
                        className={`rounded-2xl border p-4 text-center ${
                          dimLights ? "bg-white/5 border-white/10" : "bg-[#FAF4F6] border-[#F1DFE6]"
                        }`}
                      >
                        <p className={`text-xs font-sans ${dimLights ? "text-[#D4B6C4]" : "text-[#6B4E5D]"}`}>
                          Your queue is empty. Tap any Cozy Pick below or paste a YouTube link.
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {sync.queue.map((item) => (
                          <div
                            key={item.id}
                            className={`rounded-2xl border p-2.5 flex items-center gap-2.5 ${
                              dimLights ? "bg-white/6 border-white/10" : "bg-[#FAF4F6] border-[#F0DCE4]"
                            }`}
                          >
                            {item.source.kind === "youtube" && item.source.thumbnail ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={item.source.thumbnail}
                                alt=""
                                className="w-16 h-10 rounded-lg object-cover shrink-0 bg-black"
                              />
                            ) : (
                              <div className="w-16 h-10 rounded-lg bg-[#241A20] flex items-center justify-center shrink-0">
                                <Film className="w-4 h-4 text-[#FF8FAB]" />
                              </div>
                            )}
                            <div className="min-w-0 flex-1">
                              <p className="text-xs font-heading font-bold truncate">{item.source.title}</p>
                              <p className={`text-[11px] font-sans truncate ${dimLights ? "text-[#CFAFBE]" : "text-[#6B4E5D]"}`}>
                                Added by {item.addedByName}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => sync.playFromQueue(item.id)}
                              aria-label={`Play ${item.source.title} now`}
                              className="w-8 h-8 rounded-lg bg-[#E8527D] hover:bg-[#D13D68] text-white flex items-center justify-center shrink-0 cursor-pointer"
                            >
                              <Play className="w-3.5 h-3.5 fill-white" />
                            </button>
                            <button
                              type="button"
                              onClick={() => sync.removeFromQueue(item.id)}
                              aria-label={`Remove ${item.source.title}`}
                              className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 cursor-pointer ${
                                dimLights ? "hover:bg-white/10 text-[#CFAFBE]" : "hover:bg-[#F3E2E8] text-[#6B4E5D]"
                              }`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Curated Pairfect Cozy Picks */}
                  <div className={`space-y-2 pt-3 border-t ${dimLights ? "border-white/10" : "border-[#F2DFE6]"}`}>
                    <p className={`text-xs font-sans font-semibold px-1 ${dimLights ? "text-[#D4B6C4]" : "text-[#6B4E5D]"}`}>
                      Pairfect Cozy Picks
                    </p>
                    <div className="space-y-2">
                      {COZY_CINEMA_PICKS.map((pick) => {
                        const pickSource: CinemaSource = {
                          kind: "youtube",
                          videoId: pick.videoId,
                          title: pick.title,
                          channel: pick.channel,
                          thumbnail: pick.thumbnail,
                        };
                        const isCurrentlyLoaded =
                          sync.anchor.source?.kind === "youtube" &&
                          sync.anchor.source.videoId === pick.videoId;
                        return (
                          <div
                            key={pick.id}
                            className={`rounded-2xl border p-2 flex items-center gap-2.5 transition-colors ${
                              isCurrentlyLoaded
                                ? dimLights
                                  ? "bg-[#E8527D]/15 border-[#E8527D]/50"
                                  : "bg-[#FFF3F7] border-[#E8527D]/60"
                                : dimLights
                                ? "bg-white/5 border-white/10 hover:bg-white/8"
                                : "bg-white border-[#F0DCE4] hover:border-[#E8527D]/60"
                            }`}
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={pick.thumbnail}
                              alt=""
                              className="w-16 h-10 rounded-lg object-cover shrink-0 bg-black"
                            />
                            <div className="min-w-0 flex-1">
                              <p className="text-xs font-heading font-bold truncate">{pick.title}</p>
                              <p className={`text-[11px] font-sans truncate ${dimLights ? "text-[#CFAFBE]" : "text-[#6B4E5D]"}`}>
                                {pick.tag} · {pick.channel}
                              </p>
                            </div>
                            {isCurrentlyLoaded ? (
                              <span
                                className={`h-8 px-2.5 rounded-lg text-[11px] font-heading font-bold inline-flex items-center shrink-0 ${
                                  dimLights
                                    ? "bg-[#E8527D]/25 text-[#FFD2E0]"
                                    : "bg-[#FFE6EE] text-[#B8325C]"
                                }`}
                              >
                                Playing
                              </span>
                            ) : (
                              <div className="flex items-center gap-1 shrink-0">
                                {sync.anchor.source && (
                                  <button
                                    type="button"
                                    onClick={() => sync.addToQueue(pickSource)}
                                    aria-label={`Add ${pick.title} to Up Next`}
                                    title="Add to Up Next"
                                    className={`w-8 h-8 rounded-lg border flex items-center justify-center cursor-pointer transition-colors ${
                                      dimLights
                                        ? "border-white/15 bg-white/6 hover:bg-white/12 text-white"
                                        : "border-[#EAD4DC] bg-[#FAF3F6] hover:bg-[#F3E2E8] text-[#3D2432]"
                                    }`}
                                  >
                                    <Plus className="w-3.5 h-3.5" />
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => sync.loadSource(pickSource, true)}
                                  aria-label={`Play ${pick.title}`}
                                  className="h-8 px-2.5 rounded-lg bg-[#E8527D] hover:bg-[#D13D68] text-white text-[11px] font-heading font-bold cursor-pointer"
                                >
                                  Play
                                </button>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 2: PERSISTENT COUPLE CHAT */}
              {loungeTab === "chat" && (
                <div className="flex-1 flex flex-col min-h-0">
                  <div ref={chatScrollRef} className="flex-1 overflow-y-auto p-3.5 space-y-2.5">
                    {sync.messages.length === 0 ? (
                      <div className="h-full flex flex-col items-center justify-center text-center px-4">
                        <p className={`text-sm font-heading font-bold ${dimLights ? "text-white" : "text-[#26161F]"}`}>
                          Whisper during the movie
                        </p>
                        <p className={`mt-1 text-xs font-sans ${dimLights ? "text-[#CFAFBE]" : "text-[#6B4E5D]"}`}>
                          Chat quietly here for your whole movie night.
                        </p>
                      </div>
                    ) : (
                      sync.messages.map((msg) => {
                        const isMine = msg.senderId === sync.clientId;
                        return (
                          <div
                            key={msg.id}
                            className={`flex flex-col ${isMine ? "items-end" : "items-start"}`}
                          >
                            <span className={`text-[10px] font-sans mb-0.5 px-1 ${dimLights ? "text-[#C6A7B6]" : "text-[#6B4E5D]"}`}>
                              {isMine ? "You" : msg.senderName}
                            </span>
                            <div
                              className={`max-w-[85%] px-3.5 py-2 rounded-2xl text-xs font-sans leading-relaxed ${
                                isMine
                                  ? "bg-[#E8527D] text-white rounded-br-sm"
                                  : dimLights
                                  ? "bg-white/10 text-white rounded-bl-sm"
                                  : "bg-[#FAF2F5] text-[#26161F] border border-[#F0DCE4] rounded-bl-sm"
                              }`}
                            >
                              {msg.text}
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>

                  <form
                    onSubmit={handleSendChat}
                    className={`p-3 border-t flex items-center gap-2 ${
                      dimLights ? "border-white/10" : "border-[#F3E2E8]"
                    }`}
                  >
                    <input
                      type="text"
                      value={chatDraft}
                      onChange={(e) => setChatDraft(e.target.value)}
                      placeholder="Whisper to your partner…"
                      maxLength={400}
                      className={`min-w-0 flex-1 px-3.5 py-2.5 rounded-xl text-base sm:text-xs font-sans focus:outline-none focus:ring-2 focus:ring-[#E8527D]/30 border ${
                        dimLights
                          ? "bg-white/8 border-white/12 text-white placeholder:text-[#C5A5B4]"
                          : "bg-[#FAF3F6] border-[#ECD5DF] text-[#26161F] placeholder:text-[#6B4E5D]/75"
                      }`}
                    />
                    <button
                      type="submit"
                      disabled={!chatDraft.trim()}
                      aria-label="Send message"
                      className="w-10 h-10 rounded-xl bg-[#E8527D] hover:bg-[#D13D68] text-white flex items-center justify-center shrink-0 disabled:opacity-40 cursor-pointer"
                    >
                      <Send className="w-4 h-4" />
                    </button>
                  </form>
                </div>
              )}

              {/* TAB 3: ADD YOUTUBE / DIRECT URL / LOCAL FILE SYNC */}
              {loungeTab === "add" && (
                <div className="flex-1 overflow-y-auto p-4 space-y-5">
                  {/* Paste YouTube or Direct MP4 URL */}
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      void handleSubmitUrl("play");
                    }}
                    className="space-y-2.5"
                  >
                    <div className="flex items-center gap-2">
                      <Link2 className="w-4 h-4 text-[#E8527D]" />
                      <h3 className="font-heading text-sm font-bold">YouTube or Direct MP4</h3>
                    </div>
                    <p className={`text-xs font-sans leading-relaxed ${dimLights ? "text-[#D4B6C4]" : "text-[#6B4E5D]"}`}>
                      Paste any YouTube link (including Shorts or Live) or a direct .mp4 / .webm URL.
                    </p>
                    <input
                      type="url"
                      value={urlInput}
                      onChange={(e) => {
                        setUrlInput(e.target.value);
                        setUrlError(null);
                      }}
                      placeholder="https://youtube.com/watch?v=..."
                      className={`w-full px-3.5 py-2.5 rounded-xl text-base sm:text-xs font-sans border focus:outline-none focus:ring-2 focus:ring-[#E8527D]/30 ${
                        dimLights
                          ? "bg-white/8 border-white/12 text-white placeholder:text-[#C5A5B4]"
                          : "bg-[#FAF3F6] border-[#ECD5DF] text-[#26161F] placeholder:text-[#6B4E5D]/75"
                      }`}
                    />
                    {urlError && (
                      <p role="alert" className={`text-xs ${dimLights ? "text-[#FF8FAB]" : "text-[#D13D68]"}`}>
                        {urlError}
                      </p>
                    )}
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="submit"
                        disabled={isAddingUrl || !urlInput.trim()}
                        className="py-2.5 px-3 rounded-xl bg-[#E8527D] hover:bg-[#D13D68] text-white text-xs font-heading font-bold cursor-pointer disabled:opacity-40"
                      >
                        {isAddingUrl ? "Loading…" : "Play Now"}
                      </button>
                      <button
                        type="button"
                        disabled={isAddingUrl || !urlInput.trim()}
                        onClick={() => void handleSubmitUrl("queue")}
                        className={`py-2.5 px-3 rounded-xl border text-xs font-heading font-bold cursor-pointer disabled:opacity-40 ${
                          dimLights
                            ? "bg-white/8 border-white/15 text-white hover:bg-white/12"
                            : "bg-white border-[#ECD5DF] text-[#26161F] hover:bg-[#FFE8F0]"
                        }`}
                      >
                        + Up Next
                      </button>
                    </div>
                  </form>

                  {/* Local Movie File Sync (Zero server bandwidth, crisp full-HD) */}
                  <div className={`pt-4 border-t space-y-2.5 ${dimLights ? "border-white/10" : "border-[#F2DFE6]"}`}>
                    <div className="flex items-center gap-2">
                      <FolderOpen className="w-4 h-4 text-[#E8527D]" />
                      <h3 className="font-heading text-sm font-bold">Local File Sync</h3>
                    </div>
                    <p className={`text-xs font-sans leading-relaxed ${dimLights ? "text-[#D4B6C4]" : "text-[#6B4E5D]"}`}>
                      Have the same movie downloaded on both devices? Pick it locally — zero upload lag, full crisp quality, synced down to the beat.
                    </p>
                    <input
                      ref={localFileInputRef}
                      type="file"
                      accept="video/mp4,video/webm,video/ogg,video/quicktime,.mp4,.webm,.mov,.m4v"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        e.target.value = "";
                        if (file) {
                          handlePickLocalFile(file, true);
                          setLoungeTab("queue");
                        }
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => localFileInputRef.current?.click()}
                      className={`w-full py-3 px-4 rounded-xl border border-dashed text-xs font-heading font-bold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors ${
                        dimLights
                          ? "border-white/25 bg-white/5 hover:bg-white/10 text-white"
                          : "border-[#E3B4C5] bg-[#FAF3F6] hover:bg-[#F5E3EA] text-[#26161F]"
                      }`}
                    >
                      <FolderOpen className="w-4 h-4 text-[#E8527D] shrink-0" />
                      <span className="truncate">
                        {localFileName ? `Change file (${localFileName})` : "Choose local movie (.mp4 / .webm)"}
                      </span>
                    </button>
                  </div>
                </div>
              )}
            </aside>
          </div>
        </main>
      )}

      {/* Invite Partner Dialog (respects Dim Lights theme + backdrop click-to-close) */}
      <dialog
        ref={inviteDialogRef}
        aria-labelledby="cinema-invite-title"
        onClick={(e) => {
          if (e.target === e.currentTarget) setShowInviteModal(false);
        }}
        onCancel={(e) => {
          e.preventDefault();
          setShowInviteModal(false);
        }}
        className={`fixed inset-0 m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-sm overflow-auto rounded-[28px] border p-5 shadow-[0_24px_60px_-18px_rgba(61,28,44,0.28)] backdrop:bg-black/55 sm:p-6 ${
          dimLights
            ? "border-white/15 bg-[#221820] text-[#FFF4F7]"
            : "border-[#F0D5DF] bg-[#FFFDFB] text-[#26161F]"
        }`}
      >
        <div className="flex items-start justify-between gap-3">
          <div
            className={`grid size-10 shrink-0 place-items-center rounded-xl border ${
              dimLights
                ? "bg-[#E8527D]/20 border-[#E8527D]/40 text-[#FF8FAB]"
                : "bg-[#FFE8F0] border-[#F5CAD6] text-[#E8527D]"
            }`}
          >
            <Film className="size-5" aria-hidden="true" />
          </div>
          <button
            type="button"
            onClick={() => setShowInviteModal(false)}
            aria-label="Close invite modal"
            className={`grid size-10 shrink-0 place-items-center rounded-full cursor-pointer ${
              dimLights
                ? "text-[#D4B6C4] hover:bg-white/10"
                : "text-[#6B4E5D] hover:bg-[#FAF1F4]"
            }`}
          >
            <X className="size-5" aria-hidden="true" />
          </button>
        </div>

        <h2
          id="cinema-invite-title"
          className={`mt-2 font-heading text-xl font-bold ${dimLights ? "text-[#FFF4F7]" : "text-[#26161F]"}`}
        >
          Invite to Cozy Cinema
        </h2>
        <p className={`mt-1.5 text-sm font-sans leading-relaxed ${dimLights ? "text-[#D4B6C4]" : "text-[#6B4E5D]"}`}>
          Send this link to your partner. They&apos;ll land in your exact seat and sync right to your timestamp.
        </p>

        <div className="mt-4">
          <label
            htmlFor="cinema-invite-input"
            className={`text-xs font-sans font-semibold ${dimLights ? "text-[#E7CFD9]" : "text-[#4C2F3E]"}`}
          >
            Screening room link
          </label>
          <input
            ref={inviteInputRef}
            id="cinema-invite-input"
            type="text"
            readOnly
            value={getInviteUrl()}
            onFocus={(e) => e.currentTarget.select()}
            className={`mt-1.5 block min-h-11 w-full rounded-xl border px-3 text-base sm:text-xs font-mono ${
              dimLights
                ? "border-white/15 bg-black/30 text-[#FFF4F7]"
                : "border-[#ECD5DF] bg-[#FAF3F6] text-[#26161F]"
            }`}
          />
        </div>

        <button
          type="button"
          onClick={() => void handleCopyInviteLink()}
          className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[#E8527D] hover:bg-[#D13D68] px-4 font-heading text-sm font-bold text-white shadow-[0_10px_24px_-8px_rgba(232,82,125,0.55)] cursor-pointer transition-[transform,background-color] duration-150 active:scale-[0.97]"
        >
          {copiedLink ? <Check className="size-4" /> : <Copy className="size-4" />}
          <span>{copiedLink ? "Link copied" : "Copy cinema link"}</span>
        </button>

        <div
          className={`mt-3 rounded-xl border px-3.5 py-2.5 text-xs font-sans flex items-center justify-between gap-3 ${
            dimLights
              ? "border-white/12 bg-white/5 text-[#D4B6C4]"
              : "border-[#ECD5DF] bg-white text-[#4C2F3E]"
          }`}
        >
          <span className="shrink-0">Room code</span>
          <span
            className={`font-mono font-bold tracking-wider select-all truncate ${
              dimLights ? "text-[#FFF4F7]" : "text-[#26161F]"
            }`}
          >
            {roomId}
          </span>
        </div>
      </dialog>
    </div>
  );
}
