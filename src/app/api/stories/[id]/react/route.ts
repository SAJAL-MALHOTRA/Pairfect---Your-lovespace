import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isValidUuid } from "@/lib/server/auth";

const ALLOWED_REACTIONS = new Set([
  "helped_me",
  "relate",
  "perspective",
  "going_through",
]);

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: storyId } = await params;
    if (!isValidUuid(storyId)) {
      return NextResponse.json({ error: "Invalid story ID" }, { status: 400 });
    }

    const supabase = await createClient();
    const {
      data: { user },
      error: authErr,
    } = await supabase.auth.getUser();

    if (authErr || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json().catch(() => null);
    const reactionType =
      typeof body?.reactionType === "string" ? body.reactionType.trim() : "";

    if (!ALLOWED_REACTIONS.has(reactionType)) {
      return NextResponse.json(
        { error: "Invalid reaction type" },
        { status: 400 }
      );
    }

    const { data: existing, error: existingErr } = await supabase
      .from("story_reactions")
      .select("id")
      .eq("user_id", user.id)
      .eq("story_id", storyId)
      .eq("reaction_type", reactionType)
      .maybeSingle();

    if (existingErr) throw existingErr;

    if (existing) {
      const { error: delErr } = await supabase
        .from("story_reactions")
        .delete()
        .eq("id", existing.id)
        .eq("user_id", user.id);
      if (delErr) throw delErr;
      return NextResponse.json({ success: true, reacted: false, reactionType });
    }

    const { error: insErr } = await supabase.from("story_reactions").insert({
      user_id: user.id,
      story_id: storyId,
      reaction_type: reactionType,
    });
    if (insErr) throw insErr;

    return NextResponse.json({ success: true, reacted: true, reactionType });
  } catch (err) {
    console.error("POST /api/stories/[id]/react error:", err);
    return NextResponse.json(
      { error: "Failed to update reaction" },
      { status: 500 }
    );
  }
}
