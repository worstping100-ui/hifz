---
title: "Cost"
status: partial
tags: [operations]
created: 2026-11-29
updated: 2026-12-23
---
The documented cost posture is one cheap VPS for a class or a few hundred students. No budget or invoice data exists in the repository.
The app has no payment processor and no subscription billing, so it records no revenue either.

## What the deployment implies

`deploy/README.md` describes one small VPS running Caddy and one Node process:

- One server for the Node process and the JSON store.
- Caddy terminates TLS and obtains free certificates automatically.
- No external database, queue, cache or object storage.
- Fonts are self-hosted, so no font or CDN bill.
- Runtime dependencies are none. The Astryx and StyleX packages in `package.json` are development tooling, not production dependencies.

## Storage and backups

- The store is `db.json` plus uploaded images in `DATA_DIR/uploads`.
- `deploy/backup.sh` writes a daily tarball of `db.json` and `secret.key` and keeps 14 days locally (`KEEP_DAYS`).
- Off-site copies are the operator's choice and cost. The deployment guide says to copy backups off the VPS and encrypt them.

## Payments and prices

The checkout is a prototype. There is no payment processor and no purchase record. Prices come from `plans.js`, in Libyan dinar (LYD):

| Plan | Price | Billing |
| --- | --- | --- |
| Single subject (`single`) | 10 LYD | once |
| One month (`month`) | 15 LYD | per month |
| Lifetime (`lifetime`) | 40 LYD | once |

Aliases `deck` (to `single`) and `forever` (to `lifetime`) exist for older buttons. The checkout page simulates payment, uses a fake `TEST10` coupon and stores no card data.

## Gaps

VPS price, bandwidth, domain and off-site backup cost are `unknown`. There is no per-student cost model, no revenue reporting and no billing integration. `status: partial` because only the drivers, not the amounts, are documented.

## Related
- [[Deployment]]
- [[Performance]]
- [[Support-FAQ]]
- [[Privacy-and-Data-Policy]]
