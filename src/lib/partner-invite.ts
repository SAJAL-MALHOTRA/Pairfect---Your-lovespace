const INVITE_CODE = /^(?:\d{4}|[A-Z0-9]{6})$/;
const CURRENT_SECRET = /^[0-9A-HJKMNP-TV-Z]{26}$/i;
const LEGACY_KEY = /^[A-Za-z0-9_-]{43}$/;
const MAX_AGE = 48 * 60 * 60 * 1000;
const PENDING_INVITE_STORAGE = "pairfect.pendingPartnerInvite";

// Capture link secrets before deferred scripts can inspect the address.
export const PARTNER_INVITE_GUARD_SCRIPT = `(function(){
  var url = new URL(window.location.href);
  if (url.pathname !== '/onboarding') return;
  var code = (url.searchParams.get('code') || '').trim().toUpperCase();
  var hash = new URLSearchParams(url.hash.slice(1));
  var secret = hash.get('s');
  var legacyKey = hash.get('k');
  if (!hash.has('s') && !hash.has('k')) return;
  if (!${CURRENT_SECRET}.test(secret || '')) secret = null;
  if (!${LEGACY_KEY}.test(legacyKey || '')) legacyKey = null;
  try {
    if (${INVITE_CODE}.test(code) && (secret || legacyKey)) {
      sessionStorage.setItem('${PENDING_INVITE_STORAGE}', JSON.stringify({
        code: code, secret: secret, legacyKey: legacyKey, expires: Date.now() + ${MAX_AGE}
      }));
    }
  } catch(e) {}
  window.history.replaceState(window.history.state, '', url.pathname + url.search);
})();`;

export function normalizePartnerInviteCode(value: string | null): string | null {
  const code = value?.trim().toUpperCase() ?? "";
  return INVITE_CODE.test(code) ? code : null;
}

export function partnerInvitePath(code: string): string {
  return `/onboarding?code=${encodeURIComponent(code)}`;
}

export function safeAuthDestination(value: string | null): string | null {
  if (!value?.startsWith("/") || value.startsWith("//") || /[\\\s#]/.test(value)) return null;

  const origin = "https://pairfect.site";
  const destination = new URL(value, origin);
  if (destination.origin !== origin) return null;

  if (destination.pathname === "/onboarding" && destination.searchParams.has("code")) {
    const code = normalizePartnerInviteCode(destination.searchParams.get("code"));
    return code ? partnerInvitePath(code) : "/onboarding";
  }
  return destination.pathname + destination.search;
}

export function partnerInviteDestination(redirect: string | null): string | null {
  const destination = safeAuthDestination(redirect);
  return destination?.startsWith("/onboarding?code=") ? destination : null;
}

export function authPagePath(page: "/login" | "/signup", redirect: string | null): string {
  return redirect ? `${page}?${new URLSearchParams({ redirect })}` : page;
}

type InviteFragment = { secret: string | null; legacyKey: string | null };

export function parsePartnerInviteFragment(fragment: string): InviteFragment {
  const params = new URLSearchParams(fragment.replace(/^#/, ""));
  const secret = params.get("s");
  const legacyKey = params.get("k");
  return {
    secret: secret && CURRENT_SECRET.test(secret) ? secret : null,
    legacyKey: legacyKey && LEGACY_KEY.test(legacyKey) ? legacyKey : null,
  };
}

export function readPendingPartnerInvite(code: string): InviteFragment {
  const fragment = parsePartnerInviteFragment(window.location.hash);
  if (fragment.secret || fragment.legacyKey) {
    try {
      sessionStorage.setItem(PENDING_INVITE_STORAGE, JSON.stringify({ ...fragment, code, expires: Date.now() + MAX_AGE }));
    } catch {
      // An authenticated user can still use this link in memory.
    }
    window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search);
    return fragment;
  }

  try {
    const raw = sessionStorage.getItem(PENDING_INVITE_STORAGE);
    if (raw) {
      const { code: storedCode, secret, legacyKey, expires } = JSON.parse(raw);
      if (typeof expires !== "number" || expires <= Date.now()) {
        sessionStorage.removeItem(PENDING_INVITE_STORAGE);
      } else if (storedCode === code) {
        return {
          secret: typeof secret === "string" && CURRENT_SECRET.test(secret) ? secret : null,
          legacyKey: typeof legacyKey === "string" && LEGACY_KEY.test(legacyKey) ? legacyKey : null,
        };
      }
    }
  } catch {
    // A blocked or cleared tab can still accept a freshly opened link or a pasted invite.
  }
  return { secret: null, legacyKey: null };
}

export function clearPendingPartnerInvite(): void {
  try {
    sessionStorage.removeItem(PENDING_INVITE_STORAGE);
  } catch {}
}
