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
