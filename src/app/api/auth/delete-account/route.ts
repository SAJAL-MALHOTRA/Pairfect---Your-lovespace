import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { deletePair } from "@/lib/server/storage-cleanup";

export async function POST() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authErr,
    } = await supabase.auth.getUser();

    if (authErr || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    let adminClient;
    try {
      adminClient = createAdminClient();
    } catch (adminInitErr) {
      console.error("[DeleteAccount] Admin client init failed:", adminInitErr);
      return NextResponse.json(
        { error: "Account deletion is temporarily unavailable." },
        { status: 503 }
      );
    }

    // 1. Clear any stray purge_requested_by FK references (no ON DELETE SET NULL on migration_v28)
    const { error: clearPurgeErr } = await adminClient
      .from("pairs")
      .update({ purge_requested_by: null })
      .eq("purge_requested_by", user.id);
    if (clearPurgeErr) throw clearPurgeErr;

    // 2. Fetch all pairs user belongs to (pending or active or unlinked)
    const { data: pairsList, error: pairErr } = await adminClient
      .from("pairs")
      .select("id, user_a_id, user_b_id, status")
      .or(`user_a_id.eq.${user.id},user_b_id.eq.${user.id}`);

    if (pairErr) throw pairErr;
    for (const p of pairsList ?? []) {
      const other = p.user_a_id === user.id ? p.user_b_id : p.user_a_id;
      if (!other) {
        await deletePair(adminClient, p.id, user.id, true);
      } else {
        const { error } = await adminClient.from("pairs")
          .update({ user_a_id: other, user_b_id: null, status: "unlinked", purge_requested_by: null })
          .eq("id", p.id).eq("user_a_id", p.user_a_id).eq("user_b_id", p.user_b_id).select("id").single();
        if (error) throw error;
      }
    }
    const { error: avatarError } = await adminClient.storage.from("avatars").remove(
      ["", ".png", ".jpg", ".webp"].map(ext => user.id + ext)
    );
    const isMissingAvatarBucket =
      avatarError &&
      ((avatarError as { statusCode?: string | number }).statusCode === "404" ||
        (avatarError as { statusCode?: string | number }).statusCode === 404 ||
        /bucket not found/i.test(avatarError.message || ""));
    if (avatarError && !isMissingAvatarBucket) throw avatarError;

    // 4. Delete the user from auth.users (cascades to public.users and all user-owned rows)
    const { error: deleteUserErr } = await adminClient.auth.admin.deleteUser(user.id);
    if (deleteUserErr) {
      console.error("[DeleteAccount] Failed to delete auth user:", deleteUserErr);
      return NextResponse.json(
        { error: "Failed to delete user account" },
        { status: 500 }
      );
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("[DeleteAccount] Unexpected error:", err);
    return NextResponse.json({ error: "Failed to delete account" }, { status: 500 });
  }
}
