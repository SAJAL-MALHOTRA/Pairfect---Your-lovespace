"use client";

import React, { useEffect, useState, useMemo } from "react";
import { useAuth } from "@/components/providers/auth-provider";
import { createClient } from "@/lib/supabase/client";
import Navigation from "@/components/navigation";
import { UnpairedPrompt } from "@/components/unpaired-prompt";
import { Loader2, Search, Trash2 } from "lucide-react";
import { PikaIcon } from "@pikaicons/react";
import {
  ArrowRightDuoStrokeIcon,
  CameraDuoStrokeIcon,
  EnvelopeDuoStrokeIcon,
  HeartDuoStrokeIcon,
  SparkleAi01DuoStrokeIcon,
} from "@pikaicons/core-free";
import { CoupleBeansMascot } from "@/components/couple-mascot";
import { motion, AnimatePresence } from "framer-motion";
import Link from "next/link";
import Image from "next/image";
import { useSubscription } from "@/hooks/use-subscription";
import PlusPaywallModal from "@/components/plus-paywall-modal";
import { EncryptedMemoryImage } from "@/components/ui/encrypted-memory-image";

// Helper to extract plain text from letter content
function getLetterExcerpt(text: any, maxLen = 60): string {
  if (!text) return "";
  let raw = "";
  if (typeof text === "string") raw = text;
  else if (Array.isArray(text)) {
    const textObj = text.find((item: any) => item && item.type === "text" && item.value);
    if (textObj && textObj.value) raw = String(textObj.value);
    else raw = text.map((b: any) => (typeof b === "string" ? b : b?.value || "")).join(" ");
  } else if (typeof text === "object") {
    raw = text.content || text.text || "";
  }

  if (!raw || raw.startsWith("enc:")) {
    return "Encrypted letter ♡";
  }
  return raw.slice(0, maxLen) + (raw.length > maxLen ? "..." : "");
}

type MemoryType = "moment" | "photo" | "letter";

interface UnifiedMemory {
  id: string;
  type: MemoryType;
  sortDate: number;
  data: any;
  searchString: string;
}

