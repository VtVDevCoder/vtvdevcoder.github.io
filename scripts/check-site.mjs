#!/usr/bin/env node
// Measures the site against the acceptance metrics M1–M21 in docs/design.md.
// Exits 1 when any check fails. `--self-test` runs every check against the
// fixtures in tests/fixtures/ and proves each one can both pass and fail.
//
// Usage:
//   node scripts/check-site.mjs                    # all checks, local copy of the repo
//   node scripts/check-site.mjs --only=M5,M6       # some checks
//   node scripts/check-site.mjs --pages=/,/onigloo/
//   node scripts/check-site.mjs --pages-match=^/shop/   # pages whose path matches
//   node scripts/check-site.mjs --base-url=https://vtvdevcoder.github.io
//   node scripts/check-site.mjs --lh-runs=1 --json=reports/check.json
//   node scripts/check-site.mjs --self-test
//   node scripts/check-site.mjs --self-test --only=M13   # only the fixtures of some checks

import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
import http from 'node:http';
import https from 'node:https';
import os from 'node:os';
import path from 'node:path';
import { measureRelief } from './palette.mjs';
import { NICHE_SLUGS } from './niche-param.mjs';

const require = createRequire(import.meta.url);
const { chromium, devices } = require('playwright');
const jsQR = require('jsqr');

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const LIGHTHOUSE_VERSION = '13.8.0';
const ALL_CHECKS = ['M1', 'M2', 'M3', 'M4', 'M5', 'M6', 'M7', 'M8', 'M9', 'M10', 'M11', 'M12', 'M13', 'M14', 'M15', 'M16', 'M17', 'M18', 'M19', 'M20', 'M21', 'M22', 'M23', 'M24'];
const ANALYTICS_KEYS = ['v', 'type', 'path', 'src', 'depth', 'seconds', 'target', 'visitor', 'person'];
const DOUBLE_LOAD_GAP_MS = 3100; // analytics.js drops a second load of the same page within 3 s

// M10 on the shop: every niche palette, light and dark.
const SHOP_PALETTES = Object.values(JSON.parse(fs.readFileSync(path.join(ROOT, 'shop', 'data', 'palettes.json'), 'utf8'))).flatMap(Object.keys);

// M8/M10: one résumé PDF per language. Written here, not read from
// scripts/resume-text.mjs, so a wrong file name, title or language in the
// source fails the check instead of moving it. The English path is already
// shared in links and e-mails and must never change.
const RESUME_FILES = { en: '/Aegon-Strahlend-Resume.pdf', pt: '/Aegon-Strahlend-Curriculo.pdf', es: '/Aegon-Strahlend-Curriculum-ES.pdf' };
const RESUME_META = { en: { title: 'Aegon Strahlend — Resume', lang: 'en' }, pt: { title: 'Aegon Strahlend — Currículo', lang: 'pt-BR' }, es: { title: 'Aegon Strahlend — Currículum', lang: 'es' } };
const SITE_ORIGIN = 'https://vtvdevcoder.github.io';

const VIEWPORTS = {
  desktop: { viewport: { width: 1366, height: 768 } },
  mobile: devices['Pixel 7'],
};

const LIMITS = {
  maxScreens: { desktop: 8, mobile: 12 }, // M1
  projectBeforeScreen: 2.0, // M2
  contactVisibleMs: 1500, // M3
  musicStopMs: 600, // M16: fade (250 ms) plus a frame or two
  cueSyncMs: 250, // M16: a sound effect lands within this of what it illustrates
  feedbackMs: 100, // M18: a click answers within this
  previewMs: 1000, // M19: niche, name and palette on screen within this from the open panel
  pinnedMinAreaRatio: 0.5, // M5: sticky elements covering less of the viewport are headers or sidebars
  pinnedMaxScreens: 0.25, // M5
  horizontalDriftPx: 24, // M6
  minTargetPx: 24, // M7: strip arrow size
  stripSnapPx: 4, // M7: an item counts as on its snap point within this distance
  resumeMinBytes: 10_000, // M8
  resumeMaxPages: 2, // M8: a recruiter reads two pages; a third holding two lines looks broken
  contrastNormal: 4.5, // M10: WCAG AA body text
  contrastLarge: 3, // M10: WCAG AA text ≥ 24 px, or ≥ 18.66 px bold
  playerMinPx: 44, // M13: play button size
  playerPositions: 11, // M13: scroll positions 0%, 10% … 100%
  idleMs: 3000, // M13: the page must still be paused after this long
  startSlackMs: 2000, // M13: Play moves the page within the first stage's clock + this
  pauseMs: 100, // M13: a scroll starts, or a click pauses, within this
  stillMs: 500, // M13: after a pause the page stays put this long
  scrollInputPx: 100, // M13: wheel or swipe size used inside the video
  scrollJumpPx: 30, // M13: how far that input may move the page itself
  playAdvancePx: 50, // M13: the video has moved at least this 1 s after the input
  demoMs: 45000, // M13: the video clicks every demo button within this
  seekTolerance: 0.05, // M13: clicking 50% of the bar lands at 50% ± this
  easeBinMs: 100, // M13: the video's speed is measured over windows this long
  easeStep: 0.35, // M13: the speed changes by at most this share of full speed from one window to the next
};

// M19: what the check types into the brand preview panel.
const BRAND_CHECK = { home: './', niche: 'semijoias', name: 'Ateliê Teste', palette: 'rose', other: 'Velas aromáticas',
  contact: { fill: { '#bc-name': 'Ana Teste', '#bc-email': 'ana@example.com', '#bc-msg': 'Quero uma loja assim' }, submit: '[data-bc-send]', done: '[data-bc-done]', error: '[data-bc-fail]', visitor: 'ana@example.com', message: 'Quero uma loja assim' } };

// M20: the booking the check makes (barber shop, Tuesday 15 Dec 2026 at 10:10 in the page).
const BOOKING_PALETTES = Object.values(JSON.parse(fs.readFileSync(path.join(ROOT, 'booking', 'data', 'palettes.json'), 'utf8'))).flatMap(Object.keys);
const BOOKING_CHECK = {
  home: './', admin: 'admin/', today: '2026-12-15', service: 'corte-barba', serviceName: 'Corte + barba', minutes: 60, price: '70,00',
  pro: 'rafa', proName: 'Rafa', brand: 'Navalha Barbearia', customer: 'Ana Teste', email: 'ana@example.com', blockAt: 960,
  niches: {
    barbearia: { palette: 'carvao', firstService: 'Corte', brand: 'Navalha Barbearia' }, salao: { palette: 'rosa', firstService: 'Corte e escova', brand: 'Studio Íris Beleza' },
    unhas: { palette: 'cereja', firstService: 'Manicure', brand: 'Ateliê Bia Nails' }, pet: { palette: 'grama', firstService: 'Banho (porte pequeno)', brand: 'Patas & Bolhas Pet' },
    cilios: { palette: 'ameixa', firstService: 'Extensão fio a fio', brand: 'Lari Lash & Estética' },
  },
  auditNiches: ['cilios'],
};
// M19 on the booking demo: the same brand preview as the shop.
const BOOKING_BRAND = { home: './', niche: 'salao', name: 'Ateliê Teste', palette: 'malva', other: 'Estúdio de tatuagem', pages: ['./', 'admin/'],
  contact: { fill: { '#bc-name': 'Ana Teste', '#bc-email': 'ana@example.com', '#bc-msg': 'Quero uma agenda assim' }, submit: '[data-bc-send]', done: '[data-bc-done]', error: '[data-bc-fail]', visitor: 'ana@example.com', message: 'Quero uma agenda assim' } };

// M21: the digital menu (the check itself is near the end).
const MENU_DATA = JSON.parse(fs.readFileSync(path.join(ROOT, 'menu', 'data', 'menus.json'), 'utf8'));
const MENU_PALETTES = Object.values(JSON.parse(fs.readFileSync(path.join(ROOT, 'menu', 'data', 'palettes.json'), 'utf8'))).flatMap(Object.keys);
const MENU_CHECK = { home: './', waiter: 'garcom/', counter: 'balcao/', qr: 'balcao/qr/', table: 7, tableCustomer: 'Ana Mesa', customer: 'Ana Teste', address: 'Rua Teste, 10', hood: 'trindade', note: 'sem cebola' };
const MENU_BRAND = { home: './', niche: 'pizza', name: 'Ateliê Teste', palette: 'manjericao', other: 'Marmitaria', pages: ['./', 'garcom/', 'balcao/', 'balcao/qr/'],
  contact: { fill: { '#bc-name': 'Ana Teste', '#bc-email': 'ana@example.com', '#bc-msg': 'Quero um cardápio assim' }, submit: '[data-bc-send]', done: '[data-bc-done]', error: '[data-bc-fail]', visitor: 'ana@example.com', message: 'Quero um cardápio assim' } };
const MENU_OPEN = '2026-12-15T20:00:00Z'; // with timezoneId UTC: Tuesday 20:00, every niche open
const MENU_CLOSED = '2026-12-15T15:00:00Z'; // Tuesday 15:00: the burger bar opens today at 18:00

const SITE_PAGES = [
  {
    path: '/',
    checks: ALL_CHECKS.filter((c) => !['M13', 'M14', 'M15', 'M16', 'M17', 'M18', 'M19', 'M20', 'M21', 'M22'].includes(c)),
    lighthouse: { performance: 90, accessibility: 95 },
    projectSelector: '#work',
    contact: { numberFile: 'assets/contact.js', minButtons: 2, scan: false }, // M23: the number scan runs once, on /negocios/
    mark: { min: 2 }, // M24: header and footer
    resume: { files: RESUME_FILES, download: '.dlCv' },
    resumeLink: '.dlCv', // M10: the button follows the page language
    mustLinkTo: ['onigloo/', 'outcortex/', 'story/', 'shop/', 'booking/', 'menu/', 'negocios/'],
    notFound: true,
    analyticsClick: { selector: 'a[href^="mailto:"]', target: 'email' },
    align: { edge: '.top', items: ['.beam', '.portrait'] },
    iconScan: '.',
  },
  {
    path: '/404.html',
    checks: ['M8', 'M10', 'M11', 'M24'],
    mark: { min: 1 },
    mustLinkTo: ['story/', 'onigloo/', 'outcortex/', 'shop/', 'booking/', 'menu/'],
  },
  {
    path: '/story/',
    checks: ['M4', 'M5', 'M6', 'M7', 'M8', 'M9', 'M13', 'M16', 'M24'],
    mark: { min: 0 }, // the browser icon only: the story has its own header
    lighthouse: { performance: 70, accessibility: 95 },
    resume: { files: RESUME_FILES, download: '.dlCv', byLang: '.dlCv' }, // no M10 here: M8 checks the button's language
    mustLinkTo: ['onigloo/', 'outcortex/'],
    analyticsClick: { selector: 'a[href^="mailto:"]', target: 'email' },
    player: { button: '#pp', seek: '#seek', startHoldMs: 7000, movingAt: '#journey', freeFrom: '#work', demoButtons: '#backend .req', clickTarget: '#backend .req', sideStrip: '#nav', sideStripAt: '#today' },
    music: { play: '#pp', sound: '#snd', file: /story-(calm|tension|drive|sfx)\./, clickTarget: '#backend .req', freeFrom: '#work', cue: { name: 'thunder', stage: '#glitch', shows: '.gwrap' } },
  },
  {
    path: '/onigloo/',
    checks: ['M4', 'M5', 'M6', 'M7', 'M8', 'M9'],
    lighthouse: { performance: 70, accessibility: 95 },
  },
  {
    path: '/onigloo/area.html?a=health',
    checks: ['M5', 'M6', 'M7', 'M8'],
  },
  {
    path: '/onigloo/login.html',
    checks: ['M8'],
    mustLinkTo: [],
    demoBanner: true,
  },
  {
    path: '/shop/',
    checks: ['M4', 'M5', 'M6', 'M7', 'M8', 'M9', 'M10', 'M14', 'M15', 'M18', 'M19', 'M22', 'M24'],
    lighthouse: { performance: 90, accessibility: 95, seo: 95 },
    palettes: SHOP_PALETTES,
    mark: { ownIcon: '/shop/assets/logo.svg' }, // M24: the demo keeps its own icon
    nicheLinks: { slugs: NICHE_SLUGS.shop, browse: ['about/', 'contact/'] },
    demoBanner: { selector: '.demo', pattern: 'demonstração|demo store|demostración' },
    seo: { origin: 'https://vtvdevcoder.github.io', sitemap: '/shop/sitemap.xml', productPath: '^/shop/p/', noindex: ['/shop/cart/', '/shop/checkout/', '/shop/order/', '/shop/login/', '/shop/account/', '/shop/favorites/', '/shop/search/'] },
    flow: { data: '/shop/data/products.json', login: 'login/', product: 'p/vestido-midi-mare/', cart: 'cart/', checkout: 'checkout/', account: 'account/', category: 'c/vestidos/', size: 'M', filterSizes: ['PP', 'M'] },
    motion: { home: './', category: 'c/vestidos/', product: 'p/vestido-midi-mare/', size: 'M', niches: ['roupas', 'semijoias'] },
    brand: { ...BRAND_CHECK, pages: ['./', 'c/camisas/', 'p/camisa-linho-classica/', 'cart/', 'about/', 'contact/', 'size-guide/'] },
  },
  {
    path: '/shop/c/vestidos/',
    checks: ['M4', 'M5', 'M6', 'M7', 'M8', 'M10'],
    lighthouse: { performance: 90, accessibility: 95, seo: 95 },
    palettes: SHOP_PALETTES,
  },
  {
    path: '/shop/p/vestido-midi-mare/',
    checks: ['M4', 'M5', 'M6', 'M7', 'M8', 'M10'],
    lighthouse: { performance: 90, accessibility: 95, seo: 95 },
    palettes: SHOP_PALETTES,
  },
  // The semi-jewellery catalogue: a category and a product.
  ...['/shop/c/aneis/', '/shop/p/colar-perola-gota/'].map((p) => ({ path: p, checks: ['M4', 'M5', 'M6', 'M7', 'M8', 'M10'], lighthouse: { performance: 90, accessibility: 95, seo: 95 }, palettes: SHOP_PALETTES })),
  // The rest of the shop: every text translated, both themes at AA.
  ...['search/', 'cart/', 'checkout/', 'order/', 'login/', 'account/', 'favorites/', 'about/', 'contact/', 'shipping-returns/', 'privacy/', 'size-guide/']
    .map((rel) => ({ path: `/shop/${rel}`, checks: ['M10'] })),
  {
    path: '/negocios/',
    checks: ['M4', 'M5', 'M6', 'M7', 'M8', 'M9', 'M10', 'M23', 'M24'],
    lighthouse: { performance: 90, accessibility: 95, seo: 95 },
    themeOnly: true,
    mark: { min: 2 },
    // retired: the provisional number (2026-12-17), written in parts so this file does not contain it
    contact: { layout: { hero: '.hero', title: '.hero h1', column: '.hero .wrap', block: '.hero .lead, .hero .facts', cards: '.demos .demo' }, numberFile: 'assets/contact.js', minButtons: 2, retired: [['55', '48', '988', '18', '0197'].join('')], firstScreens: { selectors: ['[data-price]', '[data-area]'], screens: 2 } },
  },
  {
    path: '/booking/',
    checks: ['M4', 'M5', 'M6', 'M7', 'M8', 'M9', 'M10', 'M19', 'M20', 'M22', 'M24'],
    lighthouse: { performance: 90, accessibility: 95, seo: 95 },
    demoBanner: { selector: '.demo', pattern: 'demonstração|demo booking|demostración' },
    mark: { ownIcon: '/booking/assets/logo.svg' }, // M24: the demo keeps its own icon
    nicheLinks: { slugs: NICHE_SLUGS.booking, browse: ['admin/', './'], paramsDoc: { doc: 'docs/links.md', skip: ['tests', 'scripts', 'docs', 'apps-script'] } },
    palettes: BOOKING_PALETTES,
    booking: BOOKING_CHECK,
    brand: BOOKING_BRAND,
  },
  {
    path: '/booking/admin/',
    checks: ['M5', 'M6', 'M7', 'M8', 'M10'],
    palettes: BOOKING_PALETTES,
  },
  {
    path: '/menu/',
    checks: ['M4', 'M5', 'M6', 'M7', 'M8', 'M9', 'M10', 'M19', 'M21', 'M22', 'M24'],
    lighthouse: { performance: 90, accessibility: 95, seo: 95 },
    demoBanner: { selector: '.demo', pattern: 'demonstração|demo menu|demostración' },
    mark: { ownIcon: '/menu/assets/logo.svg' }, // M24: the demo keeps its own icon
    nicheLinks: { slugs: NICHE_SLUGS.menu, browse: ['balcao/', './'] },
    palettes: MENU_PALETTES,
    menu: MENU_CHECK,
    brand: MENU_BRAND,
  },
  ...['/menu/garcom/', '/menu/balcao/', '/menu/balcao/qr/'].map((p) => ({ path: p, checks: ['M5', 'M6', 'M7', 'M8', 'M10'], palettes: MENU_PALETTES })),
  {
    path: '/outcortex/',
    checks: ['M4', 'M5', 'M6', 'M7', 'M8', 'M9', 'M17'],
    lighthouse: { performance: 70, accessibility: 95 },
    contactEmail: { fill: { '#f-name': 'Ana Teste', '#f-email': 'ana@example.com', '#f-phone': '2025550123', '#f-project': 'A website for my bakery' }, submit: '#form button', done: '#doneMsg', error: '#formErr', to: 'ana@example.com', mustInclude: ['A website for my bakery', 'nothing will be charged'] },
  },
];

function fixturePage(name, overrides = {}) {
  return {
    path: `/tests/fixtures/${name}/`,
    checks: ALL_CHECKS,
    lighthouse: { performance: 90, accessibility: 95, seo: 90 },
    projectSelector: '#work',
    resume: { files: RESUME_FILES, download: '#dl' },
    mustLinkTo: [],
    notFound: true,
    analyticsClick: { selector: 'a[href^="mailto:"]', target: 'email' },
    ...overrides,
  };
}

// Each negative fixture breaks exactly the check named; `good` must pass all
// but M10 and M11, which `prefs` covers (it loads the real site.css and i18n.js).
const SELF_TESTS = [
  { page: fixturePage('good'), only: ALL_CHECKS.filter((c) => !['M10', 'M11', 'M12', 'M13', 'M14', 'M15', 'M16', 'M17', 'M18', 'M19', 'M20', 'M21', 'M22', 'M23', 'M24'].includes(c)), expect: 'pass' },
  { page: fixturePage('prefs'), only: ['M10', 'M11'], expect: 'pass' },
  { page: fixturePage('prefs-untagged-text'), only: ['M10'], expect: 'fail' },
  { page: fixturePage('prefs-accent'), only: ['M11'], expect: 'fail' },
  // Résumé in the page's language: the button follows the language (M10), and
  // each PDF is the right one (M8). One fault each.
  { page: fixturePage('prefs-resume', { resumeLink: '#cv' }), only: ['M10'], expect: 'pass' },
  { page: fixturePage('prefs-resume-en', { resumeLink: '#cv' }), only: ['M10'], expect: 'fail' }, // link stays English on a Portuguese page
  { page: fixturePage('good', { resume: { byLang: '#dl' } }), only: ['M8'], expect: 'fail' }, // /story/ case: fixed English link
  { page: fixturePage('good', { resume: { files: { pt: RESUME_FILES.en } } }), only: ['M8'], expect: 'fail' }, // English PDF behind the Portuguese link
  { page: fixturePage('good', { resume: { files: { pt: '/tests/fixtures/resume/pt-english-text.pdf' } } }), only: ['M8'], expect: 'fail' }, // right title and tag, English text
  { page: fixturePage('good', { resume: { files: { pt: '/tests/fixtures/resume/pt-three-pages.pdf' } } }), only: ['M8'], expect: 'fail' },
  { page: fixturePage('align', { align: { edge: '.top', items: ['.beam', '.portrait'] } }), only: ['M12'], expect: 'pass' },
  { page: fixturePage('misaligned', { align: { edge: '.top', items: ['.beam', '.portrait'] } }), only: ['M12'], expect: 'fail' },
  { page: fixturePage('prefs-missing-key'), only: ['M10'], expect: 'fail' },
  { page: fixturePage('prefs-low-contrast'), only: ['M10'], expect: 'fail' },
  { page: fixturePage('tall'), only: ['M1'], expect: 'fail' },
  { page: fixturePage('late-project'), only: ['M2'], expect: 'fail' },
  { page: fixturePage('late-contact'), only: ['M3'], expect: 'fail' },
  { page: fixturePage('heavy'), only: ['M4'], expect: 'fail' },
  { page: fixturePage('pinned'), only: ['M5'], expect: 'fail' },
  { page: fixturePage('drift'), only: ['M6'], expect: 'fail' },
  { page: fixturePage('bad-strip'), only: ['M7'], expect: 'fail' },
  ...['strip-jump', 'strip-scrollbar', 'strip-key-jump'].map((name) => ({ page: fixturePage(name), only: ['M7'], expect: 'fail' })), // one-item steps, hidden scrollbar
  {
    page: fixturePage('broken', {
      resume: { file: '/tests/fixtures/broken/missing.pdf', download: '#dl' },
      mustLinkTo: ['onigloo/'],
      demoBanner: true,
    }),
    only: ['M8'],
    expect: 'fail',
  },
  // A page with no browser icon, and a folder where one page has none.
  { page: fixturePage('no-icon'), only: ['M8'], expect: 'fail' },
  { page: fixturePage('good', { iconScan: 'tests/fixtures/icon-scan' }), only: ['M8'], expect: 'fail' },
  // Served from a root without 404.html: only the custom-404 result can fail.
  { page: fixturePage('no-404', { path: '/', resume: null }), root: 'tests/fixtures/no-404', only: ['M8'], expect: 'fail' },
  ...[['good', 'pass'], ['hidden', 'fail'], ['autoplay', 'fail'], ['scroll-pauses', 'fail'], ['no-stop', 'fail'], ['no-demo', 'fail'], ['swipe-sideways', 'fail'], ['swipe-jumps', 'fail'], ['linear', 'fail']].map(([name, expect]) => ({
    page: fixturePage(`player/${name}`, { player: { button: '#pp', seek: '#seek', startHoldMs: 2000, movingAt: '#plain', freeFrom: '#work', demoButtons: '#backend .req', clickTarget: '#backend .req', sideStrip: '#strip' } }),
    only: ['M13'],
    expect,
  })),
  ...[['flow-good', 'pass'], ['flow-no-persist', 'fail'], ['flow-bad-total', 'fail'], ['flow-no-items', 'fail'], ['flow-bad-filter', 'fail'], ['flow-no-email', 'fail']].map(([name, expect]) => ({
    page: fixturePage(`shop/${name}`, { flow: { data: '/shop/data/products.json', login: 'login/', product: 'p/vestido-midi-mare/', cart: 'cart/', checkout: 'checkout/', account: 'account/', category: 'c/vestidos/', size: 'M', filterSizes: ['PP', 'M'] } }),
    only: ['M15'],
    expect,
  })),
  // Copies of the shop with one motion fault each (scripts/build-shop.mjs).
  ...[['flow-good', 'pass'], ['motion-no-hold', 'fail'], ['motion-instant-zoom', 'fail'], ['motion-stuck-reveal', 'fail'], ['motion-silent-add', 'fail'], ['motion-flat-hero', 'fail']].map(([name, expect]) => ({
    page: fixturePage(`shop/${name}`, { motion: { home: './', category: 'c/vestidos/', product: 'p/vestido-midi-mare/', size: 'M', niches: ['roupas'] } }),
    only: ['M18'],
    expect,
  })),
  // Copies of the shop with one brand-preview fault each (scripts/build-shop.mjs).
  ...[['flow-good', 'pass'], ['brand-not-kept', 'fail'], ['brand-logo-upload', 'fail'], ['brand-low-contrast', 'fail'], ['brand-contact-no-choices', 'fail']].map(([name, expect]) => ({
    page: fixturePage(`shop/${name}`, { brand: { ...BRAND_CHECK, pages: ['./', 'c/vestidos/', 'p/vestido-midi-mare/', 'cart/', 'account/'] } }),
    only: ['M19'],
    expect,
  })),
  // Copies of the booking demo with one fault each (scripts/build-booking.mjs).
  ...[['good', 'pass'], ['number-in-page', 'fail'], ['no-text', 'fail'], ['price-late', 'fail'], ['old-number', 'fail']].map(([name, expect]) => ({ page: fixturePage(`contact/${name}`, { contact: { scanRoot: `tests/fixtures/contact/${name}`, numberFile: 'assets/contact.js', minButtons: 1, retired: ['5548900009999'], firstScreens: { selectors: ['[data-price]', '[data-area]'], screens: 2 } } }), only: ['M23'], expect })),
  ...[['nome-sent', 'fail']].map(([name, expect]) => ({ page: fixturePage(`booking/${name}`, { nicheLinks: { slugs: NICHE_SLUGS.booking, browse: ['admin/', './'] } }), only: ['M22'], expect })),
  ...[['documented', 'pass'], ['undocumented', 'fail']].map(([name, expect]) => ({ page: fixturePage(`params/${name}`, { nicheLinks: { paramsDoc: { root: `tests/fixtures/params/${name}`, doc: 'links.md' } } }), only: ['M22'], expect })),
  { page: fixturePage('negocios/before', { contact: { scan: false, numberFile: 'assets/contact.js', minButtons: 2, layout: { hero: '.hero', title: '.hero h1', column: '.hero .wrap', block: '.hero .lead, .hero .facts', cards: '.demos .demo' } } }), only: ['M23'], expect: 'fail' }, // the page before the hero photo and layout fix
  ...[['good', 'pass', {}], ['old-icon', 'fail', {}], ['pale-arc', 'fail', {}], ['stolen-icon', 'fail', { ownIcon: '/shop/assets/logo.svg' }]].map(([name, expect, mark]) => ({ page: fixturePage(`mark/${name}`, { mark: { min: 1, ...mark } }), only: ['M24'], expect })),
  ...[['good', 'pass'], ['nicho-ignored', 'fail']].map(([name, expect]) => ({ page: fixturePage(`booking/${name}`, { nicheLinks: { slugs: NICHE_SLUGS.booking, browse: ['admin/', './'] } }), only: ['M22'], expect })),
  ...[['good', 'pass'], ['services-twice', 'fail'], ['flat-hero', 'fail'], ['double-booking', 'fail'], ['duration-ignored', 'fail'], ['past-slots', 'fail'], ['no-time', 'fail'], ['not-persisted', 'fail']].map(([name, expect]) => ({
    page: fixturePage(`booking/${name}`, { booking: BOOKING_CHECK }),
    only: ['M20'],
    expect,
  })),
  // Copies of the menu with one fault each (scripts/build-menu.mjs).
  ...[['good', 'pass'], ...['option-dropped', 'halves-summed', 'required-skipped', 'table-lost', 'sent-now', 'wrong-fee', 'delivered-lost', 'lock-ignored', 'waiter-prices', 'wait-wrong', 'tip-wrong-staff', 'release-lost', 'qr-wrong', 'tables-everywhere'].map((f) => [f, 'fail'])].map(([name, expect]) => ({
    page: fixturePage(`menu/${name}`, { menu: MENU_CHECK }),
    only: ['M21'],
    expect,
  })),
  // Minimal contact forms: one sends through assets/portfolio-email.js, the others drop the footer or the error.
  ...[['good', 'pass'], ['no-footer', 'fail'], ['silent-error', 'fail'], ['no-logo', 'fail']].map(([name, expect]) => ({
    page: fixturePage(`email/${name}`, { contactEmail: { fill: { '#f-name': 'Ana Teste', '#f-email': 'ana@example.com', '#f-project': 'A website for my bakery' }, submit: '#form button', done: '#doneMsg', error: '#formErr', to: 'ana@example.com', mustInclude: ['A website for my bakery', 'nothing will be charged'] } }),
    only: ['M17'],
    expect,
  })),
  // An English e-mail checked as Portuguese: the footer's English résumé link must fail it.
  { page: fixturePage('email/good', { contactEmail: { fill: { '#f-name': 'Ana Teste', '#f-email': 'ana@example.com', '#f-project': 'A website for my bakery' }, submit: '#form button', done: '#doneMsg', error: '#formErr', to: 'ana@example.com', mustInclude: ['A website for my bakery'], lang: 'pt' } }), only: ['M17'], expect: 'fail' },
  ...[['seo-good', 'pass'], ['seo-bad', 'fail']].map(([name, expect]) => ({
    page: fixturePage(`shop/${name}`, { seo: { origin: 'https://vtvdevcoder.github.io', sitemap: `/tests/fixtures/shop/${name}/sitemap.xml`, productPath: '/p/', noindex: [`/tests/fixtures/shop/${name}/cart/`] } }),
    only: ['M14'],
    expect,
  })),
  { page: fixturePage('no-seo', { lighthouse: { performance: 0, accessibility: 0, seo: 95 } }), only: ['M4'], expect: 'fail' },
  // Live runs tag every test visit src=teste-claude (collector answered locally here);
  // any source starting with "teste" is a test (teste-dono passes), anything else fails.
  { page: fixturePage('good'), only: ['M8'], live: 'tagged', judge: 'LIVE', expect: 'pass' },
  { page: fixturePage('good'), only: ['M8'], live: 'tagged', liveSrc: 'teste-dono', judge: 'LIVE', expect: 'pass' },
  { page: fixturePage('good'), only: ['M8'], live: 'tagged', liveSrc: 'whatsapp-condominio', judge: 'LIVE', expect: 'fail' },
  { page: fixturePage('good'), only: ['M8'], live: 'untagged', judge: 'LIVE', expect: 'fail' },
  { page: fixturePage('no-analytics'), only: ['M9'], expect: 'fail' },
  { page: fixturePage('leaky-analytics'), only: ['M9'], expect: 'fail' },
  { page: fixturePage('flat-depth'), only: ['M9'], expect: 'fail' },
  { page: fixturePage('no-prefix-alias'), only: ['M9'], expect: 'fail' },
  { page: fixturePage('unknown-src-other'), only: ['M9'], expect: 'fail' },
  // Copies of assets/analytics.js with one fault each (scripts/build-analytics-fixtures.mjs).
  { page: fixturePage('reload-counts'), only: ['M9'], expect: 'fail' },
  { page: fixturePage('visitor-per-page'), only: ['M9'], expect: 'fail' },
  { page: fixturePage('test-not-sticky'), only: ['M9'], expect: 'fail' },
  { page: fixturePage('person-not-kept'), only: ['M9'], expect: 'fail' },
  // Copies of the real /story/ page, one fault each (scripts/build-story-fixtures.mjs).
  ...[['good', 'pass'], ['preload', 'fail'], ['no-pause', 'fail'], ['ignores-off', 'fail'], ['late-thunder', 'fail']].map(([name, expect]) => ({
    page: fixturePage(`music/${name}`, { music: { play: '#pp', sound: '#snd', file: /story-(calm|tension|drive|sfx)\./, clickTarget: '#backend .req', freeFrom: '#work', cue: { name: 'thunder', stage: '#glitch', shows: '.gwrap' } } }),
    only: ['M16'],
    expect,
  })),
];

