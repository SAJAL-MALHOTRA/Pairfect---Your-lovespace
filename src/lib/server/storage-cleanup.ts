import type { SupabaseClient } from "@supabase/supabase-js";

const PAGE_SIZE = 100;

async function collectPrefixPaths(
  admin: SupabaseClient,
  bucket: string,
  prefix: string,
  outFiles: string[],
  depth = 0
): Promise<void> {
  if (depth > 4) return;
  let offset = 0;

  while (true) {
    const { data: entries, error } = await admin.storage
      .from(bucket)
      .list(prefix, { limit: PAGE_SIZE, offset });

    if (error) {
      console.warn(`[StorageCleanup] Failed to list ${bucket}/${prefix} (offset ${offset}):`, error.message);
      break;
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

    for (let i = 0; i < allFilePaths.length; i += 50) {
      const batch = allFilePaths.slice(i, i + 50);
      const { error } = await admin.storage.from("memories").remove(batch);
      if (error) {
        console.warn(`[StorageCleanup] Failed to remove batch under memories/${pairId}:`, error.message);
      }
    }
  } catch (err) {
    console.warn(`[StorageCleanup] Failed to purge memories/${pairId}:`, err);
  }
}
