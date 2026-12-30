/* Hifz checkout prototype.
 *
 * This page is intentionally not connected to a payment processor. It stores
 * no card data and logs none. Every fake piece is marked with PLACEHOLDER and
 * a small dev-only badge in the UI.
 */
(function () {
  'use strict';

  var CONFIG = window.HIFZ_PLANS;
  if (!CONFIG || !CONFIG.plans) return;

  /* ------------------------------------------------------------------ copy */

  // All visible copy lives here. Edit this object to change the page text.
  var STRINGS = {
    pageTitle: 'إتمام الدفع · حفظ',
    brandHome: 'حفظ — الصفحة الرئيسية',
    backToPlans: 'العودة للخطط',
    switchTheme: 'تبديل المظهر',
    eyebrow: 'حفظ · الدفع',
    heading: 'إتمام الدفع',
    intro: 'خطوة واحدة تفصلك عن فتح كل الحزم والفصول.',
    pageNote: 'هذه صفحة نموذجية: لا تُعالج أي مدفوعات ولا تُحفظ أي بيانات بطاقة.',
    formAria: 'نموذج الدفع',
    account: {
      title: 'البريد الإلكتروني',
      hint: 'سنرسل الإيصال إلى هذا البريد.',
      label: 'البريد الإلكتروني',
      placeholder: 'name@example.com',
      required: 'أدخل بريدك الإلكتروني.',
      invalid: 'أدخل بريداً إلكترونياً صحيحاً.'
    },
    method: {
      title: 'طريقة الدفع',
      hint: 'اختر طريقة واحدة. كل الخيارات تجريبية وغير موصولة بمزوّد دفع.',
      required: 'اختر طريقة دفع.',
      options: {
        card: { label: 'بطاقة', desc: 'فيزا أو ماستركارد' },
        bank: { label: 'حوالة مصرفية محلية', desc: 'حوّل من مصرفك ثم أدخل المرجع' },
        wallet: { label: 'محفظة إلكترونية', desc: 'ادفع من محفظتك على الهاتف' }
      }
    },
    details: {
      title: 'بيانات الدفع',
      hint: 'بيانات تجريبية فقط. لا تُرسل ولا تُحفظ.',
      chooseMethod: 'اختر طريقة الدفع أولاً لعرض الحقول.'
    },
    fields: {
      cardName: { label: 'الاسم على البطاقة', placeholder: 'الاسم كما يظهر على البطاقة', required: 'أدخل الاسم على البطاقة.' },
      cardNumber: { label: 'رقم البطاقة', placeholder: '0000 0000 0000 0000', required: 'أدخل رقم البطاقة.', invalid: 'أدخل 16 رقماً.' },
      expiry: { label: 'تاريخ الانتهاء', placeholder: 'MM / YY', required: 'أدخل تاريخ الانتهاء.', invalid: 'استخدم الشكل MM / YY.' },
      cvc: { label: 'رمز الأمان', placeholder: 'CVC', required: 'أدخل رمز الأمان.', invalid: 'أدخل 3 أو 4 أرقام.' },
      bankName: { label: 'اسم صاحب الحساب', placeholder: 'الاسم الكامل', required: 'أدخل اسم صاحب الحساب.' },
      bankRef: { label: 'مرجع الحوالة', placeholder: 'مثال: HIFZ-000000', required: 'أدخل مرجع الحوالة.' },
      walletPhone: { label: 'رقم المحفظة', placeholder: '09X XXX XXXX', required: 'أدخل رقم المحفظة.', invalid: 'أدخل رقماً صحيحاً.' }
    },
    coupon: {
      label: 'رمز الخصم',
      placeholder: 'أدخل الرمز',
      apply: 'تطبيق',
      empty: 'أدخل رمزاً أولاً.',
      invalid: 'هذا الرمز غير صالح.',
      success: 'تم تطبيق خصم 10%.'
    },
    terms: {
      label: 'أوافق على {terms} و{refund}.',
      terms: 'الشروط',
      refund: 'سياسة الاسترداد',
      required: 'وافق على الشروط للمتابعة.',
      legalNotice: 'هذا رابط تجريبي. أضف صفحة الشروط وسياسة الاسترداد قبل الإطلاق.'
    },
    pay: {
      now: 'ادفع الآن',
      paying: 'جارٍ المعالجة…',
      hint: 'أكمل البريد، طريقة الدفع، بياناتها، والموافقة على الشروط.',
      secure: 'لا تُخصم أي مبالغ في هذا النموذج.'
    },
    summary: {
      title: 'ملخص الطلب',
      planSwitch: 'اختر الخطة',
      subject: 'المادة',
      subtotal: 'المجموع الفرعي',
      discount: 'الخصم',
      total: 'الإجمالي',
      single: 'باقة مادة واحدة',
      singleDesc: 'مادة واحدة تختارها، مع كل فصولها وامتحاناتها السابقة.',
      month: 'باقة شهر واحد',
      monthDesc: 'كل الحزم والفصول لمدة 30 يوماً.',
      sixmonths: 'باقة 6 أشهر',
      sixmonthsDesc: 'كل الحزم والفصول لمدة 6 أشهر.',
      currency: 'LYD',
      discountApplied: 'خصم 10%'
    },
    trust: {
      secure: 'دفع آمن',
      instant: 'وصول فوري',
      refund: 'سياسة الاسترداد'
    },
    success: {
      title: 'تم الدفع بنجاح',
      body: 'تم فتح {plan} على حسابك. يمكنك البدء بالدراسة الآن.',
      receipt: 'أُرسل الإيصال إلى {email}.',
      reference: 'رقم الطلب',
      start: 'ابدأ الدراسة',
      back: 'العودة للخطط'
    },
    failure: {
      title: 'تعذّر إتمام الدفع',
      body: 'لم يُخصم أي مبلغ. حاول مرة أخرى، أو استخدم طريقة دفع مختلفة.',
      tryAgain: 'حاول مرة أخرى',
      back: 'العودة للخطط',
      reference: 'رمز المحاولة'
    },
    offline: {
      title: 'لا يمكن إتمام الدفع دون اتصال',
      body: 'اتصل بالإنترنت لإتمام الدفع. لم يُخصم أي مبلغ.',
      retry: 'حاول مرة أخرى',
      back: 'العودة للخطط'
    },
    dev: {
      prototype: 'نموذج أولي',
      currency: 'عملة تجريبية',
      payment: 'دفع تجريبي',
      coupon: 'خصم تجريبي',
      receipt: 'إيصال تجريبي',
      legal: 'روابط تجريبية',
      failHint: 'للمعاينة: بريد يبدأ بـ fail@ أو بطاقة تنتهي بـ 0000 يعرض شاشة الفشل.'
    },
    footer: 'حفظ · بطاقات مراجعة مبنية على علم الذاكرة',
    subjects: {
      bio: 'الأحياء',
      chem: 'الكيمياء',
      phy: 'الفيزياء',
      ar: 'اللغة العربية',
      en: 'اللغة الإنجليزية'
    },
    subjectOrder: ['bio', 'chem', 'phy', 'ar', 'en']
  };

  /* --------------------------------------------------------------- helpers */

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  var esc = function (value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  };
  var digits = function (value) {
    var text = window.HifzDigits ? window.HifzDigits.toWesternDigits(value) : String(value == null ? '' : value);
    return text.replace(/\D/g, '');
  };
  var reducedMotion = function () {
    try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; }
  };

  var IS_DEV = (function () {
    try {
      return location.hostname === 'localhost' ||
        location.hostname === '127.0.0.1' ||
        location.protocol === 'file:' ||
        new URLSearchParams(location.search).has('dev');
    } catch (e) { return false; }
  })();

  var CURRENCY = CONFIG.currency || STRINGS.summary.currency;
  var THEME_COLORS = { gold: '#0b0d1a', light: '#f5f4ef', midnight: '#05060f' };
  var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  var PLAN_META = {
    single: { name: STRINGS.summary.single, desc: STRINGS.summary.singleDesc },
    month: { name: STRINGS.summary.month, desc: STRINGS.summary.monthDesc },
    sixmonths: { name: STRINGS.summary.sixmonths, desc: STRINGS.summary.sixmonthsDesc }
  };

  var ICONS = {
    card: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2.5" y="5" width="19" height="14" rx="2"/><path d="M2.5 10h19M6 15h4"/></svg>',
    bank: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 9 12 4l9 5"/><path d="M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 20h18"/></svg>',
    wallet: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 6.5A2.5 2.5 0 0 1 6.5 4H19a1 1 0 0 1 1 1v3"/><rect x="3" y="8" width="18" height="12" rx="2"/><path d="M16 14h2"/></svg>',
    lock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="10" width="14" height="10" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>',
    bolt: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M13 2 4 14h7l-1 8 9-12h-7z"/></svg>',
    refund: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>',
    alert: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3 2.8 20h18.4z"/><path d="M12 9v5M12 17h.01"/></svg>'
  };

  /* ----------------------------------------------------------------- state */

  var state = {
    planId: null,
    subject: '',
    method: '',
    values: {
      email: '',
      cardName: '',
      cardNumber: '',
      expiry: '',
      cvc: '',
      bankName: '',
      bankRef: '',
      walletPhone: '',
      coupon: ''
    },
    coupon: { status: 'idle', message: '' },
    terms: false,
    touched: {},
    errors: {},
    legalNotice: '',
    status: 'form',
    reference: '',
    online: false
  };

  var FIELD_IDS = ['email', 'cardName', 'cardNumber', 'expiry', 'cvc', 'bankName', 'bankRef', 'walletPhone'];

  /* ----------------------------------------------------------------- money */

  function currentPlan() {
    return CONFIG.plans[state.planId] || { price: 0 };
  }

  function subtotalCents() {
    return Math.round(Number(currentPlan().price || 0) * 100);
  }

  function discountCents() {
    return state.coupon.status === 'success' ? Math.round(subtotalCents() * 0.10) : 0;
  }

  function amountText(cents) {
    return (cents / 100).toFixed(2);
  }

  function shortPrice(value) {
    return String(Number(value) || 0);
  }

  /* ------------------------------------------------------------------ view */

  function devBadge(key) {
    if (!IS_DEV) return '';
    var text = STRINGS.dev[key] || STRINGS.dev.prototype;
    return '<span class="dev-badge" role="note" title="' + esc(text) + '">' + esc(text) + '</span>';
  }

  function stepHead(number, title, id) {
    return '<div class="co-step-head"><span class="co-step-num" dir="ltr">' + esc(number) + '</span><h2 id="' + id + '">' + esc(title) + '</h2></div>';
  }

  function field(id, options) {
    var value = state.values[id] || '';
    var attrs = [
      'class="co-input"',
      'id="' + id + '"',
      'name="' + id + '"',
      'type="' + (options.type || 'text') + '"',
      options.dir ? 'dir="' + options.dir + '"' : '',
      options.autocomplete ? 'autocomplete="' + options.autocomplete + '"' : '',
      options.inputmode ? 'inputmode="' + options.inputmode + '"' : '',
      options.maxlength ? 'maxlength="' + options.maxlength + '"' : '',
      'placeholder="' + esc(options.placeholder || '') + '"',
      'value="' + esc(value) + '"',
      'aria-describedby="' + id + '-error"'
    ].filter(Boolean).join(' ');
    return '<div class="co-field' + (options.span ? ' co-span-2' : '') + '">' +
      '<label class="co-label" for="' + id + '">' + esc(options.label) + '</label>' +
      '<input ' + attrs + '>' +
      '<p class="co-error" id="' + id + '-error" role="alert" hidden></p>' +
      '</div>';
  }

  function methodOption(id, icon) {
    var option = STRINGS.method.options[id];
    var on = state.method === id;
    return '<label class="method-card' + (on ? ' is-on' : '') + '" data-method-card="' + id + '">' +
      '<input class="sr-only" type="radio" name="method" value="' + id + '"' + (on ? ' checked' : '') + '>' +
      '<span class="method-icon" aria-hidden="true">' + icon + '</span>' +
      '<span class="method-copy"><b>' + esc(option.label) + '</b><small>' + esc(option.desc) + '</small></span>' +
      '<span class="method-check" aria-hidden="true">' + ICONS.check + '</span>' +
      '</label>';
  }

  function termsText() {
    // PLACEHOLDER: legal pages do not exist yet; each link opens a prototype notice.
    return STRINGS.terms.label
      .replace('{terms}', '<a href="#" data-legal="terms">' + esc(STRINGS.terms.terms) + '</a>')
      .replace('{refund}', '<a href="#" data-legal="refund">' + esc(STRINGS.terms.refund) + '</a>');
  }

  function pageHead() {
    return '<header class="co-head">' +
      '<p class="co-eyebrow">' + esc(STRINGS.eyebrow) + ' ' + devBadge('prototype') + '</p>' +
      '<h1>' + esc(STRINGS.heading) + '</h1>' +
      '<p>' + esc(STRINGS.intro) + '</p>' +
      '<p class="co-page-note">' + esc(STRINGS.pageNote) + '</p>' +
      '</header>';
  }

  function formView() {
    return '<form id="checkout-form" class="co-form" novalidate aria-label="' + esc(STRINGS.formAria) + '">' +
      '<section class="co-step" aria-labelledby="step-account">' +
        stepHead('01', STRINGS.account.title, 'step-account') +
        '<p class="co-step-hint">' + esc(STRINGS.account.hint) + ' ' + devBadge('receipt') + '</p>' +
        field('email', {
          label: STRINGS.account.label,
          placeholder: STRINGS.account.placeholder,
          type: 'email',
          dir: 'ltr',
          autocomplete: 'email',
          inputmode: 'email'
        }) +
      '</section>' +

      '<section class="co-step" aria-labelledby="step-method">' +
        stepHead('02', STRINGS.method.title, 'step-method') +
        '<p class="co-step-hint">' + esc(STRINGS.method.hint) + ' ' + devBadge('payment') + '</p>' +
        '<div class="method-grid" role="radiogroup" aria-label="' + esc(STRINGS.method.title) + '" aria-describedby="method-error">' +
          methodOption('card', ICONS.card) +
          methodOption('bank', ICONS.bank) +
          methodOption('wallet', ICONS.wallet) +
        '</div>' +
        '<p class="co-error" id="method-error" role="alert" hidden></p>' +
      '</section>' +

      '<section class="co-step" aria-labelledby="step-details">' +
        stepHead('03', STRINGS.details.title, 'step-details') +
        '<p class="co-step-hint">' + esc(state.method ? STRINGS.details.hint : STRINGS.details.chooseMethod) + '</p>' +
        '<div class="co-fields" data-fields="card"' + (state.method === 'card' ? '' : ' hidden') + '>' +
          field('cardName', { label: STRINGS.fields.cardName.label, placeholder: STRINGS.fields.cardName.placeholder, autocomplete: 'cc-name', span: true }) +
          field('cardNumber', { label: STRINGS.fields.cardNumber.label, placeholder: STRINGS.fields.cardNumber.placeholder, dir: 'ltr', autocomplete: 'cc-number', inputmode: 'numeric', maxlength: '19', span: true }) +
          field('expiry', { label: STRINGS.fields.expiry.label, placeholder: STRINGS.fields.expiry.placeholder, dir: 'ltr', autocomplete: 'cc-exp', inputmode: 'numeric', maxlength: '7' }) +
          field('cvc', { label: STRINGS.fields.cvc.label, placeholder: STRINGS.fields.cvc.placeholder, dir: 'ltr', autocomplete: 'cc-csc', inputmode: 'numeric', maxlength: '4' }) +
        '</div>' +
        '<div class="co-fields" data-fields="bank"' + (state.method === 'bank' ? '' : ' hidden') + '>' +
          field('bankName', { label: STRINGS.fields.bankName.label, placeholder: STRINGS.fields.bankName.placeholder, autocomplete: 'name', span: true }) +
          field('bankRef', { label: STRINGS.fields.bankRef.label, placeholder: STRINGS.fields.bankRef.placeholder, dir: 'ltr', autocomplete: 'off', span: true }) +
        '</div>' +
        '<div class="co-fields" data-fields="wallet"' + (state.method === 'wallet' ? '' : ' hidden') + '>' +
          field('walletPhone', { label: STRINGS.fields.walletPhone.label, placeholder: STRINGS.fields.walletPhone.placeholder, type: 'tel', dir: 'ltr', autocomplete: 'tel', inputmode: 'tel', maxlength: '18', span: true }) +
        '</div>' +
      '</section>' +

      '<section class="co-step co-step-coupon" aria-labelledby="coupon-title">' +
        '<div class="co-step-head"><span class="co-step-num" dir="ltr" aria-hidden="true">%</span><h2 id="coupon-title">' + esc(STRINGS.coupon.label) + '</h2></div>' +
        '<p class="co-step-hint">' + devBadge('coupon') + '</p>' +
        '<div class="co-coupon-row" id="coupon-row">' +
          '<input class="co-input" id="coupon" name="coupon" type="text" dir="ltr" autocomplete="off" placeholder="' + esc(STRINGS.coupon.placeholder) + '" value="' + esc(state.values.coupon) + '" aria-describedby="coupon-msg">' +
          '<button class="btn co-coupon-btn" type="button" id="apply-coupon">' + esc(STRINGS.coupon.apply) + '</button>' +
        '</div>' +
        '<p class="co-coupon-msg" id="coupon-msg" role="status"></p>' +
      '</section>' +

      '<section class="co-step co-step-pay">' +
        '<label class="co-check" for="terms">' +
          '<input type="checkbox" id="terms"' + (state.terms ? ' checked' : '') + ' aria-describedby="terms-error">' +
          '<span>' + termsText() + '</span>' +
        '</label>' +
        (IS_DEV ? '<p class="co-legal-dev">' + devBadge('legal') + '</p>' : '') +
        '<p class="co-error" id="terms-error" role="alert" hidden></p>' +
        '<p class="co-legal-note" id="legal-note" role="status" hidden></p>' +
        '<button class="btn btn-primary co-pay-btn" id="pay-btn" type="submit" disabled>' +
          '<span>' + esc(STRINGS.pay.now) + '</span>' +
        '</button>' +
        '<p class="co-pay-hint" id="pay-hint">' + esc(STRINGS.pay.hint) + '</p>' +
        '<p class="co-pay-secure">' + ICONS.lock + '<span>' + esc(STRINGS.pay.secure) + '</span></p>' +
      '</section>' +
      '</form>';
  }

  function planOption(id) {
    var plan = CONFIG.plans[id];
    var meta = PLAN_META[id];
    if (!plan || !meta) return '';
    var on = id === state.planId;
    return '<button class="plan-option' + (on ? ' is-on' : '') + '" type="button" data-plan="' + id + '" aria-pressed="' + on + '">' +
      '<span class="plan-option-name">' + esc(meta.name) + '</span>' +
      '<span class="plan-option-price" dir="ltr">' + shortPrice(plan.price) + ' <small>' + esc(CURRENCY) + '</small></span>' +
      '</button>';
  }

  function subjectField() {
    var options = STRINGS.subjectOrder.map(function (key) {
      return '<option value="' + key + '"' + (state.subject === key ? ' selected' : '') + '>' + esc(STRINGS.subjects[key]) + '</option>';
    }).join('');
    return '<label class="co-subject" for="subject">' +
      '<span class="co-label">' + esc(STRINGS.summary.subject) + '</span>' +
      '<select class="co-select" id="subject" name="subject">' + options + '</select>' +
      '</label>';
  }

  function summaryInner() {
    var plan = currentPlan();
    var meta = PLAN_META[state.planId];
    var subtotal = subtotalCents();
    var discount = discountCents();
    var total = subtotal - discount;
    var applied = state.coupon.status === 'success';
    return '<div class="co-summary-head">' +
        '<h2 id="summary-title">' + esc(STRINGS.summary.title) + '</h2>' +
        devBadge('currency') +
      '</div>' +
      '<div class="plan-switch" role="group" aria-label="' + esc(STRINGS.summary.planSwitch) + '">' +
        CONFIG.order.map(planOption).join('') +
      '</div>' +
      '<div class="co-plan">' +
        '<div class="co-plan-top">' +
          '<h3>' + esc(meta.name) + '</h3>' +
          '<span class="co-plan-price" dir="ltr">' + shortPrice(plan.price) + ' <small>' + esc(CURRENCY) + '</small></span>' +
        '</div>' +
        '<p class="co-plan-desc">' + esc(meta.desc) + '</p>' +
        (state.planId === 'single' ? subjectField() : '') +
      '</div>' +
      '<dl class="co-totals">' +
        '<div class="co-total-row"><dt>' + esc(STRINGS.summary.subtotal) + '</dt><dd dir="ltr">' + amountText(subtotal) + ' <span class="co-cur">' + esc(CURRENCY) + '</span></dd></div>' +
        '<div class="co-total-row co-discount"><dt>' + esc(STRINGS.summary.discount) + (applied ? ' <span class="co-discount-tag">' + esc(STRINGS.summary.discountApplied) + '</span>' : '') + '</dt><dd dir="ltr">' + (discount ? '- ' + amountText(discount) : amountText(0)) + ' <span class="co-cur">' + esc(CURRENCY) + '</span></dd></div>' +
        '<div class="co-total-row co-grand"><dt>' + esc(STRINGS.summary.total) + '</dt><dd><span id="total-amount" dir="ltr">' + amountText(total) + '</span> <span class="co-cur">' + esc(CURRENCY) + '</span></dd></div>' +
      '</dl>' +
      '<ul class="co-trust">' +
        '<li>' + ICONS.lock + '<span>' + esc(STRINGS.trust.secure) + '</span></li>' +
        '<li>' + ICONS.bolt + '<span>' + esc(STRINGS.trust.instant) + '</span></li>' +
        '<li>' + ICONS.refund + '<span>' + esc(STRINGS.trust.refund) + '</span></li>' +
      '</ul>';
  }

  function summaryView() {
    return '<aside class="co-summary" id="co-summary">' + summaryInner() + '</aside>';
  }

  function offlineView() {
    var copy = STRINGS.offline;
    return '<section class="co-result co-result--offline" aria-labelledby="result-title">' +
      '<div class="co-result-icon" aria-hidden="true">' + ICONS.alert + '</div>' +
      '<h1 id="result-title" tabindex="-1">' + esc(copy.title) + '</h1>' +
      '<p class="co-result-body">' + esc(copy.body) + '</p>' +
      '<div class="co-result-actions">' +
        '<button class="btn btn-primary co-result-primary" type="button" id="retry">' + esc(copy.retry) + '</button>' +
        '<a class="btn btn-ghost" href="index.html#plans">' + esc(copy.back) + '</a>' +
      '</div>' +
      '</section>';
  }

  function resultView(kind) {
    var copy = kind === 'success' ? STRINGS.success : STRINGS.failure;
    var planName = PLAN_META[state.planId] ? PLAN_META[state.planId].name : '';
    var body = kind === 'success' ? copy.body.replace('{plan}', planName) : copy.body;
    // PLACEHOLDER: no receipt email is sent; this line only previews the copy.
    var receipt = kind === 'success'
      ? '<p class="co-result-receipt">' + esc(copy.receipt.replace('{email}', state.values.email)) + ' ' + devBadge('receipt') + '</p>'
      : '';
    var actions = kind === 'success'
      ? '<a class="btn btn-primary co-result-primary" href="app.html?enter=1">' + esc(copy.start) + '</a>'
      : '<button class="btn btn-primary co-result-primary" type="button" id="retry">' + esc(copy.tryAgain) + '</button>';
    return '<section class="co-result co-result--' + kind + '" aria-labelledby="result-title">' +
      '<div class="co-result-icon" aria-hidden="true">' + (kind === 'success' ? ICONS.check : ICONS.alert) + '</div>' +
      '<h1 id="result-title" tabindex="-1">' + esc(copy.title) + '</h1>' +
      '<p class="co-result-body">' + esc(body) + '</p>' +
      receipt +
      '<p class="co-result-ref"><span>' + esc(copy.reference) + '</span><b dir="ltr" data-digits="keep">' + esc(state.reference) + '</b></p>' +
      '<div class="co-result-actions">' + actions +
        '<a class="btn btn-ghost" href="index.html#plans">' + esc(copy.back) + '</a>' +
      '</div>' +
      (IS_DEV ? '<p class="co-result-dev">' + esc(STRINGS.dev.failHint) + '</p>' : '') +
      '</section>';
  }

  /* -------------------------------------------------------------- validation */

  function expiryOk(value) {
    var text = window.HifzDigits ? window.HifzDigits.toWesternDigits(value) : String(value == null ? '' : value);
    var match = /^(\d{2})\s*\/\s*(\d{2})$/.exec(text);
    if (!match) return false;
    var month = Number(match[1]);
    if (month < 1 || month > 12) return false;
    var year = 2000 + Number(match[2]);
    var now = new Date();
    return year > now.getFullYear() || (year === now.getFullYear() && month >= now.getMonth() + 1);
  }

  function computeErrors() {
    var errors = {};
    var email = String(state.values.email || '').trim();
    if (!email) errors.email = STRINGS.account.required;
    else if (!EMAIL_RE.test(email)) errors.email = STRINGS.account.invalid;

    if (!state.method) {
      errors.method = STRINGS.method.required;
    } else if (state.method === 'card') {
      if (!String(state.values.cardName || '').trim()) errors.cardName = STRINGS.fields.cardName.required;
      var number = digits(state.values.cardNumber);
      if (!number) errors.cardNumber = STRINGS.fields.cardNumber.required;
      else if (number.length !== 16) errors.cardNumber = STRINGS.fields.cardNumber.invalid;
      var expiry = String(state.values.expiry || '').trim();
      if (!expiry) errors.expiry = STRINGS.fields.expiry.required;
      else if (!expiryOk(expiry)) errors.expiry = STRINGS.fields.expiry.invalid;
      var cvc = digits(state.values.cvc);
      if (!cvc) errors.cvc = STRINGS.fields.cvc.required;
      else if (!/^\d{3,4}$/.test(cvc)) errors.cvc = STRINGS.fields.cvc.invalid;
    } else if (state.method === 'bank') {
      if (!String(state.values.bankName || '').trim()) errors.bankName = STRINGS.fields.bankName.required;
      if (!String(state.values.bankRef || '').trim()) errors.bankRef = STRINGS.fields.bankRef.required;
    } else if (state.method === 'wallet') {
      var phone = digits(state.values.walletPhone);
      if (!phone) errors.walletPhone = STRINGS.fields.walletPhone.required;
      else if (phone.length < 8 || phone.length > 15) errors.walletPhone = STRINGS.fields.walletPhone.invalid;
    }

    if (!state.terms) errors.terms = STRINGS.terms.required;
    return errors;
  }

  function renderErrors(showAll) {
    FIELD_IDS.forEach(function (id) {
      var input = document.getElementById(id);
      var error = document.getElementById(id + '-error');
      if (!input || !error) return;
      var visible = showAll || state.touched[id];
      var message = visible ? state.errors[id] : '';
      error.textContent = message || '';
      error.hidden = !message;
      if (message) input.setAttribute('aria-invalid', 'true');
      else input.removeAttribute('aria-invalid');
    });

    var methodError = $('#method-error');
    var methodGroup = $('.method-grid');
    var showMethod = showAll || state.touched.method;
    var methodMessage = showMethod ? state.errors.method : '';
    if (methodError) {
      methodError.textContent = methodMessage || '';
      methodError.hidden = !methodMessage;
    }
    if (methodGroup) {
      if (methodMessage) methodGroup.setAttribute('aria-invalid', 'true');
      else methodGroup.removeAttribute('aria-invalid');
    }

    var terms = $('#terms');
    var termsError = $('#terms-error');
    var showTerms = showAll || state.touched.terms;
    var termsMessage = showTerms ? state.errors.terms : '';
    if (termsError) {
      termsError.textContent = termsMessage || '';
      termsError.hidden = !termsMessage;
    }
    if (terms) {
      if (termsMessage) terms.setAttribute('aria-invalid', 'true');
      else terms.removeAttribute('aria-invalid');
    }
  }

  function updatePayButton() {
    var button = $('#pay-btn');
    if (!button) return;
    var invalid = Object.keys(state.errors).length > 0;
    button.disabled = invalid;
    var hint = $('#pay-hint');
    if (hint) hint.hidden = !invalid;
  }

  function syncValidation(showAll) {
    if (!$('#checkout-form')) return;
    state.errors = computeErrors();
    renderErrors(showAll);
    updatePayButton();
  }

  function markAllTouched() {
    Object.keys(state.values).forEach(function (key) { state.touched[key] = true; });
    state.touched.method = true;
    state.touched.terms = true;
  }

  function focusFirstError() {
    var firstInput = document.querySelector('.co-input[aria-invalid="true"]');
    if (firstInput) { firstInput.focus(); return; }
    if (state.errors.method) {
      var radio = document.querySelector('input[name="method"]');
      if (radio) { radio.focus(); return; }
    }
    if (state.errors.terms) {
      var terms = $('#terms');
      if (terms) terms.focus();
    }
  }

  /* ---------------------------------------------------------------- actions */

  function updateMethodCards() {
    $$('.method-card').forEach(function (card) {
      var input = card.querySelector('input[name="method"]');
      card.classList.toggle('is-on', !!(input && input.checked));
    });
    $$('.co-fields').forEach(function (group) {
      group.hidden = group.getAttribute('data-fields') !== state.method;
    });
  }

  function syncUrl() {
    try {
      var params = new URLSearchParams(location.search);
      params.set('plan', state.planId);
      if (state.planId === 'single' && state.subject) params.set('subject', state.subject);
      else params.delete('subject');
      history.replaceState(null, '', location.pathname + '?' + params.toString());
    } catch (e) { /* file:// or blocked history */ }
  }

  function animateTotal(from, to) {
    var element = $('#total-amount');
    if (!element) return;
    if (from === to || reducedMotion()) {
      element.textContent = amountText(to);
      return;
    }
    var start = performance.now();
    var duration = 360;
    function tick(now) {
      var progress = Math.min(1, (now - start) / duration);
      var eased = 1 - Math.pow(1 - progress, 3);
      element.textContent = amountText(Math.round(from + (to - from) * eased));
      if (progress < 1) requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }

  function setPlan(id) {
    if (!CONFIG.plans[id] || id === state.planId) return;
    var before = subtotalCents() - discountCents();
    state.planId = id;
    if (id === 'single' && !state.subject) state.subject = STRINGS.subjectOrder[0];
    syncUrl();
    var aside = $('#co-summary');
    if (aside) {
      aside.innerHTML = summaryInner();
      var selected = aside.querySelector('[data-plan="' + id + '"]');
      if (selected) selected.focus();
    }
    animateTotal(before, subtotalCents() - discountCents());
    syncValidation(false);
  }

  function applyCouponUI() {
    var row = $('#coupon-row');
    var message = $('#coupon-msg');
    var input = $('#coupon');
    var isError = state.coupon.status === 'error';
    var isSuccess = state.coupon.status === 'success';
    if (row) {
      row.classList.toggle('is-error', isError);
      row.classList.toggle('is-success', isSuccess);
    }
    if (message) {
      message.textContent = state.coupon.message || '';
      message.classList.toggle('is-error', isError);
      message.classList.toggle('is-success', isSuccess);
    }
    if (input) {
      if (isError) input.setAttribute('aria-invalid', 'true');
      else input.removeAttribute('aria-invalid');
    }
  }

  function applyCoupon() {
    // PLACEHOLDER: fake coupon validation. TEST10 succeeds; every other code fails.
    var input = $('#coupon');
    var code = String(input ? input.value : state.values.coupon).trim();
    var before = subtotalCents() - discountCents();
    state.values.coupon = code;
    if (!code) state.coupon = { status: 'error', message: STRINGS.coupon.empty };
    else if (code.toUpperCase() === 'TEST10') state.coupon = { status: 'success', message: STRINGS.coupon.success };
    else state.coupon = { status: 'error', message: STRINGS.coupon.invalid };
    applyCouponUI();
    var aside = $('#co-summary');
    if (aside) aside.innerHTML = summaryInner();
    animateTotal(before, subtotalCents() - discountCents());
  }

  function updateLegalNotice() {
    var note = $('#legal-note');
    if (!note) return;
    note.textContent = state.legalNotice || '';
    note.hidden = !state.legalNotice;
  }

  function setLoading(on) {
    var form = $('#checkout-form');
    if (form) {
      $$('input, select, button', form).forEach(function (element) {
        if (element.id === 'pay-btn') return;
        element.disabled = on;
      });
    }
    var button = $('#pay-btn');
    if (!button) return;
    button.disabled = on;
    button.setAttribute('aria-busy', on ? 'true' : 'false');
    button.innerHTML = on
      ? '<span class="co-spinner" aria-hidden="true"></span><span>' + esc(STRINGS.pay.paying) + '</span>'
      : '<span>' + esc(STRINGS.pay.now) + '</span>';
  }

  function pay() {
    if (!state.online || navigator.onLine === false) {
      state.status = 'offline';
      render();
      return;
    }
    markAllTouched();
    syncValidation(true);
    if (Object.keys(state.errors).length) {
      focusFirstError();
      return;
    }
    state.status = 'loading';
    setLoading(true);

    // PLACEHOLDER: simulated processor. No request is made and no card data
    // leaves the page. Deterministic preview: fail@... or a card ending 0000
    // shows the failure screen; everything else shows success.
    window.setTimeout(function () {
      var fail = /^fail@/i.test(String(state.values.email || '').trim()) ||
        /0000$/.test(digits(state.values.cardNumber));
      state.reference = 'HFZ-' + Math.random().toString(36).slice(2, 8).toUpperCase();
      state.status = fail ? 'failure' : 'success';
      render();
    }, 1400);
  }

  /* ------------------------------------------------------------------ theme */

  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', THEME_COLORS[theme] || THEME_COLORS.gold);
  }

  function saveTheme(theme) {
    try {
      var raw = localStorage.getItem('flashcards.v2');
      var data = raw ? (JSON.parse(raw) || {}) : {};
      data.prefs = Object.assign({}, data.prefs, { theme: theme });
      localStorage.setItem('flashcards.v2', JSON.stringify(data));
      localStorage.setItem('hifz-theme', theme);
    } catch (e) { /* storage can be blocked */ }
  }

  function toggleTheme() {
    var current = document.documentElement.getAttribute('data-theme') || 'gold';
    var next = current === 'light' ? 'gold' : 'light';
    applyTheme(next);
    saveTheme(next);
  }

  /* ------------------------------------------------------------------- boot */

  function localizeStatic() {
    document.title = STRINGS.pageTitle;
    $$('[data-string]').forEach(function (element) {
      element.textContent = STRINGS[element.getAttribute('data-string')] || '';
    });
    $$('[data-string-aria]').forEach(function (element) {
      element.setAttribute('aria-label', STRINGS[element.getAttribute('data-string-aria')] || '');
    });
  }

  function render() {
    var main = $('#checkout');
    if (!main) return;
    if (state.status === 'offline') {
      main.innerHTML = offlineView();
      var offlineTitle = $('#result-title');
      if (offlineTitle) offlineTitle.focus();
      return;
    }
    if (state.status === 'success' || state.status === 'failure') {
      main.innerHTML = resultView(state.status);
      var title = $('#result-title');
      if (title) title.focus();
      return;
    }
    main.innerHTML = pageHead() +
      '<div class="checkout-grid">' + formView() + summaryView() + '</div>';
    updateMethodCards();
    syncValidation(false);
    applyCouponUI();
    updateLegalNotice();
  }

  function bindEvents() {
    var main = $('#checkout');
    if (main) {
      main.addEventListener('input', function (event) {
        var id = event.target.id;
        if (id === 'coupon') {
          state.values.coupon = event.target.value;
          return;
        }
        if (!(id in state.values)) return;
        state.values[id] = event.target.value;
        syncValidation(false);
      });

      main.addEventListener('change', function (event) {
        if (event.target.name === 'method') {
          state.method = event.target.value;
          state.touched.method = true;
          updateMethodCards();
          syncValidation(false);
          return;
        }
        if (event.target.id === 'terms') {
          state.terms = event.target.checked;
          state.touched.terms = true;
          syncValidation(false);
          return;
        }
        if (event.target.id === 'subject') {
          state.subject = event.target.value;
          syncUrl();
        }
      });

      main.addEventListener('focusout', function (event) {
        var id = event.target.id;
        if (id && (id in state.values || id === 'terms')) {
          state.touched[id] = true;
          syncValidation(false);
        }
      });

      main.addEventListener('submit', function (event) {
        event.preventDefault();
        pay();
      });

      main.addEventListener('click', function (event) {
        var planButton = event.target.closest('[data-plan]');
        if (planButton) {
          setPlan(planButton.getAttribute('data-plan'));
          return;
        }
        if (event.target.closest('#apply-coupon')) {
          applyCoupon();
          return;
        }
        var legal = event.target.closest('[data-legal]');
        if (legal) {
          event.preventDefault();
          state.legalNotice = STRINGS.terms.legalNotice;
          updateLegalNotice();
          return;
        }
        if (event.target.closest('#retry')) {
          if (state.status === 'offline') { location.reload(); return; }
          state.status = 'form';
          state.reference = '';
          render();
        }
      });
    }

    var themeButton = $('#theme-btn');
    if (themeButton) themeButton.addEventListener('click', toggleTheme);
  }

  async function prefillEmail() {
    try {
      var response = await fetch('/api/me', {
        credentials: 'same-origin',
        headers: { Accept: 'application/json' }
      });
      if (!response.ok) return;
      var data = await response.json();
      var email = data && data.user && data.user.email;
      if (!email || state.values.email) return;
      state.values.email = email;
      var input = $('#email');
      if (input) input.value = email;
      syncValidation(false);
    } catch (e) { /* signed out, static hosting, or server unreachable */ }
  }

  function requireAccount(done) {
    fetch('/api/me', {
      credentials: 'same-origin',
      headers: { Accept: 'application/json' }
    }).then(function (response) {
      if (response.status === 401) {
        var next = location.pathname + location.search;
        location.replace('app.html?enter=1&signup=1&next=' + encodeURIComponent(next));
        return;
      }
      if (!response.ok) {
        state.online = false;
        state.status = 'offline';
        render();
        return;
      }
      state.online = true;
      done();
    }).catch(function () {
      state.online = false;
      state.status = 'offline';
      render();
    });
  }

  function buildSky() {
    var sky = document.getElementById('sky');
    if (!sky) return;
    var seed = 7;
    function random() {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    }
    var fragment = document.createDocumentFragment();
    for (var i = 0; i < 180; i += 1) {
      var dot = document.createElement('i');
      var size = random();
      var px = size < 0.75 ? 1 : (size < 0.93 ? 1.6 : 2.4);
      dot.style.cssText = 'left:' + (random() * 100).toFixed(2) + '%;top:' + (random() * 100).toFixed(2) +
        '%;width:' + px + 'px;height:' + px + 'px;opacity:' + (0.25 + random() * 0.55).toFixed(2);
      if (random() < 0.12) dot.className = 'g';
      if (random() < 0.08) {
        dot.className += ' t';
        dot.style.animationDelay = (random() * 6).toFixed(1) + 's';
      }
      fragment.appendChild(dot);
    }
    sky.appendChild(fragment);

    var comet = document.getElementById('comet');
    if (comet) {
      var aim = function () {
        var width = window.innerWidth;
        var height = window.innerHeight;
        var angle = Math.PI - (22 + Math.random() * 20) * Math.PI / 180;
        var distance = Math.hypot(width, height) * 0.5;
        comet.style.left = (width * (0.5 + Math.random() * 0.5)) + 'px';
        comet.style.top = (height * Math.random() * 0.3) + 'px';
        comet.style.setProperty('--ang', (angle * 180 / Math.PI) + 'deg');
        comet.style.setProperty('--dx', (Math.cos(angle) * distance) + 'px');
        comet.style.setProperty('--dy', (Math.sin(angle) * distance) + 'px');
      };
      aim();
      comet.addEventListener('animationiteration', aim);
    }
  }

  function init() {
    var params = new URLSearchParams(location.search);
    var rawPlan = params.get('plan');
    var alias = CONFIG.aliases && CONFIG.aliases[rawPlan];
    var planId = alias || rawPlan;

    // No plan selected, or an unknown plan: the checkout has nothing to sell.
    // Send the visitor back to the pricing section instead of showing an empty page.
    if (!planId || !CONFIG.plans[planId]) {
      location.replace('index.html#plans');
      return;
    }

    state.planId = planId;
    var wantedSubject = params.get('subject');
    if (planId === 'single') {
      state.subject = STRINGS.subjectOrder.indexOf(wantedSubject) !== -1
        ? wantedSubject
        : STRINGS.subjectOrder[0];
    }

    localizeStatic();
    if (IS_DEV) {
      var footerDev = $('#footer-dev');
      if (footerDev) footerDev.hidden = false;
    }
    bindEvents();
    requireAccount(function () {
      render();
      buildSky();
      prefillEmail();
    });
  }

  init();
})();
