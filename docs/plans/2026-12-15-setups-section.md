# "Find a setup like yours" Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Add a homepage section with two rows of six cards ("Your home", "Your interests"); each card opens a panel in place with what Dayside Station does for that kind of person, linking to the areas on the page and the optional hardware kits.

**Architecture:** Content lives in `setups.yml`. A pure module, `tools/setups/render.mjs`, validates it against `index.html` anchors, `kits.yml` and the Tabler icon set, and renders HTML. `build.mjs` replaces a `<!-- setups -->` placeholder in the built `index.html` and fails the build on any validation error. `assets/setups.js` adds the open/close behaviour; without it every panel stays visible.

**Tech Stack:** Node 22 ESM, `node:test`, `js-yaml` (already a dependency), Tabler icons through the existing `<i data-icon>` build pass, tokens from `assets/tokens.css`.

**Design:** `docs/plans/2026-12-15-setups-section-design.md` (read section 5 for the copy and section 3 for behaviour).

**Ground rules**
- Work in the worktree `~/Documents/GitHub/dayside-site-tokens` on branch `feature/style-tokens` (it is level with `origin/main` at the start). Commit per task.
- Never push without the owner's go-ahead: pushing `main` deploys the live site through Amplify.
- `styles.css` is linted (`tools/tokens/lint.test.mjs`): colours, radii and font sizes come from tokens only.
- Screenshots: `zsh tools/shoot.sh <label>` writes to `/tmp/dayside-shots/<label>/`. Look at them.

---

### Task 1: The content file

**Files:**
- Create: `setups.yml`

**Step 1: Write the file** (copy from design section 5, unchanged)

