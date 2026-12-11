#!/usr/bin/env node
// Builds the demo shop (/shop/) as static HTML from shop/data/products.json:
// one page per product and per category, the store's fixed pages, product
// illustrations and the sitemap. Run after editing the catalogue or a template:
//   node scripts/build-shop.mjs
// CI runs it with --check and fails when the committed pages are out of date.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { productSvg } from './shop-art.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SHOP = path.join(ROOT, 'shop');
const ORIGIN = 'https://vtvdevcoder.github.io';
const ASSETS = '/shop/'; // images, CSS and logo always come from the real shop
let BASE = '/shop/'; // the shop's root; fixtures are built under another one
const data = JSON.parse(fs.readFileSync(path.join(SHOP, 'data', 'products.json'), 'utf8'));
const { brand, colors, categories, photos } = data;
const PALETTES = JSON.parse(fs.readFileSync(path.join(SHOP, 'data', 'palettes.json'), 'utf8'));
const DEFAULT_PALETTE = { roupas: 'linho', semijoias: 'ouro', outro: 'grafite' };
let { products } = data;
const check = process.argv.includes('--check');

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const brl = (n) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }).replace(/ /g, ' ');
const catOf = (slug) => categories.find((c) => c.slug === slug);
// Products with a photo show it for every colour (the photo shows the first colour);
// products without one fall back to a generated drawing per colour.
const photoUrl = (file, small) => `${ASSETS}assets/photos/${file}${small ? '-sm' : ''}.webp`;
const imageOf = (p, color = p.colors[0], small = false) => (p.photo ? photoUrl(p.photo.file, small) : `${ASSETS}assets/img/${p.slug}-${color}.svg`);
const srcset = (p) => (p.photo ? ` srcset="${photoUrl(p.photo.file, true)} 300w, ${photoUrl(p.photo.file)} 600w"` : '');
const CARD_SIZES = ' sizes="(max-width: 600px) 50vw, (max-width: 900px) 33vw, 300px"';
const productUrl = (p) => `${BASE}p/${p.slug}/`;
const categoryUrl = (c) => `${BASE}c/${c.slug}/`;
const json = (o) => JSON.stringify(o).replace(/</g, '\\u003c');

// Compact catalogue for the pages that render from device storage (cart, favourites, search, account).
const catalogData = () => products.map((p) => ({
  s: p.slug, n: p.name, c: p.category, p: p.price, k: p.compareAt, cl: p.colors, z: p.sizes, i: imageOf(p), t: imageOf(p, undefined, true),
  im: Object.fromEntries(p.colors.map((c) => [c, imageOf(p, c, true)])),
}));
const COLOR_NAMES = Object.fromEntries(Object.entries(colors).map(([k, v]) => [k, v.name]));

const ICONS = {
  search: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>',
  heart: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.5-7 10-7 10z"/></svg>',
  user: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/></svg>',
  bag: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 8h14l-1 12H6z"/><path d="M9 8a3 3 0 0 1 6 0"/></svg>',
  menu: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>',
  sun: '<svg class="sun" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
  moon: '<svg class="moon" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/></svg>',
};

// Runs before the first paint: the saved theme (shared with the rest of the
// portfolio) and the visitor's brand palette, so the page never flashes.
const HEAD_SCRIPT = "(function(){var d=document.documentElement;try{var t=localStorage.getItem('theme');if(t==='dark'||t==='light')d.dataset.theme=t;}catch(e){}})();";

// Palette tokens for shop.css: light by default, dark from the toggle or the system.
const TOKEN_NAMES = { bg: '--bg', surface: '--surface', sand: '--sand', ink: '--ink', muted: '--muted', line: '--line', accent: '--accent', onAccent: '--on-accent' };
const tokens = (set) => Object.entries(TOKEN_NAMES).map(([k, v]) => `${v}:${set[k]}`).join(';');
function paletteCss() {
  const all = Object.values(PALETTES).flatMap((group) => Object.entries(group));
  return [
    `:root{${tokens(PALETTES.roupas[DEFAULT_PALETTE.roupas].light)}}`,
    ...all.map(([name, p]) => `:root[data-pal=${name}]{${tokens(p.light)}}`),
    ...all.map(([name, p]) => `:root[data-pal=${name}][data-theme=dark]{${tokens(p.dark)}}`),
    '@media (prefers-color-scheme:dark){',
    ...all.map(([name, p]) => `:root[data-pal=${name}]:not([data-theme=light]){${tokens(p.dark)}}`),
    '}',
  ].join('\n');
}

