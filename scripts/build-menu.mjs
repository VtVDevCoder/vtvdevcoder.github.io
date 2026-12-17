#!/usr/bin/env node
// Builds the digital menu demo (/menu/): the customer menu, the waiter and counter
// panels and the printable table QR codes, as static HTML from menu/data/menus.json, plus the
// palette tokens in menu.css. Three niches share one engine (menu/assets/menu.js);
// each niche is data: categories, items, option groups, hours, copy and a palette.
//   node scripts/build-menu.mjs            write the pages
//   node scripts/build-menu.mjs --check    fail when they are out of date (CI)
//
// Same conventions as the booking demo (scripts/build-booking.mjs): the HTML is
// pt-BR for search engines; every text carries a key and each page embeds the pt,
// en and es strings it uses; niche blocks (.nv-<niche>) show the visitor's niche.
// The QR codes are drawn here (npm `qrcode`), so visitors download no QR library.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { nicheParamScript } from './niche-param.mjs';
import { createRequire } from 'node:module';
import { TEXT } from './shop-text.mjs';
import { MENU_TEXT } from './menu-text.mjs';

const require = createRequire(import.meta.url);
const QRCode = require('qrcode');

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIR = path.join(ROOT, 'menu');
const ORIGIN = 'https://vtvdevcoder.github.io';
const ASSETS = '/menu/';
let BASE = '/menu/';
const check = process.argv.includes('--check');
const data = JSON.parse(fs.readFileSync(path.join(DIR, 'data', 'menus.json'), 'utf8'));
const PALETTES = JSON.parse(fs.readFileSync(path.join(DIR, 'data', 'palettes.json'), 'utf8'));
const NICHES = data.niches;
const IDS = data.order;
const MAIN = IDS[0];
const OTHER_AS = 'burger'; // "Other: what is your business?" shows the burger bar's menu
const TABLES = data.tables;

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const json = (o) => JSON.stringify(o).replace(/</g, '\\u003c');
const brl = (n) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }).replace(/ /g, ' ');

// The lowest price an item can be ordered for: base price plus the cheapest
// way through each required group ("max" groups charge their dearest choice).
function fromPrice(n, item) {
  let p = item.price;
  for (const g of (item.groups ?? []).map((id) => n.groups[id])) {
    if (!g.min) continue;
    const prices = g.choices.map((c) => c.price).sort((a, b) => a - b);
    p += g.pricing === 'max' ? prices[g.min - 1] : prices.slice(0, g.min).reduce((s, x) => s + x, 0);
  }
  return p;
}

// ---------------------------------------------------------------- texts
const SHARED = Object.fromEntries(Object.entries(TEXT).filter(([k]) => /^(skip|ui\.|bp\.|bc\.|pal\.|nav\.menu)/.test(k)));
const DICT = { ...SHARED, ...MENU_TEXT };
for (const [id, n] of Object.entries(NICHES)) {
  for (const [k, v] of Object.entries(n.text)) DICT[`${id}:${k}`] = v;
  for (const c of n.categories) DICT[`c:${id}:${c.id}`] = c.name;
  for (const i of n.items) { DICT[`i:${id}:${i.id}`] = i.name; DICT[`id:${id}:${i.id}`] = i.desc; }
}
let KEYS;
const use = (key) => { if (!DICT[key]) throw new Error(`no text for key ${key}`); KEYS.add(key); return DICT[key]; };
const fill = (s, niche = MAIN) => s.replaceAll('{base}', BASE).replaceAll('{brand}', NICHES[niche].brand);
const pt = (key, niche) => fill(use(key)[0], niche);
const tx = (key, niche) => esc(pt(key, niche));
const el = (tag, key, attrs = '', niche) => (key.endsWith('.html')
  ? `<${tag}${attrs} data-i18n-html="${key}">${pt(key, niche)}</${tag}>`
  : `<${tag}${attrs} data-i18n="${key}">${tx(key, niche)}</${tag}>`);
const span = (key, niche) => el('span', key, '', niche);
const at = (map) => {
  const pairs = Object.entries(map);
  return `${pairs.map(([a, k]) => ` ${a}="${tx(k)}"`).join('')} data-i18n-attr="${pairs.map(([a, k]) => `${a}:${k}`).join(';')}"`;
};
const perNiche = (fn, tag = 'div', cls = '') => IDS.map((n) => `<${tag} class="nv nv-${n}${cls ? ` ${cls}` : ''}">${fn(n)}</${tag}>`).join('');

