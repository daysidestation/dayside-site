# "Find a setup like yours": homepage section design

Date: 2026-12-15. Status: approved by the owner (organisation, lists, layout and copy).

## 1. Purpose

SaaS sites list the industries they serve so a visitor can say "this is for me". Dayside Station lists the kinds of homes and interests it fits. The visitor finds their card, opens it, and sees two or three concrete things Dayside does for them, with links to the areas and the optional hardware.

Positioning rules that apply (from the owner): household **and** lifestyle carry equal weight; family framing must not be exclusive (a solo adult in a small apartment must see themselves); the floor is a phone, tablet or computer; never call it an app.

## 2. Decisions

| Question | Decision |
|---|---|
| What the section does | Cards open a panel in place (no landing pages yet). Each card has an anchor so a link can open it directly. |
| Organisation | Two rows of equal weight: **Your home** and **Your interests**. Six cards each. |
| Placement | Between "Start anywhere" and "How it works". |
| Left out for now | Digital signage, events and conferences, classrooms, dorms (no product support today); budgeters (a bullet, not a card); readers and journalers (merged into Lifeloggers, Solo and Media). |
| Heading | "Find a setup like yours" |

Reviewed with an independent model (Fable), which proposed the headings, the 6 + 6 lists and the cuts.

## 3. Layout and behaviour

- Each row has a small uppercase label in the hero-label style (Gabarito 700, step −1, Deep Green).
- Cards: white, `line` border, `r-md` radius, 24px Tabler icon over a two- or three-word name in Gabarito 600. No coloured bars (those belong to the hero tiles). Desktop: 6×1 per row. Under 900px: 3×2. Under 560px: 2×3.
- The open card has a Deep Green border and icon on a light green fill (distinct from the focus ring), and `aria-expanded="true"`.
- One shared panel per row, inserted under that row. One panel open at a time across both rows; clicking the open card closes it.
- Cards are `<button>`s with `aria-controls`; the panel is a `role="region"` labelled by the card name.
- Each card has an anchor: `#for-<id>`. Loading the page with that hash opens the panel and scrolls the row into view. Opening a card updates the hash with `history.replaceState` (no scroll jump, no history spam).
- Without JavaScript, all twelve panels render stacked under their rows, so nothing is hidden.

## 4. Panel pattern

1. A one-line summary in the person's terms.
2. Two or three bullets. **The first always works with only a phone, tablet or browser.**
3. Links: the matching area cards on the page (`#media` …) and the matching kits on the hardware page (`/hardware/#<kit-id>`), under the label "Optional hardware". A card with no hardware says "No extra hardware needed."

Family wording ("a parent's finger", "a child's room") stays out of non-family panels.

## 5. Content

Source of truth: `setups.yml`. Icons are Tabler outline names.

### Your home

| id | Name | Icon | Summary | Bullets | Areas | Kits |
|---|---|---|---|---|---|---|
| solo | Solo and small apartments | user | One person, one server, and the parts of the day you care about. | Log meals, workouts and journal entries from your phone, in one place you own. · Your films, music, photos and books, from your own library, on any screen. · A morning paper printed with your calendar and the news you follow. | personal, media, news | morning-paper, tv-setup |
| housemates | Couples and housemates | users | A shared home without a shared account at a tech company. | A shared calendar, lists and a household budget everyone can see from their phone. · Each person keeps their own logs, media history and settings on the same server. | personal, finance, household | kitchen-screen, zigbee |
| families | Families with kids | users-group | House rules the house itself can keep. | Schoolwork, practice and chores tracked per child, from a phone or tablet. · Screen time earned and spent by your own rules, unlocked by a parent's approval. · Stories, music and shows on the TV or a bedside speaker, from your own library. | learning, play, media | school-desk, fingerprint-unlock, dial-a-story |
| homeschoolers | Homeschoolers | backpack | A school day that runs, grades and records itself. | Flashcards, language practice and assignments on any tablet or laptop. · Paper bubble-sheet quizzes graded the moment they're scanned. · Students tap a card to sign in, and each finished task prints a slip. | learning | school-desk, quizzes, tap-in, slips |
| learners | Students and self-learners | books | Steady practice, with the record kept for you. | Flashcards and spaced language practice from your phone or browser. · Piano lessons and sheet music that hear what you play over MIDI. | learning | piano-kiosk, midi-link |
| selfhosters | Already running a home server | server-2 | Connect what you've already set up. | Plex, Immich, Audiobookshelf, Komga, FreshRSS and Home Assistant become one system with shared rules. · Runs in Docker next to your current stack; your data stays in plain files. | how (+ GitHub link) | none |

