// Privacy-safe dual analytics dispatcher (Google Analytics 4 + Vercel Analytics)
// Never pass PII, user IDs, invite codes, note text, or encrypted payloads.

import { track as trackVercel } from "@vercel/analytics";

type AnalyticsPrimitive = string | number | boolean;
export type AnalyticsParams = Record<string, AnalyticsPrimitive | null | undefined>;

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
    dataLayer?: unknown[];
  }
}

function sanitizeParams(params: AnalyticsParams): Record<string, AnalyticsPrimitive> {
  const clean: Record<string, AnalyticsPrimitive> = {};
  for (const [key, value] of Object.entries(params)) {
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      clean[key] = value;
    }
  }
  return clean;
}

export function trackEvent(eventName: string, eventParams: AnalyticsParams = {}) {
  if (typeof window === "undefined") return;
  const clean = sanitizeParams(eventParams);

  if (typeof window.gtag === "function") {
    try {
      window.gtag("event", eventName, clean);
    } catch (e) {
      console.warn("GA tracking event error:", e);
    }
  }

  if (process.env.NODE_ENV === "production") {
    try {
      trackVercel(eventName, clean);
    } catch {
      // Non-fatal if analytics script is blocked
    }
  }
}

export function trackActivationEvent(
  event: "partner_invite_opened" | "partner_pair_completed" | "first_duo_strip_created",
  onceKey?: string,
): void {
  const attempts = [0, 200, 400, 800, 1600];
  const send = (attempt: number) => {
    if (typeof window.gtag !== "function") {
      if (attempt + 1 < attempts.length) window.setTimeout(() => send(attempt + 1), attempts[attempt + 1]);
      return;
    }

    if (onceKey) {
      try {
        const storage = event === "partner_invite_opened" ? sessionStorage : localStorage;
        const key = `pairfect.analytics.${event}.${onceKey}`;
        if (storage.getItem(key)) return;
        storage.setItem(key, "1");
      } catch {}
    }

    // Activation measurement uses no invite credentials, account IDs or photos.
    trackEvent(event, {
      page_location:
        window.location.origin + (event === "first_duo_strip_created" ? "/photo-booth" : "/onboarding"),
      page_referrer: "",
    });
  };
  send(0);
}

// Pre-defined activation & retention helpers
export function trackSignUp(method: "email" | "google" = "email", isBeta: boolean = true) {
  trackEvent("sign_up", {
    method,
    is_beta_tester: isBeta,
  });
}

export function trackLogin(method: "email" | "google" = "email") {
  trackEvent("login", {
    method,
  });
}

export function trackWaitlistJoin() {
  trackEvent("join_waitlist", {
    event_category: "beta",
  });
}

export function trackPhotoboothDownload(layout: string) {
  trackEvent("photobooth_download", {
    layout,
  });
}

export type RitualEventName =
  | "bouquet_sent"
  | "bouquet_downloaded"
  | "bouquet_shared"
  | "bouquet_link_copied"
  | "photobooth_downloaded"
  | "photobooth_shared"
  | "gratitude_dropped"
  | "gratitude_drawn";

export function trackRitualCompleted(ritual: RitualEventName, meta: AnalyticsParams = {}) {
  trackEvent("ritual_completed", { ritual, ...meta });
}

export function trackPaywallViewed(feature: string) {
  trackEvent("paywall_viewed", { feature });
}

export function trackTrialStarted() {
  trackEvent("trial_started", { plan: "plus_7d_trial" });
}

export function trackCheckoutStarted(planId: string) {
  trackEvent("begin_checkout", { plan_id: planId });
}

export function trackPaymentConfirmed(orderId: string, currency: string = "INR", amount?: number) {
  if (typeof window === "undefined") return;
  try {
    const key = `pairfect.analytics.purchase.${orderId}`;
    if (localStorage.getItem(key)) return;
    localStorage.setItem(key, "1");
  } catch {}
  trackEvent("purchase", {
    currency,
    ...(typeof amount === "number" && Number.isFinite(amount) ? { value: amount } : {}),
  });
}
