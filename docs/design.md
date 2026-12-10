# Portfolio redesign — design doc

Status: **metrics M1–M8 approved 2026-12-10.**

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

## Acceptance metrics (approved 2026-12-10)

| # | Metric | Threshold | Pages |
|---|---|---|---|
| M1 | Page height | ≤ 8 screens desktop, ≤ 12 screens Pixel 7 | `/` |
| M2 | Top of first project card | < 2.0 screens (desktop and Pixel 7) | `/` |
| M3 | Contact (email + one more channel) visible in first viewport | visible ≤ 1.5 s after navigation | `/` |
| M4 | Lighthouse mobile, median of 3 | perf ≥ 90, a11y ≥ 95 on `/`; perf ≥ 70, a11y ≥ 95 on subpages | all |
| M5 | Pinned stages | 0 sticky elements covering ≥ 50% of the viewport that stay pinned for > 0.25 screen (sticky sidebars and headers are allowed) | all |
| M6 | Scroll-linked horizontal motion | 0 elements moving > 24 px sideways while only vertical scroll happens (animations paused) | all |
| M7 | Horizontal strips | each has scroll-snap, visible prev/next buttons that move it, keyboard (focus + arrows) and Shift+wheel scroll | all |
| M9 | Analytics | a visit with `?src=` sends view (path, src), visible time and contact click; tag removed from URL; no fields beyond v,type,path,src,seconds,target | all |
| M10 | Theme and language (`/`, 404) | page language follows the browser (pt → pt-BR, es → es, anything else → en); no missing translation; language and theme choices survive a reload; theme follows the system; 0 texts below WCAG AA contrast in light, dark and toggled-dark | `/`, 404 |
| M11 | Tonal relief palette (`/`, 404) | no accent colour: decoration (`--relief`) is the page background moved 0.12–0.22 OKLCH lightness (lighter on dark, darker on light), extra chroma ≤ 0.04, hue within 10° of a hued background | `/`, 404 |
| M12 | Hero alignment (`/`) | at 1100, 1366 and 1920 px the beam and the portrait (offset shadow included) end within ±1 px of the header's right edge | `/` |
| M13 | Story player (`/story/`) | desktop 1366 and Pixel 7: play button visible, on top (hit test at its centre) and ≥ 44×44 px at 11 scroll positions 0–100%; scrollY 0 and paused 3 s after load, also with reduced motion; Play moves the page within the first stage's clock + 2 s (7 s + 2 s); wheel, touch (click on desktop) and a key pause within 100 ms and the page then moves ≤ 1 px for 500 ms; clicking the middle of the bar lands at 50% ± 5% | `/story/` |
| M8 | Regressions | résumé PDF downloads (> 10 KB), `/onigloo/` and `/outcortex/` return 200 with no console errors | all |

Each check gets a negative-control fixture that must make it fail.

M5 bans **every** pinned stage on every page, vertical-only animations included.

## Decisions

