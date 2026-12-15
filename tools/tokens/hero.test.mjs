// tools/tokens/hero.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { measureHero } from './hero.mjs';

test('hero lines measure as Chrome lays them out', () => {
  const [l1, l2] = measureHero({ lines: ['Run your life', 'from your own server.'], weight: 800, tracking: -0.025 });
  assert.ok(Math.abs(l1 - 5.332) < 0.005, `l1 ${l1}`);
  assert.ok(Math.abs(l2 - 9.220) < 0.005, `l2 ${l2}`);
});