```yaml
# "Find a setup like yours" on the homepage. Rendered by tools/setups/render.mjs.
# Rules (design doc section 4): the first bullet works with only a phone, tablet or browser;
# family wording only in the families and homeschoolers cards; areas are ids on index.html;
# kits are ids in kits.yml; icons are Tabler outline names.
heading: Find a setup like yours
rows:
  - id: home
    label: Your home
    cards:
      - id: solo
        name: Solo and small apartments
        icon: user
        summary: One person, one server, and the parts of the day you care about.
        bullets:
          - Log meals, workouts and journal entries from your phone, in one place you own.
          - Your films, music, photos and books, from your own library, on any screen.
          - A morning paper printed with your calendar and the news you follow.
        areas: [personal, media, news]
        kits: [morning-paper, tv-setup]
      - id: housemates
        name: Couples and housemates
        icon: users
        summary: A shared home without a shared account at a tech company.
        bullets:
          - A shared calendar, lists and a household budget everyone can see from their phone.
          - Each person keeps their own logs, media history and settings on the same server.
        areas: [personal, finance, household]
        kits: [kitchen-screen, zigbee]
      - id: families
        name: Families with kids
        icon: users-group
        summary: House rules the house itself can keep.
        bullets:
          - Schoolwork, practice and chores tracked per child, from a phone or tablet.
          - Screen time earned and spent by your own rules, unlocked by a parent's approval.
          - Stories, music and shows on the TV or a bedside speaker, from your own library.
        areas: [learning, play, media]
        kits: [school-desk, fingerprint-unlock, dial-a-story]
      - id: homeschoolers
        name: Homeschoolers
        icon: backpack
        summary: A school day that runs, grades and records itself.
        bullets:
          - Flashcards, language practice and assignments on any tablet or laptop.
          - Paper bubble-sheet quizzes graded the moment they're scanned.
          - Students tap a card to sign in, and each finished task prints a slip.
        areas: [learning]
        kits: [school-desk, quizzes, tap-in, slips]
      - id: learners
        name: Students and self-learners
        icon: books
        summary: Steady practice, with the record kept for you.
        bullets:
          - Flashcards and spaced language practice from your phone or browser.
          - Piano lessons and sheet music that hear what you play over MIDI.
        areas: [learning]
        kits: [piano-kiosk, midi-link]
      - id: selfhosters
        name: Already running a home server
        icon: server-2
        summary: Connect what you've already set up.
        bullets:
          - Plex, Immich, Audiobookshelf, Komga, FreshRSS and Home Assistant become one system with shared rules.
          - Runs in Docker next to your current stack; your data stays in plain files.
        areas: [how]
        links:
          - { label: Source on GitHub, href: "https://github.com/daysidestation/dayside-station" }
        kits: []
  - id: interests
    label: Your interests
    cards:
      - id: lifeloggers
        name: Lifeloggers and the quantified self
        icon: timeline-event
        summary: A record of your days that stays in your own files.
        bullets:
          - Journal entries, voice memos, calendar and where you went, on one timeline.
          - Meals, workouts, weight and sleep in the same place, ready to query.
        areas: [personal, wellness]
        kits: [food-logging, car-log]
      - id: fitness
        name: Health and fitness
        icon: run
        summary: Training data that does something during the workout.
        bullets:
          - Workouts from your watch or Strava, logged alongside meals and weight.
          - Live heart-rate zones on a gym screen; your show pauses when you drop out of zone.
        areas: [wellness]
        kits: [gym-screen, hr-zones, cycle-game]
      - id: media
        name: Media and library self-hosters
        icon: movie
        summary: Your library, playing where it makes sense.
        bullets:
          - Plex, photos, audiobooks and comics behind one front end on any screen.
          - Framed art on the TV when nobody's watching; tap a tagged book to hear it read.
        areas: [media]
        kits: [tv-setup, tap-to-listen, eink]
      - id: music
        name: Music and piano learners
        icon: piano
        summary: Practice that listens.
        bullets:
          - Sheet music, lessons and games that follow what you play on a MIDI keyboard.
          - Practice history and progress kept from day one.
        areas: [learning]
        kits: [piano-kiosk, midi-link, quiet-practice]
      - id: automation
        name: Home-automation tinkerers
        icon: bulb
        summary: Your Home Assistant, with a household around it.
        bullets:
          - "Rules that span devices and data: workout effort drives the fan, a doorbell pauses the show."
          - Energy, cameras and e-paper dashboards next to everything else.
        areas: [household]
        kits: [zigbee, energy, cameras, eink]
      - id: gamers
        name: Gamers and retro collectors
        icon: device-gamepad-2
        summary: Console classics and party games on your own screens.
        bullets:
          - Retro games on the TV or a tablet, with saves kept on your server.
          - Party games where phones are the controllers and the TV is the board.
        areas: [play]
        kits: [retro-games, party-games]
```

**Step 2: Check it parses**

Run: `node -e "const y=require('js-yaml');const d=y.load(require('fs').readFileSync('setups.yml','utf8'));console.log(d.rows.map(r=>r.cards.length))"`
Expected: `[ 6, 6 ]`

**Step 3: Commit**

```bash
git add setups.yml docs/plans/2026-12-15-setups-section-design.md docs/plans/2026-12-15-setups-section.md
git commit -m "docs: setups section design, plan and content"
```

---

### Task 2: Validation

**Files:**
- Create: `tools/setups/render.mjs`
- Test: `tools/setups/render.test.mjs`

**Step 1: Write the failing test**

