// tools/landing/render.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import yaml from 'js-yaml';
import { contextFrom } from '../setups/render.mjs';
import { loadAudiences, validateAudience, renderLanding, renderDiagram, renderWhoMenu, pageUrl } from './render.mjs';

const root = new URL('../../', import.meta.url).pathname;
const setups = yaml.load(fs.readFileSync(root + 'setups.yml', 'utf8'));
const kitsData = yaml.load(fs.readFileSync(root + 'kits.yml', 'utf8'));
const sctx = contextFrom(root);
const ctx = {
  kits: new Map(kitsData.spaces.flatMap(s => s.kits || []).map(k => [k.id, k])),
  parts: kitsData.parts || {},
  iconExists: sctx.iconExists,
  fileExists: f => fs.existsSync(path.join(root, f)),
};
const cards = setups.rows.flatMap(r => r.cards);
const card = id => cards.find(c => c.id === id);
const icon = (n, s) => `<svg data-i="${n}" data-s="${s}"></svg>`;
const ref = () => structuredClone(loadAudiences(root, ['homeschoolers'])[0]);
const errs = a => validateAudience(a, card(a.id), ctx).join('\n');
const rows = setups.rows.map(r => ({ ...r, cards: r.cards.map(c => ({ ...c, for: c.id })) }));
const render = a => renderLanding(a, { rows, card: card(a.id), ctx, icon, site: 'https://x.test', sunrise: '<svg class="sunrise"></svg>', nav: '<header class="nav"></header>', footer: '<footer></footer>', exits: '<section class="exits"></section>' });

test('every card in setups.yml has a valid audience page', () => {
  const all = loadAudiences(root, cards.map(c => c.id));
  assert.deepEqual(all.filter(a => a.missing).map(a => a.id), []);
  assert.deepEqual(all.flatMap(a => validateAudience(a, card(a.id), ctx)), []);
});

test('the reference page is valid', () => assert.equal(errs(ref()), ''));

test('a missing file is reported', () => {
  assert.match(validateAudience({ id: 'nope', missing: true }, null, ctx).join(), /no audiences\/nope\.yml/);
});

test('an unquoted comma in flow YAML is caught as a stray key', () => {
  const a = ref();
  a.diagram.left.nodes[0].scanned = null;
  assert.match(errs(a), /unknown key "scanned"/);
});

test('feature count, lengths and icons are checked', () => {
  const a = ref();
  a.features = a.features.slice(0, 3);
  a.features[0].icon = 'not-an-icon';
  a.features[1].summary = 'x'.repeat(81);
  a.features[2].see = '';
  const e = errs(a);
  assert.match(e, /features: 3 \(want 4-6\)/);
  assert.match(e, /unknown icon "not-an-icon"/);
  assert.match(e, /summary: 81 chars/);
  assert.match(e, /features\[2\]: no see/);
});

test('kits must exist and diagram images must resolve', () => {
  const a = ref();
  a.kits = ['no-such-kit'];
  a.diagram.left.nodes[0].img = 'kit:no-such-kit';
  a.diagram.right.nodes[0].img = 'part:no-such-part';
  const e = errs(a);
  assert.match(e, /"no-such-kit" is not in kits\.yml/);
  assert.match(e, /img "kit:no-such-kit" not found/);
  assert.match(e, /img "part:no-such-part" not found/);
});

test('family wording only on the family pages', () => {
  const a = ref();
  a.id = 'solo';
  assert.match(errs(a), /family wording/);
  assert.doesNotMatch(errs(ref()), /family wording/);
});

test('banned words and em dashes are rejected', () => {
  const a = ref();
  a.headline = 'Unlock your school day — with an app';
  const e = errs(a);
  assert.match(e, /banned word "Unlock"/i);
  assert.match(e, /em dash/);
});

test('page: title, canonical, switcher and carousel', () => {
  const page = ref(), n = page.features.length, nn = String(n).padStart(2, '0');
  const html = render(page);
  assert.match(html, /<title>Dayside Station for homeschoolers<\/title>/);
  assert.match(html, /<link rel="canonical" href="https:\/\/x\.test\/for\/homeschoolers\/">/);
  assert.match(html, /<a href="\/for\/homeschoolers\/" aria-current="page">/);
  assert.equal((html.match(/role="tab"/g) || []).length, n);
  assert.equal((html.match(/role="tabpanel"/g) || []).length, n);
  assert.equal((html.match(/role="tabpanel"[^>]* hidden>/g) || []).length, n - 1);
  assert.match(html, /aria-selected="true"/);
  assert.match(html, new RegExp(`01 / ${nn}`));
  assert.match(html, /href="\/hardware\/#quizzes"/);
  assert.match(html, /<details><summary>Who sets it up\?<\/summary>/);
});