// ---------------------------------------------------------------- look
const MARKS = {
  burger: '<circle cx="16" cy="16" r="15" style="fill:var(--accent)"/><g style="fill:var(--on-accent)"><path d="M8 14.5c0-4 3.6-6.5 8-6.5s8 2.5 8 6.5z"/><rect x="7" y="16.2" width="18" height="2.6" rx="1.3"/><path d="M8 20.5h16c0 2-1.6 3.5-3.5 3.5h-9C9.6 24 8 22.5 8 20.5z"/></g>',
  pizza: '<circle cx="16" cy="16" r="15" style="fill:var(--accent)"/><path d="M16 7.5l9 15.5H7z" style="fill:var(--on-accent)"/><g style="fill:var(--accent)"><circle cx="16" cy="14.5" r="1.6"/><circle cx="13" cy="19.5" r="1.6"/><circle cx="19" cy="19.5" r="1.6"/></g>',
  salgados: '<circle cx="16" cy="16" r="15" style="fill:var(--accent)"/><path d="M16 7.5c-4 3.5-7.5 8-7.5 11.5a7.5 7.5 0 0 0 15 0c0-3.5-3.5-8-7.5-11.5z" style="fill:var(--on-accent)"/><path d="M12 19.5c1.2 1.6 2.5 2.3 4 2.3" style="stroke:var(--accent);fill:none" stroke-width="1.6" stroke-linecap="round"/>',
  acai: '<circle cx="16" cy="16" r="15" style="fill:var(--accent)"/><g style="fill:var(--on-accent)"><path d="M7 14h18c0 5.5-4 9.5-9 9.5S7 19.5 7 14z"/><circle cx="12" cy="11.5" r="2.2"/><circle cx="16.5" cy="10" r="2.2"/><circle cx="20.5" cy="12" r="2"/></g>',
};
const logoMark = (size) => `${IDS.map((n) => `<svg class="mark nv-${n}" viewBox="0 0 32 32" width="${size}" height="${size}" aria-hidden="true">${MARKS[n]}</svg>`).join('')}<img alt="" width="${size}" height="${size}" data-logo hidden>`;
const ICONS = {
  sun: '<svg class="sun" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
  moon: '<svg class="moon" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/></svg>',
  spark: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/></svg>',
  bag: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 8h12l-1 12H7z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/></svg>',
};
const TOKEN_NAMES = { bg: '--bg', surface: '--surface', sand: '--sand', ink: '--ink', muted: '--muted', line: '--line', accent: '--accent', onAccent: '--on-accent' };
const tokens = (set) => Object.entries(TOKEN_NAMES).map(([k, v]) => `${v}:${set[k]}`).join(';');
function paletteCss() {
  const all = Object.values(PALETTES).flatMap((g) => Object.entries(g));
  const others = IDS.filter((n) => n !== MAIN);
  return [
    `:root{${tokens(PALETTES[MAIN][NICHES[MAIN].palette].light)}}`,
    ...all.map(([n, p]) => `:root[data-pal=${n}]{${tokens(p.light)}}`),
    ...all.map(([n, p]) => `:root[data-pal=${n}][data-theme=dark]{${tokens(p.dark)}}`),
    '@media (prefers-color-scheme:dark){',
    ...all.map(([n, p]) => `:root[data-pal=${n}]:not([data-theme=light]){${tokens(p.dark)}}`),
    '}',
    ...others.map((n) => `:root:not([data-niche=${n}]) .nv-${n},:root[data-niche=${n}] .nv-${MAIN}{display:none!important}`),
  ].join('\n');
}
// Before the first paint: theme and language (shared with the portfolio), the
// visitor's brand preview (niche, palette) and the table from ?mesa=N; hidden
// until menu.js has put the visitor's language and name in (at most 2.5 s).
const DEFAULT_PAL = Object.fromEntries(IDS.map((n) => [n, NICHES[n].palette]));
const TABLE_NICHES = Object.fromEntries(IDS.map((n) => [n, NICHES[n].tables ? 1 : 0]));
let TABLE_FLAGS = TABLE_NICHES; // a fixture may claim every niche has tables
const headScript = () => `(function(){var d=document.documentElement,s=localStorage,b=null,l=null;${nicheParamScript('menu', 'mn_brand')}try{var t=s.getItem('theme');if(t==='dark'||t==='light')d.dataset.theme=t;b=JSON.parse(s.getItem('mn_brand')||'null');l=s.getItem('lang')}catch(e){}var P=${json(DEFAULT_PAL)};if(b&&b.niche){d.dataset.niche=P[b.niche]?b.niche:'${OTHER_AS}';d.dataset.pal=b.pal||P[d.dataset.niche]}var T=${json(TABLE_FLAGS)};d.dataset.tables=T[d.dataset.niche]?'yes':'no';var m=/[?&]mesa=(\\d{1,2})(&|$)/.exec(location.search);if(m&&+m[1]>=1&&+m[1]<=${TABLES}&&d.dataset.page==='menu')d.dataset.table=+m[1];if(!/^(pt|en|es)$/.test(l||'')){l='en';var n=navigator.languages&&navigator.languages.length?navigator.languages:[navigator.language];for(var i=0;i<n.length;i++){var c=String(n[i]||'').slice(0,2).toLowerCase();if(/^(pt|en|es)$/.test(c)){l=c;break}}}d.dataset.lang=l;if(l!=='pt'||(b&&(b.niche||b.name))){d.classList.add('i18n-wait');setTimeout(function(){d.classList.remove('i18n-wait')},2500)}})();`;

