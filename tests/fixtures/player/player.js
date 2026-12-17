// Minimal single-video story player for the M13 fixtures. A fixture breaks it
// on purpose with <html data-fault="...">:
//   hidden        (markup) a footer covers the player near the end
//   autoplay      plays on load
//   scroll-pauses the old player: scrolling pauses and moves the page natively
//   no-stop       the video runs past the free zone
//   no-demo       the video never clicks the demo buttons
//   swipe-sideways a sideways swipe on a strip starts the video instead of scrolling the strip
//   swipe-jumps    a vertical swipe starts the video but also scrolls the page itself
//   linear        the old motion: full speed at once, hard stop (no easing)
(() => {
  const fault = document.documentElement.dataset.fault || '';
  const HOLD_MS = 2000; // the first stage plays this long before the page moves
  const SCREEN_MS = 5000;
  const $ = (s) => document.querySelector(s);
  const pp = $('#pp'), seek = $('#seek'), player = $('#player'), stage = $('#stage'), work = $('#work');
  const btns = [...document.querySelectorAll('#backend .req')];
  const tour = { on: false, y: 0, v: 0, held: 0 };
  const EASE_MS = 900;
  const demo = { i: 0, running: false };
  const max = () => document.documentElement.scrollHeight - innerHeight;
  const end = () => (fault === 'no-stop' ? max() : Math.min(max(), work.getBoundingClientRect().top + scrollY));
  const inVideo = () => scrollY < end() - 1;
  const demoTop = () => Math.round(btns[0].parentElement.getBoundingClientRect().top + scrollY - innerHeight * 0.18);
  const set = (on) => {
    tour.on = on; tour.y = scrollY; tour.v = 0;
    if (on && !inVideo()) { scrollTo(0, 0); tour.y = 0; tour.held = 0; demo.i = 0; }
    pp.dataset.state = on ? 'playing' : 'paused';
  };
  const play = () => { if (!tour.on && inVideo()) set(true); };
  pp.addEventListener('click', () => set(!tour.on));
  btns.forEach((b) => b.addEventListener('click', () => { b.dataset.runs = String(Number(b.dataset.runs || 0) + 1); }));
  addEventListener('pointerdown', (e) => { if (!player.contains(e.target) && e.target.closest('a[href],button,input')) set(false); });
  if (fault === 'scroll-pauses') {
    const pause = () => { if (tour.on) set(false); };
    addEventListener('wheel', pause, { passive: true });
    addEventListener('touchstart', (e) => { if (!player.contains(e.target)) pause(); }, { passive: true });
    addEventListener('keydown', (e) => { if (e.key !== 'Tab') pause(); });
  } else {
    const captures = (dy) => inVideo() || (dy < 0 && scrollY + dy < end());
    const toEnd = () => { if (!inVideo()) scrollTo(0, end()); else play(); };
    addEventListener('wheel', (e) => { if (captures(e.deltaY)) { e.preventDefault(); toEnd(); } }, { passive: false });
    let t = null;
    addEventListener('touchstart', (e) => { t = { x: e.touches[0].clientX, y: e.touches[0].clientY, axis: null }; }, { passive: true });
    addEventListener('touchmove', (e) => {
      if (!t) return;
      const dx = t.x - e.touches[0].clientX, dy = t.y - e.touches[0].clientY;
      if (!t.axis && fault !== 'swipe-sideways') { if (Math.abs(dx) < 4 && Math.abs(dy) < 4) return; t.axis = Math.abs(dy) >= Math.abs(dx) ? 'y' : 'x'; }
      if (t.axis !== 'x' && captures(dy)) { if (fault !== 'swipe-jumps') e.preventDefault(); toEnd(); }
    }, { passive: false });
    const keys = { ArrowDown: 1, PageDown: 1, ' ': 1, ArrowUp: -1, PageUp: -1 };
    addEventListener('keydown', (e) => {
      const d = keys[e.key];
      if (!d || e.target.closest('input') || (e.key === ' ' && e.target.closest('button,a'))) return;
      if (captures(d * innerHeight)) { e.preventDefault(); toEnd(); }
    });
  }
  seek.addEventListener('input', () => { tour.y = max() * seek.value / 1000; scrollTo(0, tour.y); });
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const runDemo = async () => {
    demo.running = true;
    while (tour.on && demo.i < btns.length) {
      const b = btns[demo.i];
      b.classList.add('pressed'); await wait(300); b.click(); b.classList.remove('pressed');
      await wait(700); demo.i += 1;
    }
    demo.running = false;
  };
  let last;
  const frame = (t) => {
    const dt = Math.min(100, t - (last ?? t)); last = t;
    if (tour.on) {
      if (Math.abs(scrollY - tour.y) > 2) tour.y = scrollY;
      const atStage = Math.abs(stage.getBoundingClientRect().top) < 2;
      const atDemo = fault !== 'no-demo' && demo.i < btns.length && Math.abs(scrollY - demoTop()) < 2;
      if (atStage && tour.held < HOLD_MS) { tour.held += dt; tour.v = 0; }
      else if (atDemo) { tour.v = 0; if (!demo.running) runDemo(); }
      else if (fault === 'linear') {
        let next = tour.y + innerHeight * dt / SCREEN_MS;
        const d = demoTop();
        if (demo.i < btns.length && d > tour.y + 1 && d <= next) next = d;
        if (next >= end()) { next = end(); scrollTo(0, next); set(false); }
        tour.y = next; scrollTo(0, next);
      } else {
        let stop = end();
        const d = demoTop();
        if (fault !== 'no-demo' && demo.i < btns.length && d > tour.y + 1 && d < stop) stop = d;
        const cruise = innerHeight / SCREEN_MS, acc = cruise / EASE_MS;
        tour.v = Math.min(cruise, tour.v + acc * dt, Math.sqrt(2 * acc * Math.max(0, stop - tour.y)));
        let next = tour.y + Math.max(tour.v, acc * dt) * dt;
        const last = next >= stop - 0.5;
        if (last) { next = stop; tour.v = 0; }
        tour.y = next; scrollTo(0, next);
        if (last && stop === end()) set(false);
      }
    }
    if (btns[0].getBoundingClientRect().top >= innerHeight) demo.i = 0;
    seek.value = max() > 0 ? Math.round(scrollY / max() * 1000) : 0;
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  if (fault === 'autoplay') set(true);
})();
