import Image from "next/image";
import Link from "next/link";

export function PairfectWordmark({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} aria-label="Pairfect home" className="inline-flex items-center gap-2 rounded-lg text-[#321D28] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#9D3656]">
      <Image src="/logo-book.png" alt="" width={26} height={26} className="rounded-md" priority />
      <span className="font-sans text-[23px] font-bold tracking-tight">pairfect</span>
    </Link>
  );
}
