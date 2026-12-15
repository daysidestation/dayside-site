# Marketing Style Playbook Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Make `tokens.json` the single source for the site's and email's type, colour, shape, space and icons; migrate daysidestation.dev and the SES templates onto it; recolour the illustrations; and generate the playbook PDF.

**Architecture:** A small generator in `tools/tokens/` resolves `tokens.json` recipes (OKLCH colours, contrast-targeted text steps, a 1.25 type scale, the icon stroke rule, hero line widths measured with fontkit) into `assets/tokens.css`, `email/tokens.mjs` and `tokens.resolved.json`. `build.mjs` runs it first and fails the build on any contrast miss. Lint tests keep `styles.css` and the SVGs on the tokens.

**Tech Stack:** Node 22 ESM, `node:test`, `fontkit` (MIT) for font measurement, `@fontsource` packages (OFL) for web fonts, `@tabler/icons` (MIT, already installed), headless Chrome (local only) for screenshots and the PDF, `fonttools` (`pyftsubset`) for illustration font subsets.

**Design:** `docs/plans/2026-12-15-marketing-style-playbook-design.md`. Read it first; section numbers below refer to it.

**Ground rules**
- Work on branch `feature/style-tokens` in a worktree. Commit per task. Never push or merge without the owner's go-ahead (pushing `main` deploys through Amplify).
- Never upload SES templates without the owner's go-ahead (Task 17 says where).
- `node build.mjs` must succeed at the end of every task.
- Screenshots: `tools/shoot.sh` (Task 10) writes PNGs to `/tmp/dayside-shots/`; look at them, don't just generate them.

---

### Task 0: Worktree and test runner

**Files:**
- Modify: `package.json`

**Step 1: Create the worktree**

```bash
cd ~/Documents/GitHub/dayside-site
git worktree add ../dayside-site-tokens -b feature/style-tokens docs/marketing-style-playbook
cd ../dayside-site-tokens
npm ci
```

**Step 2: Add the test script and dependencies**

```bash
npm i -D fontkit@2.0.4 @fontsource-variable/gabarito@5.3.1 @fontsource/roboto@5.3.1 @fontsource/newsreader@5.3.1
```

Edit `package.json` scripts:

```json
"scripts": {
  "build": "node build.mjs",
  "tokens": "node tools/tokens/build.mjs",
  "test": "node --test \"tools/**/*.test.mjs\""
}
```

**Step 3: Verify**

Run: `npm test`
Expected: `# tests 0` and exit 0 (no tests yet).

**Step 4: Commit**

```bash
git add package.json package-lock.json
git commit -m "chore: test runner and font dependencies for style tokens"
```

---

### Task 1: Colour maths (OKLCH, gamut, contrast)

**Files:**
- Create: `tools/tokens/color.mjs`
- Test: `tools/tokens/color.test.mjs`

**Step 1: Write the failing test**

```js
// tools/tokens/color.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { hexToOklch, oklchToHex, contrast } from './color.mjs';

test('Paper hue is 88.6 degrees', () => {
  const [l, c, h] = hexToOklch('#FAF8F3');
  assert.ok(Math.abs(h - 88.64) < 0.05, `hue ${h}`);
  assert.ok(Math.abs(l - 0.9793) < 0.001, `lightness ${l}`);
  assert.ok(c < 0.01);
});

test('round trip keeps the hex', () => {
  for (const hex of ['#E4481C', '#FFAE1A', '#2F8A4E', '#1E6B3A', '#8FCDF4', '#1D1F1C', '#FAF8F3']) {
    assert.equal(oklchToHex(...hexToOklch(hex)), hex);
  }
});

test('out-of-gamut chroma is reduced, not clipped per channel', () => {
  const hex = oklchToHex(0.95, 0.4, 35);       // far too much chroma for that lightness
  const [, c, h] = hexToOklch(hex);
  assert.ok(c < 0.1);
  assert.ok(Math.abs(h - 35) < 6, `hue drifted to ${h}`);
});

test('WCAG contrast matches known pairs', () => {
  assert.equal(contrast('#1D1F1C', '#FAF8F3').toFixed(2), '15.64');
  assert.equal(contrast('#1E6B3A', '#FFFFFF').toFixed(2), '6.52');
  assert.equal(contrast('#FFFFFF', '#E4481C').toFixed(2), '4.01');
});
```

**Step 2: Run it to see it fail**

Run: `node --test tools/tokens/color.test.mjs`
Expected: FAIL, `Cannot find module './color.mjs'`.

**Step 3: Implement**

```js
// tools/tokens/color.mjs
// sRGB <-> OKLCH (Björn Ottosson's OKLab) and WCAG 2 contrast.
const toLinear = v => (v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
const toByte = v => Math.round(255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055));
const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));

export function hexToOklch(hex) {
  const [r, g, b] = rgb(hex).map(toLinear);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const L = 0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s;
  const A = 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s;
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s;
  return [L, Math.hypot(A, B), ((Math.atan2(B, A) * 180) / Math.PI + 360) % 360];
}

function oklchToLinear(L, C, H) {
  const a = C * Math.cos((H * Math.PI) / 180), b = C * Math.sin((H * Math.PI) / 180);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.2914855480 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s,
  ];
}

// Out of gamut: lower the chroma in 8% steps until it fits, so hue and lightness hold.
export function oklchToHex(L, C, H) {
  let lin = oklchToLinear(L, C, H);
  for (let i = 0; i < 30 && lin.some(v => v < -0.001 || v > 1.001); i++) lin = oklchToLinear(L, (C *= 0.92), H);
  return '#' + lin.map(v => toByte(Math.min(1, Math.max(0, v))).toString(16).padStart(2, '0')).join('').toUpperCase();
}

export const luminance = hex => {
  const [r, g, b] = rgb(hex).map(toLinear);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

export function contrast(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}
```

**Step 4: Run the test**

Run: `node --test tools/tokens/color.test.mjs`
Expected: 4 passing.

**Step 5: Commit**

```bash
git add tools/tokens/color.mjs tools/tokens/color.test.mjs
git commit -m "feat(tokens): OKLCH colour maths and WCAG contrast"
```

---

### Task 2: tokens.json

**Files:**
- Create: `tokens.json`

**Step 1: Write the file** (recipes, not hex, except the seven brand colours; design §3.4, §3.5, §3.6, §3.7, §3.8)

