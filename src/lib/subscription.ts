import { createAdminClient } from "@/lib/supabase/admin";
import { getPlan, PaymentPlan } from "@/lib/plans";

export interface GrantSubscriptionParams {
  userId: string;
  planId: string;
  orderId: string;
}

export interface GrantSubscriptionResult {
  success: boolean;
  message: string;
  pairId?: string;
  tier?: "plus" | "forever";
  expiresAt?: string | null;
  alreadyProcessed?: boolean;
}

/**
 * Atomic, idempotent subscription entitlement granting engine.
 * Attaches the purchased membership to the couple's active pair_id so both partners get Plus.
 */
export async function grantPairSubscription({
  userId,
  planId,
  orderId,
}: GrantSubscriptionParams): Promise<GrantSubscriptionResult> {
  try {
    const plan: PaymentPlan | null = getPlan(planId);
    if (!plan) {
      return { success: false, message: `Invalid plan_id '${planId}' provided.` };
    }

    if (plan.isTestPlan) {
      const isTestAllowed =
        process.env.ENABLE_MICRO_TEST_PASS === "true" ||
        process.env.NODE_ENV !== "production";

      if (!isTestAllowed) {
        console.warn(
          `[grantPairSubscription] Blocked test pass '${planId}' for order ${orderId} in production.`
        );
        return {
          success: false,
          message: "Test verification orders do not grant production subscription access.",
        };
      }
    }

    const admin = createAdminClient();

    const result = await admin.rpc("fulfil_pair_order", {
      order_ref: orderId, actor: userId, plan_ref: plan.id,
      days: plan.durationDays, lifetime: plan.tier === "forever",
    });
    if (result.error?.code !== "PGRST202") {
      return result.data === true && !result.error
        ? { success: true, message: "Subscription confirmed." }
        : { success: false, message: "Subscription pending." };
    }
    // Compatibility until migration 53 is installed.
    const { data: pairs, error: pairLookupErr } = await admin
      .from("pairs")
      .select("*")
      .eq("status", "active")
      .or(`user_a_id.eq.${userId},user_b_id.eq.${userId}`)
      .order("created_at", { ascending: false })
      .limit(1);

    if (pairLookupErr) {
      console.error("[grantPairSubscription] Error querying pairs table:", pairLookupErr);
      return { success: false, message: "Database error querying pair record." };
    }

    const pair = pairs?.[0];
    if (!pair) {
      console.warn(`[grantPairSubscription] No active pair found for user ${userId}.`);
      return {
        success: false,
        message: "User does not belong to an active pair.",
      };
    }

    // Strict idempotency check #1: already stamped on the pair
    if (pair.subscription_order_id === orderId) {
      return {
        success: true,
        alreadyProcessed: true,
        pairId: pair.id,
        tier: pair.subscription_tier,
        expiresAt: pair.subscription_expires_at,
        message: "Order already granted to this pair.",
      };
    }

    // Strict idempotency check #2: check payment metadata
    const { data: paymentRecord, error: paymentError } = await admin
      .from("payments")
      .select("id, metadata")
      .eq("order_id", orderId)
      .maybeSingle();

    if (paymentError || !paymentRecord || (paymentRecord.metadata?.pair_id && paymentRecord.metadata.pair_id !== pair.id)) {
      return { success: false, message: "Cannot confirm this order." };
    }
    if (paymentRecord?.metadata?.subscription_granted) {
      return {
        success: true,
        alreadyProcessed: true,
        pairId: pair.id,
        message: "Order already processed according to payment record.",
      };
    }

    // Calculate new tier & expiry
    const currentTier = pair.subscription_tier || "free";
    const currentExpiryMs = pair.subscription_expires_at
      ? new Date(pair.subscription_expires_at).getTime()
      : 0;
    const now = Date.now();

    let newTier: "plus" | "forever" = "plus";
    let newExpiresAt: Date | null = null;

    if (currentTier === "forever" || plan.tier === "forever") {
      newTier = "forever";
      newExpiresAt = null;
    } else {
      newTier = "plus";
      const durationMs = (plan.durationDays || 30) * 24 * 60 * 60 * 1000;
      newExpiresAt =
        currentExpiryMs > now
          ? new Date(currentExpiryMs + durationMs)
          : new Date(now + durationMs);
    }

    const expiresAtIso = newExpiresAt ? newExpiresAt.toISOString() : null;

    // Atomic conditional update on pair: only update if subscription_order_id isn't already this orderId
    const { data: updatedPair, error: updateErr } = await admin
      .from("pairs")
      .update({
        subscription_tier: newTier,
        subscription_status: "active",
        subscription_expires_at: expiresAtIso,
        subscription_order_id: orderId,
        subscription_updated_at: new Date().toISOString(),
      })
      .eq("id", pair.id)
      .or(`subscription_order_id.neq.${orderId},subscription_order_id.is.null`)
      .select("id")
      .maybeSingle();

    if (updateErr) {
      console.error(`[grantPairSubscription] Failed to update pair ${pair.id}:`, updateErr);
      return { success: false, message: "Failed to update pair subscription." };
    }

    if (!updatedPair) {
      return {
        success: true,
        alreadyProcessed: true,
        pairId: pair.id,
        message: "Order already granted by concurrent worker.",
      };
    }

    // Record grant metadata on payments table
    const { error: stampError } = await admin
      .from("payments")
      .update({
        metadata: {
          ...(paymentRecord?.metadata || {}),
          subscription_granted: true,
          granted_at: new Date().toISOString(),
          pair_id: pair.id,
          tier: newTier,
          expires_at: expiresAtIso,
        },
      })
      .eq("order_id", orderId);
    if (stampError) return { success: false, message: "Subscription pending." };

    return {
      success: true,
      pairId: pair.id,
      tier: newTier,
      expiresAt: expiresAtIso,
      message: `Granted ${newTier} pass to pair. Both partners unlocked!`,
    };
  } catch (err: unknown) {
    console.error("[grantPairSubscription] Unexpected error:", err);
    return {
      success: false,
      message: "An unexpected error occurred granting subscription.",
    };
  }
}
