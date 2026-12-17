import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = file => fs.readFileSync(new URL('../../' + file, import.meta.url), 'utf8');
const home = read('index.html');

test('the five homepage previews follow the order of the questions', () => {
  const previews = home.split('<nav class="previews"')[1].split('</nav>')[0];
  assert.deepEqual([...previews.matchAll(/href="([^"]+)"/g)].map(m => m[1]),
    ['/what/', '/philosophy/', '/for/', '/how/', '/hardware/']);
});

test('each area links to its own target on What and keeps its home bookmark', () => {
  const links = [...home.matchAll(/class="domain" id="(\w+)" href="\/what\/#(\w+)"/g)];
  assert.equal(links.length, 8);
  const what = read('what.html');
  for (const [, original, target] of links) {
    assert.equal(original, target);
    assert.ok(what.includes(`<article id="${target}"`));
  }
});
