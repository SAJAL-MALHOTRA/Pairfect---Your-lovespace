import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

import { fetchWithSignal } from "@/lib/request-signal";

export async function createClient(signal?: AbortSignal) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !anonKey) {
    throw new Error("Supabase configuration is missing.");
  }

  const cookieStore = await cookies();

  return createServerClient(url, anonKey, {
    ...(signal ? { global: { fetch: fetchWithSignal(signal) } } : {}),
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options)
          );
        } catch {
          // Can be ignored if we have middleware refreshing user sessions.
        }
      },
    },
  });
}
