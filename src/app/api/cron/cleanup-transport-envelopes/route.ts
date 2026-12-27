import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { verifyCronAuth } from "@/lib/server/auth";

export const dynamic = "force-dynamic";
export const revalidate = 0;

async function executeEnvelopeCleanup(request: Request) {
  try {
    // Enforce Bearer Authorization header only (never accept secrets in URL query logs)
    const auth = verifyCronAuth(request, { allowQueryKey: false });
    if (!auth.ok) {
      return NextResponse.json(
        { success: false, error: auth.error },
        { status: auth.status }
      );
    }

    const supabase = createAdminClient();
    const cutoff48h = new Date(Date.now() - 48 * 60 * 60 * 1000).toISOString();

    // Use invite_issued_at (fallback to created_at when null) so freshly regenerated invites aren't wiped!
    const { data: pendingPairs, error: pendingErr } = await supabase
      .from("pairs")
      .select("id, created_at, invite_issued_at, status")
      .eq("status", "pending")
      .or(`invite_issued_at.lt.${cutoff48h},and(invite_issued_at.is.null,created_at.lt.${cutoff48h})`);

    if (pendingErr) throw pendingErr;

    const { data: activePairs, error: activeErr } = await supabase
      .from("pairs")
      .select("id, created_at, status, invite_verifier")
      .eq("status", "active")
      .not("invite_verifier", "is", null)
      .lt("created_at", cutoff48h);

    if (activeErr) throw activeErr;

    const LEGACY_TRANSPORT_UNTIL = process.env.LEGACY_TRANSPORT_UNTIL
      ? parseInt(process.env.LEGACY_TRANSPORT_UNTIL, 10)
      : Date.parse("2026-11-20T00:00:00Z");

    const shouldPruneLegacy = Date.now() >= LEGACY_TRANSPORT_UNTIL;

    const transportPathsToDelete: string[] = [];
    const legacyPathsToDelete: string[] = [];

    for (const pair of [...(pendingPairs || []), ...(activePairs || [])]) {
      const transportPath = `${pair.id}/transport-envelope.json`;
      let isV4CodeTransport = false;
      if (pair.status === "active") {
        try {
          const dl = await supabase.storage.from("memories").download(transportPath);
          if (dl.data) {
            const parsed = JSON.parse(await dl.data.text());
            if (parsed?.v === 4 && parsed?.type === "code_transport") {
              isV4CodeTransport = true;
            }
          }
        } catch {
          // Proceed with cleanup if missing or unreadable
        }
      }
      if (!isV4CodeTransport) {
        transportPathsToDelete.push(transportPath);
      }
      if (shouldPruneLegacy) {
        legacyPathsToDelete.push(`${pair.id}/vault-envelope.json`);
      }
    }

    let deletedTransportCount = 0;
    let deletedLegacyCount = 0;

    for (let i = 0; i < transportPathsToDelete.length; i += 50) {
      const chunk = transportPathsToDelete.slice(i, i + 50);
      const { data, error } = await supabase.storage.from("memories").remove(chunk);
      if (!error && data) {
        deletedTransportCount += data.length;
      }
    }

    if (shouldPruneLegacy && legacyPathsToDelete.length > 0) {
      for (let i = 0; i < legacyPathsToDelete.length; i += 50) {
        const chunk = legacyPathsToDelete.slice(i, i + 50);
        const { data, error } = await supabase.storage.from("memories").remove(chunk);
        if (!error && data) {
          deletedLegacyCount += data.length;
        }
      }
    }

    return NextResponse.json({
      success: true,
      summary: {
        pendingPairsExamined: pendingPairs?.length || 0,
        activePairsExamined: activePairs?.length || 0,
        transportEnvelopesPruned: deletedTransportCount,
        legacyEnvelopesPruned: deletedLegacyCount,
        pruneLegacyEnabled: shouldPruneLegacy,
        executedAt: new Date().toISOString(),
      },
    });
  } catch (err) {
    console.error("[Cron Envelope Cleanup] Execution error:", err);
    return NextResponse.json(
      { success: false, error: "Internal server error." },
      { status: 500 }
    );
  }
}

export async function GET(request: Request) {
  return executeEnvelopeCleanup(request);
}

export async function POST(request: Request) {
  return executeEnvelopeCleanup(request);
}
