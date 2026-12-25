---
title: "Contributing to this Vault"
status: documented
tags: [meta, process]
created: 2026-11-29
updated: 2026-12-23
---
How to keep the vault trustworthy as the Hifz code changes.
Never write a fact here that you have not read in the codebase; mark everything else as a TODO.

## Workflow

1. Read the source file first. Note the file name and the symbol, not a line number.
2. Update the note that owns that fact. Do not duplicate the same fact in three notes; link to the canonical note instead.
3. Set `updated` in the YAML frontmatter to the day of the change.
4. If the fact could not be verified, write exactly `TODO: not implemented / unknown` and add a row to [[Open-Questions]].
5. Keep the shape: two-line summary, details, then `## Related` with links.

## Where the truth lives

| Question | Read |
| --- | --- |
| App markup and dialogs | `app.html` |
| Public page | `index.html` |
| Client behaviour | `app.js` |
| Server routes, auth, grading, Demo Mode | `server.js` |
| Scheduling and study queue | `learning.js` |
| Plans and prices | `plans.js` |
| Checkout prototype | `checkout.js`, `checkout.html` |
| Deployment, backups, Caddy | `deploy/` |
| Runtime data | `data/` (private, gitignored, never served) |

`prev-live-*`, `publish/`, `puplish with out accounts/`, `netlify-static-demo/` and `tmp/` are snapshots or separate builds. They are not the current app; check the root files before trusting them.

## Frontmatter contract

```yaml
---
title: "Note title"
status: documented # documented | partial
tags: [area, secondary]
created: YYYY-MM-DD
updated: YYYY-MM-DD
---
```

- `documented` - the claims were verified against source.
- `partial` - some sections were verified; gaps are marked TODO.

Anything that is not `documented` is listed in [[Notes-by-Status]].

## Area tags

Use the tag of the owning area first, then secondary tags:

`#product` · `#design` · `#architecture` · `#accounts` · `#database` · `#security` · `#learning-engine` · `#content` · `#api` · `#quality` · `#operations` · `#decision` · `#meta`

## Callouts

- `> [!warning]` - a real risk found in code (public answers, weak validation, missing tests).
- `> [!note]` - a neutral clarification (RTL, stateless hosting).
- `> [!todo]` - a gap that needs source verification.

## Before you save

- [ ] Every claim traces to a source file you read.
- [ ] Code references name files and symbols, not line numbers.
- [ ] Every wikilink points to a note that exists.
- [ ] Arabic text is copied exactly, never translated or reshaped.
- [ ] Counts, prices and limits match the source: test state, plan prices, rate limits.
- [ ] `updated` is today, and the note ends with `## Related`.

## Related
- [[Templates]]
- [[Naming-Conventions]]
- [[Open-Questions]]
- [[Home]]
