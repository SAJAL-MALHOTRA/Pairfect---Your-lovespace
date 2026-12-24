import { NextResponse } from "next/server";
import { parseBouquetDesign } from "@/lib/bouquet/delivery";
import { createClient } from "@/lib/supabase/server";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const deliveryFields = "id,created_at,read,metadata,sender_id";
const noCache = { "Cache-Control": "private, no-store" };

function json(data: unknown, status = 200) {
  return NextResponse.json(data, { status, headers: noCache });
}

export async function GET(request: Request) {
  try {
    const db = await createClient();
    const { data: { user }, error: authError } = await db.auth.getUser();
    if (!user || authError) return json({ error: "Sign in to open your bouquets." }, 401);

    const params = new URL(request.url).searchParams;
    const id = params.get("id");
    const legacyRecipientId = params.get("recipientId");
    if (legacyRecipientId !== null && legacyRecipientId !== user.id) {
      return json({ error: "This inbox is unavailable." }, 403);
    }

    const deliveries = db.from("notifications").select(deliveryFields)
      .eq("recipient_id", user.id).eq("type", "letter_sent").not("metadata->bouquet", "is", null);

    if (id !== null) {
      if (!UUID.test(id)) return json({ error: "This bouquet link is invalid." }, 400);
      const { data: notification, error } = await deliveries.eq("id", id).maybeSingle();
      if (error) throw error;
      if (!notification) return json({ error: "This bouquet is unavailable." }, 404);
      const design = parseBouquetDesign(notification.metadata?.bouquet, true);
      if (!design) return json({ error: "This bouquet’s details are unavailable." }, 422);
      return json({ bouquet: { ...design, id: notification.id, createdAt: notification.created_at, read: notification.read } });
    }

    const { data, error } = await deliveries.order("created_at", { ascending: false }).limit(40);
    if (error) throw error;
    const bouquets = [];
    let unavailableCount = 0;
    for (const notification of data ?? []) {
      const design = parseBouquetDesign(notification.metadata?.bouquet, true);
      if (!design) {
        unavailableCount++;
        continue;
      }
      bouquets.push({ ...design, senderId: notification.sender_id, senderName: design.fromName, recipientName: design.toName, id: notification.id, createdAt: notification.created_at, read: notification.read });
    }
    return json({ bouquets, unavailableCount });
  } catch (error) {
    console.error("Could not load bouquets", error);
    return json({ error: "Couldn’t load bouquets. Please try again." }, 500);
  }
}

export async function POST(request: Request) {
  try {
    const db = await createClient();
    const { data: { user }, error: authError } = await db.auth.getUser();
    if (!user || authError) return json({ error: "Sign in to send a bouquet." }, 401);

    const raw = await request.text();
    if (raw.length > 16000) return json({ error: "This bouquet is too large to send." }, 413);
    let body;
    try { body = JSON.parse(raw); } catch { return json({ error: "Invalid bouquet request." }, 400); }
    const design = parseBouquetDesign(body?.design);
    if (!design || typeof body.id !== "string" || !UUID.test(body.id) ||
        typeof body.pairId !== "string" || !UUID.test(body.pairId)) {
      return json({ error: "Check your bouquet details and try again." }, 400);
    }
    if (body.senderId !== user.id) return json({ error: "Your account changed. Reopen the bouquet before sending." }, 409);

    const { data: pair, error: pairError } = await db.from("pairs")
      .select("id,user_a_id,user_b_id").eq("id", body.pairId).eq("status", "active")
      .or(`user_a_id.eq.${user.id},user_b_id.eq.${user.id}`).maybeSingle();
    if (pairError) throw pairError;
    const partnerId = pair?.user_a_id === user.id ? pair.user_b_id : pair?.user_a_id;
    if (!pair || !partnerId || partnerId === user.id) {
      return json({ error: "Connect with your partner before sending a bouquet." }, 403);
    }

    const { data: inserted, error: insertError } = await db.from("notifications").insert({
      id: body.id,
      pair_id: pair.id,
      recipient_id: partnerId,
      sender_id: user.id,
      type: "letter_sent",
      title: `${design.fromName} sent you a botanical bouquet`,
      body: "Tap to unwrap your bouquet.",
      metadata: { bouquet: design, route: `/bouquet?unwrap=${body.id}` },
    }).select(deliveryFields).maybeSingle();

    let notification = inserted;
    if (insertError || !notification) {
      const { data, error } = await db.from("notifications").select(deliveryFields)
        .eq("id", body.id).eq("pair_id", pair.id).eq("sender_id", user.id)
        .eq("recipient_id", partnerId).eq("type", "letter_sent").maybeSingle();
      if (error || !data) throw insertError || error || new Error("Delivery was not saved");
      notification = data;
    }

    const savedDesign = parseBouquetDesign(notification.metadata?.bouquet, true);
    if (!savedDesign) return json({ error: "Couldn’t confirm that bouquet delivery." }, 409);

    // Delivery is already saved. Keep the optional memory idempotent and report its outcome separately.
    let memorySaved = false;
    try {
      const { error: memoryError } = await db.from("shared_moments").upsert({
        id: notification.id,
        pair_id: pair.id,
        created_by: user.id,
        title: "Botanical Bouquet",
        description: `Handpicked bouquet with ${savedDesign.flowers.length} blooms for ${savedDesign.toName}`,
        moment_date: notification.created_at.slice(0, 10),
      }, { onConflict: "id", ignoreDuplicates: true });
      if (memoryError) console.error("Could not save bouquet memory", memoryError);
      memorySaved = !memoryError;
      const { error: activityError } = await db.rpc("record_pair_activity", { p_pair_id: pair.id });
      if (activityError) console.error("Could not record bouquet activity", activityError);
    } catch (error) {
      console.error("Could not finish bouquet follow-up", error);
    }
    return json({ delivered: true, memorySaved });
  } catch (error) {
    console.error("Could not send bouquet", error);
    return json({ error: "Couldn’t confirm delivery. Try again safely." }, 500);
  }
}
