"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Check } from "lucide-react";
import { CashfreeCheckoutButton } from "@/components/payment/cashfree-checkout-button";
import { useAuth } from "@/components/providers/auth-provider";
import { useSubscription } from "@/hooks/use-subscription";
import { PAYMENT_PLANS, formatPlanAmount, getPlan, type PaymentPlan } from "@/lib/plans";
import { CoupleBeansMascot } from "@/components/couple-mascot";
import { formatDisplayName } from "@/lib/utils";
import { authPagePath } from "@/lib/partner-invite";
import connection from "@/components/ui/connection.module.css";

const passes = Object.values(PAYMENT_PLANS).filter(plan => !plan.isTestPlan);
const defaultPass = PAYMENT_PLANS["plus-quarterly"];

function duration(plan: PaymentPlan) {
  if (!plan.durationDays) return "Forever";
  return plan.durationDays === 1 ? "1 day" : `${plan.durationDays} days`;
}

function saving(plan: PaymentPlan) {
  const short = PAYMENT_PLANS["plus-monthly"];
  const count = plan.durationDays === 90 ? 3 : plan.durationDays === 365 ? 12 : 0;
  if (!count || short.currency !== plan.currency) return null;
  // Round down so the advertised discount is never larger than actual savings.
  const percent = Math.floor((1 - plan.amount / (count * short.amount)) * 100);
  return percent > 0 ? `Save ${percent}%` : null;
}

function PaymentDetails({ plan }: { plan: PaymentPlan }) {
  const router = useRouter();
  const { user, profile } = useAuth();
  const [name, setName] = useState(profile?.display_name || user?.user_metadata?.display_name || "");
  const [phone, setPhone] = useState("");

  return (
    <section aria-labelledby="payment-details" className="space-y-5">
      <h2 id="payment-details" className="font-heading text-2xl font-bold tracking-tight">Checkout</h2>
      <label className="block text-sm font-semibold">
        Name
        <input type="text" autoComplete="name" value={name} onChange={event => setName(event.target.value)}
          maxLength={80} className={`${connection.field} mt-2 font-normal`} />
      </label>
      <label className="block text-sm font-semibold">
        Account email
        <input type="email" readOnly value={user?.email ?? ""} placeholder="No email on this account"
          className={`${connection.field} mt-2 font-normal`} />
      </label>
      <label className="block text-sm font-semibold">
        Phone number (optional)
        <input type="tel" autoComplete="tel" value={phone} onChange={event => setPhone(event.target.value)}
          className={`${connection.field} mt-2 font-normal`} />
      </label>
      <div className="border-t border-[#F5CAD6] pt-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2 font-bold" aria-live="polite">
          <span>{duration(plan)} for both partners</span>
          <span className="tabular-nums">{formatPlanAmount(plan)}</span>
        </div>
        <p className="mt-2 text-sm leading-relaxed text-[#624655]">
          Prices are shown in {plan.currency}. Confirm the currency, total and payment method on the next screen.
        </p>
      </div>
      <CashfreeCheckoutButton
        planId={plan.id}
        planName={plan.name}
        displayAmount={formatPlanAmount(plan)}
        phone={phone}
        customerName={formatDisplayName(name || profile?.display_name, "")}
        buttonText={`Continue to pay ${formatPlanAmount(plan)}`}
        onSuccess={(orderId) => router.push(`/payment-status?order_id=${encodeURIComponent(orderId)}`)}
        className={`${connection.primary} w-full`}
      />
    </section>
  );
}

