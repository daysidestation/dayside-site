// tools/setups/render.mjs
// "Find a setup like yours" (docs/plans/2026-12-15-setups-section-design.md):
// validate setups.yml and render it as HTML for the homepage.
import fs from 'node:fs';
import path from 'node:path';
import yaml from 'js-yaml';

// HTML-escape a value for text or a double-quoted attribute. Shared with build.mjs.
export const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// Link text for the area anchors on the homepage.
export const AREAS = {
  media: 'Media', wellness: 'Wellness', learning: 'Learning', personal: 'Personal', household: 'Household',
  finance: 'Finance', play: 'Play', news: 'News', how: 'How it works',
};
const FAMILY_CARDS = new Set(['families', 'homeschoolers']);
const FAMILY_WORDS = /\b(kids?|child(ren)?|parents?|daughters?|family|families|teens?|toddlers?|bab(y|ies)|grandparents?)\b/i;
const ID = /^[a-z0-9-]+$/;
const HREF = /^(https:\/\/|\/|#)/;

// What the content is checked against: anchors on index.html, kit names in kits.yml, Tabler icons.
// Anchors come from the source index.html, so ids added at build time are not seen (fine for the area tiles).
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
  const rows = data.feature ? [...data.rows, { id: 'feature', label: '', cards: [data.feature] }] : data.rows;
  for (const row of rows) {
    if (!ID.test(String(row.id))) errors.push(`bad id "${row.id}"`);
    if (FAMILY_WORDS.test(String(row.label))) errors.push(`row ${row.id}: family wording in the row label`);
    for (const c of row.cards) {
      if (!ID.test(String(c.id))) errors.push(`bad id "${c.id}"`);
      if (seen.has(c.id)) errors.push(`duplicate id "${c.id}"`);
      seen.add(c.id);
      if (!c.name) errors.push(`${c.id}: no name`);
      if (!iconExists(c.icon)) errors.push(`${c.id}: unknown icon "${c.icon}"`);
      if (!c.summary) errors.push(`${c.id}: no summary`);
      const bullets = Array.isArray(c.bullets) ? c.bullets : [];
      if (c.bullets !== undefined && !Array.isArray(c.bullets)) errors.push(`${c.id}: bullets is not a list`);
      else if (bullets.length < 2 || bullets.length > 3) errors.push(`${c.id}: ${bullets.length} bullets (want 2-3)`);
      for (const a of c.areas || []) {
        if (!AREAS[a]) errors.push(`${c.id}: area "${a}" has no link text in AREAS`);
        if (!anchors.has(a)) errors.push(`${c.id}: area "${a}" is not an id on index.html`);
      }
      for (const l of c.links || []) if (!HREF.test(String(l.href))) errors.push(`${c.id}: bad href "${l.href}"`);
      for (const k of c.kits || []) if (!kitNames.has(k)) errors.push(`${c.id}: kit "${k}" is not in kits.yml`);
      const words = [c.name, c.summary, ...bullets].join(' ');
      if (!FAMILY_CARDS.has(c.id) && FAMILY_WORDS.test(words)) errors.push(`${c.id}: family wording outside the family cards`);
    }
  }
  return errors;
}

// Each card links to its audience page (/for/<id>/, tools/landing/render.mjs); the page carries the detail.
// Icons are <i data-icon> placeholders expanded by build.mjs.
export function renderSetups(data) {
  const rows = data.rows.map(row => {
    const cards = row.cards.map(c => `
          <a class="setup-card" href="/for/${esc(c.id)}/"><i data-icon="${esc(c.icon)}" data-size="24"></i><span>${esc(c.name)}</span></a>`).join('');
    return `
      <div class="setup-row">
        <p class="eyebrow" id="setups-${esc(row.id)}">${esc(row.label)}</p>
        <div class="setup-cards" role="group" aria-labelledby="setups-${esc(row.id)}">${cards}
        </div>
      </div>`;
  }).join('');
  const f = data.feature;
  const feature = f ? `
      <a class="setup-feature" href="/for/${esc(f.id)}/"><i data-icon="${esc(f.icon)}" data-size="24"></i><span><b>${esc(f.name)}</b> ${esc(f.summary)}</span><i data-icon="arrow-right" data-size="20"></i></a>` : '';
  return `<section id="setups" class="setups" aria-labelledby="setups-title">
      <h2 id="setups-title">${esc(data.heading)}</h2>${rows}${feature}
    </section>`;
}
