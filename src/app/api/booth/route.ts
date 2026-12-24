import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getRandomPrompt } from "@/lib/booth/types";
import { resolveRequestUser } from "@/lib/server/auth";

export const dynamic = "force-dynamic";

// Rate limit 4-char booth code lookups & joins to prevent brute-force guessing
const joinRateMap = new Map<string, number[]>();
const JOIN_WINDOW_MS = 60 * 1000;
const MAX_JOIN_ATTEMPTS = 12;

function isJoinRateLimited(key: string): boolean {
  const now = Date.now();
  const attempts = (joinRateMap.get(key) || []).filter(
    (t) => now - t < JOIN_WINDOW_MS
  );
  if (attempts.length >= MAX_JOIN_ATTEMPTS) {
    joinRateMap.set(key, attempts);
    return true;
  }
  attempts.push(now);
  joinRateMap.set(key, attempts);
  if (joinRateMap.size > 3000) {
    for (const [k, times] of joinRateMap.entries()) {
      const valid = times.filter((t) => now - t < JOIN_WINDOW_MS);
      if (valid.length === 0) joinRateMap.delete(k);
      else joinRateMap.set(k, valid);
    }
  }
  return false;
}

function generateBoothCode(length = 4): string {
  const charset = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
  let code = "";
  const randomValues = new Uint8Array(length);
  crypto.getRandomValues(randomValues);
  for (let i = 0; i < length; i++) {
    code += charset[randomValues[i] % charset.length];
  }
  return code;
}

async function isMemberOfPair(
  admin: ReturnType<typeof createAdminClient>,
  pairId: string,
  userId: string
): Promise<boolean> {
  const { data } = await admin
    .from("pairs")
    .select("id")
    .eq("id", pairId)
    .or(`user_a_id.eq.${userId},user_b_id.eq.${userId}`)
    .maybeSingle();
  return Boolean(data);
}

