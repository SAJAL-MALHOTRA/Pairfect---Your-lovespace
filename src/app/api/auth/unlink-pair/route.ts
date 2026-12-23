import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { resolveRequestUser } from "@/lib/server/auth";
import { purgePairStorage } from "@/lib/server/storage-cleanup";

export async function POST(req: Request) {
  try {
    const user = await resolveRequestUser(req);

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const dbClient = createAdminClient();

    const { data: pairsList, error: pairErr } = await dbClient
      .from("pairs")
      .select("id,user_a_id,user_b_id")
      .or(`user_a_id.eq.${user.id},user_b_id.eq.${user.id}`)
      .in("status", ["pending", "active"]);

    if (pairErr) throw pairErr;

    if (!pairsList || pairsList.length === 0) {
      return NextResponse.json({ success: true });
    }

    for (const p of pairsList) {
      await purgePairStorage(dbClient, p.id);
      const { error: deleteErr } = await dbClient.from("pairs").delete().eq("id", p.id);
      if (deleteErr) throw deleteErr;
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("Unlink pair error:", err);
    return NextResponse.json({ error: "Failed to unlink pair" }, { status: 500 });
  }
}