// ---------------------------------------------------------------- utilities

// Live runs (--base-url): the owner's sheet must never count a test visit as a real
// one. Every page a check opens gets ?src=teste-claude before the analytics script
// reads the URL, every collector request is recorded, and each page reports a
// "LIVE" row that fails when an event went out with a source that does not start
// with "teste" (the owner's own test links use teste-dono, teste-whatsapp...). The
// self-test replays this on a local fixture with the collector answered locally (no
// real event): tagged teste-claude or teste-dono must pass, untagged or tagged with
// a real-looking source must fail.
// Local runs (no --base-url) cannot resolve the collector's host (LOCAL_LAUNCH), so
// no check or fixture can put an event in the owner's sheet at all.
const LIVE_SRC = 'teste-claude';
const TEST_SRC = /^teste/;
const COLLECTOR = /script\.google\.com\/macros\/|collector\.example\//; // the real collector, and the fixtures' stand-in
const liveTagInit = (src) => `(() => { try { const u = new URL(location.href); if (!u.searchParams.has('src') && !u.searchParams.has('utm_source')) { u.searchParams.set('src', '${src}'); history.replaceState(history.state, '', u.pathname + u.search + u.hash); } } catch (e) {} })();`;
const withLiveSrc = (url) => { const u = new URL(url); if (!u.searchParams.has('src')) u.searchParams.set('src', LIVE_SRC); return u.href; };
function liveBrowser(browser, { tag, simulate, src = LIVE_SRC }, events) {
  return new Proxy(browser, {
    get(target, prop) {
      if (prop !== 'newContext') { const v = target[prop]; return typeof v === 'function' ? v.bind(target) : v; }
      return async (options) => {
        const context = await target.newContext(options);
        if (tag) await context.addInitScript(liveTagInit(src));
        if (simulate) {
          await context.addInitScript('window.__analyticsForce = true;');
          await context.route(COLLECTOR, (route) => route.fulfill({ status: 200, body: 'ok' }));
        }
        context.on('request', (r) => {
          if (!COLLECTOR.test(r.url()) || r.method() !== 'POST') return;
          try { events.push(JSON.parse(r.postData() ?? 'null')); } catch { events.push(null); }
        });
        return context;
      };
    },
  });
}
function liveRow(events) {
  const bad = events.filter((e) => !TEST_SRC.test(e?.src ?? ''));
  return { viewport: 'test visits tagged teste-…', pass: bad.length === 0, value: `${events.length - bad.length} of ${events.length} events with a src starting with "teste"`, limit: 'all', detail: bad.slice(0, 4).map((e) => JSON.stringify(e)) };
}
// Local runs: the browser cannot resolve the collector's host, so nothing reaches
// the owner's sheet even from a page forced to send (checks that need an answer
// route the collector themselves and still see every request). Done at the DNS
// level because any Playwright route makes Chromium fail to decode .ico icons.
const LOCAL_LAUNCH = { args: ['--host-resolver-rules=MAP script.google.com ~NOTFOUND'] };
// Self-test of that guard: a page forced to call the collector's host (a deployment
// id that does not exist, so nothing is written anywhere) must not get an answer
// from a guarded browser, and must get one from an unguarded browser (negative
// control). Behind a proxy that already refuses the host the control cannot run and
// says so; the guarded side is still checked.
async function guardSelfTest(baseUrl) {
  const attempt = async (options) => {
    const b = await chromium.launch(options);
    try {
      const page = await (await b.newContext()).newPage();
      await page.goto(`${baseUrl}/tests/fixtures/good/`, { waitUntil: 'load' });
      return await page.evaluate(() => fetch('https://script.google.com/macros/s/guard-self-test/exec', { mode: 'no-cors' }).then(() => 'answered', () => 'blocked'));
    } finally { await b.close(); }
  };
  const guarded = await attempt(LOCAL_LAUNCH);
  const unguarded = await attempt({});
  const ok = guarded === 'blocked';
  console.log(`${ok ? 'OK ' : 'BAD'}  GUARD local runs cannot reach the collector: ${guarded}`);
  console.log(unguarded === 'answered' ? 'OK   GUARD negative control: an unguarded browser reaches it' : 'SKIP GUARD negative control: the host is unreachable here even without the guard (proxy)');
  return { check: 'GUARD', fixture: 'collector host', expect: 'blocked', ok };
}

function parseArgs(argv) {
  const args = { only: ALL_CHECKS, pages: null, pagesMatch: null, baseUrl: null, lhRuns: 3, json: null, selfTest: false };
  for (const arg of argv) {
    const [key, ...rest] = arg.replace(/^--/, '').split('=');
    const value = rest.join('=');
    if (key === 'only') args.only = value.split(',').map((s) => s.trim().toUpperCase());
    else if (key === 'pages') args.pages = value.split(',');
    else if (key === 'pages-match') args.pagesMatch = new RegExp(value); // CI: one job per group of pages
    else if (key === 'base-url') args.baseUrl = value.replace(/\/$/, '');
    else if (key === 'lh-runs') args.lhRuns = Math.max(1, Number(value));
    else if (key === 'json') args.json = value;
    else if (key === 'self-test') args.selfTest = true;
    else throw new Error(`Unknown argument: ${arg}`);
  }
  return args;
}

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript',
  '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.pdf': 'application/pdf',
  '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.mp4': 'video/mp4', '.webm': 'video/webm',
};

function startStaticServer(root) {
  const server = http.createServer((req, res) => {
    const urlPath = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    let file = path.join(root, urlPath);
    if (!file.startsWith(root)) { res.writeHead(403).end(); return; }
    if (fs.existsSync(file) && fs.statSync(file).isDirectory()) {
      if (!urlPath.endsWith('/')) { res.writeHead(301, { Location: `${urlPath}/` }).end(); return; }
      file = path.join(file, 'index.html');
    }
    if (!fs.existsSync(file)) {
      // Like GitHub Pages: a root 404.html, served with status 404.
      const notFound = path.join(root, '404.html');
      if (fs.existsSync(notFound)) { res.writeHead(404, { 'Content-Type': MIME['.html'] }); fs.createReadStream(notFound).pipe(res); return; }
      res.writeHead(404).end('Not found');
      return;
    }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] ?? 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve({ server, baseUrl: `http://127.0.0.1:${server.address().port}` }));
  });
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const round = (n, d = 1) => Math.round(n * 10 ** d) / 10 ** d;
const median = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];

async function openPage(browser, url, viewportName) {
  const context = await browser.newContext({ ...VIEWPORTS[viewportName], acceptDownloads: true });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
  const response = await page.goto(url, { waitUntil: 'load' });
  await page.waitForTimeout(1500);
  await page.addStyleTag({ content: 'html,body{scroll-behavior:auto!important}' });
  return { context, page, errors, status: response?.status() ?? 0 };
}

// Short CSS path for reports, e.g. "section#game > div.stage".
const DESCRIBE_FN = `(el) => {
  const part = (e) => e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') +
    (typeof e.className === 'string' && e.className.trim() ? '.' + e.className.trim().split(/\\s+/).slice(0, 2).join('.') : '');
  const parts = [];
  for (let e = el; e && e !== document.body && parts.length < 3; e = e.parentElement) parts.unshift(part(e));
  return parts.join(' > ');
}`;

// ---------------------------------------------------------------- checks

async function checkPageHeight(ctx) { // M1
  const results = [];
  for (const vp of Object.keys(VIEWPORTS)) {
    const { context, page } = await openPage(ctx.browser, ctx.url, vp);
    const screens = await page.evaluate(() => document.documentElement.scrollHeight / innerHeight);
    await context.close();
    const limit = LIMITS.maxScreens[vp];
    results.push({ viewport: vp, pass: screens <= limit, value: `${round(screens)} screens`, limit: `≤ ${limit}` });
  }
  return results;
}

async function checkFirstProject(ctx) { // M2
  const results = [];
  for (const vp of Object.keys(VIEWPORTS)) {
    const { context, page } = await openPage(ctx.browser, ctx.url, vp);
    const screen = await page.evaluate((sel) => {
      const el = document.querySelector(sel);
      return el ? (el.getBoundingClientRect().top + scrollY) / innerHeight : null;
    }, ctx.config.projectSelector);
    await context.close();
    const limit = LIMITS.projectBeforeScreen;
    results.push(screen === null
      ? { viewport: vp, pass: false, value: `${ctx.config.projectSelector} not found`, limit: `< ${limit}` }
      : { viewport: vp, pass: screen < limit, value: `starts at screen ${round(screen)}`, limit: `< ${limit}` });
  }
  return results;
}

// A link counts as visible when it is in the first viewport, rendered, mostly
// opaque and not covered by another element at its centre.
const CONTACT_PROBE = `() => {
  const visible = (el) => {
    if (!el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return false;
    const r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1 || r.bottom <= 0 || r.right <= 0 || r.top >= innerHeight || r.left >= innerWidth) return false;
    let opacity = 1;
    for (let e = el; e; e = e.parentElement) opacity *= Number(getComputedStyle(e).opacity);
    if (opacity < 0.5) return false;
    const x = Math.min(Math.max(r.left + r.width / 2, 0), innerWidth - 1);
    const y = Math.min(Math.max(r.top + r.height / 2, 0), innerHeight - 1);
    const hit = document.elementFromPoint(x, y);
    return !!hit && (hit === el || el.contains(hit));
  };
  const links = [...document.querySelectorAll('a[href]')];
  const email = links.filter((a) => /^mailto:[^?]*@/.test(a.getAttribute('href'))).some(visible);
  const other = links.filter((a) => /linkedin\\.com\\/in\\/|instagram\\.com\\/[\\w.]+|wa\\.me\\/\\d|api\\.whatsapp\\.com\\/send\\?phone=/.test(a.href)).some(visible);
  return { t: performance.now(), email, other };
}`;

async function checkContactVisible(ctx) { // M3
  const results = [];
  const limit = LIMITS.contactVisibleMs;
  for (const vp of Object.keys(VIEWPORTS)) {
    const context = await ctx.browser.newContext(VIEWPORTS[vp]);
    const page = await context.newPage();
    await page.goto(ctx.url, { waitUntil: 'commit' });
    let found = null;
    let last = { email: false, other: false };
    const started = Date.now();
    while (Date.now() - started < limit + 3000) {
      try {
        const r = await page.evaluate(`(${CONTACT_PROBE})()`);
        last = r;
        if (r.email && r.other) { found = r.t; break; }
      } catch { /* document not ready yet */ }
      await sleep(50);
    }
    await context.close();
    results.push(found === null
      ? { viewport: vp, pass: false, value: `not visible in first viewport (email: ${last.email}, second channel: ${last.other})`, limit: `≤ ${limit} ms` }
      : { viewport: vp, pass: found <= limit, value: `visible at ${Math.round(found)} ms`, limit: `≤ ${limit} ms` });
  }
  return results;
}

function runLighthouseOnce(url) {
  const out = path.join(os.tmpdir(), `lh-${process.pid}-${Date.now()}.json`);
  const local = path.join(ROOT, 'node_modules', '.bin', 'lighthouse');
  const [cmd, pre] = fs.existsSync(local) ? [local, []] : ['npx', ['-y', `lighthouse@${LIGHTHOUSE_VERSION}`]];
  const args = [...pre, url, '--quiet', '--only-categories=performance,accessibility,seo', '--form-factor=mobile',
    '--chrome-flags=--headless=new --no-sandbox', '--output=json', `--output-path=${out}`];
  // robots.txt keeps /tests/ out of search engines, so fixtures would always lose
  // the "page is crawlable" audit; every other SEO audit still applies to them.
  if (new URL(url).pathname.startsWith('/tests/')) args.push('--skip-audits=is-crawlable');
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, { env: { ...process.env, CHROME_PATH: chromium.executablePath() }, stdio: ['ignore', 'ignore', 'pipe'] });
    let stderr = '';
    child.stderr.on('data', (d) => { stderr += d; });
    child.on('close', (code) => {
      if (code !== 0 || !fs.existsSync(out)) { reject(new Error(`lighthouse exited ${code}: ${stderr.slice(-300)}`)); return; }
      const report = JSON.parse(fs.readFileSync(out, 'utf8'));
      fs.rmSync(out);
      resolve({
        performance: Math.round(report.categories.performance.score * 100),
        accessibility: Math.round(report.categories.accessibility.score * 100),
        seo: Math.round(report.categories.seo.score * 100),
      });
    });
  });
}

async function checkLighthouse(ctx) { // M4
  const runs = [];
  const url = ctx.args.live ? withLiveSrc(ctx.url) : ctx.url; // Lighthouse's own Chrome: tag its visit in the URL
  for (let i = 0; i < ctx.args.lhRuns; i += 1) runs.push(await runLighthouseOnce(url));
  return ['performance', 'accessibility', 'seo'].filter((c) => ctx.config.lighthouse[c] !== undefined).map((category) => {
    const score = median(runs.map((r) => r[category]));
    const limit = ctx.config.lighthouse[category];
    return { viewport: `mobile ${category}`, pass: score >= limit, value: `${score} (runs: ${runs.map((r) => r[category]).join(', ')})`, limit: `≥ ${limit}` };
  });
}

async function checkPinned(ctx) { // M5
  const results = [];
  for (const vp of Object.keys(VIEWPORTS)) {
    const { context, page } = await openPage(ctx.browser, ctx.url, vp);
    const pinned = await page.evaluate(({ minRatio, maxScreens, describe }) => {
      const describeEl = eval(describe);
      const out = [];
      for (const el of document.querySelectorAll('body *')) {
        if (getComputedStyle(el).position !== 'sticky') continue;
        const { width, height } = el.getBoundingClientRect();
        const area = (Math.min(width, innerWidth) * Math.min(height, innerHeight)) / (innerWidth * innerHeight);
        if (area < minRatio || !el.parentElement) continue;
        const travel = (el.parentElement.getBoundingClientRect().height - height) / innerHeight;
        if (travel > maxScreens) out.push(`${describeEl(el)} pinned for ${Math.round(travel * 10) / 10} screens`);
      }
      return out;
    }, { minRatio: LIMITS.pinnedMinAreaRatio, maxScreens: LIMITS.pinnedMaxScreens, describe: DESCRIBE_FN });
    await context.close();
    results.push({ viewport: vp, pass: pinned.length === 0, value: `${pinned.length} pinned`, limit: '0', detail: pinned });
  }
  return results;
}

// Scrolls the page down in small steps with CSS animations frozen. After each
// step it waits until the layout stops moving; elements that keep moving with
// no scroll at all are time-driven (marquees) and are ignored. Whatever moved
// sideways between two settled states moved because of the vertical scroll.
async function checkHorizontalDrift(ctx) { // M6
  const results = [];
  for (const vp of Object.keys(VIEWPORTS)) {
    const { context, page } = await openPage(ctx.browser, ctx.url, vp);
    await page.addStyleTag({ content: '*,*::before,*::after{animation-play-state:paused!important;transition:none!important}' });
    await page.evaluate(() => {
      document.getAnimations().forEach((a) => a.pause());
      // A section nav that scrolls itself to keep the current link centred is a
      // position indicator, not content moved by the scroll: <nav data-follows-section>.
      window.__els = [...document.querySelectorAll('body *')].filter((e) => !e.closest('nav[data-follows-section]'));
      window.__snap = () => window.__els.map((e) => {
        const r = e.getBoundingClientRect();
        return r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < innerHeight ? [Math.round(r.left * 10) / 10, Math.round(r.right * 10) / 10] : null;
      });
      window.__frames = (n) => new Promise((res) => { const f = () => (n-- <= 0 ? res() : requestAnimationFrame(f)); f(); });
    });
    const snap = () => page.evaluate(() => window.__snap());
    const timeDriven = new Set();
    const changed = (a, b) => a.reduce((acc, v, i) => {
      if (v !== null && b[i] !== null && (v[0] !== b[i][0] || v[1] !== b[i][1]) && !timeDriven.has(i)) acc.push(i);
      return acc;
    }, []);

    const settle = async () => {
      let prev = await snap();
      for (let i = 0; i < 12; i += 1) {
        await page.evaluate(() => window.__frames(3));
        const next = await snap();
        if (changed(prev, next).length === 0) {
          // Slow time-driven motion (e.g. a gentle sway) looks settled frame to
          // frame; a second look a moment later exposes it.
          await sleep(250);
          const later = await snap();
          changed(next, later).forEach((k) => timeDriven.add(k));
          return later;
        }
        prev = next;
      }
      // Give slow easing time to finish; whatever still moves with the page at
      // rest is time-driven (marquees), not scroll-driven.
      await sleep(1000);
      const a = await snap();
      await sleep(300);
      const b = await snap();
      changed(a, b).forEach((i) => timeDriven.add(i));
      return b;
    };

    const { height, vh } = await page.evaluate(() => ({ height: document.documentElement.scrollHeight, vh: innerHeight }));
    await page.evaluate(() => window.scrollTo(0, 0));
    let before = await settle();
    const drift = new Map();
    for (let y = vh * 0.25; y <= height - vh + vh * 0.25; y += vh * 0.25) {
      await page.evaluate((top) => window.scrollTo(0, top), Math.min(y, height - vh));
      const after = await settle();
      before.forEach((v, i) => {
        if (v === null || after[i] === null || timeDriven.has(i)) return;
        // Sideways motion = both edges shift the same way. Rotation, scaling and
        // bars growing from one edge move the edges apart or only one of them.
        const dl = after[i][0] - v[0];
        const dr = after[i][1] - v[1];
        const dx = Math.sign(dl) === Math.sign(dr) ? Math.min(Math.abs(dl), Math.abs(dr)) : 0;
        if (dx > 0.5) drift.set(i, (drift.get(i) ?? 0) + dx);
      });
      before = after;
    }
    const offenders = [...drift.entries()].filter(([i, dx]) => dx > LIMITS.horizontalDriftPx && !timeDriven.has(i));
    const detail = await page.evaluate(({ ids, describe }) => {
      const describeEl = eval(describe);
      const set = new Set(ids.map(([i]) => window.__els[i]));
      // Report only the outermost moving elements; their children move with them.
      return ids.filter(([i]) => { for (let p = window.__els[i].parentElement; p; p = p.parentElement) if (set.has(p)) return false; return true; })
        .sort((a, b) => b[1] - a[1]).slice(0, 8).map(([i, dx]) => `${describeEl(window.__els[i])} moved ${Math.round(dx)} px sideways`);
    }, { ids: offenders, describe: DESCRIBE_FN });
    await context.close();
    results.push({ viewport: vp, pass: offenders.length === 0, value: `${detail.length} scroll-driven sideways movers`, limit: `0 over ${LIMITS.horizontalDriftPx} px`, detail });
  }
  return results;
}

// A strip is any element that scrolls sideways natively and holds 3+ items.
// Contract: tabindex="0" (or focusable), scroll-snap on x, and two visible
// buttons with aria-controls="<strip id>" and data-strip="prev" / "next".
// Snap positions of a strip's items, from each item's scroll-snap-align (start,
// center, end), clamped to the scroll range. Used by M7 to judge one-item steps.
function snapTargets(el) {
  const cs = getComputedStyle(el), padL = parseFloat(cs.scrollPaddingLeft) || 0, padR = parseFloat(cs.scrollPaddingRight) || 0;
  const port = el.clientWidth - padL - padR, max = el.scrollWidth - el.clientWidth;
  const box = el.getBoundingClientRect(), out = new Set();
  for (const item of el.children) {
    const align = getComputedStyle(item).scrollSnapAlign.trim().split(/\s+/).pop();
    if (!align || align === 'none') continue;
    const prevT = item.style.transform; item.style.transform = 'none';
    const r = item.getBoundingClientRect(); item.style.transform = prevT;
    const left = r.left - box.left - el.clientLeft + el.scrollLeft;
    let t = left - padL;
    if (align === 'center') t = left + r.width / 2 - padL - port / 2;
    else if (align === 'end') t = left + r.width - padL - port;
    out.add(Math.round(Math.min(max, Math.max(0, t))));
  }
  return [...out].sort((a, b) => a - b);
}

async function checkStrips(ctx) { // M7
  // Headless Chromium hides scrollbars by default; M7 needs them drawn to see one.
  const raw = await chromium.launch({ ignoreDefaultArgs: ['--hide-scrollbars'], ...(ctx.args?.live ? {} : LOCAL_LAUNCH) });
  const browser = ctx.args?.live ? liveBrowser(raw, { tag: true }, ctx.args.liveEvents) : raw;
  try {
    return await checkStripsIn(browser, ctx);
  } finally {
    await raw.close();
  }
}

