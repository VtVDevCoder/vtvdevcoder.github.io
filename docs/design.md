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
| M7 | Horizontal strips | each has scroll-snap, visible prev/next buttons that move it, keyboard (focus + arrows) and Shift+wheel scroll; every › click, the ‹ after it and → each move exactly one item (the next item lands on its snap point, ±4 px); no visible scrollbar (`offsetHeight - clientHeight` = 0, measured with scrollbars drawn) | all |
| M9 | Analytics | a visit with `?src=` sends view (path, src), visible time and contact click; tag removed from URL; no fields beyond v,type,path,src,depth,seconds,target,visitor,person; page depth is 1 on arrival, 2 on another page in the same tab, 2 in the time event after a reload, 1 in a new tab arriving from outside; a reload sends 0 views and a second load of the same page in another tab within 2 s sends 0; one random UUID visitor across pages, reload and tabs, a different one in a fresh browser; `?src=teste-dono` kept and remembered (a later `?src=ig&p=…` visit from that browser is still `teste-dono`); `?p=` label on every event across pages, reload and a new tab, the same label in another browser with a different visitor. Fixtures that must fail: `flat-depth`, `no-prefix-alias`, `unknown-src-other`, `reload-counts`, `visitor-per-page`, `test-not-sticky`, `person-not-kept` (generated by `scripts/build-analytics-fixtures.mjs`) | all |
| M10 | Theme and language (`/`, 404) | page language follows the browser (pt → pt-BR, es → es, anything else → en); no missing translation; language and theme choices survive a reload; theme follows the system; 0 texts below WCAG AA contrast in light, dark and toggled-dark; on `/` the résumé button links the PDF of the page language (browser en, pt, es, fr → en, and after choosing ES). Fixture `prefs-resume-en` (link left in English) must fail | `/`, 404 |
| M11 | Tonal relief palette (`/`, 404) | no accent colour: decoration (`--relief`) is the page background moved 0.12–0.22 OKLCH lightness (lighter on dark, darker on light), extra chroma ≤ 0.04, hue within 10° of a hued background | `/`, 404 |
| M12 | Hero alignment (`/`) | at 1100, 1366 and 1920 px the beam and the portrait (offset shadow included) end within ±1 px of the header's right edge | `/` |
| M13 | Story player (`/story/`) | desktop 1366 and Pixel 7: play button visible, on top and ≥ 44×44 px at 11 scroll positions 0–100%; scrollY 0 and paused 3 s after load, also with reduced motion; Play moves the page within the first stage's clock + 2 s; inside the video a wheel (down and up), a touch swipe (Pixel 7) and Arrow Down start or keep playback within 100 ms, the input itself moves the page ≤ 30 px, and the page has advanced ≥ 50 px 1 s later; a click on a control pauses within 100 ms and the page then moves ≤ 1 px for 500 ms; the video stops with the free zone (`#work`) at the top ± 2 px; below it a 200 px wheel scrolls ≥ 150 px natively; on a touch screen a sideways swipe on the section nav scrolls the nav ≥ 50 px and leaves the video paused; the video clicks the 3 demo buttons in order, each visibly pressed; clicking the middle of the seek bar lands at 50% ± 5%; the video eases in and out (speed measured over 100 ms windows from Play until it rests at `#work` changes by ≤ 35% of full speed from one window to the next; the old constant-speed motion measures 76–81%) | `/story/` |
| M16 | Story soundtrack (`/story/`) | desktop and Pixel 7: no audio file requested before Play; audible (running AudioContext, a gain into the speakers > 1 %) and its clock advances ≥ 0.5 s in 1.5 s of playback; silent ≤ 600 ms after a click pauses the video and after it stops at the free zone; sound button ≥ 44 px, off = silent, remembered after a reload; the thunder lands ±250 ms from the first frame "YOU KNOW NOTHING" shows. Fixtures `preload`, `no-pause`, `ignores-off`, `late-thunder` (+0.04 of the stage, ≈ +330 ms) must fail | `/story/` |
| M17 | Contact e-mail (`/outcortex/`) | a real click on the form's submit sends exactly 1 e-mail request (answered by the check, nothing leaves): to the visitor, bcc and reply-to the owner, sender name and subject set, body has the visitor's message, the demo notice ("nothing will be charged"), the portfolio link and the résumé PDF, no text escaped twice; the page confirms; when EmailJS answers 400 the page shows an error and no "sent". Shop orders: the same e-mail checks are a row of M15 (order id, product, total, "nada será cobrado"; order page says it was sent). Fixtures `email/no-footer`, `email/silent-error`, `shop/flow-no-email` must fail | `/outcortex/`, `/shop/` |
| M18 | Shop motion (`/shop/`, desktop and Pixel 7) | reveal on the home page: 0 items hidden on screen at load, 0 hidden after scrolling to the end, ≥ 1 revealed; desktop: hovered card photo scale ≥ 1.05; product photo zooms ≥ 2× centred on the mouse (26%/26% ± 5) and returns to 1 on leaving; touch: scale 1 120 ms into a tap, ≥ 2 after a 650 ms hold, sliding moves the view ≥ 8% and the page 0 px, release returns to 1; the 1200 px photo is requested only on the first zoom; "Add to bag" changes the button, animates the badge and flies the photo within 100 ms; reduced motion: 0 running animations, card scale 1, no reveal, zoom still ≥ 2. Fixtures `motion-no-hold`, `motion-instant-zoom`, `motion-stuck-reveal`, `motion-silent-add` must fail; the card hover rule removed by hand also fails | `/shop/` |
| M19 | Shop brand preview (`/shop/`, desktop and Pixel 7) | from the open panel, niche + name + palette on screen ≤ 1000 ms and ≤ 3 taps; the panel's text at AA in all 9 palettes, light and dark; a logo shows in the header from a `blob:` URL with 0 network requests, a file over 1 MB is refused with a message; "Outro" sends one analytics `niche` event with the typed text (allowed fields only); the contact form sends 1 e-mail to the owner with niche, palette, name and message plus 1 copy to the visitor; name, palette and logo kept after reload on every page checked. Fixtures `brand-not-kept`, `brand-logo-upload`, `brand-low-contrast`, `brand-contact-no-choices` must fail | `/shop/` |
| M20 | Booking demo (`/booking/`, desktop and Pixel 7, browser clock fixed on a Tuesday 10:10) | a booking from the home page is confirmed in ≤ 6 taps; the WhatsApp text, the `.ics` file and the e-mail carry service, professional, time, price and business; an independent copy of the rules audits every offered slot (14 days × services × professionals): whole duration before closing and outside lunch, no overlap with bookings or blocks, none past or < 1 h ahead; the booked slot disappears; the owner's view shows it in the right column; "no-show" and a block survive a reload and the blocked time is not offered; each niche shows its own services, palette and name; 0 keys without text. Fixtures `double-booking`, `duration-ignored`, `past-slots`, `no-time`, `not-persisted` must fail | `/booking/` |
| M21 | Digital menu (`/menu/`) | see "Digital menu" below; every delivery-only niche (açaí, salgados) shows 0 table, QR, waiter or tip elements | `/menu/` |
| M22 | Niche links (`/booking/`, `/menu/`, `/shop/`) | every slug in "Niche links" below opens its niche on arrival, over a different saved choice, and keeps it after browsing 2 more pages; an unknown slug opens like no parameter, with 0 errors. Fixture `booking/nicho-ignored` (head script without the parameter) must fail | three demos |
| M23 | Owner contact (`/negocios/`, `/`) | the WhatsApp number appears in exactly one repository file (`assets/contact.js`); every WhatsApp button opens `wa.me/<number>?text=<message>`; on a Pixel 7 the price and the service area end within the first 2 screens; a tap on WhatsApp sends a `click` event with target `whatsapp`. Fixtures `contact/number-in-page`, `contact/no-text`, `contact/price-late` must fail | `/negocios/`, `/` |
| M24 | Owner mark (`/`, 404, `/story/`, `/negocios/`; own icons on shop, booking, menu) | every browser icon is the mark (an SVG holding its drawing; PNG/ICO only from the brand files); the inline mark shows with arc and A ≥ 3:1 against their background in the light and the dark theme; pages with their own brand keep their own icon. Fixtures `mark/old-icon`, `mark/pale-arc`, `mark/stolen-icon` must fail | owner pages |
| M8 | Regressions | `/onigloo/` and `/outcortex/` return 200 with no console errors; every checked page names a browser icon and each one loads as an image; every HTML file in the repo (outside `tests/`) names an icon that exists on disk (fixtures `no-icon` and `icon-scan` fail); each résumé PDF (EN `Aegon-Strahlend-Resume.pdf`, PT `Aegon-Strahlend-Curriculo.pdf`, ES `Aegon-Strahlend-Curriculum-ES.pdf`) answers 200, > 10 KB, ≤ 2 pages, title "Aegon Strahlend — Resume / Currículo / Currículum", PDF language en / pt-BR / es, and its text reads as that language (function-word count); the download button gives the English PDF in an English browser; on `/story/` the button links the PDF of the visitor's language (saved choice, else browser). Fixtures: English PDF behind the PT link, `resume/pt-english-text.pdf` (right title, English text), `resume/pt-three-pages.pdf`, a fixed English link on a PT browser must fail. Also M15/M17: the e-mail footer links the résumé in the e-mail's language and no other | all |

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
| 2026-12-10 | `/story/` lists only real projects (client work and the owner's own). Demo work such as the shop is linked from `/` Selected work and the 404, never from the story. | Owner: "na história só projetos reais"; the owner will tell those stories in the Today section later. |
| 2026-12-10 | 404: big "404", a short satirical loop (a man searches with a magnifying glass while the cat hides behind a box, tail showing; inline SVG + CSS, no extra request, still under reduced motion), links to every page including the shop. M8 now checks the shop link on `/` and on the 404. | Owner: the old 404 "nem está escrito 404". |
| 2026-12-10 | Analytics: `assets/analytics.js` → Google Apps Script → Google Sheet (`apps-script/`). Counts visits, source, visible seconds per path and contact/résumé/share clicks. Any `?src=` value is accepted. | Owner (4A, 5A); zero cost, no cookies, no personal data. |
| 2026-12-10 | Onigloo/OutCortex labeled "Client project · portfolio copy", no link (originals are offline; owner built them). | Owner (6B). |
| 2026-12-10 | Story section nav on mobile stays inline (no hamburger) and scrolls itself to centre the current section; M6 ignores `nav[data-follows-section]`. | Owner; a position indicator, not content moved by the scroll. |
| 2026-12-10 | Light/dark theme and EN/PT-BR/ES on `/` and 404 only. Theme starts from the system; language from the browser's languages (no IP lookup); a toggle and a selector save the choice in localStorage. Hand-written copy, no machine translation. Supersedes the pt-BR-only services section. | Owner (1B, 2A, 3A); zero cost, no personal data. Story and client copies stay English. |
| 2026-12-10 | Dark theme accent is blue `#4f8cff` instead of amber; light theme keeps amber. | Owner (1B): amber did not match the navy background. |
| 2026-12-10 | Decoration is a tonal relief (owner 1A/2A/3A): light `#b5bbc9` (−0.18), dark `#36425e` (+0.18). Accent colours (amber, blue, ranked accents) rejected: they read as a separate colour or a highlighter. M11 measures the relief; M10 also fails on visible text with no key and no `translate="no"`. | Owner's taste, bounded by measurable criteria. |
| 2026-12-10 | Desktop beam ends at the content edge under the portrait's relief instead of running to the screen edge (M12). | Owner: on a 1920 px screen the bar poked out past the photo and looked crooked. |
| 2026-12-10 | OutCortex: on desktop the logo aperture follows the hero's scroll (not pinned); on phones it opens on a clock. Logo blades spin on click or tap. | Owner: the logo started open; phones stack logo above copy, so an unpinned scroll would carry it off screen before it opens. |
| 2026-12-10 | Story is one video up to the projects (owner 1A, 2A, 3A, 4A, superseding the first player version): Play or any scroll starts it; scrolling always plays and never moves the page itself inside the video; the video moves one screen every 5 s, holds on each animated stage until its clock ends, and at `#backend` clicks the three request buttons one after another; it stops with `#work` at the top, and from `#work` down the visitor scrolls freely. The pause button, a click on a link or control, and the seek bar or section nav (to skip or go back) are the visitor's controls. Starts paused; Play after the end restarts from the top. Measured by M13. 2026-12-11: the motion eases like a camera (speeds up over 0.9 s, brakes into each stop) after the owner found the constant speed "robotic". | Owner: the story is watched like a single video; projects and résumé are where the visitor interacts. Without skipping, the video takes ~123 s (desktop) / ~130 s (Pixel 7) to reach `#work`, so the seek bar and nav stay. |
| 2026-12-10 | Story soundtrack: three original layers in D minor at 90 BPM (calm, tension, drive; 64 s loops, −16 LUFS, `scripts/make-story-audio.py`) mixed by chapter with Web Audio, plus 12 sound effects on story events (thunder on "YOU KNOW NOTHING", game coin/sad/power-up/fanfare, phone pings, back-end click and chime). Sound only while the video plays; nothing downloaded before Play (~2 MB Opus, MP3 fallback); sound button remembered. Replaces the single 64 s loop. | Owner: "trilha profissional com várias faixas … efeitos sonoros, como trovões no você não sabe nada". Synthesised here, so no third-party rights. |
| 2026-12-10 | One EmailJS template for every demo project (owner's generic template: To {{to_email}}, From Name {{name}}, Reply-To {{reply_to}}, Bcc {{bcc}}, Cc {{cc}}, Subject {{subject}}, Content {{{message}}}). Each origin builds its subject and HTML body; `assets/portfolio-email.js` adds the shared footer (demo notice, nothing charged, owner's e-mail, portfolio, résumé, Instagram, LinkedIn) and sends by one POST to the EmailJS REST API (the 18 KB `vendor/emailjs.min.js` and `outcortex/email-config.js`/`email-template.html` removed). Shop: e-mail stays optional at checkout (real stores close on WhatsApp); when given, the order confirmation is sent before leaving the page (max 8 s) and the order page says whether it went. | Owner: "o token não mudou, só o padrão do envio, personalize dependendo da origem"; "se um pedido for feito, mande um email … não será cobrado … meus dados e currículo no fim". |
| 2026-12-10 | Shop motion: card and category photos zoom on hover and lift; buttons lift on hover and press in on click; size and colour chips pop; hero photo drifts in and its text rises; product photo zooms 2.2× where the mouse is, or after a 220 ms press and hold on touch screens (a tap or swipe still scrolls), with a 1200 px photo loaded on the first zoom (16 files, 18–427 KB); "Add to bag" ticks, the badge pops and the photo flies into the bag; a missing size shakes; content below the fold fades up once. Reduced motion keeps only the zoom. | Owner: "faltam animações no shop … sem close nas fotos ao segurar, nem uma animação ao clicar ou passar por cima". Hold-to-zoom (not tap) so scrolling past a photo never zooms it. |
| 2026-12-10 | Site served without Jekyll (`.nojekyll`). | A GitHub API 503 inside Jekyll failed a Pages build; the site is plain HTML. |
| 2026-12-10 | Banner on Onigloo copy login/signup: "Portfolio demo — not the real Onigloo. Do not enter real passwords." | Owner (7A); avoids phishing flags. |
| 2026-12-11 | Résumé in EN, PT-BR and ES: one source (`scripts/resume-text.mjs`), `scripts/build-resume.mjs` writes three PDFs with jsPDF in Node (same layout as before, byte-for-byte repeatable; `--check` in CI) and the English data on `/story/`. The English file name never changes (already shared); PT `Aegon-Strahlend-Curriculo.pdf`, ES `Aegon-Strahlend-Curriculum-ES.pdf`. Buttons on `/` and `/story/` and the e-mail footer link the visitor's language; `/story/` no longer loads jsPDF (364 KB). Every PDF stays ≤ 2 pages: PT/ES wording tightened, "(expected)" moved to the school line so the degree fits beside the dates. | Owner: résumé in three languages before the digital menu. |
| 2026-12-11 | Résumé languages (owner 1A/2A): Portuguese is "Native" / "Nativo" in all three PDFs (was "professional working proficiency"); Spanish is not listed. | A Brazilian listing Portuguese as a working language reads as a mistake to a recruiter; no Spanish level was declared, so none is claimed. |
| 2026-12-17 | Local business page `/negocios/` (pt-BR, separate from the recruiter home): one-line offer with a WhatsApp button, the three demos opened in the visitor's niche with "Ver com a minha marca" highlighted, price, area (São José and Greater Florianópolis), contact WhatsApp first and e-mail second; no Onigloo, OutCortex or résumé. Target: 1 paying client by 2027-01-16 from 10 neighbours. | Owner, 2026-12-17. |
| 2026-12-17 | Price for local businesses: "R$ 99 de montagem + R$ 49/mês" (hosting, up to 2 changes a month for prices and items, WhatsApp support, no lock-in), shown on the page. Replaces the 2026-12-10 "price on request" for this audience. | Owner, 2026-12-17. |
| 2026-12-17 | The owner's WhatsApp number lives only in `assets/contact.js` (with the e-mail), which fills every `[data-wa]` link; the definitive number (owner, 2026-12-17) replaced the provisional one there; a retired number must appear in 0 repository files (M23). Home: WhatsApp in the first-screen contact list and in Services, plus a link to `/negocios/`. | Owner, 2026-12-17; M23. |
| 2026-12-17 | New niches for the neighbours: booking "Estética e cílios" (`cilios`, Lari Lash & Estética, 8 treatments, palettes ameixa/champanhe/oliva) and menu "Salgados e marmitas" (`salgados`, Sabor de Casa, pick-up and delivery only, cakes and bread to order with a pick-up date, palettes dende/alecrim/cacau). Fictional businesses in Kobrasol, São José. | Orchestrator, 2026-12-17: covers 9 of the 10 neighbours. |
| 2026-12-17 | `?nicho=<slug>` opens a demo in a niche: a known slug wins over the saved choice and becomes it; unknown or none changes nothing. | Owner, 2026-12-17; M22. |
| 2026-12-17 | `&nome=<business name>` on the three demos sets the brand preview name (plain text, control characters dropped, ≤ 40 characters, saved on the device, never sent to analytics). `?src=` works together with `nicho` and `nome`: it is recorded, then removed from the address while the others stay. | Owner, 2026-12-17; M22. |
| 2026-12-17 | `src` is free text: any value is recorded as written (cleaned: lowercase, letters, digits, hyphens, 32 characters as in the collector), known aliases only expand (`wa-…` → `whatsapp-…`). The owner builds one link per person (`?src=priscila-cilios`). `docs/links.md` lists every public path and parameter; M22 fails when the code reads a parameter that file does not list. | Owner, 2026-12-17; M9, M22, collector check. |
| 2026-12-18 | Visitors are told apart by a random UUID kept in the browser's localStorage (`visitor` column H), no cookie, no fingerprinting, no IP (a site cannot read a MAC address; the collector never sees the IP, shared on one Wi-Fi anyway). Limits: two browsers or devices = two visitors; clearing site data = new ID. One view per page per tab (reloads and in-app double loads dropped). Any source starting with `teste` is test traffic; `?src=teste-…` marks the browser as a test device for every later visit; the sheet's summary tabs leave tests out. Local check runs answer the collector inside the browser, so no check can write to the sheet. | Owner via the Instagram conversation, 2026-12-18; M9, LIVE, collector check. |
| 2026-12-18 | Person links `?p=<label>`: the label is kept in the browser and sent as `person` (column I) on every later event; `src` keeps the channel of each arrival; a newer `?p=` replaces it; the test flag wins (src stays `teste…`). Sheet layout follows the `Code.gs` the owner deployed on 2026-12-18 (visitor H cleaned to 40 chars, person I, `visitors` and `people` tabs); its dashboard code is not in the repo until the owner shares the deployed file. | Owner via the Instagram conversation, 2026-12-18; M9, collector check. |
| 2026-12-17 | Booking: one path. The separate service list above the booking (it repeated step 1 and did nothing when tapped) is gone; step 1 is the list with name, description, minutes and price, and later steps show the chosen service. | Owner bug, 2026-12-17; M20 rows. |
| 2026-12-17 | The owner's mark ("A" with a green arc, `assets/brand/aegon-mark.svg`, drawing as supplied) is the browser icon of the pages without a brand of their own and the logo in the header/footer of `/`, the 404 and `/negocios/`; inline, A in `currentColor`, arc `#16d39a` on dark and `#0e8f63` on light backgrounds (≥ 3:1). | Owner and orchestrator, 2026-12-17; M24. |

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

## Demo shop (`/shop/`) — design (2026-12-10, decided by Claude while the owner was away; owner to review)

**What it does:** a professional niche clothing store, built as a portfolio demo, whose checkout sends the order to
WhatsApp. It shows small-business clients the shop they could order, and recruiters a complete front end.
Not used in production; no payments; no server.

**Who:** small local business owners (want "a shop like this for my brand"), recruiters (want a complete, fast, well-built front end).

### Decisions (each one is cheap to change; marked for the owner's review)

| Topic | Decision | Reason |
|---|---|---|
| Niche and brand | Linen and cotton summer clothing; fictional brand **"Sal & Linho"** with a fictional story (About). | Owner's example (clothing); one focused segment, like a real niche store. A fictional brand avoids implying a real client. |
| Second niche (2026-12-11) | Semi-jewellery: fictional brand **"Lume Semijoias"** (own logo, story and copy), 16 products in 4 categories (earrings, necklaces, rings sizes 14–20, bracelets), colours gold/silver/rose gold, Pexels photos. Shown when the visitor picks "Semijoias" in the brand preview; its category and product pages are indexable like the clothing ones, and a tab remembers the niche of the last product or category it saw. Photos with a recognisable brand mark (GG, LV-style monogram, clover motif) or a religious inscription were rejected. | Cost-benefit table above ("build as the 2nd niche"). |
| Language and currency | pt-BR copy (`lang="pt-BR"`), prices in BRL. Code and docs in English. | WhatsApp ordering is a Brazilian small-business pattern; that is the client the demo sells to. Same exception as the old pt-BR section. |
| Where | `/shop/` in this repository, like `/onigloo/` and `/outcortex/`. | Same hosting, same CI checks, zero cost. |
| Images | Free stock photos from Pexels (Pexels license: free commercial use, no credit required; credited anyway on each product page and in "Nossa história"). 4:5 crops in WebP at 600 and 300 px with `srcset`; one photo per product showing its first colour ("Na foto: cor X"), so colour swatches no longer swap the image. Products without `photo` fall back to the generated SVG. Home: full-bleed hero photo (wide crop mirrored for desktop, 4:5 crop for phones, dark gradient under the text) and one dedicated photo per category tile (owner, 2026-12-10). | Owner asked for free online photos (2026-12-10). Unsplash blocks automated downloads and Openverse/Wikimedia rate-limited this machine, so Pexels. Shorts photos with people were all suggestive poses; a flat lay of folded shorts was used instead. |
| Pages | Static HTML generated from `shop/data/products.json` by `scripts/build-shop.mjs`: one URL per product and per category. | Crawlers index plain HTML; no client-side rendering for indexable content. |
| WhatsApp | `WHATSAPP_NUMBER` constant, empty by default: the order opens `wa.me/?text=…` and the visitor picks the contact. | No real number receives demo orders; the owner can set one. |
| Storage | `localStorage` on the visitor's device: cart, favourites, profile, orders. One constant switches to `sessionStorage`. | Owner asked for "saved for the visitor, no server"; a real shop keeps the cart after the tab closes. "Cookies" were not used: they are sent to the server on every request, and there is no server. |
| Login | Name and e-mail only, no password field; nothing leaves the device. Demo banner on every page. | A demo must not collect passwords (phishing look, same reason as the Onigloo banner). |
| Palette | Sand/ink neutrals with one terracotta accent, all in CSS custom properties at the top of `shop/assets/shop.css`. | Owner decides the palette later; changing it is one block. |
| Analytics | Same `assets/analytics.js`, plus a page depth per event (1 = landing page, 2 = second page in the same tab...). The sheet's `pages per visit` tab gives visits (depth 1) and visits that went on browsing (depth 2). | Owner asked for "browsed or left at once". A depth counter answers it without any visitor id, so the "no IDs" promise stays true (a random visit id was the alternative; it would also give time per visit, at the cost of linking events). Needs the new `Code.gs` deployed (already pending). |

### Screens

Home (hero, categories, best sellers, value props, story teaser), category listing (size, colour and price filters, sort),
product (gallery, colour, size, quantity, add to cart, favourites, composition and care, size guide link, related),
search, cart, checkout (contact, delivery, payment intent, notes → WhatsApp), order confirmation, login, account
(profile, orders, favourites, log out), favourites, About, contact and FAQ, shipping and returns, privacy, size guide.

### Metrics (proposed; same rule: each has a negative fixture that must fail)

| # | Metric | Threshold |
|---|---|---|
| M4 | Lighthouse mobile, median of 3, on `/shop/`, a category and a product page | performance ≥ 90, accessibility ≥ 95, **SEO ≥ 95** |
| M14 | Shop SEO structure | every indexable page: unique `<title>` ≤ 60 chars, meta description 50–160 chars, canonical = its own absolute URL, one `<h1>`, `lang`; product pages: JSON-LD `Product` (name, image, description, sku, brand, offers with price, currency, availability) and `BreadcrumbList`; `sitemap.xml` lists exactly the indexable pages, each 200; cart, checkout, order, login, account, favourites and search are `noindex` and not in the sitemap; every `<img>` has `alt`; every internal link answers 200 |
| M15 | Shop flow (desktop and Pixel 7) | add to cart updates the header count ≤ 300 ms and survives a reload; cart total = Σ price × qty, also after a quantity change; a size filter shows exactly the products that have that size; checkout refuses empty required fields; the WhatsApp link carries every item (name, size, colour, qty) and the total; the order then appears in the account; device storage holds no password; log out clears the profile |
| M5–M9 | as on the other pages | — |

## Booking demo — next portfolio project (registered 2026-12-11, design pass pending)

**Problem:** small service businesses (barber shops, beauty salons, nail studios, pet care) take bookings by WhatsApp
and phone, lose customers who get no answer in time, and cannot picture what an online booking site would look like
for them, or how hard it would be to run.

**What it does:** a portfolio demo where a visitor books a service in a few taps (service → professional or "any" →
day and time → name and WhatsApp → confirmation by WhatsApp and e-mail). One engine, several niches: each niche is a
preset (services, prices, durations, photos, copy) with its own default palette.

**Conversion trigger (owner, 2026-12-11):** "see it with your brand" with no login and no setup: the visitor picks
the niche, types the business name and sees the site in that niche's default palette at once (e.g. barber: black
with red or blue; aesthetics clinic: pink), then can switch among 3–4 ready-made palettes with one tap. No free
colour picker. Then "I want this for my business" opens WhatsApp with the name, niche and palette chosen. Reason
(owner): if trying it is slow or bureaucratic, the client assumes running it would need a trained team and budget.

