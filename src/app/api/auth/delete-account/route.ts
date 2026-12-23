import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { purgePairStorage } from "@/lib/server/storage-cleanup";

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

    // 1. Clear any foreign key references where ON DELETE CASCADE is missing
    try {
      await adminClient
        .from("pairs")
        .update({ purge_requested_by: null })
        .eq("purge_requested_by", user.id);
    } catch (clearErr) {
      console.warn("[DeleteAccount] Clear purge_requested_by warning:", clearErr);
    }

    // 2. Fetch all pairs user belongs to (pending or active or unlinked)
    const { data: pairsList, error: pairErr } = await adminClient
      .from("pairs")
      .select("id, user_a_id, user_b_id, status")
      .or(`user_a_id.eq.${user.id},user_b_id.eq.${user.id}`);

    if (pairErr) {
      console.warn("[DeleteAccount] Error querying pairs:", pairErr);
    }

    if (pairsList && pairsList.length > 0) {
      for (const p of pairsList) {
        const isUserA = p.user_a_id === user.id;
        const otherUserId = isUserA ? p.user_b_id : p.user_a_id;

        if (!otherUserId) {
          // Sole user in pair: purge all storage (strips, whispers, booth, envelopes) and delete pair
          await purgePairStorage(adminClient, p.id);
          await adminClient.from("pairs").delete().eq("id", p.id);
        } else {
          // Partner still exists: decouple gracefully without destroying partner account
          if (isUserA) {
            await adminClient
              .from("pairs")
              .update({
                user_a_id: otherUserId,
                user_b_id: null,
                status: "unlinked",
              })
              .eq("id", p.id);
          } else {
            await adminClient
              .from("pairs")
              .update({
                user_b_id: null,
                status: "unlinked",
              })
              .eq("id", p.id);
          }
        }
      }
    }

    // 3. Remove user avatars from storage
    try {
      await adminClient.storage.from("avatars").remove([
        `${user.id}`,
        `${user.id}.png`,
        `${user.id}.jpg`,
        `${user.id}.webp`,
      ]);
    } catch (avatarErr) {
      console.warn("[DeleteAccount] Avatar removal warning:", avatarErr);
    }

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
