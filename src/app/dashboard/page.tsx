"use client";

import React, { useState } from "react";
import Link from "@/components/ui/room-link";
import Image from "next/image";
import { ArrowRight, CalendarHeart, ChevronRight, Gamepad2, Heart, Timer, RefreshCw } from "lucide-react";
import { Turntable } from "@/components/mixtape/turntable";
import { DateRoom } from "@/components/ui/date-room";
import { recentActivity } from "./recent-activity";
import styles from "./home.module.css";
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

const mixIdeas = [
  "What song takes you back to the day you met?",
  "A song for the train ride home after a date.",
  "What would you play for a dance in the kitchen?",
  "Which song would you put over a video of the two of you?",
  "The first song you’d play on a road trip together.",
];

function MixInvitation({ partner, count }: { partner: string; count?: number }) {
  const [index, setIndex] = useState(0);
  return (
    <section className={styles.mix} aria-label="Mixtape ideas">
      <div className={styles.mixCopy}>
        <p>{count ? `${count} shared ${count === 1 ? "mixtape" : "mixtapes"}` : `For ${partner}`}</p>
        <h2 aria-live="polite">{mixIdeas[index]}</h2>
        <Link href="/mixtape" className={styles.textLink}>
          Make a mixtape <ArrowRight size={16} aria-hidden />
        </Link>
        <button type="button" onClick={() => setIndex(i => (i + 1) % mixIdeas.length)}>
          <RefreshCw size={14} aria-hidden /> Another idea
        </button>
      </div>
      <Link href="/mixtape" className={styles.recordLink} aria-label={`Make a mixtape for ${partner}`} tabIndex={-1}>
        <Turntable recipient={partner} />
      </Link>
    </section>
  );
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
  const accessFailed = sessionFailed || pairingStatus === "unavailable";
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

  const partnerName = partner?.display_name?.trim() || "your partner";
  const selfName = profile?.display_name?.trim();
  const recentActivities = recentActivity(summaryData, user?.id, partnerName);
  const anniversaryStart = pair?.started_dating_date || pair?.created_at;
  const { daysTogether, anniversaryNotSet } =
    computeDaysTogether(anniversaryStart, mountNow);
  const nextAnniversary = computeNextAnniversary(anniversaryStart, mountNow);
  const milestone = getUpcomingMilestone(daysTogether);
  const { greeting, prompt: todayPrompt } = getTodayRitualPrompt(
    new Date(mountNow).getHours()
  );
  const presence = profilePresence.key === "partner_online" ? "Online"
    : profilePresence.key === "partner_offline" ? "Offline"
    : profilePresence.key === "presence_connecting" ? "Connecting…"
    : profilePresence.key === "presence_unavailable" ? "Presence unavailable"
    : profilePresence.label;

  const featuredKeepsake = latestLetter && !recentActivities.some(item => item.art === "letter")
    ? {
        href: "/love-letter",
        img: "/keepsakes/letter.webp",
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
        href: latestMixtape.id ? `/mixtape?id=${encodeURIComponent(latestMixtape.id)}` : "/mixtape",
        img: "/mixtape/vinyl.webp",
        title: latestMixtape.title || "Our Mixtape",
        subtitle: latestMixtape.id ? "Open your shared mix" : "Open Mixtape",
      }
    : null;

  const keepsakeRooms = [
    {
      label: "Love Letters",
      hint: "Seal a letter for a future date.",
      href: "/love-letter",
      img: "/keepsakes/letter.webp",
      meta:
        lettersCount
          ? `${lettersCount} ${lettersCount === 1 ? "letter" : "letters"}`
          : null,
    },
    {
      label: "Bouquets",
      hint: "Pick the stems and tie the ribbon.",
      href: "/bouquet",
      img: "/keepsakes/flowers.webp",
      meta: null,
    },
    {
      label: "Whisper Radio",
      hint: "Leave a voice note to tune into.",
      href: "/whisper",
      img: "/keepsakes/radio.webp",
      meta:
        whispers.status === "ready" && whisperCount > 0
          ? `${whisperCount} ${whisperCount === 1 ? "note" : "notes"}`
          : null,
    },
    {
      label: "Mixtapes",
      hint: "Collect your songs on one record.",
      href: "/mixtape",
      img: "/keepsakes/cassette.webp",
      meta:
        mixtapeCount
          ? `${mixtapeCount} ${mixtapeCount === 1 ? "tape" : "tapes"}`
          : null,
    },
    {
      label: "Gratitude Jar",
      hint: "Draw a note or drop one in.",
      href: "/gratitude-jar",
      img: "/keepsakes/jar.webp",
      meta:
        gratitudeCount
          ? `${gratitudeCount} ${gratitudeCount === 1 ? "note" : "notes"}`
          : null,
    },
  ];

  return (
    <div className="relative min-h-[100dvh] flex flex-col items-center bg-white sanctuary-page-pane transition-none!">
      <Navigation />

      {showInitialLoading ? (
        <main
          id="main-content"
          role="status"
          aria-label="Loading your space"
          className={styles.main}
        >
          <span className="sr-only">Loading your space…</span>
          <div aria-hidden="true" className="motion-safe:animate-pulse space-y-6">
            <div className="h-8 w-1/2 bg-[var(--bg)] rounded-xl" />
            <div className="h-52 bg-[var(--bg)] rounded-2xl" />
            <div className="h-40 bg-[#EEF5FC] rounded-2xl" />
          </div>
        </main>
      ) : accessFailed || !user ? (
        <main id="main-content" className={styles.main}>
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
        <main id="main-content" className={styles.main}>
          <h1>{greeting}{selfName && `, ${selfName}`}</h1>
          <div key={`${user.id}:${activePairId ?? ""}`} className={styles.layout}>
            {isPairedActive && (
              <section aria-label="Partner" className={styles.partner}>
                <div className={styles.row}>
                  <Link
                    href="/profile"
                    data-testid="dashboard-partner-presence"
                    data-presence-state={profilePresence.key}
                    className="flex items-center gap-3 min-h-11 min-w-0"
                  >
                    <span className="relative flex shrink-0">
                      <UserAvatar avatarUrl={partner?.avatar_url} displayName={partnerName}
                        portraitIdentity={partner?.id} size="lg" />
                      <span className="absolute bottom-0 right-0 flex rounded-full ring-2 ring-white">
                        <PresenceDot tone={profilePresence.dotTone} showPulse={profilePresence.showOnlinePulse} />
                      </span>
                    </span>
                    <div className="min-w-0">
                      <h2 className="line-clamp-2">{partner?.display_name?.trim() || "Your partner"}</h2>
                      <p>{presence}</p>
                    </div>
                  </Link>
                  <MorphPopover
                    label="Send hug"
                    icon={<Heart size={16} aria-hidden="true" className="text-[var(--action)]" />}
                    placeholder={`Write a note to ${partnerName}…`}
                    sentLabel="Hug sent"
                    submitLabel="Send"
                    onSubmit={handleSendHugWhisper}
                    align="end"
                  />
                </div>
                <MeanwhileCard
                  userProfile={profile}
                  partnerProfile={partner}
                  onOpenCitySelector={() => setIsCityModalOpen(true)}
                />
              </section>
            )}

            <div className={styles.primary}>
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
              <Link href={isPairedActive ? "/gratitude-jar" : "/onboarding"} className={styles.ritual}>
                <div>
                  <h2>{isPairedActive ? todayPrompt : isPendingInvite ? "Your invite is waiting" : "Invite your partner"}</h2>
                  <p>
                    {isPairedActive
                      ? `Add a note to your jar for ${partnerName}.`
                      : "Share a space for love letters, photo strips and daily notes."}
                  </p>
                  <span className={styles.action}>
                    {isPairedActive ? "Write a jar note" : isPendingInvite ? "Manage invite" : "Pair up"}
                    <ArrowRight size={16} aria-hidden="true" />
                  </span>
                </div>
                <Image src={isPairedActive ? "/keepsakes/jar.webp" : "/keepsakes/wave.webp"}
                  width={210} height={210} alt="" unoptimized loading="eager" />
              </Link>

              <section aria-labelledby="dashboard-date-night-heading">
                <div className={styles.row}>
                  <h2 id="dashboard-date-night-heading">Date night</h2>
                  <Link href="/play" className={styles.textLink} aria-label="See all activities">
                    See all <ArrowRight size={15} aria-hidden="true" />
                  </Link>
                </div>
                <div className={styles.rooms}>
                  <DateRoom object="camera" />
                  <DateRoom object="projector" />
                </div>
                <div className={styles.quick}>
                  <Link href="/play?show=games">
                    <span><Gamepad2 aria-hidden="true" size={21} /></span>
                    <div><h3>Games</h3><p>Quizzes &amp; more</p></div>
                    <ChevronRight aria-hidden="true" size={16} />
                  </Link>
                  <Link href="/focus">
                    <span><Timer aria-hidden="true" size={21} /></span>
                    <div><h3>Focus</h3><p>Study together</p></div>
                    <ChevronRight aria-hidden="true" size={16} />
                  </Link>
                </div>
              </section>

              {isPairedActive && <MixInvitation partner={partnerName} count={mixtapeCount} />}

              <section aria-labelledby="dashboard-keepsakes-heading">
                <div className={styles.row}>
                  <h2 id="dashboard-keepsakes-heading">Keepsakes</h2>
                  <Link href="/moments" className={styles.textLink}>
                    Shared Wall{momentsCount ? ` (${momentsCount})` : ""} <ArrowRight size={15} aria-hidden="true" />
                  </Link>
                </div>
                <ul className={styles.shelf} aria-label="Keepsake rooms">
                  {keepsakeRooms.filter(room => room.href !== "/mixtape" || !isPairedActive).map(room => (
                    <li key={room.href}>
                      <Link href={room.href}>
                        <Image src={room.img} alt="" width={156} height={156} unoptimized />
                        <div>
                          <h3>{room.label}</h3>
                          <p>{room.hint}</p>
                          {room.meta && <small>{room.meta}</small>}
                        </div>
                      </Link>
                    </li>
                  ))}
                </ul>
                {isPairedActive && featuredKeepsake && (
                  <Link href={featuredKeepsake.href} className={styles.item}>
                    <Image src={featuredKeepsake.img} width={48} height={48} alt="" unoptimized />
                    <div>
                      <strong>{featuredKeepsake.title}</strong>
                      <p>{featuredKeepsake.subtitle}</p>
                    </div>
                    <ChevronRight aria-hidden="true" size={16} />
                  </Link>
                )}
              </section>
              <section aria-labelledby="games-heading">
                <div className={styles.row}>
                  <h2 id="games-heading">Play a round</h2>
                  <Link className={styles.textLink} href="/play?show=games" aria-label="See all games">All games <ArrowRight size={15} aria-hidden /></Link>
                </div>
                {[
                  ["/play/love-match", "Love Match", "Would you both pick the same Friday night plans?"],
                  ["/quiz", "Know Me Quiz", "See what you remember about each other."],
                  ["/vibe-judge", "Between the Lines", "Choose a topic and argue opposite sides."],
                ].map(([href, label, detail]) => (
                  <Link key={href} className={styles.game} href={href}>
                    <div><h3>{label}</h3><p>{detail}</p></div>
                    <ChevronRight size={17} aria-hidden />
                  </Link>
                ))}
              </section>
            </div>

            <aside aria-label="Sanctuary highlights" className={styles.rail}>
              {isPairedActive && (
                <>
                  <section aria-label="Your journey">
                    <div className={styles.row}>
                      <div>
                        <h2>{daysTogether.toLocaleString("en-US")} {daysTogether === 1 ? "day" : "days"} together</h2>
                        <p>{milestone.next.label.toLowerCase()} in {milestone.daysToGo} {milestone.daysToGo === 1 ? "day" : "days"}</p>
                      </div>
                      <Image src="/keepsakes/hug.webp" width={100} height={100} alt="" unoptimized />
                    </div>
                    {anniversaryNotSet || !nextAnniversary ? (
                      <Link href="/settings" className={styles.textLink}>Set your anniversary date</Link>
                    ) : (
                      <Link href="/calendar" className={styles.anniversary}>
                        <CalendarHeart aria-hidden="true" size={18} />
                        Anniversary
                        <strong title={`${nextAnniversary.daysUntil} days away`}>
                          {nextAnniversary.daysUntil === 0 ? "Today" : nextAnniversary.dateFormatted}
                        </strong>
                      </Link>
                    )}
                  </section>

                  {summary.status !== "error" && (
                    <section aria-labelledby="dashboard-activity-heading">
                      <h2 id="dashboard-activity-heading">Recent activity</h2>
                      {summaryLoading ? (
                        <p role="status">Loading activity…</p>
                      ) : recentActivities.length ? (
                        <ul>
                          {recentActivities.map(item => (
                            <li key={item.key}>
                              <Link href={item.href} className={styles.item}>
                                <Image src={`/keepsakes/${item.art}.webp`} alt="" width={44} height={44} unoptimized />
                                <div>
                                  <strong>{item.text}</strong>
                                  <p>{formatActivityDate(item.timestamp, mountNow)}</p>
                                </div>
                                <ChevronRight aria-hidden="true" size={16} />
                              </Link>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <div>
                          <p>Your letters, notes and shared memories will appear here.</p>
                          <Link href="/love-letter" className={styles.textLink}>Write a letter</Link>
                        </div>
                      )}
                    </section>
                  )}
                  <MemoryResurfacingCard pairId={pair?.id} />
                  <PushOptInBanner />
                </>
              )}
              {!isPlus ? (
                <button type="button" className={styles.plus} onClick={() => setIsPaywallOpen(true)}>
                  <Heart aria-hidden="true" size={17} /> Explore Pairfect Plus
                  <ChevronRight aria-hidden="true" size={16} />
                </button>
              ) : isTrial ? (
                <div className="rounded-2xl bg-[#FFE8F0] px-4 py-2 flex flex-wrap items-center justify-between gap-x-2 text-[13px]">
                  <span>Plus trial{daysRemaining != null && ` · ${daysRemaining} ${daysRemaining === 1 ? "day" : "days"} left`}</span>
                  <Link href="/checkout?plan=plus-quarterly" className="min-h-11 inline-flex items-center font-bold text-[#B42555] hover:underline">
                    Keep Plus <ArrowRight aria-hidden="true" size={15} />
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
