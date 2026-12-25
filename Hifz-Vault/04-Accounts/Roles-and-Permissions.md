---
title: "Roles and Permissions"
status: documented
tags: [accounts, security]
created: 2026-11-29
updated: 2026-12-23
---
There are no server roles. A signed-in account can read, edit and delete only the decks it owns, and the owner check in `deckAccess()` is the whole permission model.
The client's Student/Teacher switch is a local UI preference, not a grant.

## Server model

| Check | Rule | Code |
| --- | --- | --- |
| Deck access | `deck.ownerId === user.id` | `deckAccess()` in `server.js` |
| List | `GET /api/decks` returns only decks owned by the user | route in `server.js` |
| Write | `PUT /api/decks/:id` returns `403 Only the deck owner can change it` for another owner's deck | route in `server.js` |
| Delete | `DELETE /api/decks/:id` returns `403 Not allowed` for another owner's deck | route in `server.js` |
| Study | `404 Deck not found` when the deck is not owned | study routes |
| No cookie | `401 Not signed in` on account routes | `requireUser()` |
| Guest | Read and demo study only; demo grading returns `403` to a signed-in user | demo routes |

## Client model

- `state.prefs.role` is `student` or `teacher`, stored in `flashcards.v2`. It defaults to `student`.
- `isTeacher()` reads that preference. `canEdit(deck)` requires ownership and teacher mode before the editing UI is offered.
- Teacher mode is not a security boundary: the server accepts a `PUT` from any owner, whatever the local role says. It only changes what the interface shows.

## Guests

A guest can browse every deck and study the unlocked demo slice (see [[Guest-Mode]]).
A guest cannot create, edit or delete anything, because those routes require a session.

## Legacy share roles

Older builds had owner, recipient and VIP-holder roles driven by deck fields such as `sharedWith`, `sharedFrom` and `vipShare`.
The current server has no share route (see [[Shares]]). Those fields are not present in the 2026-12-23 deck snapshot and are not returned by `deckForClient()`.

> [!warning] No admin role and no purchase records
> There is no admin panel, buyer grant or per-buyer revocation. `allowExport` is stored and returned, but no current screen reads it, so it is legacy rather than a control. See [[Data-Protection]].

## Related
- [[Home]]
- [[Shares]]
- [[Decks]]
- [[Auth-Flow]]
- [[Data-Protection]]
- [[Users]]
