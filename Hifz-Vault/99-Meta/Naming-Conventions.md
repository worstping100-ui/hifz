---
title: "Naming Conventions"
status: documented
tags: [meta]
created: 2026-11-29
updated: 2026-12-23
---
Names below are the patterns actually used in the source and in this vault.
Keeping them consistent makes grep, Dataview queries and code navigation predictable.

## Code identifiers

| Kind | Pattern | Examples |
| --- | --- | --- |
| Variables and functions | `camelCase` | `readJson`, `cleanDeck`, `deckAccess`, `cardPrompt`, `deckForClient`, `demoProjection`, `progressMap`, `recordProgress` |
| Constants | `SCREAMING_SNAKE_CASE` | `SESSION_DAYS`, `MAX_BODY`, `DEMO`, `MAX_SECTIONS`, `MAX_MATCH_PAIRS`, `STREAK_FREEZE_CAP`, `STATIC_FILES` |
| CSS custom properties | `--kebab-case` | `--bg`, `--surface`, `--muted`, `--gold` |
| CSS classes | `.kebab-case`, state suffix `-active`/`-open` | `.streak-pill`, `.heatmap`, `.hm-cell`, `.study-break-view`, `.checkout-wrap` |
| Data fields | `camelCase` in JSON | `ownerId`, `deckVersion`, `demoFree`, `conceptId`, `promptKind`, `memoryDifficulty`, `lastRating` |
| Enum values | lowercase | `basic`/`tf`/`mcq`/`match`, `again`/`hard`/`good`/`easy`, `recall`/`recognition`/`discrimination`, `fact`/`explanation`/`application`/`procedure`/`list`, `gold`/`light`/`midnight` |
| Card keys | `/^[\w-]{1,64}$/` or a UUID | `a330`, `chem2122s-14`, `29f0dbc2-...` |
| Storage keys | lowercase, dot or hyphen separated | `flashcards.v2`, `flashcards.demo.v1`, `flashcards.resume.v1`, `hifz-theme`, `hifz-netlify-demo-v1` |
| Session cookie | `fc_sid` | `server.js` |
| API paths | `/api/<resource>[/<id>[/<action>]]` | `/api/decks/:id/study/:key/reveal` |

## Files and folders

- Entry points at the root: `index.html` (public page), `app.html` (the app), `checkout.html` (`/checkout`), `server.js`.
- Client code: `app.js`, `digits.js`, `learning.js`, `sounds.js`, `feedback.js`, `pricing.js`, `plans.js`, `checkout.js`.
- Styles: `styles.css`, `pricing.css`, `checkout.css`, `feedback.css`, `apple.css`.
- `package.json` and `package-lock.json` exist for the design tooling around the site (Astryx, StyleX). The running server does not load them.
- `deploy/` holds Caddy, systemd, backup and password-reset tooling.
- `decks/*.deck` are authored packs; `exam-data/` holds past-paper arrays and validators; `fonts/` holds self-hosted type.
- `publish/` and `puplish with out accounts/` are distribution builds (note the source typo in the latter, preserve it).
- `data/` is private and gitignored: `db.json`, `secret.key`, `uploads/` and `backups/` are never committed or served.
- `prev-live-*`, `preview/` and `tmp/` are snapshots, not authoritative.

## Vault conventions

- Note filenames use `Pascal-Case-With-Hyphens.md` matching their `title`, for example [[Arabic-Typography-and-RTL]].
- ADRs use `ADR-000N-Short-Title.md` in `11-Decisions/`, numbered in creation order ([[ADR-0001-Vanilla-Frontend-and-No-Build-Step]] through [[ADR-0007-Dark-Star-Design-System]]).
- Every note has YAML frontmatter with `title`, `status`, `tags`, `created`, `updated`, then a two-line summary, details and a `## Related` section.
- `status` is `documented` or `partial`; see [[Notes-by-Status]].
- Tags are lowercase area names (`#design`, `#security`, `#accounts`, `#database`, `#content`, `#architecture`, `#learning-engine`, `#quality`, `#operations`, `#dashboard`, `#meta`).
- Unknown facts use the exact string `TODO: not implemented / unknown` and a row in [[Open-Questions]].
- Code references name the file and the symbol, never a line number.
- Wikilinks use note titles directly: `[[SRS-Algorithm]]`, `[[ADR-0002-Node-Server-with-JSON-File-Storage]]`.
- Diagrams are Mermaid code fences; dashboards are Dataview code fences. See [[Obsidian-Recommendations]].

## Related
- [[Home]]
- [[Glossary]]
- [[Templates]]
- [[Contributing-to-this-Vault]]
