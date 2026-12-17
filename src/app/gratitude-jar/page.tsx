"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "@/components/providers/auth-provider";
import { usePartnerPresence } from "@/components/providers/partner-presence";
import { createClient } from "@/lib/supabase/client";
import Navigation from "@/components/navigation";
import { format } from "date-fns";
import { Loader2, X, Heart, BookOpen } from "lucide-react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { UnpairedPrompt } from "@/components/unpaired-prompt";
import { GratitudeRitual } from "@/components/rituals/gratitude-ritual";
import type { GratitudeNote, PaperTint } from "@/lib/gratitude-paper";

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
      const res = await fetch(`/api/gratitude?pairId=${encodeURIComponent(pairId)}`, { signal });
      if (!res.ok) throw new Error("Could not load the jar.");
      const data = await res.json();
      if (!Array.isArray(data)) throw new Error("Invalid gratitude response.");
      if (signal?.aborted || request.current !== id) return;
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

  async function saveNote(text: string, paperTint: PaperTint): Promise<GratitudeNote> {
    const signal = scope.current?.signal;
    if (!pairId || !signal || signal.aborted) throw new Error("Could not drop your note. Try again.");
    const response = await fetch("/api/gratitude", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pairId, content: text, paperTint }),
      signal,
    });
    const result = await response.json();
    if (!response.ok || !result.note) throw new Error("Could not drop your note. Try again.");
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
      <main className="mx-auto max-w-[860px] px-5 pt-21 sm:pt-23 pb-36">
        <header className="mb-3 sm:mb-6 text-center">
          <h1 className="text-3xl sm:text-4xl font-semibold text-[var(--ink-dark)]">The Gratitude Jar</h1>
        </header>
        {loadError && (
          <div role="alert" className="my-4 flex justify-center gap-3 text-sm">
            {loadError} <button type="button" onClick={() => void fetchNotes()} className="underline cursor-pointer">Retry</button>
          </div>
        )}
        <GratitudeRitual key={pairId} notes={notes} userId={user?.id} partnerName={partner?.display_name || "your partner"}
          onSave={saveNote} onRead={(note) => {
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
                  <h2 className="text-xl font-bold text-[var(--ink-dark)]">Jar Archive</h2>
                  <p className="text-xs text-[var(--ink-mid)] font-mono">All your saved slips of love</p>
                </div>
                <button
                  onClick={() => setArchiveOpen(false)}
                  aria-label="Close archive"
                  className="p-2 rounded-xl text-[var(--ink-mid)] hover:bg-black/5 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Filters */}
              <div className="p-4 bg-[var(--muted)] border-b border-[var(--border-mid)] flex items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-1.5">
                  <span className="text-[9px] uppercase tracking-wider text-[var(--ink-light)]">Author</span>
                  <select
                    value={filterAuthor}
                    onChange={(e) => setFilterAuthor(e.target.value as typeof filterAuthor)}
                    className="bg-[var(--bg-secondary)] border border-[var(--border-mid)] rounded-lg px-2.5 py-1 text-xs focus:outline-none"
                  >
                    <option value="all">Everyone</option>
                    <option value="me">Only Me</option>
                    <option value="partner">Only Partner</option>
                  </select>
                </div>

                {availableYears.length > 1 && (
                  <div className="flex items-center gap-1.5">
                    <span className="text-[9px] uppercase tracking-wider text-[var(--ink-light)]">Year</span>
                    <select
                      value={filterYear}
                      onChange={(e) => setFilterYear(e.target.value)}
                      className="bg-[var(--bg-secondary)] border border-[var(--border-mid)] rounded-lg px-2.5 py-1 text-xs focus:outline-none"
                    >
                      <option value="all">All Time</option>
                      {availableYears.map((y) => (
                        <option key={y} value={y}>{y}</option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              {/* Note Slips List */}
              <div className="p-6 overflow-y-auto flex-1 space-y-4">
                {filteredNotes.length === 0 ? (
                  <div className="text-center py-12 text-[var(--ink-light)] space-y-2">
                    <BookOpen className="w-8 h-8 mx-auto opacity-50" />
                    <p className="text-xs font-mono">No notes match your filters.</p>
                  </div>
                ) : (
                  filteredNotes.map((note) => {
                    const isMine = note.user_id === user?.id;
                    return (
                      <div
                        key={note.id}
                        className="paper-grain material-note p-4 rounded-2xl border border-[var(--border-warm)] bg-[var(--bg-secondary)] space-y-2 relative"
                      >
                        <div className="flex items-center justify-between text-[8px] text-[var(--ink-light)] uppercase tracking-wider">
                          <span>{isMine ? "You" : (partner?.display_name || "Partner")}</span>
                          <span>{format(new Date(note.created_at), "MMM d, yyyy")}</span>
                        </div>
                        <p className="text-base text-[var(--ink-dark)] leading-relaxed">
                          {note.content}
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
