import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { decryptBuffer, isServerEncryptedBuffer } from "@/lib/encryption";

export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function detectAudioMime(buf: Buffer, fallbackPath: string): string {
  if (buf.length >= 8 && buf[4] === 0x66 && buf[5] === 0x74 && buf[6] === 0x79 && buf[7] === 0x70) {
    return "audio/mp4";
  }
  if (buf.length >= 4 && buf[0] === 0x4f && buf[1] === 0x67 && buf[2] === 0x67 && buf[3] === 0x53) {
    return "audio/ogg";
  }
  if (buf.length >= 4 && buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3) {
    return "audio/webm";
  }
  if (fallbackPath.includes(".mp4")) return "audio/mp4";
  if (fallbackPath.includes(".ogg")) return "audio/ogg";
  return "audio/webm";
}

function resolveWhisperPath(audioUrl: string, pairId: string): string | null {
  if (!audioUrl.startsWith("storage:")) return null;
  const path = audioUrl.slice(8);
  const parts = path.split("/");
  if (parts[0] !== pairId || parts[1] !== "whispers" || (parts.length !== 3 && parts.length !== 4)) {
    return null;
  }
  if (parts.length === 4 && !UUID.test(parts[2])) return null;
  return /^[a-z0-9_-]+\.(webm|mp4|ogg)(\.(enc|senc))?$/i.test(parts.at(-1) || "") ? path : null;
}

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    if (!id || !UUID.test(id)) {
      return NextResponse.json({ error: "Invalid whisper ID." }, { status: 400 });
    }

    const db = await createClient();
    const {
      data: { user },
      error: authError,
    } = await db.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ error: "Sign in to listen to whispers." }, { status: 401 });
    }

    const { data: note, error: readError } = await db
      .from("whispers")
      .select("id, pair_id, audio_url")
      .eq("id", id)
      .maybeSingle();

    if (readError) throw readError;
    if (!note) {
      return NextResponse.json({ error: "Whisper not found." }, { status: 404 });
    }

    const { data: pair, error: pairError } = await db
      .from("pairs")
      .select("id")
      .eq("id", note.pair_id)
      .eq("status", "active")
      .or(`user_a_id.eq.${user.id},user_b_id.eq.${user.id}`)
      .maybeSingle();

    if (pairError) throw pairError;
    if (!pair) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 403 });
    }

    const storagePath = resolveWhisperPath(String(note.audio_url || ""), pair.id);
    if (!storagePath) {
      return NextResponse.json({ error: "Audio unavailable." }, { status: 404 });
    }

    const admin = createAdminClient();
    const { data: blob, error: downloadError } = await admin.storage
      .from("memories")
      .download(storagePath);

    if (downloadError || !blob) {
      return NextResponse.json({ error: "Could not fetch audio." }, { status: 404 });
    }

    const raw = Buffer.from(await blob.arrayBuffer());
    const audioBuffer = isServerEncryptedBuffer(raw) ? decryptBuffer(raw) : raw;
    const contentType = detectAudioMime(audioBuffer, storagePath);
    const totalLength = audioBuffer.byteLength;

    const rangeHeader = request.headers.get("range");
    if (rangeHeader) {
      const match = /^bytes=(\d*)-(\d*)$/.exec(rangeHeader.trim());
      if (match) {
        const start = match[1] ? Number.parseInt(match[1], 10) : 0;
        const end = match[2] ? Math.min(Number.parseInt(match[2], 10), totalLength - 1) : totalLength - 1;
        if (!Number.isNaN(start) && !Number.isNaN(end) && start >= 0 && start <= end && start < totalLength) {
          const chunk = audioBuffer.subarray(start, end + 1);
          return new Response(new Uint8Array(chunk), {
            status: 206,
            headers: {
              "Content-Type": contentType,
              "Content-Length": String(chunk.byteLength),
              "Content-Range": `bytes ${start}-${end}/${totalLength}`,
              "Accept-Ranges": "bytes",
              "Cache-Control": "private, max-age=3600",
            },
          });
        }
        return new Response(null, {
          status: 416,
          headers: { "Content-Range": `bytes */${totalLength}` },
        });
      }
    }

    return new Response(new Uint8Array(audioBuffer), {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Content-Length": String(totalLength),
        "Accept-Ranges": "bytes",
        "Cache-Control": "private, max-age=3600",
      },
    });
  } catch (error) {
    console.error("[Whisper Audio] Stream failed:", error);
    return NextResponse.json({ error: "Could not stream whisper audio." }, { status: 500 });
  }
}
