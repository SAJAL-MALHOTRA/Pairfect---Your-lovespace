import { publicMetadata } from "@/lib/public-metadata";
import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  ...publicMetadata("/onboarding", "An invitation for two", "Open the full invitation link from your partner to connect on Pairfect.", "invite", false),
  referrer: "no-referrer",
};

export default function OnboardingLayout({ children }: { children: ReactNode }) {
  return children;
}
