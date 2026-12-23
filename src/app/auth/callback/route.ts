import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { cookies } from "next/headers";
import { partnerInviteDestination, safeAuthDestination } from "@/lib/partner-invite";
import { isBetaModeEnabled, isValidBetaCode, isEmailWhitelisted } from "@/lib/beta";
import type { EmailOtpType } from "@supabase/supabase-js";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const otpType = searchParams.get("type") as EmailOtpType | null;
  const safeNext = safeAuthDestination(searchParams.get("next")) ?? "/dashboard";
  const inviteDestination = partnerInviteDestination(safeNext);

  function authError(path: "/signup" | "/login", message: string) {
    const url = new URL(path, origin);
    url.searchParams.set("error", message);
    if (inviteDestination) url.searchParams.set("redirect", inviteDestination);
    return NextResponse.redirect(url);
  }

  const supabase = await createClient();
  let user = null;
  let error = null;

  if (code) {
    const res = await supabase.auth.exchangeCodeForSession(code);
    user = res.data.user;
    error = res.error;
  } else if (tokenHash && otpType) {
    const res = await supabase.auth.verifyOtp({
      type: otpType,
      token_hash: tokenHash,
    });
    user = res.data.user;
    error = res.error;
  }

  if (!error && user) {
    const email = user.email?.toLowerCase() || "";
    const isRecoveryFlow =
      otpType === "recovery" || safeNext.startsWith("/settings");

    // ── Private Beta Gate for OAuth Logins (never block password recovery) ──
    if (isBetaModeEnabled() && !isRecoveryFlow) {
      const cookieStore = await cookies();
      const betaCookie = cookieStore.get("pairfect_beta_code")?.value || "";

      const { data: existingProfile } = await supabase
        .from("users")
        .select("id, created_at, display_name")
        .eq("id", user.id)
        .maybeSingle();

      const { data: existingPair } = await supabase
        .from("pairs")
        .select("id")
        .or(`user_a_id.eq.${user.id},user_b_id.eq.${user.id}`)
        .maybeSingle();

      const isEstablishedUser =
        !!existingPair || (!!existingProfile && existingProfile.display_name);
      const hasValidBetaAccess =
        isValidBetaCode(betaCookie) ||
        isValidBetaCode(user.user_metadata?.beta_code) ||
        isEmailWhitelisted(email);

      if (!isEstablishedUser && !hasValidBetaAccess) {
        await supabase.auth.signOut();
        return authError(
          "/signup",
          "A valid Beta Invite Code is required to join our private testing."
        );
      }
    }

    if (inviteDestination) {
      return NextResponse.redirect(new URL(inviteDestination, origin));
    }

    // Password recovery & explicit settings links must work even for unpaired/pending accounts
    if (isRecoveryFlow) {
      const target = safeNext.startsWith("/settings")
        ? safeNext
        : "/settings?recovery=1#password";
      return NextResponse.redirect(new URL(target, origin));
    }

    // 1. Check user profile display name
    const { data: profile } = await supabase
      .from("users")
      .select("display_name")
      .eq("id", user.id)
      .maybeSingle();

    // 2. Check if they belong to a pair
    const { data: pair } = await supabase
      .from("pairs")
      .select("id, status")
      .or(`user_a_id.eq.${user.id},user_b_id.eq.${user.id}`)
      .maybeSingle();

    // 3. Redirect to onboarding if display_name is missing or pair is not active yet
    if (!profile?.display_name || !pair || pair.status !== "active") {
      return NextResponse.redirect(`${origin}/onboarding`);
    }

    return NextResponse.redirect(`${origin}${safeNext}`);
  }

  return authError(
    "/login",
    "Authentication session expired. Please sign in again."
  );
}
