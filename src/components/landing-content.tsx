"use client";

import React, { useEffect, useState, useRef } from "react";
import Link from "next/link";
import Image from "next/image";
import { PikaIcon } from "@pikaicons/react";
import {
  ArrowLeftDuoStrokeIcon,
  ArrowRightDuoStrokeIcon,
  CameraDuoStrokeIcon,
  CheckTickCircleDuoStrokeIcon,
  GlobeDuoStrokeIcon,
  LockCloseDuoStrokeIcon,
  MoonDuoStrokeIcon,
  MultipleCrossCancelDuoStrokeIcon,
  PauseCircleDuoStrokeIcon,
  PlayCircleDuoStrokeIcon,
  PlusDuoStrokeIcon,
  SunDuoStrokeIcon,
} from "@pikaicons/core-free";
import { BorderBeam } from "border-beam";
import {
  motion,
  AnimatePresence,
  MotionConfig,
  useMotionValue,
  useSpring,
  useTransform,
} from "framer-motion";
import { CoupleBeansMascot, HeartBeansAirplaneMascot } from "@/components/couple-mascot";
import { PairfectLogo } from "@/components/ui/pairfect-logo";
import {
  BeanPortraitAvatar,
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

/* Audio Sound Effects Engine (lazy singleton prevents AudioContext exhaustion) */
let sharedAudioCtx: AudioContext | null = null;

function playTactileSound(
  type: "tap" | "paper" | "click" | "pop" | "shutter" | "spin" | "chime" = "tap",
  enabled: boolean = true
) {
  if (!enabled || typeof window === "undefined") return;
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    if (!sharedAudioCtx || sharedAudioCtx.state === "closed") {
      sharedAudioCtx = new AudioCtx();
    }
    const ctx = sharedAudioCtx;
    if (ctx.state === "suspended") {
      void ctx.resume();
    }
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    if (type === "shutter") {
      osc.type = "triangle";
      osc.frequency.setValueAtTime(620, now);
      osc.frequency.exponentialRampToValueAtTime(70, now + 0.09);
      gain.gain.setValueAtTime(0.2, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      osc.start(now);
      osc.stop(now + 0.09);
    } else if (type === "tap" || type === "click") {
      osc.type = "sine";
      osc.frequency.setValueAtTime(360, now);
      osc.frequency.exponentialRampToValueAtTime(180, now + 0.07);
      gain.gain.setValueAtTime(0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
      osc.start(now);
      osc.stop(now + 0.07);
    } else if (type === "pop") {
      osc.type = "sine";
      osc.frequency.setValueAtTime(500, now);
      osc.frequency.exponentialRampToValueAtTime(160, now + 0.1);
      gain.gain.setValueAtTime(0.16, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
      osc.start(now);
      osc.stop(now + 0.1);
    } else if (type === "paper") {
      osc.type = "triangle";
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.exponentialRampToValueAtTime(90, now + 0.12);
      gain.gain.setValueAtTime(0.1, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      osc.start(now);
      osc.stop(now + 0.12);
    } else if (type === "spin") {
      osc.type = "sine";
      osc.frequency.setValueAtTime(540, now);
      osc.frequency.exponentialRampToValueAtTime(320, now + 0.06);
      gain.gain.setValueAtTime(0.09, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
      osc.start(now);
      osc.stop(now + 0.06);
    } else if (type === "chime") {
      osc.type = "sine";
      osc.frequency.setValueAtTime(880, now);
      osc.frequency.exponentialRampToValueAtTime(1320, now + 0.2);
      gain.gain.setValueAtTime(0.15, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
      osc.start(now);
      osc.stop(now + 0.25);
    }
  } catch {
    // Ignore audio restrictions
  }
}

/* ════════════════════════════════════════════════════════════════════════
   HERO LIVE PARTNER CURSOR COMPONENT WITH EXPANDING HEART RIPPLES
   ════════════════════════════════════════════════════════════════════════ */
interface HeroLiveCursorProps {
  name: string;
  label: string;
  color: string;
  textColor: string;
  bgColor: string;
  borderColor: string;
  initialPos: { x: number; y: number };
  pathX: number[];
  pathY: number[];
  duration: number;
  className?: string;
}

function HeroLiveCursor({
  name,
  label,
  color,
  textColor,
  bgColor,
  borderColor,
  initialPos,
  pathX,
  pathY,
  duration,
  className = "",
}: HeroLiveCursorProps) {
  return (
    <motion.div
      initial={initialPos}
      animate={{
        x: pathX,
        y: pathY,
        rotate: [-3, 4, -2, 3, -3],
      }}
      transition={{
        repeat: Infinity,
        duration,
        ease: "easeInOut",
      }}
      className={`absolute z-30 pointer-events-auto hidden sm:flex items-start gap-1 select-none cursor-pointer ${className}`}
      whileHover={{ scale: 1.15 }}
      whileTap={{ scale: 0.95 }}
      onClick={() => playTactileSound("pop")}
    >
      {/* Pointer tip with expanding heart ripple waves */}
      <div className="relative">
        {/* Expanding Heart Ripple 1 */}
        <motion.div
          className="absolute -top-3.5 -left-3.5 pointer-events-none"
          initial={{ scale: 0.35, opacity: 0.9 }}
          animate={{ scale: [0.35, 1.8, 2.8], opacity: [0.9, 0.45, 0] }}
          transition={{ repeat: Infinity, duration: 2.2, ease: "easeOut" }}
        >
          <svg viewBox="0 0 24 24" className="w-7 h-7" style={{ fill: color, color }}>
            <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
          </svg>
        </motion.div>

        {/* Expanding Heart Ripple 2 */}
        <motion.div
          className="absolute -top-3.5 -left-3.5 pointer-events-none"
          initial={{ scale: 0.35, opacity: 0.9 }}
          animate={{ scale: [0.35, 1.8, 2.8], opacity: [0.9, 0.45, 0] }}
          transition={{ repeat: Infinity, duration: 2.2, delay: 1.1, ease: "easeOut" }}
        >
          <svg viewBox="0 0 24 24" className="w-7 h-7" style={{ fill: color, color }}>
            <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
          </svg>
        </motion.div>

        {/* Custom SVG arrow cursor */}
        <svg
          viewBox="0 0 24 24"
          className="w-5 h-5 drop-shadow-md -rotate-12 relative z-10"
          style={{ fill: color }}
        >
          <path
            d="M3 3l7 18 3.5-7.5L21 10z"
            stroke="#FFFFFF"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
        </svg>
      </div>

      {/* Partner label pill with live green status dot */}
      <div
        className={`px-2.5 py-1 rounded-full shadow-md border flex items-center gap-1.5 backdrop-blur-xs ${bgColor} ${borderColor}`}
      >
        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
        <span className={`text-[10px] font-mono font-bold ${textColor}`}>
          {name}
        </span>
        <span className="text-[9px] font-mono text-stone-400">
          {label}
        </span>
      </div>
    </motion.div>
  );
}

/* ════════════════════════════════════════════════════════════════════════
   1. HERO RETRO 3D PHOTOBOOTH KIOSK & MECHANICAL DISPENSER
   ════════════════════════════════════════════════════════════════════════ */
function HeroPhotoboothDispenser() {
  const [ejectKey, setEjectKey] = useState(0);
  const [isFlashing, setIsFlashing] = useState(false);
  const flashTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
    };
  }, []);

  const photos: BoothBeanPose[] = ["snuggle", "wave", "wink", "cheers"];

  const triggerEject = () => {
    setIsFlashing(true);
    playTactileSound("shutter");
    if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
    flashTimerRef.current = setTimeout(() => {
      setIsFlashing(false);
      playTactileSound("paper");
    }, 240);
    setEjectKey((prev) => prev + 1);
  };

  return (
    <div className="relative flex flex-col items-center">
      {/* 3D Vintage Camera Kiosk Dispenser */}
      <button
        type="button"
        onClick={triggerEject}
        aria-label="Snap and print a sample photo strip"
        className="w-48 sm:w-52 bg-[#FFFDF9] rounded-3xl border-2 border-stone-200 shadow-xl p-3 relative z-20 flex flex-col items-center cursor-pointer transition-transform duration-200 hover:scale-102 active:scale-98 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF5E8E] focus-visible:ring-offset-2"
        title="Click camera to snap and re-print strip!"
      >
        {/* Top ambient lights */}
        <div className="w-full flex items-center justify-between px-1.5 mb-1.5">
          <div className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-rose-400 animate-pulse" />
            <span className="w-2 h-2 rounded-full bg-amber-300" />
          </div>
          <span className="text-[9px] font-mono font-bold text-stone-400 tracking-wider uppercase">
            STUDIO 4-CUT
          </span>
          <span className="w-2 h-2 rounded-full bg-emerald-400" />
        </div>

        {/* Central Camera Lens with Shutter Flash Burst */}
        <div className="w-16 h-16 rounded-full bg-stone-900 border-3 border-stone-300 shadow-inner flex items-center justify-center relative my-0.5 overflow-hidden">
          <div className="w-11 h-11 rounded-full bg-stone-950 border border-stone-700 flex items-center justify-center">
            <div className="w-6 h-6 rounded-full bg-blue-950/80 border border-blue-400/40 flex items-center justify-center">
              <div className="w-2.5 h-2.5 rounded-full bg-white/40 blur-[1px] -translate-x-0.5 -translate-y-0.5" />
            </div>
          </div>
          <div className="absolute inset-0 rounded-full border border-white/20 pointer-events-none" />

          {/* Camera Flash Burst Animation */}
          <AnimatePresence>
            {isFlashing && (
              <motion.div
                initial={{ opacity: 0, scale: 0.6 }}
                animate={{ opacity: 1, scale: 1.8 }}
                exit={{ opacity: 0, scale: 2.2 }}
                transition={{ duration: 0.22, ease: "easeOut" }}
                className="absolute inset-0 bg-white rounded-full z-30 pointer-events-none shadow-[0_0_40px_rgba(255,255,255,1)]"
              />
            )}
          </AnimatePresence>
        </div>

        {/* Interactive shutter hint pill */}
        <div className="mt-1 px-2 py-0.5 rounded-full bg-stone-100 hover:bg-stone-200 border border-stone-200 text-[8px] font-mono font-bold text-stone-500 uppercase tracking-wider flex items-center gap-1">
          <PikaIcon icon={CameraDuoStrokeIcon} size={11} className="text-rose-500" />
          <span>Snap &amp; Print</span>
        </div>

        {/* Printer Dispenser Slot */}
        <div className="w-full mt-2 pt-1.5 border-t border-stone-200 flex flex-col items-center">
          <div className="w-36 h-2 bg-stone-900 rounded-full shadow-inner flex items-center justify-center">
            <div className="w-28 h-0.5 bg-black rounded-full" />
          </div>
        </div>
      </button>

      {/* Emerging 4-Cut Vertical Photo Strip with Mechanical Spring Physics */}
      <motion.div
        key={ejectKey}
        initial={{ y: -160, opacity: 0, scaleY: 0.35 }}
        animate={{ y: 0, opacity: 1, scaleY: 1 }}
        transition={{
          type: "spring",
          stiffness: 340,
          damping: 24,
          mass: 0.85,
        }}
        className="w-40 sm:w-44 bg-white p-2 rounded-b-xl shadow-2xl border-x-2 border-b-2 border-stone-200 relative z-10 -mt-2 space-y-1.5 select-none overflow-hidden"
      >
        {/* Subtle Sweeping Diagonal Gloss Sheen */}
        <motion.div
          key={`sheen-${ejectKey}`}
          initial={{ x: "-120%", y: "-120%" }}
          animate={{ x: "220%", y: "220%" }}
          transition={{ duration: 1.1, delay: 0.3, ease: "easeOut" }}
          className="absolute inset-0 bg-gradient-to-br from-transparent via-white/80 to-transparent pointer-events-none z-30"
        />

        {/* Subtle resting pendulum sway */}
        <motion.div
          animate={{ rotate: [-0.6, 0.6, -0.6] }}
          transition={{ repeat: Infinity, duration: 5, ease: "easeInOut" }}
          className="space-y-1.5"
        >
          {photos.map((pose, idx) => (
            <div
              key={pose}
              className="relative h-16 sm:h-[68px] rounded-md overflow-hidden bg-[#FFFDF8] border border-stone-200/80 shadow-2xs"
            >
              <CoupleBeansBoothPose pose={pose} />
              <div className="absolute top-0.5 left-1 px-1 py-0.2 rounded bg-black/55 text-white font-mono text-[7px] font-bold">
                0{idx + 1}
              </div>
            </div>
          ))}

          <div className="pt-0.5 text-center border-t border-stone-100 flex items-center justify-between px-1">
            <span className="text-[8px] font-mono text-stone-400 font-bold uppercase tracking-widest">
              pairfect.site
            </span>
            <span className="text-[8px] font-mono text-rose-500 font-bold">
              ♡ for two
            </span>
          </div>
        </motion.div>
      </motion.div>
    </div>
  );
}

/* Cute Floating Player Cursor with Name Pill */
function CuteCursor({
  name,
  color = "pink",
  className = "",
}: {
  name: string;
  color?: "pink" | "blue";
  className?: string;
}) {
  const isPink = color === "pink";
  const arrowColor = isPink ? "#FF5E8E" : "#4F86F7";
  const badgeBorder = isPink ? "border-[#FF5E8E]" : "border-[#4F86F7]";
  const textColor = isPink ? "text-[#FF5E8E]" : "text-[#4F86F7]";

  return (
    <div className={`inline-flex items-center gap-0.5 select-none pointer-events-none drop-shadow-sm ${className}`}>
      <svg width="13" height="16" viewBox="0 0 13 16" fill="none" className="shrink-0 drop-shadow-xs">
        <path
          d="M1 1L11.5 8.5L6 9.5L3 15L1 1Z"
          fill={arrowColor}
          stroke="#FFFFFF"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
      </svg>
      <span className={`px-2 py-0.5 rounded-full text-[9px] font-mono font-black uppercase tracking-wider bg-white border shadow-xs ${badgeBorder} ${textColor}`}>
        {name}
      </span>
    </div>
  );
}

/* ════════════════════════════════════════════════════════════════════════
   2. HERO PAIRFECT LOVE SPACE DUAL ORBIT & SANCTUARY PORTAL
   ════════════════════════════════════════════════════════════════════════ */
function HeroLoveOrbitGraphic() {
  const containerRef = useRef<HTMLDivElement>(null);
  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);

  const springConfig = { stiffness: 320, damping: 28 };
  const smoothX = useSpring(mouseX, springConfig);
  const smoothY = useSpring(mouseY, springConfig);

  const rotateX = useTransform(smoothY, [-0.5, 0.5], [14, -14]);
  const rotateY = useTransform(smoothX, [-0.5, 0.5], [-14, 14]);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    mouseX.set(x);
    mouseY.set(y);
  };

  const handleMouseLeave = () => {
    mouseX.set(0);
    mouseY.set(0);
  };

  return (
    <div
      ref={containerRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      className="relative w-full max-w-[500px] sm:min-h-[460px] mx-auto flex flex-col items-center justify-center py-4 sm:py-6 select-none"
      style={{ perspective: 1200 }}
    >
      {/* Mobile (< sm): Compact non-overlapping partner pills above the camera */}
      <div className="grid grid-cols-2 gap-2.5 w-full max-w-[340px] mb-5 sm:hidden">
        <div className="flex items-center gap-2 p-2 rounded-2xl bg-white/95 border border-stone-200 shadow-sm">
          <div className="relative w-9 h-9 rounded-full border-2 border-white shadow-xs overflow-hidden bg-rose-100 ring-2 ring-emerald-400/60 shrink-0">
            <BeanPortraitAvatar variant="pink" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-mono font-bold text-stone-900 truncate">Jakarta</p>
            <p className="text-[10px] font-mono text-stone-500 inline-flex items-center gap-1 tabular-nums">
              11:24 PM <PikaIcon icon={MoonDuoStrokeIcon} size={10} className="text-indigo-500" />
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 p-2 rounded-2xl bg-white/95 border border-stone-200 shadow-sm">
          <div className="relative w-9 h-9 rounded-full border-2 border-white shadow-xs overflow-hidden bg-sky-100 ring-2 ring-rose-400/60 shrink-0">
            <BeanPortraitAvatar variant="lavender" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-mono font-bold text-stone-900 truncate">Calgary</p>
            <p className="text-[10px] font-mono text-stone-500 inline-flex items-center gap-1 tabular-nums">
              9:24 AM <PikaIcon icon={SunDuoStrokeIcon} size={10} className="text-amber-500" />
            </p>
          </div>
        </div>
      </div>

      <motion.div
        style={{
          rotateX,
          rotateY,
          transformStyle: "preserve-3d",
        }}
        className="relative w-full flex items-center justify-center"
      >
        {/* Soft Ambient Diffuse Romantic Glow (No globe behind) */}
        <div className="absolute w-80 sm:w-96 h-80 sm:h-96 rounded-full bg-[#FFE4EE]/60 blur-3xl pointer-events-none -z-10" />

        {/* Delicate Connecting Love Arc across timezones */}
        <svg
          aria-hidden="true"
          className="hidden sm:block absolute inset-0 w-full h-full pointer-events-none z-10 overflow-visible"
          viewBox="0 0 460 380"
        >
          <defs>
            <linearGradient id="heroLoveArc" x1="0%" y1="100%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#FF5E8E" stopOpacity="0.85" />
              <stop offset="50%" stopColor="#FDA4AF" stopOpacity="0.5" />
              <stop offset="100%" stopColor="#4F86F7" stopOpacity="0.85" />
            </linearGradient>
          </defs>
          <path
            d="M 60 320 C 130 190 330 140 400 70"
            fill="none"
            stroke="url(#heroLoveArc)"
            strokeWidth="2.5"
            strokeDasharray="6 6"
            strokeLinecap="round"
            className="opacity-75"
          />
        </svg>

        {/* Pairfect Mascot Soaring Along Love Bridge */}
        <div
          style={{ transform: "translateZ(45px)" }}
          className="absolute -top-10 sm:-top-12 z-25 pointer-events-none hidden sm:block"
        >
          <HeartBeansAirplaneMascot className="w-24 h-16 drop-shadow-md" interactive={false} />
        </div>

        {/* Avatar Pod 1: Jakarta Partner (Bottom Left) */}
        <motion.div
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ delay: 0.3, duration: 0.5 }}
          style={{ transform: "translateZ(55px)" }}
          className="hidden sm:flex absolute bottom-2 left-2 z-30 flex-col items-center"
        >
          <div className="relative w-14 h-14 sm:w-16 sm:h-16 rounded-full border-3 border-white shadow-xl overflow-hidden bg-rose-100 ring-2 ring-emerald-400/60">
            <BeanPortraitAvatar variant="pink" />
          </div>
          <div className="mt-1.5 px-3 py-1 rounded-full bg-white/95 backdrop-blur-xs border border-stone-200 shadow-md flex items-center gap-1.5 text-center">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span className="text-[11px] font-mono font-bold text-stone-900">Jakarta</span>
            <span className="text-[10px] font-mono text-stone-500 inline-flex items-center gap-1 tabular-nums">
              11:24 PM
              <PikaIcon icon={MoonDuoStrokeIcon} size={11} className="text-indigo-500" />
            </span>
          </div>
          <CuteCursor name="You" color="pink" className="mt-1" />
        </motion.div>

        {/* Avatar Pod 2: Calgary Partner (Top Right) */}
        <motion.div
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ delay: 0.4, duration: 0.5 }}
          style={{ transform: "translateZ(55px)" }}
          className="hidden sm:flex absolute top-2 right-2 z-30 flex-col items-center"
        >
          <div className="relative w-14 h-14 sm:w-16 sm:h-16 rounded-full border-3 border-white shadow-xl overflow-hidden bg-sky-100 ring-2 ring-rose-400/60">
            <BeanPortraitAvatar variant="lavender" />
          </div>
          <div className="mt-1.5 px-3 py-1 rounded-full bg-white/95 backdrop-blur-xs border border-stone-200 shadow-md flex items-center gap-1.5 text-center">
            <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" />
            <span className="text-[11px] font-mono font-bold text-stone-900">Calgary</span>
            <span className="text-[10px] font-mono text-stone-500 inline-flex items-center gap-1 tabular-nums">
              9:24 AM
              <PikaIcon icon={SunDuoStrokeIcon} size={11} className="text-amber-500" />
            </span>
          </div>
          <CuteCursor name="Partner" color="blue" className="mt-1" />
        </motion.div>

        {/* Centered Vintage Photobooth Camera & 4-Cut Strip Dispenser */}
        <div style={{ transform: "translateZ(30px)" }} className="relative z-20 flex flex-col items-center">
          <HeroPhotoboothDispenser />
        </div>
      </motion.div>
    </div>
  );
}

