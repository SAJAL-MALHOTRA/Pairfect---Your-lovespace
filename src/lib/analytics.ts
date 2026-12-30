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

export function sanitizeAnalyticsUrl(rawUrl: string): string {
  try {
    const base = typeof window !== "undefined" ? window.location.origin : "https://pairfect.site";
    const parsed = new URL(rawUrl, base);
    parsed.search = "";
    parsed.hash = "";
    return parsed.toString();
  } catch {
    return rawUrl.split(/[?#]/, 1)[0] ?? "";
  }
}

export function scrubVercelAnalyticsEvent<T extends { url: string }>(event: T): T {
  return {
    ...event,
    url: sanitizeAnalyticsUrl(event.url),
  };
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
  const explicitLocation = typeof clean.page_location === "string" ? clean.page_location : null;
  const gaPageLocation = sanitizeAnalyticsUrl(explicitLocation ?? window.location.href);

  const vercelParams: Record<string, AnalyticsPrimitive> = {};
  for (const [key, value] of Object.entries(clean)) {
    if (key !== "page_location" && key !== "page_referrer") {
      vercelParams[key] = value;
    }
  }

  if (typeof window.gtag === "function") {
    try {
      window.gtag("event", eventName, {
        ...vercelParams,
        page_location: gaPageLocation,
        page_referrer: "",
      });
    } catch (e) {
      console.warn("GA tracking event error:", e);
    }
  }

  if (process.env.NODE_ENV === "production") {
    try {
      if (Object.keys(vercelParams).length > 0) {
        trackVercel(eventName, vercelParams);
      } else {
        trackVercel(eventName);
      }
    } catch {
      // Non-fatal if analytics script is blocked
    }
  }
}

export type ActivationEventName =
  | "partner_invite_created"
  | "partner_invite_shared"
  | "partner_invite_opened"
  | "partner_pair_completed"
  | "first_duo_strip_created";

const ANALYTICS_STORAGE_PREFIX = "pairfect.analytics.";
const ACTIVATION_RETRY_DELAYS = [0, 200, 400, 800, 1600];
const claimedKeys = new Set<string>();
const inFlightKeys = new Map<string, number>();
let nextFlightToken = 0;

function hashDedupeToken(scope: string, rawKey: string): string {
  const input = `pairfect:v1:${scope}:${rawKey}`;
  let h1 = 0x811c9dc5;
  let h2 = 0x050c5d1f;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= ch ^ ((i + 1) & 0xff);
    h2 = Math.imul(h2, 0x01000193);
  }
  return (h1 >>> 0).toString(16).padStart(8, "0") + (h2 >>> 0).toString(16).padStart(8, "0");
}

function getActivationStorage(event: ActivationEventName): Storage {
  return event === "partner_invite_opened" || event === "partner_invite_shared"
    ? window.sessionStorage
    : window.localStorage;
}

function getActivationStorageKey(
  channel: "vercel" | "ga",
  event: ActivationEventName,
  onceKey: string,
): string {
  return `${ANALYTICS_STORAGE_PREFIX}${channel}.${event}.${hashDedupeToken(event, onceKey)}`;
}

function isActivationClaimed(
  channel: "vercel" | "ga",
  event: ActivationEventName,
  onceKey?: string,
): boolean {
  if (!onceKey) return false;
  const key = getActivationStorageKey(channel, event, onceKey);
  if (claimedKeys.has(key)) return true;
  try {
    if (getActivationStorage(event).getItem(key)) {
      claimedKeys.add(key);
      return true;
    }
  } catch {
    // Non-fatal if browser storage is blocked
  }
  return false;
}

function claimActivationOnce(
  channel: "vercel" | "ga",
  event: ActivationEventName,
  onceKey?: string,
): boolean {
  if (!onceKey) return true;
  const key = getActivationStorageKey(channel, event, onceKey);
  if (claimedKeys.has(key)) return false;
  try {
    const storage = getActivationStorage(event);
    if (storage.getItem(key)) {
      claimedKeys.add(key);
      return false;
    }
    storage.setItem(key, "1");
  } catch {
    // Non-fatal if browser storage is blocked; in-memory set still prevents duplicates
  }
  claimedKeys.add(key);
  return true;
}

function matchesDedupeKey(key: string, onlyEvent?: ActivationEventName): boolean {
  if (!key.startsWith(ANALYTICS_STORAGE_PREFIX)) return false;
  if (!onlyEvent) return true;
  return (
    key.startsWith(`${ANALYTICS_STORAGE_PREFIX}vercel.${onlyEvent}.`) ||
    key.startsWith(`${ANALYTICS_STORAGE_PREFIX}ga.${onlyEvent}.`)
  );
}

function sweepStorage(getStorage: () => Storage, onlyEvent?: ActivationEventName): void {
  try {
    const storage = getStorage();
    const toRemove: string[] = [];
    for (let i = 0; i < storage.length; i++) {
      const key = storage.key(i);
      if (key && matchesDedupeKey(key, onlyEvent)) {
        toRemove.push(key);
      }
    }
    for (const key of toRemove) {
      storage.removeItem(key);
    }
  } catch {
    // Non-fatal if browser storage is blocked
  }
}

export function clearAnalyticsDedupeState(options?: { onlyEvent?: ActivationEventName }): void {
  const onlyEvent = options?.onlyEvent;
  for (const key of Array.from(claimedKeys)) {
    if (matchesDedupeKey(key, onlyEvent)) claimedKeys.delete(key);
  }
  for (const key of Array.from(inFlightKeys.keys())) {
    if (matchesDedupeKey(key, onlyEvent)) inFlightKeys.delete(key);
  }
  if (typeof window === "undefined") return;
  sweepStorage(() => window.sessionStorage, onlyEvent);
  sweepStorage(() => window.localStorage, onlyEvent);
}

function dispatchActivationChannel(
  channel: "vercel" | "ga",
  event: ActivationEventName,
  onceKey: string | undefined,
  isReady: () => boolean,
  fire: () => void,
): void {
  if (isActivationClaimed(channel, event, onceKey)) return;

  const flightKey = onceKey ? getActivationStorageKey(channel, event, onceKey) : null;
  if (flightKey && inFlightKeys.has(flightKey)) return;

  const token = ++nextFlightToken;
  if (flightKey) inFlightKeys.set(flightKey, token);

  const releaseFlight = () => {
    if (flightKey && inFlightKeys.get(flightKey) === token) {
      inFlightKeys.delete(flightKey);
    }
  };

  const send = (attempt: number) => {
    if (flightKey && inFlightKeys.get(flightKey) !== token) return;
    if (isActivationClaimed(channel, event, onceKey)) {
      releaseFlight();
      return;
    }

    if (!isReady()) {
      if (attempt + 1 < ACTIVATION_RETRY_DELAYS.length) {
        window.setTimeout(() => send(attempt + 1), ACTIVATION_RETRY_DELAYS[attempt + 1]);
      } else {
        releaseFlight();
      }
      return;
    }

    releaseFlight();
    if (!claimActivationOnce(channel, event, onceKey)) return;
    fire();
  };

  send(0);
}

export function trackActivationEvent(
  event: ActivationEventName,
  onceKey?: string,
): void {
  if (typeof window === "undefined") return;

  // Activation measurement uses no invite credentials, account IDs or photos.
  const gaParams = {
    page_location: sanitizeAnalyticsUrl(
      window.location.origin + (event === "first_duo_strip_created" ? "/photo-booth" : "/onboarding"),
    ),
    page_referrer: "",
  };

  if (process.env.NODE_ENV === "production") {
    dispatchActivationChannel(
      "vercel",
      event,
      onceKey,
      () => typeof window.va === "function",
      () => {
        try {
          trackVercel(event);
        } catch {
          // Non-fatal if analytics script is blocked
        }
      },
    );
  }

  dispatchActivationChannel(
    "ga",
    event,
    onceKey,
    () => typeof window.gtag === "function",
    () => {
      try {
        window.gtag?.("event", event, gaParams);
      } catch (e) {
        console.warn("GA tracking event error:", e);
      }
    },
  );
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
  | "gratitude_drawn"
  | "letter_sent"
  | "letter_opened"
  | "whisper_sent";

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
  const key = `${ANALYTICS_STORAGE_PREFIX}purchase.${hashDedupeToken("purchase", orderId)}`;
  if (claimedKeys.has(key)) return;
  try {
    if (window.localStorage.getItem(key)) {
      claimedKeys.add(key);
      return;
    }
    window.localStorage.setItem(key, "1");
  } catch {}
  claimedKeys.add(key);
  trackEvent("purchase", {
    currency,
    ...(typeof amount === "number" && Number.isFinite(amount) ? { value: amount } : {}),
  });
}