// ---------------------------------------------------------------- shared pieces
const PANEL_NICHES = [...IDS, 'outro'];
function brandPanel() {
  const swatch = (name, pal, n) => `<label class="pal" data-pal-for="${n}"><input type="radio" name="pal" value="${name}"><span class="pal-sw" aria-hidden="true">${['bg', 'surface', 'accent', 'ink'].map((k) => `<i style="background:${pal.light[k]}"></i>`).join('')}</span>${span(`pal.${name}`)}</label>`;
  return `<button class="bp-open" type="button" data-bp-open aria-haspopup="dialog" aria-controls="bp">${ICONS.spark}${span('bp.open')}</button>
<dialog class="bp" id="bp" aria-labelledby="bp-title">
  <form class="bp-form" data-bp-form method="dialog" novalidate>
    <div class="bp-head">${el('h2', 'bp.title', ' id="bp-title"')}<button class="bp-x" type="submit" value="close"${at({ 'aria-label': 'bp.close' })}>×</button></div>
    ${el('p', 'bp.lead', ' class="muted small"')}
    <fieldset class="bp-niche">${el('legend', 'bp.niche')}${PANEL_NICHES.map((n) => `<label class="chip"><input type="radio" name="niche" value="${n}">${span(`bp.n.${n}`)}</label>`).join('')}</fieldset>
    <div class="bp-other" data-bp-other hidden><label>${span('bp.other')}<input name="other" maxlength="40"${at({ placeholder: 'bp.otherPh' })} autocomplete="off"></label>${el('p', 'bp.otherNote', ' class="muted small"')}</div>
    <label>${span('bp.name')}<input name="name" maxlength="32"${at({ placeholder: 'bp.namePh' })} autocomplete="organization"></label>
    <fieldset class="bp-pals">${el('legend', 'bp.palette')}${PANEL_NICHES.flatMap((n) => Object.entries(PALETTES[n]).map(([name, pal]) => swatch(name, pal, n))).join('')}</fieldset>
    <fieldset class="bp-logo">${el('legend', 'bp.logo')}
      <div class="bp-logo-row"><img data-bp-logo-preview alt="" width="48" height="48" hidden><label class="btn ghost bp-pick"><input class="sr" type="file" name="logo" accept="image/png,image/jpeg,image/webp,image/svg+xml">${span('bp.logoPick')}</label>${el('button', 'bp.logoRemove', ' class="link" type="button" data-bp-logo-remove hidden')}</div>
      ${el('p', 'bp.logoNote', ' class="muted small"')}
      <p class="err" data-bp-logo-error role="alert" hidden></p>
    </fieldset>
    <fieldset class="bp-texts">${el('legend', 'bp.texts')}
      <label>${span('bp.headline')}<input name="headline" maxlength="80"${at({ placeholder: 'bp.headlinePh' })} autocomplete="off"></label>
      <label>${span('bp.about')}<input name="about" maxlength="140"${at({ placeholder: 'bp.aboutPh' })} autocomplete="off"></label>
    </fieldset>
    <p class="bp-saved muted small" role="status" data-bp-saved></p>
    <div class="bp-cta" data-bp-cta>${el('p', 'bp.want')}<button class="btn wide" type="button" data-bp-talk aria-expanded="false" aria-controls="bc">${span('bp.talk')}</button>
      <div class="bc" id="bc" data-bc hidden>
        ${el('p', 'bc.lead', ' class="small"')}
        <label>${span('bc.name')}<input id="bc-name" name="bcName" maxlength="60" autocomplete="name"></label>
        <label>${span('bc.email')}<input id="bc-email" name="bcEmail" type="email" maxlength="80" autocomplete="email"></label>
        <label>${span('bc.msg')}<textarea id="bc-msg" name="bcMsg" rows="3" maxlength="600"${at({ placeholder: 'bc.msgPh' })}></textarea></label>
        ${el('p', 'bc.fix', ' class="err" data-bc-fix role="alert" hidden')}
        ${el('button', 'bc.send', ' class="btn wide" type="button" data-bc-send data-track="brand-contact"')}
        ${el('p', 'bc.done', ' class="ok" data-bc-done role="status" hidden')}
        ${el('p', 'bc.fail', ' class="err" data-bc-fail role="alert" hidden')}
      </div>
    </div>
    ${el('button', 'bp.reset', ' class="link" type="button" data-bp-reset')}
  </form>
</dialog>`;
}

