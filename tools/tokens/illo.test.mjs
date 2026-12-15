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
