"use client";

import React, { useState, useEffect, useRef, useSyncExternalStore } from "react";
import Link from "@/components/ui/room-link";
import { showPress } from "@/components/ui/press-feedback";
import { PairfectLogo } from "@/components/ui/pairfect-logo";
import { usePathname } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { useAuth } from "@/components/providers/auth-provider";
import { useNotifications } from "@/components/providers/notification-provider";
import { PresenceDot, UserAvatar } from "@/components/user-avatar";
import { MorphPopover } from "@/components/ui/morph-popover";
import { PikaIcon } from "@pikaicons/react";
import {
  HeartDuoStrokeIcon,
  LogOutRightDuoStrokeIcon,
  Settings01DuoStrokeIcon,
  UserCircleDuoStrokeIcon,
} from "@pikaicons/core-free";
import { NotificationsInbox } from "@/components/notifications-inbox";
import {
  CalendarDays,
  Home,
  Compass,
  Settings,
  Camera,
  Heart,
  Brain,
  Scale,
  Sparkles,
  Gamepad2,
  HelpCircle,
  Flame,
  MessageSquare,
  Mail,
  BookOpen,
  PanelLeftClose,
  PanelLeftOpen,
  Menu,
  X,
  ArrowRight,
  ChevronDown,
  ChevronRight,
  Film,
  Flower2,
  Music,
  LogOut,
  Search,
  StickyNote,
  Timer,
} from "lucide-react";
import { COMMAND_PALETTE_EVENT } from "@/components/command-palette";

interface JumpInItem {
  id: string;
  name: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
}

const JUMP_IN_ACTIVITIES: JumpInItem[] = [
  { id: "booth", name: "Photo Booth", href: "/photo-booth", icon: Camera },
  { id: "cinema", name: "Cozy Cinema", href: "/cinema", icon: Film },
  { id: "letters", name: "Love Letters", href: "/love-letter", icon: Mail },
  { id: "bouquet", name: "Floral Studio", href: "/bouquet", icon: Flower2 },
  { id: "gratitude", name: "Gratitude Jar", href: "/gratitude-jar", icon: Heart },
  { id: "mixtape", name: "Mixtape", href: "/mixtape", icon: Music },
  { id: "love-match", name: "Love Match", href: "/play/love-match", icon: Heart },
  { id: "know-me-quiz", name: "Know Me Quiz", href: "/quiz", icon: HelpCircle },
  { id: "court", name: "Between the Lines", href: "/vibe-judge", icon: Scale },
  { id: "iq-duel", name: "IQ Duel", href: "/iq-duel", icon: Brain },
  { id: "riddles", name: "Riddle Night", href: "/riddle", icon: Sparkles },
  { id: "roulette", name: "Date Roulette", href: "/roulette", icon: Flame },
  { id: "whisper", name: "Whisper Radio", href: "/whisper", icon: MessageSquare },
  { id: "shared-wall-board", name: "Wall Pinboard", href: "/moments?view=board", icon: StickyNote },
  { id: "focus", name: "Focus Timer", href: "/focus", icon: Timer },
  { id: "checkin", name: "Daily Check-in", href: "/checkin", icon: Compass },
];

const PREF_EVENT = "pairfect-nav-pref";
const SHOW_ALL_KEY = "pairfect_nav_show_all";
const COLLAPSED_KEY = "pairfect_nav_collapsed";

export const DATE_NIGHT_ROUTES = [
  "/play",
  "/photo-booth",
  "/cinema",
  "/roulette",
  "/quiz",
  "/iq-duel",
  "/riddle",
  "/vibe-judge",
  "/focus",
] as const;

export const KEEPSAKES_ROUTES = [
  "/moments",
  "/fridge",
  "/love-letter",
  "/bouquet",
  "/gratitude-jar",
  "/whisper",
  "/mixtape",
] as const;

export function matchesRoute(pathname: string, route: string): boolean {
  return pathname === route || pathname.startsWith(`${route}/`);
}

export function isHomeRoute(pathname: string): boolean {
  return matchesRoute(pathname, "/dashboard") || matchesRoute(pathname, "/home");
}

export function isDateNightRoute(pathname: string): boolean {
  return DATE_NIGHT_ROUTES.some((route) => matchesRoute(pathname, route));
}

