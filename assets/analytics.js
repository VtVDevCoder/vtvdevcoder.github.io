/* Visit counter. No cookies, no fingerprinting, no IP address.
   Sends only: event type, path, traffic source, page depth, visible seconds, the
   kind of link clicked, a random visitor ID and the label of a person link (?p=).

   Visitor ID: a random UUID made on the first visit and kept in localStorage
   ("visitor_id"). It tells different people apart (also on the same Wi-Fi) and
   says nothing about who they are. Limits: one person on two browsers or devices
   (e.g. Instagram's in-app browser and Chrome) counts as two; clearing the site's
   data makes a new ID.

   Depth is the position of this page in the visit (1 = landing page, 2 = second
   page in the same tab...): views with depth 1 against views with depth 2 tell how
   many visitors went on browsing. A reload keeps the depth; an arrival from outside
   the site starts again at 1.

   One view per page per tab: a reload, back/forward or a second load of the same
   path in this tab sends no new view (sessionStorage "visit_viewed"), and neither
   does a load of the same path within 3 s in another tab (in-app browsers load a
   page twice). Time and click events are sent as usual.

   Source comes from ?src= (any value is accepted; a known alias also works as a
   prefix, e.g. ig-story -> instagram-story) or utm_source, else from the referrer
   host, else "direct". It is kept in sessionStorage (this tab only) so internal
   navigation keeps the original one.

   Person links: ?p=<label> (e.g. ?p=padaria-do-joao, cleaned like the source) is kept
   in localStorage ("visit_person") and sent as "person" with every later event from
   this browser, even without the parameter (e.g. back through the Instagram bio). A
   newer ?p= replaces it. It identifies the visit of the person who received the
   link; a forwarded link labels whoever opens it (the visitor ID shows another
   device). The source still says the channel of each arrival.

   Test traffic: any source starting with "teste" (teste-claude, teste-dono...) is a
   test. Opening a page with ?src=teste-... also marks this browser as a test device
   (localStorage "visit_test_src"): every later visit from it is sent with that
   source, even through a link tagged for real visitors.

   Events (POST, text/plain JSON):
     {v:1, type:"view",  path, src, depth, visitor, person}           on page load
     {v:1, type:"time",  path, src, depth, visitor, person, seconds}  each time the page is hidden
     {v:1, type:"click", path, src, depth, visitor, person, target}   contact, résumé and share clicks
     {v:1, type:"niche", path, src, depth, visitor, person, target}   niche chosen or typed in the shop's brand preview

   Endpoint: the ENDPOINT constant below, or data-endpoint on the script tag.
   Events are only sent from the production host, and never from the check
   fixtures under /tests/, unless window.__analyticsForce is true (used by
   scripts/check-site.mjs). */
