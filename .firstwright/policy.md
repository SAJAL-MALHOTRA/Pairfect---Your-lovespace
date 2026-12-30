# Pairfect Engineering Policy & Release Gate

## Mandatory Quality Pipeline
Substantial features follow:
`Inspect existing implementation -> Design spec -> Implementation -> Independent review (Visual + Code + Browser/Tests + Privacy/Security when triggered) -> Fix & retest -> User approval -> Commit & deploy`

Never let the implementing agent be the sole judge of its own diff.

## Pairfect Release Criteria (Blocking)
- **Mobile Lighthouse performance:** 90+
- **LCP:** < 2.0s
- **Accessibility:** WCAG AA (`>= 4.5:1` text, `>= 3:1` UI/large text, keyboard + focus-visible)
- **Mobile layouts:** verified cleanly across `320px–430px` with zero horizontal overflow and `>= 44px` tap targets
- **Automated tests:** all passing (`npx tsc --noEmit`, `node --test src/scripts/test-*.mjs`, `npm run build`)
- **Critical bugs:** zero
- **Unimplemented / dead UI actions:** zero (every visible button, dial, knob, or link must work)
- **Cross-partner privacy issues:** zero (strict pair scoping, RLS, no PII/secrets in analytics or logs)
- **Deployment / git:** explicit user approval required before commit, push, PR merge, production SQL, or deploy

## Privacy & Claims Guardrails
- Never pass PII, user IDs, email addresses, invite codes, note text, or encrypted payloads into analytics events; scrub query strings/hashes (`?code=`, `?redirect=`, `#s=`) across Vercel `beforeSend`, GA4 `config`/`set`/`page_view`, and all custom events.
- Never advertise blanket E2EE or permanent-storage guarantees unless the implementation actually enforces them.
- Keep secrets/keys strictly out of git, docs, and client bundles.

## Strategic Priority
Activation is the top bottleneck (200+ registered users vs 4–5 active couples). Prioritize registration, partner invitation reliability, first shared experience, and trustworthy activation telemetry before new decorative features.
