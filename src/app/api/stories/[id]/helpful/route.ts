import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isValidUuid } from "@/lib/server/auth";

export async function POST(
  _request: Request,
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

    const { data: existing, error: existingErr } = await supabase
      .from("story_helpful")
      .select("id")
      .eq("user_id", user.id)
      .eq("explore_story_id", storyId)
      .maybeSingle();

    if (existingErr) throw existingErr;

    if (existing) {
      const { error: delErr } = await supabase
        .from("story_helpful")
        .delete()
        .eq("id", existing.id)
        .eq("user_id", user.id);
      if (delErr) throw delErr;
      return NextResponse.json({ success: true, isHelpful: false, storyId });
    }

    // Verify story is live before allowing helpful mark
    const { data: liveStory } = await supabase
      .from("explore_stories")
      .select("id")
      .eq("id", storyId)
      .eq("status", "live")
      .maybeSingle();

    if (!liveStory) {
      return NextResponse.json({ error: "Story not found" }, { status: 404 });
    }

    const { error: insErr } = await supabase.from("story_helpful").insert({
      user_id: user.id,
      explore_story_id: storyId,
    });
    if (insErr) throw insErr;

    return NextResponse.json({ success: true, isHelpful: true, storyId });
  } catch (err) {
    console.error("POST /api/stories/[id]/helpful error:", err);
    return NextResponse.json(
      { error: "Failed to update helpful mark" },
      { status: 500 }
    );
  }
}
