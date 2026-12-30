"use client";

import React, { useEffect, useState } from "react";
import { motion, AnimatePresence, MotionConfig } from "framer-motion";
import { Sparkles, Heart, Mail, Image as ImageIcon, Music, Smile, Camera, Flower2 } from "lucide-react";
import Link from "next/link";

interface OnThisDayMemory {
  memory_type: string;
  memory_id: string;
  preview_text: string;
  image_url: string | null;
  years_ago: number;
  memory_date: string;
}

const MEMORY_CONFIG: Record<string, { icon: typeof Heart; label: string; href: string; color: string }> = {
  moment:      { icon: ImageIcon, label: "Memory",       href: "/moments",       color: "text-sky-600" },
  letter:      { icon: Mail,      label: "Love Letter",  href: "/love-letter",   color: "text-rose-600" },
  gratitude:   { icon: Heart,     label: "Gratitude",    href: "/gratitude-jar", color: "text-emerald-600" },
  polaroid:    { icon: Camera,    label: "Polaroid",     href: "/photo-booth",   color: "text-violet-600" },
  photo_strip: { icon: Camera,    label: "Photo Strip",  href: "/photo-booth",   color: "text-indigo-600" },
  bouquet:     { icon: Flower2,   label: "Bouquet",      href: "/bouquet",       color: "text-pink-600" },
  mixtape:     { icon: Music,     label: "Mixtape",      href: "/mixtape",       color: "text-amber-600" },
  mood:        { icon: Smile,     label: "Mood Note",    href: "/checkin",       color: "text-blue-600" },
};

function getCacheKey(pairId: string): string {
  const d = new Date();
  return `pairfect_otd_${pairId}_${d.getFullYear()}_${d.getMonth()}_${d.getDate()}`;
}

