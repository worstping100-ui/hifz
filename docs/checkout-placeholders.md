# Checkout placeholder replacement notes

The checkout prototype at `/checkout` (also `checkout.html`) never processes a payment, sends email, or stores card data. Search for `PLACEHOLDER` before launch.

## Shared plan and currency config — `plans.js`

- `CURRENCY` is set to `'LYD'` (Libyan dinar). Change it if the app ever sells in another currency. Both checkout and the pricing pages read this value.
- Update prices and plan order in `PLANS` / `order` if they change. Keep `aliases` until old `deck` and `forever` links are gone.

## Payment processor — `checkout.js`

- Replace the `setTimeout` simulated processor in `pay()` with a real server-side payment intent and provider confirmation.
- Keep card fields out of app logs and storage. For a real integration, send card data directly to the provider if possible, or post only what the provider requires over HTTPS.
- Map provider failures to `state.status = 'failure'`, then keep the retry flow.
- The failure preview (`fail@...` email or card ending `0000`) is prototype-only; remove it when wiring the provider.
- Remove the `IS_DEV` dev badges and the `.dev-badge` markup once real integrations replace the placeholders.

## Coupon logic — `checkout.js`

- Replace `TEST10` / 10% in `applyCoupon()` and `discountCents()` with validated server-side coupon rules. Keep the existing inline success and error states.

## Receipt / email sending — `checkout.js`, `server.js`

- The success screen only previews the receipt line. Send the real receipt from the server after payment confirmation. The `/api/me` email prefill is already a real read; keep it or swap in the server session source.

## Legal links — `checkout.js`

- Replace the `#` terms and refund links in `termsText()` and the prototype notice in `updateLegalNotice()` with real legal pages. Update the landing page footer links at the same time.

## Prototype-only copy

- Remove the `pageNote`, `dev` strings and footer prototype badge before launch if the page becomes a production checkout.
