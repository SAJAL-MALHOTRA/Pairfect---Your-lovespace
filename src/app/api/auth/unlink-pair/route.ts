import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { resolveRequestUser, isValidUuid } from "@/lib/server/auth";
import { deletePair } from "@/lib/server/storage-cleanup";

export async function POST(req: Request) {
  try {
    const user = await resolveRequestUser(req);

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { pairId } = await req.json().catch(() => ({}));
    if (!isValidUuid(pairId)) return NextResponse.json({ error: "Select a space to unlink." }, { status: 400 });
    const cleaned = await deletePair(createAdminClient(), pairId, user.id);
    return NextResponse.json({ success: true, cleanupPending: !cleaned });
  } catch (err) {
    console.error("Unlink pair error:", err);
    return NextResponse.json({ error: "Failed to unlink pair" }, { status: 500 });
  }
}
