"use client";

import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { PikaIcon } from "@pikaicons/react";
import { HeartDuoStrokeIcon, MoonDuoStrokeIcon, SunDuoStrokeIcon } from "@pikaicons/core-free";

interface CoupleBeanPortraitProps {
  variant: "you" | "partner";
  name: string;
  city: string;
  isDay?: boolean;
  temperature?: number;
  photoUrl?: string | null;
}

const SPRING_SOFT = { type: "spring" as const, stiffness: 340, damping: 24 };

/**
 * Bespoke Pairfect IP Bean Portrait for the Meanwhile proximity bridge.
 * Crafted from scratch in the Pairfect Rose + Lavender/Sky character language
 * with natural blinking, breathing sway, sky-aware halo, and tactile tap hearts.
 */
export function CoupleBeanPortrait({
  variant,
  name,
  city,
  isDay = true,
  temperature,
  photoUrl,
}: CoupleBeanPortraitProps) {
  const [burstKey, setBurstKey] = useState(0);
  const isYou = variant === "you";
  void photoUrl;

  const ringGradient = isYou
    ? "from-[#FF5E8E] via-[#FF8FAB] to-[#FFC2D4]"
    : "from-[#4F86F7] via-[#93B4FF] to-[#C4B5FD]";

  // Always keep bright pastel sky/lavender canvas so the partner bean's arms & outlines pop cleanly day or night
  const ambientBg = isYou
    ? "bg-gradient-to-b from-[#FFE8F0] to-[#FFE1EA]"
    : isDay
    ? "bg-gradient-to-b from-[#EEF5FF] to-[#E3ECFF]"
    : "bg-gradient-to-b from-[#EFEFFF] to-[#E0E4FF]";

  return (
    <div className="relative z-10 flex flex-col items-center text-center space-y-2 shrink-0 w-[104px] sm:w-[126px]">
      <motion.button
        type="button"
        onClick={() => setBurstKey((k) => k + 1)}
        whileHover={{ scale: 1.07, y: -3 }}
        whileTap={{ scale: 0.94, y: 1 }}
        transition={SPRING_SOFT}
        aria-label={`${name} in ${city}`}
        className="relative group cursor-pointer focus:outline-none"
      >
        {/* Soft sky-aware ambient halo */}
        <motion.div
          aria-hidden
          className={`absolute -inset-2 rounded-full blur-md opacity-45 group-hover:opacity-75 transition-opacity ${
            isYou
              ? "bg-gradient-to-tr from-[#FF5E8E]/50 to-[#DFB7C0]/40"
              : "bg-gradient-to-tr from-[#4F86F7]/50 to-[#C4B5FD]/40"
          }`}
          animate={{ scale: [0.96, 1.06, 0.96] }}
          transition={{
            duration: isYou ? 3.8 : 4.2,
            repeat: Infinity,
            ease: "easeInOut",
          }}
        />

        {/* Tap burst floating mini heart */}
        <AnimatePresence>
          {burstKey > 0 && (
            <motion.div
              key={burstKey}
              initial={{ opacity: 0.95, y: 0, scale: 0.6 }}
              animate={{ opacity: 0, y: -36, scale: 1.15 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.75, ease: [0.23, 1, 0.32, 1] }}
              className="pointer-events-none absolute -top-2 left-1/2 -translate-x-1/2 z-30"
            >
              <PikaIcon
                icon={HeartDuoStrokeIcon}
                size={16}
                className={isYou ? "text-[#FF5E8E]" : "text-[#4F86F7]"}
              />
            </motion.div>
          )}
        </AnimatePresence>

        {/* Gradient precision medallion frame */}
        <div
          className={`relative w-[78px] h-[78px] sm:w-[92px] sm:h-[92px] rounded-full p-[2.5px] bg-gradient-to-br ${ringGradient} shadow-[0_12px_26px_-8px_rgba(36,20,30,0.22)]`}
        >
          <div
            className={`relative w-full h-full rounded-full overflow-hidden flex items-center justify-center ${ambientBg}`}
          >
            {/* Handcrafted Pairfect IP Character (Rose Bean / Lavender-Sky Bean) */}
              <motion.svg
                viewBox="0 0 100 100"
                className="w-[88%] h-[88%] overflow-visible"
                animate={{
                  y: isYou ? [0, -2.5, 0] : [0, -2.5, 0],
                  rotate: isYou ? [-1.5, 2, -1.5] : [1.5, -2, 1.5],
                }}
                transition={{
                  duration: isYou ? 3.4 : 3.9,
                  delay: isYou ? 0 : 0.45,
                  repeat: Infinity,
                  ease: "easeInOut",
                }}
              >
                <defs>
                  <linearGradient id={`beanBody-${variant}`} x1="20%" y1="0%" x2="80%" y2="100%">
                    {isYou ? (
                      <>
                        <stop offset="0%" stopColor="#FFB0C2" />
                        <stop offset="100%" stopColor="#F8839F" />
                      </>
                    ) : (
                      <>
                        <stop offset="0%" stopColor="#DDD6FE" />
                        <stop offset="100%" stopColor="#A5B4FC" />
                      </>
                    )}
                  </linearGradient>
                  <radialGradient id={`beanBelly-${variant}`} cx="50%" cy="40%" r="55%">
                    <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.92" />
                    <stop
                      offset="100%"
                      stopColor={isYou ? "#FFE4EC" : "#EEF2FF"}
                      stopOpacity="0.88"
                    />
                  </radialGradient>
                </defs>

                {/* Subtle ground shadow */}
                <ellipse cx="50" cy="91" rx="22" ry="4" fill="#1F1619" opacity="0.12" />

                {/* Tiny floating heart above bean */}
                <motion.path
                  d="M50 14 C50 11.5 47.5 9.5 45.2 9.5 C43.2 9.5 41.8 11 41.8 12.6 C41.8 11 40.4 9.5 38.4 9.5 C36.1 9.5 33.6 11.5 33.6 14 C33.6 17.8 41.8 22.5 41.8 22.5 C41.8 22.5 50 17.8 50 14 Z"
                  transform={isYou ? "translate(8, -2) scale(0.85)" : "translate(12, -2) scale(0.85)"}
                  fill={isYou ? "#FF5E8E" : "#60A5FA"}
                  animate={{ y: [0, -4, 0], opacity: [0.65, 1, 0.65], scale: [0.82, 0.96, 0.82] }}
                  transition={{ duration: 2.8, repeat: Infinity, ease: "easeInOut" }}
                />

                {/* Little bean arm reaching toward partner */}
                <motion.path
                  d={isYou ? "M 73 58 Q 84 54 88 49" : "M 27 58 Q 16 54 12 49"}
                  stroke="#1F1619"
                  strokeWidth="3.2"
                  strokeLinecap="round"
                  fill="none"
                  animate={{ rotate: isYou ? [0, -8, 0] : [0, 8, 0] }}
                  transition={{ duration: 2.6, repeat: Infinity, ease: "easeInOut" }}
                  style={{ transformOrigin: isYou ? "73px 58px" : "27px 58px" }}
                />

                {/* Outer arm resting */}
                <path
                  d={isYou ? "M 25 60 Q 19 67 24 72" : "M 75 60 Q 81 67 76 72"}
                  stroke="#1F1619"
                  strokeWidth="3"
                  strokeLinecap="round"
                  fill="none"
                />

                {/* Pill-bean body */}
                <rect
                  x="25"
                  y="24"
                  width="50"
                  height="64"
                  rx="25"
                  fill={`url(#beanBody-${variant})`}
                  stroke="#1F1619"
                  strokeWidth="3"
                />

                {/* Soft cream inner face/belly */}
                <ellipse
                  cx="50"
                  cy="60"
                  rx="18"
                  ry="23"
                  fill={`url(#beanBelly-${variant})`}
                />

                {/* Natural Blinking Eyes */}
                {isYou ? (
                  <motion.g
                    animate={{ scaleY: [1, 1, 0.1, 1, 1] }}
                    transition={{
                      duration: 4.4,
                      repeat: Infinity,
                      times: [0, 0.88, 0.91, 0.94, 1],
                    }}
                    style={{ transformOrigin: "50px 51px" }}
                  >
                    <circle cx="41" cy="51" r="3.4" fill="#1F1619" />
                    <circle cx="59" cy="51" r="3.4" fill="#1F1619" />
                    <circle cx="42.1" cy="49.8" r="1.2" fill="#FFFFFF" />
                    <circle cx="60.1" cy="49.8" r="1.2" fill="#FFFFFF" />
                  </motion.g>
                ) : (
                  /* Happy curved smiling eyes like the lavender Pairfect Bean IP */
                  <motion.g
                    animate={{ y: [0, -0.8, 0] }}
                    transition={{ duration: 3.2, repeat: Infinity, ease: "easeInOut" }}
                  >
                    <path
                      d="M 37 51 Q 41 46.5 45 51"
                      stroke="#1F1619"
                      strokeWidth="2.8"
                      strokeLinecap="round"
                      fill="none"
                    />
                    <path
                      d="M 55 51 Q 59 46.5 63 51"
                      stroke="#1F1619"
                      strokeWidth="2.8"
                      strokeLinecap="round"
                      fill="none"
                    />
                  </motion.g>
                )}

                {/* Rosy Blush Cheeks */}
                <circle
                  cx="35"
                  cy="57"
                  r="3.6"
                  fill={isYou ? "#FB7185" : "#A78BFA"}
                  opacity="0.7"
                />
                <circle
                  cx="65"
                  cy="57"
                  r="3.6"
                  fill={isYou ? "#FB7185" : "#A78BFA"}
                  opacity="0.7"
                />

                {/* Warm Smile */}
                {isYou ? (
                  <path
                    d="M 46.5 57.5 Q 50 61 53.5 57.5"
                    stroke="#1F1619"
                    strokeWidth="2.3"
                    strokeLinecap="round"
                    fill="none"
                  />
                ) : (
                  <path
                    d="M 46 57 Q 50 62 54 57 Z"
                    fill="#F43F5E"
                    stroke="#1F1619"
                    strokeWidth="1.8"
                    strokeLinejoin="round"
                  />
                )}
              </motion.svg>
          </div>

          {/* Local Time-of-Day Pill Badge on Rim */}
          <span
            title={isDay ? "Daytime" : "Nighttime"}
            className={`absolute -bottom-1 -right-1 w-6 h-6 rounded-full border-2 border-white shadow-sm flex items-center justify-center ${
              isDay
                ? "bg-amber-100 text-amber-600"
                : "bg-indigo-950 text-indigo-200"
            }`}
          >
            <PikaIcon
              icon={isDay ? SunDuoStrokeIcon : MoonDuoStrokeIcon}
              size={12}
            />
          </span>
        </div>
      </motion.button>

      {/* Name + City + Temp */}
      <div className="space-y-0.5 min-w-0 w-full">
        <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-[var(--text)] block truncate">
          {name}
        </span>
        <span className="text-[10.5px] font-sans text-[var(--text-soft)] block truncate">
          {city}
          {typeof temperature === "number" ? ` · ${temperature}°` : ""}
        </span>
      </div>
    </div>
  );
}