export default function MemoryResurfacingCard({ pairId }: { pairId?: string }) {
  const [memories, setMemories] = useState<OnThisDayMemory[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    if (!pairId) return;
    let cancelled = false;
    const cacheKey = getCacheKey(pairId);

    (async () => {
      await Promise.resolve();
      if (cancelled) return;

      // Check localStorage date-key cache first
      try {
        const cached = localStorage.getItem(cacheKey);
        if (cached) {
          const parsed = JSON.parse(cached);
          if (Array.isArray(parsed)) {
            if (!cancelled) {
              setMemories(parsed);
              setLoaded(true);
            }
            return;
          }
        }
      } catch {
        // Ignore cache read errors
      }

      // Fetch from API
      try {
        const res = await fetch("/api/on-this-day");
        if (!res.ok) {
          if (!cancelled) setLoaded(true);
          return;
        }
        const data = await res.json();
        const mems = data.memories || [];
        if (!cancelled) setMemories(mems);

        // Cache for this day
        try {
          for (let i = 0; i < localStorage.length; i++) {
            const key = localStorage.key(i);
            if (key && key.startsWith("pairfect_otd_") && key !== cacheKey) {
              localStorage.removeItem(key);
            }
          }
          localStorage.setItem(cacheKey, JSON.stringify(mems));
        } catch {
          // Ignore cache write errors
        }
      } catch {
        // Silently fail — this is a bonus feature
      } finally {
        if (!cancelled) setLoaded(true);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [pairId]);

  // Don't render anything until loaded, and render nothing if no memories
  if (!loaded || memories.length === 0) return null;

  const topMemory = memories[0];
  const config = MEMORY_CONFIG[topMemory.memory_type] || MEMORY_CONFIG.moment;
  const Icon = config.icon;
  const hasMore = memories.length > 1;

  const yearsLabel = topMemory.years_ago === 1 ? "1 year ago today" : `${topMemory.years_ago} years ago today`;

  const memoryDate = new Date(topMemory.memory_date);
  const dateStr = memoryDate.toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });

  return (
    <MotionConfig reducedMotion="user">
      <AnimatePresence>
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
          className="relative overflow-hidden rounded-[22px] border border-[var(--border)] bg-[var(--paper-warm)] shadow-[0_2px_10px_rgba(36,20,18,0.04)]"
        >
          <div className="relative p-5 space-y-4">
            {/* Header */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-full bg-[#FFF2F6] border border-[var(--border)] flex items-center justify-center shrink-0">
                  <Sparkles aria-hidden="true" className="w-4 h-4 text-[var(--action)]" />
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] font-mono font-bold uppercase tracking-[0.1em] text-[var(--text-soft)]">
                    On This Day
                  </p>
                  <p className="font-heading font-bold text-sm text-[var(--action)] leading-tight truncate">
                    {yearsLabel} ♥
                  </p>
                </div>
              </div>
              <span className="text-xs font-mono text-[var(--text-soft)] shrink-0">
                {dateStr}
              </span>
            </div>

            {/* Primary Memory Card */}
            <Link
              href={config.href}
              className="block p-4 rounded-2xl bg-white border border-[var(--hairline)] hover:border-[var(--border)] transition-colors duration-150 cursor-pointer"
            >
              <div className="flex items-start gap-3">
                <div className={`w-9 h-9 rounded-full bg-[var(--bg-secondary)] flex items-center justify-center flex-shrink-0 ${config.color}`}>
                  <Icon aria-hidden="true" className="w-4.5 h-4.5" />
                </div>
                <div className="flex-1 min-w-0 space-y-1.5">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-mono font-bold uppercase tracking-wide px-2 py-0.5 rounded-full bg-[#FFF2F6] text-[var(--action)]">
                      {config.label}
                    </span>
                  </div>
                  <p className="font-sans font-medium text-[13px] text-[var(--text)] line-clamp-2 leading-relaxed">
                    {topMemory.preview_text ? `“${topMemory.preview_text}”` : <span className="italic text-[var(--text-soft)]">A special moment between you two</span>}
                  </p>
                </div>
              </div>
            </Link>

            {/* "View more" — only if multiple matches */}
            {hasMore && (
              <div className="space-y-2">
                <button
                  type="button"
                  aria-expanded={expanded}
                  onClick={() => setExpanded(!expanded)}
                  className="w-full min-h-11 inline-flex items-center justify-center rounded-xl text-xs font-mono font-bold uppercase tracking-wider text-[var(--action)] hover:text-[#B42555] hover:bg-[#FFF2F6] transition-colors cursor-pointer px-3"
                >
                  {expanded ? "Show less" : `+ ${memories.length - 1} more from this day`}
                </button>

                <AnimatePresence>
                  {expanded && (
                    <motion.div
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.2 }}
                      className="space-y-2"
                    >
                      {memories.slice(1).map((mem) => {
                        const mc = MEMORY_CONFIG[mem.memory_type] || MEMORY_CONFIG.moment;
                        const MIcon = mc.icon;
                        const yLabel = mem.years_ago === 1 ? "1 yr ago" : `${mem.years_ago} yrs ago`;
                        return (
                          <Link
                            key={mem.memory_id}
                            href={mc.href}
                            className="min-h-11 p-3 rounded-xl bg-white border border-[var(--hairline)] hover:border-[var(--border)] flex items-center gap-3 transition-colors cursor-pointer"
                          >
                            <div className={`w-7 h-7 rounded-full bg-[var(--bg-secondary)] flex items-center justify-center flex-shrink-0 ${mc.color}`}>
                              <MIcon aria-hidden="true" className="w-3.5 h-3.5" />
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="font-sans font-medium text-xs text-[var(--text)] truncate">
                                {mem.preview_text ? `“${mem.preview_text}”` : <span className="italic text-[var(--text-soft)]">A special moment</span>}
                              </p>
                            </div>
                            <span className="text-[11px] font-mono text-[var(--text-soft)] flex-shrink-0">
                              {yLabel}
                            </span>
                          </Link>
                        );
                      })}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )}
          </div>
        </motion.div>
      </AnimatePresence>
    </MotionConfig>
  );
}
