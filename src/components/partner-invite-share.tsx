import type { RefObject } from "react";
import { Check, Copy, Heart, RefreshCw, Share2 } from "lucide-react";
import connection from "@/components/ui/connection.module.css";

interface PartnerInviteShareProps {
  link: string;
  code: string;
  invite: string;
  copied: boolean;
  copiedInvite: boolean;
  notice: string | null;
  regenerating: boolean;
  regenerated: boolean;
  loading: boolean;
  linkRef: RefObject<HTMLInputElement | null>;
  inviteRef: RefObject<HTMLTextAreaElement | null>;
  onShare: () => Promise<void>;
  onCopy: () => Promise<void>;
  onCopyInvite: () => Promise<void>;
  onRegenerate: () => Promise<void>;
  onCancel: () => Promise<void>;
}

export function PartnerInviteShare({
  link, code, invite, copied, copiedInvite, notice, regenerating, regenerated,
  loading, linkRef, inviteRef, onShare, onCopy, onCopyInvite, onRegenerate, onCancel,
}: PartnerInviteShareProps) {
  return (
    <section className={`${connection.card} text-center`} aria-labelledby="invite-share-heading">
      <span className="mx-auto mb-5 grid size-12 place-items-center rounded-full bg-[#FFE8F0] border border-[#F5CAD6] text-[#E8527D]">
        <Heart className="size-5" aria-hidden="true" />
      </span>
      <p className={`${connection.eyebrow} mb-3`}>Made for the two of you</p>
      <h1 id="invite-share-heading" className={connection.title}>Invite your other half</h1>
      <p className={`${connection.description} mt-3`}>Send your partner this link. They can sign in or create an account, then accept your invitation.</p>

      <div className={`${connection.status} mt-5 text-left`} role="status">
        <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-[#E8527D]" aria-hidden="true" />
        <div>
          <p className="font-semibold">Waiting for your partner to accept…</p>
          <p className="mt-1 text-xs text-[#59474C]">This screen will update automatically when they join.</p>
        </div>
      </div>

      {link ? <div className="mt-5 space-y-3 text-left">
        <label htmlFor="partner-share-link" className="block text-xs font-semibold text-[#59474C]">Your invitation link</label>
        <input id="partner-share-link" ref={linkRef} type="text" readOnly value={link} className={connection.field} onFocus={(event) => event.currentTarget.select()} />
        <button type="button" onClick={onShare} disabled={!link} className={`${connection.primary} w-full`}>
          <Share2 className="size-4" aria-hidden="true" /> Send invite link
        </button>
        <button type="button" onClick={onCopy} disabled={!link} className={`${connection.secondary} w-full`}>
          {copied ? <Check className="size-4" aria-hidden="true" /> : <Copy className="size-4" aria-hidden="true" />}
          {copied ? "Copied!" : "Copy invite link"}
        </button>
        <p role="status" className="text-xs leading-relaxed text-[#8E2945]">
          {notice || (copied ? "Invite link copied. Send it to your partner." : "Only share this invitation with your partner.")}
        </p>
      </div> : <div className="mt-5 space-y-3">
        <p className={connection.description}>Create a fresh invitation to share from this device.</p>
        <button type="button" onClick={onRegenerate} disabled={regenerating} className={`${connection.primary} w-full`}>
          <RefreshCw className={`size-4 ${regenerating ? "animate-spin" : ""}`} aria-hidden="true" />
          {regenerating ? "Creating invitation…" : "Create a fresh invitation"}
        </button>
      </div>}

      <details className={`${connection.details} mt-5`}>
        <summary>Other ways to share</summary>
        <p className="mt-2 text-xs leading-relaxed text-[#59474C]">Your partner can paste this full invite on the join screen. The short room code alone won’t unlock your space.</p>
        {invite && (
          <div className="mt-4 space-y-2">
            <label htmlFor="partner-share-string" className="block text-xs font-semibold text-[#59474C]">Full invite</label>
            <textarea id="partner-share-string" ref={inviteRef} readOnly value={invite} rows={2} className={`${connection.field} resize-none font-mono text-xs`} onFocus={(event) => event.currentTarget.select()} />
            <button type="button" onClick={onCopyInvite} className={`${connection.secondary} w-full text-xs`}>
              {copiedInvite ? <Check className="size-4" aria-hidden="true" /> : <Copy className="size-4" aria-hidden="true" />}
              {copiedInvite ? "Copied!" : "Copy full invite"}
            </button>
          </div>
        )}
        <p className="mt-4 text-xs text-[#59474C]">Room code <span className="ml-2 font-mono font-semibold tracking-widest text-[#1F1619] tabular-nums">{code}</span></p>
        <button type="button" onClick={onRegenerate} disabled={regenerating} className="mt-3 flex min-h-11 items-center gap-2 rounded-lg text-xs font-semibold text-[#8E2945] hover:text-[#D13D68] disabled:opacity-50 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E8527D]">
          <RefreshCw className={`size-3.5 ${regenerating ? "animate-spin" : ""}`} aria-hidden="true" />
          {regenerating ? "Replacing invitation…" : regenerated ? "New invitation ready" : "Replace invitation link"}
        </button>
        <p className="text-xs leading-relaxed text-[#59474C]">Replacing the invitation makes the old link stop working.</p>
      </details>

      <button type="button" onClick={onCancel} disabled={loading} className="mt-3 min-h-11 rounded-lg px-3 text-xs text-[#59474C] hover:text-[#8E2945] underline underline-offset-4 cursor-pointer disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E8527D]">Cancel invite</button>
    </section>
  );
}
