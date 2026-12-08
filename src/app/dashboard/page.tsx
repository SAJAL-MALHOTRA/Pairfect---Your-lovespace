"use client";

import React, { useEffect, useState, useSyncExternalStore } from "react";
import { useAuth } from "@/components/providers/auth-provider";
import { useNotifications } from "@/components/providers/notification-provider";
import Navigation from "@/components/navigation";
import Link from "next/link";
import {
  Loader2,
  Calendar,
  ArrowRight,
  Heart,
  Sparkles,
  Music,
  Moon,
  Sun,
  Coffee,
  Sunset,
  Flower2,
  Radio,
  KeyRound,
  Camera,
  RotateCw,
  BookOpen,
} from "lucide-react";
import { motion } from "framer-motion";
import { PairfectPortrait } from "@/components/cozy-illustrations";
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
import { DecemberThirdGift } from "@/components/december-third-gift";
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

function subscribeRecoveryFlag(cb: () => void) {
  if (typeof window === "undefined") return emptySubscribe();
  window.addEventListener("storage", cb);
  return () => window.removeEventListener("storage", cb);
}

function getNeedsRecoverySnapshot(): boolean {
  if (typeof window === "undefined") return false;
  return localStorage.getItem("pairfect_needs_recovery") === "true";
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
          className="bg-[var(--bg)] border border-[var(--border)] rounded-xl py-2 px-1.5 flex flex-col items-center justify-center shadow-xs"
        >
          <span className="font-heading font-bold text-xl md:text-2xl text-[var(--text)] tabular-nums leading-none">
            {String(seg.val).padStart(2, "0")}
          </span>
          <span className="text-[8px] font-sans font-semibold uppercase tracking-wider text-[var(--text-soft)] mt-1">
            {seg.label}
          </span>
        </div>
      ))}
    </div>
  );
}

function BotanicalFlower({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 180" className={className} fill="none" aria-hidden="true">
      <path d="M30 170 Q48 135 55 90 T70 20" stroke="#C4A882" strokeWidth="1.2" strokeLinecap="round" />
      <path d="M42 120 Q30 110 24 102" stroke="#C4A882" strokeWidth="1.0" strokeLinecap="round" />
      <path d="M50 95 Q65 85 70 78" stroke="#C4A882" strokeWidth="1.0" strokeLinecap="round" />
      <path d="M58 65 Q45 55 38 48" stroke="#C4A882" strokeWidth="1.0" strokeLinecap="round" />
      <ellipse cx="24" cy="102" rx="4.5" ry="3" transform="rotate(-30 24 102)" fill="#D4B892" opacity="0.75" />
      <ellipse cx="70" cy="78" rx="4.5" ry="3" transform="rotate(30 70 78)" fill="#D4B892" opacity="0.75" />
      <ellipse cx="38" cy="48" rx="4" ry="2.5" transform="rotate(-20 38 48)" fill="#D4B892" opacity="0.75" />
      <ellipse cx="70" cy="20" rx="5" ry="3.5" transform="rotate(15 70 20)" fill="#D4B892" opacity="0.75" />
      <path d="M34 145 Q20 135 12 128" stroke="#C4A882" strokeWidth="0.8" strokeLinecap="round" />
      <ellipse cx="12" cy="128" rx="3.5" ry="2" fill="#D4B892" opacity="0.7" />
    </svg>
  );
}

function Sparkle({ className = "", delay = 0 }: { className?: string; delay?: number }) {
  return (
    <motion.svg
      viewBox="0 0 24 24"
      className={className}
      fill="none"
      stroke="var(--rose)"
      strokeWidth="1.8"
      animate={{ opacity: [0.15, 0.95, 0.15] }}
      transition={{ duration: 4, repeat: Infinity, ease: "easeInOut", delay }}
    >
      <path d="M12 3v4M12 17v4M3 12h4M17 12h4" strokeLinecap="round" />
    </motion.svg>
  );
}

interface TextBlock {
  type?: string;
  value?: unknown;
}

interface LetterSummary {
  id: string;
  sender_id?: string;
  sent_at?: string;
  content?: unknown;
}

interface MomentSummary {
  id: string;
  title?: string;
  created_at?: string;
}

interface GratitudeSummary {
  id: string;
  user_id?: string;
  created_at?: string;
  content?: unknown;
}

interface MixtapeSummary {
  id?: string;
  title?: string;
}

interface WhisperSummary {
  id?: string;
  frequency?: number;
  title?: string;
}

