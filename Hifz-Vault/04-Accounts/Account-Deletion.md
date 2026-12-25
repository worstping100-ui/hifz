---
title: "Account Deletion"
status: documented
tags: [accounts, security]
created: 2026-11-29
updated: 2026-12-23
---
There is no account-deletion endpoint and no self-service erasure flow.
A user row, its credential, streak, progress rows and review events stay in `data/db.json` until an operator edits the file.

## What exists

- `DELETE /api/decks/:id` (`server.js`) deletes a deck the signed-in user owns. The route also calls `pruneDeckProgress()`, so the deck's progress rows go with it.
- `POST /api/logout` clears the `fc_sid` cookie in the browser. It does not delete anything on the server, and a copied token stays valid until it expires (see [[Sessions-and-Tokens]]).
- The browser can be cleared by the user, which removes preferences and the summary cache under `flashcards.v2`, guest demo progress under `flashcards.demo.v1`, and the study resume under `flashcards.resume.v1`.

## What is kept after a deck delete

- The `users[]` row: email, salt, hash, `createdAt`, streak history.
- Review events in `reviews[]`. The log is append-only, and no route prunes it.
- Legacy `shares[]` rows that name the deleted deck or its owner. No current code reads or deletes them (see [[Shares]]).

## Erasing an account by hand

No script is documented for this. The pattern used by `deploy/reset-password.js` applies: stop the service, edit `data/db.json` as the service user, then start the service again so the in-memory copy cannot overwrite the change. A complete removal means deleting the user row and every row that references its id in `decks`, `progress` and `reviews`, plus legacy `shares`.

> [!warning] No supported erasure flow
> There is no `DELETE /api/me`, no anonymisation job, no export-then-delete flow and no ownership transfer. The policy for handling erasure requests is unknown. See [[Privacy-and-Data-Policy]] and [[Data-Retention]].

## Related
- [[Home]]
- [[Users]]
- [[Data-Retention]]
- [[Privacy-and-Data-Policy]]
- [[Incident-Response]]
- [[Sessions-and-Tokens]]
