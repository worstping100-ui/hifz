---
version: 2
slug: "hifz"
primary_target: "app.html"
related_targets:
  - "index.html"
  - "checkout.html"
  - "styles.css"
  - "pricing.css"
  - "checkout.css"
  - "PRODUCT.md"
---

# Design — Hifz

## Direction: Night Observatory

Hifz is an observatory for memory. The interface is a night-sky almanac: a sky you read, not a dashboard you stare at. Every surface is a record. Dates, counts and stages are exact. The star is the one mark that follows a student from day to day.

The idea is not "space decoration". It is a discipline:

- **One light source.** Gold marks live state and the one primary action. Everything else is starlight ink on indigo.
- **The sky is data.** A stage, a roll, a due count is a dated observation. If a star is drawn, it stands for a number.
- **Almanac grammar.** Uppercase mono eyebrows, hairline rules, tabular numerals, catalog-style deck numbers, equal margins.
- **Read, do not decorate.** Each screen answers one question: what is due, what is next, what changed.
- **Arabic is first-class.** Arabic sets in Amiri, the layout mirrors under RTL, Latin emails stay LTR, Arabic runs larger with looser leading.
- **Calm mechanics.** Motion behaves like slow celestial mechanics: short, interruptible, and off under `prefers-reduced-motion`.

The design refuses the cream ledger, the tick rail, the equal-card dashboard and the glowing gradient blob. Depth comes from rules, spacing and type, not from shadow.

## Surfaces

Two surfaces share one idea and do not share one stylesheet.

| Surface | Entry | Language | Theme system |
| --- | --- | --- | --- |
| Public site | `index.html` at `/` | Arabic-first, `dir="rtl"` | `hifz-theme` preference, light default |
| App | `app.html` at `/app.html` | English UI with Arabic i18n | `data-theme`: `gold`, `light`, `midnight` |
| Checkout | `checkout.html` at `/checkout` | Arabic-first | Loads the app token sheet (`styles.css`), `data-theme` default `gold` |

The public page carries the pitch and the plans. The app carries the work. A visitor moves from one to the other through `app.html?enter=1`.

## Tokens

### App (Starlight, the default)

| Role | Token | Value |
| --- | --- | --- |
| Ground | `--bg`, `--paper` | `#0B0D1A` |
| Surface | `--surface` / `--surface-2` / `--surface-3` | `#111424` / `#161A33` / `#1E2238` |
| Rules | `--rule` / `--border` | `#1E2238` / `#2C3250` |
| Ink | `--text` | `#E9ECF5` |
| Muted | `--muted` | `#9AA1B8` |
| Gold (live state, action) | `--accent`, `--gold` | `#FFC96B` |
| Hot core | `--white-gold` | `#FFF4D6` |
| Orbit | `--orbit` | `#8FB4FF` |
| Burst | `--burst` | `#FF7A59` |

Surfaces are flat. Corners are small (3px on cards). Gold marks only live state and the primary action. Orbits and the burst belong to star art, not chrome.

### App themes

| Theme | `data-theme` | Ground | Ink | Gold | Text/ground | Muted/ground |
| --- | --- | --- | --- | --- | --- | --- |
| Starlight | `gold` | `#0B0D1A` | `#E9ECF5` | `#FFC96B` | 16.36:1 | 7.51:1 |
| Dawn | `light` | `#F5F4EF` | `#23282C` | `#B27C13` | 13.51:1 | 5.55:1 |
| Night | `midnight` | `#05060F` | `#E9ECF5` | `#FFC96B` | 17.11:1 | 6.88:1 |

Dawn gold is 3.30:1 on its ground. Reserve it for large text and decoration there, never small body copy. All body text meets 4.5:1 in every theme.

### Public page

Its own palette, keyed on `hifz-theme`: light ground `#f5f4ef` with ink `#22262e`, dark ground `#0a0c1c` with ink `#e9eaf6`, gold `#96690c` in light and `#f4b942` in dark. Keeping the two token sets separate is deliberate. A theme change in the app must not repaint the marketing page.

## Type

All faces are self-hosted in `fonts/` under their SIL Open Font Licenses (`fonts/OFL-LICENSES.txt`) and served by an explicit allowlist in `server.js`.

