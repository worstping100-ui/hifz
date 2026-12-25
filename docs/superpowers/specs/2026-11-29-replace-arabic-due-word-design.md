# Replace the Arabic UI word for “due” — short design

## Intent
The app’s Arabic UI currently uses «مستحق / مستحقة / مستحقات» for spaced-repetition “due” states. The user wants «للمراجعة» everywhere in UI text, including badges, headers, empty states, tooltips, aria/meta text, and settings labels, while keeping the current layout and number format.

## Goals
- Every Arabic UI value that uses the old word is rewritten with «للمراجعة» in all six `app.js` copies that contain Arabic dictionaries: root, `publish/`, `netlify-static-demo/`, `puplish with out accounts/`, `prev-live-2026-11-08/`, `prev-live-2026-11-16/`.
- English keys, variable names, placeholders (`{n}`, `{x}`, `{btn}`), CSS classes, database fields, and number formatting stay unchanged.
- No old form remains in any UI source file (JS dictionaries, HTML/meta, CSS, server text, docs).

## Non-goals / anti-goals
- Do not edit Arabic lesson/card content in `data/`, `data/backups/`, `decks/`, `exam-data/`, `isl-data/`, or `tmp/`. Matches there such as «الاستحقاق» and «مستحقًا» are Islamic-studies material, not UI copy.
- Do not rename i18n keys or change the translation mechanism.
- Do not change styling to accommodate longer text; verify first and only report if overflow appears.
- Do not touch the `.merge-backup/app.js` dictionary: it has no Arabic UI strings.

## Constraints
- The dictionary object maps English keys to Arabic values. Replacement must target the value side only, keyed by the exact English string, so duplicate keys are handled and English stays untouched.
- The longer phrase must fit the existing desktop deck badge and home header, and the 390px mobile Today-sheet badge.
- Western digits already used in badges stay as-is.

## Approaches considered
1. **Replace dictionary values only** — chosen. Smallest complete change; covers every UI surface that calls `t()` without new runtime code.
2. Runtime string interception — rejected: adds code, can miss aria/meta text, and would leave stale dictionary values in every copy.

## Approved wording
| English key | New Arabic value |
| --- | --- |
| `{n} due` | `{n} للمراجعة` |
| `Due {n}` | `للمراجعة: {n}` |
| `Study due ({n})` | `ادرس ما للمراجعة ({n})` |
| `Study due` | `ادرس ما للمراجعة` |
| `Due first` | `للمراجعة أولاً` |
| `· due only` | `· للمراجعة فقط` |
| `Missed cards are due again right away — {btn} brings them back until you get them right.` | `البطاقات المخطوءة تعود للمراجعة فوراً — {btn} يعيدها حتى تصيبها.` |
| `due` | `للمراجعة` |
| `Nothing is due right now` | `لا شيء للمراجعة الآن` |
| `Nothing is due in {x} right now` | `لا شيء للمراجعة في {x} الآن` |
| `Decks with cards due` | `حزم ببطاقات للمراجعة` |
| `Due now` | `للمراجعة الآن` |
| `Welcome back · Due today` | `مرحباً بعودتك · للمراجعة اليوم` |
| `DUE TODAY` | `للمراجعة اليوم` |
| `Due today` | `للمراجعة اليوم` |

## Verification
- Source assertion: no `ستحق` form remains in any of the six `app.js` UI dictionaries; every mapped English key has its exact new Arabic value; all English keys and placeholders unchanged.
- `node --check` on all six `app.js` copies; `node --test demo-mode.test.js` 10/10; `impeccable detect --json` clean.
- Browser: switch UI to Arabic, verify deck badge reads `N للمراجعة`, home header reads `مرحباً بعودتك · للمراجعة اليوم`, and the 390px mobile Today badge fits on one line without overflow.
