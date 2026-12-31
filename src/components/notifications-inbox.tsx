"use client";

import React, { useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import {
  Bell,
  Gamepad2,
  Gift,
  Heart,
  Image as ImageIcon,
  Mail,
  Sparkles,
} from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { useNotifications, type NotificationItem } from "@/components/providers/notification-provider";
import {
  NotificationStack,
  type StackNotification,
} from "@/components/ui/notification-stack";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer";
import { useClickOutside } from "@/hooks/use-click-outside";

const emptySubscribe = () => () => {};

function getIsMobileSnapshot() {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(max-width: 767px)").matches;
}

function subscribeMedia(cb: () => void) {
  if (typeof window === "undefined") return emptySubscribe();
  const mq = window.matchMedia("(max-width: 767px)");
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
}

function formatRelativeTime(iso: string): string {
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return "";
  const diffMin = Math.max(0, Math.floor((Date.now() - ts) / 60000));
  if (diffMin < 1) return "now";
  if (diffMin < 60) return `${diffMin}m`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h`;
  return new Date(ts).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
}

function resolveNotificationRoute(n: NotificationItem): string {
  if (n.metadata?.route && typeof n.metadata.route === "string") {
    return n.metadata.route;
  }
  if (n.metadata?.bouquet || n.title?.toLowerCase().includes("bouquet")) {
    return `/bouquet?unwrap=${n.id}`;
  }
  if (n.type === "letter_sent" || n.type === "reaction_reply") return "/love-letter";
  if (n.type === "gratitude_note") return "/gratitude-jar";
  if (n.type === "memory_added") return "/moments";
  if (n.type === "game_started") return "/play";
  return "/dashboard";
}

function iconForType(type: NotificationItem["type"]) {
  const base =
    "flex size-8 items-center justify-center rounded-xl border border-rose-200 bg-rose-50 text-rose-500";
  if (type === "game_started") {
    return (
      <span className={base}>
        <Gamepad2 className="size-4" />
      </span>
    );
  }
  if (type === "letter_sent" || type === "reaction_reply") {
    return (
      <span className={base}>
        <Mail className="size-4" />
      </span>
    );
  }
  if (type === "ping_sent") {
    return (
      <span className={base}>
        <Heart className="size-4 fill-rose-500/20" />
      </span>
    );
  }
  if (type === "memory_added") {
    return (
      <span className={base}>
        <ImageIcon className="size-4" />
      </span>
    );
  }
  if (type === "gratitude_note") {
    return (
      <span className={base}>
        <Gift className="size-4" />
      </span>
    );
  }
  return (
    <span className={base}>
      <Sparkles className="size-4" />
    </span>
  );
}

/**
 * Responsive Couple Notifications trigger styled cleanly for OG Pairfect:
 * - Mobile (<768px): Vaul bottom sheet Drawer hosting NotificationStack.
 * - Desktop (>=768px): White/stone crisp Popover hosting NotificationStack.
 */
export function NotificationsInbox() {
  const router = useRouter();
  const { notifications, unreadCount, markAsRead, markAllAsRead } =
    useNotifications();
  const [desktopOpen, setDesktopOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const isMobile = useSyncExternalStore(
    subscribeMedia,
    getIsMobileSnapshot,
    () => false
  );

  const wrapperRef = useRef<HTMLDivElement>(null);
  useClickOutside(wrapperRef, () => {
    if (desktopOpen) setDesktopOpen(false);
  });

  React.useEffect(() => {
    if (!desktopOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDesktopOpen(false);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [desktopOpen]);

  const stackItems = useMemo<Array<StackNotification & { route: string }>>(
    () =>
      notifications.slice(0, 8).map((n) => ({
        id: n.id,
        app: n.type,
        title: n.title,
        body: n.body || "Tap to view in your sanctuary",
        time: formatRelativeTime(n.created_at),
        unread: !n.read,
        icon: iconForType(n.type),
        route: resolveNotificationRoute(n),
      })),
    [notifications]
  );

  const handleDismiss = (id: string) => {
    void markAsRead(id);
  };

  const handleSelect = (item: StackNotification) => {
    const match = stackItems.find((s) => s.id === item.id);
    if (match) {
      void markAsRead(match.id);
      setDesktopOpen(false);
      setMobileOpen(false);
      router.push(match.route);
    }
  };

  const bellTriggerButton = (
    <button
      type="button"
      onClick={isMobile ? undefined : () => setDesktopOpen((prev) => !prev)}
      aria-label={
        unreadCount > 0
          ? `Notifications (${unreadCount} unread)`
          : "Notifications"
      }
      aria-expanded={isMobile ? mobileOpen : desktopOpen}
      data-testid="notifications-bell-button"
      className="relative w-11 h-11 rounded-full border border-[var(--border)] bg-[var(--paper-warm)] hover:bg-[var(--bg-secondary)] flex items-center justify-center text-[var(--text-soft)] hover:text-[var(--burgundy)] shadow-xs transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--burgundy)] focus-visible:ring-offset-2"
    >
      <Bell className="w-4 h-4" />
      {unreadCount > 0 && (
        <span
          aria-hidden="true"
          className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[var(--burgundy)] border-2 border-white text-white font-mono text-[10px] font-bold flex items-center justify-center leading-none"
        >
          {unreadCount > 9 ? "9+" : unreadCount}
        </span>
      )}
    </button>
  );

  if (isMobile) {
    return (
      <Drawer open={mobileOpen} onOpenChange={setMobileOpen}>
        <DrawerTrigger asChild>{bellTriggerButton}</DrawerTrigger>
        <DrawerContent>
          <DrawerHeader className="border-b border-[var(--border)]/60 pb-3">
            <DrawerTitle>Sanctuary Inbox</DrawerTitle>
            <DrawerDescription>
              Swipe a card aside to mark read, or tap to open.
            </DrawerDescription>
          </DrawerHeader>
          <div className="p-4 max-h-[65vh] overflow-y-auto">
            <NotificationStack
              notifications={stackItems}
              onDismiss={handleDismiss}
              onSelect={handleSelect}
              onClearAll={unreadCount > 0 ? () => void markAllAsRead() : undefined}
              headerTitle="Recent notes & activity"
              defaultExpanded
            />
          </div>
        </DrawerContent>
      </Drawer>
    );
  }

  return (
    <div className="relative" ref={wrapperRef}>
      {bellTriggerButton}
      <AnimatePresence>
        {desktopOpen && (
          <motion.div
            initial={{ opacity: 0, y: 8, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.97 }}
            transition={{ type: "spring", stiffness: 360, damping: 28 }}
            role="dialog"
            aria-label="Sanctuary notifications"
            className="absolute right-0 top-11 z-50 w-[340px] max-h-[min(75vh,480px)] overflow-y-auto origin-top-right rounded-2xl border border-[var(--border)] bg-[var(--paper-warm)] p-4 shadow-2xl paper-grain"
          >
            <NotificationStack
              notifications={stackItems}
              onDismiss={handleDismiss}
              onSelect={handleSelect}
              onClearAll={unreadCount > 0 ? () => void markAllAsRead() : undefined}
              headerTitle="Sanctuary Inbox"
              defaultExpanded
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
