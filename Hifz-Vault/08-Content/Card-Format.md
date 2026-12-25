---
title: "Card Format"
status: documented
tags: [content, database]
created: 2026-11-29
updated: 2026-12-23
---
A card is one of four types, `basic`, `tf`, `mcq` or `match`, with a list variant of `basic` that uses `items[]`.
Images are an optional field, not a type, and `cleanDeck()` rewrites every card into a known shape before the server stores it.

## Common fields

`cleanDeck()` in `server.js` normalises each card:

| Field | Rule |
| --- | --- |
| `key` | `/^[\w-]{1,64}$/`, otherwise a fresh `uid()` |
| `type` | `basic`, `tf`, `mcq` or `match`; anything else becomes `basic` |
| `q`, `a` | Strings, at most 4,000 characters each |
| `why` | At most 2,000 characters |
| `img` | `/uploads/<name>.(jpg|jpeg|png|gif|webp|svg)` or an `http(s)://` URL, at most 2,000 characters |
| `level` | Only `easy`, `mid` or `hard` |
| `difficulty` | Integer 1–5; defaults from `level` (easy 1, hard 5, else 3) |
| `section` | Folder label, whitespace collapsed, at most 80 characters |
| `exam` | Only `true` is kept |
| `demoFree` | Only `true` is kept; unlocks the card's chapter in Demo Mode |
| `conceptId` | Defaults to `<deck title>::<section>`, or `<deck title>::general` for an unfiled card, capped at 240 characters |
| `retrieval` | `recall`, `recognition` or `discrimination`; default depends on type |
| `promptKind` | `fact`, `explanation`, `application`, `procedure` or `list` |
| `explanationSource` | `ai`, only when an audit script marked it |

## Per-type fields

| Type | Extra fields | Behaviour |
| --- | --- | --- |
| `basic` | none | `a` holds the answer; self-graded |
| `basic` list | `items[]`, `required` | Up to 60 non-empty items; `required` is kept only when `0 < required < items.length` |
| `tf` | none | `a` is the literal `"true"` or `"false"`; anything that is not `"false"` becomes `"true"` |
| `mcq` | `choices[]`, `correct` | Up to 8 choices of 1,000 characters; `correct` is clamped into range; `a` is set to `choices[correct]` |
| `match` | `left[]`, `right[]`, `match[]` | 2–8 pairs, unique phrases per column, `match` a full permutation; the right column is shuffled on save and `match` remapped; `a` is filled as `left → right` joined with `؛` when empty |

An invalid `match` card, for example one with a single pair, is stored as a `basic` card instead.

## Deck-level fields

`cleanDeck()` also normalises the deck: `title` (200), `subject` (80), `author` (120), `description` (1,000), `deckVersion` (at least 1), `price` (40), `changes` (2,000), `allowExport` (default true), `sections`, `examSections`, `cards` (at most 5,000) and optional `demo`.

## Real examples

From the starter deck created in `server.js`:

```json
{ "q": "What does \"la biblioteca\" mean?", "a": "The library" }
```

```json
{ "type": "tf", "q": "\"La biblioteca\" means \"the bookshop\".", "a": "false", "why": "It means \"the library\". A bookshop is \"la librería\"." }
```

```json
{ "type": "mcq", "q": "Which one means \"I am hungry\"?", "choices": ["Tengo sed.", "Tengo hambre.", "Tengo frío.", "Tengo sueño."], "correct": 1 }
```

```json
{ "q": "Name four animals in Spanish.", "items": ["perro", "gato", "pájaro | ave", "caballo", "vaca"], "required": 4 }
```

Arabic stays verbatim. From `decks/عربي.deck`:

```json
{ "type": "basic", "q": "من قائل «نشيد إفريقي» المذكور في التدريب الثاني؟", "a": "علي محمود طه.", "why": "الكتاب ص 6: من نشيد إفريقي للشاعر علي محمود طه.", "section": "تدريبات على ما سبق دراسته", "level": "mid" }
```

```json
{ "type": "tf", "q": "الشاعر في نشيد إفريقي هو عبد المولى البغدادي.", "a": "false", "why": "الشاعر هو علي محمود طه، أما عبد المولى البغدادي فصاحب قصيدة حوار مع الشاعر.", "section": "تدريبات على ما سبق دراسته" }
```

## Related
- [[Cards]]
- [[Deck-Structure]]
- [[Study-Modes]]
- [[Import-Format]]
- [[Content-Guidelines]]
