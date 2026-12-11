"use client";

import React, { useEffect, useState } from "react";
import Image from "next/image";
import { motion, AnimatePresence } from "framer-motion";
import { PikaIcon } from "@pikaicons/react";
import {
  Ai01DuoStrokeIcon,
  BatteryThreeCellDuoStrokeIcon,
  CameraDuoStrokeIcon,
  CheckTickCircleDuoStrokeIcon,
  GiftDuoStrokeIcon,
  HeadphonesDuoStrokeIcon,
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
import { FILM_STOCK_GRADES, type FilmStockGrade } from "@/lib/booth/strip-engine";

const EASE_OUT_EXPO: [number, number, number, number] = [0.23, 1, 0.32, 1];

/* ════════════════════════════════════════════════════════════════════════
   1. ACTUAL 35MM PHOTOBOOTH STRIP PREVIEW (Pin #2)
   ════════════════════════════════════════════════════════════════════════ */
const BOOTH_STOCK_KEYS: FilmStockGrade[] = ["fuji", "instax", "bw", "golden"];

const BOOTH_STRIP_FRAMES = [
  { src: "/booth/couple-heart.jpg", code: "01A", alt: "Couple heart pose" },
  { src: "/booth/couple-peace.jpg", code: "02A", alt: "Couple peace sign pose" },
  { src: "/booth/couple-cozy.jpg", code: "03A", alt: "Cozy coffee date pose" },
  { src: "/booth/couple-reunion.jpg", code: "04A", alt: "Warm reunion hug pose" },
];

export function PhotoboothStripPreview() {
  const [grade, setGrade] = useState<FilmStockGrade>("fuji");
  const activeStock = FILM_STOCK_GRADES[grade];

  return (
    <div className="h-full flex flex-col justify-between p-3 bg-[#FFF8F9] text-[#24141E] font-sans text-xs select-none relative overflow-hidden">
      {/* Studio desk header */}
      <div className="flex items-center justify-between text-[10px] font-mono text-[#573846] pb-1.5 border-b border-[#F5CAD6]/80">
        <span className="font-bold text-[#E8527D] flex items-center gap-1.5">
          <PikaIcon icon={CameraDuoStrokeIcon} size={13} />
          STUDIO 35MM
        </span>
        <span className="tabular-nums text-[9px] text-[#6E495B] font-semibold">
          4-CUT STRIP
        </span>
      </div>

      {/* Actual 35mm Celluloid Film Strip (strip-engine.ts filmStrip spec) */}
      <motion.div
        initial={{ y: 8, opacity: 0.92 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.45, ease: EASE_OUT_EXPO }}
        className="my-auto mx-auto w-[166px] rounded-[6px] bg-[#141210] px-2.5 py-1.5 shadow-[0_12px_24px_-8px_rgba(36,20,30,0.36)] border border-stone-800 relative"
      >
        {/* Left & Right 35mm Sprocket Rails */}
        <div
          aria-hidden
          className="absolute left-1 top-1.5 bottom-1.5 flex flex-col justify-between pointer-events-none"
        >
          {Array.from({ length: 10 }).map((_, i) => (
            <span
              key={`l-${i}`}
              className="w-[4px] h-[6px] rounded-[1px] bg-[#FAF4F6]/85 block"
            />
          ))}
        </div>
        <div
          aria-hidden
          className="absolute right-1 top-1.5 bottom-1.5 flex flex-col justify-between pointer-events-none"
        >
          {Array.from({ length: 10 }).map((_, i) => (
            <span
              key={`r-${i}`}
              className="w-[4px] h-[6px] rounded-[1px] bg-[#FAF4F6]/85 block"
            />
          ))}
        </div>

        {/* Top film edge code */}
        <div className="flex items-center justify-between text-[6px] font-mono tracking-[0.14em] text-amber-400/90 px-1.5 pb-1">
          <span>PAIRFECT 400</span>
          <span>DX 35MM</span>
        </div>

        {/* 4 Synchronized Frames */}
        <div className="space-y-1 px-1.5">
          {BOOTH_STRIP_FRAMES.map((frame) => (
            <div
              key={frame.code}
              className="relative h-[58px] w-full rounded-[2px] overflow-hidden bg-stone-900 ring-1 ring-white/10"
            >
              <Image
                src={frame.src}
                alt={frame.alt}
                fill
                sizes="150px"
                className="object-cover transition-[filter] duration-300"
                style={{ filter: activeStock.filter }}
              />
              <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_52%,rgba(0,0,0,0.34)_100%)] pointer-events-none" />
              <span className="absolute bottom-0.5 right-1 font-mono text-[6px] tracking-widest text-amber-300/90 drop-shadow-xs">
                {frame.code}
              </span>
            </div>
          ))}
        </div>

        {/* Bottom archival stamp */}
        <div className="flex items-center justify-between text-[6px] font-mono tracking-wider text-stone-400 px-1.5 pt-1">
          <span className="text-rose-300 font-bold">FOR TWO</span>
          <span className="tabular-nums">DEC 2026</span>
        </div>
      </motion.div>

      {/* Interactive Film Stock Selector */}
      <div className="pt-1.5 border-t border-[#F5CAD6]/70 space-y-1">
        <div className="flex items-center justify-between text-[8.5px] font-mono text-[#6E495B]">
          <span>FILM STOCK</span>
          <span className="font-bold text-[#24141E]">{activeStock.label}</span>
        </div>
        <div className="grid grid-cols-4 gap-1">
          {BOOTH_STOCK_KEYS.map((key) => {
            const isSelected = grade === key;
            const shortLabel =
              key === "fuji"
                ? "Fuji"
                : key === "instax"
                ? "Instax"
                : key === "bw"
                ? "B&W"
                : "Gold";
            return (
              <button
                key={key}
                type="button"
                onClick={() => setGrade(key)}
                className={`py-1 rounded-lg font-mono text-[8.5px] font-bold transition-transform active:scale-95 cursor-pointer border ${
                  isSelected
                    ? "bg-[#24141E] text-white border-[#24141E]"
                    : "bg-white text-[#573846] border-[#F5CAD6] hover:border-[#E8527D]/60"
                }`}
              >
                {shortLabel}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/* ════════════════════════════════════════════════════════════════════════
   2. CLEAN IQ DUEL PREVIEW MATCHING REAL /iq-duel UI (Pin #4)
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
  const r = 17;
  const circ = 2 * Math.PI * r;
  const dash = circ * (seconds / total);

  return (
    <div className="h-full flex flex-col justify-between p-3.5 bg-[#FFF4F7] text-[#24141E] font-sans text-xs select-none">
      {/* Header matching src/app/iq-duel/page.tsx */}
      <div className="flex items-center justify-between pb-2 border-b border-[#F5CAD6]/80">
        <div className="space-y-0.5">
          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[8.5px] font-mono font-bold tracking-wider uppercase text-[#E8527D] bg-[#E8527D]/10 border border-[#E8527D]/25">
            PATTERN
          </span>
          <p className="font-mono text-[9px] text-[#6E495B] tabular-nums">
            Round 3 of 5
          </p>
        </div>

        {/* Real CircularTimer ring from iq-duel/page.tsx */}
        <div className="relative w-10 h-10 shrink-0">
          <svg className="w-full h-full -rotate-90" viewBox="0 0 42 42">
            <circle
              cx="21"
              cy="21"
              r={r}
              fill="none"
              stroke="#F5CAD6"
              strokeWidth="3.2"
            />
            <circle
              cx="21"
              cy="21"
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
          <span className="absolute inset-0 flex items-center justify-center font-mono text-[10px] font-black text-[#24141E] tabular-nums">
            {seconds}
          </span>
        </div>
      </div>

      {/* Question Card */}
      <div className="my-auto space-y-2.5">
        <div className="rounded-2xl bg-white border border-[#F5CAD6] p-3 shadow-[0_6px_18px_-8px_rgba(232,82,125,0.18)] space-y-2">
          <p className="text-[10.5px] font-semibold text-[#573846]">
            Complete the sequence:
          </p>
          <div className="grid grid-cols-5 gap-1.5 text-center font-mono">
            {["2", "6", "12", "20", "?"].map((n, idx) => (
              <div
                key={idx}
                className={`py-1.5 rounded-lg text-xs font-black tabular-nums border ${
                  n === "?"
                    ? "bg-[#FFF0F4] border-[#E8527D] text-[#E8527D]"
                    : "bg-[#FAF8F5] border-stone-200 text-[#24141E]"
                }`}
              >
                {n}
              </div>
            ))}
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
                className={`px-2.5 py-2 rounded-xl border text-left transition-all active:scale-[0.97] cursor-pointer flex items-center justify-between ${
                  showCorrect
                    ? "bg-emerald-50 border-emerald-500 text-emerald-950"
                    : showWrong
                    ? "bg-rose-50 border-rose-400 text-rose-900"
                    : "bg-white border-[#F5CAD6] text-[#24141E] hover:border-[#E8527D]/60"
                }`}
              >
                <span className="font-mono text-[10px] font-bold tabular-nums">
                  <span className="text-[#6E495B] mr-1">{opt.key}.</span>
                  {opt.value}
                </span>
                {showCorrect && (
                  <PikaIcon
                    icon={CheckTickCircleDuoStrokeIcon}
                    size={14}
                    className="text-emerald-600"
                  />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Live Couple Estimate Footer */}
      <div className="pt-2 border-t border-[#F5CAD6]/80 space-y-1.5">
        <div className="flex items-center justify-between font-mono text-[9px] tabular-nums">
          <span className="font-bold text-[#E8527D]">You · 138 IQ</span>
          <span className="font-bold text-[#4F86F7]">Partner · 132 IQ</span>
        </div>
        <div className="w-full h-1.5 rounded-full bg-white border border-[#F5CAD6]/70 overflow-hidden flex">
          <div className="h-full bg-[#E8527D] w-[54%]" />
          <div className="h-full bg-[#4F86F7] w-[46%]" />
        </div>
      </div>
    </div>
  );
}

/* ════════════════════════════════════════════════════════════════════════
   3. ACTUAL DIGIBOUQUET CANVAS PREVIEW (Pin #5)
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
    <div className="h-full flex flex-col justify-between p-2.5 bg-[#FBF8F3] text-[#24141E] font-sans text-xs select-none overflow-hidden">
      {/* Studio Bar */}
      <div className="flex items-center justify-between text-[9.5px] font-mono text-[#573846] px-1 pb-1">
        <span className="flex items-center gap-1 font-bold text-emerald-800">
          <PikaIcon icon={GiftDuoStrokeIcon} size={13} className="text-emerald-600" />
          Floral Studio
        </span>
        <span className="tabular-nums text-[9px] text-stone-500 font-semibold">
          {active.flowers.length} stems
        </span>
      </div>

      {/* Actual BouquetCanvas scaled cleanly into the phone viewport */}
      <div className="my-auto mx-auto relative w-[230px] h-[288px] rounded-2xl overflow-hidden shadow-[0_12px_24px_-10px_rgba(36,20,30,0.22)] border border-amber-900/10">
        <div
          className="origin-top-left"
          style={{
            width: 460,
            height: 575,
            transform: "scale(0.5)",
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
              className={`py-1 rounded-lg font-mono text-[8.5px] font-bold border transition-transform active:scale-95 cursor-pointer ${
                presetIdx === idx
                  ? "bg-[#24141E] text-white border-[#24141E]"
                  : "bg-white text-[#573846] border-stone-200 hover:border-emerald-400"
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
   4. REAL LOVE LETTER WAX-SEAL ENVELOPE -> LETTER TRANSITION (Pin #6)
   ════════════════════════════════════════════════════════════════════════ */
type LetterPhase = "sealed" | "shattering" | "open";

export function LoveLetterTransitionPreview() {
  const [phase, setPhase] = useState<LetterPhase>("sealed");
  const [userControlled, setUserControlled] = useState(false);

  useEffect(() => {
    if (userControlled) return;
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let t0: ReturnType<typeof setTimeout>;
    let t1: ReturnType<typeof setTimeout>;
    let t2: ReturnType<typeof setTimeout>;
    let t3: ReturnType<typeof setTimeout>;

    if (prefersReduced) {
      t0 = setTimeout(() => setPhase("open"), 0);
      return () => clearTimeout(t0);
    }

    const runCycle = (delayStart: number) => {
      t0 = setTimeout(() => {
        setPhase("sealed");
        t1 = setTimeout(() => {
          setPhase("shattering");
          t2 = setTimeout(() => {
            setPhase("open");
            t3 = setTimeout(() => runCycle(0), 3400);
          }, 520);
        }, 1900);
      }, delayStart);
    };

    runCycle(0);
    return () => {
      clearTimeout(t0);
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
    };
  }, [userControlled]);

  const handleToggle = () => {
    setUserControlled(true);
    if (phase === "open") {
      setPhase("sealed");
    } else if (phase === "sealed") {
      setPhase("shattering");
      setTimeout(() => setPhase("open"), 480);
    }
  };

  return (
    <div className="h-full flex flex-col justify-between p-3 bg-[#FAF6EE] text-[#24141E] font-sans text-xs select-none relative overflow-hidden">
      {/* Archival header */}
      <div className="flex items-center justify-between text-[9.5px] font-mono text-[#7C5A46] border-b border-[#E5D5BC] pb-1.5">
        <span className="font-bold tracking-wider uppercase text-[#8A1C2D]">
          PAR AVION
        </span>
        <span className="text-[8.5px] uppercase tracking-wider">
          {phase === "open" ? "Unsealed" : "Wax Sealed"}
        </span>
      </div>

      {/* Interactive Envelope + Letter Stage */}
      <div className="my-auto relative flex flex-col items-center justify-center h-[296px]">
        <div
          className="relative w-[224px] h-[162px] mt-16 rounded-2xl shadow-[0_14px_30px_-10px_rgba(74,48,28,0.28)]"
          style={{
            background: "linear-gradient(180deg, #F5EBDA 0%, #EADAC0 100%)",
            perspective: "900px",
          }}
        >
          {/* Rising Cotton Letter emerging from inside the envelope */}
          <AnimatePresence>
            {phase === "open" && (
              <motion.div
                key="cotton-letter"
                initial={{ y: 42, opacity: 0, scale: 0.94 }}
                animate={{ y: -96, opacity: 1, scale: 1 }}
                exit={{ y: 36, opacity: 0, scale: 0.95 }}
                transition={{ duration: 0.65, ease: EASE_OUT_EXPO }}
                className="absolute inset-x-2.5 top-2 z-20 rounded-xl bg-[#FFFDF9] border border-[#E5D5BC] shadow-[0_12px_26px_-8px_rgba(74,48,28,0.22)] p-3 space-y-1.5"
              >
                <div className="flex items-center justify-between text-[8px] font-mono text-[#8C705B] border-b border-[#F2E6D6] pb-1">
                  <span>NOV 10 · 11:42 PM</span>
                  <span className="text-[#8A1C2D] font-bold">AES-256</span>
                </div>
                <p className="font-script text-[15px] leading-[1.35] text-[#2A1B16]">
                  &ldquo;I saw the crescent moon tonight and wondered if you are
                  looking at the exact same sky right now...&rdquo;
                </p>
                <p className="text-right font-serif italic text-[10px] text-[#8A1C2D]">
                  — Always yours
                </p>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Envelope Front Pocket Folds (exact geometry from love-letter/page.tsx) */}
          <svg
            viewBox="0 0 400 260"
            className="absolute inset-0 w-full h-full pointer-events-none z-30 rounded-2xl overflow-hidden"
            preserveAspectRatio="none"
            fill="none"
          >
            <path
              d="M0,0 L180,140 L0,260 Z"
              fill="rgba(240,226,204,0.95)"
              stroke="rgba(160,130,90,0.35)"
              strokeWidth="1.4"
            />
            <path
              d="M400,0 L220,140 L400,260 Z"
              fill="rgba(240,226,204,0.95)"
              stroke="rgba(160,130,90,0.35)"
              strokeWidth="1.4"
            />
            <path
              d="M0,260 L200,125 L400,260 Z"
              fill="rgba(235,218,192,0.98)"
              stroke="rgba(160,130,90,0.4)"
              strokeWidth="1.5"
            />
          </svg>

          {/* 3D Hinged Top Triangular Flap */}
          <motion.div
            className="absolute top-0 left-0 right-0 h-[55%] origin-top pointer-events-none"
            style={{
              transformStyle: "preserve-3d",
              zIndex: phase === "open" ? 10 : 35,
            }}
            animate={{
              rotateX: phase === "open" ? -175 : 0,
            }}
            transition={{ duration: 0.55, ease: EASE_OUT_EXPO }}
          >
            <svg
              viewBox="0 0 400 130"
              className="w-full h-full drop-shadow-sm"
              preserveAspectRatio="none"
              fill="none"
            >
              <path
                d="M16,0 L384,0 Q400,0 398,16 L204,125 Q200,127 196,125 L2,16 Q0,0 16,0 Z"
                fill="#EFE4CD"
                stroke="rgba(160,130,90,0.42)"
                strokeWidth="1.5"
              />
            </svg>
          </motion.div>

          {/* Authentic 3D Crimson Wax Seal + Shatter Shards */}
          <div className="absolute left-1/2 top-[48%] -translate-x-1/2 -translate-y-1/2 z-40">
            {phase === "shattering" && (
              <div className="relative w-14 h-14 pointer-events-none">
                {[
                  { x: -26, y: -22, r: -35, bg: "#781121" },
                  { x: 26, y: -20, r: 30, bg: "#96172B" },
                  { x: -30, y: 12, r: -25, bg: "#5E0B19" },
                  { x: 28, y: 14, r: 28, bg: "#781121" },
                  { x: 0, y: -28, r: 15, bg: "#C22941" },
                  { x: 2, y: 26, r: -18, bg: "#5E0B19" },
                ].map((shard, idx) => (
                  <motion.div
                    key={idx}
                    className="absolute left-1/2 top-1/2 w-4 h-4 rounded-full shadow-sm"
                    style={{ background: shard.bg }}
                    initial={{ x: -8, y: -8, scale: 1, opacity: 1, rotate: 0 }}
                    animate={{
                      x: shard.x,
                      y: shard.y,
                      scale: 0.2,
                      opacity: 0,
                      rotate: shard.r,
                    }}
                    transition={{ duration: 0.48, ease: "easeOut" }}
                  />
                ))}
              </div>
            )}

            {phase === "sealed" && (
              <motion.button
                type="button"
                onClick={handleToggle}
                aria-label="Break wax seal to preview letter"
                whileHover={{ scale: 1.08 }}
                whileTap={{ scale: 0.93 }}
                className="relative cursor-pointer focus:outline-none"
                style={{
                  filter: "drop-shadow(0 8px 16px rgba(90, 12, 28, 0.42))",
                }}
              >
                <svg width="56" height="56" viewBox="0 0 84 84" fill="none">
                  <defs>
                    <radialGradient id="lpWaxBase" cx="36%" cy="30%" r="68%">
                      <stop offset="0%" stopColor="#C22941" />
                      <stop offset="40%" stopColor="#96172B" />
                      <stop offset="100%" stopColor="#4A0713" />
                    </radialGradient>
                    <radialGradient id="lpWaxDish" cx="42%" cy="36%" r="58%">
                      <stop offset="0%" stopColor="#801222" />
                      <stop offset="100%" stopColor="#3E040E" />
                    </radialGradient>
                  </defs>
                  <path
                    d="M42 4.5 C54 4, 64 8.5, 72 16.5 C80 24.5, 82 35.5, 80 47.5 C78 60.5, 71 71, 59 77 C48 82, 34 81, 23 76 C12 71, 4 61, 3 49 C2 36, 6 24, 14 15 C23 6, 31 5, 42 4.5 Z"
                    fill="url(#lpWaxBase)"
                  />
                  <circle
                    cx="42"
                    cy="42"
                    r="26"
                    fill="url(#lpWaxDish)"
                    stroke="#280309"
                    strokeWidth="2"
                  />
                  <path
                    d="M42 52.5 C42 52.5, 30 44, 30 35.5 C30 31, 33.2 28, 37 28 C39.6 28, 41.3 29.6, 42 31 C42.7 29.6, 44.4 28, 47 28 C50.8 28, 54 31, 54 35.5 C54 44, 42 52.5, 42 52.5 Z"
                    fill="#A61D33"
                    stroke="#E86E84"
                    strokeWidth="1"
                  />
                </svg>
              </motion.button>
            )}
          </div>
        </div>
      </div>

      {/* Bottom Interactive Control */}
      <div className="pt-1.5 border-t border-[#E5D5BC] flex items-center justify-between">
        <span className="text-[9px] font-mono text-[#7C5A46]">
          {phase === "open" ? "Letter unsealed" : "Tap seal to open"}
        </span>
        <button
          type="button"
          onClick={handleToggle}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#24141E] text-white font-mono text-[8.5px] font-bold active:scale-95 transition-transform cursor-pointer"
        >
          {phase === "open" ? (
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
   5. ACTUAL MIXTAPE CASSETTE SHELL & J-CARD PREVIEW (Pin #7)
   ════════════════════════════════════════════════════════════════════════ */
const MIXTAPE_SWATCHES = [
  { id: "clover", label: "Clover", dot: "#44754E" },
  { id: "gingham-red", label: "Rose", dot: "#E8527D" },
  { id: "blue-floral", label: "Sky", dot: "#4F86F7" },
  { id: "dark-star", label: "Nocturne", dot: "#2E1F18" },
];

const MIXTAPE_TRACKS = [
  { title: "Texas Sun", artist: "Khruangbin", duration: "4:12" },
  { title: "Sunsetz", artist: "Cigarettes After Sex", duration: "3:34" },
  { title: "Lover", artist: "Taylor Swift", duration: "3:41" },
];

export function RealMixtapePreview() {
  const [patternId, setPatternId] = useState("gingham-red");
  const [isPlaying, setIsPlaying] = useState(true);
  const [activeTrack, setActiveTrack] = useState(0);

  return (
    <div className="h-full flex flex-col justify-between p-3 bg-[#FAF7F2] text-[#24141E] font-sans text-xs select-none overflow-hidden">
      {/* Studio Deck Header */}
      <div className="flex items-center justify-between text-[9.5px] font-mono text-stone-600 border-b border-stone-200/90 pb-1.5">
        <span className="font-bold text-[#24141E] flex items-center gap-1">
          <PikaIcon icon={VolumeTwoDuoStrokeIcon} size={13} className="text-[#E8527D]" />
          SIDE A · MIXTAPE
        </span>
        <span className="inline-flex items-center gap-1 text-[8.5px] font-bold text-emerald-700">
          <PikaIcon icon={HeadphonesDuoStrokeIcon} size={11} />
          SYNCED
        </span>
      </div>

      {/* Actual CassetteShell component */}
      <div className="mx-auto relative w-[232px] h-[144px] flex items-center justify-center overflow-hidden my-1">
        <div
          className="origin-center"
          style={{
            transform: "scale(0.61)",
          }}
        >
          <CassetteShell
            patternId={patternId}
            tapeTitle="Late Night Drive"
            recipientName="My Love"
            isPlaying={isPlaying}
            size="md"
          />
        </div>
      </div>

      {/* Authentic Ruled J-Card Tracklist */}
      <div className="rounded-xl bg-[#FFFDF9] border border-amber-900/15 shadow-2xs overflow-hidden">
        <div className="divide-y divide-[#F5CAD6]/70">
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
                  active ? "bg-[#FFF4F7]" : "hover:bg-stone-50"
                }`}
              >
                <div className="flex items-baseline gap-1.5 min-w-0">
                  <span className="font-mono text-[8.5px] text-stone-400 tabular-nums">
                    {idx + 1}.
                  </span>
                  <span
                    className={`font-script text-[14px] leading-none truncate ${
                      active ? "text-[#E8527D] font-bold" : "text-[#24141E]"
                    }`}
                  >
                    {track.title}
                  </span>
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
      <div className="pt-1.5 border-t border-stone-200/90 flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          {MIXTAPE_SWATCHES.map((swatch) => (
            <button
              key={swatch.id}
              type="button"
              onClick={() => setPatternId(swatch.id)}
              aria-label={`Use ${swatch.label} cassette pattern`}
              className={`w-4 h-4 rounded-full transition-transform cursor-pointer ${
                patternId === swatch.id
                  ? "ring-2 ring-[#24141E] ring-offset-1 scale-110"
                  : "opacity-75 hover:opacity-100"
              }`}
              style={{ backgroundColor: swatch.dot }}
            />
          ))}
        </div>

        <button
          type="button"
          onClick={() => setIsPlaying((p) => !p)}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#24141E] text-white font-mono text-[8.5px] font-bold active:scale-95 transition-transform cursor-pointer"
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
   6. FUTURISTIC AI VIBE JUDGE ARBITER WITH BORDER-BEAM (Pin #8)
   ════════════════════════════════════════════════════════════════════════ */
const TRIBUNAL_CASES = [
  {
    docket: "0108",
    topic: "Who actually starts the 1 AM snack raids on call?",
    partyAShare: 16,
    partyBShare: 84,
    verdictLabel: "84% LIABLE · PARTNER",
    decree: "Partner owes surprise dessert on Friday night's date.",
  },
  {
    docket: "0109",
    topic: "Who gets veto rights over tonight's movie pick?",
    partyAShare: 72,
    partyBShare: 28,
    verdictLabel: "72% FAVORED · YOU",
    decree: "You pick tonight; Partner holds double-veto next weekend.",
  },
];

export function FuturisticVibeJudgePreview() {
  const [caseIdx, setCaseIdx] = useState(0);
  const current = TRIBUNAL_CASES[caseIdx];

  return (
    <div className="h-full flex flex-col justify-between p-3 bg-[#0B0911] text-white font-sans text-xs select-none relative overflow-hidden">
      {/* Subtle architectural telemetry grid */}
      <div
        aria-hidden
        className="absolute inset-0 opacity-20 pointer-events-none"
        style={{
          backgroundImage:
            "linear-gradient(to right, rgba(255,255,255,0.07) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.07) 1px, transparent 1px)",
          backgroundSize: "18px 18px",
        }}
      />

      {/* Ambient dual-heart horizon glow (Pairfect rose -> sky DNA) */}
      <div
        aria-hidden
        className="absolute -top-12 -left-10 w-36 h-36 rounded-full bg-[#FF5E8E]/20 blur-2xl pointer-events-none"
      />
      <div
        aria-hidden
        className="absolute -bottom-14 -right-10 w-36 h-36 rounded-full bg-[#4F86F7]/20 blur-2xl pointer-events-none"
      />

      {/* Top Telemetry Bar */}
      <div className="relative z-10 flex items-center justify-between text-[9px] font-mono border-b border-white/10 pb-2">
        <span className="flex items-center gap-1.5 text-rose-300 font-bold tracking-wider">
          <PikaIcon icon={Ai01DuoStrokeIcon} size={13} className="text-[#FF5E8E]" />
          ARBITER // {current.docket}
        </span>
        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-white/8 border border-white/12 text-[8px] text-sky-300 font-bold tracking-wider">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
          VERIFIED
        </span>
      </div>

      {/* Main Tribunal Display */}
      <div className="relative z-10 my-auto space-y-2.5">
        {/* Dual Sealed Briefs */}
        <div className="grid grid-cols-2 gap-1.5">
          <div className="rounded-lg bg-white/[0.04] border border-rose-400/25 px-2 py-1.5 flex items-center justify-between">
            <span className="font-mono text-[8.5px] font-bold text-rose-200">
              YOU
            </span>
            <span className="inline-flex items-center gap-0.5 font-mono text-[7.5px] text-rose-300/80">
              <PikaIcon icon={LockCloseDuoStrokeIcon} size={10} /> SEALED
            </span>
          </div>
          <div className="rounded-lg bg-white/[0.04] border border-sky-400/25 px-2 py-1.5 flex items-center justify-between">
            <span className="font-mono text-[8.5px] font-bold text-sky-200">
              PARTNER
            </span>
            <span className="inline-flex items-center gap-0.5 font-mono text-[7.5px] text-sky-300/80">
              <PikaIcon icon={LockCloseDuoStrokeIcon} size={10} /> SEALED
            </span>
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
          <div className="w-full rounded-2xl bg-[#13101C]/95 border border-white/10 p-3 space-y-2.5">
            <AnimatePresence mode="wait">
              <motion.div
                key={current.docket}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.24, ease: EASE_OUT_EXPO }}
                className="space-y-2.5"
              >
                <p className="font-heading font-bold text-[11.5px] leading-snug text-white">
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
                  <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden flex">
                    <motion.div
                      className="h-full bg-[#FF5E8E]"
                      initial={false}
                      animate={{ width: `${current.partyAShare}%` }}
                      transition={{ type: "spring", stiffness: 260, damping: 24 }}
                    />
                    <motion.div
                      className="h-full bg-[#4F86F7]"
                      initial={false}
                      animate={{ width: `${current.partyBShare}%` }}
                      transition={{ type: "spring", stiffness: 260, damping: 24 }}
                    />
                  </div>
                </div>

                {/* Official Ruling Readout */}
                <div className="pt-1.5 border-t border-white/10 space-y-1">
                  <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#FF5E8E]/15 border border-[#FF5E8E]/35 font-mono text-[8px] font-bold tracking-wider text-rose-200 tabular-nums">
                    <PikaIcon
                      icon={SparkleAi01DuoStrokeIcon}
                      size={11}
                      className="text-[#FF5E8E]"
                    />
                    {current.verdictLabel}
                  </div>
                  <p className="text-[10px] text-stone-300 leading-snug">
                    {current.decree}
                  </p>
                </div>
              </motion.div>
            </AnimatePresence>
          </div>
        </BorderBeam>
      </div>

      {/* Footer Switcher */}
      <div className="relative z-10 pt-2 border-t border-white/10 flex items-center justify-between text-[8.5px] font-mono text-stone-400">
        <span>PRIVATE ARBITRATION</span>
        <button
          type="button"
          onClick={() => setCaseIdx((prev) => (prev + 1) % TRIBUNAL_CASES.length)}
          className="px-2 py-0.5 rounded-md bg-white/10 hover:bg-white/15 text-white font-bold active:scale-95 transition-transform cursor-pointer"
        >
          Next Case →
        </button>
      </div>
    </div>
  );
}

/* ════════════════════════════════════════════════════════════════════════
   7. GRATITUDE JAR PREVIEW (Matching actual folded-slip Gratitude Jar)
   ════════════════════════════════════════════════════════════════════════ */
const GRATITUDE_SLIPS = [
  {
    author: "Partner · Today",
    note: "When you fell asleep on our call and I could just hear you breathing peacefully.",
    tint: "bg-[#FDF3F5] border-[#F5C2C9]",
  },
  {
    author: "You · Yesterday",
    note: "Thank you for walking me through my morning coffee even across three time zones.",
    tint: "bg-[#FFFDF3] border-[#F4E3B1]",
  },
];

export function GratitudeJarPreview() {
  const [idx, setIdx] = useState(0);
  const active = GRATITUDE_SLIPS[idx];

  return (
    <div className="h-full flex flex-col justify-between p-3.5 bg-[#FFFBF4] text-[#24141E] font-sans text-xs select-none">
      <div className="flex items-center justify-between text-[10px] font-mono text-amber-900 border-b border-amber-200/70 pb-1.5">
        <span className="font-bold flex items-center gap-1.5">
          <PikaIcon icon={StarDuoStrokeIcon} size={13} className="text-amber-600" />
          Gratitude Jar
        </span>
        <span className="tabular-nums text-[9px] font-bold text-amber-800/80">
          42 slips
        </span>
      </div>

      {/* Stacked Folded Paper Slips (matching src/app/gratitude-jar/page.tsx) */}
      <div className="my-auto space-y-3">
        <div className="relative h-28 rounded-2xl bg-gradient-to-b from-white/90 to-amber-50/70 border border-amber-200/80 overflow-hidden flex items-end justify-center p-2.5 shadow-inner">
          {/* Layered folded slips */}
          <div className="relative w-full h-20">
            {[
              { left: "8%", bottom: "6px", rot: "-7deg", bg: "bg-[#FDF3F5] border-[#F5C2C9]" },
              { left: "34%", bottom: "12px", rot: "5deg", bg: "bg-[#F5FAFD] border-[#C4E1F6]" },
              { left: "58%", bottom: "4px", rot: "-4deg", bg: "bg-[#F5F8F6] border-[#C9DEC3]" },
              { left: "20%", bottom: "26px", rot: "8deg", bg: "bg-[#FFFDF3] border-[#F4E3B1]" },
              { left: "48%", bottom: "28px", rot: "-6deg", bg: "bg-[#FAF7F2] border-[#E8DDCD]" },
            ].map((slip, i) => (
              <div
                key={i}
                className={`absolute w-14 h-7 rounded-md border shadow-2xs ${slip.bg}`}
                style={{
                  left: slip.left,
                  bottom: slip.bottom,
                  transform: `rotate(${slip.rot})`,
                }}
              />
            ))}
          </div>
        </div>

        {/* Drawn Slip Readout */}
        <AnimatePresence mode="wait">
          <motion.div
            key={idx}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.25, ease: EASE_OUT_EXPO }}
            className={`p-3 rounded-2xl border shadow-2xs space-y-1 ${active.tint}`}
          >
            <span className="text-[8.5px] font-mono uppercase tracking-wider font-bold text-[#6E495B] block">
              {active.author}
            </span>
            <p className="font-script text-[15px] leading-[1.35] text-[#24141E]">
              &ldquo;{active.note}&rdquo;
            </p>
          </motion.div>
        </AnimatePresence>
      </div>

      <div className="pt-2 border-t border-amber-200/70 flex items-center justify-between text-[9px] font-mono text-amber-900">
        <span>Folded daily</span>
        <button
          type="button"
          onClick={() => setIdx((p) => (p + 1) % GRATITUDE_SLIPS.length)}
          className="px-2 py-0.5 rounded-md bg-amber-900 text-white font-bold active:scale-95 transition-transform cursor-pointer"
        >
          Draw Slip
        </button>
      </div>
    </div>
  );
}

