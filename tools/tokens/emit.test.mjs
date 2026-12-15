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
