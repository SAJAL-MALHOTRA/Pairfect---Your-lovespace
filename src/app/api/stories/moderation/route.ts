import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isModeratorUser, isValidUuid } from "@/lib/server/auth";

export const dynamic = "force-dynamic";

const noStoreHeaders = { "Cache-Control": "private, no-store" };

async function requireModerator() {
  const supabase = await createClient();
  const {
    data: { user },
    error: authErr,
  } = await supabase.auth.getUser();

  if (authErr || !user) {
    return {
      errorResponse: NextResponse.json(
        { error: "Unauthorized" },
        { status: 401, headers: noStoreHeaders }
      ),
    };
  }

  if (!isModeratorUser(user)) {
    return {
      errorResponse: NextResponse.json(
        { error: "Forbidden: Moderator privileges required." },
        { status: 403, headers: noStoreHeaders }
      ),
    };
  }

  return { user, admin: createAdminClient() };
}

export async function GET() {
  try {
    const auth = await requireModerator();
    if ("errorResponse" in auth) return auth.errorResponse;

    const [{ data: pendingStories, error: pendingErr }, { data: reports, error: reportsErr }] =
      await Promise.all([
        auth.admin
          .from("explore_stories")
          .select("*")
          .eq("status", "pending_review")
          .order("created_at", { ascending: false }),
        auth.admin
          .from("story_reports")
          .select("*, explore_stories (*)")
          .eq("status", "pending")
          .order("created_at", { ascending: false }),
      ]);

    if (pendingErr) throw pendingErr;
    if (reportsErr) throw reportsErr;

    return NextResponse.json(
      {
        pendingStories: pendingStories || [],
        reports: reports || [],
      },
      { headers: noStoreHeaders }
    );
  } catch (err) {
    console.error("GET /api/stories/moderation error:", err);
    return NextResponse.json(
      { error: "Failed to fetch moderation queue" },
      { status: 500, headers: noStoreHeaders }
    );
  }
}

export async function POST(request: Request) {
  try {
    const auth = await requireModerator();
    if ("errorResponse" in auth) return auth.errorResponse;

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json(
        { error: "Invalid JSON body" },
        { status: 400, headers: noStoreHeaders }
      );
    }

    const { action, storyId, reportId, status } = body as Record<string, unknown>;

    if (action === "review_story") {
      if (!isValidUuid(storyId) || (status !== "live" && status !== "rejected")) {
        return NextResponse.json(
          { error: "Invalid review parameters" },
          { status: 400, headers: noStoreHeaders }
        );
      }

      const { data: updatedStory, error: storyErr } = await auth.admin
        .from("explore_stories")
        .update({ status, updated_at: new Date().toISOString() })
        .eq("id", storyId)
        .select()
        .single();

      if (storyErr) throw storyErr;

      if (updatedStory?.source_chapter_id) {
        await auth.admin
          .from("story_chapters")
          .update({ explore_status: status })
          .eq("id", updatedStory.source_chapter_id);
      }

      return NextResponse.json(
        { success: true, story: updatedStory },
        { headers: noStoreHeaders }
      );
    }

    if (action === "review_report") {
      if (!isValidUuid(reportId) || (status !== "resolved" && status !== "dismissed")) {
        return NextResponse.json(
          { error: "Invalid report parameters" },
          { status: 400, headers: noStoreHeaders }
        );
      }

      const { data: updatedReport, error: repErr } = await auth.admin
        .from("story_reports")
        .update({ status })
        .eq("id", reportId)
        .select()
        .single();

      if (repErr) throw repErr;

      return NextResponse.json(
        { success: true, report: updatedReport },
        { headers: noStoreHeaders }
      );
    }

    return NextResponse.json(
      { error: "Unknown action" },
      { status: 400, headers: noStoreHeaders }
    );
  } catch (err) {
    console.error("POST /api/stories/moderation error:", err);
    return NextResponse.json(
      { error: "Failed to process moderation action" },
      { status: 500, headers: noStoreHeaders }
    );
  }
}
