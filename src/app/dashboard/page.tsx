"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ChevronRight, Timer } from "lucide-react";
import { PikaIcon } from "@pikaicons/react";
import {
  CalendarDuoStrokeIcon,
  CrownWinnerKingDuoStrokeIcon,
  HeartDuoStrokeIcon,
} from "@pikaicons/core-free";
import { useAuth } from "@/components/providers/auth-provider";
import { useNotifications } from "@/components/providers/notification-provider";
import { useSubscription } from "@/hooks/use-subscription";
import Navigation from "@/components/navigation";
import MeanwhileCard from "@/components/meanwhile-card";
import CitySelectorModal from "@/components/city-selector-modal";
import MemoryResurfacingCard from "@/components/memory-resurfacing-card";
import PushOptInBanner from "@/components/push-opt-in-banner";
import PlusPaywallModal from "@/components/plus-paywall-modal";
import { UserAvatar, PresenceDot } from "@/components/user-avatar";
import { MorphPopover } from "@/components/ui/morph-popover";
import {
  computeDaysTogether,
  computeNextAnniversary,
  getTodayRitualPrompt,
  getUpcomingMilestone,
  useDashboardData,
} from "./dashboard-data";

interface RecentActivityItem {
  id: string;
  type: "letter" | "gratitude" | "moment";
  text: string;
  timestamp: number;
}

