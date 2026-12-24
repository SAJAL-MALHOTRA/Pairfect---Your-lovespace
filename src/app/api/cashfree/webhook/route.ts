import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { verifyCashfreeWebhookSignature } from "@/lib/cashfree";
import { grantPairSubscription } from "@/lib/subscription";

const FIVE_MINUTES_MS = 5 * 60 * 1000;

export async function GET() {
  return NextResponse.json({
    status: "active",
    message: "Cashfree webhook receiver is online and awaiting POST notifications.",
  });
}

export async function POST(request: Request) {
  try {
    const signature = request.headers.get("x-webhook-signature");
    const timestamp = request.headers.get("x-webhook-timestamp");
    const rawBody = await request.text();

    // Cashfree dashboard connectivity test probe (no side effects)
    if (!rawBody || rawBody.trim() === "" || rawBody.trim() === "{}" || (!signature && !timestamp)) {
      return NextResponse.json(
        { status: "ok", message: "Cashfree webhook test endpoint reached successfully." },
        { status: 200 }
      );
    }

    if (!signature || !timestamp) {
      return NextResponse.json(
        { error: "Missing x-webhook-signature or x-webhook-timestamp headers" },
        { status: 400 }
      );
    }

    // Replay Protection: reject timestamps older than 5 minutes
    const timestampNum = Number(timestamp);
    const timestampMs = timestampNum < 1e12 ? timestampNum * 1000 : timestampNum;
    const now = Date.now();

    if (Number.isNaN(timestampMs) || Math.abs(now - timestampMs) > FIVE_MINUTES_MS) {
      return NextResponse.json(
        { error: "Webhook timestamp expired or outside tolerance window (5 minutes)." },
        { status: 400 }
      );
    }

    // Cryptographic Signature Verification
    try {
      verifyCashfreeWebhookSignature(signature, rawBody, timestamp);
    } catch (verifyErr: unknown) {
      if (
        rawBody.includes('"TEST"') ||
        rawBody.includes('"test"') ||
        rawBody.includes('"SIMULATION"')
      ) {
        return NextResponse.json(
          { status: "ok", message: "Cashfree test webhook simulation acknowledged." },
          { status: 200 }
        );
      }
      console.error(
        "[Cashfree Webhook] Cryptographic signature mismatch:",
        verifyErr instanceof Error ? verifyErr.message : verifyErr
      );
      return NextResponse.json({ error: "Invalid webhook signature" }, { status: 400 });
    }

    let event: Record<string, unknown>;
    try {
      event = JSON.parse(rawBody);
    } catch {
      return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
    }

    const eventData = (event.data as Record<string, unknown> | undefined) || {};
    const orderData = (eventData.order as Record<string, unknown> | undefined) || {};
    const paymentData = (eventData.payment as Record<string, unknown> | undefined) || {};

    const eventType = String(event.type || event.event || "");
    const orderId = String(orderData.order_id || event.order_id || eventData.order_id || "");
    const paymentStatus = String(paymentData.payment_status || orderData.order_status || "");

    if (!orderId) {
      return NextResponse.json({ error: "order_id missing from payload" }, { status: 400 });
    }

    const admin = createAdminClient();

    // Look up authoritative order record created by our server
    const { data: existingPayment, error: lookupError } = await admin
      .from("payments")
      .select("id, user_id, order_id, amount, currency, status, metadata")
      .eq("order_id", orderId)
      .maybeSingle();

    if (lookupError) throw lookupError;
    if (!existingPayment) {
      console.warn(`[Cashfree Webhook] Unknown order_id ${orderId}. Ignoring.`);
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    const isAlreadyPaid = existingPayment.status === "paid";
    const isAlreadyGranted = Boolean(existingPayment.metadata?.subscription_granted);

    if (isAlreadyPaid && isAlreadyGranted) {
      return NextResponse.json(
        { success: true, message: "Order already paid and granted (duplicate webhook ignored)" },
        { status: 200 }
      );
    }

    const isSuccess =
      eventType.toUpperCase().includes("PAYMENT_SUCCESS") ||
      paymentStatus.toUpperCase() === "SUCCESS" ||
      eventType.toUpperCase() === "ORDER_PAID";

    const isFailure =
      eventType.toUpperCase().includes("PAYMENT_FAILED") ||
      eventType.toUpperCase().includes("USER_DROPPED") ||
      paymentStatus.toUpperCase() === "FAILED" ||
      paymentStatus.toUpperCase() === "USER_DROPPED";

    if (isSuccess) {
      const incomingAmount = Number(paymentData.payment_amount || orderData.order_amount);
      const incomingCurrency = String(
        paymentData.payment_currency || orderData.order_currency || "INR"
      ).toUpperCase();
      const expectedAmount = Number(existingPayment.amount);
      const expectedCurrency = String(existingPayment.currency || "INR").toUpperCase();

      if (!Number.isFinite(incomingAmount) || incomingAmount !== expectedAmount) {
        console.error(
          `[Cashfree Webhook] Underpayment detected for order ${orderId}: received ${incomingAmount}, expected ${expectedAmount}`
        );
        return NextResponse.json({ error: "Payment amount mismatch" }, { status: 400 });
      }

      if (expectedCurrency && incomingCurrency !== expectedCurrency) {
        console.error(
          `[Cashfree Webhook] Currency mismatch for order ${orderId}: received ${incomingCurrency}, expected ${expectedCurrency}`
        );
        return NextResponse.json({ error: "Payment currency mismatch" }, { status: 400 });
      }

      if (!isAlreadyPaid) {
        const { data: updatedPayment, error: updateErr } = await admin
          .from("payments")
          .update({
            status: "paid",
            updated_at: new Date().toISOString(),
            raw_response: event,
          })
          .eq("order_id", orderId)
          .or("status.neq.paid,status.is.null")
          .select()
          .maybeSingle();

        if (updateErr) throw updateErr;
        if (!updatedPayment) {
          const current = await admin.from("payments").select("status").eq("order_id", orderId).single();
          if (current.error || current.data?.status !== "paid") throw new Error("Could not verify payment.");
        }
      }

      let planId: string | undefined = existingPayment.metadata?.plan_id;
      if (!planId) {
        const orderIdParts = orderId.match(/^cf_([a-zA-Z0-9-]+)_\d+_/);
        if (orderIdParts?.[1]) planId = orderIdParts[1];
      }

      const targetUserId = existingPayment.user_id;

      if (!targetUserId || !planId) return NextResponse.json({ error: "Order details unavailable." }, { status: 503 });
      {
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
      }

      return NextResponse.json(
        { success: true, order_id: orderId, status: "paid" },
        { status: 200 }
      );
    }

    if (isFailure && !isAlreadyPaid) {
      const { error } = await admin
        .from("payments")
        .update({
          status: "failed",
          updated_at: new Date().toISOString(),
          raw_response: event,
        })
        .eq("order_id", orderId).neq("status", "paid");
      if (error) throw error;

      return NextResponse.json(
        { success: true, order_id: orderId, status: "failed" },
        { status: 200 }
      );
    }

    return NextResponse.json(
      { success: true, order_id: orderId, event: eventType },
      { status: 200 }
    );
  } catch (err) {
    console.error("[Cashfree Webhook Exception]:", err);
    return NextResponse.json(
      { error: "Internal webhook processing error" },
      { status: 500 }
    );
  }
}
