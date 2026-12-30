import { publicMetadata } from "@/lib/public-metadata";
import type { ReactNode } from "react";

export const metadata = publicMetadata("/cinema", "Cozy Cinema", "Watch a YouTube video together in a shared room.", "cinema", false);

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
