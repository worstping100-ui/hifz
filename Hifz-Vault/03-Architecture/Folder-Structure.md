---
title: "Folder Structure"
status: documented
tags: [architecture, meta]
created: 2026-11-29
updated: 2026-12-23
---
The repository root is the live Hifz source: one Node server, the app shell and client, the public page, the checkout prototype, and the shared learning and plan modules.
Around it sit runtime data, authored content, deployment scripts, dated release copies and working folders. The root tree is the product source.

## Root application files

| File | Role |
| --- | --- |
| `server.js` | HTTP server: accounts, ownership, gated study, Demo Mode, uploads, static allowlist |
| `app.html` | App shell, dialogs and script tags |
| `app.js` | Client: auth, library, editor, study, import/export, sync |
| `styles.css` | App tokens, themes and layout |
| `index.html` | Arabic-first public page: landing and pricing |
| `checkout.html`, `checkout.css`, `checkout.js` | Checkout prototype |
| `pricing.css`, `pricing.js`, `plans.js` | Plans shared by the public page, app and checkout |
| `learning.js` | FSRS-6 and study queue, shared by server and browser |
| `digits.js`, `feedback.css`, `feedback.js`, `sounds.js`, `apple.css` | Numerals, motion, haptics and sound feedback |
| `icon.svg`, `mark.svg`, `plus-jakarta-sans.ttf` | Marks and one root font file |

`fonts/` holds the self-hosted WOFF2 faces and their licence file.

## Content and data

| Path | Content |
| --- | --- |
| `decks/` | Authored `.deck` sources |
| `exam-data/` | Exam sources, raw JSON, manifest and validation helpers |
| `isl-data/` | Islamic-content sources |
| `data/` | Runtime store, gitignored and never served: `db.json`, `secret.key`, uploads, backups |

`data/db.json` on 2026-12-23 holds 5 users, 19 decks, 6,544 cards, 4 legacy share rows, 155 progress rows and 42 review events. Treat these as a dated snapshot, not constants.

## Deployment and documentation

- `deploy/` holds seven files: `Caddyfile`, `flashcards.service`, `flashcards-backup.service`, `flashcards-backup.timer`, `backup.sh`, `reset-password.js` and `README.md`.
- `Hifz-Vault/` is this Obsidian documentation vault.
- `docs/` holds generated reports and supporting documents, including the learning audit output written by `audit-learning-cards.cjs`.
- `design-md/` is a reference library of other companies' design documents. It is not Hifz documentation.
- Root Markdown also includes `README.md`, `DESIGN.md`, `PRODUCT.md`, `DEMO-MODE-DESIGN.md`, `DEMO-MODE-TESTS.md`, `MOBILE-DESIGN.md`, `AGENTS.md` and `GEMINI.md`.

## Copies, previews and snapshots

- `netlify-static-demo/` and `puplish with out accounts/` are the static/no-account builds. They ship full answers and cannot enforce Demo Mode. `publish/` is another packaged copy.
- `prev-live-2026-11-08/`, `prev-live-2026-11-16/`, `hifz-apple-preview/`, `hifz-apple-landing/` and `.merge-backup/` are older or alternate copies kept for reference.
- `preview/`, `prototype/`, `tmp/`, `tmp-mobile-design/` and `logos/` hold working and design material.
- `hifz vault/` is a separate vault folder, not this one.

Release copies are snapshots. An edit there does not reach the running site; `deploy/` installs the root source.

## Tooling and agent folders

- `package.json`, `package-lock.json` and `node_modules/` carry the Astryx and StyleX design tooling. The app server does not use them.
- Root scripts group into `verify-*.cjs`, `merge-*.cjs`, `audit-*.cjs`, plus `build-isl.cjs`, `dump-decks.cjs` and `apply-hifz-text-fixes.cjs`.
- Root test files use the `*.test.js` suffix and run with `node --test`.
- Agent and skill folders include `.agents/`, `.claude/`, `.opencode/`, `.superpowers/`, `.taste-skill/`, `.impeccable/` and skill packs such as `animation-vocabulary/`, `apple-design/`, `emil-design-eng/` and `write-swift/`.

## Ignored files

`.gitignore` has three lines: `data/`, `*.tmp`, `node_modules/`. Runtime data is never committed.

## Related
- [[Home]]
- [[Tech-Stack]]
- [[Environments]]
- [[Deployment]]
- [[How-to-Add-a-New-Deck]]
