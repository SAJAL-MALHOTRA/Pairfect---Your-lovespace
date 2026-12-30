"use client";

import { faqs } from "@/lib/landing-faq";
import React, { useEffect, useState, useRef } from "react";
import Link from "next/link";
import Image from "next/image";
import { PikaIcon } from "@pikaicons/react";
import {
  ArrowRightDuoStrokeIcon,
  CloudSunDuoStrokeIcon,
  LockCloseDuoStrokeIcon,
  MultipleCrossCancelDuoStrokeIcon,
  PlusDuoStrokeIcon,
  SunDuoStrokeIcon,
} from "@pikaicons/core-free";
import dynamic from "next/dynamic";
import { PairfectLogo } from "@/components/ui/pairfect-logo";
import { StudioObject } from "@/components/ui/studio-object";

const DayInPairfectRoom = dynamic(() => import("./landing/day-in-pairfect").then(m => m.DayInPairfectRoom), { ssr: false });
const ActivitiesCarousel = dynamic(() => import("./landing/activity-sections").then(m => m.ActivitiesCarousel), { ssr: false });
const Clothesline = dynamic(() => import("./landing/activity-sections").then(m => m.FreshOutOfTheBoothClothesline), { ssr: false });

function DeferredSection({ id, minHeightClass, children }: { id?: string; minHeightClass?: string; children: React.ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const node = root.current;
    if (!node) return;
    if (!window.IntersectionObserver) {
      const frame = requestAnimationFrame(() => setVisible(true));
      return () => cancelAnimationFrame(frame);
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setVisible(true);
        observer.disconnect();
      }
    }, { rootMargin: "150px" });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return (
    <div id={id} ref={root} className={minHeightClass ?? (id ? "min-h-[1170px] sm:min-h-[1097px] scroll-mt-20" : "min-h-[680px]")}>
      {visible ? children : id && (
        <div className="mx-auto max-w-6xl px-5 pt-20">
          <Link href="/play" prefetch={false} className="text-[var(--action)] underline">Explore all activities</Link>
        </div>
      )}
    </div>
  );
}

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

function KeepsakeBeans({ initial }: { initial: "wave" | "hug" }) {
  const [pose, setPose] = useState(initial);
  return (
    <button
      type="button"
      aria-label={pose === "wave" ? "Give the Pairfect beans a hug" : "Make the Pairfect beans wave"}
      onClick={() => setPose(pose === "wave" ? "hug" : "wave")}
      className="shrink-0 cursor-pointer rounded-lg focus-visible:outline-2 focus-visible:outline-rose-700 motion-safe:active:scale-95"
    >
      <Image src={`/keepsakes/${pose}.webp`} alt="" width={104} height={104} unoptimized
        loading={initial === "wave" ? "eager" : "lazy"} className="object-contain -my-4" />
    </button>
  );
}

const HERO_POSES = [
  { id: "hug", label: "Holding a heart" },
  { id: "wave", label: "Saying hi" },
  { id: "popcorn", label: "Movie night" },
  { id: "mail", label: "Sealed note" },
] as const;

const STORY_FRAMES = [
  { pose: "wave", num: "01", tint: "bg-[#FFF6F9]" },
  { pose: "hug", num: "02", tint: "bg-[#FDF2F8]" },
  { pose: "popcorn", num: "03", tint: "bg-[#FFF8EE]" },
  { pose: "mail", num: "04", tint: "bg-[#F4F7FF]" },
] as const;

