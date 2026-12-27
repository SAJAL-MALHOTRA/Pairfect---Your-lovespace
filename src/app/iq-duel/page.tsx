"use client";

import { useEffect, useState, useRef, useCallback } from "react";
import Link from "next/link";
import { useAuth } from "@/components/providers/auth-provider";
import { createClient } from "@/lib/supabase/client";
import Navigation from "@/components/navigation";
import { CoupleBeansMascot } from "@/components/couple-mascot";
import { PikaIcon } from "@pikaicons/react";
import {
  ArrowRightDuoStrokeIcon,
  CrownWinnerKingDuoStrokeIcon,
  SparkleAi01DuoStrokeIcon,
} from "@pikaicons/core-free";
import {
  Brain, Loader2, AlertCircle, Zap, Trophy, Clock,
  RefreshCw, CheckCircle2, XCircle, Swords, Sparkles
} from "lucide-react";

// ─── IQ Estimate Logic ────────────────────────────────────────────────
function getPlayfulIQ(correctCount: number, totalQuestions: number, avgTimeSeconds: number) {
  const accuracy = correctCount / totalQuestions;
  const speedBonus = avgTimeSeconds < 10 ? 10 : 0;
  const baseScore = Math.round(90 + accuracy * 60 + speedBonus);

  const labels = [
    { min: 140, label: "Absolute Genius 🧠" },
    { min: 125, label: "Sharp Cookie ✨" },
    { min: 110, label: "Solid Thinker 💭" },
    { min: 0,   label: "Vibes over Logic 😄" },
  ];
  const label = labels.find((l) => baseScore >= l.min)!.label;
  return { score: baseScore, label };
}

const TYPE_BADGE: Record<string, string> = {
  pattern: "PATTERN",
  logic:   "LOGIC",
  math:    "MATH",
};

const TYPE_COLOR: Record<string, string> = {
  pattern: "text-[var(--burgundy)] border-[var(--burgundy)]/30 bg-[var(--burgundy)]/5",
  logic:   "text-[#60a5fa] border-[#60a5fa]/30 bg-[#60a5fa]/5",
  math:    "text-emerald-400 border-emerald-400/30 bg-emerald-400/5",
};

// ─── Circular Countdown Timer ─────────────────────────────────────────
function CircularTimer({ seconds, total }: { seconds: number; total: number }) {
  const r = 28;
  const circ = 2 * Math.PI * r;
  const progress = seconds / total;
  const dash = circ * progress;
  const urgent = seconds <= 5;

  return (
    <div className="relative w-16 h-16 flex-shrink-0">
      <svg className="w-full h-full -rotate-90" viewBox="0 0 64 64">
        {/* Track */}
        <circle cx="32" cy="32" r={r} fill="none" stroke="currentColor"
          strokeWidth="4" className="text-border" />
        {/* Progress */}
        <circle cx="32" cy="32" r={r} fill="none"
          stroke="url(#timer-grad)"
          strokeWidth="4"
          strokeLinecap="round"
          strokeDasharray={`${dash} ${circ}`}
          style={{ transition: "stroke-dasharray 0.9s linear" }}
        />
        <defs>
          <linearGradient id="timer-grad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor={urgent ? "#ef4444" : "#f472b6"} />
            <stop offset="100%" stopColor={urgent ? "#f97316" : "#60a5fa"} />
          </linearGradient>
        </defs>
      </svg>
      <span className={`absolute inset-0 flex items-center justify-center text-sm font-black font-mono tabular-nums ${urgent ? "text-red-500" : "text-[var(--text)]"}`}>
        {seconds}
      </span>
    </div>
  );
}

// ─── Animated IQ Count-Up ─────────────────────────────────────────────
function IQCountUp({ target }: { target: number }) {
  const [displayed, setDisplayed] = useState(90);

  useEffect(() => {
    let start = 90;
    const step = Math.ceil((target - start) / 40);
    const interval = setInterval(() => {
      start += step;
      if (start >= target) {
        setDisplayed(target);
        clearInterval(interval);
      } else {
        setDisplayed(start);
      }
    }, 30);
    return () => clearInterval(interval);
  }, [target]);

  return <>{displayed}</>;
}

