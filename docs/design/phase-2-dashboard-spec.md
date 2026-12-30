# Phase 2 UI/UX Design Specification — Pairfect Unified Responsive Dashboard (`/dashboard`)

> **Owner:** `fw-ui-designer` · **Implementer:** `fw-fullstack-developer` · **Verification:** `fw-test-automator` & `fw-surgeon-reviewer`
> **Target Files:**
> - `src/app/dashboard/page.tsx` (primary refactor — single unified responsive tree)
> - `src/app/dashboard/dashboard-data.ts` (expose existing `counts.moments` from `/api/dashboard-summary`)
> - `src/components/meanwhile-card.tsx` (single responsive sky strip covering all 4 states cleanly)
> - `src/components/navigation.tsx` (mobile 4-tab active states, `44px` mobile icon buttons, suppress duplicate desktop top-right `Send hug` on `/dashboard`)
> - `src/components/ui/morph-popover.tsx` (`44px` tap target, `--action` WCAG AA submit button, `320px` width clamp)
> - `src/components/push-opt-in-banner.tsx` (`--action` WCAG AA Enable CTA, `44px` tap targets, remove hardcoded `mb-6`)
> - `src/components/memory-resurfacing-card.tsx` (`--action` WCAG AA heading/toggle contrast, `44px` expand toggle)

---

## SURFACE / MODE

- **Surface:** Pairfect Authenticated Home Dashboard (`/dashboard`) and Mobile 4-Tab Navigation Active States (`src/components/navigation.tsx`).
- **Mode:** **Operate** — calm, private two-person home sanctuary where couples check partner presence, glimpse their partner's sky, complete one daily ritual, launch a date night, or open a keepsake in one tap.
- **Core Product Directive:** Replace the split `lg:hidden` / `hidden lg:block` trees in `src/app/dashboard/page.tsx` with **one single responsive Board 03 Sanctuary tree**. Eliminate duplicate `MeanwhileCard` mounts (double `GET /api/meanwhile`), hidden 1-second countdown timers (`LiveCountdownTimer`), dead `tabActive` subscription, static placeholder `KEEPSAKE_MEMORIES` cards, `CardFlip` gimmick deck, noisy `BorderBeam` chrome, and 2–3× repeated Love Letters / Gratitude Jar / Photo Booth modules.

---

## DESIGN SYSTEM USED

Grounded directly in Pairfect's incumbent design truth:

| Source | Path | Role |
|---|---|---|
| Brand & Material Principles | `DESIGN.md` | Roobert + Plus Jakarta Sans, crisp white workspace, warm ivory stationery, rose (creator) & sky (partner), upper-left 3D lighting, object + next action together on mobile |
| Product Scope & Guardrails | `PRODUCT.md`, `.firstwright/policy.md` | Everyday/LDR couples, activation priority, zero unverified claims, WCAG AA, mobile `320–430px` zero overflow, `>= 44px` tap targets, Lighthouse 90+, LCP `< 2.0s` |
| Visual Taste & Locked Tokens | `.firstwright/taste.md`, `src/app/globals.css` (L100–225) | Blush Sanctuary tokens (`--bg`, `--bg-secondary`, `--paper-warm`, `--action`, `--rose-display`, `--text`, `--text-soft`, `--hairline`, `--border`, `--ring`, `--error-ink`, `--status-online`, `--status-offline`) & `transitions.dev` motion tokens |
| App Shell & Sidebar Offsets | `src/app/globals.css` (L1296–1315), `src/components/navigation.tsx` | `.sanctuary-page-pane` (`lg:pl-[15rem]`, `xl:pl-[16rem]`, `pl-0` when collapsed), fixed mobile top bar (`56px + safe-area`), fixed mobile 4-tab bottom bar (`64px + safe-area`), fixed desktop top-right utility cluster (`top-4 right-5`) |
| Dashboard Data Hook & API | `src/app/dashboard/dashboard-data.ts`, `src/app/api/dashboard-summary/route.ts` | Single `useDashboardData(userId, activePairId)` resource; API already returns `counts.{letters, moments, gratitude, mixtapes}`, `recentLetters`, `recentMoments`, `recentGratitude`, `latestMixtape` |
| Presence State Machine | `src/lib/presence/pair-presence.ts` | `profilePresence` (`loading`, `signed_out`, `unpaired`, `pair_inactive`, `invite_pending`, `presence_connecting`, `partner_online`, `partner_offline`, `presence_unavailable`) |
| Subscription & Pricing Truth | `src/hooks/use-subscription.ts`, `src/lib/plans.ts` | `isPlus`, `isTrial`, `daysRemaining`; truthful pass pricing (`₹129` Plus Monthly, `₹249` 3-Month, `₹799` 1-Year, `₹1,999` Forever, one pass covers both, no auto-debit) |
| Existing 3D & Photo Assets | `public/keepsakes/*.webp`, `public/keepsakes/botanical/daisy.webp`, `public/rituals/rose-wax.webp`, `public/booth/couple-heart.jpg`, `public/cozy-movie-night.jpg` | Upper-left lit Blender 3D objects and real photography |

---

## LAYOUT

### 1. Single DOM Hierarchy (Zero Breakpoint Tree Duplication)

Render **one** `<main id="main-content">` inside `<div className="relative min-h-[100dvh] flex flex-col items-center overflow-x-hidden sanctuary-page-pane">`:

```text
<main id="main-content">
  <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 xl:gap-8 items-start">

    <!-- PRIMARY COLUMN (lg:col-span-7, order 1 on all viewports) -->
    <div class="lg:col-span-7 space-y-5 lg:space-y-6 min-w-0">
      1. Presence & Greeting Header (<header> with visible <h1> + Send hug OR Pair up →)
      2. Shared Summary Error Banner (only when isPairedActive && summary.status === "error")
      3. Single Responsive Meanwhile Sky Strip (only when isPairedActive — 1 mount, 1 fetch)
      4. TODAY Single Time-Aware Ritual Card (soft blush #FFF2F6 + 3D daisy + single CTA)
      5. Date Night Section (2-up Photo Booth & Cinema + 2-up Games & Focus quick cards)
      6. Keepsakes Section (Featured latest real keepsake card + 6-room single responsive <ul>)
    </div>

    <!-- COMPANION RAIL (lg:col-span-5, flows beneath on <1024px, right rail on >=1024px) -->
    <aside aria-label="Sanctuary highlights" class="lg:col-span-5 space-y-5 lg:space-y-6 min-w-0">
      <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-1 gap-5 lg:gap-6">
        7. Relationship Journey & Next Milestone / Static Anniversary Card (or Pair Invite card if unpaired)
        8. Recent Activity Feed (only when isPairedActive)
      </div>
      9. MemoryResurfacingCard ("On This Day" — only when isPairedActive; self-hides if empty)
      10. PushOptInBanner (only when isPairedActive; self-hides after choice)
      11. Pairfect Plus Card (when !isPlus) OR Trial Countdown Bar (when isPlus && isTrial)
    </aside>

  </div>

  <!-- ROOT-LEVEL MODALS (rendered ONCE outside any responsive visibility wrapper) -->
  <CitySelectorModal ... />
  <PlusPaywallModal ... />
</main>
```