export default function MomentsPage() {
  const { user, pair, loading } = useAuth();
  const { isPlus } = useSubscription();
  const supabase = createClient();
  
  const [memories, setMemories] = useState<UnifiedMemory[]>([]);
  const [fetching, setFetching] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeFilter, setActiveFilter] = useState<"all" | "photos" | "letters" | "moments">("all");
  const [isPaywallOpen, setIsPaywallOpen] = useState(false);

  useEffect(() => {
    if (!pair || loading) return;

    let cancelled = false;

    const fetchMemories = async () => {
      setFetching(true);
      try {
        const [momentsRes, stripsRes, lettersRes] = await Promise.all([
          supabase.from("shared_moments").select("*").eq("pair_id", pair.id),
          supabase.from("photo_strips").select("*, photo_strip_images(*)").eq("pair_id", pair.id),
          supabase.from("love_letters").select("*").eq("pair_id", pair.id)
        ]);

        if (cancelled) return;

        const unified: UnifiedMemory[] = [];

        if (momentsRes.data) {
          momentsRes.data.forEach((m: any) => {
            const date = new Date(m.created_at).getTime();
            unified.push({
              id: `m_${m.id}`,
              type: "moment",
              sortDate: date,
              data: m,
              searchString: `${m.title || ""} ${m.description || ""}`.toLowerCase(),
            });
          });
        }

        if (stripsRes.data) {
          stripsRes.data.forEach((s: any) => {
            const date = new Date(s.created_at).getTime();
            unified.push({
              id: `p_${s.id}`,
              type: "photo",
              sortDate: date,
              data: s,
              searchString: `${s.title || ""} ${s.caption || ""}`.toLowerCase(),
            });
          });
        }

        if (lettersRes.data) {
          lettersRes.data.forEach((l: any) => {
            const date = new Date(l.created_at).getTime();
            unified.push({
              id: `l_${l.id}`,
              type: "letter",
              sortDate: date,
              data: l,
              searchString: `letter`, // Letters are encrypted or complex, limited search
            });
          });
        }

        unified.sort((a, b) => b.sortDate - a.sortDate);
        setMemories(unified);
      } catch (err) {
        console.error("Error fetching memories:", err);
      } finally {
        if (!cancelled) setFetching(false);
      }
    };

    fetchMemories();
    return () => {
      cancelled = true;
    };
  }, [pair?.id, loading, supabase]);

  const handleRemoveItem = (id: string) => {
    setMemories((prev) => prev.filter((m) => m.data?.id !== id));
  };

  const filteredMemories = useMemo(() => {
    return memories.filter((m) => {
      if (activeFilter === "photos" && m.type !== "photo") return false;
      if (activeFilter === "letters" && m.type !== "letter") return false;
      if (activeFilter === "moments" && m.type !== "moment") return false;

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        if (!m.searchString.includes(q)) return false;
      }

      return true;
    });
  }, [memories, activeFilter, searchQuery]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--bg)] sanctuary-page-pane">
        <Navigation />
        <Loader2 className="w-5 h-5 text-[var(--burgundy)] animate-spin" />
      </div>
    );
  }

  if (!pair) {
    return (
      <UnpairedPrompt 
        title="Your Memory Vault" 
        description="Connect with your partner to build a shared vault of all your favorite memories, photos, and letters."
      />
    );
  }

  const containerVariants = {
    hidden: { opacity: 0 },
    show: {
      opacity: 1,
      transition: { staggerChildren: 0.05 }
    }
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 20 },
    show: { opacity: 1, y: 0, transition: { type: "spring" as const, stiffness: 300, damping: 24 } }
  };

  return (
    <div className="min-h-screen bg-[var(--bg)] flex flex-col items-center sanctuary-page-pane">
      <Navigation />

      <main className="w-full max-w-7xl mx-auto px-5 sm:px-8 pt-20 pb-28 lg:pb-20 space-y-12">
        
        {/* Header section */}
        <div className="flex flex-col md:flex-row md:items-center gap-5 text-center md:text-left">
          <CoupleBeansMascot className="w-20 h-14 shrink-0 mx-auto md:mx-0" interactive={false} />
          <div className="space-y-2">
            <h1 className="text-4xl md:text-5xl font-heading font-bold tracking-tight text-[var(--text)]">
              Every little thing, preserved together.
            </h1>
            <p className="text-sm md:text-base text-[var(--text-soft)] max-w-xl mx-auto md:mx-0 font-sans">
              Every letter you&apos;ve written, photostrip you&apos;ve taken, and moment you&apos;ve shared.
            </p>
            <p className="text-xs text-[var(--text-soft)] font-sans max-w-xl mx-auto md:mx-0 leading-relaxed">
              New photo strips are end-to-end encrypted on your device. Earlier photos stay in your private couple storage.
            </p>
          </div>
        </div>

        {/* ─── PERMANENT MEMORY WALL PLUS BANNER ─── */}
        {!isPlus && (
          <div className="rounded-2xl border border-[#FFD9E3] bg-gradient-to-r from-rose-50/70 via-stone-50/70 to-pink-50/70 p-4 md:p-5 flex flex-col sm:flex-row items-center justify-between gap-4 shadow-xs">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[var(--burgundy)]/10 text-[var(--burgundy)] flex items-center justify-center shrink-0">
                <PikaIcon icon={SparkleAi01DuoStrokeIcon} size={20} className="text-[#E8527D]" />
              </div>
              <div>
                <p className="text-xs font-semibold text-[var(--text)]">
                  Free Plan: 30-Day Memory Wall Storage
                </p>
                <p className="text-[11px] text-[var(--text-soft)] mt-0.5">
                  With Pairfect Plus, your photos and letters stay on your Memory Wall forever with print-quality downloads.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsPaywallOpen(true)}
              className="btn-journal py-2 px-4 text-xs font-sans font-semibold shrink-0 w-full sm:w-auto cursor-pointer inline-flex items-center justify-center gap-1.5"
            >
              <span>Keep Forever with Plus</span>
              <PikaIcon icon={ArrowRightDuoStrokeIcon} size={13} />
            </button>
          </div>
        )}

        {/* Filters and Search */}
        <div className="flex flex-col md:flex-row gap-4 items-center justify-between z-10 relative">
          <div className="flex gap-2 p-1 bg-[var(--paper-warm)] border border-[var(--border)] rounded-full shadow-sm overflow-x-auto w-full md:w-auto scrollbar-hide">
            {(["all", "photos", "letters", "moments"] as const).map((filter) => (
              <button
                key={filter}
                onClick={() => setActiveFilter(filter)}
                className={`px-4 py-2 rounded-full text-xs font-sans capitalize whitespace-nowrap transition-all cursor-pointer ${
                  activeFilter === filter
                    ? "bg-[var(--rose)]/20 text-[var(--burgundy)] font-semibold shadow-xs"
                    : "text-[var(--text-soft)] font-medium hover:bg-black/5"
                }`}
              >
                {filter}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2.5 w-full md:w-auto justify-between md:justify-end">
            <Link
              href="/fridge"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-[var(--paper-warm)] hover:bg-[var(--bg-secondary)] border border-[var(--border)] text-xs font-sans font-semibold text-[var(--burgundy)] shadow-sm transition-all cursor-pointer"
            >
              <PikaIcon icon={SparkleAi01DuoStrokeIcon} size={14} />
              <span>Note board · this device</span>
            </Link>
            <div className="relative w-full md:w-64">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--text-soft)]" />
              <input
                type="text"
                placeholder="Search memories..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-4 py-2.5 bg-[var(--paper-warm)] border border-[var(--border)] rounded-full text-sm font-sans focus:outline-none focus:ring-2 focus:ring-[var(--rose)] shadow-sm placeholder:text-[var(--text-soft)] text-[var(--text)]"
              />
            </div>
          </div>
        </div>

        {fetching ? (
          <div className="py-20 flex justify-center">
            <Loader2 className="w-6 h-6 text-[var(--burgundy)] animate-spin" />
          </div>
        ) : (
          <>
            {filteredMemories.length === 0 ? (
              <motion.div 
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="text-center py-20 px-4 bg-[var(--paper-warm)] border border-[var(--border)] rounded-[20px] shadow-sm paper-grain max-w-2xl mx-auto space-y-6"
              >
                <div className="w-16 h-16 rounded-full bg-[var(--rose)]/15 flex items-center justify-center mx-auto text-[var(--burgundy)]">
                  <PikaIcon icon={SparkleAi01DuoStrokeIcon} size={28} />
                </div>
                <h3 className="text-2xl font-heading font-bold tracking-tight text-[var(--text)]">
                  The vault is empty.
                </h3>
                <p className="text-sm text-[var(--text-soft)] font-sans max-w-md mx-auto">
                  Start filling your shared sanctuary with moments, letters, and photos. Every memory you create will live here.
                </p>
                <div className="flex flex-wrap gap-4 justify-center pt-4">
                  <Link href="/love-letter" className="btn-journal py-2 px-6 shadow-sm inline-flex items-center gap-2">
                    <PikaIcon icon={EnvelopeDuoStrokeIcon} size={16} /> Write a Letter
                  </Link>
                  <Link href="/photo-booth" className="btn-journal-ghost py-2 px-6 inline-flex items-center gap-2">
                    <PikaIcon icon={CameraDuoStrokeIcon} size={16} /> Take a Photo
                  </Link>
                </div>
              </motion.div>
            ) : (
              <motion.div 
                variants={containerVariants}
                initial="hidden"
                animate="show"
                className="columns-1 sm:columns-2 lg:columns-3 gap-6 space-y-6"
              >
                <AnimatePresence>
                  {filteredMemories.map((memory) => {
                    if (memory.type === "photo") {
                      return (
                        <motion.div key={memory.id} variants={itemVariants} layout className="break-inside-avoid">
                          <PhotoStripCard data={memory.data} onDelete={handleRemoveItem} />
                        </motion.div>
                      );
                    }
                    if (memory.type === "letter") {
                      return (
                        <motion.div key={memory.id} variants={itemVariants} layout className="break-inside-avoid">
                          <LetterCard data={memory.data} />
                        </motion.div>
                      );
                    }
                    if (memory.type === "moment") {
                      return (
                        <motion.div key={memory.id} variants={itemVariants} layout className="break-inside-avoid">
                          <MomentCard data={memory.data} />
                        </motion.div>
                      );
                    }
                    return null;
                  })}
                </AnimatePresence>
              </motion.div>
            )}
          </>
        )}

        <PlusPaywallModal
          isOpen={isPaywallOpen}
          onClose={() => setIsPaywallOpen(false)}
          featureTitle="Permanent Memory Wall"
          featureDescription="Keep all your photos, photo strips, and letters on your Memory Wall forever."
        />
      </main>
    </div>
  );
}

