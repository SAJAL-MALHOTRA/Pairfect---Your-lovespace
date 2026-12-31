## Working state
- UX revision based on ff14235. Read docs/design/dashboard-object-decisions.md and docs/design/activities-interaction.md for choices and alternatives.
- Home, Activities and Keepsakes use RoomLink for press, scroll cancellation and delayed pending feedback. DateRoom shares camera/projector assets. Keep the real solo and paired destinations, mood filters, mobile navigation and browser history behavior.
- Shared Wall separates touch scrolling and grip dragging. Search and narrow layouts are temporary. Explicit layout actions persist. Archive notes open by keyboard. Fix for signed charm indexes prevents a render crash. Scope wall state by user and pair.
- Home now offers song prompts or opens the saved mix. Blender turntable follows player events. Booth uses the export renderer with mascot poses. Verified the controls in Chrome with local fixtures and simulated playback. Real YouTube playback, camera and Duo sessions still need testing.
- Repeat browser checks after a build with local NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:4391 and fixture keys. Run scripts/test-dashboard-loading.mjs with PAIRFECT_DASHBOARD_PRODUCTION=1 and PAIRFECT_BROWSER_CHANNEL=chrome. No real customer records needed.
- Local checks include TypeScript, scoped lint, 77 node tests, 98 static routes, Chrome widths 320–1536 for Activities, 320–1440 for the wall, touch simulation, keyboard, history and slow/error recovery. Public checks covered 34 pages, 8 shares and 41 images.
## Still open
- Physical iOS/Android, live partner sync, delivery, performance gates and checkout remain unverified. Prior /bouquet overflow at 320px and botanical licensing need review.
- Prior launch work includes migration_v55_audit_fixes.sql and verifying METERED_SECRET_KEY in Vercel. No production changes without approval.
- Full lint still reports 284 existing errors. Changed files pass. Confirm before starting Phase 3.
