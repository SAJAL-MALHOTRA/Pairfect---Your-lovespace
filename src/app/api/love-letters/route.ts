import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { encrypt, decrypt } from "@/lib/encryption";
import { normalizeLetterBlocks } from "@/lib/love-letter/content";
import { hasPlusAccess } from "@/lib/entitlements";

export const dynamic = "force-dynamic";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_BYTES = 512 * 1024;
class RequestError extends Error {
  constructor(message: string, readonly status: number) { super(message); }
}
const json = (data: unknown, status = 200) => NextResponse.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
function failure(error: unknown) {
  if (error instanceof RequestError) return json({ error: error.message }, error.status);
  console.error("Love letter operation failed", error);
  return json({ error: "Could not complete this letter request. Please try again." }, 500);
}
async function readBody(request: Request): Promise<Record<string, unknown>> {
  const reader = request.body?.getReader();
  if (!reader) throw new RequestError("A request body is required.", 400);
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_BYTES) { await reader.cancel(); throw new RequestError("This letter is too large.", 413); }
      chunks.push(value);
    }
    const body = JSON.parse(await new Blob(chunks as BlobPart[]).text());
    if (!body || typeof body !== "object" || Array.isArray(body)) throw new Error("Invalid body");
    return body;
  } catch (error) {
    if (error instanceof RequestError) throw error;
    throw new RequestError("Invalid request body.", 400);
  }
}
async function access(requestedPairId: unknown) {
  const db = await createClient();
  const { data: { user }, error: authError } = await db.auth.getUser();
  if (authError || !user) throw new RequestError("Sign in to use Love Letters.", 401);
  if (typeof requestedPairId !== "string" || !UUID.test(requestedPairId)) throw new RequestError("Invalid pair ID.", 400);
  const { data: pair, error } = await db.from("pairs").select("*").eq("id", requestedPairId).eq("status", "active")
    .or(`user_a_id.eq.${user.id},user_b_id.eq.${user.id}`).maybeSingle();
  if (error) throw error;
  if (!pair) throw new RequestError("This shared space is unavailable.", 403);
  return { db, user, pair };
}
function readableLetter(letter: Record<string, unknown>) {
  if (typeof letter.content === "string" && letter.content.startsWith("enc:v1:")) return letter;
  try {
    let content = letter.content;
    if (typeof content === "string") {
      const text = decrypt(content, { strict: true });
      try { content = JSON.parse(text); } catch { content = [{ type: "text", value: text }]; }
    }
    return { ...letter, content: normalizeLetterBlocks(content) };
  } catch {
    return { ...letter, content: null, content_error: "This letter could not be read. Please try again or contact support." };
  }
}
export async function GET(request: Request) {
  try {
    const params = new URL(request.url).searchParams;
    const { db, user, pair } = await access(params.get("pairId"));
    const now = new Date().toISOString();
    // Filter here as well as in RLS, so scheduled text is withheld during a rolling deployment.
    const { data: letters, error } = await db.from("love_letters").select("*").eq("pair_id", pair.id)
      .or(`sender_id.eq.${user.id},unseal_at.is.null,unseal_at.lte.${now}`).order("sent_at", { ascending: false });
    if (error) throw error;
    const { data: scheduled, error: scheduleError } = await createAdminClient().from("love_letters")
      .select("id,pair_id,sender_id,recipient_name,sender_name,envelope_style,sent_at,is_opened,opened_at,unseal_at")
      .eq("pair_id", pair.id).neq("sender_id", user.id).gt("unseal_at", now);
    if (scheduleError) throw scheduleError;
    const available = (letters || []).map((letter: Record<string, unknown>) => ({
      ...readableLetter(letter),
      sent_at: letter.sent_at,
      scheduled: typeof letter.unseal_at === "string" && Date.parse(letter.unseal_at) > Date.parse(now),
    }));
    const result = [...available, ...(scheduled || []).map(letter => ({ ...letter, content: null, locked: true }))];
    result.sort((a, b) => String(b.sent_at).localeCompare(String(a.sent_at)));
    return json(result);
  } catch (error) { return failure(error); }
}
export async function POST(request: Request) {
  try {
    const body = await readBody(request);
    const { db, user, pair } = await access(body.pairId);
    if (body.expectedSenderId !== undefined && body.expectedSenderId !== user.id) throw new RequestError("Your account changed. Reopen this letter before sending.", 409);
    const id = body.requestId === undefined ? randomUUID() : body.requestId;
    if (typeof id !== "string" || !UUID.test(id) || typeof body.recipientName !== "string" || !body.recipientName.trim() || body.recipientName.length > 100 ||
        typeof body.senderName !== "string" || body.senderName.length > 100 || !["classic", "velvet", "midnight", "kraft"].includes(String(body.envelopeStyle))) {
      throw new RequestError("Check the letter names and envelope style.", 400);
    }
    const { data: existing, error: retryError } = await db.from("love_letters").select("*").eq("id", id).eq("pair_id", pair.id).eq("sender_id", user.id).maybeSingle();
    if (retryError) throw retryError;
    if (existing) return json({ success: true, letter: existing });
    let unsealAt: string | null = null;
    if (body.unseal_at != null) {
      if (typeof body.unseal_at !== "string" || !Number.isFinite(Date.parse(body.unseal_at)) || Date.parse(body.unseal_at) <= Date.now()) throw new RequestError("Choose a future opening date.", 400);
      if (!hasPlusAccess(pair)) throw new RequestError("Scheduled letters require an active Plus pass.", 403);
      unsealAt = new Date(body.unseal_at).toISOString();
    }
    let content: string;
    if (typeof body.content === "string" && /^enc:v1:[A-Za-z0-9+/]+={0,2}$/.test(body.content)) {
      const bytes = Buffer.from(body.content.slice(7), "base64");
      if (bytes.length < 29) throw new RequestError("Invalid encrypted letter.", 400);
      content = body.content;
    } else {
      let blocks;
      try {
        blocks = normalizeLetterBlocks(body.content);
        if (!blocks.length) throw new Error("Write something before sending.");
      } catch { throw new RequestError("Write a valid letter before sending.", 400); }
      content = encrypt(JSON.stringify(blocks));
    }
    const record = { id, pair_id: pair.id, sender_id: user.id, recipient_name: body.recipientName.trim(), sender_name: body.senderName.trim() || "Your partner",
      content, envelope_style: body.envelopeStyle, unseal_at: unsealAt, is_opened: false, opened_at: null };
    const { data, error } = await db.from("love_letters").insert(record).select().single();
    if (error || !data) {
      const { data: recovered, error: recoveryError } = await db.from("love_letters").select("*").eq("id", id).eq("pair_id", pair.id).eq("sender_id", user.id).maybeSingle();
      if (!recoveryError && recovered) return json({ success: true, letter: recovered });
      throw error || new Error("Letter was not saved");
    }
    return json({ success: true, letter: data });
  } catch (error) { return failure(error); }
}
export async function PATCH(request: Request) {
  try {
    const body = await readBody(request);
    const { db, user, pair } = await access(body.pairId);
    if (typeof body.id !== "string" || !UUID.test(body.id)) throw new RequestError("Invalid letter ID.", 400);
    const { data: letter, error: readError } = await db.from("love_letters").select("*").eq("id", body.id).eq("pair_id", pair.id).maybeSingle();
    if (readError) throw readError;
    if (!letter) throw new RequestError("Letter is unavailable or still sealed for a future date.", 404);
    if (letter.sender_id === user.id) throw new RequestError("Only the recipient can mark this letter as opened.", 403);
    if (letter.unseal_at && Date.parse(letter.unseal_at) > Date.now()) throw new RequestError("This letter is still sealed for a future date.", 403);
    const { data, error } = await db.from("love_letters").update({ is_opened: true, opened_at: letter.opened_at || new Date().toISOString() })
      .eq("id", letter.id).eq("pair_id", pair.id).neq("sender_id", user.id).select("id,is_opened,opened_at").single();
    if (error || !data) throw error || new Error("Could not save opening receipt");
    return json({ success: true, letter: data });
  } catch (error) { return failure(error); }
}
