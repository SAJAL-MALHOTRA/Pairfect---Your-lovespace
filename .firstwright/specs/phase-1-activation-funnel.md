# Phase 1 Spec — Activation Telemetry & Onboarding Drop-off Fix

## Problem
Pairfect has 200+ registered users but only 4–5 active couples. Code audit uncovered four concrete defects blocking both visibility and conversion:
1. `partner_invite_opened` never fires on new invite links (`src/app/onboarding/page.tsx:116` still gates it behind deleted E2EE `secret || legacyKey` fragments).
2. `trackActivationEvent` (`src/lib/analytics.ts:47-74`) aborts when `window.gtag` is blocked, dropping **Vercel Analytics** too for all activation events.
3. No funnel telemetry exists for invite creation/sharing (`partner_invite_created`, `partner_invite_shared`), and `ritual_completed` misses Love Letters and Whisper Radio.
4. Signed-up users who already set `profile.display_name` (email signup or Google OAuth) are still forced through Step 1 ("What should your partner call you?") on `/onboarding`, and `/onboarding` reads `window.location.search` in `useState` instead of `useSearchParams()`, risking SSR hydration mismatch on `/onboarding?code=XXXX`.

## Owned Files
- `src/lib/analytics.ts`
- `src/app/onboarding/page.tsx`
- `src/app/signup/page.tsx`
- `src/app/love-letter/page.tsx`
- `src/components/whisper/whisper-recorder-modal.tsx`
- `src/scripts/test-analytics-activation.mjs` (new unit test)

## Non-Goals
- Do not change Supabase schema, RLS policies, or `/api/auth/*` backend endpoints.
- Do not redesign `/onboarding` visual layout or colors (preserve `#CE2D62`, `#E8527D`, `#FFF4F7`, 4-box `OtpInput`, and copy).
- Do not pass PII, user IDs, email addresses, invite codes, or message text to any analytics event.

## Test Seams
- Pure activation dispatcher seam in `src/lib/analytics.ts` tested in `src/scripts/test-analytics-activation.mjs`:
  1. Blocked `gtag` still dispatches Vercel Analytics immediately in production.
  2. Late-loading `gtag` dispatches once without duplicating Vercel Analytics.
  3. `onceKey` deduplicates per storage scope (`sessionStorage` for `partner_invite_opened`, `localStorage` for one-time milestones).
  4. Emitted params never contain invite codes, user IDs, or query strings (`page_location` is fixed path only).
  5. Onboarding step derivation skips Step 1 when `profile.display_name` is already set unless the user explicitly clicks Back.

## Acceptance Criteria
1. `partner_invite_opened` fires for every valid `/onboarding?code=XXXX` visit (signed-out or signed-in) without requiring `#s=`/`#k=` hash fragments.
2. `trackActivationEvent` dispatches to Vercel Analytics independently of `window.gtag` availability, supports `partner_invite_created` and `partner_invite_shared`, and deduplicates cleanly with zero PII/codes in payloads.
3. Users arriving on `/onboarding` with an existing non-empty `profile.display_name` land directly on Step 2 (or Step 3 when hosting / opening an invite link), while the Step 2 Back button still opens Step 1 to edit their nickname; `/onboarding` reads `?code=` via `useSearchParams()` inside `<Suspense>`.
4. `ritual_completed` fires cleanly on Love Letter sent (`letter_sent`), Love Letter opened (`letter_opened`), and Whisper sent (`whisper_sent`), and Google signup on `/signup` fires `sign_up` (`method: "google"`).
5. `npx tsc --noEmit`, `node --test src/scripts/test-*.mjs` (including new `test-analytics-activation.mjs`), and `npm run build` all pass with zero errors.
