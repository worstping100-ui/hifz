---
title: "Tech Debt"
status: documented
tags: [quality, architecture]
created: 2026-11-29
updated: 2026-12-23
---
Debt is concentrated in the single-file JSON store, stateless sessions and a large test suite that no longer matches the app layout.
The list comes from source behaviour, not from `TODO` markers.

## Storage and scale

- Every grade rewrites the whole `db.json` through `persist()`. Lookups are linear scans over arrays.
- Rate-limit buckets live in process memory and reset on restart.
- Two Node processes sharing one `DATA_DIR` are unsupported (`deploy/README.md`).

## Auth and security

- Sessions cannot be revoked individually. Password reset does not invalidate them.
- No CSRF token, Origin check, MFA, email verification or account deletion.
- No rate limits on deck writes, `/api/me`, `/api/health` or logout.
- No encryption at rest. Backups contain the session key and every hash.
- Backups omit uploads, and uploaded files are never deleted.
- CSP blocks external card images that the server accepts.

## Client architecture

- `app.js` is 327,723 bytes and renders with string-built HTML; there is no component boundary or framework.
- Counters are recomputed on render and partly duplicated between server and client.
- Deck writes are serialised per deck by `pushChains`, but the server replaces the whole deck on `PUT`, so two devices still last-write-wins.
- The static demo duplicates SRS and streak logic in `api-shim.js`. Its streak formula (`Math.min(3, Math.floor(count / 7))`) has diverged from the server's stage rules. See [[ADR-0006-Static-Netlify-Demo-with-API-Shim]].

## Tests and release hygiene

- `package.json` has a stub `test` script. There is no CI configuration.
- The 2026-12-23 baseline is 121 tests, 111 pass, 10 fail. Several tests still read `index.html` as the app shell or pin old file counts and exact report sentences.
- The repository has one commit and many untracked working files. `tmp/`, `prev-live-*`, `.merge-backup` and multiple `.bak` files sit beside the source.
- `plus-jakarta-sans.ttf` is shipped and allowlisted but unused by the current `styles.css`.
- Third-party skill bundles fill much of the directory tree.

## Related
- [[Home]]
- [[Known-Bugs]]
- [[Performance]]
- [[ADR-0002-Node-Server-with-JSON-File-Storage]]
