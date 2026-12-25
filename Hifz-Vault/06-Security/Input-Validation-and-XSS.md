---
title: "Input Validation and XSS"
status: documented
tags: [security]
created: 2026-11-29
updated: 2026-12-23
---
The server normalises decks and validates uploads by magic bytes; the client escapes rendered text through `esc()`.
There is no HTML sanitiser, so one unescaped interpolation would become a stored-XSS hole.

## Server validation

`cleanDeck()` in `server.js` enforces:

- At most 5,000 cards. Keys must match `/^[\w-]{1,64}$/` or the server generates one.
- Type whitelist `basic | tf | mcq | match`; unknown types fall back to `basic`.
- `q` and `a` at most 4,000 characters, `why` at most 2,000.
- `img` must be `/uploads/<name>.(jpg|jpeg|png|gif|webp|svg)` or an `http(s)://` URL, at most 2,000 characters.
- List cards at most 60 items. MCQ at most 8 choices of 1,000 characters, with the correct index clamped. Match cards need 2 to 8 unique pairs and a valid permutation.
- Section names at most 80 characters, at most 40 sections. Title 200, subject 80, author 120, description 1,000, price 40, changes 2,000.

Email is checked with `EMAIL_RE`, which rejects whitespace and `< > " '`, plus a 254-character cap.

Body handling in `readBody()`: an empty body becomes `{}`, invalid JSON returns `400 Invalid JSON`, and a body over 4 MiB returns `413 Payload too large`.

## Upload validation

`POST /api/upload` accepts only `data:image/(jpeg|jpg|png|gif|webp);base64,...`. It decodes the bytes, rejects anything over 2 MB, and checks the file signature with `imageBytesMatch()`. SVG is refused. Names are random UUIDs. A legacy SVG already on disk is served with a sandboxing CSP.

## XSS controls

- `esc()` in `app.js` escapes `& < > " '` and wraps interpolated text across the templates.
- `t()` does plain `{name}` substitution and does not escape. Callers must escape values themselves.
- Card images are inserted as `<img src="${esc(c.img)}">`.
- No server route returns HTML built from user text; card data travels as JSON.
- The server sets `nosniff`, `DENY` and `no-referrer` on every response.

> [!warning] CSP and external images disagree
> `cleanDeck()` accepts `https://` card images, but the Caddy CSP is `img-src 'self' data:`. Under the documented deployment those images fail to load.

> [!warning] JSON body shape is not checked
> `JSON.parse` results are used directly. A body of `null` makes `body.email` throw and surfaces as `500`.

## Related
- [[Home]]
- [[Threat-Model]]
- [[API-Security-and-Rate-Limiting]]
- [[Cards]]
