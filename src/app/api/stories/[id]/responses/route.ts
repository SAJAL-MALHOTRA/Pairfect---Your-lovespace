import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isValidUuid } from "@/lib/server/auth";
import { createRateLimiter } from "@/lib/server/rate-limit";

const responseLimiter = createRateLimiter({ windowMs: 60_000, maxRequests: 10 });

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: storyId } = await params;
    if (!isValidUuid(storyId)) {
      return NextResponse.json({ error: "Invalid story ID" }, { status: 400 });
    }

    const supabase = await createClient();

    const { data: story } = await supabase
      .from("love_stories")
      .select("id")
      .eq("id", storyId)
      .maybeSingle();

    if (!story) {
      return NextResponse.json({ error: "Story not found or unauthorized" }, { status: 404 });
    }

    const { data: responses, error } = await supabase
      .from("story_responses")
      .select("id, story_id, author_display, content, shared_experience, created_at")
      .eq("story_id", storyId)
      .order("created_at", { ascending: true });

    if (error) throw error;

    return NextResponse.json({ responses: responses || [] });
  } catch (err) {
    console.error("GET /api/stories/[id]/responses error:", err);
    return NextResponse.json(
      { error: "Failed to load responses" },
      { status: 500 }
    );
  }
}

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

    if (responseLimiter.isLimited(user.id)) {
      return NextResponse.json(
        { error: "Too many responses posted. Please pause a moment." },
        { status: 429 }
      );
    }

    const body = await request.json().catch(() => null);
    const content = typeof body?.content === "string" ? body.content.trim() : "";
    const sharedExperience =
      typeof body?.sharedExperience === "string" ? body.sharedExperience.trim() : "";
    const isAnonymous = Boolean(body?.isAnonymous);

    if (!content || content.length > 2000) {
      return NextResponse.json(
        { error: "Response content (1–2000 characters) is required" },
        { status: 400 }
      );
    }

    if (sharedExperience.length > 500) {
      return NextResponse.json(
        { error: "Shared experience must be 500 characters or fewer" },
        { status: 400 }
      );
    }

    const { data: story } = await supabase
      .from("love_stories")
      .select("id")
      .eq("id", storyId)
      .maybeSingle();

    if (!story) {
      return NextResponse.json({ error: "Story not found or unauthorized" }, { status: 404 });
    }

    const authorDisplay = isAnonymous
      ? "Anonymous Reader"
      : user.user_metadata?.display_name || "Pairfect Reader";

    const { data: response, error: insertErr } = await supabase
      .from("story_responses")
      .insert({
        story_id: storyId,
        author_id: user.id,
        author_display: authorDisplay,
        content,
        shared_experience: sharedExperience || null,
      })
      .select("id, story_id, author_display, content, shared_experience, created_at")
      .single();

    if (insertErr) throw insertErr;

    return NextResponse.json({ success: true, response });
  } catch (err) {
    console.error("POST /api/stories/[id]/responses error:", err);
    return NextResponse.json(
      { error: "Failed to post response" },
      { status: 500 }
    );
  }
}
