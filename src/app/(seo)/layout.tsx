import type { Metadata } from "next";
import Link from "next/link";
import { PairfectLogo } from "@/components/ui/pairfect-logo";

export const metadata: Metadata = {
  robots: {
    index: true,
    follow: true,
  },
};

export default function SEOLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative min-h-screen bg-[#fffcfc]">
      <header className="border-b border-rose-100 bg-white">
        <nav className="flex min-h-16 max-w-5xl mx-auto px-5 items-center gap-5 text-sm font-semibold" aria-label="Main">
          <Link className="mr-auto py-2" href="/" aria-label="Pairfect home"><PairfectLogo size="sm" /></Link>
          <Link className="hidden sm:block py-3 hover:underline" prefetch={false} href="/tools/photo-booth">Free photo booth</Link>
          <Link className="py-3 hover:underline" prefetch={false} href="/login">Sign in</Link>
          <Link className="py-3 text-[var(--action)] hover:underline" prefetch={false} href="/signup">Join free</Link>
        </nav>
      </header>
      <main id="main-content" className="max-w-3xl mx-auto px-5 pt-5 pb-16">
        {children}
      </main>
    </div>
  );
}
