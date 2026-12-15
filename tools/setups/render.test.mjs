// tools/setups/render.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import yaml from 'js-yaml';
import { validateSetups, renderSetups, contextFrom } from './render.mjs';

const root = new URL('../../', import.meta.url).pathname;
const data = yaml.load(fs.readFileSync(root + 'setups.yml', 'utf8'));
const ctx = contextFrom(root);
const card = (d, id) => d.rows.flatMap(r => r.cards).find(c => c.id === id);

// A small fixture for the error cases, so they don't depend on the live content.
const fixture = () => ({
  heading: 'Test heading',
  rows: [{
    id: 'home', label: 'Your home',
    cards: [
      { id: 'alpha', name: 'Alpha', icon: 'user', summary: 'Alpha summary.', bullets: ['One.', 'Two.'], areas: ['learning'], kits: ['quizzes'] },
      { id: 'beta', name: 'Beta', icon: 'books', summary: 'Beta summary.', bullets: ['One.', 'Two.', 'Three.'], areas: [], links: [{ label: 'Docs', href: '/docs/' }], kits: [] },
    ],
  }],
});
const fakeCtx = {
  anchors: new Set(['learning']),
  kitNames: new Map([['quizzes', 'Bubble-sheet quizzes']]),
  iconExists: name => ['user', 'books'].includes(name),
};
const errorsOf = d => validateSetups(d, fakeCtx).join('\n');

test('the content file is valid', () => {
  assert.deepEqual(validateSetups(data, ctx), []);
});

test('two rows of six', () => {
  assert.deepEqual(data.rows.map(r => r.cards.length), [6, 6]);
});

test('the fixture is valid', () => {
  assert.deepEqual(validateSetups(fixture(), fakeCtx), []);
});

test('an unknown kit, area or icon is reported', () => {
  const bad = fixture();
  bad.rows[0].cards[0].kits.push('no-such-kit');
  bad.rows[0].cards[0].areas.push('nowhere');
  bad.rows[0].cards[0].icon = 'no-such-icon';
  const errors = errorsOf(bad);
  assert.match(errors, /no-such-kit/);
  assert.match(errors, /nowhere/);
  assert.match(errors, /no-such-icon/);
});

test('ids are unique and bullets number 2-3', () => {
  const bad = fixture();
  bad.rows[0].cards[1].id = 'alpha';
  bad.rows[0].cards[0].bullets = ['only one'];
  const errors = errorsOf(bad);
  assert.match(errors, /duplicate id "alpha"/);
  assert.match(errors, /alpha: 1 bullets/);
});

test('bullets must be a list and a name is required', () => {
  const bad = fixture();
  bad.rows[0].cards[0].bullets = 'One. Two.';
  delete bad.rows[0].cards[1].name;
  const errors = errorsOf(bad);
  assert.match(errors, /alpha: bullets is not a list/);
  assert.match(errors, /beta: no name/);
});

test('row and card ids are lowercase slugs', () => {
  const bad = fixture();
  bad.rows[0].id = 'Home Row';
  bad.rows[0].cards[0].id = 'al"pha';
  const errors = errorsOf(bad);
  assert.match(errors, /bad id "Home Row"/);
  assert.match(errors, /bad id "al"pha"/);
});

test('link hrefs are https, site-relative or anchors', () => {
  const bad = fixture();
  bad.rows[0].cards[1].links = [{ label: 'x', href: 'javascript:alert(1)' }, { label: 'y', href: 'http://example.com' }];
  const errors = errorsOf(bad);
  assert.match(errors, /beta: bad href "javascript:alert\(1\)"/);
  assert.match(errors, /beta: bad href "http:\/\/example.com"/);
  const ok = fixture();
  ok.rows[0].cards[1].links = [{ label: 'a', href: 'https://x.dev' }, { label: 'b', href: '/a/' }, { label: 'c', href: '#how' }];
  assert.deepEqual(validateSetups(ok, fakeCtx), []);
});

test('family wording stays in the family cards and out of row labels', () => {
  const bad = fixture();
  bad.rows[0].cards[0].bullets[0] = 'Track what your kids eat.';
  bad.rows[0].cards[1].summary = 'Good for the whole family.';
  bad.rows[0].label = 'Teens';
  const errors = errorsOf(bad);
  assert.match(errors, /alpha: family wording/);
  assert.match(errors, /beta: family wording/);
  assert.match(errors, /row home: family wording/);
});

test('"son" alone is not family wording', () => {
  const d = fixture();
  d.rows[0].cards[0].bullets[0] = 'Each son of a gun and every person, in season.';
  assert.deepEqual(validateSetups(d, fakeCtx), []);
});

test('the families card may say family', () => {
  const d = fixture();
  d.rows[0].cards[0].id = 'families';
  d.rows[0].cards[0].summary = 'For the whole family, babies to grandparents.';
  assert.deepEqual(validateSetups(d, fakeCtx), []);
});

test('renders one link per card, to its audience page', () => {
  const html = renderSetups(data, ctx);
  assert.equal((html.match(/<a class="setup-card" href="\/for\/[a-z0-9-]+\/">/g) || []).length, 12);
  assert.match(html, /<a class="setup-card" href="\/for\/homeschoolers\/">/);
  assert.doesNotMatch(html, /<button|setup-panel|aria-expanded/);
});

test('rows are labelled groups', () => {
  const html = renderSetups(data, ctx);
  assert.match(html, /<p class="eyebrow" id="setups-home">Home<\/p>/);
  assert.match(html, /<p class="eyebrow" id="setups-interests">Lifestyle<\/p>/);
  assert.match(html, /role="group" aria-labelledby="setups-home"/);
});

test('icons are build placeholders at 24px', () => {
  assert.match(renderSetups(data, ctx), /<i data-icon="backpack" data-size="24"><\/i>/);
});

test('text is escaped', () => {
  const d = structuredClone(data);
  card(d, 'solo').name = '<b>&';
  assert.match(renderSetups(d, ctx), /&lt;b&gt;&amp;/);
});

test('ids and icons are escaped too', () => {
  const d = fixture();
  const c = d.rows[0].cards[0];
  c.id = 'a"b';
  c.icon = 'i"x';
  d.rows[0].id = 'r"w';
  const html = renderSetups(d, fakeCtx);
  assert.match(html, /href="\/for\/a&quot;b\/"/);
  assert.match(html, /data-icon="i&quot;x"/);
  assert.match(html, /id="setups-r&quot;w"/);
  assert.doesNotMatch(html, /a"b|i"x|r"w/);
});

test('the feature card renders once, full width, after the rows, and is validated like a card', () => {
  const html = renderSetups(data, ctx);
  assert.equal((html.match(/<a class="setup-feature" href="\/for\/builders\/">/g) || []).length, 1);
  assert.ok(html.indexOf('setup-feature') > html.lastIndexOf('setup-row'));
  const bad = structuredClone(data);
  bad.feature.icon = 'no-such-icon';
  assert.match(validateSetups(bad, ctx).join('\n'), /builders: unknown icon/);
  const none = structuredClone(data);
  delete none.feature;
  assert.doesNotMatch(renderSetups(none, ctx), /setup-feature/);
});