### Your interests

| id | Name | Icon | Summary | Bullets | Areas | Kits |
|---|---|---|---|---|---|---|
| lifeloggers | Lifeloggers and the quantified self | timeline-event | A record of your days that stays in your own files. | Journal entries, voice memos, calendar and where you went, on one timeline. · Meals, workouts, weight and sleep in the same place, ready to query. | personal, wellness | food-logging, car-log |
| fitness | Health and fitness | run | Training data that does something during the workout. | Workouts from your watch or Strava, logged alongside meals and weight. · Live heart-rate zones on a gym screen; your show pauses when you drop out of zone. | wellness | gym-screen, hr-zones, cycle-game |
| media | Media and library self-hosters | movie | Your library, playing where it makes sense. | Plex, photos, audiobooks and comics behind one front end on any screen. · Framed art on the TV when nobody's watching; tap a tagged book to hear it read. | media | tv-setup, tap-to-listen, eink |
| music | Music and piano learners | piano | Practice that listens. | Sheet music, lessons and games that follow what you play on a MIDI keyboard. · Practice history and progress kept from day one. | learning | piano-kiosk, midi-link, quiet-practice |
| automation | Home-automation tinkerers | bulb | Your Home Assistant, with a household around it. | Rules that span devices and data: workout effort drives the fan, a doorbell pauses the show. · Energy, cameras and e-paper dashboards next to everything else. | household | zigbee, energy, cameras, eink |
| gamers | Gamers and retro collectors | device-gamepad-2 | Console classics and party games on your own screens. | Retro games on the TV or a tablet, with saves kept on your server. · Party games where phones are the controllers and the TV is the board. | play | retro-games, party-games |

Open checks (the owner approved the copy; verify before or soon after shipping): Strava sync is shipped, not only on the owner's setup; Finance supports more than one person viewing it.

## 6. Build

- `setups.yml` holds the rows and cards (section 5).
- `tools/setups/render.mjs` validates it (areas against ids in `index.html`, kits against `kits.yml`, icons against Tabler, id and link formats, family wording) and renders it; icons are `<i data-icon>` placeholders that `build.mjs` expands. `build.mjs` replaces the `<!-- setups -->` placeholder and exits with a `setups.yml:` error on any problem.
- Without JavaScript the panels are visible and the cards read as expanded. An inline script in `<head>` adds a `js` class so the panels start hidden; `assets/setups.js` (deferred) then adds `role="region"`, collapses the cards, adds `.setups-live` (which turns on the open-card style), and handles clicks and `#for-*` links.
- Styles in `styles.css` use tokens only (the stylesheet lint applies).

## 7. Testing

- `tools/setups/render.test.mjs` (node:test; error cases use an inline fixture): every area anchor exists in `index.html`; every kit id exists in `kits.yml`; every icon exists; ids are unique; each card has a summary and 2–3 bullets; no family wording ("parent", "child", "kid") outside the families and homeschoolers cards.
- Screenshots at 1440 and 390: closed, one panel open, opened from `#for-homeschoolers`, and with JavaScript disabled.
- Keyboard: Tab reaches each card, Enter/Space toggles, focus ring visible.
