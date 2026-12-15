# Dayside Station marketing style playbook: design

Date: 2026-12-15
Status: approved design, not yet implemented
Scope: public web (daysidestation.dev, uplink.daysidestation.dev), marketing material, and SES email. The app UI (kiosks, admin, Android) is out of scope and gets its own style guide later.

## 1. What this is, and how it relates to the brand guide

The brand guide (`DaylightStation/__docs/assets/branding/brand-guide/Dayside-Station-Brand-Guide.pdf`) defines identity: the mark, its construction, the name, seven colours, and the two brand fonts (Gabarito for the wordmark and headings, Roboto for body text).

This playbook defines how to build marketing pages and email with that identity: tokens, a type scale, surfaces, borders, components and illustration. It builds on the brand guide and never contradicts it. It may add things the brand guide does not cover (a supporting serif, tonal ramps, a neutral ramp), because a style guide and a brand guide are separate documents with separate jobs.

Principle carried over from the brand guide: everything is generated from a source file, so the numbers can be checked.

## 2. Audit of daysidestation.dev (2026-12-15)

Source: `styles.css`, the live home and hardware pages, `email/templates.mjs`.

| Area | Finding |
|---|---|
| Headings | Iowan Old Style / Palatino stack at 400. Not a brand font, and not a web font: Apple devices show Iowan, Windows shows Palatino, Android shows Noto Serif. |
| Body | `system-ui` (SF Pro on Apple), not Roboto. |
| Nav name | "Dayside Station" retyped as live text in Roboto Condensed 600. The brand guide says use the lockup artwork, never retype the name. |
| Accent | `#3d5a2a` olive on every button, link, pill and focus ring. Not a brand colour. |
| Sky | Hero gradient `#8fb6dd` → `#f4dcb8`. Neither is Sky Blue `#8FCDF4`. |
| Unnamed colours | About 15: muted `#5d625a`, line `#e6e2d8`, panels `#efebe1`/`#e2dccd`, base kit `#e7eedf`/`#cfdcc3`, numerals `#c9c4b6`, captions `#a8a396`, adapter tag `#8a5a12`/`#fbf3e2`, dashed `#d6cfbd`, device frame `#111`. |
| Contrast failures | Captions `#a8a396` 2.4:1, email tagline `#8f938b` 3.0:1, white on Sun Red tag 4.0:1. |
| Type sizes | About 25 distinct sizes (10, 12, 12.5, 13, 14, 15, 15.5, 16, 17 ...), no scale. |
| Radii | 11 values (999, 28, 22, 20, 18, 16, 14, 12, 10, 9, 6). |
| Shadows | Two drop shadows plus a `brightness()` hover filter. |
| Illustrations | Navy (`#202E41`, `#365B86`, `#314964`) with terracotta. No brand colours. Labels in embedded Roboto Condensed. |
| On-brand | Paper `#FAF8F3`, Ink `#1D1F1C`, warm hairlines, the calm overall look. |

## 3. Decisions

### 3.1 Typefaces: three faces, one job each

| Face | Role | Used for | Never used for |
|---|---|---|---|
| Gabarito (SIL OFL, self-hosted, variable) | Display and interface voice | h1–h4, buttons, eyebrows, nav links, tags, pills, form labels, illustration labels | paragraphs, running text |
| Roboto (SIL OFL, self-hosted) | Reading voice | paragraphs, card descriptions, captions, footer | anything clicked or scanned as a label |
| Newsreader Italic (SIL OFL, one self-hosted file) | Supporting voice | taglines, pull quotes, the email footer line, testimonials | headings, UI, body text |

Weights: Gabarito 600, 700, 800; Roboto 400, 500; Newsreader italic 400 only. Within a run of text, emphasis is Roboto 500, never a switch of face. Gabarito appears in short runs (one to four words, or a heading).

