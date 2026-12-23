"use client";

import React, { useState } from "react";
import Link from "next/link";
import Navigation from "@/components/navigation";
import { useAuth } from "@/components/providers/auth-provider";
import {
  Camera, HelpCircle, Heart, Brain,
  Scale, Flower2, Gift, Mail, Timer, Music, BookOpen,
  Sparkles, Disc, Radio, Clock, UserCheck, Users, Film
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { PikaIcon } from "@pikaicons/react";
import {
  Ai01DuoStrokeIcon,
  ArrowRightDuoStrokeIcon,
  CameraDuoStrokeIcon,
  EnvelopeDuoStrokeIcon,
  HeartDuoStrokeIcon,
  SparkleAi01DuoStrokeIcon,
  SunDuoStrokeIcon,
} from "@pikaicons/core-free";
import { CoupleBeansMascot } from "@/components/couple-mascot";
import { formatDisplayName } from "@/lib/utils";

type MoodCategory = "all" | "quick" | "romantic" | "debate" | "coop";

interface RealExperienceItem {
  id: string;
  title: string;
  badge?: string;
  badgeType?: "new" | "ai" | "free" | "coop" | "ritual";
  desc: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  iconBg: string;
  iconColor: string;
  accentBorder: string;
  moods: MoodCategory[];
  timeEstimate: string;
  soloPlayable: boolean;
}

const REAL_EXPERIENCES: RealExperienceItem[] = [
  {
    id: "love-match",
    title: "Love Match",
    desc: "Choose your answers separately, then reveal them together and see which ones match.",
    href: "/play/love-match",
    icon: Heart,
    iconBg: "bg-purple-50",
    iconColor: "text-purple-600",
    accentBorder: "hover:border-purple-300",
    moods: ["quick", "debate"],
    timeEstimate: "3 min",
    soloPlayable: false,
  },
  {
    id: "roulette",
    title: "Pairfect Roulette",
    desc: "Can't decide what to eat, watch, or do tonight? Spin the wheel and let fate settle it playfully.",
    href: "/roulette",
    icon: Disc,
    iconBg: "bg-rose-50",
    iconColor: "text-[var(--burgundy)]",
    accentBorder: "hover:border-rose-300",
    moods: ["quick", "coop"],
    timeEstimate: "1 min",
    soloPlayable: true,
  },
  {
    id: "cozy-cinema",
    title: "Cozy Cinema",
    desc: "Watch YouTube or local movies in lockstep with whisper chat and opt-in face-cam.",
    href: "/cinema",
    icon: Film,
    iconBg: "bg-rose-50",
    iconColor: "text-[#E8527D]",
    accentBorder: "hover:border-rose-300",
    moods: ["romantic", "coop"],
    timeEstimate: "Movie night",
    soloPlayable: true,
  },
  {
    id: "photo-booth",
    title: "Online Photobooth",
    desc: "Take three photos in one booth or make a shared strip from two devices.",
    href: "/photo-booth",
    icon: Camera,
    iconBg: "bg-rose-50",
    iconColor: "text-rose-600",
    accentBorder: "hover:border-rose-300",
    moods: ["quick", "romantic", "coop"],
    timeEstimate: "2 min",
    soloPlayable: true,
  },
  {
    id: "know-me-quiz",
    title: "Know Me Quiz",
    desc: "Lock in answers privately, flip them simultaneously, and see who truly knows the other best.",
    href: "/quiz",
    icon: HelpCircle,
    iconBg: "bg-pink-50",
    iconColor: "text-pink-600",
    accentBorder: "hover:border-pink-300",
    moods: ["quick", "debate"],
    timeEstimate: "5 min",
    soloPlayable: false,
  },
  {
    id: "iq-duel",
    title: "IQ Duel",
    desc: "A fast-paced brain duel for two. Test memory, reflex speed, and logic in quick head-to-head rounds.",
    href: "/iq-duel",
    icon: Brain,
    iconBg: "bg-blue-50",
    iconColor: "text-blue-600",
    accentBorder: "hover:border-blue-300",
    moods: ["quick", "debate"],
    timeEstimate: "3 min",
    soloPlayable: false,
  },
  {
    id: "couples-debate",
    title: "Between the Lines",
    desc: "Pick a lighthearted debate topic, state your side, and let the judge call a winner.",
    href: "/vibe-judge",
    icon: Scale,
    iconBg: "bg-emerald-50",
    iconColor: "text-emerald-600",
    accentBorder: "hover:border-emerald-300",
    moods: ["debate"],
    timeEstimate: "5-10 min",
    soloPlayable: false,
  },
  {
    id: "riddle-night",
    title: "Riddle Night",
    desc: "Team up against the clock on short logic riddles and clever two-player puzzles.",
    href: "/riddle",
    icon: Sparkles,
    iconBg: "bg-amber-50",
    iconColor: "text-amber-600",
    accentBorder: "hover:border-amber-300",
    moods: ["coop", "debate"],
    timeEstimate: "5 min",
    soloPlayable: true,
  },
  {
    id: "digital-bouquet",
    title: "Digital Bouquets",
    desc: "Pick botanical stems, customize wrapping paper and ribbon, and write a keepsake note for your partner.",
    href: "/bouquet",
    icon: Flower2,
    iconBg: "bg-rose-50",
    iconColor: "text-rose-600",
    accentBorder: "hover:border-rose-300",
    moods: ["romantic"],
    timeEstimate: "3 min",
    soloPlayable: false,
  },
  {
    id: "gratitude-jar",
    title: "Gratitude Jar",
    desc: "Drop folded handwritten origami slips into your shared jar. Open and read notes together on rainy days.",
    href: "/gratitude-jar",
    icon: Gift,
    iconBg: "bg-rose-50",
    iconColor: "text-rose-600",
    accentBorder: "hover:border-rose-300",
    moods: ["romantic", "coop"],
    timeEstimate: "2 min",
    soloPlayable: true,
  },
  {
    id: "love-letters",
    title: "Love Letters",
    desc: "Write letters sealed with wax. Unseal them immediately or schedule for future dates.",
    href: "/love-letter",
    icon: Mail,
    iconBg: "bg-red-50",
    iconColor: "text-[var(--burgundy)]",
    accentBorder: "hover:border-[var(--burgundy)]/40",
    moods: ["romantic"],
    timeEstimate: "5-10 min",
    soloPlayable: true,
  },
  {
    id: "whisper-radio",
    title: "Whisper Radio",
    desc: "Broadcast audio notes on your private FM channel. Tune the vintage radio dial to hear your partner.",
    href: "/whisper",
    icon: Radio,
    iconBg: "bg-teal-50",
    iconColor: "text-teal-700",
    accentBorder: "hover:border-teal-300",
    moods: ["romantic", "coop"],
    timeEstimate: "Flexible",
    soloPlayable: true,
  },
  {
    id: "focus-session",
    title: "Focus Session",
    desc: "Work or study side-by-side with shared focus status and Pomodoro timers.",
    href: "/focus",
    icon: Timer,
    iconBg: "bg-teal-50",
    iconColor: "text-teal-600",
    accentBorder: "hover:border-teal-300",
    moods: ["coop"],
    timeEstimate: "25 min",
    soloPlayable: true,
  },
  {
    id: "spotify-mixtape",
    title: "Handmade Mixtape",
    desc: "Design a vintage cassette shell with personalized labels and curate your shared relationship soundtrack.",
    href: "/mixtape",
    icon: Music,
    iconBg: "bg-emerald-50",
    iconColor: "text-emerald-700",
    accentBorder: "hover:border-emerald-300",
    moods: ["romantic", "coop"],
    timeEstimate: "10 min",
    soloPlayable: true,
  },
  {
    id: "stories-archive",
    title: "Stories & Archive",
    desc: "Read couple stories and document your favorite relationship chapters together.",
    href: "/stories",
    icon: BookOpen,
    iconBg: "bg-violet-50",
    iconColor: "text-violet-600",
    accentBorder: "hover:border-violet-300",
    moods: ["romantic", "debate"],
    timeEstimate: "Flexible",
    soloPlayable: true,
  },
];

type PikaIconDef = React.ComponentProps<typeof PikaIcon>["icon"];

const MOOD_FILTERS: { key: MoodCategory; label: string; icon: PikaIconDef }[] = [
  { key: "all", label: "All Activities", icon: SparkleAi01DuoStrokeIcon },
  { key: "quick", label: "Quick & Playful", icon: HeartDuoStrokeIcon },
  { key: "romantic", label: "Deep & Romantic", icon: EnvelopeDuoStrokeIcon },
  { key: "debate", label: "Quizzes & Debates", icon: Ai01DuoStrokeIcon },
  { key: "coop", label: "Chill & Co-op", icon: SunDuoStrokeIcon },
];

export default function GamesHubPage() {
  const { partner, authStatus, pairingStatus } = useAuth();
  const [selectedMood, setSelectedMood] = useState<MoodCategory>("all");

  const isPaired = authStatus === "authenticated" && pairingStatus === "active";
  const partnerName = partner?.display_name?.trim()
    ? formatDisplayName(partner.display_name)
    : "your partner";

  const catalogExperiences = REAL_EXPERIENCES.filter((exp) => exp.id !== "photo-booth" && exp.id !== "roulette");
  const filteredExperiences = selectedMood === "all"
    ? catalogExperiences
    : catalogExperiences.filter((exp) => exp.moods.includes(selectedMood));

  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg)] text-[var(--text)] transition-colors paper-grain sanctuary-page-pane">
      <Navigation />

      <main className="flex-1 max-w-[1180px] w-full mx-auto px-5 sm:px-8 pt-20 lg:pt-12 pb-28 lg:pb-16 space-y-8">
        
        {/* Header Intro Banner */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2">
          <div className="flex items-center gap-4">
            <CoupleBeansMascot className="w-16 h-11 shrink-0 hidden sm:flex" interactive={false} />
            <div className="space-y-1">
              <h1 className="text-3xl sm:text-4xl font-heading font-bold tracking-tight text-[var(--text)]">
                Things we can do <span className="text-[var(--burgundy)]">together.</span>
              </h1>
              <p className="text-sm text-[var(--text-soft)] font-sans">
                Games, shared keepsakes, and quiet moments built for two.
              </p>
            </div>
          </div>

          {authStatus === "authenticated" && (
            <Link
              href={isPaired ? "/profile" : "/onboarding"}
              className="inline-flex items-center self-start px-3.5 py-2 rounded-xl bg-[var(--paper-warm)] border border-[var(--border)] text-xs font-semibold text-[var(--text)] hover:border-[var(--burgundy)]/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--burgundy)] transition-colors"
            >
              {isPaired ? `Your space with ${partnerName}` : "Invite your partner"}
            </Link>
          )}
        </div>

        {/* Featured Date Night Hero Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* Featured Card 1: Photobooth */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35 }}
            className="p-6 rounded-3xl bg-white border border-[var(--border)] shadow-xs hover:shadow-md transition-all flex flex-col justify-between gap-4 paper-grain"
          >
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 rounded-2xl bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center shrink-0 shadow-xs">
                <PikaIcon icon={CameraDuoStrokeIcon} size={22} />
              </div>
              <div className="space-y-1">
                <h2 className="text-xl font-heading font-bold tracking-tight text-[var(--text)]">
                  Online Photobooth
                </h2>
                <p className="text-xs text-[var(--text-soft)] leading-relaxed font-sans">
                  Take three photos in one booth, or make a shared strip from two devices.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-[var(--border)]/60">
              <span className="text-xs font-sans text-[var(--text-soft)] flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5" /> 2 min session
              </span>
              <Link
                href="/photo-booth"
                className="text-xs font-sans font-semibold text-[var(--text)] hover:text-[var(--burgundy)] inline-flex items-center gap-1.5 group transition-colors px-4 py-2 min-h-9 rounded-xl bg-[var(--paper-warm)] border border-[var(--border)] hover:border-[var(--burgundy)]/40 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--burgundy)]"
              >
                <span>Open booth</span>
                <PikaIcon icon={ArrowRightDuoStrokeIcon} size={13} />
              </Link>
            </div>
          </motion.div>

          {/* Featured Card 2: Date Decider Roulette */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, delay: 0.05 }}
            className="p-6 rounded-3xl bg-white border border-[var(--border)] shadow-xs hover:shadow-md transition-all flex flex-col justify-between gap-4 paper-grain"
          >
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 rounded-2xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center shrink-0 shadow-xs">
                <Disc className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h2 className="text-xl font-heading font-bold tracking-tight text-[var(--text)]">
                  Roll a Date Night
                </h2>
                <p className="text-xs text-[var(--text-soft)] leading-relaxed font-sans">
                  Dinner, Activity, Treat, Entertainment. Spin the wheel to decide tonight&apos;s date with zero back-and-forth.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-[var(--border)]/60">
              <span className="text-xs font-sans text-[var(--text-soft)] flex items-center gap-1.5">
                <PikaIcon icon={SparkleAi01DuoStrokeIcon} size={13} className="text-amber-500" /> Settle plans instantly
              </span>
              <Link
                href="/roulette"
                className="text-xs font-sans font-semibold text-[var(--text)] hover:text-[var(--burgundy)] inline-flex items-center gap-1.5 group transition-colors px-4 py-2 min-h-9 rounded-xl bg-[var(--paper-warm)] border border-[var(--border)] hover:border-[var(--burgundy)]/40 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--burgundy)]"
              >
                <span>Spin the wheel</span>
                <PikaIcon icon={ArrowRightDuoStrokeIcon} size={13} />
              </Link>
            </div>
          </motion.div>
        </div>

        {/* Interactive Mood Filter Bar */}
        <div className="space-y-3 pt-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-sans font-semibold text-[var(--text-soft)]">
              Browse by mood
            </span>
            <span className="text-xs font-sans text-[var(--text-soft)] tabular-nums">
              {filteredExperiences.length} {filteredExperiences.length === 1 ? "activity" : "activities"}
            </span>
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
            {MOOD_FILTERS.map((f) => {
              const count = f.key === "all"
                ? catalogExperiences.length
                : catalogExperiences.filter((exp) => exp.moods.includes(f.key)).length;
              const isSelected = selectedMood === f.key;

              return (
                <button
                  type="button"
                  key={f.key}
                  aria-pressed={isSelected}
                  onClick={() => setSelectedMood(f.key)}
                  className={`px-3.5 py-2 min-h-9 rounded-full text-xs font-sans transition-all flex items-center gap-1.5 shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--burgundy)] ${
                    isSelected
                      ? "bg-[var(--burgundy)] text-white font-semibold shadow-xs border border-[var(--burgundy)]"
                      : "bg-white border border-[var(--border)] text-[var(--text-soft)] font-medium hover:text-[var(--text)] hover:border-[var(--rose)]"
                  }`}
                >
                  <PikaIcon icon={f.icon} size={14} />
                  <span>{f.label}</span>
                  <span className={`text-[10px] px-1.5 py-0.5 rounded-full tabular-nums ${
                    isSelected ? "bg-white/20 text-white" : "bg-[var(--paper-warm)] text-[var(--text-soft)]"
                  }`}>
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 3-Column Experience Grid */}
        <AnimatePresence mode="popLayout">
          <motion.div
            layout
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5"
          >
            {filteredExperiences.map((exp) => {
              const Icon = exp.icon;
              return (
                <motion.div
                  layout
                  key={exp.id}
                  initial={{ opacity: 0, scale: 0.96 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.96 }}
                  transition={{ duration: 0.25 }}
                >
                  <Link
                    href={exp.href}
                    className={`p-6 rounded-2xl bg-white border border-[var(--border)] shadow-xs transition-all flex flex-col justify-between text-left space-y-4 h-full min-h-[195px] group ${exp.accentBorder} hover:shadow-md hover:translate-y-[-2px] paper-grain focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--burgundy)]`}
                  >
                    <div className="space-y-3">
                      {/* Top Icon Row */}
                      <div className="flex items-center justify-between">
                        <div className={`w-9 h-9 rounded-xl ${exp.iconBg} border border-[var(--border)] flex items-center justify-center ${exp.iconColor} transition-transform group-hover:scale-105 duration-200 shadow-xs`}>
                          <Icon className="w-5 h-5" />
                        </div>
                      </div>

                      {/* Title */}
                      <h3 className="font-heading font-bold tracking-tight text-base text-[var(--text)] group-hover:text-[var(--burgundy)] transition-colors">
                        {exp.title}
                      </h3>

                      {/* Description */}
                      <p className="text-xs text-[var(--text-soft)] leading-relaxed font-sans line-clamp-2">
                        {exp.desc}
                      </p>
                    </div>

                    {/* Bottom Metadata & Launch Cue */}
                    <div className="pt-2 border-t border-[var(--border)]/60 flex items-center justify-between text-[11px] font-sans text-[var(--text-soft)]">
                      <div className="flex items-center gap-2">
                        <span className="flex items-center gap-1">
                          <Clock className="w-3 h-3" /> {exp.timeEstimate}
                        </span>
                        <span>·</span>
                        <span className="flex items-center gap-1">
                          {exp.soloPlayable ? (
                            <>
                              <UserCheck className="w-3 h-3 text-emerald-600" /> Solo or 2P
                            </>
                          ) : (
                            <>
                              <Users className="w-3 h-3 text-rose-500" /> 2-Player
                            </>
                          )}
                        </span>
                      </div>

                      <span className="text-[var(--burgundy)] font-semibold opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-visible:opacity-100 transition-opacity inline-flex items-center gap-1">
                        <span>Open</span>
                        <PikaIcon icon={ArrowRightDuoStrokeIcon} size={12} />
                      </span>
                    </div>
                  </Link>
                </motion.div>
              );
            })}
          </motion.div>
        </AnimatePresence>

      </main>
    </div>
  );
}
