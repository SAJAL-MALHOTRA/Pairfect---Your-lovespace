"use client";

import React, { useState, useEffect, useRef, useMemo } from "react";
import Navigation from "@/components/navigation";
import { toast } from "@/components/ui/toast";
import { PikaIcon } from "@pikaicons/react";
import { LockCloseDuoStrokeIcon } from "@pikaicons/core-free";
import { useAuth } from "@/components/providers/auth-provider";
import { createClient } from "@/lib/supabase/client";
import {
  Sparkles,
  RotateCcw,
  Plus,
  Trash2,
  Heart,
  Save,
  Check,
  Users,
  Volume2,
  VolumeX,
  Share2,
  ArrowRight,
  RefreshCw,
  Utensils,
  Film,
  Flame,
  CheckCircle2,
  Lock,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useSubscription } from "@/hooks/use-subscription";
import PlusPaywallModal from "@/components/plus-paywall-modal";

// ── Preset Wheels ─────────────────────────────────────────────────────────────
interface RouletteOption {
  label: string;      // Punchy label on wheel wedge (max 15 chars, never truncated)
  fullTitle: string;  // Rich decree text
  emoji: string;      // Visual anchor
}

interface WheelPreset {
  id: string;
  name: string;
  icon: string;
  tagline: string;
  isPlusOnly?: boolean;
  items: RouletteOption[];
}

const PRESETS: WheelPreset[] = [
  {
    id: "food",
    name: "What to Eat",
    icon: "🍕",
    tagline: "End the 45-minute 'I don't know, you pick' debate.",
    items: [
      { label: "Ramen", fullTitle: "Steaming hot ramen together", emoji: "🍜" },
      { label: "Tacos", fullTitle: "Street tacos with lime & salsa", emoji: "🌮" },
      { label: "Sushi", fullTitle: "Fresh sushi & sashimi date", emoji: "🍣" },
      { label: "Pasta", fullTitle: "Handmade pasta & wine night", emoji: "🍝" },
      { label: "Pizza", fullTitle: "Build-a-pizza from scratch", emoji: "🍕" },
      { label: "Breakfast", fullTitle: "Fluffy pancakes for dinner", emoji: "🥞" },
      { label: "Hotpot", fullTitle: "Cozy hotpot feast for two", emoji: "🍲" },
      { label: "Burgers", fullTitle: "Late-night smash burger run", emoji: "🍔" },
    ],
  },
  {
    id: "date",
    name: "Date Night",
    icon: "💕",
    tagline: "Spontaneous connection when routine sets in.",
    items: [
      { label: "Picnic", fullTitle: "Living room candlelit floor picnic", emoji: "🧺" },
      { label: "Stargazing", fullTitle: "Late-night stargazing drive", emoji: "✨" },
      { label: "Bake Night", fullTitle: "Bake a warm dessert together", emoji: "👩‍🍳" },
      { label: "Bookstore", fullTitle: "Bookstore & warm matcha date", emoji: "📚" },
      { label: "Board Games", fullTitle: "Fierce board game duel", emoji: "🎲" },
      { label: "Massage", fullTitle: "15-minute foot & shoulder massage", emoji: "🕯️" },
      { label: "Portraits", fullTitle: "Paint portraits of each other", emoji: "🎨" },
      { label: "Ice Cream", fullTitle: "Midnight ice cream stroll", emoji: "🍦" },
    ],
  },
  {
    id: "movie",
    name: "What to Watch",
    icon: "🎬",
    tagline: "Stop browsing Netflix for 2 hours.",
    items: [
      { label: "Ghibli", fullTitle: "Cozy Studio Ghibli classic", emoji: "🍃" },
      { label: "Rom-Com", fullTitle: "Nostalgic 2000s rom-com", emoji: "🍿" },
      { label: "Thriller", fullTitle: "Twisted psychological thriller", emoji: "😱" },
      { label: "Disney", fullTitle: "Childhood Disney favorite", emoji: "🏰" },
      { label: "True Crime", fullTitle: "Gripping true crime documentary", emoji: "🔍" },
      { label: "Sitcom", fullTitle: "Binge 4 comfort sitcom episodes", emoji: "🛋️" },
      { label: "Sci-Fi", fullTitle: "Mind-bending sci-fi movie", emoji: "🪐" },
      { label: "Indie Film", fullTitle: "Critically acclaimed indie film", emoji: "🎬" },
    ],
  },
  {
    id: "chores",
    name: "Who Does It?",
    icon: "🧹",
    tagline: "Zero-resentment, democratic settling.",
    items: [
      { label: "Dishes", fullTitle: "Wash & dry tonight's dishes", emoji: "🫧" },
      { label: "Coffee", fullTitle: "Make tomorrow's morning coffee", emoji: "☕" },
      { label: "Pick Movie", fullTitle: "Pick tonight's film (no vetoes!)", emoji: "🎬" },
      { label: "Massage", fullTitle: "Give partner a 10-min foot rub", emoji: "💆" },
      { label: "Trash Run", fullTitle: "Take out all the trash bins", emoji: "🗑️" },
      { label: "10 Compliments", fullTitle: "Shower partner with 10 sweet compliments", emoji: "💖" },
      { label: "Cook Meal", fullTitle: "Cook breakfast in bed tomorrow", emoji: "🍳" },
      { label: "Be DJ", fullTitle: "Pick tonight's playlist", emoji: "🎵" },
    ],
  },
  {
    id: "chaos",
    name: "Chaos Mode",
    icon: "😈",
    tagline: "Playful, spicy challenges for tonight.",
    isPlusOnly: true,
    items: [
      { label: "Phone Swap", fullTitle: "60-second phone swap (no panic!)", emoji: "📱" },
      { label: "1st Photo", fullTitle: "Recreate our very first photo", emoji: "📸" },
      { label: "Secret", fullTitle: "Whisper a secret you haven't told me", emoji: "🤫" },
      { label: "Dance Off", fullTitle: "2-minute silly pajama dance battle", emoji: "💃" },
      { label: "Taste Test", fullTitle: "Blindfolded mystery kitchen taste test", emoji: "🙈" },
      { label: "Impression", fullTitle: "Dramatic impression of how I act", emoji: "🎭" },
      { label: "Love Haiku", fullTitle: "Write a 30-second romantic haiku", emoji: "💌" },
      { label: "Eye Contact", fullTitle: "30 seconds of unbroken eye contact", emoji: "💋" },
    ],
  },
  {
    id: "talk",
    name: "Deep Talk",
    icon: "💬",
    tagline: "Intimacy prompts to remember why you fell in love.",
    items: [
      { label: "Childhood", fullTitle: "Tell me a childhood memory I haven't heard", emoji: "🧸" },
      { label: "Felt Loved", fullTitle: "When did you feel most loved this week?", emoji: "💖" },
      { label: "Next Year", fullTitle: "What is one dream you have for us next year?", emoji: "🌟" },
      { label: "Love Better", fullTitle: "How can I love you a little better right now?", emoji: "🕊️" },
      { label: "Three Words", fullTitle: "Describe our love story in three words", emoji: "📖" },
      { label: "1st Memory", fullTitle: "What was your very first impression of me?", emoji: "💭" },
      { label: "Admiration", fullTitle: "What is something you admire about my growth?", emoji: "🌱" },
      { label: "Home", fullTitle: "What does 'home' feel like to you today?", emoji: "🏡" },
    ],
  },
];

