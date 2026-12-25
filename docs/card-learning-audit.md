# Hifz card learning audit

Generated: 2026-12-17T13:11:04.311Z

Total cards: **5480** across **12** decks.

Every card has numeric difficulty 1–5, a stable concept ID, retrieval mode, and prompt kind. Content, answers, card keys, and legacy levels are preserved.

| Deck | Cards | D1 | D2 | D3 | D4 | D5 | Missing authored explanation |
|---|---:|---:|---:|---:|---:|---:|---:|
| أحياء | 602 | 225 | 159 | 74 | 103 | 41 | 96 |
| أدب | 590 | 226 | 138 | 111 | 44 | 71 | 0 |
| أسس الإحصاء | 487 | 204 | 122 | 71 | 50 | 40 | 28 |
| التربية الإسلامية | 547 | 0 | 273 | 163 | 75 | 36 | 0 |
| انجليزي | 531 | 166 | 158 | 113 | 50 | 44 | 0 |
| تاريخ | 164 | 82 | 55 | 0 | 27 | 0 | 0 |
| تقنية المعلومات | 489 | 228 | 161 | 14 | 77 | 9 | 17 |
| رياضيات | 120 | 46 | 29 | 17 | 16 | 12 | 57 |
| عربي | 645 | 247 | 152 | 112 | 102 | 32 | 0 |
| فيزياء ميكانيكا | 256 | 121 | 78 | 13 | 40 | 4 | 32 |
| فيزياء | 306 | 121 | 76 | 40 | 53 | 16 | 101 |
| كيمياء | 743 | 223 | 214 | 147 | 88 | 71 | 346 |

## Interpretation

- Difficulty 1 means direct, highly cued recall; 5 means multi-step, easily confused, or explanation-heavy work.
- Missing authored explanation is not a correctness failure. The study UI supplies a self-explanation prompt instead of inventing facts.
- `review` and `info` flags identify content for later human review; they do not block studying.
- The audit is deterministic and idempotent. It does not claim that every fact is independently verified.

Runtime migration: not run.

## Flags

- duplicate_prompt: 38
- missing_explanation: 677

## Verification

- Removal regression subset: 6 tests, 6 pass, 0 fail (2026-12-17).
- Last green full root suite: 83 tests, 83 pass, 0 fail (2026-12-17).
- Source audit: 5,480 cards across 12 decks, idempotent on a second pass.
- Runtime check: 5,997 cards across 15 decks preserved; 5,462 source matches enriched; users, shares, and progress unchanged.
- Live HTTP flow: study prompts carried no answers; blank reveal did not schedule; self-graded Again persisted; correct MCQ forced Good; sharing and restart persistence.

Remaining review work is factual, not structural: 38 duplicate-prompt flags, 677 cards without an authored explanation, and 18 source exam cards absent from the runtime snapshot. Cards added to runtime decks after migration keep read-time metadata defaults until they are edited or re-migrated.
