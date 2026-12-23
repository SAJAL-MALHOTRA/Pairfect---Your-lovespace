"use client";

import React, { useEffect, useState } from "react";
import { CheckCircle2, AlertCircle, Info, X } from "lucide-react";

export type ToastVariant = "success" | "error" | "info";

export interface ToastAction {
  label: string;
  onClick: () => void;
}

export interface ToastItem {
  id: string;
  message: string;
  description?: string;
  variant: ToastVariant;
  duration: number;
  action?: ToastAction;
  open: boolean;
}

type Listener = (items: ToastItem[]) => void;

const MAX_TOASTS = 3;
const EXIT_MS = 270;

let items: ToastItem[] = [];
const listeners = new Set<Listener>();
const timers = new Map<
  string,
  {
    timeout: ReturnType<typeof setTimeout> | null;
    remaining: number;
    startedAt: number;
    paused: boolean;
  }
>();
let idCounter = 0;

function emit() {
  const snapshot = [...items];
  listeners.forEach((fn) => fn(snapshot));
}

function clearToastTimer(id: string) {
  const entry = timers.get(id);
  if (entry?.timeout) {
    clearTimeout(entry.timeout);
  }
  timers.delete(id);
}

function scheduleDismiss(id: string, ms: number) {
  if (ms <= 0) return;
  const existing = timers.get(id);
  if (existing?.timeout) clearTimeout(existing.timeout);
  const timeout = setTimeout(() => {
    dismissToast(id);
  }, ms);
  timers.set(id, {
    timeout,
    remaining: ms,
    startedAt: Date.now(),
    paused: false,
  });
}

function pauseToastTimer(id: string) {
  const entry = timers.get(id);
  if (!entry || entry.paused) return;
  if (entry.timeout) clearTimeout(entry.timeout);
  const elapsed = Date.now() - entry.startedAt;
  entry.remaining = Math.max(400, entry.remaining - elapsed);
  entry.timeout = null;
  entry.paused = true;
}

function resumeToastTimer(id: string) {
  const entry = timers.get(id);
  if (!entry || !entry.paused) return;
  scheduleDismiss(id, entry.remaining);
}

function removeToast(id: string) {
  clearToastTimer(id);
  items = items.filter((t) => t.id !== id);
  emit();
}

export function dismissToast(id: string) {
  clearToastTimer(id);
  let changed = false;
  items = items.map((t) => {
    if (t.id === id && t.open) {
      changed = true;
      return { ...t, open: false };
    }
    return t;
  });
  if (changed) {
    emit();
    setTimeout(() => removeToast(id), EXIT_MS);
  } else {
    removeToast(id);
  }
}

function pushToast(
  variant: ToastVariant,
  message: string,
  opts?: { description?: string; duration?: number; action?: ToastAction }
): string {
  const id = `pf-toast-${++idCounter}-${Date.now()}`;
  const duration = opts?.duration ?? (variant === "error" ? 5500 : 3800);

  const next: ToastItem = {
    id,
    message,
    description: opts?.description,
    variant,
    duration,
    action: opts?.action,
    open: false,
  };

  // Evict oldest toasts cleanly and clear their timers
  const combined = [...items, next];
  if (combined.length > MAX_TOASTS) {
    const evicted = combined.slice(0, combined.length - MAX_TOASTS);
    evicted.forEach((old) => clearToastTimer(old.id));
  }
  items = combined.slice(-MAX_TOASTS);
  emit();

  // Double-rAF guarantees the browser paints the initial closed state before transitioning to .is-open
  if (typeof window !== "undefined") {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        let updated = false;
        items = items.map((t) => {
          if (t.id === id) {
            updated = true;
            return { ...t, open: true };
          }
          return t;
        });
        if (updated) emit();
      });
    });
  }

  if (duration > 0) {
    scheduleDismiss(id, duration);
  }

  return id;
}

