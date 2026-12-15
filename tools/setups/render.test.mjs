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

test('renders a button and a labelled panel per card, open by default', () => {
  const html = renderSetups(data, ctx);
  assert.equal((html.match(/<button type="button" class="setup-card"/g) || []).length, 12);
  assert.equal((html.match(/class="setup-panel"/g) || []).length, 12);
  assert.doesNotMatch(html, /role="region"/);
  assert.match(html, /<button[^>]*id="for-homeschoolers-card"[^>]*aria-expanded="true"[^>]*aria-controls="for-homeschoolers"/);
  assert.match(html, /<div class="setup-panel" id="for-homeschoolers" aria-labelledby="for-homeschoolers-card">/);
});

test('panels link areas and kits, and say when no hardware is needed', () => {
  const html = renderSetups(data, ctx);
  assert.ok(card(data, 'homeschoolers'));
  assert.match(html, /<a href="#learning">Learning<\/a>/);
  assert.match(html, /<a href="\/hardware\/#quizzes">Bubble-sheet quizzes<\/a>/);
  assert.match(html, /No extra hardware needed\./);
  assert.match(html, /<a href="https:\/\/github.com\/daysidestation\/dayside-station">Source on GitHub<\/a>/);
});

test('a card with no areas and no links has no "See" line', () => {
  const d = fixture();
  d.rows[0].cards[1].links = [];
  const html = renderSetups(d, fakeCtx);
  const beta = html.slice(html.indexOf('id="for-beta"'));
  assert.doesNotMatch(beta, /See/);
  assert.match(beta, /No extra hardware needed\./);
});

test('icons are build placeholders at 24px', () => {
  assert.match(renderSetups(data, ctx), /<i data-icon="backpack" data-size="24"><\/i>/);
});

test('text is escaped', () => {
  const d = structuredClone(data);
  card(d, 'solo').summary = '<b>&';
  assert.match(renderSetups(d, ctx), /&lt;b&gt;&amp;/);
});

test('ids, icons, areas and kits are escaped too', () => {
  const d = fixture();
  const c = d.rows[0].cards[0];
  c.id = 'a"b';
  c.icon = 'i"x';
  c.areas = ['l"a'];
  c.kits = ['k"q'];
  d.rows[0].id = 'r"w';
  const html = renderSetups(d, { kitNames: new Map([['k"q', 'Kit']]) });
  assert.match(html, /id="for-a&quot;b-card"/);
  assert.match(html, /data-icon="i&quot;x"/);
  assert.match(html, /href="#l&quot;a"/);
  assert.match(html, /href="\/hardware\/#k&quot;q"/);
  assert.match(html, /id="setups-r&quot;w"/);
  assert.doesNotMatch(html, /a"b|i"x|l"a|k"q|r"w/);
});
