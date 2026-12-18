import { createBrowserClient } from "@supabase/ssr";
import { fetchWithSignal } from "@/lib/request-signal";

const AUTH_REQUEST_TIMEOUT_MS = 8_000;

const fetchSupabase: typeof fetch = (input, init) => {
  const url = new URL(input instanceof Request ? input.url : input);
  const method = init?.method ?? (input instanceof Request ? input.method : "GET");
  const checkingUser = method === "GET" && url.pathname.endsWith("/auth/v1/user");
  const refreshingToken = url.pathname.endsWith("/auth/v1/token") && url.searchParams.get("grant_type") === "refresh_token";

  if (checkingUser || refreshingToken) {
    return fetchWithSignal(AbortSignal.timeout(AUTH_REQUEST_TIMEOUT_MS))(input, init);
  }
  return fetch(input, init);
};

// ES6 Proxy to intercept database queries and auth operations during compile-time pre-rendering
const createDummyClient = () => {
  const handler: any = () => new Proxy({}, {
    get(_, prop) {
      if (prop === "then") {
        return (resolve: any) => resolve({ data: null, error: null });
      }
      return handler;
    }
  });

  return new Proxy({}, {
    get(_, prop) {
      if (prop === "then") {
        return undefined; // Ensure the client itself is not treated as a thenable/promise
      }
      if (prop === "auth") {
        return {
          onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }),
          getUser: async () => ({ data: { user: null }, error: null }),
          signOut: async () => {},
        };
      }
      if (prop === "storage") {
        return {
          from: () => ({
            upload: async () => ({ data: null, error: null }),
            remove: async () => ({ data: null, error: null }),
            createSignedUrl: async () => ({ data: { signedUrl: "" }, error: null }),
          })
        };
      }
      if (prop === "functions") {
        return {
          invoke: async () => ({ data: null, error: null }),
        };
      }
      return handler;
    }
  }) as any;
};

export function createClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !anonKey) {
    return createDummyClient();
  }

  return createBrowserClient(url, anonKey, { global: { fetch: fetchSupabase } });
}