// --- Cards ---

function PhotoStripCard({ data, onDelete }: { data: any; onDelete?: (id: string) => void }) {
  const [isDeleting, setIsDeleting] = useState(false);
  const supabase = createClient();
  const images = data.photo_strip_images || [];
  const firstImg = images.sort((a: any, b: any) => a.position - b.position)[0];

  const handleDelete = async (e: React.MouseEvent) => {
    e.stopPropagation();
    const confirmed = window.confirm("Delete this photo strip and its encrypted files permanently?");
    if (!confirmed) return;
    setIsDeleting(true);
    try {
      // 1. Delete encrypted storage objects
      const storagePaths = images
        .map((img: any) => img.url)
        .filter((u: string) => u && !u.startsWith("data:") && !u.startsWith("http"));
      if (storagePaths.length > 0) {
        await supabase.storage.from("memories").remove(storagePaths);
      }
      // 2. Delete database records
      await supabase.from("photo_strips").delete().eq("id", data.id);
      onDelete?.(data.id);
    } catch (err) {
      console.error("Failed to delete photo strip:", err);
      alert("Failed to delete photo strip.");
    } finally {
      setIsDeleting(false);
    }
  };
  
  return (
    <div 
      className="bg-white p-3 pb-6 rounded-sm shadow-xl border border-black/5 flex flex-col gap-3 relative transform hover:rotate-1 transition-transform"
      style={{
        backgroundColor: data.frame_color || "#ffffff",
      }}
    >
      <div className="absolute top-[-10px] left-1/2 -translate-x-1/2 w-16 h-4 bg-yellow-900/10 rotate-[-2deg] shadow-sm mix-blend-multiply" />
      
      {firstImg ? (
        <div className="w-full aspect-[3/4] relative bg-black/10 overflow-hidden shadow-inner">
          <EncryptedMemoryImage
            src={firstImg.url}
            pairId={data.pair_id}
            stripId={data.id}
            position={firstImg.position ?? 0}
            alt="Photo strip preview"
            className="w-full h-full object-cover"
            containerClassName="w-full h-full relative"
          />
          <div className="absolute inset-0 bg-black/10 pointer-events-none" />
        </div>
      ) : (
        <div className="w-full aspect-[3/4] bg-black/5 flex items-center justify-center text-black/30">
          <PikaIcon icon={CameraDuoStrokeIcon} size={28} />
        </div>
      )}

      <div className="text-center px-2 mt-2">
        <p className="font-heading text-lg font-bold tracking-tight text-black/80 leading-tight">
          {data.caption || "Us"}
        </p>
        <p className="text-[11px] font-sans text-black/45 mt-1">
          {new Date(data.created_at).toLocaleDateString()}
        </p>
      </div>

      <div className="mt-2 text-center flex items-center justify-between px-2 pt-1 border-t border-black/5">
        <Link href={`/photo-booth`} className="text-xs font-sans text-black/60 hover:text-black font-semibold inline-flex items-center gap-1 transition-colors">
          <span>View Strip</span>
          <PikaIcon icon={ArrowRightDuoStrokeIcon} size={12} />
        </Link>
        <button
          onClick={handleDelete}
          disabled={isDeleting}
          className="text-black/30 hover:text-red-500 transition-colors p-1 cursor-pointer disabled:opacity-40"
          title="Delete photo strip and encrypted files"
        >
          {isDeleting ? <Loader2 className="w-3 h-3 animate-spin" /> : <Trash2 className="w-3 h-3" />}
        </button>
      </div>
    </div>
  );
}

