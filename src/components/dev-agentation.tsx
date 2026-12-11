"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { useAuth } from "@/components/providers/auth-provider";

const AgentationToolbar = dynamic(
  () => import("agentation").then((mod) => mod.Agentation),
  { ssr: false }
);

const IS_PREVIEW_OR_DEV =
  process.env.NODE_ENV === "development" ||
  process.env.NEXT_PUBLIC_VERCEL_ENV === "preview";

/**
 * Renders the visual feedback toolbar in local dev, Vercel Previews, or for verified moderators in prod.
 */
export function DevAgentation() {
  const { user } = useAuth();
  const [moderatorEnabled, setModeratorEnabled] = useState(false);

  const role = String(user?.app_metadata?.role || "").toLowerCase();
  const hasRoleClaim = role === "admin" || role === "moderator";

  useEffect(() => {
    if (IS_PREVIEW_OR_DEV || hasRoleClaim || !user?.id) {
      return;
    }

    let cancelled = false;
    const cacheKey = `pairfect_dev_tools_${user.id}`;
    try {
      const cached = sessionStorage.getItem(cacheKey);
      if (cached === "1" || cached === "0") {
        queueMicrotask(() => {
          if (!cancelled) setModeratorEnabled(cached === "1");
        });
        return () => {
          cancelled = true;
        };
      }
    } catch {
      // Ignore storage access errors in restricted browsing modes
    }

    fetch("/api/auth/dev-tools", { credentials: "same-origin" })
      .then((res) => (res.ok ? res.json() : { enabled: false }))
      .then((data: { enabled?: boolean }) => {
        const enabled = Boolean(data?.enabled);
        try {
          sessionStorage.setItem(cacheKey, enabled ? "1" : "0");
        } catch {
          // Ignore storage errors
        }
        if (!cancelled) setModeratorEnabled(enabled);
      })
      .catch(() => {
        if (!cancelled) setModeratorEnabled(false);
      });

    return () => {
      cancelled = true;
    };
  }, [hasRoleClaim, user?.id]);

  const shouldRender =
    IS_PREVIEW_OR_DEV || (Boolean(user?.id) && (hasRoleClaim || moderatorEnabled));

  if (!shouldRender) return null;

  return <AgentationToolbar endpoint="http://localhost:4747" appName="Pairfect" />;
}
