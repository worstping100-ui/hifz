---
title: "Sign-up and Login"
status: documented
tags: [accounts]
created: 2026-11-29
updated: 2026-12-23
---
Signup creates an account, a streak record and a five-card starter deck, then sets the session cookie.
Login returns the same public user shape. Both routes validate input and are rate limited by client IP.

## `POST /api/signup`

Request body: `{ email, password }`.

- Email is trimmed and lowercased, must match `EMAIL_RE`, and must be at most 254 characters.
- Password must be 8 to 200 characters.
- A duplicate email returns `409 That email is already registered`.
- On success the server creates `{ id: uid(), email, salt, hash, createdAt, streak }`, pushes `starterDeck(user.id)`, persists, sets the cookie and replies `201 { user }`.

`starterDeck()` builds a deck titled `Sample · Spanish Basics` with five cards: a plain question, a true/false card, a multiple choice card, a capital-city question and a list card.

## `POST /api/login`

- Same email and password parsing.
- The email is looked up and the password checked with `verifyPassword()` (`scryptSync` plus `timingSafeEqual`).
- Success is `200 { user }` with a cookie.
- Failure is `401 Email or password is incorrect`, the same message for an unknown email and a wrong password, which avoids account enumeration.

## Errors

`429 Too many attempts, try later`; `400 Enter a valid email address`, `Email is too long`, `Password must be at least 8 characters`, `Password is too long`; `409 That email is already registered`; `400 Invalid JSON`; `413 Payload too large`.

## Rate limits

| Route | Key | Limit |
| --- | --- | --- |
| Signup | `signup:<clientIp>` | 10 per 60 minutes |
| Login | `login:<clientIp>` | 20 per 15 minutes |

`clientIp()` uses the first `x-forwarded-for` value only when `TRUST_PROXY === '1'`. Otherwise it uses the socket address.

## Client flow

The auth dialog (`#auth-form` in `app.html`) submits to the route for the current mode.
On success, `app.js` stores the returned user, merges guest demo progress when the visitor was a guest, then runs `afterSignIn()`: legacy `flashcards.v1` decks are pushed into the account, the deck list is pulled, and the home screen is rendered.
The public user shape is `{ id, email, streak }` from `publicUser()`.

> [!note] No email verification
> There is no verification email, activation step or email provider. Any address that matches the pattern can register. See [[Open-Questions]].

## Related
- [[Home]]
- [[Auth-Flow]]
- [[Users]]
- [[Guest-Mode]]
- [[Password-Handling]]
- [[Endpoints]]
