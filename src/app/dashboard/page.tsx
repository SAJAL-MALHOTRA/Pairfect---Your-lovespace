"use client";

import React, { useEffect, useState, useSyncExternalStore } from "react";
import { useAuth } from "@/components/providers/auth-provider";
import { useNotifications } from "@/components/providers/notification-provider";
import Navigation from "@/components/navigation";
import { useDashboardData } from "./dashboard-data";
import Link from "next/link";
import {
  Loader2,
  Moon,
  Sun,
  Coffee,
  Sunset,
  Film,
  Radio,
  RotateCw,
  BookOpen,
} from "lucide-react";
import { PikaIcon } from "@pikaicons/react";
import {
  ArrowRightDuoStrokeIcon,
  CalendarDuoStrokeIcon,
  CameraDuoStrokeIcon,
  CrownWinnerKingDuoStrokeIcon,
  HeartDuoStrokeIcon,
  LockCloseDuoStrokeIcon,
  MusicBeamNoteDuoStrokeIcon,
  ShieldCheckDuoStrokeIcon,
} from "@pikaicons/core-free";
import { BorderBeam } from "border-beam";
import { motion } from "framer-motion";
import { EnvelopePreview, GratitudeJarPreview } from "@/components/rituals/keepsake-previews";
import { CoupleBeansMascot } from "@/components/couple-mascot";
import PushOptInBanner from "@/components/push-opt-in-banner";
import MeanwhileCard from "@/components/meanwhile-card";
import CitySelectorModal from "@/components/city-selector-modal";
import MemoryResurfacingCard from "@/components/memory-resurfacing-card";
import JournalCard from "@/components/journal-card";
import { useSubscription } from "@/hooks/use-subscription";
import PlusPaywallModal from "@/components/plus-paywall-modal";
import { UserAvatar, PresenceDot } from "@/components/user-avatar";
import { AvatarStack } from "@/components/ui/avatar-stack";
import { MorphPopover } from "@/components/ui/morph-popover";
import { CardFlip } from "@/components/ui/card-flip";
import {
  MorphingDialog,
  MorphingDialogTrigger,
  MorphingDialogContainer,
  MorphingDialogContent,
  MorphingDialogClose,
  MorphingDialogTitle,
  MorphingDialogSubtitle,
  MorphingDialogDescription,
  MorphingDialogMedia,
} from "@/components/ui/morphing-dialog";
import {
  DateDeckArtwork,
  MemoryKeepsakeArtwork,
  type DateCardArtId,
  type MemoryKeepsakeArtId,
} from "@/components/dashboard-storybook-art";

const emptySubscribe = () => () => {};

function subscribeReducedMotion(cb: () => void) {
  if (typeof window === "undefined") return emptySubscribe();
  const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
}

function getReducedMotionSnapshot() {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function subscribeVisibility(cb: () => void) {
  if (typeof document === "undefined") return emptySubscribe();
  document.addEventListener("visibilitychange", cb);
  return () => document.removeEventListener("visibilitychange", cb);
}

function getTabActiveSnapshot() {
  if (typeof document === "undefined") return true;
  return !document.hidden;
}

const MILESTONES = [
  { days: 7, label: "1 Week" },
  { days: 14, label: "2 Weeks" },
  { days: 30, label: "1 Month" },
  { days: 50, label: "50 Days" },
  { days: 100, label: "100 Days" },
  { days: 180, label: "6 Months" },
  { days: 200, label: "200 Days" },
  { days: 365, label: "1 Year" },
  { days: 500, label: "500 Days" },
  { days: 730, label: "2 Years" },
  { days: 1000, label: "1,000 Days" },
];

function getUpcomingMilestone(currentDays: number) {
  const next = MILESTONES.find((m) => m.days > currentDays) || {
    days: currentDays + 100,
    label: `${currentDays + 100} Days`,
  };
  const daysToGo = next.days - currentDays;
  const percent = Math.min(100, Math.max(5, Math.round((currentDays / next.days) * 100)));
  return { next, daysToGo, percent };
}

function computeCountdown(targetDateISO?: string | null) {
  if (!targetDateISO) return { days: 0, hours: 0, minutes: 0, seconds: 0 };
  const targetDate = new Date(targetDateISO);
  if (Number.isNaN(targetDate.getTime())) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0 };
  }
  const today = new Date();
  const nextAnniv = new Date(
    today.getFullYear(),
    targetDate.getMonth(),
    targetDate.getDate(),
    0,
    0,
    0
  );
  if (nextAnniv.getTime() <= today.getTime()) {
    nextAnniv.setFullYear(nextAnniv.getFullYear() + 1);
  }
  const diffMs = nextAnniv.getTime() - today.getTime();
  if (diffMs <= 0) return { days: 0, hours: 0, minutes: 0, seconds: 0 };

  return {
    days: Math.floor(diffMs / (1000 * 60 * 60 * 24)),
    hours: Math.floor((diffMs / (1000 * 60 * 60)) % 24),
    minutes: Math.floor((diffMs / (1000 * 60)) % 60),
    seconds: Math.floor((diffMs / 1000) % 60),
  };
}

function LiveCountdownTimer({ targetDateISO }: { targetDateISO?: string | null }) {
  const [timeLeft, setTimeLeft] = useState(() => computeCountdown(targetDateISO));

  useEffect(() => {
    const interval = setInterval(() => {
      setTimeLeft(computeCountdown(targetDateISO));
    }, 1000);
    return () => clearInterval(interval);
  }, [targetDateISO]);

  return (
    <div className="grid grid-cols-4 gap-2 text-center select-none w-full max-w-[280px]">
      {[
        { val: timeLeft.days, label: "Days" },
        { val: timeLeft.hours, label: "Hours" },
        { val: timeLeft.minutes, label: "Minutes" },
        { val: timeLeft.seconds, label: "Seconds" },
      ].map((seg) => (
        <div
          key={seg.label}
          className="bg-[var(--bg)] rounded-xl py-2 px-1.5 flex flex-col items-center justify-center"
        >
          <span className="font-heading font-bold text-xl text-[var(--text)] tabular-nums leading-none">
            {String(seg.val).padStart(2, "0")}
          </span>
          <span className="text-[10px] font-sans font-medium uppercase tracking-wide text-[var(--text-soft)] mt-1">
            {seg.label}
          </span>
        </div>
      ))}
    </div>
  );
}

interface TextBlock {
  type?: string;
  value?: unknown;
}

function getReadablePreview(
  text: unknown,
  fallback: string,
  maxLen = 75
): { text: string; isSealed: boolean } {
  if (!text) return { text: fallback, isSealed: true };
  let raw = "";
  if (typeof text === "string") {
    const trimmed = text.trim();
    if (trimmed.startsWith("enc:")) return { text: fallback, isSealed: true };
    if (trimmed.startsWith("[") || trimmed.startsWith("{")) {
      try {
        return getReadablePreview(JSON.parse(trimmed), fallback, maxLen);
      } catch {
        raw = trimmed;
      }
    } else {
      raw = trimmed;
    }
  } else if (Array.isArray(text)) {
    const blocks = text as Array<string | TextBlock>;
    const textObj = blocks.find(
      (item): item is TextBlock =>
        typeof item === "object" && item !== null && item.type === "text" && Boolean(item.value)
    );
    if (textObj && textObj.value) raw = String(textObj.value);
    else
      raw = blocks
        .map((b) => (typeof b === "string" ? b : String(b?.value || "")))
        .join(" ");
  } else if (typeof text === "object") {
    const t = text as Record<string, unknown>;
    if (Array.isArray(t.blocks)) return getReadablePreview(t.blocks, fallback, maxLen);
    raw = String(t.content || t.text || "");
  }

  const clean = raw.replace(/\s+/g, " ").trim();
  if (!clean || clean.startsWith("enc:")) {
    return { text: fallback, isSealed: true };
  }
  return {
    text: clean.length > maxLen ? `${clean.slice(0, maxLen)}…` : clean,
    isSealed: false,
  };
}

interface RecentActivityItem {
  id: string;
  type: "letter" | "gratitude" | "moment";
  text: string;
  timestamp: number;
}