**Why this niche first:** the widest group of local businesses that need an online presence, daily use, and room for
a monthly maintenance fee. A digital menu with WhatsApp ordering is the second project and reuses the same engine
(`docs/future-ideas.md`).

**Out of scope now:** server, real accounts, payments, multi-tenant subscription platform (`docs/future-ideas.md`).
Static, zero cost, data on the visitor's device, like the shop.

**Decided (owner, 2026-12-11: "faça todas as suas recomendações"):**
- Niches in v1: barber shop, beauty salon, nail studio, pet care. One engine; each niche is a data preset.
- Owner's view: yes, in v1, simple, no login: today's agenda and the week, stored on the device like the shop.
- Confirmation: WhatsApp and e-mail. The WhatsApp message goes from the visitor to the demo business with no number
  (WhatsApp asks which contact, as in the shop), so it never points to the owner's number. E-mail through
  `assets/portfolio-email.js` with the demo footer.
- Shop checkout e-mail stays optional.

**Draft design (Claude, 2026-12-11; owner to review):**
- Lives at `/booking/` on this site, static, pt-BR, generated from one data file per niche like the shop.
- Customer flow, one screen per step with a progress bar: service (name, duration, price) → professional or "any"
  → day (next 14 days, closed days greyed) → time (slots from opening hours, service duration and bookings already
  made) → name, WhatsApp, optional e-mail and note → confirmation (summary, add to calendar `.ics`, WhatsApp, e-mail).
