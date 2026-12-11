/* Sal & Linho — demo shop logic. No server: cart, favourites, profile and
   orders live on the visitor's device (STORE below). Nothing is sent anywhere
   except the order text the visitor chooses to send on WhatsApp and, when they
   give an e-mail at checkout, a confirmation e-mail (/assets/portfolio-email.js). */
(() => {
  // ---- settings the owner can change
  const WHATSAPP_NUMBER = ''; // e.g. '5548999999999'; empty: WhatsApp asks which contact to send to
  const STORE = { m: {}, getItem(k) { return this.m[k] ?? null; }, setItem(k, v) { this.m[k] = String(v); }, removeItem(k) { delete this.m[k]; } }; // FAULT: forgets on reload // switch to window.sessionStorage to forget everything when the tab closes
  const FREE_SHIPPING_FROM = 299;
  const SHIPPING = { local: 19.9, mail: 29.9, pickup: 0 };
  const DELIVERY_NAMES = { local: 'Entrega local', mail: 'Correios', pickup: 'Retirada no ateliê' };

  const BASE = new URL('..', document.currentScript.src).pathname; // the shop's root: this file lives in BASE/assets/
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const brl = (n) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  const read = (key, fallback) => { try { return JSON.parse(STORE.getItem(`sl_${key}`)) ?? fallback; } catch { return fallback; } };
  const write = (key, value) => { try { STORE.setItem(`sl_${key}`, JSON.stringify(value)); } catch { /* storage full or blocked */ } };
  const drop = (key) => { try { STORE.removeItem(`sl_${key}`); } catch { /* blocked */ } };

  // ---- language: saved choice (shared with the rest of the portfolio), else the
  // browser's first supported language, else English; the head script already
  // decided it (html[data-lang]). Each page carries its own strings (#i18n):
  // {t: {key: [pt, en, es]}, brands: {niche: name}, logos, title}.
  const root = document.documentElement;
  const LANGS = ['pt', 'en', 'es'];
  const HTML_LANG = { pt: 'pt-BR', en: 'en', es: 'es' };
  const I18N = (() => { try { return JSON.parse($('#i18n').textContent); } catch { return { t: {}, brands: {}, logos: {} }; } })();
  const lang = LANGS.includes(root.dataset.lang) ? root.dataset.lang : 'pt';
  const L = LANGS.indexOf(lang);
  const brandPreview = () => read('brand', null);
  const niche = () => root.dataset.niche || 'roupas';
  const brandName = () => brandPreview()?.name?.trim() || I18N.brands[niche()] || 'Sal & Linho';
  const fmt = (s, vars = {}) => s.replace(/\{(\w+)\}/g, (m, k) => (k === 'brand' ? brandName() : vars[k] ?? m));
  const unknown = new Set(); // keys asked for at run time that the page does not carry (read by M10/M19)
  const t = (key, vars) => { const v = I18N.t[key]; if (!v) unknown.add(key); return v ? fmt(v[L] ?? v[0], vars) : key; };

  function applyTexts(scope = document, onlyBrand = false) {
    const pick = (k) => !onlyBrand || I18N.t[k]?.[L]?.includes('{brand}');
    $$('[data-i18n]', scope).forEach((el) => { if (pick(el.dataset.i18n)) el.textContent = t(el.dataset.i18n, { amount: el.dataset.amount }); });
    $$('[data-i18n-html]', scope).forEach((el) => { if (pick(el.dataset.i18nHtml)) el.innerHTML = t(el.dataset.i18nHtml); });
    $$('[data-i18n-attr]', scope).forEach((el) => el.dataset.i18nAttr.split(';').forEach((pair) => {
      const i = pair.indexOf(':'); if (pick(pair.slice(i + 1))) el.setAttribute(pair.slice(0, i), t(pair.slice(i + 1)));
    }));
    $$('[data-brand]', scope).forEach((el) => { el.textContent = brandName(); });
  }
  // The visitor's own texts (brand preview) win over the store's.
  function applyOwnTexts() {
    const b = brandPreview();
    $$('[data-headline]').forEach((el) => { el.textContent = b?.headline?.trim() || t(el.dataset.i18n); });
    $$('[data-about]').forEach((el) => { el.textContent = b?.about?.trim() || t(el.dataset.i18n); });
    document.title = I18N.title ? `${t(I18N.title)} | ${brandName()}` : `${brandName()} · ${t(`${niche()}:n.tagline`)}`;
  }
  function applyLanguage() {
    root.lang = HTML_LANG[lang];
    const otherNiche = root.dataset.niche !== root.dataset.pageNiche;
    if (lang !== 'pt' || brandPreview() || otherNiche) applyTexts();
    applyOwnTexts();
    const select = $('#lang');
    if (select) select.value = lang;
  }
  $('#lang')?.addEventListener('change', (e) => {
    if (!LANGS.includes(e.target.value)) return;
    try { localStorage.setItem('lang', e.target.value); } catch { /* private mode */ }
    location.reload(); // every text, including the ones built from storage, comes back in the new language
  });
  // Read by scripts/check-site.mjs (M10): keys used on the page without all three languages.
  window.__i18n = {
    missing: () => {
      const keys = new Set();
      $$('[data-i18n]').forEach((el) => keys.add(el.dataset.i18n));
      $$('[data-i18n-html]').forEach((el) => keys.add(el.dataset.i18nHtml));
      $$('[data-i18n-attr]').forEach((el) => el.dataset.i18nAttr.split(';').forEach((p) => keys.add(p.slice(p.indexOf(':') + 1))));
      return [...keys].flatMap((k) => LANGS.filter((l, i) => !I18N.t[k]?.[i]).map((l) => `${l}:${k}`)).concat([...unknown].map((k) => `run time:${k}`));
    },
  };

  // ---- theme: the system setting until the visitor uses the toggle (saved under the
  // same key as the rest of the portfolio; the head script applies it before paint)
  const darkMedia = matchMedia('(prefers-color-scheme: dark)');
  const isDark = () => (root.dataset.theme ? root.dataset.theme === 'dark' : darkMedia.matches);
  const themeBtn = $('#theme');
  const labelTheme = () => {
    if (!themeBtn) return;
    themeBtn.setAttribute('aria-label', t(isDark() ? 'ui.toLight' : 'ui.toDark'));
    themeBtn.setAttribute('aria-pressed', String(isDark()));
  };
  themeBtn?.addEventListener('click', () => {
    root.dataset.theme = isDark() ? 'light' : 'dark';
    try { localStorage.setItem('theme', root.dataset.theme); } catch { /* private mode: lasts this page */ }
    labelTheme();
  });
  darkMedia.addEventListener('change', labelTheme);

  const catalogEl = $('#catalog');
  const CATALOG = catalogEl ? JSON.parse(catalogEl.textContent) : { colors: {}, products: [] };
  const product = (slug) => CATALOG.products.find((p) => p.s === slug);
  const pname = (p) => (I18N.t[`p:${p.s}:name`] ? t(`p:${p.s}:name`) : p.n);
  const colorLabel = (k) => (I18N.t[`col:${k}`] ? t(`col:${k}`) : CATALOG.colors[k] ?? k);
  const sizeLabel = (s) => (I18N.t[`size.${s}`] ? t(`size.${s}`) : s);

  applyLanguage();
  labelTheme();
  root.classList.remove('i18n-wait');

  // ---- cart: [{slug, color, size, qty}]
  const cart = () => read('cart', []);
  const saveCart = (items) => { write('cart', items.filter((i) => i.qty > 0)); updateBadges(); };
  const sameLine = (a, b) => a.slug === b.slug && a.color === b.color && a.size === b.size;
  function addToCart(line) {
    const items = cart();
    const found = items.find((i) => sameLine(i, line));
    if (found) found.qty = Math.min(10, found.qty + line.qty); else items.push(line);
    saveCart(items);
  }
  const favs = () => read('favs', []);
  const subtotalOf = (items) => items.reduce((sum, i) => sum + (product(i.slug)?.p ?? Number(i.price) ?? 0) * i.qty, 0);

  function updateBadges() {
    const count = cart().reduce((n, i) => n + i.qty, 0);
    $$('[data-cart-count]').forEach((b) => { b.textContent = count; b.hidden = count === 0; });
    const f = favs().length;
    $$('[data-fav-count]').forEach((b) => { b.textContent = f; b.hidden = f === 0; });
    const profile = read('profile', null);
    $$('[data-account-link]').forEach((a) => a.setAttribute('aria-label', profile ? t('js.accountOf', { name: profile.name }) : t('ico.account')));
  }

  const still = matchMedia('(prefers-reduced-motion: reduce)');

  // ---- motion: feedback on add to cart, favourites, reveal on scroll
  function popBadges(sel) { $$(sel).forEach((b) => { b.classList.remove('badge-pop'); void b.offsetWidth; b.classList.add('badge-pop'); }); }
  function flyToBag(img) { // a thumbnail of the photo flies into the bag icon
    const bag = $$('[data-cart-count]').map((b) => b.closest('a') ?? b).find((a) => a.getBoundingClientRect().width > 0);
    if (!img || !bag || still.matches || !img.animate) return;
    const from = img.getBoundingClientRect(), to = bag.getBoundingClientRect();
    const fly = img.cloneNode(); fly.removeAttribute('id'); fly.removeAttribute('srcset'); fly.className = 'fly'; fly.alt = '';
    Object.assign(fly.style, { left: `${from.left}px`, top: `${from.top}px`, width: `${from.width}px`, height: `${from.height}px` });
    document.body.append(fly);
    const dx = to.left + to.width / 2 - (from.left + from.width / 2), dy = to.top + to.height / 2 - (from.top + from.height / 2);
    fly.animate([{ transform: 'none', opacity: 0.95 }, { transform: `translate(${dx}px,${dy}px) scale(.06)`, opacity: 0.6 }], { duration: 600, easing: 'cubic-bezier(.3,.8,.4,1)' }).finished.then(() => fly.remove(), () => fly.remove());
  }
  if (!still.matches && 'IntersectionObserver' in window) {
    const seen = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); seen.unobserve(e.target); } }), { rootMargin: '0px 0px -6% 0px' });
    const groups = new Map();
    requestAnimationFrame(() => $$('.card,.tile,.perks>*,.story-in,.photo').forEach((el) => { // after this script's own layout changes (filters fold on phones)
      if (el.getBoundingClientRect().top < innerHeight) return; // already on screen: never hide it
      const n = groups.get(el.parentElement) ?? 0; groups.set(el.parentElement, n + 1);
      el.style.setProperty('--d', `${(n % 4) * 0.07}s`); el.classList.add('rv'); seen.observe(el);
    }));
  }

  // ---- photo zoom: hover with a mouse; on a touch screen press and hold, slide to look around
  const zoom = $('.zoom');
  if (zoom) {
    const place = (e) => { const r = zoom.getBoundingClientRect(); zoom.style.setProperty('--zx', `${Math.max(0, Math.min(100, ((e.clientX - r.left) / r.width) * 100))}%`); zoom.style.setProperty('--zy', `${Math.max(0, Math.min(100, ((e.clientY - r.top) / r.height) * 100))}%`); };
    const sharp = () => { // the 1200 px photo, fetched the first time someone zooms
      if (!zoom.dataset.zoom || $('.lg', zoom)) return;
      const lg = new Image(); lg.className = 'lg'; lg.alt = ''; lg.draggable = false; lg.decoding = 'async';
      lg.onload = () => lg.classList.add('ready'); lg.src = zoom.dataset.zoom; zoom.append(lg);
    };
    let hold = 0;
    const on = (e) => { sharp(); place(e); zoom.classList.add('on'); };
    const off = () => { clearTimeout(hold); zoom.classList.remove('on'); };
    zoom.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') on(e); });
    zoom.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') off(); });
    zoom.addEventListener('pointermove', (e) => { if (zoom.classList.contains('on')) place(e); });
    zoom.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') { clearTimeout(hold); hold = setTimeout(() => on(e), 220); } });
    for (const t of ['pointerup', 'pointercancel']) zoom.addEventListener(t, (e) => { if (e.pointerType !== 'mouse') off(); });
    zoom.addEventListener('touchmove', (e) => { if (zoom.classList.contains('on')) e.preventDefault(); }, { passive: false }); // while zoomed, the finger pans the photo, not the page
    zoom.addEventListener('contextmenu', (e) => { if (e.pointerType !== 'mouse') e.preventDefault(); });
  }

  let toastTimer;
  function toast(text) {
    const t = $('.toast'); if (!t) return;
    t.textContent = text; t.classList.add('on');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('on'), 2600);
  }

  // ---- product page
  const form = $('[data-add-form]');
  if (form) {
    const slug = $('[data-product]').dataset.product;
    const price = Number($('[data-product]').dataset.price);
    const img = $('#pdp-img');
    form.addEventListener('change', (e) => {
      if (e.target.name === 'color') {
        // Photos show one colour only, so they stay as they are; drawings change colour.
        if (e.target.dataset.img) {
          img.src = e.target.dataset.img;
        }
        $('[data-color-name]').textContent = colorLabel(e.target.value);
      }
      if (e.target.name === 'size') $('[data-size-error]').hidden = true;
    });
    const qty = $('#qty');
    $$('[data-step]', form).forEach((b) => b.addEventListener('click', () => {
      qty.value = Math.max(1, Math.min(10, (Number(qty.value) || 1) + Number(b.dataset.step)));
    }));
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const data = new FormData(form);
      if (!data.get('size')) {
        const box = $('[data-size-error]'); box.hidden = false; $('input[name=size]', form).focus();
        box.closest('fieldset').classList.remove('shake'); void box.offsetWidth; box.closest('fieldset').classList.add('shake');
        return;
      }
      addToCart({ slug, color: data.get('color'), size: data.get('size'), qty: Math.max(1, Math.min(10, Number(data.get('qty')) || 1)), price });
      toast(t('js.added'));
      const add = $('[data-add]', form); // the button answers at once: tick, then back to normal
      clearTimeout(add._t); add.classList.add('added'); add.textContent = t('js.addedBtn');
      add._t = setTimeout(() => { add.classList.remove('added'); add.textContent = t('pdp.add'); }, 1600);
      flyToBag(img); popBadges('[data-cart-count]');
    });
  }
  $$('[data-fav]').forEach((b) => {
    const slug = b.dataset.fav;
    const sync = () => { const on = favs().includes(slug); b.setAttribute('aria-pressed', String(on)); b.setAttribute('aria-label', t(on ? 'js.favRemove' : 'js.favAdd')); };
    sync();
    b.addEventListener('click', () => {
      const list = favs();
      write('favs', list.includes(slug) ? list.filter((s) => s !== slug) : [...list, slug]);
      sync(); updateBadges(); toast(t(favs().includes(slug) ? 'js.favOn' : 'js.favOff'));
      b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop'); popBadges('[data-fav-count]');
    });
  });

  // ---- category filters (cards are already in the HTML; filters only show or hide them)
  const filters = $('[data-filters]');
  if (filters) {
    if (matchMedia('(max-width: 900px)').matches) $('[data-filter-box]').open = false; // phones: products first, filters on demand
    const list = $('[data-list]');
    const cards = $$('.card', list);
    const original = cards.slice();
    const apply = () => {
      const data = new FormData(filters);
      const sizes = data.getAll('size'); const cs = data.getAll('color'); const max = Number(data.get('max'));
      filters.elements.maxOut.value = brl(max);
      let shown = 0;
      for (const c of cards) {
        const ok = (!sizes.length || sizes.some((s) => c.dataset.sizes.split(' ').includes(s)))
          && (!cs.length || cs.some((k) => c.dataset.colors.split(' ').includes(k)))
          && Number(c.dataset.price) <= max;
        c.hidden = !ok; if (ok) shown += 1;
      }
      const sort = data.get('sort');
      const sorted = original.slice().sort((a, b) => sort === 'price-asc' ? a.dataset.price - b.dataset.price
        : sort === 'price-desc' ? b.dataset.price - a.dataset.price : sort === 'new' ? b.dataset.new - a.dataset.new : 0);
      sorted.forEach((c) => list.append(c));
      $('[data-shown]').textContent = shown;
      $('[data-empty]').hidden = shown > 0;
    };
    filters.addEventListener('input', apply);
    filters.addEventListener('change', apply);
    filters.addEventListener('reset', () => setTimeout(apply));
    $('[data-clear]')?.addEventListener('click', () => filters.reset());
  }

  // ---- card markup for pages rendered from storage
  const cardHtml = (p) => `<article class="card" data-slug="${p.s}" data-i18n-live><a href="${BASE}p/${p.s}/"><img src="${p.i}" srcset="${p.t} 300w, ${p.i} 600w" sizes="(max-width: 600px) 50vw, (max-width: 900px) 33vw, 300px" alt="${esc(pname(p))}" width="600" height="750" loading="lazy"><h3>${esc(pname(p))}</h3></a><span class="price" translate="no">${p.k ? `<s>${brl(p.k)}</s> ` : ''}<b>${brl(p.p)}</b></span></article>`;

  // ---- search
  const results = $('[data-search-results]');
  if (results) {
    const q = new URLSearchParams(location.search).get('q') ?? '';
    const input = $('[data-search-input]'); input.value = q;
    const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
    const words = norm(q).split(/\s+/).filter(Boolean);
    const found = CATALOG.products.filter((p) => (p.v ?? 'roupas') === niche() && words.every((w) => norm(`${p.n} ${pname(p)} ${p.c} ${p.cl.map((k) => `${CATALOG.colors[k]} ${colorLabel(k)}`).join(' ')}`).includes(w)));
    results.innerHTML = found.map(cardHtml).join('');
    $('[data-search-status]').dataset.i18nLive = ''; $('[data-search-status]').textContent = q ? t(found.length === 1 ? 'js.results1' : 'js.resultsN', { n: found.length, q }) : t('js.productsN', { n: found.length });
  }

  // ---- cart page
  const linesEl = $('[data-cart-lines]');
  function renderCart() {
    const items = cart();
    $('[data-cart]').hidden = items.length === 0;
    $('[data-cart-empty]').hidden = items.length > 0;
    linesEl.innerHTML = items.map((i, n) => {
      const p = product(i.slug); if (!p) return '';
      return `<div class="line" data-line="${n}" data-i18n-live><a href="${BASE}p/${p.s}/"><img src="${p.im[i.color] ?? p.i}" alt="${esc(pname(p))}" width="96" height="120"></a>
<div><h3><a href="${BASE}p/${p.s}/">${esc(pname(p))}</a></h3><p>${esc(t('js.lineColor', { color: colorLabel(i.color), size: sizeLabel(i.size) }))}</p><p translate="no">${esc(t('js.each', { price: brl(p.p) }))}</p></div>
<div class="end"><div class="qty"><button type="button" data-line-step="-1" aria-label="${esc(t('js.lessOf', { name: pname(p) }))}">−</button><input type="number" min="0" max="10" value="${i.qty}" aria-label="${esc(t('js.qtyOf', { name: pname(p) }))}" data-line-qty><button type="button" data-line-step="1" aria-label="${esc(t('js.moreOf', { name: pname(p) }))}">+</button></div>
<b data-line-total translate="no">${brl(p.p * i.qty)}</b><button class="link" type="button" data-remove>${esc(t('js.remove'))}</button></div></div>`;
    }).join('');
    $('[data-subtotal]').textContent = brl(subtotalOf(items));
  }
  if (linesEl) {
    renderCart();
    linesEl.addEventListener('click', (e) => {
      const line = e.target.closest('[data-line]'); if (!line) return;
      const items = cart(); const item = items[Number(line.dataset.line)];
      if (e.target.closest('[data-remove]')) item.qty = 0;
      else if (e.target.closest('[data-line-step]')) item.qty = Math.max(0, Math.min(10, item.qty + Number(e.target.closest('[data-line-step]').dataset.lineStep)));
      else return;
      saveCart(items); renderCart();
    });
    linesEl.addEventListener('change', (e) => {
      if (!e.target.matches('[data-line-qty]')) return;
      const items = cart(); items[Number(e.target.closest('[data-line]').dataset.line)].qty = Math.max(0, Math.min(10, Number(e.target.value) || 0));
      saveCart(items); renderCart();
    });
  }

  // ---- checkout
  const checkout = $('[data-checkout]');
  if (checkout) {
    const items = cart();
    checkout.hidden = items.length === 0;
    $('[data-cart-empty]').hidden = items.length > 0;
    const profile = read('profile', null);
    if (profile) { checkout.elements.name.value ||= profile.name; checkout.elements.email.value ||= profile.email; }
    const last = read('address', null);
    if (last) for (const [k, v] of Object.entries(last)) if (checkout.elements[k] && !checkout.elements[k].value) checkout.elements[k].value = v;
    const shippingOf = (sub, d) => (d === 'local' && sub >= FREE_SHIPPING_FROM ? 0 : SHIPPING[d]);
    const refresh = () => {
      const d = checkout.elements.delivery.value; const sub = subtotalOf(items); const ship = shippingOf(sub, d);
      $('[data-address]').hidden = d === 'pickup';
      $$('[data-address] input').forEach((i) => { i.disabled = d === 'pickup'; });
      $('[data-summary-lines]').innerHTML = items.map((i) => { const p = product(i.slug); return p ? `<p class="sline" data-i18n-live><span>${i.qty}× ${esc(pname(p))} (${esc(sizeLabel(i.size))}, ${esc(colorLabel(i.color))})</span><span translate="no">${brl(p.p * i.qty)}</span></p>` : ''; }).join('');
      $('[data-subtotal]').textContent = brl(sub);
      $('[data-shipping]').textContent = ship ? brl(ship) : t('js.free');
      $('[data-total]').textContent = brl(sub + ship);
      return { sub, ship, d };
    };
    refresh();
    checkout.addEventListener('change', refresh);
    checkout.addEventListener('input', (e) => { if (e.target.matches('[aria-invalid]')) e.target.removeAttribute('aria-invalid'); });
    checkout.addEventListener('submit', async (e) => {
      e.preventDefault();
      const bad = $$('input,textarea', checkout).filter((i) => !i.disabled && !i.checkValidity());
      $$('[aria-invalid]', checkout).forEach((i) => i.removeAttribute('aria-invalid'));
      bad.forEach((i) => i.setAttribute('aria-invalid', 'true'));
      $('[data-form-error]').hidden = bad.length === 0;
      if (bad.length) { bad[0].focus(); return; }
      const f = Object.fromEntries(new FormData(checkout));
      const { sub, ship, d } = refresh();
      const id = `SL${Date.now().toString(36).toUpperCase().slice(-6)}`;
      const lines = items.map((i) => { const p = product(i.slug); return `• ${i.qty}× ${p.n} — tam. ${i.size}, cor ${CATALOG.colors[i.color] ?? i.color} — ${brl(p.p * i.qty)}`; });
      const address = d === 'pickup' ? 'Retirada no ateliê' : `${f.street}, ${f.number}${f.extra ? ` (${f.extra})` : ''} — ${f.district}, ${f.city} — CEP ${f.cep}`;
      const text = [`Olá! Quero fazer o pedido ${id} na Sal & Linho:`, '', ...lines, '',
        `Subtotal: ${brl(sub)}`, `Frete (${DELIVERY_NAMES[d]}): ${ship ? brl(ship) : 'grátis'}`, `Total: ${brl(sub + ship)}`, '',
        `Nome: ${f.name}`, `WhatsApp: ${f.phone}`, `Entrega: ${address}`, `Pagamento: ${f.payment}`, ...(f.notes ? [`Obs.: ${f.notes}`] : [])].join('\n');
      const link = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(text)}`;
      const orders = read('orders', []);
      orders.unshift({ id, date: new Date().toISOString(), items, subtotal: sub, shipping: ship, total: sub + ship, delivery: d, text, link });
      write('orders', orders.slice(0, 20));
      if (d !== 'pickup') write('address', { cep: f.cep, street: f.street, number: f.number, extra: f.extra, district: f.district, city: f.city });
      write('cart', []);
      window.open(link, '_blank', 'noopener');
      if (f.email) {
        const btn = $('[type=submit]', checkout); btn.disabled = true; btn.textContent = t('js.sending');
        const sent = await Promise.race([sendOrderEmail({ id, f, items, sub, ship, d, address }), new Promise((r) => setTimeout(() => r(false), 8000))]);
        write('orders', read('orders', []).map((o) => (o.id === id ? { ...o, email: f.email, emailSent: sent } : o)));
      }
      location.href = `${BASE}order/?id=${id}`;
    });
  }

  // ---- order confirmation e-mail: resolves true when sent, false when not
  function sendOrderEmail({ id, f, items, sub, ship, d, address }) {
    const mail = window.portfolioEmail;
    if (!mail) return Promise.resolve(false);
    const e = mail.esc, ACCENT = '#9a4a2b', td = 'padding:8px 0;border-bottom:1px solid #eee';
    const rows = items.map((i) => { const p = product(i.slug); return p ? `<tr><td style="${td}">${i.qty}× ${e(pname(p))}<br><small style="color:#666">${e(t('js.mailLine', { size: sizeLabel(i.size), color: colorLabel(i.color) }))}</small></td><td style="${td};text-align:right;white-space:nowrap">${brl(p.p * i.qty)}</td></tr>` : ''; }).join('');
    const sum = (label, value, bold) => `<tr><td style="padding:4px 0${bold ? ';font-weight:700' : ''}">${label}</td><td style="padding:4px 0;text-align:right${bold ? ';font-weight:700' : ''}">${value}</td></tr>`;
    const brand = brandName();
    return mail.send({
      to: f.email, fromName: brand, lang, project: t('js.mailProject'), color: ACCENT,
      subject: t('js.mailSubject', { id }),
      header: `<div style="background:#f6f2ea;padding:24px 32px;border-radius:16px 16px 0 0;border:1px solid #eee;border-bottom:0"><span style="font:700 24px Georgia,serif;color:#1f1d1a">${e(brand)}</span><span style="display:block;color:${ACCENT};font-size:13px;margin-top:2px">${e(t(`${niche()}:n.tagline`))}</span></div>`,
      body: `<p>${e(t('js.mailHello', { name: f.name.split(' ')[0] }))}</p>
<p>${t('js.mailBody', { id: `<b>${e(id)}</b>` })}</p>
<table style="width:100%;border-collapse:collapse;font-size:15px;margin:16px 0">${rows}
${sum(e(t('cart.subtotal')), brl(sub))}${sum(`${e(t('cart.shipping'))} (${e(t(`js.deliv.${d}`))})`, ship ? brl(ship) : e(t('js.free')))}${sum(e(t('co.total')), brl(sub + ship), true)}</table>
<p style="font-size:14px;color:#555;margin:0">${e(t('js.mailDelivery'))}: ${e(address)}<br>${e(t('js.mailPayment'))}: ${e(f.payment)}</p>`,
    }).then(() => true, () => false);
  }

  // ---- order confirmation
  const orderEl = $('[data-order]');
  if (orderEl) {
    const id = new URLSearchParams(location.search).get('id');
    const order = read('orders', []).find((o) => o.id === id);
    orderEl.hidden = !order; $('[data-order-missing]').hidden = !!order;
    if (order) {
      $('[data-order-id]').textContent = order.id; $('[data-wa-link]').href = order.link; $('[data-wa-text]').textContent = order.text;
      const status = $('[data-email-status]'); status.dataset.i18nLive = '';
      if (order.email) {
        status.hidden = false;
        status.textContent = t(order.emailSent ? 'js.emailSent' : 'js.emailFail', { email: order.email });
      }
    }
  }

  // ---- login and account (no password is asked or stored)
  const login = $('[data-login]');
  if (login) {
    login.addEventListener('submit', (e) => {
      e.preventDefault();
      const bad = $$('input', login).filter((i) => !i.checkValidity());
      $$('input', login).forEach((i) => i.toggleAttribute('aria-invalid', bad.includes(i)));
      $('[data-form-error]').hidden = !bad.length;
      if (bad.length) { bad[0].focus(); return; }
      write('profile', { name: login.elements.name.value.trim(), email: login.elements.email.value.trim() });
      location.href = `${BASE}account/`;
    });
  }
  const account = $('[data-account]');
  if (account) {
    const profile = read('profile', null);
    $('[data-signed-in]').hidden = !profile; $('[data-signed-out]').hidden = !!profile;
    if (profile) {
      $('[data-profile-name]').textContent = profile.name; $('[data-profile-email]').textContent = profile.email;
      const orders = read('orders', []);
      $('[data-orders-empty]').hidden = orders.length > 0;
      $('[data-orders]').innerHTML = orders.map((o) => `<div class="order" data-order-row="${o.id}" data-i18n-live><p translate="no"><b>${o.id}</b> · ${new Date(o.date).toLocaleDateString(HTML_LANG[lang])} · ${brl(o.total)}</p><p class="muted">${o.items.map((i) => `${i.qty}× ${esc(product(i.slug) ? pname(product(i.slug)) : i.slug)}`).join(', ')}</p><p><a class="link" href="${o.link}" target="_blank" rel="noopener">${esc(t('js.resend'))}</a></p></div>`).join('');
      $('[data-fav-total]').textContent = favs().length;
    }
    $('[data-logout]')?.addEventListener('click', () => { drop('profile'); location.reload(); });
  }

  // ---- favourites page
  const favList = $('[data-fav-list]');
  if (favList) {
    const list = favs().map(product).filter(Boolean);
    favList.innerHTML = list.map(cardHtml).join('');
    $('[data-fav-empty]').hidden = list.length > 0;
  }

  // ---- brand preview ("see it with your brand"): niche, name, palette, logo and
  // three texts, applied at once on every page and kept on this device only. The
  // logo is stored in IndexedDB and shown from a local blob: URL; it is never sent.
  const LOGO_MAX = 1024 * 1024;
  const LOGO_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml'];
  const openDb = () => new Promise((resolve, reject) => {
    const req = indexedDB.open('sl', 1);
    req.onupgradeneeded = () => req.result.createObjectStore('files');
    req.onsuccess = () => resolve(req.result); req.onerror = () => reject(req.error);
  });
  const files = async (mode, fn) => { const db = await openDb(); return new Promise((resolve, reject) => { const tr = db.transaction('files', mode); const req = fn(tr.objectStore('files')); tr.oncomplete = () => resolve(req.result); tr.onerror = () => reject(tr.error); }); };
  let logoSrc = null;
  async function applyLogo() {
    const blob = brandPreview()?.logo ? await files('readonly', (st) => st.get('logo')).catch(() => null) : null;
    if (logoSrc) URL.revokeObjectURL(logoSrc);
    logoSrc = blob instanceof Blob ? URL.createObjectURL(blob) : null;
    // the visitor's logo replaces the store's mark (drawn in the palette's colours)
    $$('[data-logo]').forEach((img) => { img.hidden = !logoSrc; if (logoSrc) img.src = logoSrc; else img.removeAttribute('src'); });
    root.classList.toggle('has-logo', !!logoSrc);
    const prev = $('[data-bp-logo-preview]');
    if (prev) { prev.hidden = !logoSrc; if (logoSrc) prev.src = logoSrc; }
    const rm = $('[data-bp-logo-remove]'); if (rm) rm.hidden = !logoSrc;
  }
  function applyBrand() {
    const b = brandPreview();
    if (b) { root.dataset.niche = b.niche === 'semijoias' ? 'semijoias' : 'roupas'; root.dataset.pal = b.pal; }
    applyTexts(document, true);
    $$('[data-brand]').forEach((el) => { el.textContent = brandName(); });
    applyOwnTexts();
    applyLogo(); // the niche's own logo, or the visitor's
  }
  if (brandPreview()?.logo) applyLogo();

  const panel = $('#bp');
  const panelForm = $('[data-bp-form]');
  if (panel && panelForm) {
    const els = panelForm.elements;
    const pageNiche = root.dataset.niche;
    const palsOf = (n) => $$(`.pal[data-pal-for="${n}"] input`, panelForm).map((i) => i.value);
    const showPals = (n) => $$('.pal', panelForm).forEach((l) => { l.hidden = l.dataset.palFor !== n; });
    const track = (target) => window.__analytics?.track('niche', target);
    function fill() {
      const b = brandPreview() ?? {};
      const n = b.niche ?? pageNiche;
      els.niche.value = n; showPals(n);
      els.pal.value = b.pal ?? root.dataset.pal;
      for (const k of ['name', 'other', 'headline', 'about']) els[k].value = b[k] ?? '';
      $('[data-bp-other]').hidden = n !== 'outro';
    }
    function save() {
      const old = brandPreview() ?? {};
      const n = els.niche.value || pageNiche;
      let pal = els.pal.value;
      if (!palsOf(n).includes(pal)) { pal = palsOf(n)[0]; els.pal.value = pal; }
      showPals(n);
      $('[data-bp-other]').hidden = n !== 'outro';
      write('brand', { niche: n, pal, name: els.name.value.trim(), other: els.other.value.trim(), headline: els.headline.value.trim(), about: els.about.value.trim(), logo: !!old.logo });
      applyBrand();
      $('[data-bp-saved]').textContent = t('bp.saved');
    }
    $$('[data-bp-open]').forEach((btn) => btn.addEventListener('click', () => { fill(); panel.showModal(); }));
    panel.addEventListener('click', (e) => { if (e.target === panel) panel.close(); }); // a click on the backdrop
    panelForm.addEventListener('input', (e) => { if (e.target.type !== 'file') save(); });
    panelForm.addEventListener('change', (e) => {
      if (e.target.name === 'niche') track(e.target.value);
      if (e.target.name === 'other' && e.target.value.trim()) track(`outro-${e.target.value.trim()}`);
    });
    els.logo.addEventListener('change', async () => {
      const file = els.logo.files[0]; const err = $('[data-bp-logo-error]');
      err.hidden = true;
      if (!file) return;
      if (!LOGO_TYPES.includes(file.type)) { err.textContent = t('bp.logoType'); err.hidden = false; els.logo.value = ''; return; }
      if (file.size > LOGO_MAX) { err.textContent = t('bp.logoBig'); err.hidden = false; els.logo.value = ''; return; }
      try { await files('readwrite', (st) => st.put(file, 'logo')); } catch { return; }
      save(); write('brand', { ...brandPreview(), logo: true });
      els.logo.value = '';
      applyLogo();
    });
    $('[data-bp-logo-remove]').addEventListener('click', async () => {
      await files('readwrite', (st) => st.delete('logo')).catch(() => {});
      write('brand', { ...(brandPreview() ?? {}), logo: false });
      applyLogo();
    });
    // "Talk to Aegon": the owner gets the visitor's shop (niche, palette, name, texts)
    // and message, the visitor a copy. Only e-mail: no WhatsApp link to the owner.
    const talk = $('[data-bp-talk]'), box = $('[data-bc]');
    talk.addEventListener('click', () => { box.hidden = false; talk.setAttribute('aria-expanded', 'true'); $('#bc-name').focus(); });
    $('[data-bc-send]').addEventListener('click', async () => {
      const mail = window.portfolioEmail;
      const name = els.bcName.value.trim(), email = els.bcEmail.value.trim(), msg = els.bcMsg.value.trim();
      const bad = [els.bcName, els.bcEmail].filter((i) => !i.value.trim() || !i.checkValidity());
      [els.bcName, els.bcEmail].forEach((i) => i.toggleAttribute('aria-invalid', bad.includes(i)));
      $('[data-bc-fix]').hidden = !bad.length;
      if (bad.length) { bad[0].focus(); return; }
      if (!mail) return;
      save();
      const b = brandPreview(), e = mail.esc, send = $('[data-bc-send]');
      const nicheLabel = `${t(`bp.n.${b.niche}`)}${b.niche === 'outro' && b.other ? `: ${b.other}` : ''}`;
      const rows = [['bc.rowNiche', `${nicheLabel} (${b.niche})`], ['bc.rowName', b.name || brandName()], ['bc.rowPal', `${t(`pal.${b.pal}`)} (${b.pal})`],
        ['bc.rowHeadline', b.headline || '—'], ['bc.rowAbout', b.about || '—'], ['bc.rowLogo', b.logo ? t('bc.logoYes') : '—']];
      const table = (list) => `<table style="width:100%;border-collapse:collapse;font-size:15px;margin:12px 0">${list.map(([k, v]) => `<tr><td style="padding:6px 12px 6px 0;color:#666;white-space:nowrap;vertical-align:top">${e(t(k))}</td><td style="padding:6px 0">${e(v)}</td></tr>`).join('')}</table>`;
      send.disabled = true; send.textContent = t('bc.sending');
      $('[data-bc-done]').hidden = true; $('[data-bc-fail]').hidden = true;
      const toOwner = mail.send({
        to: mail.owner.email, fromName: `${name} · ${t('bp.title')}`, lang: 'pt', project: t('bc.project'), color: '#7a5a12', replyTo: email, bcc: '',
        subject: `Prévia de loja: ${b.name || brandName()} (${b.niche}, ${b.pal}) · ${name}`,
        body: `<p><b>${e(name)}</b> &lt;${e(email)}&gt; (${lang}) montou uma loja na prévia e quer conversar.</p>${table([...rows, ['bc.rowMsg', msg || '—']])}<p style="font-size:13px;color:#666">${e(location.href)}</p>`,
      });
      const toVisitor = mail.send({
        to: email, fromName: mail.owner.name, lang, project: t('bc.project'), color: '#7a5a12', bcc: '',
        subject: t('bc.copySubject'),
        body: `<p>${e(t('bc.copyHello', { name: name.split(' ')[0] }))}</p>${table([...rows, ['bc.rowMsg', msg || '—']])}<p>${e(t('bc.copyReply'))}</p>`,
      });
      const ok = await Promise.all([toOwner, toVisitor]).then(() => true, () => false);
      send.disabled = false; send.textContent = t('bc.send');
      $(ok ? '[data-bc-done]' : '[data-bc-fail]').hidden = false;
    });
    $('[data-bp-reset]').addEventListener('click', async () => {
      drop('brand');
      await files('readwrite', (st) => st.delete('logo')).catch(() => {});
      location.reload();
    });
  }

  // ---- newsletter (demo: nothing is sent)
  $$('[data-newsletter]').forEach((f) => f.addEventListener('submit', (e) => {
    e.preventDefault();
    $('.msg', f).textContent = t('js.newsDone');
    f.reset();
  }));

  addEventListener('storage', updateBadges);
  updateBadges();
})();
