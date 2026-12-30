"use client";

import React, { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { PikaIcon } from "@pikaicons/react";
import { ArrowRightDuoStrokeIcon } from "@pikaicons/core-free";
import { StudioObject } from "@/components/ui/studio-object";

type MomentId = "morning" | "midday" | "datenight" | "goodnight";

interface RoomMoment {
  id: MomentId;
  time: string;
  label: string;
  status: string;
  title: string;
  copy: string;
  ctaLabel: string;
  ctaHref: string;
  darkSurface: boolean;
  roomBg: string;
  haloBg: string;
  shelfBg: string;
  shelfEdge: string;
  pillText: string;
  primary:
    | { type: "studio"; name: "jar" | "radio" | "projector"; alt: string }
    | { type: "still"; src: string; alt: string };
  companion: { src: string; alt: string; className: string };
  sideProp: { src: string; alt: string; className: string };
}

const MOMENTS: RoomMoment[] = [
  {
    id: "morning",
    time: "8:15 AM",
    label: "Morning",
    status: "Partner is online · 18°C in London",
    title: "Check their sky. Drop a small thank-you.",
    copy: "Start the day by seeing their local weather and time, sending a quick hug, and tucking one line into your shared Gratitude Jar.",
    ctaLabel: "Open Gratitude Jar",
    ctaHref: "/gratitude-jar",
    darkSurface: false,
    roomBg: "bg-gradient-to-br from-[#FFF3F7] via-[#FFF9FB] to-[#FFE7F0] border-[#F2D5E0]",
    haloBg: "bg-[radial-gradient(circle,rgba(255,204,222,0.8)_0%,rgba(255,244,247,0.2)_60%,transparent_78%)]",
    shelfBg: "from-[#FFFDFB] via-[#FCEEF3] to-[#F3DAE4]",
    shelfEdge: "bg-[#E6C7D4]",
    pillText: "On the shelf · Gratitude Jar",
    primary: { type: "studio", name: "jar", alt: "3D Gratitude Jar filled with pastel notes" },
    companion: {
      src: "/keepsakes/wave.webp",
      alt: "Couple Beans waving good morning",
      className: "w-[138px] sm:w-[172px] -ml-5 sm:-ml-6 translate-y-2",
    },
    sideProp: {
      src: "/keepsakes/flowers.webp",
      alt: "Studio bouquet resting on the shelf",
      className: "w-[82px] sm:w-[98px] opacity-90",
    },
  },
  {
    id: "midday",
    time: "2:40 PM",
    label: "Midday",
    status: "91.7 FM · 1 unheard voice note",
    title: "Leave a voice whisper on your own frequency.",
    copy: "Skip buried chat threads. Record a short voice note on Whisper Radio, trade a Side A/B mixtape, or leave fresh flowers for their break.",
    ctaLabel: "Tune Whisper Radio",
    ctaHref: "/whisper",
    darkSurface: false,
    roomBg: "bg-gradient-to-br from-[#FFEBF2] via-[#FFF6F9] to-[#FFE1EC] border-[#F0CCD9]",
    haloBg: "bg-[radial-gradient(circle,rgba(248,186,210,0.75)_0%,rgba(255,242,247,0.2)_60%,transparent_78%)]",
    shelfBg: "from-[#FFFDFB] via-[#FBEAF0] to-[#F1D5E0]",
    shelfEdge: "bg-[#E3C1CF]",
    pillText: "On the shelf · Whisper Radio & Mixtape",
    primary: { type: "studio", name: "radio", alt: "3D Pairfect FM Whisper Radio" },
    companion: {
      src: "/keepsakes/flowers.webp",
      alt: "3D virtual bouquet",
      className: "w-[132px] sm:w-[162px] -ml-3 translate-y-1",
    },
    sideProp: {
      src: "/keepsakes/cassette.webp",
      alt: "Side A/B mixtape cassette on the shelf",
      className: "w-[86px] sm:w-[104px] opacity-95",
    },
  },
  {
    id: "datenight",
    time: "9:30 PM",
    label: "Date night",
    status: "Cozy Cinema · Synced live",
    title: "Press play together from two cities.",
    copy: "Watch YouTube side-by-side with synced pause, react together, and step into the Duo Photo Booth for a three-shot strip before signing off.",
    ctaLabel: "Start Cozy Cinema",
    ctaHref: "/cinema",
    darkSurface: true,
    roomBg: "bg-gradient-to-br from-[#47162A] via-[#341020] to-[#260B17] border-[#662640]",
    haloBg: "bg-[radial-gradient(circle,rgba(232,82,125,0.42)_0%,rgba(253,186,116,0.16)_45%,transparent_75%)]",
    shelfBg: "from-[#672741] via-[#531E34] to-[#411527]",
    shelfEdge: "bg-[#2C0D1A]",
    pillText: "On the shelf · Cinema & Photo Booth",
    primary: { type: "studio", name: "projector", alt: "3D vintage cinema projector" },
    companion: {
      src: "/keepsakes/popcorn.webp",
      alt: "Couple Beans sharing popcorn",
      className: "w-[144px] sm:w-[178px] -ml-4 translate-y-2",
    },
    sideProp: {
      src: "/keepsakes/camera.webp",
      alt: "3D photo booth camera on the shelf",
      className: "w-[84px] sm:w-[102px] opacity-90",
    },
  },
  {
    id: "goodnight",
    time: "11:55 PM",
    label: "Goodnight",
    status: "Partner is asleep · Pinned to Shared Wall",
    title: "Seal a letter for when they wake up.",
    copy: "Tuck a handwritten note behind a wax seal — set it to open tomorrow morning or on your next anniversary, right alongside your shared memories.",
    ctaLabel: "Seal a Love Letter",
    ctaHref: "/love-letter",
    darkSurface: true,
    roomBg: "bg-gradient-to-br from-[#3B1427] via-[#2B0F1E] to-[#1F0A16] border-[#59233E]",
    haloBg: "bg-[radial-gradient(circle,rgba(232,120,162,0.34)_0%,rgba(196,142,216,0.14)_50%,transparent_76%)]",
    shelfBg: "from-[#5A243F] via-[#461B31] to-[#361325]",
    shelfEdge: "bg-[#230B18]",
    pillText: "On the shelf · Sealed Letter",
    primary: { type: "still", src: "/keepsakes/sleep.webp", alt: "Couple Beans tucked under a quilt" },
    companion: {
      src: "/keepsakes/letter.webp",
      alt: "3D wax-sealed love letter",
      className: "w-[126px] sm:w-[154px] -ml-2 translate-y-2 -rotate-3",
    },
    sideProp: {
      src: "/keepsakes/jar.webp",
      alt: "Gratitude jar resting on the shelf",
      className: "w-[74px] sm:w-[90px] opacity-85",
    },
  },
];

const SHELF_ITEMS: Array<{ label: string; icon: string; moment: MomentId }> = [
  { label: "Gratitude Jar", icon: "/keepsakes/jar.webp", moment: "morning" },
  { label: "Whisper Radio", icon: "/keepsakes/radio.webp", moment: "midday" },
  { label: "Mixtapes", icon: "/keepsakes/cassette.webp", moment: "midday" },
  { label: "Cozy Cinema", icon: "/keepsakes/projector.webp", moment: "datenight" },
  { label: "Photo Booth", icon: "/keepsakes/camera.webp", moment: "datenight" },
  { label: "Love Letters", icon: "/keepsakes/letter.webp", moment: "goodnight" },
];

export function DayInPairfectRoom() {
  const [activeId, setActiveId] = useState<MomentId>("morning");
  const active = MOMENTS.find((m) => m.id === activeId) ?? MOMENTS[0];
  const isDark = active.darkSurface;

  return (
    <section
      aria-labelledby="day-in-pairfect-heading"
      className="w-full min-w-0 py-14 sm:py-20 px-4 sm:px-6 max-w-[1160px] mx-auto"
    >
      {/* Header + 4-Moment Tabs */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
        <div className="space-y-2.5 max-w-xl">
          <p className="inline-flex items-center gap-2 text-xs font-mono font-bold uppercase tracking-[0.16em] text-[var(--action)]">
            <span className="w-1.5 h-1.5 rounded-full bg-[var(--action)]" aria-hidden="true" />
            <span>One room, every hour</span>
          </p>
          <h2
            id="day-in-pairfect-heading"
            className="text-3xl sm:text-5xl font-heading font-bold text-stone-900 tracking-[-0.03em] leading-[1.06]"
          >
            A place you actually{" "}
            <span className="text-[var(--rose-display)]">inhabit together.</span>
          </h2>
          <p className="text-sm sm:text-base font-sans text-stone-600 leading-relaxed">
            Instead of scattering photos, voice notes, and movie nights across five different apps, everything you two make sits on one shared shelf.
          </p>
        </div>

        {/* 4 Clean Time-of-Day Tabs */}
        <div
          role="tablist"
          aria-label="Moments in a couple's day on Pairfect"
          className="grid grid-cols-2 w-full sm:w-auto sm:inline-flex items-center gap-1.5 p-1.5 rounded-2xl bg-[#FFF3F7] border border-[#F2D5E0] self-stretch sm:self-start lg:self-end"
        >
          {MOMENTS.map((m) => {
            const selected = m.id === activeId;
            return (
              <button
                key={m.id}
                type="button"
                role="tab"
                id={`day-tab-${m.id}`}
                aria-selected={selected}
                aria-controls={`day-panel-${m.id}`}
                onClick={() => setActiveId(m.id)}
                className={`min-h-11 px-3.5 sm:px-4 py-2 rounded-xl text-left sm:text-center transition-colors duration-200 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--action)] ${
                  selected
                    ? "bg-[var(--action)] text-white shadow-[0_8px_18px_-8px_rgba(206,45,98,0.55)]"
                    : "text-[#5B3D4B] hover:bg-white/80 hover:text-[#26161F]"
                }`}
              >
                <span className="block text-[10px] font-mono font-bold tracking-wider opacity-85 tabular-nums">
                  {m.time}
                </span>
                <span className="block text-xs font-heading font-bold leading-tight mt-0.5">
                  {m.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Unified Blush Sanctuary Room Stage */}
      <div
        role="tabpanel"
        id={`day-panel-${active.id}`}
        aria-labelledby={`day-tab-${active.id}`}
        className={`mt-7 relative overflow-hidden rounded-[32px] border shadow-[0_24px_54px_-28px_rgba(74,20,44,0.28)] transition-colors duration-300 ${active.roomBg}`}
      >
        {/* Soft ambient room lighting */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute -top-24 right-4 sm:right-16 w-[340px] sm:w-[460px] h-[340px] sm:h-[460px] rounded-full blur-3xl transition-opacity duration-300 ${active.haloBg}`}
        />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-6 items-center p-6 sm:p-10 lg:p-12 pb-8 relative z-10">
          {/* Left: Narrative Moment Copy */}
          <div className="lg:col-span-5 space-y-5 text-left">
            <div
              className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-[11px] font-mono font-semibold border transition-colors duration-300 ${
                isDark
                  ? "bg-white/10 border-white/15 text-[#FFD9E6]"
                  : "bg-white/90 border-[#F0D1DD] text-[#6A384C]"
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  isDark ? "bg-[#FF8FAB]" : "bg-emerald-500"
                }`}
                aria-hidden="true"
              />
              <span>{active.status}</span>
            </div>

            <h3
              className={`text-2xl sm:text-[2rem] font-heading font-bold tracking-[-0.025em] leading-[1.14] transition-colors duration-300 ${
                isDark ? "text-[#FFF6F9]" : "text-[#1F1419]"
              }`}
            >
              {active.title}
            </h3>

            <p
              className={`text-sm sm:text-[15px] font-sans leading-relaxed transition-colors duration-300 ${
                isDark ? "text-[#F0CFD9]" : "text-[#5C444F]"
              }`}
            >
              {active.copy}
            </p>

            <div className="pt-1 flex flex-wrap items-center gap-3">
              <Link
                href={active.ctaHref}
                prefetch={false}
                className={`min-h-12 px-5 py-3 rounded-xl font-heading text-sm font-bold inline-flex items-center gap-2 transition-all active:scale-[0.97] ${
                  isDark
                    ? "bg-[#FFF4F7] hover:bg-white text-[#7A183A] shadow-[0_10px_24px_-10px_rgba(0,0,0,0.45)]"
                    : "bg-[var(--action)] hover:brightness-95 text-white shadow-[0_10px_24px_-10px_rgba(206,45,98,0.5)]"
                }`}
              >
                <span>{active.ctaLabel}</span>
                <PikaIcon icon={ArrowRightDuoStrokeIcon} size={15} />
              </Link>
              <Link
                href="/moments"
                prefetch={false}
                className={`text-xs font-mono underline underline-offset-4 ${
                  isDark
                    ? "text-[#F0C8D7] hover:text-white"
                    : "text-[#7A5D6A] hover:text-[var(--action)]"
                }`}
              >
                View Shared Wall
              </Link>
            </div>
          </div>

          {/* Right: Shared Physical Room Tabletop / Shelf where all 3D Objects Inhabit One Space */}
          <div className="lg:col-span-7 flex flex-col items-center justify-end pt-2 sm:pt-4">
            <div className="relative w-full max-w-[540px] flex flex-col items-center">
              <div
                className={`self-center sm:self-end mb-2 px-3 py-1 rounded-full text-[10px] font-mono font-semibold border ${
                  isDark
                    ? "bg-white/10 border-white/15 text-[#FFE2EC]"
                    : "bg-white/90 border-[#EED6E0] text-[#6B4A58]"
                }`}
              >
                {active.pillText}
              </div>

              {/* Objects standing together on the exact same shelf plane */}
              <div className="relative z-20 flex items-end justify-center w-full px-1 sm:px-6 min-h-[175px] sm:min-h-[245px]">
                {/* Secondary companion object resting on left of shelf */}
                <div className="hidden sm:flex flex-col items-center mr-3 translate-y-2">
                  <Image
                    src={active.sideProp.src}
                    width={120}
                    height={120}
                    unoptimized
                    alt={active.sideProp.alt}
                    className={`h-auto object-contain drop-shadow-[0_12px_16px_rgba(40,12,24,0.18)] ${active.sideProp.className}`}
                  />
                </div>

                {/* Primary Hero 3D Object */}
                <div className="relative z-20 flex items-end justify-center">
                  {active.primary.type === "studio" ? (
                    <StudioObject
                      key={active.primary.name}
                      name={active.primary.name}
                      animated
                      size={220}
                      className="w-[165px] sm:w-[210px] drop-shadow-[0_18px_22px_rgba(44,14,28,0.22)]"
                    />
                  ) : (
                    <Image
                      key={active.primary.src}
                      src={active.primary.src}
                      width={240}
                      height={240}
                      unoptimized
                      alt={active.primary.alt}
                      className="w-[185px] sm:w-[230px] h-auto object-contain drop-shadow-[0_18px_22px_rgba(24,6,16,0.34)]"
                    />
                  )}
                </div>

                {/* Companion Couple Beans / Object interacting beside it */}
                <div className="relative z-30 flex items-end justify-center">
                  <Image
                    key={active.companion.src}
                    src={active.companion.src}
                    width={200}
                    height={200}
                    unoptimized
                    alt={active.companion.alt}
                    className={`h-auto object-contain drop-shadow-[0_16px_20px_rgba(44,14,28,0.22)] ${active.companion.className}`}
                  />
                </div>
              </div>

              {/* Continuous Physical Room Shelf / Tabletop Ledge with Grounded Contact Shadows */}
              <div aria-hidden="true" className="relative w-full -mt-6 sm:-mt-7 z-10">
                <div
                  className={`mx-auto w-[78%] h-5 rounded-full blur-[5px] translate-y-2.5 relative z-20 ${
                    isDark
                      ? "bg-[radial-gradient(ellipse_at_center,rgba(12,3,8,0.65)_0%,rgba(12,3,8,0.18)_60%,transparent_80%)]"
                      : "bg-[radial-gradient(ellipse_at_center,rgba(78,26,48,0.24)_0%,rgba(78,26,48,0.06)_60%,transparent_80%)]"
                  }`}
                />
                <div
                  className={`w-full h-9 sm:h-11 rounded-[20px] bg-gradient-to-b border shadow-[0_16px_28px_-14px_rgba(40,12,24,0.32)] transition-colors duration-300 ${active.shelfBg} ${
                    isDark ? "border-white/12" : "border-white/95"
                  }`}
                />
                <div
                  className={`mx-2 h-2.5 rounded-b-xl transition-colors duration-300 ${active.shelfEdge}`}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Shared Room Shelf Inventory Bar — all 6 objects live together in one space */}
        <div
          className={`relative z-10 px-5 sm:px-10 py-3.5 border-t flex items-center gap-2 overflow-x-auto no-scrollbar transition-colors duration-300 ${
            isDark
              ? "border-white/10 bg-black/15"
              : "border-[#F0D3DE] bg-white/55"
          }`}
        >
          <span
            className={`text-[10px] font-mono font-bold uppercase tracking-[0.12em] shrink-0 mr-1 ${
              isDark ? "text-[#E5B8C9]" : "text-[#7A5D6A]"
            }`}
          >
            In your room
          </span>
          {SHELF_ITEMS.map((item) => {
            const isHighlighted = item.moment === activeId;
            return (
              <button
                key={item.label}
                type="button"
                onClick={() => setActiveId(item.moment)}
                className={`min-h-9 pl-1.5 pr-3 py-1 rounded-full text-xs font-medium inline-flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer ${
                  isHighlighted
                    ? isDark
                      ? "bg-white/18 text-white border border-white/25"
                      : "bg-white text-[var(--action)] border border-[#E6B8CA] shadow-2xs font-semibold"
                    : isDark
                    ? "text-[#E8C2D1]/80 hover:bg-white/10 hover:text-white border border-transparent"
                    : "text-[#634855] hover:bg-white/80 hover:text-[#1F1419] border border-transparent"
                }`}
              >
                <Image
                  src={item.icon}
                  width={22}
                  height={22}
                  unoptimized
                  alt=""
                  className="w-5 h-5 object-contain shrink-0"
                />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
