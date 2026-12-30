<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes - APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

## Persistent Project Memory

Before planning or editing Pairfect, read these compact memory files (modeled on `.firstwright/` conventions):

- `.firstwright/project.md` — architecture, runtime invariants, and exact verification commands.
- `.firstwright/taste.md` (with `DESIGN.md` and `PRODUCT.md`) — Pairfect visual identity, 3D studio craft, mobile rules, and truthful-copy constraints.
- `.firstwright/policy.md` — mandatory quality pipeline, release criteria, privacy guardrails, and activation priority.
- `.firstwright/handoff.md` — current branch state, recent decisions, and open pre-launch items.
- `.firstwright/roles/<role>.md` — Pairfect-specific guidance auto-loaded for specialist subagents.

Update `.firstwright/handoff.md` after meaningful milestones, and keep each file within `firstwright`'s context caps (`project.md <= 2,000`, `taste.md <= 1,500`, `policy.md <= 4,000`, `handoff.md <= 2,000` chars) so sessions stay lean and forward-compatible.

