"use client";

import React, { useEffect, useState, useCallback } from "react";
import { useAuth } from "@/components/providers/auth-provider";
import { createClient } from "@/lib/supabase/client";
import Navigation from "@/components/navigation";
import { format } from "date-fns";
import { Loader2, Heart } from "lucide-react";
import { PikaIcon } from "@pikaicons/react";
import {
  BookmarkDuoStrokeIcon,
  EnvelopeDuoStrokeIcon,
  HeartDuoStrokeIcon,
  MultipleCrossCancelDuoStrokeIcon,
  RefreshDuoStrokeIcon,
  SparkleAi01DuoStrokeIcon,
} from "@pikaicons/core-free";
import { motion, AnimatePresence } from "framer-motion";
import { CoupleBeansMascot } from "@/components/couple-mascot";
import { UnpairedPrompt } from "@/components/unpaired-prompt";
import type { GratitudePaperTint } from "@/lib/gratitude-paper";

const EASE_OUT: [number, number, number, number] = [0.23, 1, 0.32, 1];

interface GratitudeNote {
  id: string;
  pair_id?: string;
  user_id: string;
  content: string;
  paper_tint?: GratitudePaperTint | null;
  created_at: string;
}

interface PaperTint {
  id: GratitudePaperTint;
  label: string;
  swatch: string;
  slipBg: string;
  slipBorder: string;
  crease: string;
  paperSurface: string;
}

const PAPER_TINTS: PaperTint[] = [
  {
    id: "blush",
    label: "Blush",
    swatch: "#FBCFE0",
    slipBg: "#FFF0F4",
    slipBorder: "#F3BAC9",
    crease: "rgba(232, 82, 125, 0.14)",
    paperSurface: "linear-gradient(180deg, #FFFDFD 0%, #FFF3F6 100%)",
  },
  {
    id: "cream",
    label: "Cotton",
    swatch: "#F5E9D6",
    slipBg: "#FFFDF7",
    slipBorder: "#E5D5BC",
    crease: "rgba(154, 118, 82, 0.14)",
    paperSurface: "linear-gradient(180deg, #FFFDF9 0%, #FAF3E6 100%)",
  },
  {
    id: "honey",
    label: "Honey",
    swatch: "#FCE7A9",
    slipBg: "#FFFBEB",
    slipBorder: "#EED794",
    crease: "rgba(180, 130, 42, 0.14)",
    paperSurface: "linear-gradient(180deg, #FFFDF5 0%, #FEF6DC 100%)",
  },
  {
    id: "sage",
    label: "Sage",
    swatch: "#CBE5D1",
    slipBg: "#F3FAF5",
    slipBorder: "#BBD9C2",
    crease: "rgba(62, 128, 88, 0.13)",
    paperSurface: "linear-gradient(180deg, #FBFDFB 0%, #EFF8F2 100%)",
  },
  {
    id: "sky",
    label: "Sky",
    swatch: "#C6DFFF",
    slipBg: "#F2F8FF",
    slipBorder: "#BCD5F7",
    crease: "rgba(79, 134, 247, 0.13)",
    paperSurface: "linear-gradient(180deg, #FCFDFE 0%, #EEF5FF 100%)",
  },
];

const WARM_PROMPTS = [
  "Thank you for...",
  "You made me smile today when...",
  "I love how you always...",
];

/**
 * Deterministic natural stacking inside the curved lower chamber of the glass jar.
 * Renders generous folded pastel paper slips so even 2-5 notes feel warm and tactile.
 */
function getFoldedSlipPose(index: number) {
  const perRow = 3;
  const row = Math.floor(index / perRow);
  const col = index % perRow;

  const s1 = Math.sin((index + 1) * 19.31) * 43758.5453;
  const s2 = Math.cos((index + 1) * 41.77) * 43758.5453;
  const s3 = Math.sin((index + 1) * 73.19) * 43758.5453;

  const r1 = s1 - Math.floor(s1);
  const r2 = s2 - Math.floor(s2);
  const r3 = s3 - Math.floor(s3);

  const baseLeft = 18 + col * 24 + (row % 2 === 1 ? 6 : 0);
  const left = Math.max(12, Math.min(64, baseLeft + (r1 * 10 - 5)));
  const bottom = Math.min(138, 12 + row * 17 + r2 * 6);
  const rotate = Math.round(r3 * 28 - 14);

  return { left, bottom, rotate };
}

function getNoteTint(note: GratitudeNote): PaperTint {
  return PAPER_TINTS.find(tint => tint.id === note.paper_tint) || PAPER_TINTS[0];
}

function formatName(raw?: string | null): string {
  const clean = raw?.trim();
  if (!clean) return "Partner";
  return clean.replace(/\b\w/g, (c) => c.toUpperCase());
}

