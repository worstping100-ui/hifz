---
title: "ADR-0001: Vanilla Frontend and No Build Step"
status: documented
tags: [decision, architecture]
created: 2026-11-29
updated: 2026-12-23
---
The client is plain HTML, CSS and JavaScript, served directly by `server.js` with no framework or bundler.
The app is still installed by copying files to a small VPS, even though the repository now carries design tooling and a test suite.

## Context

- `server.js` imports only Node built-ins (`http`, `fs`, `path`, `crypto`) plus `learning.js`.
- `app.html` loads local stylesheets and local scripts: `digits.js`, `learning.js`, `sounds.js`, `feedback.js`, `pricing.js`, `plans.js`, `app.js`. No build output, no module bundler.
- `server.js` serves a fixed allowlist of static files and nothing else.
- `deploy/README.md` installs the app with `rsync` or `scp` and runs it under systemd.
- The repository now has a `package.json`. Its dependencies are Astryx design tooling and StyleX, and `node --test` runs the test suite. Neither is part of serving the app.

## Decision

Keep the app framework-free and buildless. Write the UI in `app.js` as HTML template strings, style it with `styles.css` tokens, and serve it from one Node process. Do not introduce a bundler for the app.

## Consequences

Positive: no dependency updates for the app runtime, no build pipeline, a small install footprint, and the same code runs on Node 20 or newer. A reader can open the served files directly.

Negative: `app.js` is one large file with no component boundaries, escaping is manual, and the browser has to parse big template strings. The test suite is not green: on 2026-12-23 it ran 121 tests with 111 passing and 10 failing.

## Alternatives considered

No record of a framework or bundler evaluation exists in the repository. `unknown`.

## Related
- [[Tech-Stack]]
- [[ADR-0002-Node-Server-with-JSON-File-Storage]]
- [[Tech-Debt]]
- [[Testing-Strategy]]