function LetterCard({ data }: { data: any }) {
  const waxColor = data.wax_color || "var(--burgundy)";
  const excerpt = getLetterExcerpt(data.content);

  return (
    <Link href="/love-letter" className="block outline-none group">
      <div className="bg-[var(--paper-mid)] rounded-2xl border border-[var(--border)] p-6 shadow-md paper-grain relative overflow-hidden transition-all group-hover:shadow-lg group-hover:-translate-y-1">
        {/* Envelope flap lines */}
        <svg className="absolute inset-0 w-full h-full pointer-events-none opacity-40" fill="none">
          <path d="M 0 0 L 150 80 L 300 0" stroke="var(--border)" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
        </svg>

        <div className="relative z-10 flex flex-col items-center text-center space-y-4 pt-4 pb-2">
          <div 
            className="w-10 h-10 rounded-full flex items-center justify-center shadow-md mb-2 transition-transform group-hover:scale-110"
            style={{ backgroundColor: waxColor }}
          >
            <div className="w-[30px] h-[30px] rounded-full border border-white/20 flex items-center justify-center">
              <PikaIcon icon={HeartDuoStrokeIcon} size={16} className="text-white/90" />
            </div>
          </div>

          <div>
            <h4 className="font-heading font-bold tracking-tight text-lg text-[var(--text)]">
              Love Letter
            </h4>
            <p className="text-xs font-sans text-[var(--text-soft)] mt-1">
              {new Date(data.created_at).toLocaleDateString()}
            </p>
          </div>

          <p className="text-sm font-sans text-[var(--text-soft)] leading-relaxed">
            "{excerpt}"
          </p>
        </div>
      </div>
    </Link>
  );
}

function MomentCard({ data }: { data: any }) {
  return (
    <div className="bg-[var(--paper-warm)] rounded-3xl border border-[var(--border)] overflow-hidden shadow-xl material-cotton group">
      {data.photo_url && (
        <div className="w-full aspect-[4/3] relative overflow-hidden">
          <EncryptedMemoryImage 
            src={data.photo_url} 
            pairId={data.pair_id}
            stripId={data.id}
            position={0}
            alt={data.title || "Memory"} 
            className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
            containerClassName="w-full h-full relative"
          />
        </div>
      )}
      
      <div className="p-6">
        <div className="text-xs font-sans text-[var(--text-soft)] mb-2 flex items-center gap-1.5">
          <PikaIcon icon={HeartDuoStrokeIcon} size={13} className="text-[var(--rose)]" />
          {new Date(data.moment_date || data.created_at).toLocaleDateString()}
        </div>

        <h3 className="font-heading font-bold tracking-tight text-xl text-[var(--text)] mb-2">
          {data.title || "A special moment"}
        </h3>
        
        {data.description && (
          <p className="text-sm font-sans text-[var(--text-soft)] leading-relaxed">
            {data.description}
          </p>
        )}
      </div>
    </div>
  );
}
