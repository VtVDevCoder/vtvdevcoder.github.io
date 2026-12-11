# Status

Phase: **build** — shop brand preview done on `develop` (release pending), then the booking demo, then the digital menu.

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

- 2026-12-10: demo shop `/shop/` ("Sal & Linho", fictional linen clothing brand, pt-BR, WhatsApp checkout) built on `feature/demo-shop` while the owner was away; decisions in `docs/design.md` (Demo shop) wait for the owner's review. 33 static pages from `shop/data/products.json` (`node scripts/build-shop.mjs`; CI fails if out of date). M14 9/9, M15 24/24 (desktop and Pixel 7); self-test: M14 and M15 fixtures fail as they must. M15 caught a real bug: the price range hid the dearest product on the first filter change. Lighthouse mobile 100/96/100 (`/shop/`), 100/95/100 (category), 100/96/100 (product); M5–M9 pass.
- 2026-12-10: analytics page depth (1 = landing page, +1 per page in the same tab): answers "browsed or left at once" without a visitor id; M9 checks 1, 2, 2 (reload), 1 (new tab), fixture `flat-depth` must fail. Sheet tabs `pages per visit` and `landing pages` (needs the new `Code.gs`).
- 2026-12-10: shop card added to `/` Selected work (EN/PT/ES); `/` M1 4.9/5.9 screens, M2 0.8, Lighthouse 100/100/100. Full site M1–M3, M5–M15: 205 PASS, 0 FAIL. Merged into `develop`.

- 2026-12-10: shop photos (owner: free online images, big hero photo, category photos): 16 product photos, full-bleed hero and 4 category photos from Pexels, WebP 300/600 px with `srcset`, credited on each product page and in "Nossa história"; product SVGs removed.

