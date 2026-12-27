"use client";

import React, { createContext, useContext, useEffect, useState, useCallback, useRef } from "react";
import { createClient } from "@/lib/supabase/client";
import { useAuth } from "@/components/providers/auth-provider";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { PikaIcon } from "@pikaicons/react";
import {
  EnvelopeDuoStrokeIcon,
  HeartDuoStrokeIcon,
  MultipleCrossCancelDuoStrokeIcon,
  MusicBeamNoteDuoStrokeIcon,
  NotificationBellOnDuoStrokeIcon,
  SparkleAi01DuoStrokeIcon,
} from "@pikaicons/core-free";
import Link from "next/link";

export interface NotificationItem {
  id: string;
  pair_id: string;
  recipient_id: string;
  sender_id: string;
  type:
    | "letter_sent"
    | "ping_sent"
    | "memory_added"
    | "gratitude_note"
    | "reaction_reply"
    | "game_started";
  title: string;
  body: string | null;
  read: boolean;
  metadata?: Record<string, unknown> | null;
  created_at: string;
}

interface ToastNotice {
  id: string;
  title: string;
  body: string | null;
  type: string;
  route?: string;
}

interface NotificationContextType {
  notifications: NotificationItem[];
  unreadCount: number;
  loading: boolean;
  markAsRead: (id: string) => Promise<void>;
  markAllAsRead: () => Promise<void>;
  sendPing: (phrase?: string) => Promise<{ success: boolean; message: string }>;
  sendGameNotification: (gameName: string, gameRoute: string) => Promise<{ success: boolean }>;
  refreshNotifications: () => Promise<void>;
}

const NotificationContext = createContext<NotificationContextType>({
  notifications: [],
  unreadCount: 0,
  loading: false,
  markAsRead: async () => {},
  markAllAsRead: async () => {},
  sendPing: async () => ({ success: false, message: "" }),
  sendGameNotification: async () => ({ success: false }),
  refreshNotifications: async () => {},
});

/** Only allow same-origin relative routes (blocks protocol-relative //evil.com redirects). */
function sanitizeInternalRoute(candidate: unknown): string | undefined {
  if (typeof candidate !== "string") return undefined;
  const trimmed = candidate.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.includes("\\")) {
    return undefined;
  }
  return trimmed;
}

function resolveNotificationRoute(notif: NotificationItem): string | undefined {
  const metaRoute = sanitizeInternalRoute(notif.metadata?.route);
  if (metaRoute) return metaRoute;

  const mixtapeId =
    typeof notif.metadata?.mixtapeId === "string" ? notif.metadata.mixtapeId : undefined;
  if (mixtapeId) return `/mixtape?id=${encodeURIComponent(mixtapeId)}`;

  if (notif.metadata?.bouquet || notif.title?.toLowerCase().includes("bouquet")) {
    return `/bouquet?unwrap=${encodeURIComponent(notif.id)}`;
  }

  if (notif.title?.toLowerCase().includes("mixtape")) {
    return "/mixtape";
  }

  return undefined;
}

