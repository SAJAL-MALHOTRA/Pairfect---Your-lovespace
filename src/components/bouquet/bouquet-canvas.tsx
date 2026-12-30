"use client";

import React, { useState, useMemo, useRef, useSyncExternalStore } from "react";
import { motion, AnimatePresence, MotionConfig } from "framer-motion";
import {
  getFlowerById,
  getWrappingStyle,
  getGreeneryData,
  RIBBON_STYLES,
  generateArrangement,
  ArrangementPosition,
} from "@/lib/bouquet/flowers-data";
import { RibbonBow } from "./flower-illustrations";
import { playChimeSound } from "@/lib/bouquet/audio";
import { celebrateBouquet } from "@/lib/bouquet/confetti";
import { PikaIcon } from "@pikaicons/react";
import {
  HeartDuoStrokeIcon,
  SparkleAi01DuoStrokeIcon,
} from "@pikaicons/core-free";

interface BouquetCanvasProps {
  flowers: string[];
  wrappingId?: string;
  ribbonId?: string;
  greeneryId?: string;
  atmosphereId?: string;
  seed?: number;
  positions?: ArrangementPosition[];
  onPositionsChange?: (positions: ArrangementPosition[]) => void;
  allowDrag?: boolean;
  isMono?: boolean;
  toName?: string;
  fromName?: string;
  message?: string;
  isRevealMode?: boolean;
  onUntie?: () => void;
  className?: string;
}

const CANVAS_W = 460;
const CANVAS_H = 540;
const BLOOM_SIZE = 112;
const KNOT_X = 230;
const KNOT_Y = 420;

function formatRecipient(name?: string, fallback = "Someone Special"): string {
  const clean = name?.trim();
  if (!clean) return fallback;
  return clean.replace(/\b\w/g, (c) => c.toUpperCase());
}

/**
 * Natural tapered rose petal SVG for atmospheric fall (replaces stiff ovals)
 */
function OrganicPetal({ tint = "#FDA4AF" }: { tint?: string }) {
  return (
    <svg viewBox="0 0 20 26" className="w-3.5 h-4.5 overflow-visible" fill="none" aria-hidden="true">
      <path
        d="M 10 1 C 16 4, 19 11, 16.5 18 C 14.5 23, 11 25, 10 25 C 8 24, 3.5 20.5, 3 14 C 2.5 7.5, 6 3, 10 1 Z"
        fill={tint}
        opacity="0.82"
      />
      <path
        d="M 10 3 C 10.5 10, 10 17, 10 23"
        stroke="#FFFFFF"
        strokeOpacity="0.35"
        strokeWidth="0.9"
        strokeLinecap="round"
      />
    </svg>
  );
}

const reducedMotionQuery = "(prefers-reduced-motion: reduce)";
const getReducedMotion = () => window.matchMedia(reducedMotionQuery).matches;
const subscribeReducedMotion = (onChange: () => void) => {
  const preference = window.matchMedia(reducedMotionQuery);
  preference.addEventListener("change", onChange);
  return () => preference.removeEventListener("change", onChange);
};
const getServerReducedMotion = () => true;