async function checkStripsIn(browser, ctx) {
  const { context, page } = await openPage(browser, ctx.url, 'desktop');
  const count = await page.evaluate(() => {
    const strips = [...document.querySelectorAll('body *')].filter((el) => {
      const cs = getComputedStyle(el);
      return /auto|scroll/.test(cs.overflowX) && el.scrollWidth > el.clientWidth + 4 && el.children.length >= 3 && el.clientHeight > 40;
    });
    strips.forEach((el, i) => el.setAttribute('data-check-strip', String(i)));
    return strips.length;
  });
  const results = [];
  for (let i = 0; i < count; i += 1) {
    const strip = page.locator(`[data-check-strip="${i}"]`);
    await strip.scrollIntoViewIfNeeded();
    const problems = [];
    const info = await strip.evaluate((el, minPx) => {
      const vis = (b) => {
        if (!b || !b.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return false;
        const r = b.getBoundingClientRect();
        return r.width >= minPx && r.height >= minPx;
      };
      const ctl = (dir) => (el.id ? document.querySelector(`[aria-controls="${el.id}"][data-strip="${dir}"]`) : null);
      return {
        name: el.id || el.className,
        snap: /x|inline|both/.test(getComputedStyle(el).scrollSnapType),
        focusable: el.tabIndex >= 0,
        prev: vis(ctl('prev')),
        next: vis(ctl('next')),
        bar: el.offsetHeight - el.clientHeight - el.clientTop * 2,
      };
    }, LIMITS.minTargetPx);
    if (!info.snap) problems.push('no scroll-snap on x');
    if (!info.prev || !info.next) problems.push('missing visible prev/next buttons');
    const scrollLeft = () => strip.evaluate((el) => el.scrollLeft);
    const settle = async () => { // wait until a smooth scroll stops
      let last = await scrollLeft();
      for (let k = 0; k < 30; k += 1) {
        await sleep(100);
        const now = await scrollLeft();
        if (Math.abs(now - last) < 0.5 && k >= 3) return now;
        last = now;
      }
      return last;
    };
    const reset = async () => { await strip.evaluate((el) => { el.style.scrollBehavior = 'auto'; el.scrollLeft = 0; el.style.scrollBehavior = ''; }); await sleep(150); };
    const targets = await strip.evaluate(snapTargets);
    const at = (left) => targets.findIndex((t) => Math.abs(t - left) <= LIMITS.stripSnapPx);
    const steps = [];

    if (info.next) {
      await reset();
      const next = page.locator(`[aria-controls="${info.name}"][data-strip="next"]`);
      let index = 0;
      for (let k = 1; k < targets.length; k += 1) {
        if (await next.isDisabled()) { steps.push(`next disabled at item ${index + 1} of ${targets.length}`); break; }
        await next.click();
        const left = await settle();
        const got = at(left);
        if (got !== k) { steps.push(`click ${k}: ${got < 0 ? `off snap (${Math.round(left)} px)` : `item ${got + 1}`}, expected item ${k + 1}`); break; }
        index = got;
      }
      if (await scrollLeft() <= 0) problems.push('next button does not scroll');
      else if (info.prev) {
        const before = at(await scrollLeft());
        await page.locator(`[aria-controls="${info.name}"][data-strip="prev"]`).click();
        const got = at(await settle());
        if (got !== before - 1) steps.push(`prev: item ${got < 0 ? '?' : got + 1}, expected item ${before}`);
      }
    }
    if (!info.focusable) problems.push('not keyboard focusable');
    else {
      await reset();
      await strip.focus();
      await page.keyboard.press('ArrowRight');
      const left = await settle();
      if (left <= 0) problems.push('ArrowRight does not scroll');
      else if (at(left) !== 1) steps.push(`ArrowRight: ${at(left) < 0 ? `off snap (${Math.round(left)} px)` : `item ${at(left) + 1}`}, expected item 2`);
    }
    await reset();
    const box = await strip.boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.keyboard.down('Shift');
    // A short flick (a few wheel notches). Single-notch behaviour with snapping
    // depends on the browser's wheel heuristics: it is in the owner's manual tests.
    await page.mouse.wheel(0, 400);
    await page.keyboard.up('Shift');
    await sleep(500);
    if (await scrollLeft() <= 0) problems.push('Shift + wheel does not scroll');

    const where = `desktop strip "${info.name}"`;
    results.push({ viewport: where, pass: problems.length === 0, value: problems.length ? problems.join('; ') : 'ok', limit: 'snap, arrows, keyboard, Shift+wheel' });
    results.push({ viewport: `${where}: one item per step`, pass: steps.length === 0, value: steps.length ? steps.join('; ') : `${targets.length} items, each ›, ‹ and → moved 1`, limit: `next item on its snap point (±${LIMITS.stripSnapPx} px)` });
    results.push({ viewport: `${where}: scrollbar`, pass: info.bar === 0, value: `${info.bar} px`, limit: '0 px (hidden)' });
  }
  await context.close();
  if (results.length === 0) results.push({ viewport: 'desktop', pass: true, value: 'no horizontal strips', limit: 'contract per strip' });
  return results;
}

// Reads what M8 needs from a résumé PDF written by jsPDF (uncompressed):
// title and language from the document dictionaries, the page count, and the
// text drawn on the pages (WinAnsi strings in Tj operators).
function pdfString(raw) {
  const bytes = [];
  for (let i = 0; i < raw.length; i++) {
    let c = raw.charCodeAt(i);
    if (c === 92) { // backslash escape
      const n = raw[++i];
      if (/[0-7]/.test(n)) { let o = n; while (o.length < 3 && /[0-7]/.test(raw[i + 1])) o += raw[++i]; c = parseInt(o, 8); }
      else c = { n: 10, r: 13, t: 9, b: 8, f: 12 }[n] ?? n.charCodeAt(0);
    }
    bytes.push(c & 255);
  }
  const buf = Buffer.from(bytes);
  return buf[0] === 0xfe && buf[1] === 0xff ? new TextDecoder('utf-16be').decode(buf.subarray(2)) : new TextDecoder('windows-1252').decode(buf);
}
const PDF_STR = String.raw`\(((?:\\.|[^\\)])*)\)`;
function readPdf(buf) {
  const src = buf.toString('latin1');
  const one = (key) => { const m = src.match(new RegExp(`/${key} ${PDF_STR}`)); return m ? pdfString(m[1]) : null; };
  const text = [...src.matchAll(new RegExp(`${PDF_STR} Tj`, 'g'))].map((m) => pdfString(m[1])).join('\n');
  return { title: one('Title'), lang: one('Lang'), pages: (src.match(/\/Type \/Page\b(?!s)/g) ?? []).length, text };
}
// Which language a text is in, by its small function words (names and
// technologies are the same in every language and do not count).
const FUNCTION_WORDS = {
  en: ['the', 'and', 'of', 'to', 'with', 'in', 'for', 'is', 'under'],
  pt: ['e', 'em', 'com', 'dos', 'das', 'do', 'da', 'no', 'na', 'ao', 'uma', 'os', 'as'],
  es: ['y', 'en', 'con', 'los', 'las', 'del', 'el', 'al', 'una', 'un', 'la'],
};
function textLanguage(text) {
  const words = text.toLowerCase().match(/\p{L}+/gu) ?? [];
  const score = Object.fromEntries(Object.entries(FUNCTION_WORDS).map(([l, list]) => [l, words.filter((w) => list.includes(w)).length]));
  const [best] = Object.entries(score).sort((a, b) => b[1] - a[1]);
  return { lang: best[1] ? best[0] : '?', score };
}
function resumeVerdict(body, lang) {
  const want = RESUME_META[lang];
  const limit = `PDF ≥ ${LIMITS.resumeMinBytes} bytes, ≤ ${LIMITS.resumeMaxPages} pages, title "${want.title}", language ${want.lang}, text in ${lang}`;
  if (body.length < LIMITS.resumeMinBytes || body.subarray(0, 4).toString() !== '%PDF') return { pass: false, value: `${body.length} bytes, not a PDF of that size`, limit };
  const pdf = readPdf(body);
  const words = textLanguage(pdf.text);
  const pass = pdf.title === want.title && pdf.lang === want.lang && words.lang === lang && pdf.pages >= 1 && pdf.pages <= LIMITS.resumeMaxPages;
  return { pass, value: `${body.length} bytes, ${pdf.pages} pages, title "${pdf.title}", language ${pdf.lang}, text reads as ${words.lang} (${Object.entries(words.score).map(([l, n]) => `${l} ${n}`).join(', ')})`, limit };
}
// The résumé link a visitor gets for each browser language (pt, es, en; other
// languages get English). Shared by M8 (/story/, no i18n.js) and M10 (/).
async function resumeLinkRows(ctx, selector) {
  const rows = [];
  for (const [locale, lang] of [['en-US', 'en'], ['pt-BR', 'pt'], ['es-AR', 'es'], ['fr-FR', 'en']]) {
    const context = await ctx.browser.newContext({ ...VIEWPORTS.desktop, locale });
    const page = await context.newPage();
    await page.goto(ctx.url, { waitUntil: 'load' });
    const href = await page.locator(selector).first().evaluate((a) => new URL(a.href).pathname).catch(() => null);
    rows.push({ viewport: `resume link, browser ${locale}`, pass: href === RESUME_FILES[lang], value: href ?? `no ${selector}`, limit: RESUME_FILES[lang] });
    await context.close();
  }
  return rows;
}

// M22: a link with ?nicho=<slug> opens the demo in that niche, wins over the
// visitor's saved choice, and the niche stays while browsing 2 more pages; an
// unknown slug, or none, leaves the page as it opens without one.
async function checkNicheLinks(ctx) {
  const cfg = ctx.config.nicheLinks;
  if (!cfg) return [{ viewport: 'desktop', pass: false, value: 'no nicheLinks config', limit: 'config' }];
  const rows = [];
  const row = (name, pass, value, limit) => rows.push({ viewport: name, pass, value, limit });
  if (cfg.paramsDoc) {
    const missing = undocumentedParams(cfg.paramsDoc);
    row('parameters documented', missing.length === 0, missing.length ? `missing from ${cfg.paramsDoc.doc}: ${missing.join(', ')}` : `every parameter the code reads is in ${cfg.paramsDoc.doc}`, 'all');
  }
  if (!cfg.slugs) return rows;
  const withParam = (slug) => { const u = new URL(ctx.url); if (slug != null) u.searchParams.set('nicho', slug); return u.href; };
  const nicheOf = (page) => page.evaluate(() => document.documentElement.dataset.niche);
  const open = async () => { const context = await ctx.browser.newContext(VIEWPORTS.desktop); return { context, page: await context.newPage() }; };
  const visit = async (page, url) => { await page.goto(url, { waitUntil: 'load' }); await page.waitForTimeout(300); return nicheOf(page); };

  let fallback;
  {
    const { context, page } = await open();
    fallback = await visit(page, withParam(null));
    row('no parameter', !!fallback, `opens in "${fallback}"`, 'the page default');
    await context.close();
  }
  const slugs = Object.entries(cfg.slugs);
  for (const [slug, niche] of slugs) {
    const { context, page } = await open();
    const other = slugs.find(([, n]) => n !== niche);
    if (other) await visit(page, withParam(other[0])); // a saved choice the link must override
    const seen = [await visit(page, withParam(slug))];
    for (const rel of cfg.browse) seen.push(await visit(page, new URL(rel, ctx.url).href));
    const ok = seen.every((n) => n === niche);
    row(`?nicho=${slug}`, ok, seen.join(' → '), `"${niche}" on arrival and after ${cfg.browse.length} more pages, over a saved "${other?.[1] ?? '-'}"`);
    await context.close();
  }
  {
    const { context, page } = await open();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    const got = await visit(page, withParam('nao-existe'));
    row('unknown slug', got === fallback && errors.length === 0, `"${got}", ${errors.length} errors`, `"${fallback}" (as with no parameter), 0 errors`);
    await context.close();
  }

  // &nome=: the business name at the top, kept while browsing, plain text only, never
  // sent anywhere; ?src= alongside is recorded and removed without losing the others.
  const brandText = (page) => page.evaluate(() => [...document.querySelectorAll('[data-brand]')].find((e) => e.checkVisibility())?.textContent.trim() ?? null);
  const [slug, niche] = slugs[slugs.length - 1];
  const NAME = 'Studio Teste Áurea';
  const HOSTILE = '<script>window.__pwned=1</script><b>x</b>';
  const events = [];
  const context = await ctx.browser.newContext(VIEWPORTS.desktop);
  if (!ctx.args?.live) {
    await context.addInitScript('window.__analyticsForce = true;');
    await context.route(COLLECTOR, (r) => r.fulfill({ status: 200, body: 'ok' }));
  }
  context.on('request', (r) => { if (COLLECTOR.test(r.url()) && r.method() === 'POST') events.push(r.postData() ?? ''); });
  const page = await context.newPage();
  const u = new URL(ctx.url);
  // Live runs tag every visit teste-claude (the owner's rule); locally the row also proves the alias expands.
  const [TAG, RECORDED] = ctx.args?.live ? [LIVE_SRC, LIVE_SRC] : ['wa-condominio', 'whatsapp-condominio'];
  u.searchParams.set('src', TAG); u.searchParams.set('nicho', slug); u.searchParams.set('nome', NAME);
  const seen = [[await visit(page, u.href), await brandText(page)]];
  const left = new URL(page.url());
  for (const rel of cfg.browse) { const n = await visit(page, new URL(rel, ctx.url).href); seen.push([n, await brandText(page)]); }
  row('&nome= name', seen.every(([n, b]) => n === niche && b === NAME), seen.map(([n, b]) => `${n} "${b}"`).join(' → '), `"${NAME}" in "${niche}" on arrival and after ${cfg.browse.length} more pages`);
  const kept = left.searchParams.get('nicho') === slug && left.searchParams.get('nome') === NAME && !left.searchParams.has('src');
  const view = events.map((b) => { try { return JSON.parse(b); } catch { return null; } }).find((e) => e?.type === 'view');
  row('with ?src=', kept && view?.src === RECORDED, `address ${left.search || '(empty)'}; source ${view?.src ?? 'none'}`, `src removed, nicho and nome kept; source ${RECORDED}`);
  const h = new URL(ctx.url);
  h.searchParams.set('nome', HOSTILE);
  await visit(page, h.href);
  const xss = await page.evaluate(() => ({ ran: window.__pwned === 1, tags: [...document.querySelectorAll('[data-brand] *')].length, text: [...document.querySelectorAll('[data-brand]')].find((e) => e.checkVisibility())?.textContent ?? '' }));
  row('&nome= is plain text', !xss.ran && xss.tags === 0 && xss.text === HOSTILE.slice(0, 40), `script ran: ${xss.ran}, ${xss.tags} elements inside the name, shown "${xss.text}"`, 'not run, 0 elements, the text cut at 40');
  await page.waitForTimeout(300);
  await context.close();
  const leaks = events.filter((b) => /studio|aurea|áurea|pwned/i.test(decodeURIComponent(b))); // not "teste": live events carry src=teste-claude
  row('name never sent', events.length > 0 && leaks.length === 0, `${leaks.length} of ${events.length} analytics events carry the name`, '0 (and ≥ 1 event sent)');

  return rows;
}

// Parameter names the site's code reads from the address, against the "Parameters"
// table of docs/links.md (first column, backticked names).
function undocumentedParams({ root = '.', doc, skip = [] }) {
  const base = path.join(ROOT, root);
  const found = new Set();
  const walk = (dir) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, e.name);
      const rel = path.relative(base, full);
      if (e.name === '.git' || e.name === 'node_modules' || skip.some((x) => rel === x || rel.startsWith(`${x}/`))) continue;
      if (e.isDirectory()) { walk(full); continue; }
      if (!/\.(html|js|mjs)$/.test(e.name)) continue;
      const src = fs.readFileSync(full, 'utf8');
      for (const m of src.matchAll(/searchParams\.(?:get|has)\(\s*'([a-z_]+)'/g)) found.add(m[1]);
      for (const m of src.matchAll(/URLSearchParams\(\s*location\.search\s*\)\.(?:get|has)\(\s*'([a-z_]+)'/g)) found.add(m[1]);
      for (const m of src.matchAll(/\[\?&\]([a-z_]+)=/g)) found.add(m[1]);
      for (const v of src.matchAll(/\b([A-Za-z_$][\w$]*)\s*=\s*new URLSearchParams\(\s*location\.search\s*\)/g)) {
        for (const m of src.matchAll(new RegExp(`\\b${v[1].replace('$', '\\$')}\\.(?:get|has)\\(\\s*'([a-z_]+)'`, 'g'))) found.add(m[1]);
      }
    }
  };
  walk(base);
  const text = fs.readFileSync(path.join(base, doc), 'utf8');
  const table = text.slice(text.indexOf('## Parameters'), text.indexOf('\n## ', text.indexOf('## Parameters') + 5));
  const documented = new Set([...table.matchAll(/^\| ([^|]+)\|/gm)].flatMap((m) => [...m[1].matchAll(/`([a-z_]+)`/g)].map((x) => x[1])));
  return [...found].filter((p) => !documented.has(p)).sort();
}

