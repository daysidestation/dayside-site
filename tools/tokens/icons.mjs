// tools/tokens/icons.mjs
// Tabler Icons (MIT) outline set, plus assets/icons/custom/ drawn to Tabler's rules.
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const DIRS = [path.join(root, 'assets/icons/custom'), path.join(root, 'node_modules/@tabler/icons/icons/outline')];

export const strokeFor = (size, rule) => rule.find(([max]) => size <= max)[1];

export function icon(name, { size, rule, cls = '', label, sizes }) {
  if (sizes && !sizes.includes(size)) throw new Error(`icon ${name}: size ${size} is not on the scale ${sizes.join('/')}`);
  const file = /^[a-z0-9-]+$/.test(name || '') && DIRS.map(d => path.join(d, `${name}.svg`)).find(f => fs.existsSync(f));
  if (!file) throw new Error(`unknown icon "${name}" (see https://tabler.io/icons)`);
  const inner = fs.readFileSync(file, 'utf8').replace(/^[\s\S]*?>/, '').replace(/<\/svg>\s*$/, '')
    .replace(/<path stroke="none"[^>]*\/>/, '').replace(/\s+/g, ' ').trim();
  const a11y = label ? `role="img" aria-label="${label}"` : 'aria-hidden="true"';
  return `<svg class="${cls}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${strokeFor(size, rule)}" stroke-linecap="round" stroke-linejoin="round" ${a11y}>${inner}</svg>`;
}