```js
// tools/setups/render.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import yaml from 'js-yaml';
import { validateSetups, renderSetups, contextFrom } from './render.mjs';

const root = new URL('../../', import.meta.url).pathname;
const data = yaml.load(fs.readFileSync(root + 'setups.yml', 'utf8'));
const ctx = contextFrom(root);

test('the content file is valid', () => {
  assert.deepEqual(validateSetups(data, ctx), []);
});

test('two rows of six', () => {
  assert.deepEqual(data.rows.map(r => r.cards.length), [6, 6]);
});

test('an unknown kit, area or icon is reported', () => {
  const bad = structuredClone(data);
  bad.rows[0].cards[0].kits.push('no-such-kit');
  bad.rows[0].cards[0].areas.push('nowhere');
  bad.rows[0].cards[0].icon = 'no-such-icon';
  const errors = validateSetups(bad, ctx).join('\n');
  assert.match(errors, /no-such-kit/);
  assert.match(errors, /nowhere/);
  assert.match(errors, /no-such-icon/);
});

test('ids are unique and bullets number 2-3', () => {
  const bad = structuredClone(data);
  bad.rows[1].cards[0].id = 'solo';
  bad.rows[1].cards[1].bullets = ['only one'];
  const errors = validateSetups(bad, ctx).join('\n');
  assert.match(errors, /duplicate id "solo"/);
  assert.match(errors, /fitness: 1 bullets/);
});

test('family wording stays in the family cards', () => {
  const bad = structuredClone(data);
  bad.rows[1].cards[0].bullets[0] = 'Track what your kids eat.';
  assert.match(validateSetups(bad, ctx).join('\n'), /lifeloggers: family wording/);
});
```

**Step 2: Run it to see it fail**

Run: `node --test tools/setups/render.test.mjs`
Expected: FAIL, `Cannot find module './render.mjs'`.

**Step 3: Implement validation**

```js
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

export function renderSetups() { throw new Error('not yet'); }
```

**Step 4: Run the tests**

Run: `node --test tools/setups/render.test.mjs`
Expected: all 5 pass. If "the content file is valid" fails, the message names the card and the missing kit/area/icon: fix `setups.yml`, not the validator.

**Step 5: Commit**

```bash
git add tools/setups/render.mjs tools/setups/render.test.mjs
git commit -m "feat(setups): validate the setups content against the page, kits and icons"
```

---

### Task 3: Rendering

**Files:**
- Modify: `tools/setups/render.mjs` (replace the `renderSetups` stub)
- Test: `tools/setups/render.test.mjs` (add tests)

**Step 1: Add the failing tests**

```js
test('renders a button and a labelled region per card', () => {
  const html = renderSetups(data, ctx);
  assert.equal((html.match(/<button type="button" class="setup-card"/g) || []).length, 12);
  assert.equal((html.match(/role="region"/g) || []).length, 12);
  assert.match(html, /<button[^>]*id="for-homeschoolers-card"[^>]*aria-expanded="false"[^>]*aria-controls="for-homeschoolers"/);
  assert.match(html, /<div class="setup-panel" id="for-homeschoolers" role="region" aria-labelledby="for-homeschoolers-card">/);
});

test('panels link areas and kits, and say when no hardware is needed', () => {
  const html = renderSetups(data, ctx);
  assert.match(html, /<a href="#learning">Learning<\/a>/);
  assert.match(html, /<a href="\/hardware\/#quizzes">Bubble-sheet quizzes<\/a>/);
  assert.match(html, /No extra hardware needed\./);
  assert.match(html, /<a href="https:\/\/github.com\/daysidestation\/dayside-station">Source on GitHub<\/a>/);
});

test('icons are build placeholders at 24px', () => {
  assert.match(renderSetups(data, ctx), /<i data-icon="backpack" data-size="24"><\/i>/);
});

test('text is escaped', () => {
  const d = structuredClone(data);
  d.rows[0].cards[0].summary = '<b>&';
  assert.match(renderSetups(d, ctx), /&lt;b&gt;&amp;/);
});
```

**Step 2: Run to see them fail**

Run: `node --test tools/setups/render.test.mjs`
Expected: the 4 new tests FAIL with "not yet".

**Step 3: Implement**

```js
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
```

**Step 4: Run the tests**

Run: `node --test tools/setups/render.test.mjs`
Expected: 9 passing.

**Step 5: Commit**

```bash
git add tools/setups/render.mjs tools/setups/render.test.mjs
git commit -m "feat(setups): render cards and panels"
```

---

### Task 4: Put it on the page

**Files:**
- Modify: `index.html` (placeholder between the `#areas` and `#how` sections; script tag next to `assets/nav.js`)
- Modify: `build.mjs:6-10` (import), `build.mjs:~438-444` (post-pass)

