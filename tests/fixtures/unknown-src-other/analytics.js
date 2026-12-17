/* Fixture: analytics.js that files every unknown ?src= under "other" (the owner's per-person links would be lost; M9 must fail). */
/* Privacy-friendly visit counter. No cookies, no IDs, no personal data.
   Sends only: event type, path, traffic source, page depth, visible seconds and
   the kind of link clicked. Depth is the position of this page in the visit
   (1 = landing page, 2 = second page in the same tab...): counting views with
   depth 1 against views with depth 2 tells how many visitors went on browsing,
   without linking any two events to the same person. A reload keeps the depth;
   an arrival from outside the site starts again at 1. Source comes from ?src= (any value is accepted; a known alias also works as a prefix,
   e.g. ig-story -> instagram-story) or utm_source,
   else from the referrer host, else "direct". The source is kept in
   sessionStorage (this tab only) so internal navigation keeps the original one.

   Events (POST, text/plain JSON):
     {v:1, type:"view",  path, src, depth}           on page load
     {v:1, type:"time",  path, src, depth, seconds}  each time the page is hidden
     {v:1, type:"click", path, src, depth, target}   contact, résumé and share clicks
     {v:1, type:"niche", path, src, depth, target}   niche chosen or typed in the shop's brand preview

   Endpoint: the ENDPOINT constant below, or data-endpoint on the script tag.
   Events are only sent from the production host unless window.__analyticsForce
   is true (used by scripts/check-site.mjs). */
(() => {
  const ENDPOINT = 'https://script.google.com/macros/s/AKfycbx6jNHrvbijn3wDIDeB6gdojKaoMCBtjpVROhuFOYkGJ9UnUxISpXYFme6tlm-RFjjwnA/exec';
  const PRODUCTION_HOST = 'vtvdevcoder.github.io';
  const SESSION_KEY = 'visit_src';
  const DEPTH_KEY = 'visit_depth';
  const ALIASES = { ig: 'instagram', insta: 'instagram', li: 'linkedin', yt: 'youtube', fb: 'facebook', wa: 'whatsapp', gh: 'github', tw: 'x' };
  const REFERRERS = [
    [/(^|\.)instagram\.com$/, 'instagram'], [/(^|\.)linkedin\.com$|^lnkd\.in$/, 'linkedin'],
    [/(^|\.)youtube\.com$|^youtu\.be$/, 'youtube'], [/(^|\.)facebook\.com$|^fb\.me$/, 'facebook'],
    [/(^|\.)google\.[a-z.]+$/, 'google'], [/(^|\.)bing\.com$/, 'bing'], [/(^|\.)duckduckgo\.com$/, 'duckduckgo'],
    [/(^|\.)github\.com$/, 'github'], [/^t\.co$|(^|\.)x\.com$|(^|\.)twitter\.com$/, 'x'], [/(^|\.)whatsapp\.com$/, 'whatsapp'],
  ];

  const script = document.currentScript;
  const endpoint = (script && script.dataset.endpoint) || ENDPOINT;
  const enabled = !!endpoint && (location.hostname === PRODUCTION_HOST || window.__analyticsForce === true);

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
      const src = ALIASES[head] ? [ALIASES[head], ...rest].join('-') : 'other';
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

  const src = resolveSource();
  const path = location.pathname;

  function resolveDepth() {
    const nav = performance.getEntriesByType && performance.getEntriesByType('navigation')[0];
    const kind = nav ? nav.type : 'navigate';
    let last = 0;
    try { last = Number(sessionStorage.getItem(DEPTH_KEY)) || 0; } catch { /* storage blocked */ }
    let depth;
    if (kind === 'reload' || kind === 'back_forward') depth = Math.max(1, last);
    else depth = sourceFromReferrer() === 'internal' ? last + 1 : 1;
    depth = Math.min(depth, 99);
    try { sessionStorage.setItem(DEPTH_KEY, String(depth)); } catch { /* storage blocked */ }
    return depth;
  }
  const depth = resolveDepth();

  function send(event) {
    if (!enabled) return;
    const body = JSON.stringify({ v: 1, path, src, depth, ...event });
    try {
      if (navigator.sendBeacon && navigator.sendBeacon(endpoint, body)) return;
    } catch { /* fall through */ }
    fetch(endpoint, { method: 'POST', body, mode: 'no-cors', keepalive: true }).catch(() => {});
  }

  send({ type: 'view' });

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
