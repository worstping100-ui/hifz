---
title: "Import Format"
status: documented
tags: [database, content]
created: 2026-11-29
updated: 2026-12-23
---
Import is a browser feature that accepts JSON: a library backup, a bare deck array, `{ deck }`, or one deck object.
Every imported deck is written through `PUT /api/decks/:id`, so the server validates it like any other write.

## Accepted inputs

`importData(file)` in `app.js` parses the file with `JSON.parse` and reads:

| Input | Detection |
| --- | --- |
| Library backup | `{ decks: [...] }` |
| Deck array | a bare array of deck objects |
| Wrapper | `{ deck: {...} }` |
| Single deck | any other object |

Anything that is not valid JSON is rejected with `That file is not valid JSON`. CSV and TSV are not accepted by the current app.

## What import does

- It requires a signed-in user. Without one it opens the auth dialog and stops.
- Each entry must have a `cards` array or it is skipped.
- The deck gets a fresh client id from `uid()` and a name from `title`, then `name`, then `Imported deck`.
- Each card keeps its `key` or gets one from `id` or `uid()`.
- The deck is normalised by `fromServer()`, given the current `ownerId`, pushed to the local list, and saved with `pushDeck()`.
- Import always adds a new deck. There is no copy-or-replace step. If a push fails, the loop stops and the unsaved deck is removed from the local list.

## Backup shape

`backupData()` downloads `hifz-preview-backup-YYYY-MM-DD.json`:

```json
{
  "format": "flashcards.backup",
  "version": 1,
  "exportedAt": "2026-12-23T12:00:00.000Z",
  "note": "Hifz preview backup. Restores only into the preview server.",
  "prefs": { "shuffle": true, "lang": "en", "theme": "gold", "role": "student" },
  "decks": [
    {
      "format": "flashcards.deck",
      "version": 1,
      "title": "Deck title",
      "subject": "",
      "author": "",
      "description": "",
      "deckVersion": 1,
      "price": "",
      "changes": "",
      "allowExport": true,
      "sections": [],
      "examSections": [],
      "cards": []
    }
  ]
}
```

The `decks` array holds the decks loaded in `state.decks` (the signed-in user's own decks when signed in), and each deck is written with `toServer()`, so the fields are the same ones the server stores. Values above are illustrative.

> [!todo] No HTTP import endpoint
> The server has no `/api/import` or `/api/backup` route. Import and export run in the browser and write through the normal deck routes. See [[Endpoints]].

## Related
- [[Home]]
- [[Backup-and-Restore]]
- [[How-to-Add-a-New-Deck]]
- [[Deck-Structure]]
- [[Deck-Page]]