- Rules a real agenda needs: no double booking of one professional; a service fits only where its whole duration is
  free; no slots in the past or less than 1 h ahead; lunch break and closed days per professional; cancel a booking
  from "my bookings" on the device.
- Owner's view (`/booking/admin/`, demo banner, no password): today's timeline per professional, the week as a grid,
  tap a booking to see the customer, mark "done" or "no-show", block a slot. Seeded with sample bookings so it is
  never empty.
- Brand preview: the same piece as the shop (pending the brand preview answers).

**Built (2026-12-11, Claude; owner: "faça o próximo projeto"):** `/booking/` (customer page) and `/booking/admin/` (owner's view), static, generated by `scripts/build-booking.mjs` from `booking/data/niches.json`; engine in `booking/assets/booking.js`.
- Niches: "Navalha Barbearia" (3 barbers), "Studio Íris Beleza" (3 stylists), "Ateliê Bia Nails" (solo: the professional step is skipped), "Patas & Bolhas Pet" (2 groomers); 5 services each with duration and price; opening days, lunch and days off per professional. One Pexels photo per niche (credited).
- Slots every 30 min; a service fits only where its whole duration is free before closing and outside lunch, bookings and blocks; ≥ 1 h ahead; next 14 days. "Any professional" offers the union of free times.
- Sample bookings seeded per day for the next 7 days (same on every device: a hash of day, professional and time) so the owner's view is never empty.
- Confirmation: WhatsApp text to the business with no number (pt-BR, the business reads it), `.ics` download, optional e-mail in the visitor's language. "My bookings" with cancel.
- Owner's view: today per professional (bookings, lunch, blocks), the week as counts per day and professional, booking detail with done / no-show / cancel, block a time (persisted on the device).
- Brand preview reused from the shop (same panel, keys `bk_*`): 4 niches + "Outro" (shows the salon's services), 3 AA palettes per niche (`booking/data/palettes.json`, generated with every text pair ≥ 4.6:1), logo, texts and "Falar com Aegon" by e-mail only. The "I want this" WhatsApp of the first draft became the e-mail form (owner's rule: no WhatsApp to the owner).

**Proposed metrics (M20, desktop and Pixel 7, each with a fixture that must fail; renumbered from M19, which the shop brand preview took):**
- A booking from the home page to confirmation takes ≤ 6 taps after choosing the niche.
- No double booking: after booking a slot, the same professional's overlapping slots are gone (fixture: slot left
  available).
