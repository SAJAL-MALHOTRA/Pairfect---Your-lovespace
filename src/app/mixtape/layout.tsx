import { publicMetadata } from "@/lib/public-metadata";
import type { ReactNode } from "react";

export const metadata = publicMetadata("/mixtape", "A mixtape for two", "Open your shared mixtape on Pairfect.", "mixtape", false);

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