export function NotificationProvider({ children }: { children: React.ReactNode }) {
  const { user, pair, partner, profile } = useAuth();
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [toasts, setToasts] = useState<ToastNotice[]>([]);
  const [loading, setLoading] = useState(false);
  const prefersReducedMotion = useReducedMotion();
  const supabase = createClient();
  const toastTimersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

  // Clean up all pending toast auto-dismiss timers on unmount
  useEffect(() => {
    const timers = toastTimersRef.current;
    return () => {
      for (const t of timers.values()) {
        clearTimeout(t);
      }
      timers.clear();
    };
  }, []);

  const fetchNotifications = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from("notifications")
        .select("*")
        .eq("recipient_id", user.id)
        .order("created_at", { ascending: false })
        .limit(30);

      if (!error && data) {
        const notifs = data as NotificationItem[];
        setNotifications(notifs);
        setUnreadCount(notifs.filter((n) => !n.read).length);
      }
    } catch (e) {
      console.error("Failed to fetch notifications:", e);
    } finally {
      setLoading(false);
    }
  }, [user, supabase]);

  useEffect(() => {
    queueMicrotask(() => {
      void fetchNotifications();
    });
  }, [fetchNotifications]);

  // Realtime listener on notifications table
  useEffect(() => {
    if (!user) return;

    const channel = supabase
      .channel(`user-notifications:${user.id}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "notifications",
          filter: `recipient_id=eq.${user.id}`,
        },
        (payload: { new: unknown }) => {
          const newNotif = payload.new as NotificationItem;
          if (!newNotif?.id) return;

          setNotifications((prev) => {
            if (prev.some((n) => n.id === newNotif.id)) return prev;
            return [newNotif, ...prev];
          });
          setUnreadCount((prev) => prev + 1);

          const notifRoute = resolveNotificationRoute(newNotif);
          const toastId = `${newNotif.id}-${Date.now()}`;

          setToasts((prev) => [
            ...prev.slice(-3),
            {
              id: toastId,
              title: newNotif.title,
              body: newNotif.body,
              type: newNotif.type,
              route: notifRoute,
            },
          ]);

          const timer = setTimeout(() => {
            setToasts((prev) => prev.filter((t) => t.id !== toastId));
            toastTimersRef.current.delete(toastId);
          }, 8000);
          toastTimersRef.current.set(toastId, timer);
        }
      )
      .subscribe((status: string) => {
        if (status === "SUBSCRIBED") {
          void fetchNotifications();
        }
      });

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user, supabase, fetchNotifications]);

  const markAsRead = async (id: string) => {
    try {
      await supabase.from("notifications").update({ read: true }).eq("id", id);
      setNotifications((prev) => {
        const target = prev.find((n) => n.id === id);
        if (target && !target.read) {
          setUnreadCount((c) => Math.max(0, c - 1));
        }
        return prev.map((n) => (n.id === id ? { ...n, read: true } : n));
      });
    } catch (e) {
      console.error("Failed to mark notification as read:", e);
    }
  };

  const markAllAsRead = async () => {
    if (!user) return;
    try {
      await supabase
        .from("notifications")
        .update({ read: true })
        .eq("recipient_id", user.id)
        .eq("read", false);
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
      setUnreadCount(0);
    } catch (e) {
      console.error("Failed to mark all as read:", e);
    }
  };

  const sendPing = async (
    phrase?: string
  ): Promise<{ success: boolean; message: string }> => {
    if (!user || !pair || !partner) {
      return { success: false, message: "No active pair found." };
    }

    try {
      const pingText = phrase || "Thinking of you";
      const partnerName = partner.display_name || "partner";

      const { error: notifErr } = await supabase.from("notifications").insert({
        pair_id: pair.id,
        recipient_id: partner.id,
        sender_id: user.id,
        type: "ping_sent",
        title: `${profile?.display_name || "Your partner"} ${
          phrase ? `sent a hug: "${phrase}"` : "is thinking of you"
        }`,
        body: pingText,
      });

      if (notifErr) throw notifErr;
      await supabase.rpc("record_pair_activity", { p_pair_id: pair.id });

      return { success: true, message: `Sent a warm ping to ${partnerName}!` };
    } catch (e: unknown) {
      console.error("Failed to send ping:", e);
      return {
        success: false,
        message: e instanceof Error ? e.message : "Failed to send ping.",
      };
    }
  };

  const sendGameNotification = async (
    gameName: string,
    gameRoute: string
  ): Promise<{ success: boolean }> => {
    if (!user || !pair || !partner) return { success: false };
    try {
      const safeRoute = sanitizeInternalRoute(gameRoute) || "/play";
      const partnerName = profile?.display_name || "Your partner";
      const payload = {
        pair_id: pair.id,
        recipient_id: partner.id,
        sender_id: user.id,
        type: "game_started",
        title: `${partnerName} started playing ${gameName} — join them?`,
        body: `Tap to jump into ${gameName} together.`,
        metadata: { route: safeRoute },
      };
      const { error } = await supabase.from("notifications").insert(payload);
      if (error && error.code === "23514") {
        const { error: fallbackErr } = await supabase
          .from("notifications")
          .insert({ ...payload, type: "ping_sent" });
        return { success: !fallbackErr };
      }
      return { success: !error };
    } catch (e) {
      console.error("Failed to send game notification:", e);
      return { success: false };
    }
  };

  const removeToast = (id: string) => {
    const existingTimer = toastTimersRef.current.get(id);
    if (existingTimer) {
      clearTimeout(existingTimer);
      toastTimersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  return (
    <NotificationContext.Provider
      value={{
        notifications,
        unreadCount,
        loading,
        markAsRead,
        markAllAsRead,
        sendPing,
        sendGameNotification,
        refreshNotifications: fetchNotifications,
      }}
    >
      {children}

      {/* Live Toast Popover Layer */}
      <div
        aria-live="polite"
        className="fixed top-[calc(4.5rem+env(safe-area-inset-top))] lg:top-16 right-4 sm:right-6 z-50 flex flex-col gap-3 max-w-sm w-[calc(100vw-2rem)] sm:w-auto pointer-events-none"
      >
        <AnimatePresence>
          {toasts.map((toast) => {
            const getToastRoute = (t: ToastNotice) => {
              if (t.route) return t.route;
              if (t.title?.toLowerCase().includes("bouquet")) return "/bouquet";
              if (t.title?.toLowerCase().includes("mixtape")) return "/mixtape";
              if (t.type === "letter_sent" || t.type === "reaction_reply") return "/love-letter";
              if (t.type === "gratitude_note") return "/gratitude-jar";
              if (t.type === "memory_added") return "/moments";
              if (t.type === "game_started") return "/play";
              return "/dashboard";
            };
            const targetRoute = getToastRoute(toast);
            const isMixtape =
              toast.route?.startsWith("/mixtape") ||
              toast.title?.toLowerCase().includes("mixtape");

            const icon = isMixtape
              ? MusicBeamNoteDuoStrokeIcon
              : toast.type === "letter_sent"
              ? EnvelopeDuoStrokeIcon
              : toast.type === "ping_sent"
              ? HeartDuoStrokeIcon
              : toast.type === "game_started"
              ? SparkleAi01DuoStrokeIcon
              : NotificationBellOnDuoStrokeIcon;

            return (
              <motion.div
                key={toast.id}
                initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -12, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.94, y: -8 }}
                transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
                onMouseEnter={() => {
                  const t = toastTimersRef.current.get(toast.id);
                  if (t) {
                    clearTimeout(t);
                    toastTimersRef.current.delete(toast.id);
                  }
                }}
                onMouseLeave={() => {
                  const t = setTimeout(() => {
                    setToasts((prev) => prev.filter((item) => item.id !== toast.id));
                    toastTimersRef.current.delete(toast.id);
                  }, 3500);
                  toastTimersRef.current.set(toast.id, t);
                }}
                className="pointer-events-auto flex items-start gap-2 p-3.5 pr-2 rounded-2xl bg-white border border-[#F5CAD6] shadow-[0_18px_40px_-14px_rgba(54,28,22,0.28)] text-[#1F1619] hover:border-[#E8527D]/60 transition-colors"
              >
                <Link
                  href={targetRoute}
                  onClick={() => removeToast(toast.id)}
                  className="flex flex-1 min-w-0 items-start gap-3"
                >
                  <div className="w-9 h-9 rounded-full bg-[#FFE8F0] border border-[#F5CAD6] flex items-center justify-center text-[#E8527D] shrink-0 mt-0.5">
                    <PikaIcon icon={icon} size={17} />
                  </div>

                  <div className="flex-1 min-w-0 space-y-1">
                    <p className="font-heading font-bold text-sm text-[#1F1619] leading-snug">
                      {toast.title}
                    </p>
                    {toast.body && (
                      <p className="font-sans text-xs text-[#736065] leading-snug line-clamp-2">
                        {toast.body}
                      </p>
                    )}
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#D13D68] pt-0.5">
                      Open →
                    </span>
                  </div>
                </Link>

                <button
                  type="button"
                  aria-label="Dismiss notification"
                  onClick={() => removeToast(toast.id)}
                  className="min-h-10 min-w-10 flex items-center justify-center text-[#6B4E5D] hover:text-[#1F1619] rounded-full hover:bg-[#FFF4F7] transition-colors shrink-0 cursor-pointer"
                >
                  <PikaIcon icon={MultipleCrossCancelDuoStrokeIcon} size={14} />
                </button>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </NotificationContext.Provider>
  );
}

export function useNotifications() {
  return useContext(NotificationContext);
}
