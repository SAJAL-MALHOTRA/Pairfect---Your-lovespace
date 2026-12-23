import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { startPairTrial } from "@/lib/trials";
import { resolveRequestUser } from "@/lib/server/auth";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    const user = await resolveRequestUser(req);

    if (!user) {
      return NextResponse.json(
        { error: "Unauthorized. Please sign in first." },
        { status: 401 }
      );
    }

    const admin = createAdminClient();

    const { data: pair, error: pairErr } = await admin
      .from("pairs")
      .select("id, user_a_id, user_b_id, status")
      .or(`user_a_id.eq.${user.id},user_b_id.eq.${user.id}`)
      .eq("status", "active")
      .maybeSingle();

    if (pairErr || !pair) {
      return NextResponse.json(
        {
          error:
            "You must connect with your partner in a room before starting your 7-day free trial.",
        },
        { status: 400 }
      );
    }

    // Pass both distinct partner IDs (user_a_id AND user_b_id) for anti-abuse tracking
    const result = await startPairTrial(pair.id, pair.user_a_id, pair.user_b_id);

    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    return NextResponse.json({
      success: true,
      message: "7-day Pairfect Plus trial activated for both partners!",
      trialEndsAt: result.trialEndsAt,
    });
  } catch (err) {
    console.error("[api/trials/start] Error:", err);
    return NextResponse.json({ error: "Failed to start trial." }, { status: 500 });
  }
}
