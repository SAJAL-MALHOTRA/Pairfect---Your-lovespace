"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import { AlertTriangle, X } from "lucide-react";

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  busy?: boolean;
  sheet?: boolean;
  onConfirm: () => void | Promise<void>;
  onCancel: () => void;
}

/**
 * Accessible Pairfect confirmation modal replacing native browser confirm popups.
 * Powered by transitions.dev `.t-modal` (250ms open / 150ms close asymmetry),
 * with full Tab focus trap, focus restoration, and unique ARIA IDs.
 */
export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  destructive = false,
  busy = false,
  sheet = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const titleId = useId();
  const descId = useId();
  const [phase, setPhase] = useState<"closed" | "open" | "closing">(
    open ? "open" : "closed"
  );

  const dialogRef = useRef<HTMLDivElement>(null);
  const cancelBtnRef = useRef<HTMLButtonElement>(null);
  const onCancelRef = useRef(onCancel);
  const busyRef = useRef(busy);
  const prevFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    onCancelRef.current = onCancel;
  }, [onCancel]);

  useEffect(() => {
    busyRef.current = busy;
  }, [busy]);

  // Animate phase transitions via rAF callbacks (React 19 compiler-clean)
  useEffect(() => {
    if (open) {
      let raf2 = 0;
      const raf1 = requestAnimationFrame(() => {
        raf2 = requestAnimationFrame(() => setPhase("open"));
      });
      return () => {
        cancelAnimationFrame(raf1);
        cancelAnimationFrame(raf2);
      };
    }

    if (phase !== "closed") {
      const raf = requestAnimationFrame(() => setPhase("closing"));
      const timer = setTimeout(() => {
        setPhase("closed");
      }, 190);
      return () => {
        cancelAnimationFrame(raf);
        clearTimeout(timer);
      };
    }
  }, [open, phase]);

  // Focus trap, initial focus, body scroll lock, Escape, and focus restoration
  useEffect(() => {
    if (!open) return;

    prevFocusRef.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const focusRaf = requestAnimationFrame(() => {
      cancelBtnRef.current?.focus();
    });

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (!busyRef.current) {
          e.preventDefault();
          onCancelRef.current();
        }
        return;
      }
      if (e.key !== "Tab") return;
      const root = dialogRef.current;
      if (!root) return;
      const focusables = Array.from(
        root.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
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

    document.addEventListener("keydown", onKeyDown);
    return () => {
      cancelAnimationFrame(focusRaf);
      document.body.style.overflow = prevOverflow;
      document.removeEventListener("keydown", onKeyDown);
      prevFocusRef.current?.focus();
    };
  }, [open]);

  if (!open && phase === "closed") return null;

  const stateClass =
    phase === "open" ? "is-open" : phase === "closing" ? "is-closing" : "";

  return (
    <div
      className={`fixed inset-0 z-[130] flex justify-center ${sheet ? "items-end sm:items-center sm:p-4" : "items-center p-4"}`}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={description ? descId : undefined}
    >
      <div
        className={`t-modal-backdrop ${stateClass} fixed inset-0 bg-[#2D1B24]/45 backdrop-blur-[3px]`}
        onClick={() => {
          if (!busy) onCancel();
        }}
        aria-hidden="true"
      />
      <div
        ref={dialogRef}
        className={`t-modal ${stateClass} relative w-full max-w-sm ${sheet ? "rounded-t-3xl sm:rounded-3xl max-h-[90dvh] overflow-auto pb-[max(1.25rem,env(safe-area-inset-bottom))]" : "rounded-3xl"} bg-[#FFFDFB] border border-[#F5CAD6] shadow-[0_24px_60px_-20px_rgba(45,27,36,0.35)] p-5 sm:p-6 space-y-4`}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            {destructive && (
              <div className="w-9 h-9 rounded-2xl bg-[#FFE8F0] border border-[#F5CAD6] flex items-center justify-center shrink-0 text-[#E11D48]">
                <AlertTriangle className="w-4 h-4" />
              </div>
            )}
            <h2
              id={titleId}
              className="font-heading font-bold text-base text-[#2D1B24] leading-snug"
            >
              {title}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => {
              if (!busy) onCancel();
            }}
            disabled={busy}
            aria-label="Close dialog"
            className="min-h-11 min-w-11 -mr-2 -mt-2 rounded-full flex items-center justify-center text-[#6B4E5D] hover:bg-[#FFE8F0] hover:text-[#2D1B24] transition-colors cursor-pointer disabled:opacity-40"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {description && (
          <p
            id={descId}
            className="text-xs sm:text-sm text-[#6B4E5D] leading-relaxed"
          >
            {description}
          </p>
        )}

        <div className={`flex gap-2.5 pt-1 ${sheet ? "flex-col-reverse" : "items-center justify-end"}`}>
          <button
            ref={cancelBtnRef}
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="min-h-11 px-4 py-2 rounded-xl border border-[#F5CAD6] bg-white hover:bg-[#FFF4F7] text-xs font-heading font-bold text-[#59474C] transition-colors cursor-pointer disabled:opacity-50"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            className={`min-h-11 px-4 py-2 rounded-xl text-xs font-heading font-bold text-white shadow-xs transition-colors cursor-pointer disabled:opacity-50 ${
              destructive
                ? "bg-[#E11D48] hover:bg-[#BE123C]"
                : "bg-[var(--action)] hover:brightness-95"
            }`}
          >
            {busy ? "Working…" : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
