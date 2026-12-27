/**
 * Sanitizes Supabase Auth errors before rendering them in the UI.
 *
 * `@supabase/auth-js` converts 5xx HTTP Responses into
 * `AuthRetryableFetchError(JSON.stringify(response))`, which produces the
 * literal string `"{}"` as `error.message` (for example when Supabase Auth
 * returns HTTP 500 "Error sending confirmation email" due to SMTP issues).
 */
export type AuthErrorContext = "signup" | "login" | "reset" | "resend" | "oauth";

interface MaybeAuthError {
  name?: unknown;
  message?: unknown;
  status?: unknown;
  code?: unknown;
}

function isOpaqueMessage(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return true;
  if (trimmed === "{}" || trimmed === "[]" || trimmed === "null" || trimmed === "undefined") {
    return true;
  }
  if (trimmed === "[object Object]" || trimmed === "[object Response]") {
    return true;
  }
  return false;
}

/**
 * Returns true when Supabase Auth failed specifically because confirmation
 * email delivery failed or hit email send rate limits (e.g. HTTP 500 SMTP
 * outage wrapped as AuthRetryableFetchError("{}") or 429 email limit).
 */
export function isAuthEmailDeliveryFailure(err: unknown): boolean {
  const e = (err && typeof err === "object" ? err : {}) as MaybeAuthError;
  const rawMessage = typeof e.message === "string" ? e.message.trim() : "";
  const lower = rawMessage.toLowerCase();
  const status = typeof e.status === "number" ? e.status : undefined;
  const code = typeof e.code === "string" ? e.code : "";
  const name = typeof e.name === "string" ? e.name : "";

  // Real offline / client network errors (status 0) should not hit server fallback
  if (status === 0 || lower.includes("failed to fetch") || lower.includes("load failed") || lower.includes("networkerror")) {
    return false;
  }

  return (
    code === "over_email_send_rate_limit" ||
    status === 429 ||
    (status !== undefined && status >= 500) ||
    name === "AuthRetryableFetchError" ||
    lower.includes("error sending confirmation email") ||
    lower.includes("email rate limit") ||
    lower.includes("unexpected_failure") ||
    isOpaqueMessage(rawMessage)
  );
}

export function formatAuthError(err: unknown, context: AuthErrorContext): string {
  const e = (err && typeof err === "object" ? err : {}) as MaybeAuthError;
  const rawMessage = typeof e.message === "string" ? e.message.trim() : "";
  const lower = rawMessage.toLowerCase();
  const status = typeof e.status === "number" ? e.status : undefined;
  const code = typeof e.code === "string" ? e.code : "";
  const name = typeof e.name === "string" ? e.name : "";

  const isRateLimit =
    status === 429 ||
    code === "over_email_send_rate_limit" ||
    code === "over_request_rate_limit" ||
    lower.includes("rate limit") ||
    lower.includes("email limit") ||
    lower.includes("too many requests") ||
    lower.includes("throttle") ||
    lower.includes("exceeded");

  if (isRateLimit) {
    if (context === "login") {
      return "Too many login attempts. Wait a moment before trying again, or continue with Google below.";
    }
    return "Too many email requests right now. Wait a moment or continue instantly with Google below.";
  }

  const isServerOrEmailFailure =
    name === "AuthRetryableFetchError" ||
    (status !== undefined && status >= 500) ||
    lower.includes("error sending confirmation email") ||
    lower.includes("error sending recovery email") ||
    lower.includes("error sending magic link") ||
    lower.includes("unexpected_failure") ||
    isOpaqueMessage(rawMessage);

  if (isServerOrEmailFailure) {
    if (status === 0 || lower.includes("failed to fetch") || lower.includes("load failed") || lower.includes("networkerror")) {
      return "Couldn’t reach the authentication server. Check your internet connection and try again.";
    }
    if (context === "signup") {
      return "We couldn’t send the email confirmation right now. Please continue instantly with Google below, or try again in a moment.";
    }
    if (context === "reset") {
      return "We couldn’t send the password reset email right now. Please try again in a moment or sign in with Google.";
    }
    if (context === "resend") {
      return "We couldn’t resend the verification email right now. Try again in a moment or continue with Google.";
    }
    if (context === "oauth") {
      return "Google sign-in couldn’t be started right now. Please try again.";
    }
    return "Our sign-in service hit a temporary snag. Please try again in a moment or continue with Google.";
  }

  return rawMessage;
}
