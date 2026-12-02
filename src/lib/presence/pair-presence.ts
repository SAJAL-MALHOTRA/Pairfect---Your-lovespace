import type { AvatarConfig } from "@/components/chibi-avatar";

export type AuthStatus = "loading" | "authenticated" | "signed_out";

export type PairingStatus =
  | "loading"
  | "none"
  | "pending"
  | "active"
  | "inactive"
  | "unavailable";

export type RealtimePresenceStatus =
  | "idle"
  | "connecting"
  | "subscribed"
  | "unavailable";

export type ProfileStateKey =
  | "loading"
  | "signed_out"
  | "unpaired"
  | "pair_inactive"
  | "invite_pending"
  | "presence_connecting"
  | "partner_online"
  | "partner_offline"
  | "presence_unavailable";

export type PresenceDotTone =
  | "skeleton"
  | "signed_out"
  | "muted"
  | "pending"
  | "online"
  | "unavailable";

export interface ProfilePresenceUI {
  key: ProfileStateKey;
  label: string;
  dashboardTooltip: string;
  dotTone: PresenceDotTone;
  /** Strictly true ONLY when partner is actively confirmed online via Realtime presence. */
  showOnlinePulse: boolean;
  /** Semantic status summary suitable for aria-label / screen readers. */
  accessibleStatus: string;
}

export interface PresenceRecord {
  user_id?: string;
  online_at?: string;
  [key: string]: unknown;
}

export const PAIR_PRESENCE_CHANNEL_PREFIX = "pair-presence-";
export const MAX_PRESENCE_AGE_MS = 5 * 60 * 1000;

/**
 * Returns the canonical Realtime channel name for an established active pair.
 */
export function getPairPresenceChannelName(pairId: string): string {
  return `${PAIR_PRESENCE_CHANNEL_PREFIX}${pairId}`;
}

/**
 * Inspects a Supabase Realtime presenceState() snapshot and confirms whether
 * the partner user is currently tracked with non-stale presence.
 * Never treats self tabs as partner presence.
 */
export function extractPartnerOnline(
  presenceState: Record<string, PresenceRecord[]> | null | undefined,
  selfUserId: string | null | undefined,
  partnerId: string | null | undefined,
  nowMs: number = Date.now(),
  maxStaleMs: number = MAX_PRESENCE_AGE_MS
): boolean {
  if (!presenceState || !partnerId) return false;

  for (const [key, records] of Object.entries(presenceState)) {
    if (selfUserId && key === selfUserId) continue;
    if (!Array.isArray(records) || records.length === 0) continue;

    for (const record of records) {
      if (!record || typeof record !== "object") continue;
      if (selfUserId && record.user_id === selfUserId) continue;

      const matchesPartner =
        key === partnerId || record.user_id === partnerId;
      if (!matchesPartner) continue;

      if (typeof record.online_at === "string" && record.online_at.length > 0) {
        const parsedMs = Date.parse(record.online_at);
        if (!Number.isNaN(parsedMs) && nowMs - parsedMs > maxStaleMs) {
          continue;
        }
      }

      return true;
    }
  }

  return false;
}

/**
 * Single source of truth deriving UI labels, indicator tones, and accessibility
 * descriptions from separate auth, pairing, and Realtime presence states.
 */
