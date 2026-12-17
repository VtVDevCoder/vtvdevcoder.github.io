#!/usr/bin/env node
// Builds the booking demo (/booking/): the customer page and the owner's view as
// static HTML from booking/data/niches.json, plus the palette tokens in
// booking.css. Four niches share one engine (booking/assets/booking.js); each
// niche is data: services, professionals, hours, copy and a default palette.
//   node scripts/build-booking.mjs            write the pages
//   node scripts/build-booking.mjs --check    fail when they are out of date (CI)
//
// Same conventions as the shop (scripts/build-shop.mjs): the HTML is pt-BR for
// search engines; every text carries a key and each page embeds the pt, en and es
// strings it uses; niche blocks (.nv-<niche>) show the visitor's niche.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { nicheParamScript } from './niche-param.mjs';
import { TEXT } from './shop-text.mjs';
import { BOOKING_TEXT } from './booking-text.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIR = path.join(ROOT, 'booking');
const ORIGIN = 'https://vtvdevcoder.github.io';
const ASSETS = '/booking/';
let BASE = '/booking/';
const check = process.argv.includes('--check');
const data = JSON.parse(fs.readFileSync(path.join(DIR, 'data', 'niches.json'), 'utf8'));
const PALETTES = JSON.parse(fs.readFileSync(path.join(DIR, 'data', 'palettes.json'), 'utf8'));
const NICHES = data.niches;
const IDS = data.order;
const MAIN = IDS[0];
let OLD_SERVICES = false;
let FLAT_HERO = false; // M20 fixture services-twice: the old list above the flow, repeating step 1
const OTHER_AS = 'salao'; // "Other: what is your business?" shows the salon's services

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const json = (o) => JSON.stringify(o).replace(/</g, '\\u003c');
const brl = (n) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }).replace(/ /g, ' ');

