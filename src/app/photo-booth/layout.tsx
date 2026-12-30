import { publicMetadata } from "@/lib/public-metadata";
import type { ReactNode } from "react";

export const metadata = publicMetadata("/photo-booth", "Online photo booth for two", "Use one camera or join from two devices. Take three photos and download your strip.", "duo", false);

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
