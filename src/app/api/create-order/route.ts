import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getPlan } from "@/lib/plans";
import { createCashfreeOrder, getResolvedCashfreeEnv, findEnvVar } from "@/lib/cashfree";
import {
  createDodoCheckoutSession,
  getActivePaymentGateway,
  getDodoApiKey,
  getDodoProductId,
  getResolvedDodoEnv,
} from "@/lib/dodo";
import { resolveRequestUser } from "@/lib/server/auth";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const CANONICAL_ORIGIN = "https://pairfect.site";
const ALLOWED_RETURN_ORIGINS = new Set([
  "https://pairfect.site",
  "https://www.pairfect.site",
  "http://localhost:3000",
  "http://127.0.0.1:3000",
]);

function resolveReturnBaseUrl(request: Request, isProd: boolean): string {
  const configured = process.env.NEXT_PUBLIC_BASE_URL?.trim().replace(/\/+$/, "");
  if (
    configured &&
    configured.startsWith("https://") &&
    !configured.includes("www.pairfect.site")
  ) {
    return configured;
  }

  const originHeader = request.headers.get("origin")?.trim().replace(/\/+$/, "");
  if (!isProd && originHeader && ALLOWED_RETURN_ORIGINS.has(originHeader)) {
    return originHeader;
  }

  return CANONICAL_ORIGIN;
}

function summarizeGatewayError(err: unknown): Record<string, unknown> {
  if (!err || typeof err !== "object") {
    return { message: String(err) };
  }
  const e = err as {
    name?: string;
    message?: string;
    code?: string;
    status?: number;
    response?: { status?: number; data?: Record<string, unknown> };
  };
  return {
    name: e.name,
    message: e.message,
    code: e.code,
    status: e.status ?? e.response?.status,
    gatewayCode: e.response?.data?.code,
    gatewayType: e.response?.data?.type,
    gatewayMessage: e.response?.data?.message,
  };
}

const rateLimitMap = new Map<string, number[]>();
const WINDOW_MS = 60 * 1000;
const MAX_REQUESTS = 5;

function isRateLimited(userId: string): boolean {
  const now = Date.now();
  const timestamps = (rateLimitMap.get(userId) || []).filter(
    (t) => now - t < WINDOW_MS
  );

  if (timestamps.length >= MAX_REQUESTS) {
    rateLimitMap.set(userId, timestamps);
    return true;
  }

  timestamps.push(now);
  rateLimitMap.set(userId, timestamps);

  if (rateLimitMap.size > 5000) {
    for (const [key, times] of rateLimitMap.entries()) {
      const valid = times.filter((t) => now - t < WINDOW_MS);
      if (valid.length === 0) {
        rateLimitMap.delete(key);
      } else {
        rateLimitMap.set(key, valid);
      }
    }
  }

  return false;
}

