# Portfolio redesign — design doc

Status: **draft — metrics are PROPOSED, not yet approved by the owner.**

## Problem

Recruiters and small local clients decide in a few seconds whether to get in
touch. Today the proof (projects) and the contact sit at the bottom of a
36–39-screen page, behind pinned sections that turn vertical scrolling into
sideways motion.

**The site does:** show who Aegon Strahlend is, what he built and how to reach
him, within the first screen or two, for recruiters and small local clients.

## Feasibility gate

| Item | Answer |
|---|---|
| Who | Recruiters (want stack, projects, résumé) and small local clients (want "what can you do for me" and a fast way to talk). |
| Central problem | Too much scrolling for too little content; scroll-jacking. |
| Resources | Zero cost: GitHub Pages (static), Playwright + Lighthouse (free, open source), GitHub Actions (free on public repos). |
| Constraints | Static site only; must not break `/onigloo/`, `/outcortex/`, résumé download; repo content in English. |
| Verdict | Feasible. Every metric below is measurable locally and in CI with free tools. |

## Baseline (measured 2026-12-10, local static server, Chromium/Playwright)

### Page length

| Page | Viewport | Height (screens) | Projects (`#work`) start |
|---|---|---|---|
| `/` | 1366×768 | 36.5 | screen 31.8 |
| `/` | Pixel 7 | 38.7 | screen 33.2 |
| `/onigloo/` | 1366×768 | 16.9 | — |
| `/onigloo/` | Pixel 7 | 13.5 | — |
| `/outcortex/` | 1366×768 | 11.3 | — |
| `/outcortex/` | Pixel 7 | 14.3 | — |

Contact (email/LinkedIn) only exists in `#cv`, the last section (~screen 34–36).
The top nav only appears after `#today` (~screen 11).

### Lighthouse, mobile, single run (local, no CDN compression)

| Page | Performance | Accessibility | LCP | TBT |
|---|---|---|---|---|
| `/` | 91 | 92 | 1.9 s | 300 ms |
| `/onigloo/` | 59 | 91 | 2.0 s | 73.6 s* |
| `/outcortex/` | 67 | 91 | 4.9 s | 450 ms |

\* three.js render loop under headless software GL; real devices will differ,
but the number is what Lighthouse reports.

## Inventory of pinned (sticky) sections

"Pinned" = a `position: sticky` 100vh stage inside a taller section, so the
page scrolls while the stage stays still.

| Page | Section | Pinned length (screens) | What scrolling does | Horizontal? |
|---|---|---|---|---|
| `/` | `#hero` | 2.6 | intro animation | no |
| `/` | `#glitch` | 3.4 | glitch + falling chips | no (only jitter) |
| `/` | `#game` | 14.0 | canvas side-scroller: character walks right, camera pans right, then 3D runner | **yes (canvas)** |
| `/` | `#mobile` | 3.6 | phone mockup slides move left (`--sx`) | **yes** |
| `/onigloo/` | `#hero` | 2.3 (2.0 mobile) | igloo rises | no |
| `/onigloo/` | `#experts` | 3.0 | expert cards track moves left (`--x`) | **yes** |
| `/onigloo/` | `#steps` | 4.2 (desktop only) | step list highlights | no |
| `/onigloo/` | `#together` | 3.0 | group photo reveal | no |
| `/outcortex/` | `#hero` | 2.0 (3.2 mobile) | aperture opens | no |
| `/outcortex/` | `#services` | 3.4 (4.0 mobile) | services gallery moves left (`--x`) | **yes** |

Pinned stages on `/` add up to 23.6 of 36.5 screens (65%); `#game` alone is 14.

Not pinned but scroll-linked sideways motion (decorative marquees):
`/outcortex/` `.bigmarq` (`--mx` from scroll) and code streams.

Native horizontal strips already present: `/onigloo/area.html` `.orow`
(`overflow-x:auto` + scroll-snap, no arrows).

## Proposed acceptance metrics (pending approval)

| # | Metric | Threshold | Pages |
|---|---|---|---|
| M1 | Page height | ≤ 8 screens desktop, ≤ 12 screens Pixel 7 | `/` |
| M2 | Top of first project card | < 2.0 screens (desktop and Pixel 7) | `/` |
| M3 | Contact (email + one more channel) visible in first viewport | visible ≤ 1.5 s after navigation | `/` |
| M4 | Lighthouse mobile, median of 3 | perf ≥ 90, a11y ≥ 95 on `/`; perf ≥ 70, a11y ≥ 95 on subpages | all |
| M5 | Pinned stages | 0 sticky elements taller than 25% of the viewport that stay pinned for > 0.25 screen | all |
| M6 | Scroll-linked horizontal motion | 0 elements moving > 24 px sideways while only vertical scroll happens (animations paused) | all |
| M7 | Horizontal strips | each has scroll-snap, visible prev/next buttons that move it, keyboard (focus + arrows) and Shift+wheel scroll | all |
| M8 | Regressions | résumé PDF downloads (> 10 KB), `/onigloo/` and `/outcortex/` return 200 with no console errors | all |

Each check gets a negative-control fixture that must make it fail.
