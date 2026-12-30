import { publicMetadata } from "@/lib/public-metadata";
import { Suspense } from "react";
import CheckoutPage from "@/app/checkout/page";

export const metadata = publicMetadata("/pricing", "Pairfect Plus for couples", "Compare Plus passes for both partners and choose how long to unlock shared extras.", "plus", true);

export default function PricingPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-dvh bg-[#FFF4F7] flex items-center justify-center">
          <div className="flex flex-col items-center gap-3">
            <div className="w-8 h-8 rounded-full border-4 border-[#F5CAD6] border-t-[#E8527D] animate-spin" />
            <p className="font-mono text-xs text-[#59474C] uppercase tracking-wider">
              Loading sanctuary passes...
            </p>
          </div>
        </div>
      }
    >
      <CheckoutPage />
    </Suspense>
  );
}
