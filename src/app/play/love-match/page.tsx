"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import Link from "next/link";
import Navigation from "@/components/navigation";
import { toast } from "@/components/ui/toast";
import { useAuth } from "@/components/providers/auth-provider";
import { createClient } from "@/lib/supabase/client";
import {
  Heart, Sparkles, Check, ArrowRight, RotateCcw, Share2, ArrowLeft,
  Users, Lock, Shield, Trophy, PartyPopper, Smile, Loader2, Play,
  Copy, UserCheck
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { PikaIcon } from "@pikaicons/react";
import {
  ArrowLeftDuoStrokeIcon,
  ArrowRightDuoStrokeIcon,
  CheckTickCircleDuoStrokeIcon,
  CopyDuoStrokeIcon,
  HeartDuoStrokeIcon,
  LockCloseDuoStrokeIcon,
  RefreshDuoStrokeIcon,
  SparkleAi01DuoStrokeIcon,
} from "@pikaicons/core-free";
import { CoupleBeansMascot } from "@/components/couple-mascot";
import { MATCH_QUESTIONS, getMatchFeedback } from "@/lib/match-game/questions";

const MATCH_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
function deriveLoveMatchRoomCode(pairId: string): string {
  const seed = `pairfect-love-match-v1:${pairId}`;
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < seed.length; i++) {
    const c = seed.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ (c + i * 31), 0x85ebca6b) >>> 0;
  }
  let code = "";
  for (let i = 0; i < 4; i++) {
    h1 = Math.imul(h1 ^ (h2 >>> 3), 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ (h1 >>> 5), 0x85ebca6b) >>> 0;
    code += MATCH_ALPHABET[((h1 ^ h2) >>> 0) % MATCH_ALPHABET.length];
  }
  return code;
}

function titleCaseName(raw?: string | null, fallback = "Partner"): string {
  const clean = raw?.trim();
  if (!clean) return fallback;
  return clean.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
}

type GamePhase = "lobby" | "playing" | "locked" | "comparing" | "revealed" | "completed";

