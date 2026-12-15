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
