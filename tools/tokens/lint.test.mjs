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
  assert.deepEqual(offenders(/Iowan|Palatino|Roboto Condensed|--serif|--brand(?![-\w])/), []);
});
test('no shadows except the float token', () => {
  assert.deepEqual(offenders(/box-shadow:(?!\s*(?:var\(--shadow-float\)|0 0 0 \d+px var\(--|inset 0 0 0 1px var\(--|none))/), []);
});
test('no filter hovers', () => {
  assert.deepEqual(offenders(/filter:\s*brightness/), []);
});
