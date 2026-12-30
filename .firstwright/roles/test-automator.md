# Pairfect Addendum — Test Automator

- **Standard verification commands (PowerShell 5.1 — use `;` never `&&`):**
  - `npx tsc --noEmit`
  - `node --test src/scripts/test-*.mjs`
  - `npm run build` (`next build --webpack`)
  - `node scripts/check-public-pages.mjs` (when public routes/SEO/OG change)
- **Pairfect release targets:** Mobile Lighthouse `90+`, LCP `< 2.0s`, WCAG AA contrast/keyboard, `320px–430px` zero horizontal overflow, `>= 44px` touch targets, zero dead/unimplemented UI actions.
- **Test seams:** mirror `src/scripts/test-*.mjs` (Node built-in `node:test` + `assert/strict`). Verify both happy paths and failure/blocked-script paths (e.g., blocked `gtag` still dispatches Vercel Analytics).