function layout({ url, title, description, h1Hidden = false, noindex = false, ld = [], body, catalog = false, bodyClass = '', email = false }) {
  const canonical = ORIGIN + url;
  const fullTitle = url === BASE ? `${brand} · Roupas de linho para o verão` : `${title} | ${brand}`;
  return `<!DOCTYPE html>
<html lang="pt-BR" data-pal="${DEFAULT_PALETTE.roupas}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<script>${HEAD_SCRIPT}</script>
<title>${esc(fullTitle)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${canonical}">
${noindex ? '<meta name="robots" content="noindex,follow">\n' : ''}<meta name="theme-color" content="#f6f2ea">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${esc(brand)}">
<meta property="og:title" content="${esc(fullTitle)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${canonical}">
<meta property="og:locale" content="pt_BR">
<link rel="icon" href="${ASSETS}assets/logo.svg" type="image/svg+xml">
<link rel="stylesheet" href="${ASSETS}assets/shop.css">
${ld.map((o) => `<script type="application/ld+json">${json(o)}</script>`).join('\n')}
${email ? '<script src="/assets/portfolio-email.js" defer></script>\n' : ''}<script src="${BASE}assets/shop.js" defer></script>
<script src="/assets/analytics.js" defer></script>
</head>
<body class="${bodyClass}">
<a class="skip" href="#main">Pular para o conteúdo</a>
<div class="demo"><p role="note">Loja de demonstração do portfólio de <a href="/">Aegon Strahlend</a>. Os produtos são fictícios e nenhum pedido é cobrado.</p>
  <div class="prefs"><button id="theme" type="button" aria-label="Usar tema escuro" aria-pressed="false">${ICONS.sun}${ICONS.moon}</button></div></div>
<header class="top">
  <div class="wrap bar">
    <details class="menu">
      <summary aria-label="Menu">${ICONS.menu}</summary>
      <nav aria-label="Categorias (menu)"><a href="${BASE}">Início</a>${categories.map((c) => `<a href="${categoryUrl(c)}">${esc(c.name)}</a>`).join('')}<a href="${BASE}about/">Nossa história</a><a href="${BASE}contact/">Contato</a></nav>
    </details>
    <a class="logo" href="${BASE}" aria-label="${esc(brand)}, página inicial"><img src="${ASSETS}assets/logo.svg" alt="" width="28" height="28"><span>${esc(brand)}</span></a>
    <nav class="cats" aria-label="Categorias">${categories.map((c) => `<a href="${categoryUrl(c)}"${url.startsWith(categoryUrl(c)) ? ' aria-current="page"' : ''}>${esc(c.name)}</a>`).join('')}<a href="${BASE}about/">Nossa história</a></nav>
    <div class="tools">
      <form class="find" action="${BASE}search/" role="search"><label class="sr" for="q">Buscar produtos</label><input id="q" name="q" type="search" placeholder="Buscar" autocomplete="off"><button type="submit" aria-label="Buscar">${ICONS.search}</button></form>
      <a class="ico" href="${BASE}favorites/" aria-label="Favoritos">${ICONS.heart}<span class="badge" data-fav-count hidden>0</span></a>
      <a class="ico" href="${BASE}account/" aria-label="Minha conta" data-account-link>${ICONS.user}</a>
      <a class="ico" href="${BASE}cart/" aria-label="Sacola">${ICONS.bag}<span class="badge" data-cart-count hidden>0</span></a>
    </div>
  </div>
</header>
<main id="main"${h1Hidden ? ' class="flush"' : ''}>
${body}
</main>
<footer class="foot">
  <div class="wrap cols">
    <div><p class="logo small"><img src="${ASSETS}assets/logo.svg" alt="" width="24" height="24"><span>${esc(brand)}</span></p><p>Roupas de linho feitas em pequenos lotes no litoral. Pedidos pelo WhatsApp, entrega local e envio para todo o Brasil.</p></div>
    <nav aria-label="Loja"><h2>Loja</h2>${categories.map((c) => `<a href="${categoryUrl(c)}">${esc(c.name)}</a>`).join('')}<a href="${BASE}size-guide/">Guia de medidas</a></nav>
    <nav aria-label="Ajuda"><h2>Ajuda</h2><a href="${BASE}contact/">Contato e dúvidas</a><a href="${BASE}shipping-returns/">Entregas, trocas e devoluções</a><a href="${BASE}privacy/">Privacidade</a><a href="${BASE}account/">Minha conta</a></nav>
    <div><h2>Novidades</h2><form class="news" data-newsletter><label for="news-email">Receba lançamentos por e-mail</label><div class="row"><input id="news-email" type="email" required placeholder="seu@email.com" autocomplete="email"><button class="btn" type="submit">Assinar</button></div><p class="msg" role="status"></p></form></div>
  </div>
  <p class="wrap legal">© 2026 ${esc(brand)} — marca fictícia. Projeto de portfólio por <a href="/">Aegon Strahlend</a>.</p>
</footer>
<div class="toast" role="status" aria-live="polite"></div>
${catalog ? `<script type="application/json" id="catalog">${json({ colors: COLOR_NAMES, products: catalogData() })}</script>\n` : ''}</body>
</html>
`;
}

