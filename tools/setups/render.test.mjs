// tools/setups/render.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import yaml from 'js-yaml';
import { validateSetups, renderSetups, contextFrom } from './render.mjs';

const root = new URL('../../', import.meta.url).pathname;
const data = yaml.load(fs.readFileSync(root + 'setups.yml', 'utf8'));
const ctx = contextFrom(root);

test('the content file is valid', () => {
  assert.deepEqual(validateSetups(data, ctx), []);
});

test('two rows of six', () => {
  assert.deepEqual(data.rows.map(r => r.cards.length), [6, 6]);
});

test('an unknown kit, area or icon is reported', () => {
  const bad = structuredClone(data);
  bad.rows[0].cards[0].kits.push('no-such-kit');
  bad.rows[0].cards[0].areas.push('nowhere');
  bad.rows[0].cards[0].icon = 'no-such-icon';
  const errors = validateSetups(bad, ctx).join('\n');
  assert.match(errors, /no-such-kit/);
  assert.match(errors, /nowhere/);
  assert.match(errors, /no-such-icon/);
});

test('ids are unique and bullets number 2-3', () => {
  const bad = structuredClone(data);
  bad.rows[1].cards[0].id = 'solo';
  bad.rows[1].cards[1].bullets = ['only one'];
  const errors = validateSetups(bad, ctx).join('\n');
  assert.match(errors, /duplicate id "solo"/);
  assert.match(errors, /fitness: 1 bullets/);
});

test('family wording stays in the family cards', () => {
  const bad = structuredClone(data);
  bad.rows[1].cards[0].bullets[0] = 'Track what your kids eat.';
  assert.match(validateSetups(bad, ctx).join('\n'), /lifeloggers: family wording/);
});

test('renders a button and a labelled region per card', () => {
  const html = renderSetups(data, ctx);
  assert.equal((html.match(/<button type="button" class="setup-card"/g) || []).length, 12);
  assert.equal((html.match(/role="region"/g) || []).length, 12);
  assert.match(html, /<button[^>]*id="for-homeschoolers-card"[^>]*aria-expanded="false"[^>]*aria-controls="for-homeschoolers"/);
  assert.match(html, /<div class="setup-panel" id="for-homeschoolers" role="region" aria-labelledby="for-homeschoolers-card">/);
});

test('panels link areas and kits, and say when no hardware is needed', () => {
  const html = renderSetups(data, ctx);
  assert.match(html, /<a href="#learning">Learning<\/a>/);
  assert.match(html, /<a href="\/hardware\/#quizzes">Bubble-sheet quizzes<\/a>/);
  assert.match(html, /No extra hardware needed\./);
  assert.match(html, /<a href="https:\/\/github.com\/daysidestation\/dayside-station">Source on GitHub<\/a>/);
});

test('icons are build placeholders at 24px', () => {
  assert.match(renderSetups(data, ctx), /<i data-icon="backpack" data-size="24"><\/i>/);
});

test('text is escaped', () => {
  const d = structuredClone(data);
  d.rows[0].cards[0].summary = '<b>&';
  assert.match(renderSetups(d, ctx), /&lt;b&gt;&amp;/);
});
