"use client";

import React, { useId } from "react";

export type DateCardArtId = "photobooth" | "know-me" | "roulette" | "court";
export type MemoryKeepsakeArtId = "golden-hour" | "studio-strip" | "movie-night";

export function DateDeckArtwork({
  id,
  className = "w-full h-full",
}: {
  id: DateCardArtId;
  className?: string;
}) {
  const uid = useId();

  if (id === "photobooth") {
    return (
      <svg
        viewBox="0 0 320 210"
        className={className}
        preserveAspectRatio="xMidYMid slice"
        role="img"
        aria-label="Illustrated photobooth strip with pastel characters"
      >
        <defs>
          <linearGradient id={`${uid}-bg`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#FFF0F5" />
            <stop offset="100%" stopColor="#FFE1EC" />
          </linearGradient>
        </defs>
        <rect width="320" height="210" fill={`url(#${uid}-bg)`} />
        <circle cx="48" cy="40" r="24" fill="#FFD1DF" opacity="0.55" />
        <circle cx="278" cy="172" r="32" fill="#FDE68A" opacity="0.45" />

        {/* Twin Leaning Photo Strips */}
        <g transform="translate(88, 18) rotate(-5 65 90)">
          <rect x="0" y="0" width="96" height="174" rx="12" fill="#2E1A26" />
          <circle cx="10" cy="14" r="2.2" fill="#FDE7EF" />
          <circle cx="86" cy="14" r="2.2" fill="#FDE7EF" />
          <circle cx="10" cy="160" r="2.2" fill="#FDE7EF" />
          <circle cx="86" cy="160" r="2.2" fill="#FDE7EF" />
          {/* Frame 1 */}
          <rect x="10" y="24" width="76" height="40" rx="6" fill="#FCE7F3" />
          <circle cx="38" cy="45" r="10" fill="#FDA4AF" stroke="#24141E" strokeWidth="1.6" />
          <circle cx="58" cy="45" r="10" fill="#DDD6FE" stroke="#24141E" strokeWidth="1.6" />
          <path d="M45 33 C45 30 41 29 40 31 C39 29 35 30 35 33 C35 36 40 39 40 39 C40 39 45 36 45 33 Z" fill="#E8527D" />
          {/* Frame 2 */}
          <rect x="10" y="70" width="76" height="40" rx="6" fill="#DBEAFE" />
          <circle cx="38" cy="91" r="10" fill="#FDA4AF" stroke="#24141E" strokeWidth="1.6" />
          <circle cx="58" cy="91" r="10" fill="#DDD6FE" stroke="#24141E" strokeWidth="1.6" />
          <path d="M35 91 Q38 94 41 91" stroke="#24141E" strokeWidth="1.4" fill="none" strokeLinecap="round" />
          <path d="M55 91 Q58 94 61 91" stroke="#24141E" strokeWidth="1.4" fill="none" strokeLinecap="round" />
          {/* Frame 3 */}
          <rect x="10" y="116" width="76" height="40" rx="6" fill="#FEF3C7" />
          <circle cx="48" cy="136" r="12" fill="#FFFDF9" stroke="#E8527D" strokeWidth="1.6" />
          <path d="M48 142 C45 139 40 135 40 131 C40 128 44 127 48 131 C52 127 56 128 56 131 C56 135 51 139 48 142 Z" fill="#E8527D" />
        </g>

        {/* Floating pastel instant camera */}
        <g transform="translate(194, 92) rotate(8)">
          <rect x="0" y="10" width="74" height="54" rx="12" fill="#FFFFFF" stroke="#E8527D" strokeWidth="2.2" />
          <rect x="12" y="4" width="20" height="8" rx="3" fill="#FDA4AF" />
          <circle cx="37" cy="37" r="16" fill="#FFF1F5" stroke="#E8527D" strokeWidth="2" />
          <circle cx="37" cy="37" r="8" fill="#E8527D" opacity="0.85" />
          <circle cx="59" cy="21" r="4" fill="#FBBF24" />
        </g>

        {/* Starburst flash */}
        <path d="M62 110 L66 120 L76 124 L66 128 L62 138 L58 128 L48 124 L58 120 Z" fill="#FBBF24" />
        <path d="M254 44 L257 52 L265 55 L257 58 L254 66 L251 58 L243 55 L251 52 Z" fill="#E8527D" />
      </svg>
    );
  }

  if (id === "know-me") {
    return (
      <svg
        viewBox="0 0 320 210"
        className={className}
        preserveAspectRatio="xMidYMid slice"
        role="img"
        aria-label="Illustrated question match cards"
      >
        <defs>
          <linearGradient id={`${uid}-bg`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#EFF6FF" />
            <stop offset="100%" stopColor="#FCE7F3" />
          </linearGradient>
        </defs>
        <rect width="320" height="210" fill={`url(#${uid}-bg)`} />
        <circle cx="270" cy="46" r="28" fill="#BFDBFE" opacity="0.5" />
        <circle cx="48" cy="170" r="26" fill="#FBCFE8" opacity="0.6" />

        {/* Left Quiz Card */}
        <g transform="translate(56, 44) rotate(-8 50 60)">
          <rect x="0" y="0" width="96" height="122" rx="14" fill="#FFFFFF" stroke="#60A5FA" strokeWidth="2.5" />
          <rect x="12" y="14" width="72" height="16" rx="8" fill="#DBEAFE" />
          <text x="48" y="25" textAnchor="middle" fontSize="9" fontWeight="700" fill="#2563EB">
            PARTNER A
          </text>
          <text x="48" y="76" textAnchor="middle" fontSize="34" fontWeight="800" fill="#3B82F6">
            ?
          </text>
          <rect x="18" y="96" width="60" height="8" rx="4" fill="#EFF6FF" />
        </g>

        {/* Right Match Card */}
        <g transform="translate(166, 44) rotate(8 50 60)">
          <rect x="0" y="0" width="96" height="122" rx="14" fill="#FFFFFF" stroke="#E8527D" strokeWidth="2.5" />
          <rect x="12" y="14" width="72" height="16" rx="8" fill="#FFE4EA" />
          <text x="48" y="25" textAnchor="middle" fontSize="9" fontWeight="700" fill="#E11D48">
            PARTNER B
          </text>
          <path d="M48 84 C42 78 30 69 30 58 C30 50 38 46 48 55 C58 46 66 50 66 58 C66 69 54 78 48 84 Z" fill="#E8527D" />
          <rect x="18" y="96" width="60" height="8" rx="4" fill="#FFF0F5" />
        </g>

        {/* Floating Sync Spark */}
        <circle cx="160" cy="36" r="14" fill="#FFFFFF" stroke="#E8527D" strokeWidth="2" />
        <path d="M160 42 C157 39 152 36 152 32 C152 29 155 27 160 31 C165 27 168 29 168 32 C168 36 163 39 160 42 Z" fill="#F43F5E" />
      </svg>
    );
  }

  if (id === "roulette") {
    return (
      <svg
        viewBox="0 0 320 210"
        className={className}
        preserveAspectRatio="xMidYMid slice"
        role="img"
        aria-label="Illustrated pastel roulette wheel"
      >
        <defs>
          <linearGradient id={`${uid}-bg`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#FFF7ED" />
            <stop offset="100%" stopColor="#FFE4EA" />
          </linearGradient>
        </defs>
        <rect width="320" height="210" fill={`url(#${uid}-bg)`} />

        {/* Wheel */}
        <g transform="translate(160, 108)">
          <circle r="72" fill="#FFFFFF" stroke="#E8527D" strokeWidth="3" />
          <path d="M0 0 L0 -68 A68 68 0 0 1 59 -34 Z" fill="#FDA4AF" />
          <path d="M0 0 L59 -34 A68 68 0 0 1 59 34 Z" fill="#FDE68A" />
          <path d="M0 0 L59 34 A68 68 0 0 1 0 68 Z" fill="#BFDBFE" />
          <path d="M0 0 L0 68 A68 68 0 0 1 -59 34 Z" fill="#DDD6FE" />
          <path d="M0 0 L-59 34 A68 68 0 0 1 -59 -34 Z" fill="#FBCFE8" />
          <path d="M0 0 L-59 -34 A68 68 0 0 1 0 -68 Z" fill="#A7F3D0" />
          <circle r="18" fill="#FFFFFF" stroke="#E8527D" strokeWidth="2.5" />
          <path d="M0 6 C-3 3 -7 0 -7 -4 C-7 -7 -4 -8 0 -5 C4 -8 7 -7 7 -4 C7 0 3 3 0 6 Z" fill="#E8527D" />
        </g>

        {/* Pointer Pin */}
        <path d="M150 22 H170 L160 44 Z" fill="#E11D48" stroke="#FFFFFF" strokeWidth="2" strokeLinejoin="round" />
        <path d="M74 58 L77 66 L85 69 L77 72 L74 80 L71 72 L63 69 L71 66 Z" fill="#F59E0B" />
        <path d="M246 142 L249 150 L257 153 L249 156 L246 164 L243 156 L235 153 L243 150 Z" fill="#E8527D" />
      </svg>
    );
  }

  // "court"
  return (
    <svg
      viewBox="0 0 320 210"
      className={className}
      preserveAspectRatio="xMidYMid slice"
      role="img"
      aria-label="Illustrated couples court scales of love"
    >
      <defs>
        <linearGradient id={`${uid}-bg`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FDF2F8" />
          <stop offset="100%" stopColor="#EDE9FE" />
        </linearGradient>
      </defs>
      <rect width="320" height="210" fill={`url(#${uid}-bg)`} />

      {/* Pedestal & Beam */}
      <rect x="118" y="168" width="84" height="12" rx="6" fill="#E8527D" />
      <rect x="155" y="54" width="10" height="114" rx="5" fill="#F472B6" />
      <rect x="82" y="58" width="156" height="8" rx="4" fill="#24141E" />
      <circle cx="160" cy="48" r="10" fill="#FFFFFF" stroke="#E8527D" strokeWidth="2.5" />

      {/* Left Pan + Heart */}
      <line x1="94" y1="66" x2="76" y2="122" stroke="#9D7A8A" strokeWidth="1.8" />
      <line x1="94" y1="66" x2="112" y2="122" stroke="#9D7A8A" strokeWidth="1.8" />
      <path d="M70 122 Q94 142 118 122 Z" fill="#FFE4EA" stroke="#E8527D" strokeWidth="2" />
      <path d="M94 118 C89 113 83 109 83 103 C83 99 88 97 94 102 C100 97 105 99 105 103 C105 109 99 113 94 118 Z" fill="#E8527D" />

      {/* Right Pan + Tiny Crown */}
      <line x1="226" y1="66" x2="208" y2="122" stroke="#9D7A8A" strokeWidth="1.8" />
      <line x1="226" y1="66" x2="244" y2="122" stroke="#9D7A8A" strokeWidth="1.8" />
      <path d="M202 122 Q226 142 250 122 Z" fill="#EDE9FE" stroke="#8B5CF6" strokeWidth="2" />
      <path d="M214 118 L217 104 L226 112 L235 104 L238 118 Z" fill="#FBBF24" stroke="#B45309" strokeWidth="1.4" strokeLinejoin="round" />

      {/* Playful Stamp */}
      <g transform="translate(184, 24) rotate(8)">
        <rect x="0" y="0" width="66" height="22" rx="6" fill="#FFFFFF" stroke="#E8527D" strokeWidth="1.8" strokeDasharray="3 2" />
        <text x="33" y="14" textAnchor="middle" fontSize="8.5" fontWeight="800" fill="#E11D48">
          VERDICT ♡
        </text>
      </g>
    </svg>
  );
}

export function MemoryKeepsakeArtwork({
  id,
  className = "w-full h-full",
}: {
  id: MemoryKeepsakeArtId;
  className?: string;
}) {
  const uid = useId();

  if (id === "golden-hour") {
    return (
      <svg
        viewBox="0 0 360 270"
        className={className}
        preserveAspectRatio="xMidYMid slice"
        role="img"
        aria-label="Illustrated golden hour polaroids keepsake"
      >
        <defs>
          <linearGradient id={`${uid}-linen`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#FFF7ED" />
            <stop offset="100%" stopColor="#FFE8E5" />
          </linearGradient>
          <linearGradient id={`${uid}-sunset`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#FDA4AF" />
            <stop offset="55%" stopColor="#FDE68A" />
            <stop offset="100%" stopColor="#FED7AA" />
          </linearGradient>
        </defs>
        <rect width="360" height="270" fill={`url(#${uid}-linen)`} />

        {/* Left Taped Polaroid (Sunset Walk) */}
        <g transform="translate(46, 36) rotate(-7 62 72)">
          <rect x="0" y="0" width="124" height="146" rx="8" fill="#FFFFFF" stroke="#F5CAD6" strokeWidth="2" />
          <rect x="10" y="12" width="104" height="96" rx="4" fill={`url(#${uid}-sunset)`} />
          <circle cx="62" cy="52" r="20" fill="#FFFBEB" opacity="0.9" />
          <path d="M10 92 Q42 74 72 86 T114 82 V108 H10 Z" fill="#9D4E67" opacity="0.65" />
          <text x="62" y="130" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#573846">
            SUNSET WALK
          </text>
          <rect x="38" y="-8" width="48" height="16" rx="2" fill="#FDA4AF" opacity="0.8" />
        </g>

        {/* Right Taped Polaroid (Coffee Date) */}
        <g transform="translate(184, 58) rotate(8 62 72)">
          <rect x="0" y="0" width="124" height="146" rx="8" fill="#FFFFFF" stroke="#F5CAD6" strokeWidth="2" />
          <rect x="10" y="12" width="104" height="96" rx="4" fill="#FFF1F5" />
          {/* Twin coffee cups */}
          <circle cx="44" cy="58" r="18" fill="#E6CCB2" stroke="#9C6644" strokeWidth="2" />
          <circle cx="44" cy="58" r="12" fill="#7F5539" />
          <path d="M44 63 C41 60 38 58 38 55 C38 53 41 52 44 55 C47 52 50 53 50 55 C50 58 47 60 44 63 Z" fill="#FFFDF9" />
          <circle cx="80" cy="64" r="16" fill="#FBCFE8" stroke="#E8527D" strokeWidth="2" />
          <circle cx="80" cy="64" r="10" fill="#9C6644" />
          <text x="62" y="130" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#573846">
            COFFEE DATE
          </text>
          <rect x="38" y="-8" width="48" height="16" rx="2" fill="#FDE68A" opacity="0.85" />
        </g>

        {/* Pressed petals */}
        <ellipse cx="48" cy="226" rx="14" ry="7" transform="rotate(-24 48 226)" fill="#F9A8D4" opacity="0.7" />
        <ellipse cx="308" cy="38" rx="12" ry="6" transform="rotate(30 308 38)" fill="#FDA4AF" opacity="0.7" />
        <path d="M180 28 L183 36 L191 39 L183 42 L180 50 L177 42 L169 39 L177 36 Z" fill="#F59E0B" />
      </svg>
    );
  }

  if (id === "studio-strip") {
    return (
      <svg
        viewBox="0 0 360 270"
        className={className}
        preserveAspectRatio="xMidYMid slice"
        role="img"
        aria-label="Illustrated Sunday photobooth strip keepsake"
      >
        <defs>
          <linearGradient id={`${uid}-booth`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#FFEBF0" />
            <stop offset="100%" stopColor="#E0E7FF" />
          </linearGradient>
        </defs>
        <rect width="360" height="270" fill={`url(#${uid}-booth)`} />

        {/* Pastel Curtain Stripes */}
        <rect x="0" y="0" width="44" height="270" fill="#FDA4AF" opacity="0.22" />
        <rect x="316" y="0" width="44" height="270" fill="#FDA4AF" opacity="0.22" />

        {/* Horizontal 4-cut Strip Showcase */}
        <g transform="translate(52, 24) rotate(-3 128 110)">
          <rect x="0" y="0" width="256" height="218" rx="16" fill="#FFFFFF" stroke="#E8527D" strokeWidth="2.5" />
          <text x="128" y="24" textAnchor="middle" fontSize="10" fontWeight="800" fill="#E11D48" letterSpacing="2">
            PAIRFECT STUDIO · 4-CUT
          </text>

          {/* 4 Pose Panels (2x2) */}
          <rect x="18" y="36" width="104" height="74" rx="10" fill="#FFF0F5" />
          <circle cx="56" cy="74" r="16" fill="#FDA4AF" stroke="#24141E" strokeWidth="1.8" />
          <circle cx="84" cy="74" r="16" fill="#DDD6FE" stroke="#24141E" strokeWidth="1.8" />
          <path d="M70 54 C67 51 62 49 62 45 C62 42 66 41 70 45 C74 41 78 42 78 45 C78 49 73 51 70 54 Z" fill="#F43F5E" />

          <rect x="134" y="36" width="104" height="74" rx="10" fill="#EFF6FF" />
          <circle cx="172" cy="74" r="16" fill="#FDA4AF" stroke="#24141E" strokeWidth="1.8" />
          <circle cx="200" cy="74" r="16" fill="#DDD6FE" stroke="#24141E" strokeWidth="1.8" />
          <path d="M167 74 Q172 78 177 74" stroke="#24141E" strokeWidth="1.8" fill="none" strokeLinecap="round" />
          <path d="M195 74 Q200 78 205 74" stroke="#24141E" strokeWidth="1.8" fill="none" strokeLinecap="round" />

          <rect x="18" y="122" width="104" height="74" rx="10" fill="#FEF3C7" />
          <circle cx="56" cy="160" r="16" fill="#FDA4AF" stroke="#24141E" strokeWidth="1.8" />
          <circle cx="84" cy="160" r="16" fill="#DDD6FE" stroke="#24141E" strokeWidth="1.8" />
          <text x="70" y="142" textAnchor="middle" fontSize="11" fontWeight="800" fill="#D97706">
            ★ ★ ★
          </text>

          <rect x="134" y="122" width="104" height="74" rx="10" fill="#ECFDF5" />
          <circle cx="186" cy="159" r="22" fill="#FFE4EA" stroke="#E8527D" strokeWidth="1.8" />
          <path d="M186 168 C181 163 173 157 173 151 C173 147 179 145 186 151 C193 145 199 147 199 151 C199 157 191 163 186 168 Z" fill="#E8527D" />
        </g>
      </svg>
    );
  }

  // "movie-night"
  return (
    <svg
      viewBox="0 0 360 270"
      className={className}
      preserveAspectRatio="xMidYMid slice"
      role="img"
      aria-label="Illustrated cozy movie night and tea keepsake"
    >
      <defs>
        <linearGradient id={`${uid}-night`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#2A1B2E" />
          <stop offset="100%" stopColor="#4A2545" />
        </linearGradient>
      </defs>
      <rect width="360" height="270" fill={`url(#${uid}-night)`} />

      {/* Warm Fairy Lights */}
      <path d="M0 28 Q90 54 180 30 T360 28" stroke="#FDE68A" strokeWidth="1.6" fill="none" opacity="0.6" />
      {[42, 96, 152, 212, 268, 322].map((cx, i) => (
        <g key={cx}>
          <circle cx={cx} cy={i % 2 === 0 ? 38 : 32} r="9" fill="#FDE68A" opacity="0.22" />
          <circle cx={cx} cy={i % 2 === 0 ? 38 : 32} r="3.5" fill="#FEF08A" />
        </g>
      ))}

      {/* Cozy Laptop */}
      <rect x="108" y="64" width="144" height="92" rx="10" fill="#1E1B2E" stroke="#FBCFE8" strokeWidth="2" />
      <rect x="116" y="72" width="128" height="74" rx="6" fill="#6D28D9" opacity="0.7" />
      <circle cx="212" cy="94" r="12" fill="#FEF9C3" />
      <path d="M180 124 C174 118 164 111 164 103 C164 97 172 95 180 102 C188 95 196 97 196 103 C196 111 186 118 180 124 Z" fill="#FB7185" />
      <rect x="92" y="156" width="176" height="10" rx="5" fill="#FBCFE8" />

      {/* Twin Steaming Mugs on Knit Blanket */}
      <path d="M0 194 Q180 176 360 194 V270 H0 Z" fill="#FFF0F5" />
      <g transform="translate(96, 174)">
        <rect x="0" y="18" width="44" height="44" rx="10" fill="#FDA4AF" stroke="#24141E" strokeWidth="2" />
        <path d="M44 28 Q56 28 56 38 Q56 48 44 48" stroke="#24141E" strokeWidth="2" fill="none" />
        <path d="M16 10 Q18 2 14 -6" stroke="#F472B6" strokeWidth="2" fill="none" strokeLinecap="round" />
        <path d="M28 12 Q30 4 26 -4" stroke="#F472B6" strokeWidth="2" fill="none" strokeLinecap="round" />
      </g>
      <g transform="translate(214, 174)">
        <rect x="0" y="18" width="44" height="44" rx="10" fill="#DDD6FE" stroke="#24141E" strokeWidth="2" />
        <path d="M0 28 Q-12 28 -12 38 Q-12 48 0 48" stroke="#24141E" strokeWidth="2" fill="none" />
        <path d="M16 10 Q18 2 14 -6" stroke="#A78BFA" strokeWidth="2" fill="none" strokeLinecap="round" />
        <path d="M28 12 Q30 4 26 -4" stroke="#A78BFA" strokeWidth="2" fill="none" strokeLinecap="round" />
      </g>
    </svg>
  );
}
