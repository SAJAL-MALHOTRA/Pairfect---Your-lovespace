# Pairfect — Executive UX, UI & Design System Guide

> **Audience:** Senior Executive Designer / Staff Design Engineer  
> **Product:** Pairfect (`pairfect.site`) — Private Relationship Sanctuary & Living Keepsake Archive for Two  
> **Stack:** Next.js 16 (App Router) · React 19 · Tailwind CSS v4 · Framer Motion · Local `@fontsource` Fonts · Web Audio API · Client-Side AES-256-GCM E2EE

---

## 1. Product Soul & Creative Direction

Pairfect is **not a relationship productivity SaaS**. It is a **tactile digital keepsake box for two people**—somewhere between a handmade stationery desk, a vintage Polaroid booth, and a late-night FM radio.

Every interface decision follows four governing principles:

1. **Physicality over Chrome:** Memories should feel like real objects with distinct materials—cotton rag paper, folded gratitude slips, laminated Polaroid strips, wax seals, brushed anodized metal, and backlit amber LCDs—never uniform white rounded boxes.
2. **Intimacy & Warmth First:** The primary sanctuary is deliberately **light, warm, and cozy rose-pink** (`#FFF4F7` blush canvas, `#FFFDFB` warm paper cards, `#E8527D` signature rose-berry accent). Dark surfaces appear **only** inside intentional physical contexts (e.g., Candlelight letter paper, Midnight 35mm film strip, Cozy Cinema screening room, and studio hardware chassis).
3. **Calm, Unhurried Rituals:** No feeds, no public follower counts, no algorithmic clutter, no aggressive urgency badges. Every core action (sealing a letter, dropping a gratitude note, tuning a whisper, pinning a Polaroid) has a deliberate start, tactile middle, and emotional payoff.
4. **Invisible Cryptography:** Pairfect is end-to-end encrypted (`AES-256-GCM`) on the client, **but the user should never feel like they are operating a developer crypto wallet.** Privacy is communicated through warm physical metaphors (*"Developing…"*, *"Wax-sealed note waiting for you"*, *"Unlock your private space"*), never cipher names or error dumps.

---

## 2. Color System & Dual-World Surface Architecture

Pairfect operates on a **strict two-world surface contract** defined in [`src/app/globals.css`](../src/app/globals.css). Never bleed one world's palette carelessly into the other.

### World A — The Cozy Rose-Pink Sanctuary (App Shell, Landing, Dashboard, Onboarding, Modals, Forms)

| Token | Hex / Value | Role & Usage |
| :--- | :--- | :--- |
| `--bg` / `--background` | `#FFF4F7` | Primary page canvas (soft blush parchment, `themeColor` in mobile browser chrome) |
| `--card` / `--paper-warm` | `#FFFDFB` | Elevated surfaces, modals, form containers, warm ivory sheets |
| `--bg-secondary` / `--paper-mid` | `#FFE8F0` | Active filter pills, soft icon wells, secondary buttons, subtle callouts |
| `--primary` / `--burgundy` / `--seal-red` | `#E8527D` | Primary CTAs, active tabs, focal rose accents, focus rings (`--ring`) |
| `--seal-red-hover` | `#D13D68` | Primary hover state, active text accents on `#FFE8F0` pills |
| Deep Berry Ink (inline accents) | `#8E2945` | High-contrast eyebrows, pill labels on `#FFE8F0` (`>= 7:1` WCAG AAA) |
| `--text` / `--ink-dark` | `#1F1619` | Primary headings & body copy (warm espresso-charcoal, never harsh `#000000`) |
| Secondary Heading Ink | `#2D1B24` | Warm plum-ink used on Shared Wall & ritual headings |
| `--text-soft` / `--ink-mid` | `#59474C` | Supporting copy, descriptions, secondary navigation labels |
| `--ink-light` | `#736065` | Captions, timestamps, character counters, muted metadata |
| `--border` / `--border-warm` | `#F5CAD6` | Standard 1px hairline borders across cards, inputs, dividers |
| `--rose` | `#DFB7C0` | Soft decorative borders, subtle dividers, disabled highlights |
| `--paper-deep` | `#E8DFD2` | Warm archival backing tones |
| `--shadow` | `rgba(36, 20, 18, 0.09)` | Warm tinted ambient shadow (never cold grey/black drops) |

