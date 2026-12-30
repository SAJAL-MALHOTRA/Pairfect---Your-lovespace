import { publicMetadata } from "@/lib/public-metadata";
import type { ReactNode } from "react";

export const metadata = publicMetadata("/signup", "Create your space", "Create a Pairfect account and invite your partner.", "invite", false);

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
