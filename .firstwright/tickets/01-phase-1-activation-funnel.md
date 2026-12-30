---
id: P1-01
title: Fix activation telemetry and onboarding step friction
status: done
blocked_by: []
spec: .firstwright/specs/phase-1-activation-funnel.md
---

## Owned Files
- `src/lib/analytics.ts`
- `src/app/onboarding/page.tsx`
- `src/app/signup/page.tsx`
- `src/app/love-letter/page.tsx`
- `src/components/whisper/whisper-recorder-modal.tsx`
- `src/scripts/test-analytics-activation.mjs`

## Checks
- `npx tsc --noEmit`
- `node --test src/scripts/test-analytics-activation.mjs`
- Full suite + build verified by `fw-test-automator`
