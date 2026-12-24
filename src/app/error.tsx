"use client";

import { useEffect } from "react";
import Link from "next/link";
import { PairfectLogo } from "@/components/ui/pairfect-logo";
import { PikaIcon } from "@pikaicons/react";
import {
  ArrowLeftDuoStrokeIcon,
  HeartDuoStrokeIcon,
  RefreshDuoStrokeIcon,
} from "@pikaicons/core-free";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[Pairfect Error Boundary Catch]:", error);
  }, [error]);

  return (
    <main id="main-content" className="min-h-[100dvh] flex flex-col items-center justify-center bg-[var(--bg)] text-[var(--text)] px-4 py-12">
      <div className="mb-8">
        <Link href="/" aria-label="Pairfect Home">
          <PairfectLogo size="md" />
        </Link>
      </div>

      <div className="max-w-md w-full p-8 sm:p-9 rounded-[28px] bg-[var(--card)] border border-[var(--border)] shadow-[0_24px_60px_-24px_rgba(54,28,22,0.22)] text-center space-y-5">
        <div className="w-12 h-12 rounded-full bg-[var(--muted)] border border-[var(--border)] flex items-center justify-center text-[var(--burgundy)] mx-auto">
          <PikaIcon icon={HeartDuoStrokeIcon} size={22} />
        </div>

        <div className="space-y-1.5">
          <h1 className="font-heading font-bold text-xl sm:text-2xl tracking-[-0.02em] text-[var(--text)]">
            Something went sideways
          </h1>
          <p className="font-sans text-sm text-[var(--text-soft)] leading-relaxed">
            We ran into an unexpected hiccup loading this memory or screen. Everything you saved is safe.
          </p>
          {error.digest && (
            <p className="font-mono text-[11px] text-[var(--ink-light)] pt-1">
              Ref: {error.digest}
            </p>
          )}
        </div>

        <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => reset()}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-full bg-gradient-to-b from-[#D13D68] to-[#B42854] hover:from-[#B42854] hover:to-[#9F2047] text-white text-xs font-semibold shadow-sm transition-transform active:scale-95 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D13D68] focus-visible:ring-offset-2"
          >
            <PikaIcon icon={RefreshDuoStrokeIcon} size={14} />
            <span>Try again</span>
          </button>

          <Link
            href="/"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-[var(--muted)] hover:bg-[var(--paper-deep)] border border-[var(--border)] text-[var(--text)] text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D13D68]"
          >
            <PikaIcon icon={ArrowLeftDuoStrokeIcon} size={14} />
            <span>Back Home</span>
          </Link>
        </div>
      </div>
    </main>
  );
}
