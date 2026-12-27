import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { randomInt } from "node:crypto";
import { isValidUuid, resolveRequestUser } from "@/lib/server/auth";
import { createRateLimiter } from "@/lib/server/rate-limit";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const regenerateLimiter = createRateLimiter({
  windowMs: 60 * 60 * 1000,
  maxRequests: 5,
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
      return NextResponse.json({ success: false, error: "Unauthorized." }, { status: 401 });
    }

    if (regenerateLimiter.isLimited(user.id)) {
      return NextResponse.json(
        { success: false, error: "Too many invite regenerations. Maximum 5 per hour." },
        { status: 429 }
      );
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ success: false, error: "Invalid request payload." }, { status: 400 });
    }

    const { pairId, verifier, envelope, mode } = body as Record<string, unknown>;
    const isCodeMode = mode === "code" || (!verifier && !envelope);

    if (!isValidUuid(pairId)) {
      return NextResponse.json(
        { success: false, error: "Valid pairId is required." },
        { status: 400 }
      );
    }

    let envelopeBuffer: Buffer | null = null;
    if (!isCodeMode) {
      if (typeof verifier !== "string" || !VERIFIER_REGEX.test(verifier) || !envelope) {
        return NextResponse.json(
          { success: false, error: "Valid pairId, verifier, and envelope are required." },
          { status: 400 }
        );
      }

      let envObj: Record<string, unknown> | null = null;
      try {
        const parsed = typeof envelope === "string" ? JSON.parse(envelope) : envelope;
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
          envObj = parsed as Record<string, unknown>;
        }
      } catch {
        return NextResponse.json(
          { success: false, error: "Envelope must be valid JSON." },
          { status: 400 }
        );
      }

      if (!envObj || envObj.v !== 3 || envObj.type !== "transport") {
        return NextResponse.json(
          { success: false, error: "Expected v=3 transport envelope." },
          { status: 400 }
        );
      }

      envelopeBuffer = Buffer.from(
        typeof envelope === "string" ? envelope : JSON.stringify(envelope),
        "utf8"
      );
      if (envelopeBuffer.byteLength > 1024) {
        return NextResponse.json(
          { success: false, error: "Transport envelope exceeds 1 KB size limit." },
          { status: 413 }
        );
      }
    }

    const adminSupabase = createAdminClient();

    const { data: pair, error: pairErr } = await adminSupabase
      .from("pairs")
      .select("*")
      .eq("id", pairId)
      .maybeSingle();

    if (pairErr || !pair) {
      return NextResponse.json({ success: false, error: "Pair not found." }, { status: 404 });
    }

    if (pair.user_a_id !== user.id) {
      return NextResponse.json(
        { success: false, error: "Forbidden: Only the pair creator can regenerate invites." },
        { status: 403 }
      );
    }

    if (pair.status === "active") {
      const resTransport = await adminSupabase.storage
        .from("memories")
        .download(`${pairId}/transport-envelope.json`);
      if (resTransport.error || !resTransport.data) {
        return NextResponse.json(
          {
            success: false,
            error: "Invite already acknowledged and finalized by partner. Cannot regenerate.",
          },
          { status: 400 }
        );
      }
    } else if (pair.status !== "pending") {
      return NextResponse.json(
        { success: false, error: "Cannot regenerate invite for this pair status." },
        { status: 400 }
      );
    }

    const nowIso = new Date().toISOString();
    let newCode = "";
    let lastUpdateErr: { message?: string } | null = null;

    for (let attempt = 0; attempt < 14; attempt++) {
      const candidate =
        isCodeMode && attempt < 12 ? generatePinCode() : generateLookupCode(6);

      const updatePayload: Record<string, unknown> = {
        invite_code: candidate,
        invite_verifier: isCodeMode ? null : verifier,
        invite_issued_at: nowIso,
      };

      let { error: updateErr } = await adminSupabase
        .from("pairs")
        .update(updatePayload)
        .eq("id", pairId);

      if (updateErr && updateErr.message?.includes("column of 'pairs' in the schema cache")) {
        const fallbackRes = await adminSupabase
          .from("pairs")
          .update({ invite_code: candidate })
          .eq("id", pairId);
        updateErr = fallbackRes.error;
      }

      if (!updateErr) {
        newCode = candidate;
        lastUpdateErr = null;
        break;
      }

      lastUpdateErr = updateErr;
      // Retry on unique constraint collision
      if (!updateErr.message?.toLowerCase().includes("duplicate") && updateErr.code !== "23505") {
        break;
      }
    }

    if (!newCode || lastUpdateErr) {
      console.error("[Regenerate Invite API] Update error:", lastUpdateErr);
      return NextResponse.json(
        { success: false, error: "Failed to update pair invite." },
        { status: 500 }
      );
    }

    if (envelopeBuffer) {
      const { error: uploadErr } = await adminSupabase.storage
        .from("memories")
        .upload(`${pairId}/transport-envelope.json`, envelopeBuffer, {
          contentType: "application/json",
          upsert: true,
        });

      if (uploadErr) {
        console.error("[Regenerate Invite API] Upload error:", uploadErr);
        return NextResponse.json(
          { success: false, error: "Failed to persist new transport envelope." },
          { status: 500 }
        );
      }
    }

    return NextResponse.json(
      {
        success: true,
        code: newCode,
        message: "Invite code successfully regenerated.",
      },
      { headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
    );
  } catch (err) {
    console.error("[Regenerate Invite API] Error:", err);
    return NextResponse.json({ success: false, error: "Server error." }, { status: 500 });
  }
}