export const toast = {
  success: (
    message: string,
    opts?: { description?: string; duration?: number; action?: ToastAction }
  ) => pushToast("success", message, opts),
  error: (
    message: string,
    opts?: { description?: string; duration?: number; action?: ToastAction }
  ) => pushToast("error", message, opts),
  info: (
    message: string,
    opts?: { description?: string; duration?: number; action?: ToastAction }
  ) => pushToast("info", message, opts),
  dismiss: dismissToast,
};

/**
 * Global Pairfect toast viewport powered by transitions.dev `.t-toast`
 * (350ms open / 250ms close asymmetry, 16px rise, 2px cross-blur).
 * Permanently mounted so aria-live announcements always work reliably.
 */
export function PairfectToaster() {
  const [list, setList] = useState<ToastItem[]>(() => [...items]);

  useEffect(() => {
    const handler: Listener = (next) => setList(next);
    listeners.add(handler);
    // Sync any toasts pushed by child mount effects before toaster mounted
    if (items.length > 0) {
      queueMicrotask(() => setList([...items]));
    }
    return () => {
      listeners.delete(handler);
    };
  }, []);

  return (
    <div
      aria-live="polite"
      aria-relevant="additions text"
      aria-label="Notifications"
      className="fixed bottom-[calc(5.25rem+env(safe-area-inset-bottom))] lg:bottom-5 right-3 sm:right-5 left-3 sm:left-auto z-[120] flex flex-col gap-2.5 sm:w-[360px] pointer-events-none"
    >
      {list.map((t) => {
        const isError = t.variant === "error";
        const isSuccess = t.variant === "success";
        return (
          <div
            key={t.id}
            role={isError ? "alert" : "status"}
            onMouseEnter={() => pauseToastTimer(t.id)}
            onMouseLeave={() => resumeToastTimer(t.id)}
            onFocusCapture={() => pauseToastTimer(t.id)}
            onBlurCapture={() => resumeToastTimer(t.id)}
            className={`t-toast ${t.open ? "is-open" : ""} pointer-events-auto flex items-start gap-2.5 rounded-2xl border pl-3.5 pr-1.5 py-2.5 shadow-[0_14px_34px_-12px_rgba(45,27,36,0.22)] backdrop-blur-md ${
              isError
                ? "bg-[#FFF5F7]/95 border-[#F5B5C7] text-[#5C1A2F]"
                : isSuccess
                ? "bg-[#FFFDFB]/95 border-[#F5CAD6] text-[#2D1B24]"
                : "bg-[#FFFDFB]/95 border-[#EEDCE3] text-[#2D1B24]"
            }`}
          >
            <div className="shrink-0 mt-1">
              {isSuccess ? (
                <CheckCircle2 className="w-4 h-4 text-[#059669]" />
              ) : isError ? (
                <AlertCircle className="w-4 h-4 text-[#E11D48]" />
              ) : (
                <Info className="w-4 h-4 text-[#E8527D]" />
              )}
            </div>
            <div className="flex-1 min-w-0 py-0.5">
              <p className="text-xs font-heading font-bold leading-snug break-words">
                {t.message}
              </p>
              {t.description && (
                <p className="text-[11px] text-[#6B4E5D] mt-0.5 leading-relaxed break-words">
                  {t.description}
                </p>
              )}
              {t.action && (
                <button
                  type="button"
                  onClick={() => {
                    t.action?.onClick();
                    dismissToast(t.id);
                  }}
                  className="mt-1.5 inline-flex items-center px-2.5 py-1 rounded-lg bg-[#E8527D] text-white text-[11px] font-heading font-bold hover:bg-[#D8436E] transition-colors cursor-pointer"
                >
                  {t.action.label}
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismissToast(t.id)}
              aria-label="Dismiss notification"
              className="shrink-0 min-h-10 min-w-10 -my-1 flex items-center justify-center rounded-xl text-[#6B4E5D] hover:text-[#2D1B24] hover:bg-[#FFF0F5] transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
