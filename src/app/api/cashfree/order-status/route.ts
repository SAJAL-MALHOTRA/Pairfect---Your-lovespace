import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { fetchCashfreeOrder } from "@/lib/cashfree";
import { fetchDodoCheckoutSession, fetchDodoPayment } from "@/lib/dodo";
import { grantPairSubscription } from "@/lib/subscription";
import { resolveRequestUser } from "@/lib/server/auth";

export const dynamic = "force-dynamic";

const ORDER_ID_REGEX = /^[a-zA-Z0-9_-]{4,80}$/;

function mapDodoStatus(status?: string | null): "PAID" | "FAILED" | "CANCELLED" | "PENDING" {
  switch ((status || "").toLowerCase()) {
    case "succeeded":
      return "PAID";
    case "failed":
      return "FAILED";
    case "cancelled":
      return "CANCELLED";
    default:
      return "PENDING";
  }
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const orderId = searchParams.get("order_id")?.trim();

    if (!orderId || !ORDER_ID_REGEX.test(orderId)) {
      return NextResponse.json(
        { error: "Valid order_id query parameter is required" },
        { status: 400 }
      );
    }

    const user = await resolveRequestUser(request);

    if (!user) {
      return NextResponse.json(
        { error: "Unauthorized. Please sign in to view order status." },
        { status: 401 }
      );
    }

    const admin = createAdminClient();
    const { data: paymentRecord, error: dbError } = await admin
      .from("payments")
      .select("*")
      .eq("order_id", orderId)
      .maybeSingle();

    if (dbError) {
      console.warn("[order-status] Database lookup warning:", dbError.message);
    }

    if (!paymentRecord) {
      return NextResponse.json({ error: "Order not found." }, { status: 404 });
    }

    if (paymentRecord.user_id !== user.id) {
      return NextResponse.json(
        { error: "Forbidden: You do not have permission to access this order." },
        { status: 403 }
      );
    }

    let subscriptionGranted = Boolean(paymentRecord.metadata?.subscription_granted);

    // =========================================================================
    // DODO PAYMENTS STATUS VERIFICATION
    // =========================================================================
    if (paymentRecord.gateway === "dodo") {
      let dodoSession: {
        id?: string;
        payment_id?: string | null;
        payment_status?: string | null;
      } | null = null;

      if (paymentRecord.status !== "paid" && paymentRecord.payment_session_id) {
        try {
          dodoSession = await fetchDodoCheckoutSession(paymentRecord.payment_session_id);
        } catch (dodoErr: unknown) {
          console.warn(
            `[order-status] Could not fetch live Dodo session for ${orderId}:`,
            dodoErr instanceof Error ? dodoErr.message : dodoErr
          );
        }
      }

      const orderStatus =
        paymentRecord.status === "paid"
          ? "PAID"
          : dodoSession?.payment_status
          ? mapDodoStatus(dodoSession.payment_status)
          : paymentRecord.status?.toUpperCase() || "PENDING";

      if (orderStatus === "PAID") {
        let verified = paymentRecord.status === "paid";
        let livePayment: Record<string, unknown> | null = null;

        if (!verified && dodoSession?.payment_id) {
          try {
            const p = await fetchDodoPayment(dodoSession.payment_id);
            livePayment = p as unknown as Record<string, unknown>;
            const expectedProductId =
              typeof paymentRecord.metadata?.dodo_product_id === "string"
                ? paymentRecord.metadata.dodo_product_id
                : "";
            const productCart = Array.isArray(p.product_cart) ? p.product_cart : null;
            const productMatches =
              !expectedProductId ||
              !productCart ||
              productCart.length === 0 ||
              productCart.some((item) => item?.product_id === expectedProductId);

            verified = p.status === "succeeded" && productMatches;
          } catch (payErr: unknown) {
            console.warn(
              `[order-status] Could not verify Dodo payment ${dodoSession.payment_id}:`,
              payErr instanceof Error ? payErr.message : payErr
            );
          }
        } else if (!verified && dodoSession?.payment_status === "succeeded") {
          verified = true;
        }

        if (verified) {
          if (paymentRecord.status !== "paid") {
            const { error } = await admin
              .from("payments")
              .update({
                status: "paid",
                updated_at: new Date().toISOString(),
                raw_response: livePayment || dodoSession || paymentRecord.raw_response,
                metadata: {
                  ...(paymentRecord.metadata || {}),
                  ...(dodoSession?.payment_id
                    ? { dodo_payment_id: dodoSession.payment_id }
                    : {}),
                },
              })
              .eq("order_id", orderId)
              .or("status.neq.paid,status.is.null");
            if (error) throw error;
          }

          let planId: string | undefined = paymentRecord.metadata?.plan_id;
          if (!planId) {
            const match = orderId.match(/^dodo_([a-zA-Z0-9-]+)_\d+_/);
            if (match?.[1]) planId = match[1];
          }

          if (paymentRecord.user_id && planId && !subscriptionGranted) {
            const grantResult = await grantPairSubscription({
              userId: paymentRecord.user_id,
              planId,
              orderId,
            });
            subscriptionGranted = grantResult.success;
            if (!grantResult.success) {
              console.warn(
                `[order-status] Subscription grant incomplete for ${orderId}:`,
                grantResult.message
              );
            }
          }
        }
      } else if ((orderStatus === "FAILED" || orderStatus === "CANCELLED") && paymentRecord.status === "pending") {
        await admin
          .from("payments")
          .update({
            status: orderStatus === "CANCELLED" ? "cancelled" : "failed",
            updated_at: new Date().toISOString(),
            raw_response: dodoSession || paymentRecord.raw_response,
          })
          .eq("order_id", orderId)
          .eq("status", "pending");
      }

      if (orderStatus === "PAID" && !subscriptionGranted) {
        return NextResponse.json(
          { error: "Payment received. Access is pending. Check again shortly." },
          { status: 503 }
        );
      }

      return NextResponse.json(
        {
          order_id: orderId,
          gateway: "dodo",
          order_status: orderStatus,
          subscription_granted: subscriptionGranted,
          amount: paymentRecord.amount,
          currency: paymentRecord.currency || "INR",
          payment_session_id: paymentRecord.payment_session_id,
          created_at: paymentRecord.created_at,
        },
        { headers: { "Cache-Control": "private, no-store" } }
      );
    }

    // =========================================================================
    // CASHFREE STATUS VERIFICATION
    // =========================================================================
    let cashfreeData: {
      order_status?: string;
      order_amount?: number;
      order_currency?: string;
    } | null = null;
    try {
      cashfreeData = await fetchCashfreeOrder(orderId);
    } catch (cfErr: unknown) {
      console.warn(
        `[order-status] Could not fetch live order ${orderId} from Cashfree API:`,
        cfErr instanceof Error ? cfErr.message : cfErr
      );
    }

    const orderStatus =
      paymentRecord.status === "paid" ? "PAID" : cashfreeData?.order_status || paymentRecord.status || "PENDING";

    if (orderStatus === "PAID" || orderStatus === "SUCCESS") {
      const incomingAmount = Number(cashfreeData?.order_amount);
      const expectedAmount = Number(paymentRecord.amount);
      const incomingCurrency = String(
        cashfreeData?.order_currency || paymentRecord.currency || "INR"
      ).toUpperCase();
      const expectedCurrency = String(paymentRecord.currency || "INR").toUpperCase();

      const amountValid =
        paymentRecord.status === "paid" ||
        (Number.isFinite(incomingAmount) &&
          expectedAmount > 0 &&
          incomingAmount === expectedAmount);
      const currencyValid = !expectedCurrency || incomingCurrency === expectedCurrency;

      if (amountValid && currencyValid) {
        if (paymentRecord.status !== "paid") {
          const { error } = await admin
            .from("payments")
            .update({
              status: "paid",
              updated_at: new Date().toISOString(),
              raw_response: cashfreeData || paymentRecord.raw_response,
            })
            .eq("order_id", orderId)
            .or("status.neq.paid,status.is.null");
          if (error) throw error;
        }

        let planId: string | undefined = paymentRecord.metadata?.plan_id;
        if (!planId) {
          const orderIdParts = orderId.match(/^cf_([a-zA-Z0-9-]+)_\d+_/);
          if (orderIdParts?.[1]) planId = orderIdParts[1];
        }

        if (paymentRecord.user_id && planId && !subscriptionGranted) {
          const grantResult = await grantPairSubscription({
            userId: paymentRecord.user_id,
            planId,
            orderId,
          });
          subscriptionGranted = grantResult.success;
          if (!grantResult.success) {
            console.warn(
              `[order-status] Subscription grant incomplete for ${orderId}:`,
              grantResult.message
            );
          }
        }
      } else {
        console.error(
          `[order-status] Payment integrity mismatch for ${orderId}: amount=${incomingAmount}/${expectedAmount} currency=${incomingCurrency}/${expectedCurrency}`
        );
      }
    }

    if (["PAID", "SUCCESS"].includes(orderStatus) && !subscriptionGranted) {
      return NextResponse.json({ error: "Payment received. Access is pending. Check again shortly." }, { status: 503 });
    }
    return NextResponse.json(
      {
        order_id: orderId,
        gateway: "cashfree",
        order_status: orderStatus,
        subscription_granted: subscriptionGranted,
        amount: cashfreeData?.order_amount || paymentRecord.amount,
        currency: cashfreeData?.order_currency || paymentRecord.currency || "INR",
        payment_session_id: paymentRecord.payment_session_id,
        created_at: paymentRecord.created_at,
      },
      { headers: { "Cache-Control": "private, no-store" } }
    );
  } catch (err) {
    console.error("[order-status exception]:", err);
    return NextResponse.json(
      { error: "Internal server error fetching order status" },
      { status: 500 }
    );
  }
}