> [!IMPORTANT]
> **Theme Lock Rule:** Pairfect forces `color-scheme: light` (`data-theme="light"`, `@custom-variant dark (&:where([data-never-dark]))`) across the sanctuary shell so OS dark mode never inverts warm cotton paper into broken high-contrast dark cards. Never reintroduce generic dark SaaS (`bg-neutral-950`) or dull oxblood/maroon (`#9E213C`) onto sanctuary UI surfaces.

### World B — Tactile Hardware & Collectible Keepsake Surfaces (Scoped)

| Surface | Palette Tokens | Scope |
| :--- | :--- | :--- |
| **Studio Hardware Plates** | `--hardware-dark: #1E1C1E`, `--hardware-oxblood: #460815`, `--hardware-amber: #FFAD3C`, `--hardware-brass: #C6A25E` | Strictly scoped to [`pocket-listening-deck.css`](../src/components/mixtape/pocket-listening-deck.css), [`cassette-shell.css`](../src/components/mixtape/cassette-shell.css), and [`retro-radio.css`](../src/components/whisper/retro-radio.css) |
| **Shared Wall Sticky Paper Stocks** | Buttercream `#FEF3C7`, Rose Blush `#FFE6EE`, Sage Mint `#E2F7EC`, Cloud Sky `#E4F3FE`, Soft Lilac `#F3EAFF` | [`PAPER_STOCKS`](../src/lib/shared-wall/types.ts#L99-L128) |
| **Love Letter Stationery Themes** | Cotton Parchment `#EFE6D5` + Crimson `#A61C2B`, Blush Cotton `#FFF0F4` + Rose `#E8527D`, Vintage Linen `#ECDEC3` + Sepia `#8C5432`, Candlelight `#1B1216` + Gold `#DAB57A` | [`STATIONERY_THEMES`](../src/components/rituals/letter-stationery-sheet.tsx#L20-L70) |

---

## 3. Typography System

All fonts are bundled **locally via `next/font/local` + `@fontsource`** in [`src/app/layout.tsx`](../src/app/layout.tsx)—zero third-party font network latency, zero FOUT layout shift.

| Family Token | Actual Font Stack | Purpose & Rules |
| :--- | :--- | :--- |
| `--font-sans` / `--font-heading` / `--font-display` | `"Roobert"`, `Plus Jakarta Sans` (variable `200–800`), system sans | All UI chrome, headings, body copy, navigation, buttons. Geometric warmth with tight negative heading tracking (`-0.02em` to `-0.035em`). **Never italicize `.font-display`**. |
| `--font-handwriting` | `Caveat` (`400`, `500`, `600`, `700`) | **Reserved strictly for human-authored keepsake content**: Love Letter salutations (`28–32px`), letter body (`25–28px`, `line-height: 1.48`), signatures, and exported keepsake PNGs. Never use for UI controls or buttons. |
| `--font-pixel` | `Silkscreen` (`400`, `700`) | **Reserved strictly for backlit hardware LCD displays** on the Pocket Listening Deck and Retro Whisper Radio. |
| Monospace (`font-mono`) | System monospace + `tabular-nums` | Dates, timestamps, character counters (`250 / 2000`), FM frequencies (`98.4 MHz`), film frame indices (`▲ 24A`), invite codes. Keep subtle (`10–12px`), never use for long prose. |

### Typographic Craft Rules
- **Numeric Stability:** Always apply `tabular-nums` to timers, countdowns, counters, character counts, and dates so digits never jitter horizontally during updates.
- **iOS Anti-Zoom Floor:** An unlayered global rule enforces `font-size: max(16px, 1rem) !important` on all text inputs, selects, and textareas under `@media (pointer: coarse)` so iOS Safari never hijacks viewport zoom on focus.
- **Line Wrapping:** Use `break-words` (never `break-all`) on user-authored captions, quiz answers, and notes so words never shatter mid-syllable.

---

## 4. Material Identity System

Every memory type has its own physical identity—weight, border, corner radius, shadow, and hover response—rather than recycling one generic card component ([`globals.css`](../src/app/globals.css#L524-L625)).

| Material Class / Component | Physical Metaphor | Radius | Border & Surface | Resting & Hover Behavior |
| :--- | :--- | :--- | :--- | :--- |
| `.material-cotton` | Heavy cotton rag paper | `14px` | `1px solid #F5CAD6`, `#FFFDFB`, inner top white highlight `0 1px 0 rgba(255,255,255,0.5)` | Subtle lift `-2px` + gentle `0.3deg` tilt |
| `LetterStationerySheet` | Hand-illustrated correspondence sheet | `4px` | Layered `url("/cotton-fibers.png")` + warm gradient + non-scaling SVG border + fixed-aspect top crest | Crisp archival edges; grows smoothly with text (no inner scrollbox) |
| `.material-note` | Folded gratitude slip | `4px` | `#FFFDF5 → #FBF6EA`, `rgba(196,168,130,0.25)` | Slight organic rotation (`-0.5deg`), straightens to `0deg` + `scale(1.01)` on hover |
| `.polaroid` | Instant print photo | `2–4px` | Pure `#FFFFFF` with asymmetric `10px 10px 40px 10px` chin + optional translucent washi tape (`-top-2.5`) | Lifts smoothly on drag (`scale: 1.05`, `zIndex: 60`) with spring settle |
| `.material-notebook` | Ruled journal page | `4px 16px 16px 4px` | `32px` ruled rose-tinted lines + `3px` spine left border | Static calm reading surface |
| `.btn-primary` | Letterpress tactile key | `10px` (or `999px` pill for focal hero actions) | `#E8527D`, top specular highlight + bottom bevel inset shadow | `-1px` hover lift, `+1px` active tactile press |
| `.btn-journal` / `.btn-journal-ghost` | Editorial stationery CTA | `14px` | Uppercase `11px` bold, `0.12em` tracking | `-2px` hover lift over warm shadow |

---

## 5. Signature Experience Blueprints

### A. Love Letters (`/love-letter`) — Paper-First Correspondence
- **Design Standard:** The letter sheet itself is the hero object. **Zero toolbars, icons, or CTA buttons may sit inside the paper frame.**
  - Reading controls (`Warm light`, `Typewriter`, `Sound`, `Replay`) live quietly in the top header bar opposite `← Inbox`.
  - Action buttons (`Save keepsake`, `Write a reply`) live below and outside the sheet with generous mobile dock clearance (`pb-32`).
  - Stickers sit directly on the paper with a soft die-cut drop shadow (`drop-shadow-[0_8px_16px_rgba(45,25,30,0.16)]`)—never inside boxy borders.
- **4 Illustrated Templates** ([`letter-stationery-sheet.tsx`](../src/components/rituals/letter-stationery-sheet.tsx)):
  1. **Ribbon Heirloom (`classic`):** Warm cotton parchment + intertwined hand-drawn wavy crimson ribbon border + fixed-aspect tied bow at top center.
  2. **Pressed Rose (`velvet`):** Blush cotton paper + hand-drawn rose border + dashed inner stitch + heart-ribbon crest + corner stars.
  3. **Vintage Linen (`kraft`):** Toasted archival linen + double sepia frame + corner stars.
  4. **Candlelight (`midnight`):** Deep espresso velvet + antique gold double frame + starlight crest.
- **SVG Scaling Technique:** Perimeter borders use `preserveAspectRatio="none"` with `vectorEffect="non-scaling-stroke"` so stroke thickness stays identical on short or 2,000-character letters, while top crests (bow, heart, star) are positioned as fixed-aspect overlays so they never stretch.
- **1:1 PNG Export:** [`exportLetterToPNG`](../src/lib/love-letter/export-letter.ts) reproduces the exact stationery frame, cotton grain, `Caveat` handwriting, and a subtle `pairfect.site` archival footer mark for Instagram/WhatsApp sharing.

### B. Shared Wall / Memory Wall (`/moments` & `/fridge`)
- **Dual Mode:** Segmented `Pinboard` (interactive dot-grid canvas topped with warm fairy-light garland, draggable Polaroids/notes/letters, collectible magnets, Tidy/Scatter layout tools, subtle peel/snap Web Audio clacks) and `Archive` (clean searchable 1/2/3-column masonry).
- **Full CRUD + Lightbox** ([`memory-wall-modals.tsx`](../src/components/shared-wall/memory-wall-modals.tsx)):
  - `+ Add Memory` supports both **Photo Polaroids** (client-side canvas resize to `1600px` max edge → JPEG `0.86` → AES-256-GCM encrypted upload) and **Sticky Notes** (5 paper stocks × 5 pin charms) with custom memory dates.
  - Every Moment, Note, and Photo Strip card exposes hover/focus **Edit** and **Remove** actions (always visible on touch devices, hover-revealed on desktop).
  - Clicking any Photo Strip or Moment opens a **Memory Lightbox** showing all strip frames or full uncropped photo + complete story, with 1-click Edit/Remove.
- **Cross-Device Persistence & Live Co-Presence:** Pin positions, paper/charm styles, and magnets sync via `pairs.wall_layout` (secured by `save_pair_wall_layout` RPC in [`migration_v56_shared_wall_layout.sql`](../supabase/migration_v56_shared_wall_layout.sql)) with timestamp-safe `localStorage` fallback, while Supabase Realtime presence shows `"{partnerName} is peeking at the wall"` and broadcasts live drags and edits.

### C. Photorealistic Hardware Surfaces (Mixtape & Whisper Radio)
- **Engineering Architecture:** Never fake complex consumer electronics with stacked CSS gradients.
  - Render a high-resolution **3D studio-lit physical plate PNG** (`aspect-ratio: 4/5` or fixed chassis ratio) inside a `container-type: inline-size` stage.
  - Map interactive controls, backlit LCD screens, spinning tape reels, and LED status indicators onto exact plate bezel coordinates using **`cqw` (container query width)** units so alignment remains pixel-locked from `320px` phones to `1440px` desktops.
  - Pair visual state changes with crisp synthesized mechanical Foley (clicks, clacks, static hiss, reel hum) that respects mute toggles.

### D. Photo Booth (`/photo-booth`)
- **3-Pose Studio Flow:** Warm berry-rose velvet booth curtains, live camera preview with countdown flash, 6 collectible strip themes (`Strawberry Café`, `Lilac Film`, `Doodle Beans`, `Blush Gingham`, `Retro 35mm`, `Ivory Minimal`), real date stamps (`DEC 25, 2026`—never raw filter names like `"Natural"`), client-side E2EE upload, and high-res PNG strip download stamped with `pairfect.site` + 1-tap native Share.

### E. Onboarding & Pairing Ritual (`/onboarding`, `/login`, `/signup`)
- **Unified Sanctuary Aesthetic:** Shared [`connection.module.css`](../src/components/ui/connection.module.css) surface language (`#FFF4F7` blush canvas, `#FFFDFB` elevated cards, `#F5CAD6` borders, `#E8527D` primary actions, `#FFE8F0` soft rose callouts, `#1F1619` / `#59474C` warm ink).
- **Zero Crypto-Wallet Friction:** Every step—naming, pairing choice, 12-word recovery backup & 2-word check, partner invite sharing, invite acceptance, and device restore—speaks in warm, consumer-friendly privacy phrasing while preserving full client-side `AES-256-GCM` key generation, BIP-39 recovery wrapping, and v3 HKDF invite transport underneath.

---

## 6. Layout, Navigation & Breakpoint Geometry

```mermaid
flowchart LR
  A["Desktop >= 1024px"] --> B["Fixed Left Sidebar (240px / 256px xl)<br/>Collapsible via data-sidebar-collapsed"]
  A --> C["Content Pane (.sanctuary-page-pane)<br/>padding-left: 15rem -> 16rem (0 when collapsed)"]
  D["Mobile / Tablet < 1024px"] --> E["Top Minimal Header + Slide-Over Drawer<br/>(Focus-trapped, Escape-dismissible)"]
  D --> F["Bottom Safe-Area Navigation Dock<br/>pb-28 / pb-32 page clearance"]
  G["Global Shortcut"] --> H["Cmd+K / Ctrl+K Command Palette<br/>Instant jump to all 22 spaces"]
```

### Breakpoint Contract (Zero-Overflow Rule)
- **Tested Target Widths:** `390px` (iPhone mobile), `768px` (iPad / tablet), `1440px` (desktop).
- **Mandatory Invariant:** `document.documentElement.scrollWidth <= window.innerWidth` (`0px` horizontal overflow) on every route at every breakpoint.
- **Sidebar Hydration:** Inline pre-paint script in [`src/app/layout.tsx`](../src/app/layout.tsx) reads `pairfect_nav_collapsed` and sets `data-sidebar-collapsed="true"` on `<html>` before hydration—**zero sidebar layout shift on reload**.
- **Container Widths:**
  - Reading & Letter Writing Desk: `max-w-xl` (`576px`) — optimal 45–65 character line length.
  - Dashboard & Ritual Studios: `max-w-5xl` to `max-w-7xl` (`1024px–1280px`) with generous `px-4 sm:px-8` gutters.

---

## 7. Motion & Tactile Feedback System

Built on the shared `transitions.dev` token scale in [`src/app/globals.css`](../src/app/globals.css#L145-L166):

### Duration & Easing Scale
| Token | Value | Use Case |
| :--- | :--- | :--- |
| `--duration-stagger` | `40ms` | Sequential reveal offset across card/pill groups |
| `--duration-micro` | `80ms` | Tactile press, toggle thumb snap |
| `--duration-quick` | `150ms` | Hover states, modal close (`--modal-close-dur`) |
| `--duration-fast` | `250ms` | Modal open (`--modal-open-dur`), toast exit (`--toast-close`) |
| `--duration-medium` | `350ms` | Toast entrance (`--toast-open`), panel reveals |
| `--ease-smooth-out` | `cubic-bezier(0.22, 1, 0.36, 1)` | Default deceleration for all entrances, drawers, and layout shifts |
| `--ease-bounce` | `cubic-bezier(0.34, 1.36, 0.64, 1)` | Playful sticker pops, stamp lands, wax-seal feedback |

### Motion Rules
1. **Open/Close Asymmetry:** Entrances take slightly longer (`250–350ms`) to feel calm and grounded; exits are crisp and fast (`150–250ms`) so the UI never feels sluggish when dismissing.
2. **Interruptible Springs:** Draggable objects (Pinboard cards, magnets, sliders) use spring physics (`stiffness: 320, damping: 28`) so users can grab elements mid-flight without visual jumps.
3. **Composite-Only Performance:** Animate `transform`, `opacity`, and subtle `filter: blur(2px)` only—never animate `width`, `height`, `top`, or `left` in continuous loops.
4. **Reduced Motion Guarantee:** Global `@media (prefers-reduced-motion: reduce)` disables all ambient loops (`.animate-float-gentle`, `.animate-breathe-seal`, `.animate-candle-flicker`) and collapses transitions to `0.01ms`. Every Framer Motion surface checks `useReducedMotion()`.

---

## 8. Consumer-Friendly Privacy & E2EE UX

Pairfect's client-side `AES-256-GCM` vault is a major product differentiator, but **only if it feels warm and effortless**:

| Scenario | Never Write (Slop / Dev Jargon) | Pairfect Standard Copy & UX |
| :--- | :--- | :--- |
| Photo decrypting | `"Decrypting AES-GCM payload…"` | `"Developing…"` |
| Locked photo | `"Encrypted image — key missing"` | `"Private photo"` + `"Unlock your vault on this device to view."` + 1-tap `Unlock Vault →` link to `/settings?vault=restore` |
| Sealed letter preview | `"Encrypted love letter ♡"` (inside quotes!) | Unquoted italic: *`Wax-sealed note waiting for you`* |
| Vault recovery banner | `"Restore Vault Key Required"` | `"Unlock your private space on this device"` → deep-links directly to `/settings?vault=restore` (auto-opens Restore tab) |
| Onboarding privacy labels | `"Client-Side Encrypted Couple Vault"`, `"Zero Cloud Persistence"` | `"Private & just for the two of you"`, `"Only you two hold these words"` |
| Checkout & payment states | `"Cashfree Gateway servers"`, raw `EXPIRED`/`PAID` enums | Warm Pairfect Plus language, formatted `Intl.NumberFormat` currency, soft rose confirmation/retry cards |
| Empty states & missing answers | `""` or `"No argument provided"` wrapped in quotes | Unquoted italic muted label: *`No guess submitted`* |

---

## 9. Mobile-Native & Accessibility Standards

- **Native Viewport Shell:** `viewportFit: "cover"`, `interactiveWidget: "resizes-content"`, `min-height: 100dvh`, `overscroll-behavior-y: none` (prevents pull-to-refresh hijacking drag gestures), `-webkit-tap-highlight-color: transparent`, and `touch-action: manipulation` on all interactive controls.
- **Touch Targets:** Minimum `40px × 40px` (`min-h-10 min-w-10`) for primary and icon buttons; hover-only controls on desktop (`sm:opacity-0 sm:group-hover:opacity-100`) **must stay visible (`opacity-100`) on touch devices** and on `:focus-visible`.
- **Keyboard & Screen Readers:** Skip-to-content link (`#main-content`), explicit `aria-modal="true"` + Escape dismissal + body scroll lock on all modals, `focus-visible` `2px solid #E8527D` ring with `2px` offset, and full focus trapping in the mobile drawer.

---

## 10. Anti-AI-Slop Quality Gate (PR Review Rubric)

Before any new screen or redesign ships on Pairfect, verify every item:

- [ ] **Cozy Rose Identity Preserved:** Surface uses `#FFF4F7` / `#FFFDFB` / `#FFE8F0` / `#F5CAD6` / `#E8527D` (no stray dark SaaS screens, no neon cyan/purple gradients, no leftover beige/oxblood mismatches).
- [ ] **Material Honesty:** Physical keepsakes (letters, Polaroids, cassettes, radios, bouquets) look like tactile crafted objects—not generic rounded SaaS cards with badges and toolbars jammed inside them.
- [ ] **Zero Dev Leaks:** No raw UUID fragments (`#A3F9C02E`), raw DB enum strings (`revealed`, `judged`, `PAID`), SQL/file references, CORS/codec jargon, or third-party payment SDK names in user-facing copy.
- [ ] **Honest Fallbacks:** Never wrap placeholder/fallback text in quotation marks (`"..."`), never hardcode fake cities/weather/timestamps, and singularize all counts (`1 note` vs `2 notes`).
- [ ] **Visual & Breakpoint QA:** Verified in a real browser at `390px`, `768px`, and `1440px` with `0px` horizontal overflow, zero clipped badges/pins, zero orphaned single-pill rows, and zero truncated labels.
