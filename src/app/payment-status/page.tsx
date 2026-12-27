"use client";

import React, { useEffect, useState, Suspense, useCallback } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { useAuth } from "@/components/providers/auth-provider";
import { trackPaymentConfirmed } from "@/lib/analytics";
import {
  CheckCircle2,
  XCircle,
  Clock,
  ArrowRight,
  RotateCcw,
  ShieldCheck,
  Heart,
  Loader2,
  AlertTriangle,
} from "lucide-react";

interface OrderStatusResult {
  order_id: string;
  order_status: "PAID" | "ACTIVE" | "EXPIRED" | "FAILED" | "PENDING" | string;
  subscription_granted?: boolean;
  amount?: number;
  currency?: string;
  payment_session_id?: string;
  created_at?: string;
  error?: string;
}

function formatAmount(amount: number, currency = "INR"): string {
  try {
    return new Intl.NumberFormat(currency === "INR" ? "en-IN" : "en-US", {
      style: "currency",
      currency,
      maximumFractionDigits: amount % 1 === 0 ? 0 : 2,
    }).format(amount);
  } catch {
    return `${currency === "INR" ? "₹" : `${currency} `}${amount}`;
  }
}

function PaymentStatusContent() {
  const searchParams = useSearchParams();
  const { refreshSession } = useAuth();
  const orderId = searchParams.get("order_id");

  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<OrderStatusResult | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [authRequired, setAuthRequired] = useState(false);
  const [forbidden, setForbidden] = useState(false);
  const [pollCount, setPollCount] = useState(0);

  const fetchStatus = useCallback(async () => {
    if (!orderId) {
      setErrorMessage("We couldn't find your order details in this link.");
      setLoading(false);
      return;
    }

    setLoading(true);
    setErrorMessage(null);
    setForbidden(false);
    setAuthRequired(false);

    try {
      const supabase = createClient();
      const {
        data: { session },
      } = await supabase.auth.getSession();

      const headers: Record<string, string> = {};
      if (session?.access_token) {
        headers["Authorization"] = `Bearer ${session.access_token}`;
      }

      const res = await fetch(
        `/api/cashfree/order-status?order_id=${encodeURIComponent(orderId)}`,
        { headers }
      );
      const json = await res.json().catch(() => null);

      if (res.status === 401) {
        setAuthRequired(true);
        setLoading(false);
        return;
      }

      if (res.status === 403) {
        setForbidden(true);
        setErrorMessage(
          json?.error || "This receipt belongs to another Pairfect account."
        );
        setLoading(false);
        return;
      }

      if (!res.ok || !json) {
        setErrorMessage(
          json?.error || "We couldn't confirm your payment just yet. Please try again in a moment."
        );
        setLoading(false);
        return;
      }

      setData(json);
      if (
        json?.order_status?.toUpperCase() === "PAID" ||
        json?.order_status?.toUpperCase() === "SUCCESS"
      ) {
        trackPaymentConfirmed(
          orderId,
          json?.currency || "INR",
          typeof json?.amount === "number" ? json.amount : Number(json?.amount) || undefined
        );
        refreshSession(false).catch(() => {});
      }
      setLoading(false);
    } catch {
      setErrorMessage("We hit a brief connection issue checking your receipt. Please try again.");
      setLoading(false);
    }
  }, [orderId, refreshSession]);

  useEffect(() => {
    void fetchStatus();
  }, [fetchStatus]);

  // Gently auto-refresh up to 5 times while payment is settling (e.g. Dodo webhook / UPI clearing)
  useEffect(() => {
    const status = data?.order_status?.toUpperCase();
    const stillPending =
      !loading &&
      !authRequired &&
      !forbidden &&
      orderId &&
      status &&
      status !== "PAID" &&
      status !== "SUCCESS" &&
      status !== "FAILED" &&
      status !== "EXPIRED" &&
      status !== "CANCELLED";

    if (!stillPending || pollCount >= 5) return;

    const timer = setTimeout(() => {
      setPollCount((c) => c + 1);
      void fetchStatus();
    }, 3000);
    return () => clearTimeout(timer);
  }, [data, loading, authRequired, forbidden, orderId, pollCount, fetchStatus]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FFF4F7] text-[#1F1619] flex flex-col items-center justify-center p-6">
        <div className="bg-[#FFFDFB] border border-[#F5CAD6] rounded-3xl p-8 max-w-md w-full text-center shadow-[0_18px_45px_-22px_rgba(232,82,125,0.28)] space-y-4">
          <Loader2 className="w-10 h-10 text-[#E8527D] animate-spin mx-auto" />
          <h1 className="font-heading text-xl font-bold">Checking your payment…</h1>
          <p className="text-sm text-[#6B4E5D]">
            Confirming your Pairfect Plus pass for both of you.
          </p>
        </div>
      </div>
    );
  }

  if (authRequired) {
    return (
      <div className="min-h-screen bg-[#FFF4F7] text-[#1F1619] flex flex-col items-center justify-center p-6">
        <div className="bg-[#FFFDFB] border border-[#F5CAD6] rounded-3xl p-8 max-w-md w-full text-center shadow-[0_18px_45px_-22px_rgba(232,82,125,0.28)] space-y-4">
          <div className="w-12 h-12 rounded-full bg-[#FFE8F0] text-[#E8527D] flex items-center justify-center mx-auto">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <h1 className="font-heading text-xl font-bold">Sign in to view your receipt</h1>
          <p className="text-sm text-[#6B4E5D]">
            Sign back into your Pairfect account so we can confirm your Plus pass.
          </p>
          <Link
            href={`/login?redirect=${encodeURIComponent(
              `/payment-status?order_id=${orderId || ""}`
            )}`}
            className="inline-flex items-center justify-center w-full py-3 px-6 rounded-full font-heading font-bold text-sm text-white bg-[#E8527D] hover:bg-[#D13D68] transition-colors shadow-sm"
          >
            Sign in to continue
          </Link>
        </div>
      </div>
    );
  }

  if (forbidden || (!data && errorMessage)) {
    return (
      <div className="min-h-screen bg-[#FFF4F7] text-[#1F1619] flex flex-col items-center justify-center p-6">
        <div className="bg-[#FFFDFB] border border-[#F5CAD6] rounded-3xl p-8 max-w-md w-full text-center shadow-[0_18px_45px_-22px_rgba(232,82,125,0.28)] space-y-4">
          <div className="w-12 h-12 rounded-full bg-[#FFE8F0] text-[#D13D68] flex items-center justify-center mx-auto">
            {forbidden ? <XCircle className="w-6 h-6" /> : <AlertTriangle className="w-6 h-6" />}
          </div>
          <h1 className="font-heading text-xl font-bold">
            {forbidden ? "Receipt unavailable" : "Couldn't check your payment"}
          </h1>
          <p className="text-sm text-[#6B4E5D] leading-relaxed">{errorMessage}</p>
          <div className="space-y-2.5 pt-1">
            {!forbidden && orderId && (
              <button
                type="button"
                onClick={() => void fetchStatus()}
                className="w-full flex items-center justify-center gap-2 py-3 px-6 rounded-full font-heading font-bold text-sm text-white bg-[#E8527D] hover:bg-[#D13D68] transition-colors cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Try again</span>
              </button>
            )}
            <Link
              href="/dashboard"
              className="inline-flex items-center justify-center w-full py-3 px-6 rounded-full font-sans font-semibold text-sm text-[#59474C] bg-[#FFE8F0]/70 hover:bg-[#FFE8F0] transition-colors"
            >
              Back to Dashboard
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const normalizedStatus = data?.order_status?.toUpperCase() || "PENDING";
  const isPaid = normalizedStatus === "PAID" || normalizedStatus === "SUCCESS";
  const isFailed =
    normalizedStatus === "FAILED" ||
    normalizedStatus === "EXPIRED" ||
    normalizedStatus === "CANCELLED";
  const isPending = !isPaid && !isFailed;

  const statusLabel = isPaid
    ? "Paid"
    : isFailed
    ? "Not completed"
    : "Pending";

  return (
    <div className="min-h-screen bg-[#FFF4F7] text-[#1F1619] flex flex-col items-center justify-center p-6">
      <div className="w-full max-w-md bg-[#FFFDFB] border border-[#F5CAD6] rounded-3xl p-7 sm:p-8 shadow-[0_22px_54px_-24px_rgba(232,82,125,0.28)] space-y-6">
        <div className="text-center space-y-2.5">
          {isPaid && (
            <div className="w-14 h-14 rounded-full bg-emerald-50 border border-emerald-200 flex items-center justify-center mx-auto text-emerald-600">
              <CheckCircle2 className="w-7 h-7" />
            </div>
          )}
          {isFailed && (
            <div className="w-14 h-14 rounded-full bg-[#FFE8F0] border border-[#F5CAD6] flex items-center justify-center mx-auto text-[#D13D68]">
              <XCircle className="w-7 h-7" />
            </div>
          )}
          {isPending && (
            <div className="w-14 h-14 rounded-full bg-amber-50 border border-amber-200 flex items-center justify-center mx-auto text-amber-600">
              <Clock className="w-7 h-7 animate-pulse" />
            </div>
          )}

          <h1 className="font-heading text-2xl font-bold tracking-tight">
            {isPaid && "Welcome to Pairfect Plus"}
            {isFailed && "Payment didn't go through"}
            {isPending && "Still confirming your payment"}
          </h1>

          <p className="text-sm text-[#6B4E5D] leading-relaxed">
            {isPaid &&
              (data?.subscription_granted === false
                ? "Your payment came through! Connect with your partner or refresh in a moment to finish activating Plus."
                : "You're all set — both you and your partner now have full Pairfect Plus access.")}
            {isFailed &&
              "Your bank or UPI app didn't complete this payment. No amount was charged."}
            {isPending &&
              "Your payment is still clearing — this usually takes less than a minute."}
          </p>
        </div>

        {data && (
          <div className="bg-[#FFF4F7]/75 border border-[#F5CAD6] rounded-2xl p-4 sm:p-5 space-y-3 text-sm">
            {data.amount !== undefined && (
              <div className="flex justify-between items-center text-[#6B4E5D]">
                <span>Amount</span>
                <span className="font-heading font-bold text-[#1F1619] text-base tabular-nums">
                  {formatAmount(Number(data.amount), data.currency || "INR")}
                </span>
              </div>
            )}

            <div className="flex justify-between items-center text-[#6B4E5D]">
              <span>Status</span>
              <span
                className={`font-semibold px-2.5 py-0.5 rounded-full text-xs ${
                  isPaid
                    ? "bg-emerald-100 text-emerald-700"
                    : isFailed
                    ? "bg-[#FFE8F0] text-[#D13D68]"
                    : "bg-amber-100 text-amber-800"
                }`}
              >
                {statusLabel}
              </span>
            </div>

            <div className="flex justify-between items-center gap-3 text-[#6B4E5D] pt-1 border-t border-[#F5CAD6]/60">
              <span className="shrink-0">Receipt</span>
              <span className="font-mono text-[11px] text-[#59474C] truncate">
                {data.order_id}
              </span>
            </div>
          </div>
        )}

        <div className="space-y-2.5 pt-1">
          {isPaid && (
            <Link
              href="/dashboard"
              className="w-full flex items-center justify-center gap-2 py-3.5 px-6 rounded-full font-heading font-bold text-sm text-white bg-[#E8527D] hover:bg-[#D13D68] shadow-[0_10px_24px_-8px_rgba(232,82,125,0.5)] transition-all"
            >
              <Heart className="w-4 h-4 fill-white" />
              <span>Return to your sanctuary</span>
              <ArrowRight className="w-4 h-4 ml-0.5" />
            </Link>
          )}

          {isPending && (
            <button
              type="button"
              onClick={() => void fetchStatus()}
              className="w-full flex items-center justify-center gap-2 py-3 px-6 rounded-full font-heading font-bold text-sm text-white bg-[#E8527D] hover:bg-[#D13D68] transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Check again</span>
            </button>
          )}

          {isFailed && (
            <Link
              href="/checkout"
              className="w-full flex items-center justify-center gap-2 py-3.5 px-6 rounded-full font-heading font-bold text-sm text-white bg-[#E8527D] hover:bg-[#D13D68] transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Try again at checkout</span>
            </Link>
          )}

          <div className="flex items-center justify-center gap-1.5 text-xs text-[#736065] pt-2">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
            <span>One pass covers both of you · No auto-debit</span>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function PaymentStatusPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#FFF4F7] flex items-center justify-center">
          <Loader2 className="w-8 h-8 animate-spin text-[#E8527D]" />
        </div>
      }
    >
      <PaymentStatusContent />
    </Suspense>
  );
}