// M23: the owner's WhatsApp number lives in one file of the repository (pages
// mark their links and assets/contact.js fills them); every WhatsApp button
// opens wa.me/<that number> with a message; price and service area sit in the
// first two screens on a phone; a tap on WhatsApp is recorded as a contact.
const BINARY_EXT = /\.(webp|png|jpe?g|gif|ico|pdf|mp3|webm|opus|woff2?|ttf|zip)$/i;
function filesWith(root, re, skip = []) {
  const hits = [];
  const walk = (dir) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, e.name);
      const rel = path.relative(root, full);
      if (e.name === '.git' || e.name === 'node_modules' || skip.some((s) => rel === s || rel.startsWith(`${s}/`))) continue;
      if (e.isDirectory()) walk(full);
      else if (!BINARY_EXT.test(e.name) && fs.statSync(full).size < 5e6 && re.test(fs.readFileSync(full, 'utf8'))) hits.push(rel);
    }
  };
  walk(root);
  return hits.sort();
}
async function checkContact(ctx) {
  const cfg = ctx.config.contact;
  const rows = [];
  const row = (name, pass, value, limit, detail) => rows.push({ viewport: name, pass, value, limit, detail });
  const root = path.join(ROOT, cfg.scanRoot ?? '.');
  const source = fs.readFileSync(path.join(root, cfg.numberFile), 'utf8');
  const number = (source.match(/whatsapp:\s*'(\d{12,13})'/) ?? [])[1];
  if (!number) return [{ viewport: 'number', pass: false, value: `no whatsapp number in ${cfg.numberFile}`, limit: 'one number' }];
  if (cfg.scan !== false) {
    const tail = number.slice(-8); // the local part, written with or without separators
    const re = new RegExp(`${tail.slice(0, 4).split('').join('[\\s.-]?')}[\\s.-]?${tail.slice(4).split('').join('[\\s.-]?')}`);
    const hits = filesWith(root, re, cfg.scanSkip ?? []);
    row('number in one file', hits.length === 1 && hits[0] === cfg.numberFile, `${hits.length} files: ${hits.join(', ') || '-'}`, `only ${cfg.numberFile}`);
    // Numbers the owner gave up must not be published anywhere (pages, scripts, docs).
    for (const old of cfg.retired ?? []) {
      const t = old.slice(-9); // area-code-free local number, e.g. 9XXXX-XXXX
      const oldRe = new RegExp(`${t.slice(0, 5).split('').join('[\\s.-]?')}[\\s.-]?${t.slice(5).split('').join('[\\s.-]?')}`);
      const found = filesWith(root, oldRe, cfg.scanSkip ?? []);
      row(`retired number …${t.slice(-4)}`, found.length === 0, `${found.length} files: ${found.join(', ') || '-'}`, '0 files');
    }
  }
  const waRe = new RegExp(`^https://wa\\.me/${number}\\?text=.+`);
  {
    const { context, page } = await openPage(ctx.browser, ctx.url, 'desktop');
    const links = await page.evaluate(() => [...document.querySelectorAll('a[href]')].filter((a) => /wa\.me|whatsapp\.com|api\.whatsapp/.test(a.href)).map((a) => a.href));
    const bad = links.filter((h) => !waRe.test(h));
    row('WhatsApp buttons', links.length >= (cfg.minButtons ?? 1) && bad.length === 0, `${links.length - bad.length} of ${links.length} open wa.me/${number.slice(0, 4)}… with a message`, `≥ ${cfg.minButtons ?? 1}, all with text`, bad.slice(0, 4));
    await context.close();
  }
  if (cfg.firstScreens) {
    const { context, page } = await openPage(ctx.browser, ctx.url, 'mobile');
    const where = await page.evaluate((sels) => sels.map((s) => { const el = document.querySelector(s); if (!el || !el.checkVisibility()) return [s, null]; const r = el.getBoundingClientRect(); return [s, (r.bottom + scrollY) / innerHeight]; }), cfg.firstScreens.selectors);
    const late = where.filter(([, at]) => at === null || at > cfg.firstScreens.screens);
    row('price and area early', late.length === 0, where.map(([s, at]) => `${s} ends at screen ${at === null ? 'never' : at.toFixed(2)}`).join(', '), `≤ ${cfg.firstScreens.screens} screens (Pixel 7)`);
    await context.close();
  }
  if (cfg.layout) { // the local page's top on phones: a photo, a short title, the full column, cards stacked
    for (const width of [360, 412]) {
      const context = await ctx.browser.newContext({ ...VIEWPORTS.mobile, viewport: { width, height: 800 } });
      const page = await context.newPage();
      await page.goto(ctx.url, { waitUntil: 'load' });
      await page.waitForTimeout(400);
      const m = await page.evaluate((sel) => {
        const hero = document.querySelector(sel.hero);
        const img = [...(hero?.querySelectorAll('img') ?? [])].find((i) => i.checkVisibility() && i.complete && i.naturalWidth > 0 && i.getBoundingClientRect().height >= 120);
        const h1 = document.querySelector(sel.title);
        const lines = h1 ? Math.round(h1.getBoundingClientRect().height / parseFloat(getComputedStyle(h1).lineHeight)) : 99;
        const col = h1?.parentElement.getBoundingClientRect().width ?? 1;
        const wrapW = document.querySelector(sel.column)?.getBoundingClientRect().width ?? 1;
        const narrow = [h1, ...document.querySelectorAll(sel.block)].filter(Boolean).map((e) => e.getBoundingClientRect().width / wrapW).filter((r) => r < 0.9);
        const cards = [...document.querySelectorAll(sel.cards)].map((c) => Math.round(c.getBoundingClientRect().top));
        return { img: !!img, lines, narrow: narrow.map((r) => Math.round(r * 100)), sideBySide: new Set(cards).size < cards.length, col };
      }, cfg.layout);
      row(`top photo, ${width} px`, m.img, m.img ? 'photo loaded' : 'no photo in the top', 'a loaded photo');
      row(`title lines, ${width} px`, m.lines <= 4, `${m.lines} lines`, '≤ 4');
      row(`text uses the column, ${width} px`, m.narrow.length === 0, m.narrow.length ? `${m.narrow.length} blocks at ${m.narrow.join('%, ')}% of the column` : 'title, text, button and facts ≥ 90% of the column', '≥ 90%');
      row(`demo cards stacked, ${width} px`, !m.sideBySide, m.sideBySide ? 'cards side by side' : 'one card per row', 'stacked below 600 px');
      await context.close();
    }
  }
  {
    const context = await ctx.browser.newContext(VIEWPORTS.mobile);
    const events = [];
    if (!ctx.args?.live) {
      await context.addInitScript('window.__analyticsForce = true;');
      await context.route(COLLECTOR, (r) => r.fulfill({ status: 200, body: 'ok' }));
    }
    await context.route(/^https:\/\/wa\.me\//, (r) => r.fulfill({ status: 200, contentType: 'text/html', body: 'whatsapp' }));
    context.on('request', (r) => { if (COLLECTOR.test(r.url()) && r.method() === 'POST') { try { events.push(JSON.parse(r.postData() ?? 'null')); } catch { /* not JSON */ } } });
    const page = await context.newPage();
    await page.goto(ctx.url, { waitUntil: 'load' });
    await page.waitForTimeout(600);
    const popup = context.waitForEvent('page', { timeout: 3000 }).catch(() => null);
    await page.locator('a[data-wa]').first().click();
    await popup;
    await page.waitForTimeout(800);
    const clicks = events.filter((e) => e?.type === 'click' && e.target === 'whatsapp');
    row('WhatsApp tap recorded', clicks.length >= 1, `${clicks.length} click events with target whatsapp`, '≥ 1');
    await context.close();
  }
  return rows;
}

// M24: the owner's mark. Pages without a brand of their own name it as the browser
// icon (an SVG holding the mark's drawing, PNG/ICO only from the brand set) and show
// it inline, A in the text colour and the green arc at ≥ 3:1 on its background, in
// the light and the dark theme. Pages with their own brand keep their own icon.
const MARK_SIGNATURE = 'M 500 170 C 519 170 532 183 542 206';
const MARK_FILES = /^\/(favicon\.ico|assets\/apple-touch-icon\.png|assets\/brand\/icon-\d+\.png)$/;
async function checkMark(ctx) {
  const cfg = ctx.config.mark ?? {};
  const rows = [];
  const row = (name, pass, value, limit, detail) => rows.push({ viewport: name, pass, value, limit, detail });
  const { context, page } = await openPage(ctx.browser, ctx.url, 'desktop');
  const icons = await page.evaluate(() => [...document.querySelectorAll('link[rel~="icon"], link[rel="apple-touch-icon"]')].map((l) => ({ href: new URL(l.getAttribute('href'), location.href).href, type: l.type })));
  if (cfg.ownIcon) {
    const svgs = icons.filter((i) => /\.svg($|\?)/.test(i.href) || i.type === 'image/svg+xml');
    const wrong = svgs.filter((i) => new URL(i.href).pathname !== cfg.ownIcon);
    row('own icon kept', svgs.length > 0 && wrong.length === 0, svgs.map((i) => new URL(i.href).pathname).join(', ') || 'no SVG icon', cfg.ownIcon);
    await context.close();
    return rows;
  }
  const bad = [];
  let svgOk = 0;
  for (const i of icons) {
    const p = new URL(i.href).pathname;
    if (/\.svg($|\?)/.test(p) || i.type === 'image/svg+xml') {
      const body = await page.request.get(i.href).then((r) => r.text()).catch(() => '');
      if (body.includes(MARK_SIGNATURE)) svgOk += 1; else bad.push(`${p}: not the mark`);
    } else if (!MARK_FILES.test(p)) bad.push(`${p}: not a brand file`);
  }
  row('browser icon is the mark', svgOk > 0 && bad.length === 0, `${svgOk} SVG icons with the mark, ${bad.length} other`, 'the mark, from the brand files', bad);
  await context.close();
  for (const scheme of ['light', 'dark']) {
    const { context: c2, page: p2 } = await prefsContext(ctx, { colorScheme: scheme });
    const marks = await p2.evaluate(() => {
      const rgb = (s) => (s.match(/[\d.]+/g) ?? []).slice(0, 4).map(Number);
      const bgOf = (el) => { for (let e = el; e; e = e.parentElement) { const c = rgb(getComputedStyle(e).backgroundColor); if (c.length >= 3 && (c[3] ?? 1) > 0.5) return c.slice(0, 3); } return [255, 255, 255]; };
      const lum = (c) => { const [r, g, b] = c.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
      const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
      return [...document.querySelectorAll('[data-mark]')].filter((m) => m.checkVisibility() && m.getBoundingClientRect().width >= 12).map((m) => {
        const bg = bgOf(m.parentElement);
        const [arc, a] = m.querySelectorAll('path');
        return { where: m.closest('footer') ? 'footer' : m.closest('header') ? 'header' : 'page', arc: ratio(rgb(getComputedStyle(arc).stroke), bg), a: ratio(rgb(getComputedStyle(a).fill), bg) };
      });
    });
    const low = marks.filter((m) => m.arc < 3 || m.a < 3);
    row(`mark shown, ${scheme}`, marks.length >= (cfg.min ?? 1) && low.length === 0, marks.map((m) => `${m.where}: arc ${m.arc.toFixed(2)}, A ${m.a.toFixed(2)}`).join('; ') || 'no mark on the page', `≥ ${cfg.min ?? 1}, arc and A ≥ 3:1`);
    await c2.close();
  }
  return rows;
}

async function checkRegressions(ctx) { // M8
  const results = [];
  const { context, page, errors, status } = await openPage(ctx.browser, ctx.url, 'desktop');
  results.push({ viewport: 'load', pass: status === 200 && errors.length === 0, value: `HTTP ${status}, ${errors.length} console errors`, limit: '200, 0 errors', detail: errors.slice(0, 5) });

  // Browser icon: the page names at least one and every one loads as an image.
  const icon = await page.evaluate(async () => {
    const links = [...document.querySelectorAll('link[rel]')].filter((l) => l.rel.split(/\s+/).includes('icon'));
    if (!links.length) return { ok: false, value: 'no <link rel="icon">' };
    const bad = [];
    for (const l of links) {
      const img = new Image(); img.src = l.href;
      try { await img.decode(); } catch { bad.push(l.getAttribute('href')); }
    }
    return { ok: bad.length === 0, value: bad.length ? `does not load: ${bad.join(', ')}` : links.map((l) => l.getAttribute('href')).join(', ') };
  });
  results.push({ viewport: 'browser icon', pass: icon.ok, value: icon.value, limit: '≥ 1 icon, each loads as an image' });

  // Every HTML file under the folder names an icon that exists (the site itself: all pages, not only the ones listed here).
  if (ctx.config.iconScan) {
    const base = path.join(ROOT, ctx.config.iconScan);
    const files = [];
    const walk = (dir) => {
      for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        if (e.name.startsWith('.') || e.name === 'node_modules' || (dir === ROOT && e.name === 'tests')) continue;
        const full = path.join(dir, e.name);
        if (e.isDirectory()) walk(full); else if (e.name.endsWith('.html')) files.push(full);
      }
    };
    walk(base);
    const bad = [];
    for (const file of files) {
      const html = fs.readFileSync(file, 'utf8');
      const hrefs = [...html.matchAll(/<link\b[^>]*>/g)].map((m) => m[0])
        .filter((tag) => (/\brel="([^"]*)"/.exec(tag)?.[1] ?? '').split(/\s+/).includes('icon'))
        .map((tag) => /\bhref="([^"]*)"/.exec(tag)?.[1] ?? '');
      const rel = path.relative(ROOT, file);
      if (!hrefs.length) { bad.push(`${rel}: none`); continue; }
      for (const href of hrefs) {
        const clean = href.split(/[?#]/)[0];
        const target = clean.startsWith('/') ? path.join(ROOT, clean) : path.join(path.dirname(file), clean);
        if (!fs.existsSync(target)) bad.push(`${rel}: ${href} missing`);
      }
    }
    results.push({ viewport: `browser icon in every page under ${ctx.config.iconScan}`, pass: files.length > 0 && bad.length === 0,
      value: bad.length ? `${bad.length}/${files.length} pages without a working icon: ${bad.slice(0, 6).join('; ')}` : `${files.length}/${files.length} pages`, limit: 'every page' });
  }

  for (const target of ctx.config.mustLinkTo ?? []) {
    const linked = await page.evaluate((t) => [...document.querySelectorAll('a[href]')].some((a) => new URL(a.href).pathname.startsWith(`/${t}`)), target);
    results.push({ viewport: `links to ${target}`, pass: linked, value: linked ? 'linked' : 'no link', limit: 'linked' });
  }

  if (ctx.config.demoBanner) {
    const banner = ctx.config.demoBanner === true ? { selector: '.demo-banner', pattern: 'not the real onigloo' } : ctx.config.demoBanner;
    const text = await page.locator(banner.selector).first().textContent({ timeout: 2000 }).catch(() => '');
    results.push({ viewport: 'demo banner', pass: new RegExp(banner.pattern, 'i').test(text), value: text ? `"${text.trim()}"` : 'missing', limit: 'visible warning' });
  }

  if (ctx.config.notFound) {
    const r = await page.request.get(new URL('/__check-missing-page__/', ctx.url).href);
    const html = await r.text();
    const ok = r.status() === 404 && html.includes('data-page="not-found"') && /href="\/"/.test(html);
    results.push({ viewport: 'custom 404 page', pass: ok, value: `HTTP ${r.status()}, custom page: ${html.includes('data-page="not-found"')}`, limit: '404 with link home' });
  }

  const resume = ctx.config.resume;
  const files = resume?.files ?? (resume?.file ? { en: resume.file } : {});
  for (const [lang, file] of Object.entries(files)) {
    const r = await page.request.get(new URL(file, ctx.url).href);
    const body = r.ok() ? await r.body() : Buffer.alloc(0);
    const v = resumeVerdict(body, lang);
    results.push({ viewport: `resume ${lang} ${file}`, pass: r.status() === 200 && v.pass, value: `HTTP ${r.status()}, ${v.value}`, limit: v.limit });
  }
  if (resume?.download) {
    let value;
    let ok = false;
    try {
      if (resume.open) await page.locator(resume.open).first().click({ timeout: 5000 });
      const [download] = await Promise.all([
        page.waitForEvent('download', { timeout: 10000 }),
        page.locator(resume.download).first().click({ timeout: 5000 }),
      ]);
      const v = resumeVerdict(fs.readFileSync(await download.path()), 'en'); // this browser is en-US
      ok = v.pass;
      value = `${download.suggestedFilename()}, ${v.value}`;
    } catch (e) {
      value = `download failed: ${e.message.split('\n')[0]}`;
    }
    results.push({ viewport: 'resume download button', pass: ok, value, limit: 'the English PDF, as above' });
  }
  if (resume?.byLang) results.push(...await resumeLinkRows(ctx, resume.byLang));
  await context.close();
  return results;
}

// Replaces sendBeacon with a recorder and lets the check hide the page, so no
// event reaches the real collector and the visible-time event can be forced.
const ANALYTICS_INIT = `(() => {
  window.__analyticsForce = true;
  window.__beacons = [];
  let state = 'visible';
  Object.defineProperty(document, 'visibilityState', { get: () => state, configurable: true });
  Object.defineProperty(document, 'hidden', { get: () => state === 'hidden', configurable: true });
  window.__setVisibility = (v) => { state = v; document.dispatchEvent(new Event('visibilitychange')); };
  navigator.sendBeacon = (url, body) => { window.__beacons.push({ url: String(url), body: String(body) }); return true; };
})();`;

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
async function checkAnalytics(ctx) { // M9
  const context = await ctx.browser.newContext(VIEWPORTS.desktop);
  await context.addInitScript(ANALYTICS_INIT);
  await context.route(/script\.google\.com/, (route) => route.abort());
  // Other pages of the same site in the same tab: the page under test served again
  // at another path (a <base> keeps its relative files working).
  const origin = new URL(ctx.url).origin;
  const otherPath = (name) => `${origin}/__m9-${name}/`;
  const serveOthers = (c) => c.route(new RegExp(`^${origin.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')}/__m9-[a-z]+/$`), async (route) => {
    const response = await route.fetch({ url: ctx.url });
    const html = (await response.text()).replace(/<head([^>]*)>/i, `<head$1><base href="${ctx.url}">`);
    await route.fulfill({ response, body: html, headers: { ...response.headers(), 'content-type': 'text/html; charset=utf-8' } });
  });
  await serveOthers(context);
  const page = await context.newPage();
  const url = new URL(ctx.url);
  url.searchParams.set('src', 'Check_Tag');
  url.searchParams.set('p', 'Padaria do João');
  await page.goto(url.href, { waitUntil: 'load' });
  await page.waitForTimeout(1500);
  const urlAfter = page.url();
  await page.evaluate(() => window.__setVisibility('hidden'));
  const click = ctx.config.analyticsClick;
  if (click) {
    await page.evaluate((sel) => {
      addEventListener('click', (e) => e.preventDefault());
      document.querySelector(sel)?.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
    }, click.selector);
  }
  const beacons = await page.evaluate(() => window.__beacons);

  const parse = (b) => { try { return JSON.parse(b.body); } catch { return null; } };
  const sent = async (p) => (await p.evaluate(() => window.__beacons)).map(parse);
  const views = async (p) => (await sent(p)).filter((e) => e?.type === 'view');
  const visitors = new Set(beacons.map(parse).map((e) => e?.visitor));
  const people = new Set(beacons.map(parse).map((e) => e?.person));
  const note = (list) => list.forEach((e) => { visitors.add(e?.visitor); people.add(e?.person); });
  // Depth: 1 on arrival, +1 on another page of the site in the same tab, 1 again
  // in a new tab that arrives from outside. One view per page per tab: a reload and
  // a second load of the same page in another tab within 2 s send no view.
  const plain = new URL(ctx.url).href;
  await page.goto(otherPath('next'), { waitUntil: 'load', referer: plain });
  const nextViews = await views(page);
  const second = nextViews[0]?.depth;
  note(await sent(page));
  const twin = await context.newPage();
  await twin.goto(otherPath('next'), { waitUntil: 'load', referer: 'https://www.instagram.com/' });
  const doubleViews = (await views(twin)).length;
  note(await sent(twin));
  await page.reload({ waitUntil: 'load' });
  const reloadViews = (await views(page)).length;
  await page.waitForTimeout(1100);
  await page.evaluate(() => window.__setVisibility('hidden'));
  const afterReload = await sent(page);
  const reloadTime = afterReload.find((e) => e?.type === 'time');
  note(afterReload);
  const tab = await context.newPage();
  await tab.goto(otherPath('tab'), { waitUntil: 'load', referer: 'https://www.instagram.com/' });
  const tabViews = await views(tab);
  const fresh = tabViews[0]?.depth;
  note(tabViews);
  await context.close();
  // An alias works as a prefix too: ?src=ig-story is recorded as instagram-story.
  // Own browser: live runs tag the pages above teste-claude, which marks that browser
  // as a test device, and every later visit from it is then teste-claude by design.
  const sources = await ctx.browser.newContext(VIEWPORTS.desktop);
  await sources.addInitScript(ANALYTICS_INIT);
  await sources.route(/script\.google\.com/, (route) => route.abort());
  await serveOthers(sources);
  const tagged = await sources.newPage();
  const aliasUrl = new URL(ctx.url);
  aliasUrl.searchParams.set('src', 'ig-story');
  await tagged.goto(aliasUrl.href, { waitUntil: 'load' });
  const prefixed = (await sent(tagged)).find((e) => e?.type !== undefined)?.src;
  // Any other source is kept as written: the owner tags links per person (?src=priscila-cilios).
  const freeUrl = new URL(otherPath('free'));
  freeUrl.searchParams.set('src', 'nome-qualquer-123');
  await tagged.goto(freeUrl.href, { waitUntil: 'load' });
  const free = (await views(tagged))[0]?.src;
  await sources.close();

  // Test device: ?src=teste-… is kept as written and marks the browser, so a later
  // visit through a real link (?src=ig, the Instagram bio) is still a test. A fresh
  // browser gets its own visitor ID and is not a test.
  const owner = await ctx.browser.newContext(VIEWPORTS.desktop);
  await owner.addInitScript(ANALYTICS_INIT);
  await owner.route(/script\.google\.com/, (route) => route.abort());
  const op = await owner.newPage();
  const testUrl = new URL(ctx.url);
  testUrl.searchParams.set('src', 'teste-dono');
  await op.goto(testUrl.href, { waitUntil: 'load' });
  const testFirst = (await views(op))[0];
  const later = await owner.newPage();
  const bioUrl = new URL(ctx.url);
  bioUrl.searchParams.set('src', 'ig');
  bioUrl.searchParams.set('p', 'padaria-do-joao'); // a person link opened on the owner's test device
  await later.waitForTimeout(DOUBLE_LOAD_GAP_MS);
  await later.goto(bioUrl.href, { waitUntil: 'load', referer: 'https://www.instagram.com/' });
  const testLater = (await sent(later)).find((e) => e?.type);
  await owner.close();

  const events = beacons.map((b) => { try { return { url: b.url, data: JSON.parse(b.body) }; } catch { return { url: b.url, data: null }; } });
  const path = new URL(ctx.url).pathname;
  const rows = [];
  const row = (name, pass, value, limit) => rows.push({ viewport: name, pass, value, limit });
  row('events sent', events.length > 0 && events.every((e) => e.url.startsWith('https://')), `${events.length} events`, '≥ 1, to an https endpoint');
  row('view event', events.some((e) => e.data?.type === 'view' && e.data.path === path && e.data.src === 'check-tag'), 'view with path and src=check-tag', 'present');
  row('visible time', events.some((e) => e.data?.type === 'time' && e.data.seconds >= 1), 'time event with seconds ≥ 1', 'present');
  row('alias prefix', prefixed === 'instagram-story', `src=ig-story recorded as ${prefixed}`, 'instagram-story');
  row('free source', free === 'nome-qualquer-123', `src=nome-qualquer-123 recorded as ${free}`, 'nome-qualquer-123');
  row('tag removed from URL', !/[?&](src|p)=/.test(urlAfter), urlAfter.replace(/^https?:\/\/[^/]+/, ''), 'no src= or p= left');
  const extra = [...new Set(events.flatMap((e) => (e.data ? Object.keys(e.data) : ['<invalid JSON>'])).filter((k) => !ANALYTICS_KEYS.includes(k)))];
  row('no extra data', extra.length === 0, extra.length ? `extra fields: ${extra.join(', ')}` : 'only allowed fields', ANALYTICS_KEYS.join(','));
  const first = events.find((e) => e.data?.type === 'view')?.data?.depth;
  row('page depth', String([first, second, reloadTime?.depth, fresh]) === '1,2,2,1' && events.every((e) => e.data?.depth === first),
    `arrival ${first}, next page ${second}, after reload ${reloadTime?.depth}, new tab ${fresh}`, '1, 2, 2, 1');
  row('reload adds no view', nextViews.length === 1 && reloadViews === 0 && !!reloadTime, `${nextViews.length} view on arrival, ${reloadViews} after reload (time event ${reloadTime ? 'sent' : 'missing'})`, '1, then 0 (time still sent)');
  row('double load adds no view', doubleViews === 0 && tabViews.length === 1, `same page again in another tab within 2 s: ${doubleViews} views; another page: ${tabViews.length}`, '0, and 1 for another page');
  const ids = [...visitors];
  row('visitor ID stable', ids.length === 1 && UUID_RE.test(ids[0] ?? ''), `${ids.length} ID(s) across arrival, next page, reload and new tab: ${ids.slice(0, 3).join(', ')}`, '1 random UUID');
  row('visitor ID per browser', UUID_RE.test(testFirst?.visitor ?? '') && testFirst.visitor !== ids[0], `fresh browser: ${testFirst?.visitor}`, 'a UUID different from the first browser');
  row('test source kept', testFirst?.src === 'teste-dono', `src=teste-dono recorded as ${testFirst?.src}`, 'teste-dono');
  row('test device remembered', testLater?.src === 'teste-dono' && testLater?.visitor === testFirst?.visitor, `later visit through ?src=ig&p=padaria-do-joao recorded as ${testLater?.src}`, 'teste-dono, same visitor');
  const labels = [...people];
  row('person label kept', labels.length === 1 && labels[0] === 'padaria-do-joao', `?p=Padaria do João → ${labels.join(', ') || 'none'} across arrival, next page, reload and new tab`, 'padaria-do-joao on every event');
  row('same label, other device', testLater?.person === 'padaria-do-joao' && !!testLater?.visitor && testLater.visitor !== ids[0], `second browser: person ${testLater?.person}, visitor ${testLater?.visitor === ids[0] ? 'the same' : 'different'}`, 'same person, different visitor');
  if (click) row(`click on ${click.selector}`, events.some((e) => e.data?.type === 'click' && e.data.target === click.target), `target ${click.target}`, 'present');
  return rows;
}

// M16: the story's soundtrack downloads nothing before Play, is audible while the
// video plays, goes silent when it pauses or reaches the free zone, obeys the sound
// button (remembered after a reload), and a sound effect lands with what it
// illustrates (the thunder with "YOU KNOW NOTHING"). "Audible" is measured on the
// Web Audio graph: a running AudioContext with a gain into the speakers above 1 %.
const AUDIO_INIT = `(() => {
  const A = window.__audio = { ctxs: [], outs: [], fx: [], shown: null };
  const AC = window.AudioContext;
  if (AC) window.AudioContext = window.webkitAudioContext = class extends AC { constructor(...a) { super(...a); A.ctxs.push(this); } };
  const connect = AudioNode.prototype.connect;
  AudioNode.prototype.connect = function (dest, ...rest) { if (dest instanceof AudioDestinationNode && this instanceof GainNode) A.outs.push(this); return connect.call(this, dest, ...rest); };
  addEventListener('storysfx', (e) => A.fx.push({ name: e.detail, t: performance.now() }));
})();`;
async function checkMusic(ctx) { // M16
  const cfg = ctx.config.music;
  if (!cfg) return [{ viewport: '-', pass: false, value: 'page has no music config', limit: 'config' }];
  const rows = [];
  const sound = (page) => page.evaluate(() => {
    const A = window.__audio;
    return { audible: A.ctxs.some((c) => c.state === 'running') && A.outs.some((g) => g.gain.value > 0.01), t: Math.max(0, ...A.ctxs.map((c) => c.currentTime)) };
  });
  const audible = async (page) => (await sound(page)).audible;
  const until = async (fn, ms) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await fn()) return Date.now() - t0; await new Promise((r) => setTimeout(r, 50)); } return null; };
  const videoState = (page) => page.evaluate((sel) => document.querySelector(sel)?.dataset.state, cfg.play);
  const scrollToTop = (page, sel, offset) => page.evaluate(([s, o]) => scrollTo({ top: document.querySelector(s).getBoundingClientRect().top + scrollY - innerHeight * o, behavior: 'instant' }), [sel, offset]);
  for (const vp of Object.keys(VIEWPORTS)) {
    const row = (name, pass, value, limit) => rows.push({ viewport: `${vp} ${name}`, pass, value, limit });
    const context = await ctx.browser.newContext({ ...VIEWPORTS[vp] });
    await context.addInitScript(AUDIO_INIT);
    const page = await context.newPage();
    const requests = [];
    page.on('request', (r) => { if (cfg.file.test(r.url())) requests.push(r.url()); });
    await page.goto(ctx.url, { waitUntil: 'load' });
    await page.waitForTimeout(LIMITS.idleMs);
    row('nothing downloaded before Play', requests.length === 0, `${requests.length} audio requests`, '0');

    await page.click(cfg.play);
    await until(() => audible(page), 4000);
    const t1 = (await sound(page)).t;
    await page.waitForTimeout(1500);
    const after = await sound(page);
    row('plays with the video', after.audible && after.t - t1 >= 0.5, `${after.audible ? 'audible' : 'silent'}, +${(after.t - t1).toFixed(2)} s in 1.5 s, ${requests.length} files`, 'audible, ≥ 0.5 s');

    await page.click(cfg.clickTarget, { force: true });
    const stopMs = await until(async () => !(await audible(page)), 2000);
    row('stops when the video pauses', (await videoState(page)) === 'paused' && stopMs !== null && stopMs <= LIMITS.musicStopMs,
      stopMs === null ? 'still audible after 2 s' : `silent in ${stopMs} ms`, `≤ ${LIMITS.musicStopMs} ms`);

    // A sound effect lands with what it illustrates: play through its stage and time
    // the effect against the first frame its element becomes visible.
    if (cfg.cue) {
      await scrollToTop(page, cfg.cue.stage, 0);
      await page.evaluate((sel) => {
        const A = window.__audio, el = document.querySelector(sel); A.fx = []; A.shown = null;
        const look = () => { if (A.shown === null && +getComputedStyle(el).opacity > 0.05) A.shown = performance.now(); else requestAnimationFrame(look); };
        requestAnimationFrame(look);
      }, cfg.cue.shows);
      await page.waitForTimeout(300);
      await page.click(cfg.play);
      await until(() => page.evaluate((n) => window.__audio.shown !== null && window.__audio.fx.some((f) => f.name === n), cfg.cue.name), 40000);
      const { fx, shown } = await page.evaluate((n) => ({ fx: window.__audio.fx.find((f) => f.name === n), shown: window.__audio.shown }), cfg.cue.name);
      const gap = fx && shown !== null ? Math.round(fx.t - shown) : null;
      row(`${cfg.cue.name} with ${cfg.cue.shows}`, gap !== null && Math.abs(gap) <= LIMITS.cueSyncMs,
        !fx ? `no ${cfg.cue.name}` : shown === null ? `${cfg.cue.shows} never shown` : `${gap > 0 ? '+' : ''}${gap} ms`, `±${LIMITS.cueSyncMs} ms`);
      await page.click(cfg.play);
      await until(async () => !(await audible(page)), 2000);
    }

    // Near the end of the video: play to the free zone, sound must stop there.
    await scrollToTop(page, cfg.freeFrom, 0.6);
    await page.waitForTimeout(300);
    await page.click(cfg.play);
    // The state changes on the next frame: wait for "playing" before waiting for the stop.
    const started = await until(async () => (await videoState(page)) === 'playing', 2000);
    const reached = started === null ? null : await until(async () => (await videoState(page)) === 'paused', 15000);
    const atEnd = await page.evaluate((sel) => Math.abs(document.querySelector(sel).getBoundingClientRect().top) <= 2, cfg.freeFrom);
    const endStop = reached === null || !atEnd ? null : await until(async () => !(await audible(page)), 2000);
    row('stops at the free zone', endStop !== null && endStop <= LIMITS.musicStopMs,
      started === null ? 'video did not start' : reached === null || !atEnd ? 'video did not stop at the free zone' : endStop === null ? 'still audible' : `silent ${endStop} ms after the video`, `≤ ${LIMITS.musicStopMs} ms`);

    // Sound button.
    const box = await page.locator(cfg.sound).boundingBox();
    const size = box ? Math.min(box.width, box.height) : 0;
    await page.click(cfg.sound);
    const off = await page.getAttribute(cfg.sound, 'aria-pressed');
    await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
    await page.waitForTimeout(300);
    await page.click(cfg.play);
    const mutedStarted = await until(async () => (await videoState(page)) === 'playing', 2000);
    await page.waitForTimeout(1200);
    const mutedPlays = mutedStarted === null ? 'video did not start' : await audible(page);
    await page.reload({ waitUntil: 'load' });
    await page.waitForTimeout(500);
    const remembered = await page.getAttribute(cfg.sound, 'aria-pressed');
    row('sound button', size >= LIMITS.playerMinPx && off === 'false' && mutedPlays === false && remembered === 'false',
      `${Math.round(size)} px, aria-pressed ${off}, ${mutedPlays === false ? 'silent' : mutedPlays === true ? 'audible' : mutedPlays} with sound off, after reload ${remembered}`, `≥ ${LIMITS.playerMinPx} px, off = silent, remembered`);
    await context.close();
  }
  return rows;
}