test('page text is escaped', () => {
  const a = ref();
  a.headline = '<b>&';
  assert.match(render(a), /<h1>&lt;b&gt;&amp;<\/h1>/);
});

test('diagram: one node per entry, arrows for each, source below the server', () => {
  const a = ref();
  const svg = renderDiagram(a, ctx, icon);
  const nodes = a.diagram.left.nodes.length + a.diagram.right.nodes.length + 1;
  assert.equal((svg.match(/<rect x="\d+(\.\d+)?" y="[\d.]+" width="280" height="96"/g) || []).length, nodes);
  assert.equal((svg.match(/marker-end=/g) || []).length, nodes);
  assert.match(svg, /viewBox="0 0 1000 572"/);
  assert.match(svg, /stroke-dasharray="6 5"/);
  delete a.diagram.source;
  // Without the source node the canvas shrinks, but still clears the lowest of four left nodes and its label.
  const h = +renderDiagram(a, ctx, icon).match(/viewBox="0 0 1000 (\d+)"/)[1];
  const lowest = 265 - (4 * 108 - 12) / 2 + 3 * 108 + 96;
  assert.ok(h < 572 && h >= lowest + 20, `height ${h}, lowest node ends at ${lowest}`);
});

test('rail menu links every card and marks the current page', () => {
  const html = renderWhoMenu(rows, 'music');
  assert.equal((html.match(/class="who-link"/g) || []).length, 12);
  assert.match(html, /href="\/for\/music\/" aria-current="page"/);
  assert.equal(pageUrl('solo'), '/for/solo/');
});

test('connects and instead: optional, checked, and rendered', () => {
  const a = ref();
  delete a.connects; delete a.instead;
  let html = render(a);
  assert.doesNotMatch(html, /lp-connects|lp-instead/);
  a.connects = [{ name: 'Plex', does: 'Plays your films and marks them watched' }];
  a.instead = [{ name: 'Some Planner', kind: 'planner apps', icon: 'calendar-event', keep: 'A daily agenda per learner', changes: 'You write the courses yourself' }];
  assert.equal(errs(a), '');
  html = render(a);
  assert.match(html, /<ul class="lp-connects"><li><b>Plex<\/b><span>Plays your films and marks them watched<\/span><\/li><\/ul>/);
  assert.match(html, /<h2>Use it instead of<\/h2>/);
  assert.match(html, /<span class="lp-instead-ic"><i data-icon="calendar-event" data-size="24"><\/i><\/span><b>Some Planner<\/b><small>planner apps<\/small>/);
  assert.ok(html.indexOf('lp-instead') < html.indexOf('id="how-it-works"'));
  assert.ok(html.indexOf('lp-connects') > html.indexOf('lp-diagram'));
  a.connects[0].logo = 'plex.svg';
  a.connects.push({ name: 'X', does: 'y'.repeat(49) });
  a.instead[0].keep = 'An app for it';
  a.instead.push({ name: 'Z' });
  const e = errs(a);
  assert.match(e, /connects\[0\]: unknown key "logo"/);
  assert.match(e, /connects\[1\]\.does: 49 chars/);
  assert.match(e, /banned word "app"/);
  assert.match(e, /instead\[1\]: no kind/);
  assert.match(e, /instead\[1\]: no icon/);
});

test('vendor rules: Strava wording, no logo icons', () => {
  const a = ref();
  a.faq[0].a += ' Rides go to Strava.';
  assert.match(errs(a), /must list it with note: Compatible with Strava/);
  a.connects = [{ name: 'Strava', does: 'Imports activities', note: 'Compatible with Strava' }];
  a.features[0].icon = 'brand-strava';
  const e = errs(a);
  assert.doesNotMatch(e, /Compatible with Strava/);
  assert.match(e, /brand-strava is another company's logo/);
});

test('rail menu ends with the feature card, full width, when there is one', () => {
  const feature = { label: 'Development', id: 'builders', icon: 'sparkles', name: 'Building your own tools with AI', summary: 'A home for what you build with AI.' };
  const html = renderWhoMenu(rows, 'builders', feature);
  assert.equal((html.match(/class="who-link/g) || []).length, 13);
  assert.match(html, /class="who-link who-feature" href="\/for\/builders\/" aria-current="page"/);
  assert.match(html, /<div class="who-col who-feature-col"><p class="who-label">Development<\/p>/);
});

test('instead icons are generic: required, real, and never a brand mark', () => {
  const a = ref();
  a.instead = [{ name: 'Some Planner', kind: 'planner apps', icon: 'no-such-icon', keep: 'A daily agenda per learner', changes: 'You write the courses yourself' }];
  assert.match(errs(a), /instead\[0\]: unknown icon "no-such-icon"/);
  a.instead[0].icon = 'brand-google';
  assert.match(errs(a), /brand-google is another company's logo/);
});
