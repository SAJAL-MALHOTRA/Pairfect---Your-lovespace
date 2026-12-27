"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  Check,
  Plus,
  Loader2,
  Edit3,
  Trash2,
  X,
  Settings,
  ArrowRight,
  LogOut,
  Heart,
} from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";
import Navigation from "@/components/navigation";
import { toast } from "@/components/ui/toast";
import { createClient } from "@/lib/supabase/client";
import { UserAvatar, PresenceDot } from "@/components/user-avatar";
import { AvatarStack } from "@/components/ui/avatar-stack";
import { PairfectPortrait } from "@/components/cozy-illustrations";

interface BucketItem {
  id: string;
  text: string;
  done: boolean;
}

const DEFAULT_BUCKET_LIST: BucketItem[] = [
  { id: "1", text: "Watch the sunrise together", done: true },
  { id: "2", text: "Cook homemade gnocchi from scratch", done: false },
  { id: "3", text: "Fill our memories photo album", done: true },
  { id: "4", text: "Write 10 custom love letters", done: false },
  { id: "5", text: "Stargaze on a clear summer night", done: false },
];

export default function ProfilePage() {
  const {
    user,
    profile,
    pair,
    partner,
    loading,
    authStatus,
    pairingStatus,
    profilePresence,
    selfAvatarUrl,
    signOut,
  } = useAuth();
  const supabase = createClient();

  const [mountNow] = useState(() => Date.now());
  const [bucketList, setBucketList] = useState<BucketItem[]>(DEFAULT_BUCKET_LIST);
  const bucketChannelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const [newTodo, setNewTodo] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState("");

  useEffect(() => {
    if (!pair?.id) return;
    let cancelled = false;

    (async () => {
      try {
        const { data } = await supabase
          .from("pairs")
          .select("bucket_list")
          .eq("id", pair.id)
          .single();

        if (!cancelled && data?.bucket_list && Array.isArray(data.bucket_list) && data.bucket_list.length > 0) {
          setBucketList(data.bucket_list as BucketItem[]);
          localStorage.setItem(`pairfect-bucketlist-${pair.id}`, JSON.stringify(data.bucket_list));
          return;
        }
      } catch (e) {
        console.warn("DB bucket_list fetch:", e);
      }

      if (cancelled) return;
      const saved = localStorage.getItem(`pairfect-bucketlist-${pair.id}`);
      if (saved) {
        try {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed) && parsed.length > 0) {
            setBucketList(parsed as BucketItem[]);
          }
        } catch {
          // ignore invalid cache
        }
      }
    })();

    const ch = supabase.channel(`bucketlist-sync-${pair.id}`);
    ch.on("broadcast", { event: "bucket-update" }, ({ payload }: { payload?: { list?: BucketItem[] } }) => {
      if (payload?.list && Array.isArray(payload.list)) {
        setBucketList(payload.list);
        try { localStorage.setItem(`pairfect-bucketlist-${pair.id}`, JSON.stringify(payload.list)); } catch {}
      }
    }).subscribe();
    bucketChannelRef.current = ch;

    return () => {
      cancelled = true;
      bucketChannelRef.current = null;
      supabase.removeChannel(ch);
    };
  }, [pair?.id, supabase]);

  const saveToStorage = async (list: BucketItem[]) => {
    if (!pair?.id) {
      toast.info("Connect with your partner first to save your shared bucket list.");
      return;
    }
    const previous = bucketList;
    setBucketList(list);
    try { localStorage.setItem(`pairfect-bucketlist-${pair.id}`, JSON.stringify(list)); } catch {}

    const { error: dbErr } = await supabase.from("pairs").update({ bucket_list: list }).eq("id", pair.id);
    if (dbErr) {
      const missingCol = dbErr.code === "42703" || dbErr.code === "PGRST204" || /bucket_list/i.test(dbErr.message || "");
      console.warn("Save DB bucket_list error:", dbErr);
      if (!missingCol) {
        setBucketList(previous);
        try { localStorage.setItem(`pairfect-bucketlist-${pair.id}`, JSON.stringify(previous)); } catch {}
        toast.error("Couldn't save bucket list changes. Please try again.");
        return;
      }
    }

    bucketChannelRef.current?.send({
      type: "broadcast",
      event: "bucket-update",
      payload: { list },
    });
  };

  const toggleTodo = (id: string) => {
    const updated = bucketList.map((item) => (item.id === id ? { ...item, done: !item.done } : item));
    void saveToStorage(updated);
  };

  const addTodo = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTodo.trim()) return;
    const updated = [...bucketList, { id: Date.now().toString(), text: newTodo.trim(), done: false }];
    void saveToStorage(updated);
    setNewTodo("");
  };

  const startEdit = (item: { id: string; text: string }) => {
    setEditingId(item.id);
    setEditText(item.text);
  };

  const saveEdit = (id: string) => {
    if (!editText.trim()) {
      deleteTodo(id);
      return;
    }
    const updated = bucketList.map((item) =>
      item.id === id ? { ...item, text: editText.trim() } : item
    );
    void saveToStorage(updated);
    setEditingId(null);
    setEditText("");
  };

  const deleteTodo = (id: string) => {
    const updated = bucketList.filter((item) => item.id !== id);
    void saveToStorage(updated);
    if (editingId === id) setEditingId(null);
  };

  if (loading) {
    return (
      <div className="min-h-dvh flex items-center justify-center sanctuary-page-pane" style={{ background: "var(--background)" }}>
        <Navigation />
        <Loader2 className="w-5 h-5 text-[var(--burgundy)] animate-spin" />
      </div>
    );
  }

  const isSignedOut = authStatus === "signed_out";
  const isUnpaired = authStatus === "authenticated" && pairingStatus === "none";
  const isInvitePending = authStatus === "authenticated" && pairingStatus === "pending";
  const isPairedActive = authStatus === "authenticated" && pairingStatus === "active";

  const selfName = isSignedOut
    ? "Guest"
    : profile?.display_name?.trim() ||
      (user?.user_metadata?.display_name as string | undefined) ||
      user?.email?.split("@")[0] ||
      "You";
  const partnerName = partner?.display_name?.trim() || "Partner";

  const anniversaryStart = pair?.started_dating_date || pair?.created_at;
  const daysTogether = anniversaryStart
    ? Math.max(1, Math.floor((mountNow - new Date(anniversaryStart).getTime()) / 86400000) + 1)
    : 1;

  const since = anniversaryStart
    ? new Date(anniversaryStart).toLocaleDateString("en-US", {
        month: "long",
        day: "numeric",
        year: "numeric",
      })
    : null;

  const ROTATIONS = ["-rotate-[1.8deg]", "rotate-[1.5deg]"];
  const WASHI = ["rgba(232,82,125,0.22)", "rgba(196,164,130,0.38)"];

  return (
    <div className="relative min-h-screen sanctuary-page-pane" style={{ background: "var(--background)" }}>
      <Navigation />

      <main id="main-content" tabIndex={-1} className="max-w-lg mx-auto px-5 pt-20 pb-28 lg:pb-20 space-y-10">
        {/* Top Action Bar */}
        <div className="flex items-center justify-between gap-3">
          <div
            data-testid="profile-banner-status"
            className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[var(--paper-warm)] border border-[var(--border)] text-xs font-mono text-[var(--text-soft)] shadow-xs"
          >
            <PresenceDot
              tone={profilePresence.dotTone}
              showPulse={profilePresence.showOnlinePulse}
            />
            <span>{profilePresence.label}</span>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/settings"
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[var(--paper-warm)] hover:bg-[var(--bg-secondary)] border border-[var(--border)] text-xs font-mono font-bold text-[var(--text)] shadow-xs transition-colors"
            >
              <Settings className="w-3.5 h-3.5 text-[var(--burgundy)]" />
              <span>Settings</span>
            </Link>
            {!isSignedOut && (
              <button
                type="button"
                onClick={() => void signOut()}
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white hover:bg-red-50 border border-[var(--border)] text-xs font-mono font-bold text-[var(--text-soft)] hover:text-red-600 shadow-xs transition-colors cursor-pointer"
                title="Sign out"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign out</span>
              </button>
            )}
          </div>
        </div>

        {/* HERO COUNTER (108cf5c OG Profile) */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
          className="text-center space-y-2"
        >
          {since && (
            <p className="font-sans font-medium text-xs text-[var(--text-soft)]">
              Since {since}
            </p>
          )}
          <h1
            className="font-display font-black tabular-nums text-[var(--text)] tracking-tighter leading-none select-none"
            style={{ fontSize: "clamp(4.75rem, 16vw, 7.5rem)" }}
          >
            {daysTogether}
          </h1>
          <p className="font-sans font-medium text-base text-[var(--text-soft)]">
            {daysTogether === 1 ? "day" : "days"} of choosing each other
          </p>
          <div className="pt-3 flex items-center justify-center gap-2">
            <div className="h-px w-8 bg-[var(--border)]" />
            <div className="w-1.5 h-1.5 rounded-full bg-[var(--burgundy)] opacity-60" />
            <div className="h-px w-8 bg-[var(--border)]" />
          </div>
        </motion.div>

        {/* SEPARATED AUTH / PAIRING / PARTNER PRESENCE CARD WITH AVATARSTACK */}
        <div
          data-testid="profile-partner-card"
          data-presence-state={profilePresence.key}
          className="rounded-3xl bg-[var(--paper-warm)] border border-[var(--border)] p-6 text-center shadow-sm space-y-4 paper-grain relative overflow-hidden"
        >
          <div className="flex flex-col items-center gap-3">
            {isPairedActive ? (
              <AvatarStack size={54}>
                <UserAvatar avatarUrl={selfAvatarUrl} displayName={selfName} portraitIdentity={user?.id} size="xl" />
                <UserAvatar avatarUrl={partner?.avatar_url} displayName={partnerName} portraitIdentity={partner?.id} size="xl" />
              </AvatarStack>
            ) : (
              <div className="flex items-center justify-center gap-3">
                <UserAvatar
                  avatarUrl={isSignedOut ? null : selfAvatarUrl}
                  displayName={selfName}
                  portraitIdentity={user?.id}
                  size="xl"
                />
                <PairfectPortrait className="w-14 h-14 rounded-2xl border border-[var(--border)]" />
              </div>
            )}

            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[var(--bg-secondary)] border border-[var(--border)] text-[11px] font-mono text-[var(--text-soft)]">
              <PresenceDot
                tone={profilePresence.dotTone}
                showPulse={profilePresence.showOnlinePulse}
              />
              <span>{profilePresence.label}</span>
            </div>
          </div>

          {isSignedOut ? (
            <div className="space-y-3">
              <h2 className="font-heading font-bold text-xl text-[var(--text)]">
                Sign in to your private room
              </h2>
              <p className="text-xs text-[var(--text-soft)] max-w-xs mx-auto leading-relaxed">
                Sign in or create an account to connect with your partner and unlock your shared sanctuary.
              </p>
              <Link
                href="/login"
                className="btn-journal inline-flex items-center gap-2 px-6 py-2.5 text-xs font-mono font-bold uppercase tracking-wider"
              >
                <span>Sign in</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          ) : isUnpaired ? (
            <div className="space-y-3">
              <h2 className="font-heading font-bold text-xl text-[var(--text)]">
                Not paired yet
              </h2>
              <p className="text-xs text-[var(--text-soft)] max-w-xs mx-auto leading-relaxed">
                Generate your private invite code or enter your partner&apos;s code to connect your spaces.
              </p>
              <Link
                href="/onboarding"
                className="btn-journal inline-flex items-center gap-2 px-6 py-2.5 text-xs font-mono font-bold uppercase tracking-wider"
              >
                <Heart className="w-3.5 h-3.5 fill-current" />
                <span>Invite partner</span>
              </Link>
            </div>
          ) : isInvitePending ? (
            <div className="space-y-3">
              <h2 className="font-heading font-bold text-xl text-[var(--text)]">
                Invite pending
              </h2>
              <p className="text-xs text-[var(--text-soft)] max-w-xs mx-auto leading-relaxed">
                Share invite code{" "}
                <strong className="font-mono text-[var(--burgundy)]">{pair?.invite_code}</strong>{" "}
                so your partner can join your room.
              </p>
              <Link
                href="/onboarding"
                className="btn-journal-ghost inline-flex items-center gap-2 px-5 py-2 text-xs font-mono font-bold uppercase tracking-wider"
              >
                <span>Manage invite →</span>
              </Link>
            </div>
          ) : (
            <div className="space-y-3">
              <h2 className="font-heading font-bold text-xl text-[var(--text)]">
                Paired with {partnerName}
              </h2>
              <p className="text-xs text-[var(--text-soft)] max-w-xs mx-auto leading-relaxed">
                {profilePresence.key === "partner_online"
                  ? "Your partner is active in your shared sanctuary right now."
                  : profilePresence.key === "presence_unavailable"
                  ? "Realtime presence is reconnecting right now."
                  : "Your private space for letters, whispers, and memories."}
              </p>
              <Link
                href="/dashboard"
                className="btn-journal inline-flex items-center gap-2 px-6 py-2.5 text-xs font-mono font-bold uppercase tracking-wider"
              >
                <span>Open Dashboard</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          )}
        </div>

        {/* COUPLE POLAROID PORTRAITS (Washi-Taped Tilt Frames from 108cf5c) */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.15, ease: [0.22, 1, 0.36, 1] }}
          className="grid grid-cols-2 gap-4"
        >
          {[
            {
              isMe: true,
              displayName: selfName,
              avatarUrl: isSignedOut ? null : selfAvatarUrl,
            },
            {
              isMe: false,
              displayName: isPairedActive ? partnerName : "Waiting...",
              avatarUrl: isPairedActive ? partner?.avatar_url : null,
            },
          ].map((person, index) => (
            <motion.div
              key={index}
              className={`polaroid relative bg-white p-3 pb-4 rounded-xl border border-[var(--border)] shadow-sm ${ROTATIONS[index]}`}
              whileHover={{ rotate: 0, scale: 1.03, y: -3 }}
              transition={{ duration: 0.25 }}
            >
              <div
                className="washi-tape-top"
                style={{
                  width: "42px",
                  height: "15px",
                  background: WASHI[index],
                  transform: `translateX(-50%) rotate(${index === 0 ? -4 : 4}deg)`,
                }}
              />

              <div className="relative bg-[var(--paper-mid)] overflow-hidden rounded-lg group aspect-square flex items-center justify-center">
                <UserAvatar
                  avatarUrl={person.avatarUrl}
                  displayName={person.displayName}
                  portraitIdentity={person.isMe ? user?.id : partner?.id}
                  size="xl"
                  className="w-24 h-24 text-2xl"
                />
                {person.isMe && !isSignedOut && (
                  <Link
                    href="/profile/avatar-builder"
                    aria-label="Customize your avatar"
                    className="absolute inset-x-0 bottom-0 sm:inset-0 bg-[#1F1619]/65 sm:bg-[#1F1619]/45 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100 py-1 sm:py-0 flex items-center justify-center transition-opacity text-white text-[10px] uppercase tracking-wider font-mono font-bold"
                  >
                    Customize
                  </Link>
                )}
              </div>

              <div className="pt-2.5 text-center">
                <p className="font-sans font-semibold text-xs text-[var(--text)] truncate">
                  {person.displayName}
                </p>
              </div>
            </motion.div>
          ))}
        </motion.div>

        {/* BUCKET LIST ON LINED NOTEBOOK PAPER (108cf5c OG Profile) */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.25 }}
        >
          <div className="flex items-center justify-between mb-3 px-1">
            <p className="text-[10px] font-mono uppercase tracking-widest text-[var(--text-soft)] font-bold">
              Our bucket list
            </p>
            <span className="text-[10px] font-mono tabular-nums text-[var(--text-soft)]">
              {bucketList.filter((i) => i.done).length}/{bucketList.length} completed
            </span>
          </div>

          <div
            className="relative rounded-3xl overflow-hidden paper-grain"
            style={{
              background: "linear-gradient(180deg,#FFF9F0 0%,#FAF4E8 100%)",
              border: "1px solid var(--border-warm)",
              backgroundImage:
                "linear-gradient(180deg,#FFF9F0 0%,#FAF4E8 100%),linear-gradient(transparent calc(36px - 1px),rgba(196,168,130,0.2) calc(36px - 1px),rgba(196,168,130,0.2) 36px,transparent 36px)",
              backgroundSize: "100%,100% 36px",
              boxShadow: "0 4px 20px rgba(60,40,20,0.07)",
            }}
          >
            <div className="px-6 py-4 space-y-0">
              {bucketList.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center gap-3 group"
                  style={{ minHeight: "36px", paddingTop: "2px" }}
                >
                  <button
                    type="button"
                    onClick={() => toggleTodo(item.id)}
                    className={`w-4 h-4 rounded border flex items-center justify-center flex-shrink-0 transition-all duration-200 cursor-pointer ${
                      item.done
                        ? "bg-[var(--burgundy)] border-[var(--burgundy)]"
                        : "bg-transparent border-[var(--ink-light)] hover:border-[var(--burgundy)]"
                    }`}
                    aria-label={`Toggle ${item.text}`}
                  >
                    {item.done && <Check className="w-2.5 h-2.5 text-white" strokeWidth={3} />}
                  </button>

                  {editingId === item.id ? (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        saveEdit(item.id);
                      }}
                      className="flex-1 flex items-center gap-2"
                    >
                      <input
                        type="text"
                        value={editText}
                        onChange={(e) => setEditText(e.target.value)}
                        autoFocus
                        className="flex-1 bg-white/80 px-2 py-0.5 rounded border border-[var(--border)] text-sm font-sans focus:outline-none focus:ring-1 focus:ring-[var(--burgundy)]"
                        style={{ color: "var(--text)" }}
                      />
                      <button
                        type="submit"
                        className="p-1 text-emerald-600 hover:bg-emerald-50 rounded cursor-pointer"
                        title="Save item"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="p-1 text-stone-400 hover:bg-stone-100 rounded cursor-pointer"
                        title="Cancel"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </form>
                  ) : (
                    <>
                      <span
                        onClick={() => toggleTodo(item.id)}
                        className={`flex-1 text-sm font-sans font-medium leading-relaxed transition-all duration-200 cursor-pointer ${
                          item.done ? "line-through" : ""
                        }`}
                        style={{
                          color: item.done ? "#9C8E7B" : "#3A2E22",
                        }}
                      >
                        {item.text}
                      </span>

                      <div className="opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100 flex items-center gap-0.5 transition-opacity">
                        <button
                          type="button"
                          onClick={() => startEdit(item)}
                          aria-label={`Edit ${item.text}`}
                          className="min-h-8 min-w-8 flex items-center justify-center text-[#7A6A55] hover:text-[#E8527D] rounded-lg hover:bg-black/5 cursor-pointer"
                          title="Edit item"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteTodo(item.id)}
                          aria-label={`Remove ${item.text}`}
                          className="min-h-8 min-w-8 flex items-center justify-center text-[#7A6A55] hover:text-red-700 rounded-lg hover:bg-black/5 cursor-pointer"
                          title="Remove item"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </>
                  )}
                </div>
              ))}
            </div>

            {/* Add New Item Form */}
            <form
              onSubmit={addTodo}
              className="px-6 py-3 border-t border-[rgba(196,168,130,0.22)] flex items-center gap-2 bg-white/35"
            >
              <input
                type="text"
                value={newTodo}
                onChange={(e) => setNewTodo(e.target.value)}
                placeholder="Add another dream to our bucket list..."
                className="flex-1 bg-transparent text-sm font-sans placeholder:text-[#6B4E5D] text-[#3A2E22] focus:outline-none"
              />
              <button
                type="submit"
                disabled={!newTodo.trim()}
                className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[var(--burgundy)] text-white text-[10px] font-mono font-bold uppercase tracking-wider disabled:opacity-40 cursor-pointer"
              >
                <Plus className="w-3 h-3" />
                <span>Add</span>
              </button>
            </form>
          </div>
        </motion.div>
      </main>
    </div>
  );
}
