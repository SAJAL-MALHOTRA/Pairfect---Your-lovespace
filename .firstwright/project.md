Pairfect (`https://pairfect.site`) — private web sanctuary for couples.
Stack: Next.js 16.2.10 App Router (`next build --webpack`), React 19, Tailwind v4, Supabase (Auth/Postgres/Storage/Realtime), Dodo Payments + Cashfree, Vercel (`pairfect`).

## Architecture
- **Server-side encryption** (`src/lib/encryption.ts`): binary `PFS2` AES-256-GCM `.senc` blobs for Whisper (`src/app/api/whisper/route.ts`, Range `206` at `src/app/api/whisper/[id]/audio/route.ts`) and Shared Wall photos (`src/app/api/memories/photo/route.ts`); `enc:v2:` for Love Letters. No client IndexedDB vault or recovery-phrase UX.
- **Duo Photo Booth** (`src/components/booth/lens-booth-view.tsx`): fresh random 4-char code per Duo session (+ re-roll) with live lobby presence (`booth-pair-lobby-${pair.id}`).
- **Landing & public tools**: Hero (`src/components/landing-content.tsx`) + deferred `DayInPairfectRoom` (`src/components/landing/day-in-pairfect.tsx`, `next/dynamic`). Free tools (`/tools/photo-booth`, `/tools/bouquet`, `/tools/love-letter`) export locally without sign-in.
- **Assets**: Blender 3D stills/loops in `public/`; unused campaign MP4s in `media/campaign/`.

## Invariants
- Native Windows PowerShell 5.1: chain with `;` + `$LASTEXITCODE`, never `&&`.
- Routing proxy in `src/proxy.ts`: bare `/onboarding` redirects signed-out visitors to `/login`; `/onboarding?code=XXXX` bypasses redirect to preserve invites and OG previews.
- Keep server/proxy helpers (e.g. `src/lib/partner-invite.ts`) free of browser-only imports (`analytics.ts`); read `sessionStorage`/`localStorage` lazily in `try/catch`.
- Truthful copy: never advertise blanket E2EE or permanent-storage guarantees beyond real behavior.
- Never commit secrets. Caps: `project <= 2k`, `taste <= 1.5k`, `policy <= 4k`, `handoff <= 2k`.

## Checks
- `npx tsc --noEmit`
- `node --test src/scripts/test-*.mjs`
- `npm run build`
- `node scripts/check-public-pages.mjs` (against running server)
