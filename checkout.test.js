'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = __dirname;
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');

const plans = require('./plans.js');
const html = read('checkout.html');
const css = read('checkout.css');
const checkout = read('checkout.js');
const landing = read('index.html');
const pricing = read('pricing.js');
const appHtml = read('app.html');
const app = read('app.js');
const server = read('server.js');

test('shared plan config defines the dinar currency and all three prices', () => {
  assert.equal(plans.currency, 'LYD');
  assert.deepEqual(plans.order, ['single', 'month', 'lifetime']);
  assert.deepEqual(
    plans.order.map((id) => plans.plans[id].price),
    [10, 15, 40]
  );
  assert.equal(plans.aliases.deck, 'single');
  assert.equal(plans.aliases.forever, 'lifetime');
});

test('checkout markup is Arabic RTL, uses shared scripts and keeps dev badge hidden', () => {
  assert.match(html, /<html lang="ar" dir="rtl"/);
  assert.match(html, /<link rel="stylesheet" href="checkout\.css">/);
  assert.match(html, /<script src="plans\.js"><\/script>\s*<script src="checkout\.js"><\/script>/);
  assert.match(html, /<main id="checkout"[^>]*aria-live="polite"/);
  assert.match(html, /class="dev-badge" id="footer-dev"[^>]*hidden/);
});

test('pricing and checkout use the same plan config and /checkout route is served', () => {
  assert.match(landing, /<script src="plans\.js"><\/script>/);
  assert.match(landing, /<script src="pricing\.js"><\/script>/);
  assert.match(landing, /<link rel="stylesheet" href="pricing\.css">/);
  assert.match(pricing, /data-plan-price=/);
  assert.match(pricing, /data-plan-currency/);
  assert.match(landing, /checkout\.html\?plan=month/);
  assert.match(landing, /checkout\.html\?plan=lifetime/);
  assert.match(landing, /checkout\.html\?plan=single&subject=bio/);
  assert.match(appHtml, /<script src="plans\.js"><\/script>\s*<script src="app\.js"><\/script>/);
  assert.match(app, /window\.HIFZ_PLANS/);
  assert.match(app, /checkout\.html\?plan=/);
  assert.match(server, /'\/checkout\.html'/);
  assert.match(server, /'\/checkout\.css'/);
  assert.match(server, /'\/checkout\.js'/);
  assert.match(server, /'\/plans\.js'/);
  assert.match(server, /pathname === '\/checkout'[\s\S]*?'\/checkout\.html'/);
});

test('every fake checkout part carries a PLACEHOLDER marker', () => {
  assert.match(checkout, /\/\/ PLACEHOLDER: fake coupon validation/);
  assert.match(checkout, /\/\/ PLACEHOLDER: simulated processor/);
  assert.match(checkout, /\/\/ PLACEHOLDER: no receipt email is sent/);
  assert.match(checkout, /\/\/ PLACEHOLDER: legal pages do not exist/);
});

test('coupon TEST10 takes ten percent off and every other code errors', () => {
  assert.match(checkout, /code\.toUpperCase\(\) === 'TEST10'/);
  assert.match(checkout, /state\.coupon = \{ status: 'success'/);
  assert.match(checkout, /state\.coupon = \{ status: 'error', message: STRINGS\.coupon\.empty \}/);
  assert.match(checkout, /state\.coupon = \{ status: 'error', message: STRINGS\.coupon\.invalid \}/);
  assert.match(checkout, /return state\.coupon\.status === 'success' \? Math\.round\(subtotalCents\(\) \* 0\.10\) : 0;/);
});

test('missing or unknown plans redirect to pricing and legacy plan ids still resolve', () => {
  assert.match(checkout, /CONFIG\.aliases && CONFIG\.aliases\[rawPlan\]/);
  assert.match(checkout, /if \(!planId \|\| !CONFIG\.plans\[planId\]\) \{[\s\S]*?location\.replace\('index\.html#plans'\)/);
  assert.match(checkout, /var fail = \/\^fail@\/i/);
});

test('pay stays disabled until every required field and terms are valid', () => {
  assert.match(checkout, /id="pay-btn" type="submit" disabled/);
  assert.match(checkout, /var invalid = Object\.keys\(state\.errors\)\.length > 0;/);
  assert.match(checkout, /button\.disabled = invalid;/);
  assert.match(checkout, /errors\.email = STRINGS\.account\.required/);
  assert.match(checkout, /errors\.email = STRINGS\.account\.invalid/);
  assert.match(checkout, /errors\.cardNumber = STRINGS\.fields\.cardNumber\.invalid/);
  assert.match(checkout, /errors\.terms = STRINGS\.terms\.required/);
});

test('dev badges only render on local, file or ?dev previews', () => {
  assert.match(checkout, /if \(!IS_DEV\) return '';/);
  assert.match(checkout, /location\.hostname === 'localhost'/);
  assert.match(checkout, /location\.hostname === '127\.0\.0\.1'/);
  assert.match(checkout, /location\.protocol === 'file:'/);
  assert.match(checkout, /has\('dev'\)/);
});

test('checkout styles reuse theme tokens and respect focus and reduced motion', () => {
  assert.match(css, /:focus-visible/);
  assert.match(css, /\.method-card:has\(input:focus-visible\)/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)/);
  assert.match(css, /\.co-summary\s*\{[\s\S]*?position: sticky/);
  assert.match(css, /@media \(max-width: 960px\)[\s\S]*?\.co-summary[\s\S]*?order: -1/);
  assert.doesNotMatch(css, /#[0-9a-fA-F]{3,8}\b/);
});
