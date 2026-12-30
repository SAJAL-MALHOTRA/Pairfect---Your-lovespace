## State
- Branch: `main` synced with `origin/main` (live on `https://pairfect.site`; last app commit `db05858`).
- Verified checks on `main`:
  - `npx tsc --noEmit` -> 0 errors
  - `node --test src/scripts/test-*.mjs` -> 55/55 passed
  - `npm run build` -> 98/98 routes
  - `node scripts/check-public-pages.mjs` -> 34/34 sitemap URLs, 40/40 OG images (bare `/onboarding` -> `/login` redirect is intentional via `src/proxy.ts`).

## Decisions
- **Global Windows-native `firstwright` plugin**: Built at `C:\Users\2006s\.gemini\config\plugins\firstwright\` (5 `fw-*` roles, PowerShell-aware `fw_guard.py`, `SessionStart` memory loader, 6 `fw-*` skills) because upstream `krishgx/firstwright` hardcodes `python3` and POSIX sh. Pairfect uses `.firstwright/{project,taste,handoff}.md` within exact caps.
- **Encryption UX**: Server-side AES-256-GCM replaced IndexedDB vault / recovery-phrase flows; verified cross-partner live on `pairfect.site`.
- **Landing**: Hero pairs Couple Beans + `HeroBlushGlobe` (`Jalandhar · Daylight`, `Delhi · Cloudy afternoon`, no live times); below the fold uses deferred `DayInPairfectRoom` + Shared Shelf.

## Open findings
- Run `supabase/migration_v55_audit_fixes.sql` in live Supabase SQL Editor (fallbacks active meanwhile).
- Verify/rotate `METERED_SECRET_KEY` in Vercel Production (`401` earlier; TURN falls back to Google STUN).
- Resolve licensing or swap legacy botanical art in signed-in DigiBouquet (`src/lib/bouquet/flowers-data.ts`); `/tools/bouquet` uses the 6 original 3D Blender flowers.
- Physical iOS Safari + Android Chrome checks: camera/booth, share, and live Dodo/Cashfree checkout.

## Next step
Confirm with user before pushing, deploying, or running live Supabase SQL / payment checks.

## Suggested skills
- UI/UX audit or redesign: `impeccable`
- Motion/transition tuning: `transitions-polish` or `animate`
- Mobile/Safari polish: `mobile-native`
