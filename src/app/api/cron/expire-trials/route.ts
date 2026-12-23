import { NextResponse } from "next/server";
import { expireLapsedTrials } from "@/lib/trials";
import { verifyCronAuth } from "@/lib/server/auth";

export const dynamic = "force-dynamic";

/**
 * Daily cron endpoint to sweep and expire lapsed trials back to Free tier.
 * Always fails closed (503) when CRON_SECRET is not configured, and requires Bearer auth.
 */
async function handleExpire(req: Request) {
  try {
    const auth = verifyCronAuth(req, { allowQueryKey: false });
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const result = await expireLapsedTrials();

    return NextResponse.json({
      success: true,
      timestamp: new Date().toISOString(),
      expiredCouplesCount: result.expiredCount,
      error: result.error || null,
    });
  } catch (err) {
    console.error("[api/cron/expire-trials] Error:", err);
    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    );
  }
}

export async function GET(req: Request) {
  return handleExpire(req);
}

export async function POST(req: Request) {
  return handleExpire(req);
}