### 2. Spacing Scale (Strict 4px Base)

| Token / Usage | Value | Tailwind Class |
|---|---|---|
| Micro gap (icon-to-label, dot-to-text) | `8px` | `gap-2` |
| Compact gap (card internal rows, mobile 2-up gutter) | `12px` | `gap-3` |
| Standard card padding (mobile) / gutter (tablet+) | `16px` | `p-4` / `gap-4` |
| Section vertical rhythm (mobile) / generous card padding | `20px` | `space-y-5` / `p-5` |
| Section vertical rhythm (desktop) / primary card padding (`sm+`) | `24px` | `lg:space-y-6` / `sm:p-6` |
| Desktop 2-column room gutter (`lg` / `xl`) | `24px` / `32px` | `lg:gap-6 xl:gap-8` |
| Outer `<main>` horizontal padding | `16px` / `24px` / `32px` | `px-4 sm:px-6 lg:px-8` |
| Outer `<main>` top padding (clears fixed mobile top bar & fixed desktop top-right chrome) | `72px + safe-area` (`< lg`), `64px` (`lg+`) | `pt-[calc(4.5rem+env(safe-area-inset-top))] lg:pt-16` |
| Outer `<main>` bottom padding (clears fixed 64px mobile bottom nav) | `96px + safe-area` (`< lg`), `64px` (`lg+`) | `pb-[calc(6rem+env(safe-area-inset-bottom))] lg:pb-16` |

### 3. Per-Breakpoint Geometry (`320px`, `375px`, `430px`, `768px`, `1280px`)

| Breakpoint | Shell Chrome | Container Max Width & Inner Width | Grid & Section Behavior |
|---|---|---|---|
| **320px** (Small mobile floor) | Fixed top bar (`56px`), fixed 4-tab bottom bar (`64px`) | `w-full px-4` -> `288px` inner | Single column. Presence header truncates partner name cleanly (`min-w-0 flex-1`) beside `Send hug` / `Pair up →`. Meanwhile bar wraps weather cleanly onto line 2 if needed (`flex-wrap`). TODAY daisy scales to `w-16 h-16` (`64px`) at `< 375px` (`w-16 h-16 min-[375px]:w-20 min-[375px]:h-20`) so headline never squeezes past 12ch. Date night 2-up cards (`138px` each) & Games/Focus 2-up stay tidy with `truncate`. Keepsakes 6 pills scroll smoothly inside a bounded `overflow-x-auto` rail (`-mx-1 px-1`) with **zero page-level horizontal overflow**. `MorphPopover` clamps to `max-w-[calc(100vw-2rem)]` (`288px`). |
| **375px** (Standard phone — iPhone SE/13/14) | Fixed top bar + 4-tab bottom bar | `w-full px-4` -> `343px` inner | Calm Board 03 above-the-fold framing: Presence header (~52px) + Meanwhile strip (~48px) + TODAY card (~136px, `80px` daisy) + Date night heading + 2-up Photo Booth & Cinema (~216px) all visible in initial viewport (~520px). Keepsakes + Companion Rail flow smoothly below. |
| **430px** (Large phone — Pro Max) | Fixed top bar + 4-tab bottom bar | `w-full px-4` -> `398px` inner | Generous breathing room across 2-up photo cards (`193px` each) and Keepsakes featured card; all 6 keepsake pills display comfortable touch labels (`min-h-11`). |
| **768px** (Tablet portrait — `md`) | Fixed top bar + 4-tab bottom bar (sidebar hidden `< 1024px`) | `max-w-2xl mx-auto px-6` -> `624px` inner | Centered single primary column (prevents stretched full-bleed cards). Meanwhile strip expands its secondary desktop sky row (`sm:flex`). Companion Rail pairs Journey/Milestone + Recent Activity side-by-side (`md:grid-cols-2`), followed by Plus/Trial full-width below. |
| **1024px** (`lg` laptop) | Fixed left sidebar (`240px`, collapsible) + fixed top-right Bell/Account (`Send hug` hidden in nav on `/dashboard`) | `.sanctuary-page-pane` (`pl-60`) -> `784px` pane; `max-w-6xl px-6` -> `736px` inner | 2-column room (`lg:grid-cols-12 lg:gap-6`): Primary `lg:col-span-7` (`415px`) + Companion Rail `lg:col-span-5` (`297px`). Keepsakes `<ul>` shifts from horizontal pill strip to `lg:grid lg:grid-cols-3 lg:gap-3` 3D Blender room tiles. |
| **1280px** (`xl` desktop) | Fixed left sidebar (`256px`, collapsible) + fixed top-right Bell/Account | `.sanctuary-page-pane` (`xl:pl-64`) -> `1024px` pane; `max-w-6xl px-8` -> `960px` inner | 2-column room (`lg:grid-cols-12 xl:gap-8`): Primary `lg:col-span-7` (`541px`) + Companion Rail `lg:col-span-5` (`387px`). Optimal proportions for 2-up Date Night (`262px` each), 3-column Keepsakes shelf (`172px` tiles), and airy right rail. When sidebar collapses (`data-sidebar-collapsed="true"`), `<main>` centers cleanly inside `max-w-6xl`. |

---

## COMPONENTS

### 1. Component Disposition (Reuse vs Refine vs Retire)