const price = (p) => `<span class="price">${p.compareAt ? `<s>${brl(p.compareAt)}</s> ` : ''}<b>${brl(p.price)}</b></span>`;
const card = (p, { lazy = true } = {}) => `<article class="card" data-slug="${p.slug}" data-price="${p.price}" data-sizes="${p.sizes.join(' ')}" data-colors="${p.colors.join(' ')}" data-best="${p.bestseller ? 1 : 0}" data-new="${p.new ? 1 : 0}">
  <a href="${productUrl(p)}"><span class="ph"><img src="${imageOf(p)}"${srcset(p)}${CARD_SIZES} alt="${esc(p.name)}, cor ${esc(colors[p.colors[0]].name)}" width="600" height="750"${lazy ? ' loading="lazy" decoding="async"' : ''}></span>
  <h3>${esc(p.name)}</h3></a>
  ${price(p)}
  <p class="sw" aria-label="Cores: ${p.colors.map((c) => colors[c].name).join(', ')}">${p.colors.map((c) => `<i style="--c:${colors[c].hex}"></i>`).join('')}</p>
  ${p.compareAt ? '<span class="tag">Oferta</span>' : p.new ? '<span class="tag">Novo</span>' : ''}
</article>`;
const crumbs = (items) => `<nav class="crumbs wrap" aria-label="Você está em"><ol>${items.map(([name, href], i) =>
  `<li>${href && i < items.length - 1 ? `<a href="${href}">${esc(name)}</a>` : `<span aria-current="page">${esc(name)}</span>`}</li>`).join('')}</ol></nav>`;
const crumbsLd = (items) => ({
  '@context': 'https://schema.org', '@type': 'BreadcrumbList',
  itemListElement: items.map(([name, href], i) => ({ '@type': 'ListItem', position: i + 1, name, item: ORIGIN + href })),
});
const orgLd = {
  '@context': 'https://schema.org', '@type': 'ClothingStore', name: brand, url: ORIGIN + BASE, logo: `${ORIGIN}${ASSETS}assets/logo.svg`,
  description: 'Loja fictícia de roupas de linho, criada como projeto de portfólio.', priceRange: 'R$ 89 – R$ 459',
  address: { '@type': 'PostalAddress', addressLocality: 'Florianópolis', addressRegion: 'SC', addressCountry: 'BR' },
};

