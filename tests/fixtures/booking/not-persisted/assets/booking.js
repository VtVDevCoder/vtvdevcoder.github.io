/* Booking demo: one engine for every niche (barber shop, beauty salon, nail studio,
   pet grooming). No server: bookings, blocks and the visitor's brand preview live on
   this device (STORE). Nothing is sent anywhere except the WhatsApp text the visitor
   chooses to send, an optional confirmation e-mail and the "Talk to Aegon" form
   (/assets/portfolio-email.js).

   Slot rules (measured by M20 in scripts/check-site.mjs):
   - a service is offered only where its whole duration fits before closing, outside
     the professional's lunch and outside every booking or block of that professional;
   - never in the past nor less than LEAD_MIN minutes ahead;
   - only on days the business opens and the professional works. */
(() => {
  const STORE = { m: {}, getItem(k) { return this.m[k] ?? null; }, setItem(k, v) { this.m[k] = String(v); }, removeItem(k) { delete this.m[k]; } }; // FAULT: forgets on reload // bookings, blocks and the brand preview survive closing the tab
  const LEAD_MIN = 60; // earliest booking: one hour from now
  const STEP = 30; // a slot starts every 30 minutes
  const DAYS_AHEAD = 14;

  const BASE = new URL('..', document.currentScript.src).pathname;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const brl = (n) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const read = (key, fallback) => { try { return JSON.parse(STORE.getItem(`bk_${key}`)) ?? fallback; } catch { return fallback; } };
  const write = (key, value) => { try { STORE.setItem(`bk_${key}`, JSON.stringify(value)); } catch { /* storage full or blocked */ } };
  const drop = (key) => { try { STORE.removeItem(`bk_${key}`); } catch { /* blocked */ } };

  const root = document.documentElement;
  const DATA = JSON.parse($('#niches').textContent);
  const I18N = (() => { try { return JSON.parse($('#i18n').textContent); } catch { return { t: {}, brands: {} }; } })();
  const LANGS = ['pt', 'en', 'es'];
  const HTML_LANG = { pt: 'pt-BR', en: 'en', es: 'es' };
  const lang = LANGS.includes(root.dataset.lang) ? root.dataset.lang : 'pt';
  const L = LANGS.indexOf(lang);

  // ---- brand preview and texts
  const brandPreview = () => read('brand', null);
  const niche = () => (DATA.niches[root.dataset.niche] ? root.dataset.niche : DATA.order[0]);
  const N = () => DATA.niches[niche()];
  const brandName = () => brandPreview()?.name?.trim() || I18N.brands[niche()];
  const unknown = new Set();
  const fmt = (s, vars = {}) => s.replace(/\{(\w+)\}/g, (m, k) => (k === 'brand' ? brandName() : vars[k] ?? m));
  const t = (key, vars) => { const v = I18N.t[key]; if (!v) unknown.add(key); return v ? fmt(v[L] ?? v[0], vars) : key; };
  const tPt = (key, vars) => { const v = I18N.t[key]; return v ? fmt(v[0], vars) : key; }; // the business reads Portuguese
  const nt = (key) => t(`${niche()}:${key}`);
  const svcName = (s, tr = t) => tr(`s:${niche()}:${s.id}`);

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
    document.title = I18N.title ? `${t(I18N.title)} | ${brandName()}` : `${brandName()} · ${nt('tagline')}`;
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

  // ---- dates (local time; a date is 'YYYY-MM-DD', a time is minutes after midnight)
  const pad = (n) => String(n).padStart(2, '0');
  const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const parse = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return iso(d); };
  const today = () => iso(new Date());
  const toMin = (hm) => { const [h, m] = hm.split(':').map(Number); return h * 60 + m; };
  const hm = (min) => `${pad(Math.floor(min / 60))}:${pad(min % 60)}`;
  const weekday = (s) => parse(s).getDay();
  const dayLabel = (s) => {
    const d = parse(s);
    const rel = s === today() ? t('day.today') : s === addDays(today(), 1) ? t('day.tomorrow') : t(`week.${d.getDay()}`);
    return `${rel} ${pad(d.getDate())}/${pad(d.getMonth() + 1)}`;
  };
  const overlaps = (a, aDur, b, bDur) => a < b + bDur && b < a + aDur;

  // ---- agenda data
  const bookings = () => read(`bookings_${niche()}`, []);
  const saveBookings = (list) => write(`bookings_${niche()}`, list);
  const blocks = () => read(`blocks_${niche()}`, []);
  const saveBlocks = (list) => write(`blocks_${niche()}`, list);
  const proOf = (id) => N().pros.find((p) => p.id === id);
  const serviceOf = (id) => N().services.find((s) => s.id === id);
  const works = (pro, date) => N().hours.days.includes(weekday(date)) && !pro.off.includes(weekday(date));
  const busy = (pro, date) => [
    ...bookings().filter((b) => b.pro === pro.id && b.date === date && b.status !== 'cancelled'),
    ...blocks().filter((b) => b.pro === pro.id && b.date === date),
  ];

  function slots(serviceId, proId, date, nowMs = Date.now()) {
    const s = serviceOf(serviceId); if (!s) return [];
    const dur = s.min, open = toMin(N().hours.open), close = toMin(N().hours.close);
    const now = nowMs / 60000, dayStart = parse(date).getTime() / 60000;
    const found = new Map();
    for (const pro of proId === 'any' ? N().pros : [proOf(proId)].filter(Boolean)) {
      if (!works(pro, date)) continue;
      const lunch = pro.lunch.map(toMin);
      for (let start = open; start < close; start += STEP) {
        if (start + dur > close) continue;
        if (overlaps(start, dur, lunch[0], lunch[1] - lunch[0])) continue;
        if (dayStart + start < now + LEAD_MIN) continue;
        const taken = busy(pro, date).some((b) => overlaps(start, dur, b.start, b.dur));
        if (taken) continue;
        if (!found.has(start)) found.set(start, pro.id);
      }
    }
    return [...found.entries()].sort((a, b) => a[0] - b[0]).map(([start, pro]) => ({ start, time: hm(start), pro }));
  }

  // Sample bookings so the agenda is never empty: the next 7 days, made up the same
  // way on every device (a hash of day, professional and time), added once per day.
  const NAMES = ['Ana', 'Bruno', 'Carla', 'Davi', 'Elisa', 'Fábio', 'Gabi', 'Heitor', 'Iara', 'João', 'Lara', 'Mateus', 'Nina', 'Otávio', 'Paula', 'Rui'];
  const hash = (s) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
  function seed() {
    const done = new Set(read(`seeded_${niche()}`, []));
    const list = bookings();
    let added = false;
    for (let i = 0; i < 7; i += 1) {
      const date = addDays(today(), i);
      if (done.has(date)) continue;
      for (const pro of N().pros) {
        if (!works(pro, date)) continue;
        const lunch = pro.lunch.map(toMin), close = toMin(N().hours.close);
        for (let start = toMin(N().hours.open); start < close; start += STEP) {
          const h = hash(`${niche()}${date}${pro.id}${start}`);
          if (h % 5 > 1) continue; // about 2 in 5 starts get a booking
          const s = N().services[(h >>> 8) % N().services.length];
          if (start + s.min > close || overlaps(start, s.min, lunch[0], lunch[1] - lunch[0])) continue;
          if (list.some((b) => b.pro === pro.id && b.date === date && overlaps(start, s.min, b.start, b.dur))) continue;
          list.push({ id: `S${h.toString(36)}`, service: s.id, pro: pro.id, date, start, dur: s.min, price: s.price, name: NAMES[(h >>> 16) % NAMES.length], phone: `(48) 9${String(h % 100000000).padStart(8, '0').replace(/(\d{4})(\d{4})/, '$1-$2')}`, status: 'booked', seed: true });
        }
      }
      done.add(date); added = true;
    }
    if (added) { saveBookings(list); write(`seeded_${niche()}`, [...done]); }
  }
  seed();

  // Read by scripts/check-site.mjs (M20).
  window.__booking = { slots, bookings, blocks, niche, seedNames: NAMES, lead: LEAD_MIN };

  let toastTimer;
  const toast = (text) => { const el = $('.toast'); if (!el) return; el.textContent = text; el.classList.add('on'); clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('on'), 2600); };

  // ---- confirmation: the same lines in the WhatsApp text, the .ics file and the e-mail
  function confirmationLines(b, t) {
    const s = serviceOf(b.service), pro = proOf(b.pro);
    const when = `${dayLabel(b.date)}, ${hm(b.start)}`;
    return [`${t('row.service')}: ${svcName(s, t)} (${s.min} min)`, `${t('row.pro')}: ${pro.name}`, `${t('row.when')}: ${when}`, `${t('row.price')}: ${brl(b.price)}`, `${t('row.place')}: ${brandName()}`];
  }
  const waLink = (b) => `https://wa.me/?text=${encodeURIComponent([tPt('wa.text'), '', ...confirmationLines(b, tPt), '', `${tPt('you.name')}: ${b.name}`, `${tPt('you.phone')}: ${b.phone}`, ...(b.note ? [`${tPt('you.note')}: ${b.note}`] : [])].join('\n'))}`;
  function icsFile(b) {
    const s = serviceOf(b.service);
    const stamp = (date, min) => `${date.replaceAll('-', '')}T${pad(Math.floor(min / 60))}${pad(min % 60)}00`;
    const icsEsc = (v) => String(v).replace(/[\\;,]/g, (c) => `\\${c}`).replace(/\n/g, '\\n');
    const now = new Date();
    return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Aegon Strahlend//Booking demo//EN', 'BEGIN:VEVENT',
      `UID:${b.id}@vtvdevcoder.github.io`, `DTSTAMP:${now.getUTCFullYear()}${pad(now.getUTCMonth() + 1)}${pad(now.getUTCDate())}T${pad(now.getUTCHours())}${pad(now.getUTCMinutes())}00Z`,
      `DTSTART:${stamp(b.date, b.start)}`, `DTEND:${stamp(b.date, b.start + b.dur)}`,
      `SUMMARY:${icsEsc(`${svcName(s)} · ${brandName()}`)}`, `DESCRIPTION:${icsEsc(confirmationLines(b, t).join('\n'))}`, `LOCATION:${icsEsc(nt('about'))}`,
      'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
  }
  function sendEmail(b) {
    const mail = window.portfolioEmail;
    if (!mail || !b.email) return Promise.resolve(false);
    const s = serviceOf(b.service), e = mail.esc;
    return mail.send({
      to: b.email, fromName: brandName(), lang, project: t('mail.project'), color: '#444',
      subject: t('mail.subject', { service: svcName(s), day: dayLabel(b.date), time: hm(b.start) }),
      body: `<p>${e(t('mail.hello', { name: b.name.split(' ')[0] }))}</p><p style="font-size:15px;line-height:1.7">${confirmationLines(b, t).map(e).join('<br>')}</p>`,
    }).then(() => true, () => false);
  }

  // ---- customer flow: service → professional (skipped when there is only one) → day → time → details → done
  const flowEl = $('[data-flow]');
  const state = { step: 'service' };
  const steps = () => (N().pros.length > 1 ? ['service', 'pro', 'day', 'time', 'you'] : ['service', 'day', 'time', 'you']);
  // A new step replaces the list in place; when the visitor had scrolled down a long
  // list, bring the step's top back into view so its choices are on screen at once.
  function go(step) {
    state.step = step; renderFlow();
    const r = flowEl.getBoundingClientRect();
    if (r.top < 0 || r.top > innerHeight * 0.5) flowEl.scrollIntoView({ block: 'start', behavior: 'instant' });
    flowEl.querySelector('h3')?.focus({ preventScroll: true });
  }
  function back() { const list = steps(); const i = list.indexOf(state.step); if (i > 0) go(list[i - 1]); }
  // Service photos are the page's own (fixtures reuse /booking/'s files).
  const PHOTOS = '/booking/assets/photos/';
  const opt = (attrs, main, sub = '', extra = '', media = '') => `<button type="button" class="opt" ${attrs}>${media}<b>${main}</b>${sub ? `<span>${sub}</span>` : ''}${extra}</button>`;

  function renderFlow() {
    if (!flowEl) return;
    const list = steps(), i = list.indexOf(state.step);
    const head = state.step === 'done' ? '' : `<div class="flow-head"><p class="muted small">${esc(t('flow.progress', { n: i + 1, total: list.length }))}</p><div class="bar-track"><i style="width:${((i + 1) / list.length) * 100}%"></i></div>${i > 0 ? `<button type="button" class="link" data-back>${esc(t('flow.back'))}</button>` : ''}</div>${i > 0 && state.service ? (() => { const s = serviceOf(state.service); return `<p class="picked" data-picked="${s.id}"><span class="muted">${esc(t('flow.picked'))}</span> <b>${esc(svcName(s))}</b> · ${esc(t('svc.min', { n: s.min }))} · ${brl(s.price)}</p>`; })() : ''}`;
    let body = '';
    if (state.step === 'service') {
      body = `<h3 tabindex="-1">${esc(t('step.service'))}</h3><div class="opts svc-opts">${N().services.map((s) => opt(`data-service="${s.id}"`, esc(svcName(s)), esc(t(`sd:${niche()}:${s.id}`)), `<span class="meta">${esc(t('svc.min', { n: s.min }))} · <b translate="no">${brl(s.price)}</b></span>`, `<img class="svc-ph" src="${PHOTOS}${s.photo ?? `${N().photo.file}-sm`}.webp" alt="" width="64" height="64" loading="lazy" decoding="async">`)).join('')}</div>`;
    } else if (state.step === 'pro') {
      body = `<h3 tabindex="-1">${esc(t('step.pro'))}</h3><div class="opts">${opt('data-pro="any"', esc(t('pro.any')), esc(t('pro.anyHint')))}${N().pros.map((p) => opt(`data-pro="${p.id}"`, esc(p.name), esc(nt('pro')), `<i class="avatar" aria-hidden="true">${esc(p.name[0])}</i>`)).join('')}</div>`;
    } else if (state.step === 'day') {
      const days = Array.from({ length: DAYS_AHEAD }, (_, k) => addDays(today(), k));
      body = `<h3 tabindex="-1">${esc(t('step.day'))}</h3><div class="days">${days.map((d) => {
        const open = N().pros.some((p) => works(p, d));
        const free = open && slots(state.service, state.pro, d).length > 0;
        return `<button type="button" class="day" data-day="${d}"${free ? '' : ' disabled'}><b>${esc(dayLabel(d))}</b>${free ? '' : `<span>${esc(t(open ? 'day.full' : 'day.closed'))}</span>`}</button>`;
      }).join('')}</div>`;
    } else if (state.step === 'time') {
      const free = slots(state.service, state.pro, state.date);
      body = `<h3 tabindex="-1">${esc(t('step.time'))} · ${esc(dayLabel(state.date))}</h3>${free.length ? `<div class="times">${free.map((f) => `<button type="button" class="time" data-time="${f.start}" data-time-pro="${f.pro}"><b>${f.time}</b>${state.pro === 'any' ? `<span>${esc(t('time.with', { pro: proOf(f.pro).name }))}</span>` : ''}</button>`).join('')}</div>` : `<p class="muted">${esc(t('time.none'))}</p>`}`;
    } else if (state.step === 'you') {
      const s = serviceOf(state.service);
      body = `<h3 tabindex="-1">${esc(t('step.you'))}</h3><p class="summary-line">${esc(t('you.summary', { service: svcName(s), pro: proOf(state.chosenPro).name, day: dayLabel(state.date), time: hm(state.start), price: brl(s.price) }))}</p>
<form class="you" data-you novalidate>
  <label>${esc(t('you.name'))}<input name="name" required maxlength="60" autocomplete="name"></label>
  <label>${esc(t('you.phone'))}<input name="phone" type="tel" required autocomplete="tel" placeholder="(48) 99999-9999" pattern="[0-9 ()+-]{10,}"></label>
  <label>${esc(t('you.email'))} <small>${esc(t('you.emailHint'))}</small><input name="email" type="email" autocomplete="email"></label>
  <label>${esc(t('you.note'))} <small>${esc(t('you.optional'))}</small><textarea name="note" rows="2" maxlength="200"></textarea></label>
  <p class="err" data-you-fix role="alert" hidden>${esc(t('you.fix'))}</p>
  <button class="btn wide" type="submit">${esc(t('you.confirm'))}</button>
</form>`;
    } else if (state.step === 'done') {
      const b = bookings().find((x) => x.id === state.booked);
      body = `<h3 tabindex="-1">${esc(t('step.done'))}</h3><p>${esc(t('done.lead'))}</p><ul class="conf" data-confirmation>${confirmationLines(b, t).map((l) => `<li>${esc(l)}</li>`).join('')}</ul>
<p class="done-actions"><a class="btn wa" href="${esc(waLink(b))}" target="_blank" rel="noopener" data-wa>${esc(t('done.wa'))}</a><a class="btn ghost" download="${esc(`${b.date}-${hm(b.start).replace(':', 'h')}.ics`)}" href="data:text/calendar;charset=utf-8,${encodeURIComponent(icsFile(b))}" data-ics>${esc(t('done.ics'))}</a></p>
<p class="email-status" data-email-status role="status" ${b.email ? '' : 'hidden'}>${b.email ? esc(t('done.sending')) : ''}</p>
<button type="button" class="link" data-again>${esc(t('done.again'))}</button>`;
    }
    flowEl.innerHTML = head + body;
    flowEl.dataset.step = state.step;
  }
  if (flowEl) {
    renderFlow();
    flowEl.addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.hasAttribute('data-back')) return back();
      if (b.dataset.service) { state.service = b.dataset.service; state.pro = N().pros.length > 1 ? null : N().pros[0].id; return go(N().pros.length > 1 ? 'pro' : 'day'); }
      if (b.dataset.pro) { state.pro = b.dataset.pro; return go('day'); }
      if (b.dataset.day) { state.date = b.dataset.day; return go('time'); }
      if (b.dataset.time) { state.start = Number(b.dataset.time); state.chosenPro = b.dataset.timePro; return go('you'); }
      if (b.hasAttribute('data-again')) { Object.assign(state, { service: null, pro: null, date: null }); return go('service'); }
      return undefined;
    });
    flowEl.addEventListener('submit', async (e) => {
      e.preventDefault();
      const f = e.target;
      const bad = ['name', 'phone'].map((k) => f.elements[k]).filter((i) => !i.value.trim() || !i.checkValidity());
      if (f.elements.email.value && !f.elements.email.checkValidity()) bad.push(f.elements.email);
      $$('input', f).forEach((i) => i.toggleAttribute('aria-invalid', bad.includes(i)));
      $('[data-you-fix]', f).hidden = !bad.length;
      if (bad.length) { bad[0].focus(); return; }
      // the slot may have been taken meanwhile (another tab, the owner's view)
      if (!slots(state.service, state.chosenPro, state.date).some((x) => x.start === state.start)) { go('time'); return; }
      const s = serviceOf(state.service);
      const b = { id: `B${Date.now().toString(36).toUpperCase()}`, service: s.id, pro: state.chosenPro, date: state.date, start: state.start, dur: s.min, price: s.price,
        name: f.elements.name.value.trim(), phone: f.elements.phone.value.trim(), email: f.elements.email.value.trim(), note: f.elements.note.value.trim(), status: 'booked', mine: true };
      saveBookings([...bookings(), b]);
      state.booked = b.id;
      go('done');
      renderMine();
      if (b.email) {
        const ok = await sendEmail(b);
        const st = $('[data-email-status]'); if (st) st.textContent = t(ok ? 'done.emailSent' : 'done.emailFail', { email: b.email });
      }
    });
  }

  // ---- my bookings (this device)
  const mineEl = $('[data-mine]');
  function renderMine() {
    if (!mineEl) return;
    const list = bookings().filter((b) => b.mine).sort((a, b) => (a.date + hm(a.start)).localeCompare(b.date + hm(b.start)));
    $('[data-mine-empty]').hidden = list.length > 0;
    mineEl.innerHTML = list.map((b) => `<div class="mine-row" data-mine-row="${b.id}" data-i18n-live><p><b>${esc(svcName(serviceOf(b.service)))}</b> · ${esc(proOf(b.pro)?.name)} · ${esc(dayLabel(b.date))} ${hm(b.start)}${b.status === 'cancelled' ? ` · <span class="muted">${esc(t('mine.cancelled'))}</span>` : ''}</p>${b.status === 'booked' ? `<button type="button" class="link" data-cancel="${b.id}">${esc(t('mine.cancel'))}</button>` : ''}</div>`).join('');
  }
  if (mineEl) {
    renderMine();
    mineEl.addEventListener('click', (e) => {
      const id = e.target.closest('[data-cancel]')?.dataset.cancel; if (!id) return;
      saveBookings(bookings().map((b) => (b.id === id ? { ...b, status: 'cancelled' } : b)));
      renderMine(); if (state.step === 'time' || state.step === 'day') renderFlow();
    });
  }

  // ---- owner's view: the day per professional, the week, details, no-show, blocks
  const admView = $('[data-adm-view]');
  const adm = { tab: 'today', day: today() };
  function dayColumn(pro, date) {
    if (!works(pro, date)) return `<p class="muted">${esc(t('adm.off'))}</p>`;
    const lunch = pro.lunch.map(toMin);
    const items = [
      ...bookings().filter((b) => b.pro === pro.id && b.date === date && b.status !== 'cancelled').map((b) => ({ start: b.start, dur: b.dur, html: `<button type="button" class="slot st-${b.status}" data-open="${b.id}"><b>${hm(b.start)}</b> ${esc(svcName(serviceOf(b.service)))} · ${esc(b.name)}${b.status !== 'booked' ? ` <span class="tag">${esc(t(`adm.status.${b.status}`))}</span>` : ''}</button>` })),
      ...blocks().filter((b) => b.pro === pro.id && b.date === date).map((b) => ({ start: b.start, dur: b.dur, html: `<div class="slot blocked" data-block-row="${b.id}"><b>${hm(b.start)}</b> ${esc(t('adm.blocked'))} (${b.dur} min) <button type="button" class="link" data-unblock="${b.id}">${esc(t('adm.unblock'))}</button></div>` })),
      { start: lunch[0], dur: lunch[1] - lunch[0], html: `<div class="slot lunch"><b>${hm(lunch[0])}</b> ${esc(t('adm.lunch'))}</div>` },
    ].sort((a, b) => a.start - b.start);
    return items.map((i) => i.html).join('');
  }
  function renderAdmin() {
    if (!admView) return;
    $$('[data-tab]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === adm.tab)));
    if (adm.tab === 'today') {
      const date = adm.day;
      const open = N().pros.some((p) => works(p, date));
      admView.innerHTML = `<h2>${esc(dayLabel(date))}</h2>${open ? `<div class="cols" data-i18n-live>${N().pros.map((p) => `<section class="col" data-col="${p.id}"><h3>${esc(p.name)}</h3>${dayColumn(p, date)}</section>`).join('')}</div>` : `<p class="muted">${esc(t('adm.closed'))}</p>`}`;
    } else {
      const days = Array.from({ length: 7 }, (_, k) => addDays(today(), k));
      admView.innerHTML = `<div class="week" data-i18n-live><table><thead><tr><th></th>${N().pros.map((p) => `<th scope="col">${esc(p.name)}</th>`).join('')}</tr></thead><tbody>${days.map((d) => `<tr><th scope="row"><button type="button" class="link" data-goday="${d}">${esc(dayLabel(d))}</button></th>${N().pros.map((p) => {
        if (!works(p, d)) return `<td class="muted">${esc(t('adm.off'))}</td>`;
        const n = bookings().filter((b) => b.pro === p.id && b.date === d && b.status !== 'cancelled').length;
        return `<td><button type="button" class="link" data-goday="${d}">${esc(t('adm.count', { n }))}</button></td>`;
      }).join('')}</tr>`).join('')}</tbody></table></div>`;
    }
  }
  const detail = $('[data-detail]');
  function openDetail(id) {
    const b = bookings().find((x) => x.id === id); if (!b || !detail) return;
    detail.dataset.id = id;
    $('[data-detail-title]').textContent = `${hm(b.start)} · ${svcName(serviceOf(b.service))}`;
    $('[data-detail-body]').innerHTML = [[t('row.pro'), proOf(b.pro).name], [t('row.when'), `${dayLabel(b.date)}, ${hm(b.start)}–${hm(b.start + b.dur)}`], [t('you.name'), b.name], [t('adm.phone'), b.phone], ...(b.note ? [[t('adm.note'), b.note]] : []), [t('row.price'), brl(b.price)], ['Status', t(`adm.status.${b.status}`)]]
      .map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('');
    detail.showModal();
  }
  if (admView) {
    renderAdmin();
    $$('[data-tab]').forEach((b) => b.addEventListener('click', () => { adm.tab = b.dataset.tab; if (adm.tab === 'today') adm.day = today(); renderAdmin(); }));
    admView.addEventListener('click', (e) => {
      const open = e.target.closest('[data-open]'); if (open) return openDetail(open.dataset.open);
      const go = e.target.closest('[data-goday]'); if (go) { adm.tab = 'today'; adm.day = go.dataset.goday; return renderAdmin(); }
      const un = e.target.closest('[data-unblock]'); if (un) { saveBlocks(blocks().filter((b) => b.id !== un.dataset.unblock)); return renderAdmin(); }
      return undefined;
    });
    detail?.addEventListener('click', (e) => {
      const set = e.target.closest('[data-set]')?.dataset.set;
      if (set) { saveBookings(bookings().map((b) => (b.id === detail.dataset.id ? { ...b, status: set } : b))); detail.close(); renderAdmin(); }
      if (e.target.closest('[data-detail-close]') || e.target === detail) detail.close();
    });
    const form = $('[data-block]');
    const fillBlockForm = () => {
      form.elements.pro.innerHTML = N().pros.map((p) => `<option value="${p.id}">${esc(p.name)}</option>`).join('');
      form.elements.day.innerHTML = Array.from({ length: DAYS_AHEAD }, (_, k) => addDays(today(), k)).map((d) => `<option value="${d}">${esc(dayLabel(d))}</option>`).join('');
      const open = toMin(N().hours.open), close = toMin(N().hours.close);
      form.elements.time.innerHTML = Array.from({ length: (close - open) / STEP }, (_, k) => open + k * STEP).map((m) => `<option value="${m}">${hm(m)}</option>`).join('');
    };
    fillBlockForm();
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const b = { id: `K${Date.now().toString(36)}`, pro: form.elements.pro.value, date: form.elements.day.value, start: Number(form.elements.time.value), dur: Number(form.elements.min.value) };
      saveBlocks([...blocks(), b]);
      $('[data-block-done]').hidden = false;
      adm.tab = 'today'; adm.day = b.date; renderAdmin();
    });
  }

  // ---- brand preview ("see it with your brand") and "Talk to Aegon" (same as the shop's)
  const LOGO_MAX = 1024 * 1024;
  const LOGO_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml'];
  const openDb = () => new Promise((resolve, reject) => { const req = indexedDB.open('bk', 1); req.onupgradeneeded = () => req.result.createObjectStore('files'); req.onsuccess = () => resolve(req.result); req.onerror = () => reject(req.error); });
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
    applyTexts(true); applyOwn(); applyLogo();
    if (niche() !== before) { seed(); Object.assign(state, { step: 'service', service: null, pro: null, date: null }); renderFlow(); renderMine(); renderAdmin(); }
  }
  if (brandPreview()?.logo) applyLogo();

  const panel = $('#bp'), panelForm = $('[data-bp-form]');
  if (panel && panelForm) {
    const els = panelForm.elements;
    const palsOf = (n) => $$(`.pal[data-pal-for="${n}"] input`, panelForm).map((i) => i.value);
    const showPals = (n) => $$('.pal', panelForm).forEach((l) => { l.hidden = l.dataset.palFor !== n; });
    const track = (target) => window.__analytics?.track('niche', target);
    const fill = () => {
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
    $$('[data-bp-open]').forEach((btn) => btn.addEventListener('click', () => { fill(); panel.showModal(); }));
    panel.addEventListener('click', (e) => { if (e.target === panel) panel.close(); });
    panelForm.addEventListener('input', (e) => { if (e.target.type !== 'file' && !e.target.closest('[data-bc]')) save(); });
    panelForm.addEventListener('change', (e) => {
      if (e.target.name === 'niche') track(`agenda-${e.target.value}`);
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
        subject: `Prévia de agenda: ${b.name || brandName()} (${b.niche}, ${b.pal}) · ${name}`,
        body: `<p><b>${e(name)}</b> &lt;${e(email)}&gt; (${lang}) montou uma agenda na prévia e quer conversar.</p>${table}<p style="font-size:13px;color:#666">${e(location.href)}</p>` });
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
  addEventListener('storage', () => { renderMine(); renderAdmin(); });
})();
