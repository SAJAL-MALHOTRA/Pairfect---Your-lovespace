import { NextResponse } from "next/server";
import { randomInt } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { resolveRequestUser } from "@/lib/server/auth";
import { createRateLimiter } from "@/lib/server/rate-limit";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const createPairLimiter = createRateLimiter({
  windowMs: 60 * 60 * 1000,
  maxRequests: 12,
});

const VERIFIER_REGEX = /^[A-Za-z0-9_-]{32,128}$/;

function generatePinCode(): string {
  return String(randomInt(1000, 10000));
}

function generateLookupCode(length = 6): string {
  const chars = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
  let result = "";
  for (let i = 0; i < length; i++) {
    result += chars[randomInt(0, chars.length)];
  }
  return result;
}

export async function POST(req: Request) {
  try {
    const user = await resolveRequestUser(req);
    if (!user) {
      return NextResponse.json(
        { success: false, error: "Please sign in to create a private room." },
        { status: 401 }
      );
    }

    if (createPairLimiter.isLimited(user.id)) {
      return NextResponse.json(
        { success: false, error: "Too many room creation attempts. Please wait a bit and try again." },
        { status: 429 }
      );
    }

    const body = await req.json().catch(() => null);
    const verifier =
      body && typeof body === "object" && typeof (body as Record<string, unknown>).invite_verifier === "string"
        ? ((body as Record<string, unknown>).invite_verifier as string).trim()
        : "";

    if (verifier && !VERIFIER_REGEX.test(verifier)) {
      return NextResponse.json(
        { success: false, error: "Invalid invite verification payload." },
        { status: 400 }
      );
    }

    const admin = createAdminClient();

    // Check if user already belongs to an active pair
    const { data: existingPairs, error: lookupErr } = await admin
      .from("pairs")
      .select("id, status, user_a_id, user_b_id")
      .in("status", ["active", "pending"])
      .or(`user_a_id.eq.${user.id},user_b_id.eq.${user.id}`)
      .order("created_at", { ascending: false });

    if (lookupErr) {
      console.error("[create-pair] Existing pair lookup error:", lookupErr.message);
      return NextResponse.json(
        { success: false, error: "Could not verify your room status right now." },
        { status: 500 }
      );
    }

    const activePair = existingPairs?.find((p) => p.status === "active");
    if (activePair) {
      return NextResponse.json(
        { success: false, error: "You are already linked in an active room." },
        { status: 409 }
      );
    }

    // Clear any stale unjoined pending room created by this same user so unique index never blocks recreation
    const stalePending = existingPairs?.filter(
      (p) => p.status === "pending" && p.user_a_id === user.id && !p.user_b_id
    );
    if (stalePending && stalePending.length > 0) {
      await admin
        .from("pairs")
        .delete()
        .in(
          "id",
          stalePending.map((p) => p.id)
        )
        .eq("user_a_id", user.id)
        .eq("status", "pending")
        .is("user_b_id", null);
    }

    let createdPair: Record<string, unknown> | null = null;
    let lastError: { message?: string; code?: string } | null = null;

    for (let attempt = 0; attempt < 14 && !createdPair; attempt++) {
      const code = attempt < 12 ? generatePinCode() : generateLookupCode(6);
      const { data, error } = await admin
        .from("pairs")
        .insert({
          user_a_id: user.id,
          invite_code: code,
          status: "pending",
          invite_verifier: verifier || null,
        })
        .select()
        .single();

      if (!error && data) {
        createdPair = data;
        break;
      }

      // Backward compatibility if invite_verifier column is absent
      if (error?.message?.includes("invite_verifier")) {
        const fallback = await admin
          .from("pairs")
          .insert({
            user_a_id: user.id,
            invite_code: code,
            status: "pending",
          })
          .select()
          .single();
        if (!fallback.error && fallback.data) {
          createdPair = fallback.data;
          break;
        }
        lastError = fallback.error;
      } else {
        lastError = error;
      }
    }

    if (!createdPair) {
      console.error("[create-pair] Insert failed:", lastError?.message || lastError);
      return NextResponse.json(
        { success: false, error: "Could not create your private room right now. Please try again." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      pair: createdPair,
    });
  } catch (err: unknown) {
    console.error("[create-pair] Unexpected error:", err instanceof Error ? err.message : err);
    return NextResponse.json(
      { success: false, error: "Could not create your private room right now. Please try again." },
      { status: 500 }
    );
  }
}
