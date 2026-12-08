// Google Analytics 4 Custom Event Dispatcher

declare global {
  interface Window {
    gtag?: (...args: any[]) => void;
    dataLayer?: any[];
  }
}

export function trackEvent(eventName: string, eventParams: Record<string, any> = {}) {
  if (typeof window !== "undefined" && typeof window.gtag === "function") {
    try {
      window.gtag("event", eventName, eventParams);
    } catch (e) {
      console.warn("GA tracking event error:", e);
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
    trackEvent(event, { page_location: window.location.origin + (event === "first_duo_strip_created" ? "/photo-booth" : "/onboarding"), page_referrer: "" });
  };
  send(0);
}

// Pre-defined event helpers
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
