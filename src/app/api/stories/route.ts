import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isValidUuid } from "@/lib/server/auth";

export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authErr,
    } = await supabase.auth.getUser();

    if (authErr || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { data: pair } = await supabase
      .from("pairs")
      .select("id, user_a_id, user_b_id")
      .or(`user_a_id.eq.${user.id},user_b_id.eq.${user.id}`)
      .eq("status", "active")
      .maybeSingle();

    let chapters: unknown[] = [];
    if (pair) {
      const { data: dbChapters, error: chaptersErr } = await supabase
        .from("story_chapters")
        .select("*")
        .eq("couple_id", pair.id)
        .order("chapter_date", { ascending: false });

      if (!chaptersErr && dbChapters) {
        chapters = dbChapters;
      } else {
        const { data: legacyStories } = await supabase
          .from("love_stories")
          .select("*")
          .eq("pair_id", pair.id)
          .order("created_at", { ascending: false });

        chapters = (legacyStories || []).map((s: Record<string, unknown>) => ({
          id: s.id,
          couple_id: s.pair_id,
          author_user_id: s.author_id,
          author_voice: s.author_id === user.id ? "me" : "partner",
          title: s.title,
          body: s.problem_statement || s.content,
          mood_tag: "milestone",
          what_helped: s.what_we_tried,
          photos: [],
          chapter_date:
            typeof s.created_at === "string"
              ? s.created_at.split("T")[0]
              : new Date().toISOString().split("T")[0],
          is_shared_to_explore: s.visibility === "community",
          explore_status: s.visibility === "community" ? "live" : null,
          created_at: s.created_at,
          updated_at: s.created_at,
        }));
      }
    }

    let savedStories: unknown[] = [];
    let savedIds: string[] = [];

    const { data: saves, error: savesErr } = await supabase
      .from("story_saves")
      .select("explore_story_id, explore_stories (*)")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });

    if (!savesErr && saves) {
      savedIds = saves.map((s: { explore_story_id: string }) => s.explore_story_id);
      savedStories = saves
        .map((s: { explore_stories: unknown }) => s.explore_stories)
        .filter(Boolean);
    } else {
      const { data: legacySaved } = await supabase
        .from("story_saved")
        .select("story_id, love_stories (*)")
        .eq("user_id", user.id);

      if (legacySaved) {
        savedIds = legacySaved.map((s: { story_id: string }) => s.story_id);
        savedStories = legacySaved
          .map((s: { love_stories: unknown }) => s.love_stories)
          .filter(Boolean);
      }
    }

    let helpfulIds: string[] = [];
    const { data: helpfulData } = await supabase
      .from("story_helpful")
      .select("explore_story_id")
      .eq("user_id", user.id);

    if (helpfulData) {
      helpfulIds = helpfulData.map((h: { explore_story_id: string }) => h.explore_story_id);
    }

    return NextResponse.json({
      chapters,
      savedStories,
      savedIds,
      helpfulIds,
    });
  } catch (err) {
    console.error("GET /api/stories error:", err);
    return NextResponse.json({ error: "Failed to fetch stories" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authErr,
    } = await supabase.auth.getUser();

    if (authErr || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
    }

    const {
      id,
      title,
      body: chapterBody,
      chapterDate,
      moodTag,
      authorVoice,
      whatHelped,
      photos,
      isSharedToExplore,
      exploreSituationTags,
      exploreBodyAnonymized,
      exploreWhatHelpedAnonymized,
      relationshipDuration,
    } = body as Record<string, unknown>;

    const cleanTitle = typeof title === "string" ? title.trim() : "";
    const cleanBody = typeof chapterBody === "string" ? chapterBody.trim() : "";
    const cleanWhatHelped = typeof whatHelped === "string" ? whatHelped.trim() : "";

    if (!cleanTitle || cleanTitle.length > 200 || !cleanBody || cleanBody.length > 10_000) {
      return NextResponse.json(
        { error: "Title (1–200 chars) and chapter body (1–10,000 chars) are required." },
        { status: 400 }
      );
    }

    if (id !== undefined && id !== null && !isValidUuid(id)) {
      return NextResponse.json({ error: "Invalid chapter ID." }, { status: 400 });
    }

    const safePhotos = Array.isArray(photos)
      ? photos
          .filter((p): p is string => typeof p === "string" && p.length <= 2048)
          .slice(0, 10)
      : [];

    const { data: pair } = await supabase
      .from("pairs")
      .select("id, user_a_id, user_b_id")
      .or(`user_a_id.eq.${user.id},user_b_id.eq.${user.id}`)
      .eq("status", "active")
      .maybeSingle();

    if (!pair) {
      return NextResponse.json({ error: "No active couple pairing found." }, { status: 400 });
    }

    const validVoice =
      typeof authorVoice === "string" && ["me", "partner", "joint"].includes(authorVoice)
        ? authorVoice
        : "me";
    const validMood =
      typeof moodTag === "string" &&
      ["milestone", "fight", "funny", "turning_point", "habit", "intimacy"].includes(moodTag)
        ? moodTag
        : "milestone";
    const safeDate =
      typeof chapterDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(chapterDate)
        ? chapterDate
        : new Date().toISOString().split("T")[0];

    let chapter = null;
    const chapterPayload = {
      couple_id: pair.id,
      author_user_id: user.id,
      author_voice: validVoice,
      title: cleanTitle,
      body: cleanBody,
      mood_tag: validMood,
      what_helped: cleanWhatHelped ? cleanWhatHelped.slice(0, 2000) : null,
      photos: safePhotos,
      chapter_date: safeDate,
      is_shared_to_explore: Boolean(isSharedToExplore),
      explore_status: isSharedToExplore ? "pending_review" : null,
      updated_at: new Date().toISOString(),
    };

    if (isValidUuid(id)) {
      const { data: updated, error: updateErr } = await supabase
        .from("story_chapters")
        .update(chapterPayload)
        .eq("id", id)
        .eq("couple_id", pair.id)
        .select()
        .single();

      if (updateErr) throw updateErr;
      chapter = updated;
    } else {
      const { data: created, error: createErr } = await supabase
        .from("story_chapters")
        .insert({
          ...chapterPayload,
          created_at: new Date().toISOString(),
        })
        .select()
        .single();

      if (createErr) throw createErr;
      chapter = created;
    }

    // Deduplicate Explore submission on source_chapter_id so editing a chapter doesn't create duplicates
    let exploreStory = null;
    if (isSharedToExplore && chapter) {
      const anonymizedText = (
        typeof exploreBodyAnonymized === "string" && exploreBodyAnonymized.trim()
          ? exploreBodyAnonymized.trim()
          : cleanBody
      ).slice(0, 10_000);
      const anonymizedTakeaway = (
        typeof exploreWhatHelpedAnonymized === "string" && exploreWhatHelpedAnonymized.trim()
          ? exploreWhatHelpedAnonymized.trim()
          : cleanWhatHelped
      ).slice(0, 2000);
      const tags =
        Array.isArray(exploreSituationTags) && exploreSituationTags.length > 0
          ? exploreSituationTags
              .filter((t): t is string => typeof t === "string" && t.trim().length > 0)
              .slice(0, 8)
          : ["communication"];
      const safeDuration =
        typeof relationshipDuration === "string" && relationshipDuration.trim()
          ? relationshipDuration.trim().slice(0, 60)
          : "Couple";

      const { data: existingExplore } = await supabase
        .from("explore_stories")
        .select("id")
        .eq("source_chapter_id", chapter.id)
        .eq("author_user_id", user.id)
        .maybeSingle();

      if (existingExplore) {
        const { data: expUpdated } = await supabase
          .from("explore_stories")
          .update({
            title: cleanTitle,
            situation_tags: tags,
            body_anonymized: anonymizedText,
            what_helped_anonymized: anonymizedTakeaway || null,
            relationship_duration: safeDuration,
            status: "pending_review",
            updated_at: new Date().toISOString(),
          })
          .eq("id", existingExplore.id)
          .select()
          .maybeSingle();
        exploreStory = expUpdated;
      } else {
        const { data: expCreated } = await supabase
          .from("explore_stories")
          .insert({
            source_chapter_id: chapter.id,
            author_user_id: user.id,
            title: cleanTitle,
            situation_tags: tags,
            body_anonymized: anonymizedText,
            what_helped_anonymized: anonymizedTakeaway || null,
            relationship_duration: safeDuration,
            status: "pending_review",
            helpful_count_private: 0,
          })
          .select()
          .maybeSingle();
        exploreStory = expCreated;
      }
    }

    return NextResponse.json({
      success: true,
      chapter,
      exploreStory,
    });
  } catch (err) {
    console.error("POST /api/stories error:", err);
    return NextResponse.json({ error: "Failed to save chapter." }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authErr,
    } = await supabase.auth.getUser();

    if (authErr || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const chapterId = searchParams.get("id");

    if (!isValidUuid(chapterId)) {
      return NextResponse.json({ error: "Valid chapter ID is required" }, { status: 400 });
    }

    const { error: delErr } = await supabase
      .from("story_chapters")
      .delete()
      .eq("id", chapterId);

    if (delErr) throw delErr;

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("DELETE /api/stories error:", err);
    return NextResponse.json({ error: "Failed to delete chapter" }, { status: 500 });
  }
}
