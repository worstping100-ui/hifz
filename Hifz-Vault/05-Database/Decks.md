---
title: "Decks"
status: documented
tags: [database, content]
created: 2026-11-29
updated: 2026-12-23
---
A `decks[]` row is an owned deck with an ordered array of cards, section labels and study metadata.
The owner id is the only access rule: the current server returns, changes and deletes a deck only for the account that owns it.

## Stored fields

| Field | Type | Rule | Notes |
| --- | --- | --- | --- |
| `id` | string | `/^[\w-]{1,64}$/` on the route | Client-supplied on `PUT`; generated elsewhere |
| `ownerId` | string | current user for new decks | Matched by `deckAccess()` |
| `title` | string | at most 200 chars, default `Untitled deck` | Sent to the client as `name` |
| `subject` | string | at most 80 | Default `''` |
| `author` | string | at most 120 | Default `''` |
| `description` | string | at most 1000 | Default `''` |
| `deckVersion` | integer | at least 1 | Default `1` |
| `price` | string | at most 40 | Default `''`; no payment processor reads it |
| `changes` | string | at most 2000 | Default `''` |
| `allowExport` | boolean | default `true` when missing | Stored and returned by the server; unused by the current client |
| `sections` | string[] | at most 40, case-insensitive dedupe | Derived by `deckSectionList()`; exam cards excluded |
| `examSections` | string[] | at most 40, deduped | Cleaned by `cleanSectionList()` |
| `cards` | object[] | at most 5,000 | See [[Cards]] |
| `demo` | object | optional `{ chapters, exams }` | Narrows the guest slice; clamped by `demoConfig()` |
| `updatedAt` | number ms | `Date.now()` on every write | Set by the route, not by `cleanDeck()` |

`cleanDeck()` in `server.js` is the single normaliser for every write.

Legacy fields may still sit on old rows: `createdAt` appears on 8 of 19 decks in the 2026-12-23 snapshot, and `sharedWith` on all 19 as an empty array. `sharedFrom`, `shareCode` and `vipShare` appear on none. No current route reads them (see [[Shares]]).

## Wire shape

`deckForClient(deck, viewer)` returns:

`id`, `ownerId`, `name`, `subject`, `author`, `description`, `deckVersion`, `price`, `changes`, `allowExport`, `sections`, `examSections`, `cards`, `cardCount`, `missedCount`, `dueCount`, `hardCount`, `updatedAt`.

For a guest it also returns `demo` with the unlocked and locked chapter and exam lists. For a guest, `cards` is filtered to the demo slice and each card is a prompt. For the owner, each card is the full stored object with the account's schedule fields overlaid.

## Routes

- `GET /api/decks`: signed in, returns only the user's decks. No session, returns every deck in demo projection.
- `PUT /api/decks/:id`: creates a deck with that id when unused, or replaces a deck the user owns. Another owner gets `403`.
- `DELETE /api/decks/:id`: owner only; prunes that deck's progress rows. An unknown id returns `{ ok: true }`.

## Snapshot 2026-12-23

19 deck rows owned by 3 distinct accounts, with 5 to 734 cards each. Counts are a dated snapshot.

> [!warning] Client-supplied deck ids
> On `PUT`, an unused id is accepted, so any signed-in user can create a deck with an arbitrary unused id. An existing deck is protected by the owner check. See [[API-Security-and-Rate-Limiting]].

## Related
- [[Home]]
- [[Decks-and-Cards-Model]]
- [[Deck-Structure]]
- [[Roles-and-Permissions]]
- [[Schema-Overview]]
