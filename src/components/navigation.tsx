"use client";

import React, { useState, useEffect, useRef, useSyncExternalStore } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { useAuth } from "@/components/providers/auth-provider";
import { useNotifications } from "@/components/providers/notification-provider";
import { CoupleBeansMascot } from "@/components/couple-mascot";
import { PresenceDot, UserAvatar } from "@/components/user-avatar";
import { MorphPopover } from "@/components/ui/morph-popover";
import { NotificationsInbox } from "@/components/notifications-inbox";
import {
  Home,
  Compass,
  User,
  Settings,
  Camera,
  Heart,
  Brain,
  Scale,
  Sparkles,
  Gamepad2,
  HelpCircle,
  Palette,
  Flame,
  MessageSquare,
  Mail,
  BookOpen,
  PanelLeftClose,
  PanelLeftOpen,
  Menu,
  X,
  ChevronDown,
  ChevronUp,
  ChevronRight,
  Flower2,
  Music,
  LogOut,
} from "lucide-react";

interface JumpInItem {
  id: string;
  name: string;
  href: string;
  iconBg: string;
  iconColor: string;
  icon: React.ComponentType<{ className?: string }>;
}

const JUMP_IN_ACTIVITIES: JumpInItem[] = [
  { id: "booth", name: "Photobooth", href: "/photo-booth", iconBg: "bg-rose-100", iconColor: "text-rose-600", icon: Camera },
  { id: "know-me", name: "Love Match", href: "/play/love-match", iconBg: "bg-blue-100", iconColor: "text-blue-600", icon: HelpCircle },
  { id: "bouquet", name: "Floral Studio", href: "/bouquet", iconBg: "bg-emerald-100", iconColor: "text-emerald-600", icon: Flower2 },
  { id: "letters", name: "Love Letters", href: "/love-letter", iconBg: "bg-amber-100", iconColor: "text-amber-600", icon: Mail },
  { id: "court", name: "Couples Court", href: "/vibe-judge", iconBg: "bg-rose-100", iconColor: "text-rose-600", icon: Scale },
  { id: "iq-duel", name: "IQ Duel", href: "/iq-duel", iconBg: "bg-purple-100", iconColor: "text-purple-600", icon: Brain },
  { id: "gratitude", name: "Gratitude Jar", href: "/gratitude-jar", iconBg: "bg-pink-100", iconColor: "text-pink-600", icon: Heart },
  { id: "riddles", name: "Riddle Night", href: "/riddle", iconBg: "bg-yellow-100", iconColor: "text-yellow-600", icon: Sparkles },
  { id: "roulette", name: "Love Roulette", href: "/roulette", iconBg: "bg-red-100", iconColor: "text-red-600", icon: Flame },
  { id: "mixtape", name: "Spotify Mixtape", href: "/mixtape", iconBg: "bg-teal-100", iconColor: "text-teal-600", icon: Music },
  { id: "whisper", name: "Whisper Memos", href: "/whisper", iconBg: "bg-sky-100", iconColor: "text-sky-600", icon: MessageSquare },
  { id: "checkin", name: "Daily Check-in", href: "/checkin", iconBg: "bg-cyan-100", iconColor: "text-cyan-600", icon: Compass },
  { id: "fridge", name: "Keepsake Fridge", href: "/fridge", iconBg: "bg-amber-100", iconColor: "text-amber-600", icon: Sparkles },
  { id: "scrapbook", name: "Memory Wall", href: "/moments", iconBg: "bg-indigo-100", iconColor: "text-indigo-600", icon: BookOpen },
  { id: "draw", name: "Shared Canvas", href: "/moments", iconBg: "bg-violet-100", iconColor: "text-violet-600", icon: Palette },
  { id: "arcade", name: "Arcade Path", href: "/play", iconBg: "bg-purple-100", iconColor: "text-purple-600", icon: Gamepad2 },
];

const PREF_EVENT = "pairfect-nav-pref";
const SHOW_ALL_KEY = "pairfect_nav_show_all";
const COLLAPSED_KEY = "pairfect_nav_collapsed";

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

