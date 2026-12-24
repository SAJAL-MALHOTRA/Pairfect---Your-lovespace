"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "@/components/providers/auth-provider";
import { usePartnerPresence } from "@/components/providers/partner-presence";
import { createClient } from "@/lib/supabase/client";
import Navigation from "@/components/navigation";
import { format } from "date-fns";
import { Loader2, Heart } from "lucide-react";
import { PikaIcon } from "@pikaicons/react";
import {
  BookmarkDuoStrokeIcon,
  MultipleCrossCancelDuoStrokeIcon,
} from "@pikaicons/core-free";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { UnpairedPrompt } from "@/components/unpaired-prompt";
import { GratitudeRitual } from "@/components/rituals/gratitude-ritual";
import { noteTint, paperTints, type GratitudeNote, type PaperTint } from "@/lib/gratitude-paper";
import { trackRitualCompleted } from "@/lib/analytics";

function GratitudeJarContent() {
  const { user, pair, partner, loading } = useAuth();
  const { shareMoment } = usePartnerPresence();
  const supabase = useMemo(() => createClient(), []);
  const reduced = useReducedMotion();
  const pairId = user && pair?.status === "active" &&
    (pair.user_a_id === user.id || pair.user_b_id === user.id) ? pair.id : undefined;
  const request = useRef(0);
  const scope = useRef<AbortController | null>(null);
  const [collection, setCollection] = useState<{ pairId: string; notes: GratitudeNote[] }>();
  const notes = collection && collection.pairId === pairId ? collection.notes : [];
  const [loadedPair, setLoadedPair] = useState<string>();
  const [loadError, setLoadError] = useState<string>();
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [filterAuthor, setFilterAuthor] = useState<"all" | "me" | "partner">("all");
  const [filterYear, setFilterYear] = useState("all");

  const fetchNotes = useCallback(async (signal?: AbortSignal) => {
    if (!pairId) return;
    const id = ++request.current;
    try {
      const data: GratitudeNote[] = [];
      for (;;) {
        const res = await fetch(`/api/gratitude?pairId=${encodeURIComponent(pairId)}&offset=${data.length}`, { signal });
        if (!res.ok) throw new Error("Could not load the jar.");
        const page = await res.json();
        if (!Array.isArray(page)) throw new Error("Invalid gratitude response.");
        if (signal?.aborted || request.current !== id) return;
        data.push(...page);
        if (page.length < 100) break;
      }
      setCollection({ pairId, notes: data });
      setLoadError(undefined);
    } catch {
      if (!signal?.aborted && request.current === id) setLoadError("Could not load the jar. Try again.");
    } finally {
      if (!signal?.aborted && request.current === id) setLoadedPair(pairId);
    }
  }, [pairId]);

  useEffect(() => {
    if (loading || !pairId) return;
    const controller = new AbortController();
    scope.current = controller;
    queueMicrotask(() => {
      if (!controller.signal.aborted) void fetchNotes(controller.signal);
    });
    const channel = supabase.channel(`gratitude-jar-V3-${pairId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "gratitude_entries", filter: `pair_id=eq.${pairId}` }, () => fetchNotes(controller.signal))
      .subscribe();
    return () => {
      controller.abort();
      void supabase.removeChannel(channel);
    };
  }, [loading, pairId, fetchNotes, supabase]);

  const pending = useRef<{ draft: string; id: string } | null>(null);
  async function saveNote(text: string, paperTint: PaperTint): Promise<GratitudeNote> {
    const signal = scope.current?.signal;
    if (!pairId || !signal || signal.aborted) throw new Error("Could not drop your note. Try again.");
    const draft = JSON.stringify([user?.id, pairId, text, paperTint]);
    if (pending.current?.draft !== draft) pending.current = { draft, id: crypto.randomUUID() };
    const response = await fetch("/api/gratitude", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pairId, content: text, paperTint, requestId: pending.current.id }),
      signal,
    });
    const result = await response.json();
    if (!response.ok || !result.note) throw new Error("Could not drop your note. Try again.");
    pending.current = null;
    trackRitualCompleted("gratitude_dropped", { tint: paperTint });
    const note: GratitudeNote = result.note;
    if (!signal.aborted) {
      request.current++;
      setCollection((current) => ({
        pairId,
        notes: [note, ...(current?.pairId === pairId ? current.notes.filter((existing) => existing.id !== note.id) : [])],
      }));
      void fetchNotes(signal);
    }
    return note;
  }

  const filteredNotes = notes.filter((note) => {
    if (filterAuthor === "me" && note.user_id !== user?.id) return false;
    if (filterAuthor === "partner" && note.user_id === user?.id) return false;
    return filterYear === "all" || new Date(note.created_at).getFullYear().toString() === filterYear;
  });
  const availableYears = Array.from(new Set(notes.map((note) => new Date(note.created_at).getFullYear().toString())))
    .sort().reverse();

  if (loading || (pairId && pairId !== loadedPair)) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--bg)]">
        <Navigation />
        <Loader2 aria-label="Loading the jar" className="size-5 text-[var(--seal-red)] animate-spin" />
      </div>
    );
  }

  if (!pairId) {
    return (
      <UnpairedPrompt title="Gratitude Jar"
        description="Connect your partner to start filling your shared jar."
        icon={Heart} />
    );
  }

  return (
    <div className="relative min-h-screen bg-[var(--card)] font-sans sanctuary-page-pane">
      <Navigation />
      <div aria-hidden="true" className="pointer-events-none fixed inset-x-0 top-0 z-30 h-20 bg-[var(--card)] md:hidden" />
      <main className="mx-auto max-w-[860px] px-5 pt-20 sm:pt-23 pb-36">
        <header className="mb-2 sm:mb-6 text-center">
          <h1 className="text-3xl sm:text-4xl font-semibold text-[var(--ink-dark)]">The Gratitude Jar</h1>
        </header>
        {loadError && (
          <div role="alert" className="my-4 flex justify-center gap-3 text-sm">
            {loadError} <button type="button" onClick={() => void fetchNotes()} className="underline cursor-pointer">Retry</button>
          </div>
        )}
        <GratitudeRitual key={pairId} notes={notes} userId={user?.id} partnerName={partner?.display_name || "your partner"}
          onSave={saveNote} onRead={(note) => {
            trackRitualCompleted("gratitude_drawn", { is_partner_note: Boolean(user?.id && note.user_id !== user.id) });
            if (user?.id && note.user_id !== user.id) shareMoment("jar", note.id);
          }}
          onArchive={() => setArchiveOpen(true)} />
      </main>

      {/* Archive Drawer Slide-over */}
      <AnimatePresence>
        {archiveOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/40 backdrop-blur-sm z-[80] flex justify-end"
          >
            <motion.div
              initial={reduced ? false : { x: "100%" }}
              animate={{ x: 0 }}
              exit={reduced ? { opacity: 0 } : { x: "100%" }}
              transition={reduced ? { duration: 0 } : { type: "spring", stiffness: 350, damping: 32 }}
              className="w-full max-w-md bg-[var(--bg)] h-full shadow-2xl flex flex-col border-l border-[var(--border-mid)] overflow-hidden"
            >
              {/* Drawer Header */}
              <div className="p-6 border-b border-[var(--border-mid)] flex items-center justify-between">
                <div>
                  <h2 className="font-heading text-xl font-bold text-[#1F1619]">Jar Archive</h2>
                  <p className="text-xs text-[#736065] mt-0.5">Every folded keepsake you two have saved</p>
                </div>
                <button
                  onClick={() => setArchiveOpen(false)}
                  aria-label="Close archive"
                  className="p-2 rounded-full text-[#736065] hover:bg-black/5 cursor-pointer"
                >
                  <PikaIcon icon={MultipleCrossCancelDuoStrokeIcon} size={16} />
                </button>
              </div>

              {/* Filters */}
              <div className="px-6 py-3.5 bg-[#FAF6F0] border-b border-[var(--border-mid)] flex items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-medium text-[#736065]">From</span>
                  <select
                    value={filterAuthor}
                    onChange={(e) => setFilterAuthor(e.target.value as typeof filterAuthor)}
                    aria-label="Filter by author"
                    className="bg-white border border-[#E2D7C9] rounded-full px-3 py-1 text-xs font-semibold text-[#1F1619] focus:outline-none"
                  >
                    <option value="all">Both of you</option>
                    <option value="me">Only you</option>
                    <option value="partner">{partner?.display_name || "Partner"}</option>
                  </select>
                </div>

                {availableYears.length > 1 && (
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-medium text-[#736065]">Year</span>
                    <select
                      value={filterYear}
                      onChange={(e) => setFilterYear(e.target.value)}
                      aria-label="Filter by year"
                      className="bg-white border border-[#E2D7C9] rounded-full px-3 py-1 text-xs font-semibold text-[#1F1619] focus:outline-none"
                    >
                      <option value="all">All years</option>
                      {availableYears.map((y) => (
                        <option key={y} value={y}>{y}</option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              {/* Note Slips List (Preserving each note's chosen paper tint) */}
              <div className="p-6 overflow-y-auto flex-1 space-y-3.5">
                {filteredNotes.length === 0 ? (
                  <div className="text-center py-14 text-[#736065] space-y-2">
                    <PikaIcon icon={BookmarkDuoStrokeIcon} size={28} className="mx-auto text-[#9E213C]/55" />
                    <p className="text-sm font-medium">No notes match this filter yet.</p>
                  </div>
                ) : (
                  filteredNotes.map((note) => {
                    const isMine = note.user_id === user?.id;
                    const tint = paperTints[noteTint(note)];
                    return (
                      <div
                        key={note.id}
                        className="paper-grain p-4 rounded-2xl border space-y-2 shadow-2xs"
                        style={{
                          backgroundColor: tint.color,
                          borderColor: tint.edge,
                        }}
                      >
                        <div className="flex items-center justify-between text-xs font-semibold text-[#736065]">
                          <span>{isMine ? "You" : (partner?.display_name || "Partner")}</span>
                          <span className="font-normal tabular-nums">{format(new Date(note.created_at), "MMM d, yyyy")}</span>
                        </div>
                        <p className="font-sans text-[15px] text-[#1F1619] leading-relaxed whitespace-pre-wrap">
                          {note.unavailable ? "This note is unavailable. Try again later." : note.content}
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
