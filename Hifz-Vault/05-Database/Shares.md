---
title: "Shares"
status: partial
tags: [database, security, legacy]
created: 2026-11-29
updated: 2026-12-23
---
`shares[]` is legacy data kept in `db.json`. The current server has no share route and the current app has no Share control.
The stored rows record old single-use codes that cannot be claimed or revoked through the app today.

## Current state

- `server.js` never reads `db.shares`. It does not validate or normalise the array at startup either.
- `app.js` has no share UI. Deck access is owner-only through `deckAccess()`.
- `sharedFrom`, `shareCode` and `vipShare` are not present on any deck in the 2026-12-23 snapshot and are not returned by `deckForClient()`.
- Older builds kept in the repository (`publish/`, `puplish with out accounts/`, `prev-live-*`) still contain the share routes and the recipient-copy logic. They are not the running app.

## Stored rows

4 rows in the local snapshot. Fields observed: `code`, `deckId`, `ownerId`, `createdAt`, and `claimedBy`. `claimedBy` is null on all four.

Illustrative shape (values are placeholders):

```json
{
  "code": "<code>",
  "deckId": "<deck-id>",
  "ownerId": "<user-id>",
  "createdAt": 1793280627252,
  "claimedBy": null
}
```

## Historical semantics

In older builds a share code created one read-only copy of a deck for the first account that claimed it. `claimedBy` recorded that account, a copy carried `sharedFrom` and `shareCode`, and revoking a share removed the links and the copies. The rows above predate the current server, and no code today can exercise that behaviour.

> [!warning] Legacy rows have no owner-facing controls
> Nothing deletes these rows, and nothing exposes them. Removing them would be a manual edit of `data/db.json` with the service stopped. See [[Data-Retention]] and [[Account-Deletion]].

> [!note] Why this note is partial
> The live behaviour of the stored codes cannot be verified because the current app has no claim route. The row shape and the absence of share code in the current server are verified.

## Related
- [[Home]]
- [[Schema-Overview]]
- [[Decks]]
- [[Users]]
- [[Roles-and-Permissions]]
- [[Data-Retention]]
