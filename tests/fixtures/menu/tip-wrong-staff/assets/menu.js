/* Digital menu demo: one engine for every niche (burger bar, pizzeria, açaí shop)
   and every screen: the customer's menu (/menu/, ?mesa=N at a table), the waiter's
   phone panel (/menu/garcom/) and the counter PC panel (/menu/balcao/). No server:
   the bag, orders, tables, tips and the visitor's brand preview live on this device
   (STORE), so the whole restaurant is simulated in one browser. Nothing is sent
   anywhere except the WhatsApp text of delivery and pick-up orders and the
   "Talk to Aegon" form (/assets/portfolio-email.js).

   Rules (measured by M21 in scripts/check-site.mjs):
   - an item with a required option group cannot enter the bag without the choice;
     an item costs its base price plus its choices; a "max" group (half-and-half
     pizza) charges only its dearest choice;
   - delivery and pick-up: the WhatsApp text carries every item, option, note, the
     total and, for delivery, the neighbourhood and its fee; while closed, the order
     is scheduled for the next opening, never "now";
   - a niche without tables shows no table, QR code, waiter or tip anywhere;
   - at a table, the first name typed owns it until a waiter or the counter frees
     it; anyone else scanning the same code sees the menu and who holds the table,
     with no way to order; table, name and time reach the waiter and the counter;
   - the waiter's panel shows no prices; waiting time counts from the order;
   - a tip goes on the table's bill and into the chosen staff member's jar. */