- Duration fits: a 90-minute service is never offered in a slot that runs into a break, closing time or another
  booking (fixture: duration ignored).
- No slot in the past or under 1 h ahead (fixture: past slots shown).
- Confirmation carries service, professional, day, time, price and business name in the WhatsApp text, the `.ics`
  file and the e-mail (fixture: time missing).
- The booking appears in the owner's view on the right day and professional; "no-show" and "block slot" persist after
  a reload (fixture: not persisted).
- Each niche preset renders with its own services and palette; Lighthouse mobile ≥ 90/95/95 on the customer flow.


## Brand preview for every demo (proposed by the owner 2026-12-11, scope pending answers)

**What:** on the shop (and later booking and menu), a visitor sees the demo as their own business in a few taps, with
no login: pick a niche, type the business name, pick one of 3 ready-made palettes for that niche, optionally upload a
logo, then contact the owner. Not a Canva-like editor: no projects, no free canvas.

**Agreed so far:** niche → name → 3 palettes per niche → optional logo → contact. The logo stays on the visitor's
device (shown from a local file URL inside an `<img>`, never uploaded), size-limited.

**Contact:** by e-mail only for now. No WhatsApp link to the owner anywhere until the owner has a new number (owner is
changing numbers, 2026-12-11). The demo shop's own WhatsApp checkout is unaffected (it asks the visitor which contact).

