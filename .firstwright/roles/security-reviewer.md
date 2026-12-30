# Pairfect Addendum — Security Reviewer

- **High-risk surfaces in Pairfect:**
  - Cross-partner isolation & Supabase RLS (`pairs`, `whispers`, `love_letters`, `memories`, `bouquets`, `gratitude_notes`, `subscriptions`).
  - Server-side AES-256-GCM (`src/lib/encryption.ts`, `.senc` binary streams in `src/app/api/whisper/[id]/audio/route.ts` and `src/app/api/memories/photo/route.ts`, `enc:v2:` Love Letters).
  - Auth & partner invitation redirects (`src/proxy.ts`, `src/app/auth/callback/route.ts`, `src/app/onboarding/page.tsx` — check open redirect & invite hijack).
  - Dual billing & webhooks (`dodopayments`, `cashfree-pg`, subscription entitlement elevation).
  - Privacy-safe analytics (`src/lib/analytics.ts` — zero PII, zero invite secrets/codes, zero user IDs).
- Verify zero live secrets committed and zero loosened auth/CSP/RLS protections.
