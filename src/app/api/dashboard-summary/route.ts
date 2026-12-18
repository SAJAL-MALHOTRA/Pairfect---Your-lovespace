import { NextResponse } from "next/server";
import { isAuthRetryableFetchError, type SupabaseClient } from "@supabase/supabase-js";
import { waitForSignal } from "@/lib/request-signal";
import { createClient } from "@/lib/supabase/server";

const SUMMARY_TIMEOUT_MS = 7_000;
const MOOD_TIMEOUT_MS = 1_500;
const PAIR_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function json(data: unknown, status = 200) {
  return NextResponse.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
}

export async function GET(request: Request) {
  const expectedPairId = new URL(request.url).searchParams.get("pairId");
  if (expectedPairId !== null && !PAIR_ID.test(expectedPairId)) {
    return json({ error: "Invalid pair ID" }, 400);
  }

  const deadline = AbortSignal.timeout(SUMMARY_TIMEOUT_MS);
  const work = new AbortController();
  const signal = AbortSignal.any([request.signal, deadline, work.signal]);
  try {
    const supabase: SupabaseClient = await createClient(signal);
    const {
      data: { user },
      error: authError,
    } = await waitForSignal(supabase.auth.getUser(), signal);

    if (isAuthRetryableFetchError(authError) || authError?.status === 429 || (authError?.status ?? 0) >= 500) {
      return json({ error: "Could not verify your session" }, 503);
    }
    if (authError || !user) {
      return json({ error: "Unauthorized" }, 401);
    }

    // Check active membership before fetching any shared data for a requested pair.
    const pairQuery = supabase
      .from("pairs")
      .select("id, user_a_id, user_b_id, status")
      .or(`user_a_id.eq.${user.id},user_b_id.eq.${user.id}`)
      .eq("status", "active");
    if (expectedPairId) pairQuery.eq("id", expectedPairId);
    const { data: pair, error: pairError } = await waitForSignal(pairQuery.maybeSingle(), signal);

    if (pairError) {
      console.error("[Dashboard Summary] Active pair lookup failed");
      return json({ error: "Could not read your connection" }, 502);
    }
    if (!pair) {
      if (expectedPairId) return json({ error: "Your connection changed" }, 409);
      return json({
        counts: { letters: 0, moments: 0, gratitude: 0, mixtapes: 0 },
        recentLetters: [],
        recentMoments: [],
        recentGratitude: [],
        latestMixtape: null,
        partnerMood: null,
      });
    }

    const partnerId = pair.user_a_id === user.id ? pair.user_b_id : pair.user_a_id;
    const visibleLetters = `sender_id.eq.${user.id},unseal_at.is.null,unseal_at.lte.${new Date().toISOString()}`;
    const moodSignal = AbortSignal.any([signal, AbortSignal.timeout(MOOD_TIMEOUT_MS)]);
    const partnerMood = partnerId
      ? waitForSignal(
          supabase.from("mood_logs").select("mood").eq("pair_id", pair.id).eq("user_id", partnerId)
            .order("created_at", { ascending: false }).limit(1).abortSignal(moodSignal),
          moodSignal
        ).then(result => result.error ? null : result.data?.[0]?.mood ?? null, () => null)
      : Promise.resolve(null);

    const [
      letCountRes,
      momCountRes,
      gratCountRes,
      mixCountRes,
      recentLetRes,
      recentMomRes,
      recentGratRes,
      latestMixRes,
    ] = await waitForSignal(Promise.all([
      supabase.from("love_letters").select("id", { count: "exact", head: true }).eq("pair_id", pair.id).or(visibleLetters),
      supabase.from("shared_moments").select("id", { count: "exact", head: true }).eq("pair_id", pair.id),
      supabase.from("gratitude_entries").select("id", { count: "exact", head: true }).eq("pair_id", pair.id),
      supabase.from("mixtapes").select("id", { count: "exact", head: true }).eq("pair_id", pair.id),
      supabase
        .from("love_letters")
        .select("id, sender_id, sent_at, content")
        .eq("pair_id", pair.id)
        .or(visibleLetters)
        .order("sent_at", { ascending: false })
        .limit(2),
      supabase
        .from("shared_moments")
        .select("id, title, photo_url, moment_date, created_at")
        .eq("pair_id", pair.id)
        .order("created_at", { ascending: false })
        .limit(2),
      supabase
        .from("gratitude_entries")
        .select("id, user_id, content, created_at")
        .eq("pair_id", pair.id)
        .order("created_at", { ascending: false })
        .limit(2),
      supabase
        .from("mixtapes")
        .select("id, title, cover_theme, created_at")
        .eq("pair_id", pair.id)
        .order("created_at", { ascending: false })
        .limit(1),
    ]), signal);

    const results = [letCountRes, momCountRes, gratCountRes, mixCountRes, recentLetRes, recentMomRes, recentGratRes, latestMixRes];
    if (results.some(result => result.error)) {
      console.error("[Dashboard Summary] Shared activity lookup failed");
      return json({ error: "Could not read shared activity" }, 502);
    }

    const latestPartnerMood = await partnerMood;
    signal.throwIfAborted();
    return json({
      counts: {
        letters: letCountRes.count ?? 0,
        moments: momCountRes.count ?? 0,
        gratitude: gratCountRes.count ?? 0,
        mixtapes: mixCountRes.count ?? 0,
      },
      recentLetters: recentLetRes.data ?? [],
      recentMoments: recentMomRes.data ?? [],
      recentGratitude: recentGratRes.data ?? [],
      latestMixtape: latestMixRes.data?.[0] ?? null,
      partnerMood: latestPartnerMood,
    });
  } catch {
    if (request.signal.aborted) return json({ error: "Request canceled" }, 499);
    if (deadline.aborted) return json({ error: "Shared activity took too long to load" }, 504);
    console.error("[Dashboard Summary] Unexpected request failure");
    return json({ error: "Could not load your dashboard" }, 500);
  } finally {
    work.abort();
  }
}
