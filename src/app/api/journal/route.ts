import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isValidUuid } from "@/lib/server/auth";

export async function GET(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authErr,
    } = await supabase.auth.getUser();

    if (authErr || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { data: pairData } = await supabase
      .from("pairs")
      .select("id, user_a_id, user_b_id")
      .or(`user_a_id.eq.${user.id},user_b_id.eq.${user.id}`)
      .eq("status", "active")
      .maybeSingle();

    if (!pairData) {
      return NextResponse.json({ error: "No active pair found" }, { status: 400 });
    }

    const pairId = pairData.id;
    const partnerId = pairData.user_a_id === user.id ? pairData.user_b_id : pairData.user_a_id;

    const url = new URL(request.url);
    const isHistory = url.searchParams.get("history") === "true";

    if (isHistory) {
      const { data: allEntries, error: historyErr } = await supabase
        .from("journal_entries")
        .select("*")
        .eq("pair_id", pairId)
        .order("prompt_date", { ascending: false });

      if (historyErr) throw historyErr;

      const entriesList = (allEntries || []) as Array<{
        prompt_id: string | null;
        prompt_date: string;
        user_id: string;
        [k: string]: unknown;
      }>;

      const promptIds = Array.from(
        new Set(entriesList.map((e) => e.prompt_id).filter((id): id is string => Boolean(id)))
      );
      const promptsMap: Record<string, unknown> = {};
      if (promptIds.length > 0) {
        const { data: promptsData } = await supabase
          .from("journal_prompts")
          .select("*")
          .in("id", promptIds);
        ((promptsData || []) as Array<{ id: string }>).forEach((p) => {
          promptsMap[p.id] = p;
        });
      }

      const grouped: Record<
        string,
        { date: string; prompt: unknown; userEntry: unknown; partnerEntry: unknown }
      > = {};
      entriesList.forEach((entry) => {
        const dateKey = entry.prompt_date;
        if (!grouped[dateKey]) {
          grouped[dateKey] = {
            date: dateKey,
            prompt: entry.prompt_id ? promptsMap[entry.prompt_id] || null : null,
            userEntry: null,
            partnerEntry: null,
          };
        }
        if (entry.user_id === user.id) {
          grouped[dateKey].userEntry = entry;
        } else if (entry.user_id === partnerId) {
          grouped[dateKey].partnerEntry = entry;
        }
      });

      const historyList = Object.values(grouped).map((day) => {
        const isBothWritten = Boolean(day.userEntry && day.partnerEntry);
        return {
          date: day.date,
          prompt: day.prompt,
          userEntry: day.userEntry,
          partnerEntry: isBothWritten ? day.partnerEntry : null,
          locked: !isBothWritten,
        };
      });

      return NextResponse.json(
        { history: historyList },
        { headers: { "Cache-Control": "private, no-store" } }
      );
    }

    const now = new Date();
    const startOfYearUtc = Date.UTC(now.getUTCFullYear(), 0, 0);
    const diff = now.getTime() - startOfYearUtc;
    const dayOfYear = Math.floor(diff / 86_400_000);

    const { count, error: countErr } = await supabase
      .from("journal_prompts")
      .select("*", { count: "exact", head: true });

    if (countErr) throw countErr;
    const totalPrompts = count || 1;
    const promptIndex = dayOfYear % totalPrompts;

    const { data: prompts, error: promptErr } = await supabase
      .from("journal_prompts")
      .select("*")
      .order("created_at", { ascending: true })
      .order("id", { ascending: true })
      .range(promptIndex, promptIndex)
      .limit(1);

    if (promptErr) throw promptErr;
    const prompt = prompts?.[0];

    const todayStr = now.toISOString().split("T")[0];
    const { data: entries, error: entriesErr } = await supabase
      .from("journal_entries")
      .select("*")
      .eq("pair_id", pairId)
      .eq("prompt_date", todayStr);

    if (entriesErr) throw entriesErr;

    const todayList = (entries || []) as Array<{ user_id: string; [k: string]: unknown }>;
    const userEntry = todayList.find((e) => e.user_id === user.id);
    const partnerEntry = todayList.find((e) => e.user_id === partnerId);

    const responseData: Record<string, unknown> = { prompt };

    if (userEntry && partnerEntry) {
      responseData.entries = {
        user: userEntry,
        partner: partnerEntry,
        locked: false,
      };
    } else if (userEntry && !partnerEntry) {
      responseData.entries = {
        user: userEntry,
        locked: true,
      };
    } else {
      responseData.entries = null;
    }

    return NextResponse.json(responseData, {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (err) {
    console.error("GET journal error:", err);
    return NextResponse.json({ error: "Failed to load journal" }, { status: 500 });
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
    const content = typeof body?.content === "string" ? body.content.trim() : "";
    const promptId = body?.prompt_id;

    if (!content || content.length > 2000) {
      return NextResponse.json(
        { error: "Journal entry must be between 1 and 2,000 characters." },
        { status: 400 }
      );
    }

    if (promptId !== undefined && promptId !== null && !isValidUuid(promptId)) {
      return NextResponse.json({ error: "Invalid prompt ID." }, { status: 400 });
    }

    const { data: pairData } = await supabase
      .from("pairs")
      .select("id")
      .or(`user_a_id.eq.${user.id},user_b_id.eq.${user.id}`)
      .eq("status", "active")
      .maybeSingle();

    if (!pairData) {
      return NextResponse.json({ error: "No active pair found" }, { status: 400 });
    }

    const todayStr = new Date().toISOString().split("T")[0];

    const { data: entry, error: insertErr } = await supabase
      .from("journal_entries")
      .insert({
        pair_id: pairData.id,
        user_id: user.id,
        prompt_id: promptId ?? null,
        prompt_date: todayStr,
        content,
      })
      .select()
      .single();

    if (insertErr) {
      if ((insertErr as { code?: string }).code === "23505") {
        return NextResponse.json(
          { error: "You have already written today's journal entry." },
          { status: 409, headers: { "Cache-Control": "private, no-store" } }
        );
      }
      throw insertErr;
    }

    return NextResponse.json(
      { success: true, entry },
      { headers: { "Cache-Control": "private, no-store" } }
    );
  } catch (err) {
    console.error("POST journal error:", err);
    return NextResponse.json({ error: "Failed to save journal entry" }, { status: 500 });
  }
}