/* ════════════════════════════════════════════════════════════════════════
   3. CURATED ACTIVITIES CAROUSEL SECTION (10 GENUINE PAIRFECT FEATURES)
   ════════════════════════════════════════════════════════════════════════ */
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
          <span className="w-3.5 h-3.5 rounded-full bg-[#E8527D] text-white flex items-center justify-center text-[8px] font-black tabular-nums">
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

function ActivitiesCarousel() {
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

    // 4. Botanical Floral Studio (Actual BouquetCanvas)
    {
      id: "botanical-studio",
      href: "/bouquet",
      badge: "BOTANICAL FLORAL STUDIO",
      badgeColor: "bg-emerald-100 text-emerald-800 border-emerald-200",
      title: "Botanical Floral Studio",
      description: "Arrange a custom digital bouquet stem by stem with real botanical blooms, kraft wrap, silk ribbon, and a tucked floral note.",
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
    <section id="activities" className="w-full min-w-0 py-20 px-4 sm:px-6 max-w-[1360px] mx-auto space-y-10 relative">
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

                {act.screenContent}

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
              <Link href={act.href} className="inline-flex min-h-9 items-center gap-1.5 text-sm font-semibold text-rose-800 underline-offset-4 hover:underline" aria-label={`Open ${act.title}`}>
                Open activity <PikaIcon icon={ArrowRightDuoStrokeIcon} size={14} />
              </Link>
            </div>
          </div>
        ))}
      </div>

      {/* Bottom CTA to Browse All */}
      <div className="pt-2 relative z-10">
        <Link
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

