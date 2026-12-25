---
title: "Users"
status: documented
tags: [database, accounts, security]
created: 2026-11-29
updated: 2026-12-23
---
One `users[]` row is an account with its scrypt credential and streak history.
Email is the login name. There are no role strings, profile fields or account status flags in the store.

## Fields

| Field | Type | Required | Default | Notes |
| --- | --- | --- | --- | --- |
| `id` | string UUID | yes | `crypto.randomUUID()` at signup | Referenced by decks, progress, reviews, legacy shares |
| `email` | string | yes | none | Trimmed and lowercased, at most 254 chars, must match `EMAIL_RE` |
| `salt` | string hex | yes | `crypto.randomBytes(16).toString('hex')` | 32 hex chars |
| `hash` | string hex | yes | `scryptSync(password, salt, 64).toString('hex')` | Node defaults for N, r and p; no explicit options |
| `createdAt` | number ms | yes | `Date.now()` | Set at signup |
| `streak` | object | effectively yes | `{ days: [], frozen: [], freezes: 0, nextFreezeAt: 7 }` | Filled lazily by `userStreak()` |

`publicUser()` sends only `{ id, email, streak }` to the client, where `streak` is the computed `streakForClient()` shape.

## Normalisation

`userStreak()` fills a missing `streak` object, and repairs missing `days`, `frozen`, `freezes` and `nextFreezeAt` on read. A store written before freezes existed therefore keeps working. See [[Streak-Data]].

## Lookups and relations

No explicit index exists. The code scans linearly by `id` (`readSession()`) and by `email` (login and the signup duplicate check).

- `users.id` to `decks.ownerId`
- `users.id` to `progress.userId`
- `users.id` to `reviews.userId`
- `users.id` to legacy `shares.ownerId` and `shares.claimedBy`

## Snapshot 2026-12-23

The local `data/db.json` holds 5 user rows. All five carry `id`, `email`, `salt`, `hash` and `createdAt`; four carry a stored `streak` object. No row carries a role, status or profile field. Counts are a dated snapshot.

> [!warning] Password hashes are in the database
> `db.json` and every backup of it contain credentials and the signing key sits next to it. Treat both as secrets. See [[Password-Handling]] and [[Backup-Security]].

## Related
- [[Home]]
- [[Schema-Overview]]
- [[Password-Handling]]
- [[Roles-and-Permissions]]
- [[Sign-up-and-Login]]
- [[Streak-Data]]