function getExcerpt(text: unknown, maxLen = 75): string {
  if (!text) return "";
  let raw = "";
  if (typeof text === "string") raw = text;
  else if (Array.isArray(text)) {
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
    raw = String(t.content || t.text || "");
  }

  if (!raw || raw.startsWith("enc:")) {
    return "A handwritten letter for you ♡";
  }
  return raw.slice(0, maxLen);
}

function WaxSeal({ letter = "P" }: { letter?: string }) {
  return (
    <motion.div
      className="w-16 h-16 rounded-full flex items-center justify-center"
      style={{
        backgroundColor: "var(--burgundy)",
        boxShadow: "0 4px 14px rgba(142, 43, 69, 0.35)",
      }}
      animate={{ scale: [1, 1.05, 1] }}
      transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}
    >
      <div className="w-[50px] h-[50px] rounded-full border border-white/15 flex items-center justify-center">
        <span className="font-heading italic text-2xl text-white/85 font-bold select-none">
          {letter}
        </span>
      </div>
    </motion.div>
  );
}

function HomeEnvelope({ partnerName }: { partnerName: string }) {
  const monogram = partnerName.trim().charAt(0).toUpperCase() || "P";

  return (
    <div className="relative select-none w-full max-w-[380px] h-[250px] sm:h-[260px]">
      <BotanicalFlower className="hidden sm:block absolute -bottom-10 -left-12 w-28 h-40 opacity-75 z-0 pointer-events-none" />
      <Sparkle className="absolute -top-6 left-12 w-5 h-5 z-10" delay={0} />
      <Sparkle className="hidden sm:block absolute bottom-10 -right-6 w-4 h-4 z-10" delay={1.2} />
      <Sparkle className="absolute -bottom-6 left-28 w-4 h-4 z-10" delay={2.4} />

      <div
        className="relative w-full h-full rounded-2xl border overflow-hidden z-10"
        style={{
          backgroundColor: "var(--paper-mid)",
          borderColor: "var(--border)",
          boxShadow: "0 18px 40px var(--shadow)",
        }}
      >
        <div className="absolute top-4 right-4 opacity-15 pointer-events-none">
          <svg width="60" height="60" viewBox="0 0 64 64" fill="none" stroke="var(--burgundy)" strokeWidth="1.2">
            <circle cx="32" cy="32" r="28" strokeDasharray="3 3" />
            <circle cx="32" cy="32" r="22" />
            <text x="50%" y="42%" textAnchor="middle" fontSize="6.5" fontFamily="var(--font-sans)" letterSpacing="1">
              KEEPSAKE
            </text>
            <text x="50%" y="62%" textAnchor="middle" fontSize="6.5" fontFamily="var(--font-sans)" letterSpacing="1">
              PAIRFECT
            </text>
          </svg>
        </div>

        <svg className="absolute inset-0 w-full h-full pointer-events-none" viewBox="0 0 380 260" fill="none" preserveAspectRatio="none">
          <path d="M 0 0 L 190 135 L 380 0" stroke="rgba(232, 82, 125, 0.18)" strokeWidth="1.5" />
          <path d="M 0 260 L 135 125" stroke="rgba(232, 82, 125, 0.12)" strokeWidth="1" />
          <path d="M 380 260 L 245 125" stroke="rgba(232, 82, 125, 0.12)" strokeWidth="1" />
        </svg>

        <div className="absolute inset-0 flex items-center justify-center z-20">
          <WaxSeal letter={monogram} />
        </div>
      </div>
    </div>
  );
}

