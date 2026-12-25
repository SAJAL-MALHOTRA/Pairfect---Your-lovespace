"use client";

import { useEffect, useState, useRef } from "react";
import Link from "next/link";
import { useAuth } from "@/components/providers/auth-provider";
import { createClient } from "@/lib/supabase/client";
import Navigation from "@/components/navigation";
import { toast } from "@/components/ui/toast";
import { 
  Scale, Check, X, Loader2, AlertCircle, 
  Trophy, Sparkles, Send, Lock, Unlock, 
  ArrowLeft, Timer, MessageSquare, Plus, RefreshCw
} from "lucide-react";
import { format } from "date-fns";
import { UnpairedPrompt } from "@/components/unpaired-prompt";
import { CoupleBeansMascot } from "@/components/couple-mascot";
import { BorderBeam } from "border-beam";
import { PikaIcon } from "@pikaicons/react";
import {
  Ai01DuoStrokeIcon,
  ArrowLeftDuoStrokeIcon,
  ArrowRightDuoStrokeIcon,
  CrownWinnerKingDuoStrokeIcon,
  LockCloseDuoStrokeIcon,
  SparkleAi01DuoStrokeIcon,
} from "@pikaicons/core-free";

import { useNotifications } from "@/components/providers/notification-provider";

export default function VibeJudgePage() {
  const { user, pair, partner, loading } = useAuth();
  const { sendGameNotification } = useNotifications();
  const supabase = createClient();

  const [disputes, setDisputes] = useState<any[]>([]);
  const [activeDispute, setActiveDispute] = useState<any>(null);
  const [fetching, setFetching] = useState(true);

  // Form states
  const [newTopic, setNewTopic] = useState("");
  const [submittingDispute, setSubmittingDispute] = useState(false);
  const [myArgument, setMyArgument] = useState("");
  const [submittingArgument, setSubmittingArgument] = useState(false);
  
  // Game states
  const [timerSeconds, setTimerSeconds] = useState<number>(60);
  const [timerActive, setTimerActive] = useState(false);
  const [myArgSubmitted, setMyArgSubmitted] = useState<any>(null);
  const [partnerArgSubmitted, setPartnerArgSubmitted] = useState<any>(null);
  const [verdict, setVerdict] = useState<any>(null);
  const [judging, setJudging] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const channelRef = useRef<any>(null);
  const timerDisputeIdRef = useRef<string | null>(null);
  const judgedAttemptRef = useRef<string | null>(null);

  // 1. Fetch Disputes List
  const fetchDisputes = async () => {
    if (!pair) return;
    try {
      const res = await fetch(`/api/disputes?pairId=${pair.id}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load disputes");
      setDisputes(data || []);
    } catch (e: any) {
      console.error(e);
      setError(e.message || "Failed to load disputes.");
    } finally {
      setFetching(false);
    }
  };

  useEffect(() => {
    if (!loading && pair) {
      fetchDisputes();

      // Realtime subscription for list updates
      const disputesChan = supabase
        .channel(`disputes-list-${pair.id}`)
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "vibe_disputes", filter: `pair_id=eq.${pair.id}` },
          () => fetchDisputes()
        )
        .subscribe();

      return () => {
        supabase.removeChannel(disputesChan);
      };
    }
  }, [loading, pair]);

  // 2. Fetch specific dispute details & arguments
  const loadDisputeDetails = async (disputeId: string) => {
    try {
      const res = await fetch(`/api/disputes?disputeId=${disputeId}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load details");

      const disp = data.dispute;
      const args = data.arguments;
      const verd = data.verdict;

      if (!disp) return;

      const myArg = args?.find((a: any) => a.user_id === user?.id);
      const partnerArg = args?.find((a: any) => a.user_id === partner?.id);

      setMyArgSubmitted(myArg || null);
      setPartnerArgSubmitted(partnerArg || null);
      setVerdict(verd || null);

      setActiveDispute(disp);

      // Start argument countdown timer only once when entering this dispute if my argument is not submitted yet
      if (!myArg && disp.status !== "judged") {
        if (timerDisputeIdRef.current !== disputeId) {
          timerDisputeIdRef.current = disputeId;
          setTimerSeconds(60);
          setTimerActive(true);
        }
      } else {
        setTimerActive(false);
        timerDisputeIdRef.current = null;
      }
    } catch (e) {
      console.error(e);
    }
  };

  // 3. Real-time subscription to active dispute + Auto-polling fallback
  useEffect(() => {
    if (!activeDispute?.id || !user) return;
    const disputeId = activeDispute.id;

    // Clean up previous channel if exists
    if (channelRef.current) {
      supabase.removeChannel(channelRef.current);
    }

    const channel = supabase.channel(`dispute-${disputeId}`);
    channelRef.current = channel;

    channel
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "dispute_arguments", filter: `dispute_id=eq.${disputeId}` },
        (payload: any) => {
          const newArg = payload.new;
          if (newArg.user_id === user.id) {
            setMyArgSubmitted(newArg);
          } else {
            setPartnerArgSubmitted(newArg);
          }
        }
      )
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "dispute_verdicts", filter: `dispute_id=eq.${disputeId}` },
        (payload: any) => {
          setVerdict(payload.new);
          setJudging(false);
          setActiveDispute((prev: any) => ({ ...prev, status: "judged" }));
        }
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "vibe_disputes", filter: `id=eq.${disputeId}` },
        (payload: any) => {
          setActiveDispute(payload.new);
        }
      )
      .subscribe();

    // Poll active dispute only while pending and tab is visible
    const pollInterval = setInterval(() => {
      if (document.hidden || activeDispute?.status === "judged") return;
      loadDisputeDetails(disputeId);
    }, 3000);

    return () => {
      supabase.removeChannel(channel);
      clearInterval(pollInterval);
    };
  }, [activeDispute?.id, activeDispute?.status, user?.id]);

  // Poll disputes list only when tab is visible and no judged case is open
  useEffect(() => {
    if (!pair) return;
    const listInterval = setInterval(() => {
      if (document.hidden) return;
      fetchDisputes();
    }, 6000);
    return () => clearInterval(listInterval);
  }, [pair]);

  // 4. Submit Dispute Argument (hoisted before timer effect)
  const submitArgument = async () => {
    if (!activeDispute || submittingArgument || myArgSubmitted || !user) return;
    setSubmittingArgument(true);
    setTimerActive(false);

    const argText = myArgument.trim() || "I request the court's mercy. I rest my case.";

    try {
      const res = await fetch("/api/disputes/argument", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          disputeId: activeDispute.id,
          argumentText: argText,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to submit argument");

      setMyArgSubmitted(data);
    } catch (e: any) {
      console.error(e);
      setError(e.message || "Failed to submit argument.");
    } finally {
      setSubmittingArgument(false);
    }
  };

  // 5. Timer Countdown Logic
  useEffect(() => {
    if (!timerActive || timerSeconds === null) return;

    if (timerSeconds > 0) {
      const timer = setTimeout(() => setTimerSeconds(timerSeconds - 1), 1000);
      return () => clearTimeout(timer);
    } else {
      queueMicrotask(() => {
        setTimerActive(false);
        void submitArgument();
      });
    }
  }, [timerSeconds, timerActive]);

  const runDeliberation = async (disputeId: string) => {
    setJudging(true);
    setError(null);
    try {
      const res = await fetch("/api/disputes/judge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ disputeId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Judging failed");
      if (data?.verdict) {
        setVerdict(data.verdict);
        setActiveDispute((prev: any) => (prev ? { ...prev, status: "judged" } : prev));
      }
    } catch (e: any) {
      console.error("Judging error:", e);
      const msg = e?.message || "Could not deliberate right now. Please retry.";
      setError(msg);
      toast.error(msg);
    } finally {
      setJudging(false);
    }
  };

  // 6. Trigger Judge Call once per dispute after both submit (no retry loop on failure)
  useEffect(() => {
    if (!activeDispute || !myArgSubmitted || !partnerArgSubmitted || activeDispute.status === "judged") return;
    if (judgedAttemptRef.current === activeDispute.id) return;
    judgedAttemptRef.current = activeDispute.id;
    void runDeliberation(activeDispute.id);
  }, [activeDispute?.id, activeDispute?.status, myArgSubmitted, partnerArgSubmitted]);

  const exitDispute = () => {
    setActiveDispute(null);
    setMyArgument("");
    setMyArgSubmitted(null);
    setPartnerArgSubmitted(null);
    setVerdict(null);
    setTimerActive(false);
    setError(null);
    timerDisputeIdRef.current = null;
    judgedAttemptRef.current = null;
    void fetchDisputes();
  };

  // 7. Initiate New Dispute
  const handleInitiateDispute = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pair || !newTopic.trim() || !user || submittingDispute) return;
    setSubmittingDispute(true);
    setError(null);

    try {
      const { data, error: err } = await supabase
        .from("vibe_disputes")
        .insert({
          pair_id: pair.id,
          topic: newTopic.trim(),
          created_by: user.id,
          status: "pending"
        })
        .select()
        .single();

      if (err) throw err;

      setNewTopic("");
      sendGameNotification("Between the Lines", "/vibe-judge");
      loadDisputeDetails(data.id);
    } catch (e: any) {
      console.error(e);
      setError(e.message || "Failed to initiate dispute.");
    } finally {
      setSubmittingDispute(false);
    }
  };

  if (loading || !user) {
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
        title="Couples Debate & AI Vibe Judge"
        description="Plead your case with timed rebuttals and let our playful AI judge give a lighthearted verdict and playful challenge. Connect your partner to start a debate."
        icon={Scale}
      />
    );
  }

  const partnerName = (partner?.display_name || "Partner").trim().toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());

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
        
        {/* HEADER */}
        {!activeDispute && (
          <div className="space-y-8">
            <div className="flex items-center gap-4 border-b border-[var(--border)]/60 pb-6">
              <CoupleBeansMascot className="w-16 h-12 mx-0 shrink-0 hidden sm:flex" interactive />
              <div className="space-y-1">
                <h1 className="text-3xl sm:text-4xl font-heading font-bold tracking-[-0.03em] text-[#1F1619]">
                  AI Vibe Judge
                </h1>
                <p className="text-sm text-[#59474C] max-w-2xl leading-relaxed">
                  Settle playful debates fairly. Both of you lock in your side privately, then let our couples judge deliver a warm, lighthearted ruling.
                </p>
              </div>
            </div>

            {/* Initiate new case */}
            <BorderBeam
              size="md"
              colorVariant="candy"
              theme="light"
              duration={6}
              strength={0.5}
              borderRadius={24}
              className="w-full"
            >
              <div className="rounded-[24px] border border-[#F5CAD6] bg-white p-6 space-y-4 shadow-[0_12px_30px_-14px_rgba(54,28,22,0.16)]">
                <div className="space-y-0.5">
                  <h2 className="font-heading font-bold text-lg text-[#1F1619]">
                    Bring a case to court
                  </h2>
                  <p className="text-xs text-[#736065]">
                    Pick a playful prompt or write your own debate topic below.
                  </p>
                </div>

                <form onSubmit={handleInitiateDispute} className="flex flex-col sm:flex-row gap-3">
                  <input
                    type="text"
                    required
                    value={newTopic}
                    onChange={(e) => setNewTopic(e.target.value)}
                    placeholder="e.g. Who picks tonight's movie? or Who is washing the dishes?"
                    className="block flex-1 px-4 py-3 rounded-2xl bg-[#FFF5F8] border border-[#DFD3C3] text-sm font-medium text-[#1F1619] placeholder:text-[#9A7A88] focus:outline-none focus:border-[#E8527D] transition-colors"
                  />
                  <button
                    type="submit"
                    disabled={submittingDispute}
                    className="inline-flex items-center justify-center gap-2 py-3 px-6 rounded-full text-sm font-semibold text-white bg-gradient-to-b from-[#F0628C] to-[#D13D68] shadow-[0_10px_24px_-8px_rgba(209,61,104,0.48)] hover:opacity-95 disabled:opacity-50 active:scale-[0.98] transition-all cursor-pointer shrink-0"
                  >
                    {submittingDispute ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <PikaIcon icon={Ai01DuoStrokeIcon} size={16} />
                    )}
                    <span>Judge us</span>
                  </button>
                </form>

                <div className="flex flex-wrap gap-2 pt-1">
                  {[
                    "Who picks tonight's movie?",
                    "Who owes dessert this weekend?",
                    "Who actually stole the blanket?",
                  ].map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => setNewTopic(prompt)}
                      className="text-xs font-medium text-[#736065] hover:text-[#E8527D] bg-[#FFF4F7] hover:bg-[#FFE8F0] px-3 py-1.5 rounded-full border border-[#F5CAD6]/70 transition-colors cursor-pointer"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            </BorderBeam>

            {/* Past cases list */}
            <div className="space-y-4">
              <h2 className="font-heading font-bold text-lg text-[#1F1619]">
                Past cases ({disputes.length})
              </h2>

              {fetching ? (
                <div className="text-center py-8">
                  <Loader2 className="w-6 h-6 text-[#E8527D] animate-spin mx-auto" />
                </div>
              ) : disputes.length === 0 ? (
                <div className="rounded-[24px] border border-[#F5CAD6] bg-white/80 p-10 text-center text-sm text-[#736065]">
                  No cases yet. Open your first lighthearted debate above.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {disputes.map((d: any) => {
                    const verdictText = d.dispute_verdicts?.[0]?.verdict_text;
                    const winnerId = d.dispute_verdicts?.[0]?.winner_user_id;
                    const isWinnerMe = winnerId === user.id;

                    return (
                      <button
                        type="button"
                        key={d.id}
                        onClick={() => loadDisputeDetails(d.id)}
                        className="text-left rounded-[22px] border border-[#F5CAD6] bg-white p-5 shadow-2xs hover:border-[#E8527D]/60 hover:-translate-y-0.5 transition-all cursor-pointer flex flex-col justify-between gap-4"
                      >
                        <div className="space-y-2">
                          <div className="flex justify-between items-center text-xs">
                            <span className={`font-semibold ${d.status === "judged" ? "text-emerald-700" : "text-amber-700"}`}>
                              {d.status === "judged" ? "Verdict issued" : "Awaiting cases"}
                            </span>
                            <span className="text-[#736065] tabular-nums">
                              {format(new Date(d.created_at), "MMM d, h:mm a")}
                            </span>
                          </div>

                          <h3 className="font-heading font-bold text-base text-[#1F1619] line-clamp-2">
                            &ldquo;{d.topic}&rdquo;
                          </h3>

                          {d.status === "judged" && verdictText && (
                            <p className="text-xs text-[#59474C] line-clamp-2 leading-relaxed">
                              {verdictText}
                            </p>
                          )}
                        </div>

                        {d.status === "judged" && (
                          <div className="pt-3 border-t border-[#F5CAD6]/70 flex items-center justify-between text-xs">
                            <span className="inline-flex items-center gap-1.5 font-semibold text-[#1F1619]">
                              <PikaIcon icon={CrownWinnerKingDuoStrokeIcon} size={14} className="text-amber-500" />
                              {winnerId
                                ? isWinnerMe
                                  ? "You won"
                                  : `${partnerName} won`
                                : "Draw verdict"}
                            </span>
                            <PikaIcon icon={ArrowRightDuoStrokeIcon} size={14} className="text-[#E8527D]" />
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ACTIVE CASE OR VERDICT REVEAL VIEW */}
        {activeDispute && (
          <div className="max-w-2xl w-full mx-auto space-y-6">
            {/* Header Details */}
            <div className="flex items-center justify-between pb-4 border-b border-[var(--border)]/40">
              <button
                onClick={() => {
                  setActiveDispute(null);
                  fetchDisputes();
                }}
                className="inline-flex items-center space-x-1.5 text-xs font-bold text-[var(--text-soft)] hover:text-[var(--text)] uppercase font-mono tracking-widest cursor-pointer"
              >
                <PikaIcon icon={ArrowLeftDuoStrokeIcon} size={14} />
                <span>All cases</span>
              </button>

              <span className="bg-[var(--burgundy)]/10 text-[var(--burgundy)] text-[10px] font-mono font-bold uppercase tracking-wider px-2 py-0.5 rounded border border-[var(--burgundy)]/20">
                {activeDispute.status === "judged" ? "Verdict issued" : "In session"}
              </span>
            </div>

            {/* Active dispute details card */}
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-secondary)] paper-grain p-6 sm:p-8 shadow-sm space-y-6 text-center">
              
              {/* Question Text */}
              <div className="space-y-1.5">
                <p className="text-[10px] font-mono font-bold text-[var(--burgundy)] uppercase tracking-widest">
                  Couples Court Topic
                </p>
                <h2 className="text-xl sm:text-2xl font-heading font-bold text-[var(--text)] leading-snug max-w-xl mx-auto">
                  "{activeDispute.topic}"
                </h2>
              </div>

              {/* Argument Submission Form */}
              {!myArgSubmitted && activeDispute.status !== "judged" && (
                <div className="max-w-md mx-auto space-y-6">
                  {/* Timer Display */}
                  <div className="flex items-center justify-center space-x-2 py-2">
                    <Timer className={`w-6 h-6 ${timerSeconds < 15 ? "text-red-500 animate-pulse" : "text-[var(--burgundy)]"}`} />
                    <span className="text-2xl font-mono font-black tabular-nums text-[var(--text)]">{timerSeconds}s</span>
                  </div>

                  <div className="space-y-4">
                    <textarea
                      value={myArgument}
                      onChange={(e) => setMyArgument(e.target.value)}
                      placeholder="Write your side of the story privately. Creativity and humor count!"
                      className="block w-full h-28 px-3.5 py-2.5 input-warm text-sm resize-none placeholder:text-[var(--text-soft)]/45 transition-all"
                    />

                    <button
                      onClick={submitArgument}
                      disabled={submittingArgument}
                      className="w-full flex items-center justify-center space-x-2 py-3 px-6 rounded-xl text-sm font-bold text-white btn-primary hover:opacity-95 disabled:opacity-50 disabled:scale-100 active:scale-[0.98] transition-all cursor-pointer shadow-md"
                    >
                      <PikaIcon icon={LockCloseDuoStrokeIcon} size={16} />
                      <span>Lock in my case</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Locked in waiting screen */}
              {myArgSubmitted && !partnerArgSubmitted && activeDispute.status !== "judged" && (
                <div className="py-8 flex flex-col items-center justify-center space-y-3 max-w-md mx-auto">
                  <div className="w-12 h-12 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-500 flex items-center justify-center">
                    <Lock className="w-5 h-5" />
                  </div>
                  <p className="text-sm font-bold text-[var(--text)]">
                    Your argument has been locked in!
                  </p>
                  <p className="text-xs text-[var(--text-soft)]">
                    Waiting for {partnerName} to lock in their side. The verdict will appear as soon as both are ready.
                  </p>
                </div>
              )}

              {/* Judging Loader */}
              {myArgSubmitted && partnerArgSubmitted && activeDispute.status !== "judged" && (
                <div className="py-10 flex flex-col items-center justify-center space-y-3 max-w-md mx-auto">
                  <div className="w-12 h-12 rounded-full border-4 border-dashed border-[var(--burgundy)] animate-spin flex items-center justify-center" />
                  <p className="text-sm font-bold text-[var(--text)] animate-pulse">
                    Weighing both sides of your case...
                  </p>
                  <p className="text-xs text-[var(--text-soft)]">
                    Formulating a warm, playful verdict and sentencing the loser!
                  </p>
                </div>
              )}

              {/* Verdict Reveal View */}
              {activeDispute.status === "judged" && verdict && (
                <div className="space-y-8 animate-fade-in text-left">
                  
                  {/* Verdict detail card */}
                  <div className="rounded-xl border border-[var(--burgundy)]/20 bg-pink-500/5 p-6 space-y-4">
                    <h3 className="text-sm font-mono font-bold text-[var(--burgundy)] uppercase tracking-widest flex items-center space-x-1.5">
                      <Scale className="w-4 h-4" />
                      <span>The Official Verdict</span>
                    </h3>

                    <div className="space-y-2">
                      <p className="text-xl font-bold text-[var(--text)]">
                        {verdict.winner_user_id === user.id ? "Victory is yours" : (verdict.winner_user_id === partner?.id ? `${partnerName} wins` : "A playful draw")}
                      </p>
                      <p className="text-sm text-[#1F1619] leading-relaxed">
                        &ldquo;{verdict.verdict_text}&rdquo;
                      </p>
                    </div>

                    {verdict.playful_sentence && (
                      <div className="pt-4 border-t border-[var(--burgundy)]/20 space-y-1">
                        <p className="text-[10px] font-mono font-bold text-[var(--text-soft)] uppercase tracking-widest">
                          Playful sentence decreed
                        </p>
                        <p className="text-xs font-bold text-[var(--burgundy)] uppercase tracking-wider bg-[var(--burgundy)]/10 border border-[var(--burgundy)]/20 rounded-lg py-2 px-3 inline-block">
                          {verdict.playful_sentence}
                        </p>
                      </div>
                    )}
                  </div>

                  {/* Arguments comparison columns */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)]/50 p-4 space-y-1">
                      <p className="text-[10px] font-mono text-[var(--text-soft)] uppercase tracking-widest">
                        Your Case
                      </p>
                      <p className="text-xs font-medium text-[var(--text)] leading-relaxed">
                        {myArgSubmitted?.argument_text ? `“${myArgSubmitted.argument_text}”` : <span className="italic text-[var(--text-soft)]">No argument submitted</span>}
                      </p>
                    </div>
                    <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)]/50 p-4 space-y-1">
                      <p className="text-[10px] font-mono text-[var(--text-soft)] uppercase tracking-widest">
                        {partnerName}'s Case
                      </p>
                      <p className="text-xs font-medium text-[var(--text)] leading-relaxed">
                        {partnerArgSubmitted?.argument_text ? `“${partnerArgSubmitted.argument_text}”` : <span className="italic text-[var(--text-soft)]">No argument submitted</span>}
                      </p>
                    </div>
                  </div>

                  <div className="pt-4 border-t border-[var(--border)]/50 flex flex-wrap items-center justify-center gap-3">
                    <button
                      type="button"
                      onClick={exitDispute}
                      className="btn-journal py-2.5 px-5 text-xs font-heading font-bold cursor-pointer"
                    >
                      Open New Case →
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

            </div>
          </div>
        )}

      </main>
    </div>
  );
}
