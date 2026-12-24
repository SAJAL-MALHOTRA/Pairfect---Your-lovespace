"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/components/providers/auth-provider";
import {
  X,
  Check,
  Lock,
  ArrowRight,
  Loader2,
  CheckCircle2,
} from "lucide-react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { trackPaywallViewed, trackTrialStarted } from "@/lib/analytics";

interface PlusPaywallModalProps {
  isOpen: boolean;
  onClose: () => void;
  featureTitle?: string;
  featureDescription?: string;
}

export default function PlusPaywallModal({
  isOpen,
  onClose,
  featureTitle,
  featureDescription,
}: PlusPaywallModalProps) {
  const { user } = useAuth();
  const prefersReducedMotion = useReducedMotion();
  const reloadTimerRef = useRef<number | null>(null);

  const [trialLoading, setTrialLoading] = useState(false);
  const [trialEligible, setTrialEligible] = useState<boolean | null>(null);
  const [trialMessage, setTrialMessage] = useState<string | null>(null);
  const [trialError, setTrialError] = useState<string | null>(null);

  // Check trial eligibility on modal open with AbortController cleanup
  useEffect(() => {
    if (!isOpen || !user) return;
    const controller = new AbortController();
    fetch("/api/trials/eligibility", { signal: controller.signal })
      .then((res) => res.json())
      .then((data) => {
        if (data && typeof data.eligible === "boolean") {
          setTrialEligible(data.eligible);
        } else {
          setTrialEligible(false);
        }
      })
      .catch((err) => {
        if (err?.name !== "AbortError") setTrialEligible(false);
      });

    return () => {
      controller.abort();
    };
  }, [isOpen, user]);

  // Track paywall impressions cleanly
  useEffect(() => {
    if (!isOpen) return;
    trackPaywallViewed(featureTitle || "plus_modal");
  }, [isOpen, featureTitle]);

  // Escape key close + body scroll lock while open
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [isOpen, onClose]);

  // Clear pending reload timer on unmount
  useEffect(() => {
    return () => {
      if (reloadTimerRef.current !== null) {
        window.clearTimeout(reloadTimerRef.current);
      }
    };
  }, []);

  const handleClose = () => {
    setTrialError(null);
    setTrialMessage(null);
    onClose();
  };

  const handleStartTrial = async () => {
    setTrialLoading(true);
    setTrialError(null);
    try {
      const res = await fetch("/api/trials/start", { method: "POST" });
      const data = await res.json();
      if (!res.ok || data.error) {
        throw new Error(data.error || "Failed to activate free trial.");
      }
      trackTrialStarted();
      setTrialMessage("7-day Pairfect Plus trial activated for both of you! Refreshing…");
      reloadTimerRef.current = window.setTimeout(() => {
        window.location.reload();
      }, 1500);
    } catch (err: unknown) {
      setTrialError(err instanceof Error ? err.message : "Failed to activate trial.");
    } finally {
      setTrialLoading(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: prefersReducedMotion ? 0 : 0.18 }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
        >
          {/* Backdrop click to close */}
          <div className="absolute inset-0" onClick={handleClose} aria-hidden="true" />

          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="plus-paywall-title"
            initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.94, y: 15 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.94, y: 15 }}
            transition={{ duration: prefersReducedMotion ? 0 : 0.22, ease: [0.23, 1, 0.32, 1] }}
            className="relative z-10 w-full max-w-lg rounded-[32px] bg-[var(--card)] border border-[var(--border)] shadow-2xl p-6 sm:p-8 paper-grain overflow-hidden"
            style={{
              boxShadow: "0 24px 60px rgba(232, 82, 125, 0.22)",
            }}
          >
            {/* Close button */}
            <button
              type="button"
              onClick={handleClose}
              aria-label="Close Pairfect Plus dialog"
              className="absolute top-5 right-5 p-2 rounded-full text-[var(--text-soft)] hover:text-[var(--text)] hover:bg-[var(--muted)] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--burgundy)]"
            >
              <X className="w-5 h-5" />
            </button>

            {/* Header */}
            <div className="text-center space-y-2 mb-6">
              <p className="text-xs font-semibold text-[#B42854] tracking-tight">
                Pairfect Plus
              </p>

              <h2
                id="plus-paywall-title"
                className="text-2xl sm:text-3xl font-heading font-bold text-[var(--text)] tracking-[-0.025em]"
              >
                {featureTitle || "Get Pairfect Plus"}
              </h2>

              <p className="text-xs sm:text-sm text-[var(--text-soft)] max-w-sm mx-auto leading-relaxed">
                {featureDescription ||
                  "One payment covers both of you. Pick a plan or try it free for 7 days."}
              </p>
            </div>

            {/* Value Props Checklist */}
            <div className="bg-[var(--muted)]/60 rounded-2xl p-4 sm:p-5 border border-[var(--border)] space-y-2.5 mb-6 text-xs text-[var(--text)]">
              <div className="flex items-center gap-2.5">
                <div className="w-5 h-5 rounded-full bg-rose-100 text-[#E8527D] flex items-center justify-center shrink-0">
                  <Check className="w-3 h-3 stroke-[2.5]" />
                </div>
                <span className="font-medium">
                  <strong>One price for both</strong> — your partner gets full access automatically
                </span>
              </div>
              <div className="flex items-center gap-2.5">
                <div className="w-5 h-5 rounded-full bg-rose-100 text-[#E8527D] flex items-center justify-center shrink-0">
                  <Check className="w-3 h-3 stroke-[2.5]" />
                </div>
                <span>
                  <strong>No auto-debit</strong> — pay once and renew only when you want
                </span>
              </div>
              <div className="flex items-center gap-2.5">
                <div className="w-5 h-5 rounded-full bg-rose-100 text-[#E8527D] flex items-center justify-center shrink-0">
                  <Check className="w-3 h-3 stroke-[2.5]" />
                </div>
                <span>
                  <strong>Time-capsule letters</strong> — seal notes now that only open on future anniversaries or dates
                </span>
              </div>
              <div className="flex items-center gap-2.5">
                <div className="w-5 h-5 rounded-full bg-rose-100 text-[#E8527D] flex items-center justify-center shrink-0">
                  <Check className="w-3 h-3 stroke-[2.5]" />
                </div>
                <span>
                  <strong>All 14 quiz packs</strong> — answer together with simultaneous reveal
                </span>
              </div>
              <div className="flex items-center gap-2.5">
                <div className="w-5 h-5 rounded-full bg-rose-100 text-[#E8527D] flex items-center justify-center shrink-0">
                  <Check className="w-3 h-3 stroke-[2.5]" />
                </div>
                <span>
                  <strong>Unlimited bouquets &amp; mixtapes</strong> — arrange botanical blooms and Spotify tapes anytime
                </span>
              </div>
            </div>

            {/* Trial Success / Error Messages */}
            {trialMessage && (
              <div className="mb-4 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2 animate-fade-in">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
                <span>{trialMessage}</span>
              </div>
            )}

            {trialError && (
              <div className="mb-4 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2 animate-fade-in">
                <Lock className="w-4 h-4 shrink-0 text-rose-600" />
                <span>{trialError}</span>
              </div>
            )}

            {/* Action CTAs */}
            <div className="space-y-3">
              {trialEligible === true && (
                <button
                  type="button"
                  onClick={handleStartTrial}
                  disabled={trialLoading}
                  className="w-full btn-journal py-3 px-6 text-xs font-mono font-bold flex items-center justify-center gap-2 shadow-md cursor-pointer hover:scale-[1.01] transition-transform"
                >
                  {trialLoading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Activating Trial…</span>
                    </>
                  ) : (
                    <span>Start 7-Day Free Trial (No Card Needed)</span>
                  )}
                </button>
              )}

              <Link
                href="/checkout?plan=plus-quarterly"
                onClick={handleClose}
                className={`w-full text-center py-3 px-6 rounded-2xl text-xs font-mono font-bold transition-all inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                  trialEligible === false
                    ? "btn-journal shadow-md hover:scale-[1.01]"
                    : "bg-white hover:bg-[var(--muted)] text-[var(--text)] border border-[var(--border)]"
                }`}
              >
                <span>View All Plans (from ₹129/mo or ₹249 for 3 months)</span>
                <ArrowRight className="w-3.5 h-3.5 shrink-0" />
              </Link>
            </div>

            {/* Fine print */}
            <p className="text-[10px] font-mono text-center text-[var(--text-soft)] mt-4">
              No auto-debit surprises. Single payment covers both partners.
            </p>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