/**
 * Unbroken Silk Thread Connection Bridge.
 * Physically stretches from portrait rim to portrait rim (tucked behind both
 * circles with zero disconnected gap), unbroken through the central heartbeat
 * charm so the two people are visibly, warmly tied together across any distance.
 */
export function CoupleConnectionBridge({
  distanceLabel,
  sublabel,
}: {
  distanceLabel: string;
  sublabel?: string;
}) {
  const uid = React.useId().replace(/:/g, "");
  const threadGradId = `pf-thread-grad-${uid}`;
  const auraGradId = `pf-aura-grad-${uid}`;
  const pulseGradId = `pf-pulse-grad-${uid}`;

  // Smooth continuous arch: endpoints at y=36 (aligned with portrait centers), exact apex at (150, 20)
  const threadPath = "M 0 36 Q 150 4 300 36";

  return (
    <div
      className="flex-1 self-start relative z-0 -mx-[38px] sm:-mx-[44px] mt-[4px] sm:mt-[10px] flex flex-col items-center select-none min-w-[96px]"
      aria-label={`Connected across ${distanceLabel}`}
    >
      {/* Full-span unbroken silk thread stretching directly into both portrait circles */}
      <div className="relative w-full h-[64px]">
        <svg
          className="w-full h-full overflow-visible"
          viewBox="0 0 300 64"
          preserveAspectRatio="none"
          fill="none"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id={threadGradId} x1="0" y1="32" x2="300" y2="32" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FF5E8E" />
              <stop offset="50%" stopColor="#E6569C" />
              <stop offset="100%" stopColor="#5B86F7" />
            </linearGradient>

            <linearGradient id={auraGradId} x1="0" y1="32" x2="300" y2="32" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FF5E8E" stopOpacity="0.18" />
              <stop offset="50%" stopColor="#F06292" stopOpacity="0.22" />
              <stop offset="100%" stopColor="#5B86F7" stopOpacity="0.18" />
            </linearGradient>

            <radialGradient id={pulseGradId} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.95" />
              <stop offset="45%" stopColor="#FF85A9" stopOpacity="0.55" />
              <stop offset="100%" stopColor="#FF5E8E" stopOpacity="0" />
            </radialGradient>
          </defs>

          {/* Soft warm halo ribbon hugging the unbroken thread */}
          <path
            d={threadPath}
            stroke={`url(#${auraGradId})`}
            strokeWidth="8"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
          />

          {/* Continuous unbroken silk thread connecting both portraits */}
          <motion.path
            d={threadPath}
            stroke={`url(#${threadGradId})`}
            strokeWidth="2.4"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
            initial={{ pathLength: 0.2, opacity: 0.5 }}
            animate={{ pathLength: 1, opacity: 1 }}
            transition={{ duration: 0.95, ease: [0.23, 1, 0.32, 1] }}
          />

          {/* Warm traveling heartbeat light gliding uninterrupted from portrait to portrait */}
          <g>
            <ellipse rx="7" ry="6" fill={`url(#${pulseGradId})`} />
            <ellipse rx="2.2" ry="2" fill="#FFFFFF" />
            <animateMotion
              dur="4.2s"
              repeatCount="indefinite"
              path={threadPath}
              keyPoints="0;1"
              keyTimes="0;1"
              calcMode="spline"
              keySplines="0.42 0 0.58 1"
            />
          </g>
        </svg>

        {/* Warm Heart Charm resting directly ON the apex (y=20px) of the unbroken thread */}
        <div className="pointer-events-none absolute top-[20px] left-1/2 -translate-x-1/2 -translate-y-1/2 flex items-center justify-center">
          <motion.span
            aria-hidden
            className="absolute w-9 h-9 rounded-full bg-[#FF5E8E]/20"
            animate={{ scale: [0.9, 1.55], opacity: [0.55, 0] }}
            transition={{ duration: 2.8, repeat: Infinity, ease: "easeOut" }}
          />
          <motion.div
            animate={{ scale: [1, 1.07, 1] }}
            transition={{ duration: 2.8, repeat: Infinity, ease: "easeInOut" }}
            className="relative w-8 h-8 rounded-full bg-gradient-to-br from-[#FF5E8E] via-[#E8527D] to-[#5B86F7] border-[2.5px] border-white flex items-center justify-center shadow-[0_6px_16px_-3px_rgba(232,82,125,0.42)]"
          >
            <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 fill-white" aria-hidden="true">
              <path d="M12 20.6c-.35 0-8.2-5.15-8.2-10.2 0-3.05 2.4-5.2 5.15-5.2 1.65 0 2.7.9 3.05 1.85.35-.95 1.4-1.85 3.05-1.85 2.75 0 5.15 2.15 5.15 5.2 0 5.05-7.85 10.2-8.2 10.2Z" />
            </svg>
          </motion.div>
        </div>
      </div>

      {sublabel && (
        <span className="-mt-1 text-[11px] font-medium text-[#736065] tracking-tight tabular-nums">
          {sublabel}
        </span>
      )}
    </div>
  );
}