Rejected: serif display headings (the owner's first pick). Iowan Old Style needs a commercial web licence (MyFonts, about $39–41 per style, about $250 per family, webfont and email licences sold separately), and the site repo `daysidestation/dayside-site` is public. Licensed font files in a public repo are redistributed, which web-font licences forbid. Open-licence serifs were compared (Source Serif 4, Newsreader, Literata, Fraunces). The owner then chose Gabarito headings, keeping a serif only as the supporting voice.

Email: web fonts do not load in Gmail, so email stacks fall back. Gabarito → `'Helvetica Neue', Arial, sans-serif`; Roboto → system sans; Newsreader → `Georgia, serif` italic.

### 3.2 Type scale: 1.25 (major third), base 17px

| Step | px | Use |
|---|---|---|
| −2 | 12 | eyebrows, tags (12px floor) |
| −1 | 14 | captions, meta, footer, card descriptions |
| 0 | 17 | body |
| 1 | 21 | lede, h4 |
| 2 | 27 | card titles (h3) |
| 3 | 33 | small section heads |
| 4 | 42 | section heads (h2) |
| 5 | 52 | page titles (h1) |
| 6 | 65 | hero line 2 (see 3.3) |

Steps 1 and above are fluid between a 360px and a 1240px viewport (`clamp()`), compressing toward a 1.2 ratio on phones; steps 0 and below stay fixed. Email uses fixed px from the same steps on a 16px base. Line heights: body 1.55, ledes 1.5, headings 1.02–1.25 (tighter as size grows). Letter-spacing: Gabarito headings −0.02em (hero −0.025em); uppercase eyebrows and tags +0.08 to +0.12em.

### 3.3 Hero h1

Always two lines, broken after "life", each line sized so both are the same width.

Measured in Gabarito 800 at −0.025em: "Run your life" = 5.33em, "from your own server." = 9.22em.

```css
.hero { --w: min(100vw - 48px, 600px); }
.hero .l1 { font-size: calc(var(--w) / 5.33); line-height: 1.0; }
.hero .l2 { font-size: calc(var(--w) / 9.22); line-height: 1.08; }
```

At desktop this gives 112px over 65px (line 2 lands on step 6); on a 390px phone, 64px over 37px. The lede shares the 600px measure. The widths are measured by the generator, never typed by hand, so a copy change re-measures them.

### 3.4 Colour

**Accent.** Deep Green `#1E6B3A` for actions: buttons, links, the selected pill, focus rings (white text on it: 6.5:1). Sun Red `#E4481C` sparingly for highlights. The olive `#3d5a2a` is retired.

**Neutrals: a warm ramp at Paper's hue.** OKLCH, hue 88.6° (Paper's own), a little chroma on surfaces. Text steps are chosen by contrast against the darkest surface they may sit on (panel), not against Paper, so every allowed pairing passes WCAG AA.

| Token | Value | Role | Contrast |
|---|---|---|---|
| paper | `#FAF8F3` | page | brand guide |
| white | `#FFFFFF` | cards, tiles, email card | |
| wash | `#F6F3EC` | footers, quiet bands | |
| panel | `#EFEBDF` | grouped panels (hardware kits) | |
| line | `#E4DFD3` | hairlines on white cards, dividers | |
| line-strong | `#D0CABC` | panel and field borders, dashed groups | |
| decor | `#C3BDB0` | decorative numerals only, never meaningful text | |
| subtle | `#6B6961` | captions, taglines, meta | 4.6 on panel, 5.2 on paper |
| muted | `#55524D` | descriptions, ledes | 6.5 on panel, 7.3 on paper |
| strong | `#383732` | secondary headings when ink is too heavy | 10.0 on panel |
| ink | `#1D1F1C` | text | brand guide |

These are generated values; `tokens.json` stores the recipe (hue, chroma, lightness or contrast target) and the generator outputs the hex.

**Tags.** White on Sun Red fails (4.0:1). Tags use a Sun Red tint `#FFE4DC` with deep red text `#BB3C19` (4.6:1). Solid Sun Red only where no text sits on it: dots, rules, the sunrise strip.

