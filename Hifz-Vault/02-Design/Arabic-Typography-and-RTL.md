---
title: "Arabic Typography and RTL"
status: documented
tags: [design, content, accessibility]
created: 2026-11-29
updated: 2026-12-23
---
Arabic is a first-class interface language: the whole UI mirrors, while each card string is tagged by its own script so mixed decks render correctly.
Card content is never translated. Only interface strings are.

## Two independent language layers

From `app.js`:

```js
// The UI language. Deck content is the user's own and is never translated.
const lang = () => (state.prefs.lang === 'ar' ? 'ar' : 'en');
const isAr = () => lang() === 'ar';
```

- **Interface language** (`prefs.lang`, default `en`) switches from Settings or the account menu. `applyLang()` sets `document.documentElement.lang` and `dir`.
- **Card script** is detected per string. `hasArabic(v)` tests `/[\u0600-\u06FF]/` and `textDir(v)` returns ` lang="ar" dir="rtl"` or ` dir="ltr"`. It is applied to questions, verdicts, answers, choices and explanations.

## Translation mechanism

- The English string is the key. `I18N_AR` maps it to Arabic; a missing entry falls back to English.
- `t()` does plain `{name}` substitution and does not escape. Callers escape interpolated values.
- `localizeStatic()` fills `data-i18n`, `data-i18n-aria`, `data-i18n-title` and `data-i18n-placeholder` attributes.
- Arabic-Indic digits come from `digits.js` (`HifzDigits`).

## Arabic type

- Amiri is the Arabic face, self-hosted as four files split by `unicode-range` (Arabic and Latin, 400 and 700) and referenced through `--arabic`.
- Card text tagged `lang="ar"` gets a larger face and looser leading. In the study view `apple.css` sets `clamp(1.5rem, 6.4vw, 2rem)` at `1.85` line-height.
- Deck names in Arabic: `.row-name-ar` at 28px / 1.2, and `.deck-name[dir="rtl"]` at 1.35rem bold in the home tiles.
- Stage names: `.stage-ar` at 22px / 1.3. Stage headings under RTL switch to Amiri at 36px.

## Mirroring rules

- `[dir="rtl"]` selectors flip folder chevrons, force text inputs and selects to RTL, and reverse the arrow prefix on answer rows.
- `backArrow()` and `forwardArrow()` swap `←` and `→` by language.
- The topbar account area keeps `direction: ltr`; the account dropdown switches to RTL. `.chev` icons flip with `scaleX(-1)`.
- Mixed Arabic and Latin copy in subtitles, captions and notes uses `unicode-bidi: plaintext`.
- Latin emails are meant to stay LTR (`DESIGN.md`). Enforcement today is in the topbar only, so an email elsewhere on an RTL page is not explicitly isolated. That is a gap.

> [!note] Preserve Arabic exactly
> Do not translate, reorder or normalise Arabic card strings. `؛` (U+061B) is the separator in auto-generated connect-phrase answers, and `a | b` marks alternatives inside one list item. See [[Cards]].

> [!todo] No translation tooling
> TODO: not implemented / unknown. There is no external i18n library, no translation files, no pluralisation engine and no Arabic proofing workflow. The dictionary is hand-maintained in `app.js`.

## Related
- [[Home]]
- [[Design-System]]
- [[Accessibility]]
- [[Cards]]
- [[Arabic-Deck-Map]]
