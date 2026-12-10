// Minimal story player for the M13 fixtures. A fixture breaks it on purpose
// with <html data-fault="hidden|autoplay|no-pause">.
(() => {
  const fault = document.documentElement.dataset.fault || '';
  const HOLD_MS = 2000; // the first stage plays this long before the page moves
  const SCREEN_MS = 5000;
  const pp = document.getElementById('pp');
  const seek = document.getElementById('seek');
  const player = document.getElementById('player');
  const stage = document.getElementById('stage');
  const tour = { on: false, y: 0, held: 0 };
  const max = () => document.documentElement.scrollHeight - innerHeight;
  const set = (on) => {
    tour.on = on; tour.y = scrollY;
    if (on && scrollY >= max() - 2) { scrollTo(0, 0); tour.y = 0; tour.held = 0; }
    pp.dataset.state = on ? 'playing' : 'paused';
  };
  const pause = () => { if (tour.on) set(false); };
  pp.addEventListener('click', () => set(!tour.on));
  if (fault !== 'no-pause') {
    addEventListener('wheel', pause, { passive: true });
    addEventListener('touchstart', (e) => { if (!player.contains(e.target)) pause(); }, { passive: true });
    addEventListener('pointerdown', (e) => { if (!player.contains(e.target)) pause(); });
    const own = { pp: [' ', 'Enter'], seek: ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End', 'PageUp', 'PageDown'] };
    addEventListener('keydown', (e) => { if (e.key !== 'Tab' && !(own[e.target.id] || []).includes(e.key)) pause(); });
  }
  seek.addEventListener('input', () => { tour.y = max() * seek.value / 1000; scrollTo(0, tour.y); });
  let last;
  const frame = (t) => {
    const dt = Math.min(100, t - (last ?? t)); last = t;
    if (tour.on) {
      const atStage = Math.abs(stage.getBoundingClientRect().top) < 2;
      if (atStage && tour.held < HOLD_MS) tour.held += dt;
      else {
        tour.y = Math.min(max(), tour.y + innerHeight * dt / SCREEN_MS);
        scrollTo(0, tour.y);
        if (tour.y >= max()) set(false);
      }
    }
    seek.value = max() > 0 ? Math.round(scrollY / max() * 1000) : 0;
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  if (fault === 'autoplay') set(true);
})();
