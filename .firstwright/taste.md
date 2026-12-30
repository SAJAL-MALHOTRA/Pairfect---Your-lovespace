Extends `DESIGN.md` and `PRODUCT.md` with Pairfect's visual and interaction taste.

## Brand Palette (Blush Sanctuary)
- Stay unmistakably warm blush, ivory, and rose-burgundy — never drift into generic beige SaaS.
- Tokens (`src/app/globals.css`): `--bg: #FFF4F7`, `--bg-secondary: #FFE8F0`, `--paper-warm: #FFFDFB`, `--action: #CE2D62` (WCAG AA 5.03:1 on white / 4.71:1 on `#FFF5F8`), `--rose-display: #E8527D`, `--text: #1F1619`, `--text-soft: #59474C`.
- Keep rose for creator, sky for partner; Silkscreen pixel accents only on existing brand marks.

## Typography & Copy
- Roobert with bundled Plus Jakarta Sans fallback (`--font-sans`), Caveat (`--font-handwriting`) for notes/letters.
- Warm, plain copy — no SaaS hype or overclaimed privacy/storage guarantees.

## 3D Studio & Composition
- Frame Pairfect as one private room two people inhabit across the day, not a grid of isolated tools.
- Reuse Blender 3D objects (Couple Beans, camera, envelope, bouquet, radio, cassette, jar) with shared upper-left lighting and soft contact shadows — never flat stickers.
- Render animated studio loops via `StudioObject` (`src/components/ui/studio-object.tsx`) for Safari and reduced-motion safety.

## Mobile & Motion Restraint
- 4-tab bottom nav (`Home`, `Date night`, `Keepsakes`, `More`), 44px touch targets, 16px coarse-pointer input floor (iOS anti-zoom), no account prompt over finished free keepsakes.
- Use shared CSS motion tokens (`--duration-*`, `--ease-smooth-out`).