function FreshOutOfTheBoothClothesline() {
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
            <span className="text-rose-500 font-bold">FOR TWO</span>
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
          <div className="pt-1 text-center font-mono text-[8.5px] sm:text-[9px] text-stone-400 font-bold uppercase tracking-widest">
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
      <Link
        key={`${isMobile ? "mob" : "desk"}-${strip.id}-${idx}`}
        href="/photo-booth"
        aria-label={`Open photobooth with ${strip.label}`}
        className={`relative flex flex-col items-center shrink-0 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E8527D] rounded-lg ${
          isMobile ? "snap-start" : ""
        }`}
      >
        {/* SVG Clothespin gripping directly onto the twine wire */}
        <ClothespinClip color={clipColor} />

        {/* Hanging strip with gentle breeze sway */}
        <motion.div
          style={{ transformOrigin: "top center" }}
          animate={
            isPlaying && !isMobile
              ? { rotate: [angle - 1.1, angle + 1.1, angle - 1.1] }
              : { rotate: isMobile ? angle * 0.6 : angle }
          }
          transition={{
            duration: 3.6 + (idx % 3) * 0.45,
            repeat: isPlaying && !isMobile ? Infinity : 0,
            ease: "easeInOut",
          }}
          whileHover={{
            scale: 1.04,
            y: -6,
            rotate: angle * 0.15,
            transition: { duration: 0.2, ease: [0.23, 1, 0.32, 1] },
          }}
          className="relative z-10 drop-shadow-[0_12px_22px_rgba(36,20,30,0.16)]"
        >
          {strip.content}
        </motion.div>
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
            <Link
              href="/photo-booth"
              className="px-4 sm:px-5 py-2.5 sm:py-3 rounded-xl bg-[#E8527D] hover:bg-[#D13D68] active:scale-[0.97] text-white font-heading text-xs sm:text-sm font-bold shadow-md transition-all flex items-center gap-1.5 cursor-pointer"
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

/* ════════════════════════════════════════════════════════════════════════
   5. PRIVATE & ENCRYPTED SANCTUARY SECTION (With BorderBeam & Pairfect IP)
   ════════════════════════════════════════════════════════════════════════ */
function PrivateSanctuarySection() {
  return (
    <section className="w-full min-w-0 py-14 px-4 sm:px-6 max-w-[1100px] mx-auto">
      <BorderBeam
        size="md"
        colorVariant="candy"
        theme="light"
        duration={6.5}
        strength={0.55}
        borderRadius={24}
        className="w-full"
      >
        <div className="w-full rounded-3xl bg-[#FFFDFB] border border-[#F0D5DF] shadow-md p-6 sm:p-10 flex flex-col md:flex-row md:items-center justify-between gap-8 relative overflow-hidden">
          <div className="flex flex-col sm:flex-row sm:items-center gap-5 max-w-2xl relative z-10">
            <CoupleBeansMascot
              className="w-24 h-20 sm:w-28 sm:h-24 shrink-0 mx-0"
              interactive
            />
            <div className="space-y-2.5">
              <h2 className="text-2xl sm:text-4xl font-heading font-bold text-stone-900 tracking-[-0.03em] leading-tight">
                Just the two of you,{" "}
                <span className="text-[#E8527D]">
                  no third wheels
                </span>
                .
              </h2>
              <p className="text-xs sm:text-sm font-sans text-stone-600 leading-relaxed">
                Invite-only rooms, end-to-end encrypted letters and whispers, zero public feeds, and zero ads. Your relationship belongs to you, not an algorithm.
              </p>
            </div>
          </div>

          <div className="flex flex-col items-start md:items-end gap-2 shrink-0 relative z-10">
            <Link
              href="/onboarding"
              className="px-6 py-3.5 rounded-xl bg-[#E8527D] hover:bg-[#D13D68] active:scale-[0.97] text-white font-heading text-sm font-bold shadow-md transition-all cursor-pointer inline-flex items-center gap-2"
            >
              <span>Open Your Room</span>
              <PikaIcon icon={ArrowRightDuoStrokeIcon} size={15} />
            </Link>
            <p className="text-[11px] font-mono text-stone-500 flex items-center gap-1.5">
              <PikaIcon icon={LockCloseDuoStrokeIcon} size={13} className="text-rose-500" />
              Private partner invitation
            </p>
          </div>
        </div>
      </BorderBeam>
    </section>
  );
}

/* ════════════════════════════════════════════════════════════════════════
   7. FAQ ACCORDION SECTION
   ════════════════════════════════════════════════════════════════════════ */
function FaqSection() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  const faqs = [
    {
      q: "What games and activities can we experience on Pairfect?",
      a: "Take pictures together in the photobooth, play games like Love Match and IQ Duel, or leave your partner a letter, voice note, or digital bouquet to open later.",
    },
    {
      q: "Is Pairfect free to play together?",
      a: "The photobooth and photo strip downloads are free. Some other activities have free limits. A Plus pass covers both partners and includes scheduled love letters.",
    },
    {
      q: "How does a real-time online date work?",
      a: "Create your shared space and send your partner the full invitation link. Once linked, choose an activity together. The photobooth and some games have their own room invitations.",
    },
    {
      q: "Do we need to install an app from an app store?",
      a: "No installation is required. Pairfect is a fast, responsive web application that works directly inside any mobile or desktop browser (Safari, Chrome, Firefox, Edge). You can also add it to your phone home screen with one tap for a full-screen native experience.",
    },
  ];

  return (
    <section id="faq" className="w-full min-w-0 py-20 px-4 sm:px-6 max-w-[880px] mx-auto space-y-10">
      <h2 className="text-3xl sm:text-5xl font-heading font-black text-stone-900 tracking-tight">
        Questions couples ask.
      </h2>

      <div className="divide-y divide-stone-200 border-t border-b border-stone-200">
        {faqs.map((faq, idx) => {
          const isOpen = openIndex === idx;
          return (
            <div key={idx} className="py-5">
              <button
                type="button"
                aria-expanded={isOpen}
                aria-controls={`faq-panel-${idx}`}
                onClick={() => setOpenIndex(isOpen ? null : idx)}
                className="w-full min-h-[44px] flex items-center justify-between text-left group cursor-pointer"
              >
                <span className="font-heading font-bold text-base sm:text-lg text-stone-900 group-hover:text-rose-600 transition-colors">
                  {faq.q}
                </span>
                <span className="text-stone-400 group-hover:text-stone-900 ml-4 shrink-0">
                  <PikaIcon
                    icon={isOpen ? MultipleCrossCancelDuoStrokeIcon : PlusDuoStrokeIcon}
                    size={16}
                  />
                </span>
              </button>
              <AnimatePresence>
                {isOpen && (
                  <motion.div
                    id={`faq-panel-${idx}`}
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.25 }}
                    className="overflow-hidden"
                  >
                    <p className="mt-3 text-xs sm:text-sm text-stone-600 font-sans leading-relaxed">
                      {faq.a}
                    </p>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          );
        })}
      </div>
    </section>
  );
}