function HeroBlushGlobe() {
  return (
    <div aria-hidden="true" className="relative flex flex-col items-center justify-center">
      <svg
        viewBox="0 0 280 280"
        className="w-[220px] h-[220px] sm:w-[274px] sm:h-[274px] drop-shadow-[0_26px_38px_rgba(140,42,84,0.22)]"
        fill="none"
      >
        <defs>
          {/* Warm porcelain-blush sphere lighting */}
          <radialGradient id="blushGlobeBody" cx="35%" cy="28%" r="72%">
            <stop offset="0%" stopColor="#FFFDFB" />
            <stop offset="46%" stopColor="#FDEBF2" />
            <stop offset="82%" stopColor="#F1C3D5" />
            <stop offset="100%" stopColor="#DF9DB8" />
          </radialGradient>

          {/* Soft atmospheric rim highlight */}
          <radialGradient id="blushGlobeRim" cx="50%" cy="50%" r="50%">
            <stop offset="76%" stopColor="#FFFFFF" stopOpacity="0" />
            <stop offset="94%" stopColor="#FFFFFF" stopOpacity="0.65" />
            <stop offset="100%" stopColor="#E8527D" stopOpacity="0.18" />
          </radialGradient>

          {/* Top shadow where the Couple Beans rest on the globe */}
          <radialGradient id="beansGlobeContact" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#5A1C37" stopOpacity="0.28" />
            <stop offset="55%" stopColor="#5A1C37" stopOpacity="0.08" />
            <stop offset="100%" stopColor="#5A1C37" stopOpacity="0" />
          </radialGradient>

          {/* Glowing flight arc between two cities */}
          <linearGradient id="globeLoveArc" x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#CE2D62" />
            <stop offset="50%" stopColor="#E8527D" />
            <stop offset="100%" stopColor="#CE2D62" />
          </linearGradient>

          <clipPath id="blushGlobeClip">
            <circle cx="140" cy="140" r="124" />
          </clipPath>
        </defs>

        {/* Outer soft blush aura ring */}
        <circle cx="140" cy="140" r="132" stroke="#F4CADB" strokeWidth="1" strokeDasharray="3 5" opacity="0.7" />

        {/* Main porcelain-blush sphere */}
        <circle cx="140" cy="140" r="124" fill="url(#blushGlobeBody)" />

        {/* Clipped interior: drifting blush continents + meridians + love arc */}
        <g clipPath="url(#blushGlobeClip)">
          {/* Soft rose latitude & longitude lines */}
          <g stroke="#D994B0" strokeWidth="0.9" opacity="0.32">
            <ellipse cx="140" cy="140" rx="124" ry="38" />
            <ellipse cx="140" cy="140" rx="124" ry="78" />
            <ellipse cx="140" cy="140" rx="52" ry="124" />
            <ellipse cx="140" cy="140" rx="96" ry="124" />
            <line x1="16" y1="140" x2="264" y2="140" />
            <line x1="140" y1="16" x2="140" y2="264" />
          </g>

          {/* Gently drifting minimalist rose-blush continents (duplicated at +220px for seamless loop) */}
          <g className="hero-globe-land" fill="#EBAEC6" opacity="0.52">
            {[0, 220].map((dx) => (
              <g key={dx} transform={`translate(${dx}, 0)`}>
                <path d="M46 92 C60 74, 96 72, 110 90 C118 102, 108 124, 92 128 C76 132, 66 146, 54 140 C40 132, 34 108, 46 92 Z" />
                <path d="M138 78 C158 64, 198 68, 210 92 C218 108, 206 130, 186 134 C170 138, 152 126, 144 114 C134 100, 128 86, 138 78 Z" />
                <path d="M88 156 C106 148, 134 156, 142 174 C148 188, 134 212, 114 214 C96 216, 78 198, 76 180 C74 168, 78 160, 88 156 Z" />
                <path d="M174 164 C190 156, 216 164, 220 182 C224 196, 208 210, 190 206 C174 202, 162 174, 174 164 Z" />
              </g>
            ))}
          </g>

          {/* Connecting rose arc across the globe (Jalandhar <-> Delhi) */}
          <path
            d="M 78 186 Q 140 112 204 128"
            stroke="url(#globeLoveArc)"
            strokeWidth="2.2"
            strokeDasharray="5 4"
            strokeLinecap="round"
            opacity="0.9"
          />

          {/* City Pin 1: Jalandhar */}
          <circle cx="78" cy="186" r="7" fill="#CE2D62" opacity="0.2" />
          <circle cx="78" cy="186" r="3.5" fill="#CE2D62" stroke="#FFFFFF" strokeWidth="1.5" />

          {/* City Pin 2: Delhi */}
          <circle cx="204" cy="128" r="7" fill="#E8527D" opacity="0.22" />
          <circle cx="204" cy="128" r="3.5" fill="#E8527D" stroke="#FFFFFF" strokeWidth="1.5" />

          {/* Grounded contact shadow on top dome right where Couple Beans sit */}
          <ellipse cx="140" cy="60" rx="64" ry="18" fill="url(#beansGlobeContact)" />

          {/* Subtle porcelain specular sheen + rim */}
          <circle cx="140" cy="140" r="124" fill="url(#blushGlobeRim)" />
        </g>

        {/* Crisp delicate sphere rim */}
        <circle cx="140" cy="140" r="124" stroke="#FFFFFF" strokeOpacity="0.8" strokeWidth="1.5" />
      </svg>

      {/* Soft grounded studio floor shadow beneath the globe */}
      <div className="-mt-4 w-44 sm:w-56 h-5 rounded-full bg-[radial-gradient(ellipse_at_center,rgba(88,26,52,0.22)_0%,rgba(88,26,52,0.06)_55%,transparent_75%)] blur-[4px]" />
    </div>
  );
}