// ---------------------------------------------------------------- pages
function generate() {
const pages = {};

pages[''] = layout({
  url: BASE,
  description: 'Sal & Linho: vestidos, camisas, calças e acessórios de linho para o verão, feitos em pequenos lotes. Peça pelo WhatsApp.',
  ld: [orgLd, { '@context': 'https://schema.org', '@type': 'WebSite', name: brand, url: ORIGIN + BASE,
    potentialAction: { '@type': 'SearchAction', target: `${ORIGIN}${BASE}search/?q={q}`, 'query-input': 'required name=q' } }],
  body: `<section class="hero">
  <picture>
    <source media="(max-width: 700px)" srcset="${photoUrl('hero-tall', true)} 480w, ${photoUrl('hero-tall')} 800w" sizes="100vw" width="800" height="1000">
    <img src="${photoUrl('hero-wide')}" srcset="${photoUrl('hero-wide', true)} 960w, ${photoUrl('hero-wide')} 1600w" sizes="100vw" alt="" width="1600" height="700" fetchpriority="high">
  </picture>
  <div class="wrap hero-in">
    <div class="copy">
      <p class="eyebrow">Coleção Verão 2027</p>
      <h1>Linho que respira, feito para dias de sal.</h1>
      <p class="lead">Peças leves, cortadas e costuradas em pequenos lotes no litoral. Escolha, monte a sacola e finalize o pedido pelo WhatsApp.</p>
      <p class="ctas"><a class="btn" href="${categoryUrl(categories[0])}">Ver vestidos</a><a class="btn ghost" href="${BASE}c/camisas/">Ver camisas</a></p>
    </div>
  </div>
</section>
<section class="wrap perks" aria-label="Vantagens">
  <p><b>Frete grátis</b> acima de R$ 299 na região</p><p><b>Troca fácil</b> em até 30 dias</p><p><b>Pix ou cartão</b> na entrega</p><p><b>Atendimento</b> direto no WhatsApp</p>
</section>
<section class="wrap block">
  <h2>Compre por categoria</h2>
  <div class="tiles">${categories.map((c) => {
    return `<a class="tile" href="${categoryUrl(c)}"><img src="${photoUrl(c.photo.file)}" srcset="${photoUrl(c.photo.file, true)} 300w, ${photoUrl(c.photo.file)} 600w"${CARD_SIZES} alt="" width="600" height="750" loading="lazy" decoding="async"><span>${esc(c.name)}</span></a>`; }).join('')}</div>
</section>
<section class="wrap block">
  <div class="head"><h2>Mais vendidos</h2><a href="${BASE}search/?q=">Ver todos</a></div>
  <div class="grid">${products.filter((p) => p.bestseller).slice(0, 4).map((p) => card(p)).join('')}</div>
</section>
<section class="story">
  <div class="wrap story-in">
    <h2>Do tear ao varal, sem pressa.</h2>
    <p>A Sal &amp; Linho começou num ateliê de 12 m² com duas máquinas de costura e um rolo de linho cru. Hoje são seis costureiras, lotes de no máximo 40 peças e o mesmo cuidado com cada barra.</p>
    <a class="btn ghost" href="${BASE}about/">Conheça nossa história</a>
  </div>
</section>
<section class="wrap block">
  <div class="head"><h2>Novidades</h2></div>
  <div class="grid">${products.filter((p) => p.new).slice(0, 4).map((p) => card(p)).join('')}</div>
</section>`,
});

for (const c of categories) {
  const list = products.filter((p) => p.category === c.slug);
  if (!list.length) continue;
  const sizes = [...new Set(list.flatMap((p) => p.sizes))];
  const cs = [...new Set(list.flatMap((p) => p.colors))];
  const max = Math.ceil(Math.max(...list.map((p) => p.price)) / 10) * 10; // on the range's step, or the browser rounds it down and hides the dearest product
  pages[`c/${c.slug}/`] = layout({
    url: categoryUrl(c), title: c.title, description: c.description,
    ld: [crumbsLd([['Início', BASE], [c.name, categoryUrl(c)]]), { '@context': 'https://schema.org', '@type': 'ItemList', name: c.title,
      itemListElement: list.map((p, i) => ({ '@type': 'ListItem', position: i + 1, url: ORIGIN + productUrl(p) })) }],
    body: `${crumbs([['Início', BASE], [c.name, categoryUrl(c)]])}
<section class="wrap listing">
  <header class="list-head"><h1>${esc(c.title)}</h1><p>${esc(c.description)}</p></header>
  <details class="filter-box" open data-filter-box><summary>Filtrar e ordenar</summary>
  <form class="filters" data-filters aria-label="Filtrar produtos">
    <fieldset><legend>Tamanho</legend>${sizes.map((s) => `<label class="chip"><input type="checkbox" name="size" value="${s}"><span>${s}</span></label>`).join('')}</fieldset>
    <fieldset><legend>Cor</legend>${cs.map((k) => `<label class="chip"><input type="checkbox" name="color" value="${k}"><span><i style="--c:${colors[k].hex}"></i>${esc(colors[k].name)}</span></label>`).join('')}</fieldset>
    <label class="range">Até <output name="maxOut">${brl(max)}</output><input type="range" name="max" min="0" max="${max}" step="10" value="${max}"></label>
    <label class="sort">Ordenar <select name="sort"><option value="relevance">Relevância</option><option value="price-asc">Menor preço</option><option value="price-desc">Maior preço</option><option value="new">Novidades</option></select></label>
    <button class="link" type="reset">Limpar filtros</button>
  </form>
  </details>
  <p class="count" role="status"><span data-shown>${list.length}</span> produtos</p>
  <div class="grid" data-list>${list.map((p, i) => card(p, { lazy: i > 3 })).join('')}</div>
  <p class="empty" data-empty hidden>Nenhum produto com esses filtros. <button class="link" type="button" data-clear>Limpar filtros</button></p>
</section>`,
  });
}

for (const p of products) {
  const c = catOf(p.category);
  const trail = [['Início', BASE], [c.name, categoryUrl(c)], [p.name, productUrl(p)]];
  const related = products.filter((x) => x.category === p.category && x.slug !== p.slug).slice(0, 4);
  pages[`p/${p.slug}/`] = layout({
    url: productUrl(p), title: p.name,
    description: `${p.name} da ${brand}: ${p.description}`.slice(0, 155).replace(/\s+\S*$/, '') + '.',
    ld: [{
      '@context': 'https://schema.org', '@type': 'Product', name: p.name, sku: p.sku, description: p.description,
      image: [...new Set(p.colors.map((k) => ORIGIN + imageOf(p, k)))], brand: { '@type': 'Brand', name: brand }, category: c.name,
      color: p.colors.map((k) => colors[k].name).join(', '), material: p.composition,
      offers: { '@type': 'Offer', url: ORIGIN + productUrl(p), priceCurrency: 'BRL', price: p.price.toFixed(2),
        availability: 'https://schema.org/InStock', itemCondition: 'https://schema.org/NewCondition', priceValidUntil: '2027-12-31' },
    }, crumbsLd(trail)],
    body: `${crumbs(trail)}
<section class="wrap pdp" data-product="${p.slug}" data-price="${p.price}">
  <div class="gallery">
    <div class="zoom"${p.photo ? ` data-zoom="${photoUrl(`${p.photo.file}-lg`)}"` : ''}><img id="pdp-img" src="${imageOf(p)}"${srcset(p)} sizes="(max-width: 900px) 100vw, 560px" alt="${esc(p.name)}, cor ${esc(colors[p.colors[0]].name)}" width="600" height="750" fetchpriority="high" draggable="false"></div>
    ${p.photo ? '<p class="zoom-hint" aria-hidden="true"><span class="mouse">Passe o mouse para ver de perto</span><span class="touch">Segure a foto para ver de perto</span></p>' : ''}
    ${p.photo ? `<p class="credit">Na foto: cor ${esc(colors[p.colors[0]].name)} · <a href="${p.photo.credit}" rel="noopener">foto: Pexels</a></p>` : ''}
  </div>
  <div class="buy">
    <p class="eyebrow">${esc(c.name)} · Ref. ${p.sku}</p>
    <h1>${esc(p.name)}</h1>
    <p class="big">${price(p)}</p>
    <p class="inst">ou 3× de ${brl(p.price / 3)} sem juros no cartão, na entrega</p>
    <form class="add" data-add-form novalidate>
      <fieldset class="opts"><legend>Cor: <span data-color-name>${esc(colors[p.colors[0]].name)}</span></legend>
        ${p.colors.map((k, i) => `<label class="swatch" title="${esc(colors[k].name)}"><input type="radio" name="color" value="${k}" data-img="${p.photo ? '' : imageOf(p, k)}" data-name="${esc(colors[k].name)}"${i === 0 ? ' checked' : ''}><span style="--c:${colors[k].hex}"><span class="sr">${esc(colors[k].name)}</span></span></label>`).join('')}
      </fieldset>
      <fieldset class="opts"><legend>Tamanho ${p.sizes.length > 1 ? `<a href="${BASE}size-guide/">Guia de medidas</a>` : ''}</legend>
        ${p.sizes.map((s) => `<label class="chip"><input type="radio" name="size" value="${s}"${p.sizes.length === 1 ? ' checked' : ''} required><span>${s}</span></label>`).join('')}
        <p class="err" data-size-error hidden>Escolha um tamanho.</p>
      </fieldset>
      <div class="qty-row"><label for="qty">Quantidade</label><div class="qty"><button type="button" data-step="-1" aria-label="Diminuir quantidade">−</button><input id="qty" name="qty" type="number" min="1" max="10" value="1" inputmode="numeric"><button type="button" data-step="1" aria-label="Aumentar quantidade">+</button></div></div>
      <p class="actions"><button class="btn wide" type="submit" data-add>Adicionar à sacola</button><button class="btn ghost icon" type="button" data-fav="${p.slug}" aria-pressed="false" aria-label="Salvar nos favoritos">${ICONS.heart}</button></p>
    </form>
    <p class="ship">Entrega local em 1–2 dias úteis · Frete grátis acima de R$ 299</p>
    <details open><summary>Descrição</summary><p>${esc(p.description)}</p></details>
    <details><summary>Composição e cuidados</summary><p>${esc(p.composition)}</p><p>${esc(p.care)}</p></details>
    <details><summary>Trocas e devoluções</summary><p>Primeira troca grátis em até 30 dias. Veja a <a href="${BASE}shipping-returns/">política completa</a>.</p></details>
  </div>
</section>
${related.length ? `<section class="wrap block"><h2>Combina com</h2><div class="grid">${related.map((x) => card(x)).join('')}</div></section>` : ''}`,
  });
}

const simple = (slug, title, description, inner, opts = {}) => {
  pages[`${slug}/`] = layout({ url: `${BASE}${slug}/`, title, description, ...opts,
    body: `${opts.noindex ? '' : crumbs([['Início', BASE], [title, `${BASE}${slug}/`]])}\n<section class="wrap page ${slug}">\n${inner}\n</section>` });
};

simple('search', 'Buscar', 'Busque vestidos, camisas, calças e acessórios de linho na Sal & Linho.', `<h1>Buscar produtos</h1>
<form class="find big" action="${BASE}search/" role="search"><label class="sr" for="q2">Buscar</label><input id="q2" name="q" type="search" placeholder="Ex.: vestido, linho, palha" data-search-input><button class="btn" type="submit">Buscar</button></form>
<p class="count" role="status" data-search-status></p>
<div class="grid" data-search-results></div>`, { noindex: true, catalog: true });

simple('cart', 'Sacola', 'Sua sacola de compras na Sal & Linho.', `<h1>Sacola</h1>
<div class="cart" data-cart>
  <div class="lines" data-cart-lines></div>
  <aside class="summary" aria-label="Resumo">
    <p><span>Subtotal</span><b data-subtotal>R$ 0,00</b></p>
    <p class="muted"><span>Frete</span><span>calculado no checkout</span></p>
    <a class="btn wide" href="${BASE}checkout/" data-to-checkout>Finalizar pedido</a>
    <a class="link" href="${BASE}">Continuar comprando</a>
  </aside>
</div>
<div class="empty-state" data-cart-empty hidden><p>Sua sacola está vazia.</p><a class="btn" href="${BASE}">Ver a coleção</a></div>`, { noindex: true, catalog: true });

simple('checkout', 'Finalizar pedido', 'Finalize seu pedido na Sal & Linho e envie pelo WhatsApp.', `<h1>Finalizar pedido</h1>
<form class="checkout" data-checkout novalidate>
  <div class="steps">
    <fieldset><legend>1. Seus dados</legend>
      <label>Nome completo<input name="name" required autocomplete="name"></label>
      <label>WhatsApp<input name="phone" type="tel" required autocomplete="tel" placeholder="(48) 99999-9999" pattern="[0-9 ()+-]{10,}"></label>
      <label>E-mail <small>(opcional: recebe a confirmação do pedido)</small><input name="email" type="email" autocomplete="email"></label>
    </fieldset>
    <fieldset><legend>2. Entrega</legend>
      <label class="radio"><input type="radio" name="delivery" value="local" checked> Entrega local (1–2 dias) — R$ 19,90, grátis acima de R$ 299</label>
      <label class="radio"><input type="radio" name="delivery" value="mail"> Correios para todo o Brasil — R$ 29,90</label>
      <label class="radio"><input type="radio" name="delivery" value="pickup"> Retirar no ateliê — grátis</label>
      <div class="address" data-address>
        <label>CEP<input name="cep" required inputmode="numeric" autocomplete="postal-code" placeholder="00000-000" pattern="[0-9]{5}-?[0-9]{3}"></label>
        <label class="grow">Endereço<input name="street" required autocomplete="address-line1"></label>
        <label>Número<input name="number" required></label>
        <label class="grow">Complemento <small>(opcional)</small><input name="extra" autocomplete="address-line2"></label>
        <label>Bairro<input name="district" required></label>
        <label class="grow">Cidade / UF<input name="city" required autocomplete="address-level2" placeholder="Florianópolis / SC"></label>
      </div>
    </fieldset>
    <fieldset><legend>3. Pagamento na entrega</legend>
      <label class="radio"><input type="radio" name="payment" value="Pix" checked> Pix</label>
      <label class="radio"><input type="radio" name="payment" value="Cartão (até 3× sem juros)"> Cartão, até 3× sem juros</label>
      <label class="radio"><input type="radio" name="payment" value="Dinheiro"> Dinheiro</label>
      <label>Observações <small>(opcional)</small><textarea name="notes" rows="3"></textarea></label>
    </fieldset>
    <p class="err" data-form-error role="alert" hidden>Preencha os campos destacados.</p>
  </div>
  <aside class="summary" aria-label="Resumo do pedido">
    <h2>Resumo</h2>
    <div data-summary-lines></div>
    <p><span>Subtotal</span><b data-subtotal>R$ 0,00</b></p>
    <p><span>Frete</span><b data-shipping>R$ 0,00</b></p>
    <p class="total"><span>Total</span><b data-total>R$ 0,00</b></p>
    <button class="btn wide wa" type="submit">Enviar pedido pelo WhatsApp</button>
    <p class="muted small">O pedido abre no WhatsApp com todos os itens. Nada é cobrado aqui: esta é uma loja de demonstração.</p>
  </aside>
</form>
<div class="empty-state" data-cart-empty hidden><p>Sua sacola está vazia.</p><a class="btn" href="${BASE}">Ver a coleção</a></div>`, { noindex: true, catalog: true, email: true });

simple('order', 'Pedido enviado', 'Confirmação do seu pedido na Sal & Linho.', `<div class="done" data-order>
  <h1>Pedido pronto para enviar</h1>
  <p>Seu pedido <b data-order-id></b> foi montado. Se o WhatsApp não abriu sozinho, toque no botão abaixo.</p>
  <p class="email-status" data-email-status role="status" hidden></p>
  <p><a class="btn wa" data-wa-link href="https://wa.me/" target="_blank" rel="noopener">Abrir no WhatsApp</a></p>
  <pre class="msg-preview" data-wa-text></pre>
  <p><a class="link" href="${BASE}account/">Ver meus pedidos</a> · <a class="link" href="${BASE}">Voltar à loja</a></p>
</div>
<div class="empty-state" data-order-missing hidden><p>Pedido não encontrado neste aparelho.</p><a class="btn" href="${BASE}">Voltar à loja</a></div>`, { noindex: true, catalog: true });

simple('login', 'Entrar', 'Entre na sua conta da Sal & Linho.', `<div class="auth">
  <h1>Entrar</h1>
  <p class="muted">Loja de demonstração: não há senha. Seu nome e e-mail ficam só neste aparelho e servem para preencher o checkout e guardar seus pedidos.</p>
  <form data-login novalidate>
    <label>Nome<input name="name" required autocomplete="name"></label>
    <label>E-mail<input name="email" type="email" required autocomplete="email"></label>
    <p class="err" data-form-error role="alert" hidden>Informe nome e um e-mail válido.</p>
    <button class="btn wide" type="submit">Entrar</button>
  </form>
</div>`, { noindex: true });

simple('account', 'Minha conta', 'Seus pedidos, favoritos e dados na Sal & Linho.', `<div data-account>
  <h1>Minha conta</h1>
  <div data-signed-in hidden>
    <p class="hello">Olá, <b data-profile-name></b> <span class="muted" data-profile-email></span></p>
    <h2>Meus pedidos</h2>
    <div class="orders" data-orders></div>
    <p class="muted" data-orders-empty hidden>Você ainda não fez pedidos neste aparelho.</p>
    <h2>Favoritos</h2>
    <p><a class="link" href="${BASE}favorites/">Ver favoritos (<span data-fav-total>0</span>)</a></p>
    <p><button class="btn ghost" type="button" data-logout>Sair</button></p>
  </div>
  <div data-signed-out hidden>
    <p>Entre para ver seus pedidos e preencher o checkout mais rápido.</p>
    <a class="btn" href="${BASE}login/">Entrar</a>
  </div>
</div>`, { noindex: true, catalog: true });

simple('favorites', 'Favoritos', 'Os produtos que você salvou na Sal & Linho.', `<h1>Favoritos</h1>
<div class="grid" data-fav-list></div>
<div class="empty-state" data-fav-empty hidden><p>Você ainda não salvou nenhum produto. Toque no coração na página do produto.</p><a class="btn" href="${BASE}">Ver a coleção</a></div>`, { noindex: true, catalog: true });

simple('about', 'Nossa história', 'A história da Sal & Linho: um ateliê de linho no litoral, lotes pequenos e costura feita sem pressa.', `<article class="prose">
<h1>Nossa história</h1>
<p class="lead">A Sal &amp; Linho nasceu em 2019, num ateliê de 12 m² a duas quadras do mar, com duas máquinas de costura e um rolo de linho cru.</p>
<figure class="photo"><img src="${photoUrl(photos.about.file)}" srcset="${photoUrl(photos.about.file, true)} 300w, ${photoUrl(photos.about.file)} 600w" sizes="(max-width: 700px) 100vw, 600px" alt="Costureira entre araras com vestidos e camisas de linho" width="600" height="750" loading="lazy" decoding="async"></figure>
<p>A Marina costurava para a família e para as amigas. As peças de linho que ela fazia secavam no varal do quintal e, no verão, eram as primeiras a sair do armário de todo mundo. Quando os pedidos começaram a chegar pelo WhatsApp de gente que ela não conhecia, o quintal virou ateliê.</p>
<h2>Lotes pequenos, de propósito</h2>
<p>Cada modelo sai em lotes de no máximo 40 peças. Assim sobra pouco tecido, nada encalha no estoque e a gente consegue ajustar o corte com o que as clientes contam depois de usar.</p>
<h2>Linho, porque respira</h2>
<p>O linho é uma das fibras naturais que menos precisa de água e de defensivos para crescer. No corpo, deixa o ar passar e seca rápido. Amassa? Amassa. Faz parte.</p>
<h2>Quem faz</h2>
<p>Hoje são seis costureiras, duas bordadeiras parceiras e uma pessoa que só cuida das embalagens. Todo pedido sai com um bilhete escrito à mão.</p>
<h2>Créditos das fotos</h2>
<p>As fotos são do <a href="https://www.pexels.com/license/" rel="noopener">Pexels</a>, de uso livre. Elas ilustram a loja e não mostram produtos reais da marca.</p>
<ul class="credits">${[...products.filter((p) => p.photo).map((p) => [p.name, p.photo.credit]), ...categories.map((c) => [`Categoria ${c.name}`, c.photo.credit]), ['Página inicial', photos.hero.credit], ['Nossa história', photos.about.credit]]
  .map(([name, href]) => `<li><a href="${href}" rel="noopener">${esc(name)}</a></li>`).join('')}</ul>
<p class="note">Esta é uma marca fictícia, criada para demonstrar uma loja virtual completa. <a href="/">Conheça o desenvolvedor</a>.</p>
</article>`, { ld: [orgLd] });

simple('contact', 'Contato e dúvidas', 'Fale com a Sal & Linho pelo WhatsApp ou e-mail e veja as respostas às dúvidas mais comuns sobre pedidos e entregas.', `<h1>Contato e dúvidas</h1>
<div class="two">
  <div>
    <h2>Fale com a gente</h2>
    <p><a class="btn wa" href="https://wa.me/?text=${encodeURIComponent('Olá! Vim pelo site da Sal & Linho.')}" target="_blank" rel="noopener" data-whatsapp-contact>Conversar no WhatsApp</a></p>
    <p>E-mail: <a href="mailto:contato@example.com">contato@example.com</a></p>
    <p>Ateliê: Rua das Gaivotas, 120 — Florianópolis / SC (endereço fictício)</p>
    <p>Atendimento: segunda a sábado, das 9h às 18h.</p>
  </div>
  <div class="faq">
    <h2>Perguntas frequentes</h2>
    <details><summary>Como faço um pedido?</summary><p>Escolha os produtos, monte a sacola e finalize no checkout. O pedido abre no WhatsApp já preenchido; é só enviar.</p></details>
    <details><summary>Quais as formas de pagamento?</summary><p>Pix, cartão em até 3× sem juros ou dinheiro, na entrega ou na retirada.</p></details>
    <details><summary>Quanto tempo leva a entrega?</summary><p>Entrega local em 1–2 dias úteis. Correios em 3–10 dias úteis, conforme o CEP.</p></details>
    <details><summary>Como sei meu tamanho?</summary><p>Veja o <a href="${BASE}size-guide/">guia de medidas</a>. Na dúvida, mande suas medidas no WhatsApp.</p></details>
    <details><summary>Posso trocar?</summary><p>Sim, em até 30 dias, com a etiqueta. A primeira troca é grátis. Veja a <a href="${BASE}shipping-returns/">política</a>.</p></details>
  </div>
</div>`, { ld: [{ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: [
  ['Como faço um pedido?', 'Escolha os produtos, monte a sacola e finalize no checkout. O pedido abre no WhatsApp já preenchido.'],
  ['Quais as formas de pagamento?', 'Pix, cartão em até 3× sem juros ou dinheiro, na entrega ou na retirada.'],
  ['Quanto tempo leva a entrega?', 'Entrega local em 1–2 dias úteis. Correios em 3–10 dias úteis.'],
].map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) }] });

