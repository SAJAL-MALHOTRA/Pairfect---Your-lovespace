"use client";

import React from "react";
import NextImage from "next/image";
import { motion } from "framer-motion";
import type { StripStyleKey } from "@/lib/booth/strip-canvas-renderer";

const DEFAULT_STRIP_PHOTOS = [
  { src: "/booth/couple-heart.jpg", alt: "Couple making a finger heart in the booth", frame: "01" },
  { src: "/booth/couple-cozy.jpg", alt: "Couple smiling closely together", frame: "02" },
  { src: "/booth/couple-peace.jpg", alt: "Couple posing with peace signs", frame: "03" },
];

const EASE_OUT: [number, number, number, number] = [0.23, 1, 0.32, 1];

function MiniBeanSticker({
  fill = "#FFD1E0",
  stroke = "#492133",
  size = 25,
  className = "",
}: {
  fill?: string;
  stroke?: string;
  size?: number;
  className?: string;
}) {
  return (
    <svg
      width={size}
      height={Math.round(size * 0.88)}
      viewBox="0 0 44 38"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <ellipse cx="22" cy="19" rx="20" ry="17" fill="#FFFFFF" />
      <ellipse cx="22" cy="19" rx="16.5" ry="13.5" fill={fill} stroke={stroke} strokeWidth="2.4" />
      <circle cx="16.5" cy="17.5" r="1.9" fill={stroke} />
      <circle cx="27.5" cy="17.5" r="1.9" fill={stroke} />
      <ellipse cx="13" cy="20.5" rx="2.7" ry="1.6" fill="#E8527D" fillOpacity="0.45" />
      <ellipse cx="31" cy="20.5" rx="2.7" ry="1.6" fill="#E8527D" fillOpacity="0.45" />
      <path d="M19.2 20.5C20.2 22.3 23.8 22.3 24.8 20.5" stroke={stroke} strokeWidth="1.9" strokeLinecap="round" />
    </svg>
  );
}

function MiniRibbonBow({
  fill = "#FFB3C9",
  stroke = "#E8527D",
  size = 20,
  className = "",
}: {
  fill?: string;
  stroke?: string;
  size?: number;
  className?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 32"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <path d="M18 14C11 6 3 12 6 19C9 23 15 19 18 16Z" fill={fill} stroke={stroke} strokeWidth="2.1" strokeLinejoin="round" />
      <path d="M18 14C25 6 33 12 30 19C27 23 21 19 18 16Z" fill={fill} stroke={stroke} strokeWidth="2.1" strokeLinejoin="round" />
      <path d="M16 17L11 27M20 17L25 27" stroke={stroke} strokeWidth="2.2" strokeLinecap="round" />
      <circle cx="18" cy="15.5" r="3.4" fill="#FFE8F0" stroke={stroke} strokeWidth="2" />
    </svg>
  );
}

