/* Hifz plan data shared by the pricing page and the checkout prototype. */
(function (root) {
  'use strict';

  // Libyan dinar (ISO 4217 code LYD). Checkout displays this same value.
  var CURRENCY = 'LYD';

  // Prices are whole currency units. Checkout converts them to cents.
  var PLANS = {
    single: { id: 'single', price: 5, billing: 'once' },
    month: { id: 'month', price: 15, billing: 'month' },
    sixmonths: { id: 'sixmonths', price: 30, billing: 'once' }
  };

  root.HIFZ_PLANS = {
    currency: CURRENCY,
    order: ['single', 'month', 'sixmonths'],
    plans: PLANS,
    // Older pricing buttons used these ids. Checkout accepts both.
    aliases: { deck: 'single' }
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = root.HIFZ_PLANS;
  }
})(typeof window !== 'undefined' ? window : globalThis);
