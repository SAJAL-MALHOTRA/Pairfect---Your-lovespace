"use client";

import React, { useEffect, useId, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { PikaIcon } from "@pikaicons/react";
import {
  Ai01DuoStrokeIcon,
  BatteryThreeCellDuoStrokeIcon,
  CameraDuoStrokeIcon,
  CheckTickCircleDuoStrokeIcon,
  GiftDuoStrokeIcon,
  HeadphonesDuoStrokeIcon,
  HeartDuoStrokeIcon,
  LockCloseDuoStrokeIcon,
  MapPinDuoStrokeIcon,
  PauseCircleDuoStrokeIcon,
  PlayCircleDuoStrokeIcon,
  RefreshDuoStrokeIcon,
  SnowflakeDuoStrokeIcon,
  SparkleAi01DuoStrokeIcon,
  StarDuoStrokeIcon,
  SunDuoStrokeIcon,
  VolumeTwoDuoStrokeIcon,
} from "@pikaicons/core-free";
import { BorderBeam } from "border-beam";
import BouquetCanvas from "@/components/bouquet/bouquet-canvas";
import { CassetteShell } from "@/components/mixtape/cassette-shell";
import {
  EnvelopePreview,
  GratitudeJarPreview as RealGlassJarPreview,
} from "@/components/rituals/keepsake-previews";
import {
  LetterStationerySheet,
  type StationeryVariant,
} from "@/components/rituals/letter-stationery-sheet";

const EASE_OUT_EXPO: [number, number, number, number] = [0.23, 1, 0.32, 1];

/* ════════════════════════════════════════════════════════════════════════
   1. COUPLE BEANS 3-CUT PHOTOBOOTH STRIP PREVIEW (100% Original IP — Zero AI)
   ════════════════════════════════════════════════════════════════════════ */
type BoothStripTheme = "cream" | "film35" | "blush" | "bw";

const BOOTH_THEMES: Array<{
  id: BoothStripTheme;
  label: string;
  dot: string;
  filter: string;
  stripBg: string;
  stripBorder: string;
  footerText: string;
  is35mm?: boolean;
}> = [
  {
    id: "cream",
    label: "Cream",
    dot: "#E9D9BE",
    filter: "none",
    stripBg: "linear-gradient(180deg, #FFFDF8 0%, #FBF5EA 100%)",
    stripBorder: "rgba(154, 126, 94, 0.22)",
    footerText: "#5A4638",
  },
  {
    id: "film35",
    label: "35mm",
    dot: "#1E1B1A",
    filter: "contrast(1.06) saturate(1.12)",
    stripBg: "linear-gradient(180deg, #1B1817 0%, #110F0E 100%)",
    stripBorder: "rgba(255,255,255,0.12)",
    footerText: "#F5B841",
    is35mm: true,
  },
  {
    id: "blush",
    label: "Blush",
    dot: "#E8527D",
    filter: "saturate(1.08) brightness(1.01)",
    stripBg: "linear-gradient(180deg, #FFF5F8 0%, #FCE7EF 100%)",
    stripBorder: "rgba(232, 82, 125, 0.25)",
    footerText: "#9E2A4F",
  },
  {
    id: "bw",
    label: "B&W",
    dot: "#4A4548",
    filter: "grayscale(1) contrast(1.14)",
    stripBg: "linear-gradient(180deg, #FAF9F8 0%, #F0EEEC 100%)",
    stripBorder: "rgba(40, 36, 38, 0.2)",
    footerText: "#2F2A2C",
  },
];

export type BoothBeanPose = "snuggle" | "wave" | "wink" | "cheers";

export function BeanPortraitAvatar({
  variant,
  className = "w-full h-full",
}: {
  variant: "pink" | "lavender";
  className?: string;
}) {
  const isPink = variant === "pink";
  return (
    <svg
      viewBox="0 0 64 64"
      className={className}
      aria-label={isPink ? "You avatar" : "Partner avatar"}
    >
      <rect width="64" height="64" fill={isPink ? "#FFE8EE" : "#EAE6FA"} />
      <g transform="translate(12, 10)">
        <rect
          x="4"
          y="4"
          width="32"
          height="46"
          rx="16"
          fill={isPink ? "#FDA4AF" : "#DDD6FE"}
          stroke="#1C1917"
          strokeWidth="2.4"
        />
        <ellipse
          cx="20"
          cy="32"
          rx="11"
          ry="13"
          fill={isPink ? "#FFE4E6" : "#F1EDFF"}
        />
        {isPink ? (
          <>
            <circle cx="14.5" cy="24" r="2.2" fill="#1C1917" />
            <circle cx="25.5" cy="24" r="2.2" fill="#1C1917" />
            <circle cx="15.2" cy="23.2" r="0.7" fill="#FFFFFF" />
            <circle cx="26.2" cy="23.2" r="0.7" fill="#FFFFFF" />
          </>
        ) : (
          <>
            <path d="M11.5 24.5 Q14.5 21 17.5 24.5" stroke="#1C1917" strokeWidth="2.1" strokeLinecap="round" fill="none" />
            <path d="M22.5 24.5 Q25.5 21 28.5 24.5" stroke="#1C1917" strokeWidth="2.1" strokeLinecap="round" fill="none" />
          </>
        )}
        <circle cx="10.5" cy="28.5" r="2.4" fill={isPink ? "#F43F5E" : "#A78BFA"} opacity="0.68" />
        <circle cx="29.5" cy="28.5" r="2.4" fill={isPink ? "#F43F5E" : "#A78BFA"} opacity="0.68" />
        <path d="M17.2 28.5 Q20 32 22.8 28.5" stroke="#1C1917" strokeWidth="2" strokeLinecap="round" fill="none" />
      </g>
    </svg>
  );
}

export function CoupleBeansBoothPose({ pose }: { pose: BoothBeanPose }) {
  const uid = useId().replace(/:/g, "");

  if (pose === "snuggle") {
    return (
      <svg viewBox="0 0 220 116" className="w-full h-full block" aria-label="Couple Beans snuggling with floating hearts">
        <defs>
          <linearGradient id={`bg-snuggle-${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#FBE6EC" />
            <stop offset="100%" stopColor="#F6DCE4" />
          </linearGradient>
        </defs>
        <rect width="220" height="116" fill={`url(#bg-snuggle-${uid})`} />
        {/* Soft floor shadow */}
        <ellipse cx="110" cy="99" rx="54" ry="5.5" fill="#D9B2BE" opacity="0.55" />

        {/* 3 Floating Hearts */}
        <path d="M84 22 C84 18.5 80.5 15.5 77 15.5 C74 15.5 72 17.5 72 19.5 C72 17.5 70 15.5 67 15.5 C63.5 15.5 60 18.5 60 22 C60 27 72 33 72 33 C72 33 84 27 84 22 Z" fill="#FDA4AF" />
        <path d="M124 16 C124 11.5 119.5 8 115 8 C111 8 108.5 10.5 108.5 13 C108.5 10.5 106 8 102 8 C97.5 8 93 11.5 93 16 C93 22.5 108.5 30.5 108.5 30.5 C108.5 30.5 124 22.5 124 16 Z" fill="#F43F5E" />
        <path d="M150 25 C150 21.8 147 19 143.5 19 C140.8 19 139 20.8 139 22.8 C139 20.8 137.2 19 134.5 19 C131 19 128 21.8 128 25 C128 29.8 139 35.5 139 35.5 C139 35.5 150 29.8 150 25 Z" fill="#FB7185" />

        {/* Left Pink Bean */}
        <g transform="translate(59, 34) rotate(-3 24 32)">
          <path d="M5 36 Q-4 42 3 49" stroke="#1C1917" strokeWidth="2.8" strokeLinecap="round" fill="none" />
          <rect x="4" y="4" width="44" height="58" rx="22" fill="#FDA4AF" stroke="#1C1917" strokeWidth="2.8" />
          <ellipse cx="26" cy="39" rx="15" ry="18" fill="#FFE4E6" />
          <circle cx="18" cy="29" r="2.6" fill="#1C1917" />
          <circle cx="34" cy="29" r="2.6" fill="#1C1917" />
          <circle cx="19" cy="28" r="0.9" fill="#FFFFFF" />
          <circle cx="35" cy="28" r="0.9" fill="#FFFFFF" />
          <circle cx="13" cy="35" r="3.1" fill="#F43F5E" opacity="0.68" />
          <circle cx="39" cy="35" r="3.1" fill="#F43F5E" opacity="0.68" />
          <path d="M22.5 34 Q26 38.5 29.5 34" stroke="#1C1917" strokeWidth="2.2" strokeLinecap="round" fill="none" />
        </g>

        {/* Right Lavender Bean */}
        <g transform="translate(107, 32) rotate(3 24 33)">
          <path d="M47 38 Q56 44 49 51" stroke="#1C1917" strokeWidth="2.8" strokeLinecap="round" fill="none" />
          <rect x="4" y="4" width="44" height="60" rx="22" fill="#DDD6FE" stroke="#1C1917" strokeWidth="2.8" />
          <ellipse cx="26" cy="40" rx="15" ry="19" fill="#F1EDFF" />
          <path d="M14 29 Q18 24.5 22 29" stroke="#1C1917" strokeWidth="2.5" strokeLinecap="round" fill="none" />
          <path d="M30 29 Q34 24.5 38 29" stroke="#1C1917" strokeWidth="2.5" strokeLinecap="round" fill="none" />
          <circle cx="12.5" cy="35.5" r="3.1" fill="#A78BFA" opacity="0.72" />
          <circle cx="39.5" cy="35.5" r="3.1" fill="#A78BFA" opacity="0.72" />
          <path d="M22 34.5 Q26 40 30 34.5 Z" fill="#F43F5E" stroke="#1C1917" strokeWidth="1.8" strokeLinejoin="round" />
        </g>

        {/* Linked holding-hands arc */}
        <path d="M97 69 Q109 63 121 70" stroke="#1C1917" strokeWidth="2.8" strokeLinecap="round" fill="none" />
      </svg>
    );
  }

  if (pose === "wave") {
    return (
      <svg viewBox="0 0 220 116" className="w-full h-full block" aria-label="Couple Beans waving cheerfully">
        <defs>
          <linearGradient id={`bg-wave-${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#EAE6FA" />
            <stop offset="100%" stopColor="#E1DBF6" />
          </linearGradient>
        </defs>
        <rect width="220" height="116" fill={`url(#bg-wave-${uid})`} />
        {/* Soft shadows */}
        <ellipse cx="76" cy="99" rx="26" ry="5" fill="#BFB6DE" opacity="0.58" />
        <ellipse cx="144" cy="99" rx="26" ry="5" fill="#BFB6DE" opacity="0.58" />

        {/* Center Heart */}
        <path d="M122 25 C122 21 118 18 114.5 18 C111.5 18 109.5 20 109.5 22 C109.5 20 107.5 18 104.5 18 C101 18 97 21 97 25 C97 30.5 109.5 37 109.5 37 C109.5 37 122 30.5 122 25 Z" fill="#F43F5E" />

        {/* Waving excitement lines */}
        <g stroke="#9B72CF" strokeWidth="2.2" strokeLinecap="round">
          <line x1="36" y1="36" x2="43" y2="42" />
          <line x1="31" y1="48" x2="40" y2="49" />
          <line x1="184" y1="36" x2="177" y2="42" />
          <line x1="189" y1="48" x2="180" y2="49" />
        </g>

        {/* Left Pink Bean waving left arm up */}
        <g transform="translate(50, 34) rotate(-5 24 32)">
          <path d="M5 40 Q-10 34 -4 23 Q-1 30 6 33" fill="#FDA4AF" stroke="#1C1917" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
          <rect x="4" y="4" width="44" height="58" rx="22" fill="#FDA4AF" stroke="#1C1917" strokeWidth="2.8" />
          <ellipse cx="26" cy="39" rx="15" ry="18" fill="#FFE4E6" />
          <path d="M14 29 Q18 24.5 22 29" stroke="#1C1917" strokeWidth="2.5" strokeLinecap="round" fill="none" />
          <path d="M30 29 Q34 24.5 38 29" stroke="#1C1917" strokeWidth="2.5" strokeLinecap="round" fill="none" />
          <circle cx="13" cy="35" r="3.2" fill="#F43F5E" opacity="0.72" />
          <circle cx="39" cy="35" r="3.2" fill="#F43F5E" opacity="0.72" />
          <path d="M22 34 Q26 40 30 34 Z" fill="#F43F5E" stroke="#1C1917" strokeWidth="1.8" strokeLinejoin="round" />
        </g>

        {/* Right Lavender Bean waving right arm up */}
        <g transform="translate(118, 33) rotate(5 24 32)">
          <path d="M47 41 Q62 36 57 25 Q53 32 46 34" fill="#DDD6FE" stroke="#1C1917" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
          <rect x="4" y="4" width="44" height="59" rx="22" fill="#DDD6FE" stroke="#1C1917" strokeWidth="2.8" />
          <ellipse cx="26" cy="39" rx="15" ry="18.5" fill="#F1EDFF" />
          <circle cx="18" cy="29" r="2.6" fill="#1C1917" />
          <circle cx="34" cy="29" r="2.6" fill="#1C1917" />
          <circle cx="19" cy="28" r="0.9" fill="#FFFFFF" />
          <circle cx="35" cy="28" r="0.9" fill="#FFFFFF" />
          <circle cx="12.5" cy="35.5" r="3.1" fill="#A78BFA" opacity="0.72" />
          <circle cx="39.5" cy="35.5" r="3.1" fill="#A78BFA" opacity="0.72" />
          <path d="M22.5 34.5 Q26 39 29.5 34.5" stroke="#1C1917" strokeWidth="2.2" strokeLinecap="round" fill="none" />
        </g>
      </svg>
    );
  }

  if (pose === "cheers") {
    return (
      <svg viewBox="0 0 220 116" className="w-full h-full block" aria-label="Couple Beans celebrating with sparkles">
        <defs>
          <linearGradient id={`bg-cheers-${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#E4F4FC" />
            <stop offset="100%" stopColor="#D8ECFA" />
          </linearGradient>
        </defs>
        <rect width="220" height="116" fill={`url(#bg-cheers-${uid})`} />
        <ellipse cx="110" cy="99" rx="58" ry="5.5" fill="#B2D1E5" opacity="0.58" />

        {/* Sparkle Stars + Floating Heart */}
        <path d="M56 26 L58.5 32 L64.5 34.5 L58.5 37 L56 43 L53.5 37 L47.5 34.5 L53.5 32 Z" fill="#F59E0B" />
        <path d="M164 24 L166.5 30 L172.5 32.5 L166.5 35 L164 41 L161.5 35 L155.5 32.5 L161.5 30 Z" fill="#F43F5E" />
        <path d="M120 19 C120 15.5 116.5 13 113 13 C110.2 13 108.5 14.8 108.5 16.5 C108.5 14.8 106.8 13 104 13 C100.5 13 97 15.5 97 19 C97 24 108.5 30 108.5 30 C108.5 30 120 24 120 19 Z" fill="#FB7185" />

        {/* Left Pink Bean arms raised happily */}
        <g transform="translate(55, 33) rotate(-6 24 32)">
          <path d="M5 35 Q-7 25 -1 17" stroke="#1C1917" strokeWidth="2.8" strokeLinecap="round" fill="none" />
          <rect x="4" y="4" width="44" height="58" rx="22" fill="#FDA4AF" stroke="#1C1917" strokeWidth="2.8" />
          <ellipse cx="26" cy="39" rx="15" ry="18" fill="#FFE4E6" />
          <path d="M14 29 Q18 24.5 22 29" stroke="#1C1917" strokeWidth="2.5" strokeLinecap="round" fill="none" />
          <path d="M30 29 Q34 24.5 38 29" stroke="#1C1917" strokeWidth="2.5" strokeLinecap="round" fill="none" />
          <circle cx="13" cy="35" r="3.2" fill="#F43F5E" opacity="0.72" />
          <circle cx="39" cy="35" r="3.2" fill="#F43F5E" opacity="0.72" />
          <path d="M21.5 34 Q26 40 30.5 34 Z" fill="#F43F5E" stroke="#1C1917" strokeWidth="1.8" strokeLinejoin="round" />
        </g>

        {/* Right Lavender Bean arms raised happily */}
        <g transform="translate(111, 32) rotate(6 24 32)">
          <path d="M47 35 Q59 25 53 17" stroke="#1C1917" strokeWidth="2.8" strokeLinecap="round" fill="none" />
          <rect x="4" y="4" width="44" height="59" rx="22" fill="#DDD6FE" stroke="#1C1917" strokeWidth="2.8" />
          <ellipse cx="26" cy="39" rx="15" ry="18.5" fill="#F1EDFF" />
          <path d="M14 29 Q18 24.5 22 29" stroke="#1C1917" strokeWidth="2.5" strokeLinecap="round" fill="none" />
          <path d="M30 29 Q34 24.5 38 29" stroke="#1C1917" strokeWidth="2.5" strokeLinecap="round" fill="none" />
          <circle cx="12.5" cy="35.5" r="3.2" fill="#A78BFA" opacity="0.72" />
          <circle cx="39.5" cy="35.5" r="3.2" fill="#A78BFA" opacity="0.72" />
          <path d="M21.5 34 Q26 40 30.5 34 Z" fill="#F43F5E" stroke="#1C1917" strokeWidth="1.8" strokeLinejoin="round" />
        </g>

        {/* High-five center arms */}
        <path d="M98 63 Q109 49 120 63" stroke="#1C1917" strokeWidth="2.7" strokeLinecap="round" fill="none" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 220 116" className="w-full h-full block" aria-label="Couple Beans winking cheek to cheek">
      <defs>
        <linearGradient id={`bg-wink-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#F9ECD8" />
          <stop offset="100%" stopColor="#F4E2C6" />
        </linearGradient>
      </defs>
      <rect width="220" height="116" fill={`url(#bg-wink-${uid})`} />
      {/* Warm shadow */}
      <ellipse cx="110" cy="99" rx="56" ry="5.5" fill="#D5BE9A" opacity="0.58" />

      {/* Big Heart + Tiny Side Heart */}
      <path d="M126 20 C126 15 121 11 116 11 C111.8 11 109 13.8 109 16.5 C109 13.8 106.2 11 102 11 C97 11 92 15 92 20 C92 27 109 36 109 36 C109 36 126 27 126 20 Z" fill="#F43F5E" />
      <path d="M141 18 C141 15.8 139 14 136.8 14 C135.2 14 134 15.2 134 16.4 C134 15.2 132.8 14 131.2 14 C129 14 127 15.8 127 18 C127 21.2 134 25 134 25 C134 25 141 21.2 141 18 Z" fill="#F2958B" />

      {/* Left Pink Bean winking & tilting right */}
      <g transform="translate(57, 35) rotate(6 24 32)">
        <path d="M5 38 Q-4 44 2 51" stroke="#1C1917" strokeWidth="2.8" strokeLinecap="round" fill="none" />
        <rect x="4" y="4" width="44" height="58" rx="22" fill="#FDA4AF" stroke="#1C1917" strokeWidth="2.8" />
        <ellipse cx="26" cy="39" rx="15" ry="18" fill="#FFE4E6" />
        {/* Left open eye, right wink arc */}
        <circle cx="18" cy="29" r="2.6" fill="#1C1917" />
        <circle cx="19" cy="28" r="0.9" fill="#FFFFFF" />
        <path d="M30 29 Q34 25 38 29" stroke="#1C1917" strokeWidth="2.5" strokeLinecap="round" fill="none" />
        <circle cx="13" cy="35" r="3.2" fill="#F43F5E" opacity="0.72" />
        <circle cx="39" cy="35" r="3.2" fill="#F43F5E" opacity="0.72" />
        <path d="M22.5 34.5 Q26 39 29.5 34.5" stroke="#1C1917" strokeWidth="2.2" strokeLinecap="round" fill="none" />
      </g>

      {/* Right Lavender Bean giggling & tilting left */}
      <g transform="translate(109, 34) rotate(-6 24 32)">
        <path d="M47 38 Q56 44 50 51" stroke="#1C1917" strokeWidth="2.8" strokeLinecap="round" fill="none" />
        <rect x="4" y="4" width="44" height="59" rx="22" fill="#DDD6FE" stroke="#1C1917" strokeWidth="2.8" />
        <ellipse cx="26" cy="39" rx="15" ry="18.5" fill="#F1EDFF" />
        <path d="M14 29 Q18 24.5 22 29" stroke="#1C1917" strokeWidth="2.5" strokeLinecap="round" fill="none" />
        <path d="M30 29 Q34 24.5 38 29" stroke="#1C1917" strokeWidth="2.5" strokeLinecap="round" fill="none" />
        <circle cx="12.5" cy="35.5" r="3.2" fill="#A78BFA" opacity="0.72" />
        <circle cx="39.5" cy="35.5" r="3.2" fill="#A78BFA" opacity="0.72" />
        <path d="M22 34 Q26 40 30 34 Z" fill="#F43F5E" stroke="#1C1917" strokeWidth="1.8" strokeLinejoin="round" />
      </g>

      {/* Sweet clasped center hands */}
      <path d="M97 71 Q104 66 110 71 Q116 66 123 71" stroke="#1C1917" strokeWidth="2.7" strokeLinecap="round" fill="none" />
    </svg>
  );
}

const BOOTH_BEAN_POSES: Array<{ pose: "snuggle" | "wave" | "wink"; code: string }> = [
  { pose: "snuggle", code: "01A" },
  { pose: "wave", code: "02A" },
  { pose: "wink", code: "03A" },
];

export function PhotoboothStripPreview() {
  const [themeId, setThemeId] = useState<BoothStripTheme>("cream");
  const activeTheme = BOOTH_THEMES.find((t) => t.id === themeId) || BOOTH_THEMES[0];

  return (
    <div className="h-full flex flex-col justify-between pt-8 pb-4 px-3 bg-[radial-gradient(ellipse_at_50%_20%,#FFFFFF_0%,#FFF4F7_58%,#F7E3EB_100%)] text-[#1F1619] font-sans text-xs select-none relative overflow-hidden">
      {/* Subtle studio light leak */}
      <div
        aria-hidden
        className="absolute -top-10 -right-10 w-36 h-36 rounded-full bg-[#FF8EB0]/18 blur-2xl pointer-events-none"
      />

      {/* Studio desk header */}
      <div className="relative z-10 flex items-center justify-between text-[9.5px] font-mono text-[#59474C] pb-1.5 border-b border-[#EED0DA]">
        <span className="font-bold text-[#D93D6B] flex items-center gap-1.5">
          <PikaIcon icon={CameraDuoStrokeIcon} size={13} />
          STUDIO BOOTH
        </span>
        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-white/85 border border-[#F2C6D5] text-[8px] text-[#6B4E5D] font-bold tabular-nums">
          <span className="w-1.5 h-1.5 rounded-full bg-[#E8527D]" />
          3-CUT STRIP
        </span>
      </div>

      {/* Archival 3-Cut Couple Beans Photobooth Strip */}
      <motion.div
        initial={{ y: 8, opacity: 0.94 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.45, ease: EASE_OUT_EXPO }}
        className="relative z-10 my-auto mx-auto w-[184px] -rotate-[1.1deg] rounded-[10px] p-2 shadow-[0_18px_34px_-14px_rgba(52,24,38,0.32),0_4px_12px_-4px_rgba(52,24,38,0.14)] border transition-all duration-300"
        style={{
          background: activeTheme.stripBg,
          borderColor: activeTheme.stripBorder,
        }}
      >
        {/* Optional 35mm Sprocket Rails when 35mm theme is picked */}
        {activeTheme.is35mm && (
          <>
            <div aria-hidden className="absolute left-1 top-2 bottom-2 flex flex-col justify-between pointer-events-none">
              {Array.from({ length: 10 }).map((_, i) => (
                <span key={`l-${i}`} className="w-[3.5px] h-[6px] rounded-[1px] bg-[#FAF1F4]/85 block" />
              ))}
            </div>
            <div aria-hidden className="absolute right-1 top-2 bottom-2 flex flex-col justify-between pointer-events-none">
              {Array.from({ length: 10 }).map((_, i) => (
                <span key={`r-${i}`} className="w-[3.5px] h-[6px] rounded-[1px] bg-[#FAF1F4]/85 block" />
              ))}
            </div>
          </>
        )}

        {/* 3 Synchronized Couple Beans Frames */}
        <div
          className={`space-y-1.5 transition-[filter] duration-300 ${activeTheme.is35mm ? "px-1.5" : ""}`}
          style={{ filter: activeTheme.filter }}
        >
          {BOOTH_BEAN_POSES.map((item) => (
            <div
              key={item.pose}
              className="relative h-[86px] w-full rounded-[4px] overflow-hidden ring-1 ring-black/[0.06]"
            >
              <CoupleBeansBoothPose pose={item.pose} />
              {activeTheme.is35mm && (
                <span className="absolute bottom-0.5 right-1 font-mono text-[6px] tracking-widest text-amber-300 drop-shadow-xs">
                  {item.code}
                </span>
              )}
            </div>
          ))}
        </div>

        {/* Bottom Archival Stamp (matching reference: YOU + ME · 01 / 01) */}
        <div
          className={`flex items-center justify-between text-[7.5px] font-mono font-bold tracking-[0.12em] pt-2 pb-0.5 ${
            activeTheme.is35mm ? "px-1.5" : "px-0.5"
          }`}
          style={{ color: activeTheme.footerText }}
        >
          <span>YOU + ME</span>
          <span className="tabular-nums opacity-80">01 / 01</span>
        </div>
      </motion.div>

      {/* Interactive Strip Frame & Film Selector */}
      <div className="relative z-10 pt-1.5 border-t border-[#EED0DA] space-y-1">
        <div className="flex items-center justify-between text-[8.5px] font-mono text-[#736065]">
          <span>STRIP STYLE</span>
          <span className="font-bold text-[#1F1619]">{activeTheme.label}</span>
        </div>
        <div className="grid grid-cols-4 gap-1">
          {BOOTH_THEMES.map((t) => {
            const isSelected = themeId === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setThemeId(t.id)}
                className={`py-1 px-1 rounded-lg font-mono text-[8.5px] font-bold transition-all active:scale-95 cursor-pointer border flex items-center justify-center gap-1 ${
                  isSelected
                    ? "bg-[#1F1619] text-white border-[#1F1619] shadow-xs"
                    : "bg-white/90 text-[#59474C] border-[#F0C8D6] hover:border-[#E8527D]/60"
                }`}
              >
                <span
                  className="w-1.5 h-1.5 rounded-full shrink-0 border border-black/15"
                  style={{ backgroundColor: t.dot }}
                />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/* ════════════════════════════════════════════════════════════════════════
   2. HIGH-CRAFT IQ DUEL PREVIEW (Tightly Composed, Zero Dead Void)
   ════════════════════════════════════════════════════════════════════════ */
const IQ_OPTIONS = [
  { key: "A", value: "28", correct: false },
  { key: "B", value: "30", correct: true },
  { key: "C", value: "32", correct: false },
  { key: "D", value: "36", correct: false },
];

export function IqDuelPreview() {
  const [selected, setSelected] = useState<string>("B");
  const seconds = 14;
  const total = 20;
  const r = 16;
  const circ = 2 * Math.PI * r;
  const dash = circ * (seconds / total);
  const isSolved = selected === "B";

  return (
    <div className="h-full flex flex-col justify-between pt-8 pb-4 px-3.5 bg-gradient-to-b from-[#FFF2F6] via-[#FFF9FB] to-[#F3F7FF] text-[#1F1619] font-sans text-xs select-none relative overflow-hidden">
      {/* Subtle dual-corner studio wash */}
      <div
        aria-hidden
        className="absolute -top-12 -left-10 w-36 h-36 rounded-full bg-[#FF6B9D]/14 blur-2xl pointer-events-none"
      />
      <div
        aria-hidden
        className="absolute -bottom-12 -right-10 w-36 h-36 rounded-full bg-[#4F86F7]/14 blur-2xl pointer-events-none"
      />

      {/* Header + Round Progress Pips + CircularTimer */}
      <div className="relative z-10 flex items-center justify-between pb-2 border-b border-[#F2CAD8]">
        <div className="space-y-1">
          <div className="flex items-center gap-1.5">
            <span className="px-1.5 py-0.5 rounded-md bg-[#E8527D] text-white font-mono text-[8px] font-bold tracking-wider">
              DUEL
            </span>
            <p className="text-[11px] font-heading font-bold text-[#1F1619] tracking-tight">
              Pattern Sprint
            </p>
          </div>
          <div className="flex items-center gap-1">
            {[true, true, "now", false, false].map((st, idx) => (
              <span
                key={idx}
                className={`h-1.5 rounded-full transition-all ${
                  st === true
                    ? "w-4 bg-emerald-500"
                    : st === "now"
                    ? "w-5 bg-[#E8527D]"
                    : "w-2.5 bg-[#EBD0DA]"
                }`}
              />
            ))}
            <span className="ml-1 font-mono text-[8.5px] text-[#736065] font-semibold tabular-nums">
              3/5
            </span>
          </div>
        </div>

        {/* CircularTimer ring */}
        <div className="relative w-10 h-10 shrink-0 rounded-full bg-white/90 shadow-xs">
          <svg className="w-full h-full -rotate-90" viewBox="0 0 40 40">
            <circle
              cx="20"
              cy="20"
              r={r}
              fill="none"
              stroke="#F4CEDC"
              strokeWidth="3.2"
            />
            <circle
              cx="20"
              cy="20"
              r={r}
              fill="none"
              stroke="url(#landing-iq-timer)"
              strokeWidth="3.2"
              strokeLinecap="round"
              strokeDasharray={`${dash} ${circ}`}
            />
            <defs>
              <linearGradient id="landing-iq-timer" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#E8527D" />
                <stop offset="100%" stopColor="#4F86F7" />
              </linearGradient>
            </defs>
          </svg>
          <span className="absolute inset-0 flex items-center justify-center font-mono text-[10px] font-black text-[#1F1619] tabular-nums">
            {seconds}s
          </span>
        </div>
      </div>

      {/* Live Match Status Strip */}
      <div className="relative z-10 flex items-center justify-between gap-1.5 mt-2">
        <div className="flex-1 flex items-center gap-1.5 px-2 py-1.5 rounded-xl bg-white/90 border border-[#F3C8D7] shadow-2xs">
          <span className="w-2 h-2 rounded-full bg-[#E8527D]" />
          <span className="font-mono text-[8.5px] font-bold text-[#1F1619]">You</span>
          <span className="ml-auto font-mono text-[8px] font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded-md">
            Locked
          </span>
        </div>
        <div className="flex-1 flex items-center gap-1.5 px-2 py-1.5 rounded-xl bg-white/90 border border-sky-200/90 shadow-2xs">
          <span className="w-2 h-2 rounded-full bg-[#4F86F7] animate-pulse" />
          <span className="font-mono text-[8.5px] font-bold text-[#1F1619]">Partner</span>
          <span className="ml-auto font-mono text-[8px] font-semibold text-sky-700">
            Solving…
          </span>
        </div>
      </div>

      {/* Elevated Question & Sequence Pattern Card */}
      <div className="relative z-10 my-auto space-y-2.5">
        <div className="rounded-2xl bg-white border border-[#F2C7D6] p-3 shadow-[0_10px_24px_-12px_rgba(232,82,125,0.24)] space-y-2.5">
          <div className="flex items-center justify-between">
            <p className="text-[10px] font-semibold text-[#59474C]">
              Complete the sequence
            </p>
            <span className="font-mono text-[8px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-md bg-[#FFF0F4] text-[#C93460]">
              +250 pts
            </span>
          </div>

          <div className="grid grid-cols-5 gap-1.5 text-center font-mono">
            {["2", "6", "12", "20", isSolved ? "30" : "?"].map((n, idx) => {
              const isTarget = idx === 4;
              return (
                <div
                  key={idx}
                  className={`py-2 rounded-xl text-[13px] font-black tabular-nums border shadow-2xs transition-colors ${
                    isTarget
                      ? isSolved
                        ? "bg-emerald-50 border-emerald-400 text-emerald-800"
                        : "bg-[#FFF0F4] border-[#E8527D] text-[#E8527D]"
                      : "bg-gradient-to-b from-white to-[#FAF6F7] border-[#ECD5DE] text-[#1F1619]"
                  }`}
                >
                  {n}
                </div>
              );
            })}
          </div>

          {/* Visual Pattern Step Arcs */}
          <div className="grid grid-cols-4 gap-1 px-2 text-center font-mono text-[8px] font-bold text-[#9A7A85]">
            <span className="rounded-full bg-[#FAF4F6] py-0.5">+4</span>
            <span className="rounded-full bg-[#FAF4F6] py-0.5">+6</span>
            <span className="rounded-full bg-[#FAF4F6] py-0.5">+8</span>
            <span
              className={`rounded-full py-0.5 transition-colors ${
                isSolved
                  ? "bg-emerald-100 text-emerald-800"
                  : "bg-[#FFE9F0] text-[#D13D68]"
              }`}
            >
              +10
            </span>
          </div>
        </div>

        {/* 2x2 Tactile Answer Matrix */}
        <div className="grid grid-cols-2 gap-1.5">
          {IQ_OPTIONS.map((opt) => {
            const isPicked = selected === opt.key;
            const showCorrect = isPicked && opt.correct;
            const showWrong = isPicked && !opt.correct;
            return (
              <button
                key={opt.key}
                type="button"
                onClick={() => setSelected(opt.key)}
                className={`px-3 py-2.5 rounded-xl border text-left transition-all active:scale-[0.97] cursor-pointer flex items-center justify-between shadow-2xs ${
                  showCorrect
                    ? "bg-emerald-50 border-emerald-500 text-emerald-950 ring-2 ring-emerald-500/15"
                    : showWrong
                    ? "bg-rose-50 border-rose-400 text-rose-900"
                    : "bg-white border-[#F0CAD8] text-[#1F1619] hover:border-[#E8527D]/60"
                }`}
              >
                <span className="font-mono text-[10.5px] font-bold tabular-nums">
                  <span className="text-[#8B7178] mr-1">{opt.key}.</span>
                  {opt.value}
                </span>
                {showCorrect && (
                  <PikaIcon
                    icon={CheckTickCircleDuoStrokeIcon}
                    size={15}
                    className="text-emerald-600"
                  />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Live Couple IQ Estimate Card */}
      <div className="relative z-10 rounded-xl bg-white/95 border border-[#F0CAD8] p-2.5 shadow-2xs space-y-1.5">
        <div className="flex items-center justify-between font-mono text-[8.5px] tabular-nums">
          <span className="font-bold text-[#D93D6B]">You · 138 IQ</span>
          <span className="px-1.5 py-0.5 rounded-full bg-[#FFF0F4] text-[#B82C56] font-bold text-[7.5px]">
            +6 LEAD
          </span>
          <span className="font-bold text-[#3B74E6]">Partner · 132</span>
        </div>
        <div className="w-full h-2 rounded-full bg-[#F5EDF0] overflow-hidden flex p-[1px]">
          <div className="h-full bg-gradient-to-r from-[#E8527D] to-[#FF7CA4] rounded-l-full w-[55%]" />
          <div className="h-full bg-gradient-to-r from-[#5A92FF] to-[#3B74E6] rounded-r-full w-[45%]" />
        </div>
      </div>
    </div>
  );
}

/* ════════════════════════════════════════════════════════════════════════
   3. ACTUAL DIGIBOUQUET CANVAS PREVIEW (Botanical Floral Studio)
   ════════════════════════════════════════════════════════════════════════ */
const BOUQUET_PRESETS = [
  {
    id: "romance",
    label: "Rose",
    flowers: ["rose", "peony", "tulip", "daisy", "ranunculus", "lily"],
    wrappingId: "classic",
    ribbonId: "gold",
    greeneryId: "eucalyptus",
    isMono: false,
    message: "For my favorite person, forever in bloom.",
  },
  {
    id: "sunlight",
    label: "Sunlit",
    flowers: ["sunflower", "daisy", "tulip", "zinnia", "carnation"],
    wrappingId: "blush",
    ribbonId: "rose",
    greeneryId: "olive",
    isMono: false,
    message: "You are my favorite morning light.",
  },
  {
    id: "mono",
    label: "Ink",
    flowers: ["anemone", "rose", "orchid", "peony", "lily"],
    wrappingId: "classic",
    ribbonId: "champagne",
    greeneryId: "eucalyptus",
    isMono: true,
    message: "Pressed in ink so it never fades.",
  },
];

export function RealBouquetPreview() {
  const [presetIdx, setPresetIdx] = useState(0);
  const active = BOUQUET_PRESETS[presetIdx];

  return (
    <div className="h-full flex flex-col justify-between pt-8 pb-4 px-2.5 bg-gradient-to-b from-[#FBF7F0] via-[#FAF4EA] to-[#F3E9DB] text-[#1F1619] font-sans text-xs select-none overflow-hidden">
      {/* Studio Bar */}
      <div className="flex items-center justify-between text-[9.5px] font-mono text-[#59474C] px-1 pb-1 border-b border-amber-900/10">
        <span className="flex items-center gap-1 font-bold text-emerald-800">
          <PikaIcon icon={GiftDuoStrokeIcon} size={13} className="text-emerald-600" />
          Floral Studio
        </span>
        <span className="tabular-nums text-[8.5px] px-1.5 py-0.5 rounded-full bg-white/80 border border-amber-900/10 text-stone-600 font-bold">
          {active.flowers.length} stems
        </span>
      </div>

      {/* Actual BouquetCanvas scaled cleanly into the phone viewport */}
      <div className="my-auto mx-auto relative w-[238px] h-[298px] rounded-2xl overflow-hidden shadow-[0_14px_28px_-12px_rgba(48,30,20,0.28)] border border-amber-900/15 bg-[#FCF8F2]">
        <div
          className="origin-top-left"
          style={{
            width: 460,
            height: 575,
            transform: "scale(0.517)",
          }}
        >
          <BouquetCanvas
            flowers={active.flowers}
            wrappingId={active.wrappingId}
            ribbonId={active.ribbonId}
            greeneryId={active.greeneryId}
            atmosphereId="none"
            seed={0.42 + presetIdx * 0.17}
            isMono={active.isMono}
            toName="My Love"
            fromName="Always Yours"
            message={active.message}
            isRevealMode={false}
            className="rounded-none shadow-none max-w-none w-[460px] h-[575px]"
          />
        </div>
      </div>

      {/* Live Preset Switcher */}
      <div className="pt-1.5 flex items-center justify-between gap-1.5 px-0.5">
        <div className="grid grid-cols-3 gap-1 flex-1">
          {BOUQUET_PRESETS.map((preset, idx) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => setPresetIdx(idx)}
              className={`py-1.5 rounded-lg font-mono text-[8.5px] font-bold border transition-all active:scale-95 cursor-pointer ${
                presetIdx === idx
                  ? "bg-[#1F1619] text-white border-[#1F1619] shadow-xs"
                  : "bg-white/90 text-[#59474C] border-amber-900/15 hover:border-emerald-500/60"
              }`}
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ════════════════════════════════════════════════════════════════════════
   4. REAL PHOTOREALISTIC LOVE LETTER (Real Wax Envelope + Ribbon Heirloom)
   ════════════════════════════════════════════════════════════════════════ */
const LETTER_STYLES: Array<{
  id: StationeryVariant;
  label: string;
  dot: string;
}> = [
  { id: "classic", label: "Ribbon", dot: "#A61C2B" },
  { id: "velvet", label: "Rose", dot: "#E8527D" },
  { id: "kraft", label: "Linen", dot: "#8C5432" },
  { id: "midnight", label: "Candle", dot: "#2A1F25" },
];

export function LoveLetterTransitionPreview() {
  const [isOpen, setIsOpen] = useState(true);
  const [variant, setVariant] = useState<StationeryVariant>("classic");
  const [userControlled, setUserControlled] = useState(false);

  useEffect(() => {
    if (userControlled) return;
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }
    const interval = setInterval(() => {
      setIsOpen((prev) => !prev);
    }, 4200);
    return () => clearInterval(interval);
  }, [userControlled]);

  const handleToggle = () => {
    setUserControlled(true);
    setIsOpen((prev) => !prev);
  };

  const handlePickVariant = (v: StationeryVariant) => {
    setUserControlled(true);
    setVariant(v);
  };

  return (
    <div
      className="h-full flex flex-col justify-between pt-8 pb-4 px-3 text-[#1F1619] font-sans text-xs select-none relative overflow-hidden"
      style={{
        backgroundImage:
          'url("/cotton-fibers.png"), radial-gradient(ellipse at 50% 24%, #FFFDF8 0%, #F5EBDC 66%, #EADAC2 100%)',
        backgroundSize: "220px 220px, cover",
      }}
    >
      {/* Archival Airmail Header */}
      <div className="relative z-10 flex items-center justify-between text-[9px] font-mono text-[#7A5642] border-b border-[#DFCBB0] pb-1.5">
        <span className="font-bold tracking-[0.14em] uppercase text-[#8E1C2E]">
          PAR AVION · 1924
        </span>
        <span className="px-1.5 py-0.5 rounded-full bg-white/75 border border-[#DEC9AC] text-[8px] font-bold uppercase tracking-wider text-[#7A5642]">
          {isOpen ? "Unsealed" : "Wax Sealed"}
        </span>
      </div>

      {/* Real Rendered Envelope <-> Real Handmade Ribbon Heirloom Stationery */}
      <div className="relative z-10 my-auto flex flex-col items-center justify-center min-h-[296px]">
        <AnimatePresence mode="wait">
          {isOpen ? (
            <motion.div
              key={`sheet-${variant}`}
              initial={{ opacity: 0, y: 14, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -10, scale: 0.96 }}
              transition={{ duration: 0.4, ease: EASE_OUT_EXPO }}
              className="w-[238px] h-[292px] relative overflow-hidden rounded-xl shadow-[0_18px_36px_-14px_rgba(68,36,24,0.34)]"
            >
              <div
                className="origin-top-left"
                style={{
                  width: 396,
                  transform: "scale(0.601)",
                }}
              >
                <LetterStationerySheet
                  variant={variant}
                  className="min-h-[486px] rounded-xl"
                >
                  <div className="space-y-4">
                    <div className="flex items-center justify-between text-[11px] font-mono uppercase tracking-[0.16em] opacity-70">
                      <span>NOV 10 · 11:42 PM</span>
                      <span>PRIVATE SEAL</span>
                    </div>
                    <p
                      className="text-[28px] leading-[1.32]"
                      style={{
                        fontFamily:
                          'var(--font-handwriting), "Caveat", cursive',
                      }}
                    >
                      My dearest,
                    </p>
                    <p
                      className="text-[24px] leading-[1.42]"
                      style={{
                        fontFamily:
                          'var(--font-handwriting), "Caveat", cursive',
                      }}
                    >
                      I still make two cups of chai by mistake every rainy
                      evening, and I caught myself looking at the exact same
                      crescent moon tonight wondering if you are too.
                    </p>
                    <div className="pt-3 flex items-center justify-between border-t border-current/15">
                      <span className="text-[11px] font-mono uppercase tracking-widest opacity-65">
                        MUMBAI → CALGARY
                      </span>
                      <span
                        className="text-[24px] font-semibold"
                        style={{
                          fontFamily:
                            'var(--font-handwriting), "Caveat", cursive',
                        }}
                      >
                        — Always yours
                      </span>
                    </div>
                  </div>
                </LetterStationerySheet>
              </div>
            </motion.div>
          ) : (
            <motion.div
              key={`env-${variant}`}
              initial={{ opacity: 0, y: 12, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -12, scale: 0.96 }}
              transition={{ duration: 0.4, ease: EASE_OUT_EXPO }}
              className="w-full space-y-3.5 px-0.5"
            >
              {/* Sealed Dispatch Meta Tag */}
              <div className="rounded-xl bg-white/80 backdrop-blur-xs border border-[#DFCBB0] px-3 py-2 flex items-center justify-between shadow-2xs">
                <div>
                  <span className="block font-mono text-[7.5px] uppercase tracking-widest text-[#8C6850]">
                    DELIVERED LETTER
                  </span>
                  <span className="font-heading font-bold text-[11.5px] text-[#2A1B16]">
                    For My Love · 11:42 PM
                  </span>
                </div>
                <span className="px-2 py-0.5 rounded-full bg-[#8E1C2E]/10 text-[#8E1C2E] font-mono text-[8px] font-bold">
                  E2EE
                </span>
              </div>

              {/* Actual Photorealistic Wax-Sealed Envelope with Rose Wax + Pressed Botanical Sprig */}
              <button
                type="button"
                onClick={handleToggle}
                aria-label="Break wax seal to preview letter"
                className="block w-full cursor-pointer focus:outline-none hover:scale-[1.015] active:scale-[0.985] transition-transform"
              >
                <EnvelopePreview
                  variant={variant}
                  reducedMotion={false}
                  compact={false}
                />
              </button>

              <p className="text-center font-mono text-[8.5px] text-[#7D5B45] tracking-wide">
                Tap the crimson wax seal to unfold the cotton letter
              </p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Bottom Stationery Theme Swatches + Open/Reseal Control */}
      <div className="relative z-10 pt-1.5 border-t border-[#DFCBB0] flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          {LETTER_STYLES.map((st) => (
            <button
              key={st.id}
              type="button"
              onClick={() => handlePickVariant(st.id)}
              aria-label={`Use ${st.label} stationery`}
              title={st.label}
              className={`w-4 h-4 rounded-full transition-transform cursor-pointer border border-black/15 ${
                variant === st.id
                  ? "ring-2 ring-[#8E1C2E] ring-offset-1 scale-110"
                  : "opacity-75 hover:opacity-100"
              }`}
              style={{ backgroundColor: st.dot }}
            />
          ))}
        </div>

        <button
          type="button"
          onClick={handleToggle}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#231715] text-white font-mono text-[8.5px] font-bold active:scale-95 transition-transform cursor-pointer shadow-xs"
        >
          {isOpen ? (
            <>
              <PikaIcon icon={RefreshDuoStrokeIcon} size={11} />
              <span>Reseal</span>
            </>
          ) : (
            <span>Break Seal</span>
          )}
        </button>
      </div>
    </div>
  );
}

/* ════════════════════════════════════════════════════════════════════════
   5. ACTUAL PHOTOREALISTIC MIXTAPE CASSETTE SHELL & J-CARD PREVIEW
   ════════════════════════════════════════════════════════════════════════ */
const MIXTAPE_SWATCHES = [
  { id: "clover", label: "Clover", dot: "#44754E" },
  { id: "gingham-red", label: "Rose", dot: "#E8527D" },
  { id: "blue-floral", label: "Sky", dot: "#4F86F7" },
  { id: "dark-star", label: "Nocturne", dot: "#2E1F18" },
];

const MIXTAPE_TRACKS = [
  { title: "Texas Sun", artist: "Khruangbin & Leon Bridges", duration: "4:12" },
  { title: "Sunsetz", artist: "Cigarettes After Sex", duration: "3:34" },
  { title: "Lover", artist: "Taylor Swift", duration: "3:41" },
];

export function RealMixtapePreview() {
  const [patternId, setPatternId] = useState("gingham-red");
  const [isPlaying, setIsPlaying] = useState(true);
  const [activeTrack, setActiveTrack] = useState(0);

  return (
    <div className="h-full flex flex-col justify-between pt-8 pb-4 px-3 bg-gradient-to-b from-[#FAF5EE] via-[#F6EEE4] to-[#EEE3D4] text-[#1F1619] font-sans text-xs select-none overflow-hidden">
      {/* Studio Deck Header */}
      <div className="flex items-center justify-between text-[9px] font-mono text-stone-600 border-b border-amber-900/15 pb-1.5">
        <span className="font-bold text-[#1F1619] flex items-center gap-1">
          <PikaIcon icon={VolumeTwoDuoStrokeIcon} size={13} className="text-[#E8527D]" />
          SIDE A · MIXTAPE
        </span>
        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200/80 text-[8px] font-bold text-emerald-700">
          <PikaIcon icon={HeadphonesDuoStrokeIcon} size={10} />
          SYNCED
        </span>
      </div>

      {/* Actual Photorealistic 3D CassetteShell (full-width container-query stage — zero collapse!) */}
      <div className="w-full py-1">
        <CassetteShell
          patternId={patternId}
          tapeTitle="Late Night Drive"
          recipientName="You"
          isPlaying={isPlaying}
          size="sm"
          className="w-full"
        />
      </div>

      {/* Analog Transport Progress Bar */}
      <div className="px-1 space-y-1">
        <div className="flex items-center justify-between font-mono text-[8px] text-[#7A6558] tabular-nums">
          <span className="font-bold text-[#1F1619] truncate max-w-[140px]">
            {MIXTAPE_TRACKS[activeTrack].title}
          </span>
          <span>01:42 / {MIXTAPE_TRACKS[activeTrack].duration}</span>
        </div>
        <div className="h-1.5 w-full rounded-full bg-amber-950/10 overflow-hidden">
          <div className="h-full w-[42%] rounded-full bg-gradient-to-r from-[#E8527D] to-[#C2325F]" />
        </div>
      </div>

      {/* Authentic Ruled J-Card Tracklist */}
      <div className="rounded-xl bg-[#FFFDF9] border border-amber-900/15 shadow-xs overflow-hidden">
        <div className="divide-y divide-[#F3D7DF]/70">
          {MIXTAPE_TRACKS.map((track, idx) => {
            const active = activeTrack === idx;
            return (
              <button
                key={track.title}
                type="button"
                onClick={() => {
                  setActiveTrack(idx);
                  setIsPlaying(true);
                }}
                className={`w-full px-2.5 py-1.5 flex items-center justify-between text-left transition-colors cursor-pointer ${
                  active ? "bg-[#FFF2F6]" : "hover:bg-stone-50"
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className={`font-mono text-[8.5px] font-bold tabular-nums w-3 shrink-0 ${
                      active ? "text-[#E8527D]" : "text-stone-400"
                    }`}
                  >
                    {idx + 1}.
                  </span>
                  <div className="min-w-0">
                    <span
                      className={`block font-sans text-[11px] leading-tight truncate ${
                        active ? "text-[#D93D6B] font-bold" : "text-[#1F1619] font-semibold"
                      }`}
                    >
                      {track.title}
                    </span>
                    <span className="block text-[8.5px] text-stone-500 truncate">
                      {track.artist}
                    </span>
                  </div>
                </div>
                <span className="font-mono text-[8.5px] text-stone-400 tabular-nums shrink-0 ml-2">
                  {track.duration}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Pattern Swatch + Play Controls */}
      <div className="pt-1.5 border-t border-amber-900/15 flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          {MIXTAPE_SWATCHES.map((swatch) => (
            <button
              key={swatch.id}
              type="button"
              onClick={() => setPatternId(swatch.id)}
              aria-label={`Use ${swatch.label} cassette pattern`}
              className={`w-4 h-4 rounded-full transition-transform cursor-pointer border border-black/15 ${
                patternId === swatch.id
                  ? "ring-2 ring-[#1F1619] ring-offset-1 scale-110"
                  : "opacity-75 hover:opacity-100"
              }`}
              style={{ backgroundColor: swatch.dot }}
            />
          ))}
        </div>

        <button
          type="button"
          onClick={() => setIsPlaying((p) => !p)}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#1F1619] text-white font-mono text-[8.5px] font-bold active:scale-95 transition-transform cursor-pointer shadow-xs"
        >
          {isPlaying ? (
            <>
              <PikaIcon icon={PauseCircleDuoStrokeIcon} size={12} />
              <span>Pause</span>
            </>
          ) : (
            <>
              <PikaIcon icon={PlayCircleDuoStrokeIcon} size={12} />
              <span>Play</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}

/* ════════════════════════════════════════════════════════════════════════
   6. EDITORIAL DARK AI VIBE JUDGE ARBITER WITH BORDER-BEAM
   ════════════════════════════════════════════════════════════════════════ */
const TRIBUNAL_CASES = [
  {
    docket: "0108",
    topic: "Who actually starts the 1 AM snack raids on call?",
    partyAShare: 16,
    partyBShare: 84,
    verdictLabel: "84% LIABLE · PARTNER",
    reasoning: "Timestamped receipts show Partner mentioned Maggi first 4 nights running.",
    decree: "Partner owes surprise dessert on Friday night's date.",
  },
  {
    docket: "0109",
    topic: "Who gets veto rights over tonight's movie pick?",
    partyAShare: 72,
    partyBShare: 28,
    verdictLabel: "72% FAVORED · YOU",
    reasoning: "You compromised on last week's thriller without a single complaint.",
    decree: "You pick tonight; Partner holds double-veto next weekend.",
  },
];

export function FuturisticVibeJudgePreview() {
  const [caseIdx, setCaseIdx] = useState(0);
  const current = TRIBUNAL_CASES[caseIdx];

  return (
    <div
      className="h-full flex flex-col justify-between pt-8 pb-4 px-3 text-white font-sans text-xs select-none relative overflow-hidden"
      style={{
        background:
          "radial-gradient(ellipse at 18% 12%, rgba(255,94,142,0.22), transparent 52%), radial-gradient(ellipse at 85% 86%, rgba(79,134,247,0.20), transparent 52%), linear-gradient(180deg, #130E19 0%, #09070F 100%)",
      }}
    >
      {/* Top Telemetry Bar */}
      <div className="relative z-10 flex items-center justify-between text-[9px] font-mono border-b border-white/10 pb-2">
        <span className="flex items-center gap-1.5 text-rose-200 font-bold tracking-wider">
          <PikaIcon icon={Ai01DuoStrokeIcon} size={13} className="text-[#FF5E8E]" />
          ARBITER // {current.docket}
        </span>
        <span className="inline-flex items-center gap-1.5 px-1.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-400/25 text-[8px] text-emerald-300 font-bold tracking-wider">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
          VERDICT READY
        </span>
      </div>

      {/* Main Tribunal Display — Tightly Composed with Sealed Testimony + Verdict */}
      <div className="relative z-10 my-auto space-y-2.5">
        {/* Dual Sealed Blind-Lock Briefs with Encrypted Preview Lines */}
        <div className="grid grid-cols-2 gap-1.5">
          <div className="rounded-xl bg-white/[0.045] border border-rose-400/25 p-2 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[8px] font-bold text-rose-200">
                YOU
              </span>
              <span className="inline-flex items-center gap-0.5 font-mono text-[7px] text-rose-300/90 bg-rose-500/15 px-1.5 py-0.5 rounded-full">
                <PikaIcon icon={LockCloseDuoStrokeIcon} size={9} /> SEALED
              </span>
            </div>
            <div className="space-y-1 opacity-45">
              <div className="h-1.5 w-full rounded-full bg-rose-200/50" />
              <div className="h-1.5 w-3/4 rounded-full bg-rose-200/35" />
            </div>
          </div>

          <div className="rounded-xl bg-white/[0.045] border border-sky-400/25 p-2 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[8px] font-bold text-sky-200">
                PARTNER
              </span>
              <span className="inline-flex items-center gap-0.5 font-mono text-[7px] text-sky-300/90 bg-sky-500/15 px-1.5 py-0.5 rounded-full">
                <PikaIcon icon={LockCloseDuoStrokeIcon} size={9} /> SEALED
              </span>
            </div>
            <div className="space-y-1 opacity-45">
              <div className="h-1.5 w-11/12 rounded-full bg-sky-200/50" />
              <div className="h-1.5 w-2/3 rounded-full bg-sky-200/35" />
            </div>
          </div>
        </div>

        {/* Luminous BorderBeam Verdict Core */}
        <BorderBeam
          size="md"
          colorVariant="candy"
          theme="dark"
          duration={4.2}
          strength={0.9}
          borderRadius={16}
          className="w-full"
        >
          <div className="w-full rounded-2xl bg-[#151120]/95 border border-white/12 p-3 space-y-2.5">
            <AnimatePresence mode="wait">
              <motion.div
                key={current.docket}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.24, ease: EASE_OUT_EXPO }}
                className="space-y-2.5"
              >
                <p className="font-heading font-bold text-[12px] leading-snug text-white">
                  &ldquo;{current.topic}&rdquo;
                </p>

                {/* Dual-Party Precision Equilibrium Gauge */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between font-mono text-[8px] tabular-nums">
                    <span className="text-rose-300 font-bold">
                      YOU {current.partyAShare}%
                    </span>
                    <span className="text-sky-300 font-bold">
                      PARTNER {current.partyBShare}%
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-white/10 overflow-hidden flex p-[1px]">
                    <motion.div
                      className="h-full bg-gradient-to-r from-[#FF5E8E] to-[#FF87AB] rounded-l-full"
                      initial={false}
                      animate={{ width: `${current.partyAShare}%` }}
                      transition={{ type: "spring", stiffness: 260, damping: 24 }}
                    />
                    <motion.div
                      className="h-full bg-gradient-to-r from-[#659BFF] to-[#4F86F7] rounded-r-full"
                      initial={false}
                      animate={{ width: `${current.partyBShare}%` }}
                      transition={{ type: "spring", stiffness: 260, damping: 24 }}
                    />
                  </div>
                </div>

                {/* Reasoning & Official Peace Decree */}
                <div className="pt-2 border-t border-white/10 space-y-1.5">
                  <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#FF5E8E]/18 border border-[#FF5E8E]/40 font-mono text-[8px] font-bold tracking-wider text-rose-200 tabular-nums">
                    <PikaIcon
                      icon={SparkleAi01DuoStrokeIcon}
                      size={11}
                      className="text-[#FF5E8E]"
                    />
                    {current.verdictLabel}
                  </div>
                  <p className="text-[9.5px] text-stone-400 leading-snug">
                    {current.reasoning}
                  </p>
                  <div className="rounded-lg bg-white/[0.05] border border-white/10 px-2.5 py-1.5">
                    <span className="block font-mono text-[7px] uppercase tracking-widest text-sky-300/90 font-bold">
                      PEACE DECREE
                    </span>
                    <p className="text-[10px] text-white/95 font-medium leading-snug">
                      {current.decree}
                    </p>
                  </div>
                </div>
              </motion.div>
            </AnimatePresence>
          </div>
        </BorderBeam>
      </div>

      {/* Footer Switcher */}
      <div className="relative z-10 pt-2 border-t border-white/10 flex items-center justify-between text-[8.5px] font-mono text-stone-400">
        <span>BLIND-LOCK COURT</span>
        <button
          type="button"
          onClick={() => setCaseIdx((prev) => (prev + 1) % TRIBUNAL_CASES.length)}
          className="px-2.5 py-1 rounded-lg bg-white/12 hover:bg-white/20 text-white font-bold active:scale-95 transition-transform cursor-pointer"
        >
          Next Case →
        </button>
      </div>
    </div>
  );
}

/* ════════════════════════════════════════════════════════════════════════
   7. REAL PHOTOREALISTIC GLASS GRATITUDE JAR PREVIEW
   ════════════════════════════════════════════════════════════════════════ */
const GRATITUDE_SLIPS = [
  {
    author: "Partner · Today",
    note: "When you fell asleep on our call and I could just hear you breathing peacefully.",
    tint: "bg-[#FDF2F5] border-[#F3C0CE]",
    dot: "#E8527D",
  },
  {
    author: "You · Yesterday",
    note: "Thank you for walking me through my morning coffee even across three time zones.",
    tint: "bg-[#FFFCEE] border-[#EEDB9F]",
    dot: "#D49B27",
  },
  {
    author: "Partner · Last Sunday",
    note: "You remembered my exact chai order without asking once.",
    tint: "bg-[#F3F9FD] border-[#BCDCF2]",
    dot: "#4F86F7",
  },
];

export function GratitudeJarPreview() {
  const [idx, setIdx] = useState(0);
  const active = GRATITUDE_SLIPS[idx];

  return (
    <div
      className="h-full flex flex-col justify-between pt-8 pb-4 px-3.5 text-[#1F1619] font-sans text-xs select-none relative overflow-hidden"
      style={{
        background:
          "radial-gradient(ellipse at 50% 26%, #FFFFFF 0%, #FFF9EE 58%, #F7ECD8 100%)",
      }}
    >
      {/* Header */}
      <div className="relative z-10 flex items-center justify-between text-[9.5px] font-mono text-amber-950 border-b border-amber-900/12 pb-1.5">
        <span className="font-bold flex items-center gap-1.5">
          <PikaIcon icon={StarDuoStrokeIcon} size={13} className="text-amber-600" />
          Gratitude Jar
        </span>
        <span className="tabular-nums text-[8.5px] px-2 py-0.5 rounded-full bg-amber-100/80 border border-amber-300/60 font-bold text-amber-900">
          42 slips
        </span>
      </div>

      {/* Real Photorealistic Glass Apothecary Jar with Cork, Twine Bow, Botanical Sprig & Folded Slips */}
      <div className="relative z-10 flex items-center justify-center h-[168px] my-0.5">
        {/* Soft warm shelf glow beneath jar */}
        <div
          aria-hidden
          className="absolute bottom-2 w-36 h-6 rounded-full bg-amber-900/12 blur-md pointer-events-none"
        />
        <div
          className="origin-center"
          style={{ transform: "scale(1.18)" }}
        >
          <RealGlassJarPreview count={16} />
        </div>
      </div>

      {/* Unfolded Drawn Cotton Memory Slip */}
      <div className="relative z-10">
        <AnimatePresence mode="wait">
          <motion.div
            key={idx}
            initial={{ opacity: 0, y: 10, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.97 }}
            transition={{ duration: 0.28, ease: EASE_OUT_EXPO }}
            className={`relative p-3 rounded-2xl border shadow-[0_10px_22px_-12px_rgba(92,58,28,0.24)] space-y-1 overflow-hidden ${active.tint}`}
          >
            {/* Subtle folded-paper crease line */}
            <div
              aria-hidden
              className="absolute inset-x-0 top-1/2 h-px bg-black/[0.04] pointer-events-none"
            />
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-[8px] font-mono uppercase tracking-wider font-bold text-[#736065]">
                <span
                  className="w-1.5 h-1.5 rounded-full"
                  style={{ backgroundColor: active.dot }}
                />
                {active.author}
              </span>
              <span className="font-mono text-[7.5px] text-[#9A858B] tabular-nums">
                #{42 - idx}
              </span>
            </div>
            <p className="font-sans font-medium text-[11.5px] leading-[1.45] text-[#22171A] relative z-10">
              &ldquo;{active.note}&rdquo;
            </p>
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Footer */}
      <div className="relative z-10 pt-2 border-t border-amber-900/12 flex items-center justify-between text-[8.5px] font-mono text-amber-950/80">
        <span>Folded daily</span>
        <button
          type="button"
          onClick={() => setIdx((p) => (p + 1) % GRATITUDE_SLIPS.length)}
          className="px-2.5 py-1 rounded-lg bg-[#5A3418] hover:bg-[#462710] text-white font-bold active:scale-95 transition-transform cursor-pointer shadow-xs"
        >
          Draw Slip ✦
        </button>
      </div>
    </div>
  );
}

/* ════════════════════════════════════════════════════════════════════════
   8. DAILY MOOD SANCTUARY & TWO-CITY DISTANCE COMPASS (Zero Empty Void)
   ════════════════════════════════════════════════════════════════════════ */
export function DailySanctuaryPreview() {
  const [pulsed, setPulsed] = useState(false);

  return (
    <div className="h-full flex flex-col justify-between pt-8 pb-4 px-3 bg-gradient-to-b from-[#EAF4FF] via-[#F7F5FF] to-[#FFF1F6] text-[#1F1619] font-sans text-xs select-none relative overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between text-[9.5px] font-mono text-[#4B586B] border-b border-sky-200/80 pb-1.5">
        <span className="font-bold flex items-center gap-1.5 text-[#1E4B8A]">
          <PikaIcon icon={MapPinDuoStrokeIcon} size={13} className="text-[#4F86F7]" />
          Two Cities
        </span>
        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-white/85 border border-sky-200/80 text-[8px] font-bold text-sky-700">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
          LIVE SYNC
        </span>
      </div>

      {/* Atmospheric Dual-Timezone Distance Arc Horizon Card */}
      <div
        className="rounded-2xl p-2.5 text-white relative overflow-hidden shadow-[0_12px_24px_-12px_rgba(30,52,110,0.45)] border border-white/15"
        style={{
          background:
            "radial-gradient(ellipse at 20% 20%, rgba(255,112,158,0.34), transparent 55%), radial-gradient(ellipse at 85% 30%, rgba(79,134,247,0.38), transparent 58%), linear-gradient(135deg, #1B1A33 0%, #152445 100%)",
        }}
      >
        <div className="flex items-center justify-between font-mono text-[8px] text-white/75">
          <span>MUMBAI · IST</span>
          <span>CALGARY · MST</span>
        </div>
        <div className="flex items-baseline justify-between font-heading font-bold text-[15px] tracking-tight tabular-nums mt-0.5">
          <span>9:41 PM</span>
          <span className="font-mono text-[8px] font-semibold px-2 py-0.5 rounded-full bg-white/12 border border-white/15 text-rose-200">
            12,180 km
          </span>
          <span>10:11 AM</span>
        </div>

        {/* Glowing Curved Connection Arc SVG */}
        <svg viewBox="0 0 220 34" className="w-full h-7 mt-0.5" fill="none">
          <defs>
            <linearGradient id="cityArcGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#FF7AA8" />
              <stop offset="50%" stopColor="#E4B8FF" />
              <stop offset="100%" stopColor="#69A7FF" />
            </linearGradient>
          </defs>
          <path
            d="M 14 27 Q 110 -4 206 27"
            stroke="url(#cityArcGrad)"
            strokeWidth="2"
            strokeDasharray="4 4"
            strokeLinecap="round"
          />
          <circle cx="14" cy="27" r="4" fill="#FF7AA8" />
          <circle cx="206" cy="27" r="4" fill="#69A7FF" />
          <circle cx="110" cy="11.5" r="5" fill="#1B1A33" stroke="#FF8EB4" strokeWidth="1.5" />
          <circle cx="110" cy="11.5" r="2" fill="#FF8EB4" />
        </svg>
      </div>

      {/* Two Atmospheric City Cards */}
      <div className="space-y-2">
        <div className="p-2.5 rounded-2xl bg-gradient-to-r from-[#FFFDFD] to-[#FFF2F6] border border-[#F3C8D7] shadow-2xs space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="font-heading font-bold text-[11.5px] text-[#1F1619] flex items-center gap-1.5">
              <span className="w-6 h-6 rounded-lg bg-amber-50 border border-amber-200/70 flex items-center justify-center">
                <PikaIcon icon={SunDuoStrokeIcon} size={13} className="text-amber-500" />
              </span>
              Your City
            </span>
            <span className="text-[9.5px] font-mono font-bold text-[#59474C] tabular-nums">
              31°C · Clear
            </span>
          </div>
          <div className="flex items-center justify-between text-[8.5px] font-mono">
            <span className="text-[#7D666D]">Current mood</span>
            <span className="px-2 py-0.5 rounded-full bg-[#FFE8F0] text-[#C93460] font-bold">
              Missing you
            </span>
          </div>
        </div>

        <div className="p-2.5 rounded-2xl bg-gradient-to-r from-[#FDFEFF] to-[#EDF5FF] border border-sky-200/90 shadow-2xs space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="font-heading font-bold text-[11.5px] text-[#1F1619] flex items-center gap-1.5">
              <span className="w-6 h-6 rounded-lg bg-sky-50 border border-sky-200/70 flex items-center justify-center">
                <PikaIcon icon={SnowflakeDuoStrokeIcon} size={13} className="text-[#4F86F7]" />
              </span>
              Partner&apos;s City
            </span>
            <span className="text-[9.5px] font-mono font-bold text-[#59474C] tabular-nums">
              18°C · Crisp
            </span>
          </div>
          <div className="flex items-center justify-between text-[8.5px] font-mono">
            <span className="text-[#627285]">Current mood</span>
            <span className="px-2 py-0.5 rounded-full bg-sky-100/90 text-sky-800 font-bold">
              Warm tea &amp; cozy
            </span>
          </div>
        </div>
      </div>

      {/* Shared Emotional Battery + Interactive Pulse */}
      <div className="p-2.5 rounded-xl bg-white/95 border border-[#E8D6DF] shadow-2xs space-y-1.5">
        <div className="flex items-center justify-between text-[8.5px] font-mono font-bold text-[#1F1619]">
          <span className="flex items-center gap-1">
            <PikaIcon
              icon={BatteryThreeCellDuoStrokeIcon}
              size={13}
              className="text-[#E8527D]"
            />
            Emotional Battery
          </span>
          <button
            type="button"
            onClick={() => setPulsed((p) => !p)}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FFF0F4] hover:bg-[#FFE3EC] text-[#D13D68] text-[8px] font-bold active:scale-95 transition-transform cursor-pointer"
          >
            <PikaIcon icon={HeartDuoStrokeIcon} size={10} />
            {pulsed ? "Pulse Sent!" : "100%"}
          </button>
        </div>
        <div className="w-full h-1.5 rounded-full bg-stone-100 overflow-hidden">
          <div className="w-full h-full bg-gradient-to-r from-[#FF5E8E] via-[#A968F5] to-[#4F86F7] rounded-full" />
        </div>
      </div>
    </div>
  );
}
