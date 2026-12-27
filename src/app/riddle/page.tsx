"use client";

import { useEffect, useState, useRef } from "react";
import Link from "next/link";
import { useAuth } from "@/components/providers/auth-provider";
import { createClient } from "@/lib/supabase/client";
import Navigation from "@/components/navigation";
import { toast } from "@/components/ui/toast";
import { 
  Gamepad2, Check, X, Loader2, AlertCircle, 
  Trophy, Sparkles, Send, Lock, Unlock, 
  ArrowLeft, Timer, MessageSquare, Plus, RefreshCw, HelpCircle
} from "lucide-react";
import { format, parseISO } from "date-fns";
import { checkCorrectAnswer } from "@/lib/string-similarity";
import { UnpairedPrompt } from "@/components/unpaired-prompt";
import { CoupleBeansMascot } from "@/components/couple-mascot";
import { PikaIcon } from "@pikaicons/react";
import {
  ArrowRightDuoStrokeIcon,
  SparkleAi01DuoStrokeIcon,
} from "@pikaicons/core-free";

import { useNotifications } from "@/components/providers/notification-provider";

export default function RiddlePage() {
  const { user, pair, partner, loading } = useAuth();
  const { sendGameNotification } = useNotifications();
  const supabase = createClient();

  // Notify partner only when starting a new Riddle Night session (not on passive browsing)

  const [riddles, setRiddles] = useState<any[]>([]);
  const [sessions, setSessions] = useState<any[]>([]);
  const [activeSession, setActiveSession] = useState<any>(null);
  const [fetching, setFetching] = useState(true);

  // Lobby choices
  const [selectedTimer, setSelectedTimer] = useState<number | null>(180); // default 3 min
  const [initiatingSession, setInitiatingSession] = useState(false);

  // Active game states
  const [myAnswerInput, setMyAnswerInput] = useState("");
  const [submittingAnswer, setSubmittingAnswer] = useState(false);
  const [myAnswerSubmitted, setMyAnswerSubmitted] = useState<any>(null);
  const [partnerAnswerSubmitted, setPartnerAnswerSubmitted] = useState<any>(null);
  
  const [secondsRemaining, setSecondsRemaining] = useState<number | null>(null);
  const [partnerOnline, setPartnerOnline] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const channelRef = useRef<any>(null);

  // 1. Fetch Riddles & Historic Sessions
  const fetchLobbyData = async () => {
    if (!pair) return;
    try {
      // Fetch riddles pool
      const { data: rData } = await supabase.from("riddles").select("*");
      setRiddles(rData || []);

      // Fetch sessions
      const { data: sData, error: sErr } = await supabase
        .from("riddle_sessions")
        .select(`
          *,
          riddles (
            question,
            answer,
            category,
            difficulty
          )
        `)
        .eq("pair_id", pair.id)
        .order("started_at", { ascending: false });

      if (sErr) throw sErr;
      setSessions(sData || []);
    } catch (e: any) {
      console.error(e);
      setError(e.message || "Failed to load riddle sessions.");
    } finally {
      setFetching(false);
    }
  };

  useEffect(() => {
    if (!loading && pair) {
      fetchLobbyData();

      // Realtime subscription for sessions list updates
      const listChan = supabase
        .channel(`riddles-list-${pair.id}`)
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "riddle_sessions", filter: `pair_id=eq.${pair.id}` },
          () => fetchLobbyData()
        )
        .subscribe();

      return () => {
        supabase.removeChannel(listChan);
      };
    }
  }, [loading, pair]);

  // 2. Fetch Active Session details & answers
  const loadSessionDetails = async (sessionId: string) => {
    try {
      const { data: sess } = await supabase
        .from("riddle_sessions")
        .select(`
          *,
          riddles (
            question,
            answer,
            category,
            difficulty
          )
        `)
        .eq("id", sessionId)
        .single();

      if (!sess) return;

      const { data: answers } = await supabase
        .from("riddle_answers")
        .select("*")
        .eq("session_id", sessionId);

      const mine = answers?.find((a: any) => a.user_id === user?.id);
      const partnerAns = answers?.find((a: any) => a.user_id !== user?.id);

      setMyAnswerSubmitted(mine || null);
      setPartnerAnswerSubmitted(partnerAns || null);
      setActiveSession((prev: any) => {
        if (!prev || prev.id !== sess.id) {
          setMyAnswerInput(mine?.answer_text || "");
        } else if (mine?.answer_text) {
          setMyAnswerInput(mine.answer_text);
        }
        return sess;
      });
    } catch (e) {
      console.error(e);
    }
  };

  // 3. Realtime subscription to active session answers & status updates
  const activeSessionId = activeSession?.id;
  useEffect(() => {
    if (!activeSessionId || !user?.id) return;

    if (channelRef.current) {
      supabase.removeChannel(channelRef.current);
    }

    const channel = supabase.channel(`riddle-sync-${activeSessionId}`, {
      config: { broadcast: { self: false }, presence: { key: user.id } },
    });
    channelRef.current = channel;

    channel
      .on("broadcast", { event: "lock-in" }, async ({ payload }: any) => {
        if (payload.userId !== user.id) {
          const { data: answers } = await supabase
            .from("riddle_answers")
            .select("*")
            .eq("session_id", activeSessionId);
          const partnerAns = answers?.find((a: any) => a.user_id !== user.id);
          if (partnerAns) setPartnerAnswerSubmitted(partnerAns);
        }
      })
      .on("broadcast", { event: "reveal" }, () => {
        setActiveSession((prev: any) => (prev ? { ...prev, status: "revealed" } : prev));
        void loadSessionDetails(activeSessionId);
      })
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "riddle_answers", filter: `session_id=eq.${activeSession.id}` },
        (payload: any) => {
          const newAns = payload.new;
          if (newAns.user_id === user.id) {
            setMyAnswerSubmitted(newAns);
          } else {
            setPartnerAnswerSubmitted(newAns);
          }
        }
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "riddle_sessions", filter: `id=eq.${activeSession.id}` },
        (payload: any) => {
          setActiveSession((prev: any) => (prev ? { ...prev, ...payload.new } : payload.new));
        }
      )
      .on("presence", { event: "sync" }, () => {
        const presences = channel.presenceState();
        const userKeys = Object.keys(presences);
        const isPartnerOnline = userKeys.some(key => key !== user.id);
        setPartnerOnline(isPartnerOnline);
      })
      .subscribe(async (status: string) => {
        if (status === "SUBSCRIBED") {
          channel.track({ userId: user.id, onlineAt: new Date().toISOString() });
        }
      });

    return () => {
      channelRef.current = null;
      supabase.removeChannel(channel);
    };
  }, [activeSessionId, user?.id]);

  // 4. Reveal state transition (defined before countdown effect)
  const handleReveal = async () => {
    if (!activeSession || activeSession.status === "revealed") return;

    try {
      await supabase
        .from("riddle_sessions")
        .update({ status: "revealed" })
        .eq("id", activeSession.id);

      channelRef.current?.send({
        type: "broadcast",
        event: "reveal",
        payload: { sessionId: activeSession.id },
      });
      setActiveSession((prev: any) => (prev ? { ...prev, status: "revealed" } : prev));
      fetchLobbyData();
    } catch (e) {
      console.error(e);
    }
  };

  // 4b. Timer Countdown Sync (Server started_at calculation)
  useEffect(() => {
    if (!activeSession || activeSession.status === "revealed" || !activeSession.timer_seconds) {
      queueMicrotask(() => setSecondsRemaining(null));
      return;
    }

    let revealed = false;
    let interval: ReturnType<typeof setInterval> | null = null;
    const updateTimer = () => {
      const startMs = parseISO(activeSession.started_at).getTime();
      const nowMs = Date.now();
      const elapsed = Math.floor((nowMs - startMs) / 1000);
      const remaining = activeSession.timer_seconds - elapsed;

      if (remaining <= 0) {
        setSecondsRemaining(0);
        if (interval) {
          clearInterval(interval);
          interval = null;
        }
        if (!revealed) {
          revealed = true;
          void handleReveal();
        }
      } else {
        setSecondsRemaining(remaining);
      }
    };

    updateTimer();
    if (!revealed) {
      interval = setInterval(updateTimer, 1000);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [activeSession]);

  // 5. Submit Riddle Answer
  const handleLockIn = async () => {
    if (!activeSession || submittingAnswer || myAnswerSubmitted || !user) return;
    setSubmittingAnswer(true);

    const ansText = myAnswerInput.trim() || "No answer submitted";

    try {
      const { data, error: err } = await supabase
        .from("riddle_answers")
        .insert({
          session_id: activeSession.id,
          user_id: user.id,
          answer_text: ansText
        })
        .select()
        .single();

      if (err) throw err;
      setMyAnswerSubmitted(data);

      // Broadcast lock-in event
      channelRef.current?.send({
        type: "broadcast",
        event: "lock-in",
        payload: { userId: user.id }
      });
    } catch (e: any) {
      console.error(e);
      toast.error(e?.message || "Failed to submit answer. Please try again.");
    } finally {
      setSubmittingAnswer(false);
    }
  };

  // 6. Auto-reveal once both answers are locked in

  useEffect(() => {
    if (activeSession && activeSession.status !== "revealed" && myAnswerSubmitted && partnerAnswerSubmitted) {
      handleReveal();
    }
  }, [activeSession, myAnswerSubmitted, partnerAnswerSubmitted]);

  // 7. Start Riddle Session
  const handleStartRiddle = async () => {
    if (!pair || riddles.length === 0 || initiatingSession || !user) return;
    setInitiatingSession(true);
    setError(null);

    try {
      // Prefer unplayed riddles so couples don't get repeats
      const playedIds = new Set([...sessions.map((s: any) => s.riddle_id), activeSession?.riddle_id].filter(Boolean));
      const freshPool = riddles.filter((r) => !playedIds.has(r.id));
      const pool = freshPool.length > 0 ? freshPool : riddles;
      const randomRiddle = pool[Math.floor(Math.random() * pool.length)];

      const { data, error: err } = await supabase
        .from("riddle_sessions")
        .insert({
          pair_id: pair.id,
          riddle_id: randomRiddle.id,
          timer_seconds: selectedTimer,
          status: "active"
        })
        .select()
        .single();

      if (err) throw err;

      void sendGameNotification("Riddle Night", "/riddle");
      await loadSessionDetails(data.id);
    } catch (e: any) {
      console.error(e);
      const msg = e?.message || "Failed to initiate riddle session."; setError(msg); toast.error(msg);
    } finally {
      setInitiatingSession(false);
    }
  };

  // 8. Fuzz Match Helper
  const checkCorrect = (userAns: string, correctAns: string) => {
    return checkCorrectAnswer(userAns, correctAns);
  };

  if (loading) {
    return (
      <div className="flex-1 flex flex-col min-h-screen sanctuary-page-pane">
        <Navigation />
        <div className="flex-1 flex items-center justify-center">
          <Loader2 className="w-8 h-8 text-[var(--burgundy)] animate-spin" />
        </div>
      </div>
    );
  }

  if (!pair) {
    return (
      <UnpairedPrompt
        title="Riddle Night"
        description="Co-op brain teasers with synchronized timers and fuzzy answer matching. Connect your partner to crack riddles together."
        icon={HelpCircle}
      />
    );
  }

  const partnerName = partner?.display_name || "Partner";

  return (
    <div className="relative min-h-screen flex flex-col pb-24 md:pb-8 bg-[var(--bg)] text-[var(--text)] transition-colors duration-300 sanctuary-page-pane">
      {/* soft ambient warmth */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-10 animate-fade-in"
        style={{
          background: "radial-gradient(60rem 40rem at 15% -10%, var(--glass-border) 0%, transparent 55%)",
        }}
      />
      <Navigation />

      <main className="max-w-4xl w-full mx-auto px-5 sm:px-8 pt-20 pb-16 flex-1 flex flex-col justify-start z-10 animate-fade-in">
        
        {/* LOBBY SCREEN */}
        {!activeSession && (
          <div className="space-y-8">
            <div className="flex items-center gap-4 border-b border-[var(--border)]/60 pb-6">
              <CoupleBeansMascot className="w-16 h-12 mx-0 shrink-0 hidden sm:flex" interactive />
              <div className="space-y-1">
                <h1 className="text-3xl sm:text-4xl font-heading font-bold tracking-[-0.03em] text-[#1F1619]">
                  Riddle Night
                </h1>
                <p className="text-sm text-[#59474C] max-w-2xl leading-relaxed">
                  Pick a pace, lock in your guesses privately, and see who cracks the riddle first.
                </p>
              </div>
            </div>

            {/* Config & Launch Card */}
            <div className="rounded-[26px] border border-[#F5CAD6] bg-white p-6 sm:p-7 shadow-[0_14px_34px_-16px_rgba(54,28,22,0.16)] flex flex-col md:flex-row md:items-center justify-between gap-6">
              <div className="space-y-3 text-left w-full md:w-auto">
                <div>
                  <h2 className="font-heading font-bold text-base text-[#1F1619]">
                    Choose your timer
                  </h2>
                  <p className="text-xs text-[#736065]">
                    Both screens count down together once you begin.
                  </p>
                </div>
                <div className="inline-flex flex-wrap gap-2">
                  {[
                    { label: "3 minutes", value: 180 },
                    { label: "5 minutes", value: 300 },
                    { label: "No timer", value: null }
                  ].map((opt) => (
                    <button
                      type="button"
                      key={opt.label}
                      onClick={() => setSelectedTimer(opt.value)}
                      className={`px-4 py-2 rounded-full text-xs font-semibold transition-all cursor-pointer border ${
                        selectedTimer === opt.value
                          ? "bg-[#E8527D] text-white border-[#E8527D] shadow-xs"
                          : "bg-[#FFF5F8] text-[#59474C] border-[#F5CAD6] hover:border-[#E8527D]/60"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={handleStartRiddle}
                disabled={initiatingSession || riddles.length === 0}
                className="w-full md:w-auto inline-flex items-center justify-center gap-2 py-3.5 px-7 rounded-full text-sm font-semibold text-white bg-gradient-to-b from-[#F0628C] to-[#D13D68] shadow-[0_10px_24px_-8px_rgba(209,61,104,0.48)] hover:opacity-95 disabled:opacity-50 active:scale-[0.98] transition-all cursor-pointer shrink-0"
              >
                {initiatingSession ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <PikaIcon icon={SparkleAi01DuoStrokeIcon} size={16} />
                )}
                <span>Start a riddle</span>
                <PikaIcon icon={ArrowRightDuoStrokeIcon} size={15} />
              </button>
            </div>

            {/* Session log list */}
            <div className="space-y-4">
              <h2 className="font-heading font-bold text-lg text-[#1F1619]">
                Past riddles ({sessions.length})
              </h2>

              {fetching ? (
                <div className="text-center py-8">
                  <Loader2 className="w-6 h-6 text-[#E8527D] animate-spin mx-auto" />
                </div>
              ) : sessions.length === 0 ? (
                <div className="rounded-[24px] border border-[#F5CAD6] bg-white/80 p-10 text-center text-sm text-[#736065]">
                  No riddles played yet. Start your first round above.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {sessions.map((s: any) => {
                    const riddleInfo = s.riddles;
                    return (
                      <div
                        key={s.id}
                        onClick={() => loadSessionDetails(s.id)}
                        className="rounded-2xl border border-[var(--border)] bg-[var(--bg-secondary)] p-5 shadow-sm paper-grain hover:scale-[1.01] active:scale-[0.99] transition-all cursor-pointer flex flex-col justify-between"
                      >
                        <div className="space-y-2">
                          <div className="flex justify-between items-center">
                            <span className={`text-[9px] font-mono font-bold uppercase tracking-wider px-2 py-0.5 rounded border ${
                              s.status === "revealed" 
                                ? "bg-emerald-500/10 text-emerald-500 border-emerald-500/20" 
                                : "bg-amber-500/10 text-amber-500 border-amber-500/20 animate-pulse"
                            }`}>
                              {s.status === "revealed" ? "Solved" : "In progress"}
                            </span>
                            <span className="text-[9px] text-[var(--text-soft)] font-mono">
                              {format(parseISO(s.started_at), "MMM d, h:mm a")}
                            </span>
                          </div>

                          <h3 className="text-base font-bold text-[var(--text)] leading-snug line-clamp-2">
                            "{riddleInfo?.question}"
                          </h3>
                        </div>

                        {s.status === "revealed" && (
                          <div className="mt-4 pt-3 border-t border-[var(--border)]/40 flex items-center space-x-1.5 text-xs text-[var(--text-soft)]">
                            <span>Ans: </span>
                            <span className="font-bold text-[var(--text)]">
                              {riddleInfo?.answer}
                            </span>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ACTIVE SESSION VIEW */}
        {activeSession && (
          <div className="max-w-2xl w-full mx-auto space-y-6">
            
            {/* Header Details */}
            <div className="flex items-center justify-between pb-4 border-b border-[var(--border)]/40">
              <button
                onClick={() => {
                  setActiveSession(null);
                  fetchLobbyData();
                }}
                className="inline-flex items-center space-x-1.5 text-xs font-bold text-[var(--text-soft)] hover:text-[var(--text)] uppercase font-mono tracking-widest cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Riddle Lobby</span>
              </button>

              <div className="text-right">
                <span className="bg-[var(--burgundy)]/10 text-[var(--burgundy)] text-[10px] font-mono font-bold uppercase tracking-wider px-2 py-0.5 rounded border border-[var(--burgundy)]/20">
                  {activeSession.riddles?.category || "Riddle Round"}
                </span>
                <p className="text-[10px] text-[var(--text-soft)] uppercase font-mono mt-1 font-bold">
                  {activeSession.riddles?.difficulty} • {activeSession.riddles?.category}
                </p>
              </div>
            </div>

            {/* Riddle display board */}
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-secondary)] p-6 sm:p-8 shadow-sm paper-grain space-y-8 text-center relative overflow-hidden">
              
              {/* Radial gradient background */}
              <div className="absolute inset-0 bg-gradient-to-b from-primary/5 to-transparent pointer-events-none" />

              {/* The Riddle Question */}
              <div className="space-y-2 z-10 relative">
                <p className="text-xs font-mono font-bold text-[var(--burgundy)] uppercase tracking-widest">
                  Can you solve this?
                </p>
                <h2 className="text-xl sm:text-2xl font-heading font-bold text-[var(--text)] leading-normal max-w-xl mx-auto">
                  {activeSession.riddles?.question}
                </h2>
              </div>

              {/* SVG circular countdown timer */}
              {secondsRemaining !== null && secondsRemaining > 0 && activeSession.status !== "revealed" && (
                <div className="flex flex-col items-center justify-center space-y-2 z-10 relative">
                  <div className="relative w-20 h-20">
                    <svg className="w-full h-full transform -rotate-90" viewBox="0 0 100 100">
                      <circle
                        cx="50"
                        cy="50"
                        r="36"
                        className="stroke-muted fill-none"
                        strokeWidth="4"
                      />
                      <circle
                        cx="50"
                        cy="50"
                        r="36"
                        className={`fill-none transition-all duration-1000 ${
                          secondsRemaining < 30 ? "stroke-red-500" : "stroke-primary"
                        }`}
                        strokeWidth="4"
                        strokeDasharray="226.2"
                        strokeDashoffset={226.2 - (226.2 * secondsRemaining) / (activeSession.timer_seconds || 1)}
                        strokeLinecap="round"
                      />
                    </svg>
                    <div className="absolute inset-0 flex items-center justify-center text-sm font-mono font-black text-[var(--text)]">
                      {secondsRemaining}s
                    </div>
                  </div>
                </div>
              )}

              {/* Input Response Box */}
              {!myAnswerSubmitted && activeSession.status !== "revealed" && (
                <div className="max-w-md mx-auto space-y-4 z-10 relative animate-fade-in">
                  <textarea
                    value={myAnswerInput}
                    onChange={(e) => setMyAnswerInput(e.target.value)}
                    placeholder="Type your private guess here... discussing aloud is allowed!"
                    className="input-warm block w-full h-24 resize-none"
                  />

                  <button
                    onClick={handleLockIn}
                    disabled={submittingAnswer || !myAnswerInput.trim()}
                    className="w-full flex items-center justify-center space-x-2 py-3 px-6 rounded-xl text-sm font-bold text-white btn-primary hover:opacity-95 disabled:opacity-50 disabled:scale-100 active:scale-[0.98] transition-all cursor-pointer shadow-md"
                  >
                    <Lock className="w-4 h-4" />
                    <span>Lock In My Answer 🔒</span>
                  </button>
                </div>
              )}

              {/* Locked in waiting screen */}
              {myAnswerSubmitted && !partnerAnswerSubmitted && activeSession.status !== "revealed" && (
                <div className="py-8 flex flex-col items-center justify-center space-y-3 max-w-md mx-auto z-10 relative animate-fade-in">
                  <div className="w-12 h-12 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-500 flex items-center justify-center">
                    <Check className="w-5 h-5" />
                  </div>
                  <p className="text-sm font-bold text-[var(--text)]">
                    Your answer has been locked in!
                  </p>
                  <p className="text-xs text-[var(--text-soft)]">
                    {partnerOnline ? `Waiting for ${partnerName} to submit...` : `${partnerName} is offline. Waiting for their guess...`}
                  </p>
                </div>
              )}

              {/* Reveal Answers Board */}
              {activeSession.status === "revealed" && (
                <div className="space-y-8 animate-fade-in z-10 relative text-left">
                  
                  {/* Correct Answer Card */}
                  <div className="rounded-xl border border-yellow-500/20 bg-yellow-500/5 p-5 space-y-2 flex items-start justify-between">
                    <div>
                      <p className="text-[10px] font-mono font-bold text-yellow-600 uppercase tracking-widest">
                        Correct Riddle Answer
                      </p>
                      <p className="text-lg font-black text-[var(--text)] mt-1">
                        "{activeSession.riddles?.answer}"
                      </p>
                    </div>
                    <div className="w-10 h-10 rounded-full bg-yellow-500/10 text-yellow-500 flex items-center justify-center">
                      <Sparkles className="w-5 h-5 fill-yellow-500/10" />
                    </div>
                  </div>

                  {/* Partner comparison slots */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    
                    {/* Your Answer */}
                    <div className={`rounded-xl border p-5 shadow-sm space-y-3 flex flex-col justify-between ${
                      checkCorrect(myAnswerSubmitted?.answer_text, activeSession.riddles?.answer)
                        ? "border-emerald-500/20 bg-emerald-500/5"
                        : "border-red-500/20 bg-red-500/5"
                    }`}>
                      <div className="space-y-1">
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] font-mono font-bold text-[var(--text-soft)] uppercase tracking-widest">
                            Your Guess
                          </span>
                          {checkCorrect(myAnswerSubmitted?.answer_text, activeSession.riddles?.answer) ? (
                            <span className="inline-flex items-center space-x-1 text-[9px] font-bold text-emerald-500 font-mono uppercase bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20">
                              <Check className="w-3 h-3" />
                              <span>Correct</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center space-x-1 text-[9px] font-bold text-red-500 font-mono uppercase bg-red-500/10 px-2 py-0.5 rounded border border-red-500/20">
                              <X className="w-3 h-3" />
                              <span>Incorrect</span>
                            </span>
                          )}
                        </div>
                        <p className="text-base font-bold text-[var(--text)]">
                          {myAnswerSubmitted?.answer_text ? `“${myAnswerSubmitted.answer_text}”` : <span className="font-normal italic text-[var(--text-soft)]">No guess submitted</span>}
                        </p>
                      </div>
                    </div>

                    {/* Partner Answer */}
                    <div className={`rounded-xl border p-5 shadow-sm space-y-3 flex flex-col justify-between ${
                      checkCorrect(partnerAnswerSubmitted?.answer_text, activeSession.riddles?.answer)
                        ? "border-emerald-500/20 bg-emerald-500/5"
                        : "border-red-500/20 bg-red-500/5"
                    }`}>
                      <div className="space-y-1">
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] font-mono font-bold text-stone-500 uppercase tracking-widest">
                            {partnerName}'s Guess
                          </span>
                          {checkCorrect(partnerAnswerSubmitted?.answer_text, activeSession.riddles?.answer) ? (
                            <span className="inline-flex items-center space-x-1 text-[9px] font-bold text-emerald-500 font-mono uppercase bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20">
                              <Check className="w-3 h-3" />
                              <span>Correct</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center space-x-1 text-[9px] font-bold text-red-500 font-mono uppercase bg-red-500/10 px-2 py-0.5 rounded border border-red-500/20">
                              <X className="w-3 h-3" />
                              <span>Incorrect</span>
                            </span>
                          )}
                        </div>
                        <p className="text-base font-bold text-[var(--text)]">
                          {partnerAnswerSubmitted?.answer_text ? `“${partnerAnswerSubmitted.answer_text}”` : <span className="font-normal italic text-[var(--text-soft)]">No guess submitted</span>}
                        </p>
                      </div>
                    </div>

                  </div>

                  {/* End-of-round continuation footer */}
                  <div className="pt-4 border-t border-[var(--border)]/50 flex flex-wrap items-center justify-center gap-3">
                    <button
                      type="button"
                      disabled={initiatingSession}
                      onClick={() => void handleStartRiddle()}
                      className="btn-journal py-2.5 px-5 text-xs font-heading font-bold cursor-pointer"
                    >
                      {initiatingSession ? "Loading next riddle…" : "Next Riddle →"}
                    </button>
                    <Link
                      href="/play"
                      className="py-2.5 px-4 rounded-xl bg-white border border-[var(--border)] hover:border-[var(--burgundy)]/40 text-xs font-heading font-semibold text-[var(--text)] transition-colors"
                    >
                      Switch Activity
                    </Link>
                  </div>

                </div>
              )}

              {/* Status display footer */}
              {secondsRemaining !== 0 && activeSession.status !== "revealed" && (
                <div className="flex items-center justify-center gap-6 border-t border-[var(--border)]/40 pt-4 text-xs font-mono">
                  <div className="flex items-center space-x-1.5">
                    <span className={`w-2 h-2 rounded-full ${myAnswerSubmitted ? "bg-emerald-500" : "bg-amber-500 animate-pulse"}`} />
                    <span>You: {myAnswerSubmitted ? "Locked in 🔒" : "Solving 🤔"}</span>
                  </div>
                  <div className="flex items-center space-x-1.5">
                    <span className={`w-2 h-2 rounded-full ${partnerAnswerSubmitted ? "bg-emerald-500" : "bg-amber-500 animate-pulse"}`} />
                    <span>{partnerName}: {partnerAnswerSubmitted ? "Locked in 🔒" : "Solving 🤔"}</span>
                  </div>
                </div>
              )}

            </div>
          </div>
        )}

      </main>
    </div>
  );
}
