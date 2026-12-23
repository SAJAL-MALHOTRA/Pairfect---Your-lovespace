import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isValidUuid } from "@/lib/server/auth";

export const dynamic = "force-dynamic";

interface BouquetMetadata {
  id?: string;
  flowers?: string[];
  wrappingId?: string;
  wrapping?: string;
  ribbonId?: string;
  ribbon?: string;
  greeneryId?: string;
  greenery?: string;
  atmosphereId?: string;
  atmosphere?: string;
  toName?: string;
  fromName?: string;
  message?: string;
}

interface NotificationRow {
  id: string;
  pair_id: string;
  recipient_id: string;
  sender_id: string;
  title?: string | null;
  body?: string | null;
  read?: boolean | null;
  created_at: string;
  metadata?: { bouquet?: BouquetMetadata } | null;
}

function isBouquetNotification(n: NotificationRow): boolean {
  return Boolean(
    n.metadata?.bouquet ||
      n.title?.toLowerCase().includes("bouquet") ||
      n.body?.toLowerCase().includes("bouquet")
  );
}

const noStoreHeaders = { "Cache-Control": "private, no-store" };

export async function GET(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authErr,
    } = await supabase.auth.getUser();

    if (authErr || !user) {
      return NextResponse.json(
        { error: "Sign in to view your bouquets." },
        { status: 401, headers: noStoreHeaders }
      );
    }

    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    const recipientId = searchParams.get("recipientId");

    if (!id && !recipientId) {
      return NextResponse.json(
        { error: "Missing bouquet id or recipientId" },
        { status: 400, headers: noStoreHeaders }
      );
    }

    // List bouquets strictly for the authenticated user (prevent IDOR on recipientId)
    if (recipientId) {
      if (recipientId !== user.id) {
        return NextResponse.json(
          { error: "Forbidden" },
          { status: 403, headers: noStoreHeaders }
        );
      }

      const { data: notifs, error } = await supabase
        .from("notifications")
        .select("*")
        .eq("recipient_id", user.id)
        .order("created_at", { ascending: false })
        .limit(40);

      if (error) throw error;

      const bouquetNotifs = ((notifs || []) as NotificationRow[]).filter(isBouquetNotification);

      const bouquets = bouquetNotifs.map((n) => {
        const bq = n.metadata?.bouquet;
        const senderFallback = n.title?.split(" ")[0] || "Your Partner";
        return {
          id: n.id,
          senderId: n.sender_id,
          senderName: bq?.fromName || senderFallback,
          recipientName: bq?.toName || "You",
          flowers:
            Array.isArray(bq?.flowers) && bq.flowers.length > 0
              ? bq.flowers
              : ["rose", "peony", "tulip", "camellia"],
          wrappingId: bq?.wrappingId || bq?.wrapping || "kraft",
          ribbonId: bq?.ribbonId || bq?.ribbon || "rose",
          greeneryId: bq?.greeneryId || bq?.greenery || "eucalyptus",
          atmosphereId: bq?.atmosphereId || bq?.atmosphere || "petals",
          message:
            bq?.message ||
            n.body ||
            "A handpicked digital bouquet for you. Thinking of you today and always.",
          createdAt: n.created_at,
          read: Boolean(n.read),
        };
      });

      return NextResponse.json({ success: true, bouquets }, { headers: noStoreHeaders });
    }

    // Single bouquet delivery by ID — scoped via RLS and explicit participant check
    if (!isValidUuid(id)) {
      return NextResponse.json(
        { error: "Invalid bouquet ID" },
        { status: 400, headers: noStoreHeaders }
      );
    }

    const { data: notif, error } = await supabase
      .from("notifications")
      .select("*")
      .eq("id", id)
      .or(`recipient_id.eq.${user.id},sender_id.eq.${user.id}`)
      .maybeSingle();

    const row = notif as NotificationRow | null;
    if (error || !row || !isBouquetNotification(row)) {
      return NextResponse.json(
        { error: "Bouquet delivery not found" },
        { status: 404, headers: noStoreHeaders }
      );
    }

    const bq = row.metadata?.bouquet;
    const senderFallback = row.title?.split(" ")[0] || "Your Partner";

    return NextResponse.json(
      {
        success: true,
        notificationId: row.id,
        read: Boolean(row.read),
        bouquet: {
          id: bq?.id || row.id,
          flowers:
            Array.isArray(bq?.flowers) && bq.flowers.length > 0
              ? bq.flowers
              : ["rose", "peony", "tulip", "camellia"],
          wrappingId: bq?.wrappingId || bq?.wrapping || "kraft",
          ribbonId: bq?.ribbonId || bq?.ribbon || "rose",
          greeneryId: bq?.greeneryId || bq?.greenery || "eucalyptus",
          atmosphereId: bq?.atmosphereId || bq?.atmosphere || "petals",
          toName: bq?.toName || "My Favorite Person",
          fromName: bq?.fromName || senderFallback,
          message:
            bq?.message ||
            row.body ||
            "A handpicked digital bouquet for you. Thinking of you today and always.",
          createdAt: row.created_at,
        },
      },
      { headers: noStoreHeaders }
    );
  } catch (err) {
    console.error("[GET /api/bouquet] Error:", err);
    return NextResponse.json(
      { error: "Failed to load bouquet" },
      { status: 500, headers: noStoreHeaders }
    );
  }
}