**Step 1: Placeholder and script**

In `index.html`, between `</section>` closing `#areas` and `<section id="how" class="how">`:

```html
    <!-- setups -->

```

and after `<script src="assets/nav.js" defer></script>`:

```html
  <script src="assets/setups.js" defer></script>
```

**Step 2: Render in the build**

Imports at the top of `build.mjs`:

```js
import { validateSetups, renderSetups, contextFrom } from './tools/setups/render.mjs';
```

Before the post-pass loop (`for (const f of fs.readdirSync(out, ...`):

```js
// "Find a setup like yours" (setups.yml): fail the build on a broken link, kit or icon.
const SETUPS_DATA = yaml.load(fs.readFileSync(path.join(root, 'setups.yml'), 'utf8'));
const setupsCtx = contextFrom(root);
const setupsErrors = validateSetups(SETUPS_DATA, setupsCtx);
// (Not fail(): that helper prefixes every message with "kits.yml:".)
if (setupsErrors.length) { console.error('setups.yml:\n  ' + setupsErrors.join('\n  ')); process.exit(1); }
const SETUPS = renderSetups(SETUPS_DATA, setupsCtx);
```

In the loop, add the replacement **before** the `<i data-icon>` replacement (so the card icons get expanded):

```js
  const next = html.replace('<!-- social -->', () => social).replace('<!-- exits -->', () => EXITS)
    .replace('<!-- setups -->', () => SETUPS)
    .replace(/<i data-icon="([a-z0-9-]+)" ...
```

**Step 3: Build and check**

Run: `node build.mjs && grep -c 'class="setup-card"' dist/index.html && grep -c 'data-icon' dist/index.html`
Expected: build passes; `12`; `0` (every placeholder expanded).

**Step 4: Commit**

```bash
git add index.html build.mjs
git commit -m "feat(setups): render the section into the homepage at build time"
```

(`assets/setups.js` does not exist yet; the 404 is harmless until Task 6.)

---

### Task 5: Styles

**Files:**
- Modify: `styles.css` (new block after the `.domains` / `.domain` rules)

**Step 1: Add the styles**

```css
/* Find a setup like yours (setups.yml). Two rows of six; one panel open at a time (assets/setups.js). */
.setups { max-width: var(--content); margin: 0 auto; padding: var(--space-8) var(--space-5) 0; }
.setup-row + .setup-row { margin-top: var(--space-6); }
.setup-row .eyebrow { margin-bottom: var(--space-3); }
.setup-cards { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: var(--space-3); }
.setup-card {
  display: flex; flex-direction: column; align-items: center; justify-content: center; gap: var(--space-2);
  padding: var(--space-4) var(--space-2); background: var(--white); border: 1px solid var(--line); border-radius: var(--r-md);
  font: 600 var(--step--1)/1.25 var(--font-display); color: var(--ink); text-align: center; text-wrap: balance; cursor: pointer;
}
.setup-card svg { color: var(--muted); }
.setup-card:hover { border-color: var(--line-strong); }
.setup-card[aria-expanded="true"] { border-color: var(--accent); box-shadow: inset 0 0 0 1px var(--accent); }
.setup-card[aria-expanded="true"] svg { color: var(--accent); }
.setup-panel { margin-top: var(--space-3); padding: var(--space-5); background: var(--white); border: 1px solid var(--line); border-radius: var(--r-lg); }
.setup-panel h3 { font: 700 var(--step-1)/1.25 var(--font-display); margin: 0 0 var(--space-1); }
.setup-summary { margin: 0 0 var(--space-3); color: var(--muted); }
.setup-panel ul { margin: 0 0 var(--space-4); padding-left: 1.2em; }
.setup-panel li { margin: var(--space-1) 0; }
.setup-links { display: flex; flex-wrap: wrap; gap: var(--space-1) var(--space-5); margin: 0; font-size: var(--step--1); color: var(--muted); }
.setup-links a { color: var(--accent); font-weight: 500; }
@media (max-width: 900px) { .setup-cards { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
@media (max-width: 560px) { .setups { padding-top: var(--space-7); } .setup-cards { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
```

