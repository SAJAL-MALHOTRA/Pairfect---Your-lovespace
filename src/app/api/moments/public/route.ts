import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isValidUuid } from "@/lib/server/auth";

export const dynamic = "force-dynamic";

const DEMO_PUBLIC_MOMENTS = [
  {
    id: "demo-verdict",
    type: "verdict",
    title: "Court of Petty Lovers: Final Verdict",
    description:
      "Verdict: Incurable Mutual Softness. Sentence: The accused is sentenced to prepare iced lattes in bed and deliver exactly 50 forehead kisses before noon.",
    category: "AI Vibe Judge",
    moment_date: new Date(Date.now() - 86400000 * 1).toISOString().split("T")[0],
    created_at: new Date(Date.now() - 86400000 * 1).toISOString(),
    pettyScore: 9,
    author: "AI Presiding Judge",
  },
  {
    id: "demo-riddle",
    type: "sleuth",
    title: "Master Sleuths: Riddle Night Certificate",
    description:
      "Case Closed: The Mystery of the Broken Antique Clock. Perfect deduction score 5/5 with 0 hints requested.",
    category: "Riddle Night",
    moment_date: new Date(Date.now() - 86400000 * 3).toISOString().split("T")[0],
    created_at: new Date(Date.now() - 86400000 * 3).toISOString(),
    author: "Pairfect Detective Bureau",
  },
  {
    id: "demo-gratitude",
    type: "gratitude",
    title: "Gratitude Slip from Partner",
    description:
      '"I love the way your eyes crinkle when you laugh at silly memes. Thank you for staying on call until I fell asleep."',
    category: "The Gratitude Jar",
    moment_date: new Date(Date.now() - 86400000 * 5).toISOString().split("T")[0],
    created_at: new Date(Date.now() - 86400000 * 5).toISOString(),
    author: "Partner",
  },
  {
    id: "demo-sync",
    type: "sync",
    title: "Soulmate Synchronicity: 94% Compatibility",
    description:
      "Both chose: Midnight highway drive with playlists over fancy dinners. In sync across 10 rapid-fire relationship dilemmas.",
    category: "Love Match",
    moment_date: new Date(Date.now() - 86400000 * 8).toISOString().split("T")[0],
    created_at: new Date(Date.now() - 86400000 * 8).toISOString(),
    author: "Love Match Synchronizer",
  },
];

const noStoreHeaders = { "Cache-Control": "private, no-store" };

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const pairId = searchParams.get("pairId") || searchParams.get("share");

    if (!pairId || pairId === "demo") {
      return NextResponse.json({
        pairId: "demo",
        isDemo: true,
        moments: DEMO_PUBLIC_MOMENTS,
        photoStrips: [],
      });
    }

    if (!isValidUuid(pairId)) {
      return NextResponse.json(
        { error: "Invalid pair ID." },
        { status: 400, headers: noStoreHeaders }
      );
    }

    // Private couple moments and photo strips strictly require authenticated pair membership
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Sign in to view this couple's moments." },
        { status: 401, headers: noStoreHeaders }
      );
    }

    const { data: pair, error: pairError } = await supabase
      .from("pairs")
      .select("id")
      .eq("id", pairId)
      .eq("status", "active")
      .or(`user_a_id.eq.${user.id},user_b_id.eq.${user.id}`)
      .maybeSingle();

    if (pairError || !pair) {
      return NextResponse.json(
        { error: "Forbidden: You do not belong to this shared space." },
        { status: 403, headers: noStoreHeaders }
      );
    }

    const [momentsRes, stripsRes] = await Promise.all([
      supabase
        .from("shared_moments")
        .select("*")
        .eq("pair_id", pair.id)
        .order("created_at", { ascending: false }),
      supabase
        .from("photo_strips")
        .select("*, photo_strip_images(*)")
        .eq("pair_id", pair.id)
        .order("created_at", { ascending: false }),
    ]);

    const moments = momentsRes.data || [];
    const photoStrips = stripsRes.data || [];

    if (moments.length === 0 && photoStrips.length === 0) {
      return NextResponse.json(
        {
          pairId: pair.id,
          isDemo: true,
          moments: DEMO_PUBLIC_MOMENTS,
          photoStrips: [],
        },
        { headers: noStoreHeaders }
      );
    }

    return NextResponse.json(
      {
        pairId: pair.id,
        isDemo: false,
        moments,
        photoStrips,
      },
      { headers: noStoreHeaders }
    );
  } catch (err) {
    console.error("GET /api/moments/public error:", err);
    return NextResponse.json(
      { error: "Failed to load moments" },
      { status: 500, headers: noStoreHeaders }
    );
  }
}