// Confirmation e-mails (assets/portfolio-email.js): the request a form sends to
// EmailJS is answered here, so no real e-mail leaves; its fields are checked instead.
const EMAIL_API = 'https://api.emailjs.com/api/v1.0/email/send';
const OWNER_EMAIL = 'VtV.Dev@tuta.io';
async function catchEmails(context, status = 200) {
  const sent = [];
  await context.route(EMAIL_API, (route) => {
    try { sent.push(JSON.parse(route.request().postData()).template_params); } catch { sent.push(null); }
    route.fulfill({ status, contentType: 'text/plain', body: status === 200 ? 'OK' : 'Bad request' });
  });
  return sent;
}
// lang: the e-mail's language; its footer must link the résumé in that language and no other.
function emailVerdict(sent, to, mustInclude, lang = 'en') {
  const p = sent[0];
  if (sent.length !== 1 || !p) return { pass: false, value: `${sent.length} e-mails sent` };
  const text = `${p.subject ?? ''}\n${p.message ?? ''}`;
  const otherResumes = Object.entries(RESUME_FILES).filter(([l]) => l !== lang).map(([, f]) => SITE_ORIGIN + f).filter((u) => text.includes(u));
  const logo = /<img [^>]*src="https:\/\/vtvdevcoder\.github\.io\/assets\/brand\/email-logo\.png"[^>]*width="\d+"[^>]*height="\d+"[^>]*alt="Aegon Strahlend"/.test(p.message ?? '');
  const missing = [...mustInclude, SITE_ORIGIN + RESUME_FILES[lang], 'href="https://vtvdevcoder.github.io/"'].filter((w) => !text.includes(w)).concat(otherResumes.map((u) => `not ${u}`)).concat(logo ? [] : ['the owner\'s logo (PNG at an absolute URL, width, height, alt)']);
  const doubled = /&amp;(amp|lt|gt|quot|#39);/.test(p.message ?? ''); // text escaped twice shows as "&amp;" in the inbox
  const pass = p.to_email === to && p.bcc === OWNER_EMAIL && p.reply_to === OWNER_EMAIL && !!p.name && !!p.subject && missing.length === 0 && !doubled;
  return { pass, value: `to ${p.to_email}, bcc ${p.bcc}, from "${p.name}"${missing.length ? `, missing: ${missing.join(' | ')}` : ', all parts present'}${doubled ? ', text escaped twice' : ''}` };
}

// M17: a contact form sends one confirmation e-mail with the visitor's message, the
// demo notice and the owner's portfolio and résumé, shows that it was sent, and
// tells the visitor when sending fails.
async function checkContactEmail(ctx) { // M17
  const cfg = ctx.config.contactEmail;
  if (!cfg) return [{ viewport: '-', pass: false, value: 'page has no contactEmail config', limit: 'config' }];
  const rows = [];
  for (const [label, status] of [['sent', 200], ['failure', 400]]) {
    const context = await ctx.browser.newContext(VIEWPORTS.desktop);
    const emails = await catchEmails(context, status);
    const page = await context.newPage();
    await page.goto(ctx.url, { waitUntil: 'load' });
    for (const [sel, v] of Object.entries(cfg.fill)) await page.fill(sel, v);
    await page.locator(cfg.submit).scrollIntoViewIfNeeded();
    await page.waitForTimeout(400); // let scroll-driven layers settle, as a visitor would
    await page.click(cfg.submit, { timeout: 5000 }).catch((e) => rows.push({ viewport: `desktop ${label} click`, pass: false, value: e.message.split('\n')[0], limit: 'submit clickable' }));
    await page.waitForTimeout(1500);
    const done = (await page.locator(cfg.done).innerText().catch(() => '')).trim();
    const error = (await page.locator(cfg.error).innerText().catch(() => '')).trim();
    if (status === 200) {
      const mail = emailVerdict(emails, cfg.to, cfg.mustInclude, cfg.lang);
      rows.push({ viewport: `desktop ${label}`, pass: mail.pass && done.includes(cfg.to), value: `${mail.value}; page ${done.includes(cfg.to) ? 'confirms' : 'does not confirm'}`, limit: `1 e-mail to ${cfg.to} with the message, demo notice, portfolio, résumé; bcc owner` });
    } else {
      rows.push({ viewport: `desktop ${label}`, pass: emails.length === 1 && error.length > 0 && !done.includes(cfg.to), value: error ? `error shown: "${error.slice(0, 60)}"` : 'no error shown', limit: 'error shown, no "sent"' });
    }
    await context.close();
  }
  {
    const r = await fetch(new URL('/assets/brand/email-logo.png', ctx.url)).catch(() => null);
    const type = r?.headers.get('content-type') ?? '';
    rows.push({ viewport: 'e-mail logo file', pass: r?.status === 200 && /image\/png/.test(type), value: `HTTP ${r?.status ?? 'no answer'}, ${type || '-'}`, limit: '200, image/png' });
  }
  return rows;
}

// M18: the shop reacts like a real store. Photos zoom on hover (cards) and the
// product photo zooms where the pointer is (mouse) or after a press and hold (touch,
// a quick tap or swipe does not zoom), loading the sharp photo only then; while
// zoomed the finger pans the photo, not the page. "Add to bag" answers within 100 ms
// (button, badge, flying photo). Reveal-on-scroll never hides what is on screen and
// leaves nothing hidden. With reduced motion only the zoom remains.
async function checkShopMotion(ctx) { // M18
  const cfg = ctx.config.motion;
  if (!cfg) return [{ viewport: '-', pass: false, value: 'page has no motion config', limit: 'config' }];
  const at = (p) => new URL(p, ctx.url).href;
  const rows = [];
  const scaleOf = (page, sel) => page.evaluate((s) => { const el = document.querySelector(s); if (!el) return null; const m = new DOMMatrix(getComputedStyle(el).transform); return Math.round(m.a * 100) / 100; }, sel);
  const origin = (page) => page.evaluate(() => { const z = document.querySelector('.zoom'); return [parseFloat(z.style.getPropertyValue('--zx')), parseFloat(z.style.getPropertyValue('--zy'))]; });
  for (const vp of Object.keys(VIEWPORTS)) {
    const row = (name, pass, value, limit) => rows.push({ viewport: `${vp} ${name}`, pass, value, limit });
    const touch = !!VIEWPORTS[vp].hasTouch;
    const context = await ctx.browser.newContext(VIEWPORTS[vp]);
    const page = await context.newPage();
    // the top of each catalogue shows its photo (not a plain background)
    for (const niche of cfg.niches ?? []) {
      await page.goto(at(cfg.home), { waitUntil: 'load' });
      await page.evaluate((n) => localStorage.setItem('sl_brand', JSON.stringify({ niche: n })), niche);
      await page.reload({ waitUntil: 'load' });
      await page.waitForFunction(() => [...document.querySelectorAll('.hero img')].some((i) => i.checkVisibility() && i.complete), null, { timeout: 3000 }).catch(() => {});
      const ok = await page.evaluate(() => [...document.querySelectorAll('.hero img')].some((i) => i.checkVisibility() && i.complete && i.naturalWidth > 0 && i.getBoundingClientRect().height >= 200));
      row(`top photo (${niche})`, ok, ok ? 'photo at the top' : 'no photo at the top', 'a photo ≥ 200 px tall');
      await page.evaluate(() => localStorage.removeItem('sl_brand'));
    }
    const sharp = [];
    page.on('request', (r) => { if (/-lg\.webp/.test(r.url())) sharp.push(r.url()); });
    try {
      // Reveal: nothing on screen starts hidden; after scrolling through, nothing stays hidden.
      await page.goto(at(cfg.home), { waitUntil: 'load' });
      await page.waitForTimeout(300);
      const hiddenOnScreen = await page.evaluate(() => [...document.querySelectorAll('.card,.tile')].filter((el) => { const r = el.getBoundingClientRect(); return r.top < innerHeight && r.bottom > 0 && +getComputedStyle(el).opacity < 0.99; }).length);
      for (let y = 0; y < 30; y++) { const done = await page.evaluate(() => { scrollBy(0, innerHeight * 0.7); return scrollY + innerHeight >= document.documentElement.scrollHeight - 2; }); await page.waitForTimeout(120); if (done) break; }
      await page.waitForTimeout(1200);
      const stuck = await page.evaluate(() => [...document.querySelectorAll('.card,.tile,.rv')].filter((el) => el.offsetParent && +getComputedStyle(el).opacity < 0.99).length);
      const revealed = await page.evaluate(() => document.querySelectorAll('.rv').length);
      row('reveal hides nothing on screen, leaves nothing hidden', hiddenOnScreen === 0 && stuck === 0 && revealed >= 1, `${hiddenOnScreen} hidden at load, ${stuck} still hidden after scrolling, ${revealed} set to reveal`, '0, 0, ≥ 1');
      await page.goto(at(cfg.category), { waitUntil: 'load' });

      // Card photo zooms on hover (mouse only).
      if (!touch) {
        await page.evaluate(() => scrollTo(0, 0));
        await page.hover('.card .ph img');
        await page.waitForTimeout(900);
        const sc = await scaleOf(page, '.card .ph img');
        row('card photo zooms on hover', sc >= 1.05, `scale ${sc}`, '≥ 1.05');
      }

      // Product photo zoom.
      await page.goto(at(cfg.product), { waitUntil: 'load' });
      await page.waitForTimeout(300);
      const before = sharp.length;
      const box = await page.locator('.zoom').boundingBox();
      const img = '.zoom img';
      if (!touch) {
        await page.mouse.move(box.x + box.width * 0.25, box.y + box.height * 0.25);
        await page.mouse.move(box.x + box.width * 0.26, box.y + box.height * 0.26);
        await page.waitForTimeout(600);
        const sc = await scaleOf(page, img); const [zx, zy] = await origin(page);
        await page.mouse.move(box.x + box.width + 200, box.y);
        await page.waitForTimeout(700);
        const back = await scaleOf(page, img);
        row('photo zooms where the mouse is', sc >= 2 && Math.abs(zx - 26) <= 5 && Math.abs(zy - 26) <= 5 && back <= 1.01 && before === 0 && sharp.length === 1,
          `scale ${sc} at ${zx?.toFixed(0)}%/${zy?.toFixed(0)}%, ${back} after leaving, sharp photo: ${before} before, ${sharp.length} after`, '≥ 2 at 26%/26% ± 5, back to 1, loaded on zoom only');
      } else {
        await page.locator('.zoom').scrollIntoViewIfNeeded();
        const b = await page.locator('.zoom').boundingBox();
        const cdp = await context.newCDPSession(page);
        const pt = (x, y) => ({ x: Math.round(x), y: Math.round(y), id: 1, radiusX: 4, radiusY: 4, force: 1 });
        const cx = b.x + b.width / 2, cy = b.y + b.height / 2;
        // A quick tap does not zoom.
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [pt(cx, cy)] });
        await page.waitForTimeout(120);
        const tap = await scaleOf(page, img); // during the tap
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        await page.waitForTimeout(500);
        // Press and hold zooms; sliding pans the photo and leaves the page where it is.
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [pt(cx, cy)] });
        await page.waitForTimeout(650);
        const held = await scaleOf(page, img); const o1 = await origin(page); const y0 = await page.evaluate(() => scrollY);
        for (let i = 1; i <= 6; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [pt(cx - i * 12, cy - i * 15)] }); await page.waitForTimeout(30); }
        await page.waitForTimeout(200);
        const o2 = await origin(page); const y1 = await page.evaluate(() => scrollY);
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        await page.waitForTimeout(700);
        const back = await scaleOf(page, img);
        const panned = o1[1] - o2[1];
        row('tap does not zoom, hold zooms, slide pans', tap <= 1.01 && held >= 2 && panned >= 8 && y1 === y0 && back <= 1.01 && before === 0 && sharp.length === 1,
          `tap ${tap} (at 120 ms), hold ${held}, slide moved the view ${panned.toFixed(0)}% and the page ${y1 - y0} px, release ${back}, sharp photo: ${before} before, ${sharp.length} after`, 'tap 1, hold ≥ 2, view ≥ 8%, page 0 px, release 1, loaded on zoom only');
      }

      // Add to bag answers within 100 ms.
      await page.click(`label.chip:has(input[name=size][value="${cfg.size}"])`);
      const t = await page.evaluate(async () => {
        const btn = document.querySelector('[data-add]'), label = btn.textContent, t0 = performance.now();
        btn.click();
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        const badge = [...document.querySelectorAll('[data-cart-count]')].find((b) => b.getBoundingClientRect().width > 0);
        return { ms: Math.round(performance.now() - t0), changed: btn.textContent !== label, badge: !!badge && badge.getAnimations().length > 0, fly: !!document.querySelector('.fly') };
      });
      row('add to bag answers at once', t.ms <= LIMITS.feedbackMs && t.changed && t.badge && t.fly,
        `${t.ms} ms: button ${t.changed ? 'changed' : 'unchanged'}, badge ${t.badge ? 'animates' : 'still'}, photo ${t.fly ? 'flies' : 'does not fly'}`, `≤ ${LIMITS.feedbackMs} ms, button, badge, photo`);
    } catch (e) {
      row('motion', false, `stopped: ${e.message.split('\n')[0]}`, 'completes');
    }
    await context.close();

    // Reduced motion: no movement at all, the zoom still works.
    const still = await ctx.browser.newContext({ ...VIEWPORTS[vp], reducedMotion: 'reduce' });
    const sp = await still.newPage();
    await sp.goto(at(cfg.category), { waitUntil: 'load' });
    await sp.waitForTimeout(300);
    if (!touch) await sp.hover('.card .ph img');
    await sp.waitForTimeout(600);
    const moving = await sp.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running').length);
    const cardScale = touch ? 1 : await scaleOf(sp, '.card .ph img');
    const rv = await sp.evaluate(() => document.querySelectorAll('.rv').length);
    await sp.goto(at(cfg.product), { waitUntil: 'load' });
    const zb = await sp.locator('.zoom').boundingBox();
    if (touch) await sp.evaluate(() => { const z = document.querySelector('.zoom'); const o = { bubbles: true, pointerType: 'touch', clientX: 100, clientY: 100 }; z.dispatchEvent(new PointerEvent('pointerdown', o)); });
    else await sp.mouse.move(zb.x + zb.width / 2, zb.y + zb.height / 2);
    await sp.waitForTimeout(500);
    const zoomed = await scaleOf(sp, '.zoom img');
    rows.push({ viewport: `${vp} reduced motion`, pass: moving === 0 && cardScale <= 1.01 && rv === 0 && zoomed >= 2, value: `${moving} running animations, card scale ${cardScale}, ${rv} reveal items, zoom ${zoomed}`, limit: '0, 1, 0, zoom ≥ 2' });
    await still.close();
  }
  return rows;
}

// M10: language follows the browser (pt, es, else en), every key used on the
// page exists in every language, choices survive a reload, the theme follows
// the system, and all visible text meets WCAG AA contrast in both themes.
const LOCALES = { en: ['en-US', 'en'], pt: ['pt-BR', 'pt-BR'], es: ['es-AR', 'es'], fr: ['fr-FR', 'en'] };

async function prefsContext(ctx, options) {
  const context = await ctx.browser.newContext({ ...VIEWPORTS.desktop, ...options });
  const page = await context.newPage();
  await page.goto(ctx.url, { waitUntil: 'load' });
  await page.waitForTimeout(300);
  return { context, page };
}

async function lowContrastTexts(page) {
  return page.evaluate(({ normal, large }) => {
    const parse = (c) => {
      const m = c.match(/[\d.]+/g)?.map(Number) ?? [0, 0, 0, 0];
      const k = c.startsWith('color(srgb') ? 255 : 1; // color-mix() computes to color(srgb r g b / a), channels 0–1
      return { r: m[0] * k, g: m[1] * k, b: m[2] * k, a: m.length > 3 ? m[3] : 1 };
    };
    const lum = ({ r, g, b }) => [r, g, b].map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
    const blend = (top, under) => ({ r: top.r * top.a + under.r * (1 - top.a), g: top.g * top.a + under.g * (1 - top.a), b: top.b * top.a + under.b * (1 - top.a), a: 1 });
    const background = (el) => {
      const layers = [];
      for (let e = el; e; e = e.parentElement) {
        const cs = getComputedStyle(e);
        if (cs.backgroundImage !== 'none') return null; // image or gradient: cannot judge
        const c = parse(cs.backgroundColor);
        if (c.a > 0) { layers.push(c); if (c.a >= 1) break; }
      }
      return layers.reverse().reduce((acc, c) => blend(c, acc), { r: 255, g: 255, b: 255, a: 1 });
    };
    const bad = [];
    for (const el of document.querySelectorAll('body *')) {
      if (![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
      const r = el.getBoundingClientRect();
      if (r.width <= 1 || r.height <= 1 || r.right < 0 || !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue; // 1 px: screen-reader-only text
      const cs = getComputedStyle(el);
      const bg = background(el);
      if (!bg) continue;
      const fg = blend(parse(cs.color), bg);
      const [hi, lo] = [lum(fg), lum(bg)].sort((a, b) => b - a);
      const ratio = (hi + 0.05) / (lo + 0.05);
      const size = parseFloat(cs.fontSize);
      const need = size >= 24 || (size >= 18.66 && Number(cs.fontWeight) >= 700) ? large : normal;
      if (ratio < need) bad.push(`"${el.textContent.trim().slice(0, 30)}" ${ratio.toFixed(2)}:1 (needs ${need})`);
    }
    return bad;
  }, { normal: LIMITS.contrastNormal, large: LIMITS.contrastLarge });
}

async function checkPrefs(ctx) { // M10
  const rows = [];
  const row = (viewport, pass, value, limit, detail) => rows.push({ viewport, pass, value, limit, detail });

  for (const [code, [locale, expected]] of ctx.config.themeOnly ? [] : Object.entries(LOCALES)) {
    const { context, page } = await prefsContext(ctx, { locale });
    const lang = await page.evaluate(() => document.documentElement.lang);
    row(`browser ${locale}`, lang === expected, `page language ${lang}`, expected);
    if (code === 'en') {
      const missing = await page.evaluate(() => window.__i18n?.missing() ?? ['assets/i18n.js not loaded']);
      row('all languages', missing.length === 0, `${missing.length} missing translations`, '0', missing.slice(0, 8));
      // Text that would stay English in every language: neither a key nor
      // marked translate="no" (names, addresses, technology lists).
      const untagged = await page.evaluate(() => [...document.querySelectorAll('body *')].filter((el) => {
        if (el.closest('script,style,[data-i18n],[data-i18n-html],[data-i18n-live],[translate="no"]')) return false; // data-i18n-html: a key holding markup; data-i18n-live: built at run time from keys
        if (![...el.childNodes].some((n) => n.nodeType === 3 && /\p{L}/u.test(n.textContent))) return false;
        const r = el.getBoundingClientRect();
        return r.width > 0 && r.height > 0;
      }).map((el) => `${el.tagName.toLowerCase()}: "${el.textContent.trim().slice(0, 40)}"`));
      row('untranslated text', untagged.length === 0, `${untagged.length} texts without a key or translate="no"`, '0', untagged.slice(0, 8));
      const select = page.locator('#lang');
      if (await select.count()) {
        await select.selectOption('es');
        await page.waitForTimeout(600); // the page may reload itself on the change
        await page.goto(page.url(), { waitUntil: 'load' });
        const kept = await page.evaluate(() => document.documentElement.lang);
        row('language choice', kept === 'es', `after choosing ES and reloading: ${kept}`, 'es');
        if (ctx.config.resumeLink) {
          const href = await page.locator(ctx.config.resumeLink).first().evaluate((a) => new URL(a.href).pathname).catch(() => null);
          row('resume link, ES chosen', href === RESUME_FILES.es, href ?? `no ${ctx.config.resumeLink}`, RESUME_FILES.es);
        }
      } else row('language choice', false, 'no #lang selector', 'present');
    }
    await context.close();
  }

  if (ctx.config.resumeLink && !ctx.config.themeOnly) rows.push(...await resumeLinkRows(ctx, ctx.config.resumeLink));

  for (const scheme of ['light', 'dark']) {
    const { context, page } = await prefsContext(ctx, { colorScheme: scheme });
    const dark = () => page.evaluate(() => {
      const m = getComputedStyle(document.body).backgroundColor.match(/[\d.]+/g).map(Number);
      return (0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2]) / 255 < 0.5;
    });
    row(`system ${scheme}`, (await dark()) === (scheme === 'dark'), `page is ${(await dark()) ? 'dark' : 'light'}`, scheme);
    const bad = await lowContrastTexts(page);
    row(`${scheme} theme`, bad.length === 0, `${bad.length} texts below AA contrast`, '0', bad.slice(0, 8));
    if (scheme === 'light') {
      const btn = page.locator('#theme');
      if (await btn.count()) {
        await btn.click();
        await page.reload({ waitUntil: 'load' });
        const now = await dark();
        row('theme choice', now, `after the toggle and a reload the page is ${now ? 'dark' : 'light'}`, 'dark');
        const flipped = await lowContrastTexts(page);
        row('toggled dark theme', flipped.length === 0, `${flipped.length} texts below AA contrast`, '0', flipped.slice(0, 8));
      } else row('theme choice', false, 'no #theme button', 'present');
    }
    await context.close();
  }
  // Pages with several palettes (the shop): every palette, light and dark, at AA.
  for (const scheme of ctx.config.palettes ? ['light', 'dark'] : []) {
    const { context, page } = await prefsContext(ctx, { colorScheme: scheme, reducedMotion: 'reduce' });
    for (const pal of ctx.config.palettes) {
      await page.evaluate((p) => { document.documentElement.dataset.pal = p; }, pal);
      await page.waitForTimeout(350); // colour transitions
      const bad = await lowContrastTexts(page);
      row(`palette ${pal}, ${scheme}`, bad.length === 0, `${bad.length} texts below AA contrast`, '0', bad.slice(0, 8));
    }
    await context.close();
  }
  return rows;
}

// M11: decoration is a tonal relief of the page background (no accent
// colour): same hue, a lightness step within the band, little extra chroma.
async function checkRelief(ctx) { // M11
  const rows = [];
  for (const scheme of ['light', 'dark']) {
    const { context, page } = await prefsContext(ctx, { colorScheme: scheme });
    const colors = await page.evaluate(() => ({
      relief: getComputedStyle(document.documentElement).getPropertyValue('--relief').trim(),
      background: getComputedStyle(document.body).backgroundColor,
    }));
    await context.close();
    if (!colors.relief) { rows.push({ viewport: scheme, pass: false, value: 'no --relief colour', limit: 'present' }); continue; }
    for (const r of measureRelief({ ...colors, dark: scheme === 'dark' })) {
      rows.push({ viewport: `${scheme} ${r.name}`, pass: r.pass, value: `${colors.relief}: ${r.value.toFixed(3)}`, limit: r.limit });
    }
  }
  return rows;
}

// M12: on wide screens the hero's decoration ends on the content's right
// edge (the header's), shadows included: nothing pokes out past the column.
async function checkAlignment(ctx) { // M12
  const { edge, items } = ctx.config.align ?? {};
  if (!edge) return [{ viewport: '-', pass: false, value: 'page has no align config', limit: 'config' }];
  const rows = [];
  for (const width of [1100, 1366, 1920]) {
    const context = await ctx.browser.newContext({ viewport: { width, height: 900 } });
    const page = await context.newPage();
    await page.goto(ctx.url, { waitUntil: 'load' });
    const found = await page.evaluate(({ edge, items }) => {
      const rightOf = (el) => {
        const r = el.getBoundingClientRect();
        // Solid offset shadows paint outside the box: add the largest x offset.
        const shadow = getComputedStyle(el).boxShadow;
        const offsets = shadow === 'none' ? [0] : [...shadow.matchAll(/(-?[\d.]+)px\s+(-?[\d.]+)px/g)].map((m) => Number(m[1]));
        return r.right + Math.max(0, ...offsets);
      };
      const limit = document.querySelector(edge).getBoundingClientRect().right;
      return { limit, items: items.map((sel) => ({ sel, right: rightOf(document.querySelector(sel)) })) };
    }, { edge, items });
    await context.close();
    for (const it of found.items) {
      const gap = it.right - found.limit;
      rows.push({ viewport: `${width}px ${it.sel}`, pass: Math.abs(gap) <= 1, value: `right edge ${gap >= 0 ? '+' : ''}${Math.round(gap)} px from the content edge`, limit: '±1 px' });
    }
  }
  return rows;
}

// M13: speed per window of binMs from a [time, scrollY] log, and the largest change
// between neighbouring windows as a share of the top speed. Windows (not single
// frames) keep whole-pixel scroll rounding from passing for a jerk.
function easeProfile(log, binMs) {
  if (!log || log.length < 2) return { cruise: 0, worst: 0 };
  const t0 = log[0][0];
  const end = log[log.length - 1][0];
  const at = (t) => { // scrollY at time t, linear between frames
    let i = 1; while (i < log.length - 1 && log[i][0] < t) i += 1;
    const [ta, ya] = log[i - 1], [tb, yb] = log[i];
    return tb === ta ? yb : ya + ((yb - ya) * (t - ta)) / (tb - ta);
  };
  const v = [];
  for (let t = t0; t + binMs <= end; t += binMs) v.push((at(t + binMs) - at(t)) / binMs);
  const cruise = Math.max(0, ...v);
  let worst = 0;
  for (let i = 1; i < v.length; i += 1) worst = Math.max(worst, Math.abs(v[i] - v[i - 1]));
  return { cruise, worst: cruise > 0 ? worst / cruise : 0 };
}

// M13: the story player. The page up to the free zone is one video: the play
// button is always on screen, the page starts paused, Play or any scroll starts
// the video (scrolling never moves the page itself there), a click on a control
// pauses it, it clicks the demo buttons in turn, it stops at the free zone, the
// free zone scrolls natively and the seek bar jumps.
async function checkPlayer(ctx) { // M13
  const cfg = ctx.config.player;
  if (!cfg) return [{ viewport: '-', pass: false, value: 'page has no player config', limit: 'config' }];
  const rows = [];
  const state = (page) => page.evaluate((sel) => document.querySelector(sel)?.dataset.state ?? 'missing', cfg.button);
  const scrollYOf = (page) => page.evaluate(() => scrollY);
  const topOf = (page, sel) => page.evaluate((sel) => document.querySelector(sel).getBoundingClientRect().top + scrollY, sel);
  const jump = (page, y) => page.evaluate((y) => scrollTo({ top: y, behavior: 'instant' }), y);
  const ensure = async (page, want) => { if ((await state(page)) !== want) await page.click(cfg.button, { force: true }); };
  const watchScroll = (page, ms) => page.evaluate((ms) => new Promise((resolve) => {
    const ys = []; const t0 = performance.now();
    const tick = () => { ys.push(scrollY); if (performance.now() - t0 < ms) requestAnimationFrame(tick); else resolve(ys); };
    tick();
  }), ms);
  // A point the visitor could scroll over that is not a control or the player.
  const freePoint = (page) => page.evaluate((btn) => {
    const player = document.querySelector(btn).parentElement;
    for (let y = innerHeight * 0.3; y < innerHeight * 0.7; y += 20) {
      for (let x = 10; x < innerWidth - 10; x += 20) {
        const el = document.elementFromPoint(x, y);
        if (el && !player.contains(el) && !el.closest('a,button,input,select,textarea,label,summary,canvas')) return { x, y };
      }
    }
    return { x: 10, y: innerHeight / 2 };
  }, cfg.button);
  const swipe = async (page, pt, dy) => { // a one-finger swipe; dy > 0 scrolls down
    const cdp = await page.context().newCDPSession(page);
    const at = (y) => [{ x: pt.x, y }];
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: at(pt.y) });
    for (let i = 1; i <= 5; i += 1) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: at(pt.y - (dy * i) / 5) });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await cdp.detach();
  };

  for (const vp of Object.keys(VIEWPORTS)) {
    const row = (name, pass, value, limit) => rows.push({ viewport: `${vp} ${name}`, pass, value, limit });

    // 1. Always visible, uncovered and big enough, from the top to the end.
    {
      const { context, page } = await openPage(ctx.browser, ctx.url, vp);
      const max = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
      const bad = [];
      let smallest = Infinity;
      for (let i = 0; i < LIMITS.playerPositions; i += 1) {
        const frac = i / (LIMITS.playerPositions - 1);
        await jump(page, Math.round(max * frac));
        await page.waitForTimeout(250);
        const r = await page.evaluate((sel) => {
          const el = document.querySelector(sel);
          if (!el) return { ok: false, why: 'missing' };
          const b = el.getBoundingClientRect();
          const size = Math.min(b.width, b.height);
          if (!el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return { ok: false, why: 'hidden', size };
          if (b.top < 0 || b.left < 0 || b.bottom > innerHeight || b.right > innerWidth) return { ok: false, why: 'off screen', size };
          const hit = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2);
          if (!hit || !(hit === el || el.contains(hit))) return { ok: false, why: `covered by ${hit ? hit.tagName.toLowerCase() + (hit.id ? '#' + hit.id : '') : 'nothing'}`, size };
          return { ok: true, size };
        }, cfg.button);
        if (r.size !== undefined) smallest = Math.min(smallest, r.size);
        if (!r.ok) bad.push(`${Math.round(frac * 100)}%: ${r.why}`);
      }
      await context.close();
      row('button visible', bad.length === 0, bad.length ? bad.join('; ') : `visible and on top at ${LIMITS.playerPositions} positions`, '0 failing positions');
      row('button size', smallest >= LIMITS.playerMinPx, `${Number.isFinite(smallest) ? Math.round(smallest) : '-'} px`, `≥ ${LIMITS.playerMinPx} px`);
    }

    // 2. Starts paused, with and without reduced motion.
    for (const reduced of [false, true]) {
      const context = await ctx.browser.newContext({ ...VIEWPORTS[vp], reducedMotion: reduced ? 'reduce' : 'no-preference' });
      const page = await context.newPage();
      await page.goto(ctx.url, { waitUntil: 'load' });
      await page.waitForTimeout(LIMITS.idleMs);
      const y = await scrollYOf(page);
      const st = await state(page);
      await context.close();
      row(`starts paused${reduced ? ' (reduced motion)' : ''}`, y === 0 && st === 'paused', `scrollY ${Math.round(y)}, state ${st} after ${LIMITS.idleMs} ms`, 'scrollY 0, paused');
    }

    const { context, page } = await openPage(ctx.browser, ctx.url, vp);

    // 3. Play from the top moves the page within the first stage's clock.
    {
      await jump(page, 0);
      const limit = cfg.startHoldMs + LIMITS.startSlackMs;
      await page.click(cfg.button);
      const started = Date.now();
      let moved = null;
      while (Date.now() - started < limit + 2000) {
        if ((await scrollYOf(page)) > 0) { moved = Date.now() - started; break; }
        await sleep(50);
      }
      row('play moves the page', moved !== null && moved <= limit, moved === null ? 'did not move' : `moved after ${moved} ms`, `≤ ${limit} ms`);
    }

    // 4. Inside the video, scrolling starts (or keeps) playback instead of moving the page.
    const inputs = ['wheel down', 'wheel up', 'key ArrowDown', ...(vp === 'mobile' ? ['swipe up'] : [])];
    for (const input of inputs) {
      await ensure(page, 'paused');
      const start = await topOf(page, cfg.movingAt);
      await jump(page, start + 200);
      await page.waitForTimeout(150);
      const pt = await freePoint(page);
      await page.mouse.move(pt.x, pt.y);
      // Tally what the page's own scripts scroll (the video), so the rest is what the
      // input itself moved. Each scripted scroll counts as target minus where the page
      // stood just before it. (Estimating the video from its later speed overcounted
      // while it eases in from rest: 28-30 px on a phone swipe that moved 0 px.)
      await page.evaluate(() => {
        if (!window.__scriptedScroll) {
          const own = window.scrollTo.bind(window);
          window.scrollTo = (...a) => {
            const before = window.scrollY;
            own(...a);
            window.__scriptedScroll.px += window.scrollY - before;
          };
        }
        window.__scriptedScroll = { px: 0 };
      });
      const y0 = await scrollYOf(page);
      const t0 = Date.now();
      if (input === 'wheel down') await page.mouse.wheel(0, LIMITS.scrollInputPx);
      else if (input === 'wheel up') await page.mouse.wheel(0, -LIMITS.scrollInputPx);
      else if (input === 'swipe up') await swipe(page, pt, LIMITS.scrollInputPx);
      else await page.keyboard.press('ArrowDown');
      await page.waitForTimeout(LIMITS.pauseMs);
      const st = await state(page);
      // What the input itself moved: the displacement minus the video's own scrolling
      // meanwhile (a simulated swipe takes a few hundred ms while the video already runs).
      // Both read in one go, so no frame of the video falls between them.
      const { y: y1, px: videoPx } = await page.evaluate(() => ({ y: window.scrollY, px: window.__scriptedScroll.px }));
      const jumpPx = Math.abs(y1 - y0 - videoPx);
      await page.waitForTimeout(Math.max(0, 1000 - (Date.now() - t0)));
      const advanced = (await scrollYOf(page)) - y0;
      row(`${input} plays`, st === 'playing' && jumpPx <= LIMITS.scrollJumpPx && advanced >= LIMITS.playAdvancePx,
        `state ${st} after ${LIMITS.pauseMs} ms, input moved the page ${Math.round(jumpPx)} px, ${Math.round(advanced)} px after 1 s`,
        `playing, ≤ ${LIMITS.scrollJumpPx} px, ≥ ${LIMITS.playAdvancePx} px`);
    }

    // 4b. On touch screens a sideways swipe on a strip inside the video scrolls the strip, not the video.
    if (vp === 'mobile' && cfg.sideStrip) {
      await ensure(page, 'paused');
      await jump(page, (await topOf(page, cfg.sideStripAt ?? cfg.movingAt)) + 200);
      await page.waitForTimeout(900); // the strip may fade in
      const strip = await page.evaluate((sel) => { const el = document.querySelector(sel); const r = el.getBoundingClientRect(); return { x: r.left + r.width * 0.8, y: r.top + r.height / 2, left: el.scrollLeft, room: el.scrollWidth - el.clientWidth }; }, cfg.sideStrip);
      const y0 = await scrollYOf(page);
      const cdp = await page.context().newCDPSession(page);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: strip.x, y: strip.y }] });
      for (let i = 1; i <= 8; i += 1) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: strip.x - 25 * i, y: strip.y }] });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await cdp.detach();
      await page.waitForTimeout(600);
      const left = await page.evaluate((sel) => document.querySelector(sel).scrollLeft, cfg.sideStrip);
      const st = await state(page);
      const moved = Math.abs((await scrollYOf(page)) - y0);
      row('sideways swipe scrolls the strip', strip.room > 0 && left - strip.left >= 50 && st === 'paused' && moved <= 1,
        strip.room > 0 ? `strip moved ${Math.round(left - strip.left)} px, page moved ${Math.round(moved)} px, state ${st}` : `${cfg.sideStrip} cannot scroll sideways`,
        '≥ 50 px, page still, paused');
    }

    // 5. A click on a control pauses at once and the page holds still.
    {
      await ensure(page, 'paused');
      const y = await page.evaluate((sel) => { const r = document.querySelector(sel).getBoundingClientRect(); return r.top + r.height / 2 + scrollY - innerHeight * 0.6; }, cfg.clickTarget);
      await jump(page, y);
      await page.waitForTimeout(150);
      await page.click(cfg.button, { force: true });
      await page.waitForTimeout(300);
      const c = await page.evaluate((sel) => { const r = document.querySelector(sel).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, cfg.clickTarget);
      const was = await state(page);
      await page.mouse.click(c.x, c.y);
      await page.waitForTimeout(LIMITS.pauseMs);
      const st = await state(page);
      const ys = await watchScroll(page, LIMITS.stillMs);
      const drift = Math.max(...ys) - Math.min(...ys);
      row('click on a control pauses', was === 'playing' && st === 'paused' && drift <= 1, `was ${was}; state ${st} after ${LIMITS.pauseMs} ms, then moved ${Math.round(drift)} px in ${LIMITS.stillMs} ms`, 'paused, ≤ 1 px');
    }

    // 6. The video clicks each demo button in order, each visibly pressed, while it is on screen.
    {
      await ensure(page, 'paused');
      const first = await topOf(page, cfg.demoButtons);
      await jump(page, Math.max(0, first - (await page.evaluate(() => innerHeight))));
      await page.waitForTimeout(150);
      await page.evaluate((sel) => {
        window.__m13 = [];
        document.querySelectorAll(sel).forEach((b, i) => b.addEventListener('click', () => {
          const r = b.getBoundingClientRect();
          window.__m13.push({ i, pressed: b.classList.contains('pressed'), onScreen: r.top >= 0 && r.bottom <= innerHeight });
        }));
      }, cfg.demoButtons);
      const count = await page.evaluate((sel) => document.querySelectorAll(sel).length, cfg.demoButtons);
      await page.click(cfg.button, { force: true });
      const started = Date.now();
      let clicks = [];
      while (Date.now() - started < LIMITS.demoMs) {
        clicks = await page.evaluate(() => window.__m13);
        if (clicks.length >= count) break;
        await sleep(200);
      }
      const inOrder = clicks.length === count && count > 0 && clicks.every((c, k) => c.i === k);
      const ok = inOrder && clicks.every((c) => c.pressed && c.onScreen);
      row('demo buttons clicked', ok, `${clicks.length}/${count} clicked${clicks.length ? ` (order ${clicks.map((c) => c.i).join(',')}, pressed ${clicks.filter((c) => c.pressed).length}, on screen ${clicks.filter((c) => c.onScreen).length})` : ''}`, `all ${count || 'demo'} in order, pressed, on screen, ≤ ${LIMITS.demoMs / 1000} s`);
    }

    // 7. The video stops with the free zone at the top, and stays there.
    {
      await ensure(page, 'paused');
      const free = await topOf(page, cfg.freeFrom);
      const h = await page.evaluate(() => innerHeight);
      await jump(page, free - h * 0.5);
      await page.waitForTimeout(150);
      await page.evaluate(() => { // log scroll position per frame, from rest to rest
        window.__m13ease = [];
        const log = (t) => { window.__m13ease.push([t, scrollY]); if (!window.__m13easeStop) requestAnimationFrame(log); };
        window.__m13easeStop = false; requestAnimationFrame(log);
      });
      await page.click(cfg.button, { force: true });
      for (let i = 0; i < 20 && (await state(page)) !== 'playing'; i += 1) await sleep(50); // the state shows on the next frame
      const limit = 2500 + LIMITS.startSlackMs;
      const started = Date.now();
      let stopped = null;
      while (Date.now() - started < limit + 4000) {
        if ((await state(page)) === 'paused') { stopped = Date.now() - started; break; }
        await sleep(50);
      }
      await page.waitForTimeout(200);
      const top = await page.evaluate((sel) => document.querySelector(sel).getBoundingClientRect().top, cfg.freeFrom);
      const ys = await watchScroll(page, LIMITS.stillMs);
      const drift = Math.max(...ys) - Math.min(...ys);
      // 7b. It speeds up from rest and brakes into the stop: no jump to full speed, no hard stop.
      const log = await page.evaluate(() => { window.__m13easeStop = true; return window.__m13ease; });
      const ease = easeProfile(log, LIMITS.easeBinMs);
      row('motion eases in and out', ease.cruise > 0 && ease.worst <= LIMITS.easeStep,
        ease.cruise > 0 ? `largest speed change ${Math.round(ease.worst * 100)}% of full speed per ${LIMITS.easeBinMs} ms (full ${round(ease.cruise * 1000)} px/s)` : 'the page did not move',
        `≤ ${Math.round(LIMITS.easeStep * 100)}%`);
      row('video stops at the free zone', stopped !== null && stopped <= limit && Math.abs(top) <= 2 && drift <= 1,
        stopped === null ? `still playing after ${limit + 4000} ms, ${cfg.freeFrom} top ${Math.round(top)} px` : `stopped after ${stopped} ms with ${cfg.freeFrom} top at ${Math.round(top)} px, then moved ${Math.round(drift)} px`,
        `≤ ${limit} ms, ± 2 px, still`);
    }

    // 8. In the free zone the wheel scrolls the page natively.
    {
      await ensure(page, 'paused');
      const free = await topOf(page, cfg.freeFrom);
      const h = await page.evaluate(() => innerHeight);
      await jump(page, free + h * 0.5);
      await page.waitForTimeout(200);
      const pt = await freePoint(page);
      await page.mouse.move(pt.x, pt.y);
      const y0 = await scrollYOf(page);
      await page.mouse.wheel(0, 200);
      await page.waitForTimeout(500);
      const moved = (await scrollYOf(page)) - y0;
      const st = await state(page);
      row('free zone scrolls', moved >= 150 && st === 'paused', `a 200 px wheel moved the page ${Math.round(moved)} px, state ${st}`, '≥ 150 px, paused');
    }

    // 9. Clicking the middle of the bar seeks to the middle of the page.
    {
      await ensure(page, 'paused');
      const box = await page.locator(cfg.seek).boundingBox();
      await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
      await page.waitForTimeout(300);
      const frac = await page.evaluate(() => scrollY / (document.documentElement.scrollHeight - innerHeight));
      row('seek to 50%', Math.abs(frac - 0.5) <= LIMITS.seekTolerance, `landed at ${round(frac * 100)}%`, `50% ± ${LIMITS.seekTolerance * 100}%`);
    }
    await context.close();
  }
  return rows;
}

