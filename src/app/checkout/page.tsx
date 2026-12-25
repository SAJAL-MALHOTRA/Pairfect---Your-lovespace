"use client";

import React, { useState, useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { CashfreeCheckoutButton } from "@/components/payment/cashfree-checkout-button";
import { useAuth } from "@/components/providers/auth-provider";
import { useSubscription } from "@/hooks/use-subscription";
import { PAYMENT_PLANS, PaymentPlan, getPlan } from "@/lib/plans";
import {
  Check,
  CheckCircle2,
  AlertCircle,
  CreditCard,
  Scale,
  Infinity as InfinityIcon,
} from "lucide-react";
import { PikaIcon } from "@pikaicons/react";
import {
  ArrowRightDuoStrokeIcon,
  BookmarkDuoStrokeIcon,
  CameraDuoStrokeIcon,
  CheckTickCircleDuoStrokeIcon,
  HeartDuoStrokeIcon,
  ShieldCheckDuoStrokeIcon,
  SparkleAi01DuoStrokeIcon,
} from "@pikaicons/core-free";
import { CoupleBeansMascot } from "@/components/couple-mascot";
import { formatDisplayName } from "@/lib/utils";

function CheckoutContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const planParam = searchParams.get("plan");

  const { user, profile } = useAuth();
  const { isPlus, tier, daysRemaining, isLifetime } = useSubscription();

  // Primary public plans
  const primaryPlans: PaymentPlan[] = [
    PAYMENT_PLANS["plus-monthly"],
    PAYMENT_PLANS["plus-quarterly"],
    PAYMENT_PLANS["plus-annual"],
    PAYMENT_PLANS["pairfect-forever"],
  ].filter(Boolean);

  const [selectedPlan, setSelectedPlan] = useState<PaymentPlan>(() => {
    if (planParam) {
      const p = getPlan(planParam);
      if (p) return p;
    }
    return PAYMENT_PLANS["plus-quarterly"] || PAYMENT_PLANS["plus-annual"] || primaryPlans[0];
  });

  // Customer contact info
  const [customerName, setCustomerName] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [lastError, setLastError] = useState<string | null>(null);

  // 7-Day Free Trial state
  const [trialLoading, setTrialLoading] = useState(false);
  const [trialEligible, setTrialEligible] = useState<boolean | null>(null);
  const [trialMessage, setTrialMessage] = useState<string | null>(null);

  useEffect(() => {
    if (user) {
      fetch("/api/trials/eligibility")
        .then((res) => res.json())
        .then((data) => {
          if (data && typeof data.eligible === "boolean") {
            setTrialEligible(data.eligible);
          }
        })
        .catch(() => setTrialEligible(false));
    }
  }, [user]);

  const handleActivateTrial = async () => {
    setTrialLoading(true);
    setLastError(null);
    try {
      const res = await fetch("/api/trials/start", { method: "POST" });
      const data = await res.json();
      if (!res.ok || data.error) {
        throw new Error(data.error || "Failed to activate 7-day trial.");
      }
      setTrialMessage("7-day Pairfect Plus trial activated for both of you. Refreshing your shared space...");
      setTimeout(() => {
        window.location.reload();
      }, 1500);
    } catch (err: any) {
      setLastError(err?.message || "Failed to activate trial.");
    } finally {
      setTrialLoading(false);
    }
  };

  // Update selected plan if URL query param changes
  useEffect(() => {
    if (planParam) {
      const matched = getPlan(planParam);
      if (matched) {
        setSelectedPlan(matched);
      }
    }
  }, [planParam]);

  // Prefill user details from auth session
  useEffect(() => {
    if (profile?.display_name && !customerName) {
      setCustomerName(profile.display_name);
    } else if (user?.user_metadata?.display_name && !customerName) {
      setCustomerName(user.user_metadata.display_name);
    }

    if (user?.email && !customerEmail) {
      setCustomerEmail(user.email);
    }
  }, [user, profile]);

  const handleError = (errorMsg: string) => {
    setLastError(errorMsg);
  };

  const getPeriodLabel = (plan: PaymentPlan) => {
    if (plan.durationDays === 30) return "/ 30 days";
    if (plan.durationDays === 90) return "/ 3 months";
    if (plan.durationDays === 365) return "/ 1 year";
    return "/ lifetime";
  };

  const getPerMonthOrPartnerText = (plan: PaymentPlan) => {
    if (plan.durationDays === 30) return "₹65 / partner · 30 days";
    if (plan.durationDays === 90) return "~₹83/mo · Save 35%";
    if (plan.durationDays === 365) return "~₹66/mo · Save 48%";
    return "₹1,000 / partner · One-time";
  };

  return (
    <div className="min-h-dvh bg-[#FFF4F7] text-[#1F1619] py-12 px-4 sm:px-6 lg:px-8 selection:bg-[#E8527D] selection:text-white">
      <div className="max-w-5xl mx-auto space-y-8">
        {/* Header */}
        <div className="text-center space-y-3">
          <CoupleBeansMascot className="w-20 h-14 mx-auto" interactive={false} />

          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-heading font-bold tracking-tight text-[#3D2432]">
            Pairfect Plus Passes
          </h1>

          <p className="max-w-2xl mx-auto text-sm sm:text-base text-[#7A4B5D] leading-relaxed font-sans">
            One pass unlocks both partners&apos; accounts together. No recurring auto-debit surprises — renew only when you choose.
          </p>

          {/* User Sign-In Notice if unauthenticated */}
          {!user && (
            <div className="mt-4 p-4 rounded-2xl bg-amber-50/90 border border-amber-200/80 text-amber-950 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-sm text-left shadow-xs">
              <div className="flex items-center gap-2.5">
                <AlertCircle className="w-5 h-5 text-amber-600 shrink-0" />
                <span>
                  <strong>Sign in required to activate:</strong> Passes are bound to your couple account.
                </span>
              </div>
              <Link
                href={`/login?redirect=${encodeURIComponent("/checkout" + (planParam ? `?plan=${planParam}` : ""))}`}
                className="btn-journal py-2 px-4 text-xs font-sans font-semibold shrink-0 w-full sm:w-auto inline-flex items-center justify-center gap-1.5"
              >
                <span>Sign In First</span>
                <PikaIcon icon={ArrowRightDuoStrokeIcon} size={13} />
              </Link>
            </div>
          )}

          {/* Active Membership Banner if already Plus */}
          {isPlus && (
            <div className="mt-4 p-4 rounded-2xl bg-emerald-50/90 border border-emerald-200/80 text-emerald-950 flex items-center justify-center gap-3 text-sm shadow-xs">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
              <span>
                <strong>Pairfect Plus is currently active for both of you</strong>
                {isLifetime
                  ? " (Forever Pass)"
                  : daysRemaining !== null
                  ? ` (${daysRemaining} ${daysRemaining === 1 ? "day" : "days"} remaining)`
                  : ""}
                . Renewing now extends your pass.
              </span>
            </div>
          )}
        </div>

        {/* Error Alert */}
        {lastError && (
          <div className="p-4 rounded-2xl bg-[#FFF0F4] border border-[#F5CAD6] text-[#802030] flex items-start gap-3 text-sm shadow-xs">
            <AlertCircle className="w-5 h-5 text-[#E8527D] shrink-0 mt-0.5" />
            <div className="flex-1">
              <span className="font-semibold block">Checkout Notice:</span>
              <span>{lastError}</span>
            </div>
          </div>
        )}

        {/* Trial Success Message */}
        {trialMessage && (
          <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 flex items-center gap-3 text-sm animate-fade-in shadow-xs">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            <span className="font-semibold">{trialMessage}</span>
          </div>
        )}

        {/* 7-Day Free Trial Banner for Eligible Couples */}
        {!isPlus && trialEligible && (
          <div className="p-6 rounded-3xl bg-gradient-to-r from-[#FFFDFB] via-[#FFF4F7] to-[#FFE8F0] border border-[#F5CAD6] shadow-sm flex flex-col sm:flex-row items-center justify-between gap-5 text-center sm:text-left">
            <div className="flex flex-col sm:flex-row items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-[#E8527D] text-white flex items-center justify-center shrink-0 shadow-md shadow-[#E8527D]/20">
                <PikaIcon icon={SparkleAi01DuoStrokeIcon} size={22} />
              </div>
              <div>
                <span className="font-heading font-bold tracking-tight text-lg text-[#3D2432]">
                  Try Pairfect Plus free for 7 days — no card required
                </span>
                <p className="text-xs text-[#7A4B5D] mt-1 max-w-xl leading-relaxed font-sans">
                  Full access for both of you. Seal time-capsule letters for future anniversaries, and play all 14 quiz packs.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleActivateTrial}
              disabled={trialLoading}
              className="btn-journal py-3 px-6 text-xs font-sans font-semibold shrink-0 w-full sm:w-auto shadow-sm whitespace-nowrap cursor-pointer hover:scale-[1.02] active:scale-98 transition-transform inline-flex items-center justify-center gap-1.5"
            >
              <span>{trialLoading ? "Activating..." : "Start 7-Day Free Trial"}</span>
              {!trialLoading && <PikaIcon icon={ArrowRightDuoStrokeIcon} size={14} />}
            </button>
          </div>
        )}

        {/* 4 Pricing Cards Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 items-stretch">
          {primaryPlans.map((plan) => {
            const isSelected = selectedPlan.id === plan.id;
            return (
              <div
                key={plan.id}
                role="button"
                tabIndex={0}
                aria-pressed={isSelected}
                onClick={() => {
                  setSelectedPlan(plan);
                  setLastError(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    setSelectedPlan(plan);
                    setLastError(null);
                  }
                }}
                className={`relative cursor-pointer rounded-[28px] p-6 transition-all duration-300 flex flex-col justify-between group ${
                  isSelected
                    ? "bg-gradient-to-b from-[#FFFDFE] to-[#FFF4F7] border-2 border-[#E8527D] shadow-[0_12px_36px_rgba(232,82,125,0.14)] ring-4 ring-[#E8527D]/10 sm:-translate-y-1 z-10"
                    : "bg-white/90 hover:bg-white border border-[#F5CAD6] hover:border-[#E8527D]/50 shadow-[0_4px_20px_rgba(61,36,50,0.04)] hover:shadow-[0_8px_30px_rgba(232,82,125,0.08)] hover:-translate-y-0.5"
                }`}
              >
                <div className="space-y-4">
                  {/* Title & Radio indicator */}
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-heading font-bold tracking-tight text-[#3D2432] text-xl">
                        {plan.name}
                      </h3>
                      <p className="text-xs text-[#7A4B5D] font-sans mt-0.5">
                        {plan.durationDays ? `${plan.durationDays} days access` : "Lifetime access"}
                        {plan.popular ? " · Most popular" : ""}
                      </p>
                    </div>
                    <div
                      className={`w-6 h-6 rounded-full flex items-center justify-center transition-all shrink-0 mt-0.5 ${
                        isSelected
                          ? "bg-[#E8527D] text-white shadow-xs scale-105"
                          : "border-2 border-[#F5CAD6] bg-white group-hover:border-[#E8527D]/40"
                      }`}
                    >
                      {isSelected ? (
                        <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                      ) : null}
                    </div>
                  </div>

                  {/* Price Row */}
                  <div>
                    <div className="flex items-baseline gap-1.5">
                      <span className="font-heading font-bold text-3xl sm:text-4xl text-[#3D2432] tracking-tight tabular-nums">
                        ₹{plan.amount.toLocaleString("en-IN")}
                      </span>
                      <span className="text-xs text-[#7A4B5D] font-sans font-medium">
                        {getPeriodLabel(plan)}
                      </span>
                    </div>
                    <div className="mt-1.5 inline-block text-[11px] font-sans font-semibold px-2.5 py-0.5 rounded-md bg-[#FFF0F4] text-[#802030] border border-[#F5CAD6]/70">
                      {getPerMonthOrPartnerText(plan)}
                    </div>
                  </div>

                  {/* Subtitle */}
                  <p className="text-xs text-[#7A4B5D] leading-relaxed min-h-[2.5rem] font-sans">
                    {plan.subtitle}
                  </p>

                  {/* Features List */}
                  <div className="pt-3.5 border-t border-[#F5CAD6]/70 space-y-2.5">
                    <div className="text-xs font-sans font-semibold text-[#7A4B5D]">
                      Included for both of you:
                    </div>
                    <ul className="space-y-2 text-xs text-[#3D2432]">
                      {plan.features.slice(0, 4).map((feat, idx) => (
                        <li key={idx} className="flex items-start gap-2">
                          <div className="w-4 h-4 rounded-full bg-[#FFF0F4] text-[#E8527D] flex items-center justify-center shrink-0 mt-0.5 border border-[#F5CAD6]/60">
                            <Check className="w-2.5 h-2.5 stroke-[2.5]" />
                          </div>
                          <span className="leading-snug">{feat}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                {/* Plan Selection Action Button */}
                <div className="pt-5 mt-auto">
                  <div
                    className={`w-full py-2.5 px-4 rounded-xl text-xs font-sans font-semibold text-center transition-all inline-flex items-center justify-center gap-1.5 ${
                      isSelected
                        ? "bg-[#E8527D] text-white shadow-sm"
                        : "bg-[#FFF0F4] text-[#802030] group-hover:bg-[#FFE3EB] border border-[#F5CAD6]"
                    }`}
                  >
                    {isSelected ? (
                      <>
                        <PikaIcon icon={CheckTickCircleDuoStrokeIcon} size={14} />
                        <span>Selected Pass</span>
                      </>
                    ) : (
                      <>
                        <span>Choose Pass</span>
                        <PikaIcon icon={ArrowRightDuoStrokeIcon} size={13} />
                      </>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Checkout Execution Panel */}
        <div className="p-6 sm:p-8 rounded-[32px] bg-white/95 border border-[#F5CAD6] shadow-[0_8px_32px_rgba(232,82,125,0.08)] paper-grain relative space-y-6 overflow-hidden">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-[#F5CAD6]/70 pb-6 gap-4">
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-2xl bg-[#FFF0F4] border border-[#F5CAD6] text-[#E8527D] flex items-center justify-center shrink-0 shadow-xs">
                <CreditCard className="w-6 h-6" />
              </div>
              <div>
                <h2 className="font-heading font-bold tracking-tight text-[#3D2432] text-xl sm:text-2xl">
                  Instant Payment &amp; Activation
                </h2>
                <p className="text-xs text-[#7A4B5D] mt-0.5 font-sans">
                  Encrypted checkout with UPI (Google Pay, PhonePe, Paytm), Debit/Credit Cards &amp; Netbanking.
                </p>
              </div>
            </div>
            <div className="sm:text-right bg-[#FFF5F8] sm:bg-transparent p-3 sm:p-0 rounded-xl border sm:border-0 border-[#F5CAD6]/60 flex sm:block items-center justify-between">
              <div>
                <span className="text-xs font-sans font-medium text-[#7A4B5D] block">
                  Total Due ({selectedPlan.name})
                </span>
                <span className="text-3xl sm:text-4xl font-heading font-bold text-[#3D2432] tracking-tight tabular-nums">
                  ₹{selectedPlan.amount.toLocaleString("en-IN")}
                </span>
              </div>
            </div>
          </div>

          {/* Contact Prefill Inputs */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-sans font-semibold text-[#7A4B5D] mb-1.5">
                Your Name
              </label>
              <input
                type="text"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                className="w-full px-4 py-3 text-sm rounded-xl border border-[#F5CAD6] bg-[#FFF5F8] text-[#3D2432] placeholder:text-[#736065] focus:bg-white focus:border-[#E8527D] focus:ring-2 focus:ring-[#E8527D]/20 outline-none transition-all shadow-xs"
                placeholder="Alex Smith"
              />
            </div>
            <div>
              <label className="block text-xs font-sans font-semibold text-[#7A4B5D] mb-1.5">
                Email Address
              </label>
              <input
                type="email"
                value={customerEmail}
                onChange={(e) => setCustomerEmail(e.target.value)}
                className="w-full px-4 py-3 text-sm rounded-xl border border-[#F5CAD6] bg-[#FFF5F8] text-[#3D2432] placeholder:text-[#736065] focus:bg-white focus:border-[#E8527D] focus:ring-2 focus:ring-[#E8527D]/20 outline-none transition-all shadow-xs"
                placeholder="alex@example.com"
              />
            </div>
            <div>
              <label className="block text-xs font-sans font-semibold text-[#7A4B5D] mb-1.5">
                Phone Number (Optional)
              </label>
              <input
                type="tel"
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                className="w-full px-4 py-3 text-sm rounded-xl border border-[#F5CAD6] bg-[#FFF5F8] text-[#3D2432] placeholder:text-[#736065] focus:bg-white focus:border-[#E8527D] focus:ring-2 focus:ring-[#E8527D]/20 outline-none transition-all shadow-xs"
                placeholder="Leave blank for all UPI options"
              />
              <span className="text-[10px] text-[#7A4B5D]/70 mt-1 block">
                Optional — leave blank to choose from all UPI apps at checkout.
              </span>
            </div>
          </div>

          {/* Pay Button & Security Info */}
          <div className="pt-3 flex flex-col sm:flex-row items-center justify-between gap-4 border-t border-[#F5CAD6]/70">
            <div className="flex flex-wrap items-center gap-4 text-xs font-sans text-[#7A4B5D]">
              <div className="flex items-center gap-1.5">
                <PikaIcon icon={ShieldCheckDuoStrokeIcon} size={15} className="text-emerald-600" />
                <span>256-bit SSL Encrypted</span>
              </div>
              <span className="text-[#F5CAD6]">·</span>
              <div className="flex items-center gap-1.5">
                <PikaIcon icon={HeartDuoStrokeIcon} size={15} className="text-[#E8527D]" />
                <span>One Pass for Both Partners</span>
              </div>
              <span className="text-[#F5CAD6]">·</span>
              <div className="flex items-center gap-1.5">
                <PikaIcon icon={SparkleAi01DuoStrokeIcon} size={15} className="text-amber-500" />
                <span>Instant Activation</span>
              </div>
            </div>

            <div className="w-full sm:w-auto">
              <CashfreeCheckoutButton
                planId={selectedPlan.id}
                planName={selectedPlan.name}
                displayAmount={`₹${selectedPlan.amount.toLocaleString("en-IN")}`}
                phone={customerPhone}
                customerName={formatDisplayName(customerName || profile?.display_name, "")}
                buttonText={`Pay ₹${selectedPlan.amount.toLocaleString("en-IN")} securely`}
                onSuccess={(orderId) => {
                  router.push(`/payment-status?order_id=${encodeURIComponent(orderId)}`);
                }}
                onError={(err) => {
                  handleError(err);
                }}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 py-3.5 px-8 rounded-xl font-sans text-sm font-semibold text-white bg-[#E8527D] hover:bg-[#D13D68] active:scale-[0.99] transition-all shadow-md hover:shadow-lg cursor-pointer whitespace-nowrap"
              />
            </div>
          </div>
        </div>

        {/* Feature Highlights Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 text-xs">
          <div className="p-5 rounded-2xl bg-white/80 border border-[#F5CAD6] space-y-2 shadow-xs hover:border-[#E8527D]/40 hover:bg-white transition-all">
            <div className="w-9 h-9 rounded-xl bg-[#FFF0F4] border border-[#F5CAD6] text-[#E8527D] flex items-center justify-center">
              <PikaIcon icon={CameraDuoStrokeIcon} size={17} />
            </div>
            <strong className="block font-heading font-bold tracking-tight text-[#3D2432] text-sm">
              Free photobooth
            </strong>
            <p className="text-[#7A4B5D] leading-relaxed font-sans">
              Photo strip capture and downloads are included on the free plan.
            </p>
          </div>

          <div className="p-5 rounded-2xl bg-white/80 border border-[#F5CAD6] space-y-2 shadow-xs hover:border-[#E8527D]/40 hover:bg-white transition-all">
            <div className="w-9 h-9 rounded-xl bg-[#FFF0F4] border border-[#F5CAD6] text-amber-600 flex items-center justify-center">
              <Scale className="w-4 h-4" />
            </div>
            <strong className="block font-heading font-bold tracking-tight text-[#3D2432] text-sm">
              AI Vibe Judge
            </strong>
            <p className="text-[#7A4B5D] leading-relaxed font-sans">
              An AI judge gives a playful verdict on lighthearted debates.
            </p>
          </div>

          <div className="p-5 rounded-2xl bg-white/80 border border-[#F5CAD6] space-y-2 shadow-xs hover:border-[#E8527D]/40 hover:bg-white transition-all">
            <div className="w-9 h-9 rounded-xl bg-[#FFF0F4] border border-[#F5CAD6] text-[#E8527D] flex items-center justify-center">
              <PikaIcon icon={BookmarkDuoStrokeIcon} size={17} />
            </div>
            <strong className="block font-heading font-bold tracking-tight text-[#3D2432] text-sm">
              Shared memories
            </strong>
            <p className="text-[#7A4B5D] leading-relaxed font-sans">
              Revisit saved letters and memories in your shared space. Download photo strips to keep them on your device.
            </p>
          </div>

          <div className="p-5 rounded-2xl bg-white/80 border border-[#F5CAD6] space-y-2 shadow-xs hover:border-[#E8527D]/40 hover:bg-white transition-all">
            <div className="w-9 h-9 rounded-xl bg-[#FFF0F4] border border-[#F5CAD6] text-[#802030] flex items-center justify-center">
              <InfinityIcon className="w-4 h-4" />
            </div>
            <strong className="block font-heading font-bold tracking-tight text-[#3D2432] text-sm">
              No Auto-Debit Traps
            </strong>
            <p className="text-[#7A4B5D] leading-relaxed font-sans">
              Recharge with simple passes when you need them. No surprise recurring charges ever.
            </p>
          </div>
        </div>

        {/* Back Link */}
        <div className="text-center pt-2">
          <Link
            href="/dashboard"
            className="text-xs font-sans font-medium text-[#7A4B5D] hover:text-[#3D2432] underline underline-offset-4 transition-colors"
          >
            Return to Dashboard
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function CheckoutPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-dvh bg-[#FFF4F7] flex items-center justify-center">
          <div className="flex flex-col items-center gap-3">
            <div className="w-8 h-8 rounded-full border-3 border-[#F5CAD6] border-t-[#E8527D] animate-spin" />
            <p className="font-mono text-xs text-[#7A4B5D] uppercase tracking-wider">
              Loading passes...
            </p>
          </div>
        </div>
      }
    >
      <CheckoutContent />
    </Suspense>
  );
}
