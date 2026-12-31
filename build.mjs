// Build the site into dist/: copy the static files and generate
// hardware/index.html from kits.yml.
import { execFileSync } from 'node:child_process';
import { illustratePyramid, projectStrip } from './tools/illo/pyramid.mjs';
import { renderResearch } from './tools/landing/research.mjs';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { gunzipSync } from 'node:zlib';
import yaml from 'js-yaml';
import { icon as tablerIcon } from './tools/tokens/icons.mjs';
import { validateSetups, renderSetups, contextFrom, esc } from './tools/setups/render.mjs';
import { loadAudiences, validateAudience, renderLanding, renderWhoMenu, pageUrl } from './tools/landing/render.mjs';

import { receiveBuild } from './tools/docs/receive.mjs';

// Verify before any writes. Never replace the site with an incomplete preview.
const docs = receiveBuild(process.env);

const root = path.dirname(new URL(import.meta.url).pathname);
// Tokens first: a contrast failure in tokens.json stops the build here.
execFileSync(process.execPath, [path.join(root, 'tools/tokens/build.mjs')], { stdio: 'inherit' });
const TOKENS = JSON.parse(fs.readFileSync(path.join(root, 'tokens.json'), 'utf8'));
const destination = path.join(root, 'dist');
const stage = docs && fs.mkdtempSync(path.join(root, '.docs-build-'));
const out = stage ? path.join(stage,'dist') : destination;
if (stage) process.on('exit', () => {
  if (!fs.existsSync(path.join(stage,'previous'))) fs.rmSync(stage,{recursive:true,force:true});
});
const STATIC = ['index.html', 'privacy.html', 'tos.html', 'licenses.html', 'support.html', 'styles.css', 'assets', 'robots.txt'];
const SITE = 'https://daysidestation.dev';

const slug = s => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

const PLATFORMS = new Set(['android', 'zigbee', 'z-wave', 'ant+', 'nfc', 'midi', 'usb', 'bluetooth', 'wi-fi', 'db9', 'any', 'led', 'headband', 'chatsworth-format']);

const LIMIT = { note: 52, name: 46, exNote: 30, get: 80 };
// Card text bands, in characters: 1.5 standard deviations either side of the
// mean when they were set, so no card is far emptier or fuller than the rest.
const BAND = { role: [7, 23], note: [14, 45], models: [10, 56], card: [41, 111], get: [24, 44] };
const inBand = (n, [lo, hi]) => n >= lo && n <= hi;

function fail(msg) { console.error('kits.yml: ' + msg); process.exit(1); }

// Kit icons: Tabler Icons outline set (MIT), inlined at build time.
// Icons: Tabler (MIT) or assets/icons/custom, sized from the icon table (playbook design 3.8).
function tabler(name, cls, size = 20, label) {
  try { return tablerIcon(name, { size, cls, label, rule: TOKENS.icon.stroke, sizes: TOKENS.icon.sizes }); }
  catch (e) { fail(e.message); }
}

function link(ex, tag) {
  if (ex.nolink) return null;
  if (ex.asin) {
    if (!/^[A-Z0-9]{10}$/.test(ex.asin)) fail(`bad ASIN "${ex.asin}" for ${ex.name}`);
    return { href: `https://www.amazon.com/dp/${ex.asin}?tag=${tag}`, label: 'Amazon', exact: true };
  }
  if (ex.url) {
    if (/(^|\.)amazon\./.test(new URL(ex.url).hostname)) fail(`${ex.name}: use asin or search for Amazon, not url`);
    return { href: ex.url, label: ex.store ? 'Store' : 'Maker', exact: true };
  }
  if (ex.search) return { href: `https://www.amazon.com/s?k=${encodeURIComponent(ex.search)}&tag=${tag}`, label: 'Search Amazon', exact: false };
  fail(`${ex.name} needs asin, url, search or nolink`);
}

function thumb(ex) {
  if (!ex.image) return '<span class="hw-thumb none" aria-hidden="true"></span>';
  if (!/^assets\/hardware\/[\w.-]+\.webp$/.test(ex.image)) fail(`${ex.name}: image must be assets/hardware/<name>.webp`);
  if (!fs.existsSync(path.join(root, ex.image))) fail(`${ex.name}: missing ${ex.image}`);
  if (!ex.image_source) fail(`${ex.name}: image needs image_source (the maker page it came from)`);
  return `<img class="hw-thumb" src="/${esc(ex.image)}" width="160" height="160" alt="${esc(ex.name)}" loading="lazy" decoding="async">`;
}