simple('shipping-returns', 'Entregas, trocas e devoluções', 'Prazos e valores de entrega, como trocar ou devolver um produto da Sal & Linho e o direito de arrependimento.', `<article class="prose">
<h1>Entregas, trocas e devoluções</h1>
<h2>Entregas</h2>
<ul><li>Entrega local: R$ 19,90, grátis acima de R$ 299, em 1–2 dias úteis.</li><li>Correios: R$ 29,90 para todo o Brasil, em 3–10 dias úteis.</li><li>Retirada no ateliê: grátis, no dia seguinte ao pedido.</li></ul>
<h2>Trocas</h2>
<p>Você pode trocar qualquer peça em até 30 dias após o recebimento, sem uso e com a etiqueta. A primeira troca é por nossa conta.</p>
<h2>Devoluções e arrependimento</h2>
<p>Pelo Código de Defesa do Consumidor, compras fora da loja física podem ser canceladas em até 7 dias após o recebimento, com reembolso integral.</p>
</article>`);

simple('privacy', 'Privacidade', 'Como a Sal & Linho trata seus dados: o que fica no seu aparelho e o que é medido de forma anônima.', `<article class="prose">
<h1>Privacidade</h1>
<p>Esta loja de demonstração não tem servidor. Sacola, favoritos, pedidos e o nome e e-mail que você informar ficam somente no armazenamento local do seu navegador, neste aparelho. Você pode apagá-los a qualquer momento saindo da conta ou limpando os dados do site.</p>
<p>Para entender como a loja é usada, contamos de forma anônima as páginas vistas, o tempo de leitura e a origem da visita (por exemplo, Instagram). Não usamos cookies, não guardamos IP nem dados pessoais.</p>
<p>Quando você envia um pedido, ele é aberto no seu WhatsApp; o que acontece a partir daí segue a política do WhatsApp.</p>
</article>`);

