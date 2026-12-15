// Check audience files without building the site: node tools/landing/check.mjs [id ...]
// Validates each audiences/<id>.yml and renders it in memory (so a bad icon also fails), touching nothing on disk.
import fs from 'node:fs';
import path from 'node:path';
import yaml from 'js-yaml';
import { icon as tablerIcon } from '../tokens/icons.mjs';
import { contextFrom } from '../setups/render.mjs';
import { loadAudiences, validateAudience, renderLanding } from './render.mjs';

const root = new URL('../../', import.meta.url).pathname;
const TOKENS = JSON.parse(fs.readFileSync(path.join(root, 'tokens.json'), 'utf8'));
const setups = yaml.load(fs.readFileSync(path.join(root, 'setups.yml'), 'utf8'));
const kitsData = yaml.load(fs.readFileSync(path.join(root, 'kits.yml'), 'utf8'));
const sctx = contextFrom(root);
const ctx = {
  kits: new Map(kitsData.spaces.flatMap(s => s.kits || []).map(k => [k.id, k])),
  parts: kitsData.parts || {},
  iconExists: sctx.iconExists,
  fileExists: f => fs.existsSync(path.join(root, f)),
};
const cards = setups.rows.flatMap(r => r.cards);
const ids = process.argv.slice(2).length ? process.argv.slice(2) : cards.map(c => c.id);
let bad = 0;
for (const a of loadAudiences(root, ids)) {
  const card = cards.find(c => c.id === a.id);
  const errors = card ? validateAudience(a, card, ctx) : [`${a.id}: not a card id in setups.yml`];
  if (!errors.length) {
    try {
      renderLanding(a, { rows: setups.rows.map(r => ({ ...r, cards: r.cards.map(c => ({ ...c, for: c.id })) })), card, ctx, site: 'https://example.test', sunrise: '', nav: '', footer: '', exits: '',
        icon: (n, size) => tablerIcon(n, { size, rule: TOKENS.icon.stroke, sizes: TOKENS.icon.sizes }) });
    } catch (e) { errors.push(`${a.id}: render failed: ${e.message}`); }
  }
  if (errors.length) { bad++; console.log(errors.map(e => '  ' + e).join('\n')); }
  else console.log(`ok  ${a.id}`);
}
process.exit(bad ? 1 : 0);
