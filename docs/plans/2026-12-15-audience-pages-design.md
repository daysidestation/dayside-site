# Audience landing pages: design

Status: built 2026-12-15. Supersedes the in-place panels of the "Find a setup like yours"
section (docs/plans/2026-12-15-setups-section-design.md): the homepage cards now link here.

## Purpose

Each of the twelve setups (setups.yml) gets a page at `/for/<id>/`. A page is a cold-start
landing page: the link the owner shares when engaging that community, so it assumes the reader
has never heard of Dayside Station. The brand is therefore prominent: a brand pill that doubles
as an audience switcher, a fixed lead sentence explaining the product, and a closing brand band
with the stacked lockup.

## Page structure (top to bottom)

1. Hero: brand pill switcher ("Dayside Station for …"), headline, the fixed lead sentence plus an
   audience intro, Follow / Try the demo, the release status, and an area illustration.
   The spinning sun sits behind the hero, as on the homepage.
2. What it does for you: 4–6 features as numbered rows beside one card. The card shows a
   screenshot slot, the feature text and three facts (What you see / What you need / Where it
   lives). It rotates every 7 s while on screen; hover or focus pauses it, a click or arrow key
   stops it, Pause/Play toggles it, and reduced motion turns it off. Panels share one grid cell,
   so the card never changes height; screenshots crossfade and text fades out before the new
   text fades in. Without JavaScript every panel shows, one under another.
3. How it works: a three-step timeline and a diagram. The diagram is drawn from data: devices on
   the left, outputs on the right, and the server in the middle, branded with the lockup on a
   white chip and split into "records it keeps" (written as life happens) and "content you
   write" (what the person brings), with an optional source node below that feeds the content.
   Dashed boxes are optional hardware. Nodes are ordered by the section they link to (records first) so
   arrows never cross; arrow labels sit on the level end of each arrow, haloed in white.
4. Start with what you have; optional hardware kits as rich cards (icon, name, part photos,
   part count) linking to the hardware page; questions; the brand band; the follow form.

## Data and build

- `audiences/<id>.yml`, one per setups.yml card. Schema and limits live in
  `tools/landing/render.mjs` (`validateAudience`). Rules enforced: lengths that keep the layout
  intact, known icons, kits and part photos, family wording only on the families and
  homeschoolers pages, no banned words (app, SaaS, unlock, seamless…) and no em dashes, and no
  stray keys (an unquoted comma in flow YAML otherwise drops text without an error).
- `build.mjs` renders every page and fails on any error. `LANDING_ALLOW_MISSING=1` skips cards
  without a file, for local drafting only. `node tools/landing/check.mjs [id…]` validates and
  renders in memory without touching `dist/`.
- The top rail gets a "Who it's for" menu on every page (`<!-- who -->` placeholder), grouped
  Home / Lifestyle. The rail is sticky; `--nav-h` keeps anchors and the hardware bar clear of it.
- Sitemap lists every audience page, dated by its YAML file.
- Social cards use the site default image for now; titles and descriptions are per page.

## Content rules

Every claim is checked against the DaylightStation repo; the review notes in
`docs/plans/2026-12-15-setup-pages-copy.md` list claims already found false or overstated.
Never call the product an app or SaaS. Non-technical audiences get plain language; self-hosters
and tinkerers get specifics. No real names or household details from the repo.

## Other products

Two optional sections name other products, by name only, never with logos.

- **Use it instead of** (`instead:`, up to 4): a product the visitor may use today, what stays the
  same and what changes. Kept only where Dayside Station does the core job. Pages with no honest
  match leave it out (families, self-hosters, media, automation). Competitors are never knocked:
  each line says what Dayside Station does.
- **Connects to** (`connects:`, up to 6): services it reads from or writes to, each checked against
  shipped code. Names render no larger than the line beside them.

Vendor rules the build enforces or the site carries, from the due diligence of 2026-12-15
(research notes are not in the repo):

- Strava: any page naming it lists it with `note: Compatible with Strava`, the wording Strava's
  API brand guidelines require; its name is never a heading; no Strava logo.
- Plex: the footer of every page says Plex's marks are Plex's. It does not use Plex's
  suggested "used under a license" wording: there is no licence, and naming is factual use.
- Home Assistant: "Works with Home Assistant" is a paid certification; the build rejects it.
- No `brand-*` icons: they are redrawn company logos.
- Todoist, if ever named, needs a "not created by, affiliated with, or supported by Todoist" line.
- YNAB, Peloton and MyFitnessPal have user-terms clauses on their marks. The owner's call
  (2026-12-15): the comparisons are factual and claim no endorsement, licence or partnership, so
  they stay.
- Sources whose data the product shows (Open-Meteo, Last.fm) need in-product credits; tracked
  separately.

## Not done

- Real screenshots for the feature card and the diagram's screenshot slots.
- Illustrations for the automation and piano pages: none of the area illustrations fit, so `art` is
  optional and those heroes are text only. Families and gamers share the quiz-board art.
- Per-page social images.
- The waitlist records its source per list, not per page; page attribution comes from analytics.
- `assets/setups.js` is no longer loaded and can be deleted.
