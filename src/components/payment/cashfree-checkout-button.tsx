"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { load } from "@cashfreepayments/cashfree-js";
import { createClient } from "@/lib/supabase/client";
import { Loader2, ShieldCheck, ArrowRight } from "lucide-react";
import { trackCheckoutStarted } from "@/lib/analytics";

interface CashfreeCheckoutButtonProps {
  planId: string;
  planName?: string;
  displayAmount?: string;
  phone?: string;
  customerName?: string;
  className?: string;
  buttonText?: string;
  onSuccess?: (orderId: string) => void;
  onError?: (errorMessage: string) => void;
}

export function CashfreeCheckoutButton({
  planId,
  displayAmount,
  phone,
  customerName,
  className,
  buttonText,
  onSuccess,
  onError,
}: CashfreeCheckoutButtonProps) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleCheckout = async () => {
    setLoading(true);
    setError(null);
    trackCheckoutStarted(planId);

    try {
      const supabase = createClient();
      let {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session) {
        const { data: refreshed } = await supabase.auth
          .refreshSession()
          .catch(() => ({ data: { session: null } }));
        session = refreshed?.session || null;
      }

      if (!session) {
        router.push(`/login?redirect=${encodeURIComponent("/checkout?plan=" + planId)}`);
        return;
      }

      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };

      if (session?.access_token) {
        headers["Authorization"] = `Bearer ${session.access_token}`;
      }

      const res = await fetch("/api/create-order", {
        method: "POST",
        headers,
        body: JSON.stringify({
          plan_id: planId,
          phone: phone || undefined,
          customer_name: customerName || undefined,
        }),
      });

      const data = await res.json().catch(() => null);

      if (res.status === 401) {
        setError(data?.error || "Your session may have expired. Please sign in again.");
        onError?.(data?.error);
        setLoading(false);
        return;
      }

      const isDodoRedirect =
        data?.gateway === "dodo" &&
        typeof data?.checkout_url === "string" &&
        data.checkout_url.startsWith("https://");

      if (!res.ok || (!isDodoRedirect && !data?.payment_session_id)) {
        const errorMsg =
          data?.error || "Couldn't start checkout right now. Please try again.";
        setError(errorMsg);
        onError?.(errorMsg);
        setLoading(false);
        return;
      }

      // Gateway A: Dodo Payments hosted checkout redirect
      if (isDodoRedirect) {
        window.location.assign(data.checkout_url);
        return;
      }

      // Gateway B: Cashfree Web SDK modal strictly synced with server order environment
      const envMode: "production" | "sandbox" =
        data?.cf_mode === "production" ||
        process.env.NEXT_PUBLIC_CASHFREE_ENV === "production"
          ? "production"
          : "sandbox";

      const cashfree = await load({
        mode: envMode,
      });

      if (!cashfree) {
        throw new Error("Couldn't open the payment sheet. Please try again.");
      }

      const checkoutResult = await cashfree.checkout({
        paymentSessionId: data.payment_session_id,
        redirectTarget: "_modal",
      });

      if (checkoutResult?.error) {
        console.warn("[Cashfree Checkout Modal Dismissed/Error]:", checkoutResult.error);
        const errorMsg = checkoutResult.error.message || "Payment cancelled or dismissed.";
        setError(errorMsg);
        onError?.(errorMsg);
      } else {
        onSuccess?.(data.order_id);
      }
      setLoading(false);
    } catch (err: unknown) {
      console.error("[Checkout Exception]:", err);
      const msg =
        err instanceof Error ? err.message : "Something went wrong opening checkout.";
      setError(msg);
      onError?.(msg);
      setLoading(false);
    }
  };

  return (
    <div className="w-full">
      <button
        type="button"
        onClick={handleCheckout}
        disabled={loading}
        className={
          className ||
          "w-full flex items-center justify-center gap-2 py-3 px-6 rounded-xl font-heading font-bold text-white bg-[#E8527D] hover:bg-[#D13D68] shadow-md transition-all disabled:opacity-50 cursor-pointer"
        }
      >
        {loading ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin text-white" />
            <span>Opening checkout…</span>
          </>
        ) : (
          <>
            <ShieldCheck className="w-4 h-4 text-rose-200" />
            <span>
              {buttonText ||
                `Pay ${displayAmount ? displayAmount : ""} securely`}
            </span>
            <ArrowRight className="w-4 h-4 ml-1 opacity-70" />
          </>
        )}
      </button>

      {error && (
        <p className="mt-2 text-sm text-[var(--action)] text-center font-medium" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
