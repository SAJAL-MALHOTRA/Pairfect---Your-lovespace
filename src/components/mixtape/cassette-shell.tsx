"use client";

import React, { useId } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { CASSETTE_PATTERNS, CassettePatternConfig } from "./cassette-patterns";
import "./cassette-shell.css";

const DARK_PATTERN_IDS = new Set(["dark-star", "espresso-floral", "forest-stars"]);

interface CassetteShellProps {
  patternId?: string;
  tapeTitle?: string;
  recipientName?: string;
  isPlaying?: boolean;
  side?: "A" | "B";
  size?: "sm" | "md" | "lg";
  className?: string;
}

export function PatternBackground({
  patternType,
}: {
  patternType: CassettePatternConfig["patternType"];
}) {
  const uid = useId().replace(/:/g, "");
  const pid = `pat-${patternType}-${uid}`;

  switch (patternType) {
    case "clover":
      return (
        <svg className="absolute inset-0 w-full h-full opacity-75" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <pattern id={pid} width="32" height="32" patternUnits="userSpaceOnUse">
              <g transform="translate(16, 16) scale(0.62)" fill="#44754E" opacity="0.72">
                <circle cx="-5" cy="-5" r="4.5" />
                <circle cx="5" cy="-5" r="4.5" />
                <circle cx="-5" cy="5" r="4.5" />
                <circle cx="5" cy="5" r="4.5" />
                <path d="M0,0 Q-2,10 6,14" stroke="#44754E" strokeWidth="1.8" fill="none" />
              </g>
              <circle cx="4" cy="4" r="1.4" fill="#5F8E68" opacity="0.38" />
              <circle cx="28" cy="28" r="1.4" fill="#5F8E68" opacity="0.38" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill={`url(#${pid})`} />
        </svg>
      );

    case "yellow-plaid":
      return (
        <svg className="absolute inset-0 w-full h-full opacity-80" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <pattern id={pid} width="28" height="28" patternUnits="userSpaceOnUse">
              <rect width="28" height="28" fill="#FFFCEB" />
              <rect x="0" y="0" width="28" height="6" fill="#FCE788" opacity="0.65" />
              <rect x="0" y="0" width="6" height="28" fill="#FCE788" opacity="0.65" />
              <line x1="0" y1="18" x2="28" y2="18" stroke="#E6BF42" strokeWidth="1.2" opacity="0.7" />
              <line x1="18" y1="0" x2="18" y2="28" stroke="#E6BF42" strokeWidth="1.2" opacity="0.7" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill={`url(#${pid})`} />
        </svg>
      );

    case "gingham-red":
      return (
        <svg className="absolute inset-0 w-full h-full opacity-80" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <pattern id={pid} width="24" height="24" patternUnits="userSpaceOnUse">
              <rect width="24" height="24" fill="#FFFFFF" />
              <rect x="0" y="0" width="12" height="12" fill="#FFAEC0" opacity="0.45" />
              <rect x="12" y="12" width="12" height="12" fill="#FFAEC0" opacity="0.45" />
              <rect x="12" y="0" width="12" height="12" fill="#FF8BA5" opacity="0.65" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill={`url(#${pid})`} />
        </svg>
      );

    case "blue-floral":
      return (
        <svg className="absolute inset-0 w-full h-full opacity-85" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <pattern id={pid} width="30" height="30" patternUnits="userSpaceOnUse">
              <rect width="30" height="30" fill="#E8F2FA" />
              <g transform="translate(15, 15)">
                {[0, 60, 120, 180, 240, 300].map((deg) => (
                  <ellipse
                    key={deg}
                    rx="2"
                    ry="5"
                    transform={`rotate(${deg}) translate(0, -4)`}
                    fill="#FFFFFF"
                    opacity="0.95"
                  />
                ))}
                <circle cx="0" cy="0" r="2.2" fill="#F4D368" />
              </g>
              <circle cx="4" cy="4" r="1.2" fill="#90BFE5" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill={`url(#${pid})`} />
        </svg>
      );

    case "dark-star":
      return (
        <svg className="absolute inset-0 w-full h-full opacity-90" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <pattern id={pid} width="28" height="28" patternUnits="userSpaceOnUse">
              <rect width="28" height="28" fill="#2E1F18" />
              <path
                d="M14,6 Q14,14 6,14 Q14,14 14,22 Q14,14 22,14 Q14,14 14,6 Z"
                fill="#E8BA7B"
                opacity="0.8"
              />
              <circle cx="3" cy="3" r="1" fill="#DDB06C" opacity="0.4" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill={`url(#${pid})`} />
        </svg>
      );

    case "espresso-floral":
      return (
        <svg className="absolute inset-0 w-full h-full opacity-85" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <pattern id={pid} width="34" height="34" patternUnits="userSpaceOnUse">
              <rect width="34" height="34" fill="#3D271D" />
              <g fill="#D6B89E" opacity="0.6">
                <circle cx="17" cy="17" r="4" />
                <path d="M17,9 C15,13 19,13 17,9 Z" />
                <path d="M25,17 C21,15 21,19 25,17 Z" />
                <path d="M17,25 C15,21 19,21 17,25 Z" />
                <path d="M9,17 C13,15 13,19 9,17 Z" />
              </g>
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill={`url(#${pid})`} />
        </svg>
      );

    case "beige-botanical":
      return (
        <svg className="absolute inset-0 w-full h-full opacity-80" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <pattern id={pid} width="32" height="32" patternUnits="userSpaceOnUse">
              <rect width="32" height="32" fill="#F5EFE6" />
              <g stroke="#7D6250" strokeWidth="1.2" fill="none" opacity="0.65">
                <path d="M8,26 Q16,18 24,10" />
                <circle cx="14" cy="19" r="2" fill="#7D6250" />
                <circle cx="19" cy="14" r="2" fill="#7D6250" />
                <circle cx="24" cy="10" r="2" fill="#7D6250" />
              </g>
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill={`url(#${pid})`} />
        </svg>
      );

    case "brown-gingham":
      return (
        <svg className="absolute inset-0 w-full h-full opacity-75" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <pattern id={pid} width="22" height="22" patternUnits="userSpaceOnUse">
              <rect width="22" height="22" fill="#FAF6F0" />
              <rect x="0" y="0" width="11" height="11" fill="#C5B09E" opacity="0.5" />
              <rect x="11" y="11" width="11" height="11" fill="#C5B09E" opacity="0.5" />
              <rect x="11" y="0" width="11" height="11" fill="#99806E" opacity="0.75" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill={`url(#${pid})`} />
        </svg>
      );

    case "pastel-stripes":
      return (
        <svg className="absolute inset-0 w-full h-full opacity-85" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <pattern id={pid} width="24" height="24" patternUnits="userSpaceOnUse">
              <rect x="0" y="0" width="6" height="24" fill="#FCECE2" />
              <rect x="6" y="0" width="6" height="24" fill="#F9DFD2" />
              <rect x="12" y="0" width="6" height="24" fill="#E6EEF3" />
              <rect x="18" y="0" width="6" height="24" fill="#FFF8EE" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill={`url(#${pid})`} />
        </svg>
      );

    case "cream-windowpane":
      return (
        <svg className="absolute inset-0 w-full h-full opacity-75" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <pattern id={pid} width="22" height="22" patternUnits="userSpaceOnUse">
              <rect width="22" height="22" fill="#FAF5EB" />
              <line x1="0" y1="0" x2="22" y2="0" stroke="#C9B8A3" strokeWidth="1" opacity="0.75" />
              <line x1="0" y1="0" x2="0" y2="22" stroke="#C9B8A3" strokeWidth="1" opacity="0.75" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill={`url(#${pid})`} />
        </svg>
      );

    case "pearl-dotted":
      return (
        <svg className="absolute inset-0 w-full h-full opacity-80" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <pattern id={pid} width="18" height="18" patternUnits="userSpaceOnUse">
              <rect width="18" height="18" fill="#FCFAF6" />
              <circle cx="9" cy="9" r="1.8" fill="#8C7A6D" opacity="0.5" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill={`url(#${pid})`} />
        </svg>
      );

    case "powder-slate":
      return (
        <svg className="absolute inset-0 w-full h-full opacity-80" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <pattern id={pid} width="20" height="20" patternUnits="userSpaceOnUse">
              <rect width="20" height="20" fill="#E2E9EC" />
              <circle cx="10" cy="10" r="1.6" fill="#758B93" opacity="0.5" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill={`url(#${pid})`} />
        </svg>
      );

    case "forest-stars":
      return (
        <svg className="absolute inset-0 w-full h-full opacity-90" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <pattern id={pid} width="26" height="26" patternUnits="userSpaceOnUse">
              <rect width="26" height="26" fill="#243428" />
              <polygon
                points="13,7 14.5,11.5 19,13 14.5,14.5 13,19 11.5,14.5 7,13 11.5,11.5"
                fill="#D3E5D8"
                opacity="0.8"
              />
              <circle cx="4" cy="4" r="1" fill="#A8C8B1" opacity="0.5" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill={`url(#${pid})`} />
        </svg>
      );

    case "sage-leaf":
      return (
        <svg className="absolute inset-0 w-full h-full opacity-85" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <pattern id={pid} width="30" height="30" patternUnits="userSpaceOnUse">
              <rect width="30" height="30" fill="#DEE7E1" />
              <g fill="#4F715C" opacity="0.65">
                <ellipse cx="15" cy="11" rx="2.5" ry="5.5" transform="rotate(-25, 15, 11)" />
                <ellipse cx="15" cy="19" rx="2.5" ry="5.5" transform="rotate(25, 15, 19)" />
                <circle cx="15" cy="15" r="1.5" />
              </g>
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill={`url(#${pid})`} />
        </svg>
      );

    case "olive-checker":
      return (
        <svg className="absolute inset-0 w-full h-full opacity-80" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <pattern id={pid} width="20" height="20" patternUnits="userSpaceOnUse">
              <rect width="20" height="20" fill="#EFF2E1" />
              <rect x="0" y="0" width="10" height="10" fill="#9DAA73" opacity="0.65" />
              <rect x="10" y="10" width="10" height="10" fill="#9DAA73" opacity="0.65" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill={`url(#${pid})`} />
        </svg>
      );

    case "mint-bouquet":
      return (
        <svg className="absolute inset-0 w-full h-full opacity-85" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <pattern id={pid} width="30" height="30" patternUnits="userSpaceOnUse">
              <rect width="30" height="30" fill="#EDF5EF" />
              <circle cx="15" cy="15" r="3.5" fill="#E8879A" opacity="0.8" />
              <circle cx="12" cy="14" r="2.2" fill="#528362" opacity="0.6" />
              <circle cx="18" cy="16" r="2.2" fill="#528362" opacity="0.6" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill={`url(#${pid})`} />
        </svg>
      );

    case "cream-heart":
      return (
        <svg className="absolute inset-0 w-full h-full opacity-85" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <pattern id={pid} width="26" height="26" patternUnits="userSpaceOnUse">
              <rect width="26" height="26" fill="#FDF8F5" />
              <path
                d="M13,11 C11.5,8 8,8.5 8,11.5 C8,14.5 13,18 13,18 C13,18 18,14.5 18,11.5 C18,8.5 14.5,8 13,11 Z"
                fill="#C64761"
                opacity="0.75"
              />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill={`url(#${pid})`} />
        </svg>
      );

    case "hunter-tartan":
      return (
        <svg className="absolute inset-0 w-full h-full opacity-80" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <pattern id={pid} width="24" height="24" patternUnits="userSpaceOnUse">
              <rect width="24" height="24" fill="#E1EBE5" />
              <rect x="0" y="0" width="24" height="5" fill="#7FA790" opacity="0.45" />
              <rect x="0" y="0" width="5" height="24" fill="#7FA790" opacity="0.45" />
              <line x1="0" y1="16" x2="24" y2="16" stroke="#486D58" strokeWidth="1.2" opacity="0.7" />
              <line x1="16" y1="0" x2="16" y2="24" stroke="#486D58" strokeWidth="1.2" opacity="0.7" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill={`url(#${pid})`} />
        </svg>
      );

    default:
      return null;
  }
}

