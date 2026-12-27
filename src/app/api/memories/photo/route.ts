import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { decryptBuffer, encryptBuffer, isServerEncryptedBuffer } from "@/lib/encryption";

export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const ALLOWED_MIMES = new Set(["image/jpeg", "image/png", "image/webp"]);

function detectImageMime(buf: Buffer): string {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return "image/jpeg";
  }
  if (
    buf.length >= 8 &&
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47
  ) {
    return "image/png";
  }
  if (
    buf.length >= 12 &&
    buf.subarray(0, 4).toString("ascii") === "RIFF" &&
    buf.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return "image/webp";
  }
  return "image/jpeg";
}

function validateMemoryPhotoPath(rawPath: string): { pairId: string; path: string } | null {
  if (!rawPath || rawPath.includes("..") || rawPath.includes("\\")) return null;
  const parts = rawPath.split("/");
  if (parts.length !== 2) return null;
  const [pairId, filename] = parts;
  if (!UUID.test(pairId)) return null;
  if (!/^[a-z0-9_-]+\.(senc|jpg|jpeg|png|webp)$/i.test(filename)) return null;
  return { pairId, path: `${pairId}/${filename}` };
}

export async function POST(request: Request) {
  try {
    const db = await createClient();
    const {
      data: { user },
      error: authError,
    } = await db.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ error: "Sign in to upload memories." }, { status: 401 });
    }

    const formData = await request.formData();
    const file = formData.get("file");
    const pairId = formData.get("pairId");
    const momentId = formData.get("momentId");

    if (typeof pairId !== "string" || !UUID.test(pairId)) {
      return NextResponse.json({ error: "Invalid pair ID." }, { status: 400 });
    }
    if (typeof momentId !== "string" || !UUID.test(momentId)) {
      return NextResponse.json({ error: "Invalid moment ID." }, { status: 400 });
    }
    if (!(file instanceof Blob)) {
      return NextResponse.json({ error: "A photo file is required." }, { status: 400 });
    }
    if (file.size <= 0 || file.size > MAX_IMAGE_BYTES) {
      return NextResponse.json({ error: "Photo must be under 10 MB." }, { status: 413 });
    }
    if (file.type && !ALLOWED_MIMES.has(file.type)) {
      return NextResponse.json({ error: "Only JPG, PNG, and WebP photos are supported." }, { status: 400 });
    }

    const { data: pair, error: pairError } = await db
      .from("pairs")
      .select("id")
      .eq("id", pairId)
      .eq("status", "active")
      .or(`user_a_id.eq.${user.id},user_b_id.eq.${user.id}`)
      .maybeSingle();

    if (pairError) throw pairError;
    if (!pair) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 403 });
    }

    const plainBytes = Buffer.from(await file.arrayBuffer());
    const encryptedBytes = encryptBuffer(plainBytes);
    const storagePath = `${pairId}/moment_${momentId}_${Date.now()}.senc`;

    const admin = createAdminClient();
    const { error: uploadError } = await admin.storage
      .from("memories")
      .upload(storagePath, encryptedBytes, {
        contentType: "application/octet-stream",
        upsert: false,
      });

    if (uploadError) {
      console.error("[Memories Photo] Upload error:", uploadError);
      return NextResponse.json({ error: "Could not upload photo. Please try again." }, { status: 503 });
    }

    return NextResponse.json(
      { success: true, path: storagePath },
      { headers: { "Cache-Control": "private, no-store" } }
    );
  } catch (error) {
    console.error("[Memories Photo] POST failed:", error);
    return NextResponse.json({ error: "Could not save photo." }, { status: 500 });
  }
}

export async function GET(request: Request) {
  try {
    const rawPath = new URL(request.url).searchParams.get("path") || "";
    const parsed = validateMemoryPhotoPath(rawPath);
    if (!parsed) {
      return NextResponse.json({ error: "Invalid photo path." }, { status: 400 });
    }

    const db = await createClient();
    const {
      data: { user },
      error: authError,
    } = await db.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ error: "Sign in to view memories." }, { status: 401 });
    }

    const { data: pair, error: pairError } = await db
      .from("pairs")
      .select("id")
      .eq("id", parsed.pairId)
      .eq("status", "active")
      .or(`user_a_id.eq.${user.id},user_b_id.eq.${user.id}`)
      .maybeSingle();

    if (pairError) throw pairError;
    if (!pair) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 403 });
    }

    const admin = createAdminClient();
    const { data: blob, error: downloadError } = await admin.storage
      .from("memories")
      .download(parsed.path);

    if (downloadError || !blob) {
      return NextResponse.json({ error: "Photo not found." }, { status: 404 });
    }

    const raw = Buffer.from(await blob.arrayBuffer());
    const imageBytes = isServerEncryptedBuffer(raw) ? decryptBuffer(raw) : raw;
    const contentType = detectImageMime(imageBytes);

    return new Response(new Uint8Array(imageBytes), {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Content-Length": String(imageBytes.byteLength),
        "Cache-Control": "private, max-age=86400",
      },
    });
  } catch (error) {
    console.error("[Memories Photo] GET failed:", error);
    return NextResponse.json({ error: "Could not load photo." }, { status: 500 });
  }
}