**Pending owner answers:** order (shop first or booking first), shop niches in v1 (each niche is a new catalogue with
photos, not only colours; electronics also needs a specs-style product page), how much text can be edited, contact
form vs. mailto, name on the button (the portfolio uses "Aegon Strahlend").

### Shop niches: cost-benefit (Claude, 2026-12-11, owner's golden rule: every feature must bring sales)

| Option | Cost | Does it bring clients? | Verdict |
|---|---|---|---|
| Name + palette + logo + 3 text fields, any niche | low: one panel, no new catalogue | yes: every visitor sees *their* store, which is the trigger | build |
| Semi-jewellery (semijoias) catalogue | medium: ~16 products, photos, copy; same page model | likely: one of the most common small sellers on Instagram that want their own store | build as the 2nd niche |
| Cosmetics / natural products catalogue | medium, same as above | plausible, no evidence yet | wait for data |
| Electronics catalogue | high: specs pages, other filters, compatibility; stock photos show real brands | unlikely: small electronics sellers live on marketplaces and price; few hire a custom store | rejected |
| "Other: what do you sell?" in the niche picker | very low: keeps the clothing catalogue with the visitor's name, palette and logo; analytics logs the typed niche | yes: nobody is turned away, and the log says which niche to build next | build |

Rule: add a niche only when the analytics show visitors typing it under "Other" or choosing it and then clicking contact.

