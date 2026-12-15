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
