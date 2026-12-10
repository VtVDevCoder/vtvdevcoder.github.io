# Status

Phase: **release** — 2.3.0 is live; next: owner publishes the portfolio carousel on Dec 11 and sends Insights 48 h after each post.

## Done
- 2026-12-10: inventory, baseline, metrics M1–M8 approved (`docs/design.md`).
- 2026-12-10: `scripts/check-site.mjs` + fixtures + CI. Self-test OK.
- 2026-12-10: analytics (`assets/analytics.js`, `apps-script/`), check M9 with two negative controls; on all pages.

- 2026-12-10: story moved to `/story/` (no pinned stages, play clock); new `/` (Lighthouse 100/100); custom `404.html`.
- 2026-12-10: `/onigloo/` (M4 77/96) and `/outcortex/` (M4 79/97) unpinned, native strips, proximity snap, demo banner. M1–M8 pass on every page.
- 3D falls back to a static image only on software WebGL (SwiftShader, llvmpipe); real GPUs keep the 3D.

- 2026-12-10: 2.0.0 merged to `main` and live (PR #2, hotfix PR #3 with `.nojekyll`). Checks M1–M8 pass against the live site.
- 2026-12-10: story nav centres the current section on mobile; light/dark theme and EN/PT/ES on `/` and 404 (M10, Lighthouse `/` 100/100).

- 2026-12-10: 2.1.0–2.3.0 live: theme/i18n, tonal relief (M11), hero alignment (M12), OutCortex logo opens on scroll and spins on click/tap; hotfix PR #8 removed the old name from the card images.
- 2026-12-10: M6 flake on live `/story/` mobile: 1 failure in 10 runs, not reproduced; recheck only if CI fails again.
- 2026-12-10: Instagram moved to `VtVDevCoder/instagram-dev` (branch `develop`): original soundtrack in every video (-14 LUFS, silent videos fail the check), skill aims to engage and sell, `docs/for-projects.md`. This repo briefs content via `docs/instagram-brief.md`.
- 2026-12-10: OutCortex Reel with soundtrack posted manually by the owner (decision 1A). Portfolio carousel scheduled for 2026-12-11 12:00 (decided: same slot as the Reel, so the two are comparable).

## Next
1. Owner's manual tests (below).
2. Add M12 to the CI `--only` list.
3. Story as a video: critique and questions before any build.

## Waiting on the owner
- Compare dark relief +0.18 (default) with +0.20 live (`?relevo=20`), then remove the TEMP switch in `index.html` and `404.html`.
- Apps Script: paste the new `Code.gs`, run `setup()`, deploy a new version; the collector answered `error` on 2026-12-10.
- Instagram: permalink of the OutCortex Reel; Insights export 48 h after it (reach, saves, shares, profile visits, follows, link taps, DMs); "ok" on the carousel preview.
- Manual tests: one-notch Shift+wheel on strips in Firefox; live `/story/` after merge.

## Settings
- Quiet hours: off for this project (owner, 2026-12-10).