export async function POST(request: Request) {
  try {
    // 1. Authenticate user server-side
    const user = await resolveRequestUser(request);

    if (!user) {
      return NextResponse.json(
        { error: "Unauthorized. You must be signed in to create an order." },
        { status: 401 }
      );
    }

    // 2. Per-user Rate Limiting
    const slot = await createAdminClient().rpc("take_request_slot", { actor: user.id, purpose: "order" });
    if (slot.error && slot.error.code !== "PGRST202") return NextResponse.json({ error: "Please try again shortly." }, { status: 503 });
    if (slot.error ? isRateLimited(user.id) : slot.data !== true) {
      return NextResponse.json(
        {
          error:
            "Too many order creation requests. Please wait a moment before trying again.",
        },
        { status: 429 }
      );
    }

    // 3. Parse request payload
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json(
        { error: "Invalid JSON body provided." },
        { status: 400 }
      );
    }

    const { plan_id, phone, customer_name } = body as Record<string, unknown>;

    // 4. Server-Side Price Validation: resolve strictly from plan catalog
    if (!plan_id || typeof plan_id !== "string") {
      return NextResponse.json(
        { error: "plan_id is required. Price cannot be specified by the client." },
        { status: 400 }
      );
    }

    const plan = getPlan(plan_id);
    if (!plan) {
      return NextResponse.json(
        { error: "Invalid plan selected. Please choose a valid Pairfect plan." },
        { status: 400 }
      );
    }

    // 4b. Block ₹1 test plan in production unless explicitly enabled
    if (plan.isTestPlan) {
      const testAllowed =
        process.env.ENABLE_MICRO_TEST_PASS === "true" ||
        process.env.NODE_ENV !== "production";
      if (!testAllowed) {
        return NextResponse.json(
          { error: "This test plan is unavailable in production." },
          { status: 400 }
        );
      }
    }

    // 4c. Verify user belongs to an active pair BEFORE charging real money
    const admin = createAdminClient();
    const { data: activePair, error: pairErr } = await admin
      .from("pairs")
      .select("id")
      .eq("status", "active")
      .or(`user_a_id.eq.${user.id},user_b_id.eq.${user.id}`)
      .limit(1)
      .maybeSingle();

    if (pairErr) {
      console.error("[create-order] Failed to verify active pair:", pairErr);
      return NextResponse.json(
        { error: "Could not verify your room status right now. Please try again." },
        { status: 503 }
      );
    }

    if (!activePair) {
      return NextResponse.json(
        {
          error:
            "Connect with your partner in a shared room before upgrading to Pairfect Plus so both partners unlock access right away.",
        },
        { status: 400 }
      );
    }

    const gateway = getActivePaymentGateway();
    const timestamp = Date.now();
    const randomSuffix = Math.random().toString(36).substring(2, 7);
    const resolvedCustomerName =
      typeof customer_name === "string" && customer_name.trim()
        ? customer_name.trim().slice(0, 80)
        : user.user_metadata?.display_name || "Pairfect User";

    // =========================================================================
    // GATEWAY BRANCH A: DODO PAYMENTS (PAYMENT_GATEWAY=dodo)
    // =========================================================================
    if (gateway === "dodo") {
      const dodoApiKey = getDodoApiKey();
      const productId = getDodoProductId(plan.id);
      const dodoEnv = getResolvedDodoEnv();

      if (!dodoApiKey.trim() || !productId.trim()) {
        console.error("[create-order] Missing Dodo Payments configuration:", {
          hasApiKey: Boolean(dodoApiKey.trim()),
          hasProductId: Boolean(productId.trim()),
          planId: plan.id,
        });
        return NextResponse.json(
          { error: "Payment gateway is temporarily unavailable. Please try again shortly." },
          { status: 503 }
        );
      }

      const orderId = `dodo_${plan.id}_${timestamp}_${randomSuffix}`;
      const isProd = dodoEnv === "live_mode" || process.env.NODE_ENV === "production";
      const baseUrl = resolveReturnBaseUrl(request, isProd);
      const returnUrl = `${baseUrl}/payment-status?order_id=${encodeURIComponent(orderId)}`;

      const { error: initialInsertErr } = await admin.from("payments").insert({
        user_id: user.id,
        order_id: orderId,
        payment_session_id: null,
        amount: plan.amount,
        currency: plan.currency,
        status: "pending",
        gateway: "dodo",
        customer_phone: typeof phone === "string" ? phone.slice(0, 20) : null,
        customer_email: user.email || null,
        raw_response: null,
        metadata: {
          plan_id: plan.id,
          pair_id: activePair.id,
          dodo_product_id: productId,
        },
      });

      if (initialInsertErr) {
        console.error(
          "[create-order] Aborting before Dodo call — failed to persist order:",
          initialInsertErr
        );
        return NextResponse.json(
          { error: "Could not initialize checkout order right now. Please try again." },
          { status: 500 }
        );
      }

      let dodoSession;
      try {
        dodoSession = await createDodoCheckoutSession({
          orderId,
          productId,
          customerEmail: user.email || undefined,
          customerName: resolvedCustomerName,
          returnUrl,
          metadata: {
            plan_id: plan.id,
            user_id: user.id,
            pair_id: activePair.id,
          },
        });
      } catch (dodoErr) {
        await admin
          .from("payments")
          .update({ status: "failed", updated_at: new Date().toISOString() })
          .eq("order_id", orderId);
        throw dodoErr;
      }

      if (!dodoSession?.checkout_url || !dodoSession?.session_id) {
        await admin
          .from("payments")
          .update({ status: "failed", updated_at: new Date().toISOString() })
          .eq("order_id", orderId);
        return NextResponse.json(
          { error: "Could not start checkout right now. Please try again." },
          { status: 502 }
        );
      }

      const { error: sessionUpdateErr } = await admin
        .from("payments")
        .update({
          payment_session_id: dodoSession.session_id,
          raw_response: dodoSession,
          updated_at: new Date().toISOString(),
        })
        .eq("order_id", orderId);

      if (sessionUpdateErr) {
        return NextResponse.json({ error: "Could not confirm checkout." }, { status: 503 });
      }

      return NextResponse.json({
        success: true,
        gateway: "dodo",
        order_id: orderId,
        payment_session_id: dodoSession.session_id,
        checkout_url: dodoSession.checkout_url,
        amount: plan.amount,
        currency: plan.currency,
        plan_name: plan.name,
        dodo_env: dodoEnv,
      });
    }

    // =========================================================================
    // GATEWAY BRANCH B: CASHFREE (DEFAULT / PAYMENT_GATEWAY=cashfree)
    // =========================================================================
    // 5. Pre-flight credential check (never disclose env var names to clients)
    const rawAppId = findEnvVar([
      "CASHFREE_APP_ID",
      "NEXT_PUBLIC_CASHFREE_APP_ID",
      "CASHFREE_CLIENT_ID",
      "CF_APP_ID",
      "CASHFREE_ID",
      "APP_ID",
    ]);
    const rawSecretKey = findEnvVar([
      "CASHFREE_SECRET_KEY",
      "CASHFREE_SECRET",
      "CASHFREE_API_KEY",
      "CF_SECRET_KEY",
      "CF_SECRET",
      "CASHFREE_KEY",
    ]);

    if (!rawAppId.trim() || !rawSecretKey.trim()) {
      console.error("[create-order] Missing Cashfree credentials in server runtime.");
      return NextResponse.json(
        { error: "Payment gateway is temporarily unavailable. Please try again shortly." },
        { status: 503 }
      );
    }

    // 6. Generate unique Order ID and persist pending payment record FIRST (fail closed if DB fails!)
    const orderId = `cf_${plan.id}_${timestamp}_${randomSuffix}`;

    const isProd =
      (process.env.CASHFREE_ENV || "").toLowerCase() === "production" ||
      process.env.NODE_ENV === "production";
    const baseUrl = resolveReturnBaseUrl(request, isProd);
    const returnUrl = `${baseUrl}/payment-status?order_id={order_id}`;

    const { error: initialInsertErr } = await admin.from("payments").insert({
      user_id: user.id,
      order_id: orderId,
      payment_session_id: null,
      amount: plan.amount,
      currency: plan.currency,
      status: "pending",
      gateway: "cashfree",
      customer_phone: typeof phone === "string" ? phone.slice(0, 20) : null,
      customer_email: user.email || null,
      raw_response: null,
      metadata: { plan_id: plan.id, pair_id: activePair.id },
    });

    if (initialInsertErr) {
      console.error(
        "[create-order] Aborting before gateway call — failed to persist order:",
        initialInsertErr
      );
      return NextResponse.json(
        { error: "Could not initialize checkout order right now. Please try again." },
        { status: 500 }
      );
    }

    // 7. Call Cashfree PGCreateOrder via Node SDK
    let cashfreeOrder;
    try {
      cashfreeOrder = await createCashfreeOrder({
        orderId,
        orderAmount: plan.amount,
        orderCurrency: plan.currency,
        customerId: user.id,
        customerEmail: user.email || undefined,
        customerPhone: typeof phone === "string" ? phone.slice(0, 20) : undefined,
        customerName: resolvedCustomerName,
        returnUrl,
        notes: {
          plan_id: plan.id,
          user_id: user.id,
          pair_id: activePair.id,
        },
      });
    } catch (cfErr) {
      // Mark aborted pre-gateway order failed so it stays tidy
      await admin
        .from("payments")
        .update({ status: "failed", updated_at: new Date().toISOString() })
        .eq("order_id", orderId);
      throw cfErr;
    }

    const paymentSessionId = cashfreeOrder.payment_session_id;

    // 8. Persist Cashfree session details on the already-created order row
    const { error: sessionUpdateErr } = await admin
      .from("payments")
      .update({
        payment_session_id: paymentSessionId,
        raw_response: cashfreeOrder,
        updated_at: new Date().toISOString(),
      })
      .eq("order_id", orderId);

    if (sessionUpdateErr) {
      return NextResponse.json({ error: "Could not confirm checkout." }, { status: 503 });
    }

    const { mode: cfMode } = getResolvedCashfreeEnv();

    return NextResponse.json({
      success: true,
      gateway: "cashfree",
      order_id: orderId,
      payment_session_id: paymentSessionId,
      amount: plan.amount,
      currency: plan.currency,
      plan_name: plan.name,
      cf_mode: cfMode,
    });
  } catch (err: unknown) {
    console.error("[create-order gateway error]:", summarizeGatewayError(err));
    return NextResponse.json(
      { error: "Could not start checkout right now. Please try again." },
      { status: 500 }
    );
  }
}