**Brand-colour ramps.** Each of the five primaries gets a tonal ramp at its own OKLCH hue, anchored on the exact primary at its natural lightness: red 35.4°, yellow 74.4°, field green 151.3° (Deep Green is that ramp's dark anchor), sky 236.8°. Used by illustration (3.7) and for tints such as the tag background.

### 3.5 Shape: radii, borders, shadows, focus

| Token | Value | Use |
|---|---|---|
| radius-sm | 6px | images and slots inside cards, menu items |
| radius-md | 10px | rows inside panels, code boxes, inputs inside forms |
| radius-lg | 16px | cards, tiles, panels, the email card, menus |
| radius-pill | 999px | buttons, filter pills, search fields, tags |

- Nested corners: inner radius = outer radius − padding, so nested corners run parallel.
- 1px `line`: white cards on Paper, dividers, hairlines.
- 1px `line-strong`: panels and form fields (beige on Paper needs a firmer edge).
- 1.5px dashed `line-strong`: only for "you may already have these" groups (cables and adapters).
- Focus: 2px Deep Green outline, 2px offset, on every interactive element.
- Shadows: only on layers that float (menus, popovers): `0 8px 24px rgba(29,31,28,.10)`. Never on cards. Hover is a border-colour change, not a filter.

### 3.6 Space and layout

- 4px base: 4, 8, 12, 16, 24, 32, 48, 64, 96.
- Section gap 64 desktop, 48 phone. Card padding 16 (12 on phones). Gaps in grids 12–16.
- Content width 1200px (hardware page 1440px), reading measure 600px.
- `text-wrap: pretty` on paragraphs and card text, `balance` on short headings.

### 3.7 Illustration

Full brand recolour of the tile illustrations, the floorplan and the stack diagram. The navy set is retired.

Principle: **the hues come from the mark, the tones are derived.**

1. Five hue families, each a ramp anchored on its exact primary (3.4).
2. Exact hex only where the colour stands for itself: a sun, the sky in a picture, the sunrise strip, the mark.
3. Lightness carries structure, hue carries meaning. Outlines are Ink. Each illustration passes a greyscale test, and key pairs (subject against background, labels against fills) reach 3:1 (WCAG 1.4.11). Sun Yellow and Sky Blue have almost the same lightness, so sun-on-sky is decoration and never carries meaning alone.
4. Hue roles, from the brand guide's symbolism ("send above, receive below"):

| Role | Hue | Examples |
|---|---|---|
| Active, on, signal | Sun Yellow ramp | "Playing", a live signal line, the thing happening now |
| Attention | Sun Red ramp (mid step, `#B02C00`) | "Paused", alerts, "New" |
| People | Sun Red ramp (darkest step, `#802104`) | riders, family members. The sun "sets the rules": the person using the system. |
| Ground, home, devices, success | Field and Deep Green ramp | floors, home equipment, "in zone" |
| Screens, air, network, calm | Sky Blue ramp | backgrounds, sky in pictures, connections |
| Structure | Ink | outlines, device housings, text |

Red does not mean "playing": on screens it reads as error or recording.

What is justified and what is convention: rules 1–3 are inherited from the brand guide or testable (OKLCH perceptual uniformity, WCAG 1.4.1 and 1.4.11). The hue-role mapping in rule 4 is a convention grounded in the brand symbolism; its value is that every illustration uses colour the same way.

Illustration labels: Gabarito, replacing the embedded Roboto Condensed subsets.

Reference sample: Wellness ("Ride and watch"), recoloured by hand on 2026-12-15:

| Element | Role | Value |
|---|---|---|
| background | sky, lightest | `#EFF8FE` |
| floor | ground, light | `#BDDAC3` |
| TV body, stand | structure | Ink |
| picture: sky, sun, hills, foreground | exact primaries | Sky Blue, Sun Yellow, Field Green, Deep Green |
| bike | ground, darkest | `#064A22` |
| rider | people | `#802104` |
| heart-rate line | signal | `#A36E0D` (4.1:1) |
| target line, label | neutrals | subtle, muted |
| Playing, Resumes | active | Sun Yellow, Ink text (8.9:1) |
| Paused | attention | `#B02C00`, white text (6.6:1) |
| frame border | sky, light | `#C6DBE9` |

### 3.8 Icons

Tabler Icons (MIT, `@tabler/icons`), outline set, inlined as SVG at build time. Never an icon font, never a CDN. The build fails on an unknown icon name. The MIT notice is listed in a third-party licences file linked from the footer.

| Size | Paired with | Stroke-width | Examples |
|---|---|---|---|
| 16 | 14px captions, meta | 2 | copy-link, external-link arrows |
| 20 | 17px body, buttons | 2 | button icons, nav, social |
| 24 | 21px lede/h4, kit rows | 1.75 | filter pills, list markers, domain tiles on phones |
| 32 | 27–33px card titles | 1.5 | domain tiles, kit headers |
| 44 | feature and step heads | 1.5 | "How it works" step icons |

Stroke rule ("optical steps", chosen over Tabler's fixed 2 and over a constant rendered line): 2 up to 20px, 1.75 at 21–28px, 1.5 from 29px. Rendered thickness grows with the icon and matches the weight of the Gabarito label beside it. The generator sets it from the size; nobody types a stroke width. Today's 28 and 34px icons move to 32.

- Colour: `currentColor`. Allowed: ink (default), muted (secondary, social), Deep Green (clickable, category icons), decor (decorative only, never the only carrier of meaning). No multicolour icons; Sun Red only on an alert icon.
- Outline by default. Filled only to show an on or selected state.
- Every icon has a visible text label except universal ones (menu, close, search, external link, social marks), which carry `aria-label`. Decorative icons get `aria-hidden="true"`. Gap 0.5em; centred on the text's x-height.
- Brand icons (Tabler brand set) only to link to that service, single colour, under the brand's own trademark rules. Never decorative.
- Custom icons follow Tabler's drawing rules: 24-unit grid, 2-unit padding, round caps and joins, strokes only. They live in `assets/icons/custom/` and the same build lookup resolves them. The Dayside mark is never an icon in a set.
- Email: no icons except the mark (clients block SVG). If one is needed, a 2× PNG rendered from Tabler under these rules.
- No emoji in marketing UI.

### 3.9 Email

Same tokens, fixed px, 16px base. The email shell keeps the owner's earlier choices (white page, Paper card, sunrise strip, footer pyramid of mark, wordmark, tagline). Updates: tagline in the `subtle` step (was `#8f938b`, failing), radius-lg card, Deep Green button, Gabarito fallback stack for headings and buttons. `email/templates.mjs` imports colour, type and radius constants from the generated tokens instead of its own `C` and `F` objects.

## 4. Tokens and generator

`tokens.json` in `dayside-site` is the single source. Shape (abridged):

```json
{
  "color": {
    "brand": { "sunRed": "#E4481C", "sunYellow": "#FFAE1A", "fieldGreen": "#2F8A4E", "deepGreen": "#1E6B3A", "skyBlue": "#8FCDF4", "ink": "#1D1F1C", "paper": "#FAF8F3" },
    "neutral": {
      "hue": 88.6,
      "surfaces": { "wash": { "l": 0.965, "c": 0.010 }, "panel": { "l": 0.940, "c": 0.016 } },
      "text": { "subtle": { "contrast": 4.6, "c": 0.012, "on": ["panel", "wash", "paper", "white"] } }
    },
    "ramps": { "sunRed": { "steps": [0.96, 0.9, 0.8, 0.62, 0.5, 0.4] } },
    "role": { "accent": "brand.deepGreen", "highlight": "brand.sunRed" }
  },
  "font": { "display": "Gabarito", "body": "Roboto", "support": "Newsreader" },
  "type": { "base": 17, "ratio": 1.25, "phoneRatio": 1.2, "floor": 12, "emailBase": 16 },
  "hero": { "lines": ["Run your life", "from your own server."], "measure": 600 },
  "radius": { "sm": 6, "md": 10, "lg": 16, "pill": 999 },
  "icon": { "sizes": [16, 20, 24, 32, 44], "stroke": [[20, 2], [28, 1.75], [999, 1.5]] },
  "space": [4, 8, 12, 16, 24, 32, 48, 64, 96]
}
```

Generator (`tools/tokens/build.mjs`, run by `build.mjs` on every site build):

1. Resolve recipes to hex (OKLCH → sRGB, gamut-clamped by reducing chroma).
2. Check every text/surface pair listed in `on` against its contrast target, and every illustration key pair against 3:1. Fail the build on a miss.
3. Measure the hero lines in Gabarito 800 with `fontkit` (MIT; pure JS, because the Amplify build has no browser) and write the `l1`/`l2` divisors. fontkit matches Chrome's layout to four decimals (5.3318 vs 5.3319 em).
4. Write `assets/tokens.css` (custom properties, fluid `clamp()` type steps), `email/tokens.mjs` (constants), and `tokens.resolved.json`.
5. Build the playbook: `playbook/index.html`, then PDF through headless Chrome, in the brand guide's page format. The PDF is copied to `DaylightStation/__docs/assets/branding/` next to the brand guide.

Fonts: Gabarito, Roboto (400, 500) and Newsreader Italic as woff2 in `assets/fonts/`, all SIL OFL with licence files alongside. Roboto Condensed is removed from the site.

## 5. Playbook contents (the PDF)

1. Cover and scope (what this covers, how it relates to the brand guide)
2. The three voices (typefaces and roles)
3. Type scale and the hero rule
4. Colour: accent, highlight, neutrals with contrast table, tags
5. Brand ramps
6. Surfaces and borders: radii, border rules, focus, shadows
7. Space and layout
8. Components: buttons, pills, fields, cards, panels, tags, menus, the email shell
9. Illustration: the principle, the role table, the greyscale test, the Wellness reference
10. Icons
11. Email specifics
12. Do and don't
13. Where the files are

## 6. Migration

1. Tokens, generator, fonts; `styles.css` switches to the generated variables (no visual change intended beyond the decisions above).
2. Site type: Gabarito headings, Roboto body, Newsreader taglines, the hero rule, lockup artwork in the nav.
3. Colour and shape: accent, neutrals, tags, radii, borders, shadows.
4. Email: `templates.mjs` reads `email/tokens.mjs`; rebuild and upload the three SES templates; preview through `test-render-email-template`.
5. Icons: one build helper inlines every icon (static pages through `<i data-icon>` placeholders, the hardware page through `tabler()`), sized from the icon table with the stroke rule.
6. Illustrations: recolour the eight tile SVGs, the floorplan and the stack diagram by the role table; re-typeset labels in Gabarito; greyscale-test each.
7. The playbook PDF.

## 7. Verification

- Generator contrast checks pass (build fails otherwise).
- Screenshots of home, hardware, privacy and terms at 390px and 1440px compared before and after.
- Hero lines measured equal width (within 1px) at 360, 390, 768 and 1440px.
- Each illustration rendered in greyscale and checked.
- Email templates rendered through SES and screenshotted at 390px.

## 8. Out of scope

- The app UI style guide (kiosks, admin, piano, fitness, Android). Deferred by the owner.
- Changes to the brand guide itself.
- Dark mode for the marketing site.
