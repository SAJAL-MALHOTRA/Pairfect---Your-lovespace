"use client";

import React, { useState, useEffect } from "react";
import { useAuth } from "@/components/providers/auth-provider";
import { PikaIcon } from "@pikaicons/react";
import {
  HeartDuoStrokeIcon,
  NotificationBellOnDuoStrokeIcon,
} from "@pikaicons/core-free";
import { motion, AnimatePresence, MotionConfig } from "framer-motion";

const PUSH_CHOICE_KEY = "pairfect_push_opt_in_choice";

function readPushChoice(): string | null {
  try {
    return window.localStorage.getItem(PUSH_CHOICE_KEY);
  } catch {
    return null;
  }
}

function writePushChoice(choice: "enabled" | "dismissed") {
  try {
    window.localStorage.setItem(PUSH_CHOICE_KEY, choice);
  } catch {
    // Ignore storage errors in private browsing or restricted contexts
  }
}

export default function PushOptInBanner() {
  const { partner } = useAuth();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!partner) return;
    const pushChoice = readPushChoice();
    if (!pushChoice) {
      const timer = setTimeout(() => setVisible(true), 3000);
      return () => clearTimeout(timer);
    }
  }, [partner]);

  const handleOptIn = async () => {
    writePushChoice("enabled");
    setVisible(false);

    if (typeof window !== "undefined" && "Notification" in window) {
      try {
        await Notification.requestPermission();
      } catch {
        // Ignore browser notification permission rejection errors
      }
    }
  };

  const handleDismiss = () => {
    writePushChoice("dismissed");
    setVisible(false);
  };

  if (!visible || !partner) return null;

  const partnerName = partner.display_name || "your partner";

  return (
    <MotionConfig reducedMotion="user">
      <AnimatePresence>
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 6 }}
          transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
          className="p-4 sm:p-5 rounded-[22px] bg-[var(--paper-warm)] border border-[var(--border)] shadow-[0_2px_10px_rgba(36,20,18,0.04)] flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-[#FFF2F6] border border-[var(--border)] flex items-center justify-center text-[var(--action)] shrink-0">
              <PikaIcon icon={NotificationBellOnDuoStrokeIcon} size={20} aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="font-heading font-bold text-sm text-[var(--text)]">
                Stay close with {partnerName}
              </p>
              <p className="font-sans text-xs text-[var(--text-soft)] mt-0.5 leading-relaxed">
                Get a gentle chime when {partnerName} sends a letter, whisper, or hug.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void handleOptIn()}
              className="min-h-11 px-4 rounded-xl bg-[var(--action)] hover:bg-[#B42555] active:bg-[#AD2250] text-white font-heading font-bold text-xs inline-flex items-center justify-center gap-1.5 transition-colors motion-safe:active:scale-[0.98] cursor-pointer"
            >
              <PikaIcon icon={HeartDuoStrokeIcon} size={14} aria-hidden="true" />
              <span>Enable</span>
            </button>

            <button
              type="button"
              onClick={handleDismiss}
              className="min-h-11 px-3.5 rounded-xl bg-white hover:bg-[#FFF2F6] border border-[var(--border)] font-heading font-semibold text-xs text-[var(--text-soft)] hover:text-[var(--text)] inline-flex items-center justify-center transition-colors motion-safe:active:scale-[0.98] cursor-pointer"
            >
              Not now
            </button>
          </div>
        </motion.div>
      </AnimatePresence>
    </MotionConfig>
  );
}
