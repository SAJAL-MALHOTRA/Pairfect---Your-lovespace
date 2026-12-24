import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isValidUuid, resolveRequestUser } from "@/lib/server/auth";
import { createRateLimiter } from "@/lib/server/rate-limit";

export const dynamic = "force-dynamic";

const MAX_SHOT_BYTES = 5 * 1024 * 1024; // 5 MB
const MAX_SHOTS_PER_SESSION = 24;
const IMAGE_DATA_URL_REGEX = /^data:image\/(jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=\s]+)$/i;
const uploadLimiter = createRateLimiter({ windowMs: 60_000, maxRequests: 24 });

export async function POST(req: Request) {
  try {
    const user = await resolveRequestUser(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (uploadLimiter.isLimited(user.id)) {
      return NextResponse.json(
        { error: "Too many photo uploads. Please wait a moment." },
        { status: 429 }
      );
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
    }

    const { sessionId, shotNumber, imageData } = body as Record<string, unknown>;
    const parsedShotNum = Number(shotNumber);

    if (
      !isValidUuid(sessionId) ||
      !Number.isInteger(parsedShotNum) ||
      parsedShotNum < 0 ||
      parsedShotNum > 12 ||
      typeof imageData !== "string"
    ) {
      return NextResponse.json(
        { error: "Valid sessionId, shotNumber (0-12), and imageData are required." },
        { status: 400 }
      );
    }

    const match = imageData.match(IMAGE_DATA_URL_REGEX);
    if (!match) {
      return NextResponse.json(
        { error: "Image must be a valid JPEG, PNG, or WebP base64 data URL." },
        { status: 400 }
      );
    }

    const mimeSubtype = match[1].toLowerCase();
    const ext = mimeSubtype === "png" ? "png" : mimeSubtype === "webp" ? "webp" : "jpg";
    const contentType =
      ext === "png" ? "image/png" : ext === "webp" ? "image/webp" : "image/jpeg";

    const buffer = Buffer.from(match[2].replace(/\s+/g, ""), "base64");
    if (buffer.byteLength === 0 || buffer.byteLength > MAX_SHOT_BYTES) {
      return NextResponse.json(
        { error: "Image exceeds the 5 MB upload limit." },
        { status: 413 }
      );
    }

    const validImage = ext === "png" ? buffer.subarray(0, 8).toString("hex") === "89504e470d0a1a0a"
      : ext === "webp" ? buffer.toString("ascii", 0, 4) === "RIFF" && buffer.toString("ascii", 8, 12) === "WEBP"
      : buffer.subarray(0, 3).toString("hex") === "ffd8ff" && buffer.subarray(-2).toString("hex") === "ffd9";
    if (!validImage) return NextResponse.json({ error: "Invalid image." }, { status: 400 });
    const admin = createAdminClient();

    const { data: session, error: sessionErr } = await admin
      .from("photo_booth_sessions")
      .select("id, pair_id, host_user_id, guest_user_id, status, expires_at")
      .eq("id", sessionId)
      .maybeSingle();

    if (sessionErr || !session) {
      return NextResponse.json({ error: "Booth session not found." }, { status: 404 });
    }

    const isMember = session.host_user_id === user.id || session.guest_user_id === user.id;
    if (!isMember) {
      return NextResponse.json({ error: "Unauthorized for this session." }, { status: 403 });
    }

    if (
      session.status === "EXPIRED" ||
      session.status === "FINISHED" ||
      (session.expires_at && new Date(session.expires_at).getTime() < Date.now())
    ) {
      return NextResponse.json(
        { error: "This photo booth session is closed." },
        { status: 410 }
      );
    }

    // Cap total shots per session to prevent unbounded storage DoS
    const { count: existingCount, error: countError } = await admin
      .from("photo_booth_shots")
      .select("id", { count: "exact", head: true })
      .eq("session_id", session.id);

    if (countError) throw countError;
    if ((existingCount ?? 0) >= MAX_SHOTS_PER_SESSION) {
      return NextResponse.json(
        { error: "Maximum shot limit reached for this booth session." },
        { status: 429 }
      );
    }

    const folderPrefix = session.pair_id
      ? `${session.pair_id}/booth/${session.id}`
      : `unpaired/${session.id}/booth`;

    const fileName = `shot_${parsedShotNum}_${user.id}_${Date.now()}.${ext}`;
    const filePath = `${folderPrefix}/${fileName}`;

    const { data: uploadData, error: uploadErr } = await admin.storage
      .from("memories")
      .upload(filePath, buffer, {
        contentType,
        upsert: false,
      });

    if (uploadErr || !uploadData?.path) {
      console.error("[Booth Upload] Storage upload failed:", uploadErr?.message);
      return NextResponse.json(
        { error: "Could not upload photo right now. Please try again." },
        { status: 503 }
      );
    }

    const { data: signedUrlData, error: signedUrlErr } = await admin.storage
      .from("memories")
      .createSignedUrl(uploadData.path, 60 * 60 * 24 * 7);

    if (signedUrlErr || !signedUrlData?.signedUrl) {
      await admin.storage.from("memories").remove([uploadData.path]);
      console.error("[Booth Upload] Signed URL generation failed:", signedUrlErr?.message);
      return NextResponse.json(
        { error: "Could not prepare uploaded photo. Please try again." },
        { status: 503 }
      );
    }

    const finalImageUrl = signedUrlData.signedUrl;

    const { data: shotRecord, error: insertErr } = await admin
      .from("photo_booth_shots")
      .insert({
        session_id: session.id,
        shot_number: parsedShotNum,
        user_id: user.id,
        image_url: filePath,
      })
      .select("*")
      .single();

    if (insertErr || !shotRecord) {
      console.error("[Booth Upload] photo_booth_shots insert failed:", insertErr?.message);
      await admin.storage.from("memories").remove([uploadData.path]);
      return NextResponse.json(
        { error: "Could not save photo record. Please try again." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      shot: { ...shotRecord, image_url: finalImageUrl },
      imageUrl: finalImageUrl,
    });
  } catch (err) {
    console.error("[Booth Upload] Error:", err);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