export default function BouquetCanvas({
  flowers,
  wrappingId = "classic",
  ribbonId = "gold",
  greeneryId = "eucalyptus",
  atmosphereId = "petals",
  seed = 0.42,
  positions: externalPositions,
  onPositionsChange,
  allowDrag = false,
  isMono = false,
  toName = "Someone Special",
  fromName = "With Love",
  message = "A handpicked digital bouquet for you.",
  isRevealMode = false,
  onUntie,
  className = "",
}: BouquetCanvasProps) {
  const [isOpened, setIsOpened] = useState(!isRevealMode);
  const [isUntying, setIsUntying] = useState(false);
  const [cardFocused, setCardFocused] = useState(false);
  const [draggingIdx, setDraggingIdx] = useState<number | null>(null);
  const [motionPaused, setMotionPaused] = useState(false);
  const prefersReducedMotion = useSyncExternalStore(subscribeReducedMotion, getReducedMotion, getServerReducedMotion);
  const showMotionControl = atmosphereId !== "none" && !prefersReducedMotion;
  const showDecorativeMotion = showMotionControl && !motionPaused;
  const containerRef = useRef<HTMLDivElement>(null);

  const wrap = getWrappingStyle(wrappingId);
  const ribbon = RIBBON_STYLES[ribbonId] || RIBBON_STYLES.gold;
  const greenery = getGreeneryData(greeneryId, isMono);

  const validFlowers = useMemo(() => {
    return Array.isArray(flowers) && flowers.length > 0
      ? flowers.slice(0, 10)
      : ["rose", "peony", "tulip", "daisy"];
  }, [flowers]);

  const defaultPositions = useMemo(() => {
    return generateArrangement(validFlowers, seed, CANVAS_W, CANVAS_H);
  }, [validFlowers, seed]);

  const currentPositions =
    externalPositions && externalPositions.length === validFlowers.length
      ? externalPositions
      : defaultPositions;

  const displayTo = formatRecipient(toName, "My Favorite Person");
  const displayFrom = formatRecipient(fromName, "Always Yours");

  const handleOpenClick = () => {
    const finishOpening = () => {
      setIsOpened(true);
      setCardFocused(true);
      setIsUntying(false);
      onUntie?.();
    };

    playChimeSound();
    if (!showDecorativeMotion) {
      finishOpening();
      return;
    }
    setIsUntying(true);
    setTimeout(() => {
      finishOpening();
      if (!getReducedMotion()) celebrateBouquet();
    }, 600);
  };

  const petalTints = isMono
    ? ["#D4D4D8", "#A1A1AA", "#E4E4E7"]
    : ["#FDA4AF", "#FBCFE8", "#FB7185", "#FECDD3"];

  return (
    <MotionConfig reducedMotion={showDecorativeMotion ? "user" : "always"}>
    <div
      ref={containerRef}
      className={`relative w-full max-w-[460px] aspect-[4/5] mx-auto select-none overflow-hidden rounded-3xl shadow-2xl transition-all duration-500 ${className}`}
      style={{
        background: isMono
          ? "linear-gradient(155deg, #27272A 0%, #18181B 100%)"
          : "linear-gradient(155deg, #FBF8F3 0%, #F6EDE2 58%, #EFE2D2 100%)",
      }}
    >
      {showMotionControl && !isUntying && (
        <button
          type="button"
          onClick={() => setMotionPaused(paused => !paused)}
          className="absolute left-2 top-2 z-[55] rounded-full bg-white/95 px-3 py-1.5 text-xs font-medium text-rose-900 shadow-sm focus-visible:outline-2 focus-visible:outline-rose-700"
        >
          {motionPaused ? "Resume motion" : "Pause motion"}
        </button>
      )}
      {/* Untying Golden Sparkle Burst */}
      {isUntying && showDecorativeMotion && (
        <div className="absolute inset-0 z-40 pointer-events-none flex items-center justify-center">
          {Array.from({ length: 18 }).map((_, i) => (
            <motion.div
              key={`burst-${i}`}
              className="absolute w-2.5 h-2.5 rounded-full bg-gradient-to-r from-amber-300 to-rose-300 shadow-md"
              initial={{ scale: 0, x: 0, y: 0, opacity: 1 }}
              animate={{
                scale: [0, 1.8, 0],
                x: Math.cos((i / 18) * Math.PI * 2) * 150,
                y: Math.sin((i / 18) * Math.PI * 2) * 150,
                opacity: [1, 1, 0],
              }}
              transition={{ duration: 0.7, ease: "easeOut" }}
            />
          ))}
        </div>
      )}

      {/* Atmosphere Particles: Organic Fluttering Rose Petals (3D aerodynamic sway) */}
      {showDecorativeMotion && atmosphereId === "petals" && (
        <div
          className="absolute inset-0 pointer-events-none z-30 overflow-hidden"
          style={{ perspective: "600px" }}
        >
          {Array.from({ length: 7 }).map((_, i) => {
            const startLeft = 8 + ((i * 15) % 84);
            const drift = i % 2 === 0 ? 28 : -28;
            return (
              <motion.div
                key={`petal-${i}`}
                className="absolute"
                style={{
                  left: `${startLeft}%`,
                  top: "-8%",
                }}
                animate={{
                  y: [0, 580],
                  x: [0, drift, -drift * 0.65, drift * 0.5, 0],
                  rotateZ: [i * 25, i * 25 + (i % 2 === 0 ? 110 : -110)],
                  rotateX: [0, 55, -35, 45, 0],
                  rotateY: [0, -40, 50, -30, 0],
                  opacity: [0, 0.88, 0.82, 0],
                }}
                transition={{
                  duration: 8.5 + (i % 4) * 1.4,
                  repeat: Infinity,
                  delay: i * 1.15,
                  ease: "easeInOut",
                }}
              >
                <OrganicPetal tint={petalTints[i % petalTints.length]} />
              </motion.div>
            );
          })}
        </div>
      )}

      {/* Atmosphere Particles: Golden Stardust */}
      {showDecorativeMotion && atmosphereId === "sparkles" && (
        <div className="absolute inset-0 pointer-events-none z-30 overflow-hidden">
          {Array.from({ length: 10 }).map((_, i) => (
            <motion.div
              key={`sparkle-${i}`}
              className="absolute text-amber-400"
              style={{
                left: `${(i * 9 + 6) % 90}%`,
                top: `${(i * 14 + 10) % 78}%`,
              }}
              animate={{
                scale: [0, 1.15, 0],
                opacity: [0, 0.85, 0],
              }}
              transition={{
                duration: 2.8,
                repeat: Infinity,
                delay: (i * 0.35) % 2.6,
                ease: "easeInOut",
              }}
            >
              <PikaIcon icon={SparkleAi01DuoStrokeIcon} size={14} />
            </motion.div>
          ))}
        </div>
      )}

      {/* Atmosphere Particles: Tender Hearts */}
      {showDecorativeMotion && atmosphereId === "hearts" && (
        <div className="absolute inset-0 pointer-events-none z-30 overflow-hidden">
          {Array.from({ length: 7 }).map((_, i) => (
            <motion.div
              key={`heart-${i}`}
              className="absolute text-rose-400"
              style={{
                left: `${(i * 13 + 8) % 86}%`,
                bottom: "8%",
              }}
              animate={{
                y: [0, -380],
                x: [0, i % 2 === 0 ? 14 : -14, 0],
                opacity: [0, 0.8, 0],
                scale: [0.65, 1.05, 0.8],
              }}
              transition={{
                duration: 5.5 + (i % 3),
                repeat: Infinity,
                delay: i * 0.85,
                ease: "easeOut",
              }}
            >
              <PikaIcon icon={HeartDuoStrokeIcon} size={14} />
            </motion.div>
          ))}
        </div>
      )}

      {/* Soft Studio Vignette + Ambient Desk Shadow */}
      <div className="absolute inset-0 pointer-events-none opacity-25 bg-[radial-gradient(circle_at_center,transparent_42%,rgba(60,40,30,0.18)_100%)]" />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 -translate-x-1/2 bottom-[2%] w-[44%] h-[6%] rounded-full bg-[#3A241A]/15 blur-xl z-[1]"
      />

      {/* LAYER 1: Back Origami Wrap Collar (Properly flared WIDE at top, TAPERED to waist) */}
      {!wrap.isVase && (
        <div
          aria-hidden="true"
          className="absolute left-1/2 -translate-x-1/2 bottom-[1%] w-[78%] h-[78%] z-[2] pointer-events-none transition-all duration-500"
        >
          {/* Left tall origami paper wing */}
          <div
            className="absolute inset-0"
            style={{
              background: wrap.bgGradient,
              clipPath: "polygon(6% 14%, 52% 2%, 62% 100%, 36% 100%)",
              filter: "brightness(0.95)",
              opacity: 0.96,
            }}
          />
          {/* Right tall origami paper wing */}
          <div
            className="absolute inset-0"
            style={{
              background: wrap.bgGradient,
              clipPath: "polygon(48% 2%, 94% 14%, 64% 100%, 38% 100%)",
              filter: "brightness(0.99)",
              opacity: 0.98,
            }}
          />
        </div>
      )}

      {/* LAYER 2: Contained Greenery Foliage Crown (Framed strictly ABOVE wrap rim — never pokes out sides) */}
      <div
        aria-hidden="true"
        className="absolute left-1/2 -translate-x-1/2 top-[11%] w-[74%] h-[54%] z-[4] pointer-events-none flex items-center justify-center overflow-hidden"
        style={{
          maskImage: "radial-gradient(ellipse 68% 64% at 50% 48%, #000 56%, transparent 94%)",
          WebkitMaskImage: "radial-gradient(ellipse 68% 64% at 50% 48%, #000 56%, transparent 94%)",
        }}
      >
        <img
          src={greenery.base}
          alt={greenery.name}
          className="w-full h-full object-contain select-none pointer-events-none filter drop-shadow-[0_4px_12px_rgba(32,48,30,0.2)]"
          loading="eager"
        />
      </div>

      {/* LAYER 2.5: Live Converging Botanical Stems (Physically connects every bloom to the tied knot) */}
      <svg
        viewBox={`0 0 ${CANVAS_W} ${CANVAS_H}`}
        className="absolute inset-0 w-full h-full z-[6] pointer-events-none"
        fill="none"
        aria-hidden="true"
      >
        {currentPositions.map((p, idx) => {
          const bx = Number((p.x + BLOOM_SIZE / 2).toFixed(2));
          const by = Number((p.y + BLOOM_SIZE / 2 + 12).toFixed(2));
          const ctrlX = Number((KNOT_X + (bx - KNOT_X) * 0.42).toFixed(2));
          const ctrlY = Number(((KNOT_Y + by) * 0.52).toFixed(2));
          const stemColor = isMono ? "#52525B" : idx % 2 === 0 ? "#4D7C4F" : "#3E6B46";
          return (
            <path
              key={`stem-${p.flowerId}-${idx}`}
              d={`M ${KNOT_X} ${KNOT_Y} Q ${ctrlX} ${ctrlY} ${bx} ${by}`}
              stroke={stemColor}
              strokeWidth="4.2"
              strokeLinecap="round"
              opacity="0.88"
            />
          );
        })}
      </svg>

      {/* LAYER 3: Arranged Botanical Flowers with Coupled Stem-Pivot Breeze & Drag Physics */}
      <div className="absolute inset-0 z-[10] overflow-hidden">
        {currentPositions.map((p, idx) => {
          const flower = getFlowerById(p.flowerId);
          const imgSrc = isMono ? flower.monoImage : flower.image;

          const pctLeft = Number(((p.x / CANVAS_W) * 100).toFixed(2));
          const pctTop = Number(((p.y / CANVAS_H) * 100).toFixed(2));
          const pctW = Number(((BLOOM_SIZE / CANVAS_W) * 100).toFixed(2));
          const pctH = Number(((BLOOM_SIZE / CANVAS_H) * 100).toFixed(2));
          const baseRotate = Number(p.rotation.toFixed(2));
          const swayAmp = 1.6 + (idx % 3) * 0.55;
          const isBeingDragged = draggingIdx === idx;

          return (
            <motion.div
              key={`${p.flowerId}-${idx}-${Math.round(p.x)}-${Math.round(p.y)}`}
              className="absolute select-none"
              style={{
                left: `${pctLeft}%`,
                top: `${pctTop}%`,
                width: `${pctW}%`,
                height: `${pctH}%`,
                zIndex: isBeingDragged ? 60 : p.zIndex,
                transformOrigin: "50% 88%",
                cursor: allowDrag ? "grab" : "default",
              }}
              drag={allowDrag}
              dragConstraints={containerRef}
              dragElastic={0.12}
              dragMomentum={false}
              onDragStart={() => setDraggingIdx(idx)}
              whileDrag={{
                scale: p.scale * 1.12,
                cursor: "grabbing",
                filter: "drop-shadow(0 14px 24px rgba(180, 48, 86, 0.32))",
              }}
              onDragEnd={(_, info) => {
                setDraggingIdx(null);
                if (onPositionsChange && containerRef.current) {
                  const rect = containerRef.current.getBoundingClientRect();
                  const newX = Math.max(
                    24,
                    Math.min(CANVAS_W - BLOOM_SIZE - 24, p.x + (info.offset.x / rect.width) * CANVAS_W)
                  );
                  const newY = Math.max(
                    26,
                    Math.min(CANVAS_H * 0.54, p.y + (info.offset.y / rect.height) * CANVAS_H)
                  );
                  const dx = newX + BLOOM_SIZE / 2 - KNOT_X;
                  const dy = Math.max(60, KNOT_Y - (newY + BLOOM_SIZE / 2));
                  const naturalAngle = ((Math.atan2(dx, dy) * 180) / Math.PI) * 0.68;

                  const updated = [...currentPositions];
                  updated[idx] = { ...p, x: newX, y: newY, rotation: naturalAngle };
                  onPositionsChange(updated);
                }
              }}
              initial={false}
              animate={
                isBeingDragged
                  ? { scale: p.scale * 1.1, opacity: 1 }
                  : {
                      scale: p.scale,
                      opacity: 1,
                      rotate: showDecorativeMotion ? [
                        Number((baseRotate - swayAmp).toFixed(2)),
                        Number((baseRotate + swayAmp).toFixed(2)),
                        Number((baseRotate - swayAmp).toFixed(2)),
                      ] : baseRotate,
                    }
              }
              whileHover={{
                scale: p.scale * 1.06,
                transition: { type: "spring", stiffness: 360, damping: 22 },
              }}
              transition={{
                scale: showDecorativeMotion ? { type: "spring", stiffness: 280, damping: 22, delay: idx * 0.045 } : { duration: 0 },
                opacity: { duration: showDecorativeMotion ? 0.35 : 0 },
                rotate: showDecorativeMotion ? {
                  duration: 4.4 + (idx % 4) * 0.65,
                  repeat: Infinity,
                  ease: "easeInOut",
                  delay: idx * 0.25,
                } : { duration: 0 },
              }}
            >
              <img
                src={imgSrc}
                alt={flower.name}
                className="w-full h-full object-contain pointer-events-none filter drop-shadow-[0_6px_12px_rgba(44,24,28,0.24)]"
                loading="eager"
                onError={(e) => {
                  (e.currentTarget as HTMLImageElement).src = "/bouquet/color/flowers/rose.webp";
                }}
              />
            </motion.div>
          );
        })}
      </div>

      {/* LAYER 4: Subtle Foreground Greenery Accents (Clipped cleanly within crown) */}
      <div
        aria-hidden="true"
        className="absolute left-1/2 -translate-x-1/2 top-[15%] w-[68%] h-[46%] z-[16] pointer-events-none flex items-center justify-center opacity-45 overflow-hidden"
        style={{
          maskImage: "radial-gradient(ellipse 64% 58% at 50% 48%, #000 50%, transparent 90%)",
          WebkitMaskImage: "radial-gradient(ellipse 64% 58% at 50% 48%, #000 50%, transparent 90%)",
        }}
      >
        <img
          src={greenery.top}
          alt=""
          className="w-full h-full object-contain select-none pointer-events-none"
          loading="eager"
        />
      </div>

      {/* LAYER 5: Front Sculpted Origami Paper Cone or Vase */}
      {wrap.isVase ? (
        <div
          className={`absolute left-1/2 -translate-x-1/2 bottom-[3%] z-[20] transition-all duration-500 ${
            wrap.id === "glass"
              ? "w-[28%] h-[40%] rounded-[24px_24px_44px_44px] backdrop-blur-md border border-white/60 shadow-xl"
              : "w-[30%] h-[38%] rounded-[36px_36px_56px_56px] border border-stone-300 shadow-xl"
          }`}
          style={{
            background: wrap.bgGradient,
            boxShadow: `0 18px 36px ${wrap.shadowColor}`,
          }}
        >
          {wrap.id === "glass" && (
            <div className="absolute inset-y-2 left-3 w-2.5 rounded-full bg-white/45 blur-[1px]" />
          )}
        </div>
      ) : (
        <div
          aria-hidden="true"
          className="absolute left-1/2 -translate-x-1/2 bottom-0 w-[64%] h-[49%] z-[20] pointer-events-none transition-all duration-500"
        >
          {/* Left folded paper overlap */}
          <div
            className="absolute inset-0"
            style={{
              background: wrap.bgGradient,
              clipPath: "polygon(6% 4%, 64% 20%, 72% 100%, 28% 100%)",
              boxShadow: `inset -10px 0 22px rgba(45,25,18,0.08)`,
            }}
          />
          {/* Right folded paper overlap crossing gently over left */}
          <div
            className="absolute inset-0"
            style={{
              background: wrap.bgGradient,
              clipPath: "polygon(94% 4%, 36% 20%, 28% 100%, 72% 100%)",
              filter: "brightness(1.03)",
              boxShadow: `inset 12px 0 24px rgba(45,25,18,0.07)`,
            }}
          />
          {/* Delicate diagonal fold crease highlight */}
          <svg
            viewBox="0 0 200 200"
            preserveAspectRatio="none"
            className="absolute inset-0 w-full h-full pointer-events-none"
            fill="none"
          >
            <path
              d="M 12 8 L 128 40 M 188 8 L 72 40"
              stroke="rgba(255,255,255,0.45)"
              strokeWidth="1.5"
            />
            <path
              d="M 100 32 L 100 200"
              stroke="rgba(80,50,35,0.08)"
              strokeWidth="1.2"
            />
          </svg>
        </div>
      )}

      {/* LAYER 6: Tied Silk Ribbon & Bow (Prominent & Unobstructed at the cinched waist) */}
      <motion.div
        className="absolute left-1/2 -translate-x-1/2 bottom-[23%] z-[24] pointer-events-none filter drop-shadow-[0_6px_12px_rgba(40,20,18,0.22)]"
        animate={
          isUntying
            ? {
                scale: [1, 1.35, 0],
                opacity: [1, 0.8, 0],
                rotate: [0, 18, -22],
                y: [0, -10, 28],
              }
            : { scale: 1, opacity: 1, rotate: 0, y: 0 }
        }
        transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
      >
        <RibbonBow color={ribbon.color} size={96} />
      </motion.div>

      {/* Focus Backdrop when reading note card */}
      <AnimatePresence>
        {cardFocused && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setCardFocused(false)}
            className="absolute inset-0 z-[36] bg-[#24141E]/28 backdrop-blur-[2px] cursor-pointer"
          />
        )}
      </AnimatePresence>

      {/* LAYER 7: Compact Florist Keepsake Note Card (Neatly tucked bottom-right so Ribbon Bow stays 100% visible) */}
      <motion.div
        className="absolute rounded-2xl cursor-pointer"
        style={{
          right: "4%",
          bottom: "3.5%",
          width: "42%",
        }}
        animate={
          cardFocused
            ? {
                x: "-48%",
                y: "-62%",
                scale: 1.34,
                rotate: 0,
                zIndex: 42,
              }
            : {
                x: 0,
                y: 0,
                scale: 1,
                rotate: 2.5,
                zIndex: 28,
              }
        }
        whileHover={cardFocused ? undefined : { y: -3, rotate: 0.5 }}
        transition={{ type: "spring", stiffness: 320, damping: 26 }}
        onClick={() => setCardFocused((prev) => !prev)}
        title={cardFocused ? "Tap to tuck card back into bouquet" : "Tap to read note"}
      >
        <div
          className="p-3 sm:p-3.5 rounded-2xl border transition-shadow"
          style={{
            background: "#FFFDF9",
            borderColor: "rgba(180, 140, 100, 0.35)",
            color: "#382923",
            boxShadow: cardFocused
              ? "0 24px 48px -12px rgba(36, 20, 30, 0.36)"
              : "0 10px 24px -8px rgba(68, 44, 28, 0.24)",
          }}
        >
          <div className="flex items-center justify-between gap-1.5 border-b border-rose-200/60 pb-1 mb-1.5">
            <span className="font-sans font-bold text-[11px] sm:text-xs text-rose-900 truncate">
              To: {displayTo}
            </span>
          </div>

          <p className="font-sans font-medium text-[11px] sm:text-xs leading-snug line-clamp-3 text-zinc-800">
            &ldquo;{message || "Thinking of you today and sending you these blooms."}&rdquo;
          </p>

          <div className="flex items-center justify-between pt-1.5 border-t border-rose-100/80 mt-1.5">
            <span className="text-[9px] font-medium text-rose-500/80">
              {cardFocused ? "Tap to tuck" : "Tap to read"}
            </span>
            <span className="font-sans text-[10px] sm:text-[11px] text-rose-800 font-semibold truncate">
              — {displayFrom}
            </span>
          </div>
        </div>
      </motion.div>

      {/* LAYER 8: Recipient Interactive Untie Overlay */}
      <AnimatePresence>
        {isRevealMode && !isOpened && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, scale: 1.05 }}
            transition={{ duration: 0.4 }}
            className="absolute inset-0 z-50 bg-black/45 backdrop-blur-xs flex flex-col items-center justify-center p-6 text-center"
          >
            <motion.button
              type="button"
              whileHover={{ scale: 1.04 }}
              whileTap={{ scale: 0.96 }}
              disabled={isUntying}
              onClick={handleOpenClick}
              className="px-6 py-3.5 rounded-full bg-white text-rose-900 font-sans font-bold text-sm sm:text-base shadow-2xl flex items-center gap-2.5 cursor-pointer border border-rose-200 transition-all disabled:opacity-70"
            >
              {isUntying ? (
                <>
                  <PikaIcon icon={SparkleAi01DuoStrokeIcon} size={18} className="text-amber-500 animate-spin" />
                  <span>Untying with love...</span>
                </>
              ) : (
                <>
                  <PikaIcon icon={HeartDuoStrokeIcon} size={18} className="text-[#E8527D]" />
                  <span>Untie ribbon &amp; unwrap</span>
                </>
              )}
            </motion.button>
            <p className="text-white/90 font-sans text-xs font-medium mt-3 drop-shadow-sm">
              Handpicked for you with love
            </p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
    </MotionConfig>
  );
}