| Component | File | Disposition | Exact Action |
|---|---|---|---|
| **Presence & Greeting Header** | `src/app/dashboard/page.tsx` | **New unified block** | Single `<header>` with `<h1>`, `UserAvatar`, `PresenceDot`, truthful `profilePresence`, and `MorphPopover` (`Send hug`) or `Pair up →` `<Link>` |
| **Summary Error Banner** | `src/app/dashboard/page.tsx` | **New shared block** | Single inline error + `Try again` (`min-h-11`) visible on BOTH mobile & desktop whenever `isPairedActive && summary.status === "error"` |
| **MeanwhileCard** | `src/components/meanwhile-card.tsx` | **Refine (single responsive mount)** | Mount ONCE on `/dashboard`. Replace giant `600px` desktop card with responsive Sky Companion Strip (`#EEF5FC`, `min-h-12` on mobile, 2-row sky summary on `sm+`). Show `waiting_partner` state visibly (do not return `null`). Keep `GET /api/meanwhile` strictly single-fetch |
| **TODAY Ritual Card** | `src/app/dashboard/page.tsx` | **Reuse & refine** | Soft blush `#FFF2F6`, `1px` `--border`, time-aware prompt, 3D `/keepsakes/botanical/daisy.webp`, single primary action to `/gratitude-jar` |
| **Date Night Block** | `src/app/dashboard/page.tsx` | **Reuse & expand** | 2-up photo cards (`Photo Booth` + `Cinema`) + 2-up quick access cards (`Games` `/play` with `/keepsakes/deck.webp` + `Focus` `/focus` with sky `Timer` icon) |
| **Keepsakes Shelf** | `src/app/dashboard/page.tsx` | **Reuse & unify** | Featured real keepsake card (priority: `latestLetter` -> `latestWhisper` -> `latestMixtape` -> first-letter CTA) + ONE responsive `<ul>` of 6 rooms (44px horizontal pills `< lg`, 3×2 3D Blender tiles with real counts `lg+`) |
| **Journey & Milestone / Anniversary Card** | `src/app/dashboard/page.tsx` | **Refine (static)** | Replaces `LiveCountdownTimer` (`setInterval` removed completely!) + desktop Narrative Card. Shows static days together, milestone progress bar, and static `daysUntilAnniversary` badge + `Dates` (`/calendar`) link. Switches cleanly to Pair Invite activation card when unpaired |
| **Recent Activity Card** | `src/app/dashboard/page.tsx` | **Reuse & refine** | Shows up to 3 real items (letters, moments, gratitude) with short dates, loading skeleton, error fallback, and instructive empty state |
| **MemoryResurfacingCard** | `src/components/memory-resurfacing-card.tsx` | **Reuse + WCAG fix** | Mount ONCE in Companion Rail (only when `isPairedActive`). Self-returns `null` if no memories. Fix `text-[var(--burgundy)]` -> `text-[var(--action)]` and `min-h-11` on expand toggle |
| **PushOptInBanner** | `src/components/push-opt-in-banner.tsx` | **Reuse + WCAG fix** | Mount ONCE in Companion Rail (only when `isPairedActive`). Remove hardcoded `mb-6`. Fix Enable CTA to `bg-[var(--action)]` + `min-h-11` and Dismiss to `min-h-11` |
| **Pairfect Plus Card / Trial Bar** | `src/app/dashboard/page.tsx` | **Refine (calm sanctuary)** | Remove `BorderBeam` and pink gradient CTA. Render calm blush `#FFF6F9` card with truthful copy + `bg-[var(--action)]` CTA when `!isPlus`, or `#FFE8F0` trial bar (`#B42555` link) when `isPlus && isTrial`, or `null` when paid Plus |
| **CitySelectorModal** | `src/components/city-selector-modal.tsx` | **Reuse (relocate mount)** | Move to root of `<main>` (outside any breakpoint wrapper) so tapping `MeanwhileCard` opens it cleanly on BOTH mobile & desktop! |
| **PlusPaywallModal** | `src/components/plus-paywall-modal.tsx` | **Reuse** | Mounted ONCE at root of `<main>` |
| **MorphPopover** | `src/components/ui/morph-popover.tsx` | **Refine (a11y)** | `BUTTON_HEIGHT = 44` (`min-h-11`), submit button `bg-[var(--action)] hover:bg-[#B42555]`, inner buttons `min-h-10` / `min-h-11` on touch, error text `text-[var(--error-ink)]`, width clamp for `320px` |
| **Navigation (Mobile 4-Tab + Desktop Chrome)** | `src/components/navigation.tsx` | **Refine** | Exact active-state route map (see below); bump mobile top-bar menu & close icon buttons to `min-w-11 min-h-11`; hide desktop floating `Send hug` when `isHomeActive` (`isPairedActive && !isHomeActive`) so `/dashboard` never shows two `Send hug` pills |
| **RETIRED from `/dashboard`** | `src/app/dashboard/page.tsx` | **Remove cleanly** | Delete `LiveCountdownTimer`, `computeCountdown` (replace with pure `computeDaysUntilAnniversary`), dead `tabActive`/`subscribeVisibility`, static `KEEPSAKE_MEMORIES`, `DATE_CARD_DECK`, `CardFlip`, `MorphingDialog*`, `DateDeckArtwork`, `MemoryKeepsakeArtwork`, `BorderBeam`, `EnvelopePreview`, `GratitudeJarPreview`, `CoupleBeansMascot`, `AvatarStack`, and inline `JournalCard` (route `/journal` stays live) |

### 2. Mobile 4-Tab Bottom Navigation Active-State Specification (`src/components/navigation.tsx`)

Define a deterministic route prefix helper:

```ts
const matchesRoute = (pathname: string, route: string) =>
  pathname === route || pathname.startsWith(`${route}/`);
```

| Tab | `href` | Active Route Match (`aria-current="page"`) | Active Visual Treatment | Inactive Visual Treatment |
|---|---|---|---|---|
| **Home** | `/dashboard` | `/dashboard`, `/home` | `text-[var(--action)] font-bold` (`4.92:1` on `#FFFCF9`) + subtle top pill or `bg-[#FFF2F6]` container (not color-alone!) | `text-[#644C56] hover:text-[var(--action)]` (`7.58:1` on `#FFFCF9`) |
| **Date night** | `/play` | `/play` (incl. `/play/*`), `/photo-booth`, `/cinema`, `/roulette`, `/quiz`, `/iq-duel`, `/riddle`, `/vibe-judge`, `/focus` | Same active treatment (`aria-current="page"`) | Same inactive treatment |
| **Keepsakes** | `/moments` | `/moments`, `/fridge`, `/love-letter`, `/bouquet`, `/gratitude-jar`, `/whisper`, `/mixtape` | Same active treatment (`aria-current="page"`) | Same inactive treatment |
| **More** | `<button>` | `isMobileMenuOpen === true` (`aria-expanded={isMobileMenuOpen}`, `aria-controls="pairfect-mobile-menu"`) | `text-[var(--action)] font-bold bg-[#FFF2F6]` | Same inactive treatment |

