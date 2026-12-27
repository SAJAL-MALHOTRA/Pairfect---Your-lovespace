import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isValidUuid, resolveRequestUser } from "@/lib/server/auth";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const MAX_TRANSPORT_BYTES = 1024;
const MAX_RECOVERY_BYTES = 4096;
const noStoreHeaders = { "Cache-Control": "no-store, no-cache, must-revalidate" };

const isValidB64Url = (s: unknown): s is string =>
  typeof s === "string" && s.length > 0 && /^[A-Za-z0-9_-]+$/.test(s);

export async function POST(req: Request) {
  try {
    const user = await resolveRequestUser(req);
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized." }, { status: 401 });
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ success: false, error: "Invalid request payload." }, { status: 400 });
    }

    const { pairId, envelope, type } = body as Record<string, unknown>;

    if (!isValidUuid(pairId) || !envelope) {
      return NextResponse.json(
        { success: false, error: "Valid pairId and envelope payload are required." },
        { status: 400 }
      );
    }

    const adminSupabase = createAdminClient();

    const { data: pair, error: pairErr } = await adminSupabase
      .from("pairs")
      .select("id, user_a_id, user_b_id, status")
      .eq("id", pairId)
      .maybeSingle();

    if (pairErr || !pair) {
      return NextResponse.json({ success: false, error: "Pair not found." }, { status: 404 });
    }

    if (pair.user_a_id !== user.id && pair.user_b_id !== user.id) {
      return NextResponse.json(
        { success: false, error: "Forbidden. Not a member of this pair." },
        { status: 403 }
      );
    }

    if (pair.status !== "active" && pair.status !== "pending") {
      return NextResponse.json(
        { success: false, error: "Vault envelopes are only accessible for active or pending pairs." },
        { status: 403 }
      );
    }

    let envelopeObj: Record<string, unknown> | null = null;
    try {
      const parsed = typeof envelope === "string" ? JSON.parse(envelope) : envelope;
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        envelopeObj = parsed as Record<string, unknown>;
      }
    } catch {
      return NextResponse.json(
        { success: false, error: "Envelope must be valid JSON." },
        { status: 400 }
      );
    }

    if (!envelopeObj) {
      return NextResponse.json(
        { success: false, error: "Envelope must be a JSON object." },
        { status: 400 }
      );
    }

    const isRecovery =
      type === "recovery" ||
      envelopeObj.type === "bip39_recovery_envelope" ||
      envelopeObj.v === 2;

    const serialized = typeof envelope === "string" ? envelope : JSON.stringify(envelope);
    const envelopeBuffer = Buffer.from(serialized, "utf8");

    if (isRecovery) {
      if (envelopeBuffer.byteLength > MAX_RECOVERY_BYTES) {
        return NextResponse.json(
          { success: false, error: "Recovery envelope exceeds 4 KB size limit." },
          { status: 413 }
        );
      }

      const decodeB64Bytes = (val: unknown): number => {
        if (typeof val !== "string" || val.length === 0 || val.length > 1024) return -1;
        if (!/^[A-Za-z0-9+/_-]+={0,2}$/.test(val)) return -1;
        const normalized = val.replace(/-/g, "+").replace(/_/g, "/");
        return Buffer.from(normalized, "base64").byteLength;
      };

      const ivBytes = decodeB64Bytes(envelopeObj.iv);
      const dataBytes = decodeB64Bytes(envelopeObj.data);
      if (
        envelopeObj.v !== 2 ||
        envelopeObj.type !== "bip39_recovery_envelope" ||
        ivBytes !== 12 ||
        dataBytes < 48
      ) {
        return NextResponse.json(
          { success: false, error: "Invalid v2 recovery envelope payload structure." },
          { status: 400 }
        );
      }
    } else {
      if (envelopeBuffer.byteLength > MAX_TRANSPORT_BYTES) {
        return NextResponse.json(
          { success: false, error: "Transport envelope exceeds 1 KB size limit." },
          { status: 413 }
        );
      }

      const LEGACY_TRANSPORT_UNTIL = process.env.LEGACY_TRANSPORT_UNTIL
        ? parseInt(process.env.LEGACY_TRANSPORT_UNTIL, 10)
        : Date.parse("2026-11-20T00:00:00Z");

      if (envelopeObj.v === 4) {
        if (
          envelopeObj.type !== "code_transport" ||
          !isValidB64Url(envelopeObj.iv) ||
          !isValidB64Url(envelopeObj.data)
        ) {
          return NextResponse.json(
            { success: false, error: "Invalid v4 code transport envelope payload structure." },
            { status: 400 }
          );
        }
      } else if (envelopeObj.v === 3) {
        const kdf = envelopeObj.kdf as Record<string, unknown> | undefined;
        if (
          envelopeObj.type !== "transport" ||
          envelopeObj.alg !== "AES-256-GCM" ||
          !kdf ||
          kdf.name !== "HKDF-SHA-256" ||
          !isValidB64Url(kdf.salt) ||
          !isValidB64Url(envelopeObj.iv) ||
          !isValidB64Url(envelopeObj.ct)
        ) {
          return NextResponse.json(
            { success: false, error: "Invalid v3 transport envelope payload structure." },
            { status: 400 }
          );
        }
      } else if (envelopeObj.v === 1 || !envelopeObj.v) {
        if (Date.now() >= LEGACY_TRANSPORT_UNTIL) {
          return NextResponse.json(
            {
              success: false,
              error: "Legacy v1 transport envelopes are deprecated and no longer accepted.",
            },
            { status: 400 }
          );
        }
      } else {
        return NextResponse.json(
          { success: false, error: "Unsupported transport envelope version." },
          { status: 400 }
        );
      }
    }

    const filename = isRecovery ? "recovery-envelope.json" : "transport-envelope.json";
    const storagePath = `${pairId}/${filename}`;

    const { error: uploadErr } = await adminSupabase.storage
      .from("memories")
      .upload(storagePath, envelopeBuffer, {
        contentType: "application/json",
        upsert: true,
      });

    if (uploadErr) {
      console.error("[Vault Envelope API] Upload error:", uploadErr);
      return NextResponse.json(
        { success: false, error: "Failed to persist vault envelope." },
        { status: 500 }
      );
    }

    // Only prune legacy vault-envelope.json on recovery upload; leave transport-envelope.json
    // for ack-join / cron so Partner B cannot race and miss it right after joining.
    if (isRecovery) {
      await adminSupabase.storage.from("memories").remove([`${pairId}/vault-envelope.json`]);
    } else if (envelopeObj.v === 4 && envelopeObj.type === "code_transport") {
      // Mark pair as v4 code-transport so ack-join and 48h transport cleanup preserve multi-device unlock.
      await adminSupabase.from("pairs").update({ invite_verifier: null }).eq("id", pairId);
    }

    return NextResponse.json(
      { success: true, type: isRecovery ? "recovery" : "transport" },
      { headers: noStoreHeaders }
    );
  } catch (err) {
    console.error("[Vault Envelope API] POST error:", err);
    return NextResponse.json({ success: false, error: "Server error." }, { status: 500 });
  }
}

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const pairId = searchParams.get("pairId");
    const requestedType = searchParams.get("type");

    if (!isValidUuid(pairId)) {
      return NextResponse.json({ success: false, error: "Valid pairId is required." }, { status: 400 });
    }

    const user = await resolveRequestUser(req);
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized." }, { status: 401 });
    }

    const adminSupabase = createAdminClient();

    const { data: pair, error: pairErr } = await adminSupabase
      .from("pairs")
      .select("id, user_a_id, user_b_id, status")
      .eq("id", pairId)
      .maybeSingle();

    if (pairErr || !pair) {
      return NextResponse.json({ success: false, error: "Pair not found." }, { status: 404 });
    }

    if (pair.user_a_id !== user.id && pair.user_b_id !== user.id) {
      return NextResponse.json({ success: false, error: "Forbidden." }, { status: 403 });
    }

    if (pair.status !== "active" && pair.status !== "pending") {
      return NextResponse.json({ success: false, error: "Forbidden." }, { status: 403 });
    }

    const bucket = adminSupabase.storage.from("memories");
    const storagePath =
      requestedType === "transport"
        ? `${pairId}/transport-envelope.json`
        : `${pairId}/recovery-envelope.json`;

    let downloadResult = await bucket.download(storagePath);

    if (downloadResult.error || !downloadResult.data) {
      if (!requestedType) {
        for (const p of [`${pairId}/transport-envelope.json`, `${pairId}/vault-envelope.json`]) {
          const fb = await bucket.download(p);
          if (fb.data && !fb.error) {
            downloadResult = fb;
            break;
          }
        }
      } else if (requestedType === "recovery" || requestedType === "transport") {
        const fb = await bucket.download(`${pairId}/vault-envelope.json`);
        if (fb.data && !fb.error) {
          downloadResult = fb;
        }
      }
    }

    if (downloadResult.error || !downloadResult.data) {
      return NextResponse.json({ success: true, envelope: null }, { headers: noStoreHeaders });
    }

    const envelopeText = await downloadResult.data.text();
    return NextResponse.json(
      { success: true, envelope: envelopeText },
      { headers: noStoreHeaders }
    );
  } catch (err) {
    console.error("[Vault Envelope API] GET error:", err);
    return NextResponse.json({ success: false, error: "Server error." }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const pairId = searchParams.get("pairId");
    const requestedType = searchParams.get("type");

    if (!isValidUuid(pairId)) {
      return NextResponse.json({ success: false, error: "Valid pairId is required." }, { status: 400 });
    }

    const user = await resolveRequestUser(req);
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized." }, { status: 401 });
    }

    const adminSupabase = createAdminClient();

    const { data: pair, error: pairErr } = await adminSupabase
      .from("pairs")
      .select("id, user_a_id, user_b_id, status")
      .eq("id", pairId)
      .maybeSingle();

    if (pairErr || !pair) {
      return NextResponse.json({ success: false, error: "Pair not found." }, { status: 404 });
    }

    if (pair.user_a_id !== user.id && pair.user_b_id !== user.id) {
      return NextResponse.json({ success: false, error: "Forbidden." }, { status: 403 });
    }

    if (pair.status !== "active" && pair.status !== "pending") {
      return NextResponse.json({ success: false, error: "Forbidden." }, { status: 403 });
    }

    const pathsToRemove =
      requestedType === "transport"
        ? [`${pairId}/transport-envelope.json`]
        : requestedType === "recovery"
          ? [`${pairId}/recovery-envelope.json`, `${pairId}/vault-envelope.json`]
          : [
              `${pairId}/recovery-envelope.json`,
              `${pairId}/vault-envelope.json`,
              `${pairId}/transport-envelope.json`,
            ];

    const { data: removeData, error: removeErr } = await adminSupabase.storage
      .from("memories")
      .remove(pathsToRemove);

    if (removeErr) {
      console.error("[Vault Envelope API] Storage delete error:", removeErr);
      return NextResponse.json({ success: false, error: "Failed to purge vault envelope." }, { status: 500 });
    }

    return NextResponse.json(
      {
        success: true,
        message: "Vault envelope purged from server storage. Device-only mode active.",
        deleted: removeData,
      },
      { headers: noStoreHeaders }
    );
  } catch (err) {
    console.error("[Vault Envelope API] DELETE error:", err);
    return NextResponse.json({ success: false, error: "Server error." }, { status: 500 });
  }
}