function HeroSanctuaryStage() {
  const [poseIdx, setPoseIdx] = useState(0);
  const [stripTake, setStripTake] = useState(0);
  const activePose = HERO_POSES[poseIdx];

  function tilt(e: React.PointerEvent<HTMLDivElement>) {
    if (e.pointerType !== "mouse" || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const box = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - box.left) / box.width - 0.5;
    const y = (e.clientY - box.top) / box.height - 0.5;
    e.currentTarget.style.transform = `rotateX(${-7 * y}deg) rotateY(${8 * x}deg)`;
  }

  const cyclePose = () => {
    playTactileSound("pop");
    setPoseIdx((prev) => (prev + 1) % HERO_POSES.length);
  };

  const snapStrip = () => {
    playTactileSound("shutter");
    setStripTake((prev) => prev + 1);
  };

  return (
    <div
      className="relative w-full max-w-[560px] mx-auto flex flex-col items-center justify-center py-2 sm:py-5 select-none"
      style={{ perspective: 1200 }}
    >
      {/* Mobile (< sm): Centered city pill cleanly above the globe (zero overlap) */}
      <div className="sm:hidden mb-3 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 px-3.5 py-1.5 rounded-full bg-white/95 border border-[#EED6E0] shadow-[0_8px_20px_-12px_rgba(48,20,34,0.24)] max-w-full">
        <span className="inline-flex items-center gap-1 text-[10px] font-mono font-semibold text-stone-800 whitespace-nowrap">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
          Jalandhar · Daylight
          <PikaIcon icon={SunDuoStrokeIcon} size={11} className="text-amber-500 shrink-0" />
        </span>
        <span className="text-stone-300 text-[10px]" aria-hidden="true">·</span>
        <span className="inline-flex items-center gap-1 text-[10px] font-mono font-semibold text-stone-800 whitespace-nowrap">
          Delhi · Cloudy afternoon
          <PikaIcon icon={CloudSunDuoStrokeIcon} size={11} className="text-sky-500 shrink-0" />
        </span>
      </div>

      <div
        onPointerMove={tilt}
        onPointerLeave={(e) => { e.currentTarget.style.transform = ""; }}
        style={{ transformStyle: "preserve-3d" }}
        className="relative w-full h-[310px] sm:h-[470px] flex items-center justify-center motion-safe:transition-transform duration-300 ease-out"
      >
        {/* Soft Studio Key-Light Halo */}
        <div
          aria-hidden="true"
          className="absolute w-72 sm:w-[440px] h-72 sm:h-[440px] rounded-full bg-[radial-gradient(circle,rgba(255,214,229,0.72)_0%,rgba(255,244,247,0.26)_55%,transparent_75%)] blur-2xl pointer-events-none"
        />

        {/* Desktop (sm+): Top-Right Compact Distance & Weather Pill */}
        <div
          style={{ transform: "translateZ(26px)" }}
          className="hidden sm:flex absolute top-1 right-2 z-30 items-center gap-2 px-3 py-1.5 rounded-full bg-white/95 backdrop-blur-xs border border-[#EED6E0] shadow-[0_10px_24px_-14px_rgba(48,20,34,0.28)]"
        >
          <span className="inline-flex items-center gap-1 text-[11px] font-mono font-semibold text-stone-800">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
            Jalandhar · Daylight
            <PikaIcon icon={SunDuoStrokeIcon} size={11} className="text-amber-500" />
          </span>
          <span className="text-stone-300 text-[10px]" aria-hidden="true">·</span>
          <span className="inline-flex items-center gap-1 text-[11px] font-mono font-semibold text-stone-800">
            Delhi · Cloudy afternoon
            <PikaIcon icon={CloudSunDuoStrokeIcon} size={11} className="text-sky-500" />
          </span>
        </div>

        {/* Desktop (sm+): Back-Left Tilted 4-Cut Photobooth Preview Card */}
        <button
          type="button"
          onClick={snapStrip}
          aria-label="Preview photobooth strip with four poses"
          style={{ transform: "translateZ(10px) rotate(-8deg)" }}
          className="hidden sm:block absolute left-2 top-10 z-10 w-[122px] rounded-2xl bg-white p-2 border border-[#ECD6DF] shadow-[0_18px_36px_-18px_rgba(48,20,34,0.34)] cursor-pointer transition-transform duration-200 hover:scale-[1.03] focus-visible:outline-2 focus-visible:outline-[var(--action)]"
        >
          <div
            key={stripTake}
            data-printing={stripTake > 0}
            className="sample-strip space-y-1"
          >
            {STORY_FRAMES.map((f) => (
              <div
                key={f.pose}
                className={`relative h-11 rounded-lg overflow-hidden ${f.tint} border border-stone-200/70`}
              >
                <Image
                  src={`/keepsakes/${f.pose}.webp`}
                  width={90}
                  height={90}
                  unoptimized
                  alt=""
                  className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[64px] h-auto object-contain"
                />
                <span className="absolute top-0.5 left-1 text-[7px] font-mono font-bold text-stone-500">
                  {f.num}
                </span>
              </div>
            ))}
            <div className="pt-0.5 flex items-center justify-between px-0.5 text-[7px] font-mono text-stone-500">
              <span>pairfect.site</span>
              <span className="text-[var(--action)]">♡</span>
            </div>
          </div>
        </button>

        {/* Desktop (sm+): Back-Right Sealed Love Letter Keepsake Card */}
        <Link
          href="/love-letter"
          prefetch={false}
          style={{ transform: "translateZ(14px) rotate(7deg)" }}
          className="hidden sm:block absolute right-1 top-16 z-10 w-[160px] rounded-2xl bg-[#FFFBF4] p-3 border border-[#EED9C8] shadow-[0_18px_36px_-18px_rgba(48,20,34,0.3)] text-left transition-transform duration-200 hover:scale-[1.03]"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-[8px] font-mono font-bold uppercase tracking-[0.14em] text-[var(--action)]">
                Time Capsule
              </p>
              <p className="mt-0.5 font-heading font-bold text-xs text-stone-900 leading-snug">
                Open on 14 Feb
              </p>
            </div>
            <Image
              src="/rituals/rose-wax.webp"
              width={36}
              height={36}
              unoptimized
              alt=""
              className="w-8 h-8 object-contain shrink-0 drop-shadow-xs"
            />
          </div>
          <p className="mt-2 font-[var(--font-caveat)] text-[11px] text-stone-500 leading-snug line-clamp-2">
            “Save this for the night we finally meet…”
          </p>
        </Link>

        {/* Desktop (sm+): Lower-Left Vintage Mid-Century Whisper Radio Activity Card */}
        <Link
          href="/whisper"
          prefetch={false}
          style={{ transform: "translateZ(34px) rotate(-2deg)" }}
          className="hidden sm:flex absolute bottom-4 left-1 z-30 items-center gap-2.5 pl-2 pr-3.5 py-2 rounded-2xl bg-white/95 backdrop-blur-xs border border-[#ECD6DF] shadow-[0_16px_30px_-14px_rgba(48,20,34,0.32)] transition-transform duration-200 hover:scale-[1.03]"
        >
          <div className="w-11 h-9 rounded-xl overflow-hidden bg-[#3B1019] shrink-0 border border-[#5B1D2A]">
            <Image
              src="/whisper/retro-radio-plate.webp"
              width={88}
              height={72}
              unoptimized
              alt=""
              className="w-full h-full object-cover scale-110"
            />
          </div>
          <div className="text-left leading-tight">
            <p className="text-[9px] font-mono font-bold uppercase tracking-wider text-[var(--action)] flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-amber-400 shadow-[0_0_6px_rgba(251,191,36,0.9)]" />
              91.7 FM
            </p>
            <p className="text-xs font-heading font-bold text-stone-900 mt-0.5">
              Midnight Whisper
            </p>
          </div>
        </Link>

        {/* Desktop (sm+): Lower-Right Small Activity / Gratitude Pill */}
        <Link
          href="/gratitude-jar"
          prefetch={false}
          style={{ transform: "translateZ(32px) rotate(3deg)" }}
          className="hidden sm:flex absolute bottom-5 right-1 z-30 items-center gap-2 pl-2 pr-3.5 py-1.5 rounded-2xl bg-white/95 backdrop-blur-xs border border-[#ECD6DF] shadow-[0_14px_28px_-14px_rgba(48,20,34,0.28)] transition-transform duration-200 hover:scale-[1.03]"
        >
          <Image
            src="/keepsakes/jar.webp"
            width={40}
            height={40}
            unoptimized
            alt=""
            className="w-9 h-9 object-contain shrink-0"
          />
          <div className="text-left leading-tight">
            <p className="text-[9px] font-mono uppercase tracking-wider text-stone-500 font-semibold">
              Daily Ritual
            </p>
            <p className="text-xs font-heading font-bold text-stone-900">
              Gratitude Jar
            </p>
          </div>
        </Link>

        {/* CENTERPIECE: Couple Beans Standing Together on Their Shared Blush Porcelain Globe */}
        <div
          style={{ transform: "translateZ(42px)" }}
          className="relative z-20 flex flex-col items-center sm:translate-y-2"
        >
          <button
            type="button"
            onClick={cyclePose}
            aria-label={`Couple Beans pose: ${activePose.label}. Click to switch pose.`}
            className="group relative flex flex-col items-center cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--action)] rounded-full"
          >
            {/* Large 3D Blender Couple Beans perched atop the sunlit globe dome */}
            <Image
              src={`/keepsakes/${activePose.id}.webp`}
              width={290}
              height={290}
              priority
              unoptimized
              alt="Pairfect 3D Couple Beans standing together on a shared blush globe"
              className="relative z-30 w-[180px] h-[180px] sm:w-[245px] sm:h-[245px] object-contain drop-shadow-[0_14px_18px_rgba(68,24,44,0.16)] motion-safe:transition-transform duration-300 group-hover:-translate-y-1.5 group-active:scale-[0.97]"
            />

            {/* Shared Blush Porcelain Globe directly beneath them */}
            <div className="-mt-[62px] sm:-mt-[86px] relative z-10">
              <HeroBlushGlobe />
            </div>
          </button>
        </div>
      </div>

      {/* Pose Indicator Pill cleanly centered below stage */}
      <button
        type="button"
        onClick={cyclePose}
        className="mt-2 sm:mt-1 px-3.5 py-1.5 rounded-full bg-white/90 hover:bg-[#FFF4F7] border border-[#ECD6DF] text-[11px] font-mono text-stone-600 shadow-2xs cursor-pointer transition-colors"
      >
        {activePose.label} · tap to switch pose
      </button>

      {/* Mobile (< sm): Clean 2x2 Sanctuary Quick-Cards aligned neatly below the globe (zero overlap) */}
      <div className="sm:hidden mt-4 grid grid-cols-2 gap-2.5 w-full max-w-[360px]">
        <Link
          href="/photo-booth"
          prefetch={false}
          className="flex items-center gap-2.5 p-2.5 rounded-2xl bg-white/95 border border-[#ECD6DF] shadow-2xs text-left"
        >
          <Image src="/keepsakes/camera.webp" width={38} height={38} unoptimized alt="" className="w-9 h-9 object-contain shrink-0" />
          <div className="min-w-0 leading-tight">
            <p className="text-[9px] font-mono uppercase tracking-wider text-[var(--action)] font-bold">Duo Booth</p>
            <p className="text-xs font-heading font-bold text-stone-900 truncate mt-0.5">3-Shot Strip</p>
          </div>
        </Link>
        <Link
          href="/love-letter"
          prefetch={false}
          className="flex items-center gap-2.5 p-2.5 rounded-2xl bg-[#FFFBF4] border border-[#EED9C8] shadow-2xs text-left"
        >
          <Image src="/rituals/rose-wax.webp" width={34} height={34} unoptimized alt="" className="w-8 h-8 object-contain shrink-0" />
          <div className="min-w-0 leading-tight">
            <p className="text-[9px] font-mono uppercase tracking-wider text-[var(--action)] font-bold">Time Capsule</p>
            <p className="text-xs font-heading font-bold text-stone-900 truncate mt-0.5">Open 14 Feb</p>
          </div>
        </Link>
        <Link
          href="/whisper"
          prefetch={false}
          className="flex items-center gap-2.5 p-2.5 rounded-2xl bg-white/95 border border-[#ECD6DF] shadow-2xs text-left"
        >
          <div className="w-9 h-8 rounded-lg overflow-hidden bg-[#3B1019] shrink-0 border border-[#5B1D2A]">
            <Image src="/whisper/retro-radio-plate.webp" width={72} height={64} unoptimized alt="" className="w-full h-full object-cover scale-110" />
          </div>
          <div className="min-w-0 leading-tight">
            <p className="text-[9px] font-mono uppercase tracking-wider text-[var(--action)] font-bold">91.7 FM</p>
            <p className="text-xs font-heading font-bold text-stone-900 truncate mt-0.5">Whisper</p>
          </div>
        </Link>
        <Link
          href="/gratitude-jar"
          prefetch={false}
          className="flex items-center gap-2.5 p-2.5 rounded-2xl bg-white/95 border border-[#ECD6DF] shadow-2xs text-left"
        >
          <Image src="/keepsakes/jar.webp" width={38} height={38} unoptimized alt="" className="w-9 h-9 object-contain shrink-0" />
          <div className="min-w-0 leading-tight">
            <p className="text-[9px] font-mono uppercase tracking-wider text-stone-500 font-bold">Daily Ritual</p>
            <p className="text-xs font-heading font-bold text-stone-900 truncate mt-0.5">Gratitude Jar</p>
          </div>
        </Link>
      </div>
    </div>
  );
}