- 2026-12-10: release 2.4.0 live (PR #9): story video, demo shop with photos, M14–M15, analytics depth. One CI push run failed M3 on `/` desktop at 1534 ms (other runs 66–130 ms; same run mobile 66 ms): cold-start outlier, watch like the M6 flake.
- 2026-12-10: new 404 (big 404, man-and-cat loop, shop link); M8 checks the shop link on `/` and the 404 (negative control: link removed → FAIL).

- 2026-12-11: shop light/dark theme (`feature/shop-themes`): 9 niche palettes (3 per niche, light and dark, from `shop/data/palettes.json`) written into `shop.css` by the build; theme follows the system, toggle in the demo bar, saved under the portfolio's `theme` key and applied before paint. M10 now runs on `/shop/`, a category and a product: 0 texts below AA in every palette, light and dark (54 rows). Two bugs in the M10 contrast check itself, found by the shop: `color-mix()` backgrounds were read as black (computed as `color(srgb 0–1)`), and 1 px screen-reader-only text was judged. Lighthouse mobile 100/96/100, 100/95/100, 100/96/100; M5–M8, M14, M15, M18 pass.
- 2026-12-11: shop in PT-BR/EN/ES (`feature/shop-i18n`): every text has a key (`scripts/shop-text.mjs` for the interface and niche copy, `en`/`es` fields in `products.json` for the catalogue); each page embeds the strings it uses (product page 27.8 KB, 9.7 KB of it strings) and `shop.js` swaps them in; the HTML stays pt-BR for SEO. Language: saved choice shared with `/`, else the browser's, else English; the selector reloads the page. The WhatsApp order text stays pt-BR (the store reads it); the confirmation e-mail follows the visitor (ES added to `portfolio-email.js`). M10 now on all 15 shop pages: 0 missing translations, 0 untagged texts, AA in light, dark and toggled dark. Bugs found: WhatsApp button text at 3.53:1 in dark, swatch colour names measured during their load animation, skip link outside the page's strings. Lighthouse mobile 100/100/100 (`/shop/`), 100/99/100 (category), 100/100/100 (product); M5–M9, M14, M15, M18 pass; self-test OK (M10, M14, M15, M18).
- 2026-12-11: brand preview panel (`feature/shop-brand-panel`): a "Ver com a minha marca" button on every shop page opens a side sheet (bottom sheet on phones): niche (Roupas, Semijoias, Outro + typed text), shop name, the niche's 3 palettes, logo (≤ 1 MB, PNG/JPG/WebP/SVG, kept in IndexedDB, shown from a `blob:` URL), headline and one "about" line. Changes apply at once, are saved on the device and show on every page; "Outro" logs the typed niche as an analytics `niche` event (cleaned target, allowed fields only). New check M19: name + niche + palette on screen in 88–93 ms with 2 taps, panel text AA in all 9 palettes light and dark, logo shown with 0 network requests, 1 MB+ file refused, typed niche logged, kept on 7 pages (desktop and Pixel 7); fixtures `brand-not-kept`, `brand-logo-upload`, `brand-low-contrast` fail as they must. Also fixed: colour filter chips drawn as a pill inside a pill since the i18n change. Lighthouse mobile 100/100/100, 100/99/100, 100/100/100; M4–M10, M14, M15, M18 pass.
- 2026-12-11: semi-jewellery catalogue (`feature/shop-semijoias`): fictional "Lume Semijoias" (own logo, copy and story in PT/EN/ES), 16 products in earrings, necklaces, rings (sizes 14–20) and bracelets, 4 category photos, hero and about photo from Pexels (WebP 4:5 at 600/300/1200 px, credited on each product page and in "Nossa história"; photos with a brand mark or a religious inscription rejected). Shown when the brand preview niche is "Semijoias"; its 20 pages are indexable (sitemap 26 → 46); search lists only the visitor's niche; a tab remembers the niche of the last product or category seen. M14 caught two `<h1>` on the home (one per niche): the hidden niche's title is now an ARIA heading. 422/423 results then 423/423 after the fix; Lighthouse mobile 100/99/100 (`/shop/c/aneis/`) and 100/100/100 (`/shop/p/colar-perola-gota/`); self-test OK (M14, M15, M18, M19).
- 2026-12-11: "Falar com Aegon" contact in the brand panel (`feature/shop-brand-contact`): name, e-mail and message; the owner gets one e-mail with niche, palette, shop name, texts and message (reply-to the visitor, no bcc), the visitor a copy in their language; no WhatsApp link anywhere in the panel. `portfolio-email.js` takes optional `replyTo`/`bcc` and Spanish; it now loads on every shop page. M19 extended: 1 + 1 e-mails with the choices in the body, error shown when EmailJS answers 400, 0 WhatsApp links, 0 keys without text after the whole flow, AA once sent; fixture `brand-contact-no-choices` fails as it must. Bugs found on the way: panel strings used only by JavaScript (and the theme button's "light" label) were missing from every page, so EN/ES visitors saw raw keys; the niche logo did not follow a niche change; the green "sent" text was 4.10–4.22:1. The first version of the new "texts" row could not fail (it read the list after leaving the page): moved and proven with the bug put back. Shop + OutCortex: 0 failures (Lighthouse shop 99–100, OutCortex 82/97); self-test OK (M10, M15, M17, M18, M19).
- 2026-12-11: release 2.6.0 live (PR #12): shop themes, PT/EN/ES, brand preview, semi-jewellery, "Falar com Aegon" (checked on the live site: panel button on `/shop/`, jewellery pages 200).
- 2026-12-11: the store's mark follows the palette (owner: "a cor da logo mude seguindo o padrão do site"): both niche marks are inline SVG in `--accent`/`--on-accent`, so they change with the visitor's palette and the dark theme; an uploaded logo replaces them. M19 row "logo follows the palette" (mark colour = `--accent`, light and dark; fails with the old fixed-colour file, shown). Lighthouse shop 99–100; M4–M8, M10, M14, M15, M18, M19 pass; self-test OK.
- 2026-12-11: owner: the shop card on `/` is named "Loja online" / "Online store" / "Tienda online" instead of the brand (also in the 404). Menu plan gets the owner's table QR code idea (`docs/future-ideas.md`). M8, M10 pass on `/` and the 404.
- 2026-12-11: owner: "não pare, siga suas recomendações até o projeto acabar; só pergunte se for divisor de águas". Claude decides colours, copy and other routine choices.

- 2026-12-11: hotfix (`hotfix/analytics-source-prefix`): a known source alias also works as a prefix (`?src=ig-story` → `instagram-story`, `ig-dm` → `instagram-dm`), asked by the owner after a Story already used `ig-story`. M9 row "alias prefix"; fixture `no-prefix-alias` (the old code) must fail. M9 and its self-test pass.

## Next
0. Booking demo: decisions recorded (4 niches, solo mode, lean owner's view, WhatsApp + e-mail confirmation, reuse the shop's brand preview, EN/PT/ES, light/dark); draft design and metrics M20 in `docs/design.md`, then build.
0b. **Reminder: when the booking demo ships, the next step is the digital menu** (plan in `docs/future-ideas.md`). Remind the owner before starting anything else.
1. Owner: test `/story/` locally or after the release (list in the session summary): Play, scroll to start, pause by clicking, demo buttons, stop at Work, seek bar.
2. Owner's manual tests (below), then release develop → main by PR.
3. Owner, on a phone after the release: open `/shop/`, "Ver com a minha marca", pick Semijoias, type a name, pick Rosé, upload your real logo; browse 3 pages (name, colours, logo kept); "Falar com Aegon" with your own e-mail. Pass: the store changes at once, the logo shows, and two e-mails arrive (yours: the copy; VtV.Dev@tuta.io: niche, palette, name, message).


- 2026-12-10: story soundtrack v2 (`feature/story-music`): 3 layers mixed by chapter + 12 sound effects on story events, Web Audio. M16 12/12 on `/story/` (thunder −17 ms from the text on desktop, −16 ms on Pixel 7; sound stops 209–317 ms after the video); self-test M16: 4 fault fixtures fail as they must (`late-thunder` +334 ms).

- 2026-12-10: confirmation e-mails (`feature/portfolio-email`): shop orders and the OutCortex form share `assets/portfolio-email.js` and the owner's generic EmailJS template. M17 2/2 on `/outcortex/`, M15 e-mail row passes (desktop and Pixel 7); self-test: `email/no-footer`, `email/silent-error`, `shop/flow-no-email` fail as they must. Bugs caught by the checks: a variable clash that stopped the OutCortex form from sending, and "Sal &amp;amp; Linho" escaped twice in the shop e-mail.

- 2026-12-10: shop motion (`feature/shop-motion`): hover/press/zoom/add-to-bag/reveal. M18 9/9 on `/shop/` (add to bag answers in 21–26 ms; hold-to-zoom moves the page 0 px); self-test: 4 motion fixtures fail as they must, card hover rule removed by hand fails. Lighthouse mobile `/shop/` 100/96/100, product 100/96/100, category performance 92 with and without the motion (same check, same machine; was 100 before the category photos). Bugs caught by M18: on phones the filters folded after the reveal measured the page, leaving 2 cards hidden on screen; the first version of the check could not fail an instant zoom nor a stuck reveal (fixed: tap measured during the touch, reveal measured on the home page).

- 2026-12-10: release 2.4.1 live (PR #10, new 404) and 2.5.0 live (PR #11). M16–M18 pass against the live site; CI now runs M16–M18.

- 2026-12-11: shop brand preview handed off to the conversation "Portfolio · Shop brand preview" (built there from a standalone prompt with the AA-checked palettes); built and merged into `develop` in 5 feature branches (see the 2026-12-11 entries under Done).

## Waiting on the owner
- No WhatsApp link to the owner until the new number exists.
- EmailJS template: Content must be `{{{message}}}` (three braces) or the e-mail arrives as raw HTML; then place one real test order and one OutCortex message.
- Compare dark relief +0.18 (default) with +0.20 live (`?relevo=20`), then remove the TEMP switch in `index.html` and `404.html`.
- Apps Script: done by the owner on 2026-12-11 (new sheet, new URL, `ok` from the server).
- Instagram: permalink of the OutCortex Reel; Insights export 48 h after it (reach, saves, shares, profile visits, follows, link taps, DMs); "ok" on the carousel preview.
- Manual tests: one-notch Shift+wheel on strips in Firefox; live `/story/` after merge (Play, pause by wheel/tap/key, seek bar, résumé modal).

## Settings
- Quiet hours: off for this project (owner, 2026-12-10).
