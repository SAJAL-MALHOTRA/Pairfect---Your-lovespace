---
id: P2-01
title: Unify Dashboard into responsive Board 03 Sanctuary and fix mobile/a11y bugs
status: done
blocked_by: []
spec: .firstwright/specs/phase-2-dashboard-sanctuary.md
design_spec: docs/design/phase-2-dashboard-spec.md
---

## Owned Files
- `src/app/dashboard/page.tsx`
- `src/app/dashboard/dashboard-data.ts`
- `src/components/meanwhile-card.tsx`
- `src/components/navigation.tsx`
- `src/components/ui/morph-popover.tsx`
- `src/components/push-opt-in-banner.tsx`
- `src/components/memory-resurfacing-card.tsx`
- `src/scripts/test-dashboard-sanctuary.mjs`

## Checks
- `npx tsc --noEmit`
- `node --test src/scripts/test-dashboard-sanctuary.mjs`
- Full suite, build, ESLint, and Playwright `320px`/`375px`/`430px`/`768px`/`1280px` verification by `fw-test-automator`
