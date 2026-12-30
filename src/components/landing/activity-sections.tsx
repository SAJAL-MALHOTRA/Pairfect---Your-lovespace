"use client";

import { CuteCursor } from "./cute-cursor";
import React, { useState, useRef } from "react";
import Link from "next/link";
import { PikaIcon } from "@pikaicons/react";
import {
  ArrowLeftDuoStrokeIcon,
  ArrowRightDuoStrokeIcon,
  CameraDuoStrokeIcon,
  CheckTickCircleDuoStrokeIcon,
  PauseCircleDuoStrokeIcon,
  PlayCircleDuoStrokeIcon,
} from "@pikaicons/core-free";
import {
  MotionConfig, useInView,
} from "framer-motion";

import {
  CoupleBeansBoothPose,
  type BoothBeanPose,
  DailySanctuaryPreview,
  FuturisticVibeJudgePreview,
  GratitudeJarPreview,
  IqDuelPreview,
  LoveLetterTransitionPreview,
  PhotoboothStripPreview,
  RealBouquetPreview,
  RealMixtapePreview,
} from "@/components/landing/activity-previews";

const LOVE_MATCH_DEMO_ROUNDS = [
  {
    round: "ROUND 1 OF 3",
    question: "What's something small of yours they wish they had with them?",
    realAnswer: "your grey hoodie",
    partnerGuess: "my grey hoodie (they stole it anyway)",
    points: "1 point of 1 so far",
  },
  {
    round: "ROUND 2 OF 3",
    question: "Who falls asleep first during late-night movie calls?",
    realAnswer: "me, before the opening credits end",
    partnerGuess: "definitely you within 10 minutes",
    points: "2 points of 2 so far",
  },
  {
    round: "ROUND 3 OF 3",
    question: "First thing you want to do next time you meet?",
    realAnswer: "midnight iced coffee & a long drive",
    partnerGuess: "late-night coffee run together",
    points: "3 of 3 synced!",
  },
];

