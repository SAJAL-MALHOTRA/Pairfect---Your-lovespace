import { publicMetadata } from "@/lib/public-metadata";
import type { ReactNode } from "react";

export const metadata = publicMetadata("/bouquet", "A bouquet for you", "Unwrap digital flowers or arrange a bouquet for someone you love.", "flowers", false);

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
