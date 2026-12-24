"use client";

import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  BookOpen,
  Brain,
  Calendar,
  Camera,
  Compass,
  Film,
  Flame,
  Flower2,
  Gamepad2,
  Heart,
  HelpCircle,
  Home,
  Mail,
  MessageSquare,
  Music,
  Pin,
  Scale,
  Search,
  Settings,
  Sparkles,
  Timer,
  User,
  X,
} from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";

interface PaletteItem {
  id: string;
  label: string;
  hint: string;
  href: string;
  group: "Sanctuary" | "Play Together" | "Account";
  keywords: string;
  icon: React.ComponentType<{ className?: string }>;
}

const ITEMS: PaletteItem[] = [
  { id: "dashboard", label: "Home Dashboard", hint: "Your shared couple space", href: "/dashboard", group: "Sanctuary", keywords: "home main overview", icon: Home },
  { id: "shared-wall", label: "Shared Wall", hint: "Living keepsakes, photos & letters", href: "/moments", group: "Sanctuary", keywords: "shared wall memories vault archive gallery moments", icon: BookOpen },
  { id: "shared-wall-board", label: "Shared Wall · Pinboard", hint: "Whimsical magnetic pinboard & sticky notes", href: "/moments?view=board", group: "Sanctuary", keywords: "fridge sticky notes magnets pinboard board corkboard", icon: Pin },
  { id: "photo-booth", label: "Photobooth", hint: "3-pose photo strips & live partner booth", href: "/photo-booth", group: "Sanctuary", keywords: "camera strip photos snaps", icon: Camera },
  { id: "cinema", label: "Cozy Cinema", hint: "Watch YouTube or local movies together", href: "/cinema", group: "Sanctuary", keywords: "watch movie youtube film call", icon: Film },
  { id: "love-letter", label: "Love Letters", hint: "Wax-sealed letters & time capsules", href: "/love-letter", group: "Sanctuary", keywords: "mail write envelope capsule", icon: Mail },
  { id: "bouquet", label: "Floral Studio", hint: "Arrange & gift a digital bouquet", href: "/bouquet", group: "Sanctuary", keywords: "flowers roses petals gift", icon: Flower2 },
  { id: "gratitude", label: "Gratitude Jar", hint: "Drop daily gratitude notes", href: "/gratitude-jar", group: "Sanctuary", keywords: "thankful jar notes", icon: Heart },
  { id: "mixtape", label: "Mixtape", hint: "Side A / Side B shared playlists", href: "/mixtape", group: "Sanctuary", keywords: "music songs spotify cassette", icon: Music },
  { id: "whisper", label: "Whisper Radio", hint: "Short voice whispers for each other", href: "/whisper", group: "Sanctuary", keywords: "voice audio mic talk", icon: MessageSquare },
  { id: "checkin", label: "Daily Check-in", hint: "Mood & love temperature check", href: "/checkin", group: "Sanctuary", keywords: "mood feelings pulse", icon: Compass },
  { id: "calendar", label: "Calendar", hint: "Anniversaries & upcoming dates", href: "/calendar", group: "Sanctuary", keywords: "dates milestones countdown", icon: Calendar },
  { id: "focus", label: "Focus Timer", hint: "Study or work side-by-side", href: "/focus", group: "Sanctuary", keywords: "pomodoro timer study work", icon: Timer },
  { id: "play", label: "Activities Hub", hint: "Browse all couple games & rituals", href: "/play", group: "Play Together", keywords: "games hub play", icon: Gamepad2 },
  { id: "love-match", label: "Love Match", hint: "Real-time compatibility match", href: "/play/love-match", group: "Play Together", keywords: "match compatibility game", icon: Heart },
  { id: "quiz", label: "Know Me Quiz", hint: "How well do you know each other?", href: "/quiz", group: "Play Together", keywords: "trivia questions quiz", icon: HelpCircle },
  { id: "riddle", label: "Riddle Night", hint: "Solve riddles side-by-side", href: "/riddle", group: "Play Together", keywords: "puzzle brain teaser", icon: Sparkles },
  { id: "vibe-judge", label: "Between the Lines", hint: "Playful AI relationship judge", href: "/vibe-judge", group: "Play Together", keywords: "court dispute verdict judge", icon: Scale },
  { id: "iq-duel", label: "IQ Duel", hint: "Timed logic sprint duel", href: "/iq-duel", group: "Play Together", keywords: "brain sprint logic duel", icon: Brain },
  { id: "roulette", label: "Date Roulette", hint: "Spin the wheel for date night", href: "/roulette", group: "Play Together", keywords: "wheel spin date night idea", icon: Flame },
  { id: "profile", label: "Profile & Avatar", hint: "Customize avatar & bucket list", href: "/profile", group: "Account", keywords: "avatar bio bucket list", icon: User },
  { id: "settings", label: "Settings", hint: "City, notifications, Plus & security", href: "/settings", group: "Account", keywords: "preferences account password city", icon: Settings },
];

const BLOCKED_ROUTES = ["/login", "/signup", "/onboarding", "/auth/callback"];

export const COMMAND_PALETTE_EVENT = "pairfect-open-command-palette";

/**
 * Instant (zero-animation) keyboard command palette (Cmd+K / Ctrl+K).
 * Auth-gated, full combobox/listbox ARIA, keyboard scroll-into-view, and focus restore.
 */
