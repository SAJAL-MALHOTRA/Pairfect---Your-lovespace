# Pairfect Addendum — Surgeon Reviewer

- Check against `.firstwright/policy.md` release criteria: zero critical bugs, zero unimplemented/dead UI actions, zero cross-partner leakage, zero regressions on mobile `320–430px` or Safari.
- Verify Next.js 16 conventions (`src/proxy.ts`, server/client boundaries, `next/dynamic` deferred landing bundles so LCP stays `< 2.0s` and Lighthouse `90+`).
- Verify analytics changes never leak PII, invite codes, or private content, and never silently drop Vercel Analytics when `gtag` is blocked.
- Verify server-side AES-256-GCM paths (`src/lib/encryption.ts`) keep authenticated pair-ownership checks intact and Range `206` support for iOS Safari audio.
- Flag any unverified privacy/storage marketing copy or placeholder UI.