// Keys every page embeds: the ones menu.js reads at run time.
const RUNTIME = /^(ui|bp|bc|pal|week|open|table|item|bag|co|done|wa|tip|st|qr|nav)\./;

function layout({ url, titleKey, description, noindex = false, ld = [], body, page }) {
  const canonical = ORIGIN + url;
  const title = titleKey ? `${pt(titleKey)} | ${NICHES[MAIN].brand}` : `${NICHES[MAIN].brand} · ${pt(`${MAIN}:tagline`)}`;
  const skip = el('a', 'skip', ' class="skip" href="#main"');
  const header = `<div class="demo">${el('p', 'demo.html', ' role="note"')}
  <div class="prefs"><label class="sr" for="lang" data-i18n="ui.lang">${tx('ui.lang')}</label><select id="lang" translate="no"><option value="pt">PT</option><option value="en">EN</option><option value="es">ES</option></select><button id="theme" type="button"${at({ 'aria-label': 'ui.toDark' })} aria-pressed="false">${ICONS.sun}${ICONS.moon}</button></div></div>
<header class="top"><div class="wrap bar">
  <a class="logo" href="${BASE}" data-keep-table${at({ 'aria-label': 'logo.home' })}>${logoMark(30)}<span data-brand translate="no">${esc(NICHES[MAIN].brand)}</span></a>
  <p class="table-chip" data-table-chip hidden></p>
  <nav class="links"${at({ 'aria-label': 'nav.menu' })}>${el('a', 'nav.menu2', ` href="${BASE}#cardapio" data-keep-table${page === 'menu' ? ' aria-current="page"' : ''}`)}${el('a', 'nav.waiter', ` class="needs-tables" href="${BASE}garcom/"${page === 'waiter' ? ' aria-current="page"' : ''}`)}${el('a', 'nav.counter', ` href="${BASE}balcao/"${page === 'counter' || page === 'qr' ? ' aria-current="page"' : ''}`)}</nav>
</div></header>`;
  const panel = brandPanel();
  for (const k of Object.keys(DICT)) if (RUNTIME.test(k)) use(k);
  for (const n of IDS) for (const k of Object.keys(NICHES[n].text)) use(`${n}:${k}`);
  const i18n = { t: Object.fromEntries([...KEYS].sort().map((k) => [k, DICT[k]])), brands: Object.fromEntries(IDS.map((n) => [n, NICHES[n].brand])), title: titleKey ?? null };
  return `<!DOCTYPE html>
<html lang="pt-BR" data-niche="${MAIN}" data-page-niche="${MAIN}" data-pal="${NICHES[MAIN].palette}" data-tables="${NICHES[MAIN].tables ? 'yes' : 'no'}" data-page="${page}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<link rel="icon" href="/menu/assets/logo.svg" type="image/svg+xml">
<script>${headScript()}</script>
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${canonical}">
${noindex ? '<meta name="robots" content="noindex,follow">\n' : ''}<meta property="og:type" content="website">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${canonical}">
<meta property="og:locale" content="pt_BR">
<link rel="stylesheet" href="${ASSETS}assets/menu.css">
${ld.map((o) => `<script type="application/ld+json">${json(o)}</script>`).join('\n')}
<script src="/assets/portfolio-email.js" defer></script>
<script src="${BASE}assets/menu.js" defer></script>
<script src="/assets/analytics.js" defer></script>
</head>
<body>
${skip}
${header}
<main id="main">
${body}
</main>
<footer class="foot"><div class="wrap">${perNiche((n) => el('p', `${n}:about`, ' data-about', n))}<p class="legal">© 2026 <span data-brand translate="no">${esc(NICHES[MAIN].brand)}</span> — ${el('span', 'demo.html').replace('<span', '<span class="legal-demo"')}</p></div></footer>
${panel}
<div class="toast" role="status" aria-live="polite"></div>
<script type="application/json" id="i18n">${json(i18n)}</script>
<script type="application/json" id="menus">${json({ order: IDS, otherAs: OTHER_AS, tables: TABLES, delivery: data.delivery, niches: NICHES })}</script>
</body>
</html>
`;
}