### 3. Complete Interactive & Runtime State Matrix

Every component and page branch MUST support all required states:

| State | Trigger Condition | Exact UI Behavior |
|---|---|---|
| **1. Initial Loading** | `loading && (!user || !pair)` | Render `<main id="main-content" role="status" aria-label="Loading your space">` with a matched 2-column sanctuary skeleton (header avatar + bars, blush TODAY placeholder, 2-up `16/10` card placeholders, rail placeholders; `motion-safe:animate-pulse`) + `<span className="sr-only">Loading your space…</span>`. Zero bare spinner flash. |
| **2. Access Failed** | `sessionFailed \|\| (pairingStatus === "unavailable" && !pair)` | Centered card (`max-w-md mx-auto`) with `<h1>` `"Your space couldn't load"`, `role="status"` message, and `min-h-11` `--action` `"Try again"` button calling `refreshSession(true)`. |
| **3. Signed Out** | `!user` (after loading) | Centered card with `<h1>` `"Sign in to open your space"`, explanatory body, and `min-h-11` `--action` `<Link href="/login?redirect=%2Fdashboard">` `"Sign in"`. |
| **4. Unpaired / Pending** | `user && !isPairedActive` | Presence header shows `selfAvatarUrl`, `<h1>` `"Hi, {selfName}"` (or `"Waiting for your partner"` if `pending`), status `"Connect your partner to start"` (or `"Invite sent · waiting to connect"`), and primary `min-h-11` `--action` CTA `"Pair up →"` (or `"View invite →"`) to `/onboarding`. `MeanwhileCard`, `Recent Activity`, `MemoryResurfacingCard`, and `PushOptInBanner` do NOT mount (zero wasted API calls). TODAY, Date Night, and Keepsakes remain fully usable (local/standalone tools work!). Companion Rail leads with the **Pair Invitation Activation Card**. |
| **5. Paired — Partner Online** | `isPairedActive && profilePresence.key === "partner_online"` | Presence header shows `partner` avatar + green pulsing `PresenceDot` (`--status-online: #146850`, pulse disabled under reduced motion), `<h1>` `"{partnerName} is online"`, subline `"Here with you"`, and `MorphPopover` `"Send hug"`. |
| **6. Paired — Partner Offline / Checking / Unavailable** | `isPairedActive` with `partner_offline`, `presence_connecting`, or `presence_unavailable` | Presence dot uses muted `#75666D` (no pulse). `<h1>` shows `"{partnerName} is offline"` (offline) or `"{partnerName}"` (connecting/unavailable); subline shows `"Leave a little surprise"` / `"Checking status…"` / `"Presence unavailable"`. `"Send hug"` remains enabled so user can leave a sweet nudge. |
| **7. Summary Loading** | `isPairedActive && !summaryData && summary.status !== "error"` | Featured Keepsake card renders 1 compact skeleton row (`aria-busy="true"`). Recent Activity renders 3 compact skeleton rows. Keepsake desktop counts display neutral label (`"Wax-sealed"`, `"Daily thanks"`) rather than jumping from `0` to `N`. |
| **8. Summary Error + Retry** | `isPairedActive && summary.status === "error"` | Shared inline **Summary Error Banner** appears at top of Primary Column (`role="status"`, `#FFF5F5` bg, `#B42318` text) with `"Shared updates couldn't load."` and `min-h-11` `"Try again"` button calling `handleRetrySummary`. Visible immediately on **both mobile (`320–430px`) and desktop (`1280px`)**. Recent Activity shows compact `"Updates paused."` + `"Retry"` link. |
| **9. Empty Keepsakes vs Populated Keepsakes** | `lettersCount === 0 && !latestWhisper && !latestMixtape` vs populated | **Empty:** Featured card displays `/keepsakes/letter.webp` + `"Write your first love letter"` + `"Seal a note for {partnerName} to open anytime"`; TODAY CTA reads `"Drop your first jar note"`; Recent Activity shows warm prompt linking to `/love-letter`. **Populated:** Featured card shows highest-priority real item (`latestLetter` with `/rituals/rose-wax.webp` > `latestWhisper` with `/keepsakes/radio.webp` > `latestMixtape` with `/keepsakes/cassette.webp`), desktop 6-room shelf shows real counts (`letters`, `whisper`, `mixtapes`, `gratitude`, `moments`; `"Floral studio"` for Bouquets). |
| **10. Subscription States (Free / Trial / Plus)** | `!isPlus` / `isPlus && isTrial` / `isPlus && !isTrial` | **Free:** Calm blush Pairfect Plus card with `--action` `"Explore Pairfect Plus →"` opening `PlusPaywallModal`. **Trial:** Compact `#FFE8F0` trial countdown bar with `{daysRemaining ?? 7} days left` + `#B42555` `"Keep Plus →"` (`/checkout?plan=plus-quarterly`). **Paid Plus / Forever:** Upsell hidden cleanly. |
| **11. Interactive Control States (All Buttons/Links)** | Hover, Focus-Visible, Active, Disabled, Sending, Success | **Primary (`--action`)**: default `#CE2D62`, hover `#B42555`, active `#AD2250` + `scale-[0.98]`, disabled `bg-[var(--disabled-surface)] text-[var(--disabled-ink)] cursor-not-allowed`, focus-visible `2px solid var(--ring)` (`2px` offset). **Secondary / Card Links**: hover `border-[var(--border)]` + subtle surface shift (`#FFFDFB` -> `#FFF2F6` or `#FFFFFF` -> `#FFF9FB`), active `scale-[0.99]`. **`MorphPopover`**: `idle` -> `open` (textarea focused) -> `sending` (disabled + spinner) -> `sent` (`"Hug sent ♡"` `role="status"` for `1.8s`, returns to `idle`) -> error inline in `--error-ink`. |

---

## VISUAL

### 1. Type Scale (Fixed `rem`/`px` Operate Scale — Roobert + Plus Jakarta Sans)

No fluid `clamp()` jumps; tabular numerals (`tabular-nums`) on all counts, days, weather temperatures, and clocks.

