import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isValidUuid } from "@/lib/server/auth";
import { createRateLimiter } from "@/lib/server/rate-limit";

const reportLimiter = createRateLimiter({ windowMs: 10 * 60_000, maxRequests: 10 });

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

    if (reportLimiter.isLimited(user.id)) {
      return NextResponse.json(
        { error: "Too many reports submitted. Please wait before reporting again." },
        { status: 429 }
      );
    }

    const body = await request.json().catch(() => null);
    const reason = typeof body?.reason === "string" ? body.reason.trim() : "";
    const details = typeof body?.details === "string" ? body.details.trim() : "";

    if (!reason || reason.length > 200) {
      return NextResponse.json(
        { error: "A valid report reason (up to 200 characters) is required." },
        { status: 400 }
      );
    }

    if (details.length > 1000) {
      return NextResponse.json(
        { error: "Report details must be 1000 characters or fewer." },
        { status: 400 }
      );
    }

    const { data: liveStory } = await supabase
      .from("explore_stories")
      .select("id")
      .eq("id", storyId)
      .eq("status", "live")
      .maybeSingle();

    if (!liveStory) {
      return NextResponse.json({ error: "Story not found" }, { status: 404 });
    }

    const { error: insertErr } = await supabase.from("story_reports").insert({
      explore_story_id: storyId,
      reporter_user_id: user.id,
      reason,
      details: details || null,
      status: "pending",
    });

    if (insertErr) throw insertErr;

    return NextResponse.json({
      success: true,
      message: "Thank you. This story has been flagged and submitted to moderation for review.",
    });
  } catch (err) {
    console.error("POST /api/stories/[id]/report error:", err);
    return NextResponse.json(
      { error: "Failed to submit report." },
      { status: 500 }
    );
  }
}
