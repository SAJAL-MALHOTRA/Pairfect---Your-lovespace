import React, { useId } from "react";

interface PairfectMarkProps {
  size?: number;
  className?: string;
}

/**
 * Pairfect Brand Mark — Two paired capsules (You in Rose, Partner in Sky)
 * meeting at 45° to form a single geometric heart with an interlocked core.
 */
export function PairfectMark({ size = 28, className = "" }: PairfectMarkProps) {
  const uid = useId().replace(/:/g, "");
  const roseGrad = `pf-rose-${uid}`;
  const skyGrad = `pf-sky-${uid}`;
  const unionGrad = `pf-union-${uid}`;
  const leftClip = `pf-clip-${uid}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={roseGrad} x1="4" y1="6" x2="22" y2="26" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FF6B98" />
          <stop offset="100%" stopColor="#E12862" />
        </linearGradient>
        <linearGradient id={skyGrad} x1="28" y1="6" x2="10" y2="26" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#6AA4FF" />
          <stop offset="100%" stopColor="#3B72F2" />
        </linearGradient>
        <linearGradient id={unionGrad} x1="11" y1="14" x2="21" y2="25" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#B84CE2" />
          <stop offset="100%" stopColor="#7C3AED" />
        </linearGradient>
        <clipPath id={leftClip}>
          <rect
            x="10.2"
            y="4.0"
            width="11.6"
            height="21.2"
            rx="5.8"
            transform="rotate(-45 16 19.4)"
          />
        </clipPath>
      </defs>

      {/* Left paired capsule (Rose) */}
      <rect
        x="10.2"
        y="4.0"
        width="11.6"
        height="21.2"
        rx="5.8"
        transform="rotate(-45 16 19.4)"
        fill={`url(#${roseGrad})`}
      />

      {/* Right paired capsule (Sky) */}
      <rect
        x="10.2"
        y="4.0"
        width="11.6"
        height="21.2"
        rx="5.8"
        transform="rotate(45 16 19.4)"
        fill={`url(#${skyGrad})`}
      />

      {/* Exact geometric intersection where the two halves unite */}
      <g clipPath={`url(#${leftClip})`}>
        <rect
          x="10.2"
          y="4.0"
          width="11.6"
          height="21.2"
          rx="5.8"
          transform="rotate(45 16 19.4)"
          fill={`url(#${unionGrad})`}
        />
      </g>

      {/* Crisp optical sheen on top arcs */}
      <path
        d="M7.6 11.4C8.4 10.1 9.9 9.5 11.3 9.7"
        stroke="white"
        strokeOpacity="0.45"
        strokeWidth="1.35"
        strokeLinecap="round"
      />
      <path
        d="M24.4 11.4C23.6 10.1 22.1 9.5 20.7 9.7"
        stroke="white"
        strokeOpacity="0.4"
        strokeWidth="1.35"
        strokeLinecap="round"
      />
    </svg>
  );
}

interface PairfectLogoProps {
  size?: "sm" | "md" | "lg";
  className?: string;
  wordmarkClassName?: string;
  showWordmark?: boolean;
}

const SIZE_MAP = {
  sm: { icon: 24, text: "text-[19px]" },
  md: { icon: 28, text: "text-[22px]" },
  lg: { icon: 32, text: "text-[25px]" },
} as const;

export function PairfectLogo({
  size = "md",
  className = "",
  wordmarkClassName = "",
  showWordmark = true,
}: PairfectLogoProps) {
  const spec = SIZE_MAP[size];

  return (
    <span className={`inline-flex items-center gap-2 select-none shrink-0 ${className}`}>
      <PairfectMark
        size={spec.icon}
        className="shrink-0 transition-transform duration-200 ease-out group-hover:scale-[1.06]"
      />
      {showWordmark && (
        <span
          className={`font-heading font-bold leading-none tracking-[-0.04em] text-[#1F1219] group-hover:text-[#9E213C] transition-colors ${spec.text} ${wordmarkClassName}`}
        >
          pairfect
        </span>
      )}
    </span>
  );
}

export default PairfectLogo;
