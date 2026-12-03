"use client";

import React, { useEffect, useState, useRef } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { useAuth } from "@/components/providers/auth-provider";
import { useNotifications } from "@/components/providers/notification-provider";
import { PresenceDot, UserAvatar } from "@/components/user-avatar";
import { MorphPopover } from "@/components/ui/morph-popover";
import { NotificationsInbox } from "@/components/notifications-inbox";
import { AnimatedBackground } from "@/components/ui/animated-background";
import {
  Home,
  Mail,
  Camera,
  Gamepad2,
  Gift,
  Calendar,
  User,
  Settings,
  Heart,
  Sparkles,
  Flame,
  BookOpen,
  Flower2,
  Radio,
  LogOut,
  Menu,
  X,
  Grid,
} from "lucide-react";

const SIDEBAR_ITEMS = [
  { href: "/dashboard",     icon: Home,     label: "HOME",       title: "Home",             subtitle: "Return to your story ->" },
  { href: "/whisper",       icon: Radio,    label: "WHISPER",    title: "Whisper Radio",    subtitle: "Tune in to voice notes ->" },
  { href: "/bouquet",       icon: Flower2,  label: "BOUQUET",    title: "Bouquets",         subtitle: "Handpick botanical blooms ->" },
  { href: "/love-letter",   icon: Mail,     label: "LETTERS",    title: "Letters",          subtitle: "Sealed with wax, kept forever ->" },
  { href: "/photo-booth",   icon: Camera,   label: "BOOTH",      title: "Photobooth",       subtitle: "Four frames of us ->" },
  { href: "/play",          icon: Gamepad2, label: "PLAYROOM",   title: "Playroom",         subtitle: "Play tonight's date night ->" },
  { href: "/fridge",        icon: Grid,     label: "FRIDGE",     title: "Keepsake Fridge",  subtitle: "Pin polaroids & sticky notes ->" },
  { href: "/gratitude-jar", icon: Gift,     label: "JAR",        title: "Gratitude Jar",    subtitle: "Daily appreciation jar ->" },
  { href: "/stories",       icon: BookOpen, label: "STORIES",    title: "Memory Wall",      subtitle: "Stories & archive ->" },
  { href: "/calendar",      icon: Calendar, label: "DATES",      title: "Dates",            subtitle: "Special milestones ->" },
  { href: "/profile",       icon: User,     label: "PROFILE",    title: "Profile",          subtitle: "Your profile & space ->" },
  { href: "/settings",      icon: Settings, label: "SETTINGS",   title: "Settings",         subtitle: "Preferences & security ->" },
];

const MOBILE_BOTTOM_ITEMS = [
  { id: "/dashboard", href: "/dashboard", icon: Home, label: "Home" },
  { id: "/play", href: "/play", icon: Gamepad2, label: "Playroom" },
  { id: "/photo-booth", href: "/photo-booth", icon: Camera, label: "Booth" },
  { id: "/profile", href: "/profile", icon: User, label: "Profile" },
];

