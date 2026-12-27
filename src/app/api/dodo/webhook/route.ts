import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { verifyDodoWebhook } from "@/lib/dodo";
import { grantPairSubscription } from "@/lib/subscription";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  return NextResponse.json({
    status: "active",
    message: "Dodo Payments webhook receiver is online and awaiting POST notifications.",
  });
}

export async function POST(request: Request) {
  try {
    const webhookId = request.headers.get("webhook-id") || "";
    const webhookSignature = request.headers.get("webhook-signature") || "";
    const webhookTimestamp = request.headers.get("webhook-timestamp") || "";
    const rawBody = await request.text();

    if (!webhookId || !webhookSignature || !webhookTimestamp) {
      return NextResponse.json(
        { error: "Missing webhook-id, webhook-signature, or webhook-timestamp headers" },
        { status: 401 }
      );
    }

    let event: {
      type?: string;
      data?: Record<string, unknown>;
    };
    try {
      event = verifyDodoWebhook(rawBody, {
        "webhook-id": webhookId,
        "webhook-signature": webhookSignature,
        "webhook-timestamp": webhookTimestamp,
      }) as unknown as { type?: string; data?: Record<string, unknown> };
    } catch (verifyErr: unknown) {
      console.error(
        "[Dodo Webhook] Signature verification failed:",
        verifyErr instanceof Error ? verifyErr.message : verifyErr
      );
      return NextResponse.json({ error: "Invalid webhook signature" }, { status: 401 });
    }

    const eventType = String(event?.type || "").toLowerCase();
    const data = (event?.data as Record<string, unknown> | undefined) || {};
    const metadata = (data.metadata as Record<string, unknown> | undefined) || {};
    const paymentId = typeof data.payment_id === "string" ? data.payment_id : undefined;
    const checkoutSessionId =
      typeof data.checkout_session_id === "string" ? data.checkout_session_id : undefined;
    const orderIdFromMeta =
      typeof metadata.order_id === "string" ? metadata.order_id.trim() : "";

    const admin = createAdminClient();

    // Look up authoritative server-created order record
    let existingPayment: {
      id: string;
      user_id: string;
      order_id: string;
      amount: number;
      currency: string;
      status: string;
      gateway: string;
      metadata: Record<string, unknown> | null;
    } | null = null;

    if (orderIdFromMeta) {
      const { data: row, error } = await admin
        .from("payments")
        .select("id, user_id, order_id, amount, currency, status, gateway, metadata")
        .eq("order_id", orderIdFromMeta)
        .maybeSingle();
      if (error) throw error;
      existingPayment = row;
    }

    if (!existingPayment && checkoutSessionId) {
      const { data: row, error } = await admin
        .from("payments")
        .select("id, user_id, order_id, amount, currency, status, gateway, metadata")
        .eq("payment_session_id", checkoutSessionId)
        .maybeSingle();
      if (error) throw error;
      existingPayment = row;
    }

    if (!existingPayment) {
      console.warn("[Dodo Webhook] Order not found for event:", {
        eventType,
        orderIdFromMeta,
        checkoutSessionId,
        paymentId,
      });
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    const orderId = existingPayment.order_id;
    const isAlreadyPaid = existingPayment.status === "paid";
    const isAlreadyGranted = Boolean(existingPayment.metadata?.subscription_granted);

    if (isAlreadyPaid && isAlreadyGranted) {
      return NextResponse.json(
        { success: true, order_id: orderId, message: "Order already paid and granted" },
        { status: 200 }
      );
    }

    const paymentStatus = String(data.status || "").toLowerCase();
    const isSuccess = eventType === "payment.succeeded" || paymentStatus === "succeeded";
    const isCancelled = eventType === "payment.cancelled" || paymentStatus === "cancelled";
    const isFailure = eventType === "payment.failed" || paymentStatus === "failed";

    if (isSuccess) {
      // Verify the paid Dodo product matches the server-recorded product_id if product_cart is present
      const expectedProductId =
        typeof existingPayment.metadata?.dodo_product_id === "string"
          ? existingPayment.metadata.dodo_product_id
          : "";
      const productCart = Array.isArray(data.product_cart)
        ? (data.product_cart as Array<{ product_id?: string; quantity?: number }>)
        : null;

      if (expectedProductId && productCart && productCart.length > 0) {
        const matchedProduct = productCart.some(
          (item) => item?.product_id === expectedProductId && Number(item?.quantity ?? 1) >= 1
        );
        if (!matchedProduct) {
          console.error(
            `[Dodo Webhook] Product mismatch for order ${orderId}: expected ${expectedProductId}`
          );
          return NextResponse.json({ error: "Payment product mismatch" }, { status: 400 });
        }
      }

      if (!isAlreadyPaid) {
        const mergedMetadata = {
          ...(existingPayment.metadata || {}),
          ...(paymentId ? { dodo_payment_id: paymentId } : {}),
          dodo_webhook_id: webhookId,
        };

        const { data: updatedPayment, error: updateErr } = await admin
          .from("payments")
          .update({
            status: "paid",
            updated_at: new Date().toISOString(),
            raw_response: event,
            metadata: mergedMetadata,
          })
          .eq("order_id", orderId)
          .or("status.neq.paid,status.is.null")
          .select()
          .maybeSingle();

        if (updateErr) throw updateErr;
        if (!updatedPayment) {
          const current = await admin
            .from("payments")
            .select("status")
            .eq("order_id", orderId)
            .single();
          if (current.error || current.data?.status !== "paid") {
            throw new Error("Could not verify payment.");
          }
        }
      }

      let planId: string | undefined =
        typeof existingPayment.metadata?.plan_id === "string"
          ? existingPayment.metadata.plan_id
          : undefined;
      if (!planId) {
        const match = orderId.match(/^dodo_([a-zA-Z0-9-]+)_\d+_/);
        if (match?.[1]) planId = match[1];
      }

      const targetUserId = existingPayment.user_id;
      if (!targetUserId || !planId) {
        return NextResponse.json({ error: "Order details unavailable." }, { status: 503 });
      }

      const grantResult = await grantPairSubscription({
        userId: targetUserId,
        planId,
        orderId,
      });

      if (!grantResult.success) {
        return NextResponse.json(
          { error: "Subscription grant failed; retry requested." },
          { status: 500 }
        );
      }

      return NextResponse.json(
        { success: true, order_id: orderId, status: "paid" },
        { status: 200 }
      );
    }

    if ((isFailure || isCancelled) && !isAlreadyPaid) {
      const nextStatus = isCancelled ? "cancelled" : "failed";
      const { error } = await admin
        .from("payments")
        .update({
          status: nextStatus,
          updated_at: new Date().toISOString(),
          raw_response: event,
        })
        .eq("order_id", orderId)
        .neq("status", "paid");
      if (error) throw error;

      return NextResponse.json(
        { success: true, order_id: orderId, status: nextStatus },
        { status: 200 }
      );
    }

    return NextResponse.json(
      { success: true, order_id: orderId, event: eventType },
      { status: 200 }
    );
  } catch (err: unknown) {
    console.error(
      "[Dodo Webhook Exception]:",
      err instanceof Error ? err.message : "Unknown error"
    );
    return NextResponse.json(
      { error: "Internal webhook processing error" },
      { status: 500 }
    );
  }
}
