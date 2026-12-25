/* Hifz pricing section, shared by index.html and the in-app plans view in app.js. */
(function (root) {
  'use strict';

  // Arabic copy used when the caller has no translator (the landing page).
  // The app passes its own t() so this section follows the app language.
  var AR = {
    'Study smart, succeed with confidence': 'ذاكر بذكاء، وانجح بثقة',
    'All chapters and past exams in one place. Pick the plan that suits you.': 'كل الفصول والامتحانات السابقة في مكان واحد. اختر الخطة التي تناسبك.',
    '1 Month Pack': 'باقة شهر واحد',
    'Perfect for exam season': 'مثالية لفترة الامتحانات',
    'Less than the price of a daily snack': 'أقل من ثمن وجبة في اليوم',
    'Start now': 'ابدأ الآن',
    'All decks and chapters': 'كل الحزم والفصول',
    'Past years exams': 'امتحانات السنوات السابقة',
    'Access ends after 30 days': 'ينتهي الوصول بعد 30 يوماً',
    'Forever': 'للأبد',
    'Pay once and study throughout your studies': 'ادفع مرة واحدة، وذاكر طوال دراستك',
    'Less than 3 months of the monthly plan': 'أقل من 3 أشهر من الباقة الشهرية',
    'Get lifetime access': 'احصل على الوصول',
    'Best savings': 'الأكثر توفيراً',
    'All current decks': 'كل الحزم الحالية',
    'All chapters and past exams': 'كل الفصول والامتحانات السابقة',
    'No subscriptions or extra fees': 'بدون اشتراكات أو رسوم إضافية',
    'Choose a Deck': 'اختر حزمة',
    'Pay only for the subject you need': 'ادفع فقط مقابل المادة التي تحتاجها',
    '30 days': '30 يوماً',
    'one payment': 'دفعة واحدة',
    'per subject': 'لكل مادة',
    'Add 5 only to unlock every deck for a month': 'أضف 5 فقط وافتح كل الحزم لمدة شهر',
    'Pick a deck': 'اختر المادة',
    'No decks available': 'لا توجد حزم متاحة',
    'Unlock this deck': 'افتح هذه الحزمة',
    'One deck you choose': 'حزمة واحدة تختارها',
    'Every chapter and past exam in it': 'كل فصل وامتحان سابق فيها',
    'One payment, yours forever': 'دفعة واحدة، لك للأبد',
    'Secure payment · WhatsApp support · Not sure which plan fits? Ask us': 'دفع آمن · دعم عبر واتساب · لست متأكداً أي خطة تناسبك؟ اسألنا'
  };

  function defaultT(text) { return AR[text] || text; }

  function esc(value) {
    return String(value).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function displayNumber(value) {
    if (root.HifzDigits) return root.HifzDigits.toWesternDigits(value);
    return String(value == null ? '' : value);
  }

  var CHECK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>';

  function icon(body) {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + body + '</svg>';
  }

  var ICONS = {
    month: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
    lifetime: '<path d="M6 16c5 0 7-8 12-8a4 4 0 0 1 0 8c-5 0-7-8-12-8a4 4 0 1 0 0 8"/>',
    single: '<path d="M21 8 12 3 3 8v8l9 5 9-5z"/><path d="M3 8l9 5 9-5M12 13v8"/>'
  };

  var CARDS = [
    {
      id: 'month',
      title: '1 Month Pack',
      desc: 'Perfect for exam season',
      unit: '30 days',
      note: 'Less than the price of a daily snack',
      button: 'Start now',
      features: ['All decks and chapters', 'Past years exams', 'Access ends after 30 days']
    },
    {
      id: 'lifetime',
      title: 'Forever',
      desc: 'Pay once and study throughout your studies',
      unit: 'one payment',
      note: 'Less than 3 months of the monthly plan',
      button: 'Get lifetime access',
      badge: 'Best savings',
      featured: true,
      features: ['All current decks', 'All chapters and past exams', 'No subscriptions or extra fees']
    },
    {
      id: 'single',
      title: 'Choose a Deck',
      desc: 'Pay only for the subject you need',
      unit: 'per subject',
      note: 'Add 5 only to unlock every deck for a month',
      button: 'Unlock this deck',
      features: ['One deck you choose', 'Every chapter and past exam in it', 'One payment, yours forever']
    }
  ];

  /**
   * Render the pricing section.
   * options.t            translator (defaults to the Arabic copy above)
   * options.formatNumber price numeral formatter (defaults to Western digits)
   * options.cta          (planId, label, variant) => button/anchor HTML
   * options.select       { id, label, options: [{ value, label }], disabled }
   * options.note         trusted HTML under the grid
   */
  function render(options) {
    options = options || {};
    var t = options.t || defaultT;
    var formatNumber = options.formatNumber || displayNumber;
    var config = root.HIFZ_PLANS || { currency: '', plans: {} };
    var plans = config.plans || {};
    var cta = options.cta || function () { return ''; };
    var select = options.select || null;

    function price(id, unit) {
      var plan = plans[id];
      var amount = plan ? formatNumber(plan.price) : '';
      return '<div class="plan-price"><b data-plan-price="' + esc(id) + '">' + esc(amount) + '</b><small><span data-plan-currency>' +
        esc(config.currency || '') + '</span> · ' + t(unit) + '</small></div>';
    }

    function selectField() {
      if (!select) return '';
      var items = (select.options || []).map(function (option) {
        return '<option value="' + esc(option.value) + '">' + esc(option.label) + '</option>';
      }).join('');
      return '<select id="' + esc(select.id) + '" class="plan-select" aria-label="' + esc(t(select.label)) + '"' +
        (select.disabled ? ' disabled' : '') + '>' + items + '</select>';
    }

    function features(items) {
      return '<ul class="plan-features">' + items.map(function (item) {
        return '<li>' + CHECK + '<span>' + t(item) + '</span></li>';
      }).join('') + '</ul>';
    }

    function card(plan) {
      return '<article class="plan-card' + (plan.featured ? ' plan-featured' : '') + '">' +
        (plan.badge ? '<span class="plan-badge">' + t(plan.badge) + '</span>' : '') +
        '<span class="plan-icon" aria-hidden="true">' + icon(ICONS[plan.id]) + '</span>' +
        '<h3>' + t(plan.title) + '</h3>' +
        '<p class="plan-desc">' + t(plan.desc) + '</p>' +
        price(plan.id, plan.unit) +
        '<p class="plan-note">' + t(plan.note) + '</p>' +
        (plan.id === 'single' ? selectField() : '') +
        cta(plan.id, t(plan.button), plan.featured ? 'solid' : 'outline') +
        features(plan.features) +
        '</article>';
    }

    return '<div class="plans-head">' +
        '<h2 id="plans-title">' + t('Study smart, succeed with confidence') + '</h2>' +
        '<p>' + t('All chapters and past exams in one place. Pick the plan that suits you.') + '</p>' +
      '</div>' +
      '<div class="plan-grid">' + CARDS.map(card).join('') + '</div>' +
      (options.note ? '<p class="plans-note">' + options.note + '</p>' : '');
  }

  var api = { render: render, displayNumber: displayNumber };
  root.HIFZ_PRICING = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