export function deriveProfilePresenceUI(params: {
  authStatus: AuthStatus;
  pairingStatus: PairingStatus;
  presenceStatus: RealtimePresenceStatus;
  partnerOnline: boolean;
  partnerDisplayName?: string | null;
}): ProfilePresenceUI {
  const {
    authStatus,
    pairingStatus,
    presenceStatus,
    partnerOnline,
    partnerDisplayName,
  } = params;

  const partnerName = partnerDisplayName?.trim() || "Partner";

  if (authStatus === "loading" || pairingStatus === "loading") {
    return {
      key: "loading",
      label: "Checking session",
      dashboardTooltip: "Checking sanctuary status",
      dotTone: "skeleton",
      showOnlinePulse: false,
      accessibleStatus: "Loading profile and connection status",
    };
  }

  if (authStatus === "signed_out") {
    return {
      key: "signed_out",
      label: "Sign in",
      dashboardTooltip: "Sign in to link with your partner",
      dotTone: "signed_out",
      showOnlinePulse: false,
      accessibleStatus: "Signed out. Select to view profile or sign in.",
    };
  }

  if (pairingStatus === "unavailable") {
    return {
      key: "presence_unavailable",
      label: "Status unavailable",
      dashboardTooltip: "Last known state unavailable",
      dotTone: "unavailable",
      showOnlinePulse: false,
      accessibleStatus: "Pair or presence status currently unavailable",
    };
  }

  if (pairingStatus === "none") {
    return {
      key: "unpaired",
      label: "Not paired",
      dashboardTooltip: "Not paired yet",
      dotTone: "muted",
      showOnlinePulse: false,
      accessibleStatus: "Signed in, not paired with a partner yet",
    };
  }

  if (pairingStatus === "inactive") {
    return {
      key: "pair_inactive",
      label: "Pair inactive",
      dashboardTooltip: "Your previous shared space is inactive",
      dotTone: "muted",
      showOnlinePulse: false,
      accessibleStatus: "Signed in, shared space is inactive or archived",
    };
  }

  if (pairingStatus === "pending") {
    return {
      key: "invite_pending",
      label: "Invite pending",
      dashboardTooltip: "Waiting for your partner to accept the invite",
      dotTone: "pending",
      showOnlinePulse: false,
      accessibleStatus: "Signed in, partner invitation is pending",
    };
  }

  // pairingStatus === "active"
  if (presenceStatus === "unavailable") {
    return {
      key: "presence_unavailable",
      label: "Presence unavailable",
      dashboardTooltip: `Last known presence unavailable for ${partnerName}`,
      dotTone: "unavailable",
      showOnlinePulse: false,
      accessibleStatus: "Paired, live presence status is currently unavailable",
    };
  }

  if (presenceStatus === "connecting" || presenceStatus === "idle") {
    return {
      key: "presence_connecting",
      label: "Checking status",
      dashboardTooltip: `Checking live presence for ${partnerName}`,
      dotTone: "muted",
      showOnlinePulse: false,
      accessibleStatus: "Paired, checking live partner presence",
    };
  }

  if (partnerOnline) {
    return {
      key: "partner_online",
      label: "Partner online",
      dashboardTooltip: `${partnerName} is online`,
      dotTone: "online",
      showOnlinePulse: true,
      accessibleStatus: `Paired with ${partnerName}, partner online`,
    };
  }

  return {
    key: "partner_offline",
    label: "Partner offline",
    dashboardTooltip: `${partnerName} is offline`,
    dotTone: "muted",
    showOnlinePulse: false,
    accessibleStatus: `Paired with ${partnerName}, partner offline`,
  };
}

export type ResolvedAvatarSource =
  | { kind: "chibi"; config: Partial<AvatarConfig> }
  | { kind: "image"; src: string }
  | { kind: "initial"; initial: string };

const CHIBI_KEYS: Array<keyof AvatarConfig> = [
  "skin",
  "hairStyle",
  "hairColor",
  "eyeStyle",
  "glasses",
  "beard",
  "accessories",
  "sweater",
  "shirt",
];

/**
 * Extracts a clean uppercase fallback initial from a display name.
 */
export function getAvatarInitial(
  displayName?: string | null,
  fallback = "P"
): string {
  const trimmed = displayName?.trim();
  if (!trimmed) return fallback;
  const firstChar = Array.from(trimmed)[0];
  return firstChar ? firstChar.toUpperCase() : fallback;
}

/**
 * Safely classifies public.users.avatar_url (validated against the live database
 * schema) into either a Chibi JSON config, a safe image URL, or an initial fallback.
 */
export function resolveAvatarSource(
  avatarUrl?: string | null,
  displayName?: string | null,
  fallbackInitial = "P"
): ResolvedAvatarSource {
  const raw = avatarUrl?.trim();
  const initial = getAvatarInitial(displayName, fallbackInitial);

  if (!raw) {
    return { kind: "initial", initial };
  }

  if (raw.startsWith("{")) {
    try {
      const parsed = JSON.parse(raw) as Record<string, unknown>;
      if (
        parsed &&
        typeof parsed === "object" &&
        CHIBI_KEYS.some((key) => typeof parsed[key] === "string")
      ) {
        return {
          kind: "chibi",
          config: parsed as Partial<AvatarConfig>,
        };
      }
    } catch {
      return { kind: "initial", initial };
    }
  }

  if (
    raw.startsWith("https://") ||
    raw.startsWith("http://") ||
    raw.startsWith("/") ||
    raw.startsWith("data:image/") ||
    raw.startsWith("blob:")
  ) {
    return { kind: "image", src: raw };
  }

  return { kind: "initial", initial };
}
