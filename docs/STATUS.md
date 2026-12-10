# Status

Phase: **release** — build done; next: owner reviews PR #2 (release/2.0.0) and runs the manual tests.

## Done
- 2026-12-10: inventory, baseline, metrics M1–M8 approved (`docs/design.md`).
- 2026-12-10: `scripts/check-site.mjs` + fixtures + CI. Self-test OK.
- 2026-12-10: analytics (`assets/analytics.js`, `apps-script/`), check M9 with two negative controls; on all pages.

- 2026-12-10: story moved to `/story/` (no pinned stages, play clock); new `/` (Lighthouse 100/100); custom `404.html`.
- 2026-12-10: `/onigloo/` (M4 77/96) and `/outcortex/` (M4 79/97) unpinned, native strips, proximity snap, demo banner. M1–M8 pass on every page.
- 3D falls back to a static image only on software WebGL (SwiftShader, llvmpipe); real GPUs keep the 3D.

## Next
1. Owner merges PR #2 to `main` (direct push is blocked); PR #1 is superseded.
2. Proposed: light/dark mode and EN/PT-BR on `/` and 404 (waiting on owner answers).

## Waiting on the owner
- Manual tests: one-notch Shift+wheel on strips in Firefox; live `/story/` after merge.
- Google Sheet + web app URL for analytics (`apps-script/README.md`).

## Settings
- Quiet hours: off for this project (owner, 2026-12-10).
