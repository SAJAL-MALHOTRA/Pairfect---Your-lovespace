"use client";

import React, { useCallback, useEffect, useId, useRef, useState } from "react";
import {
  motion,
  AnimatePresence,
  useMotionValue,
  useSpring,
  useTransform,
  useReducedMotion,
  type MotionValue,
} from "framer-motion";
import {
  Gift,
  Heart,
  Music,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Volume2,
  VolumeX,
  ExternalLink,
  Check,
} from "lucide-react";
import {
  KNIT_MOTIFS,
  KNIT_PALETTES,
  renderDec3KnitCanvas,
  renderMotifPreviewCanvas,
  type GarmentMode,
  type KnitMotif,
  type KnitPalette,
  type MotifPlacement,
} from "@/lib/december-knit-studio";

const HEATHER_PREVIEW_FALLBACK =
  "https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview211/v4/df/b0/08/dfb008d8-bd86-4091-21d5-8216881e3414/mzaf_5288004330582456914.plus.aac.p.m4a";
const HEATHER_ITUNES_LOOKUP = "https://itunes.apple.com/lookup?id=1491987867";
const HEATHER_SPOTIFY_URL = "https://open.spotify.com/track/4xqrdfXkTW4T0RauPLv3WA";

interface BalloonSpec {
  id: string;
  variant: "round" | "heart";
  colors: [string, string, string];
  cheekColor: string;
  positionClass: string;
  sizeClass: string;
  anchorX: number;
  anchorY: number;
  restRotate: number;
  floatDelay: number;
}

const GIFT_STAGE_BALLOONS: BalloonSpec[] = [
  {
    id: "gift-rose-orb",
    variant: "round",
    colors: ["#FFF0F5", "#FB7185", "#BE123C"],
    cheekColor: "#F43F5E",
    positionClass: "-top-2 left-1 sm:left-3 z-20",
    sizeClass: "w-14 h-20 sm:w-16 sm:h-24",
    anchorX: -0.68,
    anchorY: -0.6,
    restRotate: -9,
    floatDelay: 0,
  },
  {
    id: "gift-coral-heart",
    variant: "heart",
    colors: ["#FFE4EC", "#F472B6", "#BE185D"],
    cheekColor: "#FB7185",
    positionClass: "-top-3 right-1 sm:right-3 z-20",
    sizeClass: "w-16 h-20 sm:w-[70px] sm:h-24",
    anchorX: 0.68,
    anchorY: -0.55,
    restRotate: 8,
    floatDelay: 0.6,
  },
];

const STUDIO_BALLOONS: BalloonSpec[] = [
  {
    id: "studio-rose-orb",
    variant: "round",
    colors: ["#FFF0F5", "#FB7185", "#BE123C"],
    cheekColor: "#F43F5E",
    positionClass: "top-14 left-2 sm:left-4 z-20",
    sizeClass: "w-12 h-16 sm:w-14 sm:h-20",
    anchorX: -0.78,
    anchorY: -0.5,
    restRotate: -10,
    floatDelay: 0,
  },
  {
    id: "studio-coral-heart",
    variant: "heart",
    colors: ["#FFE4EC", "#F472B6", "#BE185D"],
    cheekColor: "#FB7185",
    positionClass: "top-14 right-2 sm:right-4 z-20",
    sizeClass: "w-13 h-17 sm:w-15 sm:h-20",
    anchorX: 0.78,
    anchorY: -0.5,
    restRotate: 9,
    floatDelay: 0.55,
  },
  {
    id: "studio-lavender-orb",
    variant: "round",
    colors: ["#F5F3FF", "#C084FC", "#7E22CE"],
    cheekColor: "#F472B6",
    positionClass: "bottom-12 right-2 sm:right-4 z-20",
    sizeClass: "w-11 h-16 sm:w-12 sm:h-18",
    anchorX: 0.76,
    anchorY: 0.52,
    restRotate: 7,
    floatDelay: 1.15,
  },
];

