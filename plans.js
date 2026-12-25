/* Hifz plan data shared by the pricing page and the checkout prototype. */
(function (root) {
  'use strict';

  // Libyan dinar (ISO 4217 code LYD). Checkout displays this same value.
  var CURRENCY = 'LYD';

  // Prices are whole currency units. Checkout converts them to cents.
  var PLANS = {
    single: { id: 'single', price: 10, billing: 'once' },
    month: { id: 'month', price: 15, billing: 'month' },
    lifetime: { id: 'lifetime', price: 40, billing: 'once' }
  };

  root.HIFZ_PLANS = {
    currency: CURRENCY,
    order: ['single', 'month', 'lifetime'],
    plans: PLANS,
    // Older pricing buttons used these ids. Checkout accepts both.
    aliases: { deck: 'single', forever: 'lifetime' }
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = root.HIFZ_PLANS;
  }
})(typeof window !== 'undefined' ? window : globalThis);
