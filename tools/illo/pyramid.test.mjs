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
