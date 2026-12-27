import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { encryptBuffer } from "@/lib/encryption";
import { MIN_FREQUENCY, MAX_FREQUENCY, MOOD_TAG_LABELS, WhisperNote } from "@/lib/whisper/types";
export const dynamic = "force-dynamic";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_AUDIO_BYTES = 3 * 1024 * 1024;
const MAX_BODY_BYTES = Math.ceil(MAX_AUDIO_BYTES * 4 / 3) + 4096;
type Database = Awaited<ReturnType<typeof createClient>>;
class RequestError extends Error {
    constructor(message: string, readonly status: number) { super(message); }
}
function json(data: unknown, status = 200) {
    return NextResponse.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
}
function failure(error: unknown) {
    if (error instanceof RequestError)
        return json({ error: error.message }, error.status);
    console.error("Whisper operation failed", error);
    return json({ error: "Could not complete this whisper request. Please try again." }, 500);
}
async function readBody(request: Request): Promise<Record<string, unknown>> {
    const reader = request.body?.getReader();
    if (!reader)
        throw new RequestError("A request body is required.", 400);
    const chunks: Uint8Array[] = [];
    let size = 0;
    try {
        while (true) {
            const { done, value } = await reader.read();
            if (done)
                break;
            size += value.byteLength;
            if (size > MAX_BODY_BYTES) {
                await reader.cancel();
                throw new RequestError("This recording is too large. Record a shorter whisper.", 413);
            }
            chunks.push(value);
        }
        const data = JSON.parse(await new Blob(chunks as BlobPart[]).text());
        if (!data || typeof data !== "object" || Array.isArray(data))
            throw new Error("Invalid body");
        return data;
    }
    catch (error) {
        if (error instanceof RequestError)
            throw error;
        throw new RequestError("Invalid request body.", 400);
    }
}
async function authenticate() {
    const db = await createClient();
    const { data: { user }, error } = await db.auth.getUser();
    if (error || !user)
        throw new RequestError("Sign in to use Whisper Radio.", 401);
    return { db, user };
}
async function activePair(db: Database, userId: string, requestedId?: unknown) {
    if (requestedId != null && (typeof requestedId !== "string" || !UUID.test(requestedId))) {
        throw new RequestError("Invalid pair ID.", 400);
    }
    let query = db.from("pairs").select("id").eq("status", "active")
        .or(`user_a_id.eq.${userId},user_b_id.eq.${userId}`);
    if (requestedId)
        query = query.eq("id", requestedId);
    const { data, error } = await query.maybeSingle();
    if (error)
        throw error;
    if (!data)
        throw new RequestError("Connect with your partner to use Whisper Radio.", 403);
    return data.id as string;
}
// Accept only this pair's objects in our memories bucket, including legacy signed URLs.
function storagePath(audioUrl: string, pairId: string): string | null {
    let path: string;
    if (audioUrl.startsWith("storage:"))
        path = audioUrl.slice(8);
    else {
        try {
            const url = new URL(audioUrl);
            if (url.origin !== new URL(process.env.NEXT_PUBLIC_SUPABASE_URL!).origin)
                return null;
            const prefix = "/storage/v1/object/sign/memories/";
            if (!url.pathname.startsWith(prefix))
                return null;
            path = decodeURIComponent(url.pathname.slice(prefix.length));
        }
        catch {
            return null;
        }
    }
    const parts = path.split("/");
    if (parts[0] !== pairId || parts[1] !== "whispers" || (parts.length !== 3 && parts.length !== 4))
        return null;
    if (parts.length === 4 && !UUID.test(parts[2]))
        return null;
    // Match only filenames produced by this app. Reject encoded traversal and URL delimiters before the storage SDK sees them.
    return /^[a-z0-9_-]+\.(webm|mp4|ogg)(\.(enc|senc))?$/i.test(parts.at(-1) || "") ? path : null;
}
async function playableNote(note: WhisperNote): Promise<WhisperNote> {
    const path = storagePath(note.audio_url, note.pair_id);
    if (!path)
        return note;
    if (path.endsWith(".senc")) {
        return {
            ...note,
            frequency: Number(note.frequency),
            duration: Number(note.duration),
            audio_url: `/api/whisper/${note.id}/audio`,
        };
    }
    const { data, error } = await createAdminClient().storage.from("memories").createSignedUrl(path, 3600);
    if (error || !data?.signedUrl)
        throw error || new Error("Could not sign whisper audio");
    return { ...note, frequency: Number(note.frequency), duration: Number(note.duration), audio_url: data.signedUrl };
}
export async function GET(request: Request) {
    try {
        const { db, user } = await authenticate();
        const pairId = await activePair(db, user.id, new URL(request.url).searchParams.get("pairId"));
        const { data, error } = await db.from("whispers").select("*").eq("pair_id", pairId).order("created_at", { ascending: false });
        if (error)
            throw error;
        return json(await Promise.all((data || []).map(async (note: WhisperNote) => {
            try {
                return await playableNote(note);
            }
            catch {
                return { ...note, audio_url: "", audio_error: "This recording is temporarily unavailable." };
            }
        })));
    }
    catch (error) {
        return failure(error);
    }
}
export async function POST(request: Request) {
    let uploadedPath: string | null = null;
    try {
        const { db, user } = await authenticate();
        const body = await readBody(request);
        const pairId = await activePair(db, user.id, body.pairId);
        const { frequency, duration, audioData, audioMime, moodTag, title } = body;
        const requestId = body.requestId === undefined ? randomUUID() : body.requestId;
        if (typeof requestId !== "string" || !UUID.test(requestId) || typeof frequency !== "number" ||
            !Number.isFinite(frequency) || frequency < MIN_FREQUENCY || frequency > MAX_FREQUENCY ||
            Math.abs(frequency * 10 - Math.round(frequency * 10)) > 0.00001 ||
            typeof duration !== "number" || !Number.isFinite(duration) || duration <= 0 || duration > 60 ||
            typeof title !== "string" || title.trim().length > 80 || typeof moodTag !== "string" ||
            !Object.hasOwn(MOOD_TAG_LABELS, moodTag)) {
            throw new RequestError("Check the recording details and try again.", 400);
        }
        const isLegacyClientEncrypted = body.encrypted === true;
        const validMime = typeof audioMime === "string" &&
            /^audio\/(webm|mp4|ogg|x-m4a|aac|mpeg)(;\s*codecs="?[a-z0-9., -]+"?)?$/i.test(audioMime.trim());
        const validDataUrl = typeof audioData === "string" && (
            isLegacyClientEncrypted
                ? /^data:application\/octet-stream;base64,[A-Za-z0-9+/]+={0,2}$/.test(audioData)
                : /^data:(?:audio\/(?:webm|mp4|ogg|x-m4a|aac|mpeg)(?:;\s*codecs="?[a-z0-9., -]+"?)?|application\/octet-stream);base64,[A-Za-z0-9+/]+={0,2}$/i.test(audioData)
        );
        if (!validMime || !validDataUrl) {
            throw new RequestError("A valid audio recording is required.", 400);
        }
        const decodedBuffer = Buffer.from(audioData.slice(audioData.indexOf(",") + 1), "base64");
        if (decodedBuffer.length < 200 || decodedBuffer.length > MAX_AUDIO_BYTES) {
            throw new RequestError("Invalid or oversized recording. Please record again.", 400);
        }
        if (isLegacyClientEncrypted && decodedBuffer[0] !== 1) {
            throw new RequestError("Invalid or oversized recording. Please record again.", 400);
        }
        // The recording ID is reused on retry so a lost response cannot create duplicate notes.
        const { data: existing, error: lookupError } = await db.from("whispers").select("*").eq("id", requestId).eq("pair_id", pairId).eq("sender_id", user.id).maybeSingle();
        if (lookupError)
            throw lookupError;
        if (existing)
            return json({ success: true, whisper: await playableNote(existing) });
        const { data: profile, error: profileError } = await db.from("users").select("display_name").eq("id", user.id).single();
        if (profileError)
            throw profileError;
        const extension = audioMime.includes("mp4") ? "mp4" : audioMime.includes("ogg") ? "ogg" : "webm";
        const uploadPayload = isLegacyClientEncrypted ? decodedBuffer : encryptBuffer(decodedBuffer);
        const path = `${pairId}/whispers/${user.id}/${requestId}.${extension}.${isLegacyClientEncrypted ? "enc" : "senc"}`;
        const admin = createAdminClient();
        const { error: uploadError } = await admin.storage.from("memories").upload(path, uploadPayload, { contentType: "application/octet-stream", upsert: false });
        const alreadyUploaded = uploadError && (String(uploadError.statusCode) === "409" || /already exists|duplicate/i.test(uploadError.message));
        if (uploadError && !alreadyUploaded)
            throw new RequestError("Could not upload this recording. Please try sending again.", 503);
        if (!alreadyUploaded)
            uploadedPath = path;
        const stored = {
            id: requestId, pair_id: pairId, sender_id: user.id, sender_name: profile?.display_name || "Partner",
            frequency, title: title.trim() || "Sweet Whisper", audio_url: `storage:${path}`, duration, mood_tag: moodTag,
            listened_at: null, created_at: new Date().toISOString(),
        } as WhisperNote;
        const playable = await playableNote(stored);
        let saved: WhisperNote;
        try {
            const { data, error } = await db.from("whispers").insert(stored).select().single();
            if (error || !data)
                throw error || new Error("Whisper was not saved");
            saved = data;
        }
        catch (insertError) {
            // A transport failure can arrive after PostgreSQL commits. Check the retry ID before rollback.
            const { data: recovered, error: recoveryError } = await db.from("whispers").select("*")
                .eq("id", requestId).eq("pair_id", pairId).eq("sender_id", user.id).maybeSingle();
            if (recovered) {
                uploadedPath = null;
                return json({ success: true, whisper: await playableNote(recovered) });
            }
            const databaseCode = typeof insertError === "object" && insertError !== null && "code" in insertError ? String(insertError.code) : "";
            if (recoveryError || !/^[0-9A-Z]{5}$/.test(databaseCode)) {
                // Keep the object when the commit outcome is uncertain. A retry reuses its stable path.
                uploadedPath = null;
            }
            throw insertError;
        }
        uploadedPath = null;
        return json({ success: true, whisper: { ...saved, audio_url: playable.audio_url } });
    }
    catch (error) {
        if (uploadedPath) {
            try {
                const { error: cleanupError } = await createAdminClient().storage.from("memories").remove([uploadedPath]);
                if (cleanupError)
                    console.error("Whisper upload cleanup failed", cleanupError);
            }
            catch (cleanupError) {
                console.error("Whisper upload cleanup failed", cleanupError);
            }
        }
        return failure(error);
    }
}
export async function PATCH(request: Request) {
    try {
        const { db, user } = await authenticate();
        const { id, listened } = await readBody(request);
        if (typeof id !== "string" || !UUID.test(id) || listened !== true)
            throw new RequestError("Invalid listen receipt.", 400);
        const { data: note, error: readError } = await db.from("whispers").select("*").eq("id", id).maybeSingle();
        if (readError)
            throw readError;
        if (!note)
            throw new RequestError("Whisper not found.", 404);
        await activePair(db, user.id, note.pair_id);
        if (note.sender_id === user.id)
            throw new RequestError("Only your partner can mark this whisper as heard.", 403);
        const { data, error } = await db.from("whispers").update({ listened_at: note.listened_at || new Date().toISOString() })
            .eq("id", id).eq("pair_id", note.pair_id).neq("sender_id", user.id).select().single();
        if (error || !data)
            throw error || new Error("Listen receipt was not saved");
        return json({ success: true, id: data.id, listened_at: data.listened_at });
    }
    catch (error) {
        return failure(error);
    }
}
export async function DELETE(request: Request) {
    try {
        const { db, user } = await authenticate();
        const id = new URL(request.url).searchParams.get("id");
        if (!id || !UUID.test(id))
            throw new RequestError("Invalid whisper ID.", 400);
        const { data: note, error: readError } = await db.from("whispers").select("*").eq("id", id).maybeSingle();
        if (readError)
            throw readError;
        if (!note)
            throw new RequestError("Whisper not found.", 404);
        await activePair(db, user.id, note.pair_id);
        if (note.sender_id !== user.id)
            throw new RequestError("You can delete only your own whispers.", 403);
        const { data, error } = await db.from("whispers").delete().eq("id", id).eq("pair_id", note.pair_id).eq("sender_id", user.id).select("id").single();
        if (error || !data)
            throw error || new Error("Whisper was not deleted");
        const path = storagePath(note.audio_url, note.pair_id);
        if (path) {
            try {
                const { error: cleanupError } = await createAdminClient().storage.from("memories").remove([path]);
                if (cleanupError)
                    console.error("Deleted whisper audio cleanup failed", cleanupError);
            }
            catch (cleanupError) {
                console.error("Deleted whisper audio cleanup failed", cleanupError);
            }
        }
        return json({ success: true });
    }
    catch (error) {
        return failure(error);
    }
}
