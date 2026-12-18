import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import yaml from 'js-yaml';
import { renderResearch, relatedReading } from './research.mjs';

const root = new URL('../../', import.meta.url);
const topics = yaml.load(fs.readFileSync(new URL('research.yml', root), 'utf8'));
const works = topics.flatMap(t => t.works);
const html = renderResearch(topics);

test('every publication has a source, evidence label and application', () => {
  assert.equal(topics.length, 7);
  assert.equal(works.length, 11);
  assert.equal(new Set(works.map(w => w.id)).size, works.length);
  for (const w of works) {
    assert.equal(new URL(w.source).protocol, 'https:');
    for (const key of ['title', 'author', 'publication', 'kind', 'idea', 'design']) assert.ok(w[key], key);
    assert.ok(fs.existsSync(new URL('audiences/' + w.guide + '.yml', root)));
  }
});

test('all research images and linked reading targets resolve', () => {
  for (const [,path] of html.matchAll(/src="\/(assets\/[^"]+)"/g)) assert.ok(fs.existsSync(new URL(path, root)), path);
  const guides = fs.readdirSync(new URL('audiences/', root)).map(f => relatedReading(f.replace('.yml','')));
  const links = [...guides.join('').matchAll(/research\/#([\w-]+)/g)];
  assert.equal(links.length, 11);
  for (const [,id] of links) assert.ok(html.includes(`id="${id}"`), id);
});