- **Newsreader** — display: hero due figure, view headings, star-stage names, dialog titles. Regular and italic Latin.
- **Hanken Grotesk** — UI: controls, labels, body copy, deck metadata.
- **Amiri** — Arabic interface and Arabic card text. Card text is tagged by its own script (`lang="ar" dir="rtl"`) so mixed decks render each answer in the right face.
- **IBM Plex Mono** — data: eyebrow labels, deck numbers, date and day cells, streak counts, badges.

Rules: display sizes use tight leading, body uses open leading, mono is always uppercase for labels and tabular for numbers. Arabic never inherits Latin letter-spacing.

## Layout

The app shell is a centered column with equal edges. The top bar carries the star-mark lockup (Arabic حفظ beside HIFZ) and the streak pill. Settings live in the account menu; Backup and Import live inside the settings view.

**Home.** `viewDecksHome()` renders one question first: what is due today.
- Phone and tablet: one column. The due panel comes first, then the deck register, two tiles per row.
- 768px and wider: a two-column grid. Deck tiles take the left 65fr, the due panel sits on the right 35fr, and the group heading spans the top.
- Due panel: mono eyebrow, a 38px outlined star, the due figure in Newsreader, `Cards` with an italic "about N minutes", a gold meter, and a gold **Start review** button.
- No study history yet: the due panel becomes a first-step panel naming one deck and a `Start with {name}` button.
- The dated week strip and the six stages live in the streak dialog and on the Streak page, not on Home.

Below the hero, the deck register is a ruled list of tiles: subject glyph or monogram, deck name (Arabic in Amiri), `Demo` badge for guests, card total and due pill. Management actions live in the section head. Rows collapse on small screens.

**Deck picker.** Two paths (by chapter, past final exams), a folder list, and a fixed study dock at the bottom.

**Study view.** The card stays within a 720px measure: meta line, prompt, reveal, compact top bar with timer and progress hairline.

**Streak dialog.** Header and plain rule note, a dated week strip, the six stellar stages as one horizontal timeline (it stands up to one column at 600px), and a rules block below that runs 3 columns, 2 under 900px, 1 under 600px. It opens at scroll 0 with the heading focused.

**Public page.** Arabic-first editorial column: one oversized promise, one proof row, the plans, and one repeated call to enter the app. No feature-card grid.

## Star art

One four-point star path (`M0 -50 …`) with one point displaced is the mark in `app.html` defs, `mark.svg` and `icon.svg`. Stage art is inline SVG in `app.js` (`STAR_ART`), rendered by `starStageSvg()`: dust points for Nebula, a bright core and orbit for Protostar and Star, a larger body for Giant, beams for Pulsar, and the burst for Supernova. Small rolls reuse the same mark as a tick. Art inherits token colors so it follows the theme.

## Motion and interaction

Restrained and mechanical: hover tints the surface and brightens the gold border; the toast rises 6px on entry; buttons run a 120ms color and border transition. A theme change is a 750ms clip-path circle reveal, not a cross-fade. No parallax, no entrance choreography, no confetti. Focus is always visible with a gold outline and offset. Touch targets are at least 44px where they carry a primary action. Every animation respects `prefers-reduced-motion`.

## Content and voice

Plain and serious. Controls name their action. The app makes no claims about scores, rankings, or guarantees. Streak copy states the server rules exactly: one unprotected miss cools one stage, a single miss never destroys the star, a 7-day run earns one spare mark, enough misses scatter it back to a nebula, and the longest streak stays on the roll. Pricing copy names the currency and the term, and calls the checkout what it is: a prototype.

## Accessibility

- Arabic and RTL mirror the layout while Latin emails stay LTR. Arabic card text uses Amiri at a larger size and looser line-height.
- Keyboard access and visible focus survive every view. Dialogs focus their heading and reset scroll on open.
- Every theme clears 4.5:1 for body text. Dawn gold is limited to large text and decoration.
- Hidden controls use `[hidden] { display: none !important; }` so author `display` rules cannot leave them focusable.
- Sound is optional and never the only feedback. Motion is optional.

## Non-goals

- No payments, leaderboards, or gamified scoring. The checkout stays a prototype until a processor and purchase records exist.
- No invented brand photography, customer proof, or marketing claims.
- No changes to server streak thresholds, freezes, grading, import/export, or the deck data format. Reintroducing account-to-account sharing is a product decision, not a design tweak.