// ---------------------------------------------------------------- shop checks

function fetchText(url) {
  return new Promise((resolve) => {
    (url.startsWith('https:') ? https : http).get(url, (res) => { // https: checks against the live site
      let body = '';
      res.setEncoding('utf8');
      res.on('data', (d) => { body += d; });
      res.on('end', () => resolve({ status: res.statusCode, body, location: res.headers.location }));
    }).on('error', () => resolve({ status: 0, body: '' }));
  });
}
const attr = (tag, name) => (tag.match(new RegExp(`\\s${name}="([^"]*)"`, 'i')) ?? [])[1];
const decodeHtml = (s) => s.replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

// M14: the shop is built to be indexed. Crawls every internal link under the
// shop's root from the static HTML (what a crawler sees, no JavaScript).
async function checkShopSeo(ctx) { // M14
  const cfg = ctx.config.seo;
  if (!cfg) return [{ viewport: '-', pass: false, value: 'page has no seo config', limit: 'config' }];
  const base = new URL(ctx.url).origin;
  const root = new URL(ctx.url).pathname;
  const seen = new Map();
  const queue = [root];
  while (queue.length && seen.size < 400) {
    const p = queue.shift();
    if (seen.has(p)) continue;
    let res = await fetchText(base + p);
    if (res.status === 301 && res.location) res = await fetchText(base + res.location);
    const page = { status: res.status, html: res.body };
    seen.set(p, page);
    if (res.status !== 200 || !/<html/i.test(res.body)) continue;
    for (const [, href] of res.body.matchAll(/<a\s[^>]*href="([^"#]*)(?:#[^"]*)?"/gi)) {
      if (!href) continue;
      const u = new URL(decodeHtml(href), base + p);
      if (u.origin !== base || !u.pathname.startsWith(root) || u.search) continue;
      if (!seen.has(u.pathname)) queue.push(u.pathname);
    }
  }
  const rows = [];
  const row = (name, bad, limit, detail = bad) => rows.push({ viewport: name, pass: bad.length === 0, value: bad.length ? `${bad.length} problems` : 'ok', limit, detail: detail.slice(0, 10) });

  const broken = [...seen].filter(([, v]) => v.status !== 200).map(([p, v]) => `${p} → ${v.status}`);
  row('internal links answer 200', broken, `0 of ${seen.size} links broken`);

  const pages = [...seen].filter(([, v]) => v.status === 200 && /<html/i.test(v.html)).map(([p, v]) => {
    const h = v.html;
    const head = h.slice(0, h.indexOf('</head>') + 1 || undefined);
    const metaDesc = head.match(/<meta\s+name="description"[^>]*>/i)?.[0];
    const robots = head.match(/<meta\s+name="robots"[^>]*>/i)?.[0];
    const canon = head.match(/<link\s+rel="canonical"[^>]*>/i)?.[0];
    const ld = [...h.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => { try { return JSON.parse(m[1]); } catch { return { invalid: true }; } });
    return {
      p, h,
      title: decodeHtml(head.match(/<title>([^<]*)<\/title>/i)?.[1] ?? ''),
      desc: metaDesc ? decodeHtml(attr(metaDesc, 'content') ?? '') : '',
      noindex: !!robots && /noindex/i.test(attr(robots, 'content') ?? ''),
      canonical: canon ? attr(canon, 'href') : null,
      h1: (h.match(/<h1[\s>]/gi) ?? []).length,
      lang: /<html[^>]*\slang="[a-z]{2}/i.test(h),
      ld,
      imgsWithoutAlt: (h.match(/<img\b(?![^>]*\salt=)[^>]*>/gi) ?? []).length,
    };
  });
  const indexable = pages.filter((x) => !x.noindex);
  const count = (key) => indexable.reduce((m, x) => m.set(x[key], (m.get(x[key]) ?? 0) + 1), new Map());
  const titles = count('title');
  const descs = count('desc');
  row('titles: present, ≤ 60 chars, unique', indexable.filter((x) => !x.title || x.title.length > 60 || titles.get(x.title) > 1).map((x) => `${x.p}: "${x.title}" (${x.title.length})`), 'every indexable page');
  row('descriptions: 50–160 chars, unique', indexable.filter((x) => x.desc.length < 50 || x.desc.length > 160 || descs.get(x.desc) > 1).map((x) => `${x.p}: ${x.desc.length} chars`), 'every indexable page');
  row('canonical is the page itself', indexable.filter((x) => !x.canonical || new URL(x.canonical).pathname !== x.p || (cfg.origin && !x.canonical.startsWith(cfg.origin))).map((x) => `${x.p}: ${x.canonical}`), `absolute ${cfg.origin ?? ''} URL`);
  row('one h1 and a lang', indexable.filter((x) => x.h1 !== 1 || !x.lang).map((x) => `${x.p}: ${x.h1} h1, lang ${x.lang}`), 'every indexable page');
  row('images have alt', pages.filter((x) => x.imgsWithoutAlt).map((x) => `${x.p}: ${x.imgsWithoutAlt} without alt`), '0 images without alt');

  const productPages = indexable.filter((x) => new RegExp(cfg.productPath).test(x.p));
  const ldProblems = [];
  for (const x of productPages) {
    const prod = x.ld.find((o) => o['@type'] === 'Product');
    const crumbs = x.ld.find((o) => o['@type'] === 'BreadcrumbList');
    const missing = !prod ? ['Product'] : ['name', 'image', 'description', 'sku', 'brand'].filter((k) => !prod[k]);
    const offer = prod?.offers;
    if (prod && !(offer && Number(offer.price) > 0 && offer.priceCurrency && /schema\.org\/(InStock|OutOfStock|PreOrder)/.test(offer.availability ?? ''))) missing.push('offers (price, currency, availability)');
    if (!crumbs) missing.push('BreadcrumbList');
    if (missing.length) ldProblems.push(`${x.p}: missing ${missing.join(', ')}`);
  }
  if (!productPages.length) ldProblems.push(`no page matches ${cfg.productPath}`);
  row(`product structured data (${productPages.length} pages)`, ldProblems, 'Product with offers + BreadcrumbList');

  const sm = await fetchText(base + cfg.sitemap);
  const listed = sm.status === 200 ? [...sm.body.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname) : [];
  const sitemapBad = [];
  if (sm.status !== 200) sitemapBad.push(`${cfg.sitemap} → ${sm.status}`);
  for (const x of indexable) if (!listed.includes(x.p)) sitemapBad.push(`indexable but not listed: ${x.p}`);
  for (const p of listed) {
    const page = pages.find((x) => x.p === p);
    if (!page) { const r = await fetchText(base + p); sitemapBad.push(`listed but ${r.status === 200 ? 'not linked from the shop' : `answers ${r.status}`}: ${p}`); } else if (page.noindex) sitemapBad.push(`listed but noindex: ${p}`);
  }
  row(`sitemap lists exactly the indexable pages (${listed.length})`, sitemapBad, `${indexable.length} indexable pages`);

  const mustHide = [];
  for (const p of cfg.noindex ?? []) { // pages reached only by forms or scripts are fetched directly
    const x = pages.find((y) => y.p === p);
    const html = x ? x.h : (await fetchText(base + p)).body;
    const robots = html.slice(0, html.indexOf('</head>')).match(/<meta\s+name="robots"[^>]*>/i)?.[0];
    if (!robots || !/noindex/i.test(attr(robots, 'content') ?? '')) mustHide.push(p);
  }
  row('private pages are noindex', mustHide.map((p) => `${p} is indexable or missing`), (cfg.noindex ?? []).join(', '));
  return rows;
}

// M15: the shopping flow works on the visitor's device, end to end.
async function checkShopFlow(ctx) { // M15
  const cfg = ctx.config.flow;
  if (!cfg) return [{ viewport: '-', pass: false, value: 'page has no flow config', limit: 'config' }];
  const base = new URL(ctx.url);
  const at = (p) => new URL(p, base).href;
  const brl = (n) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const data = JSON.parse((await fetchText(new URL(cfg.data, base).href)).body);
  const rows = [];
  for (const vp of Object.keys(VIEWPORTS)) {
    const row = (name, pass, value, limit) => rows.push({ viewport: `${vp} ${name}`, pass, value, limit });
    const context = await ctx.browser.newContext({ ...VIEWPORTS[vp], locale: 'pt-BR' }); // the order text and e-mail checked below are the pt-BR ones
    await context.addInitScript(() => { window.open = (url) => { sessionStorage.setItem('__m15_opened', url); return null; }; }); // survives the move to the order page
    const emails = await catchEmails(context);
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    const badge = () => page.evaluate(() => { const b = document.querySelector('[data-cart-count]'); return b && !b.hidden ? Number(b.textContent) : 0; });
    try {
      // Log in: name and e-mail, no password anywhere.
      await page.goto(at(cfg.login));
      const passwordFields = await page.locator('input[type=password]').count();
      await page.fill('[data-login] [name=name]', 'Ana Teste');
      await page.fill('[data-login] [name=email]', 'ana@example.com');
      await Promise.all([page.waitForURL(/account/), page.click('[data-login] [type=submit]')]);
      row('login shows the name', (await page.locator('[data-profile-name]').innerText()) === 'Ana Teste' && passwordFields === 0, `name shown, ${passwordFields} password fields`, 'name shown, 0 password fields');

      // Add to cart from the product page.
      await page.goto(at(cfg.product));
      const price = Number(await page.getAttribute('[data-product]', 'data-price'));
      const name = (await page.locator('h1').innerText()).trim();
      await page.click(`label.chip:has(input[name=size][value="${cfg.size}"])`);
      const t0 = Date.now();
      await page.click('[data-add]');
      let n = 0;
      while (Date.now() - t0 < 2000 && (n = await badge()) !== 1) await sleep(20);
      const ms = Date.now() - t0;
      row('add to cart updates the count', n === 1 && ms <= 300, `count ${n} after ${ms} ms`, '1 within 300 ms');
      await page.reload();
      row('cart survives a reload', (await badge()) === 1, `count ${await badge()} after reload`, '1');

      // Cart totals.
      await page.goto(at(cfg.cart));
      const sub1 = await page.locator('[data-subtotal]').innerText();
      await page.click('[data-line-step="1"]');
      await page.waitForTimeout(150);
      const sub2 = await page.locator('[data-subtotal]').innerText();
      const qty = Number(await page.inputValue('[data-line-qty]'));
      const norm = (s) => s.replace(/\s/g, ' ');
      row('cart total = price × qty', norm(sub1) === norm(brl(price)) && norm(sub2) === norm(brl(price * 2)) && qty === 2,
        `qty 1: ${norm(sub1)}, qty ${qty}: ${norm(sub2)}`, `${brl(price)}, then ${brl(price * 2)}`);

      // Checkout: empty required fields are refused; then the WhatsApp message carries everything.
      await page.goto(at(cfg.checkout));
      for (const f of ['name', 'phone', 'cep', 'street', 'number', 'district', 'city']) await page.fill(`[data-checkout] [name=${f}]`, '');
      await page.click('[data-checkout] [type=submit]');
      await page.waitForTimeout(300);
      const stayed = page.url().includes('/checkout/');
      const invalid = await page.locator('[data-checkout] [aria-invalid=true]').count();
      row('checkout refuses empty fields', stayed && invalid >= 5, `stayed: ${stayed}, ${invalid} fields marked`, 'stays, ≥ 5 marked');
      const fill = { name: 'Ana Teste', phone: '(48) 99999-0000', email: 'ana@example.com', cep: '88000-000', street: 'Rua das Flores', number: '10', district: 'Centro', city: 'Florianópolis / SC' };
      for (const [k, v] of Object.entries(fill)) await page.fill(`[data-checkout] [name=${k}]`, v);
      const color = await page.evaluate(() => JSON.parse(localStorage.getItem('sl_cart'))?.[0]?.color);
      await Promise.all([page.waitForURL(/order/), page.click('[data-checkout] [type=submit]')]);
      const href = await page.getAttribute('[data-wa-link]', 'href');
      const opened = await page.evaluate(() => sessionStorage.getItem('__m15_opened'));
      const text = href ? decodeURIComponent(new URL(href).searchParams.get('text') ?? '') : '';
      const sub = price * 2;
      const ship = sub >= 299 ? 0 : 19.9;
      const want = [name, `tam. ${cfg.size}`, `cor ${data.colors[color]?.name}`, '2×', `Total: ${brl(sub + ship)}`];
      const missing = want.filter((w) => !norm(text).includes(norm(w)));
      row('WhatsApp message has every item and the total', !!href && /^https:\/\/wa\.me\//.test(href) && missing.length === 0,
        href ? (missing.length ? `missing: ${missing.join(' | ')}` : `wa.me link with ${want.length} expected parts`) : 'no WhatsApp link', want.join(' | '));
      row('WhatsApp opens on submit', opened === href, opened ? 'opened the same link' : 'nothing opened', 'window.open(link)');
      const orderNo = new URL(page.url()).searchParams.get('id');
      const mail = emailVerdict(emails, fill.email, [orderNo, name, brl(sub + ship), 'nada será cobrado'], 'pt');
      const told = await page.locator('[data-email-status]').isVisible() && (await page.locator('[data-email-status]').innerText()).includes(fill.email);
      row('confirmation e-mail', mail.pass && told, `${mail.value}; order page ${told ? 'says it was sent' : 'says nothing'}`, `1 e-mail to ${fill.email} with the order, total, demo notice, portfolio, résumé; bcc owner`);

      // The order is in the account; device storage holds no password; log out clears the profile.
      const orderId = new URL(page.url()).searchParams.get('id');
      await page.goto(at(cfg.account));
      const listed = await page.locator(`[data-order-row="${orderId}"]`).count();
      row('order listed in the account', listed === 1, `${listed} rows for ${orderId}`, '1');
      const stored = await page.evaluate(() => JSON.stringify({ local: { ...localStorage }, session: { ...sessionStorage }, cookie: document.cookie }));
      row('no password stored', !/pass(word)?|senha/i.test(stored), /pass(word)?|senha/i.test(stored) ? 'found' : `${stored.length} bytes checked`, 'none');
      await page.click('[data-logout]');
      await page.waitForLoadState('load');
      const profile = await page.evaluate(() => localStorage.getItem('sl_profile'));
      row('log out clears the profile', profile === null && await page.locator('[data-signed-out]').isVisible(), `profile ${profile === null ? 'removed' : 'kept'}`, 'removed, signed-out view');

      // Category size filters show exactly the products that have the size.
      const catSlug = cfg.category.match(/c\/([^/]+)\//)[1];
      for (const filterSize of cfg.filterSizes) {
        await page.goto(at(cfg.category));
        const expected = data.products.filter((p) => p.category === catSlug && p.sizes.includes(filterSize)).map((p) => p.slug).sort();
        if (await page.locator('[data-filter-box]:not([open]) > summary').isVisible().catch(() => false)) await page.click('[data-filter-box] > summary'); // phones: open the filters first
        await page.click(`.filters label.chip:has(input[name=size][value="${filterSize}"])`);
        await page.waitForTimeout(150);
        const shown = (await page.$$eval('[data-list] .card', (cs) => cs.filter((c) => !c.hidden).map((c) => c.dataset.slug))).sort();
        row(`size filter ${filterSize}`, JSON.stringify(shown) === JSON.stringify(expected), `${shown.length} shown: ${shown.join(', ')}`, `${expected.length}: ${expected.join(', ')}`);
      }
    } catch (e) {
      row('flow', false, `stopped: ${e.message.split('\n')[0]}`, 'completes');
    }
    row('no page errors', errors.length === 0, errors.length ? errors.slice(0, 3).join(' | ') : '0', '0');
    await context.close();
  }
  return rows;
}

// M19: the shop's brand preview. From the open panel, niche + name + palette are
// on screen within LIMITS.previewMs and 3 taps; the choice survives a reload and
// every shop page; a logo shows in the header from the device (blob: URL) with no
// network request, and a file over 1 MB is refused; "Other" logs the typed niche
// in analytics; the panel's own text meets AA in every palette, light and dark;
// the contact form sends one e-mail to the owner with the choices (when present).
const PNG_1PX = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
async function checkBrandPreview(ctx) { // M19
  const cfg = ctx.config.brand;
  if (!cfg) return [{ viewport: '-', pass: false, value: 'page has no brand config', limit: 'config' }];
  const base = new URL(ctx.url);
  const rows = [];
  for (const vp of Object.keys(VIEWPORTS)) {
    const row = (name, pass, value, limit, detail) => rows.push({ viewport: `${vp} ${name}`, pass, value, limit, detail });
    const context = await ctx.browser.newContext({ ...VIEWPORTS[vp], locale: 'pt-BR', reducedMotion: 'reduce' });
    await context.addInitScript(ANALYTICS_INIT);
    const emails = await catchEmails(context);
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(new URL(cfg.home, base).href, { waitUntil: 'load' });
    await page.waitForTimeout(300);

    // 1. niche, name and palette, live
    await page.click('[data-bp-open]');
    await page.waitForSelector('#bp[open]');
    const t0 = Date.now();
    let taps = 0;
    await page.click(`#bp label:has(input[name=niche][value="${cfg.niche}"])`); taps += 1;
    await page.fill('#bp input[name=name]', cfg.name);
    await page.click(`#bp label:has(input[name=pal][value="${cfg.palette}"])`); taps += 1;
    const applied = await page.waitForFunction(({ name, palette }) => document.querySelector('.logo [data-brand]')?.textContent === name && document.documentElement.dataset.pal === palette,
      { name: cfg.name, palette: cfg.palette }, { timeout: 3000 }).then(() => true, () => false);
    const ms = Date.now() - t0;
    row('name, niche, palette', applied && ms <= LIMITS.previewMs && taps <= 3, applied ? `on screen in ${ms} ms with ${taps} taps` : 'not applied within 3 s', `≤ ${LIMITS.previewMs} ms, ≤ 3 taps`);

    // the store's mark is drawn in the chosen palette (light and dark), not in fixed colours
    const markColours = [];
    for (const scheme of ['light', 'dark']) {
      await page.emulateMedia({ colorScheme: scheme });
      await page.waitForTimeout(60);
      markColours.push(await page.evaluate(() => {
        const mark = [...document.querySelectorAll('.logo .mark, .logo img')].find((e) => e.checkVisibility());
        const probe = document.createElement('i'); probe.style.color = getComputedStyle(document.documentElement).getPropertyValue('--accent'); document.body.append(probe);
        const accent = getComputedStyle(probe).color; probe.remove();
        const fill = mark?.tagName === 'svg' ? getComputedStyle(mark.querySelector('circle')).fill : 'fixed image';
        return { scheme: document.documentElement.dataset.pal, fill, accent };
      }));
    }
    await page.emulateMedia({ colorScheme: 'light' });
    const offPalette = markColours.filter((m) => m.fill !== m.accent);
    row('logo follows the palette', offPalette.length === 0, offPalette.length ? offPalette.map((m) => `mark ${m.fill}, accent ${m.accent}`).join('; ') : 'mark in the accent colour, light and dark', 'mark = --accent');

    // 2. the panel's own text, every palette of the niche, light and dark
    const low = [];
    for (const scheme of ['light', 'dark']) {
      await page.emulateMedia({ colorScheme: scheme });
      for (const pal of ctx.config.palettes ?? SHOP_PALETTES) {
        await page.evaluate((p) => { document.documentElement.dataset.pal = p; }, pal);
        await page.waitForTimeout(60);
        for (const bad of await lowContrastTexts(page)) low.push(`${pal} ${scheme}: ${bad}`);
      }
    }
    await page.emulateMedia({ colorScheme: 'light' });
    await page.evaluate((p) => { document.documentElement.dataset.pal = p; }, cfg.palette);
    row('panel contrast', low.length === 0, `${low.length} texts below AA with the panel open`, '0', low.slice(0, 8));

    // 3. logo: shown from the device, nothing sent; a file over 1 MB is refused
    const sent = [];
    const onRequest = (r) => { if (!/^(blob|data):/.test(r.url())) sent.push(`${r.method()} ${r.url()}`); };
    page.on('request', onRequest);
    await page.setInputFiles('#bp input[name=logo]', { name: 'logo.png', mimeType: 'image/png', buffer: PNG_1PX });
    const logoShown = await page.waitForFunction(() => /^blob:/.test(document.querySelector('.logo img')?.getAttribute('src') ?? ''), null, { timeout: 3000 }).then(() => true, () => false);
    await page.waitForTimeout(500);
    page.off('request', onRequest);
    row('logo', logoShown && sent.length === 0, `${logoShown ? 'shown from a blob: URL' : 'not shown'}, ${sent.length} network requests`, 'shown, 0 requests', sent.slice(0, 4));
    await page.setInputFiles('#bp input[name=logo]', { name: 'big.png', mimeType: 'image/png', buffer: Buffer.alloc(1024 * 1024 + 10) });
    await page.waitForTimeout(300);
    const refused = await page.evaluate(() => !document.querySelector('[data-bp-logo-error]').hidden);
    row('logo over 1 MB', refused, refused ? 'refused with a message' : 'accepted', 'refused');

    // 4. "Other": the typed niche reaches analytics (cleaned, only the allowed fields)
    await page.click('#bp label:has(input[name=niche][value="outro"])');
    await page.fill('#bp input[name=other]', cfg.other);
    await page.press('#bp input[name=other]', 'Tab');
    await page.waitForTimeout(200);
    const events = (await page.evaluate(() => window.__beacons.map((b) => JSON.parse(b.body)))).filter((e) => e.type === 'niche');
    const wanted = cfg.other.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').slice(0, 20);
    const logged = events.find((e) => String(e.target).includes(wanted));
    const extra = events.flatMap((e) => Object.keys(e).filter((k) => !ANALYTICS_KEYS.includes(k)));
    row('other niche logged', !!logged && extra.length === 0, logged ? `niche event "${logged.target}"` : `no niche event with "${wanted}" (${events.length} niche events)`, 'logged, allowed fields only');
    await page.click(`#bp label:has(input[name=niche][value="${cfg.niche}"])`);
    await page.click(`#bp label:has(input[name=pal][value="${cfg.palette}"])`);

    // 5. contact: one e-mail to the owner with the choices, a copy to the visitor
    if (cfg.contact) {
      await page.click('[data-bp-talk]');
      for (const [sel, value] of Object.entries(cfg.contact.fill)) await page.fill(sel, value);
      await page.click(cfg.contact.submit);
      await page.waitForTimeout(1500);
      const toOwner = emails.filter((e) => e?.to_email === OWNER_EMAIL);
      const toVisitor = emails.filter((e) => e?.to_email === cfg.contact.visitor);
      const text = toOwner.map((e) => e.message).join('\n'); // the body: a subject line alone is not enough
      const missing = [cfg.name, cfg.niche, cfg.palette, cfg.contact.message].filter((w) => !text.toLowerCase().includes(w.toLowerCase()));
      const shown = await page.locator(cfg.contact.done).isVisible();
      const after = [];
      for (const pal of ctx.config.palettes ?? SHOP_PALETTES) {
        await page.evaluate((p) => { document.documentElement.dataset.pal = p; }, pal);
        await page.waitForTimeout(60);
        for (const bad of await lowContrastTexts(page)) after.push(`${pal}: ${bad}`);
      }
      await page.evaluate((p) => { document.documentElement.dataset.pal = p; }, cfg.palette);
      row('contact contrast', after.length === 0, `${after.length} texts below AA once sent`, '0', after.slice(0, 6));
      row('contact e-mail', toOwner.length === 1 && toVisitor.length === 1 && missing.length === 0 && shown,
        `${toOwner.length} to the owner, ${toVisitor.length} to the visitor${missing.length ? `, missing: ${missing.join(' | ')}` : ', choices present'}${shown ? ', confirmed on the page' : ', no confirmation'}`, '1 + 1, niche, palette, name, message');
    }

    // panel, logo and contact texts shown at run time all exist on the page (read before leaving it)
    const untranslated = await page.evaluate(() => window.__i18n?.missing() ?? ['no window.__i18n']);
    row('texts after the flow', untranslated.length === 0, `${untranslated.length} keys without text`, '0', untranslated.slice(0, 6));

    // 6. kept after a reload and on the other pages
    await page.keyboard.press('Escape');
    const lost = [];
    for (const rel of cfg.pages) {
      await page.goto(new URL(rel, base).href, { waitUntil: 'load' });
      await page.waitForTimeout(250);
      const got = await page.evaluate(() => ({ name: document.querySelector('.logo [data-brand]')?.textContent, pal: document.documentElement.dataset.pal, logo: document.querySelector('.logo img')?.getAttribute('src') ?? '' }));
      if (got.name !== cfg.name || got.pal !== cfg.palette || !got.logo.startsWith('blob:')) lost.push(`${rel}: ${got.name}, ${got.pal}, ${got.logo.slice(0, 20)}`);
    }
    row('kept on every page', lost.length === 0, `${cfg.pages.length - lost.length} of ${cfg.pages.length} pages keep name, palette and logo`, 'all', lost);
    row('page errors', errors.length === 0, `${errors.length} errors`, '0', errors.slice(0, 4));
    await context.close();

    // 7. when EmailJS refuses, the visitor is told and nothing says "sent"
    if (cfg.contact) {
      const failing = await ctx.browser.newContext({ ...VIEWPORTS[vp], locale: 'pt-BR', reducedMotion: 'reduce' });
      await catchEmails(failing, 400);
      const fp = await failing.newPage();
      await fp.goto(new URL(cfg.home, base).href, { waitUntil: 'load' });
      await fp.click('[data-bp-open]');
      await fp.click('[data-bp-talk]');
      for (const [sel, value] of Object.entries(cfg.contact.fill)) await fp.fill(sel, value);
      await fp.click(cfg.contact.submit);
      await fp.waitForTimeout(1500);
      const told = await fp.locator(cfg.contact.error).isVisible(), claimed = await fp.locator(cfg.contact.done).isVisible();
      const wa = await fp.evaluate(() => [...document.querySelectorAll('#bp a[href], #bp [data-href]')].map((a) => a.getAttribute('href') ?? a.dataset.href).filter((h) => /wa\.me|whatsapp/i.test(h)));
      row('no WhatsApp in the panel', wa.length === 0, `${wa.length} WhatsApp links`, '0 (the owner is reached by e-mail only)', wa);
      row('contact failure', told && !claimed, `${told ? 'error shown' : 'no error'}${claimed ? ', says sent' : ''}`, 'error shown, not "sent"');
      await failing.close();
    }
  }
  return rows;
}

// M20: the booking demo. The browser clock is fixed (a Tuesday, 10:10) so every run
// sees the same agenda. A booking takes ≤ 6 taps; the confirmation (WhatsApp text,
// .ics, e-mail) carries service, professional, day, time, price and business; every
// offered slot is checked by an independent copy of the rules (whole duration before
// closing, outside lunch, bookings and blocks, ≥ 1 h ahead); a booked slot disappears;
// the owner's view shows it, and "no-show" and a block survive a reload; each niche
// renders its own services and palette.
const BOOKING_CLOCK = '2026-12-15T10:10:00Z'; // with timezoneId UTC: Tuesday 10:10 in the page
// M20: every slot the booking page offers, in its current niche, checked against
// an independent copy of the rules (hours, days off, lunch, bookings, 1 h lead).
const BOOKING_AUDIT_FN = ({ booked, pro, today }) => {
  const data = JSON.parse(document.querySelector('#niches').textContent);
  const api = window.__booking;
  const n = data.niches[api.niche()];
  const toMin = (s) => { const [h, m] = s.split(':').map(Number); return h * 60 + m; };
  const now = Date.now() / 60000;
  const add = (d, k) => { const x = new Date(`${d}T00:00:00Z`); x.setUTCDate(x.getUTCDate() + k); return x.toISOString().slice(0, 10); };
  const problems = [];
  let checked = 0;
  for (let k = 0; k < 14; k += 1) {
const date = add(today, k);
const dayStart = new Date(`${date}T00:00:00Z`).getTime() / 60000;
for (const s of n.services) for (const p of n.pros) {
  for (const slot of api.slots(s.id, p.id, date)) {
    checked += 1;
    const start = slot.start, end = start + s.min;
    const [l0, l1] = p.lunch.map(toMin);
    const busy = [...api.bookings().filter((b) => b.pro === p.id && b.date === date && b.status !== 'cancelled'), ...api.blocks().filter((b) => b.pro === p.id && b.date === date)];
    const day = new Date(`${date}T00:00:00Z`).getUTCDay();
    if (!n.hours.days.includes(day) || p.off.includes(day)) problems.push(`${date} ${p.id} works a day off`);
    if (end > toMin(n.hours.close)) problems.push(`${s.id} ${date} ${slot.time} runs past closing`);
    if (start < l1 && l0 < end) problems.push(`${s.id} ${date} ${slot.time} ${p.id} runs into lunch`);
    if (busy.some((b) => start < b.start + b.dur && b.start < end)) problems.push(`${s.id} ${date} ${slot.time} ${p.id} overlaps a booking`);
    if (dayStart + start < now + 60) problems.push(`${s.id} ${date} ${slot.time} under 1 h ahead`);
  }
}
  }
  const again = booked ? api.slots(booked.service, pro, today).map((x) => x.start) : [];
  return { checked, problems, rebooked: booked ? again.filter((x) => x < booked.start + booked.dur && booked.start < x + booked.dur) : [] };
};

async function checkBooking(ctx) { // M20
  const cfg = ctx.config.booking;
  if (!cfg) return [{ viewport: '-', pass: false, value: 'page has no booking config', limit: 'config' }];
  const base = new URL(ctx.url);
  const rows = [];
  for (const vp of Object.keys(VIEWPORTS)) {
    const row = (name, pass, value, limit, detail) => rows.push({ viewport: `${vp} ${name}`, pass, value, limit, detail });
    const context = await ctx.browser.newContext({ ...VIEWPORTS[vp], locale: 'pt-BR', timezoneId: 'UTC', reducedMotion: 'reduce' });
    await context.addInitScript(() => { window.open = () => null; });
    const emails = await catchEmails(context);
    const page = await context.newPage();
    await page.clock.setFixedTime(new Date(BOOKING_CLOCK));
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(new URL(cfg.home, base).href, { waitUntil: 'load' });
    await page.waitForTimeout(300);

    // 0. one path: the services are listed once, every pointer-shaped element does
    // something, and a tap on a service shows the next step with that service marked.
    const once = await page.evaluate(() => {
      const data = JSON.parse(document.querySelector('#niches').textContent);
      const names = [...document.querySelectorAll('[data-flow] [data-service] > b')].map((b) => b.textContent.trim());
      const vis = (e) => e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && e.getBoundingClientRect().width > 0;
      const twice = names.filter((n) => [...document.querySelectorAll('body *')].filter((e) => vis(e) && [...e.childNodes].some((c) => c.nodeType === 3 && c.textContent.trim() === n)).length > 1);
      const live = 'a[href],button,input,select,textarea,label,summary,[role=button][tabindex],[onclick],[contenteditable]';
      const dead = [...document.querySelectorAll('body *')].filter((e) => vis(e) && getComputedStyle(e).cursor === 'pointer' && !e.closest(live))
        .map((e) => `${e.tagName.toLowerCase()}.${String(e.className).split(' ')[0]} "${e.textContent.trim().slice(0, 24)}"`);
      return { count: names.length, total: data.niches[document.documentElement.dataset.niche]?.services.length, twice, dead };
    });
    row('services listed once', once.count > 0 && once.count === once.total && once.twice.length === 0, `${once.count} of ${once.total} services in the flow; ${once.twice.length} also shown elsewhere`, 'each once, as step 1', once.twice.slice(0, 4));
    row('no dead clickables', once.dead.length === 0, `${once.dead.length} pointer-shaped elements without an action`, '0', once.dead.slice(0, 4));
    {
      const tapEach = async () => { // every service: tap it, wait for the next step on screen with it marked
        await page.reload({ waitUntil: 'load' });
        await page.waitForTimeout(200);
        const ids = await page.$$eval('[data-flow] [data-service]', (bs) => bs.map((x) => x.dataset.service));
        const out = [];
        for (const id of ids) {
          await page.reload({ waitUntil: 'load' });
          await page.waitForTimeout(200);
          // Timed inside the page, from the tap event to the frame that shows the next
          // step: the test driver's own delay (scrolling the option into view, a busy CI
          // runner) is not the visitor's wait.
          await page.evaluate(() => { window.__tapAt = null; addEventListener('click', () => { window.__tapAt = performance.now(); }, { capture: true, once: true }); });
          await page.click(`[data-flow] [data-service="${id}"]`);
          const ms = await page.waitForFunction((sid) => {
            const marked = document.querySelector(`[data-flow] [data-picked="${sid}"]`);
            const next = document.querySelector('[data-flow] [data-pro], [data-flow] [data-day]');
            if (!marked || !next || window.__tapAt === null) return false;
            const r = next.getBoundingClientRect();
            return r.top >= 0 && r.bottom <= innerHeight ? Math.round(performance.now() - window.__tapAt) : false;
          }, id, { timeout: 3000, polling: 'raf' }).then((h) => h.jsonValue(), () => null);
          out.push([id, ms]);
        }
        return out;
      };
      const report = (label, res) => {
        const bad = res.filter(([, ms]) => ms === null || ms > 500);
        const worst = Math.max(...res.map(([, ms]) => ms ?? Infinity));
        row(`tap a service: next step${label}`, res.length > 0 && bad.length === 0, `${res.length - bad.length} of ${res.length} services: next step on screen with the service marked, slowest ${Number.isFinite(worst) ? `${worst} ms` : 'never'}`, '≤ 500 ms each', bad.map(([id, ms]) => `${id}: ${ms ?? 'never'}`));
      };
      report('', await tapEach());
      for (const id of cfg.auditNiches ?? []) {
        await page.evaluate((nid) => localStorage.setItem('bk_brand', JSON.stringify({ niche: nid })), id);
        report(` (${id})`, await tapEach());
        await page.evaluate(() => localStorage.removeItem('bk_brand'));
      }
      await page.reload({ waitUntil: 'load' });
      await page.waitForTimeout(300);
    }

    // 1. a booking from the home page, counting taps
    let taps = 0;
    const tap = async (sel) => { await page.click(sel); taps += 1; };
    await tap(`[data-service="${cfg.service}"]`);
    await tap(`[data-pro="${cfg.pro}"]`);
    await tap(`[data-day="${cfg.today}"]`);
    const firstTime = await page.getAttribute('.time >> nth=0', 'data-time').catch(() => null);
    await tap('.time >> nth=0');
    await page.fill('[data-you] [name=name]', cfg.customer);
    await page.fill('[data-you] [name=phone]', '(48) 99999-0000');
    await page.fill('[data-you] [name=email]', cfg.email);
    await tap('[data-you] button[type=submit]');
    const done = await page.waitForSelector('[data-flow][data-step="done"]', { timeout: 3000 }).then(() => true, () => false);
    row('booking taps', done && taps <= 6, done ? `confirmed in ${taps} taps` : `not confirmed after ${taps} taps`, '≤ 6 taps');

    // 2. the confirmation carries everything, in WhatsApp, the .ics file and the e-mail
    await page.waitForTimeout(800);
    const startMin = Number(firstTime);
    const time = `${String(Math.floor(startMin / 60)).padStart(2, '0')}:${String(startMin % 60).padStart(2, '0')}`;
    const want = [cfg.serviceName, cfg.proName, time, cfg.price, cfg.brand];
    const wa = done ? decodeURIComponent((await page.getAttribute('[data-wa]', 'href')).split('text=')[1] ?? '') : '';
    const ics = done ? decodeURIComponent((await page.getAttribute('[data-ics]', 'href')).split(',').slice(1).join(',')).replace(/\\([,;\\])/g, '$1') : '';
    const mail = emails.filter(Boolean).map((e) => `${e.subject}\n${e.message}`).join('\n');
    for (const [name, text] of [['WhatsApp', wa], ['.ics', ics], ['e-mail', mail]]) {
      const missing = want.filter((w) => !text.includes(w));
      row(`confirmation ${name}`, done && missing.length === 0, missing.length ? `missing: ${missing.join(' | ')}` : 'service, professional, time, price and business present', 'all five');
    }
    if (ics) row('.ics times', /DTSTART:2026121\dT\d{6}/.test(ics) && ics.includes(`T${time.replace(':', '')}00`), `DTSTART ${(ics.match(/DTSTART:(\S+)/) ?? [])[1]}`, `at ${time}`);

    // 3 + 4 + 5. every slot the page offers obeys the rules (independent copy of them)
    const audit = await page.evaluate(BOOKING_AUDIT_FN, { booked: { service: cfg.service, start: startMin, dur: cfg.minutes }, pro: cfg.pro, today: cfg.today });
    row('booked slot gone', done && audit.rebooked.length === 0, `${audit.rebooked.length} overlapping slots still offered to ${cfg.proName}`, '0');
    const rule = (name, re) => { const bad = audit.problems.filter((p) => re.test(p)); row(name, audit.checked > 0 && bad.length === 0, `${bad.length} of ${audit.checked} slots break it`, '0', bad.slice(0, 4)); };
    rule('slots: whole duration fits', /closing|lunch|day off/);
    rule('slots: no double booking', /overlaps/);
    rule('slots: none past or < 1 h', /ahead/);

    // 6. the owner's view: the booking on the right day and professional; no-show and a block persist
    await page.goto(new URL(cfg.admin, base).href, { waitUntil: 'load' });
    await page.waitForTimeout(300);
    const col = page.locator(`[data-col="${cfg.pro}"]`);
    const shown = await col.locator('.slot', { hasText: cfg.customer }).count();
    row('owner sees the booking', shown === 1, `${shown} in ${cfg.proName}'s column today`, '1');
    if (shown) {
      await col.locator('.slot', { hasText: cfg.customer }).click();
      await page.click('[data-detail] [data-set="noshow"]');
    }
    await page.locator('.block-form summary').click();
    await page.selectOption('[data-block] [name=pro]', cfg.pro);
    await page.selectOption('[data-block] [name=day]', cfg.today);
    await page.selectOption('[data-block] [name=time]', String(cfg.blockAt));
    await page.selectOption('[data-block] [name=min]', '60');
    await page.click('[data-block] button[type=submit]');
    await page.reload({ waitUntil: 'load' });
    await page.waitForTimeout(300);
    const after = await page.evaluate(({ customer, pro, at }) => {
      const api = window.__booking;
      const b = api.bookings().find((x) => x.name === customer);
      return { status: b?.status, block: api.blocks().some((x) => x.pro === pro && x.start === at), tag: !!document.querySelector(`[data-col="${pro}"] .st-noshow`), blockRow: !!document.querySelector(`[data-col="${pro}"] .blocked`) };
    }, { customer: cfg.customer, pro: cfg.pro, at: cfg.blockAt });
    row('no-show kept after reload', after.status === 'noshow' && after.tag, `status ${after.status}${after.tag ? ', shown' : ', not shown'}`, 'noshow, shown');
    row('block kept after reload', after.block && after.blockRow, after.block ? 'block saved and shown' : 'block lost', 'saved and shown');
    await page.goto(new URL(cfg.home, base).href, { waitUntil: 'load' });
    const blockedOffered = await page.evaluate(({ service, pro, today, at }) => window.__booking.slots(service, pro, today).filter((x) => x.start < at + 60 && at < x.start + 30).map((x) => x.time), { service: 'corte', pro: cfg.pro, today: cfg.today, at: cfg.blockAt });
    row('blocked time not offered', blockedOffered.length === 0, `${blockedOffered.length} slots offered inside the block`, '0', blockedOffered);

    // 7. each niche preset: its own services and palette
    const wrong = [];
    const photos = [], photoBad = [];
    for (const [id, n] of Object.entries(cfg.niches)) {
      await page.evaluate((nid) => localStorage.setItem('bk_brand', JSON.stringify({ niche: nid })), id);
      await page.reload({ waitUntil: 'load' });
      await page.waitForTimeout(200);
      const got = await page.evaluate(() => ({ pal: document.documentElement.dataset.pal, first: document.querySelector('[data-flow] .opt b')?.textContent, brand: document.querySelector('.logo [data-brand]')?.textContent }));
      if (got.pal !== n.palette || got.first !== n.firstService || got.brand !== n.brand) wrong.push(`${id}: ${got.pal}, "${got.first}", ${got.brand}`);
      // the niche's top shows its photo, and every service in step 1 has a picture that loads
      await page.waitForFunction(() => [...document.querySelectorAll('.hero-ph img')].some((i) => i.checkVisibility() && i.complete), null, { timeout: 2500 }).catch(() => {});
      const pics = await page.evaluate(() => ({
        hero: [...document.querySelectorAll('.hero-ph img')].filter((i) => i.checkVisibility() && i.complete && i.naturalWidth > 0 && i.getBoundingClientRect().height >= 150).length,
        svc: [...document.querySelectorAll('[data-flow] [data-service]')].map((b) => b.querySelector('img')?.src ?? null),
      }));
      const thumbs = await Promise.all(pics.svc.map((u) => (u ? page.request.get(u).then((r) => r.status() === 200 && /image\//.test(r.headers()['content-type'] ?? ''), () => false) : false)));
      photos.push(`${id}: top ${pics.hero ? 'photo' : 'NO PHOTO'}, ${thumbs.filter(Boolean).length}/${thumbs.length} service pictures`);
      if (!pics.hero || thumbs.length === 0 || thumbs.some((ok) => !ok)) photoBad.push(id);
    }
    row('niche photos', photoBad.length === 0, photos.join('; '), 'every niche: a photo at the top and a picture per service');
    row('niche presets', wrong.length === 0, `${Object.keys(cfg.niches).length - wrong.length} of ${Object.keys(cfg.niches).length} niches show their services, palette and name`, 'all', wrong);
    for (const id of cfg.auditNiches ?? []) { // the slot rules again, in each niche the neighbours will open
      await page.evaluate((nid) => localStorage.setItem('bk_brand', JSON.stringify({ niche: nid })), id);
      await page.reload({ waitUntil: 'load' });
      const nicheAudit = await page.evaluate(BOOKING_AUDIT_FN, { booked: null, pro: null, today: cfg.today });
      const bad = nicheAudit.problems;
      row(`slots in ${id}: all rules`, nicheAudit.checked > 0 && bad.length === 0, `${bad.length} of ${nicheAudit.checked} slots break a rule`, '0', bad.slice(0, 4));
    }
    const untranslated = await page.evaluate(() => window.__i18n?.missing() ?? ['no window.__i18n']);
    row('texts', untranslated.length === 0, `${untranslated.length} keys without text`, '0', untranslated.slice(0, 6));
    row('page errors', errors.length === 0, `${errors.length} errors`, '0', errors.slice(0, 4));
    await context.close();
  }
  return rows;
}

// M21: the digital menu. The browser clock is fixed (Tuesday 15 Dec 2026, 20:00 in the
// page: open; 15:00 for the closed case). Delivery: the WhatsApp text carries every
// item, option, note and the total, plus the neighbourhood and fee; a required group
// blocks the item; half-and-half charges the dearer flavour; each neighbourhood's fee
// is shown and totalled, pick-up is free; closed → scheduled for the opening. Tables
// (one browser plays every phone; a new tab is a new phone): the first name holds the
// table and shows on every screen; a second phone sees who holds it and cannot order;
// the order reaches the waiter and the counter with table, name and time; the waiter
// panel has 0 prices; waiting time counts from the order; a tip lands on the bill and
// in the chosen waiter's jar; the logged-in jar is highlighted; "delivered" survives a
// reload; the waiter frees the table for a new name; every printed QR code decodes to
// its own table. A niche without tables shows no table, QR, waiter or tip element.
// Prices are recomputed here from menu/data/menus.json, not read from the page's code.
const money = (n) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }).replace(/\s/g, ' ');
const flat = (s) => String(s ?? '').replace(/\s/g, ' ');
function menuPrice(niche, itemId, chosen) {
  const n = MENU_DATA.niches[niche];
  const item = n.items.find((i) => i.id === itemId);
  let p = item.price;
  for (const g of item.groups ?? []) {
    const group = n.groups[g];
    const prices = (chosen[g] ?? []).map((c) => group.choices.find((x) => x.id === c).price);
    p += group.pricing === 'max' ? Math.max(0, ...prices) : prices.reduce((a, b) => a + b, 0);
  }
  return p;
}
async function checkMenu(ctx) { // M21
  const cfg = ctx.config.menu;
  if (!cfg) return [{ viewport: '-', pass: false, value: 'page has no menu config', limit: 'config' }];
  const base = new URL(ctx.url);
  const at = (rel, q = '') => new URL(rel + q, base).href;
  const rows = [];
  const burger = MENU_DATA.niches.burger;
  const nameOf = (niche, item) => MENU_DATA.niches[niche].items.find((i) => i.id === item).name[0];
  const choiceName = (niche, g, c) => MENU_DATA.niches[niche].groups[g].choices.find((x) => x.id === c).name[0];
  const [waiter1, waiter2] = burger.staff.filter((s) => s.role === 'waiter');
  for (const vp of Object.keys(VIEWPORTS)) {
    const row = (name, pass, value, limit, detail) => rows.push({ viewport: `${vp} ${name}`, pass, value, limit, detail });
    const open = async (clock) => {
      const context = await ctx.browser.newContext({ ...VIEWPORTS[vp], locale: 'pt-BR', timezoneId: 'UTC', reducedMotion: 'reduce' });
      await context.addInitScript(() => { window.open = () => null; });
      context.clockAt = clock;
      context.page = async () => {
        const p = await context.newPage();
        await p.clock.setFixedTime(new Date(context.clockAt));
        p.errors = [];
        p.on('pageerror', (e) => p.errors.push(e.message));
        return p;
      };
      return context;
    };
    const go = async (p, url) => { await p.goto(url, { waitUntil: 'load' }); await p.waitForTimeout(250); };
    const choose = async (p, group, choice) => p.click(`#item [data-group="${group}"] label:has(input[value="${choice}"])`);
    const addItem = async (p, item, picks = [], { note, more = 0, name, from = `[data-item="${item}"]:visible` } = {}) => {
      await p.click(from);
      await p.waitForSelector('#item[open]');
      for (const [g, c] of picks) await choose(p, g, c);
      if (note) await p.fill('#item textarea[name=note]', note);
      if (name && await p.locator('#item [name=tableName]').count()) await p.fill('#item [name=tableName]', name);
      for (let k = 0; k < more; k += 1) await p.click('#item [data-qty="1"]');
      const label = flat(await p.textContent('#item [data-add]').catch(() => ''));
      const canAdd = await p.locator('#item [data-add]').count();
      if (canAdd) await p.click('#item [data-add]');
      await p.waitForTimeout(150);
      const stillOpen = await p.locator('#item[open]').count();
      if (stillOpen && !canAdd) await p.click('#item [data-close]');
      return { label, added: canAdd > 0 && !stillOpen };
    };
    const waText = async (p) => flat(decodeURIComponent(((await p.getAttribute('[data-wa]', 'href').catch(() => '')) ?? '').split('text=')[1] ?? ''));
    const visibleText = (p, sel) => p.evaluate((s) => [...document.querySelectorAll(s)].filter((e) => e.checkVisibility()).map((e) => e.textContent).join(' | '), sel);
    const priceCount = (p) => p.evaluate(() => {
      const scopes = [document.querySelector('main'), ...document.querySelectorAll('dialog[open]')];
      return scopes.reduce((n, s) => { const c = s.cloneNode(true); c.querySelectorAll('[data-jars]').forEach((j) => j.remove()); return n + (c.textContent.match(/R\$/g) || []).length; }, 0);
    });

    // ---- open hours: a delivery order with options, notes and the fee
    const context = await open(MENU_OPEN);
    const page = await context.page();
    await go(page, at(cfg.home));
    const refused = await addItem(page, 'classico');
    const refusedBag = await page.evaluate(() => window.__menu.bag().length);
    const refusedMsg = await page.locator('#item [data-item-missing]').isVisible().catch(() => false);
    if (await page.locator('#item[open]').count()) await page.click('#item [data-close]');
    row('required option', !refused.added && refusedBag === 0 && refusedMsg, refused.added || refusedBag ? `burger added without "how cooked" (${refusedBag} in the bag)` : `refused${refusedMsg ? ' with a message' : ', no message'}`, 'refused with a message');
    if (refusedBag) await page.evaluate(() => localStorage.removeItem('mn_bag_burger'));
    const burgerPicks = [['ponto', 'ponto'], ['extras', 'bacon'], ['extras', 'ovo']];
    await addItem(page, 'classico', burgerPicks, { note: cfg.note, more: 1 });
    await addItem(page, 'batata', [['tamanho-batata', 'g']]);
    const sub = 2 * menuPrice('burger', 'classico', { ponto: ['ponto'], extras: ['bacon', 'ovo'] }) + menuPrice('burger', 'batata', { 'tamanho-batata': ['g'] });
    await page.click('[data-bag-open]');
    await page.waitForSelector('#bag[open]');
    const feeBad = [];
    for (const h of MENU_DATA.delivery) {
      await page.selectOption('#bag select[name=hood]', h.id);
      await page.waitForTimeout(60);
      const shown = flat(await page.textContent('#bag [data-fee]')), total = flat(await page.textContent('#bag [data-total]'));
      if (shown !== money(h.fee) || total !== money(sub + h.fee)) feeBad.push(`${h.name}: fee ${shown}, total ${total} (want ${money(h.fee)}, ${money(sub + h.fee)})`);
    }
    await page.click('#bag label:has(input[name=mode][value=pickup])');
    await page.waitForTimeout(60);
    const pickupTotal = flat(await page.textContent('#bag [data-total]'));
    if (pickupTotal !== money(sub)) feeBad.push(`pickup: total ${pickupTotal} (want ${money(sub)})`);
    await page.click('#bag label:has(input[name=mode][value=delivery])');
    await page.selectOption('#bag select[name=hood]', cfg.hood);
    await page.fill('#bag input[name=name]', cfg.customer);
    await page.fill('#bag input[name=address]', cfg.address);
    await page.click('#bag label:has(input[name=pay][value=cash])');
    await page.fill('#bag input[name=change]', '200');
    await page.click('#bag [data-send]');
    await page.waitForTimeout(300);
    const msg = await waText(page);
    const hood = MENU_DATA.delivery.find((h) => h.id === cfg.hood);
    const want = [`2× ${nameOf('burger', 'classico')}`, ...burgerPicks.map(([g, c]) => choiceName('burger', g, c)), cfg.note, `1× ${nameOf('burger', 'batata')}`, choiceName('burger', 'tamanho-batata', 'g'),
      `${hood.name}): ${money(hood.fee)}`, `Total: ${money(sub + hood.fee)}`, cfg.address, cfg.customer, money(200)];
    const missing = want.filter((w) => !msg.includes(w));
    row('WhatsApp message', msg && missing.length === 0, msg ? (missing.length ? `missing: ${missing.join(' | ')}` : `all ${want.length} items, options, note, fee and total present`) : 'no message', 'every item, option, note, fee, total', missing.length ? [msg.slice(0, 300)] : []);
    row('fee by neighbourhood', feeBad.length === 0, `${MENU_DATA.delivery.length + 1 - feeBad.length} of ${MENU_DATA.delivery.length + 1} cases right (each neighbourhood, pickup)`, 'fee = neighbourhood, pickup free', feeBad);
    row('open: sent now', msg && !/Agendado/.test(msg), /Agendado/.test(msg) ? 'scheduled while open' : 'no schedule line while open', 'no schedule line');

    // ---- half-and-half pizza: two flavours required, the dearer one charged
    await page.evaluate(() => localStorage.setItem('mn_brand', JSON.stringify({ niche: 'pizza' })));
    await go(page, at(cfg.home));
    const one = await addItem(page, 'meio-a-meio', [['sabores', 'margherita'], ['tamanho', 'media']]);
    if (await page.locator('#item[open]').count()) await page.click('#item [data-close]');
    const two = await addItem(page, 'meio-a-meio', [['sabores', 'margherita'], ['sabores', 'quatro'], ['tamanho', 'media']]);
    const half = menuPrice('pizza', 'meio-a-meio', { sabores: ['margherita', 'quatro'], tamanho: ['media'] });
    row('half-and-half price', two.added && two.label.includes(money(half)), `${two.label}${two.added ? '' : ' (not added)'}`, `${money(half)}: the dearer flavour, not ${money(49 + 58)}`);
    row('half-and-half needs two', !one.added, one.added ? 'added with one flavour' : 'one flavour refused', 'refused');
    await page.evaluate(() => { localStorage.removeItem('mn_brand'); localStorage.removeItem('mn_bag_pizza'); });

    // ---- table 7: the first name owns it; table and name on every screen
    const T = cfg.table, tableName = `Mesa ${T}`, holder = `${tableName} · ${cfg.tableCustomer}`;
    await go(page, at(cfg.home, `?mesa=${T}`));
    const seen = [];
    const shows = async (where, text) => { if ((await visibleText(page, '[data-table-chip], .sheet[open] .sheet-table')).includes(text)) seen.push(where); };
    await addItem(page, 'refri', [], { name: cfg.tableCustomer });
    await shows('menu', holder);
    await page.click('[data-item="onion"]:visible'); await page.waitForSelector('#item[open]');
    await shows('item', holder);
    await page.click('#item [data-close]');
    await page.click('[data-bag-open]', { timeout: 3000 }).catch(() => {}); await page.waitForSelector('#bag[open]', { timeout: 3000 }).catch(() => {});
    await shows('bag', holder);
    const fields = await page.locator('#bag select[name=hood], #bag input[name=address]').count();
    await page.click('#bag [data-send]', { timeout: 3000 }).catch(() => {}); await page.waitForTimeout(250);
    await shows('sent', holder);
    await page.keyboard.press('Escape');
    row('table and name on every screen', seen.length === 4 && fields === 0, `"${holder}" on ${seen.join(', ') || 'no screen'}, ${fields} address fields`, 'menu, item, bag, sent; no address');

    // a second phone (new tab: its own session) at the same table sees who holds it and cannot order
    const other = await context.page();
    await go(other, at(cfg.home, `?mesa=${T}`));
    const takenBanner = flat(await other.textContent('[data-table-banner]').catch(() => ''));
    await other.click('[data-item="refri"]:visible'); await other.waitForSelector('#item[open]');
    const orderButtons = await other.locator('[data-add]:visible, [data-send]:visible, [data-bag-open]:visible, [name=tableName]:visible').count();
    await other.click('#item [data-close]');
    row('table held by its first name', takenBanner.includes(cfg.tableCustomer) && orderButtons === 0, `second phone sees "${takenBanner.slice(0, 50)}", ${orderButtons} ways to order`, `"${cfg.tableCustomer}" shown, 0 order buttons`);

    // ---- waiter panel: the order with table, name and time; 0 prices; wait time
    const waiter = await context.page();
    await go(waiter, at(cfg.waiter));
    await waiter.click(`[data-login-as="${waiter2.id}"]`, { timeout: 3000 }).catch(() => {});
    const card = () => waiter.locator(`[data-pending-order][data-table-n="${T}"]`, { hasText: cfg.tableCustomer });
    const pendingText = flat(await card().first().textContent().catch(() => ''));
    const placedAt = MENU_OPEN.slice(11, 16);
    row('order reaches the waiter', pendingText.includes(tableName) && pendingText.includes(cfg.tableCustomer) && pendingText.includes(placedAt), pendingText ? `"${pendingText.slice(0, 70)}"` : `no pending order for ${tableName}`, `${tableName}, ${cfg.tableCustomer}, ${placedAt}`);
    const jarBefore = flat(await waiter.textContent(`[data-jar="${waiter2.id}"] [data-jar-total]`).catch(() => ''));
    const highlighted = await waiter.evaluate(() => [...document.querySelectorAll('.jar.me')].map((j) => j.dataset.jar));
    // a staff order for table 3, built in the waiter's composer: no prices anywhere on the way
    await waiter.click('[data-compose="3"]', { timeout: 3000 }).catch(() => {}); await waiter.waitForSelector('#compose[open]', { timeout: 3000 }).catch(() => {});
    await addItem(waiter, 'classico', [['ponto', 'bem'], ['extras', 'cheddar']], { from: '#compose [data-cpick="classico"]' }).catch(() => {});
    const prices = await priceCount(waiter);
    await waiter.click('#compose [data-csend]', { timeout: 3000 }).catch(() => {}); await waiter.waitForTimeout(150);
    await waiter.click('#compose [data-close]', { timeout: 3000 }).catch(() => {});
    const panelPrices = await priceCount(waiter);
    row('waiter panel: no prices', prices + panelPrices === 0, `${panelPrices} prices on the panel, ${prices} in the order composer`, '0');
    await waiter.clock.setFixedTime(new Date(new Date(MENU_OPEN).getTime() + 12 * 60000));
    await go(waiter, at(cfg.waiter));
    const wait = flat(await card().first().locator('[data-wait]').textContent().catch(() => ''));
    row('waiting time', wait.includes('12 min'), `12 min after the order: "${wait}"`, '12 min');
    await waiter.clock.setFixedTime(new Date(MENU_OPEN));

    // ---- tip: on the table's bill, in the chosen waiter's jar; the logged-in jar highlighted
    const tipOk = await (async () => {
      await page.click('[data-tip-open]', { timeout: 3000 }); await page.waitForSelector('#tip[open]', { timeout: 3000 });
      await page.click(`#tip label:has(input[name=staff][value="${waiter2.id}"])`);
      await page.click('#tip label:has(input[name=amount][value="10"])');
      await page.fill('#tip input[name=comment]', 'Valeu!');
      await page.click('#tip [data-tip-send]'); await page.waitForTimeout(150);
      return true;
    })().catch(() => false);
    await page.keyboard.press('Escape');
    await go(waiter, at(cfg.waiter));
    const jarAfter = flat(await waiter.textContent(`[data-jar="${waiter2.id}"] [data-jar-total]`).catch(() => ''));
    const toNumber = (s) => Number(s.replace(/[^\d,]/g, '').replace(',', '.'));
    const counter = await context.page();
    await go(counter, at(cfg.counter));
    const tcard = counter.locator(`[data-table-card="${T}"]`);
    const tipLine = flat(await tcard.locator(`[data-tip-line="${waiter2.id}"]`).first().textContent().catch(() => ''));
    row('tip to the chosen waiter', toNumber(jarAfter) - toNumber(jarBefore) === 10 && tipLine.includes(waiter2.name) && tipLine.includes(money(10)), `${tipOk ? '' : 'no tip form for the table; '}${waiter2.name}'s jar ${jarBefore} → ${jarAfter}; bill: "${tipLine || 'no tip line'}"`, `+${money(10)} in ${waiter2.name}'s jar and on the bill`);
    row('logged-in jar highlighted', highlighted.length === 1 && highlighted[0] === waiter2.id, `highlighted: ${highlighted.join(', ') || 'none'}`, waiter2.id);

    // ---- counter: table, holder, order time and author, the waiter's order on table 3
    const counterText = flat(await tcard.textContent().catch(() => ''));
    const t3 = flat(await counter.locator('[data-table-card="3"]').textContent().catch(() => ''));
    row('order reaches the counter', counterText.includes(cfg.tableCustomer) && counterText.includes(placedAt) && counterText.includes(`${cfg.tableCustomer} (cliente)`) && t3.includes(`${waiter2.name} (garçom)`),
      `${tableName}: ${counterText.includes(cfg.tableCustomer) ? 'holder and order shown' : 'not shown'}; table 3: ${t3.includes(waiter2.name) ? `${waiter2.name}'s order shown` : `no order by ${waiter2.name}`}`, 'table, name, time, author');

    // ---- delivered, then the waiter frees the table: free on the counter, a new name can take it
    await card().first().locator('[data-delivered]').click({ timeout: 3000 }).catch(() => {});
    await go(waiter, at(cfg.waiter));
    const stillPending = await card().count();
    await go(counter, at(cfg.counter));
    const deliveredTag = await counter.locator(`[data-table-card="${T}"] .st-delivered`).count();
    row('delivered kept', stillPending === 0 && deliveredTag >= 1, `after a reload: ${stillPending} still pending, ${deliveredTag} marked delivered on the counter`, '0 pending, delivered');
    await waiter.click(`[data-release="${T}"]`, { timeout: 3000 }).catch(() => {});
    await go(counter, at(cfg.counter));
    const freeOnCounter = !(await counter.locator(`[data-table-card="${T}"] [data-occupant]`).count());
    await go(other, at(cfg.home, `?mesa=${T}`));
    const second = await addItem(other, 'refri', [], { name: 'Bruno Teste' });
    const owner2 = await other.evaluate((n) => window.__menu.tables()[n]?.name, T);
    row('waiter frees the table', freeOnCounter && second.added && owner2 === 'Bruno Teste', `counter: ${freeOnCounter ? 'free' : 'still taken'}; new customer ${second.added ? `took it as ${owner2}` : 'could not order'}`, 'free, then taken by a new name');

    // ---- QR sheet: every code decodes to its own table, with the message
    await go(counter, at(cfg.qr));
    const images = await counter.evaluate(async () => {
      const out = [];
      for (const box of document.querySelectorAll('[data-qr]')) {
        const svg = box.querySelector('svg');
        const img = new Image(); img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(svg))}`;
        await img.decode();
        const c = document.createElement('canvas'); c.width = 240; c.height = 240;
        const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 240, 240); g.drawImage(img, 0, 0, 240, 240);
        out.push({ n: Number(box.dataset.qr), data: Array.from(g.getImageData(0, 0, 240, 240).data) });
      }
      return out;
    });
    const qrBad = [];
    for (const im of images) {
      const code = jsQR(Uint8ClampedArray.from(im.data), 240, 240);
      const wantUrl = `${SITE_ORIGIN}/menu/?mesa=${im.n}`;
      if (code?.data !== wantUrl) qrBad.push(`card ${im.n}: ${code ? code.data : 'unreadable'}`);
    }
    const msgs = await counter.locator('.qr-card .qr-msg:visible', { hasText: 'Peça por aqui para agilizar seu atendimento' }).count();
    row('QR sheet', images.length === MENU_DATA.tables && qrBad.length === 0 && msgs === MENU_DATA.tables, `${images.length - qrBad.length} of ${images.length} codes open their own table, ${msgs} with the message`, `${MENU_DATA.tables} codes, ?mesa=N, message`, qrBad.slice(0, 4));

    // ---- each niche: its items, palette and name; a niche without tables shows no table, QR, waiter or tip
    const wrong = [];
    for (const id of MENU_DATA.order) {
      const n = MENU_DATA.niches[id];
      await page.evaluate((nid) => localStorage.setItem('mn_brand', JSON.stringify({ niche: nid })), id);
      await go(page, at(cfg.home));
      const got = await page.evaluate(() => ({ pal: document.documentElement.dataset.pal, brand: document.querySelector('.logo [data-brand]')?.textContent, items: [...document.querySelectorAll('[data-item]')].filter((b) => b.checkVisibility()).map((b) => b.dataset.item) }));
      if (got.pal !== n.palette || got.brand !== n.brand || got.items.join() !== n.categories.flatMap((c) => n.items.filter((i) => i.cat === c.id).map((i) => i.id)).join()) wrong.push(`${id}: ${got.pal}, ${got.brand}, ${got.items.length} items`);
    }
    row('niche presets', wrong.length === 0, `${MENU_DATA.order.length - wrong.length} of ${MENU_DATA.order.length} niches show their items, palette and name`, 'all', wrong);
    const noTables = MENU_DATA.order.filter((id) => !MENU_DATA.niches[id].tables);
    const leaks = [];
    for (const nid of noTables) for (const [rel, q] of [[cfg.home, `?mesa=${T}`], [cfg.counter, ''], [cfg.qr, '']]) {
      await page.evaluate((n) => localStorage.setItem('mn_brand', JSON.stringify({ niche: n })), nid);
      await go(page, at(rel, q));
      const found = await page.evaluate(() => [...document.querySelectorAll('body *')].filter((e) => e.checkVisibility() && ([...e.childNodes].some((c) => c.nodeType === 3 && /\bmesas?\b|garçom|gorjeta|potinho|qr code/i.test(c.textContent))
        || e.matches('[data-table-chip], [data-table-banner], [data-qr], [data-table-card], [data-jar], [data-tip-open], a[href*="garcom"]'))).map((e) => `${e.tagName.toLowerCase()} "${e.textContent.trim().slice(0, 30)}"`));
      leaks.push(...found.map((f) => `${nid} ${rel}${q}: ${f}`));
    }
    await page.evaluate(() => localStorage.removeItem('mn_brand'));
    row('no tables in a delivery-only niche', leaks.length === 0, `${leaks.length} table, QR, waiter or tip elements on screen (${noTables.join(', ')})`, '0', leaks.slice(0, 5));
    const untranslated = [];
    for (const p of [page, waiter, counter]) untranslated.push(...await p.evaluate(() => window.__i18n?.missing() ?? ['no window.__i18n']));
    row('texts', untranslated.length === 0, `${untranslated.length} keys without text`, '0', untranslated.slice(0, 6));
    const errors = [page, other, waiter, counter].flatMap((p) => p.errors);
    row('page errors', errors.length === 0, `${errors.length} errors`, '0', errors.slice(0, 4));
    await context.close();

    // ---- closed: the order is scheduled for the next opening
    const closed = await open(MENU_CLOSED);
    const cp = await closed.page();
    await go(cp, at(cfg.home));
    const status = flat(await cp.textContent('[data-open-status]').catch(() => ''));
    await addItem(cp, 'refri');
    await cp.click('[data-bag-open]');
    await cp.click('#bag label:has(input[name=mode][value=pickup])');
    await cp.fill('#bag input[name=name]', cfg.customer);
    await cp.click('#bag [data-send]');
    await cp.waitForTimeout(300);
    const cmsg = await waText(cp);
    const when = `Agendado para: hoje às ${burger.hours.open}`;
    const stored = await cp.evaluate(() => window.__menu.orders().filter((o) => o.mine).slice(-1)[0]?.scheduled ?? null);
    row('closed: scheduled', cmsg.includes(when) && stored?.open === burger.hours.open && status.includes(burger.hours.open), `${cmsg.includes(when) ? `"${when}" in the message` : 'no schedule line in the message'}, stored ${stored ? `for ${stored.date} ${stored.open}` : 'as now'}, banner "${status.slice(0, 40)}"`, `"${when}"`);
    row('closed: page errors', cp.errors.length === 0, `${cp.errors.length} errors`, '0', cp.errors.slice(0, 4));
    await closed.close();
  }
  return rows;
}

const CHECKS = {
  M1: ['Page height', checkPageHeight],
  M2: ['First project position', checkFirstProject],
  M3: ['Contact visible in first viewport', checkContactVisible],
  M4: ['Lighthouse (mobile)', checkLighthouse],
  M5: ['Pinned stages', checkPinned],
  M6: ['Scroll-driven sideways motion', checkHorizontalDrift],
  M7: ['Horizontal strips', checkStrips],
  M8: ['Regressions', checkRegressions],
  M9: ['Visit analytics', checkAnalytics],
  M10: ['Theme and language', checkPrefs],
  M11: ['Tonal relief palette', checkRelief],
  M12: ['Hero alignment', checkAlignment],
  M13: ['Story player', checkPlayer],
  M16: ['Story music', checkMusic],
  M14: ['Shop SEO structure', checkShopSeo],
  M15: ['Shop flow', checkShopFlow],
  M17: ['Contact e-mail', checkContactEmail],
  M18: ['Shop motion', checkShopMotion],
  M19: ['Shop brand preview', checkBrandPreview],
  M20: ['Booking demo', checkBooking],
  M21: ['Digital menu', checkMenu],
  M22: ['Niche links', checkNicheLinks],
  M23: ['Owner contact', checkContact],
  M24: ['Owner mark', checkMark],
};

// ---------------------------------------------------------------- runner

async function runPage(browser, baseUrl, config, only, args) {
  const url = baseUrl + config.path;
  const out = [];
  const firstEvent = args.liveEvents?.length ?? 0;
  for (const id of config.checks.filter((c) => only.includes(c))) {
    const [name, fn] = CHECKS[id];
    let rows;
    try {
      rows = await fn({ browser, url, config, args });
    } catch (e) {
      rows = [{ viewport: '-', pass: false, value: `check crashed: ${e.message.split('\n')[0]}`, limit: '-' }];
    }
    for (const row of rows) {
      const line = `${row.pass ? 'PASS' : 'FAIL'}  ${id} ${name} · ${config.path} · ${row.viewport}: ${row.value} (limit ${row.limit})`;
      console.log(line);
      for (const d of row.detail ?? []) console.log(`        - ${d}`);
      out.push({ check: id, name, page: config.path, ...row });
    }
  }
  if (args.live) {
    const row = liveRow(args.liveEvents.slice(firstEvent));
    console.log(`${row.pass ? 'PASS' : 'FAIL'}  LIVE · ${config.path} · ${row.viewport}: ${row.value} (limit ${row.limit})`);
    for (const d of row.detail) console.log(`        - ${d}`);
    out.push({ check: 'LIVE', name: 'Live test visits', page: config.path, ...row });
  }
  return out;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const local = args.baseUrl && !args.selfTest ? null : await startStaticServer(ROOT);
  const baseUrl = local ? local.baseUrl : args.baseUrl;
  const live = !!args.baseUrl && !args.selfTest;
  const realBrowser = await chromium.launch(live ? {} : LOCAL_LAUNCH);
  const liveEvents = [];
  const browser = live ? liveBrowser(realBrowser, { tag: true }, liveEvents) : realBrowser;
  if (live) Object.assign(args, { live: true, liveEvents });
  let failed = false;
  let report;
  try {
    if (args.selfTest) {
      report = [];
      if (args.only.includes('LIVE')) {
        const guard = await guardSelfTest(baseUrl);
        if (!guard.ok) failed = true;
        report.push(guard);
      }
      for (const test of SELF_TESTS.filter((t) => [...t.only, t.judge].some((c) => args.only.includes(c)))) {
        console.log(`\n# self-test ${test.page.path} expects ${test.expect.toUpperCase()} on ${test.only.join(',')}`);
        const own = test.root ? await startStaticServer(path.join(ROOT, test.root)) : null;
        const testEvents = [];
        const testBrowser = test.live ? liveBrowser(realBrowser, { tag: test.live === 'tagged', simulate: true, src: test.liveSrc }, testEvents) : browser;
        const rows = await runPage(testBrowser, own ? own.baseUrl : baseUrl, test.page, test.only, { ...args, lhRuns: 1, live: !!test.live, liveEvents: testEvents });
        own?.server.close();
        for (const id of test.judge ? [test.judge] : test.only) {
          const own = rows.filter((r) => r.check === id);
          const ok = test.expect === 'pass' ? own.length > 0 && own.every((r) => r.pass) : own.some((r) => !r.pass);
          if (!ok) failed = true;
          console.log(`${ok ? 'OK ' : 'BAD'}  ${id} on ${test.page.path}: expected ${test.expect}`);
          report.push({ check: id, fixture: test.page.path, expect: test.expect, ok });
        }
      }
    } else {
      report = [];
      const pages = (args.pages ? SITE_PAGES.filter((p) => args.pages.includes(p.path)) : SITE_PAGES).filter((p) => !args.pagesMatch || args.pagesMatch.test(p.path));
      if (!pages.length) throw new Error('no page matches --pages / --pages-match');
      for (const config of pages) report.push(...await runPage(browser, baseUrl, config, args.only, args));
      failed = report.some((r) => !r.pass);
      const failures = report.filter((r) => !r.pass).length;
      console.log(`\n${failures === 0 ? 'ALL CHECKS PASSED' : `${failures} of ${report.length} results FAILED`}`);
    }
  } finally {
    await realBrowser.close();
    local?.server.close();
  }
  if (args.json) {
    fs.mkdirSync(path.dirname(path.resolve(args.json)), { recursive: true });
    fs.writeFileSync(args.json, JSON.stringify({ date: new Date().toISOString(), selfTest: args.selfTest, results: report }, null, 2));
  }
  if (args.selfTest) console.log(failed ? '\nSELF-TEST FAILED: some check cannot fail or cannot pass' : '\nSELF-TEST PASSED: every check can pass and can fail');
  process.exit(failed ? 1 : 0);
}

main().catch((e) => { console.error(e); process.exit(2); });