/* ════════════════════════════════════════════════════════════════════════
   8. MAIN EXPORT: LANDING CONTENT COMPONENT
   ════════════════════════════════════════════════════════════════════════ */
export default function LandingContent() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <MotionConfig reducedMotion="user">
    <div className="relative min-h-screen flex flex-col overflow-x-hidden bg-white text-stone-900 font-sans selection:bg-rose-100 selection:text-rose-900">

      {/* Clean White Sticky Navbar */}
      <header className="w-full bg-white/95 backdrop-blur-md border-b border-stone-200/80 sticky top-0 z-40">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-8 py-3.5 flex items-center justify-between">
          <Link href="/" className="group inline-flex items-center shrink-0" aria-label="Pairfect Home">
            <PairfectLogo size="lg" />
          </Link>

          {/* Navigation Links */}
          <nav className="hidden lg:flex items-center space-x-7 text-xs font-mono font-bold text-stone-600 uppercase tracking-wider">
            <a href="#activities" className="hover:text-stone-900 transition-colors">
              Activities
            </a>
            <Link href="/photo-booth" className="hover:text-stone-900 transition-colors">
              Photobooth
            </Link>
            <Link href="/cinema" className="hover:text-stone-900 transition-colors">
              Cinema
            </Link>
            <Link href="/bouquet" className="hover:text-stone-900 transition-colors">
              Bouquets
            </Link>
            <Link href="/love-letter" className="hover:text-stone-900 transition-colors">
              Letters
            </Link>
            <Link href="/pricing" className="hover:text-stone-900 transition-colors">
              Pricing
            </Link>
            <a href="#faq" className="hover:text-stone-900 transition-colors">
              FAQ
            </a>
          </nav>

          {/* Right Action: Sign In & Browse Activities Gradient Pill */}
          <div className="flex items-center gap-3">
            <Link
              href="/login"
              className="inline-flex shrink-0 items-center whitespace-nowrap text-xs font-semibold text-stone-700 hover:text-stone-900 py-2 transition-colors"
            >
              Sign In
            </Link>
            <Link
              href="/play"
              className="px-3 sm:px-5 py-2 sm:py-2.5 rounded-xl bg-[#E8527D] hover:bg-[#D13D68] active:scale-[0.97] text-white font-heading text-xs sm:text-sm font-bold shadow-sm transition-all flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              <span><span className="hidden sm:inline">Browse </span>Activities</span>
              <PikaIcon icon={ArrowRightDuoStrokeIcon} size={14} />
            </Link>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-nav-drawer"
              aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
              className="lg:hidden w-10 h-10 rounded-xl border border-stone-200 bg-white text-stone-800 flex items-center justify-center cursor-pointer shrink-0"
            >
              {mobileMenuOpen ? (
                <PikaIcon icon={MultipleCrossCancelDuoStrokeIcon} size={18} />
              ) : (
                <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true">
                  <path d="M2.5 4.5H15.5M2.5 9H15.5M2.5 13.5H15.5" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
                </svg>
              )}
            </button>
          </div>
        </div>

        {/* Mobile & Tablet Navigation Drawer */}
        <AnimatePresence>
          {mobileMenuOpen && (
            <motion.nav
              id="mobile-nav-drawer"
              aria-label="Mobile navigation"
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="lg:hidden overflow-hidden border-t border-stone-200 bg-white"
            >
              <div className="px-4 py-3 flex flex-col gap-1 text-xs font-mono font-bold uppercase tracking-wider text-stone-700">
                <a href="#activities" onClick={() => setMobileMenuOpen(false)} className="min-h-[44px] px-3 flex items-center rounded-xl hover:bg-stone-50">Activities</a>
                <Link href="/photo-booth" onClick={() => setMobileMenuOpen(false)} className="min-h-[44px] px-3 flex items-center rounded-xl hover:bg-stone-50">Photobooth</Link>
                <Link href="/cinema" onClick={() => setMobileMenuOpen(false)} className="min-h-[44px] px-3 flex items-center rounded-xl hover:bg-stone-50">Cozy Cinema</Link>
                <Link href="/bouquet" onClick={() => setMobileMenuOpen(false)} className="min-h-[44px] px-3 flex items-center rounded-xl hover:bg-stone-50">Bouquets</Link>
                <Link href="/love-letter" onClick={() => setMobileMenuOpen(false)} className="min-h-[44px] px-3 flex items-center rounded-xl hover:bg-stone-50">Letters</Link>
                <Link href="/pricing" onClick={() => setMobileMenuOpen(false)} className="min-h-[44px] px-3 flex items-center rounded-xl hover:bg-stone-50">Pricing</Link>
                <a href="#faq" onClick={() => setMobileMenuOpen(false)} className="min-h-[44px] px-3 flex items-center rounded-xl hover:bg-stone-50">FAQ</a>
              </div>
            </motion.nav>
          )}
        </AnimatePresence>
      </header>

      <main id="main-content" className="flex-1 w-full min-w-0">
      {/* Hero Section with Clean Warm Blush Wash (Zero Grid) */}
      <section className="relative overflow-hidden pt-12 sm:pt-16 pb-16">
        <div className="absolute inset-0 pointer-events-none overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-[560px] bg-gradient-to-b from-[#FFE8F0] via-[#FFF5F8] to-transparent" />
        </div>

        <div className="max-w-[1360px] mx-auto px-4 sm:px-8 relative z-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center">

            {/* Left Column: Pairfect IP, Headlines, Interactive Cursors, CTAs */}
            <div className="lg:col-span-7 space-y-6 text-left relative">

              {/* Pairfect CoupleBeans Main Character IP */}
              <div className="flex items-center">
                <CoupleBeansMascot className="w-20 h-14 mx-0 shrink-0" interactive />
              </div>

              {/* H1 with Gradient & Interactive Floating Partner Cursors */}
              <div className="relative">
                <h1 className="text-4xl sm:text-6xl md:text-[4.4rem] font-heading font-bold text-stone-900 tracking-[-0.035em] leading-[1.04]">
                  A Private Sanctuary for{" "}
                  <span className="text-[#E8527D]">
                    Two Hearts
                  </span>
                </h1>

                {/* Live Partner Cursor 1: "You" (Rose/Pink) with Expanding Heart Ripples */}
                <HeroLiveCursor
                  name="You"
                  label="online"
                  color="#FF5E8E"
                  textColor="text-rose-700"
                  bgColor="bg-white/95"
                  borderColor="border-rose-200"
                  initialPos={{ x: 0, y: 0 }}
                  pathX={[0, 24, 10, 28, 0]}
                  pathY={[0, -14, -24, -8, 0]}
                  duration={4.8}
                  className="-top-6 right-16 sm:right-28"
                />
              </div>

              {/* Genuine Pairfect Subtitle */}
              <p className="text-base sm:text-lg font-sans text-stone-600 leading-relaxed max-w-xl">
                Love deserves better than an endless chat history. Pairfect gives you and your partner a private sanctuary to snap photobooth strips, arrange digital bouquets, write wax-sealed letters, and play real-time games together.
              </p>

              {/* Dual CTAs with "Partner" Cursor */}
              <div className="relative pt-2">
                <div className="flex flex-wrap items-center gap-3">
                  <a
                    href="#activities"
                    className="px-6 sm:px-7 py-3.5 rounded-xl bg-[#E8527D] hover:bg-[#D13D68] active:scale-[0.97] text-white font-heading text-sm font-bold shadow-[0_10px_24px_-8px_rgba(232,82,125,0.55)] transition-all flex items-center gap-2 cursor-pointer"
                  >
                    <span>Pick an activity</span>
                    <PikaIcon icon={ArrowRightDuoStrokeIcon} size={15} />
                  </a>
                  <Link
                    href="/photo-booth"
                    className="px-6 sm:px-7 py-3.5 rounded-xl border-2 border-stone-900 bg-white hover:bg-stone-50 active:scale-[0.97] text-stone-900 font-mono text-xs sm:text-sm font-bold uppercase tracking-wider transition-all cursor-pointer inline-flex items-center gap-2"
                  >
                    <PikaIcon icon={CameraDuoStrokeIcon} size={15} className="text-rose-500" />
                    <span>Open photobooth</span>
                  </Link>
                </div>

                {/* Live Partner Cursor 2: "Partner" (Sky Blue) with Expanding Heart Ripples */}
                <HeroLiveCursor
                  name="Partner"
                  label="online"
                  color="#4F86F7"
                  textColor="text-sky-700"
                  bgColor="bg-white/95"
                  borderColor="border-sky-200"
                  initialPos={{ x: 0, y: 0 }}
                  pathX={[0, -22, -8, -26, 0]}
                  pathY={[0, 14, 24, 8, 0]}
                  duration={5.2}
                  className="-bottom-6 left-60 sm:left-72"
                />
              </div>

              {/* Platform Availability (Web Application with zero install) */}
              <div className="pt-6 space-y-2">
                <div className="flex flex-wrap items-center gap-3 text-xs font-mono text-stone-500">
                  <span className="font-bold text-stone-700">WORKS EVERYWHERE</span>
                  <span className="flex items-center gap-1.5 text-stone-700 font-medium">
                    <PikaIcon icon={GlobeDuoStrokeIcon} size={14} className="text-sky-500" />
                    Web Browser · Safari, Chrome &amp; Edge
                  </span>
                  <span>·</span>
                  <span className="text-rose-600 font-medium">Zero install required</span>
                </div>
                <div className="flex items-center gap-3 text-xs font-mono text-stone-500">
                  <span className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#FF5E8E]" /> you
                  </span>
                  <span>+</span>
                  <span className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#4F86F7]" /> partner
                  </span>
                  <span>=</span>
                  <span className="text-stone-700 font-bold">one synchronized room</span>
                </div>
              </div>

            </div>

            {/* Right Column: Bespoke 3D Love Space Sanctuary Orbit & Dispenser */}
            <div className="lg:col-span-5 flex justify-center">
              <HeroLoveOrbitGraphic />
            </div>

          </div>
        </div>
      </section>

      {/* Curated Activities Carousel Section (9 Genuine Features) */}
      <ActivitiesCarousel />

      {/* Fresh Out of The Booth Clothesline */}
      <FreshOutOfTheBoothClothesline />

      {/* Private & Encrypted Sanctuary Section */}
      <PrivateSanctuarySection />

      {/* FAQ Accordion */}
      <FaqSection />
      </main>

      {/* Clean, Honest Footer Aligned with Pairfect Policies */}
      <footer className="w-full min-w-0 border-t border-stone-200 py-12 px-4 sm:px-8 bg-white">
        <div className="max-w-[1360px] mx-auto flex flex-col md:flex-row items-center justify-between gap-8">
          {/* Brand Logo */}
          <div className="flex flex-col sm:flex-row items-center gap-4 text-center sm:text-left">
            <Link href="/" className="group inline-flex items-center shrink-0" aria-label="Pairfect Home">
              <PairfectLogo size="md" />
            </Link>
            <div className="hidden sm:block h-4 w-px bg-stone-300" />
            <p className="text-xs text-stone-500 font-sans">
              A private relationship sanctuary built strictly for two. Zero ads. Encrypted memories.
            </p>
          </div>

          {/* Genuine & Relevant Links (No fake features or dead routes) */}
          <div className="flex flex-wrap justify-center items-center gap-x-6 gap-y-2 text-xs font-mono text-stone-600">
            <Link href="/privacy" className="hover:text-rose-600 transition-colors">
              Privacy &amp; Terms
            </Link>
            <Link href="/cinema" className="hover:text-rose-600 transition-colors">
              Cozy Cinema
            </Link>
            <Link href="/photo-booth" className="hover:text-rose-600 transition-colors">
              Virtual Photobooth
            </Link>
            <Link href="/play" className="hover:text-rose-600 transition-colors">
              Activities
            </Link>
            <a
              href="mailto:pairfect.site@yahoo.com"
              className="text-rose-600 hover:text-rose-700 font-bold flex items-center gap-1 transition-colors"
            >
              <span>pairfect.site@yahoo.com</span>
            </a>
          </div>

          {/* Clean Copyright & Sanctuary Policy */}
          <div className="text-center md:text-right space-y-1">
            <p className="text-xs text-stone-400 font-mono">
              &copy; 2026 pairfect.site &middot; private room for two
            </p>
            <p className="text-[11px] text-stone-400 font-mono">
              No public feeds &middot; No data selling &middot; End-to-end private
            </p>
          </div>
        </div>
      </footer>

    </div>
    </MotionConfig>
  );
}
