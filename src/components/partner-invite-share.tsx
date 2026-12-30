import type { RefObject } from "react";
import { Check, Copy, Heart, RefreshCw, Share2 } from "lucide-react";
import connection from "@/components/ui/connection.module.css";

interface PartnerInviteShareProps {
  link: string;
  code: string;
  rawCode: string;
  copiedCode: boolean;
  copiedLink: boolean;
  notice: string | null;
  regenerating: boolean;
  regenerated: boolean;
  loading: boolean;
  linkRef: RefObject<HTMLInputElement | null>;
  onCopyCode: () => Promise<void>;
  onShare: () => Promise<void>;
  onCopyLink: () => Promise<void>;
  onRegenerate: () => void;
  onCancel: () => Promise<void>;
}

export function PartnerInviteShare({
  link,
  code,
  rawCode,
  copiedCode,
  copiedLink,
  notice,
  regenerating,
  regenerated,
  loading,
  linkRef,
  onCopyCode,
  onShare,
  onCopyLink,
  onRegenerate,
  onCancel,
}: PartnerInviteShareProps) {
  return (
    <section className={`${connection.card} text-center`} aria-labelledby="invite-share-heading">
      <span className="mx-auto mb-4 grid size-12 place-items-center rounded-full bg-[#FFE8F0] border border-[#F5CAD6] text-[#E8527D]">
        <Heart className="size-5" aria-hidden="true" />
      </span>
      <p className={`${connection.eyebrow} mb-2.5`}>Made for the two of you</p>
      <h1 id="invite-share-heading" className={connection.title}>
        Share your code
      </h1>
      <p className={`${connection.description} mt-2.5`}>
        Give this code only to your partner so they can join your space.
      </p>

      {/* Primary Hero 4-Digit Code Box */}
      <div className="mt-5 rounded-2xl border border-[#F5CAD6] bg-[#FFF4F7] px-4 py-5">
        <p className="text-[11px] font-mono font-semibold uppercase tracking-[0.14em] text-[#8E2945]">
          Partner code
        </p>
        <p
          aria-label={`Partner code ${rawCode}`}
          className="mt-2 font-mono text-4xl sm:text-5xl font-bold tracking-[0.22em] text-[#1F1619] tabular-nums select-all pl-[0.22em]"
        >
          {code}
        </p>
      </div>

      {/* Primary Actions: Copy Code + Optional Share Link */}
      <div className="mt-4 space-y-2.5">
        <button
          type="button"
          onClick={onCopyCode}
          disabled={!rawCode || regenerating}
          className={`${connection.primary} w-full`}
        >
          {copiedCode ? <Check className="size-4" aria-hidden="true" /> : <Copy className="size-4" aria-hidden="true" />}
          <span>{copiedCode ? "Code copied!" : `Copy code ${rawCode}`}</span>
        </button>

        {link && (
          <button
            type="button"
            onClick={onShare}
            disabled={regenerating}
            className={`${connection.secondary} w-full`}
          >
            <Share2 className="size-4" aria-hidden="true" />
            <span>Send quick link instead</span>
          </button>
        )}

        {(notice || copiedCode || copiedLink) && (
          <p role="status" className="text-xs leading-relaxed text-[#8E2945]">
            {notice ||
              (copiedCode
                ? `Code ${rawCode} copied. Text it to your partner.`
                : "Quick link copied. Send it to your partner.")}
          </p>
        )}
      </div>

      {/* Live Waiting Indicator */}
      <div className={`${connection.status} mt-5 text-left`} role="status">
        <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-[#E8527D]" aria-hidden="true" />
        <div>
          <p className="font-semibold">Waiting for your partner to join…</p>
          <p className="mt-1 text-xs text-[#59474C]">
            This screen updates automatically the moment they enter your code.
          </p>
        </div>
      </div>

      {/* Optional Link & Regenerate Controls */}
      <details className={`${connection.details} mt-4`}>
        <summary>More options</summary>
        {link && (
          <div className="mt-3 space-y-2 text-left">
            <label htmlFor="partner-share-link" className="block text-xs font-semibold text-[#59474C]">
              Direct link
            </label>
            <input
              id="partner-share-link"
              ref={linkRef}
              type="text"
              readOnly
              value={link}
              className={connection.field}
              onFocus={(event) => event.currentTarget.select()}
            />
            <button type="button" onClick={onCopyLink} disabled={regenerating} className={`${connection.secondary} w-full text-xs`}>
              {copiedLink ? <Check className="size-4" aria-hidden="true" /> : <Copy className="size-4" aria-hidden="true" />}
              <span>{copiedLink ? "Link copied!" : "Copy direct link"}</span>
            </button>
          </div>
        )}

        <button
          type="button"
          onClick={onRegenerate}
          disabled={regenerating}
          className="mt-3 flex min-h-11 items-center gap-2 rounded-lg text-xs font-semibold text-[#8E2945] hover:text-[#D13D68] disabled:opacity-50 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E8527D]"
        >
          <RefreshCw className={`size-3.5 ${regenerating ? "animate-spin" : ""}`} aria-hidden="true" />
          <span>
            {regenerating ? "Generating new code…" : regenerated ? "New code ready!" : "Generate a new code"}
          </span>
        </button>
        <p className="text-left text-xs leading-relaxed text-[#59474C]">
          Generating a new code replaces your old one immediately.
        </p>
      </details>

      <button
        type="button"
        onClick={onCancel}
        disabled={loading || regenerating}
        className="mt-3 min-h-11 rounded-lg px-3 text-xs text-[#59474C] hover:text-[#8E2945] underline underline-offset-4 cursor-pointer disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E8527D]"
      >
        Cancel invite
      </button>
    </section>
  );
}