**Step 2: Lint and build**

Run: `npm test && node build.mjs`
Expected: all tests pass (the stylesheet lint included), build passes.

**Step 3: Look at it (all panels open, the no-JavaScript state)**

Run: `zsh tools/shoot.sh setups-nojs` and open `/tmp/dayside-shots/setups-nojs/home-1440.png` and `home-390.png`.
Expected: heading, two labelled rows of cards (6 across on desktop, 2 across on the phone), then all panels stacked under their row, readable.

**Step 4: Commit**

```bash
git add styles.css
git commit -m "style(setups): cards, panels and the responsive grid"
```

---

### Task 6: Behaviour

**Files:**
- Create: `assets/setups.js`

**Step 1: Write it**

```js
// "Find a setup like yours": one panel open at a time across both rows.
// Without this script every panel stays visible (see tools/setups/render.mjs).
(() => {
  const root = document.getElementById('setups');
  if (!root) return;
  const cards = [...root.querySelectorAll('.setup-card')];
  const panelOf = card => document.getElementById(card.getAttribute('aria-controls'));
  const show = (open, { scroll = false } = {}) => {
    for (const c of cards) {
      c.setAttribute('aria-expanded', String(c === open));
      panelOf(c).hidden = c !== open;
    }
    // Keep the address shareable without adding history entries or jumping the page.
    history.replaceState(null, '', open ? '#' + open.getAttribute('aria-controls') : location.pathname + location.search);
    if (open && scroll) open.closest('.setup-row').scrollIntoView({ block: 'start', behavior: 'smooth' });
  };
  for (const c of cards) {
    panelOf(c).hidden = true;
    c.addEventListener('click', () => show(c.getAttribute('aria-expanded') === 'true' ? null : c));
  }
  const fromHash = () => {
    const c = cards.find(c => '#' + c.getAttribute('aria-controls') === location.hash);
    if (c) show(c, { scroll: true });
  };
  fromHash();
  addEventListener('hashchange', fromHash);
})();
```

`assets/` is copied whole by the build (`STATIC` in `build.mjs`), so no build change is needed.

**Step 2: Build and screenshot three states**

```bash
node build.mjs
python3 -m http.server 8765 --directory dist >/dev/null 2>&1 & SRV=$!; sleep 1
CH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"; O=/tmp/dayside-shots/setups; mkdir -p $O
"$CH" --headless=new --hide-scrollbars --virtual-time-budget=4000 --window-size=1440,1800 --screenshot=$O/closed.png "http://localhost:8765/#setups"
"$CH" --headless=new --hide-scrollbars --virtual-time-budget=4000 --window-size=1440,1800 --screenshot=$O/open.png "http://localhost:8765/#for-homeschoolers"
kill $SRV
```

Expected: `closed.png` shows the two rows with no panels; `open.png` shows the "Your home" row with Homeschoolers outlined in Deep Green and its panel underneath, the other row closed.

**Step 3: Keyboard check (headed Chrome)**

Open `http://localhost:8765/` in Chrome, Tab to the first card: the focus ring shows; Enter opens it; Space on the same card closes it; Tab moves card to card in reading order.

**Step 4: Commit**

```bash
git add assets/setups.js
git commit -m "feat(setups): open one panel at a time, open from a #for-<id> link"
```

---

### Task 7: Final check

**Step 1:** `npm test`: every test passes.
**Step 2:** `node build.mjs && zsh tools/shoot.sh setups-after`: compare home at 1440 and 390 with the last shots; the hero and the sections around the new one are unchanged.
**Step 3:** Phone check with a panel open: in the 390 iframe shot (`tools/shoot.sh` pattern) using `#for-fitness`, the panel's links wrap cleanly and nothing overflows.
**Step 4:** Ask the owner to look at it locally. Push to `main` (`git push origin feature/style-tokens:main`) only with their go-ahead; Amplify then deploys it.
