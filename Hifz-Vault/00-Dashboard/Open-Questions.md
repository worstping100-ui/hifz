---
title: "Open Questions"
status: documented
tags: [dashboard, todo]
created: 2026-11-29
updated: 2026-12-23
---
Every fact that could not be verified in source is collected here, grouped by area and linked to the note that raised it.
A `TODO: not implemented / unknown` marker means the thing is absent from the code or unverified, not that it is on a roadmap.

> [!warning] No guessing
> Do not fill these gaps with plausible details. Verify in source first, then update the note and remove the row from this page.

## Product and design

| Open question | Raised in |
| --- | --- |
| No dated roadmap, owners, priorities or milestones | [[Roadmap]] |
| No interviews or survey results behind the personas | [[Personas]] |
| No release tags or dated release log | [[Changelog]] |
| No record of rejected visual directions in the ADRs | [[ADR-0007-Dark-Star-Design-System]] |
| No recorded device test matrix, Safari notes or touch-gesture audit | [[Mobile-and-iPhone-UX]] |
| No recorded axe/Lighthouse audit, screen-reader test or keyboard walkthrough | [[Accessibility]] |
| No external i18n library or translation files; strings live in `app.js` | [[Arabic-Typography-and-RTL]] |

## Architecture and operations

| Open question | Raised in |
| --- | --- |
| No conflict resolution for simultaneous deck edits; `PUT /api/decks/:id` overwrites the stored deck | [[State-Management]], [[Multi-device-Sync]] |
| No service worker, web manifest link or offline queue | [[Offline-and-PWA]] |
| No load test, profiler report or performance budget is checked in | [[Performance]] |
| No structured logging, access log, audit trail, request ids or alerting; the server logs only two startup lines | [[Monitoring-and-Logging]], [[Incident-Response]] |
| No analytics, telemetry, error tracking or APM | [[Analytics]] |
| No bandwidth estimates, per-student cost or billing integration | [[Cost]] |
| No `.env` file or staging configuration | [[Environments]] |

## Accounts and security

| Open question | Raised in |
| --- | --- |
| No reset endpoint, reset tokens, expiry or email sending; `deploy/reset-password.js` is a manual support step | [[Password-Reset]] |
| No verification email, activation step or email provider | [[Sign-up-and-Login]] |
| No session store, per-user revocation, token rotation or device tracking; rotating `secret.key` signs everyone out | [[Sessions-and-Tokens]], [[Auth-Security]] |
| No MFA, login alerts or per-account lockout | [[Auth-Security]] |
| No password-strength meter, breached-password check or forced rotation; signup requires 8 characters | [[Password-Handling]] |
| No admin panel, buyer grants or per-buyer revocation | [[Roles-and-Permissions]] |
| No `DELETE /api/me`, anonymisation or export-then-delete flow | [[Account-Deletion]], [[Data-Retention]] |
| No privacy policy, consent flow, DPA or controller identity | [[Privacy-and-Data-Policy]] |
| No encryption at rest for `db.json`, and backups are plain `.tar.gz` archives | [[Data-Protection]], [[Backup-Security]] |
| No CSRF token or `Origin` validation; the session cookie relies on `SameSite=Lax` | [[API-Security-and-Rate-Limiting]] |
| No rate limits on deck writes, `/api/me`, `/api/health` or logout | [[API-Security-and-Rate-Limiting]] |
| Rate-limit buckets are in memory: they reset on restart and are not shared between processes | [[API-Security-and-Rate-Limiting]] |
| No image dimension limits; uploads are capped at 2 MB and checked against magic bytes | [[Security-Checklist]] |
| No SMTP, payment or analytics secrets in app code | [[Secrets-Management]] |

## Database, API and content

| Open question | Raised in |
| --- | --- |
| `db.shares` is legacy data (4 rows in the local snapshot); there is no live share route | [[Shares]] |
| No explicit database indexes; every lookup scans JSON arrays | [[Schema-Overview]] |
| Purpose of `restored`, `restoreMonth`, `restores` inside `streak` in an older backup user record | [[Users]] |
| No numbered migrations, schema version or rollback command | [[Migrations]] |
| No HTTP import, export or backup endpoint | [[Import-Format]], [[Endpoints]] |
| No GDPR-style erasure flow | [[Data-Retention]] |
| No JSON body shape check; a literal `null` body reaches a route and can surface as `500` | [[Input-Validation-and-XSS]] |
| No standalone streak endpoint; streak state rides on `/api/me`, study responses and demo merge | [[Endpoints]] |
| No `.deck.json`, CSV, TSV or Anki fixture files in the repository | [[How-to-Add-a-New-Deck]] |
| No script importing the materials PDF mentioned outside the app | [[Arabic-Deck-Map]] |
| No written editorial style guide, difficulty calibration method or content ownership register | [[Content-Guidelines]] |

## Learning engine and quality

| Open question | Raised in |
| --- | --- |
| No exposed retention or new-card limit setting; `0.9` and `10` are fixed in code | [[SRS-Algorithm]] |
| No separate statistics dashboard beyond the streak heatmap | [[Progress-and-Stats]] |
| 10 of 121 tests fail on 2026-12-23; `ui-layout.test.js` still reads `index.html` for app markup that now lives in `app.html` | [[Testing-Strategy]] |
| `package.json` `test` is a stub (`echo ... exit 1`); the suite is run with `node --test` | [[Testing-Strategy]] |
| No CI configuration, coverage report or lint setup | [[Testing-Strategy]] |
| No issue database, reproduction steps, severity or fix status | [[Known-Bugs]] |
| Review events are append-only with no pruning; `db.reviews` grows with every graded answer | [[Spaced-Repetition-Data]] |

## Decision records - alternatives not evidenced

- [[ADR-0001-Vanilla-Frontend-and-No-Build-Step]] - no record of React/Vue/TypeScript evaluation.
- [[ADR-0002-Node-Server-with-JSON-File-Storage]] - no record of SQLite/Postgres evaluation.
- [[ADR-0003-HMAC-Cookie-Sessions]] - no record of a server-side session store or OAuth evaluation.
- [[ADR-0004-Server-Side-Grading-and-Hidden-Answers]] - no record of client-side grading evaluation.
- [[ADR-0005-Exam-Folder-Separation]] - no record of a flat card list without exam labels.

## Meta

- [[Obsidian-Recommendations]] - no `.obsidian` configuration files are generated in the vault; plugin installation is manual.

## How to resolve an entry

1. Confirm the fact in the named source file.
2. Update the note body and remove the exact `TODO: not implemented / unknown` marker if the fact is now known.
3. Remove or rewrite the matching row here. See [[Contributing-to-this-Vault]].

## Related
- [[Home]]
- [[TODOs]]
- [[Notes-by-Status]]
- [[Recent-Changes]]