const REEL_TEETH_ANGLES = [0, 60, 120, 180, 240, 300] as const;

function TapeReel() {
  return (
    <div className="cs-reel" aria-hidden="true">
      <div className="cs-reel-rotor">
        <div className="cs-reel-core" />
        {REEL_TEETH_ANGLES.map((deg) => (
          <span
            key={deg}
            className="cs-reel-tooth"
            style={{ transform: `rotate(${deg}deg) translateY(-1.85cqw)` }}
          />
        ))}
      </div>
    </div>
  );
}

export function CassetteShell({
  patternId = "clover",
  tapeTitle = "Mixtape for you",
  recipientName = "for you",
  isPlaying = false,
  side = "A",
  size = "md",
  className = "",
}: CassetteShellProps) {
  const prefersReducedMotion = useReducedMotion();
  const pattern =
    CASSETTE_PATTERNS.find((p) => p.id === patternId) || CASSETTE_PATTERNS[0];
  const isDarkLabel = DARK_PATTERN_IDS.has(pattern.id);

  const cleanTitle = tapeTitle?.trim() || "Mixtape for you";
  const cleanRecipient = recipientName?.trim() || "";

  return (
    <div
      className={`cs-deck ${className}`}
      data-size={size}
      data-playing={isPlaying}
      style={{ perspective: 1100 }}
    >
      <motion.div
        animate={prefersReducedMotion ? undefined : { rotateY: 0, scale: 1 }}
        transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
        className="cs-stage"
      >
        {/* Photorealistic 3D studio-rendered warm-ivory compact cassette shell plate */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/mixtape/cassette-shell-plate.webp?v=1"
          alt=""
          aria-hidden="true"
          draggable={false}
          decoding="sync"
          fetchPriority="high"
          className="cs-plate"
        />

        {/* Molded top shell technical stamp */}
        <div className="cs-shell-stamp" aria-hidden="true">
          <span>SIDE {side}</span>
          <span>IEC I · NORMAL BIAS</span>
        </div>

        {/* 1. COORDINATE-LOCKED NOTCHED PRINTED PAPER LABEL INLAY */}
        <div
          className="cs-label-bay"
          style={{ backgroundColor: pattern.labelBg }}
        >
          <PatternBackground patternType={pattern.patternType} />
          <div className="cs-paper-grain" aria-hidden="true" />

          {/* Printed Header Band */}
          <div
            className="cs-label-header"
            style={{
              backgroundColor: isDarkLabel
                ? "rgba(28, 19, 14, 0.9)"
                : "rgba(252, 249, 242, 0.94)",
              borderColor: isDarkLabel
                ? "rgba(255,255,255,0.14)"
                : "rgba(45,30,38,0.1)",
            }}
          >
            <span
              className="cs-label-title"
              style={{ color: isDarkLabel ? "#FFF6EA" : pattern.textColor }}
            >
              {cleanTitle}
            </span>
            <span
              className="cs-label-recipient"
              style={{
                backgroundColor: isDarkLabel
                  ? "rgba(255,255,255,0.08)"
                  : "rgba(255,244,247,0.9)",
                borderColor: isDarkLabel
                  ? "rgba(255,255,255,0.22)"
                  : "rgba(155, 35, 62, 0.28)",
                color: isDarkLabel ? "#FFF8F0" : "#573846",
              }}
            >
              {cleanRecipient ? `To: ${cleanRecipient}` : `Side ${side}`}
            </span>
          </div>

          {/* Printed Footer Band */}
          <div
            className="cs-label-footer"
            style={{
              backgroundColor: isDarkLabel
                ? "rgba(28, 19, 14, 0.9)"
                : "rgba(252, 249, 242, 0.93)",
              borderColor: isDarkLabel
                ? "rgba(255,255,255,0.1)"
                : "rgba(45,30,38,0.08)",
              color: isDarkLabel
                ? "rgba(255,245,235,0.82)"
                : "rgba(69,48,58,0.78)",
            }}
          >
            <span>PAIRFECT STEREO</span>
            <span>SIDE {side} · C-60</span>
          </div>
        </div>

        {/* 2. COORDINATE-LOCKED SMOKED-ACRYLIC CENTRAL TAPE WINDOW & DUAL SPINNING REELS */}
        <div className="cs-window">
          <div className="cs-tape-pack" aria-hidden="true" />
          <TapeReel />
          <div className="cs-window-gauge" aria-hidden="true">
            <div className="cs-window-ticks">
              <span>|</span>
              <span>|</span>
              <span>|</span>
              <span>|</span>
              <span>|</span>
            </div>
            <span>{isPlaying ? "PLAYING" : "60 MIN"}</span>
          </div>
          <TapeReel />
          <div className="cs-window-sheen" aria-hidden="true" />
        </div>
      </motion.div>
    </div>
  );
}

export default CassetteShell;