function formatActivityDate(timestamp: number, nowMs: number): string {
  if (!timestamp) return "";
  const now = new Date(nowMs);
  const date = new Date(timestamp);
  if (
    now.getFullYear() === date.getFullYear() &&
    now.getMonth() === date.getMonth() &&
    now.getDate() === date.getDate()
  ) {
    return "Today";
  }
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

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
  const [isCityModalOpen, setIsCityModalOpen] = useState(false);
  const [mountNow] = useState(() => Date.now());

  const activePairId = pair?.status === "active" ? pair.id : undefined;
  const { summary, whispers, retrySummary } = useDashboardData(user?.id, activePairId);
  const summaryData = summary.data;

  const lettersCount = summaryData?.counts.letters;
  const momentsCount = summaryData?.counts.moments;
  const gratitudeCount = summaryData?.counts.gratitude;
  const mixtapeCount = summaryData?.counts.mixtapes;
  const latestLetter = summaryData?.recentLetters[0];
  const latestMixtape = summaryData?.latestMixtape;
  const latestWhisper = whispers.data?.latest;
  const whisperCount = whispers.data?.count ?? 0;

  const showInitialLoading = loading && (!user || !pair);
  const accessFailed = sessionFailed || (pairingStatus === "unavailable" && !pair);
  const isPairedActive = authStatus === "authenticated" && pairingStatus === "active";
  const isPendingInvite =
    pairingStatus === "pending" || profilePresence.key === "invite_pending";
  const summaryLoading = Boolean(
    isPairedActive && !summaryData && summary.status !== "error"
  );

  const handleRetrySummary = async () => {
    if (summary.connectionChanged) await refreshSession();
    retrySummary();
  };

  const handleSendHugWhisper = async (note: string) => {
    const res = await sendPing(note);
    if (!res.success) {
      throw new Error(res.message || "Could not send hug right now.");
    }
  };

  const rawPartnerName = partner?.display_name?.trim() || "your partner";
  const partnerName =
    rawPartnerName === "your partner"
      ? rawPartnerName
      : rawPartnerName.replace(/\b\w/g, (c) => c.toUpperCase());
  const selfName = profile?.display_name?.trim() || "You";

  const activityPartnerName = partner?.display_name?.trim() || "Partner";
  const recentActivities: RecentActivityItem[] = [];
  const addActivity = (
    id: string,
    type: RecentActivityItem["type"],
    text: string,
    date?: string
  ) => {
    recentActivities.push({
      id,
      type,
      text,
      timestamp: date ? Date.parse(date) || 0 : 0,
    });
  };

  for (const letter of summaryData?.recentLetters ?? []) {
    addActivity(
      letter.id,
      "letter",
      letter.sender_id === user?.id
        ? "You wrote a letter"
        : `${activityPartnerName} sent you a letter`,
      letter.sent_at
    );
  }
  for (const moment of summaryData?.recentMoments ?? []) {
    addActivity(
      moment.id,
      "moment",
      `Added memory: "${moment.title || "Memory"}"`,
      moment.created_at
    );
  }
  for (const note of summaryData?.recentGratitude ?? []) {
    addActivity(
      note.id,
      "gratitude",
      note.user_id === user?.id
        ? "You added a gratitude note"
        : `${activityPartnerName} added a gratitude note`,
      note.created_at
    );
  }
  recentActivities.sort((a, b) => b.timestamp - a.timestamp);

  const anniversaryStart = pair?.started_dating_date || pair?.created_at;
  const { daysTogether, anniversaryNotSet } =
    computeDaysTogether(anniversaryStart, mountNow);
  const nextAnniversary = computeNextAnniversary(anniversaryStart, mountNow);
  const milestone = getUpcomingMilestone(daysTogether);
  const { greeting, prompt: todayPrompt } = getTodayRitualPrompt(
    new Date(mountNow).getHours()
  );

  const headerTitle = isPairedActive
    ? profilePresence.key === "partner_online"
      ? `${partnerName} is online`
      : profilePresence.key === "partner_offline"
      ? `${partnerName} is offline`
      : partnerName
    : isPendingInvite
    ? "Waiting for your partner"
    : `Hi, ${selfName}`;

  const headerSubline = isPairedActive
    ? profilePresence.key === "partner_online"
      ? "Here with you"
      : profilePresence.key === "partner_offline"
      ? "Leave a little surprise"
      : profilePresence.key === "presence_connecting"
      ? "Checking status…"
      : profilePresence.key === "presence_unavailable"
      ? "Presence unavailable"
      : profilePresence.label
    : isPendingInvite
    ? "Invite sent · waiting to connect"
    : "Connect your partner to start";

  const featuredKeepsake = latestLetter
    ? {
        href: "/love-letter",
        img: "/rituals/rose-wax.webp",
        title:
          latestLetter.sender_id === user?.id
            ? `Your letter to ${partnerName}`
            : `A letter from ${partnerName}`,
        subtitle: "Open your inbox",
      }
    : latestWhisper
    ? {
        href: "/whisper",
        img: "/keepsakes/radio.webp",
        title: latestWhisper.title || `Whisper from ${partnerName}`,
        subtitle: "Listen on Whisper Radio",
      }
    : latestMixtape
    ? {
        href: "/mixtape",
        img: "/keepsakes/cassette.webp",
        title: latestMixtape.title || "Our Mixtape",
        subtitle: "Play your shared tape",
      }
    : {
        href: "/love-letter",
        img: "/keepsakes/letter.webp",
        title: "Write your first love letter",
        subtitle: isPairedActive
          ? `Seal a note for ${partnerName} to open anytime`
          : "Draft and seal your first keepsake note",
      };

  const keepsakeRooms = [
    {
      label: "Letters",
      href: "/love-letter",
      img: "/keepsakes/letter.webp",
      meta:
        lettersCount !== undefined
          ? `${lettersCount} ${lettersCount === 1 ? "letter" : "letters"}`
          : "Wax-sealed",
    },
    {
      label: "Bouquets",
      href: "/bouquet",
      img: "/keepsakes/flowers.webp",
      meta: "Floral studio",
    },
    {
      label: "Whisper",
      href: "/whisper",
      img: "/keepsakes/radio.webp",
      meta:
        whispers.status === "ready"
          ? `${whisperCount} ${whisperCount === 1 ? "note" : "notes"}`
          : "Voice notes",
    },
    {
      label: "Mixtapes",
      href: "/mixtape",
      img: "/keepsakes/cassette.webp",
      meta:
        mixtapeCount !== undefined
          ? `${mixtapeCount} ${mixtapeCount === 1 ? "tape" : "tapes"}`
          : "Shared tapes",
    },
    {
      label: "Jar",
      href: "/gratitude-jar",
      img: "/keepsakes/jar.webp",
      meta:
        gratitudeCount !== undefined
          ? `${gratitudeCount} ${gratitudeCount === 1 ? "note" : "notes"}`
          : "Daily thanks",
    },
    {
      label: "Shared wall",
      href: "/moments",
      img: "/keepsakes/camera.webp",
      meta:
        momentsCount !== undefined
          ? `${momentsCount} ${momentsCount === 1 ? "memory" : "memories"}`
          : "Photos & notes",
    },
  ];

  const mainContainerClass =
    "relative z-10 w-full max-w-2xl lg:max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-[calc(4.5rem+env(safe-area-inset-top))] lg:pt-16 pb-[calc(6rem+env(safe-area-inset-bottom))] lg:pb-16";

  return (
    <div className="relative min-h-[100dvh] flex flex-col items-center overflow-x-hidden sanctuary-page-pane">
      <Navigation />

      {showInitialLoading ? (
        <main
          id="main-content"
          role="status"
          aria-label="Loading your space"
          className={mainContainerClass}
        >
          <span className="sr-only">Loading your space…</span>
          <div
            aria-hidden="true"
            className="grid grid-cols-1 lg:grid-cols-12 gap-6 xl:gap-8 items-start"
          >
            <div className="lg:col-span-7 space-y-5 lg:space-y-6 min-w-0">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <div className="w-10 h-10 rounded-full bg-[#F5DCE4] motion-safe:animate-pulse shrink-0" />
                  <div className="space-y-2 flex-1 max-w-[200px]">
                    <div className="h-4 w-36 rounded-full bg-[#F5DCE4] motion-safe:animate-pulse" />
                    <div className="h-3 w-24 rounded-full bg-[#F7E8ED] motion-safe:animate-pulse" />
                  </div>
                </div>
                <div className="h-11 w-28 rounded-full bg-[#F5DCE4] motion-safe:animate-pulse shrink-0" />
              </div>
              <div className="h-12 w-full rounded-2xl bg-[#EEF5FC] border border-[#D4E4F5] motion-safe:animate-pulse" />
              <div className="h-36 w-full rounded-[22px] bg-[#FFF2F6] border border-[var(--border)] motion-safe:animate-pulse" />
              <div className="grid grid-cols-2 gap-3 sm:gap-4">
                <div className="aspect-[16/10] rounded-2xl bg-[#FAF0F4] border border-[var(--hairline)] motion-safe:animate-pulse" />
                <div className="aspect-[16/10] rounded-2xl bg-[#FAF0F4] border border-[var(--hairline)] motion-safe:animate-pulse" />
              </div>
            </div>
            <div className="lg:col-span-5 space-y-5 lg:space-y-6 min-w-0">
              <div className="h-44 w-full rounded-[22px] bg-[var(--paper-warm)] border border-[var(--border)] motion-safe:animate-pulse" />
              <div className="h-40 w-full rounded-[22px] bg-[var(--paper-warm)] border border-[var(--hairline)] motion-safe:animate-pulse" />
            </div>
          </div>
        </main>
      ) : accessFailed || !user ? (
        <main id="main-content" className={mainContainerClass}>
          <div className="max-w-md mx-auto rounded-[22px] border border-[var(--border)] bg-[var(--paper-warm)] p-6 shadow-[0_2px_10px_rgba(36,20,18,0.04)] space-y-3">
            <h1 className="font-heading font-extrabold text-2xl tracking-[-0.02em] text-[var(--text)] leading-tight">
              {accessFailed ? "Your space couldn't load" : "Sign in to open your space"}
            </h1>
            {accessFailed ? (
              <>
                <p role="status" className="text-sm text-[var(--text-soft)] leading-relaxed">
                  We couldn&apos;t connect to your account right now. Try again here.
                </p>
                <div className="pt-1">
                  <button
                    type="button"
                    onClick={() => void refreshSession(true)}
                    className="min-h-11 px-5 rounded-xl bg-[var(--action)] hover:bg-[#B42555] active:bg-[#AD2250] text-white font-heading font-bold text-sm inline-flex items-center justify-center transition-colors motion-safe:active:scale-[0.98] cursor-pointer"
                  >
                    Try again
                  </button>
                </div>
              </>
            ) : (
              <>
                <p className="text-sm text-[var(--text-soft)] leading-relaxed">
                  Sign in to open your private sanctuary, letters, and shared moments.
                </p>
                <div className="pt-1">
                  <Link
                    href="/login?redirect=%2Fdashboard"
                    className="min-h-11 px-5 rounded-xl bg-[var(--action)] hover:bg-[#B42555] active:bg-[#AD2250] text-white font-heading font-bold text-sm inline-flex items-center justify-center transition-colors motion-safe:active:scale-[0.98]"
                  >
                    Sign in
                  </Link>
                </div>
              </>
            )}
          </div>
        </main>
      ) : (
        <main id="main-content" className={mainContainerClass}>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 xl:gap-8 items-start">
            {/* PRIMARY COLUMN (Board 03 Sanctuary flow across all breakpoints) */}
            <div className="lg:col-span-7 space-y-5 lg:space-y-6 min-w-0">
              {/* 1. Presence & Greeting Header (one visible h1 at every breakpoint) */}
              <header className="flex items-center justify-between gap-3">
                <Link
                  href={isPairedActive ? "/profile" : "/onboarding"}
                  data-testid="dashboard-partner-presence"
                  data-presence-state={profilePresence.key}
                  className="group flex items-center gap-3 min-w-0 flex-1 rounded-2xl py-1 -my-1 pr-2 transition-colors hover:bg-[var(--paper-warm)]/80"
                >
                  <div className="relative shrink-0">
                    <UserAvatar
                      avatarUrl={isPairedActive ? partner?.avatar_url : selfAvatarUrl}
                      displayName={isPairedActive ? partnerName : selfName}
                      portraitIdentity={isPairedActive ? partner?.id : user.id}
                      size="md"
                    />
                    <span className="absolute -bottom-0.5 -right-0.5 rounded-full ring-2 ring-[var(--bg)]">
                      <PresenceDot
                        tone={profilePresence.dotTone}
                        showPulse={profilePresence.showOnlinePulse}
                      />
                    </span>
                  </div>
                  <div className="min-w-0 flex-1 text-left">
                    <p className="text-[11px] font-mono font-bold uppercase tracking-[0.1em] text-[var(--action)] truncate leading-tight">
                      {isPairedActive ? `${greeting}, ${selfName}` : greeting}
                    </p>
                    <h1 className="font-heading font-extrabold text-[17px] lg:text-[24px] leading-[1.2] tracking-[-0.02em] text-[var(--text)] truncate mt-0.5">
                      {headerTitle}
                    </h1>
                    <p className="text-xs sm:text-[13px] text-[var(--text-soft)] truncate leading-snug">
                      {headerSubline}
                    </p>
                  </div>
                </Link>

                {isPairedActive ? (
                  <div className="shrink-0">
                    <MorphPopover
                      label="Send hug"
                      icon={
                        <PikaIcon
                          icon={HeartDuoStrokeIcon}
                          size={15}
                          aria-hidden="true"
                          className="text-[var(--action)]"
                        />
                      }
                      placeholder={`Write a sweet whisper to ${partnerName}...`}
                      sentLabel="Hug sent ♡"
                      submitLabel="Send"
                      onSubmit={handleSendHugWhisper}
                      align="end"
                    />
                  </div>
                ) : (
                  <Link
                    href="/onboarding"
                    className="min-h-11 px-4 rounded-xl bg-[var(--action)] hover:bg-[#B42555] active:bg-[#AD2250] text-white text-[13px] font-heading font-bold inline-flex items-center justify-center shrink-0 transition-colors motion-safe:active:scale-[0.98]"
                  >
                    {isPendingInvite ? "View invite →" : "Pair up →"}
                  </Link>
                )}
              </header>

              {/* 2. Shared Summary Error Banner (visible on both mobile & desktop) */}
              {isPairedActive && summary.status === "error" && (
                <div
                  role="status"
                  className="rounded-2xl border border-[#F5C2C0] bg-[#FFF5F5] px-4 py-3 flex items-center justify-between gap-3"
                >
                  <p className="text-xs sm:text-[13px] font-medium text-[var(--error-ink)]">
                    Shared updates couldn&apos;t load.
                  </p>
                  <button
                    type="button"
                    onClick={() => void handleRetrySummary()}
                    className="min-h-11 px-4 rounded-xl bg-[var(--action)] hover:bg-[#B42555] active:bg-[#AD2250] text-white font-heading font-bold text-xs shrink-0 transition-colors motion-safe:active:scale-[0.98] cursor-pointer"
                  >
                    Try again
                  </button>
                </div>
              )}

              {/* 3. Single Responsive Meanwhile Sky Strip (1 mount, 1 fetch) */}
              {isPairedActive && (
                <MeanwhileCard
                  userProfile={profile}
                  partnerProfile={partner}
                  onOpenCitySelector={() => setIsCityModalOpen(true)}
                />
              )}

              {/* 4. TODAY Single Time-Aware Blush Ritual Card */}
              <Link
                href="/gratitude-jar"
                className="group block rounded-[22px] bg-[#FFF2F6] hover:bg-[#FFF6F9] border border-[var(--border)] hover:border-[var(--action)]/45 p-5 sm:p-6 shadow-[0_2px_10px_rgba(36,20,18,0.04)] transition-colors duration-150 motion-safe:active:scale-[0.99]"
              >
                <div className="flex items-center justify-between gap-4">
                  <div className="space-y-1.5 text-left min-w-0">
                    <p className="text-[11px] font-mono font-bold uppercase tracking-[0.1em] text-[var(--action)]">
                      Today
                    </p>
                    <h2 className="font-heading font-extrabold text-[20px] lg:text-[24px] leading-[1.2] tracking-[-0.02em] text-[var(--text)]">
                      {todayPrompt}
                    </h2>
                    <p className="pt-1 inline-flex items-center gap-1.5 text-[13px] font-heading font-bold text-[var(--action)]">
                      <span>
                        {gratitudeCount === 0
                          ? "Drop your first jar note"
                          : "Write a jar note"}
                      </span>
                      <span aria-hidden="true">→</span>
                    </p>
                  </div>
                  <img
                    src="/keepsakes/botanical/daisy.webp"
                    alt=""
                    aria-hidden="true"
                    className="w-16 h-16 min-[375px]:w-20 min-[375px]:h-20 object-contain shrink-0 drop-shadow-xs"
                  />
                </div>
              </Link>

              {/* 5. Date Night Section */}
              <section
                aria-labelledby="dashboard-date-night-heading"
                className="space-y-3"
              >
                <div className="flex items-center justify-between gap-3">
                  <h2
                    id="dashboard-date-night-heading"
                    className="font-heading font-extrabold text-[18px] lg:text-[19px] leading-[1.25] tracking-[-0.02em] text-[var(--text)]"
                  >
                    Date night
                  </h2>
                  <Link
                    href="/play"
                    className="min-h-11 px-2 -mr-2 inline-flex items-center text-[13px] font-heading font-bold text-[var(--action)] hover:underline"
                  >
                    See all
                  </Link>
                </div>

                {/* 2-up photo cards */}
                <div className="grid grid-cols-2 gap-3 sm:gap-4">
                  <Link href="/photo-booth" className="group block text-left min-w-0">
                    <div className="aspect-[16/10] rounded-2xl overflow-hidden border border-[var(--hairline)] bg-[#FAF3F6]">
                      <img
                        src="/booth/couple-heart.jpg"
                        alt=""
                        aria-hidden="true"
                        className="w-full h-full object-cover motion-safe:group-hover:scale-[1.03] motion-safe:transition-transform duration-150"
                      />
                    </div>
                    <h3 className="mt-2 font-heading font-bold text-[14px] lg:text-[15px] leading-[1.3] tracking-[-0.01em] text-[var(--text)] truncate">
                      Photo Booth
                    </h3>
                    <p className="text-xs text-[var(--text-soft)] truncate">
                      One camera or two
                    </p>
                  </Link>

                  <Link href="/cinema" className="group block text-left min-w-0">
                    <div className="aspect-[16/10] rounded-2xl overflow-hidden border border-[var(--hairline)] bg-[#FAF3F6]">
                      <img
                        src="/cozy-movie-night.jpg"
                        alt=""
                        aria-hidden="true"
                        className="w-full h-full object-cover motion-safe:group-hover:scale-[1.03] motion-safe:transition-transform duration-150"
                      />
                    </div>
                    <h3 className="mt-2 font-heading font-bold text-[14px] lg:text-[15px] leading-[1.3] tracking-[-0.01em] text-[var(--text)] truncate">
                      Cinema
                    </h3>
                    <p className="text-xs text-[var(--text-soft)] truncate">
                      Watch in sync
                    </p>
                  </Link>
                </div>

                {/* 2-up quick access cards */}
                <div className="grid grid-cols-2 gap-3 sm:gap-4">
                  <Link
                    href="/play"
                    className="group min-h-[60px] flex items-center gap-3 p-3 sm:p-3.5 rounded-2xl bg-white hover:bg-[#FFF9FB] border border-[var(--hairline)] hover:border-[var(--border)] shadow-[0_2px_10px_rgba(36,20,18,0.04)] transition-colors duration-150 min-w-0"
                  >
                    <img
                      src="/keepsakes/deck.webp"
                      alt=""
                      aria-hidden="true"
                      className="w-10 h-10 object-contain shrink-0"
                    />
                    <div className="min-w-0 text-left">
                      <h3 className="font-heading font-bold text-[14px] lg:text-[15px] leading-[1.3] tracking-[-0.01em] text-[var(--text)] truncate">
                        Games
                      </h3>
                      <p className="text-xs text-[var(--text-soft)] truncate">
                        Quizzes &amp; roulette
                      </p>
                    </div>
                  </Link>

                  <Link
                    href="/focus"
                    className="group min-h-[60px] flex items-center gap-3 p-3 sm:p-3.5 rounded-2xl bg-white hover:bg-[#FFF9FB] border border-[var(--hairline)] hover:border-[var(--border)] shadow-[0_2px_10px_rgba(36,20,18,0.04)] transition-colors duration-150 min-w-0"
                  >
                    <div className="w-10 h-10 rounded-xl bg-[#EEF5FC] border border-[#D4E4F5] flex items-center justify-center text-[#2B5B8C] shrink-0">
                      <Timer aria-hidden="true" className="w-5 h-5" />
                    </div>
                    <div className="min-w-0 text-left">
                      <h3 className="font-heading font-bold text-[14px] lg:text-[15px] leading-[1.3] tracking-[-0.01em] text-[var(--text)] truncate">
                        Focus
                      </h3>
                      <p className="text-xs text-[var(--text-soft)] truncate">
                        Study or work live
                      </p>
                    </div>
                  </Link>
                </div>
              </section>

              {/* 6. Keepsakes Section */}
              <section
                aria-labelledby="dashboard-keepsakes-heading"
                className="space-y-3"
              >
                <div className="flex items-center justify-between gap-3">
                  <h2
                    id="dashboard-keepsakes-heading"
                    className="font-heading font-extrabold text-[18px] lg:text-[19px] leading-[1.25] tracking-[-0.02em] text-[var(--text)]"
                  >
                    Keepsakes
                  </h2>
                  <Link
                    href="/moments"
                    className="min-h-11 px-2 -mr-2 inline-flex items-center text-[13px] font-heading font-bold text-[var(--action)] hover:underline"
                  >
                    See all
                  </Link>
                </div>

                {/* Featured real keepsake card */}
                {summaryLoading ? (
                  <div
                    aria-busy="true"
                    aria-label="Loading latest keepsake"
                    className="flex items-center gap-3.5 p-3.5 sm:p-4 min-h-[68px] rounded-2xl bg-white border border-[var(--hairline)]"
                  >
                    <div className="w-12 h-12 rounded-xl bg-[#F5E4EA] motion-safe:animate-pulse shrink-0" />
                    <div className="flex-1 space-y-2 min-w-0">
                      <div className="h-4 w-40 rounded-full bg-[#F5E4EA] motion-safe:animate-pulse" />
                      <div className="h-3 w-28 rounded-full bg-[#FAF0F4] motion-safe:animate-pulse" />
                    </div>
                  </div>
                ) : (
                  <Link
                    href={featuredKeepsake.href}
                    className="group flex items-center gap-3.5 p-3.5 sm:p-4 min-h-[68px] rounded-2xl bg-white hover:bg-[#FFF9FB] border border-[var(--hairline)] hover:border-[var(--border)] shadow-[0_2px_10px_rgba(36,20,18,0.04)] transition-colors duration-150"
                  >
                    <img
                      src={featuredKeepsake.img}
                      alt=""
                      aria-hidden="true"
                      className="w-12 h-12 object-contain shrink-0"
                    />
                    <div className="min-w-0 flex-1 text-left">
                      <h3 className="font-heading font-bold text-[14px] lg:text-[15px] leading-[1.3] tracking-[-0.01em] text-[var(--text)] truncate">
                        {featuredKeepsake.title}
                      </h3>
                      <p className="text-xs text-[var(--text-soft)] mt-0.5 truncate">
                        {featuredKeepsake.subtitle}
                      </p>
                    </div>
                    <ChevronRight
                      aria-hidden="true"
                      className="w-4 h-4 text-[var(--text-soft)] group-hover:text-[var(--action)] shrink-0 transition-colors"
                    />
                  </Link>
                )}

                {/* ONE responsive <ul>: scrollable 44px pills < lg, 3x2 3D room tiles lg+ */}
                <ul
                  aria-label="Keepsake rooms"
                  className="flex items-center gap-2 overflow-x-auto pb-1 -mx-1 px-1 no-scrollbar lg:grid lg:grid-cols-3 lg:gap-3 lg:overflow-visible lg:pb-0 lg:mx-0 lg:px-0"
                >
                  {keepsakeRooms.map((room) => (
                    <li key={room.href} className="shrink-0 lg:shrink">
                      <Link
                        href={room.href}
                        className="group min-h-11 px-4 rounded-full bg-white hover:bg-[#FFF9FB] border border-[var(--hairline)] hover:border-[var(--border)] text-[13px] font-heading font-semibold text-[var(--text)] inline-flex items-center justify-center whitespace-nowrap transition-colors duration-150 lg:w-full lg:h-full lg:flex-col lg:items-start lg:justify-between lg:gap-2.5 lg:p-3.5 lg:rounded-2xl lg:whitespace-normal lg:shadow-[0_2px_10px_rgba(36,20,18,0.04)]"
                      >
                        <img
                          src={room.img}
                          alt=""
                          aria-hidden="true"
                          className="max-lg:hidden w-10 h-10 object-contain shrink-0"
                        />
                        <span className="lg:w-full text-left">
                          <span className="block font-heading font-bold text-[13px] lg:text-[14px] text-[var(--text)] leading-tight">
                            {room.label}
                          </span>
                          <span className="max-lg:hidden block text-xs font-sans font-normal text-[var(--text-soft)] mt-0.5 tabular-nums truncate">
                            {room.meta}
                          </span>
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            </div>

            {/* COMPANION RAIL (flows beneath on <1024px, right rail on >=1024px) */}
            <aside
              aria-label="Sanctuary highlights"
              className="lg:col-span-5 space-y-5 lg:space-y-6 min-w-0"
            >
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-1 gap-5 lg:gap-6">
                {isPairedActive ? (
                  <>
                    {/* 7. Static Journey & Next Milestone / Anniversary Card */}
                    <section
                      aria-labelledby="dashboard-journey-heading"
                      className="rounded-[22px] bg-[var(--paper-warm)] border border-[var(--border)] p-5 shadow-[0_2px_10px_rgba(36,20,18,0.04)] flex flex-col justify-between gap-4"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-[11px] font-mono font-bold uppercase tracking-[0.1em] text-[var(--action)]">
                            Your journey
                          </p>
                          <h2
                            id="dashboard-journey-heading"
                            className="font-heading font-extrabold text-[24px] lg:text-[26px] leading-[1.15] tracking-[-0.02em] text-[var(--text)] tabular-nums mt-1"
                          >
                            {daysTogether.toLocaleString("en-US")}{" "}
                            {daysTogether === 1 ? "day" : "days"}
                          </h2>
                          <p className="text-xs sm:text-[13px] text-[var(--text-soft)] mt-0.5">
                            of choosing each other
                          </p>
                        </div>

                        <Link
                          href="/calendar"
                          className="min-h-11 px-3.5 rounded-xl bg-white hover:bg-[#FFF2F6] border border-[var(--border)] text-xs font-heading font-bold text-[var(--action)] inline-flex items-center gap-1.5 shrink-0 transition-colors"
                        >
                          <PikaIcon
                            icon={CalendarDuoStrokeIcon}
                            size={14}
                            aria-hidden="true"
                          />
                          <span>Dates</span>
                        </Link>
                      </div>

                      <div className="space-y-2 pt-3 border-t border-[var(--hairline)]">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-heading font-bold text-[var(--text)]">
                            Next: {milestone.next.label}
                          </span>
                          <span className="text-[var(--text-soft)] tabular-nums shrink-0">
                            in {milestone.daysToGo}{" "}
                            {milestone.daysToGo === 1 ? "day" : "days"}
                          </span>
                        </div>
                        <div
                          role="progressbar"
                          aria-valuenow={milestone.percent}
                          aria-valuemin={0}
                          aria-valuemax={100}
                          aria-label={`Progress toward ${milestone.next.label}: ${milestone.percent}%`}
                          className="w-full h-2 rounded-full bg-[#F5E4EA] overflow-hidden"
                        >
                          <div
                            className="h-full rounded-full bg-[var(--action)] transition-[width] duration-250 ease-out"
                            style={{ width: `${milestone.percent}%` }}
                          />
                        </div>
                      </div>

                      <div className="pt-3 border-t border-[var(--hairline)]">
                        {anniversaryNotSet || !nextAnniversary ? (
                          <Link
                            href="/settings"
                            className="min-h-11 inline-flex items-center text-[13px] font-heading font-bold text-[var(--action)] hover:underline"
                          >
                            Set your anniversary date →
                          </Link>
                        ) : (
                          <div className="flex items-center justify-between gap-3">
                            <div className="min-w-0">
                              <p className="text-[11px] font-mono font-bold uppercase tracking-[0.08em] text-[var(--text-soft)]">
                                Next anniversary
                              </p>
                              <p className="text-[13px] font-medium text-[var(--text)] truncate mt-0.5">
                                {nextAnniversary.dateFormatted}
                              </p>
                            </div>
                            <span className="px-2.5 py-1 rounded-full bg-[#FFF2F6] border border-[var(--border)] text-xs font-heading font-bold text-[var(--action)] tabular-nums shrink-0">
                              {nextAnniversary.daysUntil === 0
                                ? "Today ♡"
                                : `${nextAnniversary.daysUntil}d away`}
                            </span>
                          </div>
                        )}
                      </div>
                    </section>

                    {/* 8. Recent Activity Feed */}
                    <section
                      aria-labelledby="dashboard-activity-heading"
                      className="rounded-[22px] bg-[var(--paper-warm)] border border-[var(--hairline)] p-5 shadow-[0_2px_10px_rgba(36,20,18,0.04)] flex flex-col gap-3"
                    >
                      <h2
                        id="dashboard-activity-heading"
                        className="font-heading font-extrabold text-[18px] lg:text-[19px] leading-[1.25] tracking-[-0.02em] text-[var(--text)]"
                      >
                        Recent activity
                      </h2>

                      {summary.status === "error" ? (
                        <div
                          role="status"
                          className="flex items-center justify-between gap-3 rounded-xl bg-[#FFF5F5] border border-[#F5C2C0] px-3.5 py-2"
                        >
                          <p className="text-xs font-medium text-[var(--error-ink)]">
                            Updates paused.
                          </p>
                          <button
                            type="button"
                            onClick={() => void handleRetrySummary()}
                            className="min-h-11 px-2 -my-1.5 text-xs font-heading font-bold text-[var(--action)] hover:underline cursor-pointer"
                          >
                            Retry
                          </button>
                        </div>
                      ) : summaryLoading ? (
                        <div
                          aria-busy="true"
                          aria-label="Loading recent activity"
                          className="space-y-3 py-1"
                        >
                          {[0, 1, 2].map((index) => (
                            <div key={index} className="flex items-center gap-2.5">
                              <span
                                aria-hidden="true"
                                className="w-2 h-2 rounded-full bg-[#F5CAD6] shrink-0"
                              />
                              <div className="h-3.5 flex-1 rounded-full bg-[#F5E4EA] motion-safe:animate-pulse" />
                            </div>
                          ))}
                        </div>
                      ) : recentActivities.length > 0 ? (
                        <ul className="space-y-1">
                          {recentActivities.slice(0, 3).map((act) => {
                            const href =
                              act.type === "letter"
                                ? "/love-letter"
                                : act.type === "moment"
                                ? "/moments"
                                : "/gratitude-jar";
                            const shortDate = formatActivityDate(act.timestamp, mountNow);
                            return (
                              <li key={`${act.type}:${act.id}`}>
                                <Link
                                  href={href}
                                  className="min-h-11 flex items-center justify-between gap-3 px-2.5 -mx-2.5 rounded-xl hover:bg-[#FFF2F6]/70 transition-colors"
                                >
                                  <span className="flex items-center gap-2.5 min-w-0">
                                    <span
                                      aria-hidden="true"
                                      className="w-2 h-2 rounded-full bg-[var(--rose-display)] shrink-0"
                                    />
                                    <span className="text-[13px] font-medium text-[var(--text)] line-clamp-2 leading-snug">
                                      {act.text}
                                    </span>
                                  </span>
                                  {shortDate && (
                                    <span className="text-xs text-[var(--text-soft)] tabular-nums shrink-0">
                                      {shortDate}
                                    </span>
                                  )}
                                </Link>
                              </li>
                            );
                          })}
                        </ul>
                      ) : (
                        <div className="space-y-1.5">
                          <p className="text-[13px] text-[var(--text-soft)] leading-relaxed">
                            Quiet so far. Send a letter or drop a gratitude note to start
                            your shared timeline.
                          </p>
                          <Link
                            href="/love-letter"
                            className="min-h-11 inline-flex items-center text-[13px] font-heading font-bold text-[var(--action)] hover:underline"
                          >
                            Write a letter →
                          </Link>
                        </div>
                      )}
                    </section>
                  </>
                ) : (
                  /* Unpaired / Pending Pair Invitation Activation Card */
                  <section
                    aria-labelledby="dashboard-pair-invite-heading"
                    className="md:col-span-2 lg:col-span-1 rounded-[22px] bg-[var(--paper-warm)] border border-[var(--border)] p-5 sm:p-6 shadow-[0_2px_10px_rgba(36,20,18,0.04)] space-y-3"
                  >
                    <p className="text-[11px] font-mono font-bold uppercase tracking-[0.1em] text-[var(--action)]">
                      Your shared room
                    </p>
                    <h2
                      id="dashboard-pair-invite-heading"
                      className="font-heading font-extrabold text-[20px] leading-[1.2] tracking-[-0.02em] text-[var(--text)]"
                    >
                      {isPendingInvite
                        ? "Your invite is waiting"
                        : "Invite your partner in"}
                    </h2>
                    <p className="text-[13px] text-[var(--text-soft)] leading-relaxed">
                      Share one private space for love letters, photo strips, cozy
                      cinema, and daily notes.
                    </p>
                    <div className="pt-1">
                      <Link
                        href="/onboarding"
                        className="min-h-11 px-5 rounded-xl bg-[var(--action)] hover:bg-[#B42555] active:bg-[#AD2250] text-white font-heading font-bold text-[13px] inline-flex items-center justify-center transition-colors motion-safe:active:scale-[0.98]"
                      >
                        {isPendingInvite
                          ? "Manage invite →"
                          : "Create partner invite →"}
                      </Link>
                    </div>
                  </section>
                )}
              </div>

              {/* 9. On This Day Memory Resurfacing (paired only; self-hides if empty) */}
              {isPairedActive && <MemoryResurfacingCard pairId={pair?.id} />}

              {/* 10. Push Opt-In Banner (paired only; self-hides after choice) */}
              {isPairedActive && <PushOptInBanner />}

              {/* 11. Calm Pairfect Plus Card OR Trial Countdown Bar */}
              {!isPlus ? (
                <section
                  aria-labelledby="dashboard-plus-heading"
                  className="rounded-[22px] bg-[#FFF6F9] border border-[var(--border)] p-5 shadow-[0_2px_10px_rgba(36,20,18,0.04)] space-y-3"
                >
                  <p className="text-[11px] font-mono font-bold uppercase tracking-[0.1em] text-[var(--action)]">
                    Pairfect Plus · One pass for two
                  </p>
                  <h3
                    id="dashboard-plus-heading"
                    className="font-heading font-extrabold text-[17px] leading-[1.25] tracking-[-0.02em] text-[var(--text)]"
                  >
                    Keep every keepsake together
                  </h3>
                  <p className="text-[13px] text-[var(--text-soft)] leading-relaxed">
                    Time-capsule letters, unlimited bouquets and mixtapes, and all 14
                    quiz packs — covered for both you and {partnerName}.
                  </p>
                  <div className="pt-1 space-y-2">
                    <button
                      type="button"
                      onClick={() => setIsPaywallOpen(true)}
                      className="w-full min-h-11 px-5 rounded-xl bg-[var(--action)] hover:bg-[#B42555] active:bg-[#AD2250] text-white font-heading font-bold text-[13px] inline-flex items-center justify-center transition-colors motion-safe:active:scale-[0.98] cursor-pointer"
                    >
                      Explore Pairfect Plus →
                    </button>
                    <p className="text-xs text-[var(--text-soft)] text-center">
                      One-time passes from ₹129 for both · No auto-debit
                    </p>
                  </div>
                </section>
              ) : isTrial ? (
                <div className="rounded-2xl border border-[var(--border)] bg-[#FFE8F0] px-4 py-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <PikaIcon
                      icon={CrownWinnerKingDuoStrokeIcon}
                      size={16}
                      aria-hidden="true"
                      className="text-[#B42555] shrink-0"
                    />
                    <p className="text-xs sm:text-[13px] text-[var(--text)] leading-snug">
                      <strong className="font-heading font-bold">
                        Pairfect Plus trial active:
                      </strong>{" "}
                      <span className="tabular-nums">{daysRemaining ?? 7}</span> days
                      left for both of you.
                    </p>
                  </div>
                  <Link
                    href="/checkout?plan=plus-quarterly"
                    className="min-h-11 px-2 -mr-2 inline-flex items-center text-xs font-heading font-bold text-[#B42555] hover:underline shrink-0"
                  >
                    Keep Plus →
                  </Link>
                </div>
              ) : null}
            </aside>
          </div>

          {/* ROOT-LEVEL MODALS (mounted ONCE outside any responsive wrapper) */}
          {isPairedActive && (
            <CitySelectorModal
              isOpen={isCityModalOpen}
              onClose={() => setIsCityModalOpen(false)}
              onCitySelected={() => void refreshSession(false)}
            />
          )}

          <PlusPaywallModal
            isOpen={isPaywallOpen}
            onClose={() => setIsPaywallOpen(false)}
            featureTitle="Pairfect Plus Membership"
            featureDescription="Time-capsule letters, unlimited bouquets and mixtapes, and all 14 quiz packs for both partners."
          />
        </main>
      )}
    </div>
  );
}