const photoSrc = (f) => `${ASSETS}assets/photos/${f}`;
const heroPhoto = (n, lazy) => {
  const f = NICHES[n].photo.file;
  return `<figure class="hero-ph"><img src="${photoSrc(f)}.webp" srcset="${photoSrc(f)}-sm.webp 300w, ${photoSrc(f)}.webp 600w" sizes="(max-width: 800px) 90vw, 440px" alt="" width="600" height="750"${lazy ? ' loading="lazy"' : ' fetchpriority="high"'}><figcaption><a href="${NICHES[n].photo.credit}" rel="noopener" data-i18n="hero.photo">${tx('hero.photo')}</a></figcaption></figure>`;
};

function menuBlock(n) {
  const N = NICHES[n];
  const cats = N.categories.filter((c) => N.items.some((i) => i.cat === c.id));
  const price = (i) => {
    const from = fromPrice(N, i);
    const opts = (i.groups ?? []).some((g) => N.groups[g].choices.some((c) => c.price > 0));
    return opts ? `<span data-i18n="item.from" data-price="${esc(brl(from))}">${esc(pt('item.from').replace('{price}', brl(from)))}</span>` : `<span translate="no">${brl(from)}</span>`;
  };
  return `<nav class="cats"${at({ 'aria-label': 'nav.menu2' })}>${cats.map((c) => `<a href="#c-${n}-${c.id}" data-keep-table>${span(`c:${n}:${c.id}`, n)}</a>`).join('')}</nav>
${cats.map((c) => `<section class="cat" id="c-${n}-${c.id}" aria-labelledby="h-${n}-${c.id}">
  <div class="cat-head">${c.photo ? `<img src="${photoSrc(c.photo)}-sm.webp" srcset="${photoSrc(c.photo)}-sm.webp 300w, ${photoSrc(c.photo)}.webp 600w" sizes="(max-width: 800px) 100vw, 1100px" alt="" width="600" height="750" loading="lazy" decoding="async">` : ''}${el('h2', `c:${n}:${c.id}`, ` id="h-${n}-${c.id}"`, n)}</div>
  <ul class="items">${N.items.filter((i) => i.cat === c.id).map((i) => `<li><button type="button" class="item" data-item="${i.id}">${i.photo ? `<img src="${photoSrc(i.photo)}-sm.webp" alt="" width="96" height="120" loading="lazy" decoding="async">` : ''}<span class="item-txt">${el('b', `i:${n}:${i.id}`, '', n)}${el('span', `id:${n}:${i.id}`, ' class="muted"', n)}<span class="item-price">${price(i)}</span></span></button></li>`).join('')}</ul>
</section>`).join('\n')}`;
}

