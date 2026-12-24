import type { Metadata } from "next";
import Link from "next/link";
import { PairfectLogo } from "@/components/ui/pairfect-logo";
import { CoupleBeansMascot } from "@/components/couple-mascot";
import { PikaIcon } from "@pikaicons/react";
import { ArrowLeftDuoStrokeIcon, HeartDuoStrokeIcon } from "@pikaicons/core-free";

export const metadata: Metadata = {
  title: "Page Not Found",
  robots: { index: false, follow: false },
};

export default function NotFound() {
  return (
    <main id="main-content" className="min-h-[100dvh] flex flex-col items-center justify-center bg-[var(--bg)] text-[var(--text)] px-5 py-16">
      <div className="mb-8">
        <Link href="/" aria-label="Pairfect Home">
          <PairfectLogo size="md" />
        </Link>
      </div>

      <div className="max-w-md w-full rounded-[28px] bg-[var(--card)] border border-[var(--border)] shadow-[0_24px_60px_-24px_rgba(54,28,22,0.22)] p-8 sm:p-10 text-center space-y-5">
        <div className="flex justify-center">
          <CoupleBeansMascot className="w-20 h-14" interactive={false} />
        </div>

        <div className="space-y-2">
          <p className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-[#B42854]">
            404 · Page Not Found
          </p>
          <h1 className="font-heading font-bold text-2xl sm:text-3xl tracking-[-0.03em] text-[var(--text)]">
            This page drifted away
          </h1>
          <p className="font-sans text-sm text-[var(--text-soft)] leading-relaxed">
            The link you followed may have expired or moved. Your shared sanctuary is still right where you left it.
          </p>
        </div>

        <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
          <Link
            href="/"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full bg-gradient-to-b from-[#D13D68] to-[#B42854] hover:from-[#B42854] hover:to-[#9F2047] text-white text-sm font-semibold shadow-[0_12px_26px_-8px_rgba(180,40,84,0.45)] transition-transform active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D13D68] focus-visible:ring-offset-2"
          >
            <PikaIcon icon={ArrowLeftDuoStrokeIcon} size={15} />
            <span>Back Home</span>
          </Link>

          <Link
            href="/play"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 rounded-full bg-[var(--muted)] hover:bg-[var(--paper-deep)] border border-[var(--border)] text-[var(--text)] text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D13D68]"
          >
            <PikaIcon icon={HeartDuoStrokeIcon} size={15} />
            <span>Explore Activities</span>
          </Link>
        </div>
      </div>
    </main>
  );
}