import { useNotifications } from "@/components/providers/notification-provider";

// ─── Main Page ────────────────────────────────────────────────────────
export default function IQDuelPage() {
  const { user, pair, partner, profile, loading } = useAuth();
  const { sendGameNotification } = useNotifications();
  const [supabase] = useState(() => createClient());

  type Screen = "lobby" | "questions" | "waiting" | "reveal";
  const [screen, setScreen] = useState<Screen>("lobby");
  const [error, setError] = useState<string | null>(null);

  // Duel state
  const [duelId, setDuelId] = useState<string | null>(null);
  const [questions, setQuestions] = useState<any[]>([]);
  const [qIndex, setQIndex] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [timeLeft, setTimeLeft] = useState(20);
  const [starting, setStarting] = useState(false);

  // Per-answer tracking
  const qStartRef = useRef<number>(0);
  const duelIdRef = useRef<string | null>(null);
  const submittedQIndexRef = useRef<number>(-1);
  const finishedRef = useRef<boolean>(false);
  const answersRef = useRef<{ questionId: string; isCorrect: boolean; timeTaken: number }[]>([]);
  useEffect(() => { duelIdRef.current = duelId; }, [duelId]);
  const [answers, setAnswers] = useState<{ questionId: string; isCorrect: boolean; timeTaken: number }[]>([]);

  // Results
  const [myResult, setMyResult] = useState<any>(null);
  const [partnerResult, setPartnerResult] = useState<any>(null);

  // Realtime
  const channelRef = useRef<any>(null);

  // ── Realtime channel & auto-join setup ────────────────────────────
  useEffect(() => {
    if (loading || !pair || !user) return;

    // Check if partner started an active duel in the last 15 mins
    (async () => {
      try {
        const fifteenMinsAgo = new Date(Date.now() - 15 * 60 * 1000).toISOString();
        const { data: activeDuels } = await supabase
          .from("iq_duels")
          .select("id")
          .eq("pair_id", pair.id)
          .gte("started_at", fifteenMinsAgo)
          .order("started_at", { ascending: false })
          .limit(1);

        if (activeDuels && activeDuels.length > 0) {
          const activeId = activeDuels[0].id;
          const { data: res } = await supabase.from("iq_duel_results").select("user_id").eq("duel_id", activeId);
          const mySub = res?.find((r: any) => r.user_id === user.id);
          const distinctUsers = new Set((res || []).map((r: any) => r.user_id)).size;
          if (!mySub && distinctUsers < 2) {
            joinExistingDuel(activeId);
          }
        }
      } catch (e) {
        console.error(e);
      }
    })();

    const channel = supabase.channel(`duel-${pair.id}`);
    channelRef.current = channel;

    channel
      .on("broadcast", { event: "duel-started" }, ({ payload }: any) => {
        if (payload.startedBy !== user.id) {
          joinExistingDuel(payload.duelId);
        }
      })
      .on("broadcast", { event: "duel-reveal" }, ({ payload }: any) => {
        if (!payload?.duelId || payload.duelId !== duelIdRef.current) return;
        const mine = payload.results?.find((r: any) => r.userId === user.id) || null;
        const theirs = payload.results?.find((r: any) => r.userId !== user.id) || null;
        if (!mine || !theirs) return;
        setMyResult(mine);
        setPartnerResult(theirs);
        setScreen("reveal");
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [loading, pair, user]);

  // ── Auto-poll & check results when in 'waiting' screen ──
  useEffect(() => {
    if (screen !== "waiting" || !duelId || !user) return;

    console.log("[IQDuel] Entering waiting screen. Polling results for duelId:", duelId);

    const checkCompletion = async () => {
      try {
        const { data: allResults, error: resErr } = await supabase
          .from("iq_duel_results")
          .select("*")
          .eq("duel_id", duelId);

        const mineRow = allResults?.find((r: any) => r.user_id === user.id);
        const theirRow = allResults?.find((r: any) => r.user_id !== user.id);
        if (!resErr && mineRow && theirRow) {
          const toPayload = (r: any) => ({
            userId: r.user_id,
            score: r.score,
            estimatedIq: r.estimated_iq,
            playfulLabel: r.playful_label,
          });
          setMyResult(toPayload(mineRow));
          setPartnerResult(toPayload(theirRow));
          setScreen("reveal");
        }
      } catch (e) {
        console.error("[IQDuel] Error checking completion:", e);
      }
    };

    checkCompletion();
    const interval = setInterval(checkCompletion, 2000);
    return () => clearInterval(interval);
  }, [screen, duelId, user]);

  // ── Countdown timer per question ─────────────────────────────────
  useEffect(() => {
    if (screen !== "questions" || confirmed) return;
    if (questions.length === 0) return;

    const limit = questions[qIndex]?.time_limit_seconds ?? 20;
    setTimeLeft(limit);
    qStartRef.current = Date.now();

    const interval = setInterval(() => {
      setTimeLeft((t) => (t <= 1 ? 0 : t - 1));
    }, 1000);

    return () => clearInterval(interval);
  }, [qIndex, screen, confirmed]);

  useEffect(() => {
    if (screen !== "questions" || confirmed || questions.length === 0) return;
    if (timeLeft === 0 && submittedQIndexRef.current !== qIndex) {
      void handleSubmitAnswer(null);
    }
  }, [timeLeft, screen, confirmed, questions.length, qIndex]);

  // ── Start a new duel ─────────────────────────────────────────────
  const handleStartDuel = async () => {
    if (!pair || !user || starting) return;
    setError(null);
    setStarting(true);

    try {
      // 1. Fetch recently played question IDs for this pair to prevent duplicate fatigue (last 4 duels = ~24 questions)
      const { data: pastDuels } = await supabase
        .from("iq_duels")
        .select("question_ids")
        .eq("pair_id", pair.id)
        .order("started_at", { ascending: false })
        .limit(4);

      const playedQuestionIds = new Set<string>();
      if (pastDuels) {
        pastDuels.forEach((duel: any) => {
          if (Array.isArray(duel.question_ids)) {
            duel.question_ids.forEach((id: string) => playedQuestionIds.add(id));
          }
        });
      }

      // 2. Fetch all questions from the database
      const { data: allQ, error: qErr } = await supabase
        .from("iq_questions")
        .select("*");
      if (qErr) throw qErr;

      // 3. Filter out recently played questions
      let candidatePool = (allQ || []).filter((q: any) => !playedQuestionIds.has(q.id));
      
      // Fallback if the remaining candidate pool is too small to build a full game
      if (candidatePool.length < 6) {
        candidatePool = allQ || [];
      }

      // 4. Shuffle in JavaScript
      const shuffled = [...candidatePool].sort(() => Math.random() - 0.5).slice(0, 6);
      const qIds = shuffled.map((q: any) => q.id);

      // Create duel row
      const { data: duelRow, error: duelErr } = await supabase
        .from("iq_duels")
        .insert({ pair_id: pair.id, question_ids: qIds, status: "active" })
        .select()
        .single();
      if (duelErr) throw duelErr;

      // Broadcast to partner & trigger notification
      channelRef.current?.send({
        type: "broadcast",
        event: "duel-started",
        payload: { duelId: duelRow.id, startedBy: user.id },
      });
      sendGameNotification("IQ Duel", "/iq-duel");

      setDuelId(duelRow.id);
      setQuestions(shuffled);
      setQIndex(0);
      submittedQIndexRef.current = -1;
      finishedRef.current = false;
      answersRef.current = [];
      setAnswers([]);
      setSelected(null);
      setConfirmed(false);
      setScreen("questions");
    } catch (e: any) {
      setError(e.message || "Failed to start duel.");
    } finally {
      setStarting(false);
    }
  };

  // ── Join existing duel started by partner ────────────────────────
  const joinExistingDuel = useCallback(async (id: string) => {
    try {
      const { data: duelRow, error: dErr } = await supabase
        .from("iq_duels")
        .select("*")
        .eq("id", id)
        .single();
      if (dErr) throw dErr;

      const { data: questionsData, error: qErr } = await supabase
        .from("iq_questions")
        .select("*")
        .in("id", duelRow.question_ids);
      if (qErr) throw qErr;

      // Sort to match original question order
      const ordered = duelRow.question_ids.map((qid: string) =>
        questionsData!.find((q: any) => q.id === qid)
      ).filter(Boolean);

      setDuelId(id);
      setQuestions(ordered);
      setQIndex(0);
      answersRef.current = [];
      setAnswers([]);
      setSelected(null);
      setConfirmed(false);
      setScreen("questions");
    } catch (e: any) {
      setError(e.message || "Failed to join duel.");
    }
  }, [supabase]);

  // ── Submit an answer ─────────────────────────────────────────────
  const handleSubmitAnswer = useCallback(async (answer: string | null) => {
    if (!duelId || !user || !questions[qIndex]) return;
    if (submittedQIndexRef.current === qIndex) return;
    submittedQIndexRef.current = qIndex;
    setConfirmed(true);

    const q = questions[qIndex];
    const isCorrect = answer !== null && answer === q.correct_answer;
    const timeTaken = Math.round((Date.now() - qStartRef.current) / 1000);

    // Record locally
    const nextEntry = { questionId: q.id, isCorrect, timeTaken };
    answersRef.current.push(nextEntry);
    setAnswers((prev) => [...prev, nextEntry]);

    // Persist to DB
    try {
      await supabase.from("iq_duel_answers").insert({
        duel_id: duelId,
        user_id: user.id,
        question_id: q.id,
        answer_given: answer,
        is_correct: isCorrect,
        time_taken_seconds: timeTaken,
      });
    } catch (_) {}

    // Brief feedback delay then advance
    setTimeout(() => {
      if (qIndex + 1 < questions.length) {
        setQIndex((i) => i + 1);
        setSelected(null);
        setConfirmed(false);
      } else {
        finishDuel();
      }
    }, 800);
  }, [duelId, user, questions, qIndex]);

  // ── Finish — compute results, wait for partner ───────────────────
  const finishDuel = async () => {
    if (!duelId || !user || finishedRef.current) return;
    finishedRef.current = true;
    setScreen("waiting");

    const correctCount = answersRef.current.filter((a) => a.isCorrect).length;
    const avgTime = answersRef.current.reduce((s, a) => s + a.timeTaken, 0) / (answersRef.current.length || 1);
    const { score, label } = getPlayfulIQ(correctCount, questions.length, avgTime);

    try {
      // Insert result
      await supabase.from("iq_duel_results").insert({
        duel_id: duelId,
        user_id: user.id,
        score: correctCount,
        estimated_iq: score,
        playful_label: label,
      });

      // Check if partner already finished
      const { data: allResults } = await supabase
        .from("iq_duel_results")
        .select("*")
        .eq("duel_id", duelId);

      const mineRow = allResults?.find((r: any) => r.user_id === user.id);
      const theirRow = allResults?.find((r: any) => r.user_id !== user.id);
      if (mineRow && theirRow) {
        // Both done — mark duel complete and reveal
        await supabase
          .from("iq_duels")
          .update({ status: "completed", completed_at: new Date().toISOString() })
          .eq("id", duelId);

        const resultsPayload = [mineRow, theirRow].map((r: any) => ({
          userId: r.user_id,
          score: r.score,
          estimatedIq: r.estimated_iq,
          playfulLabel: r.playful_label,
        }));

        channelRef.current?.send({
          type: "broadcast",
          event: "duel-reveal",
          payload: { duelId, results: resultsPayload },
        });

        // Set own results locally too
        const mine = resultsPayload.find((r: any) => r.userId === user.id);
        const theirs = resultsPayload.find((r: any) => r.userId !== user.id);
        setMyResult(mine);
        setPartnerResult(theirs);
        setScreen("reveal");
      }
      // Otherwise stay on waiting — partner's finish will trigger broadcast
    } catch (e: any) {
      setError(e.message || "Failed to save result.");
    }
  };

  const handleReset = () => {
    setScreen("lobby");
    setDuelId(null);
    setQuestions([]);
    setQIndex(0);
    setSelected(null);
    setConfirmed(false);
    setMyResult(null);
    setPartnerResult(null);
    setAnswers([]);
    answersRef.current = [];
  };

  // ── Guards ────────────────────────────────────────────────────────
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
      <div className="flex-1 flex flex-col min-h-screen sanctuary-page-pane">
        <Navigation />
        <div className="flex-1 flex items-center justify-center px-4">
          <div className="text-center space-y-3 max-w-sm">
            <Brain className="w-12 h-12 text-[var(--burgundy)] mx-auto" />
            <h2 className="font-heading font-bold text-xl">IQ Duel</h2>
            <p className="text-[var(--text-soft)] text-sm">Connect with your partner to start a duel.</p>
          </div>
        </div>
      </div>
    );
  }

  const currentQ = questions[qIndex];
  const correctCount = answersRef.current.filter((a) => a.isCorrect).length;

  return (
    <div className="relative min-h-screen flex flex-col pb-24 md:pb-8 bg-[var(--bg)] text-[var(--text)] sanctuary-page-pane">
      {/* Ambient gradient */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-10"
        style={{
          background:
            "radial-gradient(50rem 35rem at 80% 10%, rgba(244,114,182,0.06) 0%, transparent 60%), radial-gradient(40rem 30rem at 20% 90%, rgba(96,165,250,0.06) 0%, transparent 60%)",
        }}
      />
      <Navigation />

      <main className="max-w-2xl w-full mx-auto px-5 sm:px-8 pt-20 pb-16 flex-1 flex flex-col justify-center z-10">

        {error && (
          <div className="mb-4 p-4 rounded-xl bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-900/50 text-red-600 dark:text-red-400 text-sm flex items-center gap-2">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            {error}
          </div>
        )}

        {/* ── LOBBY ─────────────────────────────────────────────────── */}
        {screen === "lobby" && (
          <div className="space-y-6 animate-fade-in">
            <div className="rounded-[28px] border border-[#F5CAD6] bg-white shadow-[0_18px_44px_-18px_rgba(54,28,22,0.2)] p-7 sm:p-10 text-center space-y-6">
              <CoupleBeansMascot className="w-24 h-18 mx-auto" interactive />

              <div className="space-y-2">
                <h1 className="font-heading font-bold text-3xl sm:text-4xl tracking-[-0.03em] text-[#1F1619]">
                  IQ Duel
                </h1>
                <p className="text-[#59474C] text-sm max-w-md mx-auto leading-relaxed">
                  A timed pattern, logic &amp; math sprint — you and{" "}
                  <span className="text-[#E8527D] font-semibold">
                    {(partner?.display_name || "your partner")
                      .trim()
                      .toLowerCase()
                      .replace(/\b\w/g, (c) => c.toUpperCase())}
                  </span>{" "}
                  answer separately, then reveal your scores together.
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs font-semibold text-[#59474C]">
                <span className="inline-flex items-center gap-1.5">
                  <PikaIcon icon={SparkleAi01DuoStrokeIcon} size={15} className="text-[#E8527D]" />
                  6 timed sprints
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-[#4F86F7]" />
                  15–20s per round
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <PikaIcon icon={CrownWinnerKingDuoStrokeIcon} size={15} className="text-amber-500" />
                  Playful IQ score
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 text-left">
                {[
                  { num: "1", title: "Start the duel", text: "Either partner opens the 6-round sprint." },
                  { num: "2", title: "Answer privately", text: "Lock each pick before the ring runs out." },
                  { num: "3", title: "Compare scores", text: "See who took the crown together." },
                ].map((s) => (
                  <div
                    key={s.num}
                    className="rounded-2xl border border-[#F5CAD6]/80 bg-[#FFF5F8] p-4 space-y-1"
                  >
                    <p className="font-heading font-bold text-xs text-[#E8527D]">Step {s.num}</p>
                    <p className="font-heading font-bold text-sm text-[#1F1619]">{s.title}</p>
                    <p className="text-xs text-[#736065] leading-snug">{s.text}</p>
                  </div>
                ))}
              </div>

              <div className="space-y-2.5 pt-1">
                <button
                  type="button"
                  onClick={handleStartDuel}
                  disabled={starting}
                  className="w-full py-3.5 px-6 rounded-full font-sans font-semibold text-white text-sm bg-gradient-to-b from-[#F0628C] to-[#D13D68] shadow-[0_12px_26px_-8px_rgba(209,61,104,0.5)] hover:opacity-95 active:scale-[0.985] transition-all disabled:opacity-60 cursor-pointer flex items-center justify-center gap-2"
                >
                  {starting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Starting duel...</span>
                    </>
                  ) : (
                    <>
                      <span>Start the duel</span>
                      <PikaIcon icon={ArrowRightDuoStrokeIcon} size={16} />
                    </>
                  )}
                </button>
                <p className="text-[11px] font-medium text-[#736065]">
                  Just for laughs — not a clinical IQ test
                </p>
              </div>
            </div>
          </div>
        )}

        {/* ── QUESTION SCREEN ───────────────────────────────────────── */}
        {screen === "questions" && currentQ && (
          <div className="space-y-4 animate-fade-in">
            {/* Progress bar */}
            <div className="flex items-center gap-3">
              <span className="text-[10px] font-mono font-bold tabular-nums text-[var(--text-soft)] tracking-widest uppercase">
                Question {qIndex + 1} of {questions.length}
              </span>
              <div className="flex-1 h-1.5 rounded-full bg-border overflow-hidden">
                <div
                  className="h-full btn-primary rounded-full transition-all duration-300"
                  style={{ width: `${((qIndex + 1) / questions.length) * 100}%` }}
                />
              </div>
            </div>

            {/* Question card */}
            <div className="relative overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--bg-secondary)] paper-grain shadow-sm">
              
              <div className="p-6 space-y-5">
                {/* Type badge + timer row */}
                <div className="flex items-center justify-between">
                  <span className={`text-[10px] font-mono font-black uppercase tracking-widest px-2.5 py-1 rounded-lg border ${TYPE_COLOR[currentQ.question_type] || ""}`}>
                    {TYPE_BADGE[currentQ.question_type] || currentQ.question_type}
                  </span>
                  <CircularTimer
                    seconds={timeLeft}
                    total={currentQ.time_limit_seconds ?? 20}
                  />
                </div>

                {/* Question text */}
                <p className="text-xl font-sans font-black leading-snug text-[var(--text)]">
                  {currentQ.question_text}
                </p>

                {/* Options */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  {currentQ.options.map((opt: string) => {
                    const isSelected = selected === opt;
                    const isCorrect = confirmed && opt === currentQ.correct_answer;
                    const isWrong = confirmed && isSelected && opt !== currentQ.correct_answer;

                    return (
                      <button
                        key={opt}
                        onClick={() => {
                          if (confirmed) return;
                          setSelected(opt);
                          handleSubmitAnswer(opt);
                        }}
                        disabled={confirmed}
                        className={`relative px-4 py-3.5 rounded-xl text-sm font-bold text-left transition-all duration-150 border-2 cursor-pointer active:scale-[0.97]
                          ${isCorrect
                            ? "border-emerald-400 bg-emerald-50 dark:bg-emerald-950/20 text-emerald-700 dark:text-emerald-300"
                            : isWrong
                            ? "border-red-400 bg-red-50 dark:bg-red-950/20 text-red-600 dark:text-red-400"
                            : isSelected
                            ? "border-[var(--burgundy)] bg-gradient-to-r from-[#f472b6]/5 to-[#60a5fa]/5 text-[var(--text)]"
                            : "border-[var(--border)] bg-[var(--bg)] hover:border-[var(--burgundy)]/50 hover:bg-[var(--bg-secondary)] text-[var(--text)]"
                          }`}
                      >
                        {isCorrect && <CheckCircle2 className="w-4 h-4 inline mr-1.5 text-emerald-500" />}
                        {isWrong && <XCircle className="w-4 h-4 inline mr-1.5 text-red-500" />}
                        {opt}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Mini score trail */}
            <div className="flex items-center justify-center gap-2">
              {answers.map((a, i) => (
                <div
                  key={i}
                  className={`w-2.5 h-2.5 rounded-full ${a.isCorrect ? "bg-emerald-400" : "bg-red-400"}`}
                />
              ))}
              {Array.from({ length: Math.max(0, questions.length - answers.length) }).map((_, i) => (
                <div key={`empty-${i}`} className="w-2.5 h-2.5 rounded-full bg-border" />
              ))}
            </div>
          </div>
        )}

        {/* ── WAITING ───────────────────────────────────────────────── */}
        {screen === "waiting" && (
          <div className="text-center space-y-6 animate-fade-in">
            <div className="relative overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--bg-secondary)] paper-grain shadow-sm p-10">
              <div className="absolute top-0 left-0 right-0 h-[3px] accent-line" />

              {/* Animated brain pulse */}
              <div className="w-20 h-20 rounded-full bg-gradient-to-br from-[#f472b6]/10 to-[#60a5fa]/10 border border-[var(--burgundy)]/20 flex items-center justify-center mx-auto mb-6 animate-pulse">
                <Brain className="w-10 h-10 text-[var(--burgundy)]" />
              </div>

              <p className="text-[10px] font-mono font-bold text-[var(--text-soft)] tracking-widest uppercase mb-3">
                You finished!
              </p>
              <h2 className="font-heading font-bold text-2xl text-[var(--text)]">
                {correctCount}/{questions.length} correct
              </h2>
              <p className="text-[var(--text-soft)] text-sm mt-3 leading-relaxed">
                Waiting for{" "}
                <span className="text-[#60a5fa] font-bold">{partner?.display_name || "your partner"}</span>{" "}
                to finish their duel…
              </p>

              {/* Animated dots */}
              <div className="flex items-center justify-center gap-2 mt-6">
                {[0, 1, 2].map((i) => (
                  <div
                    key={i}
                    className="w-2 h-2 rounded-full btn-primary animate-bounce"
                    style={{ animationDelay: `${i * 0.15}s` }}
                  />
                ))}
              </div>

              <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={handleReset}
                  className="px-4 py-2 rounded-xl bg-white border border-[var(--border)] hover:border-[var(--burgundy)]/40 text-xs font-heading font-semibold text-[var(--text)] cursor-pointer transition-colors"
                >
                  Back to Duel Lobby
                </button>
                <Link
                  href="/play"
                  className="px-4 py-2 rounded-xl bg-white/70 border border-[var(--border)] hover:border-[var(--burgundy)]/40 text-xs font-heading font-semibold text-[var(--text-soft)] hover:text-[var(--text)] transition-colors"
                >
                  Switch Activity
                </Link>
              </div>
            </div>
          </div>
        )}

        {/* ── REVEAL ────────────────────────────────────────────────── */}
        {screen === "reveal" && myResult && (
          <div className="space-y-6 animate-fade-in">
            {/* Header */}
            <div className="text-center space-y-1">
              <p className="text-[10px] font-mono font-bold text-[var(--text-soft)] tracking-widest uppercase">Results are in</p>
              <h2 className="font-heading font-bold text-3xl text-[var(--text)] flex items-center justify-center gap-2">
                <Trophy className="w-7 h-7 text-amber-400" /> IQ Duel Results
              </h2>
            </div>

            {/* Side-by-side stat cards */}
            <div className="grid grid-cols-2 gap-4">
              {/* My card — pink */}
              <div className="relative overflow-hidden rounded-2xl border border-[var(--burgundy)]/30 bg-[var(--bg-secondary)] shadow-sm p-5 text-center space-y-2">
                <div className="absolute top-0 left-0 right-0 h-[3px] bg-gradient-to-r from-[#f472b6] to-[#f472b6]/50" />
                <p className="text-[9px] font-mono font-black text-[var(--burgundy)] tracking-widest uppercase">You</p>
                <p className="text-4xl font-black font-mono tabular-nums text-[var(--text)]">
                  <IQCountUp target={myResult.estimatedIq} />
                </p>
                <p className="text-[10px] font-bold text-[var(--text-soft)]">{myResult.playfulLabel}</p>
                <div className="pt-1 border-t border-[var(--border)] mt-2">
                  <span className="text-xs font-mono tabular-nums text-[var(--text-soft)]">
                    {myResult.score}/{questions.length} correct
                  </span>
                </div>
              </div>

              {/* Partner card — blue */}
              <div className="relative overflow-hidden rounded-2xl border border-[#60a5fa]/30 bg-[var(--bg-secondary)] shadow-sm p-5 text-center space-y-2">
                <div className="absolute top-0 left-0 right-0 h-[3px] bg-gradient-to-r from-[#60a5fa]/50 to-[#60a5fa]" />
                <p className="text-[9px] font-mono font-black text-[#60a5fa] tracking-widest uppercase">
                  {partner?.display_name || "Partner"}
                </p>
                {partnerResult ? (
                  <>
                    <p className="text-4xl font-black font-mono tabular-nums text-[var(--text)]">
                      <IQCountUp target={partnerResult.estimatedIq} />
                    </p>
                    <p className="text-[10px] font-bold text-[var(--text-soft)]">{partnerResult.playfulLabel}</p>
                    <div className="pt-1 border-t border-[var(--border)] mt-2">
                      <span className="text-xs font-mono tabular-nums text-[var(--text-soft)]">
                        {partnerResult.score}/{questions.length} correct
                      </span>
                    </div>
                  </>
                ) : (
                  <p className="text-sm text-[var(--text-soft)] py-4">Still calculating…</p>
                )}
              </div>
            </div>

            {/* Winner banner */}
            {partnerResult && (
              <div className={`rounded-2xl border p-4 text-center
                ${myResult.estimatedIq > partnerResult.estimatedIq
                  ? "border-[var(--burgundy)]/30 bg-[var(--burgundy)]/5"
                  : myResult.estimatedIq < partnerResult.estimatedIq
                  ? "border-[#60a5fa]/30 bg-[#60a5fa]/5"
                  : "border-amber-400/30 bg-amber-400/5"
                }`}
              >
                <Sparkles className="w-5 h-5 mx-auto mb-1 text-amber-400" />
                <p className="text-sm font-bold text-[var(--text)]">
                  {myResult.estimatedIq > partnerResult.estimatedIq
                    ? "🎉 You win this round!"
                    : myResult.estimatedIq < partnerResult.estimatedIq
                    ? `🏆 ${partner?.display_name || "Partner"} wins this round!`
                    : "🤝 It's a tie — perfectly matched minds!"}
                </p>
              </div>
            )}

            <button
              onClick={handleReset}
              className="w-full py-3.5 rounded-2xl font-sans font-bold text-sm text-[var(--text)] border border-[var(--border)] bg-[var(--bg-secondary)] hover:bg-[var(--bg-secondary)] active:scale-[0.98] transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" /> Duel Again
            </button>
          </div>
        )}

      </main>
    </div>
  );
}
