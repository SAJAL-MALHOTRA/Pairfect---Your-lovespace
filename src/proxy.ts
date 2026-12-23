import { createServerClient } from "@supabase/ssr";
import { isAuthRetryableFetchError } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { normalizePartnerInviteCode, safeAuthDestination } from "@/lib/partner-invite";
import { fetchWithSignal, waitForSignal } from "@/lib/request-signal";

const DASHBOARD_AUTH_TIMEOUT_MS = 4_000;

export async function proxy(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !anonKey) {
    return supabaseResponse;
  }

  const path = request.nextUrl.pathname;

  // API routes handle their own auth; skip proxy Supabase client creation completely
  if (path.startsWith("/api/")) {
    return supabaseResponse;
  }

  const isSharedLetter =
    path.startsWith("/love-letter") &&
    (request.nextUrl.searchParams.has("id") || request.nextUrl.searchParams.has("share"));
  const isSharedJar =
    path.startsWith("/gratitude-jar") &&
    (request.nextUrl.searchParams.has("drop") ||
      request.nextUrl.searchParams.has("room") ||
      request.nextUrl.searchParams.has("demo"));
  const isSharedMoments =
    path.startsWith("/moments") &&
    (request.nextUrl.searchParams.has("share") || request.nextUrl.searchParams.has("pair"));
  const isPublicPlay =
    path === "/play" ||
    path.startsWith("/play/love-match") ||
    path.startsWith("/play/roulette") ||
    path.startsWith("/roulette") ||
    path.startsWith("/iq-duel") ||
    path.startsWith("/quiz") ||
    path.startsWith("/riddle") ||
    path.startsWith("/vibe-judge");

  const isPartnerInvite =
    path === "/onboarding" &&
    normalizePartnerInviteCode(request.nextUrl.searchParams.get("code"));

  const isProtectedRoute =
    !isPartnerInvite &&
    !isSharedLetter &&
    !isSharedJar &&
    !isSharedMoments &&
    !isPublicPlay &&
    (path.startsWith("/dashboard") ||
      path.startsWith("/checkin") ||
      path.startsWith("/history") ||
      path.startsWith("/recap") ||
      path.startsWith("/moments") ||
      path.startsWith("/stories") ||
      path.startsWith("/play") ||
      path.startsWith("/match-game") ||
      path.startsWith("/focus") ||
      path.startsWith("/calendar") ||
      path.startsWith("/onboarding") ||
      path.startsWith("/avatars") ||
      path.startsWith("/journal") ||
      path.startsWith("/whisper") ||
      path.startsWith("/profile") ||
      path.startsWith("/settings") ||
      path.startsWith("/fridge"));

  const isAuthRoute = path.startsWith("/login") || path.startsWith("/signup");
  const isLandingPage = path === "/";

  // Fast-exit for public pages before instantiating Supabase SSR client
  if (!isProtectedRoute && !isAuthRoute && !isLandingPage) {
    return supabaseResponse;
  }

  // Detect both single and chunked Supabase SSR auth cookies (sb-*-auth-token or sb-*-auth-token.0)
  const hasSessionCookie = request.cookies.getAll().some(
    (c) => c.name.startsWith("sb-") && /-auth-token(?:\.\d+)?$/.test(c.name)
  );

  // Landing page: if no session cookie, fast-exit (serve static page from CDN)
  if (isLandingPage && !hasSessionCookie) {
    return supabaseResponse;
  }

  // Only call getUser() when we actually need to check auth
  if (!hasSessionCookie && !isProtectedRoute) {
    return supabaseResponse;
  }

  const isDashboard = path === "/dashboard" || path === "/dashboard/";
  const dashboardAuthSignal = isDashboard
    ? AbortSignal.any([request.signal, AbortSignal.timeout(DASHBOARD_AUTH_TIMEOUT_MS)])
    : undefined;

  const supabase = createServerClient(url, anonKey, {
    ...(dashboardAuthSignal ? { global: { fetch: fetchWithSignal(dashboardAuthSignal) } } : {}),
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        supabaseResponse = NextResponse.next({
          request,
        });
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, options)
        );
      },
    },
  });

  const auth = supabase.auth.getUser();
  const authResult = dashboardAuthSignal
    ? await waitForSignal(auth, dashboardAuthSignal).catch((error) => {
        if (dashboardAuthSignal.aborted) return null;
        throw error;
      })
    : await auth;
  const user = authResult?.data.user;
  const authError = authResult?.error;

  if (
    isDashboard &&
    hasSessionCookie &&
    !user &&
    (authResult === null ||
      isAuthRetryableFetchError(authError) ||
      authError?.status === 429 ||
      (authError?.status ?? 0) >= 500)
  ) {
    return supabaseResponse;
  }

  // Landing page: logged-in users get redirected to dashboard
  if (isLandingPage && user) {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }

  if (!user && isProtectedRoute) {
    const redirectUrl = new URL("/login", request.url);
    const fullPath = request.nextUrl.search ? `${path}${request.nextUrl.search}` : path;
    redirectUrl.searchParams.set("redirect", fullPath);
    return NextResponse.redirect(redirectUrl);
  }

  if (user && isAuthRoute) {
    const safeRedirect =
      safeAuthDestination(request.nextUrl.searchParams.get("redirect")) ?? "/dashboard";
    return NextResponse.redirect(new URL(safeRedirect, request.url));
  }

  return supabaseResponse;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};

export default proxy;
