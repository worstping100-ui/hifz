# Hifz

An online flashcard library for serious study. Teachers build decks, students study them on the web, and the server withholds every answer until the student commits to one.

It is deliberately one Node process with no runtime dependencies. That is enough for a class or a few hundred students on a cheap VPS.

- Public site and plans: `index.html`
- The app: `app.html`
- The server: `server.js`

Documentation lives in four places: this file for the product and operations, [`DESIGN.md`](DESIGN.md) for the design direction, [`PRODUCT.md`](PRODUCT.md) for the product context, and [`Hifz-Vault/`](Hifz-Vault) for the full Obsidian vault (architecture, data, security, design, operations).

## The model

- **Online only.** The browser needs the server for every study session. If the server is unreachable, the library is locked; nothing can be studied from a downloaded file.
- **Accounts are the access control.** Sign-up, sign-in, a 30-day signed cookie, and per-account study history.
- **Spaced repetition.** Every graded answer moves a card on the review schedule. FSRS-6 schedules each card per account at a 90% target retention. A miss brings the card back a few cards later in the same session; a correct answer pushes the next review further out.
- **The owner holds the full deck.** Decks belong to the account that made them. Owners can edit, delete, and download a full library backup. There is no per-deck export button in the current app; `allowExport` is still stored on decks but no control uses it.
- **There is no sharing in the current app.** A deck is never sent from one account to another. The `shares` array in `db.json` is legacy data from an earlier build, and no share route exists today. Getting a deck into another account means a backup/import or creating that account on your server.
- **Guests get prompts only.** In Demo Mode, cards arrive without answers, correct indexes, or list items. The server grades true/false, multiple choice and match, and reveals the rest only after the guest commits.
- **Decks can be split into folders.** Cards can be grouped into books or units ("English Book 1"), each folder can be studied on its own, and study can be narrowed further to hard cards only.
- **Signing out does not delete the library.** The device keeps deck names, counts, and due counts so the locked screen is useful. Card content is not stored on the device.
- **Honest limit.** A library backup contains full cards and answers. Once that file leaves the server, the person holding it has everything. Account access controls the server, not the file.
- **Guest Demo Mode.** With a live server and no account, every deck is visible. Only the first two chapters and the newest past exam in each deck can be studied. Locked folders stay visible with their real card counts; locked card content never leaves the server. Guest answers are graded on the server but the schedule is kept in this browser (`flashcards.demo.v1`) and merged into an account on sign-up or login. See [Demo Mode](#demo-mode).

For a buyer-facing deployment, see [`deploy/README.md`](deploy/README.md).

## Demo Mode

The guest tier is enforced by `server.js`, not by hiding buttons in the browser. Visitors get prompts for the unlocked slice only. Direct calls to `/api/demo/decks/:id/study/:key/...` for a locked key return 404, and guest content endpoints are rate-limited by IP. Import is disabled for guests. Backup for a guest downloads only the prompt-only deck list it can already see, plus preferences; it never contains answers. Guest progress stays in `flashcards.demo.v1` in this browser. The app is online-only, so a guest cannot study while offline.

The limits live in one object at the top of `server.js`:

```js
const DEMO = { chapters: 2, pastExams: 1, maxDeckChapters: 20, maxDeckExams: 20 };
```

An owner can narrow a deck with `demo: { chapters, exams }` in its stored deck object, and unlock one chapter beyond the limit by setting `demoFree: true` on any card in that chapter (chapter names are plain strings in this schema). Exam recency uses the highest leading four-digit year. Labels without a year keep declared order, with the last one treated as newest.

Guest study actions emit local `hifz:demo` CustomEvents (`demo_started`, `demo_card_studied`, `locked_item_tapped`, `demo_banner_cta_clicked`, `signup_from_demo`, `demo_progress_merged`) and `console.debug` lines. They carry no deck IDs, card keys, answers, or email. There is no analytics backend in this project. Manual browser checks are in [`DEMO-MODE-TESTS.md`](DEMO-MODE-TESTS.md), the design is in [`DEMO-MODE-DESIGN.md`](DEMO-MODE-DESIGN.md).

**Not covered:** the static/no-account builds in `netlify-static-demo/` and `puplish with out accounts/` ship full answers in their own data files and have no server to enforce a guest tier. They cannot be made demo-safe by these changes. Only the `node server.js` app described here is enforceable.

## Run it locally

Node 20 or newer. The app server has no runtime dependencies, so there is nothing to install for it.

```bash
node server.js
# or
npm start
```

Open <http://127.0.0.1:8123>. The root is the public page; the app is at `/app.html`. Create an account and a small starter deck is created so the first screen is not empty.

`package.json` exists for the design tooling around the site (Astryx and StyleX are listed as dependencies). The running server does not load them.

`HOST`, `PORT`, `DATA_DIR` and `TRUST_PROXY` are read from the environment:

| Variable | Default | Meaning |
| --- | --- | --- |
| `HOST` | `127.0.0.1` | Bind address. Use `0.0.0.0` to reach it from other devices. |
| `PORT` | `8123` | HTTP port. |
| `DATA_DIR` | `./data` | Where `db.json`, `secret.key`, backups and uploads live. |
| `TRUST_PROXY` | unset | Set to `1` only behind a trusted reverse proxy. |

A missing `db.json` is a fresh store. A malformed or unreadable one stops the server instead of starting empty, so a bad file cannot be silently overwritten by the next signup. Restore it from a backup. The same applies to a `secret.key` that exists but is too short.

PowerShell:

```powershell
$env:HOST = '0.0.0.0'
$env:PORT = '8123'
node server.js
```

Bash:

```bash
PORT=8080 HOST=0.0.0.0 node server.js
```

### Testing on a phone over Wi-Fi

`HOST=0.0.0.0` makes the server listen on the LAN. Allow Node through Windows Firewall on the profile your Wi-Fi uses (Private or Public), then open the computer's LAN address on the phone (find it with `ipconfig`, the IPv4 Address):

```
http://<your-computer-LAN-IP>:8123
```

If the phone cannot connect: confirm both devices are on the same Wi-Fi, allow Node on the active firewall profile, and check that the router is not using client/AP isolation. The IPv4 address is the one from `ipconfig`, not `127.0.0.1`.

This is for local testing only. The production setup terminates HTTPS in Caddy; see [`deploy/README.md`](deploy/README.md). Do not expose plain HTTP to the internet: passwords and session cookies would travel in clear text.

## What lives where

| File | Role |
| --- | --- |
| `index.html` | Public site: Arabic-first landing and pricing section |
| `app.html` | App shell and dialogs |
| `checkout.html` | Checkout prototype, served at `/checkout` |
| `app.js` | Client: auth, library, editor, study, import/export, sync |
| `styles.css` | App styling, themes, dark mode, mobile layout |
| `apple.css` | Apple-style surface refinements for the app |
| `pricing.css`, `pricing.js`, `plans.js` | Plans shared by the public page, the app and checkout |
| `checkout.css`, `checkout.js` | Checkout prototype flow (no payment processor) |
| `feedback.css`, `feedback.js`, `sounds.js` | Motion, haptics and synthetic sound feedback |
| `learning.js` | Shared FSRS-6 and study queue model |
| `server.js` | Accounts, ownership, gated study, static files |
| `deploy/` | Caddy, systemd, backup timer, deployment notes |
| `data/` | Runtime store: `db.json`, `secret.key`, backups, uploads |

`data/` is gitignored and is never served over HTTP. Static files are served from an explicit allowlist in `server.js`, so adding a new server-side file cannot accidentally expose it.

`localStorage` holds `{ prefs, cache }` under `flashcards.v2` and, for guests, `{ progress, days }` under `flashcards.demo.v1`. The cache is deck names and counts for the locked screen. The demo key is only schedules and study days. Neither contains cards or answers.

## Accounts and sessions

- Passwords are hashed with Node's `scrypt`; the salt and hash are stored in `db.json`. Email addresses are stored in plain text because they are the login name.
- Sign-in sets `fc_sid`, an `HttpOnly`, `SameSite=Lax` cookie signed with `data/secret.key`. It lasts 30 days. Deleting `secret.key` invalidates every session at once.
- Behind Caddy the cookie is also marked `Secure`, because the proxy sends `X-Forwarded-Proto: https`.
- Signing out clears the cookie and locks the library immediately. The deck list stays visible as names and counts. This needs the server: if it is unreachable, the device locks and warns you, but the cookie may remain until you can sign out online.
- If a request returns 401, the client locks the library and asks the student to sign in again rather than leaving stale cards on screen.
- There is **no self-service password reset or email verification** yet. A server-side support script can reset one password while the service is stopped; see [`deploy/README.md`](deploy/README.md) and [known gaps](#known-gaps).

The first account is not special. Every account can create and export its own decks. If you are the only seller, keep the decks under your account.

## Server-gated study

The client never receives a complete deck unless the viewer owns it.

| Request | Before the student commits | After they commit |
| --- | --- | --- |
| `GET /api/decks` | Owner: full cards. Guest: prompts, MCQ options, shuffled match columns, list count, section labels, miss counts, schedule state. | — |
| `GET /api/decks/:id/study` | Prompts only: `q`, `type`, `choices` for MCQ, `itemCount`/`required` for a list, `misses`, `due`, `interval`, `reps`. | — |
| `POST .../study/:key/answer` | Not applicable. | `correct`, `a`, `why`, `correctIndex` (MCQ), and the new schedule state (`misses`, `due`, `interval`, `reps`). |
| `POST .../study/:key/reveal` | Not applicable. | `a`, `why`, `items`/`required` for a list. On TF/MCQ this also records a miss and returns the new schedule state. |
| `POST .../study/:key/mark` | Not applicable. | `known` and the new schedule state for question/list cards. |

True/false, multiple choice and match are graded on the server. A correct answer is never in the page before the student clicks. Multiple-choice option order is shuffled per card per session, and the displayed letter is mapped back to the original index before grading.

Every card has a stable `key`. The client preserves it across edits, so a card's miss history follows the card even if the question is reworded. Deleting and re-adding a card starts a fresh key and fresh history.

The rate limit is 300 study actions per minute per account. That is generous for a person and painful for a scraper, but it is not a hard boundary.

## Ownership, export and distribution

Every deck belongs to the account that created it. There is no share route in the current server, and the app has no Share button. The `shares` array in `db.json` is legacy data from an earlier build; the current routes do not read it.

- The owner can edit, export and delete a deck.
- `allowExport` is carried on every deck but no current screen reads it. It is legacy, like `db.shares`.
- Distribution happens through a library backup and Import, or by creating the account yourself. A backup carries full cards and answers.
- Importing mints a fresh deck id, so study history does not follow the copy. Existing card keys inside the file are kept.
- A library backup contains every deck you own plus your preferences.

If you later re-introduce sharing, it needs its own access checks on the server, not a hidden button.

## Card types

| Type | How it is answered | Graded |
| --- | --- | --- |
| **Question & answer** | Type, then reveal | By the student (Got it / Missed it) |
| **True / false** | Tap True or False | On the server |
| **Multiple choice** | Tap one of the options (up to eight; the editor offers four) | On the server |
| **Match / connect phrases** | Connect each left item to its right item | On the server |

A card with no `type` is a question & answer card, so older decks keep working. Match cards store `left`, `right` and `match` (the right index for each left item), and the server shuffles the right column before sending it.

Multiple-choice options are shuffled for display but stored in their original order. The client sends the original option index, never the displayed letter. For the owner, who has the answer key, the shuffle also avoids putting the correct option first. A guest's client does not have the correct index, so its order is simply random each session.

### List questions ("name five things")

Inside a question & answer card, tick **This is a list question**. The answer box becomes an **Expected items** box, one item per line.

During study the student types what they remember, separated by commas or new lines, with or without numbering or bullets. The app marks item by item:

```
✓ mitochondria
✓ ribosomes
✓ Golgi apparatus
✗ endoplasmic reticulum   you missed this
✓ lysosomes
```

**Required count.** By default every item is required. Set a smaller number to accept a short list, e.g. "name four of these five". The header says `List · name 4` while studying and `List · 5` in the deck list (five expected items).

**Alternatives.** Separate them with `|` on one line:

```
mitochondria | mitochondrion
```

**Matching is deliberately loose.** It ignores case, extra words, word order and simple plurals. It is a helper, not an authority: the student still clicks **Got it** or **Missed it**, so a synonym the matcher does not know can never force a card into "missed".

The server withholds the item list until the student checks their answer. Before that, the client only knows how many items exist and how many are required.

## Spaced repetition, misses and difficulty

Every card carries a per-account review schedule, stored on the server per `(user, deck, card key)` so it survives reloads, sign-outs and other devices. The scheduler is **FSRS-6** with the official 21 default parameters and a `0.90` desired-retention target (`learning.js`).

- Basic and list cards allow an optional typed attempt before reveal. Students can also choose **I don't know**. A blank reveal does not schedule the card before grading.
- Self-graded cards use **Again**, **Hard**, **Good**, and **Easy**, with the next interval shown on each button. Auto-graded wrong answers map to Again; correct answers map to Good, regardless of any client-supplied rating.
- First-attempt latency is recorded.
- A miss returns a few cards later in the same session for repair. Same-day success is not treated as durable mastery.
- Existing schedules migrate lazily by stable card key. Legacy fields remain: `misses`, `due`, `interval`, `reps`, and `lastAt`. FSRS state adds `stability` and `memoryDifficulty`. Authored card difficulty remains the separate 1–5 `difficulty` field.

`db.reviews` is an append-only event log. Each event stores the model, rating, correctness, latency, elapsed days, and before/after state. The current schedule remains in `db.progress`.

The queue (`buildQueue()` in `learning.js`) keeps due and lapsed cards first, then other scheduled work, then up to 10 new cards. A backlog of 50 or more due cards stops new cards. A 40-minute focused block suggests a 5–10 minute break; it never locks the learner out.

Every card has **Difficulty 1–5**, a `conceptId`, a `retrieval` mode, and a `promptKind`. The editor exposes the same five levels for every card type. The summary reports first-attempt recall and average retrieval time instead of treating card volume as learning.

### Learning audit

The source audit enriches every card without changing its question, answer, choices, explanation, section, or key. It is meant to be deterministic and idempotent:

```bash
node audit-learning-cards.cjs
node verify-learning-cards.cjs
```

Runtime migration is opt-in and makes a timestamped backup first:

```bash
node audit-learning-cards.cjs --runtime
node verify-runtime-learning.cjs <backup-db.json>
```

Reports are written to `docs/card-learning-audit.json` and `docs/card-learning-audit.md`. `learning.js` contains the shared browser/Node FSRS-6 and queue model; `learning.test.js`, `learning-server.test.js`, and `learning-client.test.js` cover it. The standalone owner guide is `Hifz-learning-techniques.html`, intentionally outside app navigation.

On 2026-12-23 the source verifier fails: at least one card's enrichment is not idempotent (a difficulty and promptKind change on the second pass). Treat the audit as not currently green.

## Folders

A deck can group its cards into folders, such as **English Book 1**, **English Book 2**, or **Unit 3**. Each folder is a panel in the deck screen with its own cards, its own card count, and its own controls:

```
▾ 📁 English Book 1   12    [ Study 12 ] [ Due 2 ] [ Hard 3 ] [ + Card ]
   ...the cards in this folder...
▾ 📁 English Book 2   12    [ Study 12 ] [ + Card ]
   ...the cards in this folder...
```

- **Study 12** studies only that folder. A student can work through one book without being shown the rest of the deck.
- **Due** and **Hard** inside a folder only queue that folder's cards.
- The folder header collapses and expands its cards, so a long deck stays short.
- The study bar at the top still studies the **whole deck** (all cards, due, or hard).
- Folders are shown even when empty, so you can create the structure first and fill it later.
- Cards with no folder appear last in a **No folder** panel.
- Owners can move a card to another folder from its card row without opening the editor. The card editor has a **Folder** field too.

Folders are edited in **Edit details**, one name per line, in the order you want them shown, or with **+ Folder** on the deck screen. Typing a new name in the card editor creates that folder as well. Folder names are case-insensitive, so `Book 1` and `book 1` are the same folder. Removing a folder line in **Edit details** clears that label from its cards; it never deletes the cards.

Folders travel with the deck. A deck file keeps its folders so a student can study one book at a time. Folders are stored in `.deck` files and backups. The stored field is still called `sections` so existing data keeps working.

## Import, export and backup

### Deck files

The deck format Import accepts is `flashcards.deck` v1. A library backup embeds each deck in this shape:

```json
{
  "format": "flashcards.deck",
  "version": 1,
  "title": "Biology · Chapter 4",
  "subject": "Biology",
  "author": "Ms. Rivera",
  "description": "",
  "deckVersion": 3,
  "price": "3.00",
  "changes": "Added 12 exam-style questions. Fixed a date on card 4.",
  "allowExport": true,
  "sections": ["English Book 1", "English Book 2"],
  "cardCount": 1,
  "exportedAt": "2026-10-21T00:00:00.000Z",
  "cards": [{ "q": "What is a ribosome?", "a": "A protein factory", "section": "English Book 1" }]
}
```

A list card keeps its items alongside the joined answer:

```json
{
  "q": "Name 5 organelles found in a cell.",
  "a": "mitochondria\nribosomes\nGolgi apparatus\nendoplasmic reticulum\nlysosomes",
  "items": ["mitochondria", "ribosomes", "Golgi apparatus", "endoplasmic reticulum", "lysosomes"],
  "required": 3
}
```

`a` is the joined list so previews and older builds still show a sensible answer. `required` is only stored when it is stricter than naming every item. Question & answer cards may also carry `"level": "easy" | "mid" | "hard"`. Unknown levels are ignored by the server and importer.

The optional deck-level `"sections"` list preserves the teacher's order, and each card may carry `"section": "English Book 1"`. A card-only section is folded into the deck list on save, so an older client cannot lose a section. Importing a pack without sections still works; its cards simply have no section.

`allowExport` is a per-deck field and defaults to `true` when it is missing. The server stores and returns it, but no current screen reads it. Treat it as legacy.

The importer accepts a bare array of decks, one deck object, or a whole-library backup. **Import requires sign-in**, because imported decks are saved to the account on the server. A deck that exists only in memory would vanish on reload.

### Library backup

**Backup** downloads `hifz-preview-backup-YYYY-MM-DD.json` containing the decks in the current library plus your preferences. For a signed-in owner that means full cards and answers; treat it like the deck itself. **Import** can read it back as a set of decks. Importing mints a fresh deck id, so study history does not carry over, while card keys inside the file are kept.

This is a personal backup, not a distribution format. It includes every deck you own, whatever its legacy `allowExport` value, because the backup is for account recovery rather than a separate permission.

## Selling to students

There is no payment processor, subscription, admin panel or sharing feature. The checkout page is a prototype. What exists today is manual:

1. Create the deck and fill in **Version**, **Price**, and **What's new** in **Edit details**.
2. Collect payment however you already do (bank transfer, invoice, cash). Plans shown on the site are 10 LYD once for a single deck, 15 LYD per month, or 40 LYD once for lifetime.
3. Deliver by downloading a library backup and importing it into the student's account, or by creating the student's account on your server yourself. There is no per-deck export button.
4. For a new edition, edit the deck and hand over a fresh backup.

Both delivery paths are trust-based. They are still a real product workflow for a small class, but the server does not gate one buyer from another.

### Honest limits

- A backup file contains the answers for every deck you own. A buyer can copy, edit and pass it on.
- A screenshot or a human retyping a card is always possible.
- No per-buyer revocation, purchase record, share link, self-service password reset, or email verification yet.
- The checkout prototype takes no money.

Treat accounts and HTTPS as the lock on the door, not as DRM. Price and support so that buying is easier than copying.

## The security model

**What is enforced:**

- Deck content is not stored on a signed-out device. Guests receive prompts for the unlocked slice only; locked cards, answers, correct indexes and list items are never sent.
- Guests never receive answers, correct indexes or list items before they commit.
- True/false, multiple choice and match are graded on the server.
- Only the owner can edit or delete a deck, and only the owner receives its full card data.
- Signup is rate-limited to 10 attempts per IP per hour; sign-in to 20 per 15 minutes; study actions to 300 per minute per account. Demo reads are 120 per IP per minute, demo grading 300 per IP per minute, demo merge 20 per IP per hour, and uploads 30 per user per minute. The signup and sign-in limits are per IP, so a whole class behind one school NAT can hit them; raise the limits in `server.js` or create accounts before class if that applies to you.
- Static files come from an allowlist; `data/` is never served.
- Behind Caddy: HTTPS, HSTS, a same-origin CSP, `X-Frame-Options: DENY`, and `X-Forwarded-For` overwritten at the proxy.

**What is not enforced:**

- A guest reconstructing locked cards from the static/no-account builds; those builds ship answers and cannot enforce Demo Mode. Use `node server.js`.
- An owner handing a backup file to anyone. It contains every deck and answer.
- A backup file copied, edited or passed to someone else.
- Screenshots or retyping.
- A compromised server or a stolen `data/secret.key`.

If you need stronger controls, the next steps are a real sharing model with email-bound grants, a purchase/invite record, and a self-service password-reset flow. The manual support script is already in `deploy/`; a self-service flow adds server code plus an email provider and is not implemented here.

## Deploying

The short version:

1. Point a domain at a VPS.
2. Run Node on `127.0.0.1:8123` under systemd with `DATA_DIR=/var/lib/flashcards` and `TRUST_PROXY=1`.
3. Put Caddy in front for HTTPS.
4. Firewall only 22, 80 and 443.
5. Back up `db.json` and `secret.key` daily and copy the archives off the VPS.

The complete walkthrough, Caddyfile, units and backup scripts are in [`deploy/README.md`](deploy/README.md).

### Verification

```bash
curl -fsS http://127.0.0.1:8123/api/health
curl -fsS https://your.domain.example/api/health
```

Both return something like:

```json
{"ok":true,"users":12,"decks":9}
```

Logs:

```bash
journalctl -u flashcards -f
journalctl -u caddy -f
```

## Tests

The suite uses Node's built-in runner:

```bash
node --test
```

On 2026-12-23: 121 tests, 111 pass, 10 fail. The failing files are `feedback.test.js`, `learning-cards-source.test.js`, `learning-client.test.js`, `tmp/search-test.js`, and `ui-layout.test.js`. `ui-layout.test.js` still expects the app markup inside `index.html`, which now holds the public page. `package.json` has no working `test` script yet; run `node --test` directly.

## Known gaps

Reasonable next steps, roughly in order of value for a real class:

- **A green test suite.** Ten tests fail today, and the package `test` script is a stub.
- **Password reset.** There is no email provider, so there is no self-service reset. `deploy/reset-password.js` covers support: stop the service, pipe a new password to the script as the service user, and start it again. Add email delivery and a reset-token flow before selling at volume.
- **A sharing model.** The app has no way to send a deck from one account to another. Add server-checked invites or grants, then per-buyer access on top. `db.shares` is legacy data, not a base to build on blindly.
- **Purchase records and a real checkout.** The checkout page is a prototype with no payment processor. Track who paid, for which deck and term, and revoke one buyer without revoking everyone.
- **Email verification.** Reduce typo accounts and make support possible.
- **Database size.** The JSON store rewrites the whole file on each change. That is fine for thousands of cards and hundreds of accounts, not for a large public site. Move to SQLite/Postgres before that point.
- **Live deck updates.** Deck files are snapshots. Pushing an edit to another account requires exporting and importing again.
- **One palette across the two surfaces.** The public page and the app use different token sets today. Unifying them is a design decision, not an accident to paper over.
