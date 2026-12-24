"use client";

import React, { type ReactNode } from "react";

export type StationeryVariant = "classic" | "velvet" | "kraft" | "midnight";

export interface StationeryTheme {
  id: StationeryVariant;
  name: string;
  subtitle: string;
  paperBg: string;
  paperEdge: string;
  borderInk: string;
  textInk: string;
  mutedInk: string;
  swatchBg: string;
  swatchBorder: string;
}

export const STATIONERY_THEMES: Record<StationeryVariant, StationeryTheme> = {
  classic: {
    id: "classic",
    name: "Ribbon Heirloom",
    subtitle: "Warm cotton paper with hand-drawn crimson ribbon bow",
    paperBg: "linear-gradient(175deg, #F6F0E4 0%, #EFE6D5 58%, #E9DEC9 100%)",
    paperEdge: "#D9CCB6",
    borderInk: "#A61C2B",
    textInk: "#4A181F",
    mutedInk: "#8A6B5C",
    swatchBg: "#F4EDE0",
    swatchBorder: "#A61C2B",
  },
  velvet: {
    id: "velvet",
    name: "Pressed Rose",
    subtitle: "Blush cotton stationery with delicate rose corners",
    paperBg: "linear-gradient(175deg, #FFF9FB 0%, #FFF0F4 60%, #FCE6EE 100%)",
    paperEdge: "#F2C6D6",
    borderInk: "#E8527D",
    textInk: "#4C1A2B",
    mutedInk: "#945B71",
    swatchBg: "#FFF2F6",
    swatchBorder: "#E8527D",
  },
  kraft: {
    id: "kraft",
    name: "Vintage Linen",
    subtitle: "Toasted archival linen with fine sepia pen framing",
    paperBg: "linear-gradient(175deg, #F3E9D6 0%, #ECDEC3 58%, #E2CFAF 100%)",
    paperEdge: "#CEB892",
    borderInk: "#8C5432",
    textInk: "#3A2315",
    mutedInk: "#7B5D45",
    swatchBg: "#EFE2C8",
    swatchBorder: "#8C5432",
  },
  midnight: {
    id: "midnight",
    name: "Candlelight",
    subtitle: "Deep espresso velvet with antique champagne gold",
    paperBg:
      "radial-gradient(ellipse at 50% 0%, rgba(255, 214, 150, 0.12), transparent 62%), linear-gradient(175deg, #24191D 0%, #1B1216 100%)",
    paperEdge: "rgba(218, 181, 122, 0.28)",
    borderInk: "#DAB57A",
    textInk: "#F6E9D2",
    mutedInk: "rgba(235, 210, 172, 0.68)",
    swatchBg: "#21161A",
    swatchBorder: "#DAB57A",
  },
};

export function resolveStationeryVariant(variant?: string | null): StationeryVariant {
  if (variant === "velvet" || variant === "kraft" || variant === "midnight") {
    return variant;
  }
  return "classic";
}

/**
 * Hand-drawn illustrated stationery frame overlay.
 * Scales seamlessly to any letter height using vectorEffect="non-scaling-stroke"
 * on the side rails and fixed-aspect crisp crests at the top & corners.
 */
