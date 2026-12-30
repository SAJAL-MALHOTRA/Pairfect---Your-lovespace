# Phase 2 Spec — Unified Responsive Dashboard (Board 03 Sanctuary)

## Problem
Audit of `/dashboard` (`src/app/dashboard/page.tsx`, 1,593 lines) found:
1. `<CitySelectorModal />` was trapped inside `<div className="hidden lg:block">`, making the compact mobile Meanwhile city/weather strip a 100% dead UI action on `< 1024px` phones.
2. Separate `lg:hidden` and `hidden lg:block` trees mounted simultaneously — firing **2× `GET /api/meanwhile`**, running a hidden 1-second `LiveCountdownTimer` `setInterval`, and hydrating `MemoryResurfacingCard`, `JournalCard`, `BorderBeam`, `CardFlip`, and `MorphingDialog` on mobile for zero visible pixels.
3. Missing visible `<h1>` on mobile, missing mobile `/api/dashboard-summary` error/retry banner, white-on-`#E8527D`/`--burgundy` primary CTAs failing WCAG AA 4.5:1, `< 44px` tap targets on `MorphPopover` / pills / nav buttons, duplicate desktop `Send hug` button on `/dashboard`, and incomplete mobile bottom-nav active highlights.
4. Sprawling 11-section legacy desktop layout repeating Love Letters / Gratitude Jar / Photo Booth 2–3× alongside static placeholder "Keepsake ideas" cards.

## Design Spec
Full implementable visual, layout, contrast, copy, and state spec: `docs/design/phase-2-dashboard-spec.md` (authored by `fw-ui-designer`).

## Owned Files
- `src/app/dashboard/page.tsx`
- `src/app/dashboard/dashboard-data.ts`
- `src/components/meanwhile-card.tsx`
- `src/components/navigation.tsx`
- `src/components/ui/morph-popover.tsx`
- `src/components/push-opt-in-banner.tsx`
- `src/components/memory-resurfacing-card.tsx`
- `src/scripts/test-dashboard-sanctuary.mjs` (new unit test)

## Non-Goals
- Do not change backend API routes, Supabase schema, or RLS policies (`/api/dashboard-summary` already returns `counts.moments`).
- Do not touch `/journal`, `/play`, `/moments`, or landing page routes.
- Do not introduce new npm dependencies.

## Acceptance Criteria
1. Single unified responsive DOM tree on `/dashboard` (`320px–1280px`) with zero `lg:hidden` / `hidden lg:block` section duplication, exactly one visible `<h1>` at every breakpoint, one `MeanwhileCard` mount (1× `GET /api/meanwhile`), and `CitySelectorModal` + `PlusPaywallModal` mounted at root of `<main>` so tapping Meanwhile opens the city picker on both mobile and desktop.
2. Zero 1-second `LiveCountdownTimer` interval, zero unused `tabActive`, zero static placeholder `KEEPSAKE_MEMORIES` / `CardFlip` / `BorderBeam`, and shared `summary.status === "error"` + `Try again` banner visible on both mobile and desktop.
3. All primary CTAs use `--action: #CE2D62` (`hover: #B42555`), Trial banner link on `#FFE8F0` uses `#B42555`, all interactive controls on mobile meet `>= 44px` (`min-h-11`), zero horizontal overflow down to `320px`, and `PushOptInBanner` wraps `localStorage` safely inside `try/catch`.
4. Mobile 4-tab bottom nav highlights `Date night` across `/play`, `/play/*`, `/photo-booth`, `/cinema`, `/roulette`, `/quiz`, `/iq-duel`, `/riddle`, `/vibe-judge`, `/focus`, and `Keepsakes` across `/moments`, `/fridge`, `/love-letter`, `/bouquet`, `/gratitude-jar`, `/whisper`, `/mixtape`; desktop floating top-right `Send hug` is hidden when `isHomeActive`.
5. `npx tsc --noEmit`, `node --test src/scripts/test-*.mjs` (including `test-dashboard-sanctuary.mjs`), `npm run build`, and Playwright responsive/accessibility verification all pass cleanly.