| Role | Font Family | Size (Mobile / Desktop) | Weight | Line Height | Tracking |
|---|---|---|---|---|---|
| Page Primary Heading (`<h1>`) | `--font-heading` (Roobert) | `17px` (`1.0625rem`) / `24px` (`1.5rem`) | `800` | `1.2` | `-0.02em` |
| Ritual Prompt Headline (`<h2>` TODAY) | `--font-heading` | `20px` (`1.25rem`) / `24px` (`1.5rem`) | `800` | `1.2` | `-0.02em` |
| Section Heading (`<h2>` Date night, Keepsakes) | `--font-heading` | `18px` (`1.125rem`) / `19px` (`1.1875rem`) | `800` | `1.25` | `-0.02em` |
| Journey Hero Metric (`{daysTogether} days`) | `--font-heading` | `24px` (`1.5rem`) / `26px` (`1.625rem`) | `800` | `1.15` | `-0.02em` (`tabular-nums`) |
| Card Title (`Photo Booth`, `Cinema`, featured keepsake, Plus) | `--font-heading` | `14px` (`0.875rem`) / `15px` (`0.9375rem`) | `700` | `1.3` | `-0.01em` |
| Body / Activity / Sublines | `--font-sans` | `12px–13px` / `13px–14px` | `400–500` | `1.45` | `0` |
| Eyebrow Labels (`TODAY`, `YOUR JOURNEY`, `PAIRFECT PLUS`) | `font-mono` | `11px` (`0.6875rem`) | `700` | `1.2` | `+0.1em` uppercase |
| Primary CTA Button | `--font-heading` | `13px–14px` | `700` | `1.2` | `0` |
| Mobile Nav Tab Labels | `--font-sans` | `11px` (`0.6875rem`) | `500` / `700` active | `1.2` | `-0.01em` |
| Text Inputs / `MorphPopover` Textarea | `--font-sans` | `16px` (`pointer: coarse` anti-zoom floor) / `13px` desktop | `400` | `1.45` | `0` |

### 2. Color Tokens & Mathematically Verified WCAG 2.1 Contrast Pairs

> **Hard Contrast Law:** Primary CTAs MUST use `--action: #CE2D62` (`5.03:1` with `#FFFFFF`). **NEVER** render white text on `--burgundy`/`--rose-display` (`#E8527D`, `3.54:1` — FAIL) or `#F0628C`! **NEVER** render `--action` (`#CE2D62`) text directly on `--bg-secondary` (`#FFE8F0`, `4.32:1` — FAIL); use `#B42555` (`5.41:1` — PASS) on `#FFE8F0`!

| Foreground | Background | Role / Usage | Exact Contrast | WCAG AA Status |
|---|---|---|---|---|
| `#FFFFFF` | `#CE2D62` (`--action`) | Primary CTA default (`Pair up →`, `Explore Plus`, `Try again`, `Sign in`, `Send`, `Enable`) | **5.03 : 1** | **PASS** (>= 4.5:1) |
| `#FFFFFF` | `#B42555` (action hover) | Primary CTA hover | **6.29 : 1** | **PASS** |
| `#FFFFFF` | `#AD2250` (action active) | Primary CTA active/pressed | **6.73 : 1** | **PASS** |
| `#CE2D62` (`--action`) | `#FFFFFF` | Action links/labels on white workspace cards | **5.03 : 1** | **PASS** |
| `#CE2D62` (`--action`) | `#FFFDFB` (`--paper-warm`) | Eyebrows/links on ivory cards (`Journey`, `Meanwhile` prompt, `MemoryResurfacingCard`) | **4.96 : 1** | **PASS** |
| `#CE2D62` (`--action`) | `#FFFCF9` | Active mobile bottom-nav tab label & icon | **4.92 : 1** | **PASS** |
| `#CE2D62` (`--action`) | `#FFF4F7` (`--bg`) | `See all` links & desktop greeting eyebrow on page canvas | **4.68 : 1** | **PASS** |
| `#CE2D62` (`--action`) | `#FFF2F6` (TODAY surface) | `TODAY` eyebrow & `"Write a jar note →"` CTA text | **4.62 : 1** | **PASS** |
| `#B42555` | `#FFE8F0` (`--bg-secondary`) | `"Keep Plus →"` link & icon on Trial banner | **5.41 : 1** | **PASS** |
| `#1F1619` (`--text`) | `#FFF4F7` / `#FFFDFB` / `#FFFFFF` / `#FFF2F6` | All primary headings, titles, counts | **16.24 – 17.69 : 1** | **PASS (AAA)** |
| `#59474C` (`--text-soft`) | `#FFF4F7` / `#FFFDFB` / `#FFFFFF` / `#FFF2F6` / `#FFE8F0` | Subtitles, metadata, captions, timestamps | **7.43 – 8.64 : 1** | **PASS (AAA)** |
| `#1F2D3D` | `#EEF5FC` (Sky strip) | Meanwhile city & partner local time | **12.73 : 1** | **PASS (AAA)** |
| `#2D4E6E` | `#EEF5FC` (Sky strip) | Meanwhile weather description & your-sky metadata | **7.87 : 1** | **PASS (AAA)** |
| `#2B5B8C` | `#EEF5FC` (Sky strip) | Meanwhile sky icons, `Focus` tile icon, `"Change"` / `"Edit"` link | **6.41 : 1** | **PASS** |
| `#B42318` (`--error-ink`) | `#FFF5F5` / `#FFFDFB` | Summary error banner, `MorphPopover` send error | **6.15 – 6.48 : 1** | **PASS** |
| `#146850` (`--status-online`) | `#FFFDFB` / `#FFF4F7` | Online presence indicator | **6.25 – 6.62 : 1** | **PASS** |
| `#75666D` (`--status-offline`) | `#FFFFFF` / `#FFF4F7` | Offline presence indicator | **5.04 – 5.42 : 1** | **PASS** |
| `#735965` (`--disabled-ink`) | `#F1EBEF` (`--disabled-surface`) | Disabled buttons | **5.34 : 1** | **PASS** |
| `#644C56` | `#FFFCF9` | Inactive mobile bottom-nav tabs | **7.58 : 1** | **PASS (AAA)** |
| `#E8527D` (`--rose-display` / `--ring`) | `#FFFFFF` | Decorative dots, icons, focus-visible outlines ONLY (never normal text!) | **3.54 : 1** | **PASS UI (>= 3:1)** |

### 3. Surface Radius, Borders & Elevation