export default function LoveMatchGamePage() {
  const { user, pair, partner, profile, loading } = useAuth();
  const [supabase] = useState(() => createClient());

  const [phase, setPhase] = useState<GamePhase>("lobby");
  const [currentQIndex, setCurrentQIndex] = useState(0);
  const [myAnswer, setMyAnswer] = useState<string | null>(null);
  const [partnerAnswer, setPartnerAnswer] = useState<string | null>(null);
  const [partnerLocked, setPartnerLocked] = useState(false);
  const [partnerConnected, setPartnerConnected] = useState(false);
  const [dynamicPartnerName, setDynamicPartnerName] = useState<string>("");
  const [matchHistory, setMatchHistory] = useState<{ qIndex: number; isMatch: boolean; myAns: string; partnerAns: string }[]>([]);
  const [animatedPercentage, setAnimatedPercentage] = useState(0);
  const [copied, setCopied] = useState(false);

  // Guest & Room Code State
  const [roomCode, setRoomCode] = useState<string>("");
  const [guestName, setGuestName] = useState<string>("");
  const [guestInput, setGuestInput] = useState<string>("");
  const [isGuestPromptOpen, setIsGuestPromptOpen] = useState(false);
  const [myEffectiveId, setMyEffectiveId] = useState<string>("");

  const channelRef = useRef<any>(null);
  const currentQIndexRef = useRef(currentQIndex);
  useEffect(() => { currentQIndexRef.current = currentQIndex; }, [currentQIndex]);
  const currentQ = MATCH_QUESTIONS[currentQIndex];

  // ── 1. Initialize Room Code & Identity on Mount ──
  useEffect(() => {
    if (typeof window === "undefined" || loading) return;

    // Resolve or generate unique client id
    let clientId = user?.id;
    if (!clientId) {
      let storedGid = sessionStorage.getItem("pairfect_guest_id");
      if (!storedGid) {
        storedGid = `guest_${Math.random().toString(36).substring(2, 9)}`;
        sessionStorage.setItem("pairfect_guest_id", storedGid);
      }
      clientId = storedGid;
    }
    setMyEffectiveId(clientId);

    // Resolve Guest Name if not logged in
    const storedName = localStorage.getItem("pairfect_guest_name");
    if (storedName) {
      setGuestName(storedName);
    }

    // Resolve Room Code
    const params = new URLSearchParams(window.location.search);
    const queryRoom = params.get("room");

    if (queryRoom) {
      setRoomCode(queryRoom.trim());
      if (!user && !storedName) {
        setIsGuestPromptOpen(true);
      }
    } else if (pair?.id) {
      setRoomCode(deriveLoveMatchRoomCode(pair.id));
    } else {
      setRoomCode((prev) => prev || Math.random().toString(36).substring(2, 7).toUpperCase());
    }
  }, [loading, user, pair?.id]);

  const effectiveDisplayName = profile?.display_name || user?.email?.split("@")[0] || guestName || "You";
  const effectiveDisplayNameRef = useRef(effectiveDisplayName);
  useEffect(() => {
    effectiveDisplayNameRef.current = effectiveDisplayName;
  }, [effectiveDisplayName]);

  // ── 2. Realtime Channel Subscription ──
  useEffect(() => {
    if (!roomCode || !myEffectiveId || isGuestPromptOpen) return;

    const channelName = `match-room-${roomCode.toLowerCase()}`;
    const channel = supabase.channel(channelName, {
      config: { presence: { key: myEffectiveId } },
    });
    channelRef.current = channel;

    channel
      .on("presence", { event: "sync" }, () => {
        const state = channel.presenceState();
        const otherEntries = Object.entries(state)
          .filter(([key]) => key !== myEffectiveId)
          .flatMap(([_, presences]) => presences);

        if (otherEntries.length > 0) {
          setPartnerConnected(true);
          const otherInfo = otherEntries[0] as any;
          if (otherInfo?.user_name) {
            setDynamicPartnerName(otherInfo.user_name);
          }
        } else {
          setPartnerConnected(false);
        }
      })
      .on("broadcast", { event: "game-start" }, ({ payload }: any) => {
        setCurrentQIndex(payload.qIndex || 0);
        setMyAnswer(null);
        setPartnerAnswer(null);
        setPartnerLocked(false);
        setMatchHistory([]);
        setPhase("playing");
      })
      .on("broadcast", { event: "answer-locked" }, ({ payload }: any) => {
        if (payload.userId !== myEffectiveId && payload.qIndex === currentQIndexRef.current) {
          setPartnerLocked(true);
        }
      })
      .on("broadcast", { event: "answer-reveal" }, ({ payload }: any) => {
        if (payload.userId !== myEffectiveId && payload.qIndex === currentQIndexRef.current) {
          setPartnerAnswer(payload.answerId);
        }
      })
      .on("broadcast", { event: "next-question" }, ({ payload }: any) => {
        setCurrentQIndex(payload.nextIndex);
        setMyAnswer(null);
        setPartnerAnswer(null);
        setPartnerLocked(false);
        setPhase("playing");
      })
      .on("broadcast", { event: "game-complete" }, () => {
        setPhase("completed");
      })
      .on("broadcast", { event: "play-again" }, () => {
        setCurrentQIndex(0);
        setMyAnswer(null);
        setPartnerAnswer(null);
        setPartnerLocked(false);
        setMatchHistory([]);
        setPhase("playing");
      })
      .subscribe(async (status: any) => {
        if (status === "SUBSCRIBED") {
          await channel.track({
            online_at: new Date().toISOString(),
            user_name: effectiveDisplayNameRef.current,
            user_id: myEffectiveId,
          });
        }
      });

    return () => {
      channelRef.current = null;
      supabase.removeChannel(channel);
    };
  }, [roomCode, myEffectiveId, isGuestPromptOpen, supabase]);

  // ── 3. Reveal Trigger When Both Lock In ──
  useEffect(() => {
    if (myAnswer && partnerAnswer && phase === "locked") {
      setPhase("comparing");

      const isMatch = myAnswer === partnerAnswer;
      const newHistory = [...matchHistory, {
        qIndex: currentQIndex,
        isMatch,
        myAns: myAnswer,
        partnerAns: partnerAnswer,
      }];
      setMatchHistory(newHistory);

    }
  }, [myAnswer, partnerAnswer, currentQIndex, phase, matchHistory]);

  useEffect(() => {
    if (phase !== "comparing") return;
    const timer = setTimeout(() => setPhase("revealed"), 1600);
    return () => clearTimeout(timer);
  }, [phase]);

  // ── 4. Animated Percentage Meter ──
  useEffect(() => {
    if (phase === "revealed" || phase === "completed") {
      const totalAnswered = matchHistory.length || 1;
      const matchedCount = matchHistory.filter((h) => h.isMatch).length;
      const targetPercent = Math.round((matchedCount / totalAnswered) * 100);

      let start = 0;
      const duration = 1200;
      const stepTime = 30;
      const totalSteps = duration / stepTime;
      const increment = targetPercent / totalSteps;

      const timer = setInterval(() => {
        start += increment;
        if (start >= targetPercent) {
          setAnimatedPercentage(targetPercent);
          clearInterval(timer);
        } else {
          setAnimatedPercentage(Math.round(start));
        }
      }, stepTime);

      return () => clearInterval(timer);
    }
  }, [phase, matchHistory]);

  // ── Start Game ──
  const handleStartGame = () => {
    if (!partnerConnected) return;
    setCurrentQIndex(0);
    setMyAnswer(null);
    setPartnerAnswer(null);
    setPartnerLocked(false);
    setMatchHistory([]);
    setPhase("playing");

    if (channelRef.current) {
      channelRef.current.send({
        type: "broadcast",
        event: "game-start",
        payload: { startedBy: myEffectiveId, qIndex: 0 },
      });
    }
  };

  // ── Lock In Answer ──
  const handleSelectOption = (optionId: string) => {
    if (myAnswer) return;
    setMyAnswer(optionId);
    setPhase("locked");

    // Broadcast answer-locked without revealing choice
    if (channelRef.current) {
      channelRef.current.send({
        type: "broadcast",
        event: "answer-locked",
        payload: { userId: myEffectiveId, qIndex: currentQIndex },
      });

      // Send private answer to reveal payload
      channelRef.current.send({
        type: "broadcast",
        event: "answer-reveal",
        payload: { userId: myEffectiveId, answerId: optionId, qIndex: currentQIndex },
      });
    }
  };

  // ── Proceed to Next Question ──
  const handleNextQuestion = () => {
    if (currentQIndex + 1 < MATCH_QUESTIONS.length) {
      const nextIdx = currentQIndex + 1;
      setCurrentQIndex(nextIdx);
      setMyAnswer(null);
      setPartnerAnswer(null);
      setPartnerLocked(false);
      setPhase("playing");

      if (channelRef.current) {
        channelRef.current.send({
          type: "broadcast",
          event: "next-question",
          payload: { nextIndex: nextIdx },
        });
      }
    } else {
      setPhase("completed");
      channelRef.current?.send({
        type: "broadcast",
        event: "game-complete",
        payload: {},
      });
    }
  };

  // ── Restart Game ──
  const handlePlayAgain = () => {
    setCurrentQIndex(0);
    setMyAnswer(null);
    setPartnerAnswer(null);
    setPartnerLocked(false);
    setMatchHistory([]);
    setPhase("playing");

    if (channelRef.current) {
      channelRef.current.send({
        type: "broadcast",
        event: "play-again",
        payload: {},
      });
    }
  };

  // ── Copy Room Invite Link ──
  const handleCopyLink = async () => {
    if (typeof window === "undefined") return;
    const origin = window.location.origin;
    const shareUrl = `${origin}/play/love-match?room=${roomCode}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      toast.success("Love Match invite link copied!");
      setTimeout(() => setCopied(false), 2500);
    } catch {
      toast.info("Copy the address bar URL to invite your partner to this Love Match room.");
    }
  };

  // ── Handle Guest Join Submit ──
  const handleGuestSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!guestInput.trim()) return;
    const clean = guestInput.trim();
    setGuestName(clean);
    localStorage.setItem("pairfect_guest_name", clean);
    setIsGuestPromptOpen(false);
  };

  const isCurrentMatch = myAnswer && partnerAnswer && myAnswer === partnerAnswer;
  const userName = titleCaseName(effectiveDisplayName, "You");
  const partnerName = titleCaseName(dynamicPartnerName || partner?.display_name, "Your Partner");
  const isUuidRoom = roomCode.length > 12;

  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg)] text-[#1F1619] transition-colors sanctuary-page-pane">
      <Navigation />

      <main className="flex-1 max-w-4xl w-full mx-auto px-5 sm:px-8 pt-20 pb-24 lg:pb-16 flex flex-col justify-center">
        {/* Guest Join Modal */}
        {isGuestPromptOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
            <motion.div
              initial={{ scale: 0.96, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="max-w-md w-full p-8 rounded-[28px] bg-white border border-[#F5CAD6] shadow-2xl text-center space-y-6"
            >
              <CoupleBeansMascot className="w-24 h-18 mx-auto" interactive={false} />

              <div className="space-y-1.5">
                <h3 className="font-heading font-bold text-2xl tracking-[-0.025em] text-[#1F1619]">
                  You&apos;re invited to Love Match
                </h3>
                <p className="text-sm text-[#59474C] leading-relaxed">
                  Enter your name to join your partner&apos;s live match room — no signup needed.
                </p>
              </div>

              <form onSubmit={handleGuestSubmit} className="space-y-3.5">
                <input
                  type="text"
                  required
                  autoFocus
                  placeholder="Your name or nickname..."
                  value={guestInput}
                  onChange={(e) => setGuestInput(e.target.value)}
                  className="w-full px-4 py-3 rounded-2xl border border-[#F5CAD6] bg-[#FFF5F8] text-sm font-medium text-[#1F1619] focus:outline-none focus:border-[#E8527D] text-center"
                />

                <button
                  type="submit"
                  className="w-full py-3.5 px-6 rounded-full bg-gradient-to-b from-[#F0628C] to-[#D13D68] text-white text-sm font-semibold shadow-[0_10px_24px_-8px_rgba(209,61,104,0.48)] inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>Join match room</span>
                  <PikaIcon icon={ArrowRightDuoStrokeIcon} size={15} />
                </button>
              </form>
            </motion.div>
          </div>
        )}

        {/* Top Back Button & Progress */}
        <div className="flex items-center justify-between pb-6">
          <Link
            href="/play"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#59474C] hover:text-[#1F1619] transition-colors"
          >
            <PikaIcon icon={ArrowLeftDuoStrokeIcon} size={15} />
            <span>Back to Playroom</span>
          </Link>

          {phase !== "lobby" && (
            <span className="text-xs font-semibold text-[#736065] tabular-nums">
              Question {currentQIndex + 1} of {MATCH_QUESTIONS.length}
            </span>
          )}
        </div>

        {/* PHASE 1: WARM TWO-PARTNER LOBBY */}
        {phase === "lobby" && (
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, ease: [0.23, 1, 0.32, 1] }}
            className="max-w-xl mx-auto w-full p-7 sm:p-10 rounded-[28px] bg-white border border-[#F5CAD6] shadow-[0_18px_44px_-18px_rgba(54,28,22,0.2)] text-center space-y-7"
          >
            <CoupleBeansMascot className="w-24 h-18 mx-auto" interactive />

            <div className="space-y-2">
              <h1 className="text-3xl sm:text-4xl font-heading font-bold tracking-[-0.03em] text-[#1F1619]">
                Love Match
              </h1>
              <p className="text-sm text-[#59474C] max-w-md mx-auto leading-relaxed">
                One question, two screens. Both of you lock in your answer privately, then both cards flip at the exact same second.
              </p>
            </div>

            {/* Live Two-Partner Presence Strip (Zero exposed UUID, zero yellow slop pill) */}
            <div className="p-5 rounded-[22px] bg-[#FFF5F8] border border-[#F5CAD6] space-y-4">
              <div className="flex items-center justify-between gap-3">
                {/* You */}
                <div className="flex flex-col items-center text-center min-w-0 w-[112px]">
                  <span className="w-11 h-11 rounded-full bg-gradient-to-br from-[#FF5E8E] to-[#E8527D] text-white font-heading font-bold text-base flex items-center justify-center shadow-sm border-2 border-white">
                    {userName.charAt(0).toUpperCase()}
                  </span>
                  <p className="text-xs font-bold text-[#1F1619] truncate w-full mt-2">
                    {userName}
                  </p>
                  <p className="text-[11px] font-medium text-emerald-700 inline-flex items-center gap-1 mt-0.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                    Ready
                  </p>
                </div>

                {/* Live Connecting Thread */}
                <div className="flex-1 flex flex-col items-center gap-1.5 min-w-[60px]">
                  <div className="relative w-full h-1 rounded-full bg-[#F5CAD6]/70 overflow-hidden">
                    <motion.div
                      className="h-full rounded-full bg-[#E8527D]"
                      animate={
                        partnerConnected
                          ? { width: "100%", x: 0 }
                          : { width: "45%", x: ["-20%", "140%"] }
                      }
                      transition={
                        partnerConnected
                          ? { duration: 0.45, ease: [0.23, 1, 0.32, 1] }
                          : { duration: 2.2, repeat: Infinity, ease: "easeInOut" }
                      }
                    />
                  </div>
                  <span className="text-[11px] font-medium text-[#736065]">
                    {partnerConnected ? "Both screens synced" : "Waiting for partner"}
                  </span>
                </div>

                {/* Partner */}
                <div className="flex flex-col items-center text-center min-w-0 w-[112px]">
                  <span
                    className={`w-11 h-11 rounded-full font-heading font-bold text-base flex items-center justify-center border-2 border-white transition-all ${
                      partnerConnected
                        ? "bg-gradient-to-br from-[#60A5FA] to-[#4F86F7] text-white shadow-sm"
                        : "bg-white text-[#736065] border-dashed border-[#D8B4C4]"
                    }`}
                  >
                    {partnerName.charAt(0).toUpperCase()}
                  </span>
                  <p className="text-xs font-bold text-[#1F1619] truncate w-full mt-2">
                    {partnerName}
                  </p>
                  <p
                    className={`text-[11px] font-medium inline-flex items-center gap-1 mt-0.5 ${
                      partnerConnected ? "text-emerald-700" : "text-[#736065]"
                    }`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        partnerConnected ? "bg-emerald-500" : "bg-amber-400 animate-pulse"
                      }`}
                    />
                    {partnerConnected ? "Connected" : "Not here yet"}
                  </p>
                </div>
              </div>

              {/* Clean Invite Bar (Never prints a 36-char database UUID) */}
              <div className="pt-3.5 border-t border-[#F5CAD6]/70 flex flex-col sm:flex-row items-center justify-between gap-3 text-left">
                <p className="text-xs text-[#59474C]">
                  {partnerConnected
                    ? `You and ${partnerName} are in the same private room.`
                    : isUuidRoom
                    ? `Send ${partnerName} this link so they open the exact same room.`
                    : `Private room ${roomCode} · Share the link so they can join live.`}
                </p>

                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="shrink-0 inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white border border-[#F5CAD6] hover:border-[#E8527D] text-xs font-semibold text-[#1F1619] transition-colors shadow-2xs cursor-pointer"
                >
                  <PikaIcon
                    icon={copied ? CheckTickCircleDuoStrokeIcon : CopyDuoStrokeIcon}
                    size={14}
                    className={copied ? "text-emerald-600" : "text-[#E8527D]"}
                  />
                  <span>{copied ? "Invite copied" : "Copy invite link"}</span>
                </button>
              </div>
            </div>

            {/* Primary Launch CTA */}
            <div className="pt-1">
              <motion.button
                type="button"
                onClick={handleStartGame}
                disabled={!partnerConnected}
                whileHover={partnerConnected ? { scale: 1.02, y: -1 } : undefined}
                whileTap={partnerConnected ? { scale: 0.98 } : undefined}
                className="w-full py-3.5 px-6 rounded-full bg-gradient-to-b from-[#F0628C] to-[#D13D68] text-white text-sm font-semibold tracking-tight shadow-[0_12px_26px_-8px_rgba(209,61,104,0.48)] inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed transition-opacity"
              >
                <span>
                  {partnerConnected
                    ? "Start 2-player match"
                    : `Waiting for ${partnerName} to join...`}
                </span>
                {partnerConnected && <PikaIcon icon={ArrowRightDuoStrokeIcon} size={16} />}
              </motion.button>
            </div>
          </motion.div>
        )}

        {/* ACTIVE QUESTION & DUAL-SCREEN GAME STAGE */}
        {(phase === "playing" || phase === "locked" || phase === "comparing" || phase === "revealed") && (
          <div className="space-y-8">
            <div className="text-center space-y-2 max-w-2xl mx-auto">
              <h2 className="text-2xl sm:text-3xl md:text-4xl font-heading font-bold tracking-[-0.03em] text-[#1F1619] leading-tight">
                {currentQ.question}
              </h2>
              {currentQ.subtitle && (
                <p className="text-sm text-[#59474C]">{currentQ.subtitle}</p>
              )}
            </div>

            {/* Dual Player Stage */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch">
              {/* Player A (You) */}
              <div
                className={`p-6 sm:p-7 rounded-[26px] bg-white border-2 shadow-sm transition-all flex flex-col justify-between ${
                  myAnswer ? "border-[#FF8FAB]" : "border-[#F5CAD6]"
                }`}
              >
                <div className="flex items-center justify-between pb-4 border-b border-[#F5CAD6]/80">
                  <div className="flex items-center gap-2.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#FF5E8E]" />
                    <span className="font-heading font-bold text-sm text-[#1F1619]">
                      {userName} (You)
                    </span>
                  </div>
                  <span className="text-xs font-semibold text-[#D13D68] inline-flex items-center gap-1">
                    {myAnswer && <PikaIcon icon={LockCloseDuoStrokeIcon} size={13} />}
                    <span>{myAnswer ? "Locked in" : "Your turn"}</span>
                  </span>
                </div>

                <div className="space-y-2.5 my-5 flex-1 flex flex-col justify-center">
                  {currentQ.options.map((opt) => {
                    const isSelected = myAnswer === opt.id;
                    return (
                      <button
                        type="button"
                        key={opt.id}
                        disabled={!!myAnswer}
                        onClick={() => handleSelectOption(opt.id)}
                        className={`w-full p-3.5 rounded-2xl border text-left text-sm font-medium transition-all flex items-center justify-between gap-3 ${
                          isSelected
                            ? "bg-gradient-to-r from-[#F0628C] to-[#D13D68] text-white border-[#D13D68] shadow-sm scale-[1.01]"
                            : myAnswer
                            ? "bg-[#FFF5F8] border-[#F5CAD6]/70 text-[#736065]/70 cursor-not-allowed"
                            : "bg-[#FFF5F8] hover:bg-[#FFF0F4] border-[#F5CAD6] hover:border-[#E8527D] text-[#1F1619] cursor-pointer"
                        }`}
                      >
                        <span>{opt.text}</span>
                        {isSelected && (
                          <PikaIcon icon={CheckTickCircleDuoStrokeIcon} size={16} className="text-white shrink-0" />
                        )}
                      </button>
                    );
                  })}
                </div>

                <div className="pt-3 border-t border-[#F5CAD6]/80 flex items-center justify-between text-xs text-[#736065]">
                  <span className="inline-flex items-center gap-1">
                    <PikaIcon icon={LockCloseDuoStrokeIcon} size={13} className="text-[#E8527D]" />
                    Private until both lock
                  </span>
                  <span className="font-semibold text-[#D13D68]">
                    {myAnswer ? "Submitted" : "Pick one"}
                  </span>
                </div>
              </div>

              {/* Player B (Partner) */}
              <div
                className={`p-6 sm:p-7 rounded-[26px] bg-white border-2 shadow-sm transition-all flex flex-col justify-between ${
                  partnerLocked ? "border-[#93B4FF]" : "border-[#F5CAD6]"
                }`}
              >
                <div className="flex items-center justify-between pb-4 border-b border-[#F5CAD6]/80">
                  <div className="flex items-center gap-2.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#4F86F7]" />
                    <span className="font-heading font-bold text-sm text-[#1F1619]">
                      {partnerName}
                    </span>
                  </div>
                  <span className="text-xs font-semibold text-[#3B72F2] inline-flex items-center gap-1">
                    {partnerLocked && <PikaIcon icon={LockCloseDuoStrokeIcon} size={13} />}
                    <span>{partnerLocked ? "Locked in" : "Thinking..."}</span>
                  </span>
                </div>

                <div className="space-y-2.5 my-5 flex-1 flex flex-col justify-center">
                  {phase === "revealed" && partnerAnswer ? (
                    currentQ.options.map((opt) => {
                      const isPartnerSelected = partnerAnswer === opt.id;
                      return (
                        <div
                          key={opt.id}
                          className={`w-full p-3.5 rounded-2xl border text-left text-sm font-medium transition-all flex items-center justify-between gap-3 ${
                            isPartnerSelected
                              ? "bg-gradient-to-r from-[#5B8BF7] to-[#3B72F2] text-white border-[#3B72F2] shadow-sm scale-[1.01]"
                              : "bg-[#F8FAFF] border-[#E2ECFF] text-[#8C9BB8]"
                          }`}
                        >
                          <span>{opt.text}</span>
                          {isPartnerSelected && (
                            <PikaIcon icon={CheckTickCircleDuoStrokeIcon} size={16} className="text-white shrink-0" />
                          )}
                        </div>
                      );
                    })
                  ) : (
                    <div className="p-8 rounded-2xl bg-[#F8FAFF] border border-dashed border-[#C7DAFF] text-center space-y-3 my-auto">
                      <div className="w-11 h-11 rounded-full bg-white border border-[#C7DAFF] text-[#4F86F7] flex items-center justify-center mx-auto shadow-2xs">
                        <PikaIcon
                          icon={partnerLocked ? LockCloseDuoStrokeIcon : SparkleAi01DuoStrokeIcon}
                          size={18}
                        />
                      </div>
                      <div className="space-y-1">
                        <p className="text-sm font-bold text-[#1F1619]">
                          {partnerLocked
                            ? `${partnerName} locked their answer`
                            : `Waiting for ${partnerName} to choose...`}
                        </p>
                        <p className="text-xs text-[#736065]">
                          {partnerLocked
                            ? "Both choices reveal at the exact same second."
                            : "Neither of you can peek before submitting."}
                        </p>
                      </div>
                    </div>
                  )}
                </div>

                <div className="pt-3 border-t border-[#F5CAD6]/80 flex items-center justify-between text-xs text-[#736065]">
                  <span className="inline-flex items-center gap-1">
                    <PikaIcon icon={LockCloseDuoStrokeIcon} size={13} className="text-[#4F86F7]" />
                    Synced live
                  </span>
                  <span className="font-semibold text-[#3B72F2]">
                    {partnerLocked ? "Locked in" : "Choosing"}
                  </span>
                </div>
              </div>
            </div>

            {/* Reveal Result Card */}
            <AnimatePresence>
              {phase === "revealed" && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.96, y: 12 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  className="max-w-lg mx-auto p-6 sm:p-8 rounded-[26px] bg-white border border-[#F5CAD6] shadow-lg text-center space-y-5"
                >
                  <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-[#E8527D] text-white shadow-md">
                    <PikaIcon
                      icon={isCurrentMatch ? HeartDuoStrokeIcon : SparkleAi01DuoStrokeIcon}
                      size={22}
                    />
                  </div>

                  <div className="space-y-1">
                    <h3 className="text-2xl font-heading font-bold tracking-[-0.025em] text-[#1F1619]">
                      {isCurrentMatch ? "Exact match!" : "Different picks"}
                    </h3>
                    <p className="text-sm text-[#59474C]">
                      {isCurrentMatch
                        ? "Both of you chose the exact same answer."
                        : "Opposites keep things interesting."}
                    </p>
                  </div>

                  <div className="p-4 rounded-2xl bg-[#FFF5F8] border border-[#F5CAD6] flex items-center justify-between max-w-xs mx-auto">
                    <span className="text-xs font-semibold text-[#736065]">Overall sync</span>
                    <span className="font-heading font-bold text-lg text-[#E8527D] tabular-nums">
                      {animatedPercentage}%
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={handleNextQuestion}
                    className="px-7 py-3 rounded-full bg-gradient-to-b from-[#F0628C] to-[#D13D68] text-white text-sm font-semibold shadow-[0_10px_24px_-8px_rgba(209,61,104,0.48)] inline-flex items-center gap-2 cursor-pointer"
                  >
                    <span>
                      {currentQIndex + 1 < MATCH_QUESTIONS.length
                        ? "Next question"
                        : "See final score"}
                    </span>
                    <PikaIcon icon={ArrowRightDuoStrokeIcon} size={15} />
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}

        {/* COMPLETION / FINAL SCORE SCREEN */}
        {phase === "completed" && (
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            className="max-w-xl mx-auto w-full p-8 sm:p-11 rounded-[28px] bg-white border border-[#F5CAD6] shadow-xl text-center space-y-7"
          >
            <CoupleBeansMascot className="w-24 h-18 mx-auto" interactive />

            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-[#D13D68]">Love Match complete</p>
              <div className="text-6xl sm:text-7xl font-heading font-bold text-[#E8527D] tracking-[-0.04em] tabular-nums">
                {animatedPercentage}%
              </div>
              <p className="text-sm font-semibold text-[#1F1619]">
                in sync · {matchHistory.filter((h) => h.isMatch).length} of {matchHistory.length} matched
              </p>
            </div>

            <div className="p-5 rounded-2xl bg-[#FFF5F8] border border-[#F5CAD6] space-y-1.5 text-left">
              <p className="text-sm font-bold text-[#1F1619]">
                {getMatchFeedback(animatedPercentage).headline}
              </p>
              <p className="text-sm text-[#59474C] leading-relaxed">
                {getMatchFeedback(animatedPercentage).message}
              </p>
            </div>

            {!user && (
              <div className="p-5 rounded-2xl border border-[#F5CAD6] bg-[#FFF4F7] text-left space-y-2">
                <p className="text-sm font-bold text-[#D13D68] inline-flex items-center gap-1.5">
                  <PikaIcon icon={HeartDuoStrokeIcon} size={15} />
                  <span>Keep your memories together</span>
                </p>
                <p className="text-xs text-[#59474C] leading-relaxed">
                  Create a private Pairfect space for wax-sealed love letters, a shared gratitude jar, and live date nights.
                </p>
                <Link
                  href="/signup"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#E8527D] hover:underline pt-1"
                >
                  <span>Create your free space</span>
                  <PikaIcon icon={ArrowRightDuoStrokeIcon} size={14} />
                </Link>
              </div>
            )}

            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-1">
              <button
                type="button"
                onClick={handlePlayAgain}
                className="w-full sm:w-auto px-7 py-3 rounded-full bg-gradient-to-b from-[#F0628C] to-[#D13D68] text-white text-sm font-semibold shadow-[0_10px_24px_-8px_rgba(209,61,104,0.48)] inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <PikaIcon icon={RefreshDuoStrokeIcon} size={15} />
                <span>Play again</span>
              </button>

              <Link
                href="/play"
                className="w-full sm:w-auto px-7 py-3 rounded-full bg-white border border-[#F5CAD6] hover:border-[#E8527D] text-sm font-semibold text-[#1F1619] transition-colors inline-flex items-center justify-center"
              >
                Back to Playroom
              </Link>
            </div>
          </motion.div>
        )}
      </main>
    </div>
  );
}
