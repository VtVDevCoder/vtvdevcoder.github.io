// Original flat illustrations of the demo shop's products (no third-party
// images). One SVG per product and colour, 4:5, a few hundred bytes each.

const shade = (hex, amount) => {
  const n = parseInt(hex.slice(1), 16);
  const c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.max(0, Math.min(255, Math.round(v + amount * 255))));
  return `#${c.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
};

const SHAPES = {
  dress: (f, d) => `<path d="M250 140h100l14 60c40 30 52 70 44 110l66 300H126l66-300c-8-40 4-80 44-110z" fill="${f}"/>
<path d="M262 140v-40M338 140v-40" stroke="${d}" stroke-width="6" stroke-linecap="round"/>
<path d="M236 312c40 14 88 14 128 0" stroke="${d}" stroke-width="5" fill="none" opacity=".5"/>
<path d="M300 330v280M240 420l-30 190M360 420l30 190" stroke="${d}" stroke-width="3" opacity=".25"/>`,
  shirt: (f, d) => `<path d="M230 150l-110 60 34 110 50-20v290h192V300l50 20 34-110-110-60c-10 26-30 40-70 40s-60-14-70-40z" fill="${f}"/>
<path d="M230 150l40 60 30-20 30 20 40-60" fill="${d}" opacity=".35"/>
<path d="M300 190v400" stroke="${d}" stroke-width="3" opacity=".4"/>
<g fill="${d}" opacity=".6"><circle cx="300" cy="260" r="6"/><circle cx="300" cy="340" r="6"/><circle cx="300" cy="420" r="6"/><circle cx="300" cy="500" r="6"/></g>`,
  pants: (f, d) => `<path d="M200 130h200l30 500h-96l-34-330-34 330h-96z" fill="${f}"/>
<path d="M200 130h200v40H200z" fill="${d}" opacity=".35"/>
<path d="M260 180l-10 90M340 180l10 90" stroke="${d}" stroke-width="3" opacity=".4"/>`,
  shorts: (f, d) => `<path d="M180 220h240l36 250H332l-32-130-32 130H144z" fill="${f}"/>
<path d="M180 220h240v40H180z" fill="${d}" opacity=".35"/>
<path d="M290 260c-10 30-30 40-30 60M310 260c10 30 30 40 30 60" stroke="${d}" stroke-width="4" fill="none" opacity=".6"/>`,
  bag: (f, d) => `<path d="M220 300c0-110 160-110 160 0" stroke="${d}" stroke-width="16" fill="none"/>
<path d="M150 300h300l-30 290H180z" fill="${f}"/>
<g stroke="${d}" stroke-width="4" opacity=".35"><path d="M160 360h280M166 420h268M172 480h256M178 540h244"/><path d="M220 300l-20 290M300 300v290M380 300l20 290"/></g>`,
  hat: (f, d) => `<ellipse cx="300" cy="420" rx="230" ry="70" fill="${f}"/>
<path d="M200 410c0-140 40-180 100-180s100 40 100 180z" fill="${shade(f, -0.04)}"/>
<path d="M202 372c60 18 136 18 196 0v34c-60 18-136 18-196 0z" fill="${d}" opacity=".8"/>`,
  scarf: (f, d) => `<path d="M150 170h300v400H150z" fill="${f}" transform="rotate(-6 300 370)"/>
<g fill="${d}" opacity=".55" transform="rotate(-6 300 370)">${[0, 1, 2].map((r) => [0, 1, 2].map((c) =>
    `<path d="M${200 + c * 100} ${240 + r * 120}c-20-30 20-50 30-20 10-30 50-10 30 20-10 16-40 26-30 30-10-4-40-14-30-30z"/>`).join('')).join('')}</g>`,
};

export function productSvg(kind, hex) {
  const shape = SHAPES[kind] ?? SHAPES.shirt;
  const dark = shade(hex, -0.22);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 750"><rect width="600" height="750" fill="#efe9de"/>
<ellipse cx="300" cy="660" rx="200" ry="22" fill="#000" opacity=".06"/>
<g stroke="${shade(hex, -0.35)}" stroke-width="2" stroke-linejoin="round">${shape(hex, dark)}</g></svg>
`;
}
