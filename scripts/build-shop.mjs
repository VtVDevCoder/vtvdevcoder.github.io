#!/usr/bin/env node
// Builds the demo shop (/shop/) as static HTML from shop/data/products.json:
// one page per product and per category, the store's fixed pages, product
// illustrations, the palette tokens in shop.css and the sitemap. Run after
// editing the catalogue, the texts or a template:
//   node scripts/build-shop.mjs
// CI runs it with --check and fails when the committed pages are out of date.
//
// Languages: the HTML is pt-BR (what crawlers index). Every text carries a key
// (data-i18n, data-i18n-html, data-i18n-attr) and each page embeds the pt, en
// and es strings it uses (#i18n); shop.js swaps them in when the visitor's
// language is not Portuguese. Texts live in scripts/shop-text.mjs (interface,
// niche copy) and in products.json (catalogue).
//
// Niches: the shop holds one catalogue per niche (clothing, semi-jewellery).
// Pages that belong to every niche carry one block per niche (.nv-<niche>) and
// CSS shows the one in <html data-niche>, set from the visitor's brand preview.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { nicheParamScript } from './niche-param.mjs';
import { productSvg } from './shop-art.mjs';
import { TEXT, NICHE_TEXT } from './shop-text.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SHOP = path.join(ROOT, 'shop');
const ORIGIN = 'https://vtvdevcoder.github.io';
const ASSETS = '/shop/'; // images, CSS and logo always come from the real shop
let BASE = '/shop/'; // the shop's root; fixtures are built under another one
const data = JSON.parse(fs.readFileSync(path.join(SHOP, 'data', 'products.json'), 'utf8'));
const { niches: NICHES, colors, categories } = data;
let { products } = data;
const PALETTES = JSON.parse(fs.readFileSync(path.join(SHOP, 'data', 'palettes.json'), 'utf8'));
const NICHE_IDS = Object.keys(NICHES);
const MAIN = NICHE_IDS[0]; // the store a visitor sees before choosing anything
const check = process.argv.includes('--check');

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const brl = (n) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }).replace(/ /g, ' ');
const catOf = (slug) => categories.find((c) => c.slug === slug);
const json = (o) => JSON.stringify(o).replace(/</g, '\\u003c');
const brandOf = (niche) => NICHES[niche].brand;

// ---------------------------------------------------------------- texts
// One flat dictionary: key → [pt, en, es].
const DICT = { ...TEXT };
for (const [niche, texts] of Object.entries(NICHE_TEXT)) for (const [k, v] of Object.entries(texts)) DICT[`${niche}:${k}`] = v;
for (const p of data.products) for (const f of ['name', 'description', 'composition', 'care']) DICT[`p:${p.slug}:${f}`] = [p[f], p.en[f], p.es[f]];
for (const c of categories) for (const f of ['name', 'title', 'description']) DICT[`c:${c.slug}:${f}`] = [c[f], c.en[f], c.es[f]];
for (const [k, c] of Object.entries(colors)) DICT[`col:${k}`] = [c.name, c.en, c.es];

let KEYS; // keys used by the page being built
let PAGE_NICHE; // niche whose brand fills {brand} in the page's pt-BR HTML
const fill = (s, niche = PAGE_NICHE) => s.replaceAll('{base}', BASE).replaceAll('{brand}', brandOf(niche));
function use(key) {
  if (!DICT[key]) throw new Error(`no text for key ${key}`);
  KEYS.add(key);
  return DICT[key];
}
const pt = (key, niche) => fill(use(key)[0], niche); // raw pt-BR string
const tx = (key, niche) => esc(pt(key, niche)); // escaped, for HTML
// An element whose text is a key; keys ending in .html hold trusted markup.
const el = (tag, key, attrs = '', niche) => (key.endsWith('.html')
  ? `<${tag}${attrs} data-i18n-html="${key}">${pt(key, niche)}</${tag}>`
  : `<${tag}${attrs} data-i18n="${key}">${tx(key, niche)}</${tag}>`);
const span = (key) => el('span', key);
// Attributes whose values are keys: at({ 'aria-label': 'ico.bag' }).
const at = (map) => {
  const pairs = Object.entries(map);
  return `${pairs.map(([a, k]) => ` ${a}="${tx(k)}"`).join('')} data-i18n-attr="${pairs.map(([a, k]) => `${a}:${k}`).join(';')}"`;
};
const pname = (p) => span(`p:${p.slug}:name`);
const cname = (c) => span(`c:${c.slug}:name`);
const colorName = (k) => span(`col:${k}`);
const sizeLabel = (s) => (DICT[`size.${s}`] ? span(`size.${s}`) : `<span translate="no">${esc(s)}</span>`);
const brandSpan = (niche = PAGE_NICHE) => `<span data-brand translate="no">${esc(brandOf(niche))}</span>`;
// One block per niche: CSS shows the visitor's.
const perNiche = (fn, tag = 'div') => NICHE_IDS.map((n) => `<${tag} class="nv nv-${n}">${fn(n)}</${tag}>`).join('');

// ---------------------------------------------------------------- images
// Products with a photo show it for every colour (the photo shows the first colour);
// products without one fall back to a generated drawing per colour.
const photoUrl = (file, small) => `${ASSETS}assets/photos/${file}${small ? '-sm' : ''}.webp`;
const imageOf = (p, color = p.colors[0], small = false) => (p.photo ? photoUrl(p.photo.file, small) : `${ASSETS}assets/img/${p.slug}-${color}.svg`);
const srcset = (p) => (p.photo ? ` srcset="${photoUrl(p.photo.file, true)} 300w, ${photoUrl(p.photo.file)} 600w"` : '');
const CARD_SIZES = ' sizes="(max-width: 600px) 50vw, (max-width: 900px) 33vw, 300px"';
const productUrl = (p) => `${BASE}p/${p.slug}/`;
const categoryUrl = (c) => `${BASE}c/${c.slug}/`;
// The store's mark, drawn inline in the palette's colours (accent and the text that
// sits on it), so it follows the visitor's palette and the dark theme. One per
// niche; CSS shows the visitor's. A logo the visitor uploads replaces it (shop.js).
const MARKS = {
  roupas: '<circle cx="16" cy="16" r="15" style="fill:var(--accent)"/><path d="M7 19c3-3 6-3 9 0s6 3 9 0" style="stroke:var(--on-accent)" stroke-width="2.2" fill="none" stroke-linecap="round"/><path d="M7 13c3-3 6-3 9 0s6 3 9 0" style="stroke:var(--on-accent)" stroke-width="2.2" fill="none" stroke-linecap="round" opacity=".6"/>',
  semijoias: '<circle cx="16" cy="16" r="15" style="fill:var(--accent)"/><path d="M16 6.5l2.1 7.4 7.4 2.1-7.4 2.1-2.1 7.4-2.1-7.4-7.4-2.1 7.4-2.1z" style="fill:var(--on-accent)"/>',
};
const logoMark = (size) => `${NICHE_IDS.map((n) => `<svg class="mark nv-${n}" viewBox="0 0 32 32" width="${size}" height="${size}" aria-hidden="true">${MARKS[n]}</svg>`).join('')}<img alt="" width="${size}" height="${size}" data-logo hidden>`;
const logoUrl = (niche) => `${ASSETS}assets/${NICHES[niche].logo ?? 'logo.svg'}`;