- **Sanctuary Cards (`TODAY`, `Journey`, `Recent Activity`, `Plus`):** `rounded-[22px]`, `1px` hairline (`border-[var(--border)]` `#F5CAD6` on blush/ivory cards, `border-[var(--hairline)]` `#EBDDE2` on white cards), whisper shadow `shadow-[0_2px_10px_rgba(36,20,18,0.04)]`.
- **Utility Strips (`Meanwhile`, `Summary Error`, `Trial`, `Featured Keepsake`, `Date Night` thumbnails, `Games`/`Focus` cards, Desktop Keepsake tiles):** `rounded-2xl` (`16px`).
- **Buttons:** `rounded-xl` (`12px`) for primary/secondary buttons; `rounded-full` (`999px`) for mobile keepsake pills, `MorphPopover` idle trigger, and status badges.
- **No heavy drop shadows, no neon glows, no `BorderBeam`.**

### 4. Asset & Iconography Map

- **3D Blender Keepsake Objects (upper-left studio lighting preserved):**
  - TODAY card: `/keepsakes/botanical/daisy.webp`
  - Featured Keepsake: `/rituals/rose-wax.webp` (letter) | `/keepsakes/radio.webp` (whisper) | `/keepsakes/cassette.webp` (mixtape) | `/keepsakes/letter.webp` (empty CTA)
  - 6 Keepsake Rooms: Letters `/keepsakes/letter.webp`, Bouquets `/keepsakes/flowers.webp`, Whisper `/keepsakes/radio.webp`, Mixtapes `/keepsakes/cassette.webp`, Jar `/keepsakes/jar.webp`, Shared wall `/keepsakes/camera.webp`
  - Date Night Games tile: `/keepsakes/deck.webp`
- **Photography:** Photo Booth `/booth/couple-heart.jpg`, Cinema `/cozy-movie-night.jpg`.
- **UI Icons:** `@pikaicons/react` (`HeartDuoStrokeIcon`, `MapPinDuoStrokeIcon`, `CloudSunDuoStrokeIcon`, `MoonDuoStrokeIcon`, `PencilEditDuoStrokeIcon`, `CalendarDuoStrokeIcon`, `CrownWinnerKingDuoStrokeIcon`) + `lucide-react` (`Timer`, `ChevronRight`, `Home`, `Film`, `BookOpen`, `Menu`). Keep all decorative `<img>` and icons marked `aria-hidden="true"` when adjacent text conveys the label.

---

## INTERACTION & MOTION

Follow Operate-mode restraint (`impeccable` `operate.md` + `globals.css` `transitions.dev` tokens):

1. **No orchestrated page-load stagger:** Remove `motion.main` opacity entrance delay on `/dashboard` (render `<main id="main-content">` immediately so LCP is never artificially delayed by Framer Motion fade-in!).
2. **State-only micro-transitions (`150ms` `--duration-quick`, `--ease-smooth-out: cubic-bezier(0.22, 1, 0.36, 1)`):**
   - Photo Booth & Cinema thumbnail hover: `motion-safe:group-hover:scale-[1.03] motion-safe:transition-transform duration-150`.
   - Card & pill hover: `transition-colors duration-150` (border tint + subtle surface tint).
   - Button press feedback: `motion-safe:active:scale-[0.98]` (`--duration-micro: 80ms`).
   - Progress bar fill: `transition-[width] duration-250 ease-out`.
3. **Zero polling/ticking timers on `/dashboard`:**
   - Remove `LiveCountdownTimer` (`setInterval` 1s). Compute `daysTogether` and `daysUntilAnniversary` once from `mountNow` (static date math).
   - `MeanwhileCard` keeps only its existing `60_000ms` (1-minute) local clock updater when `data.partner.timezone` is present.
4. **Modals & Popovers:**
   - `MorphPopover` (`Send hug`): spring morph (`MotionConfig reducedMotion="user"`), focuses `<textarea>` on open, `Escape` or outside click closes and returns focus to the trigger button, `Cmd/Ctrl + Enter` submits.
   - `CitySelectorModal`: opens cleanly on BOTH mobile and desktop from the single `MeanwhileCard` trigger; `Escape` or backdrop click closes; on city select/clear calls `refreshSession(false)` which triggers a single `MeanwhileCard` refresh.
   - `PlusPaywallModal`: opens from the Plus card CTA; `Escape` closes and restores body scroll.
5. **Reduced Motion (`prefers-reduced-motion: reduce`):**
   - All hover scales, skeleton pulses (`motion-safe:animate-pulse`), online presence pulses, and spring transitions degrade cleanly to instant opacity/state updates (`globals.css` global media query + `MotionConfig reducedMotion="user"`).

---

## COPY

Plain, warm, intimate, zero unverified privacy/storage claims, zero SaaS jargon:

| Element | Exact Copy |
|---|---|
| Desktop Eyebrow | `{Good morning \| Good afternoon \| Good evening}, {selfName}` |
| `<h1>` (Paired Online) | `{partnerName} is online` |
| `<h1>` (Paired Offline) | `{partnerName} is offline` |
| `<h1>` (Paired Checking / Unavailable) | `{partnerName}` |
| `<h1>` (Unpaired) | `Hi, {selfName}` |
| `<h1>` (Invite Pending) | `Waiting for your partner` |
| Presence Subline | `Here with you` (online) · `Leave a little surprise` (offline) · `Checking status…` (connecting) · `Presence unavailable` (unavailable) · `Invite sent · waiting to connect` (pending) · `Connect your partner to start` (unpaired) |
| Presence Header CTA | `Send hug` (paired) · `Pair up →` (unpaired) · `View invite →` (pending) |
| Summary Error Banner | `Shared updates couldn't load.` · Button: `Try again` |
| Meanwhile (`no_city`) | `Share cities to see {partnerName}'s time & weather` · Action: `Set city →` |
| Meanwhile (`waiting_partner`) | `You're in {youCity} · waiting for {partnerName}` · Action: `Change` |
| Meanwhile (`complete`) | `{partner.city} · {partnerTime}` · `{description} · {temp}°C` · (`sm+` extra: `{distanceLabel}` · `Edit` · `Your sky ({youCity}): {yTemp}°C`) |
| TODAY Eyebrow | `Today` |
| TODAY Prompts | Morning (5–11): `What made you smile this morning?` · Afternoon (12–17): `What made you smile today?` · Evening (18–22): `One small thing you loved today?` · Late night (23–4): `Leave a quiet note for tomorrow morning?` |
| TODAY Action | `Drop your first jar note →` (when `gratitudeCount === 0`) · `Write a jar note →` (default) |
| Date Night Section | Heading: `Date night` · Link: `See all` · Cards: `Photo Booth` (`One camera or two`), `Cinema` (`Watch in sync`), `Games` (`Quizzes & roulette`), `Focus` (`Study or work live`) |
| Keepsakes Section | Heading: `Keepsakes` · Link: `See all` · Rooms: `Letters`, `Bouquets` (`Floral studio`), `Whisper`, `Mixtapes`, `Jar`, `Shared wall` |
| Featured Keepsake (Empty) | `Write your first love letter` · `Seal a note for {partnerName} to open anytime` (paired) / `Draft and seal your first keepsake note` (unpaired) |
| Journey Card (Paired) | Eyebrow: `Your journey` · Metric: `{daysTogether} days` · Sub: `of choosing each other` · Link: `Dates` · Progress: `Next: {next.label}` / `in {daysToGo} days` · Footer: `Next anniversary` + `{anniversaryDateFormatted}` + `{daysUntilAnniversary === 0 ? "Today ♡" : "{n}d away"}` (or link `Set your anniversary date →`) |
| Journey Card (Unpaired) | Eyebrow: `Your shared room` · Heading: `Invite your partner in` (or `Your invite is waiting`) · Body: `Share one private space for love letters, photo strips, cozy cinema, and daily notes.` · CTA: `Create partner invite →` (or `Manage invite →`) |
| Recent Activity | Heading: `Recent activity` · Empty: `Quiet so far. Send a letter or drop a gratitude note to start your shared timeline.` + `Write a letter →` · Error: `Updates paused.` + `Retry` |
| Pairfect Plus Card (Free) | Eyebrow: `Pairfect Plus · One pass for two` · Heading: `Keep every keepsake together` · Body: `Time-capsule letters, unlimited bouquets and mixtapes, and all 14 quiz packs — covered for both you and {partnerName}.` · CTA: `Explore Pairfect Plus →` · Footnote: `One-time passes from ₹129 for both · No auto-debit` |
| Trial Bar (`isPlus && isTrial`) | `Pairfect Plus trial active: {daysRemaining ?? 7} days left for both of you.` · Link: `Keep Plus →` |
| Access Failed / Signed Out | `Your space couldn't load` (`We couldn't connect to your account right now. Try again here.` · `Try again`) / `Sign in to open your space` (`Sign in`) |

