import { createAdminClient } from "@/lib/supabase/admin";
import { hasPlusAccess } from "@/lib/entitlements";

export interface TrialEligibilityResult {
  eligible: boolean;
  reason?: string;
  trialEndsAt?: string | null;
  daysRemaining?: number | null;
}

/**
 * Checks if a couple is eligible for the 7-day free trial.
 * Enforces one trial per couple ever, blocks downgrading paid Plus/Forever pairs,
 * and checks historical trial records for BOTH user_a_id and user_b_id.
 */
export async function checkTrialEligibility(
  pairId: string,
  userAId: string,
  userBId?: string | null
): Promise<TrialEligibilityResult> {
  if (!pairId) {
    return { eligible: false, reason: "No active room found." };
  }

  try {
    const admin = createAdminClient();

    const { data: pair, error: pairErr } = await admin
      .from("pairs")
      .select(
        "trial_used, trial_ends_at, subscription_tier, subscription_status, subscription_expires_at, subscription_order_id"
      )
      .eq("id", pairId)
      .maybeSingle();

    if (pairErr || !pair) {
      return { eligible: false, reason: "Pair record not found." };
    }

    // Never downgrade an already paid Plus or Forever couple into a 7-day trial
    if (
      pair.subscription_tier === "forever" ||
      (pair.subscription_order_id && hasPlusAccess(pair))
    ) {
      return {
        eligible: false,
        reason: "Your couple already has an active Pairfect Plus pass.",
      };
    }

    if (pair.trial_used) {
      if (pair.trial_ends_at && new Date(pair.trial_ends_at).getTime() > Date.now()) {
        const diffMs = new Date(pair.trial_ends_at).getTime() - Date.now();
        const daysRemaining = Math.max(1, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));
        return {
          eligible: false,
          reason: `Your 7-day free trial is currently active (${daysRemaining} day${
            daysRemaining > 1 ? "s" : ""
          } remaining).`,
          trialEndsAt: pair.trial_ends_at,
          daysRemaining,
        };
      }
      return {
        eligible: false,
        reason: "Your couple has already used the 7-day free trial.",
      };
    }

    // Anti-abuse check across BOTH partners (deduplicated)
    const userIds = Array.from(new Set([userAId, userBId].filter(Boolean) as string[]));
    if (userIds.length > 0) {
      const { data: history, error: histErr } = await admin
        .from("pair_trial_history")
        .select("id, started_at, expires_at")
        .or(`user_a_id.in.(${userIds.join(",")}),user_b_id.in.(${userIds.join(",")})`)
        .limit(1);

      if (!histErr && history && history.length > 0) {
        return {
          eligible: false,
          reason: "One or both partners have previously redeemed a 7-day trial in another room.",
        };
      }
    }

    return { eligible: true };
  } catch (err) {
    console.error("[checkTrialEligibility] Exception:", err);
    return { eligible: false, reason: "Unable to verify trial eligibility." };
  }
}

/**
 * Atomically activates the 7-day free trial for a couple.
 */
export async function startPairTrial(
  pairId: string,
  userAId: string,
  userBId?: string | null
): Promise<{ success: boolean; error?: string; trialEndsAt?: string }> {
  const eligibility = await checkTrialEligibility(pairId, userAId, userBId);
  if (!eligibility.eligible) {
    return { success: false, error: eligibility.reason || "Not eligible for free trial." };
  }

  try {
    const admin = createAdminClient();
    const now = new Date();
    const trialEndsAt = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
    const trialEndsISO = trialEndsAt.toISOString();

    // Atomic conditional update: only activate if trial_used is false AND not already paid
    const { data: updatedPair, error: updateErr } = await admin
      .from("pairs")
      .update({
        trial_used: true,
        trial_started_at: now.toISOString(),
        trial_ends_at: trialEndsISO,
        subscription_tier: "plus",
        subscription_status: "active",
        subscription_expires_at: trialEndsISO,
        subscription_updated_at: now.toISOString(),
      })
      .eq("id", pairId)
      .eq("trial_used", false)
      .is("subscription_order_id", null)
      .neq("subscription_tier", "forever")
      .select("id")
      .maybeSingle();

    if (updateErr) {
      console.error("[startPairTrial] pairs update error:", updateErr);
      return { success: false, error: "Failed to activate trial." };
    }

    if (!updatedPair) {
      return {
        success: false,
        error: "Your couple is already on Plus or has already activated a trial.",
      };
    }

    // Record BOTH partners accurately in permanent anti-abuse audit table
    await admin.from("pair_trial_history").insert({
      pair_id: pairId,
      user_a_id: userAId,
      user_b_id: userBId || null,
      started_at: now.toISOString(),
      expires_at: trialEndsISO,
      status: "active",
    });

    return { success: true, trialEndsAt: trialEndsISO };
  } catch (err) {
    console.error("[startPairTrial] Exception:", err);
    return { success: false, error: "Internal error activating trial." };
  }
}

/**
 * Daily cron sweeper to expire lapsed trials back to Free tier.
 */
export async function expireLapsedTrials(): Promise<{ expiredCount: number; error?: string }> {
  try {
    const admin = createAdminClient();

    const { data: rpcCount, error: rpcErr } = await admin.rpc("expire_lapsed_trials");
    if (!rpcErr && typeof rpcCount === "number") {
      return { expiredCount: rpcCount };
    }

    const nowISO = new Date().toISOString();
    const { data: expiredPairs, error: findErr } = await admin
      .from("pairs")
      .select("id")
      .eq("subscription_status", "active")
      .eq("subscription_tier", "plus")
      .eq("trial_used", true)
      .is("subscription_order_id", null)
      .lte("trial_ends_at", nowISO);

    if (findErr || !expiredPairs || expiredPairs.length === 0) {
      return { expiredCount: 0 };
    }

    const pairIds = expiredPairs.map((p) => p.id);
    const { error: updateErr } = await admin
      .from("pairs")
      .update({
        subscription_tier: "free",
        subscription_status: "expired",
        subscription_updated_at: nowISO,
      })
      .in("id", pairIds);

    if (updateErr) {
      console.error("[expireLapsedTrials] fallback update error:", updateErr);
      return { expiredCount: 0, error: updateErr.message };
    }

    await admin
      .from("pair_trial_history")
      .update({ status: "expired" })
      .in("pair_id", pairIds)
      .eq("status", "active");

    return { expiredCount: pairIds.length };
  } catch (err: unknown) {
    console.error("[expireLapsedTrials] Exception:", err);
    return {
      expiredCount: 0,
      error: err instanceof Error ? err.message : "Unknown error",
    };
  }
}
