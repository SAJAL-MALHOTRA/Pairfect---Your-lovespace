"use client";

import { useEffect, useState, useRef, useCallback } from "react";
import Link from "next/link";
import { useAuth } from "@/components/providers/auth-provider";
import { createClient } from "@/lib/supabase/client";
import Navigation from "@/components/navigation";
import {
  Loader2,
  ArrowLeft,
  Plus,
  Smile,
  Search,
  X,
  Mail,
  Gift,
  Lock,
  Download,
  Share2,
  Check,
  Flower2,
  Sparkles,
  Heart,
  Send,
} from "lucide-react";
import { format, parseISO } from "date-fns";
import { motion, AnimatePresence } from "framer-motion";
import { PikaIcon } from "@pikaicons/react";
import {
  ArrowLeftDuoStrokeIcon,
  ArrowRightDuoStrokeIcon,
  CheckTickCircleDuoStrokeIcon,
  DownloadBarDownDuoStrokeIcon,
  EnvelopeDuoStrokeIcon,
  GiftDuoStrokeIcon,
  HeartDuoStrokeIcon,
  LockCloseDuoStrokeIcon,
  MultipleCrossCancelDuoStrokeIcon,
  PencilEditDuoStrokeIcon,
  PlusDuoStrokeIcon,
  SparkleAi01DuoStrokeIcon,
} from "@pikaicons/core-free";
import { CoupleBeansMascot } from "@/components/couple-mascot";
import { useSubscription } from "@/hooks/use-subscription";
import PlusPaywallModal from "@/components/plus-paywall-modal";
import { normalizeLetterBlocks } from "@/lib/love-letter/content";
import { exportLetterToPNG } from "@/lib/love-letter/export-letter";
import { decryptText, encryptText, getPairKey } from "@/lib/crypto/e2ee";