const DATE_CARD_DECK: Array<{
  id: DateCardArtId;
  ariaLabel: string;
  tag: string;
  title: string;
  subtitle: string;
  description: string;
  href: string;
  cta: string;
}> = [
  {
    id: "photobooth",
    ariaLabel: "Photobooth date card",
    tag: "3 Poses",
    title: "Photobooth date",
    subtitle: "5 min · Synced cam",
    description: "Snap a three-shot film strip synced live together across the distance.",
    href: "/photo-booth",
    cta: "Open booth →",
  },
  {
    id: "know-me",
    ariaLabel: "Know me quiz card",
    tag: "Love match",
    title: "Know me quiz",
    subtitle: "3 min · Live match",
    description: "Answer at the exact same moment and flip cards together to compare.",
    href: "/play/love-match",
    cta: "Start match →",
  },
  {
    id: "roulette",
    ariaLabel: "Truth or dare card",
    tag: "Roulette",
    title: "Truth or dare",
    subtitle: "4 min · Date decider",
    description: "Spin the wheel when neither of you wants to pick tonight's plan.",
    href: "/roulette",
    cta: "Spin wheel →",
  },
  {
    id: "court",
    ariaLabel: "Couples court card",
    tag: "Vibe judge",
    title: "Couples court",
    subtitle: "5 min · Verdict",
    description: "Pitch your most dramatic minor disagreement and get a playful ruling.",
    href: "/vibe-judge",
    cta: "Open court →",
  },
];

const KEEPSAKE_MEMORIES: Array<{
  id: MemoryKeepsakeArtId;
  title: string;
  triggerLabel: string;
  caption: string;
  meta: string;
  rotate: string;
}> = [
  {
    id: "golden-hour",
    title: "Golden Hour Glow",
    triggerLabel: "Open Golden Hour Glow keepsake",
    caption: "Catch the last light together",
    meta: "A photo idea for your next walk",
    rotate: "-rotate-1",
  },
  {
    id: "studio-strip",
    title: "Sunday Photobooth Strip",
    triggerLabel: "Open Sunday Photobooth Strip keepsake",
    caption: "Pick three poses for a strip together",
    meta: "Download your finished strip",
    rotate: "rotate-1",
  },
  {
    id: "movie-night",
    title: "Late Movie & Tea",
    triggerLabel: "Open Late Movie & Tea keepsake",
    caption: "Warm blanket nights across two screens",
    meta: "A date idea for a night in",
    rotate: "-rotate-1",
  },
];

