// tools/tokens/scale.mjs
const r4 = n => Math.round(n * 10000) / 10000;

export function steps({ base, ratio, floor, from, to }) {
  const out = {};
  for (let n = from; n <= to; n++) out[String(n)] = Math.max(floor, Math.round(base * ratio ** n));
  return out;
}

// clamp(min, a + b·vw, max) in rem, linear between two viewport widths.
export function fluid({ min, max, from, to }) {
  const slope = (max - min) / (to - from);
  const intercept = min - slope * from;
  return {
    at: w => Math.min(max, Math.max(min, intercept + slope * w)),
    css: `clamp(${r4(min / 16)}rem, ${r4(intercept / 16)}rem + ${r4(slope * 100)}vw, ${r4(max / 16)}rem)`,
  };
}