---

## ACCESSIBILITY

1. **Landmarks & Heading Hierarchy (Every Breakpoint `320px`–`1280px`):**
   - Exactly **one visible `<h1>`** in `<main id="main-content">` on every breakpoint (`320px`, `375px`, `430px`, `768px`, `1280px`).
   - Strict heading levels: `<h1>` (Presence header) -> `<h2>` (`TODAY` prompt, `Date night`, `Keepsakes`, `Recent activity`, `Your journey` / `Invite your partner in`) -> `<h3>` (Pairfect Plus card heading, individual sub-cards). Never skip from `<h1>` to `<h3>`.
   - `<main id="main-content">` matches the root skip link (`Skip to main content` in `src/app/layout.tsx`).
   - `<aside aria-label="Sanctuary highlights">` wraps the Companion Rail; `<section aria-labelledby="...">` wraps Date Night and Keepsakes.
2. **Keyboard Navigation & Focus Order:**
   - Natural visual tab order: Skip link -> Navigation chrome -> Presence profile link -> `Send hug` (or `Pair up →`) -> Summary retry (if error) -> `Meanwhile` city button -> `TODAY` card -> `Date night` (`See all`, `Photo Booth`, `Cinema`, `Games`, `Focus`) -> `Keepsakes` (`See all`, Featured card, 6 room links) -> Companion Rail (`Dates`, `Set anniversary`, Recent Activity items, On This Day, Push Opt-In, Plus/Trial CTA).
   - Visible focus rings on every interactive element (`:focus-visible` `outline: 2px solid var(--ring); outline-offset: 2px`).
   - Modal & Popover Escape handling and focus restoration intact (`MorphPopover`, `CitySelectorModal`, `PlusPaywallModal`, mobile nav drawer).
3. **Touch Targets (`>= 44×44px` on Mobile):**
   - Every interactive control on `< 1024px` has `min-h-11` (`44px`) and `min-w-11` (for icon-only buttons): `Send hug` (`MorphPopover` `BUTTON_HEIGHT = 44`), `Pair up →`, `Meanwhile` strip (`min-h-12`), `See all` links (`min-h-11`), all 6 Keepsake pills (`min-h-11`), Summary `Try again` (`min-h-11`), `Dates` button (`min-h-11`), `PushOptInBanner` Enable/Not now (`min-h-11`), `Plus` CTA (`min-h-11`), Mobile 4-tab bar items (`min-h-11`), Mobile top-bar Menu button & Drawer Close button (`min-w-11 min-h-11`).
4. **Live Regions & Screen-Reader Semantics:**
   - Loading skeleton: `role="status"` + `aria-label="Loading your space"` + `.sr-only` text.
   - Summary error banner: `role="status"` so retry state is announced politely.
   - Milestone progress bar: `role="progressbar"` with `aria-valuenow`, `aria-valuemin="0"`, `aria-valuemax="100"`, and descriptive `aria-label`.
   - Mobile 4-tab bar: `aria-current="page"` on the active route tab; `aria-expanded` + `aria-controls="pairfect-mobile-menu"` on `More`.
   - Decorative 3D Blender illustrations and icons: `alt="" aria-hidden="true"` when adjacent text provides the accessible name.

---

## ACCEPTANCE CHECKS

Concrete, automated assertions for `fw-test-automator` (Playwright + unit tests):

1. **Single-Mount Network & DOM Invariant:**
   - On `/dashboard` (paired user), intercept `GET /api/meanwhile`: assert it is called **exactly once** (not twice) across both `375×812` and `1280×800`.
   - Assert **zero** `lg:hidden` / `hidden lg:block` duplicate section trees in `/dashboard` DOM; assert `document.querySelectorAll('h1').length === 1` and the single `<h1>` is **visible** at `320px`, `375px`, `430px`, `768px`, and `1280px`.
   - Assert **zero** duplicate `Send hug` buttons visible simultaneously at `1280×800` (only the Presence Header `Send hug` is visible on `/dashboard`, while non-dashboard routes like `/play` still render the desktop top-right `Send hug`).
   - Assert **zero** occurrences of removed placeholder/gimmick strings (`"Golden Hour Glow"`, `"Sunday Photobooth Strip"`, `"Late Movie & Tea"`, `"Pick tonight's date card"`, `"Keepsake ideas"`).
2. **CitySelectorModal Works on Both Mobile & Desktop:**
   - At `375×812` AND `1280×800`, clicking the single `MeanwhileCard` strip opens `CitySelectorModal` (`"Where are you right now?"` visible in viewport) and pressing `Escape` closes it cleanly.
