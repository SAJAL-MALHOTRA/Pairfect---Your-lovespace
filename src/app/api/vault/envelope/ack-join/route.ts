import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isValidUuid, resolveRequestUser } from "@/lib/server/auth";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    const user = await resolveRequestUser(req);
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized." }, { status: 401 });
    }

    const body = await req.json().catch(() => null);
    const pairId = body?.pairId;

    if (!isValidUuid(pairId)) {
      return NextResponse.json({ success: false, error: "Valid pairId is required." }, { status: 400 });
    }

    const adminSupabase = createAdminClient();

    const { data: pair, error: pairErr } = await adminSupabase
      .from("pairs")
      .select("id, user_a_id, user_b_id, status, invite_verifier")
      .eq("id", pairId)
      .maybeSingle();

    if (pairErr || !pair) {
      return NextResponse.json({ success: false, error: "Pair not found." }, { status: 404 });
    }

    if (pair.user_a_id !== user.id && pair.user_b_id !== user.id) {
      return NextResponse.json({ success: false, error: "Forbidden." }, { status: 403 });
    }

    // Preserve v4 code-transport envelope (invite_verifier === null) so both partners can unlock on new devices.
    if (!pair.invite_verifier) {
      return NextResponse.json({
        success: true,
        message: "Code-transport envelope preserved for multi-device unlock.",
        deleted: [],
      });
    }

    const pathsToRemove = [
      `${pairId}/transport-envelope.json`,
      `${pairId}/vault-envelope.json`,
    ];

    const { data: removeData, error: removeErr } = await adminSupabase.storage
      .from("memories")
      .remove(pathsToRemove);

    if (removeErr) {
      console.warn("[Ack Join API] Storage delete warning:", removeErr);
    }

    return NextResponse.json({
      success: true,
      message: "Transport envelope purged after client key receipt confirmation.",
      deleted: removeData,
    });
  } catch (err) {
    console.error("[Ack Join API] Error:", err);
    return NextResponse.json({ success: false, error: "Server error." }, { status: 500 });
  }
}
