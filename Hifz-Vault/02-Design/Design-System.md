---
title: "Design System"
status: documented
tags: [design]
created: 2026-11-29
updated: 2026-12-23
---
Hifz is a night observatory for memory: flat surfaces, one gold light source and a four-point star mark.
The app's tokens are plain CSS custom properties in `styles.css`. The app loads no component library.

## Direction: Night Observatory

From `DESIGN.md`, sharpened:

- **One light source.** Gold marks live state and the one primary action. The rest is starlight ink on indigo.
- **The sky is data.** A stage, a roll or a due count is a dated observation. Stage art encodes a number. The ambient star field is decoration and is kept separate from the data marks.
- **Almanac grammar.** Uppercase mono eyebrows, hairline rules, tabular numbers, catalog-style deck numbers, equal margins.
- **Read, do not decorate.** Each screen answers one question.
- **Arabic is first-class.**
- **Calm mechanics.**
- **Two surfaces, one idea.**

The direction refuses the cream ledger, the tick rail, the equal-card dashboard and the glowing gradient blob. Depth comes from rules, spacing and type.

## Two surfaces

| Surface | Entry | Language | Theme system |
| --- | --- | --- | --- |
| Public site | `index.html` at `/` | Arabic-first, `dir="rtl"` | `hifz-theme` preference, light default |
| App | `app.html` at `/app.html` | English UI with Arabic i18n | `data-theme`: `gold`, `light`, `midnight` |
| Checkout | `checkout.html` at `/checkout` | Arabic-first | Follows the public page |

The two token sets are deliberately separate. A theme change in the app must not repaint the public page.

- Public page: light ground `#f5f4ef` with ink `#22262e`, dark ground `#0a0c1c` with ink `#e9eaf6`, gold `#96690c` in light and `#f4b942` in dark.
- App (Starlight): ground `#0B0D1A`, surface `#111424`, ink `#E9ECF5`, muted `#9AA1B8`, gold `#FFC96B`.

## Tokens (Starlight, the default)

From `:root` in `styles.css`:

| Role | Token | Value |
| --- | --- | --- |
| Ground | `--bg`, `--paper` | `#0b0d1a` |
| Surface | `--surface` / `--surface-2` / `--surface-3` | `#111424` / `#161a33` / `#1e2238` |
| Rules | `--rule` / `--border` | `#1e2238` / `#2c3250` |
| Ink | `--text` | `#e9ecf5` |
| Muted | `--muted` | `#9aa1b8` |
| Gold (action, live state) | `--accent`, `--gold` | `#ffc96b` |
| Hot core | `--white-gold` | `#fff4d6` |
| Orbit / burst (star art only) | `--orbit` / `--burst` | `#8fb4ff` / `#ff7a59` |
| Radius | `--radius`, `--radius-sm` | `3px` |
| Shadow | `--shadow` | `none` |
| Motion | `--dur-1` to `--dur-5` | 90ms to 420ms |

The Apple-style home and deck components in `apple.css` set their own larger radii (16px tiles, 22px due panel) on top of the 3px token. That difference is real, not a token override.

## Themes

`data-theme` on `<html>`: `gold` (Starlight, default), `light` (Dawn), `midnight` (Night).

| Theme | Ground | Ink | Gold | Text contrast | Muted contrast |
| --- | --- | --- | --- | --- | --- |
| Starlight (`gold`) | `#0B0D1A` | `#E9ECF5` | `#FFC96B` | 16.36:1 | 7.51:1 |
| Dawn (`light`) | `#F5F4EF` | `#23282C` | `#B27C13` | 13.51:1 | 5.55:1 |
| Night (`midnight`) | `#05060F` | `#E9ECF5` | `#FFC96B` | 17.11:1 | 6.88:1 |

Dawn gold is 3.30:1 on its ground, so it is limited to large text and decoration there. The topbar theme button cycles only between Starlight and Dawn (`cycleTheme()`); Night is chosen in Settings.

## Type

All four faces are self-hosted in `fonts/` under their OFL licenses and served from the static allowlist in `server.js`.

| Face | Token | Role |
| --- | --- | --- |
| Newsreader | `--serif` | Display: due figure, page headings, stage names, dialog titles |
| Hanken Grotesk | `--font` | UI: controls, labels, body, deck metadata |
| Amiri | `--arabic` | Arabic interface and Arabic card text |
| IBM Plex Mono | `--mono` | Data: eyebrows, deck numbers, dates, streak counts, badges |

Mono labels are uppercase with wide tracking. Numeric fields use tabular figures. Arabic resets letter-spacing to 0. See [[Arabic-Typography-and-RTL]].

## Layout

- App column: `max-width: 720px`, centred, 20px inline padding (`apple.css`). The home and the plans page are the exceptions that use the full desktop width.
- Home at 768px and wider: a 65/35 grid, deck tiles on the left in four columns, due panel on the right (`apple.css`).
- Deck sheet: `min(660px, 100% - 48px)` on desktop.
- Study view: 720px measure.
- 701px and wider: the topbar becomes a fixed 72px icon rail on the inline start. Below that, the floating capsule tab bar sits at the bottom with a safe-area inset.
- Dialogs are native `<dialog>` elements opened with `showModal()`.

## Star mark

The four-point star is the brand mark. `mark.svg` and `icon.svg` carry it, `app.html` defines `#hifz-star-point` for inline reuse, and `#star` is a smaller 24px symbol.
Stage art is inline SVG in `app.js` (`STAR_ART`, drawn by `starStageSvg()`). It inherits theme tokens, so it follows Starlight, Dawn and Night. See [[Streak-System]].

The ambient sky behind the app is 180 seeded stars, about 12% gold, about 8% twinkling, plus a comet that re-aims on each animation iteration. It is fixed decoration. The stage star is the data mark.

## Tooling

The repository carries Astryx packages in `package.json` for design tooling, and the project instructions describe that CLI. The app itself is hand-written HTML, CSS and JavaScript: `app.html` links only `styles.css`, `feedback.css`, `apple.css` and `pricing.css`, with no framework or component library.

## Non-goals

From `DESIGN.md`: no payments, leaderboards or gamified scoring; no invented brand proof; no changes to server streak thresholds, grading or the deck data format.

## Related
- [[Home]]
- [[ADR-0007-Dark-Star-Design-System]]
- [[Arabic-Typography-and-RTL]]
- [[Streak-System]]
- [[Accessibility]]
- [[Motion-and-Animation]]
