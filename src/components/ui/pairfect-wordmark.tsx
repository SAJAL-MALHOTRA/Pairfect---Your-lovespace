import Link from "next/link";
import { PairfectLogo } from "@/components/ui/pairfect-logo";

export function PairfectWordmark({ href = "/" }: { href?: string }) {
  return (
    <Link
      href={href}
      aria-label="Pairfect home"
      className="group inline-flex items-center rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#E8527D]"
    >
      <PairfectLogo size="md" wordmarkClassName="text-[#1F1619]" />
    </Link>
  );
}
