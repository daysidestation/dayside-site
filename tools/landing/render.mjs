import { relatedReading } from './research.mjs';
// tools/landing/render.mjs
// Audience landing pages (/for/<id>/): one YAML file per audience in audiences/, rendered to a
// cold-start page with features, a how-it-works diagram, kits and questions. Also renders the
// "Who it's for" menu that sits in the top rail of every page.
import fs from 'node:fs';
import path from 'node:path';
import yaml from 'js-yaml';
import { esc } from '../setups/render.mjs';

const FAMILY_PAGES = new Set(['families', 'homeschoolers']);
const FAMILY_WORDS = /\b(kids?|child(ren)?|parents?|daughters?|family|families|teens?|toddlers?|bab(y|ies)|grandparents?)\b/i;
// Words the brand never uses for the product, and phrases the style guide bans.
const BANNED = /\b(app|apps|saas|genuine(ly)?|honest(ly)?|seamless(ly)?|empower\w*|unlock(s|ed|ing)?|leverag\w+|effortless(ly)?|game-?chang\w+|revolutionar\w+)\b/i;
const SLOTS = { records: 1, content: 1 };
const NODE_KEYS = new Set(['title', 'sub', 'img', 'icon', 'tag', 'optional', 'arrow', 'label']);
const TOP_KEYS = new Set(['id', 'for', 'description', 'headline', 'intro', 'art', 'features', 'steps', 'diagram', 'start', 'kits', 'faq', 'connects', 'instead']);
const ARROW_KEYS = new Set(['at', 'dir', 'label', 'below']);

export const pageUrl = id => `/for/${id}/`;