function StationeryBorderOverlay({
  variant,
  stroke,
}: {
  variant: StationeryVariant;
  stroke: string;
}) {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-[10px] sm:inset-[14px] select-none"
    >
      {/* Full-perimeter hand-drawn wavy double frame */}
      <svg
        viewBox="0 0 400 520"
        preserveAspectRatio="none"
        className="w-full h-full overflow-visible"
        fill="none"
      >
        {variant === "classic" && (
          <>
            {/* Outer hand-drawn wavy frame with gap at top-center for the tied bow */}
            <path
              d="M 162 12 C 132 9, 98 15, 66 11 C 42 9, 22 13, 12 12 C 14 48, 8 102, 13 158 C 17 216, 9 278, 13 340 C 16 402, 9 456, 12 508 C 68 504, 134 512, 200 508 C 266 504, 332 512, 388 508 C 385 456, 392 402, 387 340 C 383 278, 391 216, 387 158 C 382 102, 390 48, 388 12 C 378 13, 358 9, 334 11 C 302 15, 268 9, 238 12"
              stroke={stroke}
              strokeWidth="2.1"
              strokeLinecap="round"
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
            {/* Inner subtle intertwined wavy ribbon line */}
            <path
              d="M 165 18 C 134 21, 102 15, 68 18 C 44 20, 26 16, 18 18 C 16 54, 22 108, 18 164 C 14 220, 22 282, 18 344 C 15 400, 22 452, 18 502 C 74 506, 138 498, 200 502 C 262 506, 326 498, 382 502 C 384 452, 378 400, 382 344 C 386 282, 378 220, 382 164 C 386 108, 378 54, 382 18 C 374 16, 356 20, 332 18 C 298 15, 266 21, 235 18"
              stroke={stroke}
              strokeWidth="1.25"
              strokeOpacity="0.82"
              strokeLinecap="round"
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
          </>
        )}

        {variant === "velvet" && (
          <>
            <path
              d="M 164 14 C 122 10, 68 16, 16 14 C 18 96, 12 190, 16 260 C 12 330, 18 424, 16 506 C 84 503, 146 509, 200 506 C 254 503, 316 509, 384 506 C 382 424, 388 330, 384 260 C 388 190, 382 96, 384 14 C 332 16, 278 10, 236 14"
              stroke={stroke}
              strokeWidth="1.8"
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
            />
            <rect
              x="22"
              y="22"
              width="356"
              height="476"
              rx="6"
              stroke={stroke}
              strokeWidth="1"
              strokeOpacity="0.45"
              strokeDasharray="4 4"
              vectorEffect="non-scaling-stroke"
            />
          </>
        )}

        {variant === "kraft" && (
          <>
            <rect
              x="12"
              y="12"
              width="376"
              height="496"
              rx="2"
              stroke={stroke}
              strokeWidth="1.8"
              strokeOpacity="0.85"
              vectorEffect="non-scaling-stroke"
            />
            <rect
              x="19"
              y="19"
              width="362"
              height="482"
              rx="1"
              stroke={stroke}
              strokeWidth="1"
              strokeOpacity="0.5"
              vectorEffect="non-scaling-stroke"
            />
          </>
        )}

        {variant === "midnight" && (
          <>
            <path
              d="M 168 14 L 16 14 L 16 506 L 384 506 L 384 14 L 232 14"
              stroke={stroke}
              strokeWidth="1.6"
              strokeOpacity="0.82"
              vectorEffect="non-scaling-stroke"
            />
            <path
              d="M 174 21 L 23 21 L 23 499 L 377 499 L 377 21 L 226 21"
              stroke={stroke}
              strokeWidth="0.9"
              strokeOpacity="0.48"
              vectorEffect="non-scaling-stroke"
            />
          </>
        )}
      </svg>

      {/* Fixed-aspect crisp hand-drawn top crest (never distorts with letter height!) */}
      <div className="absolute -top-[9px] left-1/2 -translate-x-1/2 flex items-center justify-center">
        {variant === "classic" && (
          <svg width="86" height="44" viewBox="0 0 86 44" fill="none">
            {/* Left & right ribbon loops matching the handmade bow reference */}
            <path
              d="M 43 17 C 34 6, 17 5, 16 15 C 15 24, 31 24, 43 18 Z"
              stroke={stroke}
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              fill={stroke}
              fillOpacity="0.06"
            />
            <path
              d="M 43 17 C 52 6, 69 5, 70 15 C 71 24, 55 24, 43 18 Z"
              stroke={stroke}
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              fill={stroke}
              fillOpacity="0.06"
            />
            {/* Inner loop creases */}
            <path
              d="M 38 17 C 31 13, 24 13, 22 16"
              stroke={stroke}
              strokeWidth="1.3"
              strokeLinecap="round"
            />
            <path
              d="M 48 17 C 55 13, 62 13, 64 16"
              stroke={stroke}
              strokeWidth="1.3"
              strokeLinecap="round"
            />
            {/* Hanging ribbon tails */}
            <path
              d="M 40 20 C 35 28, 30 34, 24 40"
              stroke={stroke}
              strokeWidth="2.1"
              strokeLinecap="round"
            />
            <path
              d="M 46 20 C 51 28, 56 34, 62 40"
              stroke={stroke}
              strokeWidth="2.1"
              strokeLinecap="round"
            />
            {/* Center knot */}
            <ellipse
              cx="43"
              cy="17.5"
              rx="4.6"
              ry="4.2"
              fill={stroke}
            />
          </svg>
        )}

        {variant === "velvet" && (
          <svg width="78" height="36" viewBox="0 0 78 36" fill="none">
            <path
              d="M 39 14 C 31 5, 18 7, 19 15 C 20 22, 32 21, 39 16 C 46 21, 58 22, 59 15 C 60 7, 47 5, 39 14 Z"
              stroke={stroke}
              strokeWidth="1.9"
              strokeLinejoin="round"
              fill={stroke}
              fillOpacity="0.08"
            />
            <path
              d="M 39 24 C 36.5 21.5, 32 18.8, 32 15.8 C 32 13.8, 33.6 12.6, 35.4 12.6 C 36.9 12.6, 38.2 13.5, 39 14.8 C 39.8 13.5, 41.1 12.6, 42.6 12.6 C 44.4 12.6, 46 13.8, 46 15.8 C 46 18.8, 41.5 21.5, 39 24 Z"
              fill={stroke}
            />
          </svg>
        )}

        {variant === "midnight" && (
          <svg width="68" height="32" viewBox="0 0 68 32" fill="none">
            <path
              d="M 34 4 L 36.6 13.4 L 46 16 L 36.6 18.6 L 34 28 L 31.4 18.6 L 22 16 L 31.4 13.4 Z"
              fill={stroke}
              fillOpacity="0.9"
            />
            <circle cx="14" cy="16" r="1.6" fill={stroke} fillOpacity="0.7" />
            <circle cx="54" cy="16" r="1.6" fill={stroke} fillOpacity="0.7" />
          </svg>
        )}
      </div>

      {/* Subtle corner ornaments for Vintage Linen & Pressed Rose */}
      {(variant === "velvet" || variant === "kraft") && (
        <>
          <span
            className="absolute top-[16px] left-[16px] text-[11px] leading-none opacity-65"
            style={{ color: stroke }}
          >
            ✦
          </span>
          <span
            className="absolute top-[16px] right-[16px] text-[11px] leading-none opacity-65"
            style={{ color: stroke }}
          >
            ✦
          </span>
          <span
            className="absolute bottom-[16px] left-[16px] text-[11px] leading-none opacity-65"
            style={{ color: stroke }}
          >
            ✦
          </span>
          <span
            className="absolute bottom-[16px] right-[16px] text-[11px] leading-none opacity-65"
            style={{ color: stroke }}
          >
            ✦
          </span>
        </>
      )}
    </div>
  );
}