(() => {
  const ENDPOINT = 'https://script.google.com/macros/s/AKfycbx6jNHrvbijn3wDIDeB6gdojKaoMCBtjpVROhuFOYkGJ9UnUxISpXYFme6tlm-RFjjwnA/exec';
  const PRODUCTION_HOST = 'vtvdevcoder.github.io';
  const SESSION_KEY = 'visit_src';
  const DEPTH_KEY = 'visit_depth';
  const VIEWED_KEY = 'visit_viewed';
  const LAST_VIEW_KEY = 'visit_last_view';
  const VISITOR_KEY = 'visitor_id';
  const TEST_KEY = 'visit_test_src';
  const PERSON_KEY = 'visit_person';
  const TEST_PREFIX = /^teste/;
  const DOUBLE_LOAD_MS = 3000;
  const ALIASES = { ig: 'instagram', insta: 'instagram', li: 'linkedin', yt: 'youtube', fb: 'facebook', wa: 'whatsapp', gh: 'github', tw: 'x' };
  const REFERRERS = [
    [/(^|\.)instagram\.com$/, 'instagram'], [/(^|\.)linkedin\.com$|^lnkd\.in$/, 'linkedin'],
    [/(^|\.)youtube\.com$|^youtu\.be$/, 'youtube'], [/(^|\.)facebook\.com$|^fb\.me$/, 'facebook'],
    [/(^|\.)google\.[a-z.]+$/, 'google'], [/(^|\.)bing\.com$/, 'bing'], [/(^|\.)duckduckgo\.com$/, 'duckduckgo'],
    [/(^|\.)github\.com$/, 'github'], [/^t\.co$|(^|\.)x\.com$|(^|\.)twitter\.com$/, 'x'], [/(^|\.)whatsapp\.com$/, 'whatsapp'],
  ];

  const script = document.currentScript;
  const endpoint = (script && script.dataset.endpoint) || ENDPOINT;
  const enabled = !!endpoint && (window.__analyticsForce === true
    || (location.hostname === PRODUCTION_HOST && !location.pathname.startsWith('/tests/')));

  const clean = (s) => String(s).toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 32);

  function sourceFromReferrer() {
    if (!document.referrer) return 'direct';
    let host;
    try { host = new URL(document.referrer).hostname.replace(/^www\./, ''); } catch { return 'direct'; }
    if (host === location.hostname) return 'internal';
    const known = REFERRERS.find(([re]) => re.test(host));
    return known ? known[1] : clean(host);
  }

  function resolveSource() {
    const url = new URL(location.href);
    const tag = url.searchParams.get('src') || url.searchParams.get('utm_source');
    if (tag) {
      // Remove the tag so it does not travel when the visitor shares the URL.
      ['src', 'utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'].forEach((k) => url.searchParams.delete(k));
      history.replaceState(history.state, '', url.pathname + url.search + url.hash);
      const c = clean(tag);
      // An alias also works as a prefix: ig-story -> instagram-story, li-dm -> linkedin-dm.
      const [head, ...rest] = c.split('-');
      const src = ALIASES[head] ? [ALIASES[head], ...rest].join('-') : c || 'direct';
      try { sessionStorage.setItem(SESSION_KEY, src); } catch { /* storage blocked */ }
      return src;
    }
    const fromReferrer = sourceFromReferrer();
    let stored = null;
    try { stored = sessionStorage.getItem(SESSION_KEY); } catch { /* storage blocked */ }
    if (fromReferrer === 'internal' && stored) return stored;
    if (fromReferrer !== 'internal') {
      try { sessionStorage.setItem(SESSION_KEY, fromReferrer); } catch { /* storage blocked */ }
    }
    return fromReferrer;
  }

  // A test source marks this browser as a test device; later visits keep it.
  function markTest(resolved) {
    let stored = null;
    try { stored = localStorage.getItem(TEST_KEY); } catch { /* storage blocked */ }
    if (TEST_PREFIX.test(resolved)) {
      try { localStorage.setItem(TEST_KEY, resolved); } catch { /* storage blocked */ }
      return resolved;
    }
    return stored && TEST_PREFIX.test(stored) ? stored : resolved;
  }

  const src = markTest(resolveSource());
  const path = location.pathname;

  function newId() {
    if (crypto.randomUUID) return crypto.randomUUID();
    const b = crypto.getRandomValues(new Uint8Array(16));
    b[6] = (b[6] & 0x0f) | 0x40; b[8] = (b[8] & 0x3f) | 0x80;
    const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
    return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
  }
  function resolveVisitor() {
    try {
      let id = localStorage.getItem(VISITOR_KEY);
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(id || '')) {
        id = newId();
        localStorage.setItem(VISITOR_KEY, id);
      }
      return id;
    } catch {
      return ''; // storage blocked: no ID rather than a new one on every page
    }
  }
  const visitor = resolveVisitor();

  // Person link label: ?p= replaces the stored one; without it, the stored one.
  function resolvePerson() {
    const url = new URL(location.href);
    const given = url.searchParams.get('p');
    if (given !== null) {
      url.searchParams.delete('p'); // not carried on when the visitor shares the address
      history.replaceState(history.state, '', url.pathname + url.search + url.hash);
      const label = clean(given);
      if (label) {
        try { localStorage.setItem(PERSON_KEY, label); } catch { /* storage blocked */ }
        return label;
      }
    }
    try { return clean(localStorage.getItem(PERSON_KEY) || ''); } catch { return ''; }
  }
  const person = resolvePerson();

  // First view of this path in this tab, and not a double load from another tab?
  function firstView() {
    let seen = [];
    try { seen = JSON.parse(sessionStorage.getItem(VIEWED_KEY) || '[]'); } catch { /* storage blocked */ }
    if (!Array.isArray(seen)) seen = [];
    if (seen.includes(path)) return false;
    let last = null;
    try { last = JSON.parse(localStorage.getItem(LAST_VIEW_KEY) || 'null'); } catch { /* storage blocked */ }
    const now = Date.now();
    const double = last && last.path === path && now - last.t >= 0 && now - last.t < DOUBLE_LOAD_MS;
    try {
      sessionStorage.setItem(VIEWED_KEY, JSON.stringify([...seen, path].slice(-50)));
      localStorage.setItem(LAST_VIEW_KEY, JSON.stringify({ path, t: now }));
    } catch { /* storage blocked */ }
    return !double;
  }
  const isFirstView = firstView();

  function resolveDepth() {
    const nav = performance.getEntriesByType && performance.getEntriesByType('navigation')[0];
    const kind = nav ? nav.type : 'navigate';
    let last = 0;
    try { last = Number(sessionStorage.getItem(DEPTH_KEY)) || 0; } catch { /* storage blocked */ }
    let depth;
    if (kind === 'reload' || kind === 'back_forward' || !isFirstView) depth = Math.max(1, last);
    else depth = sourceFromReferrer() === 'internal' ? last + 1 : 1;
    depth = Math.min(depth, 99);
    try { sessionStorage.setItem(DEPTH_KEY, String(depth)); } catch { /* storage blocked */ }
    return depth;
  }
  const depth = resolveDepth();

  function send(event) {
    if (!enabled) return;
    const body = JSON.stringify({ v: 1, path, src, depth, visitor, person, ...event });
    try {
      if (navigator.sendBeacon && navigator.sendBeacon(endpoint, body)) return;
    } catch { /* fall through */ }
    fetch(endpoint, { method: 'POST', body, mode: 'no-cors', keepalive: true }).catch(() => {});
  }

  if (isFirstView) send({ type: 'view' });

  // A page can log a choice the visitor made, e.g. the niche typed in the shop's
  // brand preview: {type, target}, the target cleaned like every other value.
  window.__analytics = { track: (type, target) => { if (/^[a-z]+$/.test(type) && target) send({ type, target: clean(target) }); } };

  // Visible time only: a tab left in the background does not count.
  let visibleSince = document.visibilityState === 'visible' ? performance.now() : null;
  let pending = 0;
  function flush() {
    if (visibleSince !== null) { pending += performance.now() - visibleSince; visibleSince = null; }
    const seconds = Math.round(pending / 1000);
    if (seconds >= 1) { send({ type: 'time', seconds }); pending = 0; }
  }
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flush();
    else visibleSince = performance.now();
  });
  addEventListener('pagehide', flush);

  function clickTarget(el) {
    if (el.dataset.track) return clean(el.dataset.track);
    const href = el.getAttribute('href') || '';
    if (/^mailto:[^?]*@/.test(href)) return 'email';
    if (/linkedin\.com\/in\//.test(href)) return 'linkedin';
    if (/instagram\.com\//.test(href)) return 'instagram';
    if (/wa\.me\/\d|api\.whatsapp\.com\/send\?phone=/.test(href)) return 'whatsapp';
    if (/github\.com\//.test(href)) return 'github';
    if (/\.pdf($|\?)/.test(href) || el.classList.contains('dlCv')) return 'resume';
    return null;
  }
  document.addEventListener('click', (e) => {
    const el = e.target.closest && e.target.closest('a,button');
    if (!el) return;
    const target = clickTarget(el);
    if (target) send({ type: 'click', target });
  }, true);
})();