/* ════════════════════════════════════════════════════════════════════════
   5. PRIVATE & ENCRYPTED SANCTUARY SECTION
   ════════════════════════════════════════════════════════════════════════ */
function PrivateSanctuarySection() {
  return (
    <section className="w-full min-w-0 py-14 px-4 sm:px-6 max-w-[1100px] mx-auto">
        <div className="w-full rounded-3xl bg-[#FFFDFB] border border-[#F0D5DF] shadow-md p-6 sm:p-10 flex flex-col md:flex-row md:items-center justify-between gap-8 relative overflow-hidden">
          <div className="flex flex-col sm:flex-row sm:items-center gap-5 max-w-2xl relative z-10">
            <KeepsakeBeans initial="hug" />
            <div className="space-y-2.5">
              <h2 className="text-2xl sm:text-4xl font-heading font-bold text-stone-900 tracking-[-0.03em] leading-tight">
                Just the two of you,{" "}
                <span className="text-[var(--rose-display)]">
                  no third wheels
                </span>
                .
              </h2>
              <p className="text-xs sm:text-sm font-sans text-stone-600 leading-relaxed">
                Your room is invite-only — no public feed, no followers, and no ads. Just a quiet space shared between the two of you.
              </p>
            </div>
          </div>

          <div className="flex flex-col items-start md:items-end gap-2 shrink-0 relative z-10">
            <Link prefetch={false}
              href="/onboarding"
              className="px-6 py-3.5 rounded-xl bg-[var(--action)] hover:brightness-90 active:scale-[0.97] text-white font-heading text-sm font-bold shadow-md transition-all cursor-pointer inline-flex items-center gap-2"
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
    </section>
  );
}

