"use client";

/**
 * Adapted from Kokonut UI Notification Stack (MIT License - kokonut-labs/kokonutui, @dorianbaffier)
 * for OG Pairfect (React 19, bg-white/border-stone-200/text-stone-900 aesthetic, swipe-to-read).
 */
import {
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

const EXPANDED_GAP = 10;
const PEEK = 8;
const STACK_SCALE_STEP = 0.04;
const STACK_LIMIT = 3;
const BASE_CARD_HEIGHT = 76;
const DISMISS_DISTANCE = 100;
const DISMISS_VELOCITY = 650;
const VELOCITY_WINDOW_MS = 100;
const DRAG_SLOP = 5;
const FLY_OFF_PX = 420;
const COLLAPSE_LEAVE_MS = 280;
const SWIPE_EASE = "cubic-bezier(0.22, 1, 0.36, 1)";
const FLICK_EXIT_MS = 220;
const SNAP_BACK_MS = 380;

export interface StackNotification {
  id: string;
  app: string;
  title: string;
  body: string;
  time: string;
  icon?: ReactNode;
  unread?: boolean;
}

interface Drag {
  id: string;
  startX: number;
  startY: number;
  dx: number;
  engaged: boolean;
  aborted: boolean;
  samples: { t: number; x: number }[];
  pointerId: number;
}

const scaleFor = (i: number) => 1 - i * STACK_SCALE_STEP;
const offsetYFor = (i: number) => i * PEEK;
const opacityFor = (x: number) => Math.max(1 - Math.abs(x) / 240, 0.3);

function releaseVelocity(samples: { t: number; x: number }[]) {
  const last = samples.at(-1);
  if (!last) return 0;
  let first = last;
  for (let i = samples.length - 1; i >= 0; i--) {
    const sample = samples[i];
    if (last.t - sample.t > VELOCITY_WINDOW_MS) break;
    first = sample;
  }
  const dt = last.t - first.t;
  return dt > 0 ? (last.x - first.x) / dt : 0;
}

function dismissDirection(dx: number, velocity: number): 1 | -1 | 0 {
  const flick =
    Math.abs(velocity) > DISMISS_VELOCITY &&
    Math.sign(velocity) === Math.sign(dx);
  if (Math.abs(dx) < DISMISS_DISTANCE && !flick) return 0;
  return (dx === 0 ? velocity : dx) > 0 ? 1 : -1;
}

const prefersReducedMotion = () =>
  typeof window !== "undefined" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export interface NotificationStackProps {
  notifications: StackNotification[];
  onDismiss?: (id: string) => void;
  onSelect?: (item: StackNotification) => void;
  onClearAll?: () => void;
  headerTitle?: string;
  emptyLabel?: string;
  defaultExpanded?: boolean;
  className?: string;
}

export function NotificationStack({
  notifications,
  onDismiss,
  onSelect,
  onClearAll,
  headerTitle = "Notifications",
  emptyLabel = "All caught up.",
  defaultExpanded = false,
  className,
}: NotificationStackProps) {
  const [hiddenIds, setHiddenIds] = useState<Set<string>>(() => new Set());
  const [heights, setHeights] = useState<Record<string, number>>({});
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [pinned, setPinned] = useState(defaultExpanded);
  const [leaving, setLeaving] = useState<Set<string>>(() => new Set());
  const [leavingY, setLeavingY] = useState<Record<string, number>>({});

  const listRef = useRef<HTMLOListElement>(null);
  const swipeRefs = useRef(new Map<string, HTMLDivElement>());
  const drag = useRef<Drag | null>(null);
  const suppressClick = useRef(false);
  const timers = useRef<number[]>([]);
  const swipeX = useRef(new Map<string, number>());
  const frames = useRef(new Map<string, number>());
  const dismissed = useRef(new Set<string>());
  const stopListening = useRef<(() => void) | null>(null);

  const items = useMemo(
    () => notifications.filter((item) => !hiddenIds.has(item.id)),
    [notifications, hiddenIds]
  );

  useEffect(() => {
    const pending = timers.current;
    const running = frames.current;
    return () => {
      for (const id of pending) window.clearTimeout(id);
      for (const frame of running.values()) cancelAnimationFrame(frame);
      stopListening.current?.();
    };
  }, []);

  useLayoutEffect(() => {
    const list = listRef.current;
    if (!list) return;

    const measure = (entries: { id?: string; height: number }[]) => {
      setHeights((prev) => {
        let next = prev;
        for (const { id, height } of entries) {
          if (id && height && prev[id] !== height) {
            next = next === prev ? { ...prev } : next;
            next[id] = height;
          }
        }
        return next;
      });
    };

    const cards = Array.from(list.children) as HTMLElement[];
    const rafId = requestAnimationFrame(() => {
      measure(cards.map((c) => ({ id: c.dataset.id, height: c.offsetHeight })));
    });

    const ro = new ResizeObserver((entries) => {
      measure(
        entries.map((e) => ({
          id: (e.target as HTMLElement).dataset.id,
          height: e.borderBoxSize[0]?.blockSize ?? e.contentRect.height,
        }))
      );
    });
    for (const c of cards) ro.observe(c);
    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [items.length]);

  const setSwipe = (id: string, x: number, duration = 0) => {
    swipeX.current.set(id, x);
    const el = swipeRefs.current.get(id);
    if (!el) return;
    el.style.transition = duration
      ? `transform ${duration}ms ${SWIPE_EASE}, opacity ${duration}ms ease-out`
      : "none";
    el.style.transform = `translate3d(${x}px, 0, 0)`;
    el.style.opacity = String(opacityFor(x));
  };

  const snapBack = (id: string) => {
    setSwipe(id, 0, prefersReducedMotion() ? 0 : SNAP_BACK_MS);
  };

  const expandedY = useMemo(() => {
    const ys: Record<string, number> = {};
    let y = 0;
    for (const item of items) {
      ys[item.id] = y;
      if (leaving.has(item.id)) continue;
      y += (heights[item.id] ?? BASE_CARD_HEIGHT) + EXPANDED_GAP;
    }
    return { ys, total: Math.max(0, y - EXPANDED_GAP) };
  }, [items, heights, leaving]);

  const dismiss = useCallback(
    (id: string, direction: 1 | -1 = 1) => {
      if (dismissed.current.has(id)) return;
      dismissed.current.add(id);

      const snapshotY = expandedY.ys[id] ?? 0;
      const ms = prefersReducedMotion() ? 0 : FLICK_EXIT_MS;
      setSwipe(id, direction * FLY_OFF_PX, ms);
      setLeavingY((prev) => ({ ...prev, [id]: snapshotY }));
      setLeaving((prev) => new Set(prev).add(id));

      const tid = window.setTimeout(() => {
        setHiddenIds((prev) => new Set(prev).add(id));
        setLeaving((prev) => {
          const next = new Set(prev);
          next.delete(id);
          return next;
        });
        onDismiss?.(id);
      }, COLLAPSE_LEAVE_MS);
      timers.current.push(tid);
    },
    [expandedY.ys, onDismiss]
  );

  const onPointerDown = (
    id: string,
    event: ReactPointerEvent<HTMLDivElement>
  ) => {
    if (event.button !== 0 && event.pointerType === "mouse") return;
    if ((event.target as Element).closest("button")) return;

    const pending = frames.current.get(id);
    if (pending) {
      cancelAnimationFrame(pending);
      frames.current.delete(id);
    }

    const startX = swipeX.current.get(id) ?? 0;
    setSwipe(id, startX, 0);

    const state: Drag = {
      id,
      startX: event.clientX,
      startY: event.clientY,
      dx: startX,
      engaged: false,
      aborted: false,
      samples: [{ t: event.timeStamp, x: startX }],
      pointerId: event.pointerId,
    };
    drag.current = state;
    event.currentTarget.setPointerCapture(event.pointerId);

    const onMove = (e: globalThis.PointerEvent) => {
      const current = drag.current;
      if (!current || current.pointerId !== e.pointerId || current.aborted) {
        return;
      }
      const dx = e.clientX - current.startX;
      const dy = e.clientY - current.startY;
      if (!current.engaged) {
        if (Math.hypot(dx, dy) < DRAG_SLOP) return;
        if (Math.abs(dy) > Math.abs(dx)) {
          current.aborted = true;
          return;
        }
        current.engaged = true;
        suppressClick.current = true;
      }
      const next = startX + dx;
      current.dx = next;
      current.samples.push({ t: e.timeStamp, x: next });
      if (current.samples.length > 8) current.samples.shift();

      if (frames.current.has(current.id)) return;
      const fid = requestAnimationFrame(() => {
        frames.current.delete(current.id);
        setSwipe(current.id, current.dx, 0);
      });
      frames.current.set(current.id, fid);
    };

    const finish = (e: globalThis.PointerEvent, cancelled: boolean) => {
      const current = drag.current;
      if (!current || current.pointerId !== e.pointerId) return;
      cleanup();
      drag.current = null;

      const fid = frames.current.get(current.id);
      if (fid) {
        cancelAnimationFrame(fid);
        frames.current.delete(current.id);
      }

      if (cancelled || !current.engaged) {
        if (current.engaged) snapBack(current.id);
        return;
      }

      const direction = dismissDirection(
        current.dx,
        releaseVelocity(current.samples)
      );
      if (direction === 0) {
        snapBack(current.id);
      } else {
        dismiss(current.id, direction);
      }

      window.setTimeout(() => {
        suppressClick.current = false;
      }, 40);
    };

    const onUp = (e: globalThis.PointerEvent) => finish(e, false);
    const onCancel = (e: globalThis.PointerEvent) => finish(e, true);

    const cleanup = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onCancel);
      stopListening.current = null;
    };

    stopListening.current?.();
    stopListening.current = cleanup;
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onCancel);
  };

  const activeItems = useMemo(
    () => items.filter((item) => !leaving.has(item.id)),
    [items, leaving]
  );

  const visibleCount = Math.min(activeItems.length, STACK_LIMIT);
  const frontHeight = activeItems[0]
    ? heights[activeItems[0].id] ?? BASE_CARD_HEIGHT
    : BASE_CARD_HEIGHT;
  const stackedHeight =
    activeItems.length === 0 ? 0 : frontHeight + Math.max(0, visibleCount - 1) * PEEK;
  const expanded = (hovered || focused || pinned) && items.length > 0;
  const height = expanded ? expandedY.total : stackedHeight;

  const toggleExpand = () => setPinned((p) => !p);

  return (
    <section aria-label={headerTitle} className={cn("w-full", className)}>
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h3 className="font-heading font-bold text-xs text-[var(--text)]">
            {headerTitle}
          </h3>
          <span className="font-mono text-[11px] tabular-nums text-[var(--text-soft)]">
            {activeItems.length}
          </span>
        </div>

        <div className="flex items-center gap-3">
          {activeItems.length > 1 && (
            <button
              type="button"
              onClick={toggleExpand}
              className="text-[11px] font-mono font-bold text-[var(--text-soft)] hover:text-[var(--text)] transition-colors cursor-pointer"
            >
              {pinned ? "Collapse" : "Show all"}
            </button>
          )}
          {activeItems.length > 0 && onClearAll && (
            <button
              type="button"
              onClick={onClearAll}
              className="text-[11px] font-mono font-bold text-[var(--burgundy)] hover:opacity-80 transition-opacity cursor-pointer"
            >
              Mark read
            </button>
          )}
        </div>
      </div>

      {activeItems.length === 0 && leaving.size === 0 ? (
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-secondary)]/70 px-4 py-8 text-center">
          <p className="font-heading font-bold text-xs text-[var(--text)]">
            {emptyLabel}
          </p>
          <p className="mt-1 text-[11px] font-sans text-[var(--text-soft)]">
            New love letters, pings, and game invites appear here live.
          </p>
        </div>
      ) : (
        <ol
          ref={listRef}
          onMouseEnter={() => setHovered(true)}
          onMouseLeave={() => setHovered(false)}
          onFocus={() => setFocused(true)}
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
              setFocused(false);
            }
          }}
          className="relative list-none p-0 m-0 transition-[height] duration-300 ease-out"
          style={{ height }}
        >
          {items.map((item) => {
            const isLeaving = leaving.has(item.id);
            const activeIndex = isLeaving
              ? -1
              : activeItems.findIndex((a) => a.id === item.id);
            const visible = isLeaving || expanded || activeIndex < STACK_LIMIT;

            const depth = isLeaving ? 0 : Math.max(0, activeIndex);
            const stackPos = Math.min(depth, STACK_LIMIT - 1);
            const y = isLeaving
              ? leavingY[item.id] ?? 0
              : expanded
              ? expandedY.ys[item.id] ?? 0
              : offsetYFor(stackPos);
            const scale = isLeaving ? 1 : expanded ? 1 : scaleFor(stackPos);
            const zIndex = items.length - Math.max(0, activeIndex);

            return (
              <li
                key={item.id}
                data-id={item.id}
                style={{
                  transform: `translate3d(0, ${y}px, 0) scale(${scale})`,
                  transformOrigin: "top center",
                  zIndex,
                  opacity: visible ? 1 : 0,
                  pointerEvents: visible ? "auto" : "none",
                  transition: `transform 320ms ${SWIPE_EASE}, opacity 200ms ease`,
                }}
                className="group absolute inset-x-0 top-0 select-none"
              >
                <div
                  ref={(el) => {
                    if (el) swipeRefs.current.set(item.id, el);
                    else swipeRefs.current.delete(item.id);
                  }}
                  onPointerDown={(e) => onPointerDown(item.id, e)}
                  onClick={() => {
                    if (suppressClick.current || isLeaving) return;
                    onSelect?.(item);
                  }}
                  role="button"
                  tabIndex={visible ? 0 : -1}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      onSelect?.(item);
                    } else if (e.key === "Delete" || e.key === "Backspace") {
                      e.preventDefault();
                      dismiss(item.id, 1);
                    }
                  }}
                  className={cn(
                    "relative flex items-start gap-3 rounded-2xl border bg-[var(--paper-warm)] p-3 shadow-xs transition-colors touch-pan-y cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--burgundy)]",
                    item.unread
                      ? "border-[var(--border)] bg-[var(--bg-secondary)]/50 hover:border-[var(--burgundy)]/45"
                      : "border-[var(--border)]/70 hover:border-[var(--border)]"
                  )}
                >
                  {item.icon && <div className="shrink-0 mt-0.5">{item.icon}</div>}
                  <div className="min-w-0 flex-1 pr-5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-heading font-bold text-xs text-[var(--text)] truncate flex items-center gap-1.5">
                        {item.unread && (
                          <span className="w-1.5 h-1.5 rounded-full bg-[var(--burgundy)] shrink-0" />
                        )}
                        <span className="truncate">{item.title}</span>
                      </span>
                      <span className="shrink-0 font-mono text-[10px] text-[var(--text-soft)]">
                        {item.time}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] font-sans text-[var(--text-soft)] line-clamp-2 leading-snug">
                      {item.body}
                    </p>
                  </div>

                  <button
                    type="button"
                    aria-label={`Dismiss ${item.title}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      dismiss(item.id, 1);
                    }}
                    className="absolute -right-1.5 -top-1.5 w-6 h-6 rounded-full border border-[var(--border)] bg-white text-[var(--text-soft)] hover:text-[var(--burgundy)] shadow-xs flex items-center justify-center opacity-100 md:opacity-0 md:group-hover:opacity-100 md:focus:opacity-100 transition-opacity cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
