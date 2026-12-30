import { publicMetadata } from "@/lib/public-metadata";
import type { ReactNode } from "react";

export const metadata = publicMetadata("/love-letter", "A sealed love letter", "Open a letter on Pairfect or write one for your partner.", "sealed", false);

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