const qrCache = new Map();
async function qrSvg(table) {
  const url = `${ORIGIN}/menu/?mesa=${table}`;
  if (!qrCache.has(url)) {
    const svg = await QRCode.toString(url, { type: 'svg', margin: 1, errorCorrectionLevel: 'M', color: { dark: '#000000', light: '#ffffff' } });
    qrCache.set(url, svg.replace('<svg ', `<svg role="img" aria-label="QR code: ${esc(url)}" width="180" height="180" `));
  }
  return qrCache.get(url);
}

async function generate(opts = {}) {
  TABLE_FLAGS = opts.tablesAlways ? Object.fromEntries(IDS.map((n) => [n, 1])) : TABLE_NICHES;
  const pages = {};
  KEYS = new Set();
  const n0 = NICHES[MAIN];
  pages[''] = layout({
    url: BASE, page: 'menu',
    description: `${n0.brand}: cardápio digital com pedido completo no WhatsApp e QR code por mesa. Demonstração para hamburguerias, pizzarias e açaiterias.`,
    ld: [{ '@context': 'https://schema.org', '@type': 'Restaurant', name: n0.brand, url: ORIGIN + BASE, servesCuisine: 'Hambúrguer', priceRange: 'R$ 7 – R$ 51', hasMenu: ORIGIN + BASE,
      address: { '@type': 'PostalAddress', addressLocality: 'Florianópolis', addressRegion: 'SC', addressCountry: 'BR' },
      openingHoursSpecification: [{ '@type': 'OpeningHoursSpecification', dayOfWeek: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], opens: n0.hours.open, closes: n0.hours.close }] }],
    body: `${perNiche((n) => `<section class="hero wrap">
  <div class="copy">
    ${el('p', `${n}:tagline`, ' class="eyebrow"', n)}
    ${n === MAIN ? el('h1', `${n}:headline`, ' data-headline', n) : el('p', `${n}:headline`, ' class="h1" role="heading" aria-level="1" data-headline', n)}
    ${el('p', `${n}:lead`, ' class="lead"', n)}
    <p>${el('a', 'hero.cta', ' class="btn" href="#cardapio" data-keep-table')}</p>
  </div>
  ${heroPhoto(n, n !== MAIN)}
</section>`)}
<div class="wrap"><p class="status" data-open-status data-i18n-live role="status"></p><div class="table-banner" data-table-banner data-i18n-live hidden></div></div>
<div class="wrap menu" id="cardapio">
${perNiche(menuBlock)}
</div>
<div class="bagbar" data-bagbar hidden><button type="button" class="btn wide" data-bag-open aria-haspopup="dialog" aria-controls="bag">${ICONS.bag}<span data-bag-label data-i18n-live></span></button></div>
<dialog class="sheet" id="item" aria-labelledby="item-h"><div class="sheet-in" data-item-sheet data-i18n-live></div></dialog>
<dialog class="sheet" id="bag" aria-labelledby="bag-h"><div class="sheet-in" data-bag-sheet data-i18n-live></div></dialog>
<dialog class="sheet" id="tip" aria-labelledby="tip-h"><div class="sheet-in" data-tip-sheet data-i18n-live></div></dialog>`,
  });
  const staffDialogs = `<dialog class="sheet" id="compose" aria-labelledby="compose-h"><div class="sheet-in" data-compose-sheet data-i18n-live></div></dialog>
<dialog class="sheet" id="item" aria-labelledby="item-h"><div class="sheet-in" data-item-sheet data-i18n-live></div></dialog>`;
  KEYS = new Set();
  pages['garcom/'] = layout({
    url: `${BASE}garcom/`, page: 'waiter', titleKey: 'st.waiterTitle', noindex: true,
    description: 'Painel do garçom do cardápio de demonstração: pedidos pendentes por mesa, tempo de espera, pedir por qualquer mesa e liberar mesas.',
    body: `<section class="wrap block staff waiter">
  ${el('h1', 'st.waiterTitle')}
  ${el('p', 'st.waiterLead', ' class="muted"')}
  <div class="login" data-login data-i18n-live></div>
  ${el('p', 'st.noTables', ' class="status" data-no-tables hidden')}
  <div class="needs-tables">
  ${el('h2', 'st.pending')}
  <div class="pending" data-pending data-i18n-live></div>
  ${el('h2', 'st.tables')}
  <div class="tables compact" data-table-grid data-i18n-live></div>
  ${el('h2', 'st.jars')}
  ${el('p', 'st.jarsLead', ' class="muted small"')}
  <div class="jars" data-jars data-i18n-live></div>
  </div>
</section>
${staffDialogs}`,
  });
  KEYS = new Set();
  pages['balcao/'] = layout({
    url: `${BASE}balcao/`, page: 'counter', titleKey: 'st.counterTitle', noindex: true,
    description: 'Painel do balcão do cardápio de demonstração: mesas, contas, gorjetas, pedidos de balcão e delivery.',
    body: `<section class="wrap block staff counter">
  ${el('h1', 'st.counterTitle')}
  ${el('p', 'st.counterLead', ' class="muted needs-tables"')}
  ${el('p', 'st.counterLeadNoTables', ' class="muted no-tables-note"')}
  <div class="login" data-login data-i18n-live></div>
  <p class="adm-links">${el('button', 'st.newCounter', ' class="btn" type="button" data-compose="counter"')}${el('a', 'st.qr', ` class="btn ghost needs-tables" href="${BASE}balcao/qr/"`)}</p>
  <div class="needs-tables">
  ${el('h2', 'st.tables')}
  <div class="tables" data-table-grid data-i18n-live></div>
  </div>
  ${el('h2', 'st.counterOrders')}
  <div class="orders" data-orders data-i18n-live></div>
  <div class="needs-tables">
  ${el('h2', 'st.jars')}
  ${el('p', 'st.jarsLead', ' class="muted small"')}
  <div class="jars" data-jars data-i18n-live></div>
  </div>
</section>
${staffDialogs}`,
  });
  KEYS = new Set();
  const cards = [];
  for (let k = 1; k <= TABLES; k += 1) cards.push(`<li class="qr-card"><p class="qr-brand" data-brand translate="no">${esc(n0.brand)}</p><p class="qr-table" data-i18n="table.label" data-n="${k}">${esc(pt('table.label').replace('{n}', k))}</p><div class="qr-code" data-qr="${k}">${await qrSvg(opts.qrShift ? (k % TABLES) + 1 : k)}</div>${el('p', 'qr.msg', ' class="qr-msg"')}<p class="qr-url" translate="no">${ORIGIN.replace('https://', '')}/menu/?mesa=${k}</p></li>`);
  pages['balcao/qr/'] = layout({
    url: `${BASE}balcao/qr/`, page: 'qr', titleKey: 'st.qr', noindex: true,
    description: 'QR codes das mesas do cardápio de demonstração, prontos para imprimir.',
    body: `<section class="wrap block qr">
  ${el('h1', 'st.qr', ' class="needs-tables"')}
  ${el('h1', 'st.counterTitle', ' class="no-tables-note"')}
  ${el('p', 'st.qrLead', ' class="muted needs-tables"')}
  ${el('p', 'st.noTables', ' class="status no-tables-note"')}
  <p class="adm-links">${el('button', 'st.print', ' class="btn needs-tables" type="button" data-print')}${el('a', 'st.counterTitle', ` class="link" href="${BASE}balcao/"`)}</p>
  <ul class="qr-grid needs-tables">${cards.join('')}</ul>
</section>`,
  });
  return pages;
}