/**
 * Handcrafted Glass Apothecary Gratitude Jar
 * Sculpted flared glass collar, tapered natural cork stopper, braided twine with
 * dangling keepsake tag, curved glass reflections, and layered folded pastel slips.
 */
function ApothecaryGlassJar({
  notes,
  shaking,
  drawing,
  droppedTint,
  onDraw,
}: {
  notes: GratitudeNote[];
  shaking: boolean;
  drawing: boolean;
  droppedTint: PaperTint | null;
  onDraw: () => void;
}) {
  const isInteractive = notes.length > 0 && !shaking && !drawing;

  return (
    <div className="relative flex flex-col items-center pt-3 pb-2 select-none">
      {/* Subtle warm candlelit aura behind the glass vessel */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-10 left-1/2 -translate-x-1/2 w-56 h-56 rounded-full bg-gradient-to-b from-[#FFE2EC]/70 via-[#FFF2DC]/50 to-transparent blur-2xl"
      />

      <motion.button
        type="button"
        onClick={onDraw}
        disabled={!isInteractive}
        aria-label={
          notes.length > 0
            ? "Tap jar to draw a random gratitude note"
            : "Your gratitude jar is waiting for its first note"
        }
        className={`relative w-[244px] h-[312px] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E8527D] rounded-3xl ${
          isInteractive ? "cursor-pointer group" : "cursor-default"
        }`}
        animate={
          shaking
            ? {
                x: [0, -7, 7, -6, 5, -3, 2, 0],
                rotate: [0, -3.2, 3, -2.4, 2, -1, 0],
              }
            : drawing
            ? { y: [0, -5, 0] }
            : { y: 0, x: 0, rotate: 0 }
        }
        whileHover={isInteractive ? { y: -3 } : undefined}
        transition={{ duration: 0.72, ease: "easeInOut" }}
      >
        {/* 1. Natural Tapered Cork Stopper (lifts playfully when drawing or dropping) */}
        <motion.div
          aria-hidden="true"
          animate={
            drawing || droppedTint
              ? { y: -18, rotate: -6 }
              : { y: 0, rotate: 0 }
          }
          transition={{ type: "spring", stiffness: 320, damping: 22 }}
          className="absolute top-[4px] left-1/2 -translate-x-1/2 z-10 w-[96px] h-[34px]"
        >
          <svg viewBox="0 0 96 34" className="w-full h-full drop-shadow-xs" fill="none">
            <defs>
              <linearGradient id="jarCorkGrad" x1="0" y1="0" x2="96" y2="34" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#CFA67C" />
                <stop offset="52%" stopColor="#B38458" />
                <stop offset="100%" stopColor="#8F633C" />
              </linearGradient>
            </defs>
            {/* Tapered cork silhouette */}
            <path
              d="M 10 5 C 10 2.5, 16 1, 48 1 C 80 1, 86 2.5, 86 5 L 80 31 C 80 32.5, 72 33.5, 48 33.5 C 24 33.5, 16 32.5, 16 31 Z"
              fill="url(#jarCorkGrad)"
              stroke="#7A5230"
              strokeWidth="1.2"
            />
            {/* Top cork ellipse highlight */}
            <ellipse cx="48" cy="5.5" rx="35" ry="3.2" fill="#E3C19C" opacity="0.55" />
            {/* Organic cork grain flecks */}
            <circle cx="28" cy="15" r="1.4" fill="#6F4929" opacity="0.32" />
            <circle cx="42" cy="21" r="1.8" fill="#6F4929" opacity="0.24" />
            <circle cx="62" cy="14" r="1.3" fill="#6F4929" opacity="0.28" />
            <circle cx="70" cy="23" r="1.6" fill="#6F4929" opacity="0.25" />
            <circle cx="34" cy="26" r="1.1" fill="#F2D7B8" opacity="0.38" />
            <circle cx="55" cy="19" r="1.2" fill="#F2D7B8" opacity="0.35" />
          </svg>
        </motion.div>

        {/* 2. Falling Folded Slip Animation (when dropping a new note) */}
        <AnimatePresence>
          {droppedTint && (
            <motion.div
              key="dropping-slip"
              initial={{ y: -56, x: 10, scale: 1.15, rotate: -14, opacity: 0 }}
              animate={{
                y: [ -56, 36, 178 ],
                x: [ 10, 0, -4 ],
                scale: [ 1.15, 0.96, 0.85 ],
                rotate: [ -14, 18, -8 ],
                opacity: [ 0, 1, 1 ],
              }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.72, ease: EASE_OUT }}
              className="pointer-events-none absolute top-[22px] left-1/2 -translate-x-1/2 z-25 w-14 h-7 rounded-[6px] border shadow-md flex items-center justify-center"
              style={{
                backgroundColor: droppedTint.slipBg,
                borderColor: droppedTint.slipBorder,
              }}
            >
              <div className="w-full h-px" style={{ backgroundColor: droppedTint.crease }} />
            </motion.div>
          )}
        </AnimatePresence>

        {/* 3. Rising Drawn Slip Animation (when picking a random memory) */}
        <AnimatePresence>
          {drawing && (
            <motion.div
              key="rising-slip"
              initial={{ y: 175, scale: 0.75, rotate: -10, opacity: 0 }}
              animate={{ y: -38, scale: 1.25, rotate: 6, opacity: 1 }}
              exit={{ opacity: 0, y: -56 }}
              transition={{ duration: 0.65, ease: EASE_OUT }}
              className="pointer-events-none absolute top-[20px] left-1/2 -translate-x-1/2 z-25 w-16 h-9 rounded-lg bg-[#FFFDF7] border border-[#E5D5BC] shadow-lg flex items-center justify-center"
            >
              <div className="w-full h-px bg-rose-200/70" />
            </motion.div>
          )}
        </AnimatePresence>

        {/* 4. Glass Jar Back Silhouette + Warm Interior */}
        <svg
          viewBox="0 0 244 312"
          className="absolute inset-0 w-full h-full pointer-events-none z-10"
          fill="none"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="jarGlassFill" x1="32" y1="42" x2="212" y2="296" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.82" />
              <stop offset="45%" stopColor="#FFF9FB" stopOpacity="0.52" />
              <stop offset="100%" stopColor="#FCE7EF" stopOpacity="0.68" />
            </linearGradient>
            <linearGradient id="jarRimGrad" x1="66" y1="30" x2="178" y2="30" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#F5D7E1" />
              <stop offset="50%" stopColor="#FFFFFF" />
              <stop offset="100%" stopColor="#EBC6D3" />
            </linearGradient>
          </defs>

          {/* Soft contact shadow on desk */}
          <ellipse cx="122" cy="297" rx="84" ry="11" fill="#8C4960" opacity="0.16" />

          {/* Main sculpted glass body: flared collar -> rounded shoulders -> curved jar wall -> sturdy base */}
          <path
            d="M 76 38
               L 168 38
               L 168 56
               C 168 68, 206 76, 208 112
               L 208 256
               C 208 282, 188 294, 158 294
               L 86 294
               C 56 294, 36 282, 36 256
               L 36 112
               C 38 76, 76 68, 76 56 Z"
            fill="url(#jarGlassFill)"
            stroke="#E7C2CF"
            strokeWidth="2.2"
          />

          {/* Thickened glass base curve */}
          <path
            d="M 48 268 C 56 284, 78 287, 122 287 C 166 287, 188 284, 196 268"
            stroke="#FFFFFF"
            strokeOpacity="0.8"
            strokeWidth="4"
            strokeLinecap="round"
          />

          {/* Flared glass mouth lip */}
          <rect
            x="66"
            y="29"
            width="112"
            height="13"
            rx="6.5"
            fill="url(#jarRimGrad)"
            stroke="#E3BAC8"
            strokeWidth="1.8"
          />
        </svg>

        {/* 5. Layered Folded Pastel Paper Slips resting inside the glass chamber */}
        <div
          aria-hidden="true"
          className="absolute left-[42px] right-[42px] top-[102px] bottom-[24px] z-20 overflow-hidden rounded-b-[42px]"
        >
          {notes.slice(0, 28).map((note, idx) => {
            const pose = getFoldedSlipPose(idx);
            const tint = getNoteTint(note);
            return (
              <motion.div
                key={note.id}
                className="absolute w-[58px] h-[28px] rounded-[7px] border shadow-[0_3px_8px_-2px_rgba(88,46,62,0.16)] flex flex-col justify-center overflow-hidden"
                style={{
                  left: `${pose.left}%`,
                  bottom: `${pose.bottom}px`,
                  backgroundColor: tint.slipBg,
                  borderColor: tint.slipBorder,
                  rotate: `${pose.rotate}deg`,
                }}
                animate={
                  shaking
                    ? {
                        y: [0, -20 - (idx % 3) * 8, 0],
                        x: [0, idx % 2 === 0 ? 9 : -9, 0],
                        rotate: [
                          pose.rotate,
                          pose.rotate + (idx % 2 === 0 ? 18 : -18),
                          pose.rotate,
                        ],
                      }
                    : { y: 0, x: 0, rotate: pose.rotate }
                }
                transition={{ duration: 0.72, delay: idx * 0.015, ease: "easeInOut" }}
              >
                {/* Authentic center paper fold crease */}
                <div className="w-full h-px" style={{ backgroundColor: tint.crease }} />
                <div
                  className="mx-auto mt-1 w-6 h-[2px] rounded-full opacity-45"
                  style={{ backgroundColor: tint.slipBorder }}
                />
              </motion.div>
            );
          })}

          {notes.length === 0 && (
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-4">
              <p className="text-xs font-medium text-[#8C6878]">
                Drop your first note inside
              </p>
            </div>
          )}
        </div>

        {/* 6. Front Glass Specular Reflections + Warm Twine Neck Ribbon & Heart Tag */}
        <svg
          viewBox="0 0 244 312"
          className="absolute inset-0 w-full h-full pointer-events-none z-30"
          fill="none"
          aria-hidden="true"
        >
          {/* Left curved glass specular reflection */}
          <path
            d="M 52 108 C 51 94, 62 82, 76 74"
            stroke="#FFFFFF"
            strokeOpacity="0.82"
            strokeWidth="4"
            strokeLinecap="round"
          />
          <path
            d="M 50 124 L 50 242 C 50 256, 56 266, 66 272"
            stroke="#FFFFFF"
            strokeOpacity="0.62"
            strokeWidth="4.5"
            strokeLinecap="round"
          />
          {/* Subtle right rim glint */}
          <path
            d="M 194 128 L 194 236"
            stroke="#FFFFFF"
            strokeOpacity="0.38"
            strokeWidth="2.5"
            strokeLinecap="round"
          />

          {/* Natural braided twine wrapped around the jar neck */}
          <path
            d="M 73 51 Q 122 57 171 51"
            stroke="#C79E74"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
          <path
            d="M 74 56 Q 122 62 170 56"
            stroke="#AE8258"
            strokeWidth="2.6"
            strokeLinecap="round"
          />

          {/* Delicate twine cord + dangling keepsake heart tag */}
          <path
            d="M 152 58 Q 160 72 162 82"
            stroke="#B4885E"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          <g transform="translate(148, 80) rotate(10)">
            <rect
              x="0"
              y="0"
              width="30"
              height="38"
              rx="6"
              fill="#FFFDF9"
              stroke="#E6C9B0"
              strokeWidth="1.3"
            />
            <circle cx="15" cy="7" r="2.2" fill="#E8527D" opacity="0.25" />
            <circle cx="15" cy="7" r="1" fill="#B4885E" />
            <path
              d="M 15 24.5 C 14.8 24.5 9.2 21 9.2 17.6 C 9.2 15.6 10.8 14.2 12.6 14.2 C 13.7 14.2 14.5 14.8 15 15.6 C 15.5 14.8 16.3 14.2 17.4 14.2 C 19.2 14.2 20.8 15.6 20.8 17.6 C 20.8 21 15.2 24.5 15 24.5 Z"
              fill="#E8527D"
            />
            <text
              x="15"
              y="33"
              textAnchor="middle"
              fill="#7A5665"
              fontSize="6.5"
              fontWeight="700"
              letterSpacing="0.06em"
            >
              OURS
            </text>
          </g>
        </svg>
      </motion.button>

      {/* Quiet glass-jar caption */}
      <p className="text-xs font-medium text-[#6E495B] mt-1">
        {notes.length === 0
          ? "Ready for your first keepsake"
          : notes.length === 1
          ? "1 folded note inside · Tap jar to draw"
          : `${notes.length} folded notes inside · Tap jar to draw`}
      </p>
    </div>
  );
}

function GratitudeJarContent() {
  const { user, pair: authPair, partner, loading } = useAuth();
  const pair = user && authPair?.status === "active" &&
    (authPair.user_a_id === user.id || authPair.user_b_id === user.id)
    ? authPair
    : null;
  const supabase = createClient();

  const [notes, setNotes] = useState<GratitudeNote[]>([]);
  const [fetching, setFetching] = useState(true);
  const [message, setMessage] = useState("");
  const [selectedTintId, setSelectedTintId] = useState<string>(PAPER_TINTS[0].id);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loadError, setLoadError] = useState(false);

  // Archive Drawer & Filters state
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [filterAuthor, setFilterAuthor] = useState<"all" | "me" | "partner">("all");
  const [filterYear, setFilterYear] = useState<string>("all");

  // Animation triggers
  const [shaking, setShaking] = useState(false);
  const [drawing, setDrawing] = useState(false);
  const [activeNote, setActiveNote] = useState<GratitudeNote | null>(null);
  const [droppedTint, setDroppedTint] = useState<PaperTint | null>(null);

  const selectedTint =
    PAPER_TINTS.find((t) => t.id === selectedTintId) || PAPER_TINTS[0];
  const partnerDisplayName = formatName(partner?.display_name);

  const fetchNotes = useCallback(async () => {
    if (!pair) return;
    try {
      const res = await fetch(`/api/gratitude?pairId=${pair.id}`);
      if (!res.ok) throw new Error("Failed to load gratitude notes");
      const data = (await res.json()) as GratitudeNote[];
      if (!Array.isArray(data)) throw new Error("Invalid gratitude response");
      setNotes(data);
      setLoadError(false);
    } catch (e) {
      setLoadError(true);
      console.error(e);
    } finally {
      setFetching(false);
    }
  }, [pair]);

  useEffect(() => {
    if (!loading && pair) {
      const initialFetch = setTimeout(() => {
        void fetchNotes();
      }, 0);
      const ch = supabase
        .channel(`gratitude-jar-V3-${pair.id}`)
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "gratitude_entries",
            filter: `pair_id=eq.${pair.id}`,
          },
          () => {
            void fetchNotes();
          }
        )
        .subscribe();
      return () => {
        clearTimeout(initialFetch);
        supabase.removeChannel(ch);
      };
    }
  }, [loading, pair, fetchNotes, supabase]);

  const handleDropNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim() || !pair || !user || submitting) return;
    setSubmitting(true);
    setError(null);
    const tintAtDrop = selectedTint;
    try {
      const res = await fetch("/api/gratitude", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          pairId: pair.id,
          content: message.trim(),
          paperTint: tintAtDrop.id,
        }),
      });

      const result = (await res.json()) as {
        note?: GratitudeNote;
        error?: string;
      };
      if (!res.ok || result.error || !result.note) {
        throw new Error(result.error || "Failed to drop note");
      }

      setDroppedTint(tintAtDrop);
      setMessage("");

      setTimeout(() => {
        setShaking(true);
        setTimeout(() => setShaking(false), 550);
      }, 480);

      await fetchNotes();
      setTimeout(() => setDroppedTint(null), 950);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to drop note.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDrawNote = () => {
    if (notes.length === 0 || shaking || drawing) return;
    setShaking(true);
    setActiveNote(null);

    setTimeout(() => {
      setShaking(false);
      setDrawing(true);
      setTimeout(() => {
        setDrawing(false);
        const randomNote = notes[Math.floor(Math.random() * notes.length)];
        setActiveNote(randomNote);
      }, 650);
    }, 680);
  };

  const filteredNotes = notes.filter((n) => {
    if (filterAuthor === "me" && n.user_id !== user?.id) return false;
    if (filterAuthor === "partner" && n.user_id === user?.id) return false;
    if (filterYear !== "all") {
      const year = new Date(n.created_at).getFullYear().toString();
      if (year !== filterYear) return false;
    }
    return true;
  });

  const availableYears = Array.from(
    new Set(notes.map((n) => new Date(n.created_at).getFullYear().toString()))
  )
    .sort()
    .reverse();

  const recentPreviewNotes = notes.slice(0, 2);
  const activeTint = activeNote ? getNoteTint(activeNote) : null;

  if (loading || (pair && fetching)) {
    return (
      <div
        className="min-h-screen flex items-center justify-center sanctuary-page-pane"
        style={{ background: "var(--bg)" }}
      >
        <Navigation />
        <Loader2 className="w-5 h-5 text-[var(--seal-red)] animate-spin" />
      </div>
    );
  }

  if (!pair) {
    return (
      <UnpairedPrompt
        title="Gratitude Jar"
        description="Fold little paper notes of appreciation, drop them in your shared glass jar, and draw random memories on cozy evenings. Connect your partner to start filling your jar."
        icon={Heart}
      />
    );
  }

  return (
    <div
      className="relative min-h-screen sanctuary-page-pane"
      style={{ background: "var(--bg)" }}
    >
      <Navigation />

      <main className="max-w-5xl mx-auto px-5 sm:px-8 pt-20 pb-28 lg:pb-16 space-y-8">
        {loadError && (
          <div role="alert" className="rounded-xl border border-rose-200 bg-white p-3 text-sm text-rose-900">
            Could not load your notes.
            <button type="button" onClick={fetchNotes} className="ml-2 underline">Try again</button>
          </div>
        )}
        {/* Clean Editorial Header with Pairfect Bean IP (Zero slop kicker or clipart box) */}
        <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[var(--border)]/70 pb-5">
          <div className="flex items-center gap-4">
            <CoupleBeansMascot
              className="w-16 h-12 mx-0 shrink-0 hidden sm:flex"
              interactive
            />
            <div className="space-y-1 text-left">
              <h1 className="font-heading font-bold text-3xl sm:text-4xl tracking-[-0.03em] text-[#24141E] leading-tight">
                The Gratitude Jar
              </h1>
              <p className="text-sm text-[#573846]">
                Fold small moments of appreciation into your shared jar and open one whenever you need warmth.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setArchiveOpen(true)}
            className="self-start sm:self-center inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white border border-[#F5CAD6] text-xs font-semibold text-[#24141E] hover:border-[#E8527D]/60 hover:text-[#E8527D] transition-colors shadow-2xs cursor-pointer shrink-0"
          >
            <PikaIcon icon={BookmarkDuoStrokeIcon} size={15} className="text-[#E8527D]" />
            <span>Read all ({notes.length})</span>
          </button>
        </header>

        {/* BALANCED TWO-COLUMN SANCTUARY DESK */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-stretch">
          {/* LEFT COLUMN: Sculpted Glass Apothecary Jar */}
          <section className="lg:col-span-6 rounded-[28px] bg-gradient-to-b from-[#FFFDFD] via-[#FFF6F9] to-[#FFEBF0] border border-[#F5CAD6] p-6 sm:p-8 flex flex-col items-center justify-between shadow-[0_14px_34px_-16px_rgba(180,62,99,0.16)]">
            <ApothecaryGlassJar
              notes={notes}
              shaking={shaking}
              drawing={drawing}
              droppedTint={droppedTint}
              onDraw={handleDrawNote}
            />

            <div className="flex flex-wrap items-center justify-center gap-3 mt-6 w-full">
              <motion.button
                type="button"
                onClick={handleDrawNote}
                disabled={notes.length === 0 || shaking || drawing}
                whileHover={notes.length > 0 ? { scale: 1.02, y: -1 } : undefined}
                whileTap={notes.length > 0 ? { scale: 0.97 } : undefined}
                className="px-6 py-3 rounded-full bg-gradient-to-b from-[#EC5884] to-[#D43B68] text-white text-sm font-semibold tracking-tight shadow-[0_10px_24px_-8px_rgba(212,59,104,0.5)] inline-flex items-center gap-2 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed transition-opacity"
              >
                <PikaIcon icon={SparkleAi01DuoStrokeIcon} size={16} />
                <span>
                  {shaking || drawing ? "Unfolding a note..." : "Pick a random memory"}
                </span>
              </motion.button>
            </div>
          </section>

          {/* RIGHT COLUMN: Drawn Memory Card + Warm Stationery Composer + Recent Peek */}
          <div className="lg:col-span-6 flex flex-col gap-5 justify-between">
            {/* Drawn Active Note (Unfolded Cotton Paper Slip) */}
            <AnimatePresence mode="wait">
              {activeNote && activeTint && (
                <motion.div
                  key={activeNote.id}
                  initial={{ scale: 0.95, opacity: 0, y: 14 }}
                  animate={{ scale: 1, opacity: 1, y: 0 }}
                  exit={{ scale: 0.96, opacity: 0, y: 8 }}
                  transition={{ duration: 0.35, ease: EASE_OUT }}
                  className="relative rounded-[26px] border border-[#E5D5BC] p-6 shadow-[0_18px_40px_-14px_rgba(92,56,34,0.18)] overflow-hidden"
                  style={{
                    background: activeTint.paperSurface,
                    borderColor: activeTint.slipBorder,
                  }}
                >
                  {/* Subtle center fold crease line */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 top-1/2 h-px bg-[#DFCBB0]/45"
                  />

                  <div className="relative z-10 space-y-4">
                    <div className="flex items-center justify-between text-xs font-medium text-[#7C5A46] border-b border-[#E8D8C2] pb-2.5">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-[#8A1C2D]">
                        <PikaIcon icon={HeartDuoStrokeIcon} size={14} />
                        From {activeNote.user_id === user?.id ? "You" : partnerDisplayName}
                      </span>
                      <span className="tabular-nums">
                        {format(new Date(activeNote.created_at), "MMMM d, yyyy")}
                      </span>
                    </div>

                    <p className="font-sans font-medium text-lg text-[#2A1D17] leading-relaxed whitespace-pre-wrap py-1">
                      &ldquo;{activeNote.content}&rdquo;
                    </p>

                    <div className="flex items-center justify-between pt-2.5 border-t border-[#E8D8C2]">
                      <button
                        type="button"
                        onClick={handleDrawNote}
                        disabled={notes.length < 2 || shaking || drawing}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#8A1C2D] hover:text-[#D43B68] transition-colors cursor-pointer disabled:opacity-40"
                      >
                        <PikaIcon icon={RefreshDuoStrokeIcon} size={14} />
                        <span>Draw another</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setActiveNote(null)}
                        className="text-xs font-semibold text-[#5C4438] hover:text-[#24141E] transition-colors cursor-pointer"
                      >
                        Fold &amp; return to jar
                      </button>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Tactile Keepsake Composer */}
            <form
              onSubmit={handleDropNote}
              className="rounded-[28px] bg-white border border-[#F5CAD6] p-6 space-y-4 shadow-[0_12px_30px_-14px_rgba(180,62,99,0.14)]"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-heading font-bold text-xl tracking-[-0.02em] text-[#24141E]">
                    Drop a note inside
                  </h2>
                  <p className="text-xs text-[#6E495B] mt-0.5">
                    Pick a paper slip tint and write something for {partnerDisplayName} to find later.
                  </p>
                </div>

                {/* Pastel Paper Slip Color Picker */}
                <div
                  className="flex items-center gap-1.5"
                  role="radiogroup"
                  aria-label="Choose paper slip color"
                >
                  {PAPER_TINTS.map((tint) => {
                    const active = tint.id === selectedTintId;
                    return (
                      <button
                        key={tint.id}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        aria-label={`${tint.label} paper`}
                        title={`${tint.label} paper`}
                        onClick={() => setSelectedTintId(tint.id)}
                        className={`w-6 h-6 rounded-full border transition-transform cursor-pointer ${
                          active
                            ? "ring-2 ring-[#E8527D] ring-offset-2 scale-110 border-white"
                            : "border-black/10 hover:scale-105"
                        }`}
                        style={{ backgroundColor: tint.swatch }}
                      />
                    );
                  })}
                </div>
              </div>

              {/* Tinted Stationery Textarea (Pure Roobert, zero cursive, zero browser resize handle) */}
              <div
                className="rounded-2xl border p-4 transition-colors duration-200"
                style={{
                  background: selectedTint.paperSurface,
                  borderColor: selectedTint.slipBorder,
                }}
              >
                <textarea
                  required
                  rows={4}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder={`What are you grateful for about ${partnerDisplayName} today?`}
                  className="w-full bg-transparent resize-none font-sans text-[15px] leading-relaxed text-[#24141E] placeholder:text-[#8C6878]/80 focus:outline-none"
                />

                {/* Quiet one-tap warm prompt starters when empty */}
                {!message.trim() && (
                  <div className="flex flex-wrap items-center gap-1.5 pt-2.5 border-t border-black/[0.06]">
                    {WARM_PROMPTS.map((starter) => (
                      <button
                        key={starter}
                        type="button"
                        onClick={() => setMessage(`${starter} `)}
                        className="text-[11.5px] font-medium text-[#6E495B] hover:text-[#E8527D] bg-white/75 hover:bg-white px-2.5 py-1 rounded-full border border-black/[0.06] transition-colors cursor-pointer"
                      >
                        {starter}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {error && (
                <p className="text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-4 py-2.5">
                  {error}
                </p>
              )}

              <motion.button
                type="submit"
                disabled={submitting || !message.trim()}
                whileHover={message.trim() && !submitting ? { scale: 1.01 } : undefined}
                whileTap={message.trim() && !submitting ? { scale: 0.985 } : undefined}
                className="w-full py-3.5 px-6 rounded-full bg-gradient-to-b from-[#EC5884] to-[#D43B68] text-white text-sm font-semibold tracking-tight shadow-[0_10px_24px_-8px_rgba(212,59,104,0.45)] inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed transition-opacity"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Folding note...</span>
                  </>
                ) : (
                  <>
                    <PikaIcon icon={EnvelopeDuoStrokeIcon} size={16} />
                    <span>Fold &amp; drop into jar</span>
                  </>
                )}
              </motion.button>
            </form>

            {/* Recent Keepsakes Peek (Balances the right column cleanly when no note is open) */}
            {!activeNote && recentPreviewNotes.length > 0 && (
              <div className="rounded-[24px] bg-[#FFF8FA] border border-[#F5CAD6]/80 p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-heading font-bold text-sm text-[#24141E]">
                    Recently folded
                  </h3>
                  <button
                    type="button"
                    onClick={() => setArchiveOpen(true)}
                    className="text-xs font-semibold text-[#E8527D] hover:underline cursor-pointer"
                  >
                    View all {notes.length}
                  </button>
                </div>

                <div className="space-y-2.5">
                  {recentPreviewNotes.map(note => {
                    const tint = getNoteTint(note);
                    const isMine = note.user_id === user?.id;
                    return (
                      <button
                        key={note.id}
                        type="button"
                        onClick={() => setActiveNote(note)}
                        className="w-full text-left rounded-2xl border p-3.5 transition-all hover:-translate-y-0.5 hover:shadow-xs cursor-pointer space-y-1"
                        style={{
                          backgroundColor: tint.slipBg,
                          borderColor: tint.slipBorder,
                        }}
                      >
                        <div className="flex items-center justify-between text-[11px] font-medium text-[#7A5665]">
                          <span>{isMine ? "You" : partnerDisplayName}</span>
                          <span className="tabular-nums">
                            {format(new Date(note.created_at), "MMM d")}
                          </span>
                        </div>
                        <p className="text-sm font-medium text-[#24141E] line-clamp-2 leading-snug">
                          &ldquo;{note.content}&rdquo;
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      </main>

      {/* Archive Drawer Slide-over */}
      <AnimatePresence>
        {archiveOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/35 backdrop-blur-xs z-50 flex justify-end"
            onClick={() => setArchiveOpen(false)}
          >
            <motion.div
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "spring", stiffness: 360, damping: 32 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md bg-[#FFF9FB] h-full shadow-2xl flex flex-col border-l border-[#F5CAD6] overflow-hidden"
            >
              {/* Drawer Header */}
              <div className="p-6 border-b border-[#F5CAD6]/80 flex items-center justify-between bg-white">
                <div>
                  <h2 className="font-heading font-bold text-xl tracking-[-0.02em] text-[#24141E]">
                    Jar Archive
                  </h2>
                  <p className="text-xs text-[#6E495B] mt-0.5">
                    Every note you&apos;ve folded together ({notes.length})
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setArchiveOpen(false)}
                  aria-label="Close archive"
                  className="w-9 h-9 rounded-full border border-[#F5CAD6] flex items-center justify-center text-[#573846] hover:text-[#24141E] hover:bg-[#FFF0F4] transition-colors cursor-pointer"
                >
                  <PikaIcon icon={MultipleCrossCancelDuoStrokeIcon} size={16} />
                </button>
              </div>

              {/* Clean Segmented Author Filter */}
              <div className="px-6 py-3.5 bg-[#FFF4F7] border-b border-[#F5CAD6]/70 flex items-center justify-between gap-3">
                <div className="inline-flex items-center p-1 rounded-full bg-white border border-[#F5CAD6]">
                  {(
                    [
                      { id: "all", label: "Everyone" },
                      { id: "me", label: "You" },
                      { id: "partner", label: partnerDisplayName },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setFilterAuthor(opt.id)}
                      className={`px-3 py-1 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                        filterAuthor === opt.id
                          ? "bg-[#E8527D] text-white"
                          : "text-[#573846] hover:text-[#24141E]"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                {availableYears.length > 1 && (
                  <select
                    value={filterYear}
                    onChange={(e) => setFilterYear(e.target.value)}
                    aria-label="Filter by year"
                    className="bg-white border border-[#F5CAD6] rounded-full px-3 py-1 text-xs font-semibold text-[#24141E] focus:outline-none"
                  >
                    <option value="all">All years</option>
                    {availableYears.map((y) => (
                      <option key={y} value={y}>
                        {y}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              {/* Note Slips List */}
              <div className="p-6 overflow-y-auto flex-1 space-y-3.5">
                {filteredNotes.length === 0 ? (
                  <div className="text-center py-14 text-[#6E495B] space-y-2">
                    <PikaIcon
                      icon={BookmarkDuoStrokeIcon}
                      size={28}
                      className="mx-auto text-[#E8527D]/50"
                    />
                    <p className="text-sm font-medium">No notes match this filter yet.</p>
                  </div>
                ) : (
                  filteredNotes.map(note => {
                    const isMine = note.user_id === user?.id;
                    const tint = getNoteTint(note);
                    return (
                      <div
                        key={note.id}
                        className="p-4 rounded-2xl border space-y-2 shadow-2xs"
                        style={{
                          backgroundColor: tint.slipBg,
                          borderColor: tint.slipBorder,
                        }}
                      >
                        <div className="flex items-center justify-between text-[11px] font-semibold text-[#7A5665]">
                          <span>{isMine ? "You" : partnerDisplayName}</span>
                          <span className="tabular-nums">
                            {format(new Date(note.created_at), "MMM d, yyyy")}
                          </span>
                        </div>
                        <p className="font-sans text-sm font-medium text-[#24141E] leading-relaxed whitespace-pre-wrap">
                          &ldquo;{note.content}&rdquo;
                        </p>
                      </div>
                    );
                  })
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function GratitudeJarPage() {
  const { user, pair } = useAuth();
  const pairId = pair?.status === "active" ? pair.id : "unpaired";
  return <GratitudeJarContent key={`${user?.id || "guest"}:${pairId}`} />;
}
