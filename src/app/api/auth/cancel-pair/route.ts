import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isValidUuid, resolveRequestUser } from "@/lib/server/auth";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function POST(req: Request) {
  try {
    const user = await resolveRequestUser(req);
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized." }, { status: 401 });
    }

    const body = await req.json().catch(() => null);
    const pairId =
      body && typeof body === "object" ? (body as Record<string, unknown>).pairId : null;

    if (!isValidUuid(pairId)) {
      return NextResponse.json(
        { success: false, error: "Valid pairId is required." },
        { status: 400 }
      );
    }

    const admin = createAdminClient();
    const { data: existing, error: fetchErr } = await admin
      .from("pairs")
      .select("id, user_a_id, user_b_id, status")
      .eq("id", pairId)
      .maybeSingle();

    if (fetchErr) {
      console.error("[cancel-pair] Lookup error:", fetchErr.message);
      return NextResponse.json(
        { success: false, error: "Could not look up pending invite." },
        { status: 500 }
      );
    }

    if (!existing) {
      return NextResponse.json({ success: true, alreadyRemoved: true });
    }

    if (
      existing.user_a_id !== user.id ||
      existing.status !== "pending" ||
      existing.user_b_id !== null
    ) {
      return NextResponse.json(
        { success: false, error: "Only the creator can cancel an unjoined pending invite." },
        { status: 403 }
      );
    }

    const { error: delErr } = await admin
      .from("pairs")
      .delete()
      .eq("id", pairId)
      .eq("user_a_id", user.id)
      .eq("status", "pending")
      .is("user_b_id", null);

    if (delErr) {
      console.error("[cancel-pair] Delete error:", delErr.message);
      return NextResponse.json(
        { success: false, error: "Could not cancel the pending invite right now." },
        { status: 500 }
      );
    }

    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    console.error("[cancel-pair] Unexpected error:", err instanceof Error ? err.message : err);
    return NextResponse.json(
      { success: false, error: "Could not cancel the pending invite right now." },
      { status: 500 }
    );
  }
}