// Compact catalogue for the pages that render from device storage (cart, favourites, search, account).
const catalogData = () => products.map((p) => ({
  s: p.slug, n: p.name, c: p.category, v: p.niche, p: p.price, k: p.compareAt, cl: p.colors, z: p.sizes, i: imageOf(p), t: imageOf(p, undefined, true),
  im: Object.fromEntries(p.colors.map((c) => [c, imageOf(p, c, true)])),
}));
const COLOR_NAMES = Object.fromEntries(Object.entries(colors).map(([k, v]) => [k, v.name]));
const catalogKeys = () => {
  for (const p of products) use(`p:${p.slug}:name`);
  for (const k of Object.keys(colors)) use(`col:${k}`);
  for (const c of categories) use(`c:${c.slug}:name`);
  for (const k of Object.keys(DICT)) if (k.startsWith('size.')) use(k);
};

const ICONS = {
  search: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>',
  heart: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.5-7 10-7 10z"/></svg>',
  user: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/></svg>',
  bag: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 8h14l-1 12H6z"/><path d="M9 8a3 3 0 0 1 6 0"/></svg>',
  menu: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>',
  sun: '<svg class="sun" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
  spark: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/></svg>',
  moon: '<svg class="moon" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/></svg>',
};

// Runs before the first paint: the saved theme and language (shared with the
// rest of the portfolio) and the visitor's brand preview (niche, palette). When
// the page will be translated or renamed, it stays hidden until shop.js has done
// it (at most 2.5 s), so nobody sees the Portuguese text flash.
const HEAD_SCRIPT = `(function(){var d=document.documentElement,s=localStorage,b=null,l=null;${nicheParamScript('shop', 'sl_brand')}try{var t=s.getItem('theme');if(t==='dark'||t==='light')d.dataset.theme=t;b=JSON.parse(s.getItem('sl_brand')||'null');l=s.getItem('lang')}catch(e){}var P=${json(Object.fromEntries(NICHE_IDS.map((n) => [n, NICHES[n].palette])))};if(b&&b.niche){d.dataset.niche=b.niche==='semijoias'?'semijoias':'roupas';d.dataset.pal=b.pal||P[d.dataset.niche]}else{try{if(d.dataset.fixedNiche)sessionStorage.setItem('sl_niche',d.dataset.niche);else{var v=sessionStorage.getItem('sl_niche');if(P[v]){d.dataset.niche=v;d.dataset.pal=P[v]}}}catch(e){}}if(!/^(pt|en|es)$/.test(l||'')){l='en';var n=navigator.languages&&navigator.languages.length?navigator.languages:[navigator.language];for(var i=0;i<n.length;i++){var c=String(n[i]||'').slice(0,2).toLowerCase();if(/^(pt|en|es)$/.test(c)){l=c;break}}}d.dataset.lang=l;if(l!=='pt'||d.dataset.niche!==d.dataset.pageNiche||(b&&(b.name||b.headline||b.about||b.logo))){d.classList.add('i18n-wait');setTimeout(function(){d.classList.remove('i18n-wait')},2500)}})();`;

// Palette tokens for shop.css: light by default, dark from the toggle or the system.
const TOKEN_NAMES = { bg: '--bg', surface: '--surface', sand: '--sand', ink: '--ink', muted: '--muted', line: '--line', accent: '--accent', onAccent: '--on-accent' };
const tokens = (set) => Object.entries(TOKEN_NAMES).map(([k, v]) => `${v}:${set[k]}`).join(';');
function paletteCss() {
  const all = Object.values(PALETTES).flatMap((group) => Object.entries(group));
  const others = NICHE_IDS.filter((n) => n !== MAIN);
  return [
    `:root{${tokens(PALETTES[MAIN][NICHES[MAIN].palette].light)}}`,
    ...all.map(([name, p]) => `:root[data-pal=${name}]{${tokens(p.light)}}`),
    ...all.map(([name, p]) => `:root[data-pal=${name}][data-theme=dark]{${tokens(p.dark)}}`),
    '@media (prefers-color-scheme:dark){',
    ...all.map(([name, p]) => `:root[data-pal=${name}]:not([data-theme=light]){${tokens(p.dark)}}`),
    '}',
    // niche blocks: the main niche shows unless another one is chosen
    ...others.map((n) => `:root:not([data-niche=${n}]) .nv-${n},:root[data-niche=${n}] .nv-${MAIN}{display:none!important}`),
  ].join('\n');
}