export function LetterStationerySheet({
  variant = "classic",
  candle = false,
  className = "",
  children,
}: {
  variant?: string | null;
  candle?: boolean;
  className?: string;
  children: ReactNode;
}) {
  const key = resolveStationeryVariant(variant);
  const base = STATIONERY_THEMES[key];
  const activePaperBg = candle
    ? "radial-gradient(ellipse at 50% 0%, rgba(255, 208, 132, 0.14), transparent 60%), linear-gradient(175deg, #211710 0%, #18100A 100%)"
    : base.paperBg;
  const activeBorderInk = candle ? "#D9B06C" : base.borderInk;
  const activeTextInk = candle ? "#F5E4C6" : base.textInk;
  const activeEdge = candle ? "rgba(217, 176, 108, 0.22)" : base.paperEdge;

  return (
    <div
      className={`relative rounded-[4px] border transition-colors duration-300 ${className}`}
      style={{
        backgroundImage: candle
          ? activePaperBg
          : `url("/cotton-fibers.png"), ${activePaperBg}`,
        backgroundSize: candle ? "cover" : "280px 280px, cover",
        borderColor: activeEdge,
        color: activeTextInk,
        boxShadow: candle
          ? "0 26px 64px -18px rgba(0, 0, 0, 0.72), inset 0 0 42px rgba(0,0,0,0.4)"
          : "0 20px 48px -20px rgba(74, 38, 32, 0.24), 0 2px 6px rgba(74, 38, 32, 0.08), inset 0 0 36px rgba(154, 122, 82, 0.09)",
      }}
    >
      <StationeryBorderOverlay variant={key} stroke={activeBorderInk} />
      <div className="relative z-10 px-8 pt-14 pb-10 sm:px-12 sm:pt-16 sm:pb-12">
        {children}
      </div>
    </div>
  );
}
