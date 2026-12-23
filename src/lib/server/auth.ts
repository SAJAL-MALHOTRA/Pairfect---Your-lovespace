import { timingSafeEqual } from "node:crypto";
import type { User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isValidUuid(value: unknown): value is string {
  return typeof value === "string" && UUID_REGEX.test(value);
}

/**
 * Constant-time string equality check to avoid timing side-channels on secrets.
 */
export function timingSafeEqualStrings(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

export function isModeratorEmail(email?: string | null): boolean {
  if (!email) return false;
  const raw = process.env.MODERATOR_EMAILS || "";
  const allowed = raw
    .split(",")
    .map((entry) => entry.trim().toLowerCase())
    .filter(Boolean);
  if (allowed.length === 0) return false;
  return allowed.includes(email.trim().toLowerCase());
}

export function isModeratorUser(user?: User | null): boolean {
  if (!user) return false;
  const appRole =
    typeof user.app_metadata?.role === "string"
      ? user.app_metadata.role.toLowerCase()
      : "";
  return (
    appRole === "moderator" ||
    appRole === "admin" ||
    isModeratorEmail(user.email)
  );
}

/**
 * Resolves the authenticated Supabase user from either a Bearer token
 * (Authorization header) or the server-side Supabase session cookie.
 */
export async function resolveRequestUser(req: Request): Promise<User | null> {
  const authHeader = req.headers.get("Authorization");
  if (authHeader && authHeader.startsWith("Bearer ")) {
    const token = authHeader.slice(7).trim();
    if (token) {
      try {
        const admin = createAdminClient();
        const {
          data: { user },
          error,
        } = await admin.auth.getUser(token);
        if (!error && user) return user;
      } catch {
        // Fall through to cookie session check
      }
    }
  }

  try {
    const supabase = await createClient();
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();
    if (!error && user) return user;
  } catch {
    return null;
  }

  return null;
}

/**
 * Verifies a cron request using CRON_SECRET in constant time.
 * Always fails closed (503) if CRON_SECRET is not configured.
 */
export function verifyCronAuth(
  req: Request,
  options: { allowQueryKey?: boolean } = {}
): { ok: true } | { ok: false; status: 401 | 503; error: string } {
  const cronSecret = process.env.CRON_SECRET?.trim();
  if (!cronSecret) {
    return {
      ok: false,
      status: 503,
      error: "Cron endpoint is not configured.",
    };
  }

  const authHeader = req.headers.get("authorization") || "";
  const expectedHeader = `Bearer ${cronSecret}`;
  if (timingSafeEqualStrings(authHeader, expectedHeader)) {
    return { ok: true };
  }

  if (options.allowQueryKey) {
    const { searchParams } = new URL(req.url);
    const keyParam = searchParams.get("key") || "";
    if (keyParam && timingSafeEqualStrings(keyParam, cronSecret)) {
      return { ok: true };
    }
  }

  return { ok: false, status: 401, error: "Unauthorized cron trigger." };
}