// Luxury Romance Palette: Alternating warm antique tones
const PALETTE = [
  { fill: "#FFF7F2", stroke: "#E8D5C8", text: "#422830" }, // antique linen
  { fill: "#FFEBF1", stroke: "#F0CAD6", text: "#521A28" }, // vintage blush
  { fill: "#F7EFE9", stroke: "#DFCFC2", text: "#3D2B24" }, // warm parchment
  { fill: "#F9E8EE", stroke: "#ECCAD6", text: "#4E2135" }, // soft rose silk
  { fill: "#FFF3EB", stroke: "#EED7C8", text: "#4D2C1E" }, // peach cream
  { fill: "#F3EDF5", stroke: "#DFD2E3", text: "#3E2644" }, // lilac haze
  { fill: "#FDF5EE", stroke: "#EBDACD", text: "#422F22" }, // champagne
  { fill: "#FFEFF3", stroke: "#F7CDD7", text: "#501A29" }, // blossom petal
];

// Web Audio clicks and fanfare synthesizer
function playClick(audioCtx: AudioContext | null) {
  if (!audioCtx) return;
  try {
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(800 + Math.random() * 150, audioCtx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(180, audioCtx.currentTime + 0.025);
    gain.gain.setValueAtTime(0.08, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.025);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + 0.03);
  } catch {}
}

function playFanfare(audioCtx: AudioContext | null) {
  if (!audioCtx) return;
  try {
    const notes = [587.33, 739.99, 880.0, 1174.66]; // D5, F#5, A5, D6
    notes.forEach((freq, idx) => {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, audioCtx.currentTime + idx * 0.09);
      gain.gain.setValueAtTime(0.12, audioCtx.currentTime + idx * 0.09);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + idx * 0.09 + 0.35);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(audioCtx.currentTime + idx * 0.09);
      osc.stop(audioCtx.currentTime + idx * 0.09 + 0.4);
    });
  } catch {}
}