function WatchingBalloon({
  spec,
  pointerNx,
  pointerNy,
  reducedMotion,
  onBounce,
}: {
  spec: BalloonSpec;
  pointerNx: MotionValue<number>;
  pointerNy: MotionValue<number>;
  reducedMotion: boolean;
  onBounce?: () => void;
}) {
  const uid = useId();
  const [popCount, setPopCount] = useState(0);

  // Aerodynamic displacement when cursor glides nearby (repels slightly then springs back)
  const rawPushX = useTransform(pointerNx, (nx) => {
    const dx = spec.anchorX - nx;
    const distSq = dx * dx + 0.35;
    return reducedMotion ? 0 : Math.max(-14, Math.min(14, (dx / distSq) * 4.5));
  });
  const rawPushY = useTransform(pointerNy, (ny) => {
    const dy = spec.anchorY - ny;
    const distSq = dy * dy + 0.35;
    return reducedMotion ? 0 : Math.max(-12, Math.min(12, (dy / distSq) * 3.8));
  });
  const rawTilt = useTransform(pointerNx, (nx) =>
    reducedMotion ? spec.restRotate : spec.restRotate + (nx - spec.anchorX) * 6.5
  );

  // Eyes look continuously toward pointer coordinates
  const pupilRawX = useTransform(pointerNx, (nx) =>
    Math.max(-2.6, Math.min(2.6, (nx - spec.anchorX) * 2.4))
  );
  const pupilRawY = useTransform(pointerNy, (ny) =>
    Math.max(-2.4, Math.min(2.4, (ny - spec.anchorY) * 2.2))
  );

  const springX = useSpring(rawPushX, { stiffness: 105, damping: 12, mass: 1.1 });
  const springY = useSpring(rawPushY, { stiffness: 105, damping: 12, mass: 1.1 });
  const springRotate = useSpring(rawTilt, { stiffness: 120, damping: 14 });
  const pupilX = useSpring(pupilRawX, { stiffness: 280, damping: 24 });
  const pupilY = useSpring(pupilRawY, { stiffness: 280, damping: 24 });

  const handleTap = () => {
    setPopCount((c) => c + 1);
    onBounce?.();
  };

  return (
    <motion.button
      type="button"
      onClick={handleTap}
      aria-label={`Bounce 3D ${spec.variant} balloon`}
      className={`absolute ${spec.positionClass} ${spec.sizeClass} cursor-pointer select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F472B6] rounded-full`}
      style={{ x: springX, y: springY, rotate: springRotate }}
      whileHover={{ scale: 1.1 }}
      whileTap={{ scaleX: 1.18, scaleY: 0.84 }}
    >
      <motion.div
        className="w-full h-full"
        animate={
          reducedMotion
            ? undefined
            : {
                y: [0, -7, 0, -4, 0],
                rotate: [0, 2.2, 0, -2.2, 0],
              }
        }
        transition={{
          duration: 4.8 + spec.floatDelay,
          delay: spec.floatDelay,
          repeat: Infinity,
          ease: "easeInOut",
        }}
      >
        <svg
          viewBox="0 0 100 138"
          className="w-full h-full drop-shadow-[0_12px_18px_rgba(232,82,125,0.28)] overflow-visible"
          aria-hidden="true"
        >
          <defs>
            <radialGradient id={`${uid}-vol`} cx="32%" cy="26%" r="72%">
              <stop offset="0%" stopColor={spec.colors[0]} />
              <stop offset="46%" stopColor={spec.colors[1]} />
              <stop offset="100%" stopColor={spec.colors[2]} />
            </radialGradient>
            <linearGradient id={`${uid}-rim`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.88" />
              <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
            </linearGradient>
          </defs>

          {popCount > 0 && (
            <motion.g
              key={popCount}
              initial={{ scale: 0.4, opacity: 1 }}
              animate={{ scale: 1.55, opacity: 0 }}
              transition={{ duration: 0.55, ease: "easeOut" }}
              style={{ transformOrigin: "50px 44px" }}
            >
              <circle cx="16" cy="20" r="3" fill="#FBBF24" />
              <circle cx="84" cy="18" r="3" fill="#FB7185" />
              <circle cx="50" cy="4" r="3.5" fill="#F43F5E" />
            </motion.g>
          )}

          {/* Swaying Ribbon String */}
          <motion.path
            d="M50 86 Q56 102 47 116 T52 136"
            fill="none"
            stroke="#F472B6"
            strokeWidth="1.6"
            strokeLinecap="round"
            opacity="0.78"
            animate={
              reducedMotion
                ? undefined
                : {
                    d: [
                      "M50 86 Q56 102 47 116 T52 136",
                      "M50 86 Q44 102 53 116 T48 136",
                      "M50 86 Q56 102 47 116 T52 136",
                    ],
                  }
            }
            transition={{ duration: 3.6, repeat: Infinity, ease: "easeInOut" }}
          />

          <path d="M45 84 L55 84 L52 90 L48 90 Z" fill={spec.colors[2]} />

          {spec.variant === "heart" ? (
            <path
              d="M50 85 C30 71 10 55 10 34 C10 17 24 8 38 12 C44 14 48 19 50 23 C52 19 56 14 62 12 C76 8 90 17 90 34 C90 55 70 71 50 85 Z"
              fill={`url(#${uid}-vol)`}
            />
          ) : (
            <ellipse cx="50" cy="45" rx="36" ry="41" fill={`url(#${uid}-vol)`} />
          )}

          {spec.variant === "heart" ? (
            <path
              d="M21 31 C21 20 31 15 38 19 C31 20 26 27 26 35 C26 38 21 37 21 31 Z"
              fill={`url(#${uid}-rim)`}
            />
          ) : (
            <ellipse
              cx="34"
              cy="25"
              rx="10"
              ry="17"
              transform="rotate(-24 34 25)"
              fill={`url(#${uid}-rim)`}
            />
          )}

          <ellipse cx="56" cy="70" rx="16" ry="6" fill="#FFFFFF" opacity="0.16" />

          {/* Watching Glass Eyes + Cursor-Tracking Pupils */}
          <g transform="translate(0, 3)">
            <motion.g
              animate={reducedMotion ? undefined : { scaleY: [1, 1, 0.08, 1, 1] }}
              transition={{
                duration: 4.5 + spec.floatDelay,
                repeat: Infinity,
                times: [0, 0.89, 0.92, 0.95, 1],
              }}
              style={{ transformOrigin: "50px 44px" }}
            >
              <ellipse cx="39" cy="44" rx="6.2" ry="7.2" fill="#FFFFFF" />
              <ellipse cx="61" cy="44" rx="6.2" ry="7.2" fill="#FFFFFF" />

              <motion.g style={{ x: pupilX, y: pupilY }}>
                <circle cx="39.5" cy="44.5" r="3.4" fill="#1E131B" />
                <circle cx="61.5" cy="44.5" r="3.4" fill="#1E131B" />
                <circle cx="40.8" cy="42.8" r="1.2" fill="#FFFFFF" />
                <circle cx="62.8" cy="42.8" r="1.2" fill="#FFFFFF" />
              </motion.g>
            </motion.g>

            <ellipse cx="29" cy="52" rx="4.5" ry="2.4" fill={spec.cheekColor} opacity="0.45" />
            <ellipse cx="71" cy="52" rx="4.5" ry="2.4" fill={spec.cheekColor} opacity="0.45" />
            <path
              d="M46 53 Q50 57 54 53"
              fill="none"
              stroke="#4A1228"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
          </g>
        </svg>
      </motion.div>
    </motion.button>
  );
}

function PremiumGiftBoxStage({
  recipientName,
  pointerNx,
  pointerNy,
  reducedMotion,
  onOpen,
}: {
  recipientName: string;
  pointerNx: MotionValue<number>;
  pointerNy: MotionValue<number>;
  reducedMotion: boolean;
  onOpen: () => void;
}) {
  const uid = useId();
  const rotateY = useSpring(useTransform(pointerNx, (v) => (reducedMotion ? 0 : v * 10)), {
    stiffness: 180,
    damping: 20,
  });
  const rotateX = useSpring(useTransform(pointerNy, (v) => (reducedMotion ? 0 : -v * 8)), {
    stiffness: 180,
    damping: 20,
  });

  return (
    <div className="relative w-full max-w-[290px] h-[250px] mx-auto flex items-center justify-center">
      {GIFT_STAGE_BALLOONS.map((spec) => (
        <WatchingBalloon
          key={spec.id}
          spec={spec}
          pointerNx={pointerNx}
          pointerNy={pointerNy}
          reducedMotion={reducedMotion}
        />
      ))}

      <motion.button
        type="button"
        onClick={onOpen}
        aria-label="Open wrapped December 3rd gift"
        style={{
          transformStyle: "preserve-3d",
          rotateX,
          rotateY,
        }}
        whileHover={{ scale: 1.04 }}
        whileTap={{ scale: 0.96 }}
        transition={{ type: "spring", stiffness: 280, damping: 20 }}
        className="relative z-10 w-56 h-52 flex items-center justify-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--burgundy)] rounded-3xl"
      >
        <svg
          viewBox="0 0 240 220"
          className="w-full h-full drop-shadow-[0_20px_30px_rgba(232,82,125,0.22)] overflow-visible"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id={`${uid}-box`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="55%" stopColor="#FFF0F5" />
              <stop offset="100%" stopColor="#FCD8E4" />
            </linearGradient>
            <pattern id={`${uid}-foil`} width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
              <rect width="14" height="14" fill="transparent" />
              <rect width="5" height="14" fill="#E8527D" opacity="0.1" />
            </pattern>
            <linearGradient id={`${uid}-ribbon`} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#BE123C" />
              <stop offset="45%" stopColor="#FB7185" />
              <stop offset="100%" stopColor="#E11D48" />
            </linearGradient>
            <linearGradient id={`${uid}-ribbon-h`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FDA4AF" />
              <stop offset="50%" stopColor="#E8527D" />
              <stop offset="100%" stopColor="#BE123C" />
            </linearGradient>
          </defs>

          <ellipse cx="120" cy="198" rx="78" ry="12" fill="#BE185D" opacity="0.16" />

          <rect x="44" y="86" width="152" height="106" rx="16" fill={`url(#${uid}-box)`} />
          <rect x="44" y="86" width="152" height="106" rx="16" fill={`url(#${uid}-foil)`} stroke="#F5CAD6" strokeWidth="2" />
          <rect x="44" y="86" width="152" height="10" fill="#9D174D" opacity="0.12" />

          <rect x="107" y="86" width="26" height="106" fill={`url(#${uid}-ribbon)`} />
          <rect x="44" y="130" width="152" height="22" fill={`url(#${uid}-ribbon-h)`} opacity="0.95" />

          <rect x="34" y="58" width="172" height="32" rx="11" fill="#FFFFFF" stroke="#F5CAD6" strokeWidth="2" />
          <rect x="107" y="58" width="26" height="32" fill={`url(#${uid}-ribbon)`} />

          <path d="M120 58 C95 26 64 30 72 52 C77 64 106 60 120 58 Z" fill="#FB7185" stroke="#BE123C" strokeWidth="1.6" />
          <path d="M120 58 C145 26 176 30 168 52 C163 64 134 60 120 58 Z" fill="#FB7185" stroke="#BE123C" strokeWidth="1.6" />
          <path d="M113 60 L96 82 M127 60 L144 82" stroke="#BE123C" strokeWidth="4.5" strokeLinecap="round" />
          <ellipse cx="120" cy="56" rx="9" ry="7.5" fill="#E11D48" />
          <ellipse cx="118" cy="54" rx="3" ry="2" fill="#FFE4EA" opacity="0.7" />

          <g transform="translate(152, 90) rotate(10)">
            <line x1="0" y1="-28" x2="8" y2="4" stroke="#C28D9F" strokeWidth="1.5" />
            <rect x="-12" y="2" width="56" height="36" rx="7" fill="#FFFDF9" stroke="#F5CAD6" strokeWidth="1.8" />
            <text x="16" y="18" textAnchor="middle" fontSize="8.5" fontWeight="800" fill="#E11D48">
              DEC 03
            </text>
            <text x="16" y="30" textAnchor="middle" fontSize="7" fontWeight="600" fill="#573846">
              for {recipientName.slice(0, 7)}
            </text>
          </g>
        </svg>
      </motion.button>
    </div>
  );
}

function MotifTileButton({
  motif,
  palette,
  active,
  onSelect,
}: {
  motif: KnitMotif;
  palette: KnitPalette;
  active: boolean;
  onSelect: () => void;
}) {
  const iconRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (iconRef.current) {
      renderMotifPreviewCanvas(iconRef.current, motif, palette);
    }
  }, [motif, palette]);

  return (
    <button
      type="button"
      data-testid={`dec3-motif-${motif.id}`}
      onClick={onSelect}
      className={`flex flex-col items-center justify-center gap-1.5 py-2 px-1 rounded-2xl border transition-all cursor-pointer ${
        active
          ? "bg-[#FCEAF0] text-[#350D1E] border-white shadow-[0_6px_18px_rgba(251,113,133,0.3)] scale-[1.03]"
          : "bg-[#3A1125]/85 hover:bg-[#491730] text-[#F5D6E2] border-white/10"
      }`}
    >
      <canvas
        ref={iconRef}
        className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg shrink-0 pointer-events-none"
        aria-hidden="true"
      />
      <span className="text-[10px] font-medium leading-tight tracking-tight text-center px-0.5 whitespace-nowrap">
        {motif.label}
      </span>
    </button>
  );
}

function PremiumKnitShowcase({
  mode,
  palette,
  motif,
  placement,
  bannerText,
  pointerNx,
  pointerNy,
  reducedMotion,
  isPlaying,
  onPlacementChange,
  onBalloonPop,
}: {
  mode: GarmentMode;
  palette: KnitPalette;
  motif: KnitMotif;
  placement: MotifPlacement;
  bannerText: string;
  pointerNx: MotionValue<number>;
  pointerNy: MotionValue<number>;
  reducedMotion: boolean;
  isPlaying: boolean;
  onPlacementChange: (next: MotifPlacement) => void;
  onBalloonPop: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [squeezeCount, setSqueezeCount] = useState(0);

  // Pendulum swing physics from brass hanger/rod top pivot + 3D perspective tilt
  const pendulumZ = useSpring(useTransform(pointerNx, (v) => (reducedMotion ? 0 : v * 4.5)), {
    stiffness: 115,
    damping: 13,
    mass: 1.05,
  });
  const rotateY = useSpring(useTransform(pointerNx, (v) => (reducedMotion ? 0 : v * 9)), {
    stiffness: 150,
    damping: 18,
  });
  const rotateX = useSpring(useTransform(pointerNy, (v) => (reducedMotion ? 0 : -v * 6)), {
    stiffness: 150,
    damping: 18,
  });

  useEffect(() => {
    if (canvasRef.current) {
      renderDec3KnitCanvas(canvasRef.current, {
        mode,
        palette,
        motif,
        placement,
        bannerText,
      });
    }
  }, [mode, palette, motif, placement, bannerText]);

  const title = `The ${motif.noun} ${mode === "sweater" ? "Pullover" : "Kambal"}`;
  const placementLabel = placement === "big-centre" ? "Big centre" : "All-over";

  return (
    <div
      className="relative flex flex-col justify-between rounded-[24px] bg-gradient-to-b from-[#230715] via-[#1C0510] to-[#15040C] border border-white/12 p-4 sm:p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.07),0_22px_50px_rgba(0,0,0,0.45)] overflow-hidden min-h-[390px] sm:min-h-[435px]"
      style={{ perspective: "950px" }}
    >
      {/* Subtle ambient knit studio halo */}
      <motion.div
        aria-hidden="true"
        animate={
          reducedMotion
            ? undefined
            : {
                opacity: isPlaying ? [0.22, 0.38, 0.22] : [0.16, 0.26, 0.16],
                scale: isPlaying ? [1, 1.06, 1] : [1, 1.02, 1],
              }
        }
        transition={{ duration: 3.6, repeat: Infinity, ease: "easeInOut" }}
        className="pointer-events-none absolute inset-12 rounded-full blur-3xl"
        style={{ background: palette.base }}
      />

      {/* Top Stage Header + Placement Switch */}
      <div className="relative z-30 flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/8 border border-white/12 text-[10px] font-mono text-[#F7CAD9] uppercase tracking-[0.14em]">
          <Sparkles className="w-3 h-3 text-[#FB7185]" />
          <span>Dec 03 Knit Studio</span>
        </span>

        <div className="inline-flex items-center p-0.5 rounded-full bg-black/35 border border-white/12">
          {(["big-centre", "all-over"] as const).map((opt) => (
            <button
              key={opt}
              type="button"
              onClick={() => onPlacementChange(opt)}
              className={`px-2.5 py-1 rounded-full text-[10px] font-mono transition-colors cursor-pointer ${
                placement === opt
                  ? "bg-[#FCEAF0] text-[#350D1E] font-bold"
                  : "text-[#DFB4C4] hover:text-white"
              }`}
            >
              {opt === "big-centre" ? "Big centre" : "All-over"}
            </button>
          ))}
        </div>
      </div>

      {/* 3D Watching Balloons Flanking Hanging Garment */}
      {STUDIO_BALLOONS.map((spec) => (
        <WatchingBalloon
          key={spec.id}
          spec={spec}
          pointerNx={pointerNx}
          pointerNy={pointerNy}
          reducedMotion={reducedMotion}
          onBounce={onBalloonPop}
        />
      ))}

      {/* Hanging Stitch-by-Stitch Garment with Pendulum Spring Physics */}
      <div className="relative z-10 flex-1 flex items-center justify-center py-1">
        <motion.button
          type="button"
          onClick={() => {
            setSqueezeCount((c) => c + 1);
            onBalloonPop();
          }}
          aria-label={`Interact with ${title}`}
          style={{
            transformOrigin: "50% 6%",
            transformStyle: "preserve-3d",
            rotateZ: pendulumZ,
            rotateX,
            rotateY,
          }}
          whileHover={{ scale: 1.02 }}
          whileTap={{ scaleX: 1.04, scaleY: 0.95 }}
          transition={{ type: "spring", stiffness: 260, damping: 18 }}
          className="relative flex items-center justify-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F472B6] rounded-3xl"
        >
          <canvas
            ref={canvasRef}
            data-testid="dec3-knit-canvas"
            className="w-full max-w-[385px] h-auto select-none drop-shadow-[0_24px_30px_rgba(0,0,0,0.45)]"
          />

          <AnimatePresence>
            {squeezeCount > 0 && (
              <motion.span
                key={squeezeCount}
                initial={{ opacity: 0, y: 6, scale: 0.85 }}
                animate={{ opacity: 1, y: -22, scale: 1 }}
                exit={{ opacity: 0, y: -38 }}
                transition={{ duration: 0.7 }}
                className="pointer-events-none absolute top-1/2 px-3 py-1 rounded-full bg-[#FCEAF0] text-[#350D1E] border border-[#F472B6] text-[11px] font-mono font-bold shadow-md"
              >
                {mode === "kambal" ? "+1000 aura ♡" : "warm knit ♡"}
              </motion.span>
            )}
          </AnimatePresence>
        </motion.button>
      </div>

      {/* Bottom Showcase Title & Metadata Strip */}
      <div className="relative z-20 flex flex-wrap items-baseline justify-between gap-2 pt-2 border-t border-white/10">
        <h3
          data-testid="dec3-garment-title"
          className="font-display text-base sm:text-lg text-white tracking-tight"
        >
          {title}
        </h3>
        <p className="text-[11px] font-mono text-[#E3B4C5]">
          {palette.label} · {motif.label} · {placementLabel}
        </p>
      </div>
    </div>
  );
}

export interface DecemberThirdGiftProps {
  selfName?: string;
  partnerName?: string;
  isPairedActive?: boolean;
  onSendSweaterHug?: (customNote?: string) => Promise<void>;
}

export function DecemberThirdGift({
  selfName = "You",
  partnerName = "Your Love",
  isPairedActive = false,
  onSendSweaterHug,
}: DecemberThirdGiftProps) {
  const prefersReducedMotion = useReducedMotion();
  const reducedMotion = Boolean(prefersReducedMotion);

  const [isOpened, setIsOpened] = useState(false);
  const [mode, setMode] = useState<GarmentMode>("sweater");
  const [paletteId, setPaletteId] = useState<string>("blush");
  const [motifId, setMotifId] = useState<string>("bows");
  const [placement, setPlacement] = useState<MotifPlacement>("big-centre");
  const [bannerOption, setBannerOption] = useState<string>("+1000 AURA");

  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [usingSynthFallback, setUsingSynthFallback] = useState(false);
  const [previewUrl, setPreviewUrl] = useState(HEATHER_PREVIEW_FALLBACK);
  const [sendingHug, setSendingHug] = useState(false);
  const [hugSent, setHugSent] = useState(false);

  const stageRef = useRef<HTMLElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const synthCtxRef = useRef<AudioContext | null>(null);
  const synthTimerRef = useRef<number | null>(null);

  const pointerNx = useMotionValue(0);
  const pointerNy = useMotionValue(0);

  const activePalette =
    KNIT_PALETTES.find((p) => p.id === paletteId) || KNIT_PALETTES[0];
  const activeMotif =
    KNIT_MOTIFS.find((m) => m.id === motifId) || KNIT_MOTIFS[1];

  const handlePointerMove = (e: React.PointerEvent<HTMLElement>) => {
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return;
    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
    pointerNx.set(Math.max(-1, Math.min(1, nx)));
    pointerNy.set(Math.max(-1, Math.min(1, ny)));
  };

  const handlePointerLeave = () => {
    pointerNx.set(0);
    pointerNy.set(0);
  };

  useEffect(() => {
    let active = true;
    fetch(HEATHER_ITUNES_LOOKUP)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        const freshUrl = data?.results?.[0]?.previewUrl;
        if (active && typeof freshUrl === "string" && freshUrl.startsWith("https://")) {
          setPreviewUrl(freshUrl);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const stopSynthLoop = useCallback(() => {
    if (synthTimerRef.current !== null) {
      window.clearInterval(synthTimerRef.current);
      synthTimerRef.current = null;
    }
    if (synthCtxRef.current && synthCtxRef.current.state !== "closed") {
      synthCtxRef.current.close().catch(() => {});
      synthCtxRef.current = null;
    }
  }, []);

  const startSynthFallback = useCallback(() => {
    try {
      stopSynthLoop();
      const AudioClass =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioClass) return;

      const ctx = new AudioClass();
      synthCtxRef.current = ctx;
      setUsingSynthFallback(true);

      const melodyNotes = [
        392.0, 493.88, 587.33, 493.88, 392.0, 493.88,
        369.99, 493.88, 622.25, 493.88, 369.99, 493.88,
        329.63, 493.88, 659.25, 493.88, 329.63, 493.88,
        329.63, 523.25, 659.25, 523.25, 392.0, 523.25,
      ];
      let step = 0;

      const playStep = () => {
        if (!synthCtxRef.current || synthCtxRef.current.state === "closed") return;
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(melodyNotes[step % melodyNotes.length], now);

        const targetGain = isMuted ? 0 : 0.06;
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.exponentialRampToValueAtTime(Math.max(0.0001, targetGain), now + 0.04);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.72);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.75);
        step += 1;
      };

      playStep();
      synthTimerRef.current = window.setInterval(playStep, 430);
    } catch {}
  }, [isMuted, stopSynthLoop]);

  const playBalloonPopChime = useCallback(() => {
    try {
      const AudioClass =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioClass || isMuted) return;
      const ctx = new AudioClass();
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(840, now + 0.09);
      gain.gain.setValueAtTime(0.06, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.18);
      setTimeout(() => ctx.close().catch(() => {}), 260);
    } catch {}
  }, [isMuted]);

  const stopAllAudio = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    stopSynthLoop();
    setIsPlaying(false);
  }, [stopSynthLoop]);

  useEffect(() => {
    const audioEl = audioRef.current;
    return () => {
      if (audioEl) {
        audioEl.pause();
      }
      stopSynthLoop();
    };
  }, [stopSynthLoop]);

  const startMusic = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) {
      startSynthFallback();
      setIsPlaying(true);
      return;
    }
    audio.volume = isMuted ? 0 : 0.65;
    audio.muted = isMuted;
    audio.loop = true;
    setUsingSynthFallback(false);
    setIsPlaying(true);

    const playPromise = audio.play();
    if (playPromise && typeof playPromise.catch === "function") {
      playPromise.catch(() => {
        startSynthFallback();
      });
    }
  }, [isMuted, startSynthFallback]);

  const handleOpenGift = () => {
    setIsOpened(true);
    setHugSent(false);
    startMusic();
  };

  const handleRewrap = () => {
    stopAllAudio();
    setIsOpened(false);
  };

  const togglePlayPause = () => {
    if (isPlaying) {
      if (audioRef.current) audioRef.current.pause();
      stopSynthLoop();
      setIsPlaying(false);
    } else {
      startMusic();
    }
  };

  const toggleMute = () => {
    const nextMuted = !isMuted;
    setIsMuted(nextMuted);
    if (audioRef.current) {
      audioRef.current.muted = nextMuted;
      audioRef.current.volume = nextMuted ? 0 : 0.65;
    }
    if (usingSynthFallback && isPlaying) {
      stopSynthLoop();
      if (!nextMuted) {
        setTimeout(() => startSynthFallback(), 10);
      }
    }
  };

  const handleHugClick = async () => {
    if (!onSendSweaterHug || sendingHug) return;
    setSendingHug(true);
    try {
      const itemTitle = `The ${activePalette.label} ${activeMotif.noun} ${
        mode === "sweater" ? "Pullover" : "Kambal"
      }`;
      await onSendSweaterHug(
        `I still remember the 3rd of December — knitted you ${itemTitle} while listening to Heather ♡`
      );
      setHugSent(true);
    } finally {
      setSendingHug(false);
    }
  };

  const kambalBannerPresets = [
    "+1000 AURA",
    "DEC 03 ♥",
    "U & ME ♡",
    `${partnerName.trim().slice(0, 7).toUpperCase() || "LOVE"} ♥`,
  ];

  return (
    <section
      ref={stageRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      data-testid="december-third-gift-section"
      aria-label="3rd of December Special Day Gift"
      className={`relative overflow-hidden rounded-[30px] p-5 sm:p-7 transition-colors duration-500 ${
        isOpened
          ? "border border-[#5A203A] bg-gradient-to-br from-[#350D1E] via-[#280816] to-[#1D0510] text-white shadow-[0_28px_70px_-18px_rgba(32,6,18,0.65)]"
          : "border border-[#F5CAD6] ring-1 ring-white/85 bg-gradient-to-br from-[#FFFDF9] via-[#FFF3F7] to-[#FFE8EF] shadow-[0_24px_60px_-18px_rgba(232,82,125,0.22)] paper-grain"
      }`}
    >
      <audio
        ref={audioRef}
        src={previewUrl}
        loop
        preload="none"
        onError={() => {
          if (isPlaying) startSynthFallback();
        }}
      />

      {/* Subtle dotted knit pattern texture when opened */}
      {isOpened && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-20"
          style={{
            backgroundImage: "radial-gradient(rgba(255,210,226,0.28) 1px, transparent 1px)",
            backgroundSize: "14px 14px",
          }}
        />
      )}

      <AnimatePresence mode="wait">
        {!isOpened ? (
          <motion.div
            key="wrapped"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96 }}
            transition={{ duration: 0.25 }}
            className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center relative z-10"
          >
            <div className="md:col-span-5 flex justify-center">
              <PremiumGiftBoxStage
                recipientName={selfName}
                pointerNx={pointerNx}
                pointerNy={pointerNy}
                reducedMotion={reducedMotion}
                onOpen={handleOpenGift}
              />
            </div>

            <div className="md:col-span-7 space-y-4 text-center md:text-left">
              <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-white/95 border border-[#F5CAD6] text-[#E11D48] text-[10px] font-mono font-bold uppercase tracking-[0.18em] shadow-2xs">
                <Gift className="w-3.5 h-3.5 text-[#E8527D]" />
                <span>Today&apos;s Special Day · December 3rd</span>
              </div>

              <div className="space-y-2">
                <h2 className="font-display text-2xl sm:text-3xl text-[var(--text)] tracking-tight leading-tight">
                  3rd of December — You &amp; My Sweater
                </h2>
                <p className="text-xs sm:text-sm text-[var(--text-soft)] leading-relaxed max-w-xl">
                  Wrapped and watched over just for {selfName} &amp; {partnerName}. Untie the ribbon to unwrap our interactive fair-isle sweater &amp; phool wala kambal studio with &ldquo;Heather&rdquo; playing softly in the background.
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-center md:justify-start gap-3 pt-1">
                <button
                  type="button"
                  data-testid="dec3-open-gift-btn"
                  onClick={handleOpenGift}
                  className="btn-journal py-3 px-6 text-xs font-mono font-bold uppercase tracking-wider inline-flex items-center gap-2 shadow-sm cursor-pointer"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>Open Gift Wrap</span>
                </button>
                <span className="inline-flex items-center gap-1.5 text-[11px] font-mono text-[var(--text-soft)] bg-white/85 backdrop-blur-xs border border-[#F5CAD6]/80 px-3.5 py-2 rounded-full">
                  <Music className="w-3.5 h-3.5 text-[#E8527D]" />
                  <span>Includes &ldquo;Heather&rdquo; soundtrack</span>
                </span>
              </div>
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="unwrapped-studio"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97 }}
            transition={{ duration: 0.3 }}
            className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch relative z-10"
          >
            {/* LEFT PANE: HANGER / KAMBAL SHOWCASE + 3D WATCHING BALLOONS */}
            <div className="lg:col-span-6">
              <PremiumKnitShowcase
                mode={mode}
                palette={activePalette}
                motif={activeMotif}
                placement={placement}
                bannerText={bannerOption}
                pointerNx={pointerNx}
                pointerNy={pointerNy}
                reducedMotion={reducedMotion}
                isPlaying={isPlaying}
                onPlacementChange={setPlacement}
                onBalloonPop={playBalloonPopChime}
              />
            </div>

            {/* RIGHT PANE: STUDIO CUSTOMIZER + HEATHER PLAYER */}
            <div className="lg:col-span-6 flex flex-col justify-between space-y-4">
              {/* Top Quote + Mini Vinyl Track Player */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#4A1730] border border-white/15 text-[#FFC2D4] text-[10px] font-mono font-bold uppercase tracking-[0.16em]">
                    <Heart className="w-3 h-3 fill-current text-[#FB7185]" />
                    <span>3rd of December</span>
                  </span>
                  <span className="text-[11px] font-mono text-[#E3B4C5]">
                    {selfName} &amp; {partnerName}
                  </span>
                </div>

                {/* Spinning Vinyl Player ("Heather — Conan Gray") */}
                <div
                  data-testid="dec3-song-player"
                  className="p-3 rounded-2xl bg-[#3D1227]/95 border border-white/12 shadow-[0_12px_28px_rgba(0,0,0,0.28)] flex flex-wrap items-center justify-between gap-2.5"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="relative flex items-center shrink-0">
                      <motion.div
                        aria-hidden="true"
                        animate={!reducedMotion && isPlaying ? { rotate: 360 } : undefined}
                        transition={{ duration: 8, repeat: Infinity, ease: "linear" }}
                        className="w-10 h-10 rounded-full bg-gradient-to-br from-[#1C0711] via-[#4D1D34] to-[#12040A] border border-white/20 flex items-center justify-center"
                      >
                        <div className="w-3.5 h-3.5 rounded-full bg-[#FB7185] flex items-center justify-center">
                          <div className="w-1 h-1 rounded-full bg-white" />
                        </div>
                      </motion.div>
                      <button
                        type="button"
                        data-testid="dec3-audio-toggle"
                        onClick={togglePlayPause}
                        aria-label={isPlaying ? "Pause Heather song" : "Play Heather song"}
                        className="-ml-2 w-8 h-8 rounded-full bg-[#FB7185] hover:bg-[#F43F5E] text-white border-2 border-[#3D1227] flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                      >
                        {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 ml-0.5" />}
                      </button>
                    </div>

                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="font-heading font-bold text-xs text-white truncate">
                          Heather — Conan Gray
                        </p>
                        {isPlaying && (
                          <span aria-hidden="true" className="inline-flex items-end gap-0.5 h-2.5">
                            {[0, 0.2, 0.4].map((delay, i) => (
                              <motion.span
                                key={i}
                                className="w-0.5 bg-[#FB7185] rounded-full"
                                animate={{ height: ["30%", "100%", "40%"] }}
                                transition={{ duration: 0.8, delay, repeat: Infinity }}
                              />
                            ))}
                          </span>
                        )}
                      </div>
                      <p className="text-[10px] font-mono text-[#DFB2C3] truncate">
                        {isPlaying
                          ? usingSynthFallback
                            ? "Playing cozy December 3rd melody"
                            : "Playing in background · 3rd of December"
                          : "Paused · Tap play to listen"}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={toggleMute}
                      aria-label={isMuted ? "Unmute song" : "Mute song"}
                      className="w-7 h-7 rounded-full border border-white/15 bg-white/8 hover:bg-white/15 text-white flex items-center justify-center transition-colors cursor-pointer"
                    >
                      {isMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                    </button>
                    <a
                      href={HEATHER_SPOTIFY_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-white/15 bg-white/8 hover:bg-white/15 text-[10px] font-mono font-bold text-[#FFC2D4] transition-colors"
                    >
                      <span>Spotify</span>
                      <ExternalLink className="w-2.5 h-2.5" />
                    </a>
                  </div>
                </div>
              </div>

              {/* Customizer Section 1: What are you making? */}
              <div className="space-y-1.5">
                <p className="text-[11px] font-heading font-bold text-[#FCEAF0] tracking-tight">
                  What are you making?
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    data-testid="dec3-mode-sweater"
                    onClick={() => setMode("sweater")}
                    className={`py-2 px-3 rounded-full text-xs font-medium transition-all cursor-pointer border ${
                      mode === "sweater"
                        ? "bg-[#FCEAF0] text-[#350D1E] border-white font-bold shadow-xs"
                        : "bg-[#3A1125]/85 hover:bg-[#491730] text-[#F5D6E2] border-white/10"
                    }`}
                  >
                    Sweater
                  </button>
                  <button
                    type="button"
                    data-testid="dec3-mode-kambal"
                    onClick={() => setMode("kambal")}
                    className={`py-2 px-3 rounded-full text-xs font-medium transition-all cursor-pointer border ${
                      mode === "kambal"
                        ? "bg-[#FCEAF0] text-[#350D1E] border-white font-bold shadow-xs"
                        : "bg-[#3A1125]/85 hover:bg-[#491730] text-[#F5D6E2] border-white/10"
                    }`}
                  >
                    Phool wala kambal
                  </button>
                </div>
              </div>

              {/* Customizer Section 2: Colour (3-dot yarn swatch pills) */}
              <div className="space-y-1.5 border-t border-white/10 pt-2.5">
                <p className="text-[11px] font-heading font-bold text-[#FCEAF0] tracking-tight">
                  Colour
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {KNIT_PALETTES.map((p) => {
                    const active = p.id === paletteId;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        data-testid={`dec3-color-${p.id}`}
                        onClick={() => setPaletteId(p.id)}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] border transition-all cursor-pointer ${
                          active
                            ? "bg-[#FCEAF0] text-[#350D1E] border-white font-bold shadow-xs"
                            : "bg-[#3A1125]/85 hover:bg-[#491730] text-[#F5D6E2] border-white/10"
                        }`}
                      >
                        <span aria-hidden="true" className="inline-flex items-center -space-x-0.5">
                          {p.dots.map((dotHex, i) => (
                            <span
                              key={i}
                              className="w-2.5 h-2.5 rounded-full border border-black/25"
                              style={{ backgroundColor: dotHex }}
                            />
                          ))}
                        </span>
                        <span>{p.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Customizer Section 3: Motif (Knit-Pixel Preview Tiles) */}
              <div className="space-y-1.5 border-t border-white/10 pt-2.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] font-heading font-bold text-[#FCEAF0] tracking-tight">
                    Motif
                  </p>
                  {mode === "kambal" && (
                    <div className="flex items-center gap-1">
                      {kambalBannerPresets.map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => setBannerOption(preset)}
                          className={`px-2 py-0.5 rounded-full text-[9px] font-mono border transition-colors cursor-pointer ${
                            bannerOption === preset
                              ? "bg-[#FCEAF0] text-[#350D1E] border-white font-bold"
                              : "bg-white/8 text-[#E3B4C5] border-white/12 hover:bg-white/15"
                          }`}
                        >
                          {preset}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
                  {KNIT_MOTIFS.map((m) => (
                    <MotifTileButton
                      key={m.id}
                      motif={m}
                      palette={activePalette}
                      active={m.id === motifId}
                      onSelect={() => setMotifId(m.id)}
                    />
                  ))}
                </div>
              </div>

              {/* Action Controls */}
              <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-white/10">
                <div className="flex flex-wrap items-center gap-2">
                  {isPairedActive && onSendSweaterHug && (
                    <button
                      type="button"
                      onClick={handleHugClick}
                      disabled={sendingHug}
                      className="py-2.5 px-4 rounded-full bg-gradient-to-r from-[#FB7185] to-[#E11D48] hover:brightness-110 text-white text-xs font-mono font-bold inline-flex items-center gap-1.5 shadow-sm transition-all cursor-pointer"
                    >
                      {hugSent ? <Check className="w-3.5 h-3.5" /> : <Heart className="w-3.5 h-3.5" />}
                      <span>
                        {hugSent
                          ? `Note sent to ${partnerName} ♡`
                          : `Send ${mode === "sweater" ? "Sweater" : "Kambal"} Note`}
                      </span>
                    </button>
                  )}

                  <button
                    type="button"
                    data-testid="dec3-rewrap-btn"
                    onClick={handleRewrap}
                    className="py-2.5 px-4 rounded-full border border-white/15 bg-white/8 hover:bg-white/16 text-xs font-mono font-bold text-[#FCEAF0] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Re-wrap Gift</span>
                  </button>
                </div>

                <span className="font-handwriting text-sm text-[#F7C5D6] hidden sm:inline">
                  &ldquo;...me in your sweater&rdquo;
                </span>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