function LoveMatchCardScreen() {
  const [roundIdx, setRoundIdx] = useState(0);
  const [reaction, setReaction] = useState<{ emoji: string; count: number } | null>(null);
  const current = LOVE_MATCH_DEMO_ROUNDS[roundIdx];

  return (
    <div className="h-full flex flex-col justify-between pt-8 pb-4 px-3.5 bg-gradient-to-b from-[#FFF4F8] via-[#FFFCFD] to-[#F3F7FF] text-[#1F1619] font-sans text-xs select-none relative overflow-hidden">
      {/* Subtle dual-corner ambient glow */}
      <div
        aria-hidden
        className="absolute -top-10 -left-10 w-32 h-32 rounded-full bg-[#FF6B9D]/14 blur-2xl pointer-events-none"
      />
      <div
        aria-hidden
        className="absolute -bottom-10 -right-10 w-32 h-32 rounded-full bg-[#4F86F7]/14 blur-2xl pointer-events-none"
      />

      {/* Top Couple Score Bar with Real Mini Avatars */}
      <div className="relative z-10 flex items-center justify-between text-[9.5px] font-mono pb-2 border-b border-[#F4CEDB]">
        <span className="pl-1 pr-2 py-0.5 rounded-full bg-white/95 border border-[#F3C5D5] text-[#C93460] font-bold flex items-center gap-1.5 shadow-2xs">
          <span className="w-4 h-4 rounded-full bg-[#FDA4AF] border border-[#1C1917] flex items-center justify-center shrink-0"><svg viewBox="0 0 16 16" className="w-3 h-3"><circle cx="5.5" cy="7.5" r="1.2" fill="#1C1917"/><circle cx="10.5" cy="7.5" r="1.2" fill="#1C1917"/><path d="M6.5 10 Q8 11.6 9.5 10" stroke="#1C1917" strokeWidth="1.2" strokeLinecap="round" fill="none"/></svg></span>
          <span>You</span>
          <span className="w-3.5 h-3.5 rounded-full bg-[#BC2453] text-white flex items-center justify-center text-[8px] font-black tabular-nums">
            {roundIdx + 1}
          </span>
        </span>
        <span className="px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200/80 text-amber-800 text-[8px] font-bold tabular-nums">
          {roundIdx + 1}/3
        </span>
        <span className="pl-2 pr-1 py-0.5 rounded-full bg-white/95 border border-sky-200 text-sky-700 font-bold flex items-center gap-1.5 shadow-2xs">
          <span className="w-3.5 h-3.5 rounded-full bg-[#4F86F7] text-white flex items-center justify-center text-[8px] font-black tabular-nums">
            {roundIdx + 1}
          </span>
          <span>Partner</span>
          <span className="w-4 h-4 rounded-full bg-[#DDD6FE] border border-[#1C1917] flex items-center justify-center shrink-0"><svg viewBox="0 0 16 16" className="w-3 h-3"><path d="M4.2 7.8 Q5.5 6.3 6.8 7.8" stroke="#1C1917" strokeWidth="1.2" strokeLinecap="round" fill="none"/><path d="M9.2 7.8 Q10.5 6.3 11.8 7.8" stroke="#1C1917" strokeWidth="1.2" strokeLinecap="round" fill="none"/><path d="M6.5 10 Q8 11.6 9.5 10" stroke="#1C1917" strokeWidth="1.2" strokeLinecap="round" fill="none"/></svg></span>
        </span>
      </div>

      {/* Main Prompt + Layered Answer Cards */}
      <div className="relative z-10 my-auto space-y-2.5 text-center">
        <div className="rounded-2xl bg-white/92 border border-[#F3C8D7] px-3 py-2.5 shadow-[0_8px_20px_-12px_rgba(232,82,125,0.22)] space-y-1.5">
          <p className="text-[8px] font-mono font-bold text-[#946C78] uppercase tracking-[0.16em]">
            {current.round}
          </p>
          <p className="font-heading font-bold text-[12px] text-[#1F1619] leading-snug">
            {current.question}
          </p>
          <div className="pt-0.5">
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-600 text-white font-mono text-[9px] font-bold shadow-xs">
              <PikaIcon icon={CheckTickCircleDuoStrokeIcon} size={11} />
              Matched!
            </span>
          </div>
        </div>

        {/* Answer Cards */}
        <div className="space-y-2 text-left">
          <div className="p-2.5 rounded-xl border border-[#F2A8BF] bg-gradient-to-r from-white to-[#FFF3F7] shadow-[0_6px_14px_-8px_rgba(232,82,125,0.28)] relative">
            <span className="text-[7.5px] font-mono font-bold text-[#9C6978] uppercase tracking-wider block">
              THEIR REAL ANSWER
            </span>
            <p className="font-heading font-bold text-[12px] text-[#1F1619] mt-0.5">
              {current.realAnswer}
            </p>
            <CuteCursor name="You" color="pink" className="absolute -bottom-2.5 left-5 z-10" />
          </div>

          <div className="p-2.5 rounded-xl border border-sky-300/90 bg-gradient-to-r from-white to-[#EEF5FF] shadow-[0_6px_14px_-8px_rgba(79,134,247,0.25)] relative">
            <span className="text-[7.5px] font-mono font-bold text-sky-700/80 uppercase tracking-wider block">
              PARTNER&apos;S GUESS
            </span>
            <p className="font-sans font-medium text-[11.5px] text-stone-800 mt-0.5 leading-snug">
              {current.partnerGuess}
            </p>
            <CuteCursor name="Partner" color="blue" className="absolute -bottom-2.5 right-5 z-10" />
          </div>
        </div>

        <div className="pt-1 flex items-center justify-between text-[8.5px] font-mono text-[#736065] px-0.5">
          <span className="font-semibold">
            {reaction ? `${reaction.emoji} ×${reaction.count} reacted` : `♥ ${current.points}`}
          </span>
          <button
            type="button"
            onClick={() => setRoundIdx((prev) => (prev + 1) % LOVE_MATCH_DEMO_ROUNDS.length)}
            className="px-2.5 py-1 rounded-lg bg-[#1F1619] text-white font-mono font-bold text-[8.5px] shadow-xs hover:bg-stone-800 active:scale-95 transition-transform cursor-pointer"
          >
            Next Round →
          </button>
        </div>
      </div>

      {/* Sleek Frosted Reaction Pill Dock */}
      <div className="relative z-10 px-2 py-1 rounded-full bg-white/90 border border-[#F2CAD8] shadow-2xs flex items-center justify-between">
        {["\u{1F602}", "\u{1F60D}", "\u{1F97A}", "\u{1F621}", "\u{1F62D}", "\u{1F525}"].map((emoji) => (
          <button
            key={emoji}
            type="button"
            aria-label={`React ${emoji}`}
            onClick={() =>
              setReaction((prev) =>
                prev && prev.emoji === emoji
                  ? { emoji, count: prev.count + 1 }
                  : { emoji, count: 1 }
              )
            }
            className="w-7 h-7 rounded-full hover:bg-[#FFF0F4] hover:scale-115 active:scale-95 transition-all cursor-pointer flex items-center justify-center text-sm"
          >
            {emoji}
          </button>
        ))}
      </div>
    </div>
  );
}

