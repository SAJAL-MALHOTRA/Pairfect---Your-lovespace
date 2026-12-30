import { publicMetadata } from "@/lib/public-metadata";
import type { ReactNode } from "react";

export const metadata = publicMetadata("/login", "Sign in", "Sign in to your Pairfect space.", "home", false);

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
