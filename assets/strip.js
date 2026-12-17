/* Native horizontal strips. Markup contract (checked by scripts/check-site.mjs, M7):
   - the strip: an element with an id, overflow-x:auto, scroll-snap-type:x, tabindex="0"
     and a hidden scrollbar (scrollbar-width:none + ::-webkit-scrollbar{display:none});
   - two buttons: data-strip="prev" | "next" and aria-controls="<strip id>".
   The buttons and the arrow keys (with focus in the strip) move exactly one item: to the
   next or previous snap position, read from each item's scroll-snap-align (start, center
   or end). Touch, trackpad and Shift + wheel stay native. */
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const buttonsFor = (strip) => document.querySelectorAll(`[data-strip][aria-controls="${strip.id}"]`);
  const maxScroll = (strip) => strip.scrollWidth - strip.clientWidth;
  const update = (strip) => {
    const max = maxScroll(strip) - 2;
    buttonsFor(strip).forEach((b) => {
      b.disabled = b.dataset.strip === 'prev' ? strip.scrollLeft <= 2 : strip.scrollLeft >= max;
    });
  };

  // Scroll positions at which each item sits on its snap point, clamped and sorted.
  // offsetLeft/offsetWidth ignore transforms, so tilted or scaled cards measure true.
  const snapTargets = (strip) => {
    const cs = getComputedStyle(strip);
    const padL = parseFloat(cs.scrollPaddingLeft) || 0;
    const padR = parseFloat(cs.scrollPaddingRight) || 0;
    const port = strip.clientWidth - padL - padR;
    const max = maxScroll(strip);
    const origin = (el) => (el.offsetParent === strip ? 0 : strip.offsetLeft + strip.clientLeft);
    const out = new Set();
    for (const el of strip.children) {
      const align = getComputedStyle(el).scrollSnapAlign.trim().split(/\s+/).pop();
      if (!align || align === 'none') continue;
      const left = el.offsetLeft - origin(el);
      let t = left - padL;
      if (align === 'center') t = left + el.offsetWidth / 2 - padL - port / 2;
      else if (align === 'end') t = left + el.offsetWidth - padL - port;
      out.add(Math.round(Math.min(max, Math.max(0, t))));
    }
    return [...out].sort((a, b) => a - b);
  };

  // Target of a step still scrolling, so fast clicks add up. It counts only while the
  // strip sits between where that step began and its target; a drag or jump elsewhere
  // drops it.
  const goals = new WeakMap();
  const goalOf = (strip) => {
    const g = goals.get(strip), x = strip.scrollLeft;
    return g && x >= Math.min(g.from, g.to) - 2 && x <= Math.max(g.from, g.to) + 2 && Math.abs(x - g.to) > 2 ? g.to : x;
  };
  const go = (strip, left) => {
    goals.set(strip, { from: strip.scrollLeft, to: left });
    strip.scrollTo({ left, behavior: reduce.matches ? 'auto' : 'smooth' });
  };
  const step = (strip, direction) => {
    const targets = snapTargets(strip);
    const from = goalOf(strip);
    const next = direction > 0
      ? targets.find((t) => t > from + 2) ?? maxScroll(strip)
      : [...targets].reverse().find((t) => t < from - 2) ?? 0;
    go(strip, next);
  };

  const strips = new Set();
  document.querySelectorAll('[data-strip][aria-controls]').forEach((button) => {
    const strip = document.getElementById(button.getAttribute('aria-controls'));
    if (!strip) return;
    strips.add(strip);
    button.addEventListener('click', () => step(strip, button.dataset.strip === 'next' ? 1 : -1));
  });
  const keys = { ArrowRight: 1, ArrowLeft: -1 };
  strips.forEach((strip) => {
    strip.addEventListener('scroll', () => update(strip), { passive: true });
    strip.addEventListener('keydown', (e) => {
      if (e.altKey || e.ctrlKey || e.metaKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
      if (e.key in keys) { e.preventDefault(); step(strip, keys[e.key]); }
      else if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); go(strip, e.key === 'Home' ? 0 : maxScroll(strip)); }
    });
    update(strip);
  });
  addEventListener('resize', () => strips.forEach(update));
  addEventListener('load', () => strips.forEach(update));
})();
