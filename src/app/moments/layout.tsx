import { publicMetadata } from "@/lib/public-metadata";
import type { ReactNode } from "react";

export const metadata = publicMetadata("/moments", "Our moments", "Return to your shared memories on Pairfect.", "moments", false);

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
