"use client";

import React, { useState, useEffect } from "react";
import { useAuth } from "@/components/providers/auth-provider";
import { PikaIcon } from "@pikaicons/react";
import {
  HeartDuoStrokeIcon,
  NotificationBellOnDuoStrokeIcon,
} from "@pikaicons/core-free";
import { motion, AnimatePresence } from "framer-motion";

export default function PushOptInBanner() {
  const { partner } = useAuth();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const pushChoice = localStorage.getItem("pairfect_push_opt_in_choice");
    if (!pushChoice && partner) {
      const timer = setTimeout(() => setVisible(true), 3000);
      return () => clearTimeout(timer);
    }
  }, [partner]);

  const handleOptIn = async () => {
    localStorage.setItem("pairfect_push_opt_in_choice", "enabled");
    setVisible(false);

    if ("Notification" in window) {
      try {
        await Notification.requestPermission();
      } catch (e) {
        console.log("Notification permission request error:", e);
      }
    }
  };

  const handleDismiss = () => {
    localStorage.setItem("pairfect_push_opt_in_choice", "dismissed");
    setVisible(false);
  };

  if (!visible || !partner) return null;

  const partnerName = partner.display_name || "your partner";

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0, y: 12, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 8, scale: 0.98 }}
        transition={{ duration: 0.24, ease: [0.23, 1, 0.32, 1] }}
        className="mb-6 p-4 rounded-[var(--radius-card)] bg-[var(--paper-warm)] border border-[var(--border)] paper-grain shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4"
      >
        <div className="flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[#FFF0F4] to-[#FFE2EA] border border-[#E2D7C9] flex items-center justify-center text-[var(--burgundy)] shrink-0 shadow-2xs">
            <PikaIcon icon={NotificationBellOnDuoStrokeIcon} size={20} />
          </div>
          <div>
            <p className="font-heading font-bold text-sm text-[var(--text)]">
              Stay close with {partnerName}
            </p>
            <p className="font-sans text-xs text-[var(--text-soft)]">
              Get a gentle chime when {partnerName} sends a letter, whisper, or hug.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleOptIn}
            className="btn-primary py-2 px-3.5 text-xs inline-flex items-center gap-1.5 active:scale-[0.97]"
          >
            <PikaIcon icon={HeartDuoStrokeIcon} size={14} />
            <span>Enable</span>
          </button>

          <button
            type="button"
            onClick={handleDismiss}
            className="btn-secondary py-2 px-3 text-xs text-[var(--text-soft)] active:scale-[0.97]"
          >
            Not now
          </button>
        </div>
      </motion.div>
    </AnimatePresence>
  );
}