interface ActivityCardData {
  id: string;
  href: string;
  badge?: string;
  badgeColor?: string;
  title: string;
  description: string;
  darkScreen?: boolean;
  screenContent: React.ReactNode;
}

// Keep links and headings available to crawlers and assistive technology.
// Load each interactive preview once when the visitor approaches it.
function ActivityPreview({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const visible = useInView(ref, { once: true, margin: "160px" });
  return <div ref={ref} className="h-full w-full">{visible && children}</div>;
}

export function ActivitiesCarousel() {
  const scrollRef = useRef<HTMLDivElement>(null);

  const scrollLeft = () => {
    if (scrollRef.current) {
      scrollRef.current.scrollBy({ left: -340, behavior: "smooth" });
    }
  };

  const scrollRight = () => {
    if (scrollRef.current) {
      scrollRef.current.scrollBy({ left: 340, behavior: "smooth" });
    }
  };

  const activities: ActivityCardData[] = [
    // 1. How Well Do You Know Me? (Love Match)
    {
      id: "love-match",
      href: "/play/love-match",
      badge: "HOW WELL DO YOU KNOW ME?",
      badgeColor: "bg-pink-100 text-pink-700 border-pink-200",
      title: "How Well Do You Know Me?",
      description: "Answer intimate couple prompts simultaneously. Compare your real thoughts with your partner's guess and celebrate every match.",
      screenContent: <LoveMatchCardScreen />,
    },

    // 2. Virtual Studio Photobooth (Actual 35mm Strip Preview)
    {
      id: "virtual-photobooth",
      href: "/photo-booth",
      badge: "SYNCHRONIZED PHOTOBOOTH",
      badgeColor: "bg-rose-100 text-rose-700 border-rose-200",
      title: "Virtual Studio Photobooth",
      description: "Take three photos with one camera or capture a shared strip from two devices.",
      screenContent: <PhotoboothStripPreview />,
    },

    // 3. IQ Duel (Matches real /iq-duel UI)
    {
      id: "iq-duel",
      href: "/iq-duel",
      badge: "LIVE QUIZ DUEL",
      badgeColor: "bg-rose-100 text-rose-800 border-rose-200",
      title: "IQ Duel",
      description: "Battle in real-time pattern and logic sprints. Lock answers against the countdown ring and reveal your live IQ estimate.",
      screenContent: <IqDuelPreview />,
    },

    // 4. Botanical Floral Studio (public card maker)
    {
      id: "botanical-studio",
      href: "/tools/bouquet",
      badge: "BOTANICAL FLORAL STUDIO",
      badgeColor: "bg-emerald-100 text-emerald-800 border-emerald-200",
      title: "Botanical Floral Studio",
      description: "Pick their favorite flowers and write a note on a bouquet card to send or keep.",
      screenContent: <RealBouquetPreview />,
    },

    // 5. Wax-Sealed Love Letters (Actual Ribbon Heirloom + Wax Envelope)
    {
      id: "love-letters",
      href: "/love-letter",
      badge: "TIMELESS ROMANCE",
      badgeColor: "bg-amber-100 text-amber-800 border-amber-200",
      title: "Wax-Sealed Love Letters",
      description: "Seal handmade cotton stationery with a real crimson rose wax seal. Switch themes or break the seal to unfold the letter inside.",
      screenContent: <LoveLetterTransitionPreview />,
    },

    // 6. Mixtape Studio & Cassette Player (Actual Photorealistic CassetteShell + J-Card)
    {
      id: "spotify-mixtape",
      href: "/mixtape",
      badge: "ANALOG MIXTAPE",
      badgeColor: "bg-emerald-100 text-emerald-800 border-emerald-200",
      title: "Mixtape Studio",
      description: "Customize patterned Type-I cassette shells with spinning spools, handwritten Side-A J-cards, and shared playlists.",
      screenContent: <RealMixtapePreview />,
    },

    // 7. Between the Lines (Futuristic AI Vibe Judge Arbiter)
    {
      id: "between-the-lines",
      href: "/vibe-judge",
      badge: "AI ARBITER",
      badgeColor: "bg-stone-900 text-rose-200 border-stone-700",
      title: "Between the Lines",
      description: "Lock both sides privately before our AI Vibe Judge weighs the case and issues an impartial verdict and peace decree.",
      darkScreen: true,
      screenContent: <FuturisticVibeJudgePreview />,
    },

    // 8. Gratitude Jar (Real Glass Apothecary Jar + Folded Slips)
    {
      id: "gratitude-jar",
      href: "/gratitude-jar",
      badge: "DAILY RITUAL",
      badgeColor: "bg-amber-100 text-amber-800 border-amber-200",
      title: "Gratitude Jar",
      description: "Fold daily gratitude slips into your shared glass jar and draw a random memory whenever you need warmth.",
      screenContent: <GratitudeJarPreview />,
    },

    // 9. Daily Mood Sanctuary & Distance Compass
    {
      id: "daily-sanctuary",
      href: "/checkin",
      badge: "DISTANCE COMPASS",
      badgeColor: "bg-sky-100 text-sky-800 border-sky-200",
      title: "Daily Mood Sanctuary",
      description: "Track each other's live local weather, timezones, and emotional battery across any distance.",
      screenContent: <DailySanctuaryPreview />,
    },
  ];

  return (
    <section className="w-full min-w-0 py-20 px-4 sm:px-6 max-w-[1360px] mx-auto space-y-10 relative">
      {/* Section Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 relative z-10">
        <div className="space-y-3 max-w-2xl">
          <h2 className="text-3xl sm:text-5xl font-heading font-bold text-stone-900 tracking-[-0.03em]">
            Pick tonight&apos;s{" "}
            <span className="text-[#E8527D]">
              activity.
            </span>
          </h2>
          <p className="text-sm sm:text-base font-sans text-stone-600 leading-relaxed">
            Try a preview, then open the activity. Link with your partner to use your shared space.
          </p>
        </div>

        {/* Circular Arrow Navigation (Pikaicons) */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={scrollLeft}
            className="w-11 h-11 rounded-full border border-stone-300 bg-white hover:bg-stone-100 active:scale-[0.95] flex items-center justify-center text-stone-800 shadow-xs transition-all cursor-pointer"
            aria-label="Previous activity"
          >
            <PikaIcon icon={ArrowLeftDuoStrokeIcon} size={18} />
          </button>
          <button
            type="button"
            onClick={scrollRight}
            className="w-11 h-11 rounded-full border border-stone-300 bg-white hover:bg-stone-100 active:scale-[0.95] flex items-center justify-center text-stone-800 shadow-xs transition-all cursor-pointer"
            aria-label="Next activity"
          >
            <PikaIcon icon={ArrowRightDuoStrokeIcon} size={18} />
          </button>
        </div>
      </div>

      {/* Horizontal Scrollable Smartphone Showcase Track */}
      <div
        ref={scrollRef}
        className="flex items-start gap-6 overflow-x-auto pb-8 pt-2 scrollbar-none snap-x snap-mandatory relative z-10"
        style={{ scrollbarWidth: "none" }}
      >
        {activities.map((act) => (
          <div
            key={act.id}
            className="snap-start shrink-0 w-[274px] sm:w-[292px] flex flex-col space-y-3 group"
          >
            {/* Precision Titanium-Obsidian Smartphone Chassis */}
            <div className="w-full h-[504px] sm:h-[522px] rounded-[46px] p-[9px] bg-gradient-to-b from-[#332E31] via-[#191618] to-[#0E0C0D] shadow-[0_26px_52px_-18px_rgba(28,16,24,0.34),0_8px_18px_-8px_rgba(28,16,24,0.18),inset_0_1px_1px_rgba(255,255,255,0.24),inset_0_-1px_1px_rgba(255,255,255,0.08)] ring-1 ring-black/60 relative transition-transform duration-300 group-hover:-translate-y-2">
              {/* Subtle metallic side buttons */}
              <span aria-hidden className="absolute -left-[2.5px] top-[92px] w-[2.5px] h-6 rounded-l-sm bg-[#3A3438]" />
              <span aria-hidden className="absolute -left-[2.5px] top-[128px] w-[2.5px] h-10 rounded-l-sm bg-[#3A3438]" />
              <span aria-hidden className="absolute -right-[2.5px] top-[116px] w-[2.5px] h-12 rounded-r-sm bg-[#3A3438]" />

              {/* Full-Bleed Screen Viewport */}
              <div
                className={`w-full h-full rounded-[37px] overflow-hidden relative z-10 ${
                  act.darkScreen ? "bg-[#09070F]" : "bg-[#FFFDFC]"
                }`}
              >
                {/* Authentic iOS Status Bar + Dynamic Island */}
                <div
                  aria-hidden
                  className={`absolute top-0 inset-x-0 h-[28px] px-5 flex items-center justify-between z-30 pointer-events-none ${
                    act.darkScreen ? "text-white/90" : "text-[#1F1619]/85"
                  }`}
                >
                  <span className="font-sans text-[9.5px] font-bold tracking-tight tabular-nums">
                    9:41
                  </span>
                  <div className="w-[64px] h-[16px] bg-[#09080A] rounded-full flex items-center justify-end pr-2 shadow-inner ring-1 ring-white/5">
                    <span className="w-2 h-2 rounded-full bg-[#192030] ring-1 ring-white/15" />
                  </div>
                  <div className="flex items-center gap-1">
                    <span className="flex items-end gap-[1.5px] h-2">
                      <span className="w-[2px] h-[3px] rounded-full bg-current opacity-85" />
                      <span className="w-[2px] h-[5px] rounded-full bg-current opacity-85" />
                      <span className="w-[2px] h-[7px] rounded-full bg-current opacity-85" />
                      <span className="w-[2px] h-[8px] rounded-full bg-current" />
                    </span>
                    <span className="w-[15px] h-[8px] rounded-[2.5px] border border-current/70 p-[1px] flex items-center">
                      <span className="w-full h-full rounded-[1px] bg-current" />
                    </span>
                  </div>
                </div>

                <ActivityPreview><MotionConfig reducedMotion="user">{act.screenContent}</MotionConfig></ActivityPreview>

                {/* Subtle iOS Home Indicator */}
                <div
                  aria-hidden
                  className={`absolute bottom-1.5 left-1/2 -translate-x-1/2 w-[88px] h-[3.5px] rounded-full z-30 pointer-events-none ${
                    act.darkScreen ? "bg-white/35" : "bg-[#1F1619]/22"
                  }`}
                />
              </div>
            </div>

            {/* Activity Meta Information */}
            <div className="px-2 space-y-1.5 pt-0.5">
              <h3 className="font-heading font-bold text-lg tracking-[-0.02em] text-stone-900 group-hover:text-rose-600 transition-colors">
                {act.title}
              </h3>
              <p className="text-xs font-sans text-stone-600 leading-relaxed">
                {act.description}
              </p>
              <Link prefetch={false} href={act.href} className="inline-flex min-h-9 items-center gap-1.5 text-sm font-semibold text-rose-800 underline-offset-4 hover:underline" aria-label={`Open activity · ${act.title}`}>
                Open activity <PikaIcon icon={ArrowRightDuoStrokeIcon} size={14} />
              </Link>
            </div>
          </div>
        ))}
      </div>

      {/* Bottom CTA to Browse All */}
      <div className="pt-2 relative z-10">
        <Link prefetch={false}
          href="/play"
          className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl border-2 border-stone-900 bg-white hover:bg-stone-900 hover:text-white text-stone-900 font-mono text-xs sm:text-sm font-bold uppercase tracking-wider transition-all shadow-xs cursor-pointer"
        >
          <span>Browse all activities ▷</span>
        </Link>
      </div>
    </section>
  );
}

/* ════════════════════════════════════════════════════════════════════════
   4. FRESH OUT OF THE BOOTH CLOTHESLINE SECTION
   ════════════════════════════════════════════════════════════════════════ */
/* Realistic SVG Clothespin Clip Component */
function ClothespinClip({ color = "#F59E0B" }: { color?: string }) {
  return (
    <svg width="22" height="34" viewBox="0 0 22 34" fill="none" className="drop-shadow-md z-20 -mb-2 select-none pointer-events-none">
      {/* Upper Pinch Handles */}
      <rect x="5.5" y="0.5" width="4" height="11" rx="1.5" fill={color} stroke="#78350F" strokeWidth="0.8" />
      <rect x="12.5" y="0.5" width="4" height="11" rx="1.5" fill={color} stroke="#78350F" strokeWidth="0.8" />
      {/* Spring wire coil */}
      <circle cx="11" cy="11.5" r="3.2" fill="#E2E8F0" stroke="#475569" strokeWidth="1" />
      <circle cx="11" cy="11.5" r="1.5" fill="#94A3B8" />
      {/* Lower clamping jaws gripping wire and strip */}
      <path d="M 5.5 12 L 6 32 C 6 33, 9 33, 9.5 32 L 10 12 Z" fill={color} stroke="#78350F" strokeWidth="0.8" />
      <path d="M 12 12 L 12.5 32 C 13 33, 16 33, 16.5 32 L 16.5 12 Z" fill={color} stroke="#78350F" strokeWidth="0.8" />
      {/* Center jaw shadow gap */}
      <rect x="9.5" y="15" width="3" height="16" fill="#000000" opacity="0.18" />
    </svg>
  );
}

export function FreshOutOfTheBoothClothesline() {
  const [isPlaying, setIsPlaying] = useState(true);
  const mobileRailRef = useRef<HTMLDivElement>(null);

  const baseAngles = [-2.8, 2.2, -1.7, 2.9, -2.2, 1.9];
  const clipColors = ["#F43F5E", "#38BDF8", "#F59E0B", "#FB7185", "#10B981", "#64748B"];

  const scrollMobileRail = (dir: -1 | 1) => {
    if (!mobileRailRef.current) return;
    mobileRailRef.current.scrollBy({ left: dir * 188, behavior: "smooth" });
  };

  const strips = [
    {
      id: "ticket",
      label: "Boarding Ticket 3-cut strip",
      content: (
        <div className="w-[152px] sm:w-44 bg-[#FFFDF8] border border-stone-300 p-2 sm:p-2.5 rounded-sm shadow-md text-stone-900 font-mono text-[8.5px] sm:text-[9px] space-y-1.5">
          <div className="border-b border-stone-300 pb-1 flex items-center justify-between">
            <span className="font-bold tracking-wider">BOARDING</span>
            <span className="text-rose-700 font-bold">FOR TWO</span>
          </div>
          {(["snuggle", "wave", "wink"] as BoothBeanPose[]).map((pose) => (
            <div key={pose} className="relative h-[68px] sm:h-[78px] rounded-[3px] overflow-hidden ring-1 ring-black/5">
              <CoupleBeansBoothPose pose={pose} />
            </div>
          ))}
          <div className="pt-1 border-t border-dashed border-stone-400 flex items-center justify-between text-[8px] text-stone-500">
            <span>YOU + ME</span>
            <span className="font-bold text-stone-900">01 / 01</span>
          </div>
        </div>
      ),
    },
    {
      id: "blue-gingham",
      label: "Sky Club 3-cut strip",
      content: (
        <div className="w-[152px] sm:w-44 bg-[#E4F3FE] border-2 border-sky-300 p-2 rounded-sm shadow-md space-y-1.5">
          {(["wave", "cheers", "snuggle"] as BoothBeanPose[]).map((pose) => (
            <div key={pose} className="relative h-[68px] sm:h-[78px] rounded-[3px] overflow-hidden border border-sky-200/80">
              <CoupleBeansBoothPose pose={pose} />
            </div>
          ))}
          <div className="pt-1 text-center font-mono text-[8.5px] sm:text-[9px] text-sky-800 font-bold">
            Pairfect Club · 2026
          </div>
        </div>
      ),
    },
    {
      id: "yellow-polka",
      label: "Sunshine Daze 3-cut strip",
      content: (
        <div className="w-[152px] sm:w-44 bg-[#FEF3C7] border-2 border-amber-300 p-2 rounded-sm shadow-md space-y-1.5">
          {(["wink", "snuggle", "cheers"] as BoothBeanPose[]).map((pose) => (
            <div key={pose} className="relative h-[68px] sm:h-[78px] rounded-[3px] overflow-hidden border border-amber-200">
              <CoupleBeansBoothPose pose={pose} />
            </div>
          ))}
          <div className="pt-1 text-center font-mono text-[8.5px] sm:text-[9px] text-amber-800 font-bold">
            Sunshine Daze
          </div>
        </div>
      ),
    },
    {
      id: "red-tweed",
      label: "Sweetheart Rose 3-cut strip",
      content: (
        <div className="w-[152px] sm:w-44 bg-[#FFE4EC] border-2 border-rose-300 p-2 rounded-sm shadow-md space-y-1.5">
          {(["snuggle", "wink", "wave"] as BoothBeanPose[]).map((pose) => (
            <div key={pose} className="relative h-[68px] sm:h-[78px] rounded-[3px] overflow-hidden border border-rose-200">
              <CoupleBeansBoothPose pose={pose} />
            </div>
          ))}
          <div className="pt-1 text-center font-mono text-[8.5px] sm:text-[9px] text-rose-800 font-bold">
            PAIRFECT · SWEETHEART
          </div>
        </div>
      ),
    },
    {
      id: "sage-green",
      label: "Matcha Afternoon 3-cut strip",
      content: (
        <div className="w-[152px] sm:w-44 bg-[#DCFCE7] border-2 border-emerald-300 p-2 rounded-sm shadow-md space-y-1.5">
          {(["cheers", "wave", "wink"] as BoothBeanPose[]).map((pose) => (
            <div key={pose} className="relative h-[68px] sm:h-[78px] rounded-[3px] overflow-hidden border border-emerald-200">
              <CoupleBeansBoothPose pose={pose} />
            </div>
          ))}
          <div className="pt-1 text-center font-mono text-[8.5px] sm:text-[9px] text-emerald-800 font-bold">
            Matcha Afternoon
          </div>
        </div>
      ),
    },
    {
      id: "minimalist",
      label: "Monochrome 35mm strip",
      content: (
        <div className="w-[152px] sm:w-44 bg-stone-900 border-2 border-stone-800 p-2 rounded-sm shadow-md text-white space-y-1.5">
          {(["snuggle", "wave", "wink"] as BoothBeanPose[]).map((pose) => (
            <div key={pose} className="relative h-[68px] sm:h-[78px] rounded-[3px] overflow-hidden grayscale contrast-125">
              <CoupleBeansBoothPose pose={pose} />
            </div>
          ))}
          <div className="pt-1 text-center font-mono text-[8.5px] sm:text-[9px] text-stone-600 font-bold uppercase tracking-widest">
            pairfect.site
          </div>
        </div>
      ),
    },
  ];

  const renderHangingStrip = (
    strip: (typeof strips)[number],
    idx: number,
    isMobile: boolean
  ) => {
    const angle = baseAngles[idx % baseAngles.length];
    const clipColor = clipColors[idx % clipColors.length];

    return (
      <Link prefetch={false}
        key={`${isMobile ? "mob" : "desk"}-${strip.id}-${idx}`}
        href="/photo-booth"
        title={`Open photobooth · ${strip.label}`}
        className={`relative flex flex-col items-center shrink-0 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E8527D] rounded-lg ${
          isMobile ? "snap-start" : ""
        }`}
      >
        {/* SVG Clothespin gripping directly onto the twine wire */}
        <ClothespinClip color={clipColor} />

        <div
          style={{ transformOrigin: "top center", rotate: `${isMobile ? angle * 0.6 : angle}deg` }}
          className="relative z-10 drop-shadow-[0_12px_22px_rgba(36,20,30,0.16)] motion-safe:transition-transform motion-safe:group-hover:-translate-y-1"
        >
          {strip.content}
        </div>
      </Link>
    );
  };

  return (
    <section className="w-full py-14 sm:py-16 bg-gradient-to-b from-[#FFF7F9] via-[#FFFFFF] to-[#F9FAFB] border-y border-stone-200/80 relative overflow-hidden select-none">
      {/* Header Container */}
      <div className="max-w-[1360px] mx-auto px-4 sm:px-6 flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10 sm:mb-12 relative z-10">
        <div className="space-y-3 max-w-xl">
          <h2 className="text-3xl sm:text-5xl font-heading font-bold text-stone-900 tracking-[-0.03em] leading-tight">
            Capture your moments in{" "}
            <span className="text-[#E8527D]">
              keepsake filmstrips
            </span>
            .
          </h2>
          <p className="text-sm sm:text-base font-sans text-stone-600">
            Authentic studio frames designed for two screens. Tap any strip to step into the photobooth together.
          </p>
        </div>

        {/* Responsive Actions */}
        <div className="flex items-center gap-3 shrink-0">
          <div className="flex items-center gap-2">
            <Link prefetch={false}
              href="/photo-booth"
              className="px-4 sm:px-5 py-2.5 sm:py-3 rounded-xl bg-[#BC2453] hover:bg-[#A11E47] active:scale-[0.97] text-white font-heading text-xs sm:text-sm font-bold shadow-md transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <PikaIcon icon={CameraDuoStrokeIcon} size={14} />
              <span>Open photobooth</span>
            </Link>

            {/* Desktop Play/Pause (freezes marquee in place) */}
            <button
              type="button"
              onClick={() => setIsPlaying((p) => !p)}
              className="hidden md:flex w-10 h-10 rounded-full border border-stone-300 bg-white hover:bg-stone-100 active:scale-95 items-center justify-center text-stone-700 shadow-2xs transition-all cursor-pointer"
              aria-label={isPlaying ? "Pause clothesline motion" : "Play clothesline motion"}
            >
              <PikaIcon
                icon={isPlaying ? PauseCircleDuoStrokeIcon : PlayCircleDuoStrokeIcon}
                size={18}
              />
            </button>

            {/* Mobile Thumb Controls for Swipeable Clothesline */}
            <div className="flex md:hidden items-center gap-1.5 ml-auto">
              <button
                type="button"
                onClick={() => scrollMobileRail(-1)}
                className="w-11 h-11 rounded-full border border-stone-300 bg-white active:scale-95 flex items-center justify-center text-stone-700 shadow-2xs"
                aria-label="Previous photostrip"
              >
                <PikaIcon icon={ArrowLeftDuoStrokeIcon} size={16} />
              </button>
              <button
                type="button"
                onClick={() => scrollMobileRail(1)}
                className="w-11 h-11 rounded-full border border-stone-300 bg-white active:scale-95 flex items-center justify-center text-stone-700 shadow-2xs"
                aria-label="Next photostrip"
              >
                <PikaIcon icon={ArrowRightDuoStrokeIcon} size={16} />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* The Clothesline Wire and Hanging Strips Container */}
      <div className="relative w-full pt-2 pb-10 sm:pb-12 z-10">
        {/* Continuous Full-Bleed Braided Twine Cord + Properly Aligned Brass Wall Eyelets */}
        <div className="pointer-events-none absolute inset-x-0 top-[14px] z-10">
          <div className="relative w-full px-3 sm:px-6 flex items-center">
            <div className="w-3.5 h-3.5 rounded-full border-2 border-amber-700 bg-amber-200 shadow-xs flex items-center justify-center shrink-0 z-20">
              <div className="w-1 h-1 rounded-full bg-stone-800" />
            </div>
            <div className="flex-1 h-[3px] -mx-1 bg-gradient-to-r from-stone-400 via-stone-300 to-stone-400 shadow-[0_2px_4px_rgba(0,0,0,0.16)] relative">
              <div className="absolute inset-0 bg-[repeating-linear-gradient(45deg,#A8A29E,#A8A29E_3px,#D6D3D1_3px,#D6D3D1_6px)] opacity-70" />
            </div>
            <div className="w-3.5 h-3.5 rounded-full border-2 border-amber-700 bg-amber-200 shadow-xs flex items-center justify-center shrink-0 z-20">
              <div className="w-1 h-1 rounded-full bg-stone-800" />
            </div>
          </div>
        </div>

        {/* Mobile (< md): Native Touch-Swipeable Horizontal Rail (zero clipping, 1:1 finger tracking) */}
        <div
          ref={mobileRailRef}
          className="flex md:hidden items-start gap-5 overflow-x-auto snap-x snap-mandatory touch-pan-x no-scrollbar px-5 pt-0.5 pb-4"
        >
          {strips.map((strip, idx) => renderHangingStrip(strip, idx, true))}
        </div>
        <p className="md:hidden text-center font-mono text-[10px] text-stone-500 mt-1">
          Swipe strips left or right · tap any strip to open booth
        </p>

        {/* Desktop (md+): Seamless GPU-Composited Infinite Marquee (pauses in place on hover or button) */}
        <div className="hidden md:block w-full overflow-hidden pt-0.5 pb-4">
          <div
            className="flex items-start gap-10 pl-10 animate-clothesline-marquee"
            style={{
              width: "max-content",
              animationPlayState: isPlaying ? "running" : "paused",
            }}
          >
            {strips.concat(strips).map((strip, idx) =>
              renderHangingStrip(strip, idx, false)
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