```json
{
  "color": {
    "brand": {
      "sunRed": "#E4481C", "sunYellow": "#FFAE1A", "fieldGreen": "#2F8A4E", "deepGreen": "#1E6B3A",
      "skyBlue": "#8FCDF4", "ink": "#1D1F1C", "paper": "#FAF8F3"
    },
    "neutral": {
      "hueFrom": "paper",
      "surfaces": {
        "white": { "hex": "#FFFFFF" },
        "paper": { "hex": "#FAF8F3" },
        "wash": { "l": 0.965, "c": 0.010 },
        "panel": { "l": 0.940, "c": 0.016 },
        "line": { "l": 0.905, "c": 0.018 },
        "lineStrong": { "l": 0.840, "c": 0.020 },
        "decor": { "l": 0.800, "c": 0.020 }
      },
      "text": {
        "subtle": { "contrast": 4.6, "c": 0.012, "on": ["panel", "wash", "paper", "white"] },
        "muted": { "contrast": 6.5, "c": 0.010, "on": ["panel", "wash", "paper", "white"] },
        "strong": { "contrast": 10, "c": 0.008, "on": ["panel", "wash", "paper", "white"] },
        "ink": { "hex": "#1D1F1C", "on": ["panel", "wash", "paper", "white"] }
      }
    },
    "ramps": {
      "sky": { "anchor": "skyBlue", "steps": { "50": [0.975, 0.25], "200": [0.88, 0.35], "300": "skyBlue", "600": [0.55, 0.9], "800": [0.36, 0.8] } },
      "green": { "anchor": "fieldGreen", "steps": { "100": [0.86, 0.35], "500": "fieldGreen", "700": "deepGreen", "900": [0.36, 0.8] } },
      "yellow": { "anchor": "sunYellow", "steps": { "100": [0.95, 0.3], "400": "sunYellow", "700": [0.58, 1.0] } },
      "red": { "anchor": "sunRed", "steps": { "50": [0.94, 0.175], "500": "sunRed", "700": [0.50, 0.95], "800": [0.40, 0.8] } }
    },
    "roles": {
      "accent": "brand.deepGreen",
      "onAccent": "#FFFFFF",
      "highlight": "brand.sunRed",
      "tagBg": "red.50",
      "tagText": { "family": "red", "c": 0.17, "contrast": 4.6, "on": ["red.50"] }
    },
    "pairs": [
      ["onAccent", "accent", 4.5],
      ["brand.ink", "yellow.400", 4.5],
      ["#FFFFFF", "red.700", 4.5]
    ]
  },
  "font": {
    "display": { "family": "Gabarito", "stack": "Gabarito, 'Helvetica Neue', Arial, sans-serif", "emailStack": "'Helvetica Neue', Arial, sans-serif" },
    "body": { "family": "Roboto", "stack": "Roboto, system-ui, -apple-system, 'Segoe UI', sans-serif", "emailStack": "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" },
    "support": { "family": "Newsreader", "stack": "Newsreader, Georgia, serif", "emailStack": "Georgia, 'Times New Roman', serif" }
  },
  "type": { "base": 17, "ratio": 1.25, "phoneRatio": 1.2, "floor": 12, "steps": [-2, 6], "fluidFrom": 360, "fluidTo": 1240, "emailBase": 16 },
  "hero": { "lines": ["Run your life", "from your own server."], "weight": 800, "tracking": -0.025, "measure": 600, "gutter": 48 },
  "radius": { "sm": 6, "md": 10, "lg": 16, "pill": 999 },
  "space": [4, 8, 12, 16, 24, 32, 48, 64, 96],
  "layout": { "content": 1200, "wide": 1440, "measure": 600 },
  "icon": { "sizes": [16, 20, 24, 32, 44], "stroke": [[20, 2], [28, 1.75], [9999, 1.5]] },
  "shadow": { "float": "0 8px 24px rgba(29, 31, 28, 0.10)" },
  "focus": { "width": 2, "offset": 2, "color": "accent" }
}
```

Ramp steps are `[lightness, chroma as a fraction of the anchor's chroma]`, or the name of a brand colour (used exactly).

**Step 2: Verify it parses**

Run: `node -e "JSON.parse(require('fs').readFileSync('tokens.json','utf8'));console.log('ok')"`
Expected: `ok`

**Step 3: Commit**

```bash
git add tokens.json
git commit -m "feat(tokens): tokens.json source of truth"
```

---

### Task 3: Resolve colours (neutrals, ramps, roles) and check pairs

**Files:**
- Create: `tools/tokens/resolve-color.mjs`
- Test: `tools/tokens/resolve-color.test.mjs`

**Step 1: Write the failing test**

```js
// tools/tokens/resolve-color.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { resolveColor } from './resolve-color.mjs';
import { contrast, hexToOklch } from './color.mjs';

const tokens = JSON.parse(fs.readFileSync(new URL('../../tokens.json', import.meta.url)));
const near = (a, b, d = 2) => [1, 3, 5].every(i => Math.abs(parseInt(a.slice(i, i + 2), 16) - parseInt(b.slice(i, i + 2), 16)) <= d);

test('surfaces sit at Paper hue and match the approved values', () => {
  const { neutral } = resolveColor(tokens.color);
  for (const [k, hex] of Object.entries({ wash: '#F6F3EC', panel: '#EFEBDF', line: '#E4DFD3', lineStrong: '#D0CABC', decor: '#C3BDB0' })) {
    assert.ok(near(neutral[k], hex), `${k} ${neutral[k]} vs ${hex}`);
  }
});

test('each text step passes its target on every surface it may sit on', () => {
  const { neutral } = resolveColor(tokens.color);
  for (const [name, spec] of Object.entries(tokens.color.neutral.text)) {
    for (const s of spec.on) {
      const ratio = contrast(neutral[name], neutral[s]);
      assert.ok(ratio >= (spec.contrast ?? 4.5), `${name} on ${s}: ${ratio.toFixed(2)}`);
    }
  }
  assert.ok(near(neutral.subtle, '#6B6961'), neutral.subtle);
  assert.ok(near(neutral.muted, '#55524D'), neutral.muted);
});

test('ramps keep the exact brand anchors and their hue', () => {
  const { ramps } = resolveColor(tokens.color);
  assert.equal(ramps.green['700'], '#1E6B3A');
  assert.equal(ramps.sky['300'], '#8FCDF4');
  assert.ok(Math.abs(hexToOklch(ramps.red['800'])[2] - hexToOklch('#E4481C')[2]) < 3);
  for (const [k, hex] of Object.entries({ 'sky.50': '#EFF8FE', 'green.100': '#BDDAC3', 'green.900': '#064A22', 'red.700': '#B02C00', 'red.800': '#802104', 'yellow.700': '#A36E0D' })) {
    const [f, s] = k.split('.');
    assert.ok(near(ramps[f][s], hex), `${k} ${ramps[f][s]} vs ${hex}`);
  }
});

test('tag text passes on the tag tint', () => {
  const { roles, ramps } = resolveColor(tokens.color);
  assert.ok(contrast(roles.tagText, ramps.red['50']) >= 4.6);
});

test('a failing pair is reported', () => {
  const bad = structuredClone(tokens.color);
  bad.pairs.push(['#FFFFFF', 'brand.sunRed', 4.5]);
  const { failures } = resolveColor(bad);
  assert.equal(failures.length, 1);
  assert.match(failures[0], /brand.sunRed/);
});
```

**Step 2: Run it to see it fail**

Run: `node --test tools/tokens/resolve-color.test.mjs`
Expected: FAIL, module not found.

**Step 3: Implement**

```js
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
```

**Step 4: Run the test**

Run: `node --test tools/tokens/resolve-color.test.mjs`
Expected: 5 passing. If a `near()` assertion misses by more than 2 per channel, the maths differs from the design's Python; fix the maths, don't widen the tolerance.

**Step 5: Commit**

```bash
git add tools/tokens/resolve-color.mjs tools/tokens/resolve-color.test.mjs
git commit -m "feat(tokens): resolve neutrals, brand ramps and roles with contrast checks"
```

---

### Task 4: Type scale and fluid sizes

**Files:**
- Create: `tools/tokens/scale.mjs`
- Test: `tools/tokens/scale.test.mjs`

**Step 1: Write the failing test**

```js
// tools/tokens/scale.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { steps, fluid } from './scale.mjs';

test('1.25 on 17 gives the approved px steps', () => {
  assert.deepEqual(steps({ base: 17, ratio: 1.25, floor: 12, from: -2, to: 6 }),
    { '-2': 12, '-1': 14, '0': 17, '1': 21, '2': 27, '3': 33, '4': 42, '5': 52, '6': 65 });
});

test('fluid size hits the phone value at 360 and the desktop value at 1240', () => {
  const f = fluid({ min: 35, max: 42, from: 360, to: 1240 });
  assert.ok(Math.abs(f.at(360) - 35) < 0.01);
  assert.ok(Math.abs(f.at(1240) - 42) < 0.01);
  assert.match(f.css, /^clamp\(2\.1875rem, [\d.]+rem \+ [\d.]+vw, 2\.625rem\)$/);
});
```

**Step 2: Run it to see it fail**

Run: `node --test tools/tokens/scale.test.mjs`
Expected: FAIL, module not found.

**Step 3: Implement**

```js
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
```

**Step 4: Run the test**

Run: `node --test tools/tokens/scale.test.mjs`
Expected: 2 passing.

**Step 5: Commit**

```bash
git add tools/tokens/scale.mjs tools/tokens/scale.test.mjs
git commit -m "feat(tokens): 1.25 type scale and fluid clamp sizes"
```

---

### Task 5: Hero measurement with fontkit

**Files:**
- Create: `tools/tokens/fonts/Gabarito-VariableFont_wght.ttf`, `tools/tokens/fonts/OFL.txt` (copied from the brand folder; measurement only, OFL permits redistribution)
- Create: `tools/tokens/hero.mjs`
- Test: `tools/tokens/hero.test.mjs`

**Step 1: Copy the font**

```bash
mkdir -p tools/tokens/fonts
cp ~/Documents/GitHub/DaylightStation/__docs/assets/branding/Gabarito-VariableFont_wght.ttf tools/tokens/fonts/
cp ~/Documents/GitHub/DaylightStation/__docs/assets/branding/OFL.txt tools/tokens/fonts/
```

