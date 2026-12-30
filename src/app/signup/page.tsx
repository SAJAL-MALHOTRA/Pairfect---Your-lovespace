"use client";

import React, { useState, useEffect, useSyncExternalStore, Suspense } from "react";
import { createClient } from "@/lib/supabase/client";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { Lock, Eye, EyeOff, Mail, User, AlertCircle, Check, KeyRound, Loader2 } from "lucide-react";
import { OtpInput } from "@/components/otp-input";
import { authPagePath, partnerInviteDestination } from "@/lib/partner-invite";
import { formatAuthError, isAuthEmailDeliveryFailure } from "@/lib/auth-error";
import { isBetaModeEnabled, isValidBetaCode, isEmailWhitelisted } from "@/lib/beta";
import { trackSignUp, trackWaitlistJoin } from "@/lib/analytics";
import { PairfectWordmark } from "@/components/ui/pairfect-wordmark";
import connection from "@/components/ui/connection.module.css";

function readBetaCode() {
  try {
    return localStorage.getItem("pairfect_beta_code") || "";
  } catch {
    return "";
  }
}

function watchBetaCode(update: () => void) {
  window.addEventListener("storage", update);
  return () => window.removeEventListener("storage", update);
}

function rememberBetaCode(code: string) {
  try {
    localStorage.setItem("pairfect_beta_code", code);
  } catch {
    // Private browsing can block persistent storage.
  }
  document.cookie = `pairfect_beta_code=${encodeURIComponent(code)}; path=/; max-age=1800; SameSite=Lax; Secure`;
}

