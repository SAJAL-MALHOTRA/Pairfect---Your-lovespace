import React, { Suspense } from "react";
import type { Metadata } from "next";
import { Loader2 } from "lucide-react";
import { SharedWallView } from "@/components/shared-wall/shared-wall-view";

export const metadata: Metadata = {
  title: "Shared Wall",
  description:
    "Pin love notes, drag photostrips & letters, stick magnets, and arrange your living shared keepsakes together.",
};

export default function MomentsPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-dvh flex items-center justify-center bg-[var(--bg)] sanctuary-page-pane">
          <Loader2 className="w-5 h-5 text-[var(--burgundy)] animate-spin" />
        </div>
      }
    >
      <SharedWallView />
    </Suspense>
  );
}