// Estimated rendered width in px, fitted to Chrome's measurements of these diagrams (Roboto 400 within ±4px).
const EM = {
  body: { n: .225, w: .846, u: .632, d: .56, s: .254, f: .344, l: .536 },
  display: { n: .297, w: .776, u: .7, d: .6, s: .254, f: .352, l: .514 },
};
const charClass = c => /[iljI.,:;'’|!]/.test(c) ? 'n' : /[mwMW]/.test(c) ? 'w' : /[A-Z]/.test(c) ? 'u' : /[0-9]/.test(c) ? 'd' : c === ' ' ? 's' : /[ftr]/.test(c) ? 'f' : 'l';
export const textWidth = (t, size, face) => [...String(t)].reduce((a, c) => a + EM[face][charClass(c)] * size, 0);

export function loadAudiences(root, ids) {
  return ids.map(id => {
    const file = path.join(root, 'audiences', `${id}.yml`);
    if (!fs.existsSync(file)) return { id, missing: true };
    return { ...yaml.load(fs.readFileSync(file, 'utf8')), id };
  });
}

// ctx: { kits: Map id -> kit, parts: {part: {examples}}, iconExists(name), fileExists(sitePath) }
export function validateAudience(a, card, ctx) {
  const e = [];
  const at = (where, msg) => e.push(`${a.id}: ${where}: ${msg}`);
  if (a.missing) return [`${a.id}: no audiences/${a.id}.yml`];
  for (const k of ['for', 'description', 'headline', 'intro', 'start']) if (!a[k] || typeof a[k] !== 'string') at(k, 'missing');
  if (a.description && a.description.length > 160) at('description', `${a.description.length} chars (max 160)`);
  // art is optional: a page with no fitting illustration gets a text-only hero.
  if (a.art && !ctx.fileExists(`assets/areas/${a.art}.svg`)) at('art', `no assets/areas/${a.art}.svg`);
  for (const k of Object.keys(a)) if (!TOP_KEYS.has(k)) at(k, 'unknown key');
  const feats = a.features || [];
  if (feats.length < 4 || feats.length > 6) at('features', `${feats.length} (want 4-6)`);
  feats.forEach((f, i) => {
    for (const k of ['icon', 'heading', 'summary', 'body', 'see', 'need', 'lives']) if (!f[k]) at(`features[${i}]`, `no ${k}`);
    if (f.icon && !ctx.iconExists(f.icon)) at(`features[${i}]`, `unknown icon "${f.icon}"`);
    if (f.summary && f.summary.length > 80) at(`features[${i}].summary`, `${f.summary.length} chars (max 80)`);
    if (f.heading && f.heading.length > 34) at(`features[${i}].heading`, `${f.heading.length} chars (max 34)`);
  });
  const steps = a.steps || [];
  if (steps.length !== 3) at('steps', `${steps.length} (want 3)`);
  steps.forEach((s, i) => { if (!s.title || !s.body) at(`steps[${i}]`, 'needs title and body'); });
  const faq = a.faq || [];
  if (faq.length < 3 || faq.length > 5) at('faq', `${faq.length} (want 3-5)`);
  faq.forEach((q, i) => { if (!q.q || !q.a) at(`faq[${i}]`, 'needs q and a'); });
  for (const k of a.kits || []) if (!ctx.kits.has(k)) at('kits', `"${k}" is not in kits.yml`);
  // Connects to: services Dayside Station reads from or writes to, by name only (no logos; see the design doc).
  const con = a.connects || [];
  if (!Array.isArray(con) || con.length > 6) at('connects', 'want a list of at most 6');
  else con.forEach((c, i) => {
    for (const k of Object.keys(c)) if (!['name', 'does', 'note'].includes(k)) at(`connects[${i}]`, `unknown key "${k}"`);
    if (!c.name || !c.does) at(`connects[${i}]`, 'needs name and does');
    if (c.name && c.name.length > 24) at(`connects[${i}].name`, `${c.name.length} chars (max 24)`);
    if (c.does && c.does.length > 48) at(`connects[${i}].does`, `${c.does.length} chars (max 48)`);
    if (c.note && c.note.length > 40) at(`connects[${i}].note`, `${c.note.length} chars (max 40)`);
  });
  // Use it instead of: products a visitor may use today; what stays the same and what changes.
  const ins = a.instead || [];
  if (!Array.isArray(ins) || ins.length > 4) at('instead', 'want a list of at most 4');
  else ins.forEach((c, i) => {
    for (const k of Object.keys(c)) if (!['name', 'kind', 'icon', 'keep', 'changes'].includes(k)) at(`instead[${i}]`, `unknown key "${k}"`);
    for (const k of ['name', 'kind', 'icon', 'keep', 'changes']) if (!c[k]) at(`instead[${i}]`, `no ${k}`);
    // A generic icon for the category, never the product's logo (brand-* icons are refused below).
    if (c.icon && !ctx.iconExists(c.icon)) at(`instead[${i}]`, `unknown icon "${c.icon}"`);
    if (c.name && c.name.length > 24) at(`instead[${i}].name`, `${c.name.length} chars (max 24)`);
    if (c.kind && c.kind.length > 24) at(`instead[${i}].kind`, `${c.kind.length} chars (max 24)`);
    for (const k of ['keep', 'changes']) if (c[k] && c[k].length > 70) at(`instead[${i}].${k}`, `${c[k].length} chars (max 70)`);
  });
  e.push(...validateDiagram(a, ctx));
  // Visible copy only: ids, kit ids, image refs and icon names are not words on the page.
  const words = JSON.stringify(a, (k, v) => ['id', 'kits', 'img', 'icon', 'art', 'at', 'dir'].includes(k) ? undefined : v);
  if (!FAMILY_PAGES.has(a.id) && FAMILY_WORDS.test(words)) at('copy', `family wording ("${words.match(FAMILY_WORDS)[0]}") outside the family pages`);
  // Other products' names and categories ("piano lesson apps") may use words our own copy may not.
  const banned = JSON.stringify(a, (k, v) => ['id', 'kits', 'img', 'icon', 'art', 'at', 'dir', 'name', 'kind'].includes(k) ? undefined : v).match(BANNED);
  if (banned) at('copy', `banned word "${banned[0]}"`);
  // Vendor rules found in due diligence (docs/plans/2026-12-15-audience-pages-design.md, "Other products").
  const iconsUsed = JSON.stringify(a).match(/"icon":"brand-[a-z0-9-]+"/g);
  if (iconsUsed) at('icons', `${iconsUsed[0].slice(8, -1)} is another company's logo; use a generic icon`);
  if (/\bStrava\b/.test(words) && !(a.connects || []).some(c => c.name === 'Strava' && c.note === 'Compatible with Strava'))
    at('connects', 'a page that names Strava must list it with note: Compatible with Strava (Strava API brand guidelines)');
  if (/Works with Home Assistant/i.test(words)) at('copy', '"Works with Home Assistant" is a certification badge; say what it does instead');
  if (/—/.test(words)) at('copy', 'em dash (use a comma, colon or full stop)');
  if (card && !card.name) at('card', 'no card in setups.yml');
  return e;
}

function validateDiagram(a, ctx) {
  const e = [];
  const d = a.diagram;
  const at = (where, msg) => e.push(`${a.id}: diagram.${where}: ${msg}`);
  if (!d) return [`${a.id}: no diagram`];
  for (const k of ['title', 'caption']) if (!d[k]) at(k, 'missing');
  const checkNode = (n, where) => {
    // An unquoted comma inside { } flow YAML turns the rest of a value into a stray key; catch that here.
    for (const k of Object.keys(n)) if (!NODE_KEYS.has(k)) at(where, `unknown key "${k}" (quote values that contain commas)`);
    if (n.arrow) for (const k of Object.keys(n.arrow)) if (!ARROW_KEYS.has(k)) at(where, `arrow: unknown key "${k}" (quote values that contain commas)`);
    if (!n.title || !n.sub) at(where, 'needs title and sub');
    // Text room beside the image (a screenshot slot is wider than a photo), checked by estimated width.
    const room = n.img === 'shot' ? 150 : 174;
    if (n.sub && textWidth(n.sub, 12.5, 'body') > room - 4) at(where, `sub "${n.sub}" is too wide for its box (about ${Math.round(textWidth(n.sub, 12.5, 'body'))}px of ${room - 4}px)`);
    if (n.title && textWidth(n.title, 15, 'display') > room - 6) at(where, `title "${n.title}" is too wide for its box (about ${Math.round(textWidth(n.title, 15, 'display'))}px of ${room - 6}px)`);
    if (n.tag && n.tag.length > 24) at(where, `tag "${n.tag}" is over 24 chars`);
    if (n.img && !mediaUrl(n.img, ctx)) at(where, `img "${n.img}" not found (kit:<id>[:n], part:<id>, or shot)`);
    if (n.icon && !ctx.iconExists(n.icon)) at(where, `unknown icon "${n.icon}"`);
    if (!n.img && !n.icon) at(where, 'needs img or icon');
    if (n.arrow) {
      if (!SLOTS[n.arrow.at]) at(where, `arrow.at must be records or content`);
      // Left labels sit in the 110px gap; right labels end at the node and must clear the server box.
      const room = where.startsWith('right') ? 72 : 100;
      if (n.arrow.label && textWidth(n.arrow.label, 12, 'body') > room) at(where, `arrow label "${n.arrow.label}" is too wide (about ${Math.round(textWidth(n.arrow.label, 12, 'body'))}px of ${room}px)`);
    }
  };
  for (const side of ['left', 'right']) {
    const s = d[side];
    if (!s || !s.label || !Array.isArray(s.nodes)) { at(side, 'needs label and nodes'); continue; }
    const max = side === 'left' ? 4 : 3;
    if (s.nodes.length < 1 || s.nodes.length > max) at(side, `${s.nodes.length} nodes (want 1-${max})`);
    s.nodes.forEach((n, i) => { checkNode(n, `${side}[${i}]`); if (!n.arrow) at(`${side}[${i}]`, 'needs an arrow'); });
  }
  for (const k of ['records', 'content']) {
    const p = d[k];
    if (p) for (const x of Object.keys(p)) if (!['label', 'icon', 'lines', 'note'].includes(x)) at(k, `unknown key "${x}" (quote values that contain commas)`);
    if (!p || !p.label || !p.icon || !Array.isArray(p.lines) || p.lines.length !== 2 || !p.note) { at(k, 'needs label, icon, two lines and a note'); continue; }
    if (!ctx.iconExists(p.icon)) at(k, `unknown icon "${p.icon}"`);
    if (p.label.length > 20) at(k, `label is over 20 chars`);
    p.lines.forEach(l => { if (l.length > 30) at(k, `line "${l}" is over 30 chars`); });
    if (p.note.length > 30) at(k, `note is over 30 chars`);
  }
  if (d.source) { checkNode(d.source, 'source'); if (d.source.label && d.source.label.length > 16) at('source', 'label over 16 chars'); }
  return e;
}

function mediaUrl(ref, { kits, parts, fileExists }) {
  if (ref === 'shot') return 'shot';
  const [kind, id, n = '0'] = String(ref).split(':');
  if (kind === 'part') { const ex = parts[id]?.examples?.find(x => x.image); return ex && fileExists(ex.image) ? '/' + ex.image : null; }
  if (kind === 'kit') {
    const k = kits.get(id); if (!k) return null;
    const imgs = (k.parts || []).map(p => parts[p.part]?.examples?.find(x => x.image)).filter(Boolean);
    const ex = imgs[Number(n)];
    return ex && fileExists(ex.image) ? '/' + ex.image : null;
  }
  return null;
}

// ---- diagram -------------------------------------------------------------------------------
// A fixed 1000-wide canvas: in-room nodes on the left, the server in the middle (brand chip, the
// server line, then a records partition and a content partition), outputs on the right, and an
// optional source node below that feeds the content partition.
export function renderDiagram(a, ctx, icon) {
  let d = a.diagram;
  let clip = 0;
  const T = (x, y, s, { size = 12.5, fill = 'var(--muted)', weight = 400, fam = 'Roboto', anchor, op, ls, halo } = {}) =>
    `<text x="${x}" y="${y}" font-family="${fam}, sans-serif" font-weight="${weight}" font-size="${size}" fill="${fill}"${halo ? ' stroke="var(--white)" stroke-width="5" stroke-linejoin="round" paint-order="stroke"' : ''}${anchor ? ` text-anchor="${anchor}"` : ''}${op ? ` opacity="${op}"` : ''}${ls ? ` letter-spacing="${ls}"` : ''}>${esc(s)}</text>`;
  const svgIcon = (name, size, x, y, color) => icon(name, size).replace('<svg ', `<svg x="${x}" y="${y}" style="color:${color}" `);
  const node = (x, y, n) => {
    const w = 280, h = 96, id = `dc${a.id}${clip++}`;
    const url = n.img && mediaUrl(n.img, ctx);
    let m, tx;
    if (url && url !== 'shot') {
      m = `<clipPath id="${id}"><rect x="${x + 12}" y="${y + 12}" width="72" height="72" rx="8"/></clipPath><rect x="${x + 12}" y="${y + 12}" width="72" height="72" rx="8" fill="var(--paper)"/><image href="${url}" x="${x + 16}" y="${y + 16}" width="64" height="64" preserveAspectRatio="xMidYMid meet" clip-path="url(#${id})"/>`;
      tx = x + 98;
    } else if (url === 'shot') {
      m = `<rect x="${x + 12}" y="${y + 21}" width="96" height="54" rx="6" fill="url(#dg-stripes-${a.id})" stroke="var(--line-strong)"/>${svgIcon('photo', 20, x + 50, y + 38, 'var(--muted)')}`;
      tx = x + 122;
    } else {
      m = `<rect x="${x + 12}" y="${y + 12}" width="72" height="72" rx="8" fill="var(--paper)"/>${svgIcon(n.icon, 32, x + 32, y + 32, 'var(--accent)')}`;
      tx = x + 98;
    }
    const tag = n.tag || (n.optional ? 'Optional' : url === 'shot' ? 'Screenshot' : '');
    return `<g><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="12" fill="var(--white)" stroke="var(--line-strong)" stroke-width="1.5"${n.optional ? ' stroke-dasharray="6 5"' : ''}/>${m}
      ${T(tx, y + 40, n.title, { size: 15, fill: 'var(--ink)', weight: 700, fam: 'Gabarito' })}
      ${T(tx, y + 60, n.sub)}
      ${tag ? T(tx, y + 78, tag.toUpperCase(), { size: 10.5, fill: 'var(--accent)', weight: 700, fam: 'Gabarito', ls: '.8' }) : ''}</g>`;
  };
  // bend: where along the gap the curve turns (0 = at its start, 1 = at its end). Curves turn near the server, so the
  // node end of every arrow runs level, and that is where its label sits.
  const curve = (x1, y1, x2, y2, bend = .5) => { const cx = x1 + (x2 - x1) * bend; return `<path d="M${x1},${y1} C${cx},${y1} ${cx},${y2} ${x2},${y2}" fill="none" stroke="var(--muted)" stroke-width="1.5" marker-end="url(#dg-ah-${a.id})"/>`; };
  // Where arrows meet each partition: spread evenly over its height, in node order.
  const band = { records: [224, 290], content: [324, 394] };
  const ends = side => {
    const nodes = d[side].nodes, out = [];
    for (const k of ['records', 'content']) {
      const mine = nodes.map((n, i) => [n, i]).filter(([n]) => n.arrow.at === k);
      const [lo, hi] = band[k];
      mine.forEach(([, i], j) => { out[i] = mine.length === 1 ? (lo + hi) / 2 : lo + (hi - lo) * j / (mine.length - 1); });
    }
    return out;
  };
  // Records sit above content in the server, so nodes linked to records go first on each side: arrows never cross.
  const bySlot = ns => [...ns.filter(n => n.arrow.at === 'records'), ...ns.filter(n => n.arrow.at !== 'records')];
  d = { ...d, left: { ...d.left, nodes: bySlot(d.left.nodes) }, right: { ...d.right, nodes: bySlot(d.right.nodes) } };
  const L = d.left.nodes, R = d.right.nodes;
  const lTop = 265 - (L.length * 108 - 12) / 2, rTop = 265 - ((R.length - 1) * 130 + 96) / 2;
  const lEnds = ends('left'), rEnds = ends('right');
  // Arrow labels are drawn last, haloed in white, so lines pass behind them.
  const labels = [];
  const left = L.map((n, i) => {
    const y = lTop + i * 108, mid = y + 48, end = lEnds[i];
    const out = n.arrow.dir === 'out';
    const path = out ? curve(398, end, 282, mid, .25) : curve(280, mid, 398, end, .75);
    const below = n.arrow.below ?? (end < mid - 20);
    if (n.arrow.label) labels.push(T(288, below ? mid + 22 : mid - 9, n.arrow.label, { size: 12, halo: true }));
    return node(0, y, n) + path;
  }).join('\n');
  const right = R.map((n, i) => {
    const y = rTop + i * 130, mid = y + 48, start = rEnds[i];
    const back = n.arrow.dir === 'in';
    const path = back ? curve(718, mid, 634, start, .75) : curve(632, start, 718, mid, .25);
    // Label over the level end of the arrow; a curve arriving from above runs through that space, so then it goes underneath.
    const below = n.arrow.below ?? (start < mid - 20);
    if (n.arrow.label) labels.push(T(712, below ? mid + 22 : mid - 9, n.arrow.label, { size: 12, anchor: 'end', halo: true }));
    return node(720, y, n) + path;
  }).join('\n');
  const part = (k, y, h, light) => {
    const p = d[k];
    const fg = light ? 'var(--ink)' : 'var(--white)';
    return `<rect x="414" y="${y}" width="204" height="${h}" rx="10" ${light ? 'fill="var(--white)"' : 'fill="var(--white)" fill-opacity=".1" stroke="var(--white)" stroke-opacity=".25"'}/>
      ${svgIcon(p.icon, 16, 428, y + 9, light ? 'var(--accent)' : 'var(--white)')}${T(450, y + 21, p.label.toUpperCase(), { size: 10, fill: light ? 'var(--accent)' : 'var(--white)', weight: 700, fam: 'Gabarito', ls: '1' })}
      ${T(428, y + 42, p.lines[0], { fill: fg })}
      ${T(428, y + 62, p.lines[1], { fill: fg })}
      ${T(428, y + 80, p.note, { size: 10.5, fill: light ? 'var(--muted)' : 'var(--white)', op: light ? undefined : '.7' })}`;
  };
  const src = d.source;
  // Tall enough for the lowest node (and its arrow label) on either side, or for the source node.
  const H = Math.ceil(Math.max(src ? 572 : 0, lTop + L.length * 108 - 12 + 34, rTop + (R.length - 1) * 130 + 96 + 34, 452));
  const source = src ? `${node(376, 470, src)}
    <path d="M516,468 L516,421" fill="none" stroke="var(--muted)" stroke-width="1.5" marker-end="url(#dg-ah-${a.id})"/>` : '';
  if (src?.label) labels.push(T(526, 450, src.label, { size: 12, halo: true }));
  return `<svg class="lp-diagram" viewBox="0 0 1000 ${H}" role="img" aria-labelledby="dg-t-${a.id}"><title id="dg-t-${a.id}">${esc(d.title)}</title>
    <defs><marker id="dg-ah-${a.id}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="var(--muted)"/></marker>
    <pattern id="dg-stripes-${a.id}" width="12" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="12" height="12" fill="var(--white)"/><rect width="6" height="12" fill="var(--paper)"/></pattern></defs>
    ${T(0, 22, d.left.label.toUpperCase(), { size: 12, fill: 'var(--accent)', weight: 700, fam: 'Gabarito', ls: '1.2' })}
    ${T(720, 22, d.right.label.toUpperCase(), { size: 12, fill: 'var(--accent)', weight: 700, fam: 'Gabarito', ls: '1.2' })}
    ${left}
    <rect x="400" y="112" width="232" height="306" rx="16" fill="var(--accent)"/>
    <rect x="414" y="122" width="204" height="36" rx="8" fill="var(--white)"/><image href="/assets/logo-lockup.svg" x="424" y="129" width="184" height="22" preserveAspectRatio="xMinYMid meet"/>
    <rect x="418" y="164" width="36" height="36" rx="7" fill="var(--white)"/>${(() => { const u = mediaUrl('part:mini-pc', ctx); return u ? `<image href="${u}" x="420" y="166" width="32" height="32" preserveAspectRatio="xMidYMid meet"/>` : svgIcon('server-2', 20, 426, 172, 'var(--accent)'); })()}
    ${T(464, 180, d.server?.title || 'On your server', { size: 14, fill: 'var(--white)', weight: 700, fam: 'Gabarito' })}
    ${T(464, 196, d.server?.sub || 'Any always-on computer', { size: 11.5, fill: 'var(--white)', op: '.8' })}
    ${part('records', 210, 88, false)}
    ${part('content', 310, 94, true)}
    ${right}
    ${source}
    ${labels.join('\n    ')}
  </svg>`;
}

// ---- page ----------------------------------------------------------------------------------
export function renderWhoMenu(rows, current, feature = null) {
  return `<div class="who">
        <button type="button" class="who-btn" aria-expanded="false" aria-controls="who-menu"><span><strong>Who</strong> it's for</span> <i data-icon="chevron-down" data-size="16"></i></button>
        <div class="who-menu" id="who-menu" hidden>${rows.map(r => `
          <div class="who-col"><p class="who-label">${esc(r.label)}</p>${r.cards.map(c => `
            <a class="who-link" href="${pageUrl(c.id)}"${c.id === current ? ' aria-current="page"' : ''}><i data-icon="${esc(c.icon)}" data-size="20"></i><span><b>${esc(c.name)}</b><small>${esc(c.summary)}</small></span></a>`).join('')}
          </div>`).join('')}${feature ? `
          <div class="who-col who-feature-col">${feature.label ? `<p class="who-label">${esc(feature.label)}</p>` : ''}
          <a class="who-link who-feature" href="${pageUrl(feature.id)}"${feature.id === current ? ' aria-current="page"' : ''}><i data-icon="${esc(feature.icon)}" data-size="20"></i><span><b>${esc(feature.name)}</b><small>${esc(feature.summary)}</small></span></a></div>` : ''}
        </div>
      </div>`;
}

// The full mark behind the hero: the sun turns above the horizon, the earth half stays put. Geometry from assets/logo.svg.
const RAY = 'M5,0 L15,0 L15,20 L10,20 A5,5 0 0 1 5,15 Z';
const HERO_MARK = `<svg class="sunrise lp-mark" viewBox="-26 -26 52 52" aria-hidden="true" focusable="false"><defs><clipPath id="lp-sky"><rect x="-30" y="-30" width="60" height="30"/></clipPath><clipPath id="lp-ground"><rect x="-30" y="1.25" width="60" height="30"/></clipPath></defs>`
  + `<g clip-path="url(#lp-sky)"><g class="sunrise-rays" fill="#E4481C">${[0, 1, 2, 3, 4, 5, 6, 7].map(i => `<path d="${RAY}" transform="rotate(${(36.87 + 45 * i).toFixed(2)})"/>`).join('')}</g>`
  + `<path fill-rule="evenodd" fill="#FFAE1A" d="M-15,0 a15,15 0 1 0 30,0 a15,15 0 1 0 -30,0 Z M-5,0 a5,5 0 1 0 10,0 a5,5 0 1 0 -10,0 Z"/></g>`
  + `<g clip-path="url(#lp-ground)"><path d="M-25,0 a25,25 0 1 0 50,0 a25,25 0 1 0 -50,0 Z" fill="#8FCDF4"/><path d="M-20,0 a20,20 0 1 0 40,0 a20,20 0 1 0 -40,0 Z" fill="#2F8A4E"/><path d="M-10,0 a10,10 0 1 0 20,0 a10,10 0 1 0 -20,0 Z" fill="#1E6B3A"/></g></svg>`;

export function renderLanding(a, { rows, card, ctx, icon, site, sunrise, nav, footer, exits }) {
  const kit = id => {
    const k = ctx.kits.get(id);
    const imgs = (k.parts || []).filter(x => !x.optional).map(x => ctx.parts[x.part]?.examples?.find(e => e.image)).filter(Boolean).slice(0, 3);
    return `<a class="lp-kit" href="/hardware/#${esc(id)}"><span class="lp-kit-ic"><i data-icon="${esc(k.icon || 'tool')}" data-size="32"></i></span><b>${esc(k.name)}</b><span class="lp-kit-get">${esc(k.get)}</span>${imgs.length ? `<span class="lp-kit-parts">${imgs.map(e => `<img src="/${esc(e.image)}" alt="" loading="lazy" width="44" height="44">`).join('')}<small>${(k.parts || []).length} parts</small></span>` : ''}</a>`;
  };
  const n2 = i => String(i + 1).padStart(2, '0');
  const F = a.features;
  const title = `Dayside Station for ${a.for}`;
  const url = `${site}${pageUrl(a.id)}`;
  const switcher = `<div class="lp-switch"><button type="button" class="lp-brand" aria-expanded="false" aria-controls="lp-switch-menu"><img src="/assets/logo.svg" alt="" width="28" height="28">Dayside Station <span>for ${esc(a.for)}</span><i data-icon="chevron-down" data-size="16" class="lp-brand-chev"></i></button>
      <div class="lp-switch-menu" id="lp-switch-menu" hidden>
        <a class="lp-switch-home" href="/what/"><img src="/assets/logo.svg" alt="" width="24" height="24">Dayside Station<small>Everything it does</small></a>
        ${rows.map(r => `<p class="who-label">${esc(r.label)}</p>${r.cards.map(c => `<a href="${pageUrl(c.id)}"${c.id === a.id ? ' aria-current="page"' : ''}><i data-icon="${esc(c.icon)}" data-size="20"></i><span>for ${esc(c.for)}</span>${c.id === a.id ? '<i data-icon="check" data-size="16" class="lp-switch-on"></i>' : ''}</a>`).join('')}`).join('')}
      </div></div>`;
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(a.description)}">
  <link rel="canonical" href="${url}">
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="Dayside Station">
  <meta property="og:url" content="${url}">
  <meta property="og:title" content="${esc(title)}">
  <meta property="og:description" content="${esc(a.description)}">
  <meta property="og:image" content="${site}/assets/social/og.png">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta name="twitter:card" content="summary_large_image">
  <link rel="icon" href="/assets/logo.svg" type="image/svg+xml">
  <link rel="preload" href="/assets/fonts/gabarito-latin-wght-normal.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="preload" href="/assets/fonts/roboto-latin-400-normal.woff2" as="font" type="font/woff2" crossorigin>
  <script>document.documentElement.classList.add('js')</script>
  <link rel="stylesheet" href="/assets/tokens.css">
  <link rel="stylesheet" href="/styles.css">
  <script src="/assets/nav.js" defer></script>
  <script src="/assets/landing.js" defer></script>
</head>
<body class="lp-page">
  ${nav}
  <main>
  <section class="lp-hero">${HERO_MARK}<div class="lp-in${a.art ? '' : ' lp-in-text'}"><div>
    ${switcher}
    <h1>${esc(a.headline)}</h1>
    <p class="lp-intro"><b>Dayside Station</b> is an open-source operating system for your household and lifestyle, running on your own server. ${esc(a.intro)}</p>
    ${a.id === 'selfhosters' ? '<p><a href="/philosophy/">What comes after self-hosting? →</a></p>' : ''}
    <div class="lp-cta"><a class="button primary" href="#follow">Follow the project</a><a class="button" href="https://demo.daysidestation.dev">Try the demo</a></div>
    <p class="lp-status"><strong>In development.</strong> First release planned for 2027.</p>
  </div>${a.art ? `<div class="lp-art"><img src="/assets/areas/${esc(a.art)}.svg" alt="" width="360" height="168"></div>` : ''}</div></section>
  <div class="lp">
  <div class="lp-tabs" data-interval="7000" id="features">
    <div class="lp-side"><h2>What it does for you</h2>
    <div class="lp-tablist" role="tablist" aria-label="Features">${F.map((f, i) => `<button type="button" role="tab" class="lp-tab c${i % 4}" id="ft-${i}" aria-controls="fp-${i}" aria-selected="${i === 0}"${i ? ' tabindex="-1"' : ''}><span class="lp-tab-n">${n2(i)}</span><span class="lp-tab-t"><b><i data-icon="${esc(f.icon)}" data-size="20"></i>${esc(f.heading)}</b><small>${esc(f.summary)}</small></span><i class="lp-tab-prog" aria-hidden="true"></i></button>`).join('')}</div>
      <button type="button" class="lp-rot" aria-pressed="false"><i data-icon="player-pause" data-size="16" class="i-pause"></i><i data-icon="player-play" data-size="16" class="i-play"></i><span>Pause</span></button></div>
    <div class="lp-panels">${F.map((f, i) => `<section class="lp-panel c${i % 4}" role="tabpanel" id="fp-${i}" aria-labelledby="ft-${i}"${i ? ' hidden' : ''}>
      <div class="lp-panel-shot" role="img" aria-label="Screenshot to come: ${esc(f.heading)}"><span class="lp-panel-n">${n2(i)} / ${String(F.length).padStart(2, '0')}</span><i data-icon="photo" data-size="32"></i><span>Screenshot: ${esc(f.heading)}</span></div>
      <div class="lp-panel-text"><h3>${esc(f.heading)}</h3><p>${esc(f.body)}</p>
      <dl class="lp-facts"><div><dt><i data-icon="eye" data-size="16"></i> What you see</dt><dd>${esc(f.see)}</dd></div><div><dt><i data-icon="plug" data-size="16"></i> What you need</dt><dd>${esc(f.need)}</dd></div><div><dt><i data-icon="lock" data-size="16"></i> Where it lives</dt><dd>${esc(f.lives)}</dd></div></dl></div>
    </section>`).join('')}</div>
  </div>
  ${(a.instead || []).length ? `<h2>Use it instead of</h2>
  <ul class="lp-instead">${a.instead.map(c => `<li><div class="lp-instead-name"><span class="lp-instead-ic"><i data-icon="${esc(c.icon)}" data-size="24"></i></span><b>${esc(c.name)}</b><small>${esc(c.kind)}</small></div><p><i data-icon="check" data-size="20"></i><span><em>Stays the same</em>${esc(c.keep)}</span></p><p><i data-icon="arrows-exchange" data-size="20"></i><span><em>What changes</em>${esc(c.changes)}</span></p></li>`).join('')}</ul>
  <p class="lp-note">Product names belong to their owners. Dayside Station is not affiliated with them.</p>` : ''}
  <h2 id="how-it-works">How it works</h2>
  <ol class="lp-steps">${a.steps.map((s, i) => `<li><span class="lp-step-n">${i + 1}</span><b>${esc(s.title)}</b><span>${esc(s.body)}</span></li>`).join('')}</ol>
  <figure class="lp-fig">${renderDiagram(a, ctx, icon)}<figcaption>${esc(a.diagram.caption)}</figcaption></figure>
  ${(a.connects || []).length ? `<h3 class="lp-h3">Connects to what you already run</h3>
  <ul class="lp-connects">${a.connects.map(c => `<li><b>${esc(c.name)}</b><span>${esc(c.does)}</span>${c.note ? `<small>${esc(c.note)}</small>` : ''}</li>`).join('')}</ul>
  <p class="lp-note">Names belong to their owners. Dayside Station is an independent project, not made or endorsed by them.</p>` : ''}
  <h2>Start with what you have</h2>
  <div class="lp-start"><p>${esc(a.start)}</p></div>
  ${(a.kits || []).length ? `<h2>Add hardware when you want it</h2>
  <div class="lp-kits">${a.kits.map(kit).join('')}</div>
  <p class="lp-note">Optional. Each kit lists its parts and prices on the <a href="/hardware/">hardware page</a>.</p>` : ''}
  <h2>Questions</h2>
  <div class="lp-faq">${a.faq.map(q => `<details><summary>${esc(q.q)}</summary><p>${esc(q.a)}</p></details>`).join('')}</div>
  <div class="lp-about"><img src="/assets/logo-lockup-stacked.svg" alt="Dayside Station" width="160" height="84"><p><b>Dayside Station</b> runs your household and lifestyle from your own server: media, health, learning, money, the news and the home itself, with rules you write. Open source and self-hosted. <a href="/">See everything it does →</a></p></div>
  </div>
  ${relatedReading(a.id)}
  <div id="follow">${exits}</div>
  </main>
  ${footer}
</body>
</html>
`;
}