export async function GET(req: Request) {
  try {
    const user = await resolveRequestUser(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized. Please log in." }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const code = searchParams.get("code")?.trim().toUpperCase();
    const sessionId = searchParams.get("id")?.trim();

    if (!code && !sessionId) {
      return NextResponse.json({ error: "Provide code or id parameter" }, { status: 400 });
    }

    if (code && isJoinRateLimited(`get:${user.id}`)) {
      return NextResponse.json(
        { error: "Too many booth lookups. Please wait a moment." },
        { status: 429 }
      );
    }

    const admin = createAdminClient();
    let query = admin.from("photo_booth_sessions").select("*");

    if (code) {
      query = query.eq("booth_code", code);
    } else if (sessionId) {
      query = query.eq("id", sessionId);
    }

    const { data: session, error } = await query.maybeSingle();

    if (error) {
      console.error("[Booth API] Fetch error:", error);
      return NextResponse.json({ error: "Failed to fetch session" }, { status: 500 });
    }

    if (!session) {
      return NextResponse.json({ error: "Booth session not found" }, { status: 404 });
    }

    if (session.status === "EXPIRED" || Date.parse(session.expires_at) < Date.now()) return NextResponse.json({ error: "This booth has expired." }, { status: 410 });
    const isParticipant =
      session.host_user_id === user.id || session.guest_user_id === user.id;

    let isJoining = Boolean(
      code && session.guest_user_id === null && session.status === "WAITING"
    );

    // If the booth belongs to an active pair, only the partner may join via code
    if (!isParticipant && isJoining && session.pair_id) {
      isJoining = await isMemberOfPair(admin, session.pair_id, user.id);
    }

    if (!isParticipant && !isJoining) {
      return NextResponse.json(
        { error: "Forbidden: You are not authorized to view this session" },
        { status: 403 }
      );
    }

    if (!isParticipant && isJoining) {
      return NextResponse.json({
        session: {
          id: session.id,
          booth_code: session.booth_code,
          status: session.status,
          host_user_id: session.host_user_id,
          total_shots: session.total_shots,
          layout_style: session.layout_style,
          perspective: session.perspective,
        },
        shots: [],
      });
    }

    const { data: shots, error: shotsError } = await admin
      .from("photo_booth_shots")
      .select("*")
      .eq("session_id", session.id)
      .order("shot_number", { ascending: true });

    if (shotsError) throw shotsError;
    const prefix = session.pair_id ? `${session.pair_id}/booth/${session.id}/` : `unpaired/${session.id}/booth/`;
    const refreshedShots = await Promise.all((shots ?? []).map(async (shot) => {
      const unavailable = { ...shot, image_url: null, unavailable: true };
      const ref = shot.image_url;
      if (typeof ref !== "string" || !shot.user_id || ![session.host_user_id, session.guest_user_id].includes(shot.user_id)) return unavailable;
      const path = ref.startsWith(prefix) ? ref : ref.match(/\/memories\/([^?]+)(?:\?|$)/)?.[1];
      if (!path?.startsWith(prefix)) return unavailable;
      const name = path.slice(prefix.length);
      if (!/^shot_\d+_[a-f0-9-]+_\d+\.(jpg|png|webp)$/i.test(name) || !name.includes(`_${shot.user_id}_`)) return unavailable;
      const { data, error } = await admin.storage.from("memories").createSignedUrl(path, 3600);
      return error || !data?.signedUrl ? unavailable : { ...shot, image_url: data.signedUrl };
    }));

    return NextResponse.json({ session, shots: refreshedShots });
  } catch (err) {
    console.error("[Booth API] GET error:", err);
    return NextResponse.json({ error: "Failed to fetch session" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const user = await resolveRequestUser(req);

    if (!user) {
      return NextResponse.json({ error: "Unauthorized. Please log in." }, { status: 401 });
    }

    const body = await req.json().catch(() => ({}));
    const action = body.action || "create";
    const admin = createAdminClient();

    if (action === "join") {
      if (isJoinRateLimited(`join:${user.id}`)) {
        return NextResponse.json(
          { error: "Too many join attempts. Please wait a minute." },
          { status: 429 }
        );
      }

      const inputCode = body.code?.toString().trim().toUpperCase();
      if (!inputCode || !/^[A-Z0-9]{4,8}$/.test(inputCode)) {
        return NextResponse.json({ error: "Please provide a valid booth code." }, { status: 400 });
      }

      const { data: targetSession, error: fetchErr } = await admin
        .from("photo_booth_sessions")
        .select("*")
        .eq("booth_code", inputCode)
        .neq("status", "EXPIRED")
        .maybeSingle();

      if (fetchErr || !targetSession) {
        return NextResponse.json(
          { error: "Invalid booth code or the session has ended." },
          { status: 404 }
        );
      }

      if (targetSession.host_user_id === user.id) {
        return NextResponse.json({
          session: targetSession,
          isHost: true,
          message: "Rejoined your booth session as host.",
        });
      }

      if (targetSession.guest_user_id === user.id) {
        return NextResponse.json({
          session: targetSession,
          isHost: false,
          message: "Rejoined booth session!",
        });
      }

      // If this booth was opened inside an active pair, restrict joining to the partner
      if (targetSession.pair_id) {
        const allowed = await isMemberOfPair(admin, targetSession.pair_id, user.id);
        if (!allowed) {
          return NextResponse.json(
            { error: "This photo booth is private to another couple." },
            { status: 403 }
          );
        }
      }

      if (targetSession.guest_user_id) {
        return NextResponse.json(
          { error: "This booth session is already full." },
          { status: 409 }
        );
      }

      if (targetSession.status !== "WAITING" || Date.parse(targetSession.expires_at) < Date.now()) return NextResponse.json({ error: "This booth is closed." }, { status: 410 });
      // Atomic guest claim to prevent race conditions
      const { data: updatedSession, error: updateErr } = await admin
        .from("photo_booth_sessions")
        .update({
          guest_user_id: user.id,
          status: targetSession.status === "WAITING" ? "PARTNER_JOINED" : targetSession.status,
        })
        .eq("id", targetSession.id)
        .is("guest_user_id", null).eq("status", "WAITING")
        .select("*")
        .maybeSingle();

      if (updateErr) {
        console.error("[Booth API] Join update error:", updateErr);
        return NextResponse.json({ error: "Failed to join session." }, { status: 500 });
      }

      if (!updatedSession) {
        return NextResponse.json(
          { error: "This booth session is already full." },
          { status: 409 }
        );
      }

      return NextResponse.json({
        session: updatedSession,
        isHost: false,
        message: "Successfully joined booth session!",
      });
    }

    if (action === "create") {
      if (isJoinRateLimited(`create:${user.id}`)) {
        return NextResponse.json(
          { error: "Too many booths created. Please wait a minute." },
          { status: 429 }
        );
      }

      const {
        layoutStyle = "strip_4",
        perspective = "SIDE_BY_SIDE",
        totalShots = 4,
        customPrompt,
      } = body;

      const ALLOWED_LAYOUTS = new Set(["strip_4", "filmStrip", "grid_2x2", "polaroid", "strip_3", "strip_6"]);
      const ALLOWED_PERSPECTIVES = new Set(["SIDE_BY_SIDE", "STACKED", "PIP", "SOLO"]);
      const safeLayout = typeof layoutStyle === "string" && ALLOWED_LAYOUTS.has(layoutStyle) ? layoutStyle : "strip_4";
      const safePerspective = typeof perspective === "string" && ALLOWED_PERSPECTIVES.has(perspective) ? perspective : "SIDE_BY_SIDE";
      const parsedShots = Math.round(Number(totalShots) || 4);
      const safeShots = Math.min(8, Math.max(1, Number.isFinite(parsedShots) ? parsedShots : 4));

      const { data: pairData } = await admin
        .from("pairs")
        .select("id")
        .or(`user_a_id.eq.${user.id},user_b_id.eq.${user.id}`)
        .eq("status", "active")
        .maybeSingle();

      const pairId = pairData?.id || null;
      const initialPrompt =
        typeof customPrompt === "string" && customPrompt.trim()
          ? customPrompt.trim().slice(0, 160)
          : getRandomPrompt();

      let createdSession = null;
      let lastInsertError: unknown = null;
      const maxRetries = 5;

      for (let attempt = 0; attempt < maxRetries; attempt++) {
        const candidateCode = generateBoothCode(4);

        const { data: inserted, error: insertErr } = await admin
          .from("photo_booth_sessions")
          .insert({
            pair_id: pairId,
            host_user_id: user.id,
            booth_code: candidateCode,
            status: "WAITING",
            current_shot: 0,
            total_shots: safeShots,
            current_prompt: initialPrompt,
            layout_style: safeLayout,
            perspective: safePerspective,
          })
          .select("*")
          .single();

        if (!insertErr && inserted) {
          createdSession = inserted;
          break;
        }

        lastInsertError = insertErr;
      }

      if (!createdSession) {
        console.error("[Booth API] Failed to create session after retries:", lastInsertError);
        return NextResponse.json(
          { error: "Could not allocate a unique booth code. Please try again." },
          { status: 500 }
        );
      }

      return NextResponse.json({
        session: createdSession,
        boothCode: createdSession.booth_code,
        isHost: true,
      });
    }

    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  } catch (err) {
    console.error("[Booth API] POST error:", err);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
