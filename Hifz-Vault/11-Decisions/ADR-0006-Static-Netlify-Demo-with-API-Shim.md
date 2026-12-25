---
title: "ADR-0006: Static Netlify Demo with API Shim"
status: documented
tags: [decision, architecture, security]
created: 2026-11-29
updated: 2026-12-23
---
Netlify serves files only, so the static demo answers `/api/*` in the browser from embedded data.
This makes deployment drag-and-drop but publishes every card answer.

## Context

- `netlify-static-demo/netlify.toml` sets `publish = "."` with an empty build command.
- The folder ships `demo-data.js`, `api-shim.js`, the app files and a `_redirects` fallback.
- `api-shim.js` patches `window.fetch` for paths beginning `/api/` and answers from `window.DEMO_DB`.
- Progress and streak live in `localStorage` under `hifz-netlify-demo-v1`.
- `build-demo-data.cjs` generates the embedded data.

## Decision

Keep a static preview that needs no server: patch fetch, serve decks and study actions from embedded data, and keep progress in the browser. Reject features that need a server, such as upload and accounts.

## Consequences

Positive: the demo works on any static host with no Node process and no database.

Negative: every answer is public in a downloadable script, progress is device-local, there is no rate limiting, and the shim cannot enforce Demo Mode because the full decks are already in the browser. Its streak rules are a separate implementation from the server's. Use it only as a public preview. See [[Guest-Mode]] and [[Deployment]].

## Alternatives considered

Running `server.js` on Netlify does not work because Netlify does not keep a Node HTTP server running. See [[Deployment]].

## Related
- [[Deployment]]
- [[Guest-Mode]]
- [[Streak-System]]
- [[ADR-0004-Server-Side-Grading-and-Hidden-Answers]]
