// tools/tokens/build.mjs
// tokens.json -> assets/tokens.css, email/tokens.mjs, tokens.resolved.json, fonts into assets/fonts.
import fs from 'node:fs';
import path from 'node:path';
import { resolveAll, toCss, toEmail } from './emit.mjs';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const tokens = JSON.parse(fs.readFileSync(path.join(root, 'tokens.json'), 'utf8'));

let all;
try { all = resolveAll(tokens); } catch (e) { console.error('tokens: ' + e.message); process.exit(1); }

fs.writeFileSync(path.join(root, 'assets/tokens.css'), toCss(all));
fs.writeFileSync(path.join(root, 'email/tokens.mjs'), toEmail(all));
fs.writeFileSync(path.join(root, 'tokens.resolved.json'), JSON.stringify({ color: all.color, type: all.type, hero: all.hero }, null, 2) + '\n');

const FONTS = [
  ['@fontsource-variable/gabarito/files/gabarito-latin-wght-normal.woff2', 'gabarito-latin-wght-normal.woff2'],
  ['@fontsource/roboto/files/roboto-latin-400-normal.woff2', 'roboto-latin-400-normal.woff2'],
  ['@fontsource/roboto/files/roboto-latin-500-normal.woff2', 'roboto-latin-500-normal.woff2'],
  ['@fontsource/newsreader/files/newsreader-latin-400-italic.woff2', 'newsreader-latin-400-italic.woff2'],
];
for (const [from, to] of FONTS) fs.copyFileSync(path.join(root, 'node_modules', from), path.join(root, 'assets/fonts', to));
console.log(`tokens: hero ${all.hero.l1.toFixed(3)} / ${all.hero.l2.toFixed(3)} em, ${Object.keys(all.color.neutral).length} neutrals`);