### Decisions (2026-12-11, owner: "você pode decidir", plus three requirements)

- Shop brand preview first, then booking reusing it: clothing + semi-jewellery + "Other" (logs the typed niche);
  name, niche palette (3 per niche), logo on the device, 3 text fields (store name, hero headline, one "about" line);
  short contact form e-mailed to the owner with the visitor's choices, copy to the visitor; button "Falar com Aegon"
  / "Talk to Aegon" / "Hablar con Aegon". Electronics rejected (cost-benefit above).
- Booking: lean owner's view (today's agenda + block a slot). The engine serves any professional who books clients,
  not only barber shops: the 4 niches are presets, and a **solo mode** (one professional, e.g. a nail artist working
  alone) skips the "choose a professional" step. Adding a niche = adding a preset (services, durations, prices,
  palette, photos), so new service niches are cheap and enter only on data, like shop niches.
- Every demo (shop, booking, menu): **EN/PT-BR/ES** with the language from the browser and a selector, like `/`
  (interface, brand panel, contact form and catalogue text; the HTML stays pt-BR for SEO). Light and dark themes
  following the device, with a toggle; each niche palette has a light and a dark variant, all text at WCAG AA in both
  (M10's contrast check extended to the demos). Reason (owner): many clients are Brazilian while the portfolio is in
  English, and a phone in dark mode should not get a white page.

**Implementation decisions (Claude, 2026-12-11, owner: "decide what is proven best"):**
- Theme and language keys are the portfolio's (`theme`, `lang`), so a choice made on `/` carries into the shop.
- Strings are embedded per page (only the keys it uses, all three languages) instead of one dictionary file: no extra request, no flash; a page waits at most 2.5 s hidden when it must be translated or renamed.
- Changing the language reloads the page, so texts built from device storage (bag, search, orders) come back in the new language too.
- The WhatsApp order text stays pt-BR (the store reads it); the confirmation e-mail goes in the visitor's language.
- Prices stay in BRL with Brazilian formatting in every language, and clothing sizes stay PP–GG: the store is Brazilian.

**Build order (shop brand preview):** light/dark tokens and niche palettes → EN/PT/ES for the shop → brand panel
(niche, name, palette, logo, 3 texts, saved on the device) → semi-jewellery catalogue (Pexels) → contact form to
the owner → check M19 with fixtures that must fail.

**Metric M19 (shop brand preview, desktop and Pixel 7):** from opening the panel, name + niche + palette applied in
≤ 3 taps and ≤ 1 s, kept after a reload and on every shop page; logo upload shown in the header with no network
request; "Other" niche logs the typed text in analytics; contact form sends 1 e-mail to the owner carrying niche,
palette and name, and shows an error when sending fails; every palette passes AA in light and dark; language and
theme follow the device on first visit. Fixtures: preview lost on another page, logo uploaded to a server, palette
below AA in dark, contact without the choices.


## Digital menu (`/menu/`) — built 2026-12-11/12

**Decided (owner, "1A", then the scope relayed on 2026-12-11 evening, which replaces the owner's view):** everything
is simulated on one device (localStorage, like the booking demo), simple to run but complete. Channels: counter,
table by QR code, delivery and pick-up. The niche (brand preview selector) sets the channels: with tables (burger
bar, pizzeria: QR codes, waiter, counter, tip jars) or without (açaí shop: counter, pick-up and delivery only, and
then no table, QR code, waiter or tip appears anywhere). Pages:
- `/menu/` — customer. Delivery and pick-up send the complete order to the business's WhatsApp with no number
  (items, options, notes, total, neighbourhood and fee, address, payment, change), pt-BR; while closed it is
  scheduled for the next opening, never "now". At a table (`?mesa=N`): the first name typed holds the table until a
  waiter or the counter frees it; table and name show on every screen; orders go to the kitchen panels, not to
  WhatsApp; anyone else scanning the same code sees the menu and "Mesa N ocupada por <nome>", with no way to order.
  Optional tip: the customer picks the waiter, the amount and a comment; no payment in the app; the tip goes on the
  table's bill, into that waiter's jar.
- `/menu/garcom/` — waiter, phone: pending orders by table with the time and waiting minutes, mark delivered, order
  for any table, free a table, tip jars. No prices.
- `/menu/balcao/` — counter, PC: every table (free/taken, who, since when), orders with time and author (customer or
  staff), bill with values and tips per waiter, counter, pick-up and delivery orders, new counter order, free a
  table, tip jars, link to the QR sheet.
- `/menu/balcao/qr/` — printable QR codes for tables 1–10 (SVG drawn at build time with npm `qrcode`), each with
  "Peça por aqui para agilizar seu atendimento".
- No owner's view (owner: "foi engano"). Staff only, all at the same level, all data open to all; "login" is picking
  your own name (no password). Tips go to each staff member's jar; everyone sees every jar; the logged-in one is
  highlighted.

**Built:** "Brasa Burger" (tables; waiters Rafa, Bia; counter Léo), "Forno da Vila" (tables; half-and-half charges
the dearer flavour; closed on Mondays), "Açaí do Morro" (no tables; 3 free toppings, paid extras); 13 Pexels photos.
Brand preview, palettes, language, theme and "Falar com Aegon" (e-mail only) reused from the booking demo (`mn_*`
keys); "Outro" shows the burger menu and logs `outro-…`. Sample tables, orders and tips tagged "exemplo" keep the
panels from looking empty. A table's holder is the tab that typed the name (sessionStorage token): one browser can
play every phone.

**Look (owner, 2026-12-12: no flat lifeless backgrounds):** a Pexels photo on every item (9 added: fries, onion rings,
cola, juice, grapes, veggie, bacon combo, two açaí cups; credits in `photoCredits`), a photo band on every category
under a soft gradient, and accent-coloured glows behind the hero and the staff panels, drawn by pseudo-elements so
every text keeps a solid background the contrast check can measure. WebP 600/300 px with `srcset`, lazy below the fold.

**Metric M21 (desktop and Pixel 7, browser clock fixed: Tuesday 20:00 open, 15:00 closed; prices recomputed from the
data by the check; each row has a fixture that must fail):**
| Row | Fixture |
|---|---|
| WhatsApp text has every item, option, note, fee and total | `option-dropped` |
| Required group refused; half-and-half = dearer flavour, needs two | `required-skipped`, `halves-summed` |
| Each neighbourhood's fee shown and totalled, pick-up free | `wrong-fee` |
| Closed → "Agendado para: hoje às 18:00", stored | `sent-now` |
| Table and name on menu, item, bag and sent screens | `table-lost` |
| Second phone at a taken table: holder shown, 0 ways to order | `lock-ignored` |
| Order reaches waiter and counter with table, name, time, author | `table-lost` |
| Waiter panel and composer: 0 prices | `waiter-prices` |
| Waiting time = minutes since the order (12 min) | `wait-wrong` |
| Tip +R$ 10 in the chosen waiter's jar and on the bill; own jar highlighted | `tip-wrong-staff` |
| "Delivered" kept after a reload | `delivered-lost` |
| Waiter frees the table: free on the counter, a new name takes it | `release-lost` |
| 10 QR codes decode (jsQR) to their own `?mesa=N`, with the message | `qr-wrong` |
| Niche without tables: 0 table, QR, waiter or tip elements on menu, counter, QR page | `tables-everywhere` |
| Each niche shows its items, palette and name; 0 keys without text; 0 page errors | — |
Also on the menu: M4 (mobile ≥ 90/95/95), M5–M10 and M19 (config `MENU_BRAND`); M5–M8 and M10 on the three staff pages.
- M19's panel-contrast rows now use the page's own palettes (they always used the shop's, so on `/booking/` they set
  palette names that do not exist there and measured the default palette only).
- Bugs the checks caught while building: two orders in the same millisecond got the same id (the "sent" screen showed
  the older one); the panel hook `[data-tables]` matched `<html data-tables>` and replaced the whole page; the
  delivery-only preset still said "mesas" in the login hint, the QR page and the counter lead.

**Live checks never pollute the sheet (owner, 2026-12-11):** when `check-site` runs against the published site
(`--base-url`), every page it opens gets `?src=teste-claude` before the analytics script reads the URL (Lighthouse
gets it in its URL), every collector request is recorded, and each page reports a `LIVE` row that fails when an event
left without that source. Self-test: the same run on a local fixture with the collector answered locally, tagged
(must pass) and untagged (must fail).

## Niche links (`?nicho=`) — 2026-12-17

Short Portuguese slugs, no accents, defined in `scripts/niche-param.mjs`; the owner's copy-ready reference is `docs/links.md`. A known slug wins over the visitor's saved
choice and becomes it; an unknown slug, or none, leaves the page as it is (default niche or the saved choice).

| Page | Slug | Opens |
|---|---|---|
| `/booking/` | `barbearia` | Navalha Barbearia |
| `/booking/` | `salao` | Studio Íris Beleza |
| `/booking/` | `unhas` | Ateliê Bia Nails |
| `/booking/` | `pet` | Patas & Bolhas Pet |
| `/booking/` | `cilios` | Lari Lash & Estética (lashes, brows, skin care) |
| `/menu/` | `hamburgueria` | burger bar |
| `/menu/` | `pizzaria` | pizzeria |
| `/menu/` | `acai` | açaí (pick-up and delivery only) |
| `/menu/` | `salgados` | Sabor de Casa (snacks, lunch boxes, cakes to order; pick-up and delivery only) |
| `/shop/` | `roupas` | Sal & Linho (linen clothing) |
| `/shop/` | `semijoias` | Lume Semijoias |

Example: `https://vtvdevcoder.github.io/booking/?nicho=cilios`.
