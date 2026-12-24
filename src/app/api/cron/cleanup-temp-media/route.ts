import { finishCleanup } from "@/lib/server/storage-cleanup";
import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { verifyCronAuth } from "@/lib/server/auth";

async function runCleanup(request: Request) {
  try {
    const auth = verifyCronAuth(request);
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const supabase = createAdminClient();

    const jobs = await supabase.from("pair_cleanup_queue").select("pair_id").order("created_at").limit(10);
    if (jobs.error && jobs.error.code !== "PGRST205") throw jobs.error;
    let failed = false;
    for (const job of jobs.data ?? []) {
      if (!await finishCleanup(supabase, job.pair_id)) failed = true;
    }
    if (failed) throw new Error("Cleanup needs retry.");
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - 30);
    const cutoffIso = cutoffDate.toISOString();

    const { data: oldEntries, error: fetchErr } = await supabase
      .from("snap_hunt_entries")
      .select("id, photo_url, submitted_at")
      .lt("submitted_at", cutoffIso);

    if (fetchErr) throw fetchErr;

    if (!oldEntries || oldEntries.length === 0) {
      return NextResponse.json({
        success: true,
        message: "No expired temporary media found.",
        deletedCount: 0,
      });
    }

    const { data: savedMoments, error: momentsErr } = await supabase
      .from("shared_moments")
      .select("photo_url")
      .not("photo_url", "is", null);

    if (momentsErr) throw momentsErr;

    const savedPhotoUrls = new Set(
      (savedMoments || []).map((m: { photo_url: string | null }) => m.photo_url)
    );

    const toDeleteEntries = oldEntries.filter(
      (entry: { id: string; photo_url: string | null }) =>
        entry.photo_url && !savedPhotoUrls.has(entry.photo_url)
    );
    const pathsToDelete = toDeleteEntries
      .map((e: { photo_url: string | null }) => e.photo_url)
      .filter((p): p is string => Boolean(p));

    if (pathsToDelete.length === 0) {
      return NextResponse.json({
        success: true,
        message: "All expired media was explicitly saved to Moments. None deleted.",
        deletedCount: 0,
      });
    }

    const { error: removeErr } = await supabase.storage
      .from("memories")
      .remove(pathsToDelete);

    if (removeErr) {
      throw removeErr;
    }

    const idsToDelete = toDeleteEntries.map((e: { id: string }) => e.id);
    const { error: deleteDbErr } = await supabase
      .from("snap_hunt_entries")
      .delete()
      .in("id", idsToDelete);

    if (deleteDbErr) throw deleteDbErr;

    return NextResponse.json({
      success: true,
      message: `Successfully cleaned up ${pathsToDelete.length} expired temporary photos older than 30 days.`,
      deletedCount: pathsToDelete.length,
    });
  } catch (err) {
    console.error("Cron cleanup error:", err);
    return NextResponse.json(
      { error: "Failed to execute media cleanup" },
      { status: 500 }
    );
  }
}

export async function GET(request: Request) {
  return runCleanup(request);
}

export async function POST(request: Request) {
  return runCleanup(request);
}