export default function Navigation() {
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

  const showAllJumpIn = useSyncExternalStore(
    subscribeNavPref,
    () => readBoolPref(SHOW_ALL_KEY, true),
    () => true
  );
  const isSidebarCollapsed = useSyncExternalStore(
    subscribeNavPref,
    () => readBoolPref(COLLAPSED_KEY, false),
    () => false
  );

  useEffect(() => {
    document.documentElement.dataset.sidebarCollapsed = isSidebarCollapsed ? "true" : "false";
    return () => {
      delete document.documentElement.dataset.sidebarCollapsed;
    };
  }, [isSidebarCollapsed]);

  useEffect(() => {
    const onHide = () => setVisible(false);
    const onShow = () => setVisible(true);
    window.addEventListener("navigation-hide", onHide);
    window.addEventListener("navigation-show", onShow);

    const handleClickOutside = (e: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setShowUserMenu(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);

    return () => {
      window.removeEventListener("navigation-hide", onHide);
      window.removeEventListener("navigation-show", onShow);
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  const hiddenRoutes = ["/login", "/signup", "/onboarding", "/auth/callback", "/avatars"];
  if (hiddenRoutes.some((r) => pathname.startsWith(r))) return null;

  const isAuthLoading = authStatus === "loading";
  const isSignedOut = authStatus === "signed_out";
  const isPairedActive = authStatus === "authenticated" && pairingStatus === "active";

  const isHomeActive = pathname === "/dashboard" || pathname === "/home";
  const isActivitiesActive = pathname === "/play" || pathname === "/activities";
  const isBoothActive = pathname.startsWith("/photo-booth");
  const isProfileActive = pathname.startsWith("/profile");

  const visibleJumpIn = showAllJumpIn ? JUMP_IN_ACTIVITIES : JUMP_IN_ACTIVITIES.slice(0, 6);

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
              <div className="h-3 w-24 rounded-full bg-[#FFE4EA] animate-pulse" />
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
        className="group p-2.5 rounded-2xl bg-[#FFFDFB] border border-[#F5CAD6]/80 hover:bg-[#FFF5F7] hover:border-rose-300 hover:-translate-y-0.5 active:translate-y-0 shadow-2xs hover:shadow-xs transition-all flex items-center justify-between gap-2 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 focus-visible:ring-offset-2 focus-visible:ring-offset-white"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <UserAvatar
            avatarUrl={isSignedOut ? null : selfAvatarUrl}
            displayName={profileTitleName}
            fallbackInitial={isSignedOut ? "G" : profileTitleName.charAt(0).toUpperCase()}
            size="md"
          />
          <div className="min-w-0">
            <p className="font-heading font-bold text-xs text-[#24141E] truncate">
              {profileTitleName}
            </p>
            <div className="flex items-center gap-1.5 text-[11px] font-mono text-[#573846] truncate">
              <PresenceDot
                tone={profilePresence.dotTone}
                showPulse={profilePresence.showOnlinePulse}
              />
              <span className="truncate">{profilePresence.label}</span>
            </div>
          </div>
        </div>

        {isSignedOut ? (
          <span className="px-2.5 py-1 rounded-lg bg-[#24141E] group-hover:bg-rose-700 text-white font-mono text-[10px] font-bold transition-colors shrink-0">
            Sign in
          </span>
        ) : (
          <ChevronRight className="w-3.5 h-3.5 text-rose-300 group-hover:text-rose-500 group-hover:translate-x-0.5 transition-all shrink-0" />
        )}
      </Link>
    );
  };

  const primaryNavLinks = [
    { href: "/dashboard", label: "Home", icon: Home, active: isHomeActive },
    { href: "/play", label: "Activities", icon: Gamepad2, active: isActivitiesActive },
    { href: "/profile", label: "Profile", icon: User, active: isProfileActive },
  ];

  const renderSidebarBody = (profileTestId: string, onNavigate?: () => void) => (
    <>
      <div className="space-y-4">
        {/* User Profile Card (Separated Auth / Pairing / Presence contract) */}
        {renderProfileCard(profileTestId, onNavigate)}

        {/* Primary Pill Navigation (Home, Activities, Profile) */}
        <nav className="space-y-1" aria-label="Primary sections">
          {primaryNavLinks.map((item) => {
            const Icon = item.icon;
            return (
              <motion.div key={item.href} whileHover={{ x: 2 }} whileTap={{ scale: 0.98 }}>
                <Link
                  href={item.href}
                  onClick={onNavigate}
                  className={`flex items-center gap-3 px-4 py-2.5 rounded-full text-[13px] font-heading transition-all ${
                    item.active
                      ? "bg-[#FFE4EA] text-[#E11D48] font-bold shadow-[0_2px_8px_rgba(232,82,125,0.12)]"
                      : "text-stone-800 font-semibold hover:bg-[#FFF5F7] hover:text-[#E11D48]"
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      item.active ? "text-[#E11D48]" : "text-stone-500"
                    }`}
                  />
                  <span>{item.label}</span>
                </Link>
              </motion.div>
            );
          })}
        </nav>

        {/* JUMP IN Shortcuts List */}
        <div className="pt-2">
          <p className="text-[10px] font-mono font-bold tracking-[0.2em] text-stone-400 uppercase px-2.5 mb-2">
            JUMP IN
          </p>
          <div className="space-y-0.5">
            {visibleJumpIn.map((item) => {
              const Icon = item.icon;
              const isItemActive =
                pathname === item.href && !(item.id === "draw" && pathname === "/moments");
              return (
                <motion.div
                  key={item.id}
                  whileHover={{ scale: 1.02, x: 2 }}
                  whileTap={{ scale: 0.98 }}
                  transition={{ type: "spring", stiffness: 450, damping: 26 }}
                >
                  <Link
                    href={item.href}
                    onClick={onNavigate}
                    className={`flex items-center gap-3 px-2.5 py-1.5 rounded-xl transition-all text-[13px] font-heading ${
                      isItemActive
                        ? "bg-[#FFF0F5] text-[#E11D48] font-bold shadow-2xs"
                        : "text-stone-800 font-semibold hover:bg-stone-50 hover:text-stone-950"
                    }`}
                  >
                    <div
                      className={`w-7 h-7 rounded-lg ${item.iconBg} ${item.iconColor} flex items-center justify-center shrink-0 shadow-2xs`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                    </div>
                    <span className="truncate">{item.name}</span>
                  </Link>
                </motion.div>
              );
            })}
          </div>

          <button
            type="button"
            onClick={toggleShowAllJumpIn}
            className="mt-2.5 w-full flex items-center justify-center gap-1.5 py-1.5 px-2 text-[11px] font-mono font-bold text-[#E8527D] hover:text-[#D13D68] hover:bg-rose-50/60 rounded-xl transition-colors cursor-pointer"
          >
            <span>{showAllJumpIn ? "Show less" : `See all (${JUMP_IN_ACTIVITIES.length})`}</span>
            {showAllJumpIn ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* Bottom Section: This Week's Date Night Mascot Card + Settings */}
      <div className="pt-4 mt-4 space-y-3 border-t border-stone-200/80">
        <motion.div
          whileHover={{ y: -2, scale: 1.01 }}
          transition={{ type: "spring", stiffness: 360, damping: 24 }}
          className="p-4 rounded-3xl bg-[#FFF0F5] border border-[#FCD5E1] text-center space-y-2.5 shadow-2xs relative overflow-hidden"
        >
          <CoupleBeansMascot className="w-20 h-14 mx-auto" />
          <div>
            <p className="text-[10px] font-mono font-bold uppercase tracking-[0.16em] text-[#E8527D]">
              THIS WEEK&apos;S DATE NIGHT
            </p>
            <p className="font-heading font-bold text-sm text-stone-900 mt-0.5">
              Couples Court
            </p>
          </div>
          <Link
            href="/vibe-judge"
            onClick={onNavigate}
            className="w-full py-2 px-4 rounded-full bg-[#E8527D] hover:bg-[#D13D68] active:scale-98 text-white font-mono text-[11px] font-bold uppercase tracking-widest shadow-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <span>PLAY</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </Link>
        </motion.div>

        <div className="flex items-center justify-between gap-2">
          <Link
            href="/settings"
            onClick={onNavigate}
            className={`flex-1 flex items-center gap-2.5 px-3 py-2 text-xs font-mono font-bold rounded-xl transition-colors ${
              pathname.startsWith("/settings")
                ? "bg-[#FFE4EA] text-[#E11D48]"
                : "text-stone-500 hover:text-stone-900 hover:bg-stone-50"
            }`}
          >
            <Settings className="w-4 h-4 shrink-0 text-stone-400" />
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
              className="w-9 h-9 rounded-xl flex items-center justify-center text-stone-400 hover:text-red-500 hover:bg-red-50 transition-colors cursor-pointer shrink-0"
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
        <div className="fixed top-2.5 right-[100px] lg:top-4 lg:right-5 z-[51] flex items-center gap-2 pointer-events-auto select-none">
          {isPairedActive && (
            <div className="hidden lg:block">
              <MorphPopover
                label="Send hug"
                icon={<Heart className="size-3.5 text-[var(--burgundy)] fill-[var(--burgundy)]/20" />}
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
            <div className="hidden lg:block relative" ref={userMenuRef}>
              <button
                type="button"
                onClick={() => setShowUserMenu((prev) => !prev)}
                className="rounded-full transition-transform hover:scale-105 active:scale-95 cursor-pointer bg-white/90 p-0.5 border border-[var(--border)] shadow-xs"
                title={profileTitleName}
                aria-label="Account Menu"
              >
                <UserAvatar
                  avatarUrl={selfAvatarUrl}
                  displayName={profileTitleName}
                  fallbackInitial={profileTitleName.charAt(0).toUpperCase()}
                  size="sm"
                />
              </button>

              <AnimatePresence>
                {showUserMenu && (
                  <motion.div
                    initial={{ opacity: 0, y: 8, scale: 0.95 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 8, scale: 0.95 }}
                    className="absolute right-0 mt-2 w-60 p-3 rounded-2xl bg-white border border-[var(--border)] shadow-2xl z-50 space-y-2"
                  >
                    <div className="px-2 pb-2 border-b border-[var(--border)]">
                      <p className="font-heading font-bold text-sm text-[var(--text)] truncate">
                        {profileTitleName}
                      </p>
                      <p className="text-[11px] text-[var(--text-soft)] truncate font-mono">
                        {user?.email}
                      </p>
                    </div>
                    <Link
                      href="/profile"
                      onClick={() => setShowUserMenu(false)}
                      className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-[var(--text)] hover:bg-[var(--bg-secondary)] transition-colors"
                    >
                      <User className="w-3.5 h-3.5 text-[var(--burgundy)]" />
                      <span>Profile &amp; Bucket List</span>
                    </Link>
                    <Link
                      href="/settings"
                      onClick={() => setShowUserMenu(false)}
                      className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-[var(--text)] hover:bg-[var(--bg-secondary)] transition-colors"
                    >
                      <Settings className="w-3.5 h-3.5 text-[var(--text-soft)]" />
                      <span>Settings</span>
                    </Link>
                    <div className="pt-1 border-t border-[var(--border)]">
                      <button
                        type="button"
                        onClick={async () => {
                          setShowUserMenu(false);
                          await signOut();
                        }}
                        className="w-full text-left flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                      >
                        <LogOut className="w-3.5 h-3.5 text-red-500" />
                        <span>Log Out</span>
                      </button>
                    </div>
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
          className="hidden lg:inline-flex fixed top-4 left-4 z-40 items-center gap-2 px-3 py-2 rounded-full bg-white/95 border border-[#F5CAD6] text-stone-700 hover:text-[#E11D48] shadow-sm text-xs font-mono font-bold cursor-pointer transition-colors"
        >
          <PanelLeftOpen className="w-4 h-4" />
          <span>Menu</span>
        </button>
      )}

      {visible && !isSidebarCollapsed && (
        <aside
          aria-label="Main Navigation"
          className="hidden lg:flex fixed top-0 left-0 bottom-0 w-60 xl:w-64 bg-white border-r border-stone-200/90 z-40 flex-col justify-between p-4 xl:p-5 select-none overflow-y-auto sidebar-scroll"
        >
          <div>
            {/* Top Brand Logo + Collapse Button */}
            <div className="flex items-center justify-between px-1 pt-0.5 mb-4">
              <Link href="/dashboard" className="flex items-center gap-2 group">
                <Image
                  src="/logo-book.png"
                  alt="Pairfect Logo"
                  width={26}
                  height={26}
                  className="rounded-md object-contain"
                  priority
                />
                <span className="font-sans font-black text-[22px] tracking-tight text-stone-900 group-hover:text-[#E11D48] transition-colors">
                  pairfect
                </span>
                <div className="flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-[#FF5E8E] group-hover:scale-125 transition-transform" />
                  <span className="w-2 h-2 rounded-full bg-[#4F86F7] group-hover:scale-125 transition-transform" />
                </div>
              </Link>
              <button
                type="button"
                onClick={toggleSidebarCollapsed}
                aria-label="Collapse sidebar"
                title="Collapse sidebar"
                className="w-8 h-8 rounded-xl border border-stone-200 flex items-center justify-center text-stone-400 hover:text-stone-700 hover:bg-stone-50 transition-colors cursor-pointer"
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
      <div className="lg:hidden fixed top-0 left-0 right-0 h-14 bg-white/95 backdrop-blur-md border-b border-stone-200/90 z-50 px-4 flex items-center justify-between select-none">
        <Link href="/dashboard" className="flex items-center gap-2">
          <Image
            src="/logo-book.png"
            alt="Pairfect Logo"
            width={24}
            height={24}
            className="rounded-md object-contain"
            priority
          />
          <span className="font-sans font-black text-xl tracking-tight text-stone-900">pairfect</span>
          <div className="flex items-center gap-0.5">
            <span className="w-2 h-2 rounded-full bg-[#FF5E8E]" />
            <span className="w-2 h-2 rounded-full bg-[#4F86F7]" />
          </div>
        </Link>

        {/* Mobile controls: Avatar + Adjacent Toggle Button (Notifications bell floats at right-[100px]) */}
        <div className="flex items-center gap-2">
          {isAuthLoading ? (
            <div className="w-8 h-8 rounded-full bg-[#FFE4EA] animate-pulse border border-[var(--border)]" />
          ) : (
            <Link
              href={isSignedOut ? "/login" : "/profile"}
              data-testid="mobile-header-avatar"
              aria-label={`Open profile: ${profileTitleName} (${profilePresence.accessibleStatus})`}
              className="relative inline-flex items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 focus-visible:ring-offset-2 transition-transform hover:scale-105"
            >
              <UserAvatar
                avatarUrl={isSignedOut ? null : selfAvatarUrl}
                displayName={profileTitleName}
                fallbackInitial={isSignedOut ? "G" : profileTitleName.charAt(0).toUpperCase()}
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
            </Link>
          )}

          <button
            type="button"
            onClick={() => setIsMobileMenuOpen((prev) => !prev)}
            className="w-9 h-9 rounded-xl border border-stone-200 bg-white flex items-center justify-center text-stone-700 active:scale-95 transition-transform cursor-pointer"
            aria-label="Toggle navigation"
            aria-expanded={isMobileMenuOpen}
          >
            {isMobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Slide-Over Drawer */}
      <AnimatePresence>
        {isMobileMenuOpen && (
          <div className="lg:hidden fixed inset-0 z-40 bg-black/40 backdrop-blur-xs flex">
            <motion.div
              initial={{ x: -280, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: -280, opacity: 0 }}
              transition={{ type: "spring", stiffness: 350, damping: 30 }}
              className="w-72 bg-white h-full pt-16 pb-20 px-4 flex flex-col justify-between overflow-y-auto shadow-2xl sidebar-scroll"
            >
              {renderSidebarBody("mobile-profile-card", () => setIsMobileMenuOpen(false))}
            </motion.div>
            <div className="flex-1" onClick={() => setIsMobileMenuOpen(false)} />
          </div>
        )}
      </AnimatePresence>

      {/* ══════════════════════════════════════════════════
          4. MOBILE FIXED BOTTOM 4-TAB BAR (< 1024px)
          ══════════════════════════════════════════════════ */}
      <nav
        aria-label="Mobile Navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-stone-200/90 pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_12px_rgba(0,0,0,0.03)] select-none"
      >
        <div className="grid grid-cols-4 h-16 items-center px-2 max-w-md mx-auto">
          <Link
            href="/dashboard"
            className={`flex flex-col items-center justify-center py-1 transition-colors ${
              isHomeActive ? "text-[#E11D48] font-bold" : "text-stone-500 hover:text-stone-900"
            }`}
          >
            <Home className="w-5 h-5 mb-0.5" />
            <span className="text-[10px] font-medium tracking-tight">Home</span>
          </Link>

          <Link
            href="/play"
            className={`flex flex-col items-center justify-center py-1 transition-colors ${
              isActivitiesActive ? "text-[#E11D48] font-bold" : "text-stone-500 hover:text-stone-900"
            }`}
          >
            <Gamepad2 className="w-5 h-5 mb-0.5" />
            <span className="text-[10px] font-medium tracking-tight">Activities</span>
          </Link>

          <Link
            href="/photo-booth"
            className={`flex flex-col items-center justify-center py-1 transition-colors ${
              isBoothActive ? "text-[#E11D48] font-bold" : "text-stone-500 hover:text-stone-900"
            }`}
          >
            <Camera className="w-5 h-5 mb-0.5" />
            <span className="text-[10px] font-medium tracking-tight">Booth</span>
          </Link>

          <Link
            href="/profile"
            className={`flex flex-col items-center justify-center py-1 transition-colors ${
              isProfileActive ? "text-[#E11D48] font-bold" : "text-stone-500 hover:text-stone-900"
            }`}
          >
            <User className="w-5 h-5 mb-0.5" />
            <span className="text-[10px] font-medium tracking-tight">Profile</span>
          </Link>
        </div>
      </nav>
    </>
  );
}