function SignupFormContent() {
  const searchParams = useSearchParams();
  const supabase = createClient();
  const inviteDestination = partnerInviteDestination(searchParams.get("redirect"));
  const destination = inviteDestination ?? "/onboarding";

  const inviteCallback = () => {
    if (!inviteDestination) return undefined;
    const callback = new URL("/auth/callback", window.location.origin);
    callback.searchParams.set("next", inviteDestination);
    return callback.href;
  };

  const betaEnabled = isBetaModeEnabled();
  const urlBetaCode = searchParams.get("beta") || "";

  // Beta gating state
  const savedCode = useSyncExternalStore(watchBetaCode, readBetaCode, () => "");
  const initialCode = urlBetaCode || (betaEnabled ? savedCode : "");
  const [draftBetaCode, setBetaCodeInput] = useState<string | null>(null);
  const [manualUnlock, setIsBetaUnlocked] = useState(false);
  const betaCodeInput = draftBetaCode ?? initialCode.trim().toUpperCase();
  const isBetaUnlocked = manualUnlock || (draftBetaCode === null && !!initialCode && isValidBetaCode(initialCode));
  const [betaError, setBetaError] = useState<string | null>(null);

  // Waitlist state
  const [waitlistEmail, setWaitlistEmail] = useState("");
  const [waitlistSubmitted, setWaitlistSubmitted] = useState(false);
  const [waitlistLoading, setWaitlistLoading] = useState(false);

  // Registration state
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [needsVerification, setNeedsVerification] = useState(false);
  const [verificationEmail, setVerificationEmail] = useState("");
  const [otp, setOtp] = useState<string[]>(Array(6).fill(""));
  const [cooldown, setCooldown] = useState(0);
  const [resendStatus, setResendStatus] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (betaEnabled && isBetaUnlocked) rememberBetaCode(betaCodeInput);
  }, [betaCodeInput, betaEnabled, isBetaUnlocked]);

  useEffect(() => {
    if (cooldown > 0) {
      const timer = setTimeout(() => setCooldown(cooldown - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [cooldown]);

  // Handle manual Beta code unlock
  const handleUnlockBeta = (e: React.FormEvent) => {
    e.preventDefault();
    setBetaError(null);

    const clean = betaCodeInput.trim().toUpperCase();
    if (isValidBetaCode(clean)) {
      setIsBetaUnlocked(true);
      setBetaCodeInput(clean);
    } else {
      setBetaError("Invalid invite code. Check your code or join our early access waitlist below.");
    }
  };

  // Handle Waitlist application
  const handleJoinWaitlist = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!waitlistEmail || !waitlistEmail.includes("@")) return;

    setWaitlistLoading(true);
    setBetaError(null);
    try {
      const res = await fetch("/api/beta/waitlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: waitlistEmail.trim() }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        throw new Error(body?.error || "Could not join the waitlist right now.");
      }
      trackWaitlistJoin();
      setWaitlistSubmitted(true);
    } catch (err) {
      setBetaError(err instanceof Error ? err.message : "Could not join the waitlist right now.");
    } finally {
      setWaitlistLoading(false);
    }
  };

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const cleanEmail = email.trim().toLowerCase();

    // Verify beta permission if beta mode is active
    if (betaEnabled && !isValidBetaCode(betaCodeInput) && !isEmailWhitelisted(cleanEmail)) {
      setError("A valid Beta Invite Code is required to create an account during our private testing.");
      setLoading(false);
      return;
    }

    try {
      const { data, error: signupError } = await supabase.auth.signUp({
        email: cleanEmail,
        password,
        options: {
          emailRedirectTo: inviteCallback(),
          data: {
            display_name: displayName,
            beta_code: betaCodeInput,
          },
        },
      });

      if (signupError) {
        if (isAuthEmailDeliveryFailure(signupError)) {
          const fallbackRes = await fetch("/api/auth/signup", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              email: cleanEmail,
              password,
              displayName,
              betaCode: betaCodeInput,
            }),
          });
          const fallbackBody = await fallbackRes.json().catch(() => null);
          if (!fallbackRes.ok) {
            throw new Error(fallbackBody?.error || formatAuthError(signupError, "signup"));
          }

          const { error: signInErr } = await supabase.auth.signInWithPassword({
            email: cleanEmail,
            password,
          });
          if (signInErr) {
            throw signInErr;
          }

          trackSignUp("email", betaEnabled);
          window.location.assign(destination);
          return;
        }
        throw signupError;
      } else {
        trackSignUp("email", betaEnabled);
        if (data.user && !data.session) {
          // Email confirmation is enabled
          setVerificationEmail(cleanEmail);
          setNeedsVerification(true);
          setLoading(false);
        } else {
          // Direct login after signup
          window.location.assign(destination);
        }
      }
    } catch (err: unknown) {
      console.error("Signup exception caught:", err);
      setError(formatAuthError(err, "signup"));
      setLoading(false);
    }
  };

  const handleResendEmail = async () => {
    if (cooldown > 0 || !verificationEmail) return;
    setError(null);
    setResendStatus(null);
    setLoading(true);
    try {
      const { error: resendErr } = await supabase.auth.resend({
        type: "signup",
        email: verificationEmail,
        options: { emailRedirectTo: inviteCallback() },
      });
      if (resendErr) throw resendErr;
      setResendStatus("Verification code sent! Check your inbox.");
      setCooldown(60);
    } catch (err: unknown) {
      console.error("Resend error:", err);
      setError(formatAuthError(err, "resend"));
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    const enteredCode = otp.join("");
    if (enteredCode.length < 6 || !verificationEmail) return;
    setLoading(true);
    setError(null);
    try {
      const { error: verifyErr } = await supabase.auth.verifyOtp({
        email: verificationEmail,
        token: enteredCode,
        type: "signup",
      });

      if (verifyErr) throw verifyErr;

      window.location.assign(destination);
    } catch (err: unknown) {
      console.error("Verification error:", err);
      setError("Incorrect code, please try again.");
    } finally {
      setLoading(false);
    }
  };

  const signInWithGoogle = async () => {
    setError(null);
    setLoading(true);
    if (betaCodeInput && isValidBetaCode(betaCodeInput)) rememberBetaCode(betaCodeInput);
    trackSignUp("google", betaEnabled);
    const { error: oauthError } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: inviteCallback() ?? `${window.location.origin}/auth/callback`,
      },
    });
    if (oauthError) {
      setError(formatAuthError(oauthError, "oauth"));
      setLoading(false);
    }
  };

  return (
    <main id="main-content" className={`${connection.page} relative min-h-dvh flex flex-col justify-center py-10 sm:px-6 lg:px-8`}>

      {/* ── HEADER ── */}
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center px-5">
        <div className="mb-7"><PairfectWordmark /></div>
        <h1 className={connection.title}>
          {betaEnabled && !isBetaUnlocked ? "Private beta access" : needsVerification ? "One last step" : inviteDestination ? "Create an account to join your partner" : "Make a little space for two"}
        </h1>
        <p className={`${connection.description} mt-3`}>
          {betaEnabled && !isBetaUnlocked ? "Enter your beta access code to get started." : inviteDestination ? "After signup, you’ll confirm your partner’s invitation." : "Start your shared story on Pairfect."}
        </p>
      </div>

      {/* ── CARD CONTAINER ── */}
      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md px-4 z-10">
        <div className={connection.authCard}>

          {/* ══════════════════════════════════════════════════════════
              CASE 1: BETA GATE LOCKED SCREEN (Requires Beta Code)
              ══════════════════════════════════════════════════════════ */}
          {betaEnabled && !isBetaUnlocked ? (
            <div className="space-y-6 animate-fade-in">
              {/* Wax Seal Medallion */}
              <div className="text-center space-y-3">
                <div className="w-16 h-16 rounded-2xl bg-[var(--paper-mid)] border border-[var(--border)] text-[var(--burgundy)] flex items-center justify-center mx-auto shadow-inner transform transition-transform hover:scale-105">
                  <Lock className="w-7 h-7 stroke-[2.2]" />
                </div>

                <div className="space-y-1.5 max-w-sm mx-auto">
                  <h2 className="text-base font-heading font-bold text-[var(--text)]">
                    Private beta invite
                  </h2>
                  <p className="text-xs text-[var(--text-soft)] leading-relaxed">
                    Pairfect is currently in private testing for invited couples. Enter your invite code below to unlock registration.
                  </p>
                </div>
              </div>

              {/* Beta Code Entry Form */}
              <form onSubmit={handleUnlockBeta} className="space-y-4">
                <div>
                  <label className="block text-[10px] font-mono font-bold uppercase tracking-wider text-[var(--text-soft)] mb-2">
                    Beta Invite Code
                  </label>
                  <div className="flex items-center gap-3 px-4 py-3.5 border border-[var(--border)] rounded-2xl bg-[var(--bg)] focus-within:border-[var(--burgundy)] focus-within:ring-2 focus-within:ring-[var(--burgundy)]/20 transition-all shadow-inner">
                    <KeyRound className="h-4 w-4 text-[var(--burgundy)] shrink-0" />
                    <input
                      type="text"
                      required
                      value={betaCodeInput}
                      onChange={(e) => setBetaCodeInput(e.target.value.toUpperCase())}
                      className="w-full bg-transparent border-none outline-none p-0 text-[var(--text)] font-mono text-sm font-bold uppercase tracking-widest placeholder:text-[var(--text-soft)]/40 focus:outline-none focus:ring-0"
                      placeholder="ENTER INVITE CODE"
                      autoFocus
                    />
                  </div>
                </div>

                {betaError && (
                  <div className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-400 text-xs flex items-start gap-2.5 animate-fade-in">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span className="leading-relaxed">{betaError}</span>
                  </div>
                )}

                <button
                  type="submit"
                  className="w-full btn-journal py-3.5 text-sm font-sans font-semibold justify-center shadow-md cursor-pointer hover:shadow-lg transition-all"
                >
                  <span>Unlock Signup</span>
                </button>
              </form>

              {/* Early Access Waitlist Box */}
              <div className="p-4 sm:p-5 rounded-2xl bg-[var(--paper-mid)] border border-[var(--border)] space-y-3">
                <div className="flex items-center gap-2 text-[var(--text)] font-sans font-bold text-xs">
                  <Mail className="w-3.5 h-3.5 text-[var(--burgundy)]" />
                  <span>Don&apos;t have an invite code?</span>
                </div>

                {waitlistSubmitted ? (
                  <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs flex items-center justify-center gap-2">
                    <Check className="w-4 h-4 shrink-0" />
                    <span className="font-medium">You&apos;re on the waitlist! We&apos;ll send your code soon.</span>
                  </div>
                ) : (
                  <form onSubmit={handleJoinWaitlist} className="space-y-2.5">
                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="email"
                        required
                        value={waitlistEmail}
                        onChange={(e) => setWaitlistEmail(e.target.value)}
                        placeholder="your-email@example.com"
                        className="flex-1 px-3.5 py-2.5 text-xs rounded-xl border border-[var(--border)] bg-[var(--bg)] outline-none text-[var(--text)] placeholder:text-[var(--text-soft)]/50 focus:border-[var(--burgundy)] transition-all"
                      />
                      <button
                        type="submit"
                        disabled={waitlistLoading}
                        className="px-4 py-2.5 rounded-xl bg-[var(--burgundy)] text-white text-[10px] font-mono font-bold uppercase tracking-wider hover:opacity-90 active:scale-95 transition-all shrink-0 cursor-pointer shadow-xs"
                      >
                        {waitlistLoading ? "..." : "Join Waitlist"}
                      </button>
                    </div>
                    <p className="text-[10px] font-mono text-[var(--text-soft)]">
                      We roll out new beta tester invites weekly.
                    </p>
                  </form>
                )}
              </div>

              {/* Already have an account link */}
              <div className="text-center pt-2 border-t border-[var(--border)]">
                <p className="text-xs text-[var(--text-soft)] font-mono">
                  Already have an account?{" "}
                  <Link
                    href={authPagePath("/login", inviteDestination)}
                    className="font-bold text-[var(--burgundy)] hover:underline transition-colors ml-1"
                  >
                    Log in
                  </Link>
                </p>
              </div>
            </div>
          ) : needsVerification ? (
            /* ══════════════════════════════════════════════════════════
               CASE 2: OTP EMAIL CONFIRMATION SCREEN
               ══════════════════════════════════════════════════════════ */
            <form onSubmit={handleVerifyOtp} className="space-y-6 text-center py-4 animate-fade-in">
              <div className="mx-auto flex items-center justify-center w-16 h-16 rounded-2xl bg-[var(--paper-mid)] border border-[var(--border)] text-[var(--burgundy)] shadow-inner">
                <Lock className="w-7 h-7" />
              </div>
              <div className="space-y-1.5">
                <h3 className="text-2xl font-heading font-bold tracking-tight text-[var(--text)]">Confirm your email</h3>
                <p className="text-xs text-[var(--text-soft)] max-w-xs mx-auto leading-relaxed">
                  Use the six digits from your email to verify this account. We sent them to <span className="font-bold text-[var(--text)]">{verificationEmail}</span>
                </p>
              </div>

              <OtpInput value={otp} onChange={setOtp} disabled={loading} />

              {error && (
                <div className="p-3 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-400 text-xs flex items-center justify-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              {resendStatus && (
                <div className="p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs flex items-center justify-center gap-2">
                  <Check className="w-4 h-4 shrink-0" />
                  <span>{resendStatus}</span>
                </div>
              )}

              <div className="pt-4 border-t border-[var(--border)] space-y-3">
                <button
                  type="submit"
                  disabled={loading || otp.join("").length < 6}
                  className="w-full btn-journal py-3.5 text-sm font-sans font-semibold justify-center shadow-md cursor-pointer"
                >
                  {loading ? "Verifying..." : "Verify Code"}
                </button>

                <button
                  type="button"
                  disabled={loading || cooldown > 0}
                  onClick={handleResendEmail}
                  className="w-full text-xs font-mono tabular-nums text-[var(--text-soft)] hover:text-[var(--text)] py-1.5 transition-colors"
                >
                  {cooldown > 0 ? `Resend Code in ${cooldown}s` : "Resend Code"}
                </button>
              </div>
            </form>
          ) : (
            /* ══════════════════════════════════════════════════════════
               CASE 3: REGISTRATION FORM (Unlocked)
               ══════════════════════════════════════════════════════════ */
            <>
              {/* Beta Unlocked Badge */}
              {betaEnabled && isBetaUnlocked && (
                <div className="mb-5 p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-800 dark:text-emerald-300 text-[11px] font-mono flex items-center justify-between shadow-xs">
                  <span className="flex items-center gap-2 font-bold">
                    <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    <span>Beta Access Granted</span>
                  </span>
                  {betaCodeInput && (
                    <span className="px-2.5 py-0.5 rounded-md bg-emerald-500/20 font-bold uppercase text-[9px]">
                      {betaCodeInput}
                    </span>
                  )}
                </div>
              )}

              {error && (
                <div className="mb-5 p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-400 text-xs flex items-start gap-2.5 animate-fade-in">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span className="leading-relaxed">{error}</span>
                </div>
              )}

              <form onSubmit={handleSignup} className="space-y-4">
                <div>
                  <label htmlFor="signup-display-name" className="block text-[10px] font-mono font-bold uppercase tracking-wider text-[var(--text-soft)] mb-1.5">
                    What should your partner call you?
                  </label>
                  <div className="flex items-center gap-3 px-4 py-3.5 border border-[var(--border)] rounded-2xl bg-[var(--bg)] focus-within:border-[var(--burgundy)] focus-within:ring-2 focus-within:ring-[var(--burgundy)]/20 transition-all shadow-inner">
                    <User className="h-4 w-4 text-[var(--text-soft)]/70 shrink-0" />
                    <input
                      id="signup-display-name"
                      autoComplete="nickname"
                      type="text"
                      required
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      className="w-full bg-transparent border-none outline-none p-0 text-[var(--text)] text-sm placeholder:text-[var(--text-soft)]/45 focus:outline-none focus:ring-0"
                      placeholder="e.g. Sunny, Alex, Bun"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="signup-email" className="block text-[10px] font-mono font-bold uppercase tracking-wider text-[var(--text-soft)] mb-1.5">
                    Email Address
                  </label>
                  <div className="flex items-center gap-3 px-4 py-3.5 border border-[var(--border)] rounded-2xl bg-[var(--bg)] focus-within:border-[var(--burgundy)] focus-within:ring-2 focus-within:ring-[var(--burgundy)]/20 transition-all shadow-inner">
                    <Mail className="h-4 w-4 text-[var(--text-soft)]/70 shrink-0" />
                    <input
                      id="signup-email"
                      autoComplete="email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full bg-transparent border-none outline-none p-0 text-[var(--text)] text-sm placeholder:text-[var(--text-soft)]/45 focus:outline-none focus:ring-0"
                      placeholder="name@example.com"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="signup-password" className="block text-[10px] font-mono font-bold uppercase tracking-wider text-[var(--text-soft)] mb-1.5">
                    Password
                  </label>
                  <div className="flex items-center gap-2 pl-4 pr-2 py-2 border border-[var(--border)] rounded-2xl bg-[var(--bg)] focus-within:border-[var(--burgundy)] focus-within:ring-2 focus-within:ring-[var(--burgundy)]/20 transition-all shadow-inner">
                    <Lock className="h-4 w-4 text-[var(--text-soft)]/70 shrink-0" />
                    <input
                      id="signup-password"
                      autoComplete="new-password"
                      type={showPassword ? "text" : "password"}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full bg-transparent border-none outline-none py-1.5 text-[var(--text)] text-base sm:text-sm placeholder:text-[var(--text-soft)]/45 focus:outline-none focus:ring-0"
                      placeholder="At least 6 characters"
                      minLength={6}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      className="min-h-10 min-w-10 rounded-xl flex items-center justify-center text-[var(--text-soft)] hover:text-[var(--text)] cursor-pointer shrink-0"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div className="pt-2">
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full btn-journal py-3.5 text-sm font-sans font-semibold justify-center shadow-md cursor-pointer hover:shadow-lg transition-all"
                  >
                    <span>{loading ? "Creating space..." : "Create Account"}</span>
                  </button>
                </div>
              </form>

              <div className="relative my-6">
                <div className="absolute inset-0 flex items-center" aria-hidden="true">
                  <div className="w-full border-t border-[var(--border)]" />
                </div>
                <div className="relative flex justify-center text-[10px] uppercase tracking-wider font-mono">
                  <span className="bg-[var(--paper-warm)] px-3 text-[var(--text-soft)]">Or continue with</span>
                </div>
              </div>

              <button
                type="button"
                disabled={loading}
                onClick={signInWithGoogle}
                className={`${connection.secondary} w-full`}
              >
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
                  <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
                  <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" fill="#FBBC05"/>
                  <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" fill="#EA4335"/>
                </svg>
                <span>Continue with Google</span>
              </button>

              <div className="mt-6 text-center border-t border-[var(--border)] pt-5">
                <p className="text-xs text-[var(--text-soft)] font-mono">
                  Already have an account?{" "}
                  <Link
                    href={authPagePath("/login", inviteDestination)}
                    className="font-bold text-[var(--burgundy)] hover:underline transition-colors ml-1"
                  >
                    Sign in
                  </Link>
                </p>
              </div>
            </>
          )}

        </div>
      </div>
    </main>
  );
}

export default function SignupPage() {
  return (
    <Suspense
      fallback={
        <div id="main-content" tabIndex={-1} className="min-h-dvh flex items-center justify-center bg-[var(--bg)]">
          <Loader2 className="w-8 h-8 animate-spin text-[var(--burgundy)]" />
        </div>
      }
    >
      <SignupFormContent />
    </Suspense>
  );
}