(fontkit cannot apply variation axes to WOFF2, so the browser woff2 from `@fontsource-variable/gabarito` can't be measured directly. Both are Gabarito 1.000 with identical advances.)

**Step 2: Write the failing test**

```js
// tools/tokens/hero.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { measureHero } from './hero.mjs';

test('hero lines measure as Chrome lays them out', () => {
  const [l1, l2] = measureHero({ lines: ['Run your life', 'from your own server.'], weight: 800, tracking: -0.025 });
  assert.ok(Math.abs(l1 - 5.332) < 0.005, `l1 ${l1}`);
  assert.ok(Math.abs(l2 - 9.220) < 0.005, `l2 ${l2}`);
});
```

**Step 3: Run it to see it fail**

Run: `node --test tools/tokens/hero.test.mjs`
Expected: FAIL, module not found.

**Step 4: Implement**

```js
// tools/tokens/hero.mjs
// Width of each hero line in em, as the browser lays it out: kerned advances plus
// CSS letter-spacing after every character. fontkit is pure JS, so this runs on Amplify.
import * as fontkit from 'fontkit';

const FONT = new URL('./fonts/Gabarito-VariableFont_wght.ttf', import.meta.url).pathname;

export function measureHero({ lines, weight, tracking }) {
  const font = fontkit.openSync(FONT).getVariation({ wght: weight });
  return lines.map(s => {
    const run = font.layout(s);
    const adv = run.positions.reduce((w, p) => w + p.xAdvance, 0);
    return adv / font.unitsPerEm + tracking * [...s].length;
  });
}
```

**Step 5: Run the test**

Run: `node --test tools/tokens/hero.test.mjs`
Expected: PASS.

**Step 6: Commit**

```bash
git add tools/tokens/fonts tools/tokens/hero.mjs tools/tokens/hero.test.mjs
git commit -m "feat(tokens): measure the hero lines with fontkit"
```

---

### Task 6: Icon helper with the stroke rule

**Files:**
- Create: `tools/tokens/icons.mjs`
- Create: `assets/icons/custom/.gitkeep`
- Test: `tools/tokens/icons.test.mjs`

**Step 1: Write the failing test**

```js
// tools/tokens/icons.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { strokeFor, icon } from './icons.mjs';

const rule = [[20, 2], [28, 1.75], [9999, 1.5]];

test('optical stroke steps', () => {
  assert.deepEqual([16, 20, 24, 28, 32, 44].map(s => strokeFor(s, rule)), [2, 2, 1.75, 1.75, 1.5, 1.5]);
});

test('icon renders sized, stroked, hidden from screen readers', () => {
  const svg = icon('device-tv', { size: 32, rule, cls: 'x' });
  assert.match(svg, /^<svg class="x" width="32" height="32" viewBox="0 0 24 24"/);
  assert.match(svg, /stroke-width="1.5"/);
  assert.match(svg, /aria-hidden="true"/);
  assert.doesNotMatch(svg, /stroke="none"/);
});

test('a labelled icon is an image with a name', () => {
  assert.match(icon('brand-github', { size: 20, rule, label: 'GitHub' }), /role="img" aria-label="GitHub"/);
});

test('unknown names and off-scale sizes throw', () => {
  assert.throws(() => icon('no-such-icon', { size: 20, rule }), /unknown icon/);
  assert.throws(() => icon('device-tv', { size: 28, rule, sizes: [16, 20, 24, 32, 44] }), /size 28/);
});
```

**Step 2: Run it to see it fail**

Run: `node --test tools/tokens/icons.test.mjs`
Expected: FAIL, module not found.

**Step 3: Implement**

```js
// tools/tokens/icons.mjs
// Tabler Icons (MIT) outline set, plus assets/icons/custom/ drawn to Tabler's rules.
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const DIRS = [path.join(root, 'assets/icons/custom'), path.join(root, 'node_modules/@tabler/icons/icons/outline')];

export const strokeFor = (size, rule) => rule.find(([max]) => size <= max)[1];

export function icon(name, { size, rule, cls = '', label, sizes }) {
  if (sizes && !sizes.includes(size)) throw new Error(`icon ${name}: size ${size} is not on the scale ${sizes.join('/')}`);
  const file = /^[a-z0-9-]+$/.test(name || '') && DIRS.map(d => path.join(d, `${name}.svg`)).find(f => fs.existsSync(f));
  if (!file) throw new Error(`unknown icon "${name}" (see https://tabler.io/icons)`);
  const inner = fs.readFileSync(file, 'utf8').replace(/^[\s\S]*?>/, '').replace(/<\/svg>\s*$/, '')
    .replace(/<path stroke="none"[^>]*\/>/, '').replace(/\s+/g, ' ').trim();
  const a11y = label ? `role="img" aria-label="${label}"` : 'aria-hidden="true"';
  return `<svg class="${cls}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${strokeFor(size, rule)}" stroke-linecap="round" stroke-linejoin="round" ${a11y}>${inner}</svg>`;
}
```

**Step 4: Run the test**

Run: `node --test tools/tokens/icons.test.mjs`
Expected: 4 passing.

**Step 5: Commit**

```bash
git add tools/tokens/icons.mjs tools/tokens/icons.test.mjs assets/icons/custom/.gitkeep
git commit -m "feat(tokens): icon helper with the optical stroke rule"
```

---

### Task 7: Emitters and the generator

**Files:**
- Create: `tools/tokens/emit.mjs`, `tools/tokens/build.mjs`
- Test: `tools/tokens/emit.test.mjs`
- Generated (committed, so review shows token changes): `assets/tokens.css`, `email/tokens.mjs`, `tokens.resolved.json`

**Step 1: Write the failing test**

```js
// tools/tokens/emit.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { resolveAll, toCss, toEmail } from './emit.mjs';

const tokens = JSON.parse(fs.readFileSync(new URL('../../tokens.json', import.meta.url)));
const all = resolveAll(tokens);

test('css declares every token the stylesheet uses', () => {
  const css = toCss(all);
  for (const v of ['--ink', '--paper', '--white', '--wash', '--panel', '--line', '--line-strong', '--decor', '--subtle', '--muted', '--strong',
    '--accent', '--on-accent', '--highlight', '--tag-bg', '--tag-text', '--sky-50', '--green-700', '--red-800',
    '--font-display', '--font-body', '--font-support', '--step--2', '--step-0', '--step-6',
    '--r-sm', '--r-md', '--r-lg', '--r-pill', '--space-1', '--space-9', '--shadow-float', '--hero-l1', '--hero-l2', '--measure']) {
    assert.match(css, new RegExp(`${v}:`), v);
  }
  assert.match(css, /@font-face\s*{[^}]*Gabarito/);
});

test('body and smaller steps are fixed, larger steps are fluid', () => {
  const css = toCss(all);
  assert.match(css, /--step-0: 1\.0625rem;/);
  assert.match(css, /--step-4: clamp\(/);
});

test('email module exports fixed px on a 16px base', async () => {
  const src = toEmail(all);
  const mod = await import('data:text/javascript,' + encodeURIComponent(src));
  assert.equal(mod.C.accent, '#1E6B3A');
  assert.equal(mod.T['0'], 16);
  assert.equal(mod.T['4'], 39);
  assert.match(mod.F.display, /Helvetica/);
});

test('resolveAll fails loudly on contrast misses', () => {
  const bad = structuredClone(tokens);
  bad.color.pairs.push(['#FFFFFF', 'brand.sunYellow', 4.5]);
  assert.throws(() => resolveAll(bad), /contrast/);
});
```

**Step 2: Run it to see it fail**

Run: `node --test tools/tokens/emit.test.mjs`
Expected: FAIL, module not found.

**Step 3: Implement `emit.mjs`**

```js
// tools/tokens/emit.mjs
import { resolveColor } from './resolve-color.mjs';
import { steps, fluid } from './scale.mjs';
import { measureHero } from './hero.mjs';

const kebab = s => s.replace(/[A-Z]/g, c => '-' + c.toLowerCase());
const rem = px => `${Math.round((px / 16) * 10000) / 10000}rem`;

export function resolveAll(t) {
  const color = resolveColor(t.color);
  if (color.failures.length) throw new Error('contrast failures:\n  ' + color.failures.join('\n  '));
  const { base, ratio, phoneRatio, floor, steps: [from, to], fluidFrom, fluidTo, emailBase } = t.type;
  const desk = steps({ base, ratio, floor, from, to });
  const phone = steps({ base, ratio: phoneRatio, floor, from, to });
  const email = steps({ base: emailBase, ratio, floor, from, to });
  const [l1, l2] = measureHero(t.hero);
  return { t, color, type: { desk, phone, email, fluidFrom, fluidTo }, hero: { l1, l2 } };
}

const FONTS = `@font-face { font-family: "Gabarito"; font-weight: 400 900; font-display: swap; src: url("/assets/fonts/gabarito-latin-wght-normal.woff2") format("woff2"); }
@font-face { font-family: "Roboto"; font-weight: 400; font-display: swap; src: url("/assets/fonts/roboto-latin-400-normal.woff2") format("woff2"); }
@font-face { font-family: "Roboto"; font-weight: 500; font-display: swap; src: url("/assets/fonts/roboto-latin-500-normal.woff2") format("woff2"); }
@font-face { font-family: "Newsreader"; font-style: italic; font-weight: 400; font-display: swap; src: url("/assets/fonts/newsreader-latin-400-italic.woff2") format("woff2"); }`;

export function toCss({ t, color, type, hero }) {
  const v = [];
  for (const [k, hex] of Object.entries(color.neutral)) v.push(`--${kebab(k)}: ${hex};`);
  for (const [k, hex] of Object.entries(color.brand)) v.push(`--brand-${kebab(k)}: ${hex};`);
  for (const [fam, s] of Object.entries(color.ramps)) for (const [n, hex] of Object.entries(s)) v.push(`--${fam}-${n}: ${hex};`);
  for (const [k, hex] of Object.entries(color.roles)) v.push(`--${kebab(k)}: ${hex};`);
  for (const [k, f] of Object.entries(t.font)) v.push(`--font-${k}: ${f.stack};`);
  for (const [n, px] of Object.entries(type.desk)) {
    v.push(`--step-${n}: ${Number(n) <= 0 ? rem(px) : fluid({ min: type.phone[n], max: px, from: type.fluidFrom, to: type.fluidTo }).css};`);
  }
  for (const [k, px] of Object.entries(t.radius)) v.push(`--r-${k}: ${px}px;`);
  t.space.forEach((px, i) => v.push(`--space-${i + 1}: ${px}px;`));
  for (const [k, px] of Object.entries(t.layout)) v.push(`--${k}: ${px}px;`);
  v.push(`--shadow-float: ${t.shadow.float};`);
  v.push(`--focus: ${t.focus.width}px solid var(--accent);`, `--focus-offset: ${t.focus.offset}px;`);
  v.push(`--hero-w: min(100vw - ${t.hero.gutter}px, ${t.hero.measure}px);`);
  v.push(`--hero-l1: ${hero.l1.toFixed(4)};`, `--hero-l2: ${hero.l2.toFixed(4)};`);
  return `/* Generated by tools/tokens/build.mjs from tokens.json. Do not edit. */\n${FONTS}\n:root {\n  ${v.join('\n  ')}\n}\n`;
}

export function toEmail({ t, color, type }) {
  const C = { ...color.neutral, ...color.roles, ...Object.fromEntries(Object.entries(color.brand).map(([k, x]) => [k, x])) };
  const F = Object.fromEntries(Object.entries(t.font).map(([k, f]) => [k, f.emailStack]));
  return `// Generated by tools/tokens/build.mjs from tokens.json. Do not edit.
export const C = ${JSON.stringify(C, null, 2)};
export const F = ${JSON.stringify(F, null, 2)};
export const T = ${JSON.stringify(type.email, null, 2)};
export const R = ${JSON.stringify(t.radius, null, 2)};
export const RAMPS = ${JSON.stringify(color.ramps, null, 2)};
`;
}
```

**Step 4: Implement `build.mjs`**

```js
// tools/tokens/build.mjs
// tokens.json -> assets/tokens.css, email/tokens.mjs, tokens.resolved.json, fonts into assets/fonts.
import fs from 'node:fs';
import path from 'node:path';
import { resolveAll, toCss, toEmail } from './emit.mjs';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const tokens = JSON.parse(fs.readFileSync(path.join(root, 'tokens.json'), 'utf8'));

let all;
try { all = resolveAll(tokens); } catch (e) { console.error('tokens: ' + e.message); process.exit(1); }

fs.writeFileSync(path.join(root, 'assets/tokens.css'), toCss(all));
fs.writeFileSync(path.join(root, 'email/tokens.mjs'), toEmail(all));
fs.writeFileSync(path.join(root, 'tokens.resolved.json'), JSON.stringify({ color: all.color, type: all.type, hero: all.hero }, null, 2) + '\n');

const FONTS = [
  ['@fontsource-variable/gabarito/files/gabarito-latin-wght-normal.woff2', 'gabarito-latin-wght-normal.woff2'],
  ['@fontsource/roboto/files/roboto-latin-400-normal.woff2', 'roboto-latin-400-normal.woff2'],
  ['@fontsource/roboto/files/roboto-latin-500-normal.woff2', 'roboto-latin-500-normal.woff2'],
  ['@fontsource/newsreader/files/newsreader-latin-400-italic.woff2', 'newsreader-latin-400-italic.woff2'],
];
for (const [from, to] of FONTS) fs.copyFileSync(path.join(root, 'node_modules', from), path.join(root, 'assets/fonts', to));
console.log(`tokens: hero ${all.hero.l1.toFixed(3)} / ${all.hero.l2.toFixed(3)} em, ${Object.keys(all.color.neutral).length} neutrals`);
```

**Step 5: Run the tests and the generator**

Run: `node --test tools/tokens/ && npm run tokens`
Expected: all tests pass; `tokens: hero 5.332 / 9.220 em, 11 neutrals`. Check `email/tokens.mjs` `T` has `"4": 39`.

**Step 6: Ignore the copied fonts, keep the generated text files**

Add to `.gitignore`:

```
assets/fonts/*.woff2
!assets/fonts/roboto-condensed-600.woff2
```

(The Roboto Condensed exception goes in Task 11.)

**Step 7: Commit**

```bash
git add tools/tokens/emit.mjs tools/tokens/emit.test.mjs tools/tokens/build.mjs assets/tokens.css email/tokens.mjs tokens.resolved.json .gitignore
git commit -m "feat(tokens): generator writes CSS, email constants and resolved JSON"
```

---

### Task 8: Run the generator in the site build, add placeholders for icons

**Files:**
- Modify: `build.mjs:1-10` (imports, STATIC), `build.mjs:27-35` (replace `tabler()`), `build.mjs:~425` (placeholder pass)

**Step 1: Run the generator before copying**

At the top of `build.mjs`, after the imports:

```js
import { icon } from './tools/tokens/icons.mjs';
execFileSync(process.execPath, [path.join(path.dirname(new URL(import.meta.url).pathname), 'tools/tokens/build.mjs')], { stdio: 'inherit' });
const TOKENS = JSON.parse(fs.readFileSync(new URL('./tokens.json', import.meta.url), 'utf8'));
```

`execFileSync` throws on a non-zero exit, so a contrast failure stops the build.

**Step 2: Replace `tabler()` with the shared helper**

Replace the `TABLER` constant and `function tabler(name, cls) {...}` with:

```js
// Icons: Tabler (MIT) or assets/icons/custom, sized from the icon table (design 3.8).
function tabler(name, cls, size = 20, label) {
  try { return icon(name, { size, cls, label, rule: TOKENS.icon.stroke, sizes: TOKENS.icon.sizes }); }
  catch (e) { fail(e.message); }
}
```

Then pass sizes at the call sites: kit icon `tabler(k.icon, 'hw-kit-icon', 32)` (24 on phones is CSS), copy-link `tabler('link', 'hw-kit-link-icon', 16)`, cables `tabler('plug-connected', 'hw-cables-icon', 32)`, social `tabler(icon, 'social-icon', 20)`.

**Step 3: Expand `<i data-icon>` placeholders in every built page**

In the loop that replaces `<!-- social -->`, add:

```js
const next = html.replace('<!-- social -->', () => social).replace('<!-- exits -->', () => EXITS)
  .replace(/<i data-icon="([a-z0-9-]+)" data-size="(\d+)"(?: class="([^"]*)")?(?: data-label="([^"]*)")?><\/i>/g,
    (_, n, s, c = '', l) => tabler(n, c, Number(s), l));
```

**Step 4: Verify**

Run: `node build.mjs && grep -c 'stroke-width="1.5"' dist/hardware/index.html`
Expected: build succeeds; the count is above 0 (kit icons at 32px).

**Step 5: Commit**

```bash
git add build.mjs
git commit -m "build: run the token generator first and size every icon from the table"
```

---

### Task 9: Stylesheet lint (failing until the migration ends)

**Files:**
- Create: `tools/tokens/lint.test.mjs`

**Step 1: Write the lint**

```js
// tools/tokens/lint.test.mjs
// styles.css may only use tokens: no hex colours, no raw radii, no raw font sizes.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const css = fs.readFileSync(new URL('../../styles.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const lines = css.split('\n').map((l, i) => [i + 1, l]);
const offenders = re => lines.filter(([, l]) => re.test(l)).map(([n, l]) => `${n}: ${l.trim()}`);

test('no hex colours outside tokens', () => {
  assert.deepEqual(offenders(/#[0-9a-fA-F]{3,8}\b/), []);
});
test('no rgb()/rgba() outside tokens', () => {
  assert.deepEqual(offenders(/rgba?\(/), []);
});
test('radii come from --r-*', () => {
  assert.deepEqual(offenders(/border-radius:(?!\s*(?:var\(--r-|0\b|50%))/), []);
});
test('font sizes come from --step-*', () => {
  assert.deepEqual(offenders(/font-size:(?!\s*(?:var\(--step-|min\(var\(--step-|calc\(var\(--hero-w\)|inherit|100%))/), []);
  assert.deepEqual(offenders(/font:\s*[^;]*\b\d+(\.\d+)?px/), []);
});
test('no old faces', () => {
  assert.deepEqual(offenders(/Iowan|Palatino|Roboto Condensed|--serif|--brand\b/), []);
});
test('no shadows except the float token', () => {
  assert.deepEqual(offenders(/box-shadow:(?!\s*(?:var\(--shadow-float\)|0 0 0 \d+px var\(--|inset 0 0 0 1px var\(--|none))/), []);
});
test('no filter hovers', () => {
  assert.deepEqual(offenders(/filter:\s*brightness/), []);
});
```

**Step 2: Run it to see it fail**

Run: `node --test tools/tokens/lint.test.mjs`
Expected: FAIL with long offender lists. That list is the migration checklist for Tasks 11–14.

**Step 3: Commit (red test, on purpose)**

```bash
git add tools/tokens/lint.test.mjs
git commit -m "test: stylesheet token lint (fails until the migration lands)"
```

---

### Task 10: Screenshot helper and baseline

**Files:**
- Create: `tools/shoot.sh`

**Step 1: Write it**

```bash
#!/bin/zsh
# Usage: tools/shoot.sh <label>. Serves dist/ and screenshots key pages at phone and desktop widths.
set -e
LABEL=${1:-now}; OUT=/tmp/dayside-shots/$LABEL; mkdir -p $OUT
CH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
cd "$(dirname $0)/../dist"
python3 -m http.server 8765 >/dev/null 2>&1 & SRV=$!; trap "kill $SRV" EXIT; sleep 1
for page in "" hardware/ privacy tos; do
  name=${page:-home}; name=${name%/}
  "$CH" --headless=new --hide-scrollbars --virtual-time-budget=4000 --window-size=1440,3000 --screenshot=$OUT/$name-1440.png "http://localhost:8765/$page" 2>/dev/null
  # phones: an iframe, because headless windows will not go under ~500px
  print "<body style=margin:0><iframe src='http://localhost:8765/$page' style='width:390px;height:3000px;border:0'></iframe>" > /tmp/dayside-shots/frame.html
  "$CH" --headless=new --hide-scrollbars --allow-file-access-from-files --virtual-time-budget=5000 --window-size=420,3000 --screenshot=$OUT/$name-390.png file:///tmp/dayside-shots/frame.html 2>/dev/null
done
ls $OUT
```

Note: `privacy` and `tos` are served by Amplify rewrites; locally use `privacy.html` and `tos.html` if the bare paths 404.

**Step 2: Baseline**

Run: `chmod +x tools/shoot.sh && node build.mjs && tools/shoot.sh before`
Expected: 8 PNGs in `/tmp/dayside-shots/before/`. Open two of them to check they rendered.

**Step 3: Commit**

```bash
git add tools/shoot.sh
git commit -m "tools: screenshot helper for before/after checks"
```

---

### Task 11: Fonts and base type

**Files:**
- Modify: `styles.css:1-27` (font-face, `:root`, `body`), `index.html:58-59`, `privacy.html`, `tos.html`, the hardware page head in `build.mjs` (search `roboto-condensed-600.woff2` in all four)
- Delete: `assets/fonts/roboto-condensed-600.woff2`, `assets/fonts/RobotoCondensed-LICENSE.txt` (check `email/` and `assets/areas/` don't reference them first: `grep -rn roboto-condensed --include=*.html --include=*.mjs --include=*.css .`)
- Create: `assets/fonts/LICENSES.md`

**Step 1: Replace the head links in each page**

```html
<link rel="preload" href="/assets/fonts/gabarito-latin-wght-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/assets/fonts/roboto-latin-400-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/assets/tokens.css">
<link rel="stylesheet" href="/styles.css">
```

**Step 2: Replace `styles.css` lines 1–27** (the `@font-face`, `:root` and `body` rules) with:

```css
/* Values come from assets/tokens.css (generated from tokens.json). See docs/plans/2026-12-15-marketing-style-playbook-design.md. */
* { box-sizing: border-box; }
html { scroll-behavior: smooth; }
body { margin: 0; background: var(--paper); color: var(--ink); font: var(--step-0)/1.55 var(--font-body); }
img { max-width: 100%; height: auto; display: block; }
a { color: inherit; }
:focus-visible { outline: var(--focus); outline-offset: var(--focus-offset); }
h1, h2, h3, h4 { font-family: var(--font-display); text-wrap: balance; }
p, li { text-wrap: pretty; }
```

Remove the `.gitignore` exception for `roboto-condensed-600.woff2`.

**Step 3: Font licences**

`assets/fonts/LICENSES.md`: one line each for Gabarito, Roboto, Newsreader (SIL Open Font License 1.1, with the upstream copyright line from each package's `LICENSE` file), and a pointer to `node_modules/@fontsource*/LICENSE` for full text. Add the same three plus Tabler Icons (MIT) and fontkit (MIT) to a footer-linked `licenses.html`. Copy `privacy.html`'s structure, and add it to `STATIC` and the sitemap list in `build.mjs`.

**Step 4: Build and look**

Run: `node build.mjs && tools/shoot.sh fonts`
Expected: build passes. Screenshots show Roboto body text; headings in Gabarito, still at their old sizes (next task).

**Step 5: Commit**

```bash
git add -A styles.css index.html privacy.html tos.html build.mjs assets/fonts licenses.html .gitignore
git commit -m "style: brand fonts from tokens, Roboto Condensed removed"
```

---

### Task 12: Headings, hero and nav lockup

**Files:**
- Modify: `styles.css` (`.brand`, `.hero h1`, `.hero h1 .l1/.l2`, `.lede`, `section h2`, `.tile h3`, `.steps h3`, `.num`, `.hw-head h1`, `.hw-space-head h2`, `.hw-row h4`, `.exit h2`, `.doc h1`, `.doc h2`, `.hw-kit-head h3`, `.hw-cables h2`, `.hw-pick`, `.hw-tag`, `.hw-base`)
- Modify: `index.html:63` (brand link), and the same nav markup in `privacy.html`, `tos.html`, `build.mjs` hardware page

**Step 1: Nav uses the lockup artwork** (brand guide: never retype the name)

```html
<a class="brand" href="/"><img src="/assets/logo-lockup.svg" width="190" height="32" alt="Dayside Station"></a>
```

```css
.brand { display: flex; align-items: center; text-decoration: none; }
.brand img { height: 32px; width: auto; }
@media (max-width: 560px) { .brand img { height: 28px; } }
```

Check `assets/logo-lockup.svg`'s viewBox ratio and set `width` to match `height` 32.

**Step 2: Hero** (design 3.3)

```css
.hero h1 { font-family: var(--font-display); font-weight: 800; letter-spacing: -0.025em; margin: 0 0 var(--space-5); }
.hero h1 .l1, .hero h1 .l2 { display: block; white-space: nowrap; }
.hero h1 .l1 { font-size: calc(var(--hero-w) / var(--hero-l1)); line-height: 1.0; }
.hero h1 .l2 { font-size: calc(var(--hero-w) / var(--hero-l2)); line-height: 1.08; }
.lede { max-width: var(--measure); margin: 0 auto var(--space-6); color: var(--muted); font-size: var(--step-1); line-height: 1.5; }
```

**Step 3: Heading ladder.** Map every heading rule (`grep -n "var(--serif)" styles.css` lists them):

| Selector | New `font` |
|---|---|
| `section h2`, `.hw-head h1`, `.doc h1` | `800 var(--step-4)/1.1 var(--font-display)`; `letter-spacing: -0.015em` |
| `.hw-space-head h2`, `.exit h2` | `800 var(--step-3)/1.15 var(--font-display)` |
| `.tile h3`, `.steps h3`, `.doc h2` | `600 var(--step-2)/1.2 var(--font-display)` |
| `.hw-row h4` | `600 var(--step-0)/1.25 var(--font-display)` |
| `.num` | `800 var(--step-5)/1 var(--font-display)`; `color: var(--decor)` |
| `.hw-kit-head h3`, `.hw-cables h2`, `.hw-pick` | `700 var(--step--2)/1.3 var(--font-display)`; `letter-spacing: .08em; text-transform: uppercase` |
| `.hw-tag`, `.hw-base` | `700 var(--step--2)/1 var(--font-display)`; `letter-spacing: .06em` |

Font sizes that sit between steps move to the nearest step (15/15.5/16 → `--step-0` or `--step--1`; 12.5/13 → `--step--1`; 10/11 → `--step--2`). Remove every `@media` font-size override that only restated a size; fluid steps cover phones now.

**Step 4: Build, screenshot, check the hero**

Run: `node build.mjs && tools/shoot.sh headings`
Expected: the two hero lines are the same width at 390 and 1440 (check by eye in the PNGs; they should line up within a pixel or two). The nav shows the lockup.

**Step 5: Commit**

```bash
git add styles.css index.html privacy.html tos.html build.mjs
git commit -m "style: Gabarito heading ladder, balanced hero, lockup in the nav"
```

---

### Task 13: Colour

**Files:**
- Modify: `styles.css` (every hex and rgba; `node --test tools/tokens/lint.test.mjs` lists them)

**Step 1: Map every colour**

| Old | New |
|---|---|
| `var(--tile)`, `#fff`, `#ffffff` | `var(--white)` |
| `var(--muted)` (was `#5d625a`) | `var(--muted)` (now generated) |
| `#efebe1` (kit, exit bg) | `var(--panel)` |
| `#e2dccd` (kit, exit border) | `var(--line-strong)` |
| `#e7eedf` / `#cfdcc3` (base kit) | `var(--green-100)` mixed: use `background: color-mix(in oklch, var(--green-100) 35%, var(--white))` and `border-color: var(--green-100)` |
| `#c9c4b6` (numerals, step icons) | `var(--decor)` |
| `#a8a396` (`.hw-eg` captions) | `var(--subtle)` |
| `#d6cfbd` (dashed cables) | `var(--line-strong)` |
| `#8a5a12` / `#e6d3ad` / `#fbf3e2` (adapter tag) | `var(--yellow-700)` / `var(--yellow-100)` border / `var(--white)`. Check `--yellow-700` on white passes 4.5 by adding `["yellow.700", "white", 4.5]` to `tokens.json` pairs; if it fails, use `var(--strong)` text and keep the yellow border |
| `.hw-tag` default | text `var(--muted)`, border `var(--line)`, bg `var(--paper)` |
| `.hw-row.optional .hw-tag` (ink pill) | bg `var(--ink)`, text `var(--white)` |
| "New"-style highlight tags (if any) | bg `var(--tag-bg)`, text `var(--tag-text)` |
| `#111` (device frame) | `var(--ink)` |
| `--accent` olive uses | `var(--accent)` (now Deep Green); text on it `var(--on-accent)` |
| `--sky-top` / `--sky-low` gradient | `linear-gradient(180deg, var(--sky-200), var(--sky-50))` |
| `rgba(255,255,255,.55)` cloud highlights | `color-mix(in srgb, var(--white) 55%, transparent)` |
| `.hw-tag.adapter` `cursor: help` | keep |

**Step 2: Run the colour lints**

Run: `node --test tools/tokens/lint.test.mjs 2>&1 | grep -A3 "hex\|rgb"`
Expected: the hex and rgb tests pass (others may still fail).

**Step 3: Build and look**

Run: `node build.mjs && tools/shoot.sh colour`
Expected: the hardware page panels are still beige, the accent is Deep Green, and the captions are readable.

**Step 4: Commit**

```bash
git add styles.css tokens.json tokens.resolved.json assets/tokens.css email/tokens.mjs
git commit -m "style: colours from tokens (Deep Green accent, warm neutrals)"
```

---

### Task 14: Shape: radii, borders, shadows, focus, hover

**Files:**
- Modify: `styles.css`

**Step 1: Radii** (design 3.5)

| Old | New |
|---|---|
| 999px | `var(--r-pill)` |
| 28px (sky), 22px (screen), 20px (tiles, plan), 18px (kits, exits, cables), 16px (menu, domain) | `var(--r-lg)` |
| 14px (`.hw-row`), 12px (tile img, cable link, mobile menu toggle), 10px (screen img, menu items) | `var(--r-md)` |
| 9px (`.hw-photo`), 6px (cable img) | `var(--r-sm)` |

Then check nesting: `.tile img` sits inside a 16px card with 20px padding: inner `var(--r-sm)` (16 − 20 < 0 → smallest step). `.hw-photo` inside `.hw-row` (r-md 10, padding 10–12) → `var(--r-sm)`.

**Step 2: Borders**

- White cards on Paper (`.tile`, `.hw-row`, `.domain`, `.button`, `.plan`, cable links): `1px solid var(--line)`.
- Panels and fields (`.hw-kit`, `.exit`, `.hw-search input`, `.hw-room select`, `.exit-form input`): `1px solid var(--line-strong)`.
- `.hw-cables`: `1.5px dashed var(--line-strong)`.

**Step 3: Shadows, focus, hover**

- `.screen` box-shadow → remove (it is a card-like figure); `.nav nav` mobile menu → `box-shadow: var(--shadow-float)`.
- Delete per-element `outline: 2px solid var(--accent)` focus rules (the global `:focus-visible` from Task 11 covers them); keep `border-color: transparent` where it was paired.
- `.button:hover`, `.exit-form button:hover`: replace `filter: brightness(...)` with `background: var(--green-900); border-color: var(--green-900);` for primary, `border-color: var(--line-strong)` for secondary.
- `.hw-kit.hw-target` highlight: `box-shadow: 0 0 0 3px var(--accent)` stays (the lint allows `0 0 0 Npx var(--`).

**Step 4: Spacing pass.** Replace raw paddings, margins and gaps that are on the 4px scale with `var(--space-N)` where it reads clearly; leave one-off optical nudges (`-4px`, `top: -4px`). Section padding: `.areas, .how` `padding-top: var(--space-8)` (64), phones `var(--space-7)` (48).

**Step 5: Lint is green**

Run: `node --test tools/`
Expected: every test passes, including `lint.test.mjs`.

**Step 6: Build, screenshot, compare**

Run: `node build.mjs && tools/shoot.sh shape`
Compare `/tmp/dayside-shots/before/*` with `/tmp/dayside-shots/shape/*`. Expected: same layout; corners tidier; no card shadows; the mobile menu still floats.

**Step 7: Commit**

```bash
git add styles.css
git commit -m "style: radius, border, shadow and focus rules from tokens"
```

---

### Task 15: Icons on the static pages

**Files:**
- Modify: `index.html:83-90` (8 domain icons), `index.html:151-166` (4 step icons), `styles.css` (`.domain svg`, `.step-icon`, `.hw-kit-icon`, `.hw-cables-icon`, `.social-icon`, `.hw-pill svg`, `.hw-space-head h2 svg`)

**Step 1: Replace each inline SVG with a placeholder**

The inline SVGs don't record their Tabler names. Recover them by matching each icon's first path against the installed set:

```bash
for f in node_modules/@tabler/icons/icons/outline/*.svg; do
  d=$(grep -o 'd="[^"]*"' $f | head -1); grep -qF "$d" index.html && echo "$(basename $f .svg)"
done
```

Then, for example:

```html
<a class="domain" href="#media"><i data-icon="movie" data-size="32"></i><span>Media</span></a>
...
<div class="step-head"><span class="num">1</span><i data-icon="server-2" data-size="44" class="step-icon"></i></div>
```

(Use the names the loop prints; `movie` and `server-2` above are examples.)

**Step 2: CSS sizes follow the table, colours follow the roles**

```css
.domain svg { color: var(--accent); }
.step-icon { color: var(--decor); }
.hw-kit-icon, .hw-cables-icon { color: var(--accent); }
.social-icon { color: var(--muted); }
@media (max-width: 420px) { .domain svg { width: 24px; height: 24px; stroke-width: 1.75; } }
```

Delete every other `width`/`height`/`stroke-width` rule on icons (the build sets them). Exception: the phone domain override above. It's the one place a CSS size change needs the matching stroke-width; note it with a comment.

**Step 3: Verify**

Run: `node build.mjs && grep -c 'data-icon' dist/index.html`
Expected: `0` (all expanded). `grep -c 'stroke-width="1.5"' dist/index.html` → 12.

**Step 4: Screenshot and commit**

Run: `tools/shoot.sh icons`

```bash
git add index.html styles.css
git commit -m "style: icons from the shared helper, sized and stroked by the table"
```

---

### Task 16: Illustration palette lint and Wellness

**Files:**
- Create: `tools/tokens/illo.test.mjs`
- Modify: `assets/areas/wellness.svg`

**Step 1: Write the lint**

```js
// tools/tokens/illo.test.mjs
// Every colour in an illustration must be a token: brand, ramp step, neutral, or white.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = new URL('../../', import.meta.url).pathname;
const resolved = JSON.parse(fs.readFileSync(path.join(root, 'tokens.resolved.json'), 'utf8'));
const allowed = new Set(['#FFFFFF',
  ...Object.values(resolved.color.brand), ...Object.values(resolved.color.neutral), ...Object.values(resolved.color.roles),
  ...Object.values(resolved.color.ramps).flatMap(Object.values)].map(h => h.toUpperCase()));
const norm = h => (h.length === 4 ? '#' + [...h.slice(1)].map(c => c + c).join('') : h).toUpperCase();
const files = [...fs.readdirSync(path.join(root, 'assets/areas')).map(f => `assets/areas/${f}`), 'assets/household-floorplan.svg', 'assets/household-os.svg']
  .filter(f => f.endsWith('.svg'));

for (const f of files) {
  test(`${f} uses only token colours`, () => {
    const svg = fs.readFileSync(path.join(root, f), 'utf8').replace(/<style>[\s\S]*?<\/style>/, '');
    const bad = [...new Set((svg.match(/#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b/g) || []).map(norm))].filter(h => !allowed.has(h));
    assert.deepEqual(bad, []);
  });
  test(`${f} labels use Gabarito`, () => {
    const svg = fs.readFileSync(path.join(root, f), 'utf8');
    assert.doesNotMatch(svg, /Roboto Condensed/);
  });
}
```

**Step 2: Run it to see it fail**

Run: `node --test tools/tokens/illo.test.mjs`
Expected: FAIL for all 10 files.

**Step 3: Recolour Wellness** with the reference mapping (design 3.7 table). Exact replacements in `assets/areas/wellness.svg`:

| Element | Old | New |
|---|---|---|
| background rect | `#f4f6fa` | `#EFF8FE` (`sky.50`) |
| floor line | `#c4cfdd` | `#BDDAC3` (`green.100`) |
| TV body, stand | `#26364c` | `#1D1F1C` (ink) |
| picture sky | `#afc5dc` | `#8FCDF4` |
| picture sun | `#ffe19d` | `#FFAE1A` |
| hills | `#506d92` | `#2F8A4E` |
| foreground (`m75 82 40-15 45 14v5H75z`) | `#365b86` | `#1E6B3A` |
| bike strokes (`<g ... stroke="#365b86" stroke-width="3.5"`) | `#365b86` | `green.900` |
| rider head and body | `#a24c32` | `red.800` |
| title text | `#202e41` | `#1D1F1C` |
| target dashes | `#8896a8` | `subtle` |
| HR curve (`M180 67q...`) | `#365b86` | `yellow.700` |
| "HR target" | `#4b5768` | `muted` |
| Playing, Resumes rects | `#365b86` | `#FFAE1A`, with text `fill="#1D1F1C"` |
| Paused rect | `#a24c32` | `red.700`, text stays white |
| frame border | `#c9d1da` | `sky.200` |

Use the hex values from `tokens.resolved.json` for the named steps. Move the button text fills onto each `<text>` (the `<g fill="#fff">` wrapper no longer fits all three).

**Step 4: Re-typeset the labels.** Write `tools/illo/embed-font.py`:

```python
#!/usr/bin/env python3
"""Replace an SVG's embedded fonts with a Gabarito subset of the characters it uses.
Usage: python3 tools/illo/embed-font.py assets/areas/wellness.svg
Needs: pip install fonttools brotli"""
import base64, re, subprocess, sys, tempfile, os
svg_path = sys.argv[1]
svg = open(svg_path).read()
text = ''.join(re.findall(r'>([^<>]+)</text>', svg)) + ''.join(re.findall(r'>([^<>]+)</tspan>', svg))
chars = ''.join(sorted(set(text)))
font = os.path.join(os.path.dirname(__file__), '../tokens/fonts/Gabarito-VariableFont_wght.ttf')
with tempfile.TemporaryDirectory() as d:
    out = os.path.join(d, 'g.woff2')
    subprocess.run(['pyftsubset', font, f'--text={chars}', '--flavor=woff2', f'--output-file={out}', '--layout-features=kern'], check=True)
    b64 = base64.b64encode(open(out, 'rb').read()).decode()
face = f"@font-face {{ font-family: 'Gabarito'; font-weight: 400 900; src: url(data:font/woff2;base64,{b64}) format('woff2'); }}"
svg = re.sub(r'<style>[\s\S]*?</style>', f'<style>\n    {face}\n  </style>', svg, count=1)
svg = re.sub(r"font-family=\"[^\"]*\"", "font-family=\"Gabarito, 'Helvetica Neue', Arial, sans-serif\"", svg)
svg = re.sub(r'<!-- Embedded Roboto Condensed[\s\S]*?-->', '<!-- Embedded Gabarito subset (SIL OFL 1.1), from tools/tokens/fonts. -->', svg)
open(svg_path, 'w').write(svg)
print(f'{svg_path}: {len(chars)} glyphs')
```

Run: `pip install fonttools brotli && python3 tools/illo/embed-font.py assets/areas/wellness.svg`

Gabarito is wider than Roboto Condensed: check the labels still fit their boxes ("Resumes" in a 52px button at 13px). Where one doesn't, drop that label's `font-size` by one (13 → 12), or widen the rect and shift its neighbours; never condense the font.

**Step 5: Greyscale check**

```bash
CH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
print "<body style='margin:0;background:#FAF8F3'><img src='$PWD/assets/areas/wellness.svg' width=720><img src='$PWD/assets/areas/wellness.svg' width=720 style='filter:grayscale(1)'>" > /tmp/dayside-shots/illo.html
"$CH" --headless=new --allow-file-access-from-files --window-size=1460,360 --screenshot=/tmp/dayside-shots/wellness.png file:///tmp/dayside-shots/illo.html
```

Expected: in the greyscale half, the rider, bike, TV, HR line and Paused button stand apart from their backgrounds.

**Step 6: Run the lint for Wellness**

Run: `node --test tools/tokens/illo.test.mjs 2>&1 | grep wellness`
Expected: both Wellness tests pass; the other files still fail.

**Step 7: Commit**

```bash
git add tools/tokens/illo.test.mjs tools/illo/embed-font.py assets/areas/wellness.svg
git commit -m "art: illustration palette lint; Wellness recoloured and set in Gabarito"
```

---

### Task 17: The other nine illustrations

**Files:**
- Modify: `assets/areas/{media,learning,personal,household,money,games,morning-paper}.svg`, `assets/household-floorplan.svg`, `assets/household-os.svg`

One commit per file. For each file:

**Step 1:** List its colours with the element each one paints:

```bash
grep -n -o -E '<[a-z]+[^>]*(fill|stroke)="#[0-9a-fA-F]{3,6}"' assets/areas/media.svg | head -60
```

**Step 2:** Give each element a role from design 3.7 (structure → ink; screens, air, calm backgrounds → sky; ground, home, devices, success → green; active, on, signal → yellow; attention → red.700; people → red.800; exact primaries only where the colour stands for itself, such as a sun or the sky in a picture). Write the mapping as a comment block at the top of the SVG:

```xml
<!-- Palette (design 3.7): bg sky.50 · frames ink · screen picture skyBlue/sunYellow/fieldGreen/deepGreen · ... -->
```

**Step 3:** Replace the colours. Re-run `python3 tools/illo/embed-font.py <file>` if it has text, then fix any label that no longer fits.

**Step 4:** Run the greyscale check (Task 16 Step 5, with this file) and the lint: `node --test tools/tokens/illo.test.mjs 2>&1 | grep <name>`. Expected: both tests pass for the file.

**Step 5:** Commit: `git commit -m "art: <name> recoloured to brand roles"`

Special cases:
- `money.svg` (the budget card): the dark navy card is a screen, so `sky.800` (not ink, which makes a black slab). Its chart line is a signal: `yellow.400` on the dark card. Check 3:1 against `sky.800`.
- `household-os.svg` (the Docker stack diagram) contains third-party logos (Plex, Home Assistant, Immich...). Leave those logos' own colours untouched, and add their hexes to an `exempt` list in `illo.test.mjs` for that file only, with a comment naming each logo.

After the last file: `node --test tools/` → all green.

---

### Task 18: Email templates on the tokens

**Files:**
- Modify: `email/templates.mjs:10-25` (the `C` and `F` objects), the button, footer and code-box styles

**Step 1: Import the generated constants**

```js
import { C as TC, F as TF, T, R } from './tokens.mjs';
const C = {
  ink: TC.ink, muted: TC.muted, subtle: TC.subtle, paper: TC.paper, tile: TC.white, line: TC.line,
  accent: TC.accent, onAccent: TC.onAccent,
  ray: TC.sunRed, disc: TC.sunYellow, sky: TC.skyBlue, field: TC.fieldGreen,
};
const F = { brand: TF.display, serif: TF.support, sans: TF.body, mono: "ui-monospace,SFMono-Regular,Menlo,Consolas,'Liberation Mono',monospace" };
```

**Step 2: Apply the design (3.9)**

- The sunrise strip uses `C.ray, C.disc, C.sky, C.field` (the last two change: `sky` is now Sky Blue `#8FCDF4`, `field` is Field Green `#2F8A4E`).
- Card radius `R.lg` (16) and strip corner radii `R.lg - 1`; code box `R.md`; button `R.pill`.
- Headings: `font: 800 ${T['3']}px/1.15 ${F.brand}`; code digits stay system sans with `tabular-nums` (the owner's earlier choice).
- Footer tagline: `color: ${C.subtle}` (was `#8f938b`, failing), font `italic 400 ${T['1']}px/1.4 ${F.serif}`.
- Button: `background: ${C.accent}`, text `${C.onAccent}`.

**Step 3: Build and preview locally (no upload)**

```bash
node email/templates.mjs
aws sesv2 test-render-email-template --region us-west-2 --template-name daylight-code --template-data '{"code":"482913","minutes":"10","purpose":"sign in"}'
```

`test-render-email-template` renders the *stored* template, so for a local preview open each `email/dist/*.json` `Html` in Chrome at 390px instead (same iframe trick as `tools/shoot.sh`), substituting sample values.

**Step 4: STOP: ask the owner before uploading.** The three SES templates are live (the waitlist Lambdas use them). With a go-ahead:

```bash
for t in daylight-notice daylight-code daylight-update; do aws sesv2 update-email-template --region us-west-2 --cli-input-json file://email/dist/$t.json; done
```

Then render `daylight-code` through SES and screenshot at 390px to confirm.

**Step 5: Commit**

```bash
git add email/templates.mjs email/tokens.mjs
git commit -m "email: templates read the generated tokens"
```

---

### Task 19: The playbook (HTML → PDF)

**Files:**
- Create: `playbook/build.mjs`, `playbook/page.css`
- Output (gitignored): `playbook/dist/index.html`, `playbook/dist/Dayside-Station-Style-Playbook.pdf`
- Copy the PDF to: `~/Documents/GitHub/DaylightStation/__docs/assets/branding/style-playbook/`

**Step 1: Page format.** Match the brand guide (`DaylightStation/__docs/assets/branding/brand-guide/guide.py`): 1333×750 landscape pages on Paper, a small uppercase kicker, a Gabarito ExtraBold title, body text in Roboto, the footer line "Dayside Station style playbook" and the page number. Read `guide.py`'s `page()` and `card()` helpers and mirror their structure in JS.

**Step 2: Generate every page from `tokens.resolved.json` and the design doc** (design §5 order):

1. Cover: kicker "STYLE PLAYBOOK · VERSION 1.0", the lockup, one line: "How to build pages and email with the Dayside Station brand. Every value is generated from tokens.json, so the numbers can be checked."
2. Three voices: the type table from 3.1, each face set in itself.
3. Type scale: each step rendered at its size with its px value; the hero rule with the measured em widths printed.
4. Colour: accent and highlight swatches; the neutral ramp with each text step's contrast on each allowed surface (computed, not typed); tags.
5. Brand ramps: each family's steps, with the exact anchor marked.
6. Surfaces and borders: radius swatches, the four border rules, focus ring, the float shadow.
7. Space and layout: the 4px scale as bars; content, wide and measure widths.
8. Components: rendered buttons, pills, field, card, panel, tag, menu, email shell (use the real site CSS: link `../assets/tokens.css` and `../styles.css`).
9. Illustration: the principle, the role table, Wellness in colour and greyscale.
10. Icons: the size/stroke table with each size rendered; do and don't.
11. Email: the shell and its fallback stacks.
12. Do and don't: retyped name, white on Sun Red, shadows on cards, multicolour icons, off-scale sizes.
13. Where the files are: `tokens.json`, `tools/tokens/`, `assets/tokens.css`, `email/tokens.mjs`, `assets/icons/custom/`.

**Step 3: Print**

```js
execFileSync('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ['--headless=new', '--disable-gpu', '--no-pdf-header-footer', `--print-to-pdf=${pdf}`, 'file://' + html]);
```

Local only (`npm run playbook`); not part of the Amplify build.

**Step 4: Read every page of the PDF** (Read tool with `pages`), fix overflow and widows, re-run.

**Step 5: Commit and copy**

```bash
git add playbook/build.mjs playbook/page.css package.json .gitignore
git commit -m "docs: generated style playbook"
mkdir -p ~/Documents/GitHub/DaylightStation/__docs/assets/branding/style-playbook
cp playbook/dist/Dayside-Station-Style-Playbook.pdf ~/Documents/GitHub/DaylightStation/__docs/assets/branding/style-playbook/
```

(Committing the PDF in DaylightStation follows that repo's brand-asset allowlist; check `git check-ignore` there first.)

---

### Task 20: Final verification

**Step 1:** `npm test`: every test passes.
**Step 2:** `node build.mjs`: succeeds; output prints the hero widths.
**Step 3:** `tools/shoot.sh after`, then compare `before/` and `after/` side by side for all eight shots. Check:
- the hero lines have equal width at 390 and 1440
- no layout regressions on the hardware page (sticky bar, kit grid, phone accordion)
- the focus ring is visible when tabbing through the home page (run a headed Chrome and press Tab)
**Step 4:** Ask the owner to review the branch. Push and merge only with their go-ahead; pushing `main` deploys through Amplify.
