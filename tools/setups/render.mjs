// tools/setups/render.mjs
// "Find a setup like yours" (docs/plans/2026-12-15-setups-section-design.md):
// validate setups.yml and render it as HTML for the homepage.
import fs from 'node:fs';
import path from 'node:path';
import yaml from 'js-yaml';

const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// Link text for the area anchors on the homepage.
export const AREAS = {
  media: 'Media', wellness: 'Wellness', learning: 'Learning', personal: 'Personal', household: 'Household',
  finance: 'Finance', play: 'Play', news: 'News', how: 'How it works',
};
const FAMILY_CARDS = new Set(['families', 'homeschoolers']);
const FAMILY_WORDS = /\b(kids?|child(ren)?|parents?|son|daughter)\b/i;

// What the content is checked against: anchors on index.html, kit names in kits.yml, Tabler icons.
export function contextFrom(root) {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const kits = yaml.load(fs.readFileSync(path.join(root, 'kits.yml'), 'utf8'));
  const icons = path.join(root, 'node_modules/@tabler/icons/icons/outline');
  return {
    anchors: new Set([...html.matchAll(/\bid="([^"]+)"/g)].map(m => m[1])),
    kitNames: new Map(kits.spaces.flatMap(s => s.kits || []).map(k => [k.id, k.name])),
    iconExists: name => fs.existsSync(path.join(icons, `${name}.svg`)) || fs.existsSync(path.join(root, 'assets/icons/custom', `${name}.svg`)),
  };
}

export function validateSetups(data, { anchors, kitNames, iconExists }) {
  const errors = [];
  const seen = new Set();
  for (const row of data.rows) {
    for (const c of row.cards) {
      if (seen.has(c.id)) errors.push(`duplicate id "${c.id}"`);
      seen.add(c.id);
      if (!iconExists(c.icon)) errors.push(`${c.id}: unknown icon "${c.icon}"`);
      if (!c.summary) errors.push(`${c.id}: no summary`);
      const n = (c.bullets || []).length;
      if (n < 2 || n > 3) errors.push(`${c.id}: ${n} bullets (want 2-3)`);
      for (const a of c.areas || []) {
        if (!AREAS[a]) errors.push(`${c.id}: area "${a}" has no link text in AREAS`);
        if (!anchors.has(a)) errors.push(`${c.id}: area "${a}" is not an id on index.html`);
      }
      for (const k of c.kits || []) if (!kitNames.has(k)) errors.push(`${c.id}: kit "${k}" is not in kits.yml`);
      const words = [c.name, c.summary, ...(c.bullets || [])].join(' ');
      if (!FAMILY_CARDS.has(c.id) && FAMILY_WORDS.test(words)) errors.push(`${c.id}: family wording outside the family cards`);
    }
  }
  return errors;
}

// Panels are visible by default; assets/setups.js hides the closed ones, so without
// JavaScript nothing is lost. Icons are <i data-icon> placeholders expanded by build.mjs.
export function renderSetups(data, { kitNames }) {
  const rows = data.rows.map(row => {
    const cards = row.cards.map(c => `
          <button type="button" class="setup-card" id="for-${c.id}-card" aria-expanded="false" aria-controls="for-${c.id}"><i data-icon="${c.icon}" data-size="24"></i><span>${esc(c.name)}</span></button>`).join('');
    const panels = row.cards.map(c => {
      const see = [
        ...(c.areas || []).map(a => `<a href="#${a}">${esc(AREAS[a])}</a>`),
        ...(c.links || []).map(l => `<a href="${esc(l.href)}">${esc(l.label)}</a>`),
      ];
      const kits = (c.kits || []).map(k => `<a href="/hardware/#${k}">${esc(kitNames.get(k))}</a>`);
      return `
        <div class="setup-panel" id="for-${c.id}" role="region" aria-labelledby="for-${c.id}-card">
          <h3>${esc(c.name)}</h3>
          <p class="setup-summary">${esc(c.summary)}</p>
          <ul>${c.bullets.map(b => `<li>${esc(b)}</li>`).join('')}</ul>
          <p class="setup-links"><span>See ${see.join(', ')}</span><span>${kits.length ? `Optional hardware: ${kits.join(', ')}` : 'No extra hardware needed.'}</span></p>
        </div>`;
    }).join('');
    return `
      <div class="setup-row">
        <p class="eyebrow" id="setups-${row.id}">${esc(row.label)}</p>
        <div class="setup-cards" role="group" aria-labelledby="setups-${row.id}">${cards}
        </div>
        <div class="setup-panels">${panels}
        </div>
      </div>`;
  }).join('');
  return `<section id="setups" class="setups" aria-labelledby="setups-title">
      <h2 id="setups-title">${esc(data.heading)}</h2>${rows}
    </section>`;
}