function MiniHeartSticker({
  fill = "#FF6F96",
  stroke = "#FFFFFF",
  size = 17,
  className = "",
}: {
  fill?: string;
  stroke?: string;
  size?: number;
  className?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 28 28"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <path
        d="M14 23.5C14 23.5 4 17.2 4 10.6C4 7.3 6.5 5 9.5 5C11.4 5 13 6 14 7.5C15 6 16.6 5 18.5 5C21.5 5 24 7.3 24 10.6C24 17.2 14 23.5 14 23.5Z"
        fill={fill}
        stroke={stroke}
        strokeWidth="2.3"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function getPreviewDateLabel(): string {
  const now = new Date();
  return now
    .toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
    .toUpperCase();
}

export interface BoothStripPreviewProps {
  styleKey: StripStyleKey;
  filterCss: string;
  filterLabel?: string;
  dateLabel?: string;
  photos?: { src: string; alt: string; frame: string }[];
  reducedMotion?: boolean;
  compact?: boolean;
  className?: string;
}

export function BoothStripPreview({
  styleKey,
  filterCss,
  dateLabel = getPreviewDateLabel(),
  photos = DEFAULT_STRIP_PHOTOS,
  reducedMotion = false,
  compact = false,
  className = "",
}: BoothStripPreviewProps) {
  const stickerPop = (delay = 0, targetRotate = 0) =>
    reducedMotion
      ? {}
      : {
          initial: { opacity: 0, scale: 0.88, rotate: targetRotate - 7 },
          animate: { opacity: 1, scale: 1, rotate: targetRotate },
          transition: { duration: 0.26, delay, ease: EASE_OUT },
        };

  // Consistent aspect & dimensions across all 6 collectible themes (prevents layout height jump!)
  const widthClass = compact ? "w-[126px] sm:w-[134px]" : "w-[164px] sm:w-[172px]";
  const safePhotos = photos.length >= 3 ? photos : DEFAULT_STRIP_PHOTOS;

  if (styleKey === "strawberry_cafe") {
    return (
      <div
        className={`relative ${widthClass} rounded-[10px] bg-[#FFF4F7] border border-[#F6C4D4] shadow-[0_20px_42px_rgba(0,0,0,0.46)] overflow-hidden select-none ${className}`}
        style={{
          backgroundImage: "radial-gradient(rgba(255, 134, 168, 0.22) 1.1px, transparent 1.1px)",
          backgroundSize: "14px 14px",
        }}
      >
        {/* 9-stripe Strawberry Café Awning (matches canvas 1:1) */}
        <div className="relative h-4 w-full flex overflow-hidden">
          {Array.from({ length: 9 }).map((_, i) => (
            <div
              key={i}
              className={`flex-1 h-full rounded-b-full border-b border-[#F2A6BD] ${
                i % 2 === 0 ? "bg-[#FF759B]" : "bg-[#FFFDFE]"
              }`}
            />
          ))}
        </div>

        {/* Puffy Rose-Outlined PAIRFECT Header */}
        <div className="pt-1 pb-1 text-center">
          <span
            className="font-heading text-[12px] font-black tracking-[0.14em] text-white"
            style={{
              WebkitTextStroke: "2.4px #E8527D",
              paintOrder: "stroke fill",
            }}
          >
            PAIRFECT
          </span>
        </div>

        {/* 3 Distinct Cutesy Cutout Frames (matches canvas 1:1) */}
        <div className="relative px-2.5 space-y-1.5 pb-1.5">
          {/* Frame 1: Rounded Polaroid */}
          <div className="relative p-[2.5px] rounded-[8px] bg-white border border-[#F5B0C5] shadow-2xs">
            <div className="relative aspect-[145/100] w-full overflow-hidden rounded-[5.5px] bg-[#241A20]">
              <NextImage
                src={safePhotos[0].src}
                alt={safePhotos[0].alt}
                fill
                sizes="180px"
                priority={!compact}
                className="object-cover transition-[filter] duration-200"
                style={{ filter: filterCss }}
              />
            </div>
            <motion.div {...stickerPop(0.04, -14)} className="absolute -top-2 -left-1.5 z-10 pointer-events-none">
              <MiniRibbonBow size={18} />
            </motion.div>
          </div>

          {/* Frame 2: Tilted Sweet Oval Window */}
          <div className="relative -rotate-[2deg] p-[2.5px] rounded-[999px] bg-white border-[1.5px] border-[#E8527D] shadow-2xs">
            <div className="relative aspect-[145/100] w-full overflow-hidden rounded-[999px] bg-[#241A20]">
              <NextImage
                src={safePhotos[1].src}
                alt={safePhotos[1].alt}
                fill
                sizes="180px"
                priority={!compact}
                className="object-cover transition-[filter] duration-200"
                style={{ filter: filterCss }}
              />
            </div>
            <motion.div {...stickerPop(0.08, 10)} className="absolute -top-1.5 -right-1 z-10 pointer-events-none">
              <MiniHeartSticker size={16} />
            </motion.div>
          </div>

          {/* Frame 3: Soft Pillow Cloud Window */}
          <div className="relative p-[2.5px] rounded-[20px] bg-white border border-[#F5B0C5] shadow-2xs">
            <div className="relative aspect-[145/100] w-full overflow-hidden rounded-[17px] bg-[#241A20]">
              <NextImage
                src={safePhotos[2].src}
                alt={safePhotos[2].alt}
                fill
                sizes="180px"
                priority={!compact}
                className="object-cover transition-[filter] duration-200"
                style={{ filter: filterCss }}
              />
            </div>
            <motion.div {...stickerPop(0.12, -10)} className="absolute -bottom-1.5 -left-1.5 z-10 pointer-events-none">
              <MiniBeanSticker fill="#FFD1E0" size={23} />
            </motion.div>
            <motion.div {...stickerPop(0.16, 12)} className="absolute -bottom-1.5 -right-1 z-10 pointer-events-none">
              <MiniRibbonBow fill="#FFE39E" size={17} />
            </motion.div>
          </div>
        </div>

        {/* Cream Footer */}
        <div className="mt-1 bg-white/95 border-t border-[#F7C6D5] px-2.5 py-1.5 flex items-center justify-between">
          <span className="font-heading text-[8.5px] font-extrabold tracking-[0.11em] text-[#E8527D] uppercase">
            Berry Café
          </span>
          <span className="font-mono text-[8px] text-[#7B5263]">{dateLabel}</span>
        </div>
      </div>
    );
  }

  if (styleKey === "lilac_film") {
    return (
      <div
        className={`relative ${widthClass} rounded-[8px] bg-[#9E92FA] py-2.5 px-4 pb-3 shadow-[0_20px_42px_rgba(0,0,0,0.46)] border border-[#B9B0FF] select-none ${className}`}
      >
        {/* Left & Right Vertical Micro-Copy using true vertical-rl writing mode (visible in margins!) */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute left-[3px] top-1/2 -translate-y-1/2 z-10 rotate-180 [writing-mode:vertical-rl] whitespace-nowrap font-mono text-[6px] font-bold tracking-[0.2em] text-white/90 uppercase"
        >
          PAIRFECT ▸ 01A ▸ 02A ▸ 03A
        </span>
        <span
          aria-hidden="true"
          className="pointer-events-none absolute right-[3px] top-1/2 -translate-y-1/2 z-10 [writing-mode:vertical-rl] whitespace-nowrap font-mono text-[6px] font-bold tracking-[0.2em] text-white/90 uppercase"
        >
          KEEP THIS MEMORY
        </span>

        <div className="space-y-2">
          {safePhotos.map((photo) => (
            <div
              key={photo.frame}
              className="relative aspect-[14/10] w-full overflow-hidden rounded-[4px] bg-[#241A20]"
            >
              <NextImage
                src={photo.src}
                alt={photo.alt}
                fill
                sizes="180px"
                priority={!compact}
                className="object-cover transition-[filter] duration-200"
                style={{ filter: filterCss }}
              />
            </div>
          ))}
        </div>

        <div className="mt-2.5 flex items-center justify-between">
          <span className="font-serif italic text-[11px] font-bold text-white tracking-wide">
            pairfect
          </span>
          <span className="font-mono text-[8px] text-white/90">{dateLabel}</span>
        </div>
      </div>
    );
  }

  if (styleKey === "doodle_beans") {
    return (
      <div
        className={`relative ${widthClass} rounded-[8px] bg-white p-2.5 pb-3 shadow-[0_20px_42px_rgba(0,0,0,0.46)] border border-[#EFE3E8] overflow-hidden select-none ${className}`}
      >
        <div className="relative space-y-2">
          {safePhotos.map((photo) => (
            <div
              key={photo.frame}
              className="relative aspect-[14/10] w-full overflow-hidden rounded-[5px] bg-[#241A20]"
            >
              <NextImage
                src={photo.src}
                alt={photo.alt}
                fill
                sizes="180px"
                priority={!compact}
                className="object-cover transition-[filter] duration-200"
                style={{ filter: filterCss }}
              />
            </div>
          ))}

          {/* Matching Overlapping Hand-Drawn Couple Bean + Heart + Bow Stickers */}
          <motion.div {...stickerPop(0.03, -12)} className="absolute -top-2 -left-2 z-10 pointer-events-none drop-shadow-xs">
            <MiniBeanSticker fill="#FFC1D6" stroke="#2A1B23" size={27} />
          </motion.div>
          <motion.div {...stickerPop(0.06, 10)} className="absolute -top-1.5 -right-1.5 z-10 pointer-events-none">
            <MiniHeartSticker fill="#FF759B" stroke="#2A1B23" size={17} />
          </motion.div>
          <motion.div {...stickerPop(0.09, 14)} className="absolute top-[30%] -right-2 z-10 pointer-events-none drop-shadow-xs">
            <MiniBeanSticker fill="#BDE0FE" stroke="#2A1B23" size={26} />
          </motion.div>
          <motion.div {...stickerPop(0.12, -9)} className="absolute top-[63%] -left-2 z-10 pointer-events-none drop-shadow-xs">
            <MiniBeanSticker fill="#FFE5A8" stroke="#2A1B23" size={25} />
          </motion.div>
          <motion.div {...stickerPop(0.15, 12)} className="absolute -bottom-1.5 -right-1.5 z-10 pointer-events-none">
            <MiniRibbonBow fill="#FFB3C9" stroke="#2A1B23" size={18} />
          </motion.div>
        </div>

        <div className="mt-2 pt-1.5 flex items-center justify-between px-0.5">
          <span className="font-heading text-[9.5px] font-extrabold text-[#2A1B23]">
            us two, always ♡
          </span>
          <span className="font-mono text-[8px] text-[#6B4E5D]">{dateLabel}</span>
        </div>
      </div>
    );
  }

  if (styleKey === "blush_gingham") {
    return (
      <div
        className={`relative ${widthClass} rounded-[9px] p-2.5 pb-2 shadow-[0_20px_42px_rgba(0,0,0,0.46)] border border-[#F5B8CC] select-none ${className}`}
        style={{
          backgroundColor: "#FFF7FA",
          backgroundImage:
            "linear-gradient(90deg, rgba(255,182,206,0.28) 50%, transparent 50%), linear-gradient(rgba(255,182,206,0.28) 50%, transparent 50%)",
          backgroundSize: "14px 14px",
        }}
      >
        <motion.div {...stickerPop(0.04, -18)} className="absolute -top-1.5 left-1 z-10 pointer-events-none">
          <MiniRibbonBow size={19} />
        </motion.div>
        <motion.div {...stickerPop(0.08, 18)} className="absolute -top-1.5 right-1 z-10 pointer-events-none">
          <MiniRibbonBow size={19} />
        </motion.div>

        <div className="space-y-1.5 pt-1">
          {safePhotos.map((photo) => (
            <div
              key={photo.frame}
              className="p-[2px] rounded-[7px] bg-white border border-[#F5B8CC] shadow-2xs"
            >
              <div className="relative aspect-[142/100] w-full overflow-hidden rounded-[4px] bg-[#241A20]">
                <NextImage
                  src={photo.src}
                  alt={photo.alt}
                  fill
                  sizes="180px"
                  priority={!compact}
                  className="object-cover transition-[filter] duration-200"
                  style={{ filter: filterCss }}
                />
              </div>
            </div>
          ))}
        </div>

        {/* Beaded Letter Bar + Active Film Label */}
        <div className="mt-2 flex items-center justify-center gap-[2.5px]">
          {["P", "A", "I", "R", "F", "E", "C", "T"].map((ch, idx) => (
            <span
              key={idx}
              className="w-[14px] h-[14px] rounded-full bg-white border border-[#F3A8C1] text-[7px] font-heading font-extrabold text-[#D13D68] flex items-center justify-center shadow-2xs"
            >
              {ch}
            </span>
          ))}
        </div>
        <p className="mt-1 text-center font-mono text-[7.5px] text-[#7B5263]">
          {dateLabel}
        </p>
      </div>
    );
  }

  if (styleKey === "retro_film") {
    return (
      <div
        className={`relative ${widthClass} rounded-[7px] bg-[#161318] px-4 py-2 pb-2.5 shadow-[0_20px_42px_rgba(0,0,0,0.52)] border border-[#362E3A] select-none ${className}`}
      >
        <div aria-hidden="true" className="pointer-events-none absolute inset-y-2 left-1.5 flex flex-col justify-between">
          {Array.from({ length: 10 }).map((_, i) => (
            <span key={i} className="w-1.5 h-2.5 rounded-[1.5px] bg-[#E8E3EA]/80" />
          ))}
        </div>
        <div aria-hidden="true" className="pointer-events-none absolute inset-y-2 right-1.5 flex flex-col justify-between">
          {Array.from({ length: 10 }).map((_, i) => (
            <span key={i} className="w-1.5 h-2.5 rounded-[1.5px] bg-[#E8E3EA]/80" />
          ))}
        </div>

        <p className="text-center font-mono text-[7.5px] font-bold tracking-[0.16em] text-[#E8E3EA] mb-1.5">
          PAIRFECT · 35MM
        </p>

        <div className="space-y-1.5">
          {safePhotos.map((photo, idx) => (
            <div key={photo.frame}>
              <div className="relative aspect-[145/100] w-full overflow-hidden rounded-[2px] bg-[#23191F]">
                <NextImage
                  src={photo.src}
                  alt={photo.alt}
                  fill
                  sizes="180px"
                  priority={!compact}
                  className="object-cover transition-[filter] duration-200"
                  style={{ filter: filterCss }}
                />
              </div>
              <span className="block font-mono text-[6.5px] text-[#A99AB0] mt-0.5">
                ▲ {idx + 24}A
              </span>
            </div>
          ))}
        </div>

        <p className="mt-1 text-center font-mono text-[7.5px] text-[#C8BCD0]">{dateLabel}</p>
      </div>
    );
  }

  // Pure Ivory Minimal Blush Strip (matches canvas 1:1)
  return (
    <div
      className={`relative ${widthClass} rounded-[7px] bg-[#FFFDF9] p-2.5 pb-3 shadow-[0_20px_42px_rgba(0,0,0,0.46)] border border-[#F2D5DF] select-none ${className}`}
    >
      <div className="space-y-2">
        {safePhotos.map((photo) => (
          <div
            key={photo.frame}
            className="relative aspect-[14/10] w-full overflow-hidden rounded-[3px] bg-[#23191F]"
          >
            <NextImage
              src={photo.src}
              alt={photo.alt}
              fill
              sizes="180px"
              priority={!compact}
              className="object-cover transition-[filter] duration-200"
              style={{ filter: filterCss }}
            />
            <span className="absolute bottom-1 right-1.5 font-mono text-[7.5px] font-semibold tracking-wider text-white/90 drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)]">
              {photo.frame}
            </span>
          </div>
        ))}
      </div>
      <div className="mt-2.5 pt-2 border-t border-[#EFE3E7] flex items-center justify-between px-0.5">
        <span className="font-heading text-[9.5px] font-bold tracking-[0.14em] text-[#3D2432] uppercase">
          Pairfect
        </span>
        <span className="font-mono text-[8px] text-[#6B4E5D]">{dateLabel}</span>
      </div>
    </div>
  );
}

/** Cute miniature visual thumbnail for each Pairfect strip theme */
export function StripThemeMiniThumb({ styleKey }: { styleKey: StripStyleKey }) {
  if (styleKey === "strawberry_cafe") {
    return (
      <div className="w-7 h-9 rounded-[4px] bg-[#FFF4F7] border border-[#F4A6BD] overflow-hidden flex flex-col shrink-0 shadow-2xs">
        <div className="h-1.5 flex">
          <span className="flex-1 bg-[#FF759B]" />
          <span className="flex-1 bg-white" />
          <span className="flex-1 bg-[#FF759B]" />
          <span className="flex-1 bg-white" />
          <span className="flex-1 bg-[#FF759B]" />
        </div>
        <div className="flex-1 px-1 py-0.5 flex flex-col justify-center gap-0.5">
          <span className="w-full h-1.5 rounded-[1.5px] bg-[#FBD2DF]" />
          <span className="w-full h-1.5 rounded-full bg-[#F9BBD0]" />
          <span className="w-full h-1.5 rounded-[3px] bg-[#FBD2DF]" />
        </div>
      </div>
    );
  }
  if (styleKey === "lilac_film") {
    return (
      <div className="w-7 h-9 rounded-[4px] bg-[#9E92FA] border border-[#8274F2] px-1 py-1 flex flex-col justify-center gap-0.5 shrink-0 shadow-2xs">
        <span className="w-full h-1.5 rounded-[1px] bg-white/85" />
        <span className="w-full h-1.5 rounded-[1px] bg-white/85" />
        <span className="w-full h-1.5 rounded-[1px] bg-white/85" />
      </div>
    );
  }
  if (styleKey === "doodle_beans") {
    return (
      <div className="relative w-7 h-9 rounded-[4px] bg-white border border-[#3B2632]/70 px-1 py-1 flex flex-col justify-center gap-0.5 shrink-0 shadow-2xs">
        <span className="w-full h-1.5 rounded-[1px] bg-[#F4E7EC]" />
        <span className="w-full h-1.5 rounded-[1px] bg-[#F4E7EC]" />
        <span className="w-full h-1.5 rounded-[1px] bg-[#F4E7EC]" />
        <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-[#FF7AA2] border border-[#2A1B23]" />
        <span className="absolute bottom-0.5 -left-0.5 w-2 h-2 rounded-full bg-[#BDE0FE] border border-[#2A1B23]" />
      </div>
    );
  }
  if (styleKey === "blush_gingham") {
    return (
      <div
        className="w-7 h-9 rounded-[4px] border border-[#F3A8C1] px-1 py-1 flex flex-col justify-center gap-0.5 shrink-0 shadow-2xs"
        style={{
          backgroundColor: "#FFF5F8",
          backgroundImage:
            "linear-gradient(90deg, rgba(255,168,197,0.45) 50%, transparent 50%), linear-gradient(rgba(255,168,197,0.45) 50%, transparent 50%)",
          backgroundSize: "6px 6px",
        }}
      >
        <span className="w-full h-1.5 rounded-[1px] bg-white border border-[#F4B4CA]" />
        <span className="w-full h-1.5 rounded-[1px] bg-white border border-[#F4B4CA]" />
        <span className="w-full h-1.5 rounded-[1px] bg-white border border-[#F4B4CA]" />
      </div>
    );
  }
  if (styleKey === "retro_film") {
    return (
      <div className="w-7 h-9 rounded-[4px] bg-[#18151A] border border-[#3A333E] px-1.5 py-1 flex flex-col justify-center gap-0.5 shrink-0 shadow-2xs">
        <span className="w-full h-1.5 rounded-[1px] bg-[#524959]" />
        <span className="w-full h-1.5 rounded-[1px] bg-[#524959]" />
        <span className="w-full h-1.5 rounded-[1px] bg-[#524959]" />
      </div>
    );
  }
  return (
    <div className="w-7 h-9 rounded-[4px] bg-[#FFFDF9] border border-[#EED3DD] px-1 py-1 flex flex-col justify-center gap-0.5 shrink-0 shadow-2xs">
      <span className="w-full h-1.5 rounded-[1px] bg-[#F2E6EA]" />
      <span className="w-full h-1.5 rounded-[1px] bg-[#F2E6EA]" />
      <span className="w-full h-1.5 rounded-[1px] bg-[#F2E6EA]" />
    </div>
  );
}