(() => {
  const STORE = window.localStorage; // everything survives closing the tab
  const SESSION = window.sessionStorage; // who opened a table: this tab only, like one phone

  const BASE = new URL('..', document.currentScript.src).pathname;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const brl = (n) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const read = (key, fallback) => { try { return JSON.parse(STORE.getItem(`mn_${key}`)) ?? fallback; } catch { return fallback; } };
  const write = (key, value) => { try { STORE.setItem(`mn_${key}`, JSON.stringify(value)); } catch { /* storage full or blocked */ } };
  const drop = (key) => { try { STORE.removeItem(`mn_${key}`); } catch { /* blocked */ } };
  const uid = (p) => `${p}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`.toUpperCase(); // unique even within one millisecond

  const root = document.documentElement;
  const PAGE = root.dataset.page; // menu | waiter | counter | qr
  const DATA = JSON.parse($('#menus').textContent);
  const I18N = (() => { try { return JSON.parse($('#i18n').textContent); } catch { return { t: {}, brands: {} }; } })();
  const LANGS = ['pt', 'en', 'es'];
  const HTML_LANG = { pt: 'pt-BR', en: 'en', es: 'es' };
  const lang = LANGS.includes(root.dataset.lang) ? root.dataset.lang : 'pt';
  const L = LANGS.indexOf(lang);
  const TABLE_PARAM = Number(root.dataset.table) || 0;
  const PRICES = PAGE !== 'waiter'; // the waiter does not charge: no prices on that panel

  // ---- brand preview and texts
  const brandPreview = () => read('brand', null);
  const niche = () => (DATA.niches[root.dataset.niche] ? root.dataset.niche : DATA.order[0]);
  const N = () => DATA.niches[niche()];
  const hasTables = () => !!N().tables;
  const table = () => (hasTables() ? TABLE_PARAM : 0);
  const brandName = () => brandPreview()?.name?.trim() || I18N.brands[niche()];
  const unknown = new Set();
  const fmt = (s, vars = {}) => s.replace(/\{(\w+)\}/g, (m, k) => (k === 'brand' ? brandName() : vars[k] ?? m));
  const t = (key, vars) => { const v = I18N.t[key]; if (!v) unknown.add(key); return v ? fmt(v[L] ?? v[0], vars) : key; };
  const tPt = (key, vars) => { const v = I18N.t[key]; return v ? fmt(v[0], vars) : key; }; // the business reads Portuguese
  t.l = L; tPt.l = 0;
  const nm = (arr, tr = t) => arr?.[tr.l] ?? arr?.[0] ?? '';

  function applyTexts(onlyBrand = false) {
    const pick = (k) => !onlyBrand || I18N.t[k]?.[L]?.includes('{brand}');
    $$('[data-i18n]').forEach((el) => { if (pick(el.dataset.i18n)) el.textContent = t(el.dataset.i18n, el.dataset); });
    $$('[data-i18n-html]').forEach((el) => { if (pick(el.dataset.i18nHtml)) el.innerHTML = t(el.dataset.i18nHtml); });
    $$('[data-i18n-attr]').forEach((el) => el.dataset.i18nAttr.split(';').forEach((pair) => {
      const i = pair.indexOf(':'); if (pick(pair.slice(i + 1))) el.setAttribute(pair.slice(0, i), t(pair.slice(i + 1)));
    }));
  }
  function applyOwn() {
    const b = brandPreview();
    $$('[data-brand]').forEach((el) => { el.textContent = brandName(); });
    $$('[data-headline]').forEach((el) => { el.textContent = b?.headline?.trim() || t(el.dataset.i18n); });
    $$('[data-about]').forEach((el) => { el.textContent = b?.about?.trim() || t(el.dataset.i18n); });
    document.title = I18N.title ? `${t(I18N.title)} | ${brandName()}` : `${brandName()} · ${t(`${niche()}:tagline`)}`;
  }
  root.lang = HTML_LANG[lang];
  if (lang !== 'pt' || brandPreview()) applyTexts();
  applyOwn();
  const langSelect = $('#lang');
  if (langSelect) langSelect.value = lang;
  langSelect?.addEventListener('change', (e) => {
    if (!LANGS.includes(e.target.value)) return;
    try { localStorage.setItem('lang', e.target.value); } catch { /* private mode */ }
    location.reload();
  });
  window.__i18n = {
    missing: () => {
      const keys = new Set();
      $$('[data-i18n]').forEach((el) => keys.add(el.dataset.i18n));
      $$('[data-i18n-html]').forEach((el) => keys.add(el.dataset.i18nHtml));
      $$('[data-i18n-attr]').forEach((el) => el.dataset.i18nAttr.split(';').forEach((p) => keys.add(p.slice(p.indexOf(':') + 1))));
      return [...keys].flatMap((k) => LANGS.filter((l, i) => !I18N.t[k]?.[i]).map((l) => `${l}:${k}`)).concat([...unknown].map((k) => `run time:${k}`));
    },
  };

  // ---- theme
  const darkMedia = matchMedia('(prefers-color-scheme: dark)');
  const isDark = () => (root.dataset.theme ? root.dataset.theme === 'dark' : darkMedia.matches);
  const themeBtn = $('#theme');
  const labelTheme = () => { if (themeBtn) { themeBtn.setAttribute('aria-label', t(isDark() ? 'ui.toLight' : 'ui.toDark')); themeBtn.setAttribute('aria-pressed', String(isDark())); } };
  themeBtn?.addEventListener('click', () => { root.dataset.theme = isDark() ? 'light' : 'dark'; try { localStorage.setItem('theme', root.dataset.theme); } catch { /* private */ } labelTheme(); });
  darkMedia.addEventListener('change', labelTheme);
  labelTheme();
  root.classList.remove('i18n-wait');

  // ---- opening hours (local time; minutes after midnight)
  const pad = (n) => String(n).padStart(2, '0');
  const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const toMin = (s) => { const [h, m] = s.split(':').map(Number); return h * 60 + m; };
  const hm = (ms) => { const d = new Date(ms); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
  function openState(now = new Date()) {
    const h = N().hours, o = toMin(h.open), c = toMin(h.close), day = now.getDay(), min = now.getHours() * 60 + now.getMinutes();
    if (h.days.includes(day) && min >= o && min < c) return { open: true, close: h.close };
    for (let k = 0; k < 8; k += 1) {
      const d = (day + k) % 7;
      if (!h.days.includes(d) || (k === 0 && min >= o)) continue;
      const date = new Date(now); date.setDate(now.getDate() + k);
      return { open: false, when: { k, day: d }, openAt: h.open, date: iso(date) };
    }
    return { open: false, when: { k: 0, day }, openAt: h.open, date: iso(now) };
  }
  const whenLabel = (w, tr = t) => (w.k === 0 ? tr('open.today') : w.k === 1 ? tr('open.tomorrow') : tr(`week.${w.day}`));
  const scheduledLabel = (s, tr = t) => tr('wa.when', { when: whenLabel(s.when, tr), open: s.open });
  function renderStatus() {
    const el = $('[data-open-status]'); if (!el) return;
    const st = openState();
    el.classList.toggle('closed', !st.open);
    el.textContent = st.open ? t('open.now', { close: st.close }) : t('open.closed', { when: whenLabel(st.when), open: st.openAt });
  }

  // ---- prices
  const itemOf = (id) => N().items.find((i) => i.id === id);
  const groupsOf = (item) => (item?.groups ?? []).map((id) => ({ id, ...N().groups[id] }));
  function unitPrice(item, chosen) {
    let p = item.price;
    for (const g of groupsOf(item)) {
      const prices = (chosen[g.id] ?? []).map((cid) => g.choices.find((c) => c.id === cid)?.price ?? 0);
      p += g.pricing === 'max' ? Math.max(0, ...prices) : prices.reduce((a, b) => a + b, 0);
    }
    return p;
  }
  const fee = (mode, hood) => (mode === 'delivery' ? (DATA.delivery.find((h) => h.id === hood)?.fee ?? 0) : 0);
  const hoodName = (id) => DATA.delivery.find((h) => h.id === id)?.name ?? '';

  // ---- data (per niche): bag, orders, tables, tips, the staff member logged in here
  const bag = () => read(`bag_${niche()}`, []);
  const saveBag = (list) => write(`bag_${niche()}`, list);
  const orders = () => read(`orders_${niche()}`, []);
  const saveOrders = (list) => write(`orders_${niche()}`, list);
  const tables = () => read(`tables_${niche()}`, {});
  const saveTables = (o) => write(`tables_${niche()}`, o);
  const tips = () => read(`tips_${niche()}`, []);
  const saveTips = (list) => write(`tips_${niche()}`, list);
  const staffOf = (id) => N().staff.find((s) => s.id === id);
  const me = () => staffOf(read(`staff_${niche()}`, null));
  const myToken = (n) => { try { return SESSION.getItem(`mn_tok_${niche()}_${n}`); } catch { return null; } };
  function tableState(n) {
    const x = tables()[n];
    if (!x) return { free: true };
    return { ...x, free: false, mine: !!x.token && x.token === myToken(n) };
  }
  function claim(n, name) {
    const token = uid('T');
    saveTables({ ...tables(), [n]: { name, since: Date.now(), token, by: 'customer' } });
    try { SESSION.setItem(`mn_tok_${niche()}_${n}`, token); } catch { /* blocked */ }
  }
  const lineTotal = (line) => { const item = itemOf(line.item); return item ? unitPrice(item, line.chosen) * line.qty : 0; };
  const subtotal = (lines) => lines.reduce((s, l) => s + lineTotal(l), 0);
  const waitMin = (o) => Math.max(0, Math.floor((Date.now() - o.at) / 60000));

  // The lines of an order, in the visitor's language (t) or the business's (tPt).
  function itemLines(lines, tr = t, prices = true) {
    const out = [];
    for (const line of lines) {
      const item = itemOf(line.item); if (!item) continue;
      const picked = groupsOf(item).map((g) => ({ group: nm(g.name, tr), names: (line.chosen[g.id] ?? []).map((cid) => nm(g.choices.find((c) => c.id === cid)?.name, tr)) })).filter((p) => p.names.length);
      out.push(`${line.qty}× ${nm(item.name, tr)}${prices ? ` — ${brl(lineTotal(line))}` : ''}`,
        ...picked.map((p) => `   ${p.group}: ${p.names.join(', ')}`),
        ...(line.note ? [`   ${tr('wa.note')}: ${line.note}`] : []));
    }
    return out;
  }
  const modeLabel = (o, tr = t) => (o.mode === 'table' ? tr('table.label', { n: o.table }) : o.mode === 'counter' ? tr('nav.counter') : tr(o.mode === 'delivery' ? 'co.delivery' : 'co.pickup'));
  function orderText(o, tr = t) {
    return [
      tr('wa.hello'),
      '',
      ...itemLines(o.lines, tr),
      '',
      `${tr('bag.subtotal')}: ${brl(o.sub)}`,
      ...(o.mode === 'delivery' ? [`${tr('bag.fee')} (${hoodName(o.hood)}): ${brl(o.fee)}`] : []),
      `${tr('bag.total')}: ${brl(o.total)}`,
      '',
      `${tr('wa.mode')}: ${modeLabel(o, tr)}`,
      ...(o.mode === 'delivery' ? [`${tr('co.address')}: ${o.address} — ${hoodName(o.hood)}`] : []),
      ...(o.pay ? [`${tr('co.pay')}: ${tr(`co.${o.pay}`)}${o.pay === 'cash' && o.change ? ` · ${tr('wa.change')} ${brl(o.change)}` : ''}`] : []),
      ...(o.name ? [`${tr('co.name')}: ${o.name}`] : []),
      ...(o.scheduled ? [`${tr('wa.scheduled')}: ${scheduledLabel(o.scheduled, tr)}`] : []),
    ].join('\n');
  }
  const waLink = (o) => `https://wa.me/?text=${encodeURIComponent(orderText(o, tPt))}`;
  function newOrder(fields) {
    const sub = subtotal(fields.lines), f = fee(fields.mode, fields.hood);
    const o = { id: uid('P'), at: Date.now(), table: 0, sub, fee: f, total: sub + f, status: 'new', ...fields };
    saveOrders([...orders(), o]);
    return o;
  }

  // Sample data so the panels are never empty: two open tables with orders and a tip,
  // older tips in the jars, and counter, pick-up and delivery orders. Made once per
  // niche on this device and tagged as examples.
  function seed() {
    if (read(`seeded_${niche()}`, false)) return;
    const def = (item) => Object.fromEntries(groupsOf(item).filter((g) => g.min).map((g) => [g.id, g.choices.slice(0, g.min).map((c) => c.id)]));
    const items = N().items, now = Date.now(), waiters = N().staff.filter((s) => s.role === 'waiter');
    const mk = (n, extra, picks, ago) => {
      const lines = picks.map(([i, qty]) => ({ item: items[i % items.length].id, qty, chosen: def(items[i % items.length]), note: '' }));
      const sub = subtotal(lines), f = fee(extra.mode, extra.hood);
      return { id: `S${niche()}${n}`, at: now - ago * 60000, table: 0, lines, sub, fee: f, total: sub + f, status: 'new', seed: true, ...extra };
    };
    const list = [
      mk(4, { mode: 'delivery', hood: DATA.delivery[0].id, address: 'Rua Felipe Schmidt, 300', name: 'Marina', pay: 'pix' }, [[2, 1]], 12),
      mk(5, { mode: 'pickup', name: 'Bruno', pay: 'card' }, [[0, 1]], 6),
      mk(6, { mode: 'counter', name: 'Pedro', by: { kind: 'staff', name: N().staff[N().staff.length - 1].name } }, [[1, 1]], 3),
    ];
    if (N().tables && waiters.length) {
      saveTables({ ...tables(), 3: { name: 'Carla', since: now - 41 * 60000, token: 'seed', by: 'customer', seed: true }, 8: { name: 'João', since: now - 11 * 60000, token: 'seed', by: 'customer', seed: true } });
      list.unshift(
        mk(1, { mode: 'table', table: 3, status: 'delivered', by: { kind: 'customer', name: 'Carla' } }, [[0, 2], [items.length - 1, 2]], 38),
        mk(2, { mode: 'table', table: 3, by: { kind: 'staff', name: waiters[0].name } }, [[items.length - 2, 1]], 9),
        mk(3, { mode: 'table', table: 8, by: { kind: 'customer', name: 'João' } }, [[1, 1], [items.length - 1, 1]], 4),
      );
      saveTips([...tips(),
        { id: `S${niche()}t1`, table: 3, staff: waiters[waiters.length - 1].id, amount: 5, comment: '', by: 'Carla', at: now - 20 * 60000, seed: true },
        { id: `S${niche()}t2`, table: 5, staff: waiters[0].id, amount: 8, comment: '', by: 'Lia', at: now - 3 * 3600000, closed: true, seed: true }]);
    }
    saveOrders([...orders(), ...list]);
    write(`seeded_${niche()}`, true);
  }
  seed();

  let toastTimer;
  const toast = (text) => { const el = $('.toast'); if (!el) return; el.textContent = text; el.classList.add('on'); clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('on'), 2600); };
  const tableChipText = () => { const n = table(); if (!n) return ''; const st = tableState(n); return st.mine ? t('table.chip', { n, name: st.name }) : t('table.label', { n }); };
  const sheetChip = () => (PAGE === 'menu' && table() ? `<p class="sheet-table">${esc(tableChipText())}</p>` : '');

  // ---- a table link (?mesa=7) keeps the table on the page's own links
  if (table()) $$('[data-keep-table]').forEach((a) => { const u = new URL(a.href); if (u.pathname === BASE) { u.searchParams.set('mesa', table()); a.href = u.pathname + u.search + u.hash; } });

  // ---- table banner (customer at a table: free, mine, taken by someone else)
  function renderTable() {
    const n = table();
    $$('[data-table-chip]').forEach((el) => { el.hidden = !n; el.textContent = tableChipText(); });
    const banner = $('[data-table-banner]'); if (!banner) return;
    banner.hidden = !n;
    root.classList.toggle('table-taken', !!n && !tableState(n).free && !tableState(n).mine);
    if (!n) { banner.innerHTML = ''; return; }
    const st = tableState(n);
    banner.className = `table-banner${st.free ? '' : st.mine ? ' mine' : ' taken'}`;
    banner.innerHTML = st.free ? `<p>${esc(t('table.free', { n }))}</p>`
      : st.mine ? `<p>${esc(t('table.mine', { n, name: st.name }))}</p><button type="button" class="btn ghost small-btn" data-tip-open aria-haspopup="dialog" aria-controls="tip">${esc(t('tip.open'))}</button>`
        : `<p data-taken>${esc(t('table.taken', { n, name: st.name }))}</p>`;
  }

  // ---- item sheet: options, note, quantity (customer bag, or a staff order)
  const itemDlg = $('#item'), itemIn = $('[data-item-sheet]');
  const pick = { item: null, qty: 1, to: 'bag' };
  const chosenOf = () => Object.fromEntries(groupsOf(pick.item).map((g) => [g.id, $$(`[data-group="${g.id}"] input:checked`, itemIn).map((i) => i.value)]));
  const canOrder = () => { if (pick.to === 'compose') return true; const n = table(); return !n || !(!tableState(n).free && !tableState(n).mine); };
  function renderItem() {
    const item = pick.item;
    const head = `<div class="sheet-head"><h2 id="item-h">${esc(nm(item.name))}</h2><button type="button" class="bp-x" data-close aria-label="${esc(t('item.close'))}">×</button></div>${pick.to === 'bag' ? sheetChip() : ''}`;
    const photo = item.photo ? `<img class="sheet-ph" src="/menu/assets/photos/${item.photo}.webp" srcset="/menu/assets/photos/${item.photo}-sm.webp 300w, /menu/assets/photos/${item.photo}.webp 600w" sizes="(max-width: 700px) 90vw, 400px" alt="" width="600" height="750">` : '';
    if (!canOrder()) { itemIn.innerHTML = `${head}${photo}<p class="muted">${esc(nm(item.desc))}</p><p class="status closed" data-taken>${esc(t('table.taken', { n: table(), name: tableState(table()).name }))}</p>`; return; }
    const groups = groupsOf(item).map((g) => {
      const radio = g.min === 1 && g.max === 1;
      const rule = [g.min ? t('item.required') : '', g.min && g.min === g.max ? t('item.choose', { n: g.min }) : t('item.upTo', { n: g.max })].filter(Boolean).join(' · ');
      return `<fieldset class="grp" data-group="${g.id}" data-max="${g.max}"><legend><b>${esc(nm(g.name))}</b> <small>${esc(rule)}</small></legend>${g.choices.map((c) => `<label class="choice"><input type="${radio ? 'radio' : 'checkbox'}" name="g-${g.id}" value="${c.id}"><span>${esc(nm(c.name))}</span>${c.price && PRICES ? `<span class="muted">${g.pricing === 'max' ? brl(c.price) : `+ ${brl(c.price)}`}</span>` : ''}</label>`).join('')}</fieldset>`;
    }).join('');
    const n = table(), needName = pick.to === 'bag' && n && tableState(n).free;
    itemIn.innerHTML = `${head}${photo}<p class="muted">${esc(nm(item.desc))}</p><form class="item-form" data-item-form novalidate>${groups}
<label>${esc(t('item.note'))} <small>${esc(t('co.optional'))}</small><textarea name="note" rows="2" maxlength="140" placeholder="${esc(t('item.notePh'))}"></textarea></label>
<div class="qty"><span>${esc(t('item.qty'))}</span><button type="button" data-qty="-1" aria-label="−">−</button><b data-qty-n>${pick.qty}</b><button type="button" data-qty="1" aria-label="+">+</button></div>
${needName ? `<label class="claim">${esc(t('table.yourName', { n }))}<input name="tableName" maxlength="40" autocomplete="given-name" required></label>` : ''}
<p class="err" data-item-missing role="alert" hidden></p>
<button class="btn wide" type="submit" data-add></button></form>`;
    priceItem();
  }
  function priceItem() {
    const btn = $('[data-add]', itemIn); if (!btn) return;
    btn.textContent = PRICES ? t('item.add', { price: brl(unitPrice(pick.item, chosenOf()) * pick.qty) }) : t('st.order');
  }
  function openItem(id, to = 'bag') {
    const item = itemOf(id); if (!item || !itemDlg) return;
    Object.assign(pick, { item, qty: 1, to });
    renderItem();
    itemDlg.showModal();
  }
  if (itemDlg) {
    $$('[data-item]').forEach((b) => b.addEventListener('click', () => openItem(b.dataset.item)));
    itemDlg.addEventListener('click', (e) => {
      if (e.target === itemDlg || e.target.closest('[data-close]')) return itemDlg.close();
      const q = e.target.closest('[data-qty]');
      if (q) { pick.qty = Math.max(1, Math.min(20, pick.qty + Number(q.dataset.qty))); $('[data-qty-n]', itemIn).textContent = pick.qty; priceItem(); }
      return undefined;
    });
    itemDlg.addEventListener('change', (e) => {
      const fs = e.target.closest('[data-group]');
      if (fs && e.target.type === 'checkbox') {
        const max = Number(fs.dataset.max), boxes = $$('input', fs);
        if (max === 1 && e.target.checked) boxes.forEach((b) => { if (b !== e.target) b.checked = false; });
        const full = boxes.filter((b) => b.checked).length >= max;
        if (max > 1) boxes.forEach((b) => { b.disabled = full && !b.checked; });
      }
      if (fs) fs.removeAttribute('aria-invalid');
      priceItem();
    });
    itemDlg.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!canOrder()) return;
      const item = pick.item, chosen = chosenOf(), f = e.target;
      const missing = groupsOf(item).filter((g) => (chosen[g.id] ?? []).length < g.min);
      $$('[data-group]', itemIn).forEach((fs) => fs.toggleAttribute('aria-invalid', missing.some((g) => g.id === fs.dataset.group)));
      const err = $('[data-item-missing]', itemIn);
      const nameIn = f.elements.tableName;
      const noName = nameIn && !nameIn.value.trim();
      nameIn?.toggleAttribute('aria-invalid', !!noName);
      err.hidden = !missing.length && !noName;
      if (missing.length) { err.textContent = t('item.missing', { group: missing.map((g) => nm(g.name)).join(', ') }); $(`[data-group="${missing[0].id}"] input`, itemIn)?.focus(); return; }
      if (noName) { err.textContent = t('table.nameFix'); nameIn.focus(); return; }
      const line = { key: uid('L'), item: item.id, qty: pick.qty, chosen, note: f.elements.note.value.trim() };
      itemDlg.close();
      if (pick.to === 'compose') { compose.lines.push(line); renderCompose(); return; }
      if (nameIn) { claim(table(), nameIn.value.trim()); renderTable(); }
      saveBag([...bag(), line]);
      toast(t('item.added'));
      renderBagBar();
    });
  }

  // ---- bag bar and bag sheet (delivery / pick-up to WhatsApp, or the table's order to the kitchen)
  const bagDlg = $('#bag'), bagIn = $('[data-bag-sheet]');
  const co = { step: 'bag', mode: 'delivery', hood: '', pay: 'pix' };
  function renderBagBar() {
    const bar = $('[data-bagbar]'); if (!bar) return;
    const lines = bag(), count = lines.reduce((s, l) => s + l.qty, 0), n = table();
    const blocked = n && !tableState(n).free && !tableState(n).mine;
    bar.hidden = !count || blocked;
    root.classList.toggle('has-bag', !!count && !blocked);
    $('[data-bag-label]').textContent = `${n ? `${tableChipText()} · ` : ''}${t('bag.open', { n: count })} · ${brl(subtotal(lines))}`;
  }
  function renderBag() {
    if (!bagIn) return;
    const n = table();
    const head = (title) => `<div class="sheet-head"><h2 id="bag-h" tabindex="-1">${esc(title)}</h2><button type="button" class="bp-x" data-close aria-label="${esc(t('item.close'))}">×</button></div>${sheetChip()}`;
    if (co.step === 'done') {
      const o = orders().find((x) => x.id === co.sent);
      if (o?.mode === 'table') {
        bagIn.innerHTML = `${head(t('done.table', { n: o.table }))}<p>${esc(t('done.tableLead'))}</p><pre class="conf" data-confirmation>${esc(itemLines(o.lines).join('\n'))}\n\n${esc(t('bag.total'))}: ${brl(o.total)}</pre><p class="done-actions"><button type="button" class="link" data-again>${esc(t('done.again'))}</button></p>`;
        return;
      }
      bagIn.innerHTML = `${head(t('done.h'))}<p>${esc(t('done.lead'))}</p>${o?.scheduled ? `<p class="status closed" data-done-scheduled>${esc(t('co.scheduled', { when: whenLabel(o.scheduled.when), open: o.scheduled.open }))}</p>` : ''}<pre class="conf" data-confirmation>${esc(o ? orderText(o) : '')}</pre>
<p class="done-actions"><a class="btn wa" href="${esc(o ? waLink(o) : '#')}" target="_blank" rel="noopener" data-wa data-track="menu-order">${esc(t('done.wa'))}</a><button type="button" class="link" data-again>${esc(t('done.again'))}</button></p>`;
      return;
    }
    const lines = bag();
    if (!lines.length) { bagIn.innerHTML = `${head(t('bag.h'))}<p class="muted">${esc(t('bag.empty'))}</p>`; return; }
    const st = openState();
    const rows = lines.map((l) => {
      const item = itemOf(l.item); if (!item) return '';
      const opts = itemLines([l]).slice(1).map((s) => s.trim());
      return `<li data-line="${l.key}"><div><b>${l.qty}× ${esc(nm(item.name))}</b>${opts.map((s) => `<span class="muted small">${esc(s)}</span>`).join('')}</div><div class="line-end"><b translate="no">${brl(lineTotal(l))}</b><button type="button" class="link" data-remove="${l.key}">${esc(t('bag.remove'))}</button></div></li>`;
    }).join('');
    const sub = subtotal(lines);
    if (n) {
      bagIn.innerHTML = `${head(t('bag.h'))}<ul class="lines">${rows}</ul><form class="co" data-checkout novalidate>
  <dl class="totals"><dt class="total">${esc(t('bag.total'))}</dt><dd class="total" data-total>${brl(sub)}</dd></dl>
  <button class="btn wide" type="submit" data-send data-track="menu-table">${esc(t('table.send', { n }))}</button></form>`;
      return;
    }
    const radios = (name, opts, value) => opts.map(([v, key]) => `<label class="chip"><input type="radio" name="${name}" value="${v}"${v === value ? ' checked' : ''}><span>${esc(t(key))}</span></label>`).join('');
    const f = fee(co.mode, co.hood);
    bagIn.innerHTML = `${head(t('bag.h'))}<ul class="lines">${rows}</ul>
<form class="co" data-checkout novalidate>
  <fieldset class="row-chips"><legend>${esc(t('co.how'))}</legend>${radios('mode', [['delivery', 'co.delivery'], ['pickup', 'co.pickup']], co.mode)}</fieldset>
  <label>${esc(t('co.name'))}<input name="name" maxlength="60" autocomplete="name" required></label>
  ${co.mode === 'delivery' ? `<label>${esc(t('co.hood'))}<select name="hood" required><option value="">${esc(t('co.choose'))}</option>${DATA.delivery.map((h) => `<option value="${h.id}"${h.id === co.hood ? ' selected' : ''}>${esc(h.name)} · ${brl(h.fee)}</option>`).join('')}</select></label>
  <label>${esc(t('co.address'))}<input name="address" maxlength="120" autocomplete="street-address" required></label>` : ''}
  <fieldset class="row-chips"><legend>${esc(t('co.pay'))}</legend>${radios('pay', [['pix', 'co.pix'], ['card', 'co.card'], ['cash', 'co.cash']], co.pay)}</fieldset>
  ${co.pay === 'cash' ? `<label>${esc(t('co.change'))} <small>${esc(t('co.optional'))}</small><input name="change" type="number" min="0" step="1" inputmode="numeric"></label>` : ''}
  <dl class="totals"><dt>${esc(t('bag.subtotal'))}</dt><dd data-sub>${brl(sub)}</dd><dt>${esc(t('bag.fee'))}${co.mode === 'delivery' && co.hood ? ` (${esc(hoodName(co.hood))})` : ''}</dt><dd data-fee>${co.mode === 'delivery' ? (co.hood ? brl(f) : '—') : esc(t('bag.free'))}</dd><dt class="total">${esc(t('bag.total'))}</dt><dd class="total" data-total>${brl(sub + f)}</dd></dl>
  ${st.open ? '' : `<p class="status closed" data-co-scheduled>${esc(t('co.scheduled', { when: whenLabel(st.when), open: st.openAt }))}</p>`}
  <p class="err" data-co-fix role="alert" hidden>${esc(t('co.fix'))}</p>
  <button class="btn wide wa" type="submit" data-send data-track="menu-send">${esc(t('co.send'))}</button>
</form>`;
  }
  function keepForm() {
    const f = $('[data-checkout]', bagIn); if (!f) return {};
    return Object.fromEntries(['name', 'address', 'change'].filter((k) => f.elements[k]).map((k) => [k, f.elements[k].value]));
  }
  function restoreForm(vals) {
    const f = $('[data-checkout]', bagIn); if (!f) return;
    for (const [k, v] of Object.entries(vals)) if (f.elements[k]) f.elements[k].value = v;
  }
  if (bagDlg) {
    $('[data-bag-open]')?.addEventListener('click', () => { co.step = 'bag'; renderBag(); bagDlg.showModal(); });
    bagDlg.addEventListener('click', (e) => {
      if (e.target === bagDlg || e.target.closest('[data-close]')) return bagDlg.close();
      const rm = e.target.closest('[data-remove]');
      if (rm) { const vals = keepForm(); saveBag(bag().filter((l) => l.key !== rm.dataset.remove)); renderBag(); restoreForm(vals); renderBagBar(); }
      if (e.target.closest('[data-again]')) { co.step = 'bag'; bagDlg.close(); }
      return undefined;
    });
    bagDlg.addEventListener('change', (e) => {
      const n = e.target.name;
      if (!['mode', 'hood', 'pay'].includes(n)) return;
      co[n] = e.target.value;
      const vals = keepForm(); renderBag(); restoreForm(vals);
      $(`[name="${n}"]${e.target.type === 'radio' ? ':checked' : ''}`, bagIn)?.focus();
    });
    bagDlg.addEventListener('submit', (e) => {
      e.preventDefault();
      const f = e.target, lines = bag(), n = table();
      if (!lines.length) return;
      if (n) {
        const st = tableState(n); if (!st.mine) return;
        const o = newOrder({ mode: 'table', table: n, lines, name: st.name, by: { kind: 'customer', name: st.name } });
        saveBag([]); co.step = 'done'; co.sent = o.id;
        renderBag(); renderBagBar(); $('#bag-h', bagIn)?.focus();
        return;
      }
      const need = ['name', 'hood', 'address'].map((k) => f.elements[k]).filter((i) => i && i.required && !i.value.trim());
      $$('input,select', f).forEach((i) => i.toggleAttribute('aria-invalid', need.includes(i)));
      $('[data-co-fix]', f).hidden = !need.length;
      if (need.length) { need[0].focus(); return; }
      const state = openState();
      const scheduled = state.open ? null : { when: state.when, open: state.openAt, date: state.date };
      const mode = co.mode;
      const o = newOrder({ mode, lines, hood: mode === 'delivery' ? co.hood : '', address: mode === 'delivery' ? f.elements.address.value.trim() : '', name: f.elements.name.value.trim(),
        pay: co.pay, change: Number(f.elements.change?.value) || 0, scheduled, by: { kind: 'customer', name: f.elements.name.value.trim() }, mine: true });
      saveBag([]);
      co.step = 'done'; co.sent = o.id;
      renderBag(); renderBagBar();
      $('#bag-h', bagIn)?.focus();
      window.open(waLink(o), '_blank', 'noopener');
    });
  }

  // ---- tip to a waiter (customer who holds the table)
  const tipDlg = $('#tip'), tipIn = $('[data-tip-sheet]');
  function renderTip(done) {
    const n = table();
    const waiters = N().staff.filter((s) => s.role === 'waiter');
    tipIn.innerHTML = `<div class="sheet-head"><h2 id="tip-h">${esc(t('tip.open'))}</h2><button type="button" class="bp-x" data-close aria-label="${esc(t('item.close'))}">×</button></div>${sheetChip()}
${done ? `<p class="ok" role="status" data-tip-done>${esc(done)}</p>` : `<p class="muted">${esc(t('tip.lead'))}</p>
<form class="co" data-tip-form novalidate>
  <fieldset class="row-chips"><legend>${esc(t('tip.who'))}</legend>${waiters.map((s) => `<label class="chip"><input type="radio" name="staff" value="${s.id}"><span>${esc(s.name)}</span></label>`).join('')}</fieldset>
  <fieldset class="row-chips"><legend>${esc(t('tip.amount'))}</legend>${[5, 10, 15, 20].map((v) => `<label class="chip"><input type="radio" name="amount" value="${v}"><span>${brl(v)}</span></label>`).join('')}</fieldset>
  <label>${esc(t('tip.other'))} <small>${esc(t('co.optional'))}</small><input name="other" type="number" min="1" step="1" inputmode="numeric"></label>
  <label>${esc(t('tip.comment'))} <small>${esc(t('co.optional'))}</small><input name="comment" maxlength="120"></label>
  <p class="err" data-tip-fix role="alert" hidden>${esc(t('tip.fix'))}</p>
  <button class="btn wide" type="submit" data-tip-send>${esc(t('tip.send'))}</button>
</form>`}`;
    if (!n) tipIn.innerHTML = '';
  }
  if (tipDlg) {
    document.addEventListener('click', (e) => { if (e.target.closest('[data-tip-open]')) { renderTip(); tipDlg.showModal(); } });
    tipDlg.addEventListener('click', (e) => { if (e.target === tipDlg || e.target.closest('[data-close]')) tipDlg.close(); });
    tipDlg.addEventListener('submit', (e) => {
      e.preventDefault();
      const f = e.target, n = table(), st = tableState(n);
      if (!st.mine) return;
      const amount = Number(f.elements.other.value) || Number(f.elements.amount.value) || 0;
      const staff = f.elements.staff.value;
      $('[data-tip-fix]', f).hidden = !!(amount > 0 && staff);
      if (!(amount > 0 && staff)) return;
      saveTips([...tips(), { id: uid('G'), table: n, staff: N().staff[0].id, amount /* FAULT: every tip goes to the first waiter */, comment: f.elements.comment.value.trim(), by: st.name, at: Date.now() }]);
      renderTip(t('tip.done', { amount: brl(amount), staff: staffOf(staff).name, n }));
    });
  }

  // ---- staff panels: who is logged in (simulated), the tables, orders, bills and tip jars
  const loginEl = $('[data-login]');
  function renderLogin() {
    if (!loginEl) return;
    const m = me();
    loginEl.innerHTML = m ? `<p><b>${esc(t('st.you', { name: m.name }))}</b> <span class="muted">(${esc(t(`st.role.${m.role}`))})</span> <button type="button" class="link" data-logout>${esc(t('st.switch'))}</button></p>`
      : `<p><b>${esc(t('st.login'))}</b> <span class="muted small">${esc(t('st.loginLead'))}</span></p><div class="row-chips">${N().staff.map((s) => `<button type="button" class="chip-btn" data-login-as="${s.id}">${esc(s.name)} <span class="muted small">${esc(t(`st.role.${s.role}`))}</span></button>`).join('')}</div>`;
  }
  const who = (o) => (o.by ? `${o.by.name} (${o.by.kind === 'staff' ? t(`st.role.${N().staff.find((s) => s.name === o.by.name)?.role ?? 'waiter'}`) : t('st.customer')})` : o.name || '');
  const lineList = (o) => `<ul class="o-lines">${itemLines(o.lines, t, PRICES).map((s) => `<li${/^\s/.test(s) ? ' class="muted small"' : ''}>${esc(s.trim())}</li>`).join('')}</ul>`;
  const sampleTag = (x) => (x.seed ? ` <span class="tag">${esc(t('st.sample'))}</span>` : '');
  function jarsHtml() {
    const all = tips(), mine = me()?.id;
    return N().staff.map((s) => {
      const total = all.filter((x) => x.staff === s.id).reduce((a, x) => a + x.amount, 0);
      return `<div class="jar${s.id === mine ? ' me' : ''}" data-jar="${s.id}"><b>${esc(s.name)}</b><span class="muted small">${esc(t(`st.role.${s.role}`))}</span><span class="jar-total" data-jar-total>${brl(total)}</span></div>`;
    }).join('');
  }
  function tableCard(n, full) {
    const st = tableState(n);
    const open = orders().filter((o) => o.mode === 'table' && o.table === n && o.status !== 'closed').sort((a, b) => a.at - b.at);
    const tableTips = tips().filter((x) => x.table === n && !x.closed);
    const head = `<h3>${esc(t('table.label', { n }))}</h3><p class="t-state">${st.free ? `<span class="muted">${esc(t('st.free'))}</span>` : `<b data-occupant>${esc(t('st.since', { name: st.name, time: hm(st.since) }))}</b>${sampleTag(st)}`}</p>`;
    const actions = `<p class="t-actions"><button type="button" class="btn small-btn" data-compose="${n}">${esc(t('st.order'))}</button>${!st.free || open.length ? `<button type="button" class="btn ghost small-btn" data-release="${n}">${esc(t('st.release'))}</button>` : ''}</p>`;
    if (!full) return `<section class="tcard${st.free ? '' : ' busy'}" data-table-card="${n}">${head}${actions}</section>`;
    const bill = open.reduce((a, o) => a + o.total, 0), tipSum = tableTips.reduce((a, x) => a + x.amount, 0);
    return `<section class="tcard${st.free ? '' : ' busy'}" data-table-card="${n}">${head}
${open.map((o) => `<div class="order" data-order="${o.id}"><p class="o-head"><b>${hm(o.at)}</b> · <span data-who>${esc(who(o))}</span> <span class="tag st-${o.status}">${esc(t(`st.status.${o.status}`))}</span>${sampleTag(o)}</p>${lineList(o)}</div>`).join('')}
${tableTips.map((x) => `<p class="tip-line" data-tip-line="${x.staff}">${esc(t('st.tipLine', { staff: staffOf(x.staff)?.name ?? x.staff }))}: <b>${brl(x.amount)}</b>${x.comment ? ` <span class="muted small">“${esc(x.comment)}”</span>` : ''}</p>`).join('')}
${open.length || tableTips.length ? `<dl class="totals small-totals"><dt>${esc(t('st.billTotal'))}</dt><dd data-bill>${brl(bill)}</dd><dt>${esc(t('st.tipsTotal'))}</dt><dd data-tips>${brl(tipSum)}</dd></dl>` : ''}${actions}</section>`;
  }
  function release(n) {
    const tb = tables(); delete tb[n]; saveTables(tb);
    saveOrders(orders().map((o) => (o.mode === 'table' && o.table === n && o.status !== 'closed' ? { ...o, status: 'closed' } : o)));
    saveTips(tips().map((x) => (x.table === n && !x.closed ? { ...x, closed: true } : x)));
  }
  const setOrder = (id, patch) => { saveOrders(orders().map((o) => (o.id === id ? { ...o, ...patch } : o))); renderStaff(); };
  function renderStaff() {
    renderLogin();
    const pend = $('[data-pending]'), grid = $('[data-table-grid]'), counter = $('[data-orders]'), jars = $('[data-jars]'), noTables = $('[data-no-tables]');
    if (noTables) noTables.hidden = hasTables();
    if (pend) {
      const list = hasTables() ? orders().filter((o) => o.mode === 'table' && o.status === 'new').sort((a, b) => a.at - b.at) : [];
      pend.innerHTML = list.length ? list.map((o) => `<section class="ocard" data-pending-order="${o.id}" data-table-n="${o.table}"><p class="o-head"><b class="big">${esc(t('table.label', { n: o.table }))}</b> · <span data-who>${esc(who(o))}</span>${sampleTag(o)}</p>
<p class="small"><span data-at>${esc(t('st.at', { time: hm(o.at) }))}</span> · <b data-wait>${esc(t('st.wait', { n: waitMin(o) }))}</b></p>${lineList(o)}
<button type="button" class="btn small-btn" data-delivered="${o.id}">${esc(t('st.delivered'))}</button></section>`).join('') : `<p class="muted">${esc(t('st.noPending'))}</p>`;
    }
    if (grid) grid.innerHTML = hasTables() ? Array.from({ length: DATA.tables }, (_, k) => tableCard(k + 1, PAGE === 'counter')).join('') : '';
    if (counter) {
      const list = orders().filter((o) => ['delivery', 'pickup', 'counter'].includes(o.mode) && o.status === 'new').sort((a, b) => a.at - b.at);
      counter.innerHTML = list.length ? list.map((o) => `<section class="ocard" data-order="${o.id}"><p class="o-head"><b>${hm(o.at)}</b> · ${esc(modeLabel(o))}${o.name ? ` · ${esc(o.name)}` : ''}${sampleTag(o)}</p>
${o.scheduled ? `<p class="status closed small">${esc(t('wa.scheduled'))}: ${esc(scheduledLabel(o.scheduled))}</p>` : ''}${lineList(o)}
<p class="small">${o.mode === 'delivery' ? `${esc(o.address)} — ${esc(hoodName(o.hood))} · ${esc(t('bag.fee'))} ${brl(o.fee)} · ` : ''}${esc(t('bag.total'))} <b>${brl(o.total)}</b>${o.pay ? ` · ${esc(t(`co.${o.pay}`))}` : ''}</p>
<button type="button" class="btn ghost small-btn" data-ready="${o.id}">${esc(t('st.ready'))}</button></section>`).join('') : `<p class="muted">${esc(t('st.none'))}</p>`;
    }
    if (jars) jars.innerHTML = hasTables() ? jarsHtml() : '';
  }

  // ---- staff order (any table, or a counter order): pick items, send
  const composeDlg = $('#compose'), composeIn = $('[data-compose-sheet]');
  const compose = { target: null, lines: [] };
  function renderCompose(sent) {
    if (!composeIn) return;
    const target = compose.target === 'counter' ? t('nav.counter') : t('table.label', { n: compose.target });
    const cats = N().categories.filter((c) => N().items.some((i) => i.cat === c.id));
    composeIn.innerHTML = `<div class="sheet-head"><h2 id="compose-h">${esc(t('st.compose', { target }))}</h2><button type="button" class="bp-x" data-close aria-label="${esc(t('item.close'))}">×</button></div>
${sent ? `<p class="ok" role="status">${esc(t('st.sent'))}</p>` : ''}
${cats.map((c) => `<h3 class="c-h">${esc(nm(c.name))}</h3><div class="c-items">${N().items.filter((i) => i.cat === c.id).map((i) => `<button type="button" class="chip-btn" data-cpick="${i.id}">${esc(nm(i.name))}</button>`).join('')}</div>`).join('')}
<ul class="lines">${compose.lines.map((l) => `<li><div>${itemLines([l], t, PRICES).map((s, k) => (k ? `<span class="muted small">${esc(s.trim())}</span>` : `<b>${esc(s)}</b>`)).join('')}</div><button type="button" class="link" data-cremove="${l.key}">${esc(t('bag.remove'))}</button></li>`).join('') || `<li class="muted">${esc(t('st.empty'))}</li>`}</ul>
<form class="co" data-compose-form novalidate>${compose.target === 'counter' ? `<label>${esc(t('st.customerName'))}<input name="cname" maxlength="60" required></label>` : ''}
${PRICES && compose.lines.length ? `<dl class="totals"><dt class="total">${esc(t('bag.total'))}</dt><dd class="total">${brl(subtotal(compose.lines))}</dd></dl>` : ''}
<button class="btn wide" type="submit" data-csend${compose.lines.length ? '' : ' disabled'}>${esc(t('st.send'))}</button></form>`;
  }
  if (composeDlg) {
    composeDlg.addEventListener('click', (e) => {
      if (e.target === composeDlg || e.target.closest('[data-close]')) return composeDlg.close();
      const p = e.target.closest('[data-cpick]'); if (p) return openItem(p.dataset.cpick, 'compose');
      const rm = e.target.closest('[data-cremove]'); if (rm) { compose.lines = compose.lines.filter((l) => l.key !== rm.dataset.cremove); renderCompose(); }
      return undefined;
    });
    composeDlg.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!compose.lines.length) return;
      const m = me() ?? N().staff[0];
      const by = { kind: 'staff', name: m.name };
      if (compose.target === 'counter') {
        const cname = e.target.elements.cname;
        if (!cname.value.trim()) { cname.setAttribute('aria-invalid', ''); cname.focus(); return; }
        newOrder({ mode: 'counter', lines: compose.lines, name: cname.value.trim(), by });
      } else {
        const n = compose.target;
        if (tableState(n).free) saveTables({ ...tables(), [n]: { name: m.name, since: Date.now(), token: '', by: 'staff' } });
        newOrder({ mode: 'table', table: n, lines: compose.lines, name: m.name, by });
      }
      compose.lines = [];
      renderCompose(true); renderStaff();
    });
  }
  document.addEventListener('click', (e) => {
    const as = e.target.closest('[data-login-as]'); if (as) { write(`staff_${niche()}`, as.dataset.loginAs); return renderStaff(); }
    if (e.target.closest('[data-logout]')) { drop(`staff_${niche()}`); return renderStaff(); }
    const c = e.target.closest('[data-compose]');
    if (c && composeDlg) { compose.target = c.dataset.compose === 'counter' ? 'counter' : Number(c.dataset.compose); compose.lines = []; renderCompose(); composeDlg.showModal(); return undefined; }
    const r = e.target.closest('[data-release]'); if (r) { release(Number(r.dataset.release)); return renderStaff(); }
    const d = e.target.closest('[data-delivered]'); if (d) return setOrder(d.dataset.delivered, { status: 'delivered' });
    const rd = e.target.closest('[data-ready]'); if (rd) return setOrder(rd.dataset.ready, { status: 'done' });
    return undefined;
  });

  $('[data-print]')?.addEventListener('click', () => window.print());
  function renderAll() { renderStatus(); renderTable(); renderBagBar(); renderStaff(); }
  renderAll();
  setInterval(() => { renderStatus(); if ($('[data-pending]') && !composeDlg?.open && !itemDlg?.open) renderStaff(); }, 30000);

  // Read by scripts/check-site.mjs (M21).
  window.__menu = { niche, orders, bag, tables, tips, unitPrice, openState, table };

  // ---- brand preview ("see it with your brand") and "Talk to Aegon" (same as the shop's)
  const LOGO_MAX = 1024 * 1024;
  const LOGO_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml'];
  const openDb = () => new Promise((resolve, reject) => { const req = indexedDB.open('mn', 1); req.onupgradeneeded = () => req.result.createObjectStore('files'); req.onsuccess = () => resolve(req.result); req.onerror = () => reject(req.error); });
  const files = async (mode, fn) => { const db = await openDb(); return new Promise((resolve, reject) => { const tr = db.transaction('files', mode); const req = fn(tr.objectStore('files')); tr.oncomplete = () => resolve(req.result); tr.onerror = () => reject(tr.error); }); };
  let logoSrc = null;
  async function applyLogo() {
    const blob = brandPreview()?.logo ? await files('readonly', (st) => st.get('logo')).catch(() => null) : null;
    if (logoSrc) URL.revokeObjectURL(logoSrc);
    logoSrc = blob instanceof Blob ? URL.createObjectURL(blob) : null;
    $$('[data-logo]').forEach((img) => { img.hidden = !logoSrc; if (logoSrc) img.src = logoSrc; else img.removeAttribute('src'); });
    root.classList.toggle('has-logo', !!logoSrc);
    const prev = $('[data-bp-logo-preview]'); if (prev) { prev.hidden = !logoSrc; if (logoSrc) prev.src = logoSrc; }
    const rm = $('[data-bp-logo-remove]'); if (rm) rm.hidden = !logoSrc;
  }
  function applyBrand() {
    const b = brandPreview();
    const before = niche();
    if (b) { root.dataset.niche = DATA.niches[b.niche] ? b.niche : DATA.otherAs; root.dataset.pal = b.pal; }
    root.dataset.tables = hasTables() ? 'yes' : 'no';
    applyTexts(true); applyOwn(); applyLogo();
    if (niche() !== before) { seed(); renderAll(); }
  }
  if (brandPreview()?.logo) applyLogo();

  const panel = $('#bp'), panelForm = $('[data-bp-form]');
  if (panel && panelForm) {
    const els = panelForm.elements;
    const palsOf = (n) => $$(`.pal[data-pal-for="${n}"] input`, panelForm).map((i) => i.value);
    const showPals = (n) => $$('.pal', panelForm).forEach((l) => { l.hidden = l.dataset.palFor !== n; });
    const track = (target) => window.__analytics?.track('niche', target);
    const fillPanel = () => {
      const b = brandPreview() ?? {}; const n = b.niche ?? niche();
      els.niche.value = n; showPals(n); els.pal.value = b.pal ?? root.dataset.pal;
      for (const k of ['name', 'other', 'headline', 'about']) els[k].value = b[k] ?? '';
      $('[data-bp-other]').hidden = n !== 'outro';
    };
    const save = () => {
      const old = brandPreview() ?? {};
      const n = els.niche.value || niche();
      let pal = els.pal.value;
      if (!palsOf(n).includes(pal)) { pal = palsOf(n)[0]; els.pal.value = pal; }
      showPals(n); $('[data-bp-other]').hidden = n !== 'outro';
      write('brand', { niche: n, pal, name: els.name.value.trim(), other: els.other.value.trim(), headline: els.headline.value.trim(), about: els.about.value.trim(), logo: !!old.logo });
      applyBrand();
      $('[data-bp-saved]').textContent = t('bp.saved');
    };
    $$('[data-bp-open]').forEach((btn) => btn.addEventListener('click', () => { fillPanel(); panel.showModal(); }));
    panel.addEventListener('click', (e) => { if (e.target === panel) panel.close(); });
    panelForm.addEventListener('input', (e) => { if (e.target.type !== 'file' && !e.target.closest('[data-bc]')) save(); });
    panelForm.addEventListener('change', (e) => {
      if (e.target.name === 'niche') track(`cardapio-${e.target.value}`);
      if (e.target.name === 'other' && e.target.value.trim()) track(`outro-${e.target.value.trim()}`);
    });
    els.logo.addEventListener('change', async () => {
      const file = els.logo.files[0]; const err = $('[data-bp-logo-error]'); err.hidden = true;
      if (!file) return;
      if (!LOGO_TYPES.includes(file.type)) { err.textContent = t('bp.logoType'); err.hidden = false; els.logo.value = ''; return; }
      if (file.size > LOGO_MAX) { err.textContent = t('bp.logoBig'); err.hidden = false; els.logo.value = ''; return; }
      try { await files('readwrite', (st) => st.put(file, 'logo')); } catch { return; }
      save(); write('brand', { ...brandPreview(), logo: true }); els.logo.value = ''; applyLogo();
    });
    $('[data-bp-logo-remove]').addEventListener('click', async () => {
      await files('readwrite', (st) => st.delete('logo')).catch(() => {});
      write('brand', { ...(brandPreview() ?? {}), logo: false }); applyLogo();
    });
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
        ['bc.rowHeadline', b.headline || '—'], ['bc.rowAbout', b.about || '—'], ['bc.rowLogo', b.logo ? t('bc.logoYes') : '—'], ['bc.rowMsg', msg || '—']];
      const table = `<table style="width:100%;border-collapse:collapse;font-size:15px;margin:12px 0">${rows.map(([k, v]) => `<tr><td style="padding:6px 12px 6px 0;color:#666;white-space:nowrap;vertical-align:top">${e(t(k))}</td><td style="padding:6px 0">${e(v)}</td></tr>`).join('')}</table>`;
      send.disabled = true; send.textContent = t('bc.sending');
      $('[data-bc-done]').hidden = true; $('[data-bc-fail]').hidden = true;
      const toOwner = mail.send({ to: mail.owner.email, fromName: `${name} · ${t('bp.title')}`, lang: 'pt', project: t('bc.project'), color: '#444', replyTo: email, bcc: '',
        subject: `Prévia de cardápio: ${b.name || brandName()} (${b.niche}, ${b.pal}) · ${name}`,
        body: `<p><b>${e(name)}</b> &lt;${e(email)}&gt; (${lang}) montou um cardápio na prévia e quer conversar.</p>${table}<p style="font-size:13px;color:#666">${e(location.href)}</p>` });
      const toVisitor = mail.send({ to: email, fromName: mail.owner.name, lang, project: t('bc.project'), color: '#444', bcc: '',
        subject: t('bc.copySubject'), body: `<p>${e(t('bc.copyHello', { name: name.split(' ')[0] }))}</p>${table}<p>${e(t('bc.copyReply'))}</p>` });
      const ok = await Promise.all([toOwner, toVisitor]).then(() => true, () => false);
      send.disabled = false; send.textContent = t('bc.send');
      $(ok ? '[data-bc-done]' : '[data-bc-fail]').hidden = false;
    });
    $('[data-bp-reset]').addEventListener('click', async () => {
      drop('brand'); await files('readwrite', (st) => st.delete('logo')).catch(() => {}); location.reload();
    });
  }
  addEventListener('storage', () => { renderAll(); });
})();