export function CommandPalette() {
  const router = useRouter();
  const pathname = usePathname() || "";
  const { authStatus } = useAuth();
  const listboxId = useId();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const dialogRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const prevFocusRef = useRef<HTMLElement | null>(null);

  const isAllowed =
    authStatus === "authenticated" &&
    !BLOCKED_ROUTES.some((r) => pathname.startsWith(r));
  const isOpen = isAllowed && open;

  useEffect(() => {
    if (!isAllowed) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((prev) => {
          if (!prev) {
            setQuery("");
            setActiveIndex(0);
          }
          return !prev;
        });
      }
    };
    const onOpenEvent = () => {
      setQuery("");
      setActiveIndex(0);
      setOpen(true);
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener(COMMAND_PALETTE_EVENT, onOpenEvent);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener(COMMAND_PALETTE_EVENT, onOpenEvent);
    };
  }, [isAllowed]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return ITEMS;
    return ITEMS.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.hint.toLowerCase().includes(q) ||
        item.keywords.toLowerCase().includes(q) ||
        item.group.toLowerCase().includes(q)
    );
  }, [query]);

  const safeIndex = Math.min(activeIndex, Math.max(0, filtered.length - 1));

  // Focus input, lock scroll, trap Tab & global Escape while open, restore focus on close
  useEffect(() => {
    if (!isOpen) return;

    prevFocusRef.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    inputRef.current?.focus();

    const onDocKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setOpen(false);
        return;
      }
      if (e.key !== "Tab") return;
      const root = dialogRef.current;
      if (!root) return;
      const focusables = Array.from(
        root.querySelectorAll<HTMLElement>(
          'input:not([disabled]), button:not([disabled])'
        )
      ).filter((el) => el.getClientRects().length > 0);
      if (focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", onDocKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener("keydown", onDocKeyDown);
      prevFocusRef.current?.focus();
    };
  }, [isOpen]);

  // Keep active keyboard-selected item visible inside scrollable listbox
  useEffect(() => {
    if (!isOpen) return;
    itemRefs.current[safeIndex]?.scrollIntoView({ block: "nearest" });
  }, [safeIndex, isOpen]);

  if (!isOpen) return null;

  const activeItem = filtered[safeIndex];

  const selectItem = (item: PaletteItem) => {
    setOpen(false);
    router.push(item.href);
  };

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((i) => (filtered.length ? (i + 1) % filtered.length : 0));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((i) =>
        filtered.length ? (i - 1 + filtered.length) % filtered.length : 0
      );
    } else if (e.key === "Enter" && activeItem) {
      e.preventDefault();
      selectItem(activeItem);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[140] flex items-start justify-center pt-[12vh] px-4 bg-[#2D1B24]/40 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Quick navigation"
      onClick={() => setOpen(false)}
    >
      <div
        ref={dialogRef}
        className="w-full max-w-lg rounded-3xl bg-[#FFFDFB] border border-[#F5CAD6] shadow-[0_28px_70px_-20px_rgba(45,27,36,0.38)] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 px-4 py-3 border-b border-[#F5CAD6]">
          <Search className="w-4 h-4 text-[#E8527D] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            role="combobox"
            aria-expanded="true"
            aria-controls={listboxId}
            aria-activedescendant={
              activeItem ? `${listboxId}-opt-${activeItem.id}` : undefined
            }
            aria-autocomplete="list"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(0);
            }}
            onKeyDown={handleInputKeyDown}
            placeholder="Jump anywhere in Pairfect…"
            className="flex-1 bg-transparent text-base sm:text-sm font-sans text-[#2D1B24] placeholder:text-[#6B4E5D] outline-none"
          />
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Close quick jump"
            className="min-h-10 min-w-10 -mr-1.5 rounded-full flex items-center justify-center text-[#6B4E5D] hover:bg-[#FFE8F0] hover:text-[#2D1B24] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div
          id={listboxId}
          role="listbox"
          aria-label="Pairfect rooms"
          className="max-h-[55dvh] overflow-y-auto p-2 space-y-1"
        >
          {filtered.length === 0 ? (
            <p className="py-8 text-center text-xs text-[#6B4E5D]">
              No matching room found for &ldquo;{query}&rdquo;.
            </p>
          ) : (
            filtered.map((item, idx) => {
              const Icon = item.icon;
              const isSelected = idx === safeIndex;
              return (
                <button
                  key={item.id}
                  id={`${listboxId}-opt-${item.id}`}
                  ref={(el) => {
                    itemRefs.current[idx] = el;
                  }}
                  type="button"
                  role="option"
                  tabIndex={-1}
                  aria-selected={isSelected}
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => selectItem(item)}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-2xl text-left cursor-pointer ${
                    isSelected
                      ? "bg-[#FFE8F0] text-[#2D1B24]"
                      : "text-[#59474C] hover:bg-[#FFF5F8]"
                  }`}
                >
                  <div
                    className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                      isSelected
                        ? "bg-[#E8527D] text-white"
                        : "bg-[#F5EFE6] text-[#E8527D]"
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-heading font-bold truncate">
                      {item.label}
                    </p>
                    <p className="text-[11px] text-[#6B4E5D] truncate">
                      {item.hint}
                    </p>
                  </div>
                  <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#6B4E5D] shrink-0">
                    {item.group}
                  </span>
                </button>
              );
            })
          )}
        </div>

        <div className="flex items-center justify-between px-4 py-2 border-t border-[#F5CAD6] bg-[#FFF5F8] text-[10px] font-mono text-[#6B4E5D]">
          <span>↑↓ navigate · ↵ open · esc close</span>
          <span>Ctrl / ⌘ + K</span>
        </div>
      </div>
    </div>
  );
}