function renderHardware(data) {
  const cables = (data.cables || []).map(c => {
    const l = link(c, data.tag);
    const img = `assets/hardware/cables/${c.asin.toLowerCase()}.webp`;
    if (!fs.existsSync(path.join(root, img))) fail(`missing cable image ${img}`);
    return `<li><a href="${esc(l.href)}" rel="sponsored noopener" target="_blank"><img src="/${img}" alt="" width="160" height="160" loading="lazy"><span>${esc(c.name).replace(/-/g, '\u2011')}</span></a></li>`;
  });
  const { tag, parts, spaces: areas } = data;
  const copy = [
    ...Object.values(parts || {}).flatMap(p => [p.role, ...(p.examples || []).flatMap(x => [x.name, x.note])]),
    ...(areas || []).flatMap(a => [a.name, a.get, ...(a.kits || []).flatMap(k => [k.name, k.get, k.also, ...(k.parts || []).map(r => r.note)])]),
  ].filter(Boolean);
  const firstPerson = copy.find(t => /\b(we|our|ours|us)\b/i.test(t));
  if (firstPerson) fail(`copy must not say we/our/ours (say "the test setup"): "${firstPerson}"`);
  if (!/^[\w-]+-\d+$/.test(tag || '')) fail('missing or bad tag');
  if (!parts || !Array.isArray(areas) || !areas.length) fail('needs parts and spaces');
  for (const [id, p] of Object.entries(parts)) {
    if (!p.role || !Array.isArray(p.examples) || !p.examples.length) fail(`part ${id} needs role and examples`);
    if (p.examples.length > 3) fail(`part ${id}: at most 3 examples`);
    for (const ex of p.examples) {
      if (!ex.name) fail(`part ${id}: example needs a name`);
      if (ex.name.length > LIMIT.name) fail(`part ${id}: example name over ${LIMIT.name} characters: "${ex.name}"`);
      if (ex.note && ex.note.length > LIMIT.exNote) fail(`part ${id}: example note over ${LIMIT.exNote} characters: "${ex.note}"`);
    }
    // Roles name the job, not the vendor. Platforms are allowed.
    for (const ex of p.examples) {
      const brand = (ex.name.match(/^[A-Za-z][\w-]{2,}/) || [''])[0].toLowerCase();
      if (brand && !PLATFORMS.has(brand) && p.role.toLowerCase().split(/[^a-z0-9+-]+/).includes(brand)) fail(`part ${id}: role "${p.role}" names the vendor "${brand}"; put brands in examples`);
    }
  }

  const credits = Object.values(parts).flatMap(p => p.examples).filter(e => e.image_credit)
    .map(e => `<a href="${esc(e.image_source)}">${esc(e.image_caption || e.name)}</a> by ${esc(e.image_credit)}`);
  const ROOM_ICONS = {
    'Server': 'power', 'Living room': 'device-tv', 'Garage gym': 'barbell', 'Study': 'school',
    'Piano': 'music', 'Kitchen': 'tools-kitchen-2', 'Bedrooms': 'moon', 'Around the house': 'home-2',
  };
  const roomIcon = (name, size, cls = '') => ROOM_ICONS[name] ? tabler(ROOM_ICONS[name], cls, size) : fail(`no icon for room "${name}" in ROOM_ICONS`);
  const used = new Set();
  const kitNames = new Map();
  for (const a of areas) for (const k of a.kits || []) {
    if (!k.id || !k.name || !Array.isArray(k.parts) || !k.parts.length) fail(`kit ${k.id || k.name || '?'} needs id, name and parts`);
    if (kitNames.has(k.id)) fail(`duplicate kit id ${k.id}`);
    kitNames.set(k.id, k.name);
  }
  for (const a of areas) if (kitNames.has(slug(a.name))) fail(`kit id "${slug(a.name)}" is also a room's id; rename the kit`);
  for (const a of areas) {
    if (!a.name || !a.get) fail(`space ${a.name || '?'} needs name and get`);
    if (a.kits.filter(k => k.base).length > 1) fail(`space ${a.name}: only one base kit`);
    if (a.get.length > LIMIT.get) fail(`space ${a.name}: get over ${LIMIT.get} characters`);
    for (const k of a.kits) {
      if (!k.icon) fail(`kit ${k.id} needs an icon`);
      if (!k.get || !inBand(k.get.length, BAND.get)) fail(`kit ${k.id}: get (the subline) must be ${BAND.get.join('-')} characters: "${k.get || ''}"`);
    }
  }

  const partRow = (ref, kit) => {
    const r = typeof ref === 'string' ? { part: ref } : ref;
    const p = parts[r.part];
    if (!p) fail(`kit ${kit.id}: unknown part "${r.part}"`);
    used.add(r.part);
    const models = p.examples.reduce((n, e) => n + e.name.length + (e.note || '').length, 0);
    const sizes = { role: p.role.length, note: (r.note || '').length, models };
    sizes.card = sizes.role + sizes.note + sizes.models;
    for (const [f, n] of Object.entries(sizes)) if (!inBand(n, BAND[f])) fail(`kit ${kit.id}, part ${r.part}: ${f} text is ${n} characters; keep it within ${BAND[f].join('-')}`);
    const egs = p.examples.map((ex, i) => {
      const l = link(ex, tag);
      const tip = [l?.label, ex.note].filter(Boolean).join(': ');
      const name = l
        ? `<a class="hw-link${l.exact ? ' exact' : ''}" href="${esc(l.href)}" rel="sponsored noopener" target="_blank" title="${esc(tip)}">${esc(ex.name)}</a>`
        : `<span title="${esc(ex.note || '')}">${esc(ex.name)}</span>`;
      return `<li><span class="hw-egname">${i ? '<span class="hw-eg">or</span> ' : ''}${name}</span>${ex.note ? `<span class="hw-note">${esc(ex.note)}</span>` : ''}</li>`;
    }).join('');
    const tags = [
      r.optional ? '<span class="hw-tag">Optional</span>' : '',
      p.adapter ? '<span class="hw-tag adapter" title="Works through a device adapter. The model shown is the supported example; other models need an adapter, and contributions are welcome.">Adapter</span>' : '',
    ].join('');
    if (r.needs && !kitNames.has(r.needs)) fail(`kit ${kit.id}, part ${r.part}: needs unknown kit "${r.needs}"`);
    const noteHtml = r.needs ? `<a href="#${esc(r.needs)}" data-jump="${esc(r.needs)}">${esc(r.note)}</a>` : esc(r.note || '');
    const why = r.note ? `<p class="hw-why">${noteHtml}</p>` : '';
    const text = [kit.name, p.role, ...p.examples.map(e => e.name), r.note || ''].join(' ').toLowerCase();
    return `<li class="hw-row${r.optional ? ' optional' : ''}" data-text="${esc(text)}">
            <div class="hw-photo">${thumb(p.examples.find(e => e.image) || p.examples[0])}${tags ? `<div class="hw-tags">${tags}</div>` : ''}</div>
            <h4>${esc(p.role)}</h4>${why}<ul class="hw-egs">${egs}</ul>
          </li>`;
  };

  let total = 0;
  const side = [], sections = [];
  for (const a of areas) {
    const aid = slug(a.name);
    const groups = a.kits.map(k => {
      total++;
      return `${k.break ? '<div class="hw-break" aria-hidden="true"></div>' : ''}<section id="${esc(k.id)}" class="hw-kit${k.base ? ' base' : ''}" data-n="${k.parts.length}">
          <header class="hw-kit-head">${tabler(k.icon, 'hw-kit-icon', 32)}<h3>${k.base ? '<span class="hw-base">Base<span class="visually-hidden">: </span></span>' : ''}${k.planned ? '<span class="hw-base planned" title="Not built or tested yet; the software is on the roadmap.">Planned<span class="visually-hidden">: </span></span>' : ''}<span class="hw-kit-name">${esc(k.name)}</span></h3><a class="hw-kit-link" href="#${esc(k.id)}" aria-label="Link to ${esc(k.name)}" title="Copy link">${tabler('link', 'hw-kit-link-icon', 16)}</a><p class="hw-get">${esc(k.get)}</p></header>
          <ul class="hw-list">
            ${k.parts.map(ref => partRow(ref, k)).join('\n            ')}
          </ul>
        </section>`;
    });
    sections.push(`<section id="${aid}" class="hw-space" data-area="${aid}">
        <header class="hw-space-head"><h2>${roomIcon(a.name, 32)}${esc(a.name)}</h2><p>${esc(a.get)}</p></header>
        <div class="hw-groups">
        ${groups.join('\n        ')}
        </div>
      </section>`);
    side.push(`<a class="hw-pill" href="#${aid}" data-area="${aid}">${roomIcon(a.name, 16)}${esc(a.name)}</a>`);
  }
  const unused = Object.keys(parts).filter(id => !used.has(id));
  if (unused.length) fail(`parts in no kit: ${unused.join(', ')}`);

  return { total, parts: Object.keys(parts).length, html: `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Hardware kits: Dayside Station</title>
  <meta name="description" content="What to get for each thing Dayside Station can do in your home, with the hardware from the test setup as examples.">
  <link rel="canonical" href="${SITE}/hardware/">
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="Dayside Station">
  <meta property="og:url" content="${SITE}/hardware/">
  <meta property="og:title" content="Hardware kits for Dayside Station">
  <meta property="og:description" content="What to get for each thing Dayside Station can do in your home, with the hardware from the test setup as examples.">
  <meta property="og:image" content="${SITE}/assets/social/og.png">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta name="twitter:card" content="summary_large_image">
  <link rel="icon" href="/assets/logo.svg" type="image/svg+xml">
  <link rel="preload" href="/assets/fonts/gabarito-latin-wght-normal.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="preload" href="/assets/fonts/roboto-latin-400-normal.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="stylesheet" href="/assets/tokens.css">
  <link rel="stylesheet" href="/styles.css">
  <script src="/assets/nav.js" defer></script>
</head>
<body class="hw-page">
  <!-- site-navigation -->

  <main class="hw">
    <header class="hw-head">
      <h1>Hardware, room by room</h1>
      <p class="hw-lede">Choose a room to see what goes there. Start with the equipment you already own. We name the model we tested when it matters and say “Any” when it doesn’t.</p>
      <p class="hw-start">New to it? Start with the <a href="#server" data-jump-space="server">Server</a>; everything else is optional.</p>
      <p class="hw-disclosure"><span class="hw-disc-long">As an Amazon Associate, Dayside Station earns from qualifying purchases.</span><span class="hw-disc-short">Dayside Station earns from qualifying Amazon purchases.</span></p>
    </header>

    <div class="hw-bar">
      <label class="hw-search"><span class="visually-hidden">Filter</span>
        <input type="search" id="hw-q" placeholder="Filter parts" autocomplete="off">
      </label>
      <label class="hw-room"><span class="visually-hidden">Room</span>
        <select id="hw-room">
          <option value="">All rooms</option>
          ${areas.map(a => `<option value="${slug(a.name)}">${esc(a.name)}</option>`).join('')}
        </select>
      </label>
      <nav class="hw-cats" aria-label="Spaces">
        <a class="hw-pill" href="#" data-area="" aria-current="true">All</a>
        ${side.join('\n        ')}
      </nav>
    </div>

    <div class="hw-main">
      ${sections.join('\n\n      ')}
      <p class="hw-empty" hidden>Nothing matches that filter.</p>
    </div>

    <aside class="hw-cables">
      <div class="hw-cables-head">
        ${tabler('plug-connected', 'hw-cables-icon', 32)}
        <div>
          <h2>Plus a box of cables</h2>
          <p>Every kit above also needs wiring that isn't listed: USB and power cables, Ethernet runs, USB extensions, hubs, splitters and adapters for this and that. Expect a drawer of it. Some of what the test setup uses:</p>
        </div>
      </div>
      <ul class="hw-cable-list">
        ${cables.join('\n        ')}
      </ul>
    </aside>

    <!-- exits -->

    <p class="hw-legend">Green links go to the exact item in the test setup; grey links open an Amazon search. <strong>Adapter</strong> marks a part whose other models need a device adapter first; <a href="https://github.com/daysidestation/dayside-station">contributions are welcome</a>.</p>
  </main>

  <footer class="foot">
    <p>${credits.length ? `Photos via Wikimedia Commons: ${credits.join('; ')}.` : ''}</p>
    <p><a href="https://github.com/daysidestation/dayside-station">github.com/daysidestation/dayside-station</a>&nbsp;&middot; <a href="/support">Support</a>&nbsp;&middot; <a href="/privacy">Privacy</a>&nbsp;&middot; <a href="/tos">Terms</a>&nbsp;&middot; <a href="/licenses">Licenses</a></p>
    <!-- social -->
  </footer>

  <script>
  (() => {
    const q = document.getElementById('hw-q');
    const links = [...document.querySelectorAll('.hw-cats a')];
    const room = document.getElementById('hw-room');
    const spaces = [...document.querySelectorAll('.hw-space')];
    const empty = document.querySelector('.hw-empty');
    let area = '';
    // Pick each kit's column count so a wrapped kit never ends on one card.
    function balance() {
      const main = document.querySelector('.hw-main');
      const cs = getComputedStyle(main);
      const min = parseFloat(cs.getPropertyValue('--card-min')), cap = parseFloat(cs.getPropertyValue('--card-max'));
      const gap = parseFloat(cs.getPropertyValue('--gap')), between = parseFloat(cs.getPropertyValue('--between'));
      const frame = 2 * parseFloat(cs.getPropertyValue('--pad')) + 2;
      for (const sp of spaces) {
        if (sp.hidden) continue;
        const w = sp.querySelector('.hw-groups').clientWidth;
        const max = Math.max(2, Math.floor((w + gap) / (min + gap)));
        let line = [], used = 0;
        // Stretch the cards of each line of kits so the line fills the width.
        const flush = () => {
          if (!line.length) return;
          const cols = line.reduce((s, x) => s + x.cols, 0);
          const fixed = between * (line.length - 1) + line.reduce((s, x) => s + (x.cols - 1) * gap + frame, 0);
          const card = Math.min(cap, Math.floor((w - fixed) / cols));
          for (const x of line) { x.k.style.setProperty('--cols', x.cols); x.k.style.setProperty('--card', card + 'px'); }
          line = []; used = 0;
        };
        for (const k of sp.querySelectorAll('.hw-kit')) {
          const n = k.querySelectorAll('.hw-row:not([hidden])').length;
          if (!n) continue;
          if (k.previousElementSibling?.classList.contains('hw-break')) flush();
          const cols = Math.ceil(n / Math.ceil(n / max));
          const need = cols * min + (cols - 1) * gap + frame;
          if (line.length && used + between + need > w) flush();
          used += (line.length ? between : 0) + need;
          line.push({ k, cols });
        }
        flush();
      }
    }
    function apply() {
      const words = q.value.toLowerCase().split(/\\s+/).filter(Boolean);
      let shown = 0;
      for (const sp of spaces) {
        let inSpace = 0;
        for (const k of sp.querySelectorAll('.hw-kit')) {
          let n = 0;
          for (const r of k.querySelectorAll('.hw-row')) {
            const ok = (!area || sp.dataset.area === area) && words.every(w => r.dataset.text.includes(w));
            r.hidden = !ok; if (ok) n++;
          }
          k.hidden = n === 0; inSpace += n;
        }
        sp.hidden = inSpace === 0; shown += inSpace;
      }
      empty.hidden = shown > 0;
      balance();
    }
    const bar = document.querySelector('.hw-bar');
    const barH = () => document.documentElement.style.setProperty('--bar-h', bar.offsetHeight + 'px');
    barH();
    addEventListener('resize', () => { barH(); balance(); });
    function pick(a, scroll) {
      area = a;
      links.forEach(l => l.setAttribute('aria-current', String(l.dataset.area === a)));
      room.value = a;
      apply();
      if (scroll) document.querySelector('.hw-main').scrollIntoView({ block: 'start', behavior: 'smooth' });
      history.replaceState(null, '', a ? '#' + a : location.pathname);
    }
    links.forEach(l => l.addEventListener('click', e => { e.preventDefault(); pick(l.dataset.area, true); }));
    document.querySelectorAll('a[data-jump]').forEach(l => l.addEventListener('click', e => {
      e.preventDefault(); q.value = ''; pick('', false);
      document.getElementById(l.dataset.jump).classList.add('open'); sync();
      document.getElementById(l.dataset.jump).scrollIntoView({ block: 'start', behavior: 'smooth' });
    }));
    document.querySelectorAll('a[data-jump-space]').forEach(l => l.addEventListener('click', e => {
      e.preventDefault(); q.value = ''; pick('', false);
      document.querySelector(\`.hw-space[data-area="\${l.dataset.jumpSpace}"]\`)?.scrollIntoView({ block: 'start', behavior: 'smooth' });
    }));
    // Small screens: each kit folds to its header; tap to open its parts.
    const small = matchMedia('(max-width: 760px)');
    const heads = [...document.querySelectorAll('.hw-kit-head')];
    const sync = () => heads.forEach(h => {
      if (small.matches) { h.setAttribute('role', 'button'); h.tabIndex = 0; h.setAttribute('aria-expanded', String(h.parentElement.classList.contains('open'))); }
      else { h.removeAttribute('role'); h.removeAttribute('tabindex'); h.removeAttribute('aria-expanded'); }
    });
    heads.forEach(h => {
      const toggle = () => { if (!small.matches) return; h.parentElement.classList.toggle('open'); sync(); balance(); };
      h.addEventListener('click', e => { if (!e.target.closest('a')) toggle(); });
      h.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); } });
    });
    small.addEventListener('change', sync); sync();
    q.addEventListener('input', () => { document.querySelector('.hw-main').classList.toggle('searching', !!q.value.trim()); apply(); });
    room.addEventListener('change', () => pick(room.value, true));
    // Kit links are the shareable parts list: copy the full URL on click.
    document.querySelectorAll('.hw-kit-link').forEach(a => a.addEventListener('click', async e => {
      e.preventDefault(); e.stopPropagation();
      const url = location.origin + location.pathname + a.getAttribute('href');
      try { await navigator.clipboard.writeText(url); a.dataset.copied = ''; setTimeout(() => delete a.dataset.copied, 1500); }
      catch { location.hash = a.getAttribute('href'); }
    }));
    const h = location.hash.slice(1);
    const kit = h && document.getElementById(h)?.closest('.hw-kit');
    if (h && links.some(l => l.dataset.area === h)) pick(h, false);
    else balance();
    if (kit) {
      kit.classList.add('open', 'hw-target'); sync(); balance();
      requestAnimationFrame(() => kit.scrollIntoView({ block: 'start', behavior: 'instant' }));
      setTimeout(() => kit.classList.remove('hw-target'), 2500);
    }
    document.fonts?.ready.then(balance);
  })();
  </script>
</body>
</html>
` };
}

fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out);
for (const f of STATIC) fs.cpSync(path.join(root, f), path.join(out, f), { recursive: true });
// Reviewed documentation committed as static pages. Served at /docs/ but left
// out of the sitemap and analytics. A verified preview build renders its own.
if (!docs) {
  // Page URLs carry no trailing slash, so each index.html becomes <page>.html.
  // The host reads a dot as a file extension, so IDs become path segments:
  // school.banks.get is served at /docs/http/school/banks/get. Links to pages
  // end in a slash in the rendered source; links to files do not.
  // published-docs.json.gz is written by tools/docs/publish.mjs.
  const { manifest, files } = JSON.parse(gunzipSync(fs.readFileSync(path.join(root, 'published-docs.json.gz'))));
  const { renderDocs } = await import('./tools/docs/render.mjs');
  const rendered = fs.mkdtempSync(path.join(os.tmpdir(), 'docs-'));
  await renderDocs({ ...Object.fromEntries(Object.entries(files).map(([name, text]) => [name.slice(0, -5), JSON.parse(text)])), manifest }, rendered);
  const source = path.join(rendered, 'docs');
  const unslash = text => text.replace(/(["'])(\/docs(?:\/[^"'#]*)?)\/(?=["'#])/g, (_, quote, url) => quote + url.replaceAll('.', '/'));
  for (const entry of fs.readdirSync(source, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile()) continue;
    const from = path.join(entry.parentPath, entry.name);
    const file = path.join('docs', path.relative(source, from));
    const to = path.join(out, entry.name === 'index.html' ? path.dirname(file).replaceAll('.', '/') + '.html' : file);
    if (fs.existsSync(to)) throw new Error('Two documentation pages share ' + to);
    fs.mkdirSync(path.dirname(to), { recursive: true });
    if (/\.html$|search\.json$/.test(entry.name)) fs.writeFileSync(to, unslash(fs.readFileSync(from, 'utf8')));
    else fs.copyFileSync(from, to);
  }
  fs.rmSync(rendered, { recursive: true, force: true });
}

const page = renderHardware(yaml.load(fs.readFileSync(path.join(root, 'kits.yml'), 'utf8')));
fs.mkdirSync(path.join(out, 'hardware'));
fs.writeFileSync(path.join(out, 'hardware/index.html'), page.html);

// Social links in every page's footer (Tabler brand icons).
const SOCIAL = [
  ['GitHub', 'https://github.com/daysidestation', 'brand-github'],
  ['YouTube', 'https://www.youtube.com/@daysidestation', 'brand-youtube'],
  ['X', 'https://x.com/daysidestation', 'brand-x'],
  ['Facebook', 'https://www.facebook.com/daysidestation', 'brand-facebook'],
  ['Instagram', 'https://www.instagram.com/daysidestation', 'brand-instagram'],
  ['Reddit', 'https://www.reddit.com/r/daysidestation', 'brand-reddit'],
];
const social = `<p class="social">${SOCIAL.map(([label, href, icon]) =>
  `<a href="${href}" rel="me noopener" aria-label="Dayside Station on ${label}" title="${label}">${tabler(icon, 'social-icon', 20)}</a>`).join('')}</p>`;
// Next-step exits where a page ends: add it to a stack, or follow the project by email.
// Without JS the form posts and the uplink Lambda answers with its own page.
const EXITS = `<section class="exits" aria-label="Next steps">
    <div class="exit">
      <h2>Add it to your stack</h2>
      <p>Already running Plex or Home Assistant? Dayside Station runs beside them in Docker. Point your AI agent at the install guide, or follow it by hand.</p>
      <p class="exit-links"><a href="https://github.com/daysidestation/dayside-station#run-it">Install guide</a> &middot; <a href="/hardware/#server">Hardware</a></p>
    </div>
    <div class="exit">
      <h2>Follow the project</h2>
      <p>Not running a server? Get an email when there's something new.</p>
      <form class="exit-form" method="post" action="https://uplink.daysidestation.dev/api/waitlist">
        <input type="hidden" name="list" value="updates">
        <label class="visually-hidden" for="exit-email">Email</label>
        <input id="exit-email" type="email" name="email" required autocomplete="email" placeholder="you@example.com">
        <input type="text" name="website" tabindex="-1" autocomplete="off" class="visually-hidden" aria-hidden="true">
        <button type="submit">Follow</button>
        <p class="exit-status" role="status"></p>
      </form>
    </div>
  </section>
  <script>
  (() => {
    const form = document.querySelector('.exit-form'); if (!form) return;
    const status = form.querySelector('.exit-status'), button = form.querySelector('button');
    form.addEventListener('submit', async e => {
      e.preventDefault();
      button.disabled = true; status.textContent = 'Sending...';
      try {
        const r = await fetch(form.action, { method: 'POST', headers: { accept: 'application/json' }, body: new URLSearchParams(new FormData(form)) });
        const o = await r.json();
        status.textContent = o.title + '. ' + o.text;
        if (o.ok) form.querySelectorAll('input:not([type=hidden]), button').forEach(el => el.hidden = true);
      } catch { status.textContent = 'Something went wrong. Please try again in a minute.'; }
      button.disabled = false;
    });
  })();
  </script>`;
// "Find a setup like yours" (setups.yml): fail the build on a broken link, kit or icon.
const SETUPS_DATA = yaml.load(fs.readFileSync(path.join(root, 'setups.yml'), 'utf8'));
const setupsCtx = contextFrom(root);
const setupsErrors = validateSetups(SETUPS_DATA, setupsCtx);
// (Not fail(): that helper prefixes every message with "kits.yml:".)
if (setupsErrors.length) { console.error('setups.yml:\n  ' + setupsErrors.join('\n  ')); process.exit(1); }
const SETUPS = renderSetups(SETUPS_DATA, setupsCtx);

// Audience landing pages (/for/<id>/), one per setups.yml card, from audiences/<id>.yml.
// LANDING_ALLOW_MISSING=1 skips cards with no file yet (local drafting only; production builds need all).
const KITS_DATA = yaml.load(fs.readFileSync(path.join(root, 'kits.yml'), 'utf8'));
const landingCtx = {
  kits: new Map(KITS_DATA.spaces.flatMap(s => s.kits || []).map(k => [k.id, k])),
  parts: KITS_DATA.parts || {},
  iconExists: setupsCtx.iconExists,
  fileExists: f => fs.existsSync(path.join(root, f)),
};
const FEATURE = SETUPS_DATA.feature || null;
const CARDS = [...SETUPS_DATA.rows.flatMap(r => r.cards), ...(FEATURE ? [FEATURE] : [])];
const AUDIENCES = loadAudiences(root, CARDS.map(c => c.id)).filter(a => !(a.missing && process.env.LANDING_ALLOW_MISSING));
const landingErrors = AUDIENCES.flatMap(a => validateAudience(a, CARDS.find(c => c.id === a.id), landingCtx));
if (landingErrors.length) { console.error('audiences/:\n  ' + landingErrors.join('\n  ')); process.exit(1); }
const forOf = new Map(AUDIENCES.map(a => [a.id, a.for]));
const ROWS = SETUPS_DATA.rows.map(r => ({ ...r, cards: r.cards.filter(c => forOf.has(c.id)).map(c => ({ ...c, for: forOf.get(c.id) })) }));
const homeSrc = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const SUNRISE = homeSrc.match(/<svg class="sunrise"[\s\S]*?<\/svg>/)[0];
// Plex asks for an attribution of its marks wherever its name is used; the exits box on every page names it.
// Factual only: no licence, partnership or endorsement is claimed.
const MARKS = '\n    <p class="foot-marks">Plex and Plex Media Server are trademarks of Plex, Inc. Other product names are trademarks of their owners, named here only to describe what Dayside Station works with or compares to; it is an independent open-source project, not affiliated with or endorsed by them.</p>';
const FOOTER = homeSrc.slice(homeSrc.indexOf('<footer'), homeSrc.indexOf('</footer>') + '</footer>'.length);
const NAV = homeSrc.slice(homeSrc.indexOf('<header class="nav">'), homeSrc.indexOf('</header>') + '</header>'.length)
  .replace(/href="#/g, 'href="/#');
// Use the same drawing for the standalone download and the chapter links.
const pyramid = illustratePyramid(fs.readFileSync(path.join(root, 'assets/self-hosting.svg'), 'utf8'));
const essay = fs.readFileSync(path.join(root, 'philosophy.html'), 'utf8')
  .replace('<!-- nav -->', () => NAV.replace('href="/philosophy/"', 'href="/philosophy/" aria-current="page"'))
  .replace('<!-- pyramid -->', () => pyramid)
  .replace('<!-- projects -->', projectStrip)
  .replace('<!-- footer -->', () => FOOTER);
fs.mkdirSync(path.join(out, 'philosophy'), { recursive: true });
fs.writeFileSync(path.join(out, 'philosophy/index.html'), essay);
const guides = [
  ['philosophy/research', 'Research &amp; Ideas', 'Read eleven works on habits, attention, family culture and human flourishing alongside the design decisions they illuminate in Dayside Station.', 'research.yml'],
  ['what', 'What it does', 'Explore eight ways Dayside Station connects media, wellness, learning, personal records, household routines, finance, games and news.'],
  ['how', 'How it works', 'Follow a heart-rate reading from a bike to a TV and see how a Dayside Station server connects devices and household rules.'],
  ['for', 'Who it’s for', 'Find a Dayside Station setup for your household, interests and home server.'],
];
for (const [slug, title, description, source = slug + '.html'] of guides) {
  const url = `/${slug}/`;
  const nav = NAV.replace(`href="${url}"`, `href="${url}" aria-current="page"`);
  const raw = fs.readFileSync(path.join(root, source), 'utf8');
  const body = source === 'research.yml' ? renderResearch(yaml.load(raw)) : raw;
  fs.mkdirSync(path.join(out, slug), { recursive: true });
  fs.writeFileSync(path.join(out, slug, 'index.html'), `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${title} · Dayside Station</title>
  <meta name="description" content="${description}">
  <link rel="canonical" href="${SITE}${url}">
  <meta property="og:title" content="${title} · Dayside Station">
  <meta property="og:description" content="${description}">
  <meta property="og:url" content="${SITE}${url}">
  <meta property="og:image" content="${SITE}/assets/social/og.png">
  <link rel="icon" href="/assets/logo.svg" type="image/svg+xml">
  <link rel="stylesheet" href="/assets/tokens.css">
  <link rel="stylesheet" href="/styles.css">
  <script src="/assets/nav.js" defer></script>
</head>
<body>
  ${nav}
  <main class="guide">${body}</main>
  ${FOOTER}
</body>
</html>`);
}
for (const a of AUDIENCES) {
  const html = renderLanding(a, {
    rows: FEATURE ? [...ROWS, { label: FEATURE.label, cards: [{ ...FEATURE, for: forOf.get(FEATURE.id) }] }] : ROWS, card: CARDS.find(c => c.id === a.id), ctx: landingCtx, site: SITE, sunrise: SUNRISE,
    icon: (n, sz) => tabler(n, '', sz), nav: NAV.replace('<!-- who -->', () => renderWhoMenu(ROWS, a.id, FEATURE)), footer: FOOTER, exits: EXITS,
  });
  fs.mkdirSync(path.join(out, 'for', a.id), { recursive: true });
  fs.writeFileSync(path.join(out, 'for', a.id, 'index.html'), html);
}
const WHO = renderWhoMenu(ROWS, undefined, FEATURE);
for (const f of fs.readdirSync(out, { recursive: true }).filter(f => f.endsWith('.html'))) {
  const file = path.join(out, f);
  const html = fs.readFileSync(file, 'utf8');
  const next = html.replace('<!-- site-navigation -->', () => file === path.join(out, 'hardware/index.html')
    ? NAV.replace('href="/hardware/"', 'href="/hardware/" aria-current="page"') : NAV)
    .replace('<!-- social -->', () => social + MARKS).replace('<!-- exits -->', () => EXITS)
    .replace('<!-- setups -->', () => SETUPS).replace('<!-- who -->', () => WHO)
    .replace(/<i data-icon="([a-z0-9-]+)" data-size="(\d+)"(?: class="([^"]*)")?(?: data-label="([^"]*)")?><\/i>/g,
      (_, n, sz, c = '', l) => tabler(n, c, Number(sz), l));
  if (next !== html) fs.writeFileSync(file, next);
}
console.log(`built dist/ with hardware page: ${page.total} kits, ${page.parts} parts; ${AUDIENCES.length} audience pages`);

// Sitemap: every public page, dated by its source file's last change.
const lastmod = f => {
  try {
    const d = execFileSync('git', ['log', '-1', '--format=%cs', '--', f], { cwd: root, encoding: 'utf8' }).trim();
    if (d) return d;
  } catch {}
  return fs.statSync(path.join(root, f)).mtime.toISOString().slice(0, 10);
};
const urls = [['/', 'index.html'], ...guides.map(([slug, , , file]) => [`/${slug}/`, file ?? slug + '.html']), ['/hardware/', 'kits.yml'], ['/philosophy/', 'philosophy.html'], ...AUDIENCES.map(a => [pageUrl(a.id), `audiences/${a.id}.yml`]), ['/privacy', 'privacy.html'], ['/tos', 'tos.html'], ['/licenses', 'licenses.html'], ['/support', 'support.html']];
const docsUrls = [];
if (docs) {
  const { renderDocs } = await import('./tools/docs/render.mjs');
  // The receiver pins the independently verified descriptor in DOCS_TRUST.
  // Supplying files alone cannot turn on execution.
  const worker = process.env.DOCS_WORKER_DIR && {
    ...JSON.parse(fs.readFileSync(process.env.DOCS_TRUST,'utf8')).worker,
    directory: process.env.DOCS_WORKER_DIR
  };
  const paths = await renderDocs({ ...docs.payload, manifest: docs.manifest }, out, worker);
  for (const file of paths.filter(p => p.endsWith('/index.html'))) {
    docsUrls.push(`  <url><loc>${SITE}/${file.slice(0,-10)}</loc><lastmod>${docs.manifest.buildUtc.slice(0,10)}</lastmod></url>`);
  }
}
fs.writeFileSync(path.join(out, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map(([u, f]) => `  <url><loc>${SITE}${u}</loc><lastmod>${lastmod(f)}</lastmod></url>`).concat(docsUrls).join('\n')}
</urlset>
`);

// Analytics: added only when the hosting settings provide it (set by deploy/run.sh from
// Infisical), so this public repo names no site id or proxy path. The script and its
// beacon load from this site's own domain through hosting rewrites.
const { CLICKY_SITE_ID, CLICKY_JS_PATH } = process.env;
if (CLICKY_SITE_ID && CLICKY_JS_PATH) {
  const tag = `<script async data-id="${esc(CLICKY_SITE_ID)}" src="${esc(CLICKY_JS_PATH)}"></script>`;
  const pages = fs.readdirSync(out, { recursive: true }).filter(f => f.endsWith('.html') && !f.startsWith('docs' + path.sep));
  for (const f of pages) {
    const file = path.join(out, f);
    fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replace('</head>', `  ${tag}\n</head>`));
  }
  console.log(`analytics tag added to ${pages.length} pages`);
}

if (stage) {
  const previous = path.join(stage, 'previous');
  if (fs.existsSync(destination)) fs.renameSync(destination,previous);
  try {
    fs.renameSync(out,destination);
  } catch (error) {
    if (fs.existsSync(previous)) fs.renameSync(previous,destination);
    throw error;
  }
  fs.rmSync(previous,{recursive:true,force:true});
}
