---
title: "Support FAQ"
status: documented
tags: [operations, accounts]
created: 2026-11-29
updated: 2026-12-23
---
Answers below come from the deployment guide and the code. There is no support site or ticketing system.
Operators handle account and data requests by hand.

## How do I check the site is healthy?

`GET /api/health` returns `{"ok":true,"users":N,"decks":N}`. If it fails, read `journalctl -u flashcards`. See [[Monitoring-and-Logging]].

## How do I reset a student's password?

There is no self-service reset. Stop the service, then run `deploy/reset-password.js` as the `flashcards` user with `DATA_DIR` pointing at the live store. Start the service again. Existing sessions survive a password change, so rotate `secret.key` too if the account was compromised. See [[Password-Reset]].

## Why did everyone get signed out?

`secret.key` was replaced or deleted. Sessions are HMAC-signed with that key. Restoring the old key brings the sessions back; deleting it signs every account out. See [[Sessions-and-Tokens]].

## Can a student study offline?

Not in the real app. There is no service worker, and `app.html` does not register one. The static Netlify demo runs without a server but keeps progress in one browser and syncs nothing. See [[Offline-and-PWA]].

## Can a teacher edit a deck shared with them?

There is no sharing feature in the current app, so there is nothing to edit. `db.shares` is legacy data from a removed feature. A deck belongs to the account that created it, and only the owner can open, change, export or delete it. See [[Roles-and-Permissions]].

## Can export be blocked?

`allowExport` is a per-deck flag stored with the deck, but it is not a security boundary. The current export is the Settings backup, a JSON file of the library you own. You own your decks, so you hold the content either way. See [[Data-Protection]].

## Can an account be deleted?

There is no account-deletion route. A user can delete their decks (`DELETE /api/decks/:id`), and the server prunes their progress with the deck. Removing an account means editing the store by hand. See [[Account-Deletion]].

## What happens if db.json is corrupt?

The server refuses to start rather than starting with an empty store. Restore `db.json` from a backup. A missing file is treated as a first run. See [[Backup-and-Restore]].

## What is the checkout?

A prototype page at `/checkout`. It has no payment processor, stores no card data and records no purchase. Prices are in Libyan dinar (LYD): 10 once for one subject, 15 per month, 40 once for lifetime. The coupon code and the card fields are simulated. See [[Cost]] and [[Deployment]].

## Is there a support channel?

No email address, help centre, ticket system or SLA exists in the repository as of 2026-12-23. The operator's contact details are `unknown` from the code alone.

## Related
- [[Deployment]]
- [[Password-Reset]]
- [[Sessions-and-Tokens]]
- [[Privacy-and-Data-Policy]]
- [[Backup-and-Restore]]
