import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createRateLimiter, getClientIp } from "@/lib/server/rate-limit";
import { isBetaModeEnabled, isEmailWhitelisted, isValidBetaCode } from "@/lib/beta";

export const dynamic = "force-dynamic";

const signupLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxRequests: 8,
});

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function isSameOriginRequest(req: Request): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return true;
  const host = (req.headers.get("x-forwarded-host") || req.headers.get("host") || "").trim().toLowerCase();
  if (!host) return false;
  try {
    return new URL(origin).host.toLowerCase() === host;
  } catch {
    return false;
  }
}

export async function POST(req: Request) {
  if (!isSameOriginRequest(req)) {
    return NextResponse.json(
      { error: "Cross-origin signup requests are not allowed." },
      { status: 403, headers: { "Cache-Control": "no-store" } }
    );
  }

  const clientIp = getClientIp(req);
  if (signupLimiter.isLimited(clientIp)) {
    return NextResponse.json(
      { error: "Too many signup attempts. Please wait a few minutes or continue with Google." },
      { status: 429, headers: { "Cache-Control": "no-store" } }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid request payload." },
      { status: 400, headers: { "Cache-Control": "no-store" } }
    );
  }

  const raw = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  const cleanEmail = typeof raw.email === "string" ? raw.email.trim().toLowerCase() : "";
  const password = typeof raw.password === "string" ? raw.password : "";
  const rawName = typeof raw.displayName === "string" ? raw.displayName.trim() : "";
  const cleanBetaCode = typeof raw.betaCode === "string" ? raw.betaCode.trim().toUpperCase() : "";

  if (!cleanEmail || cleanEmail.length > 254 || !EMAIL_PATTERN.test(cleanEmail)) {
    return NextResponse.json(
      { error: "Please enter a valid email address." },
      { status: 400, headers: { "Cache-Control": "no-store" } }
    );
  }

  if (password.length < 6 || password.length > 128) {
    return NextResponse.json(
      { error: "Password must be at least 6 characters." },
      { status: 400, headers: { "Cache-Control": "no-store" } }
    );
  }

  if (isBetaModeEnabled() && !isValidBetaCode(cleanBetaCode) && !isEmailWhitelisted(cleanEmail)) {
    return NextResponse.json(
      { error: "A valid Beta Invite Code is required to create an account during private testing." },
      { status: 403, headers: { "Cache-Control": "no-store" } }
    );
  }

  const cleanName = (rawName || cleanEmail.split("@")[0] || "Partner").slice(0, 60);

  let admin;
  try {
    admin = createAdminClient();
  } catch {
    return NextResponse.json(
      { error: "Signup service is temporarily unavailable. Please continue with Google." },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    );
  }

  const { data, error } = await admin.auth.admin.createUser({
    email: cleanEmail,
    password,
    email_confirm: true,
    user_metadata: {
      display_name: cleanName,
      ...(cleanBetaCode ? { beta_code: cleanBetaCode } : {}),
    },
  });

  if (error || !data?.user) {
    const msg = (error?.message || "").toLowerCase();
    const code = (error as { code?: string } | null)?.code || "";
    const isDuplicate =
      code === "email_exists" ||
      msg.includes("already been registered") ||
      msg.includes("already exists") ||
      msg.includes("duplicate");

    if (isDuplicate) {
      return NextResponse.json(
        { error: "An account with this email already exists. Please sign in instead." },
        { status: 409, headers: { "Cache-Control": "no-store" } }
      );
    }

    if (error?.status === 422 && error.message && error.message !== "{}") {
      return NextResponse.json(
        { error: error.message },
        { status: 422, headers: { "Cache-Control": "no-store" } }
      );
    }

    return NextResponse.json(
      { error: "Could not create your account right now. Please try again or continue with Google." },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }

  // Ensure public.users row exists (idempotent alongside auth trigger)
  try {
    await admin
      .from("users")
      .upsert(
        { id: data.user.id, display_name: cleanName },
        { onConflict: "id", ignoreDuplicates: true }
      );
  } catch {
    // Non-fatal: AuthProvider also reconciles profile on first session load
  }

  return NextResponse.json(
    { ok: true, userId: data.user.id },
    { status: 201, headers: { "Cache-Control": "no-store" } }
  );
}