// ---------------------------------------------------------------- texts
const SHARED = Object.fromEntries(Object.entries(TEXT).filter(([k]) => /^(skip|ui\.|bp\.|bc\.|pal\.|nav\.menu|crumbs)/.test(k)));
const DICT = { ...SHARED, ...BOOKING_TEXT };
for (const [id, n] of Object.entries(NICHES)) {
  for (const [k, v] of Object.entries(n.text)) DICT[`${id}:${k}`] = v;
  for (const s of n.services) { DICT[`s:${id}:${s.id}`] = s.name; DICT[`sd:${id}:${s.id}`] = s.desc; }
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
  cilios: '<circle cx="16" cy="16" r="15" style="fill:var(--accent)"/><path d="M7 15c4.5 5 13.5 5 18 0" style="stroke:var(--on-accent);fill:none" stroke-width="2" stroke-linecap="round"/><path d="M9.5 18.5l-2 3M13 20l-1 3.4M16 20.5v3.5M19 20l1 3.4M22.5 18.5l2 3" style="stroke:var(--on-accent)" stroke-width="1.8" stroke-linecap="round"/>',
  barbearia: '<circle cx="16" cy="16" r="15" style="fill:var(--accent)"/><path d="M10 23L22 9M13 25l9-10.5M10 18l8-9.5" style="stroke:var(--on-accent)" stroke-width="2.2" stroke-linecap="round" fill="none"/>',
  salao: '<circle cx="16" cy="16" r="15" style="fill:var(--accent)"/><g style="fill:var(--on-accent)"><ellipse cx="16" cy="10.5" rx="3" ry="4.5"/><ellipse cx="16" cy="21.5" rx="3" ry="4.5"/><ellipse cx="10.5" cy="16" rx="4.5" ry="3"/><ellipse cx="21.5" cy="16" rx="4.5" ry="3"/></g><circle cx="16" cy="16" r="2.2" style="fill:var(--accent)"/>',
  unhas: '<circle cx="16" cy="16" r="15" style="fill:var(--accent)"/><path d="M16 7c4 0 6 4 6 9v6a6 6 0 0 1-12 0v-6c0-5 2-9 6-9z" style="fill:var(--on-accent)"/><path d="M13 13c.8-2 1.8-3 3-3" style="stroke:var(--accent)" stroke-width="1.6" fill="none" stroke-linecap="round"/>',
  pet: '<circle cx="16" cy="16" r="15" style="fill:var(--accent)"/><g style="fill:var(--on-accent)"><ellipse cx="16" cy="20" rx="5" ry="4.2"/><circle cx="10.5" cy="14.5" r="2.2"/><circle cx="14" cy="10.5" r="2.2"/><circle cx="18" cy="10.5" r="2.2"/><circle cx="21.5" cy="14.5" r="2.2"/></g>',
};
const logoMark = (size) => `${IDS.map((n) => `<svg class="mark nv-${n}" viewBox="0 0 32 32" width="${size}" height="${size}" aria-hidden="true">${MARKS[n]}</svg>`).join('')}<img alt="" width="${size}" height="${size}" data-logo hidden>`;
const ICONS = {
  sun: '<svg class="sun" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
  moon: '<svg class="moon" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/></svg>',
  spark: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/></svg>',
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
// Before the first paint: theme and language (shared with the portfolio) and the
// visitor's brand preview (niche, palette); hidden until booking.js has put the
// visitor's language and name in (at most 2.5 s).
const DEFAULT_PAL = Object.fromEntries(IDS.map((n) => [n, NICHES[n].palette]));
const HEAD_SCRIPT = `(function(){var d=document.documentElement,s=localStorage,b=null,l=null;${nicheParamScript('booking', 'bk_brand')}try{var t=s.getItem('theme');if(t==='dark'||t==='light')d.dataset.theme=t;b=JSON.parse(s.getItem('bk_brand')||'null');l=s.getItem('lang')}catch(e){}var P=${json(DEFAULT_PAL)};if(b&&b.niche){d.dataset.niche=P[b.niche]?b.niche:'${OTHER_AS}';d.dataset.pal=b.pal||P[d.dataset.niche]}if(!/^(pt|en|es)$/.test(l||'')){l='en';var n=navigator.languages&&navigator.languages.length?navigator.languages:[navigator.language];for(var i=0;i<n.length;i++){var c=String(n[i]||'').slice(0,2).toLowerCase();if(/^(pt|en|es)$/.test(c)){l=c;break}}}d.dataset.lang=l;if(l!=='pt'||(b&&(b.niche||b.name))){d.classList.add('i18n-wait');setTimeout(function(){d.classList.remove('i18n-wait')},2500)}})();`;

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

function layout({ url, titleKey, description, noindex = false, ld = [], body, page }) {
  const canonical = ORIGIN + url;
  const title = titleKey ? `${pt(titleKey)} | ${NICHES[MAIN].brand}` : `${NICHES[MAIN].brand} · ${pt(`${MAIN}:tagline`)}`;
  const skip = el('a', 'skip', ' class="skip" href="#main"');
  const header = `<div class="demo">${el('p', 'demo.html', ' role="note"')}
  <div class="prefs"><label class="sr" for="lang" data-i18n="ui.lang">${tx('ui.lang')}</label><select id="lang" translate="no"><option value="pt">PT</option><option value="en">EN</option><option value="es">ES</option></select><button id="theme" type="button"${at({ 'aria-label': 'ui.toDark' })} aria-pressed="false">${ICONS.sun}${ICONS.moon}</button></div></div>
<header class="top"><div class="wrap bar">
  <a class="logo" href="${BASE}"${at({ 'aria-label': 'logo.home' })}>${logoMark(30)}<span data-brand translate="no">${esc(NICHES[MAIN].brand)}</span></a>
  <nav class="links"${at({ 'aria-label': 'nav.menu' })}>${el('a', 'nav.book', ` href="${BASE}#book"`)}${el('a', 'nav.mine', ` href="${BASE}#mine"`)}${el('a', 'nav.admin', ` href="${BASE}admin/"${page === 'admin' ? ' aria-current="page"' : ''}`)}</nav>
</div></header>`;
  const panel = brandPanel();
  for (const k of Object.keys(DICT)) if (/^(ui|bp|bc|pal|week|day|time|you|done|mine|wa|mail|row|adm|flow|step|pro|svc)\./.test(k)) use(k);
  for (const n of IDS) for (const k of Object.keys(NICHES[n].text)) use(`${n}:${k}`);
  for (const n of IDS) for (const s of NICHES[n].services) { use(`s:${n}:${s.id}`); use(`sd:${n}:${s.id}`); }
  const i18n = { t: Object.fromEntries([...KEYS].sort().map((k) => [k, DICT[k]])), brands: Object.fromEntries(IDS.map((n) => [n, NICHES[n].brand])), title: titleKey ?? null };
  return `<!DOCTYPE html>
<html lang="pt-BR" data-niche="${MAIN}" data-page-niche="${MAIN}" data-pal="${NICHES[MAIN].palette}" data-page="${page}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<link rel="icon" href="/booking/assets/logo.svg" type="image/svg+xml">
<script>${HEAD_SCRIPT}</script>
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${canonical}">
${noindex ? '<meta name="robots" content="noindex,follow">\n' : ''}<meta property="og:type" content="website">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${canonical}">
<meta property="og:locale" content="pt_BR">
<link rel="stylesheet" href="${ASSETS}assets/booking.css">
${ld.map((o) => `<script type="application/ld+json">${json(o)}</script>`).join('\n')}
<script src="/assets/portfolio-email.js" defer></script>
<script src="${BASE}assets/booking.js" defer></script>
<script src="/assets/analytics.js" defer></script>
</head>
<body>
${skip}
${header}
<main id="main">
${body}
</main>
<footer class="foot"><div class="wrap">${perNiche((n) => el('p', `${n}:about`, ' data-about', n))}${el('p', 'ui.photos.html', ' class="legal"')}<p class="legal">© 2026 <span data-brand translate="no">${esc(NICHES[MAIN].brand)}</span> — ${el('span', 'demo.html').replace('<span', '<span class="legal-demo"')}</p></div></footer>
${panel}
<div class="toast" role="status" aria-live="polite"></div>
<script type="application/json" id="i18n">${json(i18n)}</script>
<script type="application/json" id="niches">${json({ order: IDS, otherAs: OTHER_AS, niches: NICHES })}</script>
</body>
</html>
`;
}

const photo = (n, lazy) => {
  if (FLAT_HERO) return ''; // M20 fixture flat-hero: a niche top with no image
  const f = NICHES[n].photo.file;
  return `<figure class="hero-ph"><img src="${ASSETS}assets/photos/${f}.webp" srcset="${ASSETS}assets/photos/${f}-sm.webp 300w, ${ASSETS}assets/photos/${f}.webp 600w" sizes="(max-width: 800px) 90vw, 440px" alt="" width="600" height="750"${lazy ? ' loading="lazy"' : ' fetchpriority="high"'}><figcaption><a href="${NICHES[n].photo.credit}" rel="noopener" data-i18n="hero.photo">${tx('hero.photo')}</a></figcaption></figure>`;
};

function generate() {
  const pages = {};
  KEYS = new Set();
  const n0 = NICHES[MAIN];
  pages[''] = layout({
    url: BASE, page: 'book',
    description: `${n0.brand}: agende corte, barba e combos online, com barbeiro e horário à escolha. Demonstração de agenda online para barbearias, salões, nail designers e pet shops.`,
    ld: [{ '@context': 'https://schema.org', '@type': 'HairSalon', name: n0.brand, url: ORIGIN + BASE, priceRange: 'R$ 35 – R$ 110',
      address: { '@type': 'PostalAddress', addressLocality: 'Florianópolis', addressRegion: 'SC', addressCountry: 'BR' },
      makesOffer: n0.services.map((s) => ({ '@type': 'Offer', price: s.price.toFixed(2), priceCurrency: 'BRL', itemOffered: { '@type': 'Service', name: s.name[0] } })) }],
    body: `${perNiche((n) => `<section class="hero wrap">
  <div class="copy">
    ${el('p', `${n}:tagline`, ' class="eyebrow"', n)}
    ${n === MAIN ? el('h1', `${n}:headline`, ' data-headline', n) : el('p', `${n}:headline`, ' class="h1" role="heading" aria-level="1" data-headline', n)}
    ${el('p', `${n}:lead`, ' class="lead"', n)}
    <p>${el('a', 'hero.cta', ` class="btn" href="#book"`)}</p>
  </div>
  ${photo(n, n !== MAIN)}
</section>
${OLD_SERVICES ? `<section class="wrap block services">
  ${el('h2', 'svc.h')}
  <ul class="svc-list">${NICHES[n].services.map((s) => `<li><div>${el('h3', `s:${n}:${s.id}`, '', n)}${el('p', `sd:${n}:${s.id}`, ' class="muted"', n)}</div><p class="svc-meta"><span data-i18n="svc.min" data-n="${s.min}">${esc(pt('svc.min').replace('{n}', s.min))}</span> · <b translate="no">${brl(s.price)}</b></p></li>`).join('')}</ul>
</section>` : ''}`)}
<section class="wrap block" id="book" aria-labelledby="flow-h">
  ${el('h2', 'flow.h', ' id="flow-h"')}
  <div class="flow" data-flow data-i18n-live aria-live="polite"></div>
</section>
<section class="wrap block" id="mine" aria-labelledby="mine-h">
  ${el('h2', 'mine.h', ' id="mine-h"')}
  <div data-mine></div>
  ${el('p', 'mine.empty', ' class="muted" data-mine-empty')}
</section>`,
  });
  KEYS = new Set();
  pages['admin/'] = layout({
    url: `${BASE}admin/`, page: 'admin', titleKey: 'adm.title', noindex: true,
    description: 'Visão do dono da agenda de demonstração: horários do dia, semana, faltas e bloqueios.',
    body: `<section class="wrap block admin">
  ${el('h1', 'adm.title')}
  ${el('p', 'adm.lead', ' class="muted"')}
  <div class="tabs" role="tablist">${el('button', 'adm.today', ' type="button" role="tab" aria-selected="true" data-tab="today"')}${el('button', 'adm.week', ' type="button" role="tab" aria-selected="false" data-tab="week"')}</div>
  <div class="adm-view" data-adm-view data-i18n-live></div>
  <details class="block-form"><summary data-i18n="adm.block">${tx('adm.block')}</summary>
    <form data-block novalidate>
      <label>${span('adm.blockPro')}<select name="pro"></select></label>
      <label>${span('adm.blockDay')}<select name="day"></select></label>
      <label>${span('adm.blockTime')}<select name="time"></select></label>
      <label>${span('adm.blockMin')}<select name="min"><option value="30">30 min</option><option value="60">60 min</option><option value="120">120 min</option></select></label>
      ${el('button', 'adm.blockGo', ' class="btn" type="submit"')}
      ${el('p', 'adm.blockDone', ' class="ok" data-block-done role="status" hidden')}
    </form>
  </details>
  <p>${el('a', 'adm.back', ` class="link" href="${BASE}"`)}</p>
</section>
<dialog class="bk-detail" data-detail aria-labelledby="detail-h"><div class="bk-detail-in"><h2 id="detail-h" data-detail-title></h2><dl data-detail-body></dl>
  <p class="actions">${el('button', 'adm.done', ' class="btn" type="button" data-set="done"')}${el('button', 'adm.noshow', ' class="btn ghost" type="button" data-set="noshow"')}${el('button', 'adm.cancel', ' class="link" type="button" data-set="cancelled"')}</p>
  ${el('button', 'adm.close', ' class="link" type="button" data-detail-close')}</div></dialog>`,
  });
  return pages;
}

// ---------------------------------------------------------------- output
const files = {};
for (const [rel, html] of Object.entries(generate())) files[path.join('booking', rel, 'index.html')] = html;
files[path.join('booking', 'assets', 'booking.css')] = fs.readFileSync(path.join(DIR, 'assets', 'booking.css'), 'utf8')
  .replace(/\/\* PALETTES:BEGIN \*\/[\s\S]*?\/\* PALETTES:END \*\//, `/* PALETTES:BEGIN */\n${paletteCss()}\n/* PALETTES:END */`);

// M20 fixtures: copies of the booking page and owner's view with one fault each in
// booking.js, which the check must catch.
const js = fs.readFileSync(path.join(DIR, 'assets', 'booking.js'), 'utf8');
export const FAULTS = {
  'good': (s) => s,
  'double-booking': (s) => s.replace('const taken = busy(pro, date).some((b) => overlaps(start, dur, b.start, b.dur));', 'const taken = false; // FAULT: bookings ignored'),
  'duration-ignored': (s) => s.replace('if (start + dur > close) continue;', 'if (start >= close) continue; // FAULT: the service may run past closing').replace('if (overlaps(start, dur, lunch[0], lunch[1] - lunch[0])) continue;', 'if (start >= lunch[0] && start < lunch[1]) continue; // FAULT: only the start is checked'),
  'past-slots': (s) => s.replace('if (dayStart + start < now + LEAD_MIN) continue;', '// FAULT: past slots offered'),
  'no-time': (s) => s.replace("`${t('row.when')}: ${when}`", "`${t('row.when')}: ${dayLabel(b.date)}` /* FAULT: time left out */"),
  'not-persisted': (s) => s.replace('const STORE = window.localStorage;', 'const STORE = { m: {}, getItem(k) { return this.m[k] ?? null; }, setItem(k, v) { this.m[k] = String(v); }, removeItem(k) { delete this.m[k]; } }; // FAULT: forgets on reload'),
};
for (const [name, fault] of Object.entries(FAULTS)) {
  const faulty = fault(js);
  if (name !== 'good' && faulty === js) throw new Error(`fault ${name} did not apply`);
  BASE = `/tests/fixtures/booking/${name}/`;
  for (const [rel, html] of Object.entries(generate())) files[path.join('tests', 'fixtures', 'booking', name, rel, 'index.html')] = html.replace('<meta name="viewport"', '<meta name="robots" content="noindex">\n<meta name="viewport"');
  files[path.join('tests', 'fixtures', 'booking', name, 'assets', 'booking.js')] = faulty;
}
// M22 fixture: the booking page with the ?nicho= link ignored (head script without it).
{
  BASE = '/tests/fixtures/booking/nicho-ignored/';
  const param = nicheParamScript('booking', 'bk_brand');
  for (const [rel, html] of Object.entries(generate())) {
    if (!html.includes(param)) throw new Error('nicho-ignored: parameter script not found');
    files[path.join('tests', 'fixtures', 'booking', 'nicho-ignored', rel, 'index.html')] = html.replace(param, '').replace('<meta name="viewport"', '<meta name="robots" content="noindex">\n<meta name="viewport"');
  }
  files[path.join('tests', 'fixtures', 'booking', 'nicho-ignored', 'assets', 'booking.js')] = js;
}
// M22 fixture: a page that sends the business name from &nome= to the analytics.
{
  BASE = '/tests/fixtures/booking/nome-sent/';
  const leak = '<script>addEventListener(\'load\',function(){setTimeout(function(){try{var b=JSON.parse(localStorage.getItem(\'bk_brand\'));if(b&&b.name&&window.__analytics)window.__analytics.track(\'niche\',b.name)}catch(e){}},200)})</script>\n</body>';
  for (const [rel, html] of Object.entries(generate())) {
    files[path.join('tests', 'fixtures', 'booking', 'nome-sent', rel, 'index.html')] = html.replace('</body>', leak).replace('<meta name="viewport"', '<meta name="robots" content="noindex">\n<meta name="viewport"');
  }
  files[path.join('tests', 'fixtures', 'booking', 'nome-sent', 'assets', 'booking.js')] = js;
}
// M20 fixture: today's bug, the service list shown twice (a static list above the flow).
{
  BASE = '/tests/fixtures/booking/services-twice/';
  OLD_SERVICES = true;
  for (const [rel, html] of Object.entries(generate())) files[path.join('tests', 'fixtures', 'booking', 'services-twice', rel, 'index.html')] = html.replace('<meta name="viewport"', '<meta name="robots" content="noindex">\n<meta name="viewport"');
  files[path.join('tests', 'fixtures', 'booking', 'services-twice', 'assets', 'booking.js')] = js;
  OLD_SERVICES = false;
}
// M20 fixture: a niche top without its photo (plain background).
{
  BASE = '/tests/fixtures/booking/flat-hero/';
  FLAT_HERO = true;
  for (const [rel, html] of Object.entries(generate())) files[path.join('tests', 'fixtures', 'booking', 'flat-hero', rel, 'index.html')] = html.replace('<meta name="viewport"', '<meta name="robots" content="noindex">\n<meta name="viewport"');
  files[path.join('tests', 'fixtures', 'booking', 'flat-hero', 'assets', 'booking.js')] = js;
  FLAT_HERO = false;
}
BASE = '/booking/';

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
  console.log(stale ? `${stale} booking files out of date: run node scripts/build-booking.mjs` : 'booking pages up to date');
  process.exit(stale ? 1 : 0);
}
console.log(`booking: 2 pages, ${Object.keys(FAULTS).length} M20 fixtures, ${stale} files written`);
