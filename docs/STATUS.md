# Status

Phase: **build** — story player (feature/story-player) measured by M13; next: owner confirms the hero/stage behaviour, merge into develop, owner tests live, release.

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

- 2026-12-10: story player v2, one video up to `#work` (owner 1A–4A + "scrolling always plays"): scrolling inside the video starts it and never moves the page itself; the video clicks the 3 back-end demo buttons in turn and stops at `#work`; sideways swipes still scroll the nav. M13 28/28 on `/story/` (desktop and Pixel 7), M4 94/98, M5–M9 pass (46/46); self-test 35 OK, 0 BAD (6 player fixtures fail as they must). Bugs caught by the checks: keys ignored once Play had focus, hint under the player, video pulling the page back after an outside scroll, sideways nav swipe blocked on phones.

## Next
1. Owner: test `/story/` locally or after the release (list in the session summary): Play, scroll to start, pause by clicking, demo buttons, stop at Work, seek bar.
2. Owner's manual tests (below), then release develop → main by PR.

- Next stage after the story player: demo niche online shop with WhatsApp checkout (`docs/future-ideas.md`).

## Waiting on the owner
- Compare dark relief +0.18 (default) with +0.20 live (`?relevo=20`), then remove the TEMP switch in `index.html` and `404.html`.
- Apps Script: paste the new `Code.gs`, run `setup()`, deploy a new version; the collector answered `error` on 2026-12-10.
- Instagram: permalink of the OutCortex Reel; Insights export 48 h after it (reach, saves, shares, profile visits, follows, link taps, DMs); "ok" on the carousel preview.
- Manual tests: one-notch Shift+wheel on strips in Firefox; live `/story/` after merge (Play, pause by wheel/tap/key, seek bar, résumé modal).

## Settings
- Quiet hours: off for this project (owner, 2026-12-10).
