import { publicMetadata } from "@/lib/public-metadata";
import type { ReactNode } from "react";

export const metadata = publicMetadata("/gratitude-jar", "Our gratitude jar", "Keep the little things you appreciate about each other in one place.", "jar", false);

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
