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
