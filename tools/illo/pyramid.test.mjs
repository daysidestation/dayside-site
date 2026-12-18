import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { illustratePyramid, projectStrip } from './pyramid.mjs';

const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const svg = read('assets/self-hosting.svg');
const essay = read('philosophy.html');
const diagram = illustratePyramid(svg);
const stages = ['independence', 'sovereignty', 'agency', 'purpose'];

test('chapter buttons, diagram links and chapters follow the same progression', () => {
  const ids = (source, pattern) => [...source.matchAll(pattern)].map(m => m[1]);
  assert.deepEqual(ids(diagram, /data-tier="(\w+)"/g), stages);
  assert.deepEqual(ids(essay, /<section id="(\w+)"/g), stages);
  assert.deepEqual(ids(essay, /<a href="#(\w+)"/g), stages);
  assert.deepEqual(ids(diagram, /data-shelf="(\w+)"/g), stages.slice(0, -1));
});

test('project marks are local and the shareable drawing stands alone', () => {
  assert.doesNotMatch(svg, /<image|href=/);
  for (const [, asset] of projectStrip().matchAll(/src="\/([^"]+)"/g)) {
    assert.ok(read(asset).length > 0);
    assert.ok(diagram.includes(asset));
  }
});

test('the stack replaces the lower hemisphere and the rays turn at one rpm', () => {
  const fills = [...svg.matchAll(/data-tier="\w+">\s*<path fill="(#[\dA-F]+)"/g)];
  assert.deepEqual(fills.map(match => match[1]), ['#8FCDF4', '#2F8A4E', '#1E6B3A', '#FFAE1A']);
  assert.match(svg, /prefers-reduced-motion: no-preference/);
  assert.match(svg, /summit-spin 60s linear infinite/);
  assert.doesNotMatch(svg, /summit-earth/);
  assert.doesNotMatch(svg, /clip-path|clipPath/);
  assert.ok(svg.indexOf('class="summit"') < svg.indexOf('data-tier="agency"'));
});

test('the horizon is the Purpose baseline and the resting ray reaches the projected apex', () => {
  const [, left, horizon, right] = svg.match(/data-tier="purpose">\s*<path[^>]+ d="M(\d+) (\d+).*L(\d+) \d+Z"/).map(Number);
  const [, x, y, scale] = svg.match(/translate\(([\d.]+) ([\d.]+)\) scale\(([\d.]+)\)/).map(Number);
  assert.equal(x, (left + right) / 2);
  assert.equal(y, horizon);
  const [, startX, startY, width, dx, dy] = svg.match(/d="M(\d+) (\d+)h(\d+)l(\d+) (\d+)H/).map(Number);
  const apexY = startY - width / 2 * dy / dx;
  assert.equal(x, startX + width / 2);
  const tips = [...svg.matchAll(/L(\d+),(\d+) L10,20.*?rotate\(([\d.]+)\)/g)].map(([, a, b, angle]) => {
    const radians = Number(angle) * Math.PI / 180;
    return [x + scale * (a * Math.cos(radians) - b * Math.sin(radians)),
      y + scale * (a * Math.sin(radians) + b * Math.cos(radians))];
  });
  assert.equal(tips.length, 8);
  const [tipX, tipY] = tips.sort((a, b) => a[1] - b[1])[0];
  assert.ok(Math.abs(tipX - x) < 0.001 && Math.abs(tipY - apexY) < 0.001);
});

test('self-hosted products and protocols are kept separate from open-source credits', () => {
  const credits = projectStrip();
  assert.match(diagram, /plex\.png/);
  assert.doesNotMatch(credits, /plex\.png|mqtt\.png/);
  assert.match(credits, /github.com\/home-assistant\/core/);
  assert.match(essay, /developer\.plex\.tv\/pms/);
});

test('paper backs the gaps between the rays and the tiers without masking the outer rays', () => {
  const back = svg.indexOf('class="stack-backing"');
  assert.ok(svg.indexOf('class="sunrise-rays"') < back && back < svg.indexOf('data-tier='));
  assert.match(svg, /class="stack-backing" fill="#FAF8F3" d="M202 155H398L402 161/);
});