// Giphy block
function GiphyRenderer({ giphyId }: { giphyId: string }) {
  const [url, setUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/giphy/resolve?id=${encodeURIComponent(giphyId)}`, { signal: controller.signal })
      .then(async (response) => { if (!response.ok) throw new Error("Sticker unavailable"); return response.json(); })
      .then((data) => { if (!controller.signal.aborted) setUrl(data.url || null); })
      .catch(() => { if (!controller.signal.aborted) setUrl(null); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [giphyId]);
  if (loading)
    return (
      <div className="flex items-center justify-center h-24">
        <Loader2 className="w-4 h-4 animate-spin text-[var(--ink-light)]" />
      </div>
    );
  if (!url)
    return (
      <p className="text-[10px] text-[var(--ink-light)] font-mono text-center py-3">
        Sticker unavailable
      </p>
    );
  return (
    <img
      src={url}
      alt="Sticker"
      className="rounded-xl max-h-44 object-contain w-full"
    />
  );
}

// Typewriter Audio Engine
let audioCtxSingleton: AudioContext | null = null;

const getAudioContext = () => {
  if (typeof window === "undefined") return null;
  if (!audioCtxSingleton) {
    const AudioContextClass =
      window.AudioContext || (window as any).webkitAudioContext;
    if (AudioContextClass) {
      audioCtxSingleton = new AudioContextClass();
    }
  }
  if (audioCtxSingleton && audioCtxSingleton.state === "suspended") {
    audioCtxSingleton.resume().catch(() => {});
  }
  return audioCtxSingleton;
};

const playTypewriterClick = (char?: string) => {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;

    // 1. Key mechanical strike (filtered white noise burst)
    const bufferSize = Math.floor(ctx.sampleRate * 0.03);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.3));
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = 1600 + Math.random() * 500;
    filter.Q.value = 3.0;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.2, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.03);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    noise.start(now);

    // 2. Low mechanical body thump
    const thud = ctx.createOscillator();
    const thudGain = ctx.createGain();
    thud.type = "triangle";
    thud.frequency.setValueAtTime(130 + Math.random() * 30, now);
    thud.frequency.exponentialRampToValueAtTime(40, now + 0.035);

    thudGain.gain.setValueAtTime(0.18, now);
    thudGain.gain.exponentialRampToValueAtTime(0.001, now + 0.035);

    thud.connect(thudGain);
    thudGain.connect(ctx.destination);

    thud.start(now);
    thud.stop(now + 0.04);

    // 3. Carriage bell ding on sentence endings
    if (
      char &&
      (char === "." || char === "!" || char === "?" || char === "\n")
    ) {
      const bell = ctx.createOscillator();
      const bellGain = ctx.createGain();
      bell.type = "sine";
      bell.frequency.setValueAtTime(1250, now + 0.01);

      bellGain.gain.setValueAtTime(0.1, now + 0.01);
      bellGain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);

      bell.connect(bellGain);
      bellGain.connect(ctx.destination);

      bell.start(now + 0.01);
      bell.stop(now + 0.23);
    }
  } catch (e) {
    // Silent catch if audio not allowed
  }
};

function TypewriterText({
  text,
  speed = 30,
  sound = true,
}: {
  text: string;
  speed?: number;
  sound?: boolean;
}) {
  const [shown, setShown] = useState("");
  const i = useRef(0);
  useEffect(() => {
    setShown("");
    i.current = 0;
  }, [text]);
  useEffect(() => {
    let t: any;
    const type = () => {
      if (i.current < text.length) {
        const ch = text[i.current];
        setShown((p) => p + ch);
        i.current++;
        if (sound && ch.trim()) playTypewriterClick(ch);
        t = setTimeout(type, speed + Math.random() * 12);
      }
    };
    t = setTimeout(type, speed);
    return () => clearTimeout(t);
  }, [text, speed, sound]);
  return <>{shown}</>;
}

// Envelope SVG fold diagram
function EnvelopeFolds({ dark = false }: { dark?: boolean }) {
  const stroke = dark ? "rgba(255,255,255,0.06)" : "rgba(160,130,90,0.28)";
  const fill = dark ? "rgba(255,255,255,0.03)" : "rgba(200,175,135,0.14)";
  return (
    <svg
      viewBox="0 0 400 260"
      className="absolute inset-0 w-full h-full pointer-events-none"
      preserveAspectRatio="none"
      fill="none"
    >
      <path
        d="M0,0 L200,120 L400,0"
        fill={fill}
        stroke={stroke}
        strokeWidth="1.4"
      />
      <path d="M0,260 L140,145" stroke={stroke} strokeWidth="1" />
      <path d="M400,260 L260,145" stroke={stroke} strokeWidth="1" />
    </svg>
  );
}

// Physical envelope pocket (sides and bottom)
function EnvelopePocketFolds({ dark = false }: { dark?: boolean }) {
  const stroke = dark ? "rgba(255,255,255,0.12)" : "rgba(160,130,90,0.35)";
  const fillSide = dark ? "rgba(22,32,46,0.92)" : "rgba(240,226,204,0.92)";
  const fillBottom = dark ? "rgba(18,26,38,0.97)" : "rgba(235,218,192,0.97)";
  return (
    <svg
      viewBox="0 0 400 260"
      className="absolute inset-0 w-full h-full pointer-events-none drop-shadow-sm"
      preserveAspectRatio="none"
      fill="none"
    >
      {/* Left pocket flap */}
      <path
        d="M0,0 L180,140 L0,260 Z"
        fill={fillSide}
        stroke={stroke}
        strokeWidth="1.2"
      />
      {/* Right pocket flap */}
      <path
        d="M400,0 L220,140 L400,260 Z"
        fill={fillSide}
        stroke={stroke}
        strokeWidth="1.2"
      />
      {/* Bottom pocket fold */}
      <path
        d="M0,260 L200,125 L400,260 Z"
        fill={fillBottom}
        stroke={stroke}
        strokeWidth="1.4"
      />
    </svg>
  );
}

// Physical envelope top triangular flap with smooth curved corners matching container
function EnvelopeTopFlap({ dark = false }: { dark?: boolean }) {
  const stroke = dark ? "rgba(255,255,255,0.16)" : "rgba(160,130,90,0.4)";
  const fill = dark ? "#1E2B3D" : "#EFE4CD";
  return (
    <svg
      viewBox="0 0 400 130"
      className="w-full h-full pointer-events-none drop-shadow-md"
      preserveAspectRatio="none"
      fill="none"
    >
      <path
        d="M24,0 L376,0 Q400,0 398,18 L204,126 Q200,128 196,126 L2,18 Q0,0 24,0 Z"
        fill={fill}
        stroke={stroke}
        strokeWidth="1.4"
      />
    </svg>
  );
}

// Botanical corner sprig
function Sprig({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 70 120" className={className} fill="none" aria-hidden>
      <path
        d="M35 118 C35 92 33 68 36 48 C38 33 35 18 33 4"
        stroke="#C4A882"
        strokeWidth="1.3"
        strokeLinecap="round"
      />
      <path
        d="M35 98 C27 90 18 87 11 78"
        stroke="#C4A882"
        strokeWidth="1.1"
        strokeLinecap="round"
      />
      <path
        d="M35 78 C26 70 18 66 10 57"
        stroke="#C4A882"
        strokeWidth="1"
        strokeLinecap="round"
      />
      <path
        d="M35 88 C43 80 52 77 59 68"
        stroke="#C4A882"
        strokeWidth="1.1"
        strokeLinecap="round"
      />
      <path
        d="M35 68 C44 60 52 56 60 47"
        stroke="#C4A882"
        strokeWidth="1"
        strokeLinecap="round"
      />
      <circle cx="11" cy="78" r="2.1" fill="#C4A882" opacity="0.7" />
      <circle cx="10" cy="57" r="1.8" fill="#C4A882" opacity="0.64" />
      <circle cx="59" cy="68" r="2.1" fill="#C4A882" opacity="0.7" />
      <circle cx="60" cy="47" r="1.8" fill="#C4A882" opacity="0.64" />
      <circle cx="33" cy="4" r="2.5" fill="#C4A882" opacity="0.76" />
    </svg>
  );
}

// WaxSeal button: 3D realistic wax seal with debossed crest & physical shatter
function WaxSealButton({
  onPress,
  shattering,
}: {
  onPress: () => void;
  shattering: boolean;
}) {
  return (
    <div className="relative flex items-center justify-center">
      {/* Golden & ruby wax particle burst */}
      {shattering && (
        <div className="absolute inset-0 pointer-events-none flex items-center justify-center z-40">
          {Array.from({ length: 18 }).map((_, i) => {
            const angle = (i / 18) * Math.PI * 2;
            const dist = 60 + (i % 3) * 25;
            const isGold = i % 2 === 0;
            return (
              <motion.div
                key={`sparkle-${i}`}
                className={`absolute rounded-full ${
                  isGold ? "w-2 h-2 bg-amber-300" : "w-1.5 h-1.5 bg-rose-400"
                } shadow-xs`}
                initial={{ scale: 0, x: 0, y: 0, opacity: 1 }}
                animate={{
                  scale: [0, 1.4, 0],
                  x: Math.cos(angle) * dist,
                  y: Math.sin(angle) * dist,
                  opacity: [1, 0.9, 0],
                }}
                transition={{ duration: 0.65, ease: "easeOut" }}
              />
            );
          })}
        </div>
      )}

      {/* Wax seal body: Fractures into 6 distinct flying shards */}
      {shattering ? (
        <div className="relative w-20 h-20 pointer-events-none">
          {/* Shard 1: Top-Left */}
          <motion.div
            className="absolute top-0 left-0 w-10 h-10 overflow-hidden"
            initial={{ x: 0, y: 0, rotate: 0, opacity: 1 }}
            animate={{ x: -36, y: -36, rotate: -35, opacity: 0 }}
            transition={{ duration: 0.6, ease: "easeOut" }}
          >
            <div className="w-20 h-20 rounded-full bg-[#781121] shadow-lg border border-[#A61C32]" />
          </motion.div>
          {/* Shard 2: Top-Right */}
          <motion.div
            className="absolute top-0 right-0 w-10 h-10 overflow-hidden"
            initial={{ x: 0, y: 0, rotate: 0, opacity: 1 }}
            animate={{ x: 36, y: -32, rotate: 30, opacity: 0 }}
            transition={{ duration: 0.6, ease: "easeOut" }}
          >
            <div className="w-20 h-20 rounded-full bg-[#871325] -ml-10 shadow-lg border border-[#A61C32]" />
          </motion.div>
          {/* Shard 3: Middle-Left */}
          <motion.div
            className="absolute top-3 left-0 w-8 h-8 overflow-hidden"
            initial={{ x: 0, y: 0, rotate: 0, opacity: 1 }}
            animate={{ x: -44, y: 4, rotate: -25, opacity: 0 }}
            transition={{ duration: 0.6, ease: "easeOut" }}
          >
            <div className="w-20 h-20 rounded-full bg-[#5E0B19] shadow-lg" />
          </motion.div>
          {/* Shard 4: Middle-Right */}
          <motion.div
            className="absolute top-3 right-0 w-8 h-8 overflow-hidden"
            initial={{ x: 0, y: 0, rotate: 0, opacity: 1 }}
            animate={{ x: 44, y: 6, rotate: 25, opacity: 0 }}
            transition={{ duration: 0.6, ease: "easeOut" }}
          >
            <div className="w-20 h-20 rounded-full bg-[#5E0B19] -ml-12 shadow-lg" />
          </motion.div>
          {/* Shard 5: Bottom-Left */}
          <motion.div
            className="absolute bottom-0 left-0 w-10 h-10 overflow-hidden"
            initial={{ x: 0, y: 0, rotate: 0, opacity: 1 }}
            animate={{ x: -32, y: 36, rotate: -40, opacity: 0 }}
            transition={{ duration: 0.6, ease: "easeOut" }}
          >
            <div className="w-20 h-20 rounded-full bg-[#871325] -mt-10 shadow-lg border border-[#A61C32]" />
          </motion.div>
          {/* Shard 6: Bottom-Right */}
          <motion.div
            className="absolute bottom-0 right-0 w-10 h-10 overflow-hidden"
            initial={{ x: 0, y: 0, rotate: 0, opacity: 1 }}
            animate={{ x: 34, y: 36, rotate: 40, opacity: 0 }}
            transition={{ duration: 0.6, ease: "easeOut" }}
          >
            <div className="w-20 h-20 rounded-full bg-[#781121] -ml-10 -mt-10 shadow-lg border border-[#A61C32]" />
          </motion.div>
        </div>
      ) : (
        <motion.button
          key="seal"
          aria-label="Break the seal to read the letter"
          onClick={onPress}
          whileHover={{ scale: 1.07 }}
          whileTap={{ scale: 0.93 }}
          transition={{ type: "spring", stiffness: 450, damping: 26 }}
          className="relative cursor-pointer group select-none focus:outline-none"
          style={{
            filter:
              "drop-shadow(0 14px 28px rgba(90, 12, 28, 0.45)) drop-shadow(0 4px 10px rgba(0, 0, 0, 0.22))",
          }}
        >
          {/* Ambient Warm Candle Aura */}
          <div className="absolute -inset-3 rounded-full opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none bg-radial from-amber-400/30 via-rose-500/10 to-transparent blur-md" />

          {/* Realistic 3D Wax Seal SVG */}
          <svg
            width="82"
            height="82"
            viewBox="0 0 84 84"
            className="w-[82px] h-[82px] block"
            fill="none"
          >
            <defs>
              {/* Outer wax body radial gradient */}
              <radialGradient id="waxBase" cx="36%" cy="30%" r="68%">
                <stop offset="0%" stopColor="#C22941" />
                <stop offset="35%" stopColor="#96172B" />
                <stop offset="75%" stopColor="#660C1B" />
                <stop offset="100%" stopColor="#400510" />
              </radialGradient>

              {/* Inner stamped well gradient */}
              <radialGradient id="waxDish" cx="42%" cy="36%" r="58%">
                <stop offset="0%" stopColor="#801222" />
                <stop offset="65%" stopColor="#5C0A17" />
                <stop offset="100%" stopColor="#3E040E" />
              </radialGradient>

              {/* Specular gloss highlight */}
              <linearGradient id="waxGloss" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.5" />
                <stop offset="45%" stopColor="#FFFFFF" stopOpacity="0.12" />
                <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
              </linearGradient>

              {/* Rim bevel light */}
              <linearGradient id="rimLight" x1="20%" y1="0%" x2="80%" y2="100%">
                <stop offset="0%" stopColor="#E65870" stopOpacity="0.85" />
                <stop offset="50%" stopColor="#A31C32" stopOpacity="0.3" />
                <stop offset="100%" stopColor="#250308" stopOpacity="0.9" />
              </linearGradient>
            </defs>

            {/* Organic pressed wax rim (realistic melt contours) */}
            <path
              d="M42 4.5 C54 4, 64 8.5, 72 16.5 C80 24.5, 82 35.5, 80 47.5 C78 60.5, 71 71, 59 77 C48 82, 34 81, 23 76 C12 71, 4 61, 3 49 C2 36, 6 24, 14 15 C23 6, 31 5, 42 4.5 Z"
              fill="url(#waxBase)"
            />

            {/* Bevel rim highlight & shadow stroke */}
            <path
              d="M42 5.5 C53.5 5, 63 9.5, 70.5 17.5 C78 25, 80 35.5, 78 47 C76 59, 69.5 69.5, 58 75 C47.5 80, 34.5 79, 24 74 C13.5 69, 6 60, 5 48 C4 36, 8 24.5, 15.5 16 C24 7.5, 32 5.8, 42 5.5 Z"
              fill="none"
              stroke="url(#rimLight)"
              strokeWidth="2.2"
            />

            {/* Inner stamped well / dish (recessed circle) */}
            <circle cx="42" cy="42" r="27" fill="url(#waxDish)" />
            {/* Inner shadow rim (carved depth) */}
            <circle
              cx="42"
              cy="42"
              r="27"
              fill="none"
              stroke="#280309"
              strokeWidth="2.4"
              strokeOpacity="0.9"
            />
            <circle
              cx="42"
              cy="42"
              r="25.5"
              fill="none"
              stroke="#E2546D"
              strokeWidth="0.8"
              strokeOpacity="0.35"
            />

            {/* Specular gloss arc across upper rim */}
            <path
              d="M19 21 C25 14, 34 10, 46 10 C54 10, 62 13, 67 18"
              stroke="url(#waxGloss)"
              strokeWidth="3.2"
              strokeLinecap="round"
              fill="none"
            />

            {/* Debossed Heart Crest: shadow pass */}
            <path
              d="M42 54.5 C42 54.5, 28 45, 28 35.5 C28 30, 32 26.5, 36.5 26.5 C39.5 26.5, 41.5 28.5, 42 30 C42.5 28.5, 44.5 26.5, 47.5 26.5 C52 26.5, 56 30, 56 35.5 C56 45, 42 54.5, 42 54.5 Z"
              fill="none"
              stroke="#200307"
              strokeWidth="2.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {/* Debossed Heart Crest: highlight pass */}
            <path
              d="M42 53.6 C42 53.6, 28.5 44.2, 28.5 35 C28.5 29.8, 32.2 26.6, 36.5 26.6 C39.3 26.6, 41.2 28.3, 41.8 29.8"
              fill="none"
              stroke="#EA6B82"
              strokeWidth="1.3"
              strokeLinecap="round"
              strokeOpacity="0.75"
            />

            {/* Central stamped heart fill */}
            <path
              d="M42 52.5 C42 52.5, 30 44, 30 35.5 C30 31, 33.2 28, 37 28 C39.6 28, 41.3 29.6, 42 31 C42.7 29.6, 44.4 28, 47 28 C50.8 28, 54 31, 54 35.5 C54 44, 42 52.5, 42 52.5 Z"
              fill="#6A0D1B"
              fillOpacity="0.85"
            />

            {/* Decorative flanking laurel dots */}
            <circle cx="23" cy="42" r="1.4" fill="#E2546D" fillOpacity="0.8" />
            <circle cx="61" cy="42" r="1.4" fill="#E2546D" fillOpacity="0.8" />
            <circle cx="42" cy="20.5" r="1.5" fill="#E2546D" fillOpacity="0.85" />

            {/* Gentle pulse ring */}
            <motion.circle
              cx="42"
              cy="42"
              r="38"
              fill="none"
              stroke="rgba(255,255,255,0.18)"
              strokeWidth="1.5"
              animate={{ scale: [1, 1.12, 1], opacity: [0.45, 0, 0.45] }}
              transition={{ duration: 2.8, repeat: Infinity, ease: "easeInOut" }}
            />
          </svg>
        </motion.button>
      )}
    </div>
  );
}

// Envelope Styles
const STYLES: Record<
  string,
  { name: string; bg: string; foldDark: boolean; sealColor: string }
> = {
  classic: {
    name: "Parchment",
    bg: "linear-gradient(160deg,#F8EED8,#EDE0C4)",
    foldDark: false,
    sealColor: "var(--burgundy)",
  },
  velvet: {
    name: "Velvet Rose",
    bg: "linear-gradient(160deg,#FDF0F2,#F5D8DC)",
    foldDark: false,
    sealColor: "#9B2E4B",
  },
  midnight: {
    name: "Midnight",
    bg: "linear-gradient(160deg,#16202E,#0E1520)",
    foldDark: true,
    sealColor: "#4F46E5",
  },
  kraft: {
    name: "Kraft",
    bg: "linear-gradient(160deg,#EDE4D0,#DDD0B8)",
    foldDark: false,
    sealColor: "#6B4F2C",
  },
};

// Heartfelt Occasion Starters
const OCCASIONS = [
  {
    label: "Anniversary",
    icon: "💖",
    prompt:
      "Happy Anniversary, my love. Every moment by your side feels like home. Looking back on where we began and where we are now, I fall more in love with you with each passing day.",
  },
  {
    label: "Birthday",
    icon: "🎂",
    prompt:
      "Happy Birthday to my favorite human in the entire universe! You bring so much light and joy into my days. May this year give you every ounce of happiness you give to others.",
  },
  {
    label: "Missing You",
    icon: "🌙",
    prompt:
      "I was looking up at the night sky and thinking of your smile. Distance might keep us apart for now, but my heart is right where you are. Counting down the moments until I hold you again.",
  },
  {
    label: "Gratitude",
    icon: "✨",
    prompt:
      "I just wanted to take a moment to say thank you for being you. Thank you for your warmth, your patience, and the gentle way you support me even on the hardest days.",
  },
  {
    label: "Just Because",
    icon: "💌",
    prompt:
      "No special occasion or reason, just a random reminder that I love you endlessly. You crossed my mind today and I could not stop smiling.",
  },
  {
    label: "Gentle Apology",
    icon: "🕊️",
    prompt:
      "I am truly sorry. You mean the entire world to me, and our bond is the most precious thing in my life. I want to listen and make this right.",
  },
];

function formatLetterName(raw?: string | null, fallback = "Someone Special"): string {
  const clean = raw?.trim();
  if (!clean) return fallback;
  return clean.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
}

function MiniEnvelopeEmblem({
  isSealed,
  isLocked,
  isMine,
}: {
  isSealed: boolean;
  isLocked: boolean;
  isMine: boolean;
}) {
  return (
    <div
      className="relative w-14 h-10 rounded-xl border shrink-0 overflow-hidden shadow-[0_4px_12px_-4px_rgba(92,56,34,0.2)] flex items-center justify-center"
      style={{
        background: isSealed
          ? "linear-gradient(180deg, #FBF2E3 0%, #EEDDC2 100%)"
          : isMine
          ? "linear-gradient(180deg, #FFF7F9 0%, #FFE8EF 100%)"
          : "linear-gradient(180deg, #FFFDF9 0%, #F7ECDC 100%)",
        borderColor: isSealed ? "#DEC49F" : isMine ? "#F5C2D1" : "#E5D3B8",
      }}
      aria-hidden="true"
    >
      <svg viewBox="0 0 56 40" className="absolute inset-0 w-full h-full" fill="none">
        <path
          d="M 1 1 L 28 22 L 55 1"
          stroke={isMine && !isSealed ? "rgba(232,82,125,0.28)" : "rgba(154,118,82,0.34)"}
          strokeWidth="1.3"
          fill={isSealed ? "rgba(238,221,194,0.65)" : "rgba(255,255,255,0.45)"}
        />
        <path
          d="M 1 39 L 20 21 M 55 39 L 36 21"
          stroke={isMine && !isSealed ? "rgba(232,82,125,0.18)" : "rgba(154,118,82,0.22)"}
          strokeWidth="1.1"
        />
      </svg>

      {isLocked ? (
        <span className="relative z-10 w-5 h-5 rounded-full bg-[#24141E] text-amber-200 flex items-center justify-center shadow-xs">
          <PikaIcon icon={LockCloseDuoStrokeIcon} size={11} />
        </span>
      ) : isSealed ? (
        <span className="relative z-10 w-5 h-5 rounded-full bg-gradient-to-br from-[#D63653] to-[#7D1224] border border-rose-200/50 shadow-sm flex items-center justify-center">
          <svg viewBox="0 0 24 24" className="w-2.5 h-2.5 fill-rose-100">
            <path d="M12 20.6c-.35 0-8.2-5.15-8.2-10.2 0-3.05 2.4-5.2 5.15-5.2 1.65 0 2.7.9 3.05 1.85.35-.95 1.4-1.85 3.05-1.85 2.75 0 5.15 2.15 5.15 5.2 0 5.05-7.85 10.2-8.2 10.2Z" />
          </svg>
        </span>
      ) : (
        <span
          className={`relative z-10 w-4 h-4 rounded-full border shadow-2xs flex items-center justify-center ${
            isMine
              ? "bg-[#E8527D]/15 border-[#E8527D]/30 text-[#E8527D]"
              : "bg-amber-800/10 border-amber-800/20 text-[#8A1C2D]"
          }`}
        >
          <svg viewBox="0 0 24 24" className="w-2 h-2 fill-current">
            <path d="M12 20.6c-.35 0-8.2-5.15-8.2-10.2 0-3.05 2.4-5.2 5.15-5.2 1.65 0 2.7.9 3.05 1.85.35-.95 1.4-1.85 3.05-1.85 2.75 0 5.15 2.15 5.15 5.2 0 5.05-7.85 10.2-8.2 10.2Z" />
          </svg>
        </span>
      )}
    </div>
  );
}

// Main Component
function LoveLetterContent() {
  const { user, profile, pair: authPair, partner, loading } = useAuth();
  const pair = user && authPair?.status === "active" && (authPair.user_a_id === user.id || authPair.user_b_id === user.id) ? authPair : null;
  const { isPlus } = useSubscription();
  const supabase = createClient();

  const [lettersList, setLettersList] = useState<any[]>([]);
  const [activeLetter, setActiveLetter] = useState<any>(null);
  const [fetching, setFetching] = useState(true);
  const [inboxLoaded, setInboxLoaded] = useState(false);
  const [isPaywallOpen, setIsPaywallOpen] = useState(false);
  const [pageError, setPageError] = useState<string | null>(null);
  const [draftReady, setDraftReady] = useState(false);
  const [legacyDraftAvailable, setLegacyDraftAvailable] = useState(false);
  const sendLock = useRef(false);
  const requestId = useRef<string | null>(null);
  const requestPayload = useRef<string | null>(null);
  const sessionAlive = useRef(true);
  useEffect(() => { sessionAlive.current = true; return () => { sessionAlive.current = false; }; }, []);
  const draftRevision = useRef(0);
  const readRun = useRef(0);
  const openRun = useRef(0);
  const fetchController = useRef<AbortController | null>(null);
  const draftKey = user && pair ? `pairfect-letter-draft-${user.id}-${pair.id}` : null;

  const [inboxFilter, setInboxFilter] = useState<"all" | "received" | "sent">("all");

  // Compose state
  const [isWriting, setIsWriting] = useState(false);
  const [step, setStep] = useState(1);
  const [blocks, setBlocks] = useState<any[]>([{ type: "text", value: "" }]);
  const [style, setStyle] = useState("classic");
  const [toName, setToName] = useState("");
  const [fromName, setFromName] = useState("");
  const [sending, setSending] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [searchQ, setSearchQ] = useState("");
  const [stickers, setStickers] = useState<any[]>([]);
  const [searching, setSearching] = useState(false);
  const [stickerError, setStickerError] = useState<string | null>(null);
  const stickerController = useRef<AbortController | null>(null);
  const [scheduleUnseal, setScheduleUnseal] = useState(false);
  const [unsealDate, setUnsealDate] = useState<string>("");
  const [scheduleBounds] = useState(() => ({
    min: format(new Date(Date.now() + 86400000), "yyyy-MM-dd"),
    max: format(new Date(Date.now() + 10 * 365 * 86400000), "yyyy-MM-dd"),
  }));

  // Read state
  const [readPhase, setReadPhase] = useState<
    "sealed" | "shattering" | "unsealing" | "open"
  >("sealed");
  const [revealCount, setRevealCount] = useState(0);
  const [typewriter, setTypewriter] = useState(false);
  const [typeSound, setTypeSound] = useState(false);
  const [candle, setCandle] = useState(false);

  // Nav management
  useEffect(() => {
    if (isWriting || activeLetter)
      window.dispatchEvent(new CustomEvent("navigation-hide"));
    else window.dispatchEvent(new CustomEvent("navigation-show"));
    return () => { window.dispatchEvent(new CustomEvent("navigation-show")); };
  }, [isWriting, activeLetter]);
  useEffect(() => () => { readRun.current += 1; }, [activeLetter?.id]);

  // URL query params: unlisted link decoding & writing mode
  useEffect(() => {
    if (loading) return;
    const readAddress = () => {
    const params = new URLSearchParams(window.location.search);
    const writeParam = params.get("write");
    if (writeParam === "true") {
      setIsWriting(true);
    }

    const fragment = new URLSearchParams(window.location.hash.slice(1));
    const shareData = fragment.get("share") || params.get("share");
    if (shareData) {
      try {
        if (shareData.length > 150000) throw new Error("This shared letter is too large.");
        const decoded = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(shareData), character => character.charCodeAt(0))));
        if (!decoded || typeof decoded !== "object" || Array.isArray(decoded)) throw new Error("This shared letter has an invalid format.");
        const content = normalizeLetterBlocks(decoded.blocks || decoded.content);
        if (!content.length) throw new Error("This shared letter is empty.");
        readRun.current += 1;
        setActiveLetter({
          id: "shared-letter", recipient_name: String(decoded.toName || decoded.recipient_name || "My Love").slice(0, 100),
          sender_name: String(decoded.fromName || decoded.sender_name || "Always Yours").slice(0, 100), content,
          envelope_style: Object.hasOwn(STYLES, decoded.style || decoded.envelope_style) ? decoded.style || decoded.envelope_style : "classic",
          sent_at: Number.isFinite(Date.parse(decoded.sent_at)) ? decoded.sent_at : new Date().toISOString(), is_opened: false, isShared: true,
        });
        setIsWriting(false);
        setReadPhase("sealed"); setRevealCount(0);
      } catch (error) { setPageError(error instanceof Error ? error.message : "This shared letter could not be read."); }
      // Remove letter text from the address after decoding legacy query links as well.
      params.delete("share");
      window.history.replaceState(window.history.state, "", window.location.pathname + (params.size ? `?${params}` : ""));
    }
    };
    readAddress();
    window.addEventListener("hashchange", readAddress);
    window.addEventListener("popstate", readAddress);
    return () => { window.removeEventListener("hashchange", readAddress); window.removeEventListener("popstate", readAddress); };
  }, [loading]);

  const fetchLetters = useCallback(async () => {
    if (!pair) return;
    fetchController.current?.abort();
    const controller = new AbortController(); fetchController.current = controller;
    try {
      const response = await fetch(`/api/love-letters?pairId=${pair.id}`, { cache: "no-store", signal: controller.signal });
      const data = await response.json();
      if (!response.ok || !Array.isArray(data)) throw new Error(data.error || "Could not load your letters.");
      if (!controller.signal.aborted) { setLettersList(data); setInboxLoaded(true); }
    } catch (error) {
      if (!controller.signal.aborted) setPageError(error instanceof Error ? error.message : "Could not load your letters.");
    } finally { if (!controller.signal.aborted) setFetching(false); }
  }, [pair]);

  useEffect(() => {
    if (loading || !pair) return;
    const initial = window.setTimeout(() => { void fetchLetters(); }, 0);
    const refresh = () => { if (document.visibilityState === "visible") void fetchLetters(); };
    const timer = window.setInterval(refresh, 15000);
    const channel = supabase.channel(`letters-${pair.id}`).on("postgres_changes", {
      event: "*", schema: "public", table: "love_letters", filter: `pair_id=eq.${pair.id}`,
    }, refresh).subscribe();
    window.addEventListener("focus", refresh);
    return () => {
      fetchController.current?.abort(); window.clearTimeout(initial); window.clearInterval(timer);
      window.removeEventListener("focus", refresh); void supabase.removeChannel(channel);
    };
  }, [loading, pair, fetchLetters, supabase]);

  // Auto-fill names with clean Title Case
  useEffect(() => {
    if (partner?.display_name && !toName) {
      setToName(formatLetterName(partner.display_name, ""));
    }
    const selfDisplay =
      profile?.display_name ||
      user?.user_metadata?.display_name ||
      user?.user_metadata?.full_name ||
      user?.user_metadata?.name;
    if (selfDisplay && !fromName) {
      setFromName(formatLetterName(selfDisplay, ""));
    }
  }, [user, profile, partner, toName, fromName]);

  // Drafts belong to this account and pair. Browser storage contains ciphertext only.
  useEffect(() => {
    let cancelled = false;
    const restore = async () => {
      try {
        if (!draftKey || !pair) return;
        const saved = localStorage.getItem(draftKey);
        if (!saved) { setLegacyDraftAvailable(Boolean(localStorage.getItem(`pairfect-letter-draft-${pair.id}`))); return; }
        const key = await getPairKey(pair.id);
        if (!key) throw new Error("Restore your vault key in Settings to recover the draft on this device.");
        const draft = JSON.parse(await decryptText(saved, key));
        if (cancelled) return;
        setBlocks(normalizeLetterBlocks(draft.blocks));
        setStyle(Object.hasOwn(STYLES, draft.style) ? draft.style : "classic");
        setToName(String(draft.toName || "").slice(0, 100)); setFromName(String(draft.fromName || "").slice(0, 100));
        setScheduleUnseal(Boolean(draft.scheduleUnseal)); setUnsealDate(String(draft.unsealDate || ""));
        requestId.current = typeof draft.requestId === "string" ? draft.requestId : null;
        requestPayload.current = typeof draft.requestPayload === "string" ? draft.requestPayload : null;
      } catch (error) { if (!cancelled) setPageError(error instanceof Error ? error.message : "Could not restore this draft."); }
      finally { if (!cancelled) setDraftReady(true); }
    };
    void restore();
    return () => { cancelled = true; };
  }, [draftKey, pair]);

  useEffect(() => {
    if (!draftKey || !pair || !isWriting || !draftReady || sending) return;
    const revision = ++draftRevision.current;
    const timer = window.setTimeout(async () => {
      try {
        const key = await getPairKey(pair.id);
        if (!key) throw new Error("Your draft is kept on this screen. Restore your vault key to save it on this device.");
        const encrypted = await encryptText(JSON.stringify({ blocks, style, toName, fromName, scheduleUnseal, unsealDate, requestId: requestId.current, requestPayload: requestPayload.current }), key);
        if (revision === draftRevision.current) localStorage.setItem(draftKey, encrypted);
      } catch (error) { if (revision === draftRevision.current) setPageError(error instanceof Error ? error.message : "Your browser could not save this draft."); }
    }, 400);
    return () => { window.clearTimeout(timer); draftRevision.current += 1; };
  }, [blocks, style, toName, fromName, scheduleUnseal, unsealDate, draftKey, pair, isWriting, draftReady, sending]);

  const restoreOlderDraft = async () => {
    if (!pair || !draftKey) return;
    try {
      const saved = localStorage.getItem(`pairfect-letter-draft-${pair.id}`);
      if (!saved) throw new Error("The older draft is no longer available.");
      const draft = JSON.parse(saved);
      const content = normalizeLetterBlocks(draft.blocks);
      const recovered = { blocks: content, style: Object.hasOwn(STYLES, draft.style) ? draft.style : "classic", toName: String(draft.toName || "").slice(0, 100), fromName: String(draft.fromName || "").slice(0, 100) };
      const key = await getPairKey(pair.id);
      if (!key) throw new Error("Restore your vault key in Settings before recovering this draft.");
      const encrypted = await encryptText(JSON.stringify(recovered), key);
      if (!sessionAlive.current) return;
      localStorage.setItem(draftKey, encrypted);
      setBlocks(content.length ? content : [{ type: "text", value: "" }]); setStyle(recovered.style);
      setToName(recovered.toName); setFromName(recovered.fromName);
      setLegacyDraftAvailable(false); setIsWriting(true); setStep(1);
      // The encrypted account-specific copy is saved before removing the old plaintext copy.
      try { localStorage.removeItem(`pairfect-letter-draft-${pair.id}`); } catch { /* Recovery is already saved. */ }
    } catch (error) { setPageError(error instanceof Error ? error.message : "Could not recover the older draft."); }
  };

  const searchStickers = useCallback(async (q: string) => {
    stickerController.current?.abort();
    const controller = new AbortController(); stickerController.current = controller;
    setSearching(true);
    setStickerError(null);
    try {
      const r = await fetch(
        `/api/giphy/search?q=${encodeURIComponent(
          q.trim() ? `cat ${q}` : "cat happy"
        )}`, { signal: controller.signal }
      );
      const d = await r.json();
      if (!r.ok || !Array.isArray(d.data)) throw new Error("Could not load stickers. Try another search.");
      if (!controller.signal.aborted) setStickers(d.data);
    } catch (error) {
      if (!controller.signal.aborted) setStickerError(error instanceof Error ? error.message : "Could not load stickers.");
    } finally {
      if (!controller.signal.aborted) setSearching(false);
    }
  }, []);

  useEffect(() => {
    if (!galleryOpen) return;
    const timer = window.setTimeout(() => { void searchStickers(searchQ); }, 200);
    return () => { window.clearTimeout(timer); stickerController.current?.abort(); };
  }, [galleryOpen, searchQ, searchStickers]);

  // Apply occasion starter prompt
  const handleApplyOccasion = (promptText: string) => {
    if (blocks.length === 1 && blocks[0].type === "text" && !blocks[0].value.trim()) {
      setBlocks([{ type: "text", value: promptText }]);
    } else {
      setBlocks([...blocks, { type: "text", value: promptText }]);
    }
  };

  // Generate unlisted base64 shareable link
  const getShareUrl = () => {
    const clean = normalizeLetterBlocks(blocks);
    if (!clean.length) throw new Error("Write something before sharing your letter.");
    const payload = {
      toName: toName.trim() || "My Love",
      fromName: fromName.trim() || "Always Yours",
      blocks: clean,
      style,
      sent_at: new Date().toISOString(),
    };
    const b64 = btoa(unescape(encodeURIComponent(JSON.stringify(payload))));
    const origin =
      typeof window !== "undefined"
        ? window.location.origin
        : "https://www.pairfect.site";
    return `${origin}/love-letter#share=${encodeURIComponent(b64)}`;
  };

  const handleCopyShareLink = async () => {
    try {
      const url = getShareUrl();
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 3000);
    } catch (error) {
      setPageError(error instanceof Error ? error.message : "Could not copy the letter link. Check clipboard permission and try again.");
    }
  };

  // Download Keepsake PNG card
  const handleExportPNG = async () => {
    setIsExporting(true);
    try {
      if (activeLetter) {
        await exportLetterToPNG({
          recipientName: activeLetter.recipient_name,
          senderName: activeLetter.sender_name,
          content: Array.isArray(activeLetter.content)
            ? activeLetter.content
            : [{ type: "text", value: String(activeLetter.content || "") }],
          envelopeStyle: activeLetter.envelope_style,
          dateStr: activeLetter.sent_at
            ? format(parseISO(activeLetter.sent_at), "MMMM d, yyyy")
            : undefined,
        });
      } else {
        const clean = blocks.filter((b) => b.type === "cat" || b.value.trim());
        await exportLetterToPNG({
          recipientName: toName.trim() || "My Love",
          senderName: fromName.trim() || "Always Yours",
          content: clean.length > 0 ? clean : [{ type: "text", value: "" }],
          envelopeStyle: style,
        });
      }
    } catch (e: any) {
      console.error("Export error:", e);
      setPageError(e instanceof Error ? e.message : "Could not export the letter image.");
    } finally {
      setIsExporting(false);
    }
  };

  const handleSend = async () => {
    if (!pair || !user || sendLock.current) return;
    let clean;
    try { clean = normalizeLetterBlocks(blocks); } catch (error) { setPageError(error instanceof Error ? error.message : "Check your letter."); return; }
    if (!clean.length || !toName.trim()) return;
    const openingDate = new Date(`${unsealDate}T00:00:00`);
    const payload = JSON.stringify({ blocks: clean, style, toName, fromName, scheduleUnseal, unsealDate });
    const retrying = requestId.current && requestPayload.current === payload;
    if (scheduleUnseal && (!unsealDate || !Number.isFinite(openingDate.getTime()) ||
      (openingDate.getTime() <= Date.now() && !retrying))) {
      setPageError("Choose a future opening date before sending.");
      return;
    }
    sendLock.current = true;
    if (!retrying) requestId.current = null;
    requestPayload.current = payload;
    requestId.current ||= crypto.randomUUID();
    draftRevision.current += 1;
    setPageError(null);
    setSending(true);
    try {
      const vaultKey = await getPairKey(pair.id);
      if (!vaultKey) throw new Error("Your private key is unavailable on this device. Restore your vault key before sending.");
      const encryptedContent = `enc:v1:${await encryptText(JSON.stringify(clean), vaultKey)}`;
      // Save the retry ID with the draft before sending, including when a response is lost.
      if (draftKey) {
        try { localStorage.setItem(draftKey, await encryptText(JSON.stringify({ blocks: clean, style, toName, fromName, scheduleUnseal, unsealDate, requestId: requestId.current, requestPayload: requestPayload.current }), vaultKey)); }
        catch { /* Sending can still succeed when browser storage is unavailable. */ }
      }
      if (!sessionAlive.current) return;
      const r = await fetch("/api/love-letters", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          pairId: pair.id,
          requestId: requestId.current,
          expectedSenderId: user.id,
          recipientName: toName.trim(),
          senderName: fromName.trim() || "Me",
          content: encryptedContent,
          envelopeStyle: style,
          unseal_at:
            scheduleUnseal && unsealDate
              ? openingDate.toISOString()
              : null,
        }),
      });
      const d = await r.json();
      if (!sessionAlive.current) return;
      if (!r.ok || !d.success || !d.letter?.id) throw new Error(d.error || "This letter was not saved. Try sending again.");

      // A notification failure must not turn a saved letter into a failed send.
      const partnerId = pair.user_a_id === user.id ? pair.user_b_id : pair.user_a_id;
      void Promise.allSettled([
        ...(partnerId ? [Promise.resolve().then(() => supabase.from("notifications").insert({
          pair_id: pair.id, recipient_id: partnerId, sender_id: user.id, type: "letter_sent",
          title: `${fromName.trim() || "Your partner"} sent you a love letter`,
          body: scheduleUnseal ? "A letter is sealed for a future date." : "A letter is ready for you to open.",
        }))] : []),
        Promise.resolve().then(() => supabase.rpc("record_pair_activity", { p_pair_id: pair.id })),
      ]);
      setBlocks([{ type: "text", value: "" }]);
      setToName("");
      setFromName("");
      setStyle("classic");
      setScheduleUnseal(false);
      setUnsealDate("");
      setIsWriting(false);
      setStep(1);
      fetchLetters();
      requestId.current = null; requestPayload.current = null;
      try { if (draftKey) localStorage.removeItem(draftKey); } catch { /* The letter is already saved. */ }
    } catch (error) {
      setPageError(error instanceof Error ? error.message : "Could not send this letter. Your draft is ready to retry.");
    } finally {
      sendLock.current = false;
      setSending(false);
    }
  };

  const handleUnseal = useCallback(async (letter: any) => {
    const run = ++openRun.current;
    if (letter.locked) { setPageError("This letter is sealed until its opening date."); return; }
    if (letter.content_error) { setPageError(letter.content_error); return; }
    let readableLetter = letter;
    if (typeof letter.content === "string" && letter.content.startsWith("enc:v1:")) {
      try {
        if (!pair?.id) throw new Error("This letter needs its paired vault key.");
        const key = await getPairKey(pair.id);
        if (!key) throw new Error("Your private key is unavailable on this device. Restore your vault key to read this letter.");
        const plaintext = await decryptText(letter.content.slice("enc:v1:".length), key);
        readableLetter = { ...letter, content: normalizeLetterBlocks(JSON.parse(plaintext)) };
      } catch (error) {
        if (sessionAlive.current && run === openRun.current) setPageError(error instanceof Error ? error.message : "Could not decrypt this letter.");
        return;
      }
    }
    try { readableLetter = { ...readableLetter, content: normalizeLetterBlocks(readableLetter.content) }; }
    catch (error) { setPageError(error instanceof Error ? error.message : "Could not read this letter."); return; }
    if (!sessionAlive.current || run !== openRun.current) return;
    setActiveLetter(readableLetter);
    if (readableLetter.is_opened) {
      setReadPhase("open");
      setRevealCount((readableLetter.content?.length || 0) + 1);
      return;
    }
    setReadPhase("sealed");
    setRevealCount(0);
  }, [pair]);

  // Consume a deep link once, so background inbox refreshes cannot reopen a closed letter.
  useEffect(() => {
    if (!lettersList.length || activeLetter) return;
    const params = new URLSearchParams(window.location.search);
    const found = lettersList.find(letter => letter.id === params.get("id"));
    if (!found) return;
    const timer = window.setTimeout(() => {
      params.delete("id");
      window.history.replaceState(window.history.state, "", window.location.pathname + (params.size ? `?${params}` : "") + window.location.hash);
      void handleUnseal(found);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [lettersList, activeLetter, handleUnseal]);

  const breakSeal = async () => {
    if (!activeLetter || readPhase !== "sealed") return;
    const run = ++readRun.current;
    setReadPhase("shattering");
    await new Promise((r) => setTimeout(r, 650));
    if (run !== readRun.current) return;
    setReadPhase("unsealing");
    await new Promise((r) => setTimeout(r, 1100));
    if (run !== readRun.current) return;
    setReadPhase("open");
    // Mark as opened in Supabase only if it is a paired DB letter
    if (
      !activeLetter.isShared &&
      user?.id &&
      user.id !== activeLetter.sender_id
    ) {
      void (async () => { try {
        const response = await fetch("/api/love-letters", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ pairId: pair?.id, id: activeLetter.id }) });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Could not save the opening receipt.");
        if (sessionAlive.current) setLettersList(previous => previous.map(letter => letter.id === activeLetter.id ? { ...letter, ...result.letter } : letter));
      } catch (error) { if (sessionAlive.current) setPageError(error instanceof Error ? error.message : "Could not save the opening receipt."); } })();

    }
    // Reveal content independently of receipt delivery.
    const count = activeLetter.content?.length || 0;
    for (let i = 0; i <= count; i++) {
      await new Promise((r) => setTimeout(r, 500));
      if (run !== readRun.current) return;
      setRevealCount(i + 1);
    }
  };

  const errorNotice = pageError ? <div role="alert" className="fixed bottom-4 left-4 right-4 z-[100] max-w-xl mx-auto rounded-xl border border-rose-300 bg-white p-4 text-sm text-rose-900 shadow-lg">
    {pageError} <button type="button" className="ml-2 underline" onClick={() => { setPageError(null); if (!isWriting && !activeLetter) void fetchLetters(); }}>{isWriting || activeLetter ? "Dismiss" : "Try again"}</button>
  </div> : null;
  const olderDraftNotice = legacyDraftAvailable && !blocks.some(block => block.type === "cat" || block.value?.trim()) ? <aside className="max-w-lg mx-auto my-4 rounded-xl border border-[var(--border-warm)] bg-white/80 p-4 text-xs text-[var(--ink-mid)]">
    <p>This device has a draft from an older version. It has no account label, so restore it only if it belongs to you.</p>
    <button type="button" onClick={restoreOlderDraft} className="mt-2 underline font-medium">Restore older draft</button>
  </aside> : null;
  if (loading || (pair && (fetching || !draftReady))) {
    return (
      <div className="min-h-screen bg-[var(--bg)] flex items-center justify-center sanctuary-page-pane">
        {errorNotice}
        <Navigation />
        <Loader2 className="w-5 h-5 text-[var(--seal-red)] animate-spin" />
      </div>
    );
  }

  // COMPOSE: Heirloom 3-step writing desk (Write -> Envelope -> Seal & Deliver)
  if (isWriting) {
    const cfg = STYLES[style] || STYLES.classic;
    const styleSubtitles: Record<string, string> = {
      classic: "Warm ivory cotton",
      velvet: "Soft petal linen",
      midnight: "Deep evening navy",
      kraft: "Artisan kraft paper",
    };

    const stepItems = [
      { n: 1, label: "Write" },
      { n: 2, label: "Envelope" },
      { n: 3, label: "Seal" },
    ];

    return (
      <div
        className="min-h-screen relative"
        style={{ background: "var(--bg)" }}
      >
        <main className="max-w-xl mx-auto px-5 sm:px-8 py-10 pb-28">
          {/* Clean Top Bar + 3-Step Indicator (Zero monospace clutter) */}
          <div className="flex items-center justify-between gap-4 mb-8">
            <motion.button
              type="button"
              whileTap={{ x: -2 }}
              onClick={() => {
                setIsWriting(false);
                setStep(1);
              }}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#573846] hover:text-[#24141E] cursor-pointer transition-colors"
            >
              <PikaIcon icon={ArrowLeftDuoStrokeIcon} size={15} />
              <span>Cancel</span>
            </motion.button>

            <div className="flex items-center gap-1.5">
              {stepItems.map((item) => {
                const isCurrent = step === item.n;
                const isDone = step > item.n;
                return (
                  <button
                    key={item.n}
                    type="button"
                    disabled={item.n > step && blocks.every((b) => b.type === "text" && !b.value.trim())}
                    onClick={() => setStep(item.n)}
                    className={`px-3 py-1 rounded-full text-xs font-semibold transition-colors cursor-pointer disabled:cursor-default ${
                      isCurrent
                        ? "bg-[#E8527D] text-white shadow-2xs"
                        : isDone
                        ? "bg-[#FFE4EC] text-[#C93563]"
                        : "text-[#8C6878]"
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>

          <AnimatePresence mode="wait">
            {/* STEP 1: Seamless Cotton Stationery Composer */}
            {step === 1 && (
              <motion.div
                key="step1"
                initial={{ opacity: 0, x: 16 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -16 }}
                transition={{ duration: 0.28, ease: [0.23, 1, 0.32, 1] }}
                className="space-y-6"
              >
                <div className="space-y-1">
                  <h1 className="font-heading font-bold text-3xl tracking-[-0.03em] text-[#24141E]">
                    Write your letter
                  </h1>
                  <p className="text-sm text-[#573846]">
                    Pour your heart onto cotton paper, or start with a gentle prompt.
                  </p>
                </div>

                {/* Clean Emoji-Free Occasion Starters */}
                <div className="flex flex-wrap gap-2">
                  {OCCASIONS.map((occ) => (
                    <button
                      key={occ.label}
                      type="button"
                      onClick={() => handleApplyOccasion(occ.prompt)}
                      className="px-3.5 py-1.5 rounded-full text-xs font-semibold border border-[#F2C9D6] bg-white hover:border-[#E8527D] hover:text-[#E8527D] text-[#4A2E3B] cursor-pointer transition-all shadow-2xs"
                    >
                      {occ.label}
                    </button>
                  ))}
                </div>

                {/* Seamless Cotton Paper Sheet (No boxed white textarea or browser resize handle) */}
                <div
                  className="relative rounded-[28px] overflow-hidden border border-[#E6D3B8] shadow-[0_16px_44px_-16px_rgba(92,56,34,0.18)]"
                  style={{
                    background: "linear-gradient(180deg, #FFFDF9 0%, #FAF3E6 100%)",
                  }}
                >
                  <div
                    className="absolute top-3.5 right-8 w-14 h-4 rounded-[2px] pointer-events-none"
                    style={{
                      background: "rgba(232, 82, 125, 0.14)",
                      transform: "rotate(-2deg)",
                    }}
                  />
                  <Sprig className="absolute bottom-3 right-3 w-10 h-16 opacity-35 pointer-events-none" />

                  <div className="px-7 sm:px-9 pt-9 pb-6 space-y-4">
                    <div className="flex items-center justify-between text-xs font-medium text-[#8C6D56] border-b border-[#E8D8C2] pb-3">
                      <span>Dearest {formatLetterName(toName || partner?.display_name, "My Love")},</span>
                      <span className="tabular-nums">{format(new Date(), "MMMM d, yyyy")}</span>
                    </div>

                    <div className="space-y-4">
                      {blocks.map((block, idx) => (
                        <div key={idx} className="relative group">
                          {(blocks.length > 1 || block.type === "cat") && (
                            <button
                              type="button"
                              aria-label="Remove block"
                              onClick={() => setBlocks(current => {
                                const remaining = current.filter((_, index) => index !== idx);
                                return remaining.length ? remaining : [{ type: "text", value: "" }];
                              })}
                              className="absolute right-0 top-0 bg-white rounded-full p-2 text-[#8C6D56] hover:text-rose-600 cursor-pointer z-10"
                            >
                              <PikaIcon icon={MultipleCrossCancelDuoStrokeIcon} size={14} />
                            </button>
                          )}
                          {block.type === "text" ? (
                            <textarea
                              value={block.value}
                              onChange={(e) => {
                                const u = [...blocks];
                                u[idx].value = e.target.value;
                                setBlocks(u);
                              }}
                              placeholder={
                                idx === 0
                                  ? "Write what you've been wanting to tell them..."
                                  : "Add another paragraph..."
                              }
                              rows={6}
                              className={`w-full bg-transparent border-0 p-0 resize-none font-sans text-[16px] leading-[1.85] text-[#2A1D17] placeholder:text-[#9A7E68]/75 focus:outline-none ${blocks.length > 1 ? "pr-9" : ""}`}
                            />
                          ) : (
                            <div className="rounded-2xl overflow-hidden border border-[#E5D5BC] max-w-xs p-2 bg-white/75">
                              {block.giphy_id ? <GiphyRenderer key={block.giphy_id} giphyId={block.giphy_id} /> : <img src={block.media_url} alt="Letter sticker" className="max-h-44 object-contain" />}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>

                    <div className="flex items-center gap-4 pt-3 border-t border-[#E8D8C2]">
                      <button
                        type="button"
                        onClick={() =>
                          setBlocks([...blocks, { type: "text", value: "" }])
                        }
                        className="text-xs font-semibold text-[#7C5A46] hover:text-[#24141E] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                      >
                        <PikaIcon icon={PlusDuoStrokeIcon} size={14} />
                        <span>Add paragraph</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setGalleryOpen(true)}
                        className="text-xs font-semibold text-[#7C5A46] hover:text-[#E8527D] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                      >
                        <PikaIcon icon={SparkleAi01DuoStrokeIcon} size={14} />
                        <span>Add sticker</span>
                      </button>
                    </div>
                  </div>
                </div>

                <div className="flex justify-end pt-1">
                  <motion.button
                    type="button"
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.97 }}
                    onClick={() => setStep(2)}
                    disabled={blocks.every(
                      (b) => b.type === "text" && !b.value.trim()
                    )}
                    className="px-7 py-3 rounded-full bg-gradient-to-b from-[#EC5884] to-[#D43B68] text-white text-sm font-semibold tracking-tight shadow-[0_10px_24px_-8px_rgba(212,59,104,0.48)] inline-flex items-center gap-2 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <span>Choose envelope</span>
                    <PikaIcon icon={ArrowRightDuoStrokeIcon} size={15} />
                  </motion.button>
                </div>
              </motion.div>
            )}

            {/* STEP 2: Tactile Folded Envelope & Wax Seal Picker */}
            {step === 2 && (
              <motion.div
                key="step2"
                initial={{ opacity: 0, x: 16 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -16 }}
                transition={{ duration: 0.28, ease: [0.23, 1, 0.32, 1] }}
                className="space-y-6"
              >
                <div className="space-y-1">
                  <h1 className="font-heading font-bold text-3xl tracking-[-0.03em] text-[#24141E]">
                    Pick an envelope
                  </h1>
                  <p className="text-sm text-[#573846]">
                    Choose the paper finish and wax seal for your letter.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {Object.entries(STYLES).map(([key, itemCfg]) => {
                    const sel = style === key;
                    const foldStroke = itemCfg.foldDark
                      ? "rgba(255,255,255,0.16)"
                      : "rgba(138,106,74,0.28)";
                    const flapFill = itemCfg.foldDark
                      ? "rgba(255,255,255,0.06)"
                      : "rgba(255,255,255,0.34)";
                    return (
                      <motion.button
                        key={key}
                        type="button"
                        onClick={() => setStyle(key)}
                        whileHover={{ y: -3 }}
                        whileTap={{ scale: 0.98 }}
                        className={`relative rounded-[22px] p-4 text-left cursor-pointer transition-all border bg-white ${
                          sel
                            ? "border-[#E8527D] ring-2 ring-[#E8527D]/20 shadow-[0_14px_28px_-10px_rgba(232,82,125,0.26)]"
                            : "border-[#F5CAD6] hover:border-[#E8527D]/50 shadow-2xs"
                        }`}
                      >
                        {/* Real miniature folded envelope preview */}
                        <div
                          className="relative w-full aspect-[1.65/1] rounded-2xl overflow-hidden border shadow-inner mb-3 flex items-center justify-center"
                          style={{
                            background: itemCfg.bg,
                            borderColor: itemCfg.foldDark
                              ? "rgba(255,255,255,0.12)"
                              : "rgba(160,130,90,0.28)",
                          }}
                        >
                          <svg
                            viewBox="0 0 240 144"
                            className="absolute inset-0 w-full h-full pointer-events-none"
                            preserveAspectRatio="none"
                            fill="none"
                          >
                            <path
                              d="M 0 0 L 120 76 L 240 0 Z"
                              fill={flapFill}
                              stroke={foldStroke}
                              strokeWidth="1.5"
                            />
                            <path
                              d="M 0 144 L 86 72 M 240 144 L 154 72"
                              stroke={foldStroke}
                              strokeWidth="1.2"
                            />
                          </svg>

                          {/* Miniature 3D crimson wax seal */}
                          <div className="relative z-10 w-8 h-8 rounded-full bg-gradient-to-br from-[#D63653] via-[#A61C34] to-[#5E0B19] border border-rose-200/40 shadow-[0_6px_12px_rgba(74,7,19,0.4)] flex items-center justify-center mt-1">
                            <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 fill-rose-100/95">
                              <path d="M12 20.6c-.35 0-8.2-5.15-8.2-10.2 0-3.05 2.4-5.2 5.15-5.2 1.65 0 2.7.9 3.05 1.85.35-.95 1.4-1.85 3.05-1.85 2.75 0 5.15 2.15 5.15 5.2 0 5.05-7.85 10.2-8.2 10.2Z" />
                            </svg>
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2 px-0.5">
                          <div>
                            <p className="font-heading font-bold text-sm text-[#24141E]">
                              {itemCfg.name}
                            </p>
                            <p className="text-xs text-[#6E495B]">
                              {styleSubtitles[key] || "Fine stationery"}
                            </p>
                          </div>
                          {sel && (
                            <PikaIcon
                              icon={CheckTickCircleDuoStrokeIcon}
                              size={18}
                              className="text-[#E8527D] shrink-0"
                            />
                          )}
                        </div>
                      </motion.button>
                    );
                  })}
                </div>

                <div className="flex items-center justify-between pt-2">
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="px-5 py-2.5 rounded-full bg-white border border-[#F5CAD6] text-xs font-semibold text-[#573846] hover:text-[#24141E] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <PikaIcon icon={ArrowLeftDuoStrokeIcon} size={14} />
                    <span>Back</span>
                  </button>
                  <motion.button
                    type="button"
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.97 }}
                    onClick={() => setStep(3)}
                    className="px-7 py-3 rounded-full bg-gradient-to-b from-[#EC5884] to-[#D43B68] text-white text-sm font-semibold tracking-tight shadow-[0_10px_24px_-8px_rgba(212,59,104,0.48)] inline-flex items-center gap-2 cursor-pointer"
                  >
                    <span>Seal &amp; address</span>
                    <PikaIcon icon={ArrowRightDuoStrokeIcon} size={15} />
                  </motion.button>
                </div>
              </motion.div>
            )}

            {/* STEP 3: Live Sealed Envelope Preview + Address & Deliver */}
            {step === 3 && (
              <motion.div
                key="step3"
                initial={{ opacity: 0, x: 16 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -16 }}
                transition={{ duration: 0.28, ease: [0.23, 1, 0.32, 1] }}
                className="space-y-5"
              >
                <div className="space-y-1">
                  <h1 className="font-heading font-bold text-3xl tracking-[-0.03em] text-[#24141E]">
                    Seal &amp; deliver
                  </h1>
                  <p className="text-sm text-[#573846]">
                    Confirm the names on your envelope and send it straight to their inbox.
                  </p>
                </div>

                {/* Live Mini Sealed Envelope Preview */}
                <div
                  className="relative rounded-[24px] p-5 border overflow-hidden shadow-[0_14px_34px_-14px_rgba(74,48,28,0.22)] flex items-center justify-between gap-4"
                  style={{
                    background: cfg.bg,
                    borderColor: cfg.foldDark
                      ? "rgba(255,255,255,0.14)"
                      : "rgba(176,144,104,0.34)",
                  }}
                >
                  <div className="space-y-0.5 min-w-0">
                    <p
                      className="text-xs font-medium"
                      style={{
                        color: cfg.foldDark ? "rgba(255,255,255,0.65)" : "#7C5A46",
                      }}
                    >
                      {cfg.name} envelope
                    </p>
                    <p
                      className="font-heading font-bold text-lg truncate"
                      style={{ color: cfg.foldDark ? "#FFFFFF" : "#2A1D17" }}
                    >
                      For {formatLetterName(toName, "My Love")}
                    </p>
                    <p
                      className="text-xs font-medium truncate"
                      style={{
                        color: cfg.foldDark ? "rgba(255,255,255,0.72)" : "#6E5240",
                      }}
                    >
                      From {formatLetterName(fromName, "Always Yours")}
                    </p>
                  </div>
                  <div className="w-11 h-11 rounded-full bg-gradient-to-br from-[#D63653] via-[#A61C34] to-[#5E0B19] border border-rose-200/40 shadow-[0_8px_18px_rgba(74,7,19,0.42)] flex items-center justify-center shrink-0">
                    <svg viewBox="0 0 24 24" className="w-5 h-5 fill-rose-100">
                      <path d="M12 20.6c-.35 0-8.2-5.15-8.2-10.2 0-3.05 2.4-5.2 5.15-5.2 1.65 0 2.7.9 3.05 1.85.35-.95 1.4-1.85 3.05-1.85 2.75 0 5.15 2.15 5.15 5.2 0 5.05-7.85 10.2-8.2 10.2Z" />
                    </svg>
                  </div>
                </div>

                {/* Address Form + Clean Time-Capsule Toggle */}
                <div className="bg-white border border-[#F5CAD6] rounded-[26px] p-6 space-y-4 shadow-2xs">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {[
                      {
                        label: "To",
                        val: toName,
                        set: setToName,
                        placeholder: "My Love",
                      },
                      {
                        label: "From",
                        val: fromName,
                        set: setFromName,
                        placeholder: "Your name",
                      },
                    ].map((f) => (
                      <div key={f.label} className="space-y-1.5">
                        <label className="text-xs font-semibold text-[#573846] block">
                          {f.label}
                        </label>
                        <input
                          type="text"
                          aria-label={f.label}
                          maxLength={100}
                          value={f.val}
                          onChange={(e) => f.set(e.target.value)}
                          placeholder={f.placeholder}
                          className="w-full rounded-xl border border-[#F2C9D6] bg-[#FFF9FB] px-3.5 py-2.5 text-sm font-medium text-[#24141E] placeholder:text-[#9A7A88] focus:outline-none focus:border-[#E8527D] transition-colors"
                        />
                      </div>
                    ))}
                  </div>

                  {/* Future Time-Capsule Toggle (Clean tactile switch, no slop PLUS pill) */}
                  {pair && (
                    <div className="pt-4 border-t border-[#F5CAD6]/70">
                      <div className="flex items-start justify-between gap-4">
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-1.5 text-sm font-semibold text-[#24141E]">
                            <PikaIcon icon={LockCloseDuoStrokeIcon} size={15} className="text-[#E8527D]" />
                            <span>Schedule future unseal date</span>
                          </div>
                          <p className="text-xs text-[#6E495B] leading-relaxed">
                            Seal this letter as a time-capsule that opens on a future anniversary or birthday.{!isPlus ? " Included with Pairfect Plus." : ""}
                          </p>
                        </div>

                        <button
                          type="button"
                          role="switch"
                          aria-checked={scheduleUnseal}
                          aria-label="Schedule future unseal date"
                          onClick={() => {
                            if (!scheduleUnseal && !isPlus) {
                              setIsPaywallOpen(true);
                              return;
                            }
                            setScheduleUnseal((prev) => !prev);
                          }}
                          className={`relative w-11 h-6 rounded-full transition-colors shrink-0 cursor-pointer mt-0.5 ${
                            scheduleUnseal ? "bg-[#E8527D]" : "bg-[#EAD4DC]"
                          }`}
                        >
                          <span
                            className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow-xs transition-transform ${
                              scheduleUnseal ? "translate-x-5" : "translate-x-0"
                            }`}
                          />
                        </button>
                      </div>

                      {scheduleUnseal && (
                        <div className="mt-3">
                          <input
                            type="date"
                            value={unsealDate}
                            onChange={(e) => setUnsealDate(e.target.value)}
                            aria-label="Opening date"
                            min={scheduleBounds.min}
                            max={scheduleBounds.max}
                            className="w-full rounded-xl border border-[#F2C9D6] bg-[#FFF9FB] px-3.5 py-2.5 text-sm font-medium text-[#24141E] focus:outline-none focus:border-[#E8527D]"
                          />
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Download Keepsake Option */}
                <button
                  type="button"
                  onClick={handleExportPNG}
                  disabled={isExporting}
                  className="w-full p-4 rounded-2xl border border-[#F5CAD6] bg-white hover:border-[#E8527D]/55 text-left transition-all shadow-2xs cursor-pointer flex items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-9 h-9 rounded-xl bg-[#FFF4F7] border border-[#F5CAD6] text-[#E8527D] flex items-center justify-center shrink-0">
                      <PikaIcon icon={DownloadBarDownDuoStrokeIcon} size={17} />
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#24141E]">
                        {isExporting ? "Rendering keepsake..." : "Download keepsake image"}
                      </p>
                      <p className="text-xs text-[#6E495B]">
                        Save a 1200 px wide image with the full letter and stickers.
                      </p>
                    </div>
                  </div>
                  <PikaIcon icon={ArrowRightDuoStrokeIcon} size={15} className="text-[#8C6878] shrink-0" />
                </button>
                {!scheduleUnseal && (
                  <div className="rounded-2xl border border-[#F5CAD6] bg-white p-4">
                    <button type="button" onClick={handleCopyShareLink} className="font-semibold text-[#24141E] underline underline-offset-4">
                      {copiedLink ? "Link copied" : "Copy letter link"}
                    </button>
                    <p className="mt-1 text-xs text-[#6E495B]">Anyone with the link can read this letter.</p>
                  </div>
                )}

                {/* Bottom Actions */}
                <div className="flex items-center justify-between pt-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setStep(2)}
                    className="px-5 py-2.5 rounded-full bg-white border border-[#F5CAD6] text-xs font-semibold text-[#573846] hover:text-[#24141E] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <PikaIcon icon={ArrowLeftDuoStrokeIcon} size={14} />
                    <span>Back</span>
                  </button>

                  {pair ? (
                    <motion.button
                      type="button"
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.97 }}
                      onClick={handleSend}
                      disabled={sending || !toName.trim()}
                      className="px-7 py-3 rounded-full bg-gradient-to-b from-[#EC5884] to-[#D43B68] text-white text-sm font-semibold tracking-tight shadow-[0_10px_24px_-8px_rgba(212,59,104,0.48)] inline-flex items-center gap-2 cursor-pointer disabled:opacity-40"
                    >
                      {sending ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>Sealing...</span>
                        </>
                      ) : (
                        <>
                          <PikaIcon icon={EnvelopeDuoStrokeIcon} size={16} />
                          <span>Seal &amp; send letter</span>
                        </>
                      )}
                    </motion.button>
                  ) : (
                    <Link
                      href="/onboarding"
                      className="px-7 py-3 rounded-full bg-gradient-to-b from-[#EC5884] to-[#D43B68] text-white text-sm font-semibold tracking-tight shadow-[0_10px_24px_-8px_rgba(212,59,104,0.48)] inline-flex items-center gap-2"
                    >
                      <PikaIcon icon={EnvelopeDuoStrokeIcon} size={16} />
                      <span>Connect partner to send</span>
                    </Link>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </main>

        {errorNotice}
        {olderDraftNotice}
        {/* Giphy sticker modal */}
        <AnimatePresence>
          {galleryOpen && (
            <motion.div
              key="giphy"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-end sm:items-center justify-center p-4"
            >
              <motion.div
                initial={{ y: 40, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ y: 40, opacity: 0 }}
                transition={{ type: "spring", stiffness: 400, damping: 36 }}
                className="bg-[var(--bg)] rounded-3xl max-w-sm w-full max-h-[70vh] flex flex-col border border-[var(--border-mid)] overflow-hidden shadow-2xl"
              >
                <div className="p-4 border-b border-[var(--border-mid)] flex items-center justify-between">
                  <p className="text-sm font-bold text-[var(--ink-dark)]">
                    Pick a sticker
                  </p>
                  <button
                    onClick={() => setGalleryOpen(false)}
                    className="p-1.5 rounded-lg text-[var(--ink-mid)] hover:bg-[var(--muted)] cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="px-4 py-2.5 border-b border-[var(--border-mid)]">
                  <div className="relative">
                    <input
                      type="text"
                      value={searchQ}
                      onChange={(e) => {
                        setSearchQ(e.target.value);
                      }}
                      placeholder="Search..."
                      className="w-full pl-8 pr-4 py-2 border border-[var(--border-mid)] bg-[var(--muted)] rounded-xl text-xs focus:outline-none"
                    />
                    <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-[var(--ink-light)]" />
                  </div>
                </div>
                <div className="p-4 overflow-y-auto flex-1">
                  {stickerError ? (
                    <p role="alert" className="p-4 text-sm text-rose-800">{stickerError}</p>
                  ) : searching ? (
                    <div className="flex items-center justify-center py-8">
                      <Loader2 className="w-5 h-5 animate-spin text-[var(--ink-light)]" />
                    </div>
                  ) : stickers.length > 0 ? (
                    <div className="grid grid-cols-3 gap-2">
                      {stickers.map((s: any) => (
                        <button
                          key={s.id}
                          onClick={() => {
                            setBlocks([
                              ...blocks,
                              { type: "cat", giphy_id: s.id },
                            ]);
                            setGalleryOpen(false);
                          }}
                          className="rounded-xl border border-[var(--border-mid)] bg-white dark:bg-[var(--muted)] p-1 cursor-pointer hover:scale-105 transition-all h-20 flex items-center justify-center"
                        >
                          <img
                            src={
                              s.images?.fixed_height_small?.url ||
                              s.images?.fixed_height?.url
                            }
                            alt="Sticker"
                            className="max-h-16 object-contain"
                          />
                        </button>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs font-mono text-[var(--ink-light)] text-center py-8">
                      No stickers found
                    </p>
                  )}
                </div>
                <div className="px-4 py-2 border-t border-[var(--border-mid)] text-center">
                  <span className="text-[8px] font-mono uppercase tracking-widest text-[var(--ink-light)]">
                    Powered by GIPHY
                  </span>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        <PlusPaywallModal
          isOpen={isPaywallOpen}
          onClose={() => setIsPaywallOpen(false)}
          featureTitle="Time-Capsule Love Letters"
          featureDescription="Write and seal notes now with digital wax that only open on a future date or anniversary."
        />
      </div>
    );
  }

  // READ: The paper & interactive unsealing
  if (activeLetter) {
    const cfg = STYLES[activeLetter.envelope_style] || STYLES.classic;
    const bg = candle
      ? "linear-gradient(160deg,#110C06,#1A1208)"
      : "var(--bg)";

    return (
      <div className="relative min-h-screen" style={{ background: bg }}>
        {errorNotice}
        {/* Back navigation */}
        <motion.button
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.4 }}
          onClick={() => {
            setActiveLetter(null);
            setReadPhase("sealed");
            setRevealCount(0);
            fetchLetters();
          }}
          className="fixed top-5 left-5 z-50 inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-widest cursor-pointer transition-colors px-3 py-2 rounded-full backdrop-blur-sm"
          style={{
            color: candle
              ? "rgba(245,210,150,0.6)"
              : "var(--ink-light)",
            background: candle
              ? "rgba(30,18,8,0.6)"
              : "rgba(250,246,238,0.8)",
          }}
        >
          <ArrowLeft className="w-3 h-3" /> Inbox
        </motion.button>

        {/* Toggles: only visible when unsealed */}
        {readPhase === "open" && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.5 }}
            className="fixed top-5 right-5 z-50 flex items-center gap-2 px-3 py-2 rounded-full backdrop-blur-sm"
            style={{
              background: candle
                ? "rgba(30,18,8,0.6)"
                : "rgba(250,246,238,0.8)",
            }}
          >
            {[
              {
                emoji: "🕯️",
                active: candle,
                toggle: () => setCandle((p) => !p),
                title: "Candlelight",
              },
              {
                emoji: "⌨️",
                active: typewriter,
                toggle: () => setTypewriter((p) => !p),
                title: "Typewriter",
              },
            ].map((t, i) => (
              <button
                key={i}
                onClick={t.toggle}
                title={t.title}
                className={`text-sm cursor-pointer transition-opacity ${
                  t.active ? "opacity-100" : "opacity-35 hover:opacity-60"
                }`}
              >
                {t.emoji}
              </button>
            ))}
            {typewriter && (
              <button
                onClick={() => setTypeSound((p) => !p)}
                title="Typewriter sound"
                className={`text-sm cursor-pointer transition-opacity ${
                  typeSound ? "opacity-100" : "opacity-35 hover:opacity-60"
                }`}
              >
                🔊
              </button>
            )}
          </motion.div>
        )}

        <main className="flex items-start justify-center min-h-screen pt-14 px-5 pb-24">
          <div className="w-full max-w-lg">
            <AnimatePresence mode="wait">
              {/* SEALED, SHATTERING & UNSEALING: Physical Envelope Flap & Paper Rise */}
              {(readPhase === "sealed" ||
                readPhase === "shattering" ||
                readPhase === "unsealing") && (
                <motion.div
                  key="sealed-stage"
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.96, y: -16 }}
                  transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
                  className="flex flex-col items-center justify-center min-h-[75vh] gap-8"
                >
                  <motion.p
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: 0.2 }}
                    className="text-[9px] font-mono uppercase tracking-widest text-[var(--ink-light)]"
                  >
                    A handwritten letter awaits you
                  </motion.p>

                  {/* 3D Envelope Container with Perspective */}
                  <div className="relative w-full" style={{ perspective: 1200 }}>
                    <motion.div
                      className="relative w-full rounded-3xl paper-grain"
                      style={{
                        background: cfg.bg,
                        aspectRatio: "1.42 / 1",
                        boxShadow:
                          "0 24px 64px -8px rgba(60,38,18,0.24),0 4px 12px rgba(60,38,18,0.1)",
                        border: "1px solid rgba(196,168,130,0.3)",
                      }}
                      initial={{ y: 20, opacity: 0 }}
                      animate={{ y: 0, opacity: 1 }}
                      transition={{
                        delay: 0.15,
                        duration: 0.6,
                        ease: [0.22, 1, 0.36, 1],
                      }}
                    >
                      {/* 1. Folded Parchment Letter Sheet rising out of the envelope */}
                      <motion.div
                        className="absolute inset-x-6 top-6 bottom-6 rounded-2xl paper-grain p-5 shadow-md border border-[rgba(196,168,130,0.4)] flex flex-col justify-between overflow-hidden"
                        style={{
                          background:
                            "linear-gradient(180deg, #FFFDF7 0%, #F8F2E4 100%)",
                          zIndex: 12,
                        }}
                        initial={{ y: 8, opacity: 0.95 }}
                        animate={
                          readPhase === "unsealing"
                            ? {
                                y: -130,
                                scale: 1.03,
                                opacity: 1,
                                boxShadow:
                                  "0 24px 48px -6px rgba(60,38,18,0.32)",
                              }
                            : { y: 8, opacity: 0.95 }
                        }
                        transition={{ duration: 0.95, ease: [0.16, 1, 0.3, 1] }}
                      >
                        <div className="space-y-2">
                          <div className="flex items-center justify-between border-b border-[rgba(196,168,130,0.3)] pb-1.5">
                            <span className="text-[8px] font-mono uppercase tracking-widest text-[#9A876A]">
                              Personal & Confidential
                            </span>
                            <span className="text-xs">💌</span>
                          </div>
                          <p className="font-heading text-base font-bold text-[#4A3A28]">
                            Dearest {formatLetterName(activeLetter.recipient_name, "My Love")},
                          </p>
                          <div className="space-y-2 pt-1">
                            <div className="h-1.5 w-3/4 rounded-full bg-[rgba(196,168,130,0.35)]" />
                            <div className="h-1.5 w-5/6 rounded-full bg-[rgba(196,168,130,0.25)]" />
                            <div className="h-1.5 w-2/3 rounded-full bg-[rgba(196,168,130,0.2)]" />
                          </div>
                        </div>
                        <div className="text-right pt-2 border-t border-[rgba(196,168,130,0.2)]">
                          <span className="font-sans font-medium text-xs text-[#6B573E]">
                            With love, {formatLetterName(activeLetter.sender_name, "Always Yours")}
                          </span>
                        </div>
                      </motion.div>

                      {/* 2. Physical Envelope Pocket Folds (sides and bottom) */}
                      <div
                        className="absolute inset-0 pointer-events-none"
                        style={{ zIndex: 18 }}
                      >
                        <EnvelopePocketFolds dark={cfg.foldDark} />
                      </div>

                      {/* 3. Vintage Airmail Stamp & Postmark (Top Right) */}
                      <div
                        className="absolute top-4 right-5 pointer-events-none flex items-center gap-2 select-none"
                        style={{ zIndex: 22 }}
                      >
                        <div className="w-11 h-13 rounded-xs border border-dashed border-[#A88B60]/50 bg-[#FDF9F0]/85 p-1 flex flex-col items-center justify-between shadow-2xs rotate-2">
                          <div className="flex items-center justify-between w-full text-[6px] font-mono text-[#8C6D45] uppercase font-bold">
                            <span>PAIR</span>
                            <span>2026</span>
                          </div>
                          <span className="text-sm leading-none">💌</span>
                          <span className="text-[6px] font-mono tracking-widest text-[#8C6D45] uppercase">
                            AIR MAIL
                          </span>
                        </div>
                      </div>

                      {/* 4. Elegant Centered Calligraphy Recipient Nameplate */}
                      <div
                        className="absolute inset-x-8 bottom-6 flex flex-col items-center justify-center text-center pointer-events-none select-none"
                        style={{ zIndex: 22 }}
                      >
                        <span
                          className="text-[8px] font-mono uppercase tracking-[0.25em]"
                          style={{
                            color: cfg.foldDark
                              ? "rgba(255,255,255,0.45)"
                              : "rgba(130,105,75,0.75)",
                          }}
                        >
                          For
                        </span>
                        <p
                          className="font-heading text-xl font-bold tracking-tight mt-0.5"
                          style={{
                            color: cfg.foldDark ? "rgba(255,255,255,0.92)" : "#3D2B1B",
                            textShadow: cfg.foldDark
                              ? "0 1px 2px rgba(0,0,0,0.5)"
                              : "0 1px 1px rgba(255,255,255,0.6)",
                          }}
                        >
                          {formatLetterName(activeLetter.recipient_name, "My Love")}
                        </p>
                        <div
                          className="w-16 h-px mt-1.5"
                          style={{
                            background: cfg.foldDark
                              ? "linear-gradient(90deg, transparent, rgba(255,255,255,0.3), transparent)"
                              : "linear-gradient(90deg, transparent, rgba(160,130,90,0.5), transparent)",
                          }}
                        />
                      </div>

                      {/* 5. 3D Top Triangular Flap */}
                      <motion.div
                        className="absolute inset-x-0 top-0 h-[50%] pointer-events-none"
                        style={{
                          transformOrigin: "top center",
                          transformStyle: "preserve-3d",
                          zIndex: readPhase === "unsealing" ? 8 : 26,
                        }}
                        initial={{ rotateX: 0 }}
                        animate={
                          readPhase === "unsealing"
                            ? { rotateX: 180 }
                            : { rotateX: 0 }
                        }
                        transition={{
                          duration: 0.8,
                          ease: [0.22, 1, 0.36, 1],
                        }}
                      >
                        <EnvelopeTopFlap dark={cfg.foldDark} />
                      </motion.div>

                      {/* 6. Wax Seal Button */}
                      {readPhase !== "unsealing" && (
                        <div
                          className="absolute inset-0 flex items-center justify-center"
                          style={{ zIndex: 30 }}
                        >
                          <WaxSealButton
                            onPress={breakSeal}
                            shattering={readPhase === "shattering"}
                          />
                        </div>
                      )}
                    </motion.div>
                  </div>

                  <motion.p
                    key={readPhase}
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.3 }}
                    className="text-[9px] font-mono uppercase tracking-widest text-[var(--ink-light)]"
                  >
                    {readPhase === "sealed" && "Tap the seal to break and open"}
                    {readPhase === "shattering" && "Breaking wax seal..."}
                    {readPhase === "unsealing" && "Unfolding letter..."}
                  </motion.p>
                </motion.div>
              )}

              {/* OPEN: The unfolded letter */}
              {readPhase === "open" && (
                <motion.div
                  key="open"
                  initial={{ opacity: 0, y: 24 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
                >
                  <div
                    className={`relative rounded-3xl overflow-hidden ${
                      candle ? "animate-candle-flicker" : ""
                    }`}
                    style={{
                      background: candle
                        ? "linear-gradient(160deg,#1C1208,#221608)"
                        : "linear-gradient(180deg,#FFFDF5 0%,#FAF4E8 100%)",
                      border: candle
                        ? "1px solid #3A2810"
                        : "1px solid var(--border-warm)",
                      boxShadow: candle
                        ? "0 0 80px 20px rgba(200,120,30,0.06)"
                        : "0 12px 48px rgba(60,40,20,0.1),0 2px 8px rgba(60,40,20,0.06)",
                      backgroundImage: candle
                        ? undefined
                        : "linear-gradient(180deg,#FFFDF5 0%,#FAF4E8 100%),linear-gradient(transparent calc(32px - 1px),rgba(196,168,130,0.2) calc(32px - 1px),rgba(196,168,130,0.2) 32px,transparent 32px)",
                      backgroundSize: candle ? undefined : "100%,100% 32px",
                    }}
                  >
                    {!candle && (
                      <>
                        <div
                          className="absolute top-3 right-5 w-12 h-4 pointer-events-none"
                          style={{
                            background: "var(--washi-warm)",
                            transform: "rotate(-2deg)",
                          }}
                        />
                        <Sprig className="absolute bottom-4 right-4 w-10 h-16 opacity-35 pointer-events-none" />
                      </>
                    )}

                    <div className="p-8 md:p-12 space-y-6">
                      <div
                        className="flex justify-between text-xs font-semibold border-b pb-3"
                        style={{
                          color: candle
                            ? "rgba(245,210,150,0.65)"
                            : "#7C5A46",
                          borderColor: candle
                            ? "rgba(255,255,255,0.08)"
                            : "rgba(196,168,130,0.3)",
                        }}
                      >
                        <span>To: {formatLetterName(activeLetter.recipient_name, "My Love")}</span>
                        <span>
                          {format(
                            parseISO(activeLetter.sent_at),
                            "MMMM d, yyyy"
                          )}
                        </span>
                      </div>

                      <div className="space-y-5">
                        {Array.isArray(activeLetter.content) ? (
                          activeLetter.content.map(
                            (block: any, idx: number) => {
                              if (revealCount <= idx) return null;
                              return (
                                <motion.div
                                  key={idx}
                                  initial={{ opacity: 0, y: 8 }}
                                  animate={{ opacity: 1, y: 0 }}
                                  transition={{ duration: 0.5 }}
                                >
                                  {block.type === "text" ? (
                                    <p
                                      className="font-sans text-[16px] leading-[1.85] whitespace-pre-wrap"
                                      style={{
                                        color: candle
                                          ? "rgba(245,210,150,0.9)"
                                          : "var(--ink-dark)",
                                      }}
                                    >
                                      {typewriter ? (
                                        <TypewriterText
                                          text={block.value || ""}
                                          sound={typeSound}
                                        />
                                      ) : (
                                        block.value || ""
                                      )}
                                    </p>
                                  ) : (
                                    <div className="rounded-xl overflow-hidden border border-[var(--border-warm)] max-w-xs p-2 bg-white/60">
                                      {block.giphy_id ? <GiphyRenderer key={block.giphy_id} giphyId={block.giphy_id} /> : <img src={block.media_url} alt="Letter sticker" className="max-h-44 object-contain" />}
                                    </div>
                                  )}
                                </motion.div>
                              );
                            }
                          )
                        ) : (
                          <p
                            className="text-base leading-8 whitespace-pre-wrap font-sans"
                            style={{
                              color: candle
                                ? "rgba(245,210,150,0.88)"
                                : "var(--ink-dark)",
                            }}
                          >
                            {typeof activeLetter.content === "string"
                              ? activeLetter.content
                              : "A handwritten letter for you ♡"}
                          </p>
                        )}
                      </div>

                      {revealCount > (activeLetter.content?.length || 0) && (
                        <motion.div
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          transition={{ delay: 0.3 }}
                          className="border-t pt-6 space-y-5"
                          style={{
                            borderColor: candle
                              ? "rgba(255,255,255,0.06)"
                              : "rgba(196,168,130,0.3)",
                          }}
                        >
                          <p
                            className="text-right font-heading font-bold text-lg tracking-tight"
                            style={{
                              color: candle
                                ? "rgba(245,210,150,0.92)"
                                : "#2A1D17",
                            }}
                          >
                            With love, {formatLetterName(activeLetter.sender_name, "Always Yours")}
                          </p>

                          {/* Action Bar */}
                          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
                            <button
                              type="button"
                              onClick={handleExportPNG}
                              disabled={isExporting}
                              className="inline-flex items-center gap-2 py-2.5 px-4 rounded-full text-xs font-semibold border border-[#E5D5BC] bg-white hover:bg-[#FFFDF9] text-[#24141E] cursor-pointer transition-all shadow-2xs"
                            >
                              <PikaIcon icon={DownloadBarDownDuoStrokeIcon} size={15} className="text-[#8A1C2D]" />
                              <span>
                                {isExporting ? "Saving..." : "Download keepsake"}
                              </span>
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                setIsWriting(true);
                                setStep(1);
                                setToName(formatLetterName(activeLetter.sender_name, ""));
                                setBlocks([{ type: "text", value: "" }]);
                                setActiveLetter(null);
                              }}
                              className="inline-flex items-center gap-2 py-2.5 px-5 rounded-full text-xs font-semibold text-white cursor-pointer transition-all shadow-[0_8px_20px_-6px_rgba(212,59,104,0.45)] bg-gradient-to-b from-[#EC5884] to-[#D43B68]"
                            >
                              <PikaIcon icon={HeartDuoStrokeIcon} size={15} />
                              <span>Write a reply</span>
                            </button>
                          </div>
                        </motion.div>
                      )}
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </main>
      </div>
    );
  }

  // INBOX: Sentimental Wax-Sealed Correspondence Desk
  const filteredLetters = lettersList.filter((l) => {
    if (inboxFilter === "received") return l.sender_id !== user?.id;
    if (inboxFilter === "sent") return l.sender_id === user?.id;
    return true;
  });

  const isUnopened = (letter: { sender_id: string; is_opened: boolean; locked?: boolean }) =>
    letter.sender_id !== user?.id && (letter.locked || !letter.is_opened);
  const unread = filteredLetters.filter(isUnopened);
  const read = filteredLetters.filter(letter => !isUnopened(letter));
  const receivedCount = lettersList.filter((l) => l.sender_id !== user?.id).length;
  const sentCount = lettersList.filter((l) => l.sender_id === user?.id).length;

  return (
    <div className="relative min-h-screen sanctuary-page-pane" style={{ background: "var(--bg)" }}>
      {errorNotice}
      <Navigation />
      <main className="max-w-2xl mx-auto px-5 sm:px-8 pt-20 pb-28 lg:pb-20 space-y-8">
        {/* Clean Mode Switcher: Love Letters & Digital Bouquets (Pikaicons + Roobert, zero emojis) */}
        <div className="flex items-center justify-center">
          <div className="inline-flex p-1 rounded-full bg-white/85 border border-[#F5CAD6] shadow-2xs">
            <span className="px-4 py-1.5 rounded-full text-xs font-semibold bg-[#FFEBF0] text-[#24141E] inline-flex items-center gap-1.5">
              <PikaIcon icon={EnvelopeDuoStrokeIcon} size={14} className="text-[#E8527D]" />
              <span>Love Letters</span>
            </span>
            <Link
              href="/bouquet"
              className="px-4 py-1.5 rounded-full text-xs font-medium text-[#6E495B] hover:text-[#24141E] transition-colors inline-flex items-center gap-1.5"
            >
              <PikaIcon icon={GiftDuoStrokeIcon} size={14} className="text-[#E8527D]/70" />
              <span>Digital Bouquets</span>
            </Link>
          </div>
        </div>

        {/* Clean Editorial Header with Pairfect Bean IP (Zero slop kicker or clipart square) */}
        <motion.header
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: [0.23, 1, 0.32, 1] }}
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[var(--border)]/70 pb-5"
        >
          <div className="flex items-center gap-4">
            <CoupleBeansMascot className="w-16 h-12 mx-0 shrink-0 hidden sm:flex" interactive />
            <div className="space-y-1 text-left">
              <h1 className="font-heading font-bold text-3xl sm:text-4xl tracking-[-0.03em] text-[#24141E] leading-tight">
                Love Letters
              </h1>
              <p className="text-sm text-[#573846]">
                Wax-sealed notes &amp; time-capsule letters kept privately between the two of you.
              </p>
            </div>
          </div>

          <motion.button
            type="button"
            whileHover={{ scale: 1.025, y: -1 }}
            whileTap={{ scale: 0.97 }}
            onClick={() => {
              setIsWriting(true);
              setStep(1);
            }}
            className="self-start sm:self-center px-5 py-2.5 rounded-full bg-gradient-to-b from-[#EC5884] to-[#D43B68] text-white text-sm font-semibold tracking-tight shadow-[0_10px_24px_-8px_rgba(212,59,104,0.48)] inline-flex items-center gap-2 cursor-pointer shrink-0"
          >
            <PikaIcon icon={PencilEditDuoStrokeIcon} size={15} />
            <span>Write a letter</span>
          </motion.button>
        </motion.header>

        {olderDraftNotice}
        {/* Unpaired Prompt */}
        {!pair ? (
          <motion.div
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            className="text-center py-12 flex flex-col items-center gap-5 border border-[#F5CAD6] rounded-[28px] p-8 bg-white/80 shadow-xs"
          >
            <CoupleBeansMascot className="w-28 h-22 mx-auto" interactive />
            <div className="space-y-2 max-w-sm">
              <h2 className="font-heading font-bold text-2xl tracking-[-0.025em] text-[#24141E]">
                Wax-Sealed Love Letters
              </h2>
              <p className="text-sm text-[#573846] leading-relaxed">
                Write a letter on cotton stationery, seal it with wax, and download it or share a link. Connect with your partner to send letters to your shared inbox.
              </p>
            </div>
            <div className="flex flex-wrap justify-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => {
                  setIsWriting(true);
                  setStep(1);
                }}
                className="px-6 py-2.5 rounded-full bg-gradient-to-b from-[#EC5884] to-[#D43B68] text-white text-sm font-semibold shadow-sm cursor-pointer inline-flex items-center gap-2"
              >
                <PikaIcon icon={PencilEditDuoStrokeIcon} size={15} />
                <span>Write a letter</span>
              </button>
              <Link
                href="/onboarding"
                className="px-6 py-2.5 rounded-full bg-white border border-[#F5CAD6] text-sm font-semibold text-[#24141E] hover:border-[#E8527D]/60 transition-colors"
              >
                Connect partner
              </Link>
            </div>
          </motion.div>
        ) : !inboxLoaded ? (
          <p className="py-10 text-center text-sm text-[#573846]">Your letters could not be loaded. Use Try again to reconnect.</p>
        ) : lettersList.length === 0 ? (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-center py-14 px-6 rounded-[28px] bg-white/80 border border-[#F5CAD6] flex flex-col items-center gap-4 shadow-xs"
          >
            <MiniEnvelopeEmblem isSealed isLocked={false} isMine={false} />
            <div className="space-y-1 max-w-xs">
              <p className="font-heading font-bold text-xl text-[#24141E]">
                Your letterbox is waiting
              </p>
              <p className="text-sm text-[#573846]">
                Write the first wax-sealed note for {formatLetterName(partner?.display_name, "your partner")} to open.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setIsWriting(true);
                setStep(1);
              }}
              className="mt-1 px-6 py-2.5 rounded-full bg-gradient-to-b from-[#EC5884] to-[#D43B68] text-white text-sm font-semibold shadow-sm cursor-pointer inline-flex items-center gap-2"
            >
              <PikaIcon icon={PencilEditDuoStrokeIcon} size={15} />
              <span>Write your first letter</span>
            </button>
          </motion.div>
        ) : (
          <div className="space-y-5">
            {/* Quiet Filter Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex items-center p-1 rounded-full bg-white border border-[#F5CAD6]">
                {(
                  [
                    { id: "all", label: `All (${lettersList.length})` },
                    { id: "received", label: `Received (${receivedCount})` },
                    { id: "sent", label: `Sent (${sentCount})` },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setInboxFilter(tab.id)}
                    className={`px-3.5 py-1 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                      inboxFilter === tab.id
                        ? "bg-[#E8527D] text-white"
                        : "text-[#573846] hover:text-[#24141E]"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
              <p className="text-xs font-medium text-[#6E495B]">
                Tap any envelope to unseal &amp; read
              </p>
            </div>

            {filteredLetters.length === 0 ? (
              <div className="rounded-3xl bg-white/75 border border-[#F5CAD6] py-10 px-6 text-center text-sm text-[#6E495B]">
                No letters in this folder yet.
              </div>
            ) : (
              <div className="space-y-3.5">
                {/* Unopened / Sealed Heirloom Envelopes */}
                {unread.map((l, i) => {
                  const isLocked = Boolean(l.locked);
                  const senderDisplay = formatLetterName(l.sender_name, "Your Partner");

                  return (
                    <motion.button
                      key={l.id}
                      type="button"
                      disabled={isLocked}
                      onClick={() => !isLocked && handleUnseal(l)}
                      className={`w-full text-left group ${
                        isLocked ? "cursor-default opacity-85" : "cursor-pointer"
                      }`}
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: i * 0.06, ease: [0.23, 1, 0.32, 1] }}
                      whileHover={!isLocked ? { y: -2 } : undefined}
                      whileTap={!isLocked ? { scale: 0.99 } : undefined}
                    >
                      <div
                        className="relative rounded-[22px] border border-[#E2C8A5] px-5 py-4 flex items-center justify-between gap-4 transition-shadow group-hover:shadow-[0_14px_30px_-10px_rgba(128,32,48,0.18)]"
                        style={{
                          background: "linear-gradient(180deg, #FFFDF9 0%, #F8EFE0 100%)",
                          boxShadow: "0 8px 22px -10px rgba(102, 58, 36, 0.18)",
                        }}
                      >
                        <div className="flex items-center gap-4 min-w-0">
                          <MiniEnvelopeEmblem isSealed isLocked={isLocked} isMine={false} />
                          <div className="min-w-0">
                            <p className="font-heading font-bold text-base text-[#24141E] truncate">
                              From {senderDisplay}
                            </p>
                            {isLocked ? (
                              <p className="text-xs font-medium text-[#8A1C2D] mt-0.5">
                                Time-capsule · Unseals {format(parseISO(l.unseal_at), "MMMM d, yyyy")}
                              </p>
                            ) : (
                              <p className="text-xs font-medium text-[#7C5A46] mt-0.5">
                                {format(parseISO(l.sent_at), "MMMM d, yyyy")} · Wax-sealed for you
                              </p>
                            )}
                          </div>
                        </div>

                        {!isLocked && (
                          <span className="shrink-0 inline-flex items-center gap-1.5 text-xs font-semibold text-[#8A1C2D] group-hover:translate-x-0.5 transition-transform">
                            <span className="hidden sm:inline">Break seal</span>
                            <PikaIcon icon={ArrowRightDuoStrokeIcon} size={15} />
                          </span>
                        )}
                      </div>
                    </motion.button>
                  );
                })}

                {unread.length > 0 && read.length > 0 && (
                  <div className="flex items-center gap-3 py-1">
                    <div className="flex-1 h-px bg-[#F5CAD6]/80" />
                    <span className="text-[11px] font-medium text-[#7A5665]">
                      Keepsake archive
                    </span>
                    <div className="flex-1 h-px bg-[#F5CAD6]/80" />
                  </div>
                )}

                {/* Sent & Opened Heirloom Envelopes */}
                {read.map((l, i) => {
                  const isMine = l.sender_id === user?.id;
                  const titleName = isMine
                    ? `To ${formatLetterName(l.recipient_name, formatLetterName(partner?.display_name, "Your Partner"))}`
                    : `From ${formatLetterName(l.sender_name, "Your Partner")}`;
                  const isFutureLocked = Boolean(l.locked || l.scheduled);

                  return (
                    <motion.button
                      key={l.id}
                      type="button"
                      onClick={() => handleUnseal(l)}
                      className="w-full text-left cursor-pointer group"
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: (unread.length + i) * 0.05, ease: [0.23, 1, 0.32, 1] }}
                      whileHover={{ y: -2 }}
                      whileTap={{ scale: 0.99 }}
                    >
                      <div className="rounded-[22px] bg-white border border-[#F5CAD6]/90 px-5 py-4 flex items-center justify-between gap-4 shadow-[0_6px_18px_-10px_rgba(180,62,99,0.14)] group-hover:border-[#E8527D]/55 group-hover:shadow-[0_12px_26px_-10px_rgba(180,62,99,0.2)] transition-all">
                        <div className="flex items-center gap-4 min-w-0">
                          <MiniEnvelopeEmblem
                            isSealed={false}
                            isLocked={isFutureLocked}
                            isMine={isMine}
                          />
                          <div className="min-w-0">
                            <p className="font-heading font-bold text-[15.5px] text-[#24141E] truncate">
                              {titleName}
                            </p>
                            <p className="text-xs font-medium text-[#6E495B] mt-0.5 tabular-nums">
                              {format(parseISO(l.sent_at), "MMMM d, yyyy")}
                              {" · "}
                              {isFutureLocked
                                ? `Scheduled for ${format(parseISO(l.unseal_at), "MMM d, yyyy")}`
                                : isMine
                                ? l.is_opened
                                  ? "Opened"
                                  : "Sealed & delivered"
                                : "Opened keepsake"}
                            </p>
                          </div>
                        </div>

                        <span className="shrink-0 w-8 h-8 rounded-full bg-[#FFF4F7] group-hover:bg-[#FFE4EC] text-[#E8527D] flex items-center justify-center transition-colors">
                          <PikaIcon icon={ArrowRightDuoStrokeIcon} size={15} />
                        </span>
                      </div>
                    </motion.button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        <PlusPaywallModal
          isOpen={isPaywallOpen}
          onClose={() => setIsPaywallOpen(false)}
          featureTitle="Time-Capsule Love Letters"
          featureDescription="Write and seal notes now with digital wax that only open on a future date or anniversary."
        />
      </main>
    </div>
  );
}

export default function LoveLetterPage() {
  const { user, pair } = useAuth();
  const pairId = pair?.status === "active" ? pair.id : "unpaired";
  return <LoveLetterContent key={`${user?.id || "guest"}:${pairId}`} />;
}
