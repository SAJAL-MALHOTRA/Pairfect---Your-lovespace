import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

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

    const { data: pair, error: pairErr } = await supabase
      .from("pairs")
      .select("id")
      .or(`user_a_id.eq.${user.id},user_b_id.eq.${user.id}`)
      .eq("status", "active")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (pairErr) throw pairErr;

    if (!pair) {
      return NextResponse.json({ memories: [] });
    }

    const { data: memories, error: rpcErr } = await supabase.rpc("get_on_this_day", {
      p_pair_id: pair.id,
    });

    if (rpcErr) {
      // Fallback cleanly if legacy SQL RPC references a retired table (e.g. 42P01 polaroids).
      const today = new Date();
      const mm = String(today.getUTCMonth() + 1).padStart(2, "0");
      const dd = String(today.getUTCDate()).padStart(2, "0");
      const currentYear = today.getUTCFullYear();
      const { data: moments } = await supabase
        .from("shared_moments")
        .select("id, title, description, photo_url, moment_date, created_at")
        .eq("pair_id", pair.id)
        .order("moment_date", { ascending: false })
        .limit(100);

      const matched = (moments || [])
        .filter((m) => {
          const d = String(m.moment_date || m.created_at || "").slice(0, 10);
          const y = Number(d.slice(0, 4));
          return y > 0 && y < currentYear && d.slice(5, 10) === `${mm}-${dd}`;
        })
        .map((m) => ({
          memory_id: m.id,
          memory_type: "moment",
          preview_text: m.title || m.description || "A shared moment",
          image_url: m.photo_url,
          memory_date: m.moment_date || m.created_at,
          years_ago: Math.max(1, currentYear - Number(String(m.moment_date || m.created_at).slice(0, 4))),
        }));

      return NextResponse.json(
        { memories: matched },
        { headers: { "Cache-Control": "private, max-age=3600" } }
      );
    }

    return NextResponse.json(
      { memories: memories || [] },
      { headers: { "Cache-Control": "private, max-age=3600" } }
    );
  } catch (err) {
    console.error("GET on-this-day error:", err);
    return NextResponse.json({ error: "Failed to load memories" }, { status: 500 });
  }
}