export default function Navigation() {
  const pathname = usePathname();
  const {
    user,
    profile,
    pair,
    partner,
    authStatus,
    pairingStatus,
    profilePresence,
    selfAvatarUrl,
    signOut,
  } = useAuth();
  const { sendPing } = useNotifications();

  const [visible, setVisible] = useState(true);
  const [hoveredHref, setHoveredHref] = useState<string | null>(null);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const userMenuRef = useRef<HTMLDivElement>(null);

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

  const currentPath = pathname || "";
  const hiddenRoutes = ["/login", "/signup", "/onboarding", "/auth/callback", "/avatars"];
  if (hiddenRoutes.some((r) => currentPath.startsWith(r))) return null;

  const isAuthLoading = authStatus === "loading";
  const isSignedOut = authStatus === "signed_out";
  const isPairedActive = authStatus === "authenticated" && pairingStatus === "active";

  const displayName = isSignedOut
    ? "Guest"
    : profile?.display_name?.trim() ||
      (user?.user_metadata?.display_name as string | undefined) ||
      user?.email?.split("@")[0] ||
      "You";

  const activeDesktopHref =
    SIDEBAR_ITEMS.find(
      (item) =>
        currentPath === item.href ||
        (item.href !== "/dashboard" && currentPath.startsWith(item.href))
    )?.href || null;

  const activeMobileId =
    MOBILE_BOTTOM_ITEMS.find(
      (item) =>
        currentPath === item.href ||
        (item.href !== "/dashboard" && currentPath.startsWith(item.href))
    )?.id || null;

  const handleSendHugWhisper = async (note: string) => {
    const res = await sendPing(note);
    if (!res.success) {
      throw new Error(res.message || "Could not send hug right now.");
    }
  };

  const currentStreak = pair?.current_streak || 0;
  const isStreakPaused = pair?.is_paused || false;

  return (
    <>
      {/* TOP CONTROL BAR: OG Logo, Profile/Presence Pill, Hug Whisper, Notifications, Account */}
      <div className="fixed top-0 left-0 right-0 z-40 h-20 px-4 sm:px-6 md:pl-32 md:pr-12 flex items-center justify-between pointer-events-none">
        {/* Left Cluster: Brand + Streak + Desktop Profile Card */}
        <div className="flex items-center gap-3 pointer-events-auto">
          <Link
            href="/dashboard"
            className="flex items-center gap-2 select-none transition-opacity hover:opacity-85 shrink-0"
          >
            <Image
              src="/logo-book.png"
              alt="Pairfect"
              height={30}
              width={30}
              className="rounded-lg shadow-xs"
              priority
            />
            <div className="flex items-center gap-1.5">
              <span className="font-heading text-xl font-black tracking-tight text-[var(--text)]">
                pairfect
              </span>
              <span className="w-2 h-2 rounded-full bg-[#FF8DA1] inline-block" />
            </div>
          </Link>

          {pair && currentStreak > 0 && (
            <div
              className="hidden lg:flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-mono border bg-[var(--paper-warm)] border-[var(--border)] text-[var(--burgundy)] font-bold shadow-xs"
            >
              {isStreakPaused ? (
                <span className="text-[var(--text-soft)]">Streak paused at {currentStreak}</span>
              ) : (
                <>
                  <Flame className="w-3.5 h-3.5 fill-current text-[var(--burgundy)]" />
                  <span>{currentStreak} day streak</span>
                </>
              )}
            </div>
          )}

          {/* Desktop Profile Card (Separated Auth / Pairing / Presence contract) */}
          {isAuthLoading ? (
            <div
              data-testid="desktop-profile-card-skeleton"
              className="hidden md:flex items-center gap-2.5 px-3 py-1.5 rounded-full bg-white/95 border border-[var(--border)] shadow-xs min-w-[168px]"
            >
              <UserAvatar isLoading size="sm" />
              <div className="space-y-1 flex-1">
                <div className="h-2.5 w-16 rounded bg-[#FFE4EA] animate-pulse" />
                <div className="h-2 w-20 rounded bg-[#FFE4EA]/80 animate-pulse" />
              </div>
            </div>
          ) : (
            <Link
              href={isSignedOut ? "/login" : "/profile"}
              data-testid="desktop-profile-card"
              data-profile-state={profilePresence.key}
              className="hidden md:flex items-center gap-2.5 px-3 py-1.5 rounded-full bg-white/95 hover:bg-[var(--bg-secondary)] border border-[var(--border)] shadow-xs transition-colors max-w-[240px]"
            >
              <UserAvatar
                avatarUrl={isSignedOut ? null : selfAvatarUrl}
                displayName={isSignedOut ? "Guest" : displayName}
                fallbackInitial={isSignedOut ? "G" : displayName.charAt(0).toUpperCase()}
                size="sm"
              />
              <div className="min-w-0 leading-tight">
                <p className="font-heading font-bold text-xs text-[var(--text)] truncate">
                  {isSignedOut ? "Sign in" : displayName}
                </p>
                <p className="flex items-center gap-1.5 text-[10px] font-mono text-[var(--text-soft)] truncate">
                  <PresenceDot
                    tone={profilePresence.dotTone}
                    showPulse={profilePresence.showOnlinePulse}
                  />
                  <span className="truncate">{profilePresence.label}</span>
                </p>
              </div>
            </Link>
          )}
        </div>

        {/* Right Controls */}
        <div className="flex items-center gap-2 sm:gap-2.5 pointer-events-auto select-none">
          {isPairedActive && (
            <div className="hidden sm:block">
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

          {/* Mobile Header Avatar + Adjacent Hamburger Drawer Button */}
          <div className="flex md:hidden items-center gap-1.5">
            {isAuthLoading ? (
              <div className="w-8 h-8 rounded-full bg-[#FFE4EA] animate-pulse border border-[var(--border)]" />
            ) : (
              <Link
                href={isSignedOut ? "/login" : "/profile"}
                data-testid="mobile-header-avatar"
                aria-label={isSignedOut ? "Sign in" : "Open profile"}
                className="relative inline-flex items-center justify-center rounded-full"
              >
                <UserAvatar
                  avatarUrl={isSignedOut ? null : selfAvatarUrl}
                  displayName={isSignedOut ? "Guest" : displayName}
                  fallbackInitial={isSignedOut ? "G" : displayName.charAt(0).toUpperCase()}
                  size="sm"
                />
                {!isSignedOut && (
                  <span className="absolute -bottom-0.5 -right-0.5 inline-flex items-center justify-center p-0.5 rounded-full bg-white shadow-2xs">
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
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label="Open menu"
              aria-expanded={mobileMenuOpen}
              className="w-9 h-9 rounded-full bg-[var(--paper-warm)] border border-[var(--border)] flex items-center justify-center text-[var(--text)] shadow-xs cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>

          {/* Desktop Account Avatar Menu & Quick Logout */}
          {!isSignedOut && (
            <div className="hidden md:flex items-center gap-2">
              <div className="relative" ref={userMenuRef}>
                <button
                  type="button"
                  onClick={() => setShowUserMenu(!showUserMenu)}
                  className="rounded-full transition-transform hover:scale-105 active:scale-95 cursor-pointer"
                  title={displayName}
                  aria-label="Account Menu"
                >
                  <UserAvatar
                    avatarUrl={selfAvatarUrl}
                    displayName={displayName}
                    fallbackInitial={displayName.charAt(0).toUpperCase()}
                    size="md"
                  />
                </button>

                <AnimatePresence>
                  {showUserMenu && (
                    <motion.div
                      initial={{ opacity: 0, y: 8, scale: 0.95 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 8, scale: 0.95 }}
                      className="absolute right-0 mt-2 w-64 p-3 rounded-2xl bg-[var(--paper-warm)] border border-[var(--border)] shadow-2xl z-50 space-y-2 paper-grain"
                    >
                      <div className="px-2 pb-2 border-b border-[var(--border)]">
                        <p className="font-heading font-bold text-sm text-[var(--text)] truncate">
                          {displayName}
                        </p>
                        <p className="text-[11px] text-[var(--text-soft)] truncate font-mono">
                          {user?.email}
                        </p>
                        {partner && (
                          <span className="inline-flex items-center gap-1 mt-1 text-[10px] font-mono text-[var(--burgundy)] bg-rose-50 px-2 py-0.5 rounded-full border border-rose-200">
                            Paired with {partner.display_name} ♡
                          </span>
                        )}
                      </div>

                      <div className="space-y-1">
                        <Link
                          href="/profile"
                          onClick={() => setShowUserMenu(false)}
                          className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-[var(--text)] hover:bg-[var(--bg-secondary)] hover:text-[var(--burgundy)] transition-colors"
                        >
                          <User className="w-3.5 h-3.5 text-[var(--burgundy)]" />
                          <span>Profile &amp; Bucket List</span>
                        </Link>
                        <Link
                          href="/settings"
                          onClick={() => setShowUserMenu(false)}
                          className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-[var(--text)] hover:bg-[var(--bg-secondary)] hover:text-[var(--burgundy)] transition-colors"
                        >
                          <Settings className="w-3.5 h-3.5 text-[var(--text-soft)]" />
                          <span>Settings &amp; Preferences</span>
                        </Link>
                      </div>

                      <div className="pt-1.5 border-t border-[var(--border)]">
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

              <button
                type="button"
                onClick={async () => {
                  await signOut();
                }}
                title="Log out"
                aria-label="Log out"
                className="w-9 h-9 rounded-full bg-[var(--paper-warm)] border border-[var(--border)] text-[var(--text-soft)] hover:text-red-500 hover:border-red-200 hover:bg-red-50/50 flex items-center justify-center transition-all hover:scale-105 active:scale-95 shadow-xs cursor-pointer"
              >
                <LogOut className="w-4 h-4 ml-0.5" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* DESKTOP: SIGNATURE OG COZY PINK CAPSULE SIDEBAR */}
      <AnimatePresence>
        {visible && (
          <motion.nav
            initial={{ x: -100, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: -100, opacity: 0 }}
            transition={{ type: "spring", stiffness: 350, damping: 35 }}
            className="hidden md:block fixed left-4 top-20 bottom-3 my-auto z-40 h-fit max-h-[calc(100vh-88px)] overflow-y-auto no-scrollbar"
            aria-label="Main Navigation"
          >
            <div
              className="relative flex flex-col items-center py-2.5 px-2 rounded-[999px] select-none"
              style={{
                width: "76px",
                background: "linear-gradient(180deg, #FFF2F5 0%, #FFF8FA 100%)",
                border: "2px solid rgba(255, 255, 255, 0.95)",
                boxShadow:
                  "0 12px 32px rgba(232, 82, 125, 0.12), inset 0 2px 4px rgba(255, 255, 255, 0.9)",
              }}
            >
              <div className="absolute top-2 right-2 text-[#FF7597] text-[9px] animate-pulse pointer-events-none select-none">
                <Sparkles className="w-2.5 h-2.5" />
              </div>

              <div className="flex flex-col items-center gap-0.5 relative z-10 w-full">
                <AnimatedBackground
                  value={activeDesktopHref}
                  className="rounded-2xl bg-[#FFE4EC] border border-[#F5CAD6]"
                >
                  {SIDEBAR_ITEMS.map((item) => {
                    const Icon = item.icon;
                    const isActive = activeDesktopHref === item.href;
                    const isHovered = hoveredHref === item.href;

                    return (
                      <Link
                        key={item.href}
                        data-id={item.href}
                        href={item.href}
                        onMouseEnter={() => setHoveredHref(item.href)}
                        onMouseLeave={() => setHoveredHref(null)}
                        className="relative flex flex-col items-center justify-center w-12 h-11 rounded-2xl transition-colors"
                        title={item.title}
                      >
                        <Icon
                          strokeWidth={isActive ? 2.1 : 1.75}
                          className={`w-4 h-4 transition-colors duration-150 ${
                            isActive || isHovered
                              ? "text-[#E8527D]"
                              : "text-[#7A4B5D]"
                          }`}
                        />
                        <span
                          className={`text-[7.5px] font-mono tracking-wider uppercase leading-none mt-1 ${
                            isActive
                              ? "text-[#E8527D] font-black"
                              : isHovered
                              ? "text-[#E8527D] font-bold"
                              : "text-[#7A4B5D]/80 font-bold"
                          }`}
                        >
                          {item.label}
                        </span>
                      </Link>
                    );
                  })}
                </AnimatedBackground>

                {!isSignedOut && (
                  <>
                    <div className="w-8 h-px bg-[#FFD0DD]/80 my-1" />
                    <button
                      type="button"
                      onClick={() => signOut()}
                      className="flex flex-col items-center justify-center w-12 h-10 rounded-2xl transition-colors group cursor-pointer hover:bg-red-50"
                      aria-label="Log out"
                      title="Log out"
                    >
                      <LogOut className="w-3.5 h-3.5 stroke-[1.8] text-[#7A4B5D] group-hover:text-red-500" />
                      <span className="text-[7.5px] font-mono font-bold tracking-wider uppercase text-[#7A4B5D]/80 group-hover:text-red-500 mt-1 leading-none">
                        LOGOUT
                      </span>
                    </button>
                  </>
                )}
              </div>
            </div>
          </motion.nav>
        )}
      </AnimatePresence>

      {/* MOBILE SLIDE-OVER DRAWER */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-50 md:hidden">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-[#24141E]/40 backdrop-blur-xs"
              onClick={() => setMobileMenuOpen(false)}
            />
            <motion.aside
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "spring", stiffness: 360, damping: 32 }}
              className="fixed top-0 right-0 bottom-0 w-72 max-w-[85vw] bg-[var(--bg)] border-l border-[var(--border)] shadow-2xl p-5 flex flex-col justify-between overflow-y-auto"
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-[var(--border)]">
                  <span className="font-heading font-black text-lg text-[var(--text)]">
                    pairfect
                  </span>
                  <button
                    type="button"
                    onClick={() => setMobileMenuOpen(false)}
                    className="w-8 h-8 rounded-full bg-white border border-[var(--border)] flex items-center justify-center text-[var(--text-soft)]"
                    aria-label="Close menu"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <Link
                  href={isSignedOut ? "/login" : "/profile"}
                  data-testid="mobile-profile-card"
                  data-profile-state={profilePresence.key}
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center gap-3 p-3 rounded-2xl bg-[var(--paper-warm)] border border-[var(--border)] shadow-xs"
                >
                  <UserAvatar
                    avatarUrl={isSignedOut ? null : selfAvatarUrl}
                    displayName={isSignedOut ? "Guest" : displayName}
                    fallbackInitial={isSignedOut ? "G" : displayName.charAt(0).toUpperCase()}
                    size="lg"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="font-heading font-bold text-sm text-[var(--text)] truncate">
                      {isSignedOut ? "Sign in" : displayName}
                    </p>
                    <p className="flex items-center gap-1.5 text-[11px] font-mono text-[var(--text-soft)] truncate mt-0.5">
                      <PresenceDot
                        tone={profilePresence.dotTone}
                        showPulse={profilePresence.showOnlinePulse}
                      />
                      <span>{profilePresence.label}</span>
                    </p>
                  </div>
                </Link>

                <div className="grid grid-cols-1 gap-1">
                  {SIDEBAR_ITEMS.map((item) => {
                    const Icon = item.icon;
                    const isActive = activeDesktopHref === item.href;
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={() => setMobileMenuOpen(false)}
                        className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-medium transition-colors ${
                          isActive
                            ? "bg-[#FFE4EC] text-[#E8527D] font-bold border border-[#F5CAD6]"
                            : "text-[var(--text)] hover:bg-[var(--bg-secondary)]"
                        }`}
                      >
                        <Icon className="w-4 h-4 shrink-0" />
                        <span>{item.title}</span>
                      </Link>
                    );
                  })}
                </div>
              </div>

              {!isSignedOut && (
                <button
                  type="button"
                  onClick={async () => {
                    setMobileMenuOpen(false);
                    await signOut();
                  }}
                  className="mt-4 w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-red-50 border border-red-200 text-red-600 text-xs font-bold cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Log Out</span>
                </button>
              )}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* MOBILE: FLOATING BOTTOM PILL WITH ANIMATED BACKGROUND */}
      <AnimatePresence>
        {visible && (
          <motion.nav
            initial={{ y: 80, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 80, opacity: 0 }}
            transition={{ type: "spring", stiffness: 350, damping: 35 }}
            className="md:hidden fixed bottom-4 left-4 right-4 z-40"
            aria-label="Mobile Navigation"
          >
            <div className="nav-dock mx-auto max-w-sm rounded-full px-2 py-1.5 flex items-center justify-around">
              <AnimatedBackground
                value={activeMobileId}
                className="rounded-full bg-gradient-to-br from-[#FF6B95] to-[#E8527D] shadow-sm"
              >
                {MOBILE_BOTTOM_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeMobileId === item.id;
                  return (
                    <Link
                      key={item.id}
                      data-id={item.id}
                      href={item.href}
                      className={`flex flex-col items-center justify-center px-3.5 py-1.5 rounded-full transition-colors ${
                        isActive ? "text-white" : "text-[#7A4B5D]"
                      }`}
                    >
                      <Icon className="w-4 h-4 stroke-[2]" />
                      <span className="text-[10px] font-heading font-bold mt-0.5 leading-none">
                        {item.label}
                      </span>
                    </Link>
                  );
                })}
              </AnimatedBackground>
            </div>
          </motion.nav>
        )}
      </AnimatePresence>
    </>
  );
}