| Date | Decision | Reason |
|---|---|---|
| 2026-12-10 | Metrics M1–M8 approved as proposed. | Based on the measured baseline; all automatable. |
| 2026-12-10 | Ban every pinned stage (M5), not only sideways ones. | Only structural check that catches the canvas game; vertical pins also inflate height. |
| 2026-12-10 | `#game` becomes a "video": not pinned, plays on its own time when it enters the viewport, restarts when the visitor scrolls back above it. | Owner's call; keeps the story without scroll-jacking. |
| 2026-12-10 | Add a short pt-BR section for small local clients on `/`. | Owner wants to send the link to local clients. Exception to "English only": user-facing copy of that section only, marked `lang="pt-BR"`; code and docs stay English. |
| 2026-12-10 | Checks run locally and in GitHub Actions. | Free on public repos; does not depend on the owner's machine. |
| 2026-12-10 | Current `/` moves to `/story/`; new `/` sells (individuals, small businesses) and supports hiring. | Owner's call; the story is not a portfolio. |
| 2026-12-10 | Contact in first viewport: email, LinkedIn, Instagram @aegon.dev. | Owner (1C). |
| 2026-12-10 | Offer: websites, landing pages and mobile apps; price "on request" with a contact button. | Owner (2B, 3A). |
| 2026-12-10 | Analytics: `assets/analytics.js` → Google Apps Script → Google Sheet (`apps-script/`). Counts visits, source, visible seconds per path and contact/résumé/share clicks. Any `?src=` value is accepted. | Owner (4A, 5A); zero cost, no cookies, no personal data. |
| 2026-12-10 | Onigloo/OutCortex labeled "Client project · portfolio copy", no link (originals are offline; owner built them). | Owner (6B). |
| 2026-12-10 | Story section nav on mobile stays inline (no hamburger) and scrolls itself to centre the current section; M6 ignores `nav[data-follows-section]`. | Owner; a position indicator, not content moved by the scroll. |
| 2026-12-10 | Light/dark theme and EN/PT-BR/ES on `/` and 404 only. Theme starts from the system; language from the browser's languages (no IP lookup); a toggle and a selector save the choice in localStorage. Hand-written copy, no machine translation. Supersedes the pt-BR-only services section. | Owner (1B, 2A, 3A); zero cost, no personal data. Story and client copies stay English. |
| 2026-12-10 | Dark theme accent is blue `#4f8cff` instead of amber; light theme keeps amber. | Owner (1B): amber did not match the navy background. |
| 2026-12-10 | Decoration is a tonal relief (owner 1A/2A/3A): light `#b5bbc9` (−0.18), dark `#36425e` (+0.18). Accent colours (amber, blue, ranked accents) rejected: they read as a separate colour or a highlighter. M11 measures the relief; M10 also fails on visible text with no key and no `translate="no"`. | Owner's taste, bounded by measurable criteria. |
| 2026-12-10 | Desktop beam ends at the content edge under the portrait's relief instead of running to the screen edge (M12). | Owner: on a 1920 px screen the bar poked out past the photo and looked crooked. |
| 2026-12-10 | OutCortex: on desktop the logo aperture follows the hero's scroll (not pinned); on phones it opens on a clock. Logo blades spin on click or tap. | Owner: the logo started open; phones stack logo above copy, so an unpinned scroll would carry it off screen before it opens. |
| 2026-12-10 | Story plays like a video (owner 3A, 4A): a fixed player (play/pause + seek bar) is always on screen; Play moves one screen every 5 s and holds on each animated stage until its clock ends; the visitor's wheel, touch or any key except Tab (and keys the focused control uses) pauses it; it starts paused; Play at the end restarts from the top. The hero waits for Play; the other stages play by themselves when the visitor scrolls to them. Measured by M13. | Owner: watch the story without scrolling, links stay clickable. |
| 2026-12-10 | Site served without Jekyll (`.nojekyll`). | A GitHub API 503 inside Jekyll failed a Pages build; the site is plain HTML. |
| 2026-12-10 | Banner on Onigloo copy login/signup: "Portfolio demo — not the real Onigloo. Do not enter real passwords." | Owner (7A); avoids phishing flags. |

## Check script

`scripts/check-site.mjs` (`npm run check`, `npm run check:self-test`) measures M1–M13.
The self-test runs each check against `tests/fixtures/`: `good` must pass every
check and each negative fixture must fail its own check. CI:
`.github/workflows/check-site.yml`.

Result on `develop` before any redesign (2026-12-10): **23 of 34 results fail** —
M1, M2, M3, M4 (accessibility 91–92; `/onigloo/` performance 59), M5, M6 on all
three pages. M7 has no strips yet; M8 passes.

M6 also flags scroll-linked parallax, not only galleries: `/onigloo/` floats,
collage and ball; `/outcortex/` big marquee, hero grid lines and background.

## Requested scope change (2026-12-10, pending decisions)

- Move the current story index to a sub-path (proposed `/story/`); its links to
  other areas stay. M4–M8 still apply there (2A: no pinned stages anywhere).
- New `/`: a portfolio focused on selling (individuals and small businesses) and
  hiring (recruiters). M1–M3 apply to it.
- Privacy-friendly visit analytics: visits per path, source (LinkedIn, YouTube,
  Instagram, other; a `?src=` tag on shared links) and visible time per path.
  No personal data, no cookies, zero cost.

## Open

- Owner: create the Google Sheet and send the web app URL (`apps-script/README.md`). M9 fails until then.
