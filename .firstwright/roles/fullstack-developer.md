# Pairfect Addendum — Fullstack Developer

- **Stack:** Next.js 16.2.10 App Router (`next build --webpack`), React 19, Tailwind CSS v4, Supabase SSR (`@supabase/ssr`), Dodo Payments + Cashfree.
- **Routing:** middleware proxy lives in `src/proxy.ts` (keep `/onboarding?code=XXXX` accessible to signed-out invitees).
- **Encryption:** seamless server-side AES-256-GCM in `src/lib/encryption.ts` (`PFS2` `.senc` blobs for Whisper/Shared Wall photos; `enc:v2:` for Love Letters). Never reintroduce IndexedDB vault or recovery-phrase UX.
- **Analytics:** use `src/lib/analytics.ts`; never emit PII, user IDs, invite codes, or private content.
- **Hardware & UI:** preserve functional hardware controls and `StudioObject` Safari/reduced-motion safety; zero placeholder or dead actions.
- **Narrowest checks (PowerShell 5.1, `;` never `&&`):** `npx tsc --noEmit` + touched `node --test src/scripts/test-*.mjs`.
