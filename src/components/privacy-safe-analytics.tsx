"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { Analytics } from "@vercel/analytics/next";
import { sanitizeAnalyticsUrl, scrubVercelAnalyticsEvent } from "@/lib/analytics";

const PAGE_VIEW_RETRY_DELAYS = [0, 200, 400, 800, 1600];

export function PrivacySafeAnalytics({ gaId }: { gaId: string }) {
  const pathname = usePathname();

  useEffect(() => {
    if (!pathname || typeof window === "undefined") return;

    let cancelled = false;
    let timer: number | undefined;
    const pageLocation = sanitizeAnalyticsUrl(window.location.origin + pathname);

    const sendPageView = (attempt: number) => {
      if (cancelled) return;
      if (typeof window.gtag !== "function") {
        if (attempt + 1 < PAGE_VIEW_RETRY_DELAYS.length) {
          timer = window.setTimeout(
            () => sendPageView(attempt + 1),
            PAGE_VIEW_RETRY_DELAYS[attempt + 1],
          );
        }
        return;
      }

      try {
        window.gtag("set", {
          page_location: pageLocation,
          page_referrer: "",
        });
        window.gtag("event", "page_view", {
          send_to: gaId,
          page_location: pageLocation,
          page_referrer: "",
        });
      } catch (e) {
        console.warn("GA page_view tracking error:", e);
      }
    };

    sendPageView(0);

    return () => {
      cancelled = true;
      if (timer !== undefined) window.clearTimeout(timer);
    };
  }, [gaId, pathname]);

  return <Analytics beforeSend={scrubVercelAnalyticsEvent} />;
}
