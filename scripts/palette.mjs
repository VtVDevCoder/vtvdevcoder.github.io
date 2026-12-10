// Colour maths for the palette gate (M11): WCAG contrast and OKLab/OKLCH.
// The page has no accent colour: decoration is a tonal relief, the page
// background moved in lightness (lighter on dark, darker on light).

export const RELIEF_LIMITS = {
  minLightnessStep: 0.12, // OKLCH L: below this the relief disappears
  maxLightnessStep: 0.22, // above this it reads as a separate colour
  maxHueGapDeg: 10, // same hue as the background, when the background has one
  neutralChroma: 0.02, // backgrounds below this chroma count as neutral (no hue)
  maxExtraChroma: 0.04, // relief chroma at most this much above the background's
};

export function parseColor(input) {
  const s = String(input).trim();
  const hex = s.match(/^#([0-9a-f]{6})$/i);
  if (hex) return [0, 2, 4].map((i) => parseInt(hex[1].slice(i, i + 2), 16));
  const rgb = s.match(/rgba?\(([^)]+)\)/i);
  if (rgb) return rgb[1].split(/[ ,/]+/).slice(0, 3).map(Number);
  throw new Error(`unsupported colour: ${input}`);
}

const toLinear = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
const fromLinear = (v) => { v = Math.min(1, Math.max(0, v)); return Math.round(255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055)); };

export function luminance(rgb) {
  const [r, g, b] = rgb.map(toLinear);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

function linearToOklab([r, g, b]) {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

export const oklab = (rgb) => linearToOklab(rgb.map(toLinear));

export function oklch(rgb) {
  const [L, a, b] = oklab(rgb);
  return { L, C: Math.hypot(a, b), H: ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360 };
}

export function fromOklch(L, C, H) {
  const a = C * Math.cos((H * Math.PI) / 180);
  const b = C * Math.sin((H * Math.PI) / 180);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const lin = [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
  const inGamut = lin.every((v) => v >= -1e-4 && v <= 1 + 1e-4);
  return { rgb: lin.map(fromLinear), inGamut };
}

export const toHex = (rgb) => `#${rgb.map((v) => v.toString(16).padStart(2, '0')).join('')}`;

const hueGap = (h1, h2) => { const d = Math.abs(h1 - h2) % 360; return d > 180 ? 360 - d : d; };

// Measures the relief of one theme. `dark` says which way it must move.
export function measureRelief({ relief, background, dark }) {
  const R = RELIEF_LIMITS;
  const rel = oklch(parseColor(relief));
  const bg = oklch(parseColor(background));
  const step = dark ? rel.L - bg.L : bg.L - rel.L;
  const rows = [
    { name: 'lightness step', value: step, pass: step >= R.minLightnessStep && step <= R.maxLightnessStep, limit: `${R.minLightnessStep}–${R.maxLightnessStep} ${dark ? 'lighter' : 'darker'}` },
    { name: 'extra chroma', value: rel.C - bg.C, pass: rel.C - bg.C <= R.maxExtraChroma, limit: `≤ ${R.maxExtraChroma}` },
  ];
  if (bg.C >= R.neutralChroma) {
    const gap = hueGap(rel.H, bg.H);
    rows.push({ name: 'hue gap', value: gap, pass: gap <= R.maxHueGapDeg, limit: `≤ ${R.maxHueGapDeg}°` });
  }
  return rows;
}