function CheckoutContent() {
  const searchParams = useSearchParams();
  const requested = getPlan(searchParams.get("plan") || "") ?? defaultPass;
  const { user, pair, loading, pairingStatus, sessionFailed, refreshSession } = useAuth();
  const { isPlus, daysRemaining, isLifetime } = useSubscription();
  const [choice, setChoice] = useState<{ requestedId: string; plan: PaymentPlan } | null>(null);
  const selected = choice?.requestedId === requested.id ? choice.plan : requested;
  const loginPath = authPagePath("/login", `/checkout?plan=${selected.id}`);
  const loadingPair = loading || (!!user && pairingStatus === "loading");
  const unavailable = sessionFailed || pairingStatus === "unavailable";
  const activePair = !loadingPair && !unavailable && user && pairingStatus === "active" && pair?.status === "active" ? pair : null;

  const [eligiblePair, setEligiblePair] = useState<string | null>(null);
  const [trialLoading, setTrialLoading] = useState(false);
  const [trialError, setTrialError] = useState<string | null>(null);
  const pairId = activePair?.id;
  useEffect(() => {
    if (!pairId || isPlus) return;
    const controller = new AbortController();
    fetch("/api/trials/eligibility", { signal: controller.signal })
      .then(res => res.ok ? res.json() : null)
      .then(data => {
        if (!controller.signal.aborted) setEligiblePair(data?.eligible === true ? pairId : null);
      })
      .catch(() => { if (!controller.signal.aborted) setEligiblePair(null); });
    return () => controller.abort();
  }, [pairId, isPlus]);

  async function startTrial() {
    if (!pairId || eligiblePair !== pairId || trialLoading) return;
    setTrialLoading(true);
    setTrialError(null);
    try {
      const response = await fetch("/api/trials/start", { method: "POST" });
      const data = await response.json();
      if (!response.ok || data.error) throw new Error(data.error || "Could not start the trial.");
      setEligiblePair(null);
      await refreshSession(false);
    } catch (error) {
      setTrialError(error instanceof Error ? error.message : "Could not start the trial.");
    } finally {
      setTrialLoading(false);
    }
  }

  return (
    <main id="main-content" className={`${connection.page} min-h-dvh px-[22px] py-9 sm:py-14`}>
      <div className="mx-auto max-w-4xl">
        <header className="mb-8 text-center">
          <CoupleBeansMascot className="mx-auto mb-3 h-14 w-20" interactive={false} />
          <h1 className="font-heading text-3xl font-bold tracking-tight sm:text-4xl">Pairfect Plus</h1>
          <p className="mt-2 text-[#624655]">One pass for two. Pay once, with no automatic renewal.</p>
        </header>
        {activePair && isPlus && (
          <p className="mb-6 text-center text-sm font-semibold text-emerald-800" role="status">
            {isLifetime ? "You both have Forever access. No further payment is needed." :
              `Plus is active for both of you. ${daysRemaining ?? 0} days remaining.`}
          </p>
        )}
        {activePair && !isPlus && activePair.id === eligiblePair && (
          <div className="mb-6 text-center">
            <button type="button" onClick={startTrial} disabled={trialLoading}
              className={connection.primary}>
              {trialLoading ? "Starting trial…" : "Try Plus free for 7 days"}
            </button>
            <p className="mt-2 text-sm text-[#624655]">No card required.</p>
            {trialError && <p role="alert" className="mt-2 text-sm text-[var(--action)]">{trialError}</p>}
          </div>
        )}
        <div className="grid items-start gap-6 md:grid-cols-2">
          <section className="space-y-5 py-1">
            <fieldset className="space-y-3">
              <legend className="font-heading text-2xl font-bold tracking-tight">Choose your pass</legend>
              {(requested.isTestPlan ? [...passes, requested] : passes).map(plan => {
                const checked = selected.id === plan.id;
                const badge = saving(plan);
                return (
                  <label key={plan.id} className={`flex min-h-16 cursor-pointer flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border p-3.5 text-sm focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[var(--action)] ${checked ? "border-[var(--action)] bg-[#FFE8F0]" : "border-[#F5CAD6] bg-white"}`}>
                    <input type="radio" name="pass" checked={checked} value={plan.id} className="size-5 accent-[var(--action)]"
                      onChange={() => setChoice({ requestedId: requested.id, plan })} />
                    <span className="font-semibold">{plan.isTestPlan ? plan.name : duration(plan)}</span>
                    {badge && <span className="text-xs font-bold text-[var(--action)]">{badge}</span>}
                    <span className="ml-auto font-bold tabular-nums">{formatPlanAmount(plan)}</span>
                  </label>
                );
              })}
            </fieldset>
            <p className="text-xs leading-relaxed text-[#624655]">Savings compare the 90-day and 365-day passes with three and twelve 30-day passes respectively.</p>
            <h2 className="text-lg font-bold">Included for both of you</h2>
            <ul className="space-y-2 text-sm">
              {PAYMENT_PLANS["plus-monthly"].features.slice(1).map(feature => (
                <li key={feature} className="flex items-start gap-2"><Check aria-hidden className="mt-0.5 size-4 shrink-0 text-emerald-800" />{feature}</li>
              ))}
            </ul>
            <p className="text-sm text-[#624655]">Photo booth capture and downloads stay free.</p>
          </section>

          <div className={connection.card}>
            {loadingPair ? <p role="status">Checking your shared space…</p> : unavailable ? (
              <>
                <p role="alert">We couldn’t verify your shared space. Try again before paying.</p>
                <button type="button" className={`${connection.secondary} mt-5 w-full`} onClick={() => void refreshSession()}>Try again</button>
              </>
            ) : !user ? (
              <>
                <h2 className="text-xl font-bold">Sign in to continue</h2>
                <p className="mt-2 text-sm text-[#624655]">Your pass covers both partners. Connect your accounts before paying.</p>
                <Link className={`${connection.primary} mt-5 w-full`} href={loginPath}>Sign in</Link>
              </>
            ) : !activePair ? (
              <>
                <h2 className="text-xl font-bold">Connect with your partner first</h2>
                <p className="mt-2 text-sm text-[#624655]">{pairingStatus === "pending" ? "Your invitation is waiting for your partner." : "Create a shared space or join your partner’s invitation."} Return here once you’re connected to buy one pass for both of you.</p>
                <Link className={`${connection.primary} mt-5 w-full`} href="/onboarding">{pairingStatus === "pending" ? "View invitation" : "Connect accounts"}</Link>
              </>
            ) : isLifetime ? (
              <Link className={`${connection.primary} w-full`} href="/dashboard">Open your shared space</Link>
            ) : trialLoading ? <p role="status">Starting your trial…</p> : (
              <PaymentDetails key={user.id + activePair.id} plan={selected} />
            )}
          </div>
        </div>
        <div className="mt-7 text-center">
          <Link href={user ? "/dashboard" : "/"} className="inline-flex min-h-11 items-center text-sm text-[var(--action)] underline underline-offset-4">
            {user ? "Return to dashboard" : "Back to Pairfect"}
          </Link>
        </div>
      </div>
    </main>
  );
}

export default function CheckoutPage() {
  return (
    <Suspense fallback={<p role="status" className="grid min-h-dvh place-items-center">Loading passes…</p>}>
      <CheckoutContent />
    </Suspense>
  );
}