// ---------------------------------------------------------------- output
const files = {};
for (const [rel, html] of Object.entries(await generate())) files[path.join('menu', rel, 'index.html')] = html;
files[path.join('menu', 'assets', 'menu.css')] = fs.readFileSync(path.join(DIR, 'assets', 'menu.css'), 'utf8')
  .replace(/\/\* PALETTES:BEGIN \*\/[\s\S]*?\/\* PALETTES:END \*\//, `/* PALETTES:BEGIN */\n${paletteCss()}\n/* PALETTES:END */`);

// M21 fixtures: copies of the menu, the staff panels and the QR page with one fault
// each (in menu.js, or in the pages for the QR and table flags) that the check must catch.
const js = fs.readFileSync(path.join(DIR, 'assets', 'menu.js'), 'utf8');
export const FAULTS = {
  'good': (s) => s,
  'option-dropped': (s) => s.replace("...picked.map((p) => `   ${p.group}: ${p.names.join(', ')}`),", '/* FAULT: options left out of the message */'),
  'halves-summed': (s) => s.replace("g.pricing === 'max' ? Math.max(0, ...prices) : prices.reduce((a, b) => a + b, 0)", 'prices.reduce((a, b) => a + b, 0) /* FAULT: half-and-half sums both flavours */'),
  'required-skipped': (s) => s.replace('const missing = groupsOf(item).filter((g) => (chosen[g.id] ?? []).length < g.min);', 'const missing = []; // FAULT: required choices not enforced'),
  'table-lost': (s) => s.replace('const TABLE_PARAM = Number(root.dataset.table) || 0;', 'const TABLE_PARAM = 0; // FAULT: the table from the link is dropped'),
  'sent-now': (s) => s.replace('const scheduled = state.open ? null : { when: state.when, open: state.openAt, date: state.date };', 'const scheduled = null; // FAULT: closed-hours orders go out as "now"'),
  'wrong-fee': (s) => s.replace('const fee = (mode, hood) => (mode === \'delivery\' ? (DATA.delivery.find((h) => h.id === hood)?.fee ?? 0) : 0);', 'const fee = (mode) => (mode === \'table\' ? 0 : DATA.delivery[0].fee); // FAULT: one fee for every neighbourhood, and on pickup'),
  'delivered-lost': (s) => s.replace('const setOrder = (id, patch) => { saveOrders(orders().map((o) => (o.id === id ? { ...o, ...patch } : o))); renderStaff(); };', 'const setOrder = () => { renderStaff(); }; // FAULT: "delivered" never saved'),
  'lock-ignored': (s) => s.replace('mine: !!x.token && x.token === myToken(n)', 'mine: true /* FAULT: anyone scanning the code orders for the table */'),
  'waiter-prices': (s) => s.replace("const PRICES = PAGE !== 'waiter';", 'const PRICES = true; // FAULT: prices on the waiter panel'),
  'wait-wrong': (s) => s.replace('const waitMin = (o) => Math.max(0, Math.floor((Date.now() - o.at) / 60000));', 'const waitMin = (o) => Math.max(0, Math.floor((Date.now() - o.at) / 3600000)); // FAULT: hours shown as minutes'),
  'tip-wrong-staff': (s) => s.replace('staff: f.elements.staff.value, amount', "staff: N().staff[0].id, amount /* FAULT: every tip goes to the first waiter */"),
  'release-lost': (s) => s.replace('const tb = tables(); delete tb[n]; saveTables(tb);', 'const tb = tables(); delete tb[n]; // FAULT: the table is never freed'),
  'qr-wrong': (s) => s,
  'tables-everywhere': (s) => s.replace('const hasTables = () => !!N().tables;', 'const hasTables = () => true; // FAULT: tables in a delivery-only niche'),
};
const FAULT_PAGES = { 'qr-wrong': { qrShift: true }, 'tables-everywhere': { tablesAlways: true } };
for (const [name, fault] of Object.entries(FAULTS)) {
  const faulty = fault(js);
  if (name !== 'good' && faulty === js && !FAULT_PAGES[name]) throw new Error(`fault ${name} did not apply`);
  BASE = `/tests/fixtures/menu/${name}/`;
  for (const [rel, html] of Object.entries(await generate(FAULT_PAGES[name]))) files[path.join('tests', 'fixtures', 'menu', name, rel, 'index.html')] = html.replace('<meta name="viewport"', '<meta name="robots" content="noindex">\n<meta name="viewport"');
  files[path.join('tests', 'fixtures', 'menu', name, 'assets', 'menu.js')] = faulty;
}
BASE = '/menu/';

let stale = 0;
for (const [rel, content] of Object.entries(files)) {
  const file = path.join(ROOT, rel);
  const old = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null;
  if (old === content) continue;
  stale += 1;
  if (check) { console.log(`out of date: ${rel}`); continue; }
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content);
}
if (check) {
  console.log(stale ? `${stale} menu files out of date: run node scripts/build-menu.mjs` : 'menu pages up to date');
  process.exit(stale ? 1 : 0);
}
console.log(`menu: 4 pages, ${Object.keys(FAULTS).length} M21 fixtures, ${stale} files written`);