export function isKeepsakesRoute(pathname: string): boolean {
  return KEEPSAKES_ROUTES.some((route) => matchesRoute(pathname, route));
}

export function isDesktopActivitiesRoute(pathname: string): boolean {
  return matchesRoute(pathname, "/play");
}

export function isDesktopSharedWallRoute(pathname: string): boolean {
  return matchesRoute(pathname, "/moments") || matchesRoute(pathname, "/fridge");
}

function subscribeNavPref(callback: () => void) {
  if (typeof window === "undefined") return () => {};
  window.addEventListener(PREF_EVENT, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(PREF_EVENT, callback);
    window.removeEventListener("storage", callback);
  };
}

function readBoolPref(key: string, fallback: boolean): boolean {
  if (typeof window === "undefined") return fallback;
  try {
    const val = window.localStorage.getItem(key);
    return val === null ? fallback : val === "true";
  } catch {
    return fallback;
  }
}

function writeBoolPref(key: string, next: boolean) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, String(next));
    window.dispatchEvent(new Event(PREF_EVENT));
  } catch {}
}

interface NavigationProps {
  keepsakesView?: boolean;
  onActivityView?: (view: "all" | "keepsakes") => void;
}

export default function Navigation({ keepsakesView = false, onActivityView }: NavigationProps) {
  // Within the catalog these are local view changes. Keep native new-tab behavior.
  const switchView = (view: "all" | "keepsakes") => onActivityView
    ? (event: { preventDefault: () => void }) => {
        event.preventDefault();
        onActivityView(view);
        window.scrollTo({ top: 0, behavior: "instant" });
      }
    : undefined;
  const pathname = usePathname() || "";
  const {
    user,
    profile,
    partner,
    authStatus,
    pairingStatus,
    presenceStatus,
    profilePresence,
    selfAvatarUrl,
    signOut,
  } = useAuth();
  const { sendPing } = useNotifications();

  const [visible, setVisible] = useState(true);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const userMenuRef = useRef<HTMLDivElement>(null);
  const mobileMenuButtonRef = useRef<HTMLButtonElement>(null);
  const mobileMenuPanelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isMobileMenuOpen) return;
    const desktop = window.matchMedia("(min-width: 1024px)");
    const closeOnDesktop = () => { if (desktop.matches) setIsMobileMenuOpen(false); };
    desktop.addEventListener("change", closeOnDesktop);
    const previousOverflow = document.body.style.overflow;
    const menuButton = mobileMenuButtonRef.current;
    document.body.style.overflow = "hidden";
    const frame = requestAnimationFrame(() => {
      mobileMenuPanelRef.current?.querySelector<HTMLElement>("a")?.focus();
    });
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsMobileMenuOpen(false);
        return;
      }
      if (event.key !== "Tab") return;
      const controls = Array.from(document.querySelectorAll<HTMLElement>("#pairfect-mobile-menu a, #pairfect-mobile-menu button"));
      const available = controls.filter((item) => item.getClientRects().length > 0 && !item.hasAttribute("disabled"));
      const first = available[0];
      const last = available.at(-1);
      if (!first || !last) return;
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      cancelAnimationFrame(frame);
      desktop.removeEventListener("change", closeOnDesktop);
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKeyDown);
      menuButton?.focus();
    };
  }, [isMobileMenuOpen]);

  const showAllJumpIn = useSyncExternalStore(
    subscribeNavPref,
    () => readBoolPref(SHOW_ALL_KEY, false),
    () => false
  );
  const isSidebarCollapsed = useSyncExternalStore(
    subscribeNavPref,
    () => readBoolPref(COLLAPSED_KEY, false),
    () => false
  );

  useEffect(() => {
    document.documentElement.dataset.sidebarCollapsed = isSidebarCollapsed ? "true" : "false";
  }, [isSidebarCollapsed]);

  useEffect(() => {
    const onHide = () => setVisible(false);
    const onShow = () => setVisible(true);
    window.addEventListener("navigation-hide", onHide);
    window.addEventListener("navigation-show", onShow);

    const handleClickOutside = (e: PointerEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setShowUserMenu(false);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") setShowUserMenu(false);
    };
    document.addEventListener("pointerdown", handleClickOutside);
    window.addEventListener("keydown", handleEscape);

    return () => {
      window.removeEventListener("navigation-hide", onHide);
      window.removeEventListener("navigation-show", onShow);
      document.removeEventListener("pointerdown", handleClickOutside);
      window.removeEventListener("keydown", handleEscape);
    };
  }, []);

  const hiddenRoutes = ["/login", "/signup", "/onboarding", "/auth/callback", "/avatars"];
  if (hiddenRoutes.some((r) => pathname.startsWith(r))) return null;

  const isAuthLoading = authStatus === "loading";
  const isSignedOut = authStatus === "signed_out";
  const isPairedActive = authStatus === "authenticated" && pairingStatus === "active";

  const isHomeActive = isHomeRoute(pathname);
  const compactNav = isHomeActive || pathname === "/play" || pathname === "/moments";
  const isMobileDateNightActive = !keepsakesView && isDateNightRoute(pathname);
  const isMobileKeepsakesActive = keepsakesView || isKeepsakesRoute(pathname);
  const isDesktopActivitiesActive = isDesktopActivitiesRoute(pathname);
  const isDesktopSharedWallActive = isDesktopSharedWallRoute(pathname);

  const visibleJumpIn = showAllJumpIn ? JUMP_IN_ACTIVITIES : JUMP_IN_ACTIVITIES.slice(0, 5);

  const profileTitleName = isSignedOut
    ? "Guest"
    : profile?.display_name?.trim() ||
      (user?.user_metadata?.display_name as string | undefined) ||
      user?.email?.split("@")[0] ||
      "Your space";

  const toggleShowAllJumpIn = () => writeBoolPref(SHOW_ALL_KEY, !showAllJumpIn);
  const toggleSidebarCollapsed = () => writeBoolPref(COLLAPSED_KEY, !isSidebarCollapsed);

  const handleSendHugWhisper = async (note: string) => {
    const res = await sendPing(note);
    if (!res.success) {
      throw new Error(res.message || "Could not send hug right now.");
    }
  };

  const renderProfileCard = (testId: string, onNavigate?: () => void) => {
    const inFooter = compactNav && !onNavigate;
    if (isAuthLoading) {
      return (
        <div
          aria-busy="true"
          aria-label="Loading profile status"
          data-testid={`${testId}-skeleton`}
          className="p-2.5 rounded-2xl bg-[#FFFDFB] border border-[#F5CAD6]/70 flex items-center justify-between gap-2.5"
        >
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <UserAvatar isLoading size="md" />
            <div className="space-y-1.5 flex-1 min-w-0">
              <div className="h-3 w-24 rounded-full bg-[#E8DFD2] animate-pulse" />
              <div className="h-2.5 w-16 rounded-full bg-stone-100 animate-pulse" />
            </div>
          </div>
        </div>
      );
    }

    return (
      <Link
        href={isSignedOut ? "/login" : "/profile"}
        onClick={onNavigate}
        data-testid={testId}
        data-auth-status={authStatus}
        data-pairing-status={pairingStatus}
        data-presence-status={presenceStatus}
        data-profile-state={profilePresence.key}
        aria-label={`${profileTitleName} - ${profilePresence.accessibleStatus}`}
        className={inFooter ? "flex items-center justify-between gap-2 p-2 rounded-xl hover:bg-[var(--bg)]" : "group p-2.5 rounded-2xl bg-[#FFFDFB] border border-[#F5CAD6]/80 hover:bg-[#FFF4F7] hover:border-rose-300 hover:-translate-y-0.5 active:translate-y-0 shadow-2xs hover:shadow-xs transition-all flex items-center justify-between gap-2 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 focus-visible:ring-offset-2 focus-visible:ring-offset-white"}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <UserAvatar
            avatarUrl={isSignedOut ? null : selfAvatarUrl}
            displayName={profileTitleName}
            portraitIdentity={user?.id}
            size="md"
          />
          <div className="min-w-0">
            <p className="font-heading font-bold text-xs text-[#1F1619] truncate">
              {profileTitleName}
            </p>
            <div className={inFooter ? "sr-only" : "flex items-center gap-1.5 text-[11px] font-mono text-[#59474C] truncate"}>
              <PresenceDot
                tone={profilePresence.dotTone}
                showPulse={profilePresence.showOnlinePulse}
              />
              <span className="truncate">{profilePresence.label}</span>
            </div>
          </div>
        </div>

        {isSignedOut ? (
          <span className="px-2.5 py-1 rounded-lg bg-[#1F1619] group-hover:bg-rose-700 text-white font-mono text-[10px] font-bold transition-colors shrink-0">
            Sign in
          </span>
        ) : (
          <ChevronRight className="w-3.5 h-3.5 text-[#736065] group-hover:text-rose-500 group-hover:translate-x-0.5 transition-all shrink-0" />
        )}
      </Link>
    );
  };

  const activeShortcut = visibleJumpIn.some(item => matchesRoute(pathname, item.href));
  const primaryNavLinks = [
    { href: "/dashboard", label: "Home", icon: Home, active: isHomeActive },
    { href: "/play", label: "Activities", icon: Gamepad2, active: isDesktopActivitiesActive && !activeShortcut },
    { href: "/moments", label: "Shared Wall", icon: BookOpen, active: isDesktopSharedWallActive },
    { href: "/calendar", label: "Dates", icon: CalendarDays, active: matchesRoute(pathname, "/calendar") },
  ];

  const renderSidebarBody = (profileTestId: string, onNavigate?: () => void) => (
    <>
      <div className="space-y-4 grow">
        {/* User Profile Card (Separated Auth / Pairing / Presence contract) */}
        {(!compactNav || onNavigate) && renderProfileCard(profileTestId, onNavigate)}

        {/* Instant Quick Jump (Cmd+K / Ctrl+K) */}
        <button
          type="button"
          onClick={() => {
            onNavigate?.();
            window.dispatchEvent(new Event(COMMAND_PALETTE_EVENT));
          }}
          className="min-h-11 w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white border border-[#EADBD9] hover:border-[#E8527D]/50 text-xs font-sans text-[#79616A] hover:text-[#1F1619] transition-colors cursor-pointer"
        >
          <span className="inline-flex items-center gap-2">
            <Search className="w-3.5 h-3.5 text-[#A35168]" />
            <span>Quick jump…</span>
          </span>
          <kbd className="hidden lg:inline-block px-1.5 py-0.5 rounded bg-[#FAF0EF] border border-[#EADBD9] font-mono text-[10px] text-[#79616A]">
            Ctrl / ⌘ K
          </kbd>
        </button>

        <nav className="space-y-1" aria-label="Primary sections">
          {primaryNavLinks.map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.href}>
                <Link
                  href={item.href}
                  onClick={onNavigate}
                  onNavigate={item.href === "/play" ? switchView("all") : undefined}
                  aria-current={item.active ? "page" : undefined}
                  className={`min-h-11 flex items-center gap-3 px-3.5 py-3 rounded-xl text-[13px] font-heading transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 ${
                    item.active
                      ? "bg-[#FBE8EB] text-[#8E2945] font-bold"
                      : "text-[#49323B] font-semibold hover:bg-[#FAF0EF] hover:text-[#8E2945]"
                  }`}
                >
                  <Icon
                    className="w-4 h-4 shrink-0"
                  />
                  <span>{item.label}</span>
                </Link>
              </div>
            );
          })}
        </nav>

        <div className="pt-4 border-t border-[#F1E4E2]">
          <p className="text-xs font-semibold text-[var(--text-soft)] px-3 mb-2">
            Make together
          </p>
          <div className="space-y-0.5">
            {visibleJumpIn.map((item) => {
              const Icon = item.icon;
              const isItemActive = pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <div key={item.id}>
                  <Link
                    href={item.href}
                    onClick={onNavigate}
                    aria-current={isItemActive ? "page" : undefined}
                    className={`min-h-11 flex items-center gap-3 px-3 py-2.5 rounded-xl transition-colors text-[13px] font-heading focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 ${
                      isItemActive
                        ? "bg-[#FBE8EB] text-[#8E2945] font-bold"
                        : "text-[#49323B] font-medium hover:bg-[#FAF0EF] hover:text-[#8E2945]"
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0 text-[#A35168]" />
                    <span className="truncate">{item.name}</span>
                  </Link>
                </div>
              );
            })}
          </div>

          <button
            type="button"
            onClick={toggleShowAllJumpIn}
            aria-expanded={showAllJumpIn}
            className="min-h-11 mt-2 w-full flex items-center justify-between gap-2 py-2 px-3 text-xs font-semibold text-[#8E2945] hover:bg-[#FAF0EF] rounded-xl transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
          >
            <span>{showAllJumpIn ? "Show fewer experiences" : `More experiences (${JUMP_IN_ACTIVITIES.length - 5})`}</span>
            <ChevronDown className={`w-4 h-4 transition-transform ${showAllJumpIn ? "rotate-180" : ""}`} />
          </button>
          {!compactNav && <Link href="/play" onClick={onNavigate} className="min-h-11 mt-1 flex items-center justify-between gap-2 px-3 py-2 text-xs text-[#79616A] hover:text-[#8E2945] rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500">
            <span>Browse all activities</span><ArrowRight className="w-3.5 h-3.5" />
          </Link>}
        </div>
      </div>

      <div className="pt-4 mt-4 border-t border-[#F1E4E2]">
        {compactNav && !onNavigate && renderProfileCard(profileTestId)}
        <div className="flex items-center justify-between gap-2">
          <Link
            href="/settings"
            onClick={onNavigate}
            className={`min-h-11 flex-1 flex items-center gap-2.5 px-3 py-2 text-xs font-heading font-semibold rounded-xl transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 ${
              pathname.startsWith("/settings")
                ? "bg-[#FBE8EB] text-[#8E2945]"
                : "text-[#49323B] hover:text-[#8E2945] hover:bg-[#FAF0EF]"
            }`}
          >
            <Settings className="w-4 h-4 shrink-0 text-[#59474C]" />
            <span>Settings</span>
          </Link>

          {!isSignedOut && (
            <button
              type="button"
              onClick={async () => {
                onNavigate?.();
                await signOut();
              }}
              aria-label="Log out"
              title="Log out"
              className="w-11 h-11 rounded-xl flex items-center justify-center text-[#59474C] hover:text-red-500 hover:bg-red-50 transition-colors cursor-pointer shrink-0"
            >
              <LogOut className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </>
  );

  return (
    <>
      {/* ══════════════════════════════════════════════════
          1. SHARED SINGLE-MOUNT FLOATING TOP-RIGHT CONTROLS
             (Desktop: Send hug + Bell + Account | Mobile: Bell inside top bar)
          ══════════════════════════════════════════════════ */}
      {visible && (
        <div className={`fixed top-[calc(0.375rem+env(safe-area-inset-top))] ${compactNav ? "right-[68px]" : "right-[120px]"} lg:top-4 lg:right-5 z-[51] flex items-center gap-2 pointer-events-auto select-none`}>
          {isPairedActive && !isHomeActive && (
            <div className="hidden lg:block">
              <MorphPopover
                label="Send hug"
                icon={<PikaIcon icon={HeartDuoStrokeIcon} size={15} className="text-[var(--action)]" />}
                placeholder={`Write a sweet whisper to ${partner?.display_name || "your partner"}...`}
                sentLabel="Hug sent ♡"
                submitLabel="Send"
                onSubmit={handleSendHugWhisper}
                align="end"
              />
            </div>
          )}

          {authStatus === "authenticated" && <NotificationsInbox />}

          {!isSignedOut && (
            <div className={compactNav && !isSidebarCollapsed ? "hidden" : "hidden lg:block relative"} ref={userMenuRef}>
              <motion.button
                type="button"
                onClick={() => setShowUserMenu((prev) => !prev)}
                whileHover={{ scale: 1.08, y: -1 }}
                whileTap={{ scale: 0.92 }}
                transition={{ type: "spring", stiffness: 460, damping: 24 }}
                className={`relative min-w-11 min-h-11 inline-flex items-center justify-center rounded-full cursor-pointer bg-white/95 p-0.5 border shadow-xs transition-shadow ${
                  showUserMenu
                    ? "border-[var(--burgundy)] ring-4 ring-[var(--burgundy)]/18 shadow-md"
                    : "border-[var(--border)] hover:border-[var(--burgundy)]/60 hover:shadow-sm"
                }`}
                title={profileTitleName}
                aria-label="Account Menu"
                aria-expanded={showUserMenu}
              >
                <UserAvatar
                  avatarUrl={selfAvatarUrl}
                  displayName={profileTitleName}
                  portraitIdentity={user?.id}
                  size="sm"
                />
              </motion.button>

              <AnimatePresence>
                {showUserMenu && (
                  <motion.div
                    initial={{ opacity: 0, y: -6, scale: 0.92, filter: "blur(4px)" }}
                    animate={{ opacity: 1, y: 0, scale: 1, filter: "blur(0px)" }}
                    exit={{ opacity: 0, y: -4, scale: 0.95, filter: "blur(3px)" }}
                    transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
                    style={{ transformOrigin: "top right" }}
                    className="absolute right-0 mt-2.5 w-64 p-2.5 rounded-2xl bg-white/98 backdrop-blur-md border border-[var(--border)] shadow-[0_20px_48px_-14px_rgba(36,20,30,0.24)] z-50 space-y-1.5"
                  >
                    <motion.div
                      initial={{ opacity: 0, x: 4 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ duration: 0.18, delay: 0.03, ease: [0.23, 1, 0.32, 1] }}
                      className="px-2.5 pb-2.5 pt-1 border-b border-[var(--border)]/80 flex items-center gap-2.5"
                    >
                      <UserAvatar
                        avatarUrl={selfAvatarUrl}
                        displayName={profileTitleName}
                        portraitIdentity={user?.id}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <p className="font-heading font-bold text-sm text-[var(--text)] truncate">
                          {profileTitleName}
                        </p>
                        <p className="text-[11px] text-[var(--text-soft)] truncate font-mono">
                          {user?.email}
                        </p>
                      </div>
                    </motion.div>
                    <motion.div
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.18, delay: 0.06, ease: [0.23, 1, 0.32, 1] }}
                      className="space-y-0.5"
                    >
                      <Link
                        href="/profile"
                        onClick={() => setShowUserMenu(false)}
                        className="group flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-[var(--text)] hover:bg-[var(--bg-secondary)] active:scale-[0.98] transition-all"
                      >
                        <PikaIcon icon={UserCircleDuoStrokeIcon} size={15} className="text-[var(--burgundy)] group-hover:scale-110 transition-transform" />
                        <span>Profile &amp; Bucket List</span>
                      </Link>
                      <Link
                        href="/settings"
                        onClick={() => setShowUserMenu(false)}
                        className="group flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-[var(--text)] hover:bg-[var(--bg-secondary)] active:scale-[0.98] transition-all"
                      >
                        <PikaIcon icon={Settings01DuoStrokeIcon} size={15} className="text-[var(--text-soft)] group-hover:rotate-45 transition-transform" />
                        <span>Settings</span>
                      </Link>
                    </motion.div>
                    <motion.div
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.18, delay: 0.09, ease: [0.23, 1, 0.32, 1] }}
                      className="pt-1 border-t border-[var(--border)]/80"
                    >
                      <button
                        type="button"
                        onClick={async () => {
                          setShowUserMenu(false);
                          await signOut();
                        }}
                        className="group w-full text-left flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-red-600 hover:bg-red-50 active:scale-[0.98] transition-all cursor-pointer"
                      >
                        <PikaIcon icon={LogOutRightDuoStrokeIcon} size={15} className="text-red-500 group-hover:translate-x-0.5 transition-transform" />
                        <span>Log Out</span>
                      </button>
                    </motion.div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}
        </div>
      )}

      {/* ══════════════════════════════════════════════════
          2. DESKTOP FIXED FULL-HEIGHT LEFT SIDEBAR
          ══════════════════════════════════════════════════ */}
      {visible && isSidebarCollapsed && (
        <button
          type="button"
          onClick={toggleSidebarCollapsed}
          aria-label="Expand sidebar"
          title="Expand sidebar"
          className="hidden min-h-11 lg:inline-flex fixed top-4 left-4 z-40 items-center gap-2 px-3 py-2 rounded-full bg-[#FFFCF9] border border-[#EADBD9] text-[#49323B] hover:text-[#8E2945] shadow-sm text-xs font-semibold cursor-pointer transition-colors"
        >
          <PanelLeftOpen className="w-4 h-4" />
          <span>Menu</span>
        </button>
      )}

      {visible && !isSidebarCollapsed && (
        <aside
          aria-label="Main Navigation"
          className="hidden lg:flex fixed top-0 left-0 bottom-0 w-60 xl:w-64 bg-[#FFFCF9] border-r border-[#EADBD9] z-40 flex-col justify-between p-4 xl:p-5 select-none overflow-y-auto sidebar-scroll"
        >
          <div className="flex flex-col grow">
            {/* Top Brand Logo + Collapse Button */}
            <div className="flex items-center justify-between px-1 pt-0.5 mb-4">
              <Link href="/dashboard" className="inline-flex min-h-11 items-center group" aria-label="Pairfect Home">
                <PairfectLogo size="md" />
              </Link>
              <button
                type="button"
                onClick={toggleSidebarCollapsed}
                aria-label="Collapse sidebar"
                title="Collapse sidebar"
                className="w-11 h-11 rounded-xl flex items-center justify-center text-[#79616A] hover:text-[#8E2945] hover:bg-[#FAF0EF] transition-colors cursor-pointer"
              >
                <PanelLeftClose className="w-4 h-4" />
              </button>
            </div>

            {renderSidebarBody("desktop-profile-card")}
          </div>
        </aside>
      )}

      {/* ══════════════════════════════════════════════════
          3. MOBILE / TABLET (< 1024px) TOP BAR & DRAWER
          ══════════════════════════════════════════════════ */}
      {visible && (
        <div className="lg:hidden fixed top-0 left-0 right-0 min-h-14 pt-[env(safe-area-inset-top)] bg-[#FFFCF9]/95 backdrop-blur-md border-b border-[#EADBD9] z-50 px-4 flex items-center justify-between select-none">
          <Link href="/dashboard" className="inline-flex min-h-11 items-center group" aria-label="Pairfect Home">
            <PairfectLogo size="sm" />
          </Link>

          <div className="flex items-center gap-2">
            {isAuthLoading ? (
              <div className="min-w-11 min-h-11 flex items-center justify-center">
                <div className="w-8 h-8 rounded-full bg-[#E8DFD2] animate-pulse border border-[var(--border)]" />
              </div>
            ) : (
              <Link
                href={isSignedOut ? "/login" : "/profile"}
                data-testid="mobile-header-avatar"
                aria-label={`Open profile: ${profileTitleName} (${profilePresence.accessibleStatus})`}
                className="min-w-11 min-h-11 flex items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 focus-visible:ring-offset-2 transition-transform hover:scale-105"
              >
                <span className="relative inline-flex items-center justify-center">
                  <UserAvatar
                    avatarUrl={isSignedOut ? null : selfAvatarUrl}
                    displayName={profileTitleName}
                    portraitIdentity={user?.id}
                    size="sm"
                  />
                  {!isSignedOut && (
                    <span className="absolute -bottom-0.5 -right-0.5 inline-flex items-center justify-center rounded-full bg-white p-[1.5px] border border-[#F5CAD6] shadow-2xs">
                      <PresenceDot
                        tone={profilePresence.dotTone}
                        showPulse={profilePresence.showOnlinePulse}
                      />
                    </span>
                  )}
                </span>
              </Link>
            )}

            {!compactNav && <button
              type="button"
              ref={mobileMenuButtonRef}
              onClick={() => setIsMobileMenuOpen((prev) => !prev)}
              className="min-w-11 min-h-11 w-11 h-11 rounded-xl border border-[#EADBD9] bg-white flex items-center justify-center text-[#49323B] active:scale-95 transition-transform cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
              aria-label="Toggle navigation"
              aria-expanded={isMobileMenuOpen}
              aria-controls="pairfect-mobile-menu"
            >
              {isMobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>}
          </div>
        </div>
      )}

      {/* Mobile Slide-Over Drawer (z-[60] with internal Close button so Tab focus trap can always close!) */}
      <AnimatePresence>
        {visible && isMobileMenuOpen && (
          <div className="lg:hidden fixed inset-0 z-[60] bg-[#321D28]/45 backdrop-blur-xs flex">
            <motion.div
              id="pairfect-mobile-menu"
              ref={mobileMenuPanelRef}
              role="dialog"
              aria-modal="true"
              aria-label="Navigation menu"
              initial={{ x: -280, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: -280, opacity: 0 }}
              transition={{ type: "spring", stiffness: 350, damping: 30 }}
              className="w-72 bg-[#FFFCF9] h-full pt-4 pb-20 px-4 flex flex-col justify-between overflow-y-auto shadow-2xl sidebar-scroll"
            >
              <div className="flex items-center justify-between mb-4 pb-3 border-b border-[#F1E4E2]">
                <PairfectLogo size="sm" />
                <button
                  type="button"
                  onClick={() => setIsMobileMenuOpen(false)}
                  aria-label="Close navigation menu"
                  className="min-w-11 min-h-11 w-11 h-11 rounded-xl border border-[#EADBD9] bg-white flex items-center justify-center text-[#49323B] hover:text-[#8E2945] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              {renderSidebarBody("mobile-profile-card", () => setIsMobileMenuOpen(false))}
            </motion.div>
            <button type="button" tabIndex={-1} className="flex-1 cursor-default" aria-label="Close navigation menu" onClick={() => setIsMobileMenuOpen(false)} />
          </div>
        )}
      </AnimatePresence>

      {/* ══════════════════════════════════════════════════
          4. MOBILE FIXED BOTTOM 4-TAB BAR (< 1024px)
          ══════════════════════════════════════════════════ */}
      {visible && (
        <nav
          aria-label="Mobile Navigation"
          className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#FFFCF9]/95 backdrop-blur-md border-t border-[#EADBD9] pb-[env(safe-area-inset-bottom)] select-none"
        >
          <div className="grid grid-cols-4 h-16 items-center gap-1 px-2 max-w-md mx-auto">
            <Link
              href="/dashboard"
              aria-current={isHomeActive ? "page" : undefined}
              className={`min-h-11 flex flex-col items-center justify-center py-1 rounded-xl active:bg-[#FFE8F0] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--action)] ${
                isHomeActive
                  ? "text-[var(--action)] font-bold bg-[#FFF2F6]"
                  : "text-[#644C56] hover:text-[var(--action)]"
              }`}
            >
              <Home aria-hidden="true" className="w-5 h-5 mb-0.5" />
              <span className={`text-[11px] leading-tight tracking-[-0.01em] ${isHomeActive ? "font-bold" : "font-medium"}`}>
                Home
              </span>
            </Link>

            <Link
              href="/play"
              onNavigate={switchView("all")}
              aria-current={isMobileDateNightActive ? "page" : undefined}
              className={`min-h-11 flex flex-col items-center justify-center py-1 rounded-xl active:bg-[#FFE8F0] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--action)] ${
                isMobileDateNightActive
                  ? "text-[var(--action)] font-bold bg-[#FFF2F6]"
                  : "text-[#644C56] hover:text-[var(--action)]"
              }`}
            >
              <Film aria-hidden="true" className="w-5 h-5 mb-0.5" />
              <span className={`text-[11px] leading-tight tracking-[-0.01em] ${isMobileDateNightActive ? "font-bold" : "font-medium"}`}>
                Activities
              </span>
            </Link>

            <Link
              href="/play?show=keepsakes"
              onNavigate={switchView("keepsakes")}
              aria-current={isMobileKeepsakesActive ? "page" : undefined}
              className={`min-h-11 flex flex-col items-center justify-center py-1 rounded-xl active:bg-[#FFE8F0] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--action)] ${
                isMobileKeepsakesActive
                  ? "text-[var(--action)] font-bold bg-[#FFF2F6]"
                  : "text-[#644C56] hover:text-[var(--action)]"
              }`}
            >
              <BookOpen aria-hidden="true" className="w-5 h-5 mb-0.5" />
              <span className={`text-[11px] leading-tight tracking-[-0.01em] ${isMobileKeepsakesActive ? "font-bold" : "font-medium"}`}>
                Keepsakes
              </span>
            </Link>

            <button
              type="button"
              ref={compactNav ? mobileMenuButtonRef : undefined}
              onPointerDownCapture={showPress}
              onClick={() => setIsMobileMenuOpen(true)}
              aria-expanded={isMobileMenuOpen}
              aria-controls="pairfect-mobile-menu"
              className={`min-h-11 flex flex-col items-center justify-center py-1 rounded-xl active:bg-[#FFE8F0] data-pressed:bg-[#FFE8F0] data-pressed:duration-0 motion-safe:data-pressed:scale-[.97] transition-[background-color,scale] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--action)] ${
                isMobileMenuOpen
                  ? "text-[var(--action)] font-bold bg-[#FFF2F6]"
                  : "text-[#644C56] hover:text-[var(--action)]"
              }`}
            >
              <Menu aria-hidden="true" className="w-5 h-5 mb-0.5" />
              <span className={`text-[11px] leading-tight tracking-[-0.01em] ${isMobileMenuOpen ? "font-bold" : "font-medium"}`}>
                More
              </span>
            </button>
          </div>
        </nav>
      )}
    </>
  );
}
