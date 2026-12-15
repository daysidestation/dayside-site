// tools/tokens/resolve-color.mjs
import { hexToOklch, oklchToHex, contrast } from './color.mjs';

// Darkest-first binary search on lightness for a colour that just passes `target` on `bg`.
function textFor(target, c, hue, bg) {
  let lo = 0.15, hi = 0.95;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    if (contrast(oklchToHex(mid, c, hue), bg) > target) lo = mid; else hi = mid;
  }
  return oklchToHex(lo, c, hue);
}

const darkest = hexes => hexes.reduce((a, b) => (contrast(b, '#FFFFFF') > contrast(a, '#FFFFFF') ? b : a));

export function resolveColor(spec) {
  const brand = spec.brand;
  const hue = hexToOklch(brand[spec.neutral.hueFrom])[2];
  const neutral = {};
  for (const [k, s] of Object.entries(spec.neutral.surfaces)) neutral[k] = s.hex ?? oklchToHex(s.l, s.c, hue);
  for (const [k, s] of Object.entries(spec.neutral.text)) {
    neutral[k] = s.hex ?? textFor(s.contrast, s.c, hue, darkest(s.on.map(n => neutral[n])));
  }

  const ramps = {};
  for (const [fam, r] of Object.entries(spec.ramps)) {
    const [, ac, ah] = hexToOklch(brand[r.anchor]);
    ramps[fam] = {};
    for (const [step, v] of Object.entries(r.steps)) {
      ramps[fam][step] = typeof v === 'string' ? brand[v] : oklchToHex(v[0], ac * v[1], ah);
    }
  }

  const ref = name => {
    if (name.startsWith('#')) return name;
    const [a, b] = name.split('.');
    if (a === 'brand') return brand[b];
    if (ramps[a]?.[b]) return ramps[a][b];
    if (neutral[name]) return neutral[name];
    if (roles[name]) return roles[name];
    throw new Error(`unknown colour reference "${name}"`);
  };

  const roles = {};
  for (const [k, v] of Object.entries(spec.roles)) {
    if (typeof v === 'string') { roles[k] = ref(v); continue; }
    const fh = hexToOklch(brand[spec.ramps[v.family].anchor])[2];
    roles[k] = textFor(v.contrast, v.c, fh, darkest(v.on.map(ref)));
  }

  const failures = [];
  for (const [fg, bg, min] of spec.pairs) {
    const r = contrast(ref(fg), ref(bg));
    if (r < min) failures.push(`${fg} on ${bg}: ${r.toFixed(2)} < ${min}`);
  }
  for (const [k, s] of Object.entries(spec.neutral.text)) {
    for (const n of s.on) {
      const r = contrast(neutral[k], neutral[n]);
      if (r < (s.contrast ?? 4.5)) failures.push(`${k} on ${n}: ${r.toFixed(2)}`);
    }
  }
  return { brand, neutral, ramps, roles, failures };
}