function GlassJarSketch() {
  return (
    <svg viewBox="0 0 100 120" className="w-16 h-20" fill="none" aria-hidden="true">
      <path d="M 30 20 Q 20 20 20 30 L 20 90 Q 20 100 30 100 H 70 Q 80 100 80 90 L 80 30 Q 80 20 70 20 Z" fill="rgba(255, 255, 255, 0.2)" stroke="var(--text-soft)" strokeWidth="1.5" />
      <rect x="35" y="12" width="30" height="8" rx="2" fill="var(--text-soft)" stroke="var(--text-soft)" strokeWidth="1.2" />
      <rect x="32" y="75" width="10" height="10" rx="2" fill="#E0B8B8" transform="rotate(15 32 75)" />
      <rect x="48" y="80" width="10" height="10" rx="2" fill="#A8BDB2" transform="rotate(-10 48 80)" />
      <rect x="58" y="72" width="10" height="10" rx="2" fill="#D2C4D8" transform="rotate(25 58 72)" />
      <rect x="38" y="45" width="24" height="20" rx="3" fill="var(--card)" stroke="var(--text-soft)" strokeWidth="1" />
      <path d="M 50 51 C 48 47, 44 49, 50 57 C 56 49, 52 47, 50 51 Z" fill="var(--rose)" />
    </svg>
  );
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
    cta: "Open booth ->",
  },
  {
    id: "know-me",
    ariaLabel: "Know me quiz card",
    tag: "Love match",
    title: "Know me quiz",
    subtitle: "3 min · Live match",
    description: "Answer at the exact same moment and flip cards together to compare.",
    href: "/play/love-match",
    cta: "Start match ->",
  },
  {
    id: "roulette",
    ariaLabel: "Truth or dare card",
    tag: "Roulette",
    title: "Truth or dare",
    subtitle: "4 min · Date decider",
    description: "Spin the wheel when neither of you wants to pick tonight's plan.",
    href: "/roulette",
    cta: "Spin wheel ->",
  },
  {
    id: "court",
    ariaLabel: "Couples court card",
    tag: "Vibe judge",
    title: "Couples court",
    subtitle: "5 min · Verdict",
    description: "Pitch your most dramatic minor disagreement and get a playful ruling.",
    href: "/vibe-judge",
    cta: "Open court ->",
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
    pairingStatus,
    profilePresence,
    selfAvatarUrl,
    refreshSession,
  } = useAuth();
  const { sendPing } = useNotifications();
  const { isPlus, isTrial, daysRemaining } = useSubscription();

  const [isPaywallOpen, setIsPaywallOpen] = useState(false);
  const [mountNow] = useState(() => Date.now());
  const [lettersCount, setLettersCount] = useState(0);
  const [gratitudeCount, setGratitudeCount] = useState(0);
  const [recentActivities, setRecentActivities] = useState<RecentActivityItem[]>([]);
  const [anniversaryDateFormatted, setAnniversaryDateFormatted] = useState("");
  const [anniversaryNotSet, setAnniversaryNotSet] = useState(false);
  const [latestLetter, setLatestLetter] = useState<LetterSummary | null>(null);
  const [latestGratitude, setLatestGratitude] = useState<GratitudeSummary | null>(null);
  const [mixtapeCount, setMixtapeCount] = useState(0);
  const [latestMixtape, setLatestMixtape] = useState<MixtapeSummary | null>(null);
  const [whisperCount, setWhisperCount] = useState(0);
  const [latestWhisper, setLatestWhisper] = useState<WhisperSummary | null>(null);
  const [summaryFailed, setSummaryFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  const [fetchedPairId, setFetchedPairId] = useState<string | null>(null);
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
  const needsRecovery = useSyncExternalStore(
    subscribeRecoveryFlag,
    getNeedsRecoverySnapshot,
    () => false
  );

  useEffect(() => {
    if (!pair?.id || loading) return;
    let cancelled = false;
    const activePairId = pair.id;

    (async () => {
      try {
        const res = await fetch("/api/dashboard-summary");
        if (!res.ok) throw new Error("Failed to fetch dashboard summary");
        const data = await res.json();
        if (cancelled) return;

        setSummaryFailed(false);
        if (data.counts) {
          setLettersCount(data.counts.letters || 0);
          setGratitudeCount(data.counts.gratitude || 0);
          setMixtapeCount(data.counts.mixtapes || 0);
        }
        if (data.recentLetters?.length > 0) setLatestLetter(data.recentLetters[0]);
        if (data.recentGratitude?.length > 0) setLatestGratitude(data.recentGratitude[0]);
        if (data.latestMixtape) setLatestMixtape(data.latestMixtape);

        fetch(`/api/whisper?pairId=${activePairId}`)
          .then((r) => r.json())
          .then((whisperList) => {
            if (cancelled) return;
            if (Array.isArray(whisperList) && whisperList.length > 0) {
              setLatestWhisper(whisperList[0]);
              setWhisperCount(whisperList.length);
            }
          })
          .catch(() => {});

        const activities: RecentActivityItem[] = [];
        const partnerName = partner?.display_name || "Partner";

        ((data.recentLetters || []) as LetterSummary[]).forEach((l) => {
          const isMe = l.sender_id === user?.id;
          const t = l.sent_at ? new Date(l.sent_at).getTime() : 0;
          activities.push({
            id: l.id,
            type: "letter",
            text: isMe ? "You wrote a letter" : `${partnerName} sent you a letter`,
            timestamp: Number.isNaN(t) ? 0 : t,
          });
        });

        ((data.recentMoments || []) as MomentSummary[]).forEach((m) => {
          const t = m.created_at ? new Date(m.created_at).getTime() : 0;
          activities.push({
            id: m.id,
            type: "moment",
            text: `Added memory: "${m.title || "Memory"}"`,
            timestamp: Number.isNaN(t) ? 0 : t,
          });
        });

        ((data.recentGratitude || []) as GratitudeSummary[]).forEach((g) => {
          const isMe = g.user_id === user?.id;
          const t = g.created_at ? new Date(g.created_at).getTime() : 0;
          activities.push({
            id: g.id,
            type: "gratitude",
            text: isMe ? "You added a gratitude note" : `${partnerName} added a gratitude note`,
            timestamp: Number.isNaN(t) ? 0 : t,
          });
        });

        activities.sort((a, b) => b.timestamp - a.timestamp);
        setRecentActivities(activities.slice(0, 3));

        const anniversaryDateISO = pair.started_dating_date || pair.created_at;
        if (anniversaryDateISO) {
          const startDate = new Date(anniversaryDateISO);
          if (!Number.isNaN(startDate.getTime())) {
            setAnniversaryDateFormatted(
              startDate.toLocaleDateString("en-US", {
                month: "long",
                day: "numeric",
                year: "numeric",
              })
            );
            setAnniversaryNotSet(false);
          } else {
            setAnniversaryNotSet(true);
          }
        } else {
          setAnniversaryNotSet(true);
        }
      } catch (e) {
        if (!cancelled) setSummaryFailed(true);
        console.error("Dashboard summary fetch failed:", e);
      } finally {
        if (!cancelled) setFetchedPairId(activePairId);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [pair?.id, pair?.started_dating_date, pair?.created_at, partner?.display_name, user?.id, loading, retry]);

  const fetchingSummary = Boolean(pair?.id && fetchedPairId !== pair.id);
  const showInitialLoading = (loading && !user) || (fetchingSummary && !anniversaryDateFormatted && lettersCount === 0);

  const anniversaryStart = pair?.started_dating_date || pair?.created_at;
  const daysTogether = anniversaryStart
    ? Math.max(1, Math.floor((mountNow - new Date(anniversaryStart).getTime()) / 86400000) + 1)
    : 1;

  const getGreeting = () => {
    const hours = new Date().getHours();
    if (hours >= 5 && hours < 12) return "Good morning";
    if (hours >= 12 && hours < 17) return "Good afternoon";
    return "Good evening";
  };

  const getRitualPrompt = () => {
    const hours = new Date().getHours();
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
  const partnerName = partner?.display_name?.trim() || "your partner";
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

  const glassHearts = [
    { size: 68, left: "82%", top: "11%", color: "#FFD3E2", glow: 0.26, duration: 32, delay: 0, dx: [-16, 16, -16], dy: [-10, 10, -10], rot: [0, 8, 0] },
    { size: 54, left: "12%", top: "70%", color: "#FFE8E2", glow: 0.24, duration: 38, delay: 2, dx: [-14, 14, -14], dy: [-16, 16, -16], rot: [0, -10, 0] },
    { size: 38, left: "90%", top: "45%", color: "#EEDAF5", glow: 0.2, duration: 28, delay: 1, dx: [-10, 10, -10], dy: [-10, 10, -10], rot: [0, 12, 0] },
    { size: 24, left: "22%", top: "14%", color: "#FFD6E8", glow: 0.16, duration: 30, delay: 1.5, dx: [-12, 12, -12], dy: [-12, 12, -12], rot: [0, 10, 0] },
  ];

  return (
    <div
      className="relative min-h-[100dvh] flex flex-col items-center overflow-x-hidden sanctuary-page-pane"
      style={{ backgroundColor: "var(--bg)" }}
    >
      {/* Subtle Ambient Sanctuary Hearts */}
      <div
        className="absolute inset-0 pointer-events-none overflow-hidden select-none"
        style={{ zIndex: 1 }}
        aria-hidden="true"
      >
        {glassHearts.map((p, idx) => (
          <motion.div
            key={`heart-${idx}`}
            className="absolute select-none pointer-events-none"
            style={{ left: p.left, top: p.top, width: `${p.size}px`, height: `${p.size}px` }}
            animate={
              reducedMotion || !tabActive
                ? { opacity: p.glow * 0.45 }
                : { x: p.dx, y: p.dy, rotate: p.rot, opacity: [p.glow * 0.35, p.glow * 0.85, p.glow * 0.35] }
            }
            transition={{ duration: p.duration, delay: p.delay, repeat: Infinity, ease: "easeInOut" }}
          >
            <svg viewBox="0 0 100 100" className="w-full h-full" fill="none">
              <path
                d="M 50 84 C 25 61, 8 41, 8 26 C 8 11, 25 4, 50 29 C 75 4, 92 11, 92 26 C 92 41, 75 61, 50 84 Z"
                fill={p.color}
                fillOpacity="0.35"
                stroke="#FFFFFF"
                strokeOpacity="0.65"
                strokeWidth="1.2"
              />
            </svg>
          </motion.div>
        ))}
      </div>

      <Navigation />

      {showInitialLoading ? (
        <div className="flex-1 flex items-center justify-center pt-20 relative z-10">
          <Loader2 className="w-5 h-5 text-[var(--burgundy)] animate-spin" />
        </div>
      ) : (
        <motion.main
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.35 }}
          className="relative max-w-6xl mx-auto w-full px-5 sm:px-8 pt-20 pb-28 lg:pb-16 space-y-8"
          style={{ zIndex: 10 }}
        >
        {/* TOP GREETING + PARTNER PRESENCE HEADER */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[var(--border)]/70 pb-5">
          <div className="space-y-1.5 text-left">
            <p className="text-[10px] font-mono uppercase tracking-[0.2em] text-[var(--burgundy)] font-bold">
              {getGreeting()}
            </p>
            <h1 className="font-display text-3xl sm:text-4xl text-[var(--text)] tracking-tight leading-tight">
              {profile?.display_name || "Love"}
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
                fallbackInitial={(isPairedActive ? partnerName : selfName).charAt(0).toUpperCase()}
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
                  icon={<Heart className="size-3.5 text-[var(--burgundy)] fill-[var(--burgundy)]/20" />}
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
              className="hidden sm:block flex-shrink-0 transition-transform hover:scale-[1.03] active:scale-[0.97]"
              title="Customize Us / Profile"
            >
              <PairfectPortrait className="w-16 h-16 rounded-2xl shadow-xs border border-[var(--border)]" />
            </Link>
          </div>
        </div>

        {/* MAIN HERO & WIDGETS GRID (OG 108cf5c Layout) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          {/* LEFT COLUMN: WAX-SEAL ENVELOPE HERO */}
          <div className="lg:col-span-7 flex flex-col items-center text-center lg:items-start lg:text-left space-y-6">
            <div className="flex flex-wrap items-center justify-center lg:justify-start gap-2.5">
              {isPairedActive && (
                <AvatarStack size={30}>
                  <UserAvatar avatarUrl={selfAvatarUrl} displayName={selfName} size="sm" />
                  <UserAvatar avatarUrl={partner?.avatar_url} displayName={partnerName} size="sm" />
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

            <div className="flex justify-center w-full lg:justify-start">
              <Link
                href="/love-letter"
                className="block w-full max-w-[380px] transition-transform hover:scale-[1.02] active:scale-[0.98] cursor-pointer"
                title="Open Love Letters"
              >
                <HomeEnvelope partnerName={partnerName} />
              </Link>
            </div>

            <div className="space-y-4 flex flex-col items-center lg:items-start w-full">
              <p className="font-heading text-2xl text-[var(--text)] leading-tight">
                {lettersCount > 0 ? "Your letters to each other." : "Leave a little love note."}
              </p>
              <Link
                href="/love-letter"
                className="py-3 px-8 text-xs font-mono uppercase tracking-widest text-white rounded-full shadow-sm cursor-pointer transition-transform hover:scale-[1.02] active:scale-[0.98]"
                style={{
                  backgroundColor: "var(--burgundy)",
                  boxShadow: "0 4px 14px rgba(232, 82, 125, 0.25)",
                }}
              >
                {lettersCount > 0 ? "Open letters" : "Write a letter"} &rarr;
              </Link>
            </div>
          </div>

          {/* RIGHT COLUMN: DIGITAL BOUQUETS + JAR/ACTIVITY + ANNIVERSARY */}
          <div className="lg:col-span-5 flex flex-col space-y-5">
            <Link
              href="/bouquet"
              className="p-5 rounded-[20px] border flex items-center justify-between gap-4 cursor-pointer transition-all hover:translate-y-[-2px] hover:shadow-md group"
              style={{
                backgroundColor: "var(--bg-secondary)",
                borderColor: "var(--border)",
                boxShadow: "0 4px 16px var(--shadow)",
              }}
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#FF6B95]/15 to-[var(--burgundy)]/15 border border-[#FF6B95]/30 flex items-center justify-center text-[var(--burgundy)] shrink-0">
                  <Flower2 className="w-5 h-5 text-[var(--burgundy)]" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-heading font-bold text-base text-[var(--text)]">
                      Digital Bouquets
                    </span>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 font-bold uppercase">
                      New
                    </span>
                  </div>
                  <p className="text-xs text-[var(--text-soft)] truncate">
                    {partner?.display_name
                      ? `Pick fresh blooms for ${partner.display_name}`
                      : "Handpick botanical blooms & personal note"}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0 px-3.5 py-1.5 rounded-full bg-[var(--burgundy)] text-white text-xs font-mono font-medium shadow-xs">
                <span>Create</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </div>
            </Link>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Link
                href="/gratitude-jar"
                className="p-5 rounded-[20px] border flex flex-col items-center text-center justify-between space-y-3 cursor-pointer transition-all hover:translate-y-[-2px] hover:shadow-md"
                style={{
                  backgroundColor: "var(--bg-secondary)",
                  borderColor: "var(--border)",
                  boxShadow: "0 4px 16px var(--shadow)",
                }}
              >
                <div className="w-full flex items-center justify-between">
                  <span className="text-[10px] font-mono uppercase tracking-wider text-[var(--text-soft)] font-semibold">
                    Gratitude Jar
                  </span>
                  <span className="text-[10px] font-mono font-bold text-[var(--burgundy)]">
                    {gratitudeCount} notes
                  </span>
                </div>
                <GlassJarSketch />
                <span className="text-[11px] font-mono font-bold text-[var(--burgundy)]">
                  Drop a note -&gt;
                </span>
              </Link>

              <div
                className="p-5 rounded-[20px] border flex flex-col justify-between space-y-3"
                style={{
                  backgroundColor: "var(--bg-secondary)",
                  borderColor: "var(--border)",
                  boxShadow: "0 4px 16px var(--shadow)",
                }}
              >
                <p className="text-[10px] font-mono uppercase tracking-wider text-[var(--text-soft)] font-semibold">
                  Recent Activity
                </p>
                <div className="space-y-2.5 flex-1 flex flex-col justify-center">
                  {summaryFailed ? (
                    <div role="status" className="text-xs text-[var(--text-soft)]">Activity couldn’t load. <button className="underline min-h-11" onClick={() => setRetry(n => n + 1)}>Try again</button></div>
                  ) : recentActivities.length > 0 ? (
                    recentActivities.map((act) => (
                      <Link
                        key={act.id}
                        href={
                          act.type === "letter"
                            ? "/love-letter"
                            : act.type === "moment"
                            ? "/moments"
                            : "/gratitude-jar"
                        }
                        className="text-[11px] text-[var(--text-soft)] flex items-start gap-1.5 leading-snug hover:text-[var(--burgundy)] transition-colors"
                      >
                        <span className="text-[var(--burgundy)]">*</span>
                        <span className="text-[var(--text)] font-medium line-clamp-2">{act.text}</span>
                      </Link>
                    ))
                  ) : (
                    <p className="text-[11px] font-mono text-[var(--text-soft)]">
                      No recent activity yet
                    </p>
                  )}
                </div>
              </div>
            </div>

            <div className="p-5 rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--bg-secondary)] flex flex-col gap-4 shadow-sm">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-[var(--rose)]/20 text-[var(--burgundy)] flex items-center justify-center shrink-0">
                    <Heart className="w-5 h-5 fill-current" />
                  </div>
                  <div>
                    <p className="text-[10px] font-mono uppercase text-[var(--text-soft)] tracking-wider">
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
                  <Calendar className="w-3 h-3" /> Dates
                </Link>
              </div>

              <div className="flex items-center justify-between gap-3 pt-2 border-t border-[var(--border)]">
                {anniversaryNotSet ? (
                  <Link
                    href="/settings"
                    className="py-2 px-4 rounded-full text-xs font-mono font-bold uppercase tracking-wider text-white bg-[var(--burgundy)] hover:opacity-90 transition-all"
                  >
                    Set Date in Settings -&gt;
                  </Link>
                ) : (
                  <>
                    <LiveCountdownTimer targetDateISO={pair?.started_dating_date || pair?.created_at} />
                    <p className="text-[10px] font-mono text-[var(--text-soft)] text-right font-medium hidden sm:block">
                      {anniversaryDateFormatted}
                    </p>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* TODAY'S SPECIAL DAY: 3RD OF DECEMBER GIFT WRAP & SWEATER REVEAL */}
        <DecemberThirdGift
          selfName={selfName}
          partnerName={partnerName}
          isPairedActive={isPairedActive}
          onSendSweaterHug={(customNote?: string) =>
            handleSendHugWhisper(
              customNote ||
                "I still remember the 3rd of December — thinking of you wrapped in my sweater right now ♡"
            )
          }
        />

        {/* PUSH & VAULT NOTICES BELOW HERO FOLD */}
        <div className="space-y-4">
          <PushOptInBanner />

          {needsRecovery && (
            <div className="rounded-2xl border border-[#FFD9E3] bg-[#FFFDF9] p-4 flex flex-col sm:flex-row items-center justify-between gap-4 shadow-xs">
              <div className="flex items-center gap-3 text-left">
                <div className="w-10 h-10 rounded-xl bg-[#FFEBF0] border border-[#F5CAD6] text-[var(--burgundy)] flex items-center justify-center shrink-0">
                  <KeyRound className="w-5 h-5" />
                </div>
                <div>
                  <p className="font-heading font-bold text-xs sm:text-sm text-[var(--text)]">
                    Restore Vault Key Required
                  </p>
                  <p className="text-xs text-[var(--text-soft)] mt-0.5">
                    Enter your 12-word recovery phrase in Settings to unlock encrypted photos and love letters on this device.
                  </p>
                </div>
              </div>
              <Link
                href="/settings"
                className="btn-journal py-2 px-4 text-xs font-mono font-bold shrink-0 w-full sm:w-auto text-center"
              >
                Open Vault Recovery -&gt;
              </Link>
            </div>
          )}

          {!isPlus && (
            <div className="relative overflow-hidden rounded-[24px] border border-[#FFD9E3] bg-gradient-to-r from-[#FFF5F7] via-[#FFFDF9] to-[#FFF0F4] p-5 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-4 paper-grain">
              <div className="flex items-center gap-4 text-center sm:text-left">
                <div className="w-11 h-11 rounded-2xl bg-[var(--burgundy)]/10 text-[var(--burgundy)] flex items-center justify-center shrink-0">
                  <Sparkles className="w-5 h-5 text-[#E8527D]" />
                </div>
                <div>
                  <div className="flex items-center justify-center sm:justify-start gap-2 mb-0.5">
                    <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#E8527D] bg-[#FFEBF0] px-2 py-0.5 rounded-full border border-[#FFD9E3]">
                      Pairfect Plus
                    </span>
                    <span className="text-[10px] font-mono text-[var(--text-soft)]">
                      7-Day Free Trial Available
                    </span>
                  </div>
                  <h3 className="font-heading font-bold text-base sm:text-lg text-[var(--text)]">
                    Everything you share, kept forever
                  </h3>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsPaywallOpen(true)}
                className="w-full sm:w-auto btn-journal py-2.5 px-5 text-xs font-mono font-bold flex items-center justify-center gap-2 shadow-xs cursor-pointer"
              >
                <span>Try Free or Upgrade</span>
              </button>
            </div>
          )}

          {isPlus && isTrial && (
            <div className="rounded-2xl border border-[#F5CAD6] bg-[#FFEBF0]/70 p-3.5 px-5 flex items-center justify-between gap-3 text-xs text-[var(--text)]">
              <div className="flex items-center gap-2.5">
                <Sparkles className="w-4 h-4 text-[#E8527D] shrink-0" />
                <span>
                  <strong>Pairfect Plus 7-Day Free Trial Active:</strong> {daysRemaining ?? 7} days left across both partners.
                </span>
              </div>
              <Link
                href="/checkout?plan=plus-quarterly"
                className="text-[11px] font-mono font-bold text-[#E8527D] hover:underline shrink-0"
              >
                Keep Plus Permanent -&gt;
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
              See all -&gt;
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
                      <span className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full bg-white/95 border border-[var(--border)] text-[10px] font-mono font-bold text-[var(--burgundy)]">
                        {card.tag}
                      </span>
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
                      <div className="flex items-center justify-between gap-2">
                        <span className="px-2.5 py-0.5 rounded-full bg-[#FFEBF0] border border-[var(--border)] text-[10px] font-mono font-bold text-[var(--burgundy)] uppercase">
                          {card.tag}
                        </span>
                        <span className="text-[10px] font-mono text-[var(--text-soft)]">
                          {card.subtitle}
                        </span>
                      </div>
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
            <div className="flex items-center gap-2.5">
              <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-[var(--text-soft)] font-bold">
                Keepsake ideas
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-[#FFEBF0] border border-[var(--border)] text-[10px] font-mono font-bold text-[var(--burgundy)]">
                From Pairfect
              </span>
            </div>
            <Link
              href="/moments"
              className="text-xs font-mono font-bold text-[var(--burgundy)] hover:underline"
            >
              Memory Wall -&gt;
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
                        href="/photo-booth"
                        className="py-2.5 px-3 rounded-full bg-[var(--burgundy)] text-white text-[11px] font-mono font-bold uppercase tracking-wider flex items-center justify-center gap-1.5"
                      >
                        <Camera className="w-3.5 h-3.5" />
                        <span>Photobooth</span>
                      </Link>
                      <Link
                        href="/moments"
                        className="py-2.5 px-3 rounded-full bg-white border border-[var(--border)] text-[var(--text)] text-[11px] font-mono font-bold uppercase tracking-wider flex items-center justify-center gap-1.5"
                      >
                        <BookOpen className="w-3.5 h-3.5" />
                        <span>Memory Wall</span>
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
                  <Camera className="w-4 h-4" />
                </div>
                <h3 className="font-heading font-bold text-base text-[var(--text)]">
                  Take your next strip
                </h3>
                <p className="text-xs text-[var(--text-soft)] leading-relaxed">
                  Take three photos together and download your strip to keep.
                </p>
              </div>
              <span className="text-xs font-mono font-bold text-[var(--burgundy)] pt-4">
                Open Photobooth -&gt;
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
                {lettersCount}{" "}
                <span className="text-lg">{lettersCount === 1 ? "letter" : "letters"}</span>
              </h3>
            </div>
            <div className="pt-3 border-t border-[var(--border)] space-y-2">
              <p className="typo-chapter">Latest</p>
              {latestLetter ? (
                <div className="p-3 rounded-xl bg-[var(--paper-warm)] border border-[var(--border)] space-y-1 shadow-xs">
                  <p className="italic text-xs text-[var(--text)] line-clamp-2 leading-relaxed">
                    &quot;{getExcerpt(latestLetter.content)}&quot;
                  </p>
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
                <p className="typo-supporting text-sm">Write your first letter -&gt;</p>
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
                {gratitudeCount} <span className="text-lg">notes</span>
              </h3>
            </div>
            <div className="pt-3 border-t border-[rgba(196,168,130,0.2)] space-y-2">
              <p className="typo-chapter">Today</p>
              {latestGratitude ? (
                <div className="p-3 rounded-xl space-y-1">
                  <p className="italic text-xs text-[var(--text)] line-clamp-2 leading-relaxed">
                    &quot;{getExcerpt(latestGratitude.content)}&quot;
                  </p>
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
                <p className="typo-supporting text-sm">Leave a note of thanks -&gt;</p>
              )}
            </div>
          </Link>
        </div>

        {/* MIXTAPE STUDIO & WHISPER RADIO WIDGETS (108cf5c) */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <Link
            href="/mixtape"
            className="block p-5 rounded-[var(--radius-card)] bg-[var(--bg-secondary)] border border-[var(--border)] shadow-xs transition-all hover:translate-y-[-2px] cursor-pointer"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-2 text-[10px] font-mono uppercase tracking-widest text-[var(--text-soft)]">
                  <Music className="w-3.5 h-3.5 text-[var(--burgundy)]" />
                  <span>Mixtape Studio</span>
                </div>
                <h3 className="font-heading font-bold text-xl text-[var(--text)] truncate">
                  {latestMixtape ? latestMixtape.title : "Your Soundtrack ♡"}
                </h3>
              </div>
              <span className="text-[10px] font-mono font-bold px-2.5 py-1 rounded-full bg-white border border-[var(--border)] text-[var(--burgundy)] shrink-0">
                {mixtapeCount} Tapes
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
                  <Radio className="w-3.5 h-3.5 text-teal-700" />
                  <span>Whisper Radio</span>
                </div>
                <h3 className="font-heading font-bold text-xl text-[var(--text)] truncate">
                  {latestWhisper
                    ? `${Number(latestWhisper.frequency || 91.7).toFixed(1)} FM: ${latestWhisper.title}`
                    : "Private Airwaves ♡"}
                </h3>
              </div>
              <span className="text-[10px] font-mono font-bold px-2.5 py-1 rounded-full bg-teal-50 border border-teal-200 text-teal-800 shrink-0">
                {whisperCount > 0 ? `${whisperCount} Notes` : "Tune In"}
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
            <span className="typo-chapter mt-1 inline-block">{ritual.label} -&gt;</span>
          </div>
        </Link>

        <PlusPaywallModal
          isOpen={isPaywallOpen}
          onClose={() => setIsPaywallOpen(false)}
          featureTitle="Pairfect Plus Membership"
          featureDescription="Unlimited memories, scheduled letters, and all 14 games for both partners."
        />
        </motion.main>
      )}
    </div>
  );
}