export default function RoulettePage() {
  const { user, pair, partner } = useAuth();
  const { isPlus } = useSubscription();
  const [supabase] = useState(() => createClient());
  const channelRef = useRef<ReturnType<ReturnType<typeof createClient>["channel"]> | null>(null);

  const [isPaywallOpen, setIsPaywallOpen] = useState(false);
  const [activePreset, setActivePreset] = useState<WheelPreset>(PRESETS[0]);
  const [items, setItems] = useState<RouletteOption[]>(PRESETS[0].items);
  const [customInput, setCustomInput] = useState("");
  const [isCustomMode, setIsCustomMode] = useState(false);

  // Wheel physics state
  const [rotation, setRotation] = useState(0);
  const [isSpinning, setIsSpinning] = useState(false);
  const [winner, setWinner] = useState<RouletteOption | null>(null);
  const [winningIndex, setWinningIndex] = useState<number | null>(null);
  const [confettiBurst, setConfettiBurst] = useState(false);
  const [savedToVault, setSavedToVault] = useState(false);
  const [vetoUsed, setVetoUsed] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [partnerOnline, setPartnerOnline] = useState(false);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const soundEnabledRef = useRef(soundEnabled);
  const spinTimersRef = useRef<number[]>([]);
  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);
  useEffect(() => {
    return () => {
      spinTimersRef.current.forEach((id) => window.clearTimeout(id));
      spinTimersRef.current = [];
    };
  }, []);

  // Audio context initialization on user gesture
  useEffect(() => {
    const initAudio = () => {
      if (!audioCtxRef.current) {
        const AudioClass = window.AudioContext || (window as any).webkitAudioContext;
        if (AudioClass) audioCtxRef.current = new AudioClass();
      }
    };
    window.addEventListener("pointerdown", initAudio, { once: true });
    return () => window.removeEventListener("pointerdown", initAudio);
  }, []);

  // Realtime synchronization channel for couple
  useEffect(() => {
    if (!pair?.id) return;

    const channel = supabase.channel(`roulette:${pair.id}`, {
      config: { broadcast: { self: false }, presence: { key: user?.id || "user" } },
    });
    channelRef.current = channel;

    channel
      .on("presence", { event: "sync" }, () => {
        const state = channel.presenceState();
        setPartnerOnline(Object.keys(state).length >= 2);
      })
      .on("broadcast", { event: "wheel-sync" }, ({ payload }: any) => {
        if (Array.isArray(payload?.items) && payload.items.length >= 2) {
          setItems(payload.items);
          setIsCustomMode(Boolean(payload.isCustomMode));
          if (typeof payload.presetId === "string") {
            const matched = PRESETS.find((p) => p.id === payload.presetId);
            if (matched) setActivePreset(matched);
          }
          setWinner(null);
          setWinningIndex(null);
        }
      })
      .on("broadcast", { event: "spin-wheel" }, (payload: any) => {
        if (payload?.payload?.targetRotation !== undefined) {
          executeSpin(payload.payload.targetRotation, payload.payload.winner, payload.payload.winningIndex);
        }
      })
      .subscribe(async (status: any) => {
        if (status === "SUBSCRIBED") {
          await channel.track({ online_at: new Date().toISOString() });
        }
      });

    return () => {
      channelRef.current = null;
      supabase.removeChannel(channel);
    };
  }, [pair?.id, user?.id, supabase]);

  // Select a preset
  const handleSelectPreset = (preset: WheelPreset) => {
    if (preset.isPlusOnly && !isPlus) {
      setIsPaywallOpen(true);
      return;
    }
    if (isSpinning) return;
    setActivePreset(preset);
    setItems(preset.items);
    setIsCustomMode(false);
    void channelRef.current?.send({
      type: "broadcast",
      event: "wheel-sync",
      payload: { presetId: preset.id, items: preset.items, isCustomMode: false },
    });
    setWinner(null);
    setWinningIndex(null);
    setSavedToVault(false);
    setVetoUsed(false);
  };

  // Add custom item
  const handleAddCustom = () => {
    if (!customInput.trim() || isSpinning) return;
    const text = customInput.trim();
    const newItem: RouletteOption = {
      label: text.length > 14 ? text.slice(0, 13) + "…" : text,
      fullTitle: text,
      emoji: "✨",
    };
    const nextItems = [...items, newItem];
    setItems(nextItems);
    setCustomInput("");
    setIsCustomMode(true);
    void channelRef.current?.send({
      type: "broadcast",
      event: "wheel-sync",
      payload: { presetId: activePreset.id, items: nextItems, isCustomMode: true },
    });
    setWinner(null);
    setWinningIndex(null);
  };

  // Remove item
  const handleRemoveItem = (idx: number) => {
    if (items.length <= 2 || isSpinning) return;
    const nextItems = items.filter((_, i) => i !== idx);
    setItems(nextItems);
    setIsCustomMode(true);
    void channelRef.current?.send({
      type: "broadcast",
      event: "wheel-sync",
      payload: { presetId: activePreset.id, items: nextItems, isCustomMode: true },
    });
    setWinner(null);
    setWinningIndex(null);
  };

  // Reset to default preset
  const handleResetToPreset = () => {
    if (isSpinning) return;
    setItems(activePreset.items);
    setIsCustomMode(false);
    setWinner(null);
    setWinningIndex(null);
  };

  // Execute wheel spin with realistic decelerating audio clicks and celebratory victory fanfare
  const executeSpin = (targetRotation: number, winningOption: RouletteOption, winIdx?: number) => {
    setIsSpinning(true);
    setWinner(null);
    setWinningIndex(null);
    setSavedToVault(false);
    setConfettiBurst(false);
    setRotation(targetRotation);

    spinTimersRef.current.forEach((id) => window.clearTimeout(id));
    spinTimersRef.current = [];

    // Dynamic decelerating audio click scheduler (follows cubic deceleration curve)
    if (soundEnabledRef.current && audioCtxRef.current) {
      if (audioCtxRef.current.state === "suspended") {
        audioCtxRef.current.resume();
      }
      const startTime = Date.now();
      const totalDuration = 4500;

      const scheduleTick = () => {
        const elapsed = Date.now() - startTime;
        if (elapsed >= totalDuration || !soundEnabledRef.current) return;

        playClick(audioCtxRef.current);

        const progress = elapsed / totalDuration;
        const nextDelay = 30 + Math.pow(progress, 2.6) * 320;
        spinTimersRef.current.push(window.setTimeout(scheduleTick, nextDelay));
      };

      scheduleTick();
    }

    spinTimersRef.current.push(
      window.setTimeout(() => {
        setIsSpinning(false);
        setWinner(winningOption);
        if (winIdx !== undefined) setWinningIndex(winIdx);
        setConfettiBurst(true);
        if (soundEnabledRef.current) playFanfare(audioCtxRef.current);
        spinTimersRef.current.push(window.setTimeout(() => setConfettiBurst(false), 3800));
      }, 4500)
    );
  };

  // Deterministic spin calculation: winning index aligns under top pointer (12 o'clock) every time
  const handleSpinClick = () => {
    if (isSpinning || items.length === 0) return;

    const sliceAngle = 360 / items.length;
    // Extra full spins (5-7 full rotations) for dramatic tension
    const extraFullRotations = (5 + Math.floor(Math.random() * 3)) * 360;
    // Choose random winning index
    const winningIdx = Math.floor(Math.random() * items.length);
    const chosenOption = items[winningIdx];

    // In SVG layout, slice i center is at i * sliceAngle.
    // For slice i to end up at 0 deg (12 o'clock), the wheel's orientation modulo 360 must be (360 - i * sliceAngle) % 360.
    const targetNormalized = (360 - ((winningIdx * sliceAngle) % 360)) % 360;
    const currentNormalized = ((rotation % 360) + 360) % 360;
    const delta = (targetNormalized - currentNormalized + 360) % 360;
    // Subtle jitter inside the wedge (±20% of slice width) so it feels natural, never landing outside winning wedge
    const jitter = (Math.random() - 0.5) * (sliceAngle * 0.4);
    const nextRotation = rotation + extraFullRotations + delta + jitter;

    // Broadcast to partner if paired
    if (pair?.id && channelRef.current) {
      void channelRef.current.send({
        type: "broadcast",
        event: "spin-wheel",
        payload: { targetRotation: nextRotation, winner: chosenOption, winningIndex: winningIdx },
      });
    }

    executeSpin(nextRotation, chosenOption, winningIdx);
  };

  // Save to Memory Vault
  const handleSaveToVault = async () => {
    if (!winner || !pair?.id || savedToVault) return;
    try {
      const { error } = await supabase.from("shared_moments").insert({
        pair_id: pair.id,
        created_by: user?.id,
        title: `🎡 The Wheel Spoke: ${winner.fullTitle}`,
        description: `Fate settled tonight's decision for ${activePreset.name}. No vetoes allowed! ♡`,
        moment_date: new Date().toISOString().split("T")[0],
      });
      if (error) throw error;
      setSavedToVault(true);
      toast.success("Date plan saved to your Shared Wall!");
    } catch (err) {
      console.error(err);
      toast.error("Couldn't save to Shared Wall right now.");
    }
  };

  // Wheel Geometry
  const size = 360;
  const cx = size / 2;
  const cy = size / 2;
  const r = cx - 14;
  const sliceAngle = 360 / items.length;

  return (
    <div className="min-h-screen bg-[#FFF4F7] text-[#2D1F2D] flex flex-col transition-colors selection:bg-[#E8527D] selection:text-white sanctuary-page-pane">
      <Navigation />

      <main className="w-full max-w-5xl mx-auto px-5 sm:px-8 pt-20 pb-28 lg:pb-16 flex-1 flex flex-col items-center">
        
        {/* Clean Header (Zero slop parlor pills) */}
        <div className="text-center space-y-2.5 max-w-2xl mx-auto mb-6">
          <h1 className="text-3xl sm:text-4xl md:text-5xl font-heading font-bold text-[#1F1619] tracking-[-0.03em]">
            Pairfect Roulette
          </h1>

          <p className="text-sm sm:text-base text-[#59474C] leading-relaxed max-w-xl mx-auto">
            Can&apos;t decide what to eat, watch, or do? Spin the wheel together.{" "}
            <span className="font-semibold text-[#E8527D]">No arguing — the wheel decides.</span>
          </p>

          {pair && partnerOnline && (
            <p className="inline-flex items-center gap-2 text-xs font-semibold text-emerald-700">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span>
                {(partner?.display_name || "Partner")
                  .trim()
                  .toLowerCase()
                  .replace(/\b\w/g, (c) => c.toUpperCase())}{" "}
                is watching live
              </span>
            </p>
          )}
        </div>

        {/* Refined Segmented Preset Selector */}
        <div className="w-full max-w-4xl mb-8">
          <div className="flex items-center justify-start md:justify-center gap-2 overflow-x-auto py-2.5 px-3 no-scrollbar">
            {PRESETS.map((preset) => {
              const isActive = activePreset.id === preset.id && !isCustomMode;
              return (
                <button
                  key={preset.id}
                  onClick={() => handleSelectPreset(preset)}
                  disabled={isSpinning}
                  className={`flex items-center gap-1.5 px-4 py-2 rounded-2xl text-xs font-semibold transition-all shrink-0 cursor-pointer ${
                    isActive
                      ? "bg-[#E8527D] text-white shadow-md shadow-[#E8527D]/25 ring-2 ring-[#E8527D]/20 font-bold"
                      : "bg-white/90 hover:bg-white text-[#2D1F2D] border border-[#F5CAD6] hover:border-[#E8527D]/40 shadow-2xs"
                  }`}
                >
                  <span className="text-sm">{preset.icon}</span>
                  <span>{preset.name}</span>
                  {preset.isPlusOnly && !isPlus && (
                    <PikaIcon icon={LockCloseDuoStrokeIcon} size={13} className={isActive ? "text-white/90" : "text-[#E8527D]"} />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* The Main Stage (Wheel + Decree Card) */}
        <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-8 items-start max-w-4xl">
          
          {/* LEFT: Physical Astrolabe Wheel Card */}
          <div className="lg:col-span-7 flex flex-col items-center justify-center p-6 sm:p-8 rounded-[32px] bg-[#FFFDFB] border border-[#F5CAD6] shadow-xl relative paper-grain overflow-hidden">
            
            {/* Dynamic Brass Pointer Needle with Mechanical Tick Physics */}
            <motion.div
              className="absolute top-2 left-1/2 -translate-x-1/2 z-30 flex flex-col items-center pointer-events-none drop-shadow-md"
              animate={
                isSpinning
                  ? {
                      rotate: [0, -14, 7, -12, 8, -5, 0],
                      transition: {
                        repeat: Infinity,
                        duration: 0.14,
                        ease: "easeInOut",
                      },
                    }
                  : winner
                  ? {
                      rotate: [14, -5, 0],
                      transition: { type: "spring", stiffness: 450, damping: 15 },
                    }
                  : { rotate: 0 }
              }
              style={{ transformOrigin: "14px 4px" }}
            >
              <svg width="28" height="34" viewBox="0 0 28 34" fill="none">
                <path
                  d="M14 34L2 10C-1 5 2 0 8 0H20C26 0 29 5 26 10L14 34Z"
                  fill="url(#brass-grad)"
                  stroke="#7A4E2D"
                  strokeWidth="1.5"
                />
                <circle cx="14" cy="9" r="4" fill="#FFF2D6" />
                <defs>
                  <linearGradient id="brass-grad" x1="0" y1="0" x2="28" y2="34" gradientUnits="userSpaceOnUse">
                    <stop stopColor="#F9D976" />
                    <stop offset="0.5" stopColor="#E0A948" />
                    <stop offset="1" stopColor="#B37C22" />
                  </linearGradient>
                </defs>
              </svg>
            </motion.div>

            {/* Wheel Stage with Balanced 360° Depth & Static Bezel (Shadow never rotates or skews!) */}
            <div className="relative w-full max-w-[290px] sm:max-w-[355px] aspect-square flex items-center justify-center mt-3">
              {/* Concentric Ambient Shadow — anchored 360° around the wheel */}
              <div
                className="absolute inset-0 rounded-full pointer-events-none"
                style={{
                  boxShadow:
                    "0 0 0 1px rgba(180, 140, 120, 0.22), 0 10px 32px -4px rgba(139, 92, 73, 0.16), 0 2px 8px rgba(139, 92, 73, 0.08), inset 0 2px 6px rgba(255, 255, 255, 0.8)",
                }}
              />

              {/* Outer Static Antique Brass Rim Casing */}
              <div
                className="absolute -inset-2.5 rounded-full pointer-events-none"
                style={{
                  border: "2px solid rgba(212, 175, 55, 0.35)",
                  boxShadow: "inset 0 1px 3px rgba(255, 255, 255, 0.9), 0 4px 16px rgba(139, 92, 73, 0.08)",
                }}
              />

              {/* Dynamic Motion Energy Aura while spinning */}
              {isSpinning && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: [0.35, 0.7, 0.35], scale: [0.98, 1.02, 0.98] }}
                  transition={{ repeat: Infinity, duration: 0.9, ease: "easeInOut" }}
                  className="absolute -inset-3.5 rounded-full pointer-events-none"
                  style={{
                    background: "radial-gradient(circle, rgba(232, 82, 125, 0.16) 40%, transparent 72%)",
                  }}
                />
              )}

              {/* Celebratory Particle Burst on Win */}
              <AnimatePresence>
                {confettiBurst && (
                  <div className="absolute inset-0 pointer-events-none z-30 flex items-center justify-center overflow-visible">
                    {Array.from({ length: 24 }).map((_, i) => {
                      const angle = (i / 24) * 360;
                      const rad = (angle * Math.PI) / 180;
                      const dist = 110 + (i % 3) * 35;
                      const dx = dist * Math.cos(rad);
                      const dy = dist * Math.sin(rad);
                      const icons = ["♥", "✦", "★", "💖", "✨", "🌸"];
                      const icon = icons[i % icons.length];
                      const colors = ["#FF6B95", "#E8527D", "#E0A948", "#F9D976", "#B82B54"];
                      const color = colors[i % colors.length];

                      return (
                        <motion.div
                          key={`burst-${i}`}
                          initial={{ x: 0, y: 0, scale: 0.2, opacity: 1, rotate: 0 }}
                          animate={{
                            x: dx,
                            y: dy + 20,
                            scale: [0.2, 1.3, 0.8],
                            opacity: [1, 1, 0],
                            rotate: (i * 47) % 360,
                          }}
                          transition={{
                            duration: 1.8 + (i % 4) * 0.3,
                            ease: [0.22, 1, 0.36, 1],
                          }}
                          className="absolute font-bold select-none"
                          style={{ color, fontSize: i % 2 === 0 ? "18px" : "13px" }}
                        >
                          {icon}
                        </motion.div>
                      );
                    })}
                  </div>
                )}
              </AnimatePresence>

              {/* The Rotating Wheel Disc (Clean, strictly NO rotating box-shadows!) */}
              <div
                className="w-full h-full rounded-full transition-transform ease-out will-change-transform cursor-pointer select-none"
                onClick={!isSpinning ? handleSpinClick : undefined}
                title={!isSpinning ? "Click or tap to spin the wheel!" : undefined}
                style={{
                  transform: `rotate(${rotation}deg)`,
                  transitionDuration: isSpinning ? "4500ms" : "0ms",
                  transitionTimingFunction: "cubic-bezier(0.12, 0.95, 0.28, 1.0)",
                }}
              >
                <svg viewBox={`0 0 ${size} ${size}`} className="w-full h-full select-none">
                  {/* Antique Outer Rim */}
                  <circle
                    cx={cx}
                    cy={cy}
                    r={cx - 3}
                    fill="#F2E6DC"
                    stroke="#D9C2B2"
                    strokeWidth="4"
                  />
                  <circle
                    cx={cx}
                    cy={cy}
                    r={cx - 8}
                    fill="none"
                    stroke="#C8AA96"
                    strokeWidth="1"
                    strokeDasharray="4 6"
                  />

                  {/* Wheel Wedges */}
                  {items.map((item, idx) => {
                    const mid = idx * sliceAngle;
                    const startAngle = mid - sliceAngle / 2;
                    const endAngle = mid + sliceAngle / 2;

                    const radStart = ((startAngle - 90) * Math.PI) / 180;
                    const radEnd = ((endAngle - 90) * Math.PI) / 180;

                    const x1 = cx + r * Math.cos(radStart);
                    const y1 = cy + r * Math.sin(radStart);
                    const x2 = cx + r * Math.cos(radEnd);
                    const y2 = cy + r * Math.sin(radEnd);

                    const pathData = `M ${cx} ${cy} L ${x1} ${y1} A ${r} ${r} 0 0 1 ${x2} ${y2} Z`;
                    const theme = PALETTE[idx % PALETTE.length];
                    const isWinnerSlice = !isSpinning && winner && winningIndex === idx;

                    // Smart Spoke Typography: Text is NEVER upside down!
                    // Slices on bottom half (90° to 270° inclusive) flip 180° with swapped radial offsets so emoji is always near rim
                    const normalizedMid = (mid % 360 + 360) % 360;
                    const isFlipped = normalizedMid >= 90 && normalizedMid <= 270;

                    return (
                      <g key={idx}>
                        {/* Wedge fill */}
                        <path
                          d={pathData}
                          fill={isWinnerSlice ? "#FFE8F0" : theme.fill}
                          stroke={isWinnerSlice ? "#E8527D" : "#E0CDBC"}
                          strokeWidth={isWinnerSlice ? "3" : "1.5"}
                        />

                        {/* Winner wedge highlight halo */}
                        {isWinnerSlice && (
                          <path
                            d={pathData}
                            fill="rgba(232, 82, 125, 0.12)"
                            stroke="#FF6B95"
                            strokeWidth="3.5"
                            className="animate-pulse"
                          />
                        )}

                        {/* Wedge spoke group rotated to slice mid angle */}
                        <g transform={`rotate(${mid}, ${cx}, ${cy})`}>
                          <g transform={`translate(${cx}, ${cy - r * 0.62})`}>
                            <g transform={isFlipped ? "rotate(180)" : "rotate(0)"}>
                              <text
                                x="0"
                                y={isFlipped ? "10" : "-10"}
                                textAnchor="middle"
                                fontSize="16"
                                dominantBaseline="central"
                              >
                                {item.emoji}
                              </text>
                              <text
                                x="0"
                                y={isFlipped ? "-8" : "10"}
                                textAnchor="middle"
                                fill={isWinnerSlice ? "#B82B54" : theme.text}
                                fontSize="12"
                                fontWeight={isWinnerSlice ? "900" : "700"}
                                fontFamily="sans-serif"
                                letterSpacing="0.02em"
                                dominantBaseline="central"
                              >
                                {item.label}
                              </text>
                            </g>
                          </g>
                        </g>
                      </g>
                    );
                  })}

                  {/* Outer Perimeter Brass Rivets / Pegs */}
                  {items.map((_, pIdx) => {
                    const pAngle = pIdx * sliceAngle - sliceAngle / 2;
                    const pRad = ((pAngle - 90) * Math.PI) / 180;
                    const pegDistance = cx - 5.5;
                    const px = cx + pegDistance * Math.cos(pRad);
                    const py = cy + pegDistance * Math.sin(pRad);
                    return (
                      <g key={`peg-${pIdx}`}>
                        <circle cx={px} cy={py} r="3" fill="#D4AF37" stroke="#7A4E2D" strokeWidth="1" />
                        <circle cx={px - 0.7} cy={py - 0.7} r="1" fill="#FFF9E6" />
                      </g>
                    );
                  })}

                  {/* Golden Center Brass Collar */}
                  <circle cx={cx} cy={cy} r="46" fill="#EBD5C2" stroke="#BFA28E" strokeWidth="2" />
                </svg>
              </div>

              {/* Central Wax Seal SPIN Button with Idle Glow Ring & Tactile Press */}
              <div className="absolute z-20 flex items-center justify-center">
                {/* Idle pulse ring when ready to spin */}
                {!isSpinning && (
                  <motion.div
                    animate={{ scale: [1, 1.15, 1], opacity: [0.45, 0, 0.45] }}
                    transition={{ repeat: Infinity, duration: 2.2, ease: "easeInOut" }}
                    className="absolute w-20 h-20 sm:w-24 sm:h-24 rounded-full bg-rose-400/30 pointer-events-none"
                  />
                )}

                <button
                  type="button"
                  onClick={handleSpinClick}
                  disabled={isSpinning}
                  className="relative w-16 h-16 sm:w-22 sm:h-22 rounded-full bg-gradient-to-br from-[#FF6B95] via-[#E8527D] to-[#B82B54] text-white flex flex-col items-center justify-center border-4 border-[#FFFDFB] cursor-pointer hover:scale-105 active:scale-95 transition-all disabled:opacity-90 group select-none shadow-lg"
                  style={{
                    boxShadow:
                      "0 0 0 3px rgba(250, 247, 242, 0.9), 0 8px 24px rgba(232, 82, 125, 0.4), inset 0 2px 4px rgba(255, 255, 255, 0.4)",
                  }}
                >
                  <span className="font-heading font-black text-xs tracking-widest uppercase text-white/95">
                    {isSpinning ? "SPINNING" : "SPIN"}
                  </span>
                  <Heart
                    className={`w-4 h-4 fill-white text-white mt-0.5 transition-transform ${
                      isSpinning ? "animate-spin" : "group-hover:scale-120"
                    }`}
                  />
                </button>
              </div>
            </div>

            {/* Bottom Bar: Option count + Sound Toggle */}
            <div className="w-full flex items-center justify-between mt-6 pt-4 border-t border-[#EAD8CD] text-xs text-[#6E5564]">
              <span className="text-[10px] font-mono uppercase tracking-wider">
                {items.length} Options on Wheel
              </span>
              <button
                onClick={() => setSoundEnabled(!soundEnabled)}
                className="inline-flex items-center gap-1.5 text-xs text-[#6E5564] hover:text-[#2D1F2D] transition-colors cursor-pointer"
              >
                {soundEnabled ? <Volume2 className="w-4 h-4 text-[#E8527D]" /> : <VolumeX className="w-4 h-4" />}
                <span>{soundEnabled ? "Audio clicks on" : "Muted"}</span>
              </button>
            </div>
          </div>

          {/* RIGHT: Fate's Decree Parchment Card */}
          <div className="lg:col-span-5 flex flex-col space-y-6">
            
            {/* Result / Prompt Card */}
            <AnimatePresence mode="wait">
              {winner ? (
                <motion.div
                  key="winner-decree"
                  initial={{ opacity: 0, scale: 0.92, y: 15 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  className="p-7 rounded-[32px] bg-white border border-[#F5CAD6] shadow-xl text-center space-y-4 paper-grain relative overflow-hidden"
                  style={{
                    boxShadow: "0 16px 40px rgba(232, 82, 125, 0.12)",
                  }}
                >
                  <p className="text-xs font-sans font-semibold tracking-wide text-[#E8527D]">
                    Tonight&apos;s pick
                  </p>

                  <div className="space-y-1 py-1">
                    <span className="text-4xl block mb-2">{winner.emoji}</span>
                    <h3 className="text-2xl sm:text-3xl font-heading font-bold tracking-tight text-[#2D1F2D] leading-snug">
                      {winner.fullTitle}
                    </h3>
                  </div>

                  <p className="font-sans text-sm font-medium text-[#E8527D]">
                    No arguing — the wheel has decided for tonight.
                  </p>

                  <div className="pt-3 flex flex-col gap-2.5">
                    <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5">
                      <button
                        onClick={handleSpinClick}
                        disabled={isSpinning}
                        className="btn-journal-ghost w-full py-2.5 px-4 text-xs font-bold flex items-center justify-center gap-1.5"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Spin Again</span>
                      </button>

                      <button
                        onClick={() => {
                          setVetoUsed(true);
                          handleSpinClick();
                        }}
                        disabled={isSpinning || vetoUsed}
                        className="btn-journal-ghost w-full py-2.5 px-4 text-xs font-bold flex items-center justify-center gap-1.5 disabled:opacity-40"
                        title={vetoUsed ? "Veto already used for this session" : "Playful couple rule: 1 free veto per night!"}
                      >
                        <span>{vetoUsed ? "Veto Used ♡" : "Use Veto (1x) 🚫"}</span>
                      </button>
                    </div>

                    {pair && (
                      <button
                        onClick={handleSaveToVault}
                        disabled={savedToVault}
                        className={`w-full py-2.5 px-4 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                          savedToVault
                            ? "bg-rose-100 text-[#E8527D] border border-[#F5CAD6]"
                            : "btn-journal shadow-xs"
                        }`}
                      >
                        {savedToVault ? (
                          <>
                            <CheckCircle2 className="w-3.5 h-3.5 text-[#E8527D]" />
                            <span>Saved to Shared Wall!</span>
                          </>
                        ) : (
                          <>
                            <Save className="w-3.5 h-3.5" />
                            <span>Save to Shared Wall</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>
                </motion.div>
              ) : (
                <div className="p-7 rounded-[32px] bg-white/80 border border-[#F5CAD6] text-center space-y-3 paper-grain shadow-sm">
                  <div className="w-12 h-12 rounded-2xl bg-rose-50 text-[#E8527D] flex items-center justify-center mx-auto">
                    <Sparkles className="w-6 h-6" />
                  </div>
                  <h3 className="font-heading text-2xl font-bold tracking-tight text-[#2D1F2D]">
                    Fate is Waiting...
                  </h3>
                  <p className="text-xs text-[#6E5564] leading-relaxed max-w-xs mx-auto">
                    Tap the center <strong className="text-[#E8527D]">SPIN</strong> button to settle tonight's adventure together.
                  </p>
                </div>
              )}
            </AnimatePresence>

            {/* Curated Chalkboard / Option Manager */}
            <div className="p-6 rounded-[28px] bg-[#FFFDFB] border border-[#F5CAD6] space-y-4 paper-grain shadow-xs">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="font-heading font-bold text-sm text-[#2D1F2D]">Wheel Slices</h4>
                  <p className="text-[11px] text-[#6E5564]">{activePreset.tagline}</p>
                </div>
                {isCustomMode && (
                  <button
                    onClick={handleResetToPreset}
                    disabled={isSpinning}
                    className="text-[10px] font-mono text-[#E8527D] hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    <RefreshCw className="w-3 h-3" />
                    <span>Reset</span>
                  </button>
                )}
              </div>

              {/* Add custom item input */}
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Add custom option (e.g. Thai Food)..."
                  value={customInput}
                  onChange={(e) => setCustomInput(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleAddCustom()}
                  disabled={isSpinning}
                  className="flex-1 bg-white border border-[#EAD8CD] rounded-xl px-3.5 py-2 text-xs text-[#2D1F2D] placeholder:text-stone-400 focus:outline-none focus:ring-1 focus:ring-[#E8527D]"
                />
                <button
                  onClick={handleAddCustom}
                  disabled={isSpinning || !customInput.trim()}
                  className="btn-journal py-2 px-3 text-xs flex items-center justify-center shrink-0 cursor-pointer disabled:opacity-50"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>

              {/* Chip list */}
              <div className="max-h-52 overflow-y-auto space-y-1.5 pr-1 no-scrollbar">
                {items.map((it, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white text-xs border border-[#EAD8CD]/70 shadow-2xs"
                  >
                    <div className="flex items-center gap-2 truncate">
                      <span>{it.emoji}</span>
                      <span className="font-medium text-[#2D1F2D] truncate">{it.fullTitle}</span>
                    </div>
                    {items.length > 2 && (
                      <button
                        onClick={() => handleRemoveItem(idx)}
                        disabled={isSpinning}
                        className="text-stone-400 hover:text-rose-600 transition-colors cursor-pointer p-0.5"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>

          </div>

        </div>

        {/* ─── PLUS PAYWALL MODAL ─── */}
        <PlusPaywallModal
          isOpen={isPaywallOpen}
          onClose={() => setIsPaywallOpen(false)}
          featureTitle="Chaos Mode Wheel"
          featureDescription="Spicy couple challenges and playful dares for both partners."
        />

      </main>
    </div>
  );
}