3. **Zero 1-Second Re-Render Timer:**
   - Static inspection / test confirms `LiveCountdownTimer` and any `1000ms` `setInterval` are removed from `src/app/dashboard/page.tsx`, and dead `tabActive` is removed.
4. **Responsive Zero-Overflow & Tap-Target Audit:**
   - At `320×568`, `375×812`, `430×932`, `768×1024`, and `1280×800`: assert `document.documentElement.scrollWidth <= window.innerWidth` (0px horizontal overflow).
   - At `375×812`: assert all visible interactive buttons/links inside `<main>` and `<nav aria-label="Mobile Navigation">` have bounding box `height >= 44` (`>= 43.5px` allowing subpixel rounding), including `Send hug`, `See all` links, all 6 Keepsake pills, `Meanwhile` strip, and `Plus` CTA.
5. **WCAG AA Contrast Compliance:**
   - Assert no primary button on `/dashboard`, `MorphPopover`, `MeanwhileCard`, or `PushOptInBanner` renders `#FFFFFF` text on `#E8527D` or `#F0628C`; primary CTAs compute `background-color: rgb(206, 45, 98)` (`#CE2D62`).
   - Assert Trial banner link on `#FFE8F0` computes `#B42555` (`rgb(180, 37, 85)`).
6. **Summary Error + Retry Parity (Mobile & Desktop):**
   - Mock `GET /api/dashboard-summary` -> `500` at both `375×812` and `1280×800`: assert `"Shared updates couldn't load."` and `"Try again"` button are visible without hidden breakpoints; clicking `"Try again"` triggers a fresh `GET /api/dashboard-summary` request and restores Keepsake/Activity data when `200` is returned.
7. **Mobile Bottom-Nav Active States (`375×812`):**
   - Verify `aria-current="page"` on `Home` at `/dashboard`;
   - Verify `aria-current="page"` on `Date night` at `/play`, `/play/love-match`, `/photo-booth`, `/cinema`, `/roulette`, `/quiz`, `/iq-duel`, `/riddle`, `/vibe-judge`, `/focus`;
   - Verify `aria-current="page"` on `Keepsakes` at `/moments`, `/fridge`, `/love-letter`, `/bouquet`, `/gratitude-jar`, `/whisper`, `/mixtape`.
8. **State Matrix Smoke Checks:**
   - Verify unpaired state (`Pair up →` CTA + Pair Invite card, zero `/api/meanwhile` call), empty keepsakes CTA (`"Write your first love letter"`), populated keepsakes (latest letter/whisper/mixtape + real counts on desktop), and `isPlus && isTrial` bar vs `!isPlus` Plus card vs paid `isPlus` (hidden).

---

## DECISIONS TO CONFIRM

1. **Inline `JournalCard` retired from `/dashboard`:** Recommend retiring inline `JournalCard` from `/dashboard` (keeping `/journal` live via navigation) so **TODAY** stays the single daily ritual card and `/dashboard` drops an extra `GET /api/journal` waterfall. *(Alternative: add a quiet `"Daily Journal →"` link inside the Companion Rail or Keepsakes shelf.)*
2. **Suppress desktop floating top-right `Send hug` in `navigation.tsx` when `isHomeActive`:** Recommend hiding the floating top-right `Send hug` pill ONLY on `/dashboard` (`isPairedActive && !isHomeActive`) so desktop `/dashboard` has one cohesive `Send hug` inside the Presence Header (zero duplicate button!). *(Alternative: keep `Send hug` in the top-right utility cluster on `lg+` and hide the Presence Header `Send hug` at `lg+` — less cohesive spatially.)*
3. **Keepsakes `Bouquets` tile subtitle on desktop:** Since `/api/dashboard-summary` currently returns counts for `letters`, `moments`, `gratitude`, and `mixtapes` (and `/api/whisper` returns `whisperCount`), we show truthful `"Floral studio"` for Bouquets rather than adding a new DB count query in Phase 2. *(Alternative: add `bouquets` count to `/api/dashboard-summary` in a backend follow-up.)*

---

## EVIDENCE

Inspected incumbent files directly (no running UI screenshot captured):
- `DESIGN.md` (L1–7), `PRODUCT.md` (L1–15), `.firstwright/taste.md` (L1–19), `.firstwright/policy.md` (L1–26), `.firstwright/roles/ui-designer.md` (L1–7)
- `src/app/globals.css` (L1–482, L1043–1326)
- `src/app/layout.tsx` (L1–159)
- `src/app/dashboard/page.tsx` (L1–1593 — confirmed duplicate `lg:hidden` / `hidden lg:block` trees, double `MeanwhileCard`, `CitySelectorModal` trapped inside `hidden lg:block`, hidden 1s `LiveCountdownTimer`, dead `tabActive`, missing mobile `<h1>`, missing mobile summary error/retry & trial bar, static `KEEPSAKE_MEMORIES`, `BorderBeam`, white-on-`--burgundy` contrast failures)
- `src/app/dashboard/dashboard-data.ts` (L1–165) and `src/app/api/dashboard-summary/route.ts` (L1–143 — confirmed `counts.moments` already returned by API)
- `src/components/meanwhile-card.tsx` (L1–530 — confirmed `waiting_partner` hidden in compact mode and `btn-primary` contrast issue)
- `src/components/navigation.tsx` (L1–265, L400–758 — confirmed missing `/photo-booth` on `Date night` tab, missing `/love-letter`, `/bouquet`, `/gratitude-jar`, `/whisper`, `/mixtape` on `Keepsakes` tab, desktop top-right `Send hug` overlap risk, and `36px` mobile menu/close buttons)
- `src/components/ui/morph-popover.tsx` (L1–373 — confirmed `BUTTON_HEIGHT = 38`, `h-7` inner actions, `bg-[var(--burgundy)]` contrast failure)
- `src/components/push-opt-in-banner.tsx` (L1–90), `src/components/memory-resurfacing-card.tsx` (L1–223), `src/components/city-selector-modal.tsx` (L1–313), `src/components/plus-paywall-modal.tsx` (L1–120), `src/components/journal-card.tsx` (L1–199), `src/components/user-avatar.tsx` (L1–120), `src/lib/plans.ts` (L1–126), `src/lib/presence/pair-presence.ts` (L1–275)
- `public/keepsakes/*` and `public/rituals/*` asset inventory verified on disk; all WCAG 2.1 contrast ratios computed programmatically via relative luminance.