/* ════════════════════════════════════════════════════════════════════════
   8. DAILY MOOD SANCTUARY & DISTANCE COMPASS (Pikaicons Edition)
   ════════════════════════════════════════════════════════════════════════ */
export function DailySanctuaryPreview() {
  return (
    <div className="h-full flex flex-col justify-between p-3.5 bg-gradient-to-b from-[#F4FAFF] via-[#EEF7FF] to-[#FFF4F7] text-[#24141E] font-sans text-xs select-none">
      <div className="flex items-center justify-between text-[10px] font-mono text-[#573846] border-b border-sky-200/70 pb-1.5">
        <span className="font-bold flex items-center gap-1.5 text-sky-800">
          <PikaIcon icon={MapPinDuoStrokeIcon} size={13} className="text-[#4F86F7]" />
          Two Cities
        </span>
        <span className="px-2 py-0.5 rounded-full bg-white border border-sky-200 font-bold text-[8.5px] text-sky-700">
          Live Sync
        </span>
      </div>

      <div className="my-auto space-y-2">
        <div className="p-2.5 rounded-2xl bg-white border border-[#F5CAD6]/80 shadow-2xs space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="font-heading font-bold text-xs text-[#24141E] flex items-center gap-1.5">
              <PikaIcon icon={SunDuoStrokeIcon} size={14} className="text-amber-500" />
              Your City
            </span>
            <span className="text-[10px] font-mono font-bold text-[#573846] tabular-nums">
              31°C · Sunny
            </span>
          </div>
          <div className="flex items-center justify-between text-[9px] font-mono">
            <span className="text-stone-500">Current mood</span>
            <span className="px-2 py-0.5 rounded-full bg-[#FFF0F4] text-[#E8527D] font-bold">
              Missing you
            </span>
          </div>
        </div>

        <div className="p-2.5 rounded-2xl bg-white border border-sky-200/80 shadow-2xs space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="font-heading font-bold text-xs text-[#24141E] flex items-center gap-1.5">
              <PikaIcon icon={SnowflakeDuoStrokeIcon} size={14} className="text-[#4F86F7]" />
              Partner&apos;s City
            </span>
            <span className="text-[10px] font-mono font-bold text-[#573846] tabular-nums">
              18°C · Clear
            </span>
          </div>
          <div className="flex items-center justify-between text-[9px] font-mono">
            <span className="text-stone-500">Current mood</span>
            <span className="px-2 py-0.5 rounded-full bg-sky-50 text-sky-700 font-bold">
              Warm tea &amp; cozy
            </span>
          </div>
        </div>

        <div className="p-2.5 rounded-xl bg-white border border-stone-200/90 space-y-1.5">
          <div className="flex items-center justify-between text-[9px] font-mono font-bold text-[#24141E]">
            <span className="flex items-center gap-1">
              <PikaIcon
                icon={BatteryThreeCellDuoStrokeIcon}
                size={13}
                className="text-[#E8527D]"
              />
              Emotional Battery
            </span>
            <span className="text-[#E8527D] tabular-nums">100%</span>
          </div>
          <div className="w-full h-1.5 rounded-full bg-stone-100 overflow-hidden">
            <div className="w-full h-full bg-gradient-to-r from-[#FF5E8E] to-[#4F86F7] rounded-full" />
          </div>
        </div>
      </div>

      <div className="text-center text-[9px] font-mono text-[#6E495B] font-semibold">
        Synced across both timezones
      </div>
    </div>
  );
}
