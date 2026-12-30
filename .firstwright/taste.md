Extends `DESIGN.md` and `PRODUCT.md` with Pairfect's locked visual and interaction taste.

## Brand Palette (Blush Sanctuary)
- Stay unmistakably soft blush, warm ivory, and rose-burgundy — never generic beige SaaS.
- Locked tokens (`src/app/globals.css`): `--bg: #FFF4F7`, `--bg-secondary: #FFE8F0`, `--paper-warm: #FFFDFB`, `--action: #CE2D62` (accessible primary CTA, WCAG AA 5.03:1 on white), `--rose-display: #E8527D` (decorative rose accents), `--text: #1F1619`, `--text-soft: #59474C`.
- Keep crisp white surfaces, rose for creator, sky for partner; Silkscreen pixel accents on existing marks only.

## Typography, Honesty & Personality
- Roobert with Plus Jakarta Sans fallback (`--font-sans`), Caveat (`--font-handwriting`) for warm notes/letters.
- Preserve product personality. Zero fake testimonials, placeholder UI, dead actions, or decorative bloat.
- Plain, intimate copy without unverified privacy or storage promises.

## 3D Studio & Interactive Hardware
- Frame Pairfect as one private room two people inhabit across the day, not isolated widgets.
- Keep Blender 3D upper-left lighting and materials consistent across UI and OG previews. Render loops via `StudioObject` (`src/components/ui/studio-object.tsx`) for Safari/reduced-motion safety.
- Interactive hardware (dials, cassette controls, camera shutters) must stay genuinely functional.

## Mobile & Motion
- `320–430px` clean, 4-tab nav, `>=44px` tap targets, 16px iOS anti-zoom floor, shared CSS motion tokens.