export default function DashboardPage() {
  const {
    user,
    profile,
    pair,
    partner,
    loading,
    authStatus,
    sessionFailed,
    pairingStatus,
    profilePresence,
    selfAvatarUrl,
    refreshSession,
  } = useAuth();
  const { sendPing } = useNotifications();
  const { isPlus, isTrial, daysRemaining } = useSubscription();

  const [isPaywallOpen, setIsPaywallOpen] = useState(false);
  const [mountNow] = useState(() => Date.now());
  const [isCityModalOpen, setIsCityModalOpen] = useState(false);

  const reducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    getReducedMotionSnapshot,
    () => false
  );
  const tabActive = useSyncExternalStore(
    subscribeVisibility,
    getTabActiveSnapshot,
    () => true
  );


  const activePairId = pair?.status === "active" ? pair.id : undefined;
  const { summary, whispers, retrySummary } = useDashboardData(user?.id, activePairId);
  const summaryData = summary.data;
  const lettersCount = summaryData?.counts.letters;
  const gratitudeCount = summaryData?.counts.gratitude;
  const mixtapeCount = summaryData?.counts.mixtapes;
  const latestLetter = summaryData?.recentLetters[0];
  const latestGratitude = summaryData?.recentGratitude[0];
  const latestMixtape = summaryData?.latestMixtape;
  const latestWhisper = whispers.data?.latest;
  const whisperCount = whispers.data?.count ?? 0;
  const showInitialLoading = loading && (!user || !pair);
  const accessFailed = sessionFailed || (pairingStatus === "unavailable" && !pair);
  const summaryLoading = Boolean(activePairId && !summaryData && summary.status !== "error");
  const handleRetrySummary = async () => {
    if (summary.connectionChanged) await refreshSession();
    retrySummary();
  };

  const activityPartnerName = partner?.display_name || "Partner";
  const recentActivities: RecentActivityItem[] = [];
  const addActivity = (id: string, type: RecentActivityItem["type"], text: string, date?: string) => {
    recentActivities.push({ id, type, text, timestamp: date ? Date.parse(date) || 0 : 0 });
  };
  for (const letter of summaryData?.recentLetters ?? []) {
    addActivity(letter.id, "letter", letter.sender_id === user?.id
      ? "You wrote a letter"
      : `${activityPartnerName} sent you a letter`, letter.sent_at);
  }
  for (const moment of summaryData?.recentMoments ?? []) {
    addActivity(moment.id, "moment", `Added memory: "${moment.title || "Memory"}"`, moment.created_at);
  }
  for (const note of summaryData?.recentGratitude ?? []) {
    addActivity(note.id, "gratitude", note.user_id === user?.id
      ? "You added a gratitude note"
      : `${activityPartnerName} added a gratitude note`, note.created_at);
  }
  recentActivities.sort((a, b) => b.timestamp - a.timestamp);

  const anniversaryStart = pair?.started_dating_date || pair?.created_at;
  const anniversaryTime = anniversaryStart ? Date.parse(anniversaryStart) : NaN;
  const anniversaryNotSet = Number.isNaN(anniversaryTime);
  const anniversaryDateFormatted = anniversaryNotSet ? "" : new Date(anniversaryTime).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
  const daysTogether = anniversaryNotSet
    ? 1
    : Math.max(1, Math.floor((mountNow - anniversaryTime) / 86400000) + 1);

  const currentHour = new Date(mountNow).getHours();

  const getGreeting = () => {
    const hours = currentHour;
    if (hours >= 5 && hours < 12) return "Good morning";
    if (hours >= 12 && hours < 17) return "Good afternoon";
    return "Good evening";
  };

  const getRitualPrompt = () => {
    const hours = currentHour;
    if (hours >= 5 && hours < 10)
      return { text: "Start the day with a small note of gratitude.", icon: Coffee, href: "/gratitude-jar", label: "Write a note" };
    if (hours >= 10 && hours < 14)
      return { text: "Thinking of each other? Send a little letter.", icon: Sun, href: "/love-letter", label: "Write a letter" };
    if (hours >= 14 && hours < 18)
      return { text: "Take a moment: maybe play a game together.", icon: Sunset, href: "/play", label: "Play together" };
    if (hours >= 18 && hours < 22)
      return { text: "Tonight: maybe write them a goodnight letter.", icon: Moon, href: "/love-letter", label: "Write tonight" };
    return { text: "Can't sleep? Leave a note for tomorrow.", icon: Moon, href: "/gratitude-jar", label: "Leave a note" };
  };
  const ritual = getRitualPrompt();
  const RitualIcon = ritual.icon;

  const getNarrativeSummary = () => {
    if (daysTogether < 30) return `${daysTogether} days of choosing each other. The beginning of your story.`;
    if (daysTogether < 100) return `${daysTogether} days of choosing each other. Still writing the first chapter.`;
    if (daysTogether < 365) return `${daysTogether} days of choosing each other. Your story is growing.`;
    const years = Math.floor(daysTogether / 365);
    if (years === 1) return `${daysTogether} days of choosing each other. The first year of your story.`;
    return `${daysTogether} days of choosing each other. ${years} years of your story.`;
  };

  const isPairedActive = authStatus === "authenticated" && pairingStatus === "active";
  const rawPartnerName = partner?.display_name?.trim() || "your partner";
  const partnerName = rawPartnerName === "your partner"
    ? rawPartnerName
    : rawPartnerName.replace(/\b\w/g, (c) => c.toUpperCase());
  const selfName = profile?.display_name?.trim() || "You";

  const handleSendHugWhisper = async (note: string) => {
    const res = await sendPing(note);
    if (!res.success) {
      throw new Error(res.message || "Could not send hug right now.");
    }
  };

  const heroPresenceLabel =
    profilePresence.key === "partner_online"
      ? "Live"
      : profilePresence.key === "partner_offline"
      ? "Partner offline"
      : profilePresence.key === "presence_unavailable"
      ? "Presence unavailable"
      : profilePresence.label;

  return (
    <div className="relative min-h-[100dvh] flex flex-col items-center overflow-x-hidden sanctuary-page-pane">
      <Navigation />

      {showInitialLoading ? (
        <main id="main-content" role="status" aria-label="Loading your space" className="flex-1 flex items-center justify-center pt-20 relative z-10">
          <Loader2 aria-hidden="true" className="w-5 h-5 text-[var(--burgundy)] motion-safe:animate-spin" />
          <span className="sr-only">Loading your space…</span>
        </main>
      ) : accessFailed || !user ? (
        <main id="main-content" className="relative z-10 max-w-6xl mx-auto w-full px-5 sm:px-8 pt-20 pb-28">
          <div className="max-w-md rounded-[20px] border border-[var(--border)] bg-[var(--card)] p-5 sm:p-7 shadow-sm">
            <h1 className="font-display text-2xl text-[var(--text)]">
              {accessFailed ? "Your space couldn’t load" : "Sign in to open your space"}
            </h1>
            {accessFailed ? (
              <>
                <p role="status" className="mt-2 text-sm text-[var(--text-soft)]">We couldn’t connect to your account. You can try again here.</p>
                <button type="button" className="btn-journal mt-4 min-h-11 px-5" onClick={() => void refreshSession(true)}>
                  Try again
                </button>
              </>
            ) : (
              <Link href="/login?redirect=%2Fdashboard" className="btn-journal mt-4 inline-flex min-h-11 items-center px-5">
                Sign in
              </Link>
            )}
          </div>
        </main>
      ) : (
        <motion.main
          id="main-content"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.35 }}
          className="relative max-w-6xl mx-auto w-full px-5 sm:px-8 pt-20 pb-28 lg:pb-16 space-y-8"
          style={{ zIndex: 10 }}
        >
        {/* ═══ MOBILE HOME (Board 03 Hierarchy: Presence → Hug → Meanwhile → Ritual → Date night → Keepsakes) ═══ */}
        <div className="lg:hidden space-y-5">
          {/* Partner Presence + Send Hug */}
          <div className="flex items-center justify-between gap-3">
            <Link
              href={isPairedActive ? "/profile" : "/onboarding"}
              className="flex items-center gap-3 min-w-0"
            >
              <div className="relative shrink-0">
                <UserAvatar
                  avatarUrl={isPairedActive ? partner?.avatar_url : selfAvatarUrl}
                  displayName={isPairedActive ? partnerName : selfName}
                  portraitIdentity={isPairedActive ? partner?.id : user?.id}
                  size="md"
                />
                <span className="absolute -bottom-0.5 -right-0.5 ring-2 ring-[#FFF8FA] rounded-full">
                  <PresenceDot
                    tone={profilePresence.dotTone}
                    showPulse={profilePresence.showOnlinePulse}
                  />
                </span>
              </div>
              <div className="min-w-0 text-left">
                <p className="font-heading font-bold text-[15px] text-[var(--text)] truncate leading-tight">
                  {isPairedActive
                    ? profilePresence.key === "partner_online"
                      ? `${partnerName} is online`
                      : profilePresence.key === "partner_offline"
                      ? `${partnerName} is offline`
                      : partnerName
                    : `Hi, ${selfName}`}
                </p>
                <p className="text-xs text-[var(--text-soft)] truncate mt-0.5">
                  {isPairedActive
                    ? profilePresence.key === "partner_online"
                      ? "Here with you"
                      : profilePresence.key === "partner_offline"
                      ? "Leave a little surprise"
                      : profilePresence.label
                    : "Connect your partner to start"}
                </p>
              </div>
            </Link>

            {isPairedActive ? (
              <MorphPopover
                label="Send hug"
                icon={<PikaIcon icon={HeartDuoStrokeIcon} size={15} className="text-[var(--action)]" />}
                placeholder={`Write a sweet whisper to ${partnerName}...`}
                sentLabel="Hug sent ♡"
                submitLabel="Send"
                onSubmit={handleSendHugWhisper}
                align="end"
              />
            ) : (
              <Link
                href="/onboarding"
                className="min-h-11 px-4 rounded-xl bg-[var(--action)] hover:bg-[#961F45] text-white text-xs font-heading font-bold inline-flex items-center shrink-0"
              >
                Pair up →
              </Link>
            )}
          </div>

          {/* Compact Meanwhile strip (only renders when city/weather is shared or promptable) */}
          {isPairedActive && (
            <MeanwhileCard
              compact
              userProfile={profile}
              partnerProfile={partner}
              onOpenCitySelector={() => setIsCityModalOpen(true)}
            />
          )}

          {/* TODAY Single Ritual Prompt */}
          <Link
            href="/gratitude-jar"
            className="block rounded-[22px] bg-[#FFF2F6] hover:bg-[#FFEBF2] border border-[#F5CAD6] p-5 transition-colors shadow-2xs"
          >
            <div className="flex items-center justify-between gap-4">
              <div className="space-y-1.5 text-left min-w-0">
                <p className="text-[11px] font-mono font-bold uppercase tracking-[0.12em] text-[var(--action)]">
                  Today
                </p>
                <h2 className="font-heading font-extrabold text-[22px] leading-[1.18] tracking-tight text-[#1F1619]">
                  {currentHour < 12
                    ? "What made you smile this morning?"
                    : currentHour < 18
                    ? "What made you smile today?"
                    : "One small thing you loved today?"}
                </h2>
                <p className="pt-1.5 inline-flex items-center gap-1.5 text-[13px] font-semibold text-[var(--action)]">
                  <span>{gratitudeCount === 0 ? "Drop your first jar note" : "Write a jar note"}</span>
                  <span aria-hidden="true">→</span>
                </p>
              </div>
              <img
                src="/keepsakes/botanical/daisy.webp"
                alt=""
                aria-hidden="true"
                className="w-20 h-20 object-contain shrink-0 drop-shadow-xs"
              />
            </div>
          </Link>

          {/* Date night (2-up photo cards + See all) */}
          <section className="space-y-3" aria-label="Date night">
            <div className="flex items-center justify-between">
              <h2 className="font-heading font-extrabold text-lg text-[#1F1619] tracking-tight">
                Date night
              </h2>
              <Link
                href="/play"
                className="text-xs font-semibold text-[var(--action)] hover:underline py-1"
              >
                See all
              </Link>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Link href="/photo-booth" className="group block text-left">
                <div className="aspect-[16/10] rounded-2xl overflow-hidden border border-[#F0D9E2] bg-[#FAF3F6]">
                  <img
                    src="/booth/couple-heart.jpg"
                    alt="Photo Booth"
                    className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-200"
                  />
                </div>
                <p className="mt-2 font-heading font-bold text-sm text-[#1F1619]">Photo Booth</p>
                <p className="text-[11px] text-[#6B4E5D]">One camera or two</p>
              </Link>
              <Link href="/cinema" className="group block text-left">
                <div className="aspect-[16/10] rounded-2xl overflow-hidden border border-[#F0D9E2] bg-[#FAF3F6]">
                  <img
                    src="/cozy-movie-night.jpg"
                    alt="Cozy Cinema"
                    className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-200"
                  />
                </div>
                <p className="mt-2 font-heading font-bold text-sm text-[#1F1619]">Cinema</p>
                <p className="text-[11px] text-[#6B4E5D]">Watch in sync</p>
              </Link>
            </div>
          </section>

          {/* Keepsakes (Most relevant real item + 1-tap chips) */}
          <section className="space-y-3" aria-label="Keepsakes">
            <div className="flex items-center justify-between">
              <h2 className="font-heading font-extrabold text-lg text-[#1F1619] tracking-tight">
                Keepsakes
              </h2>
              <Link
                href="/moments"
                className="text-xs font-semibold text-[var(--action)] hover:underline py-1"
              >
                See all
              </Link>
            </div>

            {latestLetter ? (
              <Link
                href="/love-letter"
                className="flex items-center gap-3.5 p-3.5 rounded-2xl bg-white border border-[#F0D9E2] hover:border-[var(--action)]/40 transition-colors shadow-2xs"
              >
                <img
                  src="/rituals/rose-wax.webp"
                  alt=""
                  aria-hidden="true"
                  className="w-12 h-12 object-contain shrink-0"
                />
                <div className="min-w-0 flex-1 text-left">
                  <p className="font-heading font-bold text-sm text-[#1F1619] truncate">
                    {latestLetter.sender_id === user?.id
                      ? `Your letter to ${partnerName}`
                      : `A letter from ${partnerName}`}
                  </p>
                  <p className="text-xs text-[#6B4E5D] mt-0.5">Open your inbox</p>
                </div>
                <span className="text-[#8A6D7A] text-sm" aria-hidden="true">›</span>
              </Link>
            ) : latestWhisper ? (
              <Link
                href="/whisper"
                className="flex items-center gap-3.5 p-3.5 rounded-2xl bg-white border border-[#F0D9E2] hover:border-[var(--action)]/40 transition-colors shadow-2xs"
              >
                <img
                  src="/keepsakes/radio.webp"
                  alt=""
                  aria-hidden="true"
                  className="w-12 h-12 object-contain shrink-0"
                />
                <div className="min-w-0 flex-1 text-left">
                  <p className="font-heading font-bold text-sm text-[#1F1619] truncate">
                    {latestWhisper.title || `Whisper from ${partnerName}`}
                  </p>
                  <p className="text-xs text-[#6B4E5D] mt-0.5">Listen on Whisper Radio</p>
                </div>
                <span className="text-[#8A6D7A] text-sm" aria-hidden="true">›</span>
              </Link>
            ) : latestMixtape ? (
              <Link
                href="/mixtape"
                className="flex items-center gap-3.5 p-3.5 rounded-2xl bg-white border border-[#F0D9E2] hover:border-[var(--action)]/40 transition-colors shadow-2xs"
              >
                <img
                  src="/keepsakes/cassette.webp"
                  alt=""
                  aria-hidden="true"
                  className="w-12 h-12 object-contain shrink-0"
                />
                <div className="min-w-0 flex-1 text-left">
                  <p className="font-heading font-bold text-sm text-[#1F1619] truncate">
                    {latestMixtape.title || "Our Mixtape"}
                  </p>
                  <p className="text-xs text-[#6B4E5D] mt-0.5">Play your shared tape</p>
                </div>
                <span className="text-[#8A6D7A] text-sm" aria-hidden="true">›</span>
              </Link>
            ) : (
              <Link
                href="/love-letter"
                className="flex items-center gap-3.5 p-3.5 rounded-2xl bg-white border border-[#F0D9E2] hover:border-[var(--action)]/40 transition-colors shadow-2xs"
              >
                <img
                  src="/keepsakes/letter.webp"
                  alt=""
                  aria-hidden="true"
                  className="w-12 h-12 object-contain shrink-0"
                />
                <div className="min-w-0 flex-1 text-left">
                  <p className="font-heading font-bold text-sm text-[#1F1619]">
                    Write your first love letter
                  </p>
                  <p className="text-xs text-[#6B4E5D] mt-0.5">
                    Seal a note for {partnerName} to open anytime
                  </p>
                </div>
                <span className="text-[#8A6D7A] text-sm" aria-hidden="true">›</span>
              </Link>
            )}

            {/* 1-tap keepsake pills */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1 -mx-1 px-1 no-scrollbar">
              {[
                { label: "Letters", href: "/love-letter" },
                { label: "Bouquets", href: "/bouquet" },
                { label: "Whisper", href: "/whisper" },
                { label: "Mixtapes", href: "/mixtape" },
                { label: "Jar", href: "/gratitude-jar" },
                { label: "Shared wall", href: "/moments" },
              ].map((chip) => (
                <Link
                  key={chip.href}
                  href={chip.href}
                  className="min-h-9 px-3.5 rounded-full bg-white border border-[#ECD5DF] hover:border-[var(--action)]/50 text-xs font-medium text-[#3D2432] inline-flex items-center shrink-0 transition-colors"
                >
                  {chip.label}
                </Link>
              ))}
            </div>
          </section>

          <PushOptInBanner />

          {!isPlus && (
            <button
              type="button"
              onClick={() => setIsPaywallOpen(true)}
              className="w-full p-4 rounded-2xl bg-[#FFF6F9] border border-[#F0B8C9] flex items-center justify-between gap-3 text-left cursor-pointer"
            >
              <div className="min-w-0">
                <p className="font-heading font-bold text-sm text-[#1F1619]">Pairfect Plus · One pass for two</p>
                <p className="text-xs text-[#6B4E5D] mt-0.5">Time-capsule letters, all quiz packs &amp; unlimited keepsakes</p>
              </div>
              <span className="px-3 py-1.5 rounded-xl bg-[var(--action)] text-white text-xs font-heading font-bold shrink-0">
                View
              </span>
            </button>
          )}
        </div>

        {/* ═══ DESKTOP SANCTUARY (lg+) ═══ */}
        <div className="hidden lg:block space-y-8">
        {/* TOP GREETING + PARTNER PRESENCE HEADER */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[var(--border)]/70 pb-5">
          <div className="space-y-1.5 text-left">
            <p className="text-xs font-mono uppercase tracking-[0.1em] text-[var(--burgundy)] font-bold">
              {getGreeting()}
            </p>
            <h1 className="font-display text-3xl sm:text-4xl text-[var(--text)] tracking-tight leading-tight">
              {profile?.display_name?.trim() || "Love"}
            </h1>
            <p className="text-xs sm:text-sm text-[var(--text-soft)]">
              {getNarrativeSummary()}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-center">
            {/* Truthful Separated Partner Presence Pill */}
            <Link
              href={isPairedActive ? "/profile" : "/onboarding"}
              data-testid="dashboard-partner-presence"
              data-presence-state={profilePresence.key}
              className={`flex items-center gap-2.5 pl-2 pr-3.5 py-1.5 rounded-full bg-[var(--paper-warm)] border border-[var(--border)] shadow-xs transition-all hover:bg-[var(--bg-secondary)] ${
                profilePresence.showOnlinePulse ? "ring-2 ring-emerald-500/80 ring-offset-1" : ""
              }`}
            >
              <UserAvatar
                avatarUrl={isPairedActive ? partner?.avatar_url : selfAvatarUrl}
                displayName={isPairedActive ? partnerName : selfName}
                portraitIdentity={isPairedActive ? partner?.id : user?.id}
                size="sm"
              />
              <div className="leading-tight text-left">
                <p className="font-heading font-bold text-xs text-[var(--text)] truncate max-w-[120px]">
                  {isPairedActive ? partnerName : selfName}
                </p>
                <p className="flex items-center gap-1.5 text-[10px] font-mono text-[var(--text-soft)]">
                  <PresenceDot
                    tone={profilePresence.dotTone}
                    showPulse={profilePresence.showOnlinePulse}
                  />
                  <span>{profilePresence.label}</span>
                </p>
              </div>
            </Link>

            {isPairedActive && (
              <div className="sm:hidden">
                <MorphPopover
                  label="Send hug"
                  icon={<PikaIcon icon={HeartDuoStrokeIcon} size={15} className="text-[var(--burgundy)]" />}
                  placeholder={`Write a sweet whisper to ${partnerName}...`}
                  sentLabel="Hug sent ♡"
                  submitLabel="Send"
                  onSubmit={handleSendHugWhisper}
                  align="start"
                />
              </div>
            )}

            <Link
              href="/profile"
              className="hidden sm:flex items-center justify-center w-16 h-16 rounded-2xl bg-[#FFF7F9] border border-[#F5CAD6] hover:border-[var(--burgundy)]/55 shadow-xs flex-shrink-0 transition-all hover:scale-[1.05] active:scale-[0.96] p-1"
              title="Customize Us / Profile"
            >
              <CoupleBeansMascot interactive={false} className="w-14 h-12 mx-0" />
            </Link>
          </div>
        </div>

        {/* MAIN HERO & WIDGETS GRID (OG 108cf5c Layout) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          {/* LEFT COLUMN: WAX-SEAL ENVELOPE HERO */}
          <div className="lg:col-span-7 flex flex-col items-center text-center gap-3 sm:gap-6 lg:gap-7 lg:pt-3">
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              {isPairedActive && (
                <AvatarStack size={30}>
                  <UserAvatar avatarUrl={selfAvatarUrl} displayName={selfName} portraitIdentity={user?.id} size="sm" />
                  <UserAvatar avatarUrl={partner?.avatar_url} displayName={partnerName} portraitIdentity={partner?.id} size="sm" />
                </AvatarStack>
              )}
              <div
                data-testid="dashboard-hero-presence"
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--paper-warm)] border border-[var(--border)] text-[11px] font-mono font-bold text-[var(--text-soft)] shadow-2xs"
              >
                <PresenceDot
                  tone={profilePresence.dotTone}
                  showPulse={profilePresence.showOnlinePulse}
                />
                <span>
                  {isPairedActive ? `Paired with ${partnerName} · ${heroPresenceLabel}` : heroPresenceLabel}
                </span>
              </div>
            </div>

            <div className="flex justify-center w-full py-1.5 sm:py-7">
              <Link
                href="/love-letter"
                className="block w-full max-w-[315px] sm:max-w-[435px] cursor-pointer rounded-md focus-visible:outline-2 focus-visible:outline-offset-8 focus-visible:outline-[var(--burgundy)]"
                aria-label="Open Love Letters"
              >
                <EnvelopePreview monogram={partnerName.trim().charAt(0).toUpperCase() || "P"} reducedMotion={reducedMotion} />
              </Link>
            </div>

            <div className="space-y-3 sm:space-y-4 flex flex-col items-center w-full max-w-[435px]">
              <p className="font-heading text-2xl sm:text-[28px] text-[var(--text)] leading-tight tracking-tight">
                {lettersCount === 0 ? "Leave a little love note." : "Your letters to each other."}
              </p>
              <Link
                href="/love-letter"
                className="py-3 px-8 text-xs font-mono uppercase tracking-widest text-white rounded-full shadow-sm cursor-pointer motion-safe:transition-transform motion-safe:hover:scale-[1.02] motion-safe:active:scale-[0.98]"
                style={{
                  backgroundColor: "var(--burgundy)",
                  boxShadow: "0 4px 14px rgba(232, 82, 125, 0.25)",
                }}
              >
                {lettersCount === 0 ? "Write a letter" : "Open letters"} &rarr;
              </Link>
            </div>
          </div>

          {/* RIGHT COLUMN: DIGITAL BOUQUETS + JAR/ACTIVITY + ANNIVERSARY */}
          <div className="lg:col-span-5 flex flex-col space-y-5">
            <Link
              href="/bouquet"
              className="p-5 sm:p-6 rounded-[20px] border flex items-center justify-between gap-4 cursor-pointer motion-safe:transition-all motion-safe:hover:translate-y-[-2px] hover:shadow-md group"
              style={{
                backgroundColor: "var(--card)",
                borderColor: "var(--border-mid)",
                boxShadow: "0 6px 18px var(--shadow)",
              }}
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="relative w-12 h-12 rounded-2xl bg-[#FBF8F3] border border-emerald-200/90 shadow-2xs flex items-center justify-center shrink-0 overflow-hidden">
                  <img
                    src="/bouquet/color/flowers/daisy.webp"
                    alt=""
                    aria-hidden="true"
                    className="absolute -right-1 top-0.5 w-8 h-8 object-contain rotate-12 opacity-90 pointer-events-none"
                  />
                  <img
                    src="/bouquet/color/flowers/rose.webp"
                    alt="Digital Bouquet"
                    className="relative z-10 w-9 h-9 object-contain -ml-1 mt-0.5 drop-shadow-xs group-hover:scale-110 transition-transform duration-200 pointer-events-none"
                  />
                </div>
                <div className="min-w-0">
                  <span className="font-heading font-bold text-base text-[var(--text)] block">
                    Digital Bouquets
                  </span>
                  <p className="text-xs text-[var(--text-soft)] truncate">
                    {partner?.display_name
                      ? `Pick fresh blooms for ${partner.display_name}`
                      : "Handpick botanical blooms & personal note"}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0 px-3.5 py-1.5 rounded-full bg-[var(--burgundy)] text-white text-xs font-mono font-medium shadow-xs">
                <span>Create</span>
                <PikaIcon icon={ArrowRightDuoStrokeIcon} size={14} />
              </div>
            </Link>

            <div className="px-5 py-4 rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--card)] flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-[var(--rose)]/20 text-[var(--burgundy)] flex items-center justify-center shrink-0">
                    <PikaIcon icon={HeartDuoStrokeIcon} size={20} />
                  </div>
                  <div>
                    <p className="text-[11px] font-mono uppercase text-[var(--text-soft)] tracking-[0.07em]">
                      Upcoming Anniversary
                    </p>
                    <h2 className="font-heading text-base font-bold text-[var(--text)] leading-tight">
                      {anniversaryNotSet ? "Set Anniversary Date" : "Special Day Countdown"}
                    </h2>
                  </div>
                </div>
                <Link
                  href="/calendar"
                  className="py-1.5 px-3 rounded-full text-[10px] font-mono font-semibold uppercase tracking-wider text-[var(--burgundy)] bg-white border border-[var(--border)] hover:bg-rose-50 transition-all flex items-center gap-1"
                >
                  <PikaIcon icon={CalendarDuoStrokeIcon} size={12} /> Dates
                </Link>
              </div>

              <div className="flex items-center justify-between gap-3 pt-2 border-t border-[var(--border)]">
                {anniversaryNotSet ? (
                  <Link
                    href="/settings"
                    className="py-2 px-4 rounded-full text-xs font-mono font-bold uppercase tracking-wider text-white bg-[var(--burgundy)] hover:opacity-90 transition-all"
                  >
                    Set Date in Settings →
                  </Link>
                ) : (
                  <>
                    <LiveCountdownTimer targetDateISO={anniversaryStart} />
                    <p className="text-[10px] font-mono text-[var(--text-soft)] text-right font-medium hidden sm:block">
                      {anniversaryDateFormatted}
                    </p>
                  </>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Link
                href="/gratitude-jar"
                className="p-4 rounded-[20px] border flex flex-col items-center text-center justify-between gap-2 cursor-pointer motion-safe:transition-all motion-safe:hover:translate-y-[-2px] hover:shadow-sm"
                style={{
                  backgroundColor: "var(--card)",
                  borderColor: "var(--border)",
                }}
              >
                <div className="w-full flex items-center justify-between">
                  <span className="text-[11px] font-mono uppercase tracking-[0.07em] text-[var(--text-soft)] font-semibold">
                    Gratitude Jar
                  </span>
                  <span className="text-[10px] font-mono font-bold text-[var(--burgundy)]">
                    {gratitudeCount === undefined ? "—" : `${gratitudeCount} notes`}
                  </span>
                </div>
                <GratitudeJarPreview count={gratitudeCount} />
                <span className="text-[11px] font-mono font-bold text-[var(--burgundy)]">
                  Drop a note →
                </span>
              </Link>

              <div
                className="p-4 rounded-[20px] border flex flex-col justify-between space-y-3"
                style={{
                  backgroundColor: "var(--card)",
                  borderColor: "var(--border)",
                }}
              >
                <p className="text-[11px] font-mono uppercase tracking-[0.07em] text-[var(--text-soft)] font-semibold">
                  Recent Activity
                </p>
                <div className="space-y-2.5 flex-1 flex flex-col justify-center">
                  {summary.status === "error" && (
                    <div role="status" className="text-xs text-[var(--text-soft)]">
                      Shared updates couldn’t load.
                      <button type="button" className="block underline min-h-11" onClick={handleRetrySummary}>Try again</button>
                    </div>
                  )}
                  {recentActivities.length > 0 ? (
                    recentActivities.slice(0, 3).map((act) => (
                      <Link
                        key={`${act.type}:${act.id}`}
                        href={
                          act.type === "letter"
                            ? "/love-letter"
                            : act.type === "moment"
                            ? "/moments"
                            : "/gratitude-jar"
                        }
                        className="text-xs text-[var(--text-soft)] flex items-start gap-1.5 leading-snug hover:text-[var(--burgundy)] transition-colors"
                      >
                        <span className="w-1.5 h-1.5 rounded-full bg-[var(--burgundy)] inline-block shrink-0" />
                        <span className="text-[var(--text)] font-medium line-clamp-2">{act.text}</span>
                      </Link>
                    ))
                  ) : (
                    summary.status !== "error" && (
                      <p role={summaryLoading ? "status" : undefined} className="text-[11px] font-mono text-[var(--text-soft)]">
                        {summaryLoading ? "Loading shared updates…" : "No recent activity yet"}
                      </p>
                    )
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* PUSH, VAULT & PAIRFECT PLUS SECTION */}
        <div className="space-y-4">
          <PushOptInBanner />

          {!isPlus && (
            <BorderBeam
              size="md"
              colorVariant="candy"
              theme="light"
              duration={5.8}
              strength={0.62}
              borderRadius={24}
              className="w-full"
            >
              <div className="relative w-full overflow-hidden rounded-[24px] bg-gradient-to-br from-[#FFFDF9] via-[#FFF6F8] to-[#FCEAF0] border border-[#F0B8C9] p-5 sm:p-7 text-[#1F1619] shadow-[0_18px_42px_-16px_rgba(54,28,22,0.2),inset_0_1px_0_rgba(255,255,255,0.92)]">
                {/* Soft warm rose & champagne blooms */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -top-20 -left-16 w-64 h-64 rounded-full bg-[#DFB7C0]/25 blur-3xl"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -bottom-24 right-10 w-64 h-64 rounded-full bg-[#FDE2C8]/35 blur-3xl"
                />

                <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                  {/* Left + Center: Tactile Keepsake Fan + Sentimental Copy */}
                  <div className="flex flex-col sm:flex-row items-start sm:items-center gap-5 min-w-0 flex-1">
                    {/* Miniature Keepsake Stack (35mm strip + wax-sealed letter + pressed rose) */}
                    <div
                      aria-hidden="true"
                      className="relative w-[106px] h-[94px] shrink-0 select-none"
                    >
                      {/* Pressed rose bloom peeking behind */}
                      <img
                        src="/bouquet/color/flowers/rose.webp"
                        alt=""
                        className="absolute -right-2 -top-2 w-11 h-11 object-contain rotate-12 opacity-90 drop-shadow-xs pointer-events-none"
                      />

                      {/* Mini 35mm Photobooth Strip */}
                      <div className="absolute left-0.5 top-1 w-[46px] rounded-[5px] bg-[#1D1719] p-1 shadow-[0_10px_20px_-6px_rgba(36,20,30,0.38)] -rotate-[8deg] border border-stone-700/80 space-y-1">
                        <div className="w-full h-[26px] rounded-[2px] overflow-hidden bg-stone-800">
                          <img
                            src="/booth/couple-heart.jpg"
                            alt=""
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="w-full h-[26px] rounded-[2px] overflow-hidden bg-stone-800">
                          <img
                            src="/booth/couple-cozy.jpg"
                            alt=""
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="text-[5px] font-mono text-amber-300/90 text-center tracking-widest">
                          PAIRFECT
                        </div>
                      </div>

                      {/* Mini Wax-Sealed Cotton Envelope overlapping cleanly */}
                      <div
                        className="absolute right-1 bottom-1 w-[62px] h-[46px] rounded-lg border border-[#DEC7A6] shadow-[0_10px_20px_-6px_rgba(102,58,36,0.28)] rotate-[6deg] overflow-hidden"
                        style={{
                          background: "linear-gradient(180deg, #FBF4E7 0%, #EFE1C8 100%)",
                        }}
                      >
                        <svg viewBox="0 0 120 90" className="w-full h-full" fill="none">
                          <path d="M0 0 L60 48 L120 0" stroke="#D5BC96" strokeWidth="2.5" fill="#F6EBDA" />
                          <path d="M0 90 L48 44 M120 90 L72 44" stroke="#DEC7A6" strokeWidth="2" />
                        </svg>
                        <div className="absolute left-1/2 top-[48%] -translate-x-1/2 -translate-y-1/2 w-5 h-5 rounded-full bg-gradient-to-br from-[#D63653] to-[#7D1224] border border-[#F59AAA]/50 shadow-sm flex items-center justify-center">
                          <svg viewBox="0 0 24 24" className="w-2.5 h-2.5 fill-rose-100">
                            <path d="M12 20.6c-.35 0-8.2-5.15-8.2-10.2 0-3.05 2.4-5.2 5.15-5.2 1.65 0 2.7.9 3.05 1.85.35-.95 1.4-1.85 3.05-1.85 2.75 0 5.15 2.15 5.15 5.2 0 5.05-7.85 10.2-8.2 10.2Z" />
                          </svg>
                        </div>
                      </div>
                    </div>

                    {/* Warm Sentimental Copy */}
                    <div className="space-y-2 min-w-0">
                      <p className="text-xs font-semibold text-[#D13D68] tracking-tight">
                        Pairfect Plus · One membership for both of you
                      </p>

                      <div className="space-y-1">
                        <h3 className="font-heading font-bold text-xl sm:text-[23px] tracking-[-0.025em] text-[#1F1619] leading-snug">
                          Plan your next surprise together
                        </h3>
                        <p className="text-xs sm:text-sm text-[#59474C] max-w-xl leading-relaxed">
                          Preserve every photo and letter on your Shared Wall, seal time-capsule notes for future dates, and unlock unlimited bouquets, mixtapes, and all 14 quiz packs for both you and {partnerName}.
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 pt-1 text-xs font-medium text-[#59474C]">
                        <span className="inline-flex items-center gap-1.5">
                          <PikaIcon icon={ShieldCheckDuoStrokeIcon} size={14} className="text-[#E8527D]" />
                          One pass for both of you
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <PikaIcon icon={LockCloseDuoStrokeIcon} size={14} className="text-[#E8527D]" />
                          Time-capsule letters
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <PikaIcon icon={HeartDuoStrokeIcon} size={14} className="text-[#E8527D]" />
                          Unlimited bouquets, mixtapes &amp; 14 quiz packs
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Right: Warm Tactile CTA */}
                  <div className="flex flex-col items-stretch sm:items-end gap-2 shrink-0 lg:pl-2">
                    <motion.button
                      type="button"
                      onClick={() => setIsPaywallOpen(true)}
                      whileHover={{ scale: 1.025, y: -1 }}
                      whileTap={{ scale: 0.97 }}
                      transition={{ type: "spring", stiffness: 420, damping: 24 }}
                      className="w-full sm:w-auto px-6 py-3 rounded-full bg-gradient-to-b from-[#F0628C] to-[#D13D68] text-white font-sans text-sm font-semibold tracking-tight shadow-[0_12px_26px_-8px_rgba(209,61,104,0.52),inset_0_1px_0_rgba(255,255,255,0.28)] border border-[#C6305D]/30 inline-flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <span>Try 7 days free</span>
                      <PikaIcon icon={ArrowRightDuoStrokeIcon} size={15} />
                    </motion.button>
                    <p className="text-[11.5px] font-medium text-[#736065] text-center sm:text-right">
                      No auto-debit · Passes from ₹129 for both
                    </p>
                  </div>
                </div>
              </div>
            </BorderBeam>
          )}

          {isPlus && isTrial && (
            <div className="rounded-2xl border border-[#F5CAD6] bg-[#FFE8F0]/70 p-3.5 px-5 flex items-center justify-between gap-3 text-xs text-[var(--text)]">
              <div className="flex items-center gap-2.5">
                <PikaIcon icon={CrownWinnerKingDuoStrokeIcon} size={16} className="text-[#E8527D] shrink-0" />
                <span>
                  <strong>Pairfect Plus 7-Day Free Trial Active:</strong> {daysRemaining ?? 7} days left across both partners.
                </span>
              </div>
              <Link
                href="/checkout?plan=plus-quarterly"
                className="text-[11px] font-mono font-bold text-[#E8527D] hover:underline shrink-0"
              >
                Keep Plus Permanent →
              </Link>
            </div>
          )}
        </div>

        {/* MEANWHILE PROXIMITY */}
        <MeanwhileCard
          userProfile={profile}
          partnerProfile={partner}
          onOpenCitySelector={() => setIsCityModalOpen(true)}
        />

        <CitySelectorModal
          isOpen={isCityModalOpen}
          onClose={() => setIsCityModalOpen(false)}
          onCitySelected={() => refreshSession(false)}
        />

        {/* INTERACTIVE DATE CARDFLIP DECK (Styled cleanly in OG 108cf5c Blush Surface) */}
        <section className="rounded-[24px] border border-[var(--border)] bg-[var(--paper-warm)] p-5 sm:p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-heading font-bold text-lg text-[var(--text)]">
                Pick tonight&apos;s date card
              </h2>
              <p className="text-xs text-[var(--text-soft)]">
                Tap or flick any card to flip it over and launch together.
              </p>
            </div>
            <Link
              href="/play"
              className="text-xs font-mono font-bold text-[var(--burgundy)] hover:underline shrink-0"
            >
              See all →
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {DATE_CARD_DECK.map((card) => (
              <CardFlip
                key={card.id}
                label={card.ariaLabel}
                className="h-[250px] w-full"
                front={
                  <div className="relative h-full w-full flex flex-col bg-white">
                    <div className="relative flex-1 overflow-hidden">
                      <DateDeckArtwork id={card.id} className="w-full h-full" />
                    </div>
                    <div className="px-3.5 py-2.5 border-t border-[var(--border)] bg-[var(--paper-warm)] flex items-center justify-between gap-2">
                      <span className="font-heading font-bold text-xs text-[var(--text)] truncate">
                        {card.title}
                      </span>
                      <RotateCw className="w-3.5 h-3.5 text-[var(--burgundy)] shrink-0" />
                    </div>
                  </div>
                }
                back={
                  <div className="h-full w-full p-4 flex flex-col justify-between bg-gradient-to-b from-white to-[#FFF4F7] text-left">
                    <div className="space-y-2">
                      <p className="text-[11px] font-medium text-[var(--text-soft)]">
                        {card.subtitle}
                      </p>
                      <h3 className="font-heading font-bold text-base text-[var(--text)] pt-1">
                        {card.title}
                      </h3>
                      <p className="text-xs text-[var(--text-soft)] leading-relaxed">
                        {card.description}
                      </p>
                    </div>
                    <Link
                      href={card.href}
                      className="w-full py-2.5 px-4 rounded-full bg-[var(--burgundy)] hover:bg-[var(--seal-red-hover)] text-white text-[11px] font-mono font-bold uppercase tracking-wider text-center shadow-xs transition-colors"
                    >
                      {card.cta}
                    </Link>
                  </div>
                }
              />
            ))}
          </div>
        </section>

        {/* INTERACTIVE KEEPSAKE MEMORIES (Polaroid MorphingDialog Zoom) */}
        <section className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-heading font-bold text-lg text-[var(--text)]">
              Keepsake ideas
            </h2>
            <Link
              href="/moments"
              className="text-xs font-mono font-bold text-[var(--burgundy)] hover:underline"
            >
              Shared Wall →
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {KEEPSAKE_MEMORIES.map((mem) => (
              <MorphingDialog key={mem.id}>
                <MorphingDialogTrigger
                  ariaLabel={mem.triggerLabel}
                  className={`polaroid relative rounded-xl bg-white border border-[var(--border)] p-3 pb-4 shadow-sm hover:shadow-md transition-all flex flex-col gap-2.5 ${mem.rotate}`}
                >
                  <MorphingDialogMedia className="aspect-[4/3] w-full rounded-lg bg-[var(--bg-secondary)]">
                    <MemoryKeepsakeArtwork id={mem.id} className="w-full h-full" />
                  </MorphingDialogMedia>
                  <div className="text-left px-0.5">
                    <MorphingDialogTitle className="font-heading font-bold text-sm text-[var(--text)]">
                      {mem.title}
                    </MorphingDialogTitle>
                    <MorphingDialogSubtitle className="text-xs text-[var(--text-soft)] line-clamp-1 mt-0.5">
                      {mem.caption}
                    </MorphingDialogSubtitle>
                  </div>
                </MorphingDialogTrigger>

                <MorphingDialogContainer>
                  <MorphingDialogContent className="w-full max-w-md rounded-3xl p-5 space-y-4">
                    <div className="flex items-center justify-between gap-3">
                      <MorphingDialogTitle className="font-heading font-bold text-base text-[var(--text)]">
                        {mem.title}
                      </MorphingDialogTitle>
                      <MorphingDialogClose />
                    </div>
                    <div className="p-3 rounded-2xl bg-[var(--bg)] border border-[var(--border)] space-y-3">
                      <MorphingDialogMedia className="aspect-[4/3] w-full rounded-xl bg-[var(--bg-secondary)]">
                        <MemoryKeepsakeArtwork id={mem.id} className="w-full h-full" />
                      </MorphingDialogMedia>
                      <MorphingDialogDescription className="text-center space-y-1">
                        <p className="font-heading font-bold text-sm text-[var(--text)]">
                          {mem.caption}
                        </p>
                        <p className="text-[11px] font-mono text-[var(--text-soft)]">
                          {mem.meta}
                        </p>
                      </MorphingDialogDescription>
                    </div>
                    <div className="grid grid-cols-2 gap-2.5">
                      <Link
                        href={mem.id === "movie-night" ? "/cinema" : "/photo-booth"}
                        className="py-2.5 px-3 rounded-full bg-[var(--burgundy)] text-white text-[11px] font-mono font-bold uppercase tracking-wider flex items-center justify-center gap-1.5"
                      >
                        {mem.id === "movie-night" ? (
                          <Film className="w-3.5 h-3.5" />
                        ) : (
                          <PikaIcon icon={CameraDuoStrokeIcon} size={14} />
                        )}
                        <span>{mem.id === "movie-night" ? "Cozy Cinema" : "Photobooth"}</span>
                      </Link>
                      <Link
                        href="/moments"
                        className="py-2.5 px-3 rounded-full bg-white border border-[var(--border)] text-[var(--text)] text-[11px] font-mono font-bold uppercase tracking-wider flex items-center justify-center gap-1.5"
                      >
                        <BookOpen className="w-3.5 h-3.5" />
                        <span>Shared Wall</span>
                      </Link>
                    </div>
                  </MorphingDialogContent>
                </MorphingDialogContainer>
              </MorphingDialog>
            ))}

            <Link
              href="/photo-booth"
              className="rounded-xl bg-[var(--bg-secondary)]/80 border border-dashed border-[var(--border)] p-5 flex flex-col justify-between text-left hover:border-[var(--burgundy)] transition-colors"
            >
              <div className="space-y-2">
                <div className="w-10 h-10 rounded-full bg-white border border-[var(--border)] flex items-center justify-center text-[var(--burgundy)]">
                  <PikaIcon icon={CameraDuoStrokeIcon} size={16} />
                </div>
                <h3 className="font-heading font-bold text-base text-[var(--text)]">
                  Take your next strip
                </h3>
                <p className="text-xs text-[var(--text-soft)] leading-relaxed">
                  Take three photos together and download your strip to keep.
                </p>
              </div>
              <span className="text-xs font-mono font-bold text-[var(--burgundy)] pt-4">
                Open Photobooth →
              </span>
            </Link>
          </div>
        </section>

        {/* ON THIS DAY & JOURNAL */}
        <MemoryResurfacingCard pairId={pair?.id} />
        <div className="w-full pt-2">
          <JournalCard />
        </div>

        {/* 3 NARRATIVE KEEPSAKE CARDS (108cf5c) */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-2">
          <Link
            href="/checkin"
            className="material-cotton p-5 relative paper-grain flex flex-col justify-between space-y-4 cursor-pointer text-left"
          >
            <div className="space-y-1.5">
              <p className="typo-chapter">Your Journey</p>
              <h3 className="typo-display text-2xl">
                {daysTogether} <span className="text-lg">days</span>
              </h3>
              <p className="typo-annotation">of choosing each other ♡</p>
            </div>
            <div className="pt-3 border-t border-[var(--border)] space-y-2">
              <p className="typo-chapter">Next Milestone</p>
              {(() => {
                const { next, daysToGo, percent } = getUpcomingMilestone(daysTogether);
                return (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-sans font-semibold text-[var(--text)]">
                        {next.label}
                      </span>
                      <span className="typo-annotation text-[11px]">in {daysToGo} days</span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-[var(--border)] overflow-hidden">
                      <div className="progress-warm transition-all" style={{ width: `${percent}%` }} />
                    </div>
                  </div>
                );
              })()}
            </div>
          </Link>

          <Link
            href="/love-letter"
            className="material-cotton p-5 relative paper-grain flex flex-col justify-between space-y-4 cursor-pointer text-left"
          >
            <div className="space-y-1.5">
              <p className="typo-chapter">Love Letters</p>
              <h3 className="typo-display text-2xl">
                {lettersCount ?? "—"}{" "}
                <span className="text-lg">{lettersCount === 1 ? "letter" : "letters"}</span>
              </h3>
            </div>
            <div className="pt-3 border-t border-[var(--border)] space-y-2">
              <p className="typo-chapter">Latest</p>
              {latestLetter ? (
                <div className="p-3 rounded-xl bg-[var(--paper-warm)] border border-[var(--border)] space-y-1 shadow-xs">
                  {(() => {
                    const p = getReadablePreview(latestLetter.content, "Wax-sealed note waiting for you");
                    return p.isSealed ? (
                      <p className="text-xs italic text-[var(--text-soft)] line-clamp-2 leading-relaxed">{p.text}</p>
                    ) : (
                      <p className="text-xs font-medium text-[var(--text)] line-clamp-2 leading-relaxed">&ldquo;{p.text}&rdquo;</p>
                    );
                  })()}
                  <span className="text-[9px] font-mono text-[var(--text-soft)]">
                    {latestLetter.sent_at
                      ? new Date(latestLetter.sent_at).toLocaleDateString("en-US", {
                          month: "short",
                          day: "numeric",
                        })
                      : "Today"}
                  </span>
                </div>
              ) : (
                <p className="typo-supporting text-sm">{lettersCount === 0 ? "Write your first letter →" : "Open your letters →"}</p>
              )}
            </div>
          </Link>

          <Link
            href="/gratitude-jar"
            className="material-note p-5 relative paper-grain flex flex-col justify-between space-y-4 cursor-pointer text-left"
            style={{ "--note-rotate": "-0.8deg" } as React.CSSProperties}
          >
            <div className="space-y-1.5">
              <p className="typo-chapter">Gratitude</p>
              <h3 className="typo-display text-2xl">
                {gratitudeCount ?? "—"}{" "}
                <span className="text-lg">{gratitudeCount === 1 ? "note" : "notes"}</span>
              </h3>
            </div>
            <div className="pt-3 border-t border-[rgba(196,168,130,0.2)] space-y-2">
              <p className="typo-chapter">Today</p>
              {latestGratitude ? (
                <div className="p-3 rounded-xl space-y-1">
                  {(() => {
                    const p = getReadablePreview(latestGratitude.content, "Folded gratitude note in your jar");
                    return p.isSealed ? (
                      <p className="text-xs italic text-[var(--text-soft)] line-clamp-2 leading-relaxed">{p.text}</p>
                    ) : (
                      <p className="text-xs font-medium text-[var(--text)] line-clamp-2 leading-relaxed">&ldquo;{p.text}&rdquo;</p>
                    );
                  })()}
                  <span className="text-[9px] font-mono text-[var(--text-soft)]">
                    {latestGratitude.created_at
                      ? new Date(latestGratitude.created_at).toLocaleDateString("en-US", {
                          month: "short",
                          day: "numeric",
                        })
                      : "Today"}
                  </span>
                </div>
              ) : (
                <p className="typo-supporting text-sm">Leave a note of thanks →</p>
              )}
            </div>
          </Link>
        </div>

        {/* COZY CINEMA, MIXTAPE STUDIO & WHISPER RADIO WIDGETS */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <Link
            href="/cinema"
            className="block p-5 rounded-[var(--radius-card)] bg-[var(--bg-secondary)] border border-[var(--border)] shadow-xs transition-all hover:translate-y-[-2px] cursor-pointer"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-2 text-[10px] font-mono uppercase tracking-widest text-[var(--text-soft)]">
                  <Film className="w-3.5 h-3.5 text-[var(--burgundy)]" />
                  <span>Cozy Cinema</span>
                </div>
                <h3 className="font-heading font-bold text-xl text-[var(--text)] truncate">
                  Movie Night ♡
                </h3>
              </div>
              <span className="text-[10px] font-mono font-bold px-2.5 py-1 rounded-full bg-white border border-[var(--border)] text-[var(--burgundy)] shrink-0">
                Watch 2P
              </span>
            </div>
          </Link>
          <Link
            href="/mixtape"
            className="block p-5 rounded-[var(--radius-card)] bg-[var(--bg-secondary)] border border-[var(--border)] shadow-xs transition-all hover:translate-y-[-2px] cursor-pointer"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-2 text-[10px] font-mono uppercase tracking-widest text-[var(--text-soft)]">
                  <PikaIcon icon={MusicBeamNoteDuoStrokeIcon} size={14} className="text-[var(--burgundy)]" />
                  <span>Mixtape Studio</span>
                </div>
                <h3 className="font-heading font-bold text-xl text-[var(--text)] truncate">
                  {latestMixtape ? latestMixtape.title : "Your Soundtrack ♡"}
                </h3>
              </div>
              <span className="text-[10px] font-mono font-bold px-2.5 py-1 rounded-full bg-white border border-[var(--border)] text-[var(--burgundy)] shrink-0">
                {mixtapeCount === undefined ? "Mixtapes" : `${mixtapeCount} ${mixtapeCount === 1 ? "Tape" : "Tapes"}`}
              </span>
            </div>
          </Link>

          <Link
            href="/whisper"
            className="block p-5 rounded-[var(--radius-card)] bg-[var(--bg-secondary)] border border-[var(--border)] shadow-xs transition-all hover:translate-y-[-2px] cursor-pointer"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-2 text-[10px] font-mono uppercase tracking-widest text-[var(--text-soft)]">
                  <Radio className="w-3.5 h-3.5 text-[var(--burgundy)]" />
                  <span>Whisper Radio</span>
                </div>
                <h3 className="font-heading font-bold text-xl text-[var(--text)] truncate">
                  {latestWhisper
                    ? `${Number(latestWhisper.frequency || 91.7).toFixed(1)} FM · ${latestWhisper.title || "Voice whisper"}`
                    : "Private Airwaves ♡"}
                </h3>
              </div>
              <span className="text-[10px] font-mono font-bold px-2.5 py-1 rounded-full bg-white border border-[var(--border)] text-[var(--burgundy)] shrink-0">
                {whisperCount > 0 ? `${whisperCount} ${whisperCount === 1 ? "Note" : "Notes"}` : "Tune In"}
              </span>
            </div>
          </Link>
        </div>

        {/* TIME-AWARE RITUAL PROMPT */}
        <Link
          href={ritual.href}
          className="material-cotton p-5 paper-grain flex items-center gap-5 cursor-pointer"
        >
          <div className="w-11 h-11 rounded-full bg-[var(--rose)]/20 text-[var(--burgundy)] flex items-center justify-center shrink-0">
            <RitualIcon className="w-5 h-5" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="typo-supporting text-sm sm:text-base">{ritual.text}</p>
            <span className="typo-chapter mt-1 inline-block">{ritual.label} →</span>
          </div>
        </Link>

        </div>

        <PlusPaywallModal
          isOpen={isPaywallOpen}
          onClose={() => setIsPaywallOpen(false)}
          featureTitle="Pairfect Plus Membership"
          featureDescription="Unlimited memories, scheduled letters, and all 14 quiz packs for both partners."
        />
        </motion.main>
      )}
    </div>
  );
}