simple('size-guide', 'Guia de medidas', 'Tabela de medidas da Sal & Linho em centímetros, do PP ao GG, e como medir busto, cintura e quadril.', `<article class="prose">
<h1>Guia de medidas</h1>
<p>Medidas do corpo, em centímetros. Entre dois tamanhos, escolha o maior para um caimento mais solto.</p>
<div class="table"><table><caption>Medidas do corpo (cm)</caption><thead><tr><th scope="col">Tamanho</th><th scope="col">Busto</th><th scope="col">Cintura</th><th scope="col">Quadril</th></tr></thead>
<tbody>${[['PP', '80–84', '62–66', '88–92'], ['P', '85–89', '67–71', '93–97'], ['M', '90–95', '72–77', '98–103'], ['G', '96–102', '78–84', '104–110'], ['GG', '103–110', '85–92', '111–118']]
    .map((r) => `<tr><th scope="row">${r[0]}</th><td>${r[1]}</td><td>${r[2]}</td><td>${r[3]}</td></tr>`).join('')}</tbody></table></div>
<h2>Como medir</h2>
<ul><li><b>Busto:</b> na parte mais cheia, com a fita reta nas costas.</li><li><b>Cintura:</b> na parte mais fina do tronco.</li><li><b>Quadril:</b> na parte mais larga, com os pés juntos.</li></ul>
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
  'motion-silent-add': (js) => js.replace('      flyToBag(img); popBadges(\'[data-cart-count]\');', '      /* FAULT: no feedback */'),
};
const allProducts = products;
for (const [name, fault] of Object.entries(FAULTS)) {
  const js = fault(shopJs);
  if (name !== 'flow-good' && js === shopJs) throw new Error(`fault ${name} did not apply`);
  BASE = `/tests/fixtures/shop/${name}/`;
  products = allProducts.filter((p) => p.category === 'vestidos');
  const fixturePages = generate();
  for (const [rel, html] of Object.entries(fixturePages)) {
    if (rel !== '' && !/^(c\/vestidos|p\/|cart|checkout|order|login|account)/.test(rel)) continue;
    files[path.join('tests', 'fixtures', 'shop', name, rel, 'index.html')] = html.replace('<meta name="viewport"', '<meta name="robots" content="noindex">\n<meta name="viewport"');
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