// The brand preview panel ("see it with your brand"), on every page: niche, name,
// palette, logo and three texts, applied at once and kept on the device (shop.js).
const PANEL_NICHES = Object.keys(PALETTES); // roupas, semijoias, outro
function brandPanel() {
  const swatch = (name, pal) => `<label class="pal" data-pal-for="${PANEL_NICHES.find((n) => PALETTES[n][name])}"><input type="radio" name="pal" value="${name}"><span class="pal-sw" aria-hidden="true">${['bg', 'surface', 'accent', 'ink'].map((k) => `<i style="background:${pal.light[k]}"></i>`).join('')}</span>${span(`pal.${name}`)}</label>`;
  return `<button class="bp-open" type="button" data-bp-open aria-haspopup="dialog" aria-controls="bp">${ICONS.spark}${span('bp.open')}</button>
<dialog class="bp" id="bp" aria-labelledby="bp-title">
  <form class="bp-form" data-bp-form method="dialog" novalidate>
    <div class="bp-head">${el('h2', 'bp.title', ' id="bp-title"')}<button class="bp-x" type="submit" value="close"${at({ 'aria-label': 'bp.close' })}>×</button></div>
    ${el('p', 'bp.lead', ' class="muted small"')}
    <fieldset class="bp-niche">${el('legend', 'bp.niche')}${PANEL_NICHES.map((n) => `<label class="chip"><input type="radio" name="niche" value="${n}">${span(`bp.n.${n}`)}</label>`).join('')}</fieldset>
    <div class="bp-other" data-bp-other hidden><label>${span('bp.other')}<input name="other" maxlength="40"${at({ placeholder: 'bp.otherPh' })} autocomplete="off"></label>${el('p', 'bp.otherNote', ' class="muted small"')}</div>
    <label>${span('bp.name')}<input name="name" maxlength="32"${at({ placeholder: 'bp.namePh' })} autocomplete="organization"></label>
    <fieldset class="bp-pals">${el('legend', 'bp.palette')}${PANEL_NICHES.flatMap((n) => Object.entries(PALETTES[n]).map(([name, pal]) => swatch(name, pal))).join('')}</fieldset>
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

function layout({ url, title, description, h1Hidden = false, noindex = false, ld = [], body, catalog = false, bodyClass = '', email = false, niche = MAIN, fixedNiche = false }) {
  const canonical = ORIGIN + url;
  const home = url === BASE;
  const fullTitle = home ? `${brandOf(niche)} · ${pt(`${niche}:n.tagline`, niche)}` : `${pt(title, niche)} | ${brandOf(niche)}`;
  const header = `<div class="demo">${el('p', 'demo.html', ' role="note"')}
  <div class="prefs"><label class="sr" for="lang" data-i18n="ui.lang">${tx('ui.lang')}</label><select id="lang" translate="no"><option value="pt">PT</option><option value="en">EN</option><option value="es">ES</option></select><button id="theme" type="button"${at({ 'aria-label': 'ui.toDark' })} aria-pressed="false">${ICONS.sun}${ICONS.moon}</button></div></div>
<header class="top">
  <div class="wrap bar">
    <details class="menu">
      <summary${at({ 'aria-label': 'nav.menu' })}>${ICONS.menu}</summary>
      <nav${at({ 'aria-label': 'nav.menuLabel' })}>${el('a', 'nav.home', ` href="${BASE}"`)}${categories.map((c) => `<a class="nv-${c.niche}" href="${categoryUrl(c)}">${cname(c)}</a>`).join('')}${el('a', 'nav.about', ` href="${BASE}about/"`)}${el('a', 'nav.contact', ` href="${BASE}contact/"`)}</nav>
    </details>
    <a class="logo" href="${BASE}"${at({ 'aria-label': 'logo.home' })}>${logoMark(28)}${brandSpan(niche)}</a>
    <nav class="cats"${at({ 'aria-label': 'nav.cats' })}>${categories.map((c) => `<a class="nv-${c.niche}" href="${categoryUrl(c)}"${url.startsWith(categoryUrl(c)) ? ' aria-current="page"' : ''}>${cname(c)}</a>`).join('')}${el('a', 'nav.about', ` href="${BASE}about/"`)}</nav>
    <div class="tools">
      <form class="find" action="${BASE}search/" role="search"><label class="sr" for="q" data-i18n="find.label">${tx('find.label')}</label><input id="q" name="q" type="search"${at({ placeholder: 'find.ph' })} autocomplete="off"><button type="submit"${at({ 'aria-label': 'find.go' })}>${ICONS.search}</button></form>
      <a class="ico" href="${BASE}favorites/"${at({ 'aria-label': 'ico.favs' })}>${ICONS.heart}<span class="badge" data-fav-count hidden translate="no">0</span></a>
      <a class="ico" href="${BASE}account/"${at({ 'aria-label': 'ico.account' })} data-account-link>${ICONS.user}</a>
      <a class="ico" href="${BASE}cart/"${at({ 'aria-label': 'ico.bag' })}>${ICONS.bag}<span class="badge" data-cart-count hidden translate="no">0</span></a>
    </div>
  </div>
</header>`;
  const footer = `<footer class="foot">
  <div class="wrap cols">
    <div><p class="logo small">${logoMark(24)}${brandSpan(niche)}</p>${perNiche((n) => el('p', `${n}:n.blurb`, ' data-about', n))}</div>
    <nav${at({ 'aria-label': 'foot.store' })}>${el('h2', 'foot.store')}${categories.map((c) => `<a class="nv-${c.niche}" href="${categoryUrl(c)}">${cname(c)}</a>`).join('')}${el('a', 'foot.size', ` href="${BASE}size-guide/"`)}</nav>
    <nav${at({ 'aria-label': 'foot.help' })}>${el('h2', 'foot.help')}${el('a', 'foot.contact', ` href="${BASE}contact/"`)}${el('a', 'foot.shipping', ` href="${BASE}shipping-returns/"`)}${el('a', 'foot.privacy', ` href="${BASE}privacy/"`)}${el('a', 'ico.account', ` href="${BASE}account/"`)}</nav>
    <div>${el('h2', 'foot.news')}<form class="news" data-newsletter>${el('label', 'foot.newsLabel', ' for="news-email"')}<div class="row"><input id="news-email" type="email" required${at({ placeholder: 'foot.newsPh' })} autocomplete="email">${el('button', 'foot.subscribe', ' class="btn" type="submit"')}</div><p class="msg" role="status"></p></form></div>
  </div>
  ${el('p', 'foot.legal.html', ' class="wrap legal"')}
</footer>`;
  const skip = el('a', 'skip', ' class="skip" href="#main"');
  const panel = brandPanel();
  for (const k of Object.keys(DICT)) if (/^(js|ui|bp|bc|pal)\./.test(k)) use(k); // texts shop.js builds at run time (bag, panel, contact)
  for (const n of NICHE_IDS) use(`${n}:n.tagline`);
  if (!home) use(title);
  if (catalog) catalogKeys();
  const i18n = {
    t: Object.fromEntries([...KEYS].sort().map((k) => [k, DICT[k].map((s) => s.replaceAll('{base}', BASE))])),
    brands: Object.fromEntries(NICHE_IDS.map((n) => [n, brandOf(n)])),
    logos: Object.fromEntries(NICHE_IDS.map((n) => [n, logoUrl(n)])),
    title: home ? null : title,
  };
  return `<!DOCTYPE html>
<html lang="pt-BR" data-niche="${niche}" data-page-niche="${niche}"${fixedNiche ? ' data-fixed-niche' : ''} data-pal="${NICHES[niche].palette}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<script>${HEAD_SCRIPT}</script>
<title>${esc(fullTitle)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${canonical}">
${noindex ? '<meta name="robots" content="noindex,follow">\n' : ''}<meta name="theme-color" content="#f6f2ea">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${esc(brandOf(niche))}">
<meta property="og:title" content="${esc(fullTitle)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${canonical}">
<meta property="og:locale" content="pt_BR">
<link rel="icon" href="${logoUrl(niche)}" type="image/svg+xml">
<link rel="stylesheet" href="${ASSETS}assets/shop.css">
${ld.map((o) => `<script type="application/ld+json">${json(o)}</script>`).join('\n')}
<script src="/assets/portfolio-email.js" defer></script>
<script src="${BASE}assets/shop.js" defer></script>
<script src="/assets/analytics.js" defer></script>
</head>
<body class="${bodyClass}">
${skip}
${header}
<main id="main"${h1Hidden ? ' class="flush"' : ''}>
${body}
</main>
${footer}
${panel}
<div class="toast" role="status" aria-live="polite"></div>
<script type="application/json" id="i18n">${json(i18n)}</script>
${catalog ? `<script type="application/json" id="catalog">${json({ colors: COLOR_NAMES, products: catalogData() })}</script>\n` : ''}</body>
</html>
`;
}

const price = (p) => `<span class="price" translate="no">${p.compareAt ? `<s>${brl(p.compareAt)}</s> ` : ''}<b>${brl(p.price)}</b></span>`;
const card = (p, { lazy = true } = {}) => `<article class="card" data-slug="${p.slug}" data-price="${p.price}" data-sizes="${p.sizes.join(' ')}" data-colors="${p.colors.join(' ')}" data-best="${p.bestseller ? 1 : 0}" data-new="${p.new ? 1 : 0}">
  <a href="${productUrl(p)}"><span class="ph"><img src="${imageOf(p)}"${srcset(p)}${CARD_SIZES} alt="${tx(`p:${p.slug}:name`)}" data-i18n-attr="alt:p:${p.slug}:name" width="600" height="750"${lazy ? ' loading="lazy" decoding="async"' : ''}></span>
  <h3>${pname(p)}</h3></a>
  ${price(p)}
  <p class="sw">${p.colors.map((c) => `<i style="--c:${colors[c].hex}"></i>`).join('')}<span class="sr">${span('colors')}: ${p.colors.map(colorName).join(', ')}</span></p>
  ${p.compareAt ? el('span', 'tag.sale', ' class="tag"') : p.new ? el('span', 'tag.new', ' class="tag"') : ''}
</article>`;
const crumbs = (items) => `<nav class="crumbs wrap"${at({ 'aria-label': 'crumbs' })}><ol>${items.map(([label, href], i) =>
  `<li>${href && i < items.length - 1 ? `<a href="${href}">${label}</a>` : `<span aria-current="page">${label}</span>`}</li>`).join('')}</ol></nav>`;
const crumbsLd = (items) => ({
  '@context': 'https://schema.org', '@type': 'BreadcrumbList',
  itemListElement: items.map(([name, href], i) => ({ '@type': 'ListItem', position: i + 1, name, item: ORIGIN + href })),
});
const orgLd = (niche) => ({
  '@context': 'https://schema.org', '@type': NICHES[niche].schemaType ?? 'ClothingStore', name: brandOf(niche), url: ORIGIN + BASE, logo: `${ORIGIN}${logoUrl(niche)}`,
  description: NICHES[niche].schemaDescription ?? 'Loja fictícia de roupas de linho, criada como projeto de portfólio.', priceRange: NICHES[niche].priceRange ?? 'R$ 89 – R$ 459',
  address: { '@type': 'PostalAddress', addressLocality: 'Florianópolis', addressRegion: 'SC', addressCountry: 'BR' },
});

// ---------------------------------------------------------------- pages
function generate() {
const pages = {};
// Builds one page: keys are collected while its body is written.
const page = (rel, niche, fn) => { KEYS = new Set(); PAGE_NICHE = niche; pages[rel] = layout({ niche, ...fn() }); };

page('', MAIN, () => ({
  url: BASE,
  description: 'Sal & Linho: vestidos, camisas, calças e acessórios de linho para o verão, feitos em pequenos lotes. Peça pelo WhatsApp.',
  ld: [orgLd(MAIN), { '@context': 'https://schema.org', '@type': 'WebSite', name: brandOf(MAIN), url: ORIGIN + BASE,
    potentialAction: { '@type': 'SearchAction', target: `${ORIGIN}${BASE}search/?q={q}`, 'query-input': 'required name=q' } }],
  body: perNiche((n) => {
    const ph = NICHES[n].photos;
    const cats = categories.filter((c) => c.niche === n);
    const list = products.filter((p) => p.niche === n);
    const first = n === MAIN;
    const wide = ph.heroWide?.file ?? 'hero-wide', tall = ph.heroTall?.file ?? 'hero-tall';
    return `<section class="hero">
  <picture>
    <source media="(max-width: 700px)" srcset="${photoUrl(tall, true)} 480w, ${photoUrl(tall)} 800w" sizes="100vw" width="800" height="1000">
    <img src="${photoUrl(wide)}" srcset="${photoUrl(wide, true)} 960w, ${photoUrl(wide)} 1600w" sizes="100vw" alt="" width="1600" height="700"${first ? ' fetchpriority="high"' : ' loading="lazy"'}>
  </picture>
  <div class="wrap hero-in">
    <div class="copy">
      ${el('p', `${n}:n.eyebrow`, ' class="eyebrow"', n)}
      ${first ? el('h1', `${n}:n.headline`, ' data-headline', n) : el('p', `${n}:n.headline`, ' class="h1" role="heading" aria-level="1" data-headline', n) /* one <h1> per page for crawlers */}
      ${el('p', `${n}:n.lead`, ' class="lead"', n)}
      <p class="ctas">${NICHES[n].ctas.map((slug, i) => el('a', `${n}:n.cta${i + 1}`, ` class="btn${i ? ' ghost' : ''}" href="${categoryUrl(catOf(slug))}"`, n)).join('')}</p>
    </div>
  </div>
</section>
<section class="wrap perks"${at({ 'aria-label': 'home.perks' })}>
  ${[1, 2, 3, 4].map((i) => el('p', `${n}:n.perk${i}.html`, '', n)).join('')}
</section>
<section class="wrap block">
  ${el('h2', 'home.byCat')}
  <div class="tiles">${cats.map((c) => `<a class="tile" href="${categoryUrl(c)}"><img src="${photoUrl(c.photo.file)}" srcset="${photoUrl(c.photo.file, true)} 300w, ${photoUrl(c.photo.file)} 600w"${CARD_SIZES} alt="" width="600" height="750" loading="lazy" decoding="async">${cname(c)}</a>`).join('')}</div>
</section>
<section class="wrap block">
  <div class="head">${el('h2', 'home.best')}${el('a', 'home.all', ` href="${BASE}search/?q="`)}</div>
  <div class="grid">${list.filter((p) => p.bestseller).slice(0, 4).map((p) => card(p)).join('')}</div>
</section>
<section class="story">
  <div class="wrap story-in">
    ${el('h2', `${n}:n.storyH`, '', n)}
    ${el('p', `${n}:n.story`, '', n)}
    ${el('a', `${n}:n.storyCta`, ` class="btn ghost" href="${BASE}about/"`, n)}
  </div>
</section>
<section class="wrap block">
  <div class="head">${el('h2', 'home.new')}</div>
  <div class="grid">${list.filter((p) => p.new).slice(0, 4).map((p) => card(p)).join('')}</div>
</section>`;
  }),
}));

for (const c of categories) {
  const list = products.filter((p) => p.category === c.slug);
  if (!list.length) continue;
  const sizes = [...new Set(list.flatMap((p) => p.sizes))];
  const cs = [...new Set(list.flatMap((p) => p.colors))];
  const max = Math.ceil(Math.max(...list.map((p) => p.price)) / 10) * 10; // on the range's step, or the browser rounds it down and hides the dearest product
  page(`c/${c.slug}/`, c.niche, () => ({
    fixedNiche: true,
    url: categoryUrl(c), title: `c:${c.slug}:title`, description: c.description,
    ld: [crumbsLd([['Início', BASE], [c.name, categoryUrl(c)]]), { '@context': 'https://schema.org', '@type': 'ItemList', name: c.title,
      itemListElement: list.map((p, i) => ({ '@type': 'ListItem', position: i + 1, url: ORIGIN + productUrl(p) })) }],
    body: `${crumbs([[span('nav.home'), BASE], [cname(c), categoryUrl(c)]])}
<section class="wrap listing">
  <header class="list-head">${el('h1', `c:${c.slug}:title`)}${el('p', `c:${c.slug}:description`)}</header>
  <details class="filter-box" open data-filter-box>${el('summary', 'list.filter')}
  <form class="filters" data-filters${at({ 'aria-label': 'list.filterLabel' })}>
    <fieldset>${el('legend', 'list.size')}${sizes.map((s) => `<label class="chip"><input type="checkbox" name="size" value="${s}">${sizeLabel(s)}</label>`).join('')}</fieldset>
    <fieldset>${el('legend', 'list.color')}${cs.map((k) => `<label class="chip"><input type="checkbox" name="color" value="${k}"><span><i style="--c:${colors[k].hex}"></i>${colorName(k)}</span></label>`).join('')}</fieldset>
    <label class="range">${span('list.upTo')} <output name="maxOut" translate="no">${brl(max)}</output><input type="range" name="max" min="0" max="${max}" step="10" value="${max}"></label>
    <label class="sort">${span('list.sort')} <select name="sort">${el('option', 'list.relevance', ' value="relevance"')}${el('option', 'list.priceAsc', ' value="price-asc"')}${el('option', 'list.priceDesc', ' value="price-desc"')}${el('option', 'list.newest', ' value="new"')}</select></label>
    ${el('button', 'list.clear', ' class="link" type="reset"')}
  </form>
  </details>
  <p class="count" role="status"><span data-shown translate="no">${list.length}</span> ${span('list.products')}</p>
  <div class="grid" data-list>${list.map((p, i) => card(p, { lazy: i > 3 })).join('')}</div>
  <p class="empty" data-empty hidden>${span('list.empty')} ${el('button', 'list.clear', ' class="link" type="button" data-clear')}</p>
</section>`,
  }));
}

for (const p of products) {
  const c = catOf(p.category);
  const related = products.filter((x) => x.category === p.category && x.slug !== p.slug).slice(0, 4);
  const brand = brandOf(p.niche);
  page(`p/${p.slug}/`, p.niche, () => ({
    fixedNiche: true,
    url: productUrl(p), title: `p:${p.slug}:name`,
    description: `${p.name} da ${brand}: ${p.description}`.slice(0, 155).replace(/\s+\S*$/, '') + '.',
    ld: [{
      '@context': 'https://schema.org', '@type': 'Product', name: p.name, sku: p.sku, description: p.description,
      image: [...new Set(p.colors.map((k) => ORIGIN + imageOf(p, k)))], brand: { '@type': 'Brand', name: brand }, category: c.name,
      color: p.colors.map((k) => colors[k].name).join(', '), material: p.composition,
      offers: { '@type': 'Offer', url: ORIGIN + productUrl(p), priceCurrency: 'BRL', price: p.price.toFixed(2),
        availability: 'https://schema.org/InStock', itemCondition: 'https://schema.org/NewCondition', priceValidUntil: '2027-12-31' },
    }, crumbsLd([['Início', BASE], [c.name, categoryUrl(c)], [p.name, productUrl(p)]])],
    body: `${crumbs([[span('nav.home'), BASE], [cname(c), categoryUrl(c)], [pname(p), productUrl(p)]])}
<section class="wrap pdp" data-product="${p.slug}" data-price="${p.price}">
  <div class="gallery">
    <div class="zoom"${p.photo ? ` data-zoom="${photoUrl(`${p.photo.file}-lg`)}"` : ''}><img id="pdp-img" src="${imageOf(p)}"${srcset(p)} sizes="(max-width: 900px) 100vw, 560px" alt="${tx(`p:${p.slug}:name`)}" data-i18n-attr="alt:p:${p.slug}:name" width="600" height="750" fetchpriority="high" draggable="false"></div>
    ${p.photo ? `<p class="zoom-hint" aria-hidden="true">${el('span', 'pdp.hintMouse', ' class="mouse"')}${el('span', 'pdp.hintTouch', ' class="touch"')}</p>` : ''}
    ${p.photo ? `<p class="credit">${span('pdp.inPhoto')} ${colorName(p.colors[0])} · <a href="${p.photo.credit}" rel="noopener" data-i18n="pdp.photoBy">${tx('pdp.photoBy')}</a></p>` : ''}
  </div>
  <div class="buy">
    <p class="eyebrow">${cname(c)} · <span translate="no">Ref. ${p.sku}</span></p>
    ${el('h1', `p:${p.slug}:name`)}
    <p class="big">${price(p)}</p>
    <p class="inst" data-i18n="pdp.inst" data-amount="${brl(p.price / 3)}">${esc(pt('pdp.inst').replace('{amount}', brl(p.price / 3)))}</p>
    <form class="add" data-add-form novalidate>
      <fieldset class="opts"><legend>${span('pdp.color')} <span data-color-name>${colorName(p.colors[0])}</span></legend>
        ${p.colors.map((k, i) => `<label class="swatch"${at({ title: `col:${k}` })}><input type="radio" name="color" value="${k}" data-img="${p.photo ? '' : imageOf(p, k)}"${at({ 'aria-label': `col:${k}` })}${i === 0 ? ' checked' : ''}><span style="--c:${colors[k].hex}"></span></label>`).join('')}
      </fieldset>
      <fieldset class="opts"><legend>${span('pdp.size')} ${p.sizes.length > 1 ? el('a', 'foot.size', ` href="${BASE}size-guide/"`) : ''}</legend>
        ${p.sizes.map((s) => `<label class="chip"><input type="radio" name="size" value="${s}"${p.sizes.length === 1 ? ' checked' : ''} required>${sizeLabel(s)}</label>`).join('')}
        ${el('p', 'pdp.pickSize', ' class="err" data-size-error hidden')}
      </fieldset>
      <div class="qty-row">${el('label', 'pdp.qty', ' for="qty"')}<div class="qty"><button type="button" data-step="-1"${at({ 'aria-label': 'pdp.less' })}>−</button><input id="qty" name="qty" type="number" min="1" max="10" value="1" inputmode="numeric"><button type="button" data-step="1"${at({ 'aria-label': 'pdp.more' })}>+</button></div></div>
      <p class="actions">${el('button', 'pdp.add', ' class="btn wide" type="submit" data-add')}<button class="btn ghost icon" type="button" data-fav="${p.slug}" aria-pressed="false"${at({ 'aria-label': 'js.favAdd' })}>${ICONS.heart}</button></p>
    </form>
    ${el('p', `${p.niche}:n.ship`, ' class="ship"')}
    <details open>${el('summary', 'pdp.desc')}${el('p', `p:${p.slug}:description`)}</details>
    <details>${el('summary', 'pdp.care')}${el('p', `p:${p.slug}:composition`)}${el('p', `p:${p.slug}:care`)}</details>
    <details>${el('summary', 'pdp.returns')}${el('p', 'pdp.returnsText.html')}</details>
  </div>
</section>
${related.length ? `<section class="wrap block">${el('h2', 'pdp.related')}<div class="grid">${related.map((x) => card(x)).join('')}</div></section>` : ''}`,
  }));
}

const simple = (slug, title, description, inner, opts = {}) => {
  page(`${slug}/`, MAIN, () => {
    const html = inner();
    return { url: `${BASE}${slug}/`, title, description, ...opts,
      body: `${opts.noindex ? '' : crumbs([[span('nav.home'), BASE], [span(title), `${BASE}${slug}/`]])}\n<section class="wrap page ${slug}">\n${html}\n</section>` };
  });
};
const emptyBag = () => `<div class="empty-state" data-cart-empty hidden>${el('p', 'cart.empty')}${el('a', 'cart.browse', ` class="btn" href="${BASE}"`)}</div>`;
const opt = (key) => `<small data-i18n="${key}">${tx(key)}</small>`;

simple('search', 'page.search', 'Busque vestidos, camisas, calças e acessórios de linho na Sal & Linho.', () => `${el('h1', 'search.h1')}
<form class="find big" action="${BASE}search/" role="search"><label class="sr" for="q2" data-i18n="page.search">${tx('page.search')}</label><input id="q2" name="q" type="search"${at({ placeholder: 'search.ph' })} data-search-input>${el('button', 'find.go', ' class="btn" type="submit"')}</form>
<p class="count" role="status" data-search-status></p>
<div class="grid" data-search-results></div>`, { noindex: true, catalog: true });

simple('cart', 'page.cart', 'Sua sacola de compras na Sal & Linho.', () => `${el('h1', 'page.cart')}
<div class="cart" data-cart>
  <div class="lines" data-cart-lines></div>
  <aside class="summary"${at({ 'aria-label': 'cart.summary' })}>
    <p>${span('cart.subtotal')}<b data-subtotal translate="no">R$ 0,00</b></p>
    <p class="muted">${span('cart.shipping')}${span('cart.atCheckout')}</p>
    ${el('a', 'cart.checkout', ` class="btn wide" href="${BASE}checkout/" data-to-checkout`)}
    ${el('a', 'cart.continue', ` class="link" href="${BASE}"`)}
  </aside>
</div>
${emptyBag()}`, { noindex: true, catalog: true });

simple('checkout', 'page.checkout', 'Finalize seu pedido na Sal & Linho e envie pelo WhatsApp.', () => `${el('h1', 'page.checkout')}
<form class="checkout" data-checkout novalidate>
  <div class="steps">
    <fieldset>${el('legend', 'co.you')}
      <label>${span('co.name')}<input name="name" required autocomplete="name"></label>
      <label>${span('co.phone')}<input name="phone" type="tel" required autocomplete="tel" placeholder="(48) 99999-9999" pattern="[0-9 ()+-]{10,}"></label>
      <label>${span('co.email')} ${opt('co.emailHint')}<input name="email" type="email" autocomplete="email"></label>
    </fieldset>
    <fieldset>${el('legend', 'co.delivery')}
      <label class="radio"><input type="radio" name="delivery" value="local" checked> ${span('co.local')}</label>
      <label class="radio"><input type="radio" name="delivery" value="mail"> ${span('co.mail')}</label>
      <label class="radio"><input type="radio" name="delivery" value="pickup"> ${span('co.pickup')}</label>
      <div class="address" data-address>
        <label>${span('co.cep')}<input name="cep" required inputmode="numeric" autocomplete="postal-code" placeholder="00000-000" pattern="[0-9]{5}-?[0-9]{3}"></label>
        <label class="grow">${span('co.street')}<input name="street" required autocomplete="address-line1"></label>
        <label>${span('co.number')}<input name="number" required></label>
        <label class="grow">${span('co.extra')} ${opt('co.optional')}<input name="extra" autocomplete="address-line2"></label>
        <label>${span('co.district')}<input name="district" required></label>
        <label class="grow">${span('co.city')}<input name="city" required autocomplete="address-level2" placeholder="Florianópolis / SC"></label>
      </div>
    </fieldset>
    <fieldset>${el('legend', 'co.pay')}
      <label class="radio"><input type="radio" name="payment" value="Pix" checked> <span translate="no">Pix</span></label>
      <label class="radio"><input type="radio" name="payment" value="Cartão (até 3× sem juros)"> ${span('co.card')}</label>
      <label class="radio"><input type="radio" name="payment" value="Dinheiro"> ${span('co.cash')}</label>
      <label>${span('co.notes')} ${opt('co.optional')}<textarea name="notes" rows="3"></textarea></label>
    </fieldset>
    ${el('p', 'co.fix', ' class="err" data-form-error role="alert" hidden')}
  </div>
  <aside class="summary"${at({ 'aria-label': 'co.summary' })}>
    ${el('h2', 'cart.summary')}
    <div data-summary-lines></div>
    <p>${span('cart.subtotal')}<b data-subtotal translate="no">R$ 0,00</b></p>
    <p>${span('cart.shipping')}<b data-shipping translate="no">R$ 0,00</b></p>
    <p class="total">${span('co.total')}<b data-total translate="no">R$ 0,00</b></p>
    ${el('button', 'co.send', ' class="btn wide wa" type="submit"')}
    ${el('p', 'co.note', ' class="muted small"')}
  </aside>
</form>
${emptyBag()}`, { noindex: true, catalog: true, email: true });

simple('order', 'page.order', 'Confirmação do seu pedido na Sal & Linho.', () => `<div class="done" data-order>
  ${el('h1', 'order.h1')}
  ${el('p', 'order.ready.html')}
  <p class="email-status" data-email-status role="status" hidden></p>
  <p>${el('a', 'order.open', ' class="btn wa" data-wa-link href="https://wa.me/" target="_blank" rel="noopener"')}</p>
  <pre class="msg-preview" data-wa-text translate="no"></pre>
  <p>${el('a', 'order.mine', ` class="link" href="${BASE}account/"`)} · ${el('a', 'order.back', ` class="link" href="${BASE}"`)}</p>
</div>
<div class="empty-state" data-order-missing hidden>${el('p', 'order.missing')}${el('a', 'order.back', ` class="btn" href="${BASE}"`)}</div>`, { noindex: true, catalog: true });

simple('login', 'page.login', 'Entre na sua conta da Sal & Linho.', () => `<div class="auth">
  ${el('h1', 'page.login')}
  ${el('p', 'login.note', ' class="muted"')}
  <form data-login novalidate>
    <label>${span('login.name')}<input name="name" required autocomplete="name"></label>
    <label>${span('co.email')}<input name="email" type="email" required autocomplete="email"></label>
    ${el('p', 'login.bad', ' class="err" data-form-error role="alert" hidden')}
    ${el('button', 'page.login', ' class="btn wide" type="submit"')}
  </form>
</div>`, { noindex: true });

simple('account', 'page.account', 'Seus pedidos, favoritos e dados na Sal & Linho.', () => `<div data-account>
  ${el('h1', 'page.account')}
  <div data-signed-in hidden>
    <p class="hello">${span('acc.hello')} <b data-profile-name translate="no"></b> <span class="muted" data-profile-email translate="no"></span></p>
    ${el('h2', 'acc.orders')}
    <div class="orders" data-orders></div>
    ${el('p', 'acc.noOrders', ' class="muted" data-orders-empty hidden')}
    ${el('h2', 'acc.favs')}
    <p><a class="link" href="${BASE}favorites/">${span('acc.seeFavs')} (<span data-fav-total translate="no">0</span>)</a></p>
    <p>${el('button', 'acc.out', ' class="btn ghost" type="button" data-logout')}</p>
  </div>
  <div data-signed-out hidden>
    ${el('p', 'acc.signIn')}
    ${el('a', 'page.login', ` class="btn" href="${BASE}login/"`)}
  </div>
</div>`, { noindex: true, catalog: true });

simple('favorites', 'page.favs', 'Os produtos que você salvou na Sal & Linho.', () => `${el('h1', 'page.favs')}
<div class="grid" data-fav-list></div>
<div class="empty-state" data-fav-empty hidden>${el('p', 'favs.empty')}${el('a', 'cart.browse', ` class="btn" href="${BASE}"`)}</div>`, { noindex: true, catalog: true });

const credits = () => {
  const items = [
    ...products.filter((p) => p.photo).map((p) => [pname(p), p.photo.credit]),
    ...categories.map((c) => [`${span('about.cat')} ${cname(c)}`, c.photo.credit]),
    ...NICHE_IDS.flatMap((n) => Object.entries(NICHES[n].photos).filter(([, ph]) => ph.credit).map(([k, ph]) => [k === 'about' ? span('nav.about') : span('about.home'), ph.credit])),
  ];
  return `<ul class="credits">${items.map(([label, href]) => `<li><a href="${href}" rel="noopener">${label}</a></li>`).join('')}</ul>`;
};
simple('about', 'page.about', 'A história da Sal & Linho: um ateliê de linho no litoral, lotes pequenos e costura feita sem pressa.', () => `<article class="prose">
${el('h1', 'page.about')}
${perNiche((n) => { const ph = NICHES[n].photos.about; return `${el('p', `${n}:about.lead`, ' class="lead"', n)}
<figure class="photo"><img src="${photoUrl(ph.file)}" srcset="${photoUrl(ph.file, true)} 300w, ${photoUrl(ph.file)} 600w" sizes="(max-width: 700px) 100vw, 600px" alt="${tx(`${n}:about.photoAlt`, n)}" data-i18n-attr="alt:${n}:about.photoAlt" width="600" height="750" loading="lazy" decoding="async"></figure>
${['p1', 'h2', 'p2', 'h3', 'p3', 'h4', 'p4'].map((k) => el(k.startsWith('h') ? 'h2' : 'p', `${n}:about.${k}`, '', n)).join('\n')}`; })}
${el('h2', 'about.credits')}
${el('p', 'about.creditsText.html')}
${credits()}
${el('p', 'about.note.html', ' class="note"')}
</article>`, { ld: [orgLd(MAIN)] });

simple('contact', 'page.contact', 'Fale com a Sal & Linho pelo WhatsApp ou e-mail e veja as respostas às dúvidas mais comuns sobre pedidos e entregas.', () => `${el('h1', 'page.contact')}
<div class="two">
  <div>
    ${el('h2', 'ct.talk')}
    <p><a class="btn wa" href="https://wa.me/?text=${encodeURIComponent(pt('ct.waText'))}" target="_blank" rel="noopener" data-whatsapp-contact data-i18n="ct.wa">${tx('ct.wa')}</a></p>
    <p>${span('ct.email')} <a href="mailto:contato@example.com" translate="no">contato@example.com</a></p>
    ${el('p', 'ct.studio')}
    ${el('p', 'ct.hours')}
  </div>
  <div class="faq">
    ${el('h2', 'ct.faq')}
    ${[1, 2, 3, 4, 5].map((i) => `<details>${el('summary', `faq.q${i}`)}${el('p', DICT[`faq.a${i}`] ? `faq.a${i}` : `faq.a${i}.html`)}</details>`).join('\n    ')}
  </div>
</div>`, { ld: [{ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: [
  ['Como faço um pedido?', 'Escolha os produtos, monte a sacola e finalize no checkout. O pedido abre no WhatsApp já preenchido.'],
  ['Quais as formas de pagamento?', 'Pix, cartão em até 3× sem juros ou dinheiro, na entrega ou na retirada.'],
  ['Quanto tempo leva a entrega?', 'Entrega local em 1–2 dias úteis. Correios em 3–10 dias úteis.'],
].map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) }] });

simple('shipping-returns', 'page.shipping', 'Prazos e valores de entrega, como trocar ou devolver um produto da Sal & Linho e o direito de arrependimento.', () => `<article class="prose">
${el('h1', 'page.shipping')}
${el('h2', 'sh.delivery')}
<ul>${el('li', 'sh.local')}${el('li', 'sh.mail')}${el('li', 'sh.pickup')}</ul>
${el('h2', 'sh.exchanges')}
${el('p', 'sh.exchangesText')}
${el('h2', 'sh.returns')}
${el('p', 'sh.returnsText')}
</article>`);

simple('privacy', 'page.privacy', 'Como a Sal & Linho trata seus dados: o que fica no seu aparelho e o que é medido, sem dados pessoais.', () => `<article class="prose">
${el('h1', 'page.privacy')}
${el('p', 'pv.1')}
${el('p', 'pv.2')}
${el('p', 'pv.3')}
</article>`);

simple('size-guide', 'page.size', 'Tabela de medidas da Sal & Linho em centímetros, do PP ao GG, e como medir busto, cintura e quadril.', () => `<article class="prose">
${el('h1', 'page.size')}
${el('p', 'sz.lead')}
<div class="table"><table>${el('caption', 'sz.caption')}<thead><tr>${el('th', 'sz.size', ' scope="col"')}${el('th', 'sz.bust', ' scope="col"')}${el('th', 'sz.waist', ' scope="col"')}${el('th', 'sz.hips', ' scope="col"')}</tr></thead>
<tbody translate="no">${[['PP', '80–84', '62–66', '88–92'], ['P', '85–89', '67–71', '93–97'], ['M', '90–95', '72–77', '98–103'], ['G', '96–102', '78–84', '104–110'], ['GG', '103–110', '85–92', '111–118']]
    .map((r) => `<tr><th scope="row">${r[0]}</th><td>${r[1]}</td><td>${r[2]}</td><td>${r[3]}</td></tr>`).join('')}</tbody></table></div>
${el('h2', 'sz.how')}
<ul>${el('li', 'sz.howBust.html')}${el('li', 'sz.howWaist.html')}${el('li', 'sz.howHips.html')}</ul>
${NICHE_IDS.includes('semijoias') ? `${el('h2', 'sz.rings')}${el('p', 'sz.ringsText')}` : ''}
</article>`);

return pages;
}

// ---------------------------------------------------------------- output
const pages = generate();
const files = {};
for (const [rel, html] of Object.entries(pages)) files[path.join('shop', rel, 'index.html')] = html;
for (const p of products) if (!p.photo) for (const k of p.colors) files[path.join('shop', 'assets', 'img', `${p.slug}-${k}.svg`)] = productSvg(p.kind, colors[k].hex);
const cssFile = path.join(SHOP, 'assets', 'shop.css');
files[path.join('shop', 'assets', 'shop.css')] = fs.readFileSync(cssFile, 'utf8')
  .replace(/\/\* PALETTES:BEGIN \*\/[\s\S]*?\/\* PALETTES:END \*\//, `/* PALETTES:BEGIN */\n${paletteCss()}\n/* PALETTES:END */`);
const indexable = Object.entries(pages).filter(([, html]) => !html.includes('name="robots" content="noindex'));
files[path.join('shop', 'sitemap.xml')] = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${indexable.map(([rel]) => `  <url><loc>${ORIGIN}${BASE}${rel}</loc></url>`).join('\n')}
</urlset>
`;

// M15 fixtures: a small copy of the shop (one category) with the real shop.js,
// and copies with one fault each that M15 must catch.
const shopJs = fs.readFileSync(path.join(SHOP, 'assets', 'shop.js'), 'utf8');
const FAULTS = {
  'flow-good': (js) => js,
  'flow-no-persist': (js) => js.replace('const STORE = window.localStorage;', 'const STORE = { m: {}, getItem(k) { return this.m[k] ?? null; }, setItem(k, v) { this.m[k] = String(v); }, removeItem(k) { delete this.m[k]; } }; // FAULT: forgets on reload'),
  'flow-bad-total': (js) => js.replace('?? 0) * i.qty, 0)', '?? 0), 0) /* FAULT: ignores quantity */'),
  'flow-no-items': (js) => js.replace("'', ...lines, '',", "'', /* FAULT: items left out */ '',"),
  'flow-bad-filter': (js) => js.replace("const ok = (!sizes.length ||", "const ok = (true ||"),
  'flow-no-email': (js) => js.replace('      if (f.email) {', '      if (false) { // FAULT: never sends the confirmation e-mail'),
  'motion-no-hold': (js) => js.replace('hold = setTimeout(() => on(e), 220);', 'hold = 0; /* FAULT: touch screens cannot zoom */'),
  'motion-instant-zoom': (js) => js.replace('hold = setTimeout(() => on(e), 220);', 'on(e); /* FAULT: every tap and swipe zooms */'),
  'motion-stuck-reveal': (js) => js.replace("if (e.isIntersecting) { e.target.classList.add('in');", "if (e.isIntersecting) { /* FAULT: never revealed */"),
  'brand-not-kept': (js) => js.replace("const brandPreview = () => read('brand', null);", "const brandPreview = () => window.__bp ?? null; // FAULT: the preview lives in this page only").replace("write('brand', { niche: n,", "window.__bp = ({ niche: n,").replace("save(); write('brand', { ...brandPreview(), logo: true });", "save(); window.__bp = { ...brandPreview(), logo: true };"),
  'brand-logo-upload': (js) => js.replace("try { await files('readwrite', (st) => st.put(file, 'logo')); } catch { return; }", "try { await files('readwrite', (st) => st.put(file, 'logo')); fetch('https://upload.example.com/logo', { method: 'POST', body: file }).catch(() => {}); } catch { return; } // FAULT: the logo leaves the device"),
  'brand-contact-no-choices': (js) => js.replace("body: `<p><b>${e(name)}</b> &lt;${e(email)}&gt; (${lang}) montou uma loja na prévia e quer conversar.</p>${table([...rows, ['bc.rowMsg', msg || '—']])}", "body: `<p><b>${e(name)}</b> quer conversar.</p>${table([['bc.rowMsg', msg || '—']])}"),
  'brand-low-contrast': (js) => `${js}\n/* FAULT: the CSS below gives one palette muted text far below AA in dark */`,
  'motion-silent-add': (js) => js.replace('      flyToBag(img); popBadges(\'[data-cart-count]\');', '      /* FAULT: no feedback */'),
  'motion-flat-hero': (js) => `${js}\n/* FAULT: the home page top below has no photo (plain background) */`,
};
const allProducts = products;
for (const [name, fault] of Object.entries(FAULTS)) {
  const js = fault(shopJs);
  if (name !== 'flow-good' && js === shopJs) throw new Error(`fault ${name} did not apply`);
  BASE = `/tests/fixtures/shop/${name}/`;
  products = allProducts.filter((p) => p.category === 'vestidos');
  const fixturePages = generate();
  const lowContrast = name === 'brand-low-contrast' ? '<style>:root[data-pal=rose][data-theme=dark]{--muted:#4a3439}@media (prefers-color-scheme:dark){:root[data-pal=rose]:not([data-theme=light]){--muted:#4a3439}}</style>\n</head>' : '</head>';
  for (const [rel, html] of Object.entries(fixturePages)) {
    if (rel !== '' && !/^(c\/vestidos|p\/|cart|checkout|order|login|account)/.test(rel)) continue;
    const page = name === 'motion-flat-hero' && rel === '' ? html.replace(/<picture>[\s\S]*?<\/picture>/g, '') : html;
    files[path.join('tests', 'fixtures', 'shop', name, rel, 'index.html')] = page.replace('<meta name="viewport"', '<meta name="robots" content="noindex">\n<meta name="viewport"').replace('</head>', lowContrast);
  }
  files[path.join('tests', 'fixtures', 'shop', name, 'assets', 'shop.js')] = js;
}
BASE = '/shop/';
products = allProducts;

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
  console.log(stale ? `${stale} shop files out of date: run node scripts/build-shop.mjs` : 'shop pages up to date');
  process.exit(stale ? 1 : 0);
}
console.log(`shop: ${Object.keys(pages).length} pages, ${indexable.length} in the sitemap, ${Object.keys(FAULTS).length} M15 fixtures, ${stale} files written`);