/* ════════════════════════════════════════════════════════════════════════
   7. FAQ ACCORDION SECTION
   ════════════════════════════════════════════════════════════════════════ */
function FaqSection() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);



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
                <span className="text-stone-600 group-hover:text-stone-900 ml-4 shrink-0">
                  <PikaIcon
                    icon={isOpen ? MultipleCrossCancelDuoStrokeIcon : PlusDuoStrokeIcon}
                    size={16}
                  />
                </span>
              </button>
                {isOpen && (
                  <div
                    id={`faq-panel-${idx}`}




                    className="overflow-hidden"
                  >
                    <p className="mt-3 text-xs sm:text-sm text-stone-600 font-sans leading-relaxed">
                      {faq.a}
                    </p>
                  </div>
                )}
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
    <div className="relative min-h-screen flex flex-col overflow-x-hidden bg-white text-stone-900 font-sans selection:bg-rose-100 selection:text-rose-900">

      {/* Clean White Sticky Navbar */}
      <header className="w-full bg-white/95 backdrop-blur-md border-b border-stone-200/80 sticky top-0 z-40">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-8 py-3.5 flex items-center justify-between">
          <Link prefetch={false} href="/" className="group inline-flex items-center shrink-0" aria-label="Pairfect Home">
            <PairfectLogo size="lg" />
          </Link>

          {/* Navigation Links */}
          <nav className="hidden lg:flex items-center space-x-4 xl:space-x-7 text-xs font-mono font-bold text-stone-600 uppercase tracking-wider">
            <a href="#activities" className="hover:text-stone-900 transition-colors">
              Activities
            </a>
            <Link prefetch={false} href="/photo-booth" className="hover:text-stone-900 transition-colors">
              Photobooth
            </Link>
            <Link prefetch={false} href="/cinema" className="hover:text-stone-900 transition-colors">
              Cinema
            </Link>
            <Link prefetch={false} href="/bouquet" className="hover:text-stone-900 transition-colors">
              Bouquets
            </Link>
            <Link prefetch={false} href="/love-letter" className="hover:text-stone-900 transition-colors">
              Letters
            </Link>
            <Link prefetch={false} href="/pricing" className="hover:text-stone-900 transition-colors">
              Pricing
            </Link>
            <a href="#faq" className="hover:text-stone-900 transition-colors">
              FAQ
            </a>
          </nav>

          {/* Account actions */}
          <div className="flex items-center gap-3">
            <Link prefetch={false}
              href="/login"
              className="inline-flex shrink-0 items-center whitespace-nowrap text-xs font-semibold text-stone-700 hover:text-stone-900 min-h-11 py-2 transition-colors"
            >
              Sign In
            </Link>
            <Link prefetch={false} href="/signup"
              className="hidden sm:inline-flex min-h-11 px-5 rounded-xl bg-[var(--action)] text-white font-bold text-sm items-center hover:brightness-90">
              Join free
            </Link>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-nav-drawer"
              aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
              className="lg:hidden w-11 h-11 rounded-xl border border-stone-200 bg-white text-stone-800 flex items-center justify-center cursor-pointer shrink-0"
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
          {mobileMenuOpen && (
            <nav
              id="mobile-nav-drawer"
              aria-label="Mobile navigation"




              className="lg:hidden overflow-hidden border-t border-stone-200 bg-white"
            >
              <div className="px-4 py-3 flex flex-col gap-1 text-xs font-mono font-bold uppercase tracking-wider text-stone-700">
                <Link href="/signup" prefetch={false} className="min-h-11 px-3 flex items-center text-[var(--action)]">Join free</Link>
                <a href="#activities" onClick={() => setMobileMenuOpen(false)} className="min-h-[44px] px-3 flex items-center rounded-xl hover:bg-stone-50">Activities</a>
                <Link prefetch={false} href="/photo-booth" onClick={() => setMobileMenuOpen(false)} className="min-h-[44px] px-3 flex items-center rounded-xl hover:bg-stone-50">Photobooth</Link>
                <Link prefetch={false} href="/cinema" onClick={() => setMobileMenuOpen(false)} className="min-h-[44px] px-3 flex items-center rounded-xl hover:bg-stone-50">Cozy Cinema</Link>
                <Link prefetch={false} href="/bouquet" onClick={() => setMobileMenuOpen(false)} className="min-h-[44px] px-3 flex items-center rounded-xl hover:bg-stone-50">Bouquets</Link>
                <Link prefetch={false} href="/love-letter" onClick={() => setMobileMenuOpen(false)} className="min-h-[44px] px-3 flex items-center rounded-xl hover:bg-stone-50">Letters</Link>
                <Link prefetch={false} href="/pricing" onClick={() => setMobileMenuOpen(false)} className="min-h-[44px] px-3 flex items-center rounded-xl hover:bg-stone-50">Pricing</Link>
                <a href="#faq" onClick={() => setMobileMenuOpen(false)} className="min-h-[44px] px-3 flex items-center rounded-xl hover:bg-stone-50">FAQ</a>
              </div>
            </nav>
          )}
      </header>

      <main id="main-content" className="flex-1 w-full min-w-0">
      {/* Hero Section with Clean Warm Blush Wash (Zero Grid) */}
      <section className="relative overflow-hidden pt-12 sm:pt-16 pb-16">
        <div className="absolute inset-0 pointer-events-none overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-[560px] bg-gradient-to-b from-[#FFE8F0] via-[#FFF5F8] to-transparent" />
        </div>

        <div className="max-w-[1360px] mx-auto px-4 sm:px-8 relative z-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center">

            {/* Left Column: Eyebrow, Headline, Concise Copy, CTAs */}
            <div className="lg:col-span-6 space-y-6 text-left relative">
              <p className="inline-flex items-center gap-2 text-xs font-mono font-bold uppercase tracking-[0.16em] text-[var(--action)]">
                <span className="w-1.5 h-1.5 rounded-full bg-[var(--action)]" aria-hidden="true" />
                <span>Built for two</span>
              </p>

              {/* Headline */}
              <div className="relative">
                <h1 className="text-4xl sm:text-6xl md:text-[4.25rem] font-heading font-bold text-stone-900 tracking-[-0.035em] leading-[1.04]">
                  A Private Sanctuary for{" "}
                  <span className="text-[var(--rose-display)]">
                    Two Hearts
                  </span>
                </h1>
              </div>

              {/* Concise Supporting Copy */}
              <p className="text-base sm:text-lg font-sans text-stone-600 leading-relaxed max-w-lg">
                Date nights, sealed letters, midnight whispers, and shared memories — all in one private room.
              </p>

              {/* Primary & Secondary CTAs */}
              <div className="relative pt-1">
                <div className="flex flex-wrap items-center gap-3">
                  <a
                    href="#activities"
                    className="flex-1 sm:flex-none justify-center min-h-[52px] px-5 sm:px-7 py-3.5 rounded-xl bg-[var(--action)] hover:brightness-90 active:scale-[0.97] text-white font-heading text-sm font-bold shadow-[0_10px_24px_-8px_rgba(180,40,84,0.45)] transition-all flex items-center gap-2 cursor-pointer"
                  >
                    <span>Pick an activity</span>
                    <PikaIcon icon={ArrowRightDuoStrokeIcon} size={15} />
                  </a>
                  <a
                    href="#free-tools"
                    className="flex-1 sm:flex-none justify-center min-h-[52px] px-5 sm:px-7 py-3.5 rounded-xl border border-[#DFC6D0] bg-white hover:bg-[#FFF7FA] active:scale-[0.97] text-stone-900 font-heading text-sm font-bold transition-all cursor-pointer inline-flex items-center gap-2 shadow-2xs"
                  >
                    <span>Explore Pairfect</span>
                  </a>
                </div>
              </div>

              <p className="text-sm text-stone-600">
                No download.{" "}
                <a href="#free-tools" className="font-semibold text-[var(--action)] underline underline-offset-4">
                  Try free tools without signing in
                </a>
              </p>
            </div>

            {/* Right Column: Grounded 3D Couple Beans Focal Stage + Layered Sanctuary Cards */}
            <div className="lg:col-span-6 flex justify-center">
              <HeroSanctuaryStage />
            </div>

          </div>
        </div>
      </section>

      <DeferredSection minHeightClass="min-h-[640px] sm:min-h-[620px]"><DayInPairfectRoom /></DeferredSection>
      <DeferredSection id="activities"><ActivitiesCarousel /></DeferredSection>
      <DeferredSection><Clothesline /></DeferredSection>

      {/* Private & Encrypted Sanctuary Section */}
      <PrivateSanctuarySection />

      <section aria-labelledby="free-tools" className="mx-auto w-full max-w-[1160px] px-4 sm:px-6 py-16 sm:py-20">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-2 max-w-xl">
            <p className="inline-flex items-center gap-2 text-xs font-mono font-bold uppercase tracking-[0.16em] text-[var(--action)]">
              <span className="w-1.5 h-1.5 rounded-full bg-[var(--action)]" aria-hidden="true" />
              <span>Try right now · No sign-in</span>
            </p>
            <h2 id="free-tools" className="text-3xl sm:text-4xl font-heading font-bold text-stone-900 tracking-[-0.03em]">
              Make something for them
            </h2>
            <p className="text-sm sm:text-base text-stone-600 leading-relaxed">
              Craft a keepsake in seconds, download it for free, or open your private room to keep every memory in one place.
            </p>
          </div>
          <Link
            href="/signup"
            prefetch={false}
            className="self-start sm:self-auto text-xs font-heading font-bold text-[var(--action)] hover:underline underline-offset-4 py-1"
          >
            Or build your shared room →
          </Link>
        </div>

        <div className="mt-8 grid gap-5 sm:grid-cols-3">
          {([
            [
              "photo-booth",
              "Solo photo booth",
              "camera",
              "3-shot strip PNG",
              "Snap three poses, pick a vintage frame, and save a print-ready strip or Story card.",
              "Open booth",
            ],
            [
              "love-letter",
              "Love letter maker",
              "letter",
              "Wax-sealed card",
              "Write a handwritten-style note on warm cotton stationery ready to send or post.",
              "Write a card",
            ],
            [
              "bouquet",
              "Virtual bouquet maker",
              "flowers",
              "Custom 3D blooms",
              "Arrange original studio flowers, tuck in a short gift note, and share in one tap.",
              "Pick flowers",
            ],
          ] as const).map(([slug, title, image, tag, desc, cta]) => (
            <Link
              key={slug}
              prefetch={false}
              href={`/tools/${slug}`}
              className="group relative flex flex-col justify-between rounded-[28px] bg-[#FFF6F9] hover:bg-[#FFF0F5] border border-[#F2D9E3] hover:border-[#E5B8CA] p-5 sm:p-6 shadow-[0_14px_34px_-22px_rgba(74,24,46,0.28)] hover:shadow-[0_20px_42px_-20px_rgba(180,40,84,0.28)] transition-all duration-200 hover:-translate-y-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--action)]"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="px-2.5 py-1 rounded-full bg-white/90 border border-[#EED6E0] text-[10px] font-mono font-bold uppercase tracking-wider text-stone-600">
                    {tag}
                  </span>
                  <span className="text-[10px] font-mono font-semibold text-stone-500">
                    Free
                  </span>
                </div>

                {/* Framed 3D Studio Stage with soft grounded floor shadow */}
                <div className="relative my-5 flex items-center justify-center h-[170px] sm:h-[195px]">
                  <div
                    aria-hidden="true"
                    className="absolute bottom-2 w-36 h-6 rounded-full bg-[radial-gradient(ellipse_at_center,rgba(68,24,44,0.18)_0%,rgba(68,24,44,0.05)_55%,transparent_75%)] blur-[3px] transition-transform duration-300 group-hover:scale-95"
                  />
                  <StudioObject
                    name={image}
                    animated={image === "camera"}
                    size={196}
                    className="relative z-10 w-[160px] sm:w-[186px] drop-shadow-[0_14px_18px_rgba(68,24,44,0.12)] motion-safe:transition-transform duration-300 motion-safe:group-hover:-translate-y-1.5 motion-safe:group-hover:-rotate-2"
                  />
                </div>

                <h3 className="font-heading font-bold text-lg text-stone-900 tracking-[-0.02em] group-hover:text-[var(--action)] transition-colors">
                  {title}
                </h3>
                <p className="mt-1.5 text-xs sm:text-[13px] font-sans text-stone-600 leading-relaxed">
                  {desc}
                </p>
              </div>

              <div className="mt-5 pt-4 border-t border-[#EED6E0]/80 flex items-center justify-between text-xs font-heading font-bold text-[var(--action)]">
                <span>{cta}</span>
                <span className="w-7 h-7 rounded-full bg-white border border-[#EED6E0] group-hover:bg-[var(--action)] group-hover:border-[var(--action)] group-hover:text-white flex items-center justify-center transition-colors">
                  <PikaIcon icon={ArrowRightDuoStrokeIcon} size={13} />
                </span>
              </div>
            </Link>
          ))}
        </div>

        {/* Curated Editorial Guides Bar */}
        <nav
          aria-label="Ideas for two"
          className="mt-8 pt-6 border-t border-[#F0DCE4] flex flex-wrap items-center gap-2.5 text-xs"
        >
          <span className="font-mono font-bold uppercase tracking-[0.12em] text-stone-500 mr-1">
            Guides for two
          </span>
          {[
            ["/long-distance-relationship-activities", "Long-distance date ideas"],
            ["/online-games-for-couples", "Games for couples"],
            ["/best-couples-apps", "Compare couples apps"],
          ].map(([href, label]) => (
            <Link
              key={href}
              href={href}
              prefetch={false}
              className="min-h-9 px-3.5 rounded-full bg-[#FFF8FA] hover:bg-[#FFEBF2] border border-[#EED6E0] text-stone-700 hover:text-[var(--action)] font-medium inline-flex items-center transition-colors"
            >
              {label}
            </Link>
          ))}
        </nav>
      </section>

      {/* FAQ Accordion */}
      <FaqSection />
      </main>

      {/* Clean, Honest Footer Aligned with Pairfect Policies */}
      <footer className="w-full min-w-0 border-t border-stone-200 py-12 px-4 sm:px-8 bg-white">
        <div className="max-w-[1360px] mx-auto flex flex-col md:flex-row items-center justify-between gap-8">
          {/* Brand Logo */}
          <div className="flex flex-col sm:flex-row items-center gap-4 text-center sm:text-left">
            <Link prefetch={false} href="/" className="group inline-flex items-center shrink-0" aria-label="Pairfect Home">
              <PairfectLogo size="md" />
            </Link>
            <div className="hidden sm:block h-4 w-px bg-stone-300" />
            <p className="text-xs text-stone-500 font-sans">
              A private relationship sanctuary built strictly for two. Zero ads. Encrypted memories.
            </p>
          </div>

          {/* Genuine & Relevant Links (No fake features or dead routes) */}
          <div className="flex flex-wrap justify-center items-center gap-x-6 gap-y-2 text-xs font-mono text-stone-600">
            <Link prefetch={false} href="/privacy" className="hover:text-rose-600 transition-colors">
              Privacy &amp; Terms
            </Link>
            <Link prefetch={false} href="/cinema" className="hover:text-rose-600 transition-colors">
              Cozy Cinema
            </Link>
            <Link prefetch={false} href="/photo-booth" className="hover:text-rose-600 transition-colors">
              Virtual Photobooth
            </Link>
            <Link prefetch={false} href="/play" className="hover:text-rose-600 transition-colors">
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
            <p className="text-xs text-stone-600 font-mono">
              &copy; 2026 pairfect.site &middot; private room for two
            </p>
            <p className="text-[11px] text-stone-600 font-mono">
              No public feeds &middot; No data selling &middot; Invite-only rooms
            </p>
          </div>
        </div>
      </footer>

    </div>
  );
}
