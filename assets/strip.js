/* Native horizontal strips. Markup contract (checked by scripts/check-site.mjs, M7):
   - the strip: an element with an id, overflow-x:auto, scroll-snap-type:x and tabindex="0";
   - two buttons: data-strip="prev" | "next" and aria-controls="<strip id>".
   The strip itself scrolls with touch, trackpad, Shift + wheel and arrow keys;
   the buttons are for mice without horizontal scrolling. */
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const buttonsFor = (strip) => document.querySelectorAll(`[data-strip][aria-controls="${strip.id}"]`);
  const update = (strip) => {
    const max = strip.scrollWidth - strip.clientWidth - 2;
    buttonsFor(strip).forEach((b) => {
      b.disabled = b.dataset.strip === 'prev' ? strip.scrollLeft <= 2 : strip.scrollLeft >= max;
    });
  };
  const strips = new Set();
  document.querySelectorAll('[data-strip][aria-controls]').forEach((button) => {
    const strip = document.getElementById(button.getAttribute('aria-controls'));
    if (!strip) return;
    strips.add(strip);
    button.addEventListener('click', () => {
      const direction = button.dataset.strip === 'next' ? 1 : -1;
      strip.scrollBy({ left: direction * strip.clientWidth * 0.8, behavior: reduce.matches ? 'auto' : 'smooth' });
    });
  });
  strips.forEach((strip) => {
    strip.addEventListener('scroll', () => update(strip), { passive: true });
    update(strip);
  });
  addEventListener('resize', () => strips.forEach(update));
  addEventListener('load', () => strips.forEach(update));
})();
