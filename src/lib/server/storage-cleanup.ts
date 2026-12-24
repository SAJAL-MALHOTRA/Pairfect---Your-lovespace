import type { SupabaseClient } from "@supabase/supabase-js";

const PAGE_SIZE = 100;

async function collectPrefixPaths(
  admin: SupabaseClient,
  bucket: string,
  prefix: string,
  outFiles: string[],
  depth = 0
): Promise<void> {
  if (depth > 32) throw new Error("Unexpected storage depth");
  let offset = 0;

  while (true) {
    const { data: entries, error } = await admin.storage
      .from(bucket)
      .list(prefix, { limit: PAGE_SIZE, offset });

    if (error) {
      console.warn(`[StorageCleanup] Failed to list ${bucket}/${prefix} (offset ${offset}):`, error.message);
      throw error;
    }

    if (!entries || entries.length === 0) break;

    const subFolders: string[] = [];
    for (const entry of entries) {
      if (!entry.name) continue;
      const fullPath = `${prefix}/${entry.name}`;
      // Supabase Storage folder placeholders have id === null or metadata === null
      if (entry.id == null || entry.metadata === null) {
        subFolders.push(fullPath);
      } else {
        outFiles.push(fullPath);
      }
    }

    for (const sub of subFolders) {
      await collectPrefixPaths(admin, bucket, sub, outFiles, depth + 1);
    }

    if (entries.length < PAGE_SIZE) break;
    offset += PAGE_SIZE;
  }
}

/**
 * Paginated recursive purge of all private encrypted media stored under a pair's prefix
 * (strips, whispers, booth shots, vault envelopes, and root objects).
 */
export async function purgePairStorage(
  admin: SupabaseClient,
  pairId: string
): Promise<void> {
  try {
    const allFilePaths: string[] = [];
    await collectPrefixPaths(admin, "memories", pairId, allFilePaths, 0);

    let partialBatch = false;
    for (let i = 0; i < allFilePaths.length; i += 50) {
      const batch = allFilePaths.slice(i, i + 50);
      const { data, error } = await admin.storage.from("memories").remove(batch);
      if (error) {
        throw error;
      }
      if ((data?.length ?? 0) !== batch.length) {
        partialBatch = true;
      }
    }

    if (partialBatch) {
      const remaining: string[] = [];
      await collectPrefixPaths(admin, "memories", pairId, remaining, 0);
      if (remaining.length > 0) {
        throw new Error("Incomplete cleanup");
      }
    }
  } catch (err) {
    throw err;
  }
}

export async function deletePair(admin: SupabaseClient, pairId: string, actor: string, soleOnly = false) {
  const result = await admin.rpc("queue_pair_deletion", { target: pairId, actor, sole_only: soleOnly });
  if (result.error?.code === "PGRST202") {
    // Compatibility before the cleanup queue exists.
    const query = admin.from("pairs").delete().eq("id", pairId).or(`user_a_id.eq.${actor},user_b_id.eq.${actor}`);
    if (soleOnly) query.is("user_b_id", null);
    const { error } = await query.select("id").single();
    if (error) throw error;
    await purgePairStorage(admin, pairId);
    return true;
  }
  if (result.error || !result.data) throw result.error || new Error("Space unavailable.");
  return finishCleanup(admin, pairId);
}

export async function finishCleanup(admin: SupabaseClient, pairId: string) {
  try {
    await purgePairStorage(admin, pairId);
    const { error } = await admin.from("pair_cleanup_queue").delete().eq("pair_id", pairId);
    if (error) throw error;
    return true;
  } catch (error) {
    console.error("Pair cleanup needs retry", error);
    return false;
  }
}
