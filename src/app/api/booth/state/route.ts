import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getRandomPrompt } from "@/lib/booth/types";
import { isValidUuid, resolveRequestUser } from "@/lib/server/auth";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    const user = await resolveRequestUser(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized. Please log in." }, { status: 401 });
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
    }

    const { sessionId, action, customPrompt, leadTimeMs = 1000 } = body as Record<string, unknown>;

    if (!isValidUuid(sessionId) || typeof action !== "string") {
      return NextResponse.json(
        { error: "Valid sessionId and action are required." },
        { status: 400 }
      );
    }

    const admin = createAdminClient();

    const { data: session, error: fetchErr } = await admin
      .from("photo_booth_sessions")
      .select("*")
      .eq("id", sessionId)
      .maybeSingle();

    if (fetchErr || !session) {
      return NextResponse.json({ error: "Booth session not found." }, { status: 404 });
    }

    const isMember = session.host_user_id === user.id || session.guest_user_id === user.id;
    if (!isMember) {
      return NextResponse.json({ error: "You are not a member of this session." }, { status: 403 });
    }

    if (
      action !== "expire" &&
      (session.status === "EXPIRED" ||
        (session.expires_at && new Date(session.expires_at).getTime() < Date.now()))
    ) {
      return NextResponse.json({ error: "This booth session has expired." }, { status: 410 });
    }

    const safePrompt =
      typeof customPrompt === "string" && customPrompt.trim()
        ? customPrompt.trim().slice(0, 160)
        : null;

    const updates: Record<string, unknown> = {};

    switch (action) {
      case "ready":
        updates.status = "READY";
        break;

      case "countdown":
        updates.status = "COUNTDOWN";
        break;

      case "capture": {
        const rawLead = Number(leadTimeMs);
        const boundedLead = Number.isFinite(rawLead)
          ? Math.min(15_000, Math.max(500, Math.round(rawLead)))
          : 1000;
        updates.status = "CAPTURE";
        updates.capture_at = new Date(Date.now() + boundedLead).toISOString();
        break;
      }

      case "preview":
        updates.status = "PREVIEW";
        updates.capture_at = null;
        break;

      case "next_shot": {
        const nextShotNumber = (session.current_shot || 0) + 1;
        if (nextShotNumber >= (session.total_shots || 4)) {
          updates.status = "FINISHED";
          updates.completed_at = new Date().toISOString();
        } else {
          updates.current_shot = nextShotNumber;
          updates.status = "READY";
          updates.capture_at = null;
          updates.current_prompt = safePrompt || getRandomPrompt(session.current_prompt);
        }
        break;
      }

      case "finish":
        updates.status = "FINISHED";
        updates.completed_at = new Date().toISOString();
        break;

      case "expire":
        updates.status = "EXPIRED";
        updates.expires_at = new Date(Date.now() - 1000).toISOString();
        break;

      case "restart":
        updates.status = "READY";
        updates.current_shot = 0;
        updates.capture_at = null;
        updates.current_prompt = safePrompt || getRandomPrompt();
        break;

      default:
        return NextResponse.json({ error: "Unsupported state transition." }, { status: 400 });
    }

    const { data: updatedSession, error: updateErr } = await admin
      .from("photo_booth_sessions")
      .update(updates)
      .eq("id", session.id)
      .select("*")
      .single();

    if (updateErr) {
      console.error("[Booth State API] Update error:", updateErr);
      return NextResponse.json({ error: "Failed to update booth state." }, { status: 500 });
    }

    return NextResponse.json({ success: true, session: updatedSession });
  } catch (err) {
    console.error("[Booth State API] Error:", err);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
