# Remove confidence feature

## Intent

Remove student confidence reporting from Hifz. Students should answer, reveal, and grade without rating how sure they feel.

## Goals

- Remove Unsure, Some idea, and Sure controls from every study card.
- Remove High-confidence misses from session summaries.
- Stop sending and storing confidence for new reviews.
- Remove unused translations and styles.
- Update tests and owner documentation to match behavior.

## Non-goals

- Keep retrieval-time tracking and average retrieval-time summary.
- Keep FSRS grading, response latency, correctness, and answer history unchanged.
- Do not delete or rewrite historical review rows.
- Do not change archived copies under `prev-live-*` or `.merge-backup`.

## Approaches considered

1. Remove feature fully: remove UI, metric, client payload, server field, styles, translations, tests, and guide references. Chosen because it removes dead code without destroying history.
2. Remove visible controls only: leaves unused data pipeline behind.
3. Remove feature and purge history: destructive and unnecessary.

## Design

`app.js` stops rendering or handling confidence choices. Study requests carry only response latency metadata. Session summary keeps first-attempt recall, correct count, missed count, and average retrieval time.

`server.js` ignores incoming confidence and omits confidence from newly written review rows. Existing rows remain readable and unchanged.

`styles.css` removes confidence selectors. Translations remove confidence-only labels.

Tests assert confidence UI, client state, payload fields, server persistence, and summary metric are absent. Existing latency and grading behavior remains covered.

`Hifz-learning-techniques.html` removes confidence claims and describes remaining metrics accurately.

## Constraints

- Preserve study grading, scheduling, answer secrecy, Arabic RTL, accessibility, and existing account data.
- Make no schema migration.
- Root runtime is authoritative. Distribution copies without this feature need no confidence edits.

## Builder work

Implement approved scope, update affected tests, run focused tests and full test suite, then run syntax checks.
