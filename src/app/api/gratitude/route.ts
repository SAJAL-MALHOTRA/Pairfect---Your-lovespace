import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { encrypt, decrypt } from "@/lib/encryption";
import { isGratitudePaperTint } from "@/lib/gratitude-paper";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function json(data: unknown, status = 200) {
  return NextResponse.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
}

async function access(pairId: unknown) {
  const db = await createClient();
  const { data: { user }, error: authError } = await db.auth.getUser();
  if (authError || !user) return { response: json({ error: "Sign in to use the Gratitude Jar." }, 401) };
  if (typeof pairId !== "string" || !UUID.test(pairId)) {
    return { response: json({ error: "Invalid pair ID." }, 400) };
  }
  const { data: pair, error } = await db.from("pairs")
    .select("id,user_a_id,user_b_id")
    .eq("id", pairId)
    .eq("status", "active")
    .or(`user_a_id.eq.${user.id},user_b_id.eq.${user.id}`)
    .maybeSingle();
  if (error) throw error;
  if (!pair) return { response: json({ error: "This shared jar is unavailable." }, 403) };
  return { db, user, pair };
}

export async function GET(request: Request) {
  try {
    const session = await access(new URL(request.url).searchParams.get("pairId"));
    if (session.response) return session.response;
    const { db, pair } = session;
    const offset = Number(new URL(request.url).searchParams.get("offset") ?? 0);
    if (!Number.isSafeInteger(offset) || offset < 0 || offset > 100000) return json({ error: "Invalid page." }, 400);
    const { data: notes, error } = await db.from("gratitude_entries")
      .select("*")
      .eq("pair_id", pair.id)
      .order("created_at", { ascending: false }).order("id").range(offset, offset + 99);
    if (error) throw error;
    return json((notes ?? []).map((note: { content: string }) => {
      try {
        return { ...note, content: decrypt(note.content, { strict: true }) };
      } catch {
        return { ...note, content: null, unavailable: true };
      }
    }));
  } catch (error) {
    console.error("Could not load gratitude notes", error);
    return json({ error: "Could not load your notes. Try again." }, 500);
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    const session = await access(body?.pairId);
    if (session.response) return session.response;
    const { db, pair, user } = session;
    const content = typeof body.content === "string" ? body.content.trim() : "";
    if (!content) return json({ error: "Write something before dropping your note." }, 400);

    if (content.length > 2000) return json({ error: "Keep your note under 2,001 characters." }, 400);
    const id = body.requestId ?? crypto.randomUUID();
    if (typeof id !== "string" || !UUID.test(id)) return json({ error: "Invalid note ID." }, 400);
    const paperTint = body.paperTint;
    if (paperTint !== undefined && !isGratitudePaperTint(paperTint)) {
      return json({ error: "Choose a valid paper color." }, 400);
    }
    const { data: note, error } = await db.from("gratitude_entries")
      .insert({
        id,
        pair_id: pair.id,
        user_id: user.id,
        content: encrypt(content, { force: true }),
        ...(paperTint === undefined ? {} : { paper_tint: paperTint }),
      })
      .select()
      .single();
    if (error || !note) {
      const saved = await db.from("gratitude_entries").select("*").eq("id", id)
        .eq("user_id", user.id).eq("pair_id", pair.id).maybeSingle();
      if (saved.error || !saved.data) throw error || saved.error;
      if (decrypt(saved.data.content, { strict: true }) !== content || saved.data.paper_tint !== paperTint && paperTint !== undefined) {
        return json({ error: "This note ID was already used." }, 409);
      }
      return json({ success: true, note: { ...saved.data, content } });
    }

    const partnerId = pair.user_a_id === user.id ? pair.user_b_id : pair.user_a_id;
    const notifyPartner = async () => {
      if (!partnerId) return;
      const { data: profile } = await db.from("users").select("display_name").eq("id", user.id).maybeSingle();
      await db.from("notifications").insert({
        pair_id: pair.id,
        recipient_id: partnerId,
        sender_id: user.id,
        type: "gratitude_note",
        title: `${profile?.display_name || "Your partner"} dropped a note in your jar`,
        body: "Open your Gratitude Jar to read it.",
      });
    };
    await Promise.allSettled([
      notifyPartner(),
      Promise.resolve().then(() => db.rpc("record_pair_activity", { p_pair_id: pair.id })),
    ]);

    return json({ success: true, note: { ...note, content } });
  } catch (error) {
    console.error("Could not save gratitude note", error);
    return json({ error: "Could not save your note. Try again." }, 500);
  }
}
