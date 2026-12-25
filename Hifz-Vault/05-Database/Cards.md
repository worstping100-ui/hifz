---
title: "Cards"
status: documented
tags: [database, content]
created: 2026-11-29
updated: 2026-12-23
---
Cards are embedded documents inside `decks[].cards`, never a top-level collection.
Four types are accepted: `basic`, `tf`, `mcq` and `match`. A list question is a `basic` card with `items[]`.

## Common fields

| Field | Type | Rule |
| --- | --- | --- |
| `key` | string | `/^[\w-]{1,64}$/`, otherwise a fresh `uid()` |
| `type` | enum | `basic`, `tf`, `mcq` or `match`; unknown becomes `basic` |
| `q` | string | at most 4,000 chars |
| `a` | string | at most 4,000 chars |
| `why` | string | at most 2,000 chars |
| `img` | string | `/uploads/<name>.(jpg|jpeg|png|gif|webp|svg)` or `http(s)://`, at most 2,000 |
| `level` | enum | `easy`, `mid` or `hard` only |
| `difficulty` | number | Authored 1 to 5, clamped; defaults from `level` (easy 1, hard 5, else 3) |
| `conceptId` | string | At most 240; defaults to `<deck title>::<section or general>` |
| `retrieval` | enum | `recall`, `recognition` or `discrimination`; defaults by type |
| `promptKind` | enum | `fact`, `explanation`, `application`, `procedure` or `list` |
| `section` | string | At most 80 chars, omitted when empty |
| `exam` | boolean | Only `true` is kept |
| `demoFree` | boolean | Only `true` is kept; unlocks its chapter for guests |
| `explanationSource` | string | Only `'ai'` is kept |

## Per-type fields

| Type | Extra fields | Validation |
| --- | --- | --- |
| `basic` | none | `a` holds the answer |
| `basic` list | `items[]`, `required` | At most 60 non-empty trimmed items; `required` kept only when finite, greater than 0 and less than `items.length` |
| `tf` | none | `a` coerced to `'true'` or `'false'`; anything not clearly false becomes true |
| `mcq` | `choices[]`, `correct` | At most 8 choices of at most 1,000 chars; `correct` clamped into range, default 0; `a = choices[correct]` |
| `match` | `left[]`, `right[]`, `match[]` | 2 to 8 pairs, equal lengths, non-empty phrases, case-insensitive uniqueness per column, `match` a full permutation |

`matchColumns()` also accepts the author shorthand `pairs: [{ l, r }]`. On save the right column is shuffled and `match` is remapped, so position does not reveal the pairing. When `a` is empty the server writes the pairs joined by `؛` (Arabic semicolon). See [[Study-Modes]].

## What a student receives

`cardPrompt()` builds the non-owner view: `key`, `type`, `q`, optional `img`, `level`, `difficulty`, `conceptId`, `retrieval`, `promptKind`, `section`, `exam`, plus `choices` for `mcq`, `left` and `right` for `match`, and `itemCount`/`required` for a list card.
It never sends `a`, `why`, `correct`, `match` or the list items. Those arrive only from a committed reveal or answer.

## Snapshot 2026-12-23

6,544 cards in `data/db.json`: 2,419 `basic`, 1,663 `tf`, 2,454 `mcq` and 8 `match`.
Fields present across the snapshot include `key`, `type`, `q`, `a`, `why`, `section`, `level`, `difficulty`, `conceptId`, `retrieval`, `promptKind`, `exam`, `explanationSource`, `img`, `items`, `required`, `choices`, `correct`, `left`, `right` and `match`. Counts are a dated snapshot.

> [!note] Arabic is right-to-left
> Preserve Arabic strings exactly. Do not translate or reorder them. See [[Arabic-Typography-and-RTL]].

## Related
- [[Home]]
- [[Card-Format]]
- [[Deck-Structure]]
- [[Study-Modes]]
- [[Decks]]
