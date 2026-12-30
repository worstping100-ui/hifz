/* Hifz interactive feedback — action-specific motion, calm sound and haptics.
 *
 * Motion thesis: a press is a small physical acknowledgement. The control moves
 * the way its action behaves — open pushes, add turns, save fills, copy snaps,
 * delete contracts — while one set of timings keeps the product coherent.
 *
 * Load after sounds.js and before app.js. No app.js edits: one delegated layer
 * covers current and future controls, and a fetch wrapper paints async state.
 */
(function () {
  'use strict';

  const CFG = Object.assign({
    volume: 0.32,
    clickPitchJitter: 0.03,
    haptics: true,
    soundStorageKey: 'hifz.feedback.sound',
    hapticsStorageKey: 'hifz.feedback.haptics',
    debug: true
  }, window.FEEDBACK_CONFIG || {});

  const Sounds = window.FeedbackSounds || {
    play: function () { return Promise.resolve(false); },
    unlock: function () { return Promise.resolve(false); },
    setMuted: function () {},
    isMuted: function () { return true; },
    contextState: 'none'
  };

  const TARGET_SELECTOR = [
    'button',
    'a[href]',
    '[role="button"]',
    '[role="link"]',
    '[role="switch"]',
    '[onclick]',
    '.btn',
    '.deck-row',
    '.choice-option',
    '.pick-row',
    '.folder-toggle',
    'summary',
    'input[type="checkbox"]',
    'input[type="radio"]',
    'label',
    '[data-action]'
  ].join(',');

  const NAV_SELECTOR = '.mobile-nav button, .desktop-nav button, .mobile-nav a, .desktop-nav a';

  // Durations live in styles.css (:root --dur-*); read them so JS timers and
  // the CSS animations stay on one clock.
  function readMs(name, fallback) {
    try {
      const raw = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
      if (raw.endsWith('ms')) return parseFloat(raw);
      if (raw.endsWith('s')) return parseFloat(raw) * 1000;
    } catch (e) { /* fall through */ }
    return fallback;
  }
  const DUR = {
    fast: readMs('--dur-1', 90),
    base: readMs('--dur-2', 160),
    slow: readMs('--dur-3', 220),
    long: readMs('--dur-4', 300),
    check: readMs('--dur-check', 700)
  };
  const RECIPE_MS = {
    tap: DUR.base,
    surface: DUR.slow,
    expand: DUR.slow,
    add: DUR.slow,
    save: DUR.long,
    copy: DUR.slow,
    share: DUR.slow,
    delete: DUR.long,
    nav: DUR.fast,
    toggle: DUR.fast,
    grade: DUR.base,
    next: DUR.base,
    edit: DUR.slow,
    clear: DUR.base,
    auth: DUR.slow,
    reveal: DUR.slow,
    lock: DUR.base,
    close: DUR.base,
    remove: DUR.base
  };

  const RECIPES = new Set(Object.keys(RECIPE_MS));

  const DANGER_ACTIONS = new Set([
    'delete-deck', 'delete-card', 'delete-folder', 'delete-exam-folder',
    'manage-bulk-delete', 'stop-sharing', 'sign-out', 'card-img-remove'
  ]);
  const COPY_ACTIONS = new Set(['copy-share', 'copy-email', 'card-img-url']);
  const GRADE_ACTIONS = new Set(['grade', 'pick', 'match-check']);

  const ACTION_RECIPES = {
    'open-deck': 'surface',
    'open-manage': 'surface',
    'manage-more': 'surface',
    'pick-path': 'surface',
    'pick-row': 'surface',
    'match-left': 'surface',
    'match-right': 'surface',
    'study-pick-section': 'surface',
    'study-exam-section': 'surface',
    'study-section': 'surface',
    'study-section-due': 'surface',
    'study-exam-section-due': 'surface',

    'toggle-folder': 'expand',
    'manage-scope': 'expand',

    'new-deck': 'add',
    'new-folder': 'add',
    'new-exam-folder': 'add',
    'add-card': 'add',
    'match-add-pair': 'add',
    'new-share': 'add',
    'card-img-pick': 'add',

    'copy-share': 'copy',
    'copy-email': 'copy',
    'card-img-url': 'copy',

    'share': 'share',
    'share-email': 'share',

    'delete-deck': 'delete',
    'delete-card': 'delete',
    'delete-folder': 'delete',
    'delete-exam-folder': 'delete',
    'manage-bulk-delete': 'delete',
    'stop-sharing': 'delete',
    'sign-out': 'delete',
    'card-img-remove': 'delete',

    'set-theme': 'toggle',
    'landing-theme': 'toggle',
    'set-lang': 'toggle',
    'tf-answer': 'toggle',
    'mcq-correct': 'toggle',
    'card-level': 'toggle',
    'card-type': 'toggle',

    'grade': 'grade',
    'pick': 'grade',
    'match-check': 'grade',

    'next': 'next',
    'retry-missed': 'next',
    'restart-deck': 'next',
    'study-all-due': 'next',
    'landing-demo': 'next',
    'pick-start': 'next',
    'pick-select-all': 'next',

    'edit-card': 'edit',
    'edit-deck': 'edit',

    'pick-clear': 'clear',
    'match-clear': 'clear',
    'manage-clear-filters': 'clear',
    'manage-clear-sel': 'clear',

    'sign-in': 'auth',
    'sign-up': 'auth',
    'account': 'auth',
    'toggle-auth-mode': 'toggle',

    'reveal': 'reveal',
    'demo-locked': 'lock',
    'home': 'nav',
    'landing': 'nav',
    'settings': 'nav',
    'mobile-today': 'nav',
    'mobile-decks': 'nav',
    'mobile-streak': 'nav',
    'cancel-exam-folder': 'close',
    'cancel-new-folder': 'close',
    'exit-study': 'nav',
    'manage-back': 'nav',
    'streak': 'nav',
    'match-remove-pair': 'remove'
  };

  const CELEBRATE_RECIPES = new Set(['save', 'copy', 'share', 'add', 'edit', 'auth']);
  const QUIET_RECIPES = new Set([
    'surface', 'expand', 'nav', 'toggle', 'grade', 'next',
    'clear', 'reveal', 'lock', 'close', 'remove', 'tap'
  ]);

  let lastTrigger = null;
  let lastTriggerAt = 0;
  let lastPointerType = 'mouse';
  let pendingArrival = null;
  let lastStudyScene = null;
  const dangerSet = new WeakSet();
  const loadCounts = new WeakMap();
  const loadMeta = new WeakMap();
  const recipeTimers = new WeakMap();
  const toggleAt = new WeakMap();

  const reducedQuery = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  const reduced = function () { return !!(reducedQuery && reducedQuery.matches); };
  const isAr = function () { return (document.documentElement.lang || 'en').toLowerCase().indexOf('ar') === 0; };

  const LABELS = {
    en: {
      sound: 'Sound',
      haptics: 'Haptics',
      soundOn: 'Sound on',
      soundOff: 'Sound off',
      hapticsOn: 'Haptics on',
      hapticsOff: 'Haptics off',
      feedback: 'Feedback',
      note: 'Sound and haptics stay on this device.',
      testSound: 'Test sound',
      testHaptics: 'Test haptics',
      unsupported: 'Not supported on this device'
    },
    ar: {
      sound: 'الصوت',
      haptics: 'الاهتزاز',
      soundOn: 'الصوت مفعل',
      soundOff: 'الصوت مكتوم',
      hapticsOn: 'الاهتزاز مفعل',
      hapticsOff: 'الاهتزاز متوقف',
      feedback: 'الاستجابة',
      note: 'تبقى إعدادات الصوت والاهتزاز على هذا الجهاز.',
      testSound: 'اختبار الصوت',
      testHaptics: 'اختبار الاهتزاز',
      unsupported: 'غير مدعوم على هذا الجهاز'
    }
  };

  function t(key) {
    return (isAr() ? LABELS.ar : LABELS.en)[key] || key;
  }

  function log() {
    if (!CFG.debug) return;
    const args = Array.prototype.slice.call(arguments);
    args.unshift('[feedback]');
    console.log.apply(console, args);
  }

  function readStored(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw == null ? fallback : raw === '1';
    } catch (e) {
      return fallback;
    }
  }

  function writeStored(key, value) {
    try { localStorage.setItem(key, value ? '1' : '0'); } catch (e) { /* private mode */ }
  }

  const legacyMuted = readStored('hifz.feedback.muted', false);
  let soundOn = readStored(CFG.soundStorageKey, !legacyMuted);
  let hapticsOn = readStored(CFG.hapticsStorageKey, CFG.haptics !== false);
  Sounds.setMuted(!soundOn);

  function setSound(next, announce) {
    const was = soundOn;
    soundOn = !!next;
    writeStored(CFG.soundStorageKey, soundOn);
    if (announce && was && !soundOn) Sounds.play('toggleOff');
    Sounds.setMuted(!soundOn);
    if (announce && soundOn) Sounds.play('toggleOn');
    log('sound', soundOn ? 'on' : 'off');
    updateControls();
  }

  function setHaptics(next) {
    hapticsOn = !!next;
    writeStored(CFG.hapticsStorageKey, hapticsOn);
    log('haptics', hapticsOn ? 'on' : 'off');
    updateControls();
  }

  function vibrate(pattern, kind) {
    if (!hapticsOn) {
      log('haptic skipped (off)', kind, pattern);
      return false;
    }
    if (!('vibrate' in navigator) || typeof navigator.vibrate !== 'function') {
      log('haptic unsupported', kind, pattern);
      return false;
    }
    try {
      const ok = navigator.vibrate(pattern);
      log('haptic', kind, pattern, ok === false ? 'blocked' : 'fired');
      return ok !== false;
    } catch (e) {
      log('haptic failed', kind, e && e.message);
      return false;
    }
  }

  /* --------------------------------------------------------------- controls */

  function svgIcon(kind) {
    if (kind === 'sound') {
      return '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<path d="M4 9v6h4l5 4V5L8 9H4Z"/>' +
        '<path class="fx-wave" d="M16 8.6a5 5 0 0 1 0 6.8"/>' +
        '<path class="fx-wave" d="M18.6 6a8.6 8.6 0 0 1 0 12"/>' +
        '<path class="fx-slash" d="M3 3l18 18"/>' +
        '</svg>';
    }
    return '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<rect x="8" y="3" width="8" height="18" rx="2"/>' +
      '<path class="fx-wave" d="M4 8v8M2 10v4M20 8v8M22 10v4"/>' +
      '<path class="fx-slash" d="M3 3l18 18"/>' +
      '</svg>';
  }

  function makeIconButton(kind) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'fx-icon-btn fx-' + kind;
    b.id = 'fx-' + kind;
    b.setAttribute('data-fx-skip', '');
    b.innerHTML = svgIcon(kind);
    b.setAttribute('aria-pressed', 'true');
    b.addEventListener('click', function (e) {
      e.preventDefault();
      e.stopPropagation();
      runRecipe(b, 'toggle');
      vibrate(6, 'toggle');
      if (kind === 'sound') {
        setSound(!soundOn, true);
      } else {
        const next = !hapticsOn;
        if (hapticsOn) vibrate(6, 'toggle');
        setHaptics(next);
        Sounds.play(next ? 'toggleOn' : 'toggleOff');
      }
    });
    return b;
  }

  function injectHeaderControls() {
    const actions = document.querySelector('header.topbar > .topbar-actions');
    if (!actions || document.getElementById('fx-sound')) return;
    const sound = makeIconButton('sound');
    const haptics = makeIconButton('haptics');
    actions.insertBefore(haptics, actions.firstChild);
    actions.insertBefore(sound, actions.firstChild);
    log('header controls injected');
  }

  function makeToggleButton(kind, label, on) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'seg-btn' + (on ? ' on' : '');
    b.setAttribute('data-fx-toggle', kind);
    b.setAttribute('data-fx-skip', '');
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
    b.textContent = label;
    b.addEventListener('click', function (e) {
      e.preventDefault();
      e.stopPropagation();
      runRecipe(b, 'toggle');
      vibrate(6, 'toggle');
      if (kind === 'sound') {
        setSound(!soundOn, true);
      } else {
        const next = !hapticsOn;
        if (hapticsOn) vibrate(6, 'toggle');
        setHaptics(next);
        Sounds.play(next ? 'toggleOn' : 'toggleOff');
      }
    });
    return b;
  }

  function makeTestButton(kind, label) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'btn btn-sm';
    b.setAttribute('data-fx-test', kind);
    b.setAttribute('data-fx-skip', '');
    b.setAttribute('data-sfx', 'none');
    b.textContent = label;
    b.addEventListener('click', function (e) {
      e.preventDefault();
      e.stopPropagation();
      if (kind === 'sound') {
        successFx(b, 'copy');
        log('test sound fired');
      } else {
        const fired = vibrate([12, 24, 12], 'test');
        if (fired) {
          runRecipe(b, 'tap');
          log('test haptics fired');
        } else {
          log('test haptics unavailable');
        }
      }
    });
    return b;
  }

  function ensureSettingsBlock() {
    const view = document.querySelector('#app .view');
    if (!view) return;
    const title = (view.querySelector('h1') || {}).textContent || '';
    if (!/Settings|الإعدادات/.test(title)) return;
    if (view.querySelector('#fx-settings')) {
      updateControls();
      return;
    }
    if (!view.querySelector('.settings-block')) return;

    const block = document.createElement('div');
    block.className = 'settings-block fx-settings';
    block.id = 'fx-settings';
    const head = document.createElement('h2');
    head.textContent = t('feedback');
    const note = document.createElement('p');
    note.className = 'field-hint';
    note.textContent = t('note');
    const row = document.createElement('div');
    row.className = 'lang-seg';
    row.setAttribute('role', 'group');
    row.setAttribute('aria-label', t('feedback'));
    const soundToggle = makeToggleButton('sound', t('sound'), soundOn);
    const hapticsToggle = makeToggleButton('haptics', t('haptics'), hapticsOn);
    row.appendChild(soundToggle);
    row.appendChild(hapticsToggle);

    const tests = document.createElement('div');
    tests.className = 'fx-test-row';
    const testSound = makeTestButton('sound', t('testSound'));
    const testHaptics = makeTestButton('haptics', t('testHaptics'));
    if (!('vibrate' in navigator) || typeof navigator.vibrate !== 'function') {
      testHaptics.disabled = true;
      testHaptics.title = t('unsupported');
      testHaptics.textContent = t('unsupported');
    }
    tests.appendChild(testSound);
    tests.appendChild(testHaptics);

    block.appendChild(head);
    block.appendChild(note);
    block.appendChild(row);
    block.appendChild(tests);
    view.appendChild(block);
    updateControls();
    log('settings block injected');
  }

  function updateControls() {
    const sound = document.getElementById('fx-sound');
    const haptics = document.getElementById('fx-haptics');
    if (sound) {
      sound.setAttribute('aria-pressed', soundOn ? 'true' : 'false');
      sound.setAttribute('aria-label', t('sound') + ': ' + (soundOn ? t('soundOn') : t('soundOff')));
      sound.title = t('sound') + ': ' + (soundOn ? t('soundOn') : t('soundOff'));
      sound.classList.toggle('is-off', !soundOn);
    }
    if (haptics) {
      haptics.setAttribute('aria-pressed', hapticsOn ? 'true' : 'false');
      haptics.setAttribute('aria-label', t('haptics') + ': ' + (hapticsOn ? t('hapticsOn') : t('hapticsOff')));
      haptics.title = t('haptics') + ': ' + (hapticsOn ? t('hapticsOn') : t('hapticsOff'));
      haptics.classList.toggle('is-off', !hapticsOn);
    }
    document.querySelectorAll('[data-fx-toggle="sound"]').forEach(function (b) {
      b.classList.toggle('on', soundOn);
      b.setAttribute('aria-pressed', soundOn ? 'true' : 'false');
      b.textContent = t('sound');
    });
    document.querySelectorAll('[data-fx-toggle="haptics"]').forEach(function (b) {
      b.classList.toggle('on', hapticsOn);
      b.setAttribute('aria-pressed', hapticsOn ? 'true' : 'false');
      b.textContent = t('haptics');
    });
  }

  /* ---------------------------------------------------------------- targets */

  function isDisabled(el) {
    if (!el) return true;
    if (el.disabled) return true;
    if (el.getAttribute && el.getAttribute('aria-disabled') === 'true') return true;
    return !!el.closest('[disabled], [aria-disabled="true"]');
  }

  function labelForInput(input) {
    if (!input || !input.matches || !input.matches('input[type="checkbox"], input[type="radio"]')) return null;
    const wrap = input.closest('label');
    if (wrap) return wrap;
    if (input.id) {
      const escaped = window.CSS && CSS.escape ? CSS.escape(input.id) : String(input.id).replace(/[\0-\x1F\x7F]|^-?\d|^-$|[^\w-]/g, function (ch, idx) {
        if (ch === '\0') return '\uFFFD';
        return '\\' + ch.charCodeAt(0).toString(16) + ' ';
      });
      return document.querySelector('label[for="' + escaped + '"]');
    }
    return null;
  }

  function inputForLabel(el) {
    if (!el || !el.matches) return null;
    if (el.matches('input[type="checkbox"], input[type="radio"]')) return el;
    if (el.matches('label')) {
      const own = el.querySelector('input[type="checkbox"], input[type="radio"]');
      if (own) return own;
      const id = el.getAttribute('for');
      const linked = id ? document.getElementById(id) : null;
      if (linked && linked.matches('input[type="checkbox"], input[type="radio"]')) return linked;
    }
    return null;
  }

  function resolveTarget(raw) {
    if (!raw || !raw.closest) return null;
    const src = raw.closest(TARGET_SELECTOR);
    if (!src) return null;
    if (src.closest('[data-fx-skip]')) return null;
    const label = labelForInput(src);
    return { src: src, el: label || src };
  }

  function attr(src, el, name) {
    return (src && src.getAttribute(name)) || (el && el.getAttribute(name)) || '';
  }

  function hasDangerClass(el) {
    return !!(el && el.classList && el.classList.contains('btn-danger'));
  }

  function recipeFor(src, el) {
    if (!src) return 'none';
    const explicit = (attr(src, el, 'data-fx') || '').toLowerCase();
    if (explicit === 'none') return 'none';
    if (explicit === 'danger' || explicit === 'error') return 'delete';
    if (explicit === 'success') return 'copy';
    if (RECIPES.has(explicit)) return explicit;

    // A real checkbox or radio is always a toggle, whatever action it carries.
    if (inputForLabel(src) || inputForLabel(el)) return 'toggle';

    const action = attr(src, el, 'data-action');
    if (action && ACTION_RECIPES[action]) return ACTION_RECIPES[action];
    if (action.indexOf('study-') === 0) return 'surface';
    if (action.indexOf('close-') === 0) return 'close';
    if (hasDangerClass(el) || hasDangerClass(src) || DANGER_ACTIONS.has(action)) return 'delete';
    if (COPY_ACTIONS.has(action)) return 'copy';
    if (GRADE_ACTIONS.has(action)) return 'grade';
    if (src.closest(NAV_SELECTOR)) return 'nav';
    if (src.matches('summary, .folder-toggle')) return 'expand';
    if (src.matches('input[type="checkbox"], input[type="radio"], [role="switch"], [aria-pressed], [aria-checked], .seg-btn')) return 'toggle';
    if (src.matches('.choice-option')) return 'grade';
    if (src.id === 'auth-submit') return 'auth';
    if (src.matches('button[type="submit"], input[type="submit"]')) return 'save';
    return 'tap';
  }

  function toggleState(el) {
    if (!el) return false;
    const box = inputForLabel(el);
    if (box) return !!box.checked;
    const pressed = el.getAttribute('aria-pressed');
    if (pressed != null) return pressed === 'true';
    const checked = el.getAttribute('aria-checked');
    if (checked != null) return checked === 'true';
    if (el.classList && el.classList.contains('on')) return true;
    const expanded = el.getAttribute('aria-expanded');
    if (expanded != null) return expanded === 'true';
    const details = el.closest && el.closest('details');
    if (details) return details.open;
    return false;
  }

  /* ---------------------------------------------------------------- effects */

  function runRecipe(el, recipe, mode) {
    if (!el || !el.isConnected || !recipe || recipe === 'none' || !RECIPES.has(recipe)) return;
    const cls = 'fx-run-' + recipe;
    el.classList.remove(cls);
    if (mode === 'done') el.classList.add('fx-done');
    if (mode === 'error') el.classList.add('fx-error');
    void el.offsetWidth;
    el.classList.add(cls);

    const old = recipeTimers.get(el);
    if (old) clearTimeout(old);
    const timer = window.setTimeout(function () {
      el.classList.remove(cls);
      recipeTimers.delete(el);
    }, (RECIPE_MS[recipe] || 220) + 50);
    recipeTimers.set(el, timer);
  }

  function addCheck(el) {
    if (!el || !el.isConnected) return;
    const old = el.querySelector(':scope > .fx-check');
    if (old) old.remove();
    const check = document.createElement('span');
    check.className = 'fx-check';
    check.setAttribute('aria-hidden', 'true');
    check.innerHTML = '<svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3.2 8.4l3.1 3.1L12.8 4.9"/></svg>';
    el.classList.add('fx-has-check');
    el.appendChild(check);
    window.setTimeout(function () {
      check.remove();
      if (!el.querySelector(':scope > .fx-check')) el.classList.remove('fx-has-check');
    }, DUR.check);
  }

  function successFx(el, recipe) {
    if (!recipe || recipe === 'none' || recipe === 'delete') return;
    if (!CELEBRATE_RECIPES.has(recipe)) {
      if (!QUIET_RECIPES.has(recipe)) vibrate([12, 24, 12], 'success');
      return;
    }
    Sounds.play('success');
    vibrate([12, 24, 12], 'success');
    if (!el || !el.isConnected) {
      log('success (detached)', el && el.id);
      return;
    }
    if (recipe === 'save' || recipe === 'copy') {
      runRecipe(el, recipe, 'done');
      addCheck(el);
      window.setTimeout(function () { el.classList.remove('fx-done'); }, 650);
    } else {
      runRecipe(el, recipe);
    }
  }

  function markDanger(el) {
    if (el) dangerSet.add(el);
    if (lastTrigger) dangerSet.add(lastTrigger);
  }

  function dangerFx(el) {
    markDanger(el);
    Sounds.play('error');
    vibrate([24, 18, 24], 'delete');
    runRecipe(el, 'delete');
  }

  function errorFx(el) {
    Sounds.play('error');
    vibrate([24, 18, 24], 'error');
    if (!el || !el.isConnected) return;
    el.classList.remove('fx-error');
    void el.offsetWidth;
    el.classList.add('fx-error');
    window.setTimeout(function () { el.classList.remove('fx-error'); }, 360);
  }

  function beginLoading(el) {
    if (!el || !el.isConnected) return;
    const n = (loadCounts.get(el) || 0) + 1;
    loadCounts.set(el, n);
    if (n > 1) return;
    const meta = {
      disabled: 'disabled' in el ? !!el.disabled : false,
      busy: el.hasAttribute('aria-busy')
    };
    loadMeta.set(el, meta);
    el.classList.add('fx-loading');
    el.setAttribute('aria-busy', 'true');
    if ('disabled' in el) el.disabled = true;
    if (!el.querySelector(':scope > .fx-spinner')) {
      const spin = document.createElement('span');
      spin.className = 'fx-spinner';
      spin.setAttribute('aria-hidden', 'true');
      el.appendChild(spin);
    }
  }

  function endLoading(el) {
    if (!el) return 0;
    const n = Math.max(0, (loadCounts.get(el) || 1) - 1);
    loadCounts.set(el, n);
    if (n > 0) return n;
    const meta = loadMeta.get(el);
    if (el.isConnected) {
      el.classList.remove('fx-loading');
      if (meta && !meta.busy) el.removeAttribute('aria-busy');
      const spin = el.querySelector(':scope > .fx-spinner');
      if (spin) spin.remove();
      if (meta && !meta.disabled && 'disabled' in el) el.disabled = false;
    }
    loadMeta.delete(el);
    return 0;
  }

  /* --------------------------------------------------------------- handlers */

  function pressSound(found, recipe) {
    if ((attr(found.src, found.el, 'data-sfx') || '').toLowerCase() === 'none') return;
    if (recipe === 'toggle') return;
    // Copy confirms with one small chime instead of tick plus chime.
    if (recipe === 'copy') return;
    if (recipe !== 'delete') Sounds.play('tick');
  }

  function onPointerDown(e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const found = resolveTarget(e.target);
    if (!found || isDisabled(found.el) || isDisabled(found.src)) return;
    const recipe = recipeFor(found.src, found.el);
    if (recipe === 'none') return;

    lastPointerType = e.pointerType || 'mouse';
    lastTrigger = found.el;
    lastTriggerAt = Date.now();
    if (window.FeedbackSounds && !Sounds.isMuted()) Sounds.unlock();

    if (recipe === 'delete') {
      dangerFx(found.el);
    } else {
      // Touch feedback waits for a real click so scrolling never ticks.
      if (lastPointerType === 'mouse') {
        pressSound(found, recipe);
        vibrate(recipe === 'toggle' ? 6 : 8, recipe === 'toggle' ? 'toggle' : 'tap');
      }
      runRecipe(found.el, recipe);
    }
  }

  function onTouchStart(e) {
    // Safari without PointerEvent still needs the audio unlock.
    if (window.PointerEvent) return;
    const found = resolveTarget(e.target);
    if (found && window.FeedbackSounds && !Sounds.isMuted()) Sounds.unlock();
  }

  function onKeyDown(e) {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    if (window.FeedbackSounds && !Sounds.isMuted()) Sounds.unlock();
  }

  function onDocumentClick(e) {
    const test = e.target.closest && e.target.closest('[data-fx-test]');
    if (test) return;
    const found = resolveTarget(e.target);
    if (!found || isDisabled(found.el) || isDisabled(found.src)) return;
    const recipe = recipeFor(found.src, found.el);
    if (recipe === 'none') return;

    lastTrigger = found.el;
    lastTriggerAt = Date.now();
    const keyboard = e.detail === 0;
    const deferredTouch = !keyboard && lastPointerType !== 'mouse';

    if (recipe === 'delete') {
      if (keyboard) dangerFx(found.el);
      return;
    }

    if (recipe === 'toggle') {
      const box = inputForLabel(found.src) || inputForLabel(found.el);
      if (box) {
        const at = Date.now();
        const last = toggleAt.get(box) || 0;
        if (at - last < 80) return;
        toggleAt.set(box, at);
      }
      if (keyboard) {
        runRecipe(found.el, 'toggle');
      }
      if (keyboard || deferredTouch) vibrate(6, 'toggle');
      window.requestAnimationFrame(function () {
        const on = toggleState(found.src);
        Sounds.play(on ? 'toggleOn' : 'toggleOff');
      });
      return;
    }

    if (keyboard || deferredTouch) {
      pressSound(found, recipe);
      vibrate(8, 'tap');
    }
    if (keyboard) runRecipe(found.el, recipe);

    if (COPY_ACTIONS.has(attr(found.src, found.el, 'data-action'))) {
      window.setTimeout(function () { successFx(found.el, 'copy'); }, 0);
    }
  }

  function onDocumentSubmit(e) {
    const form = e.target;
    if (!form || !form.querySelector) return;
    const submit = form.querySelector('button[type="submit"], input[type="submit"]');
    if (!submit) return;
    const found = resolveTarget(submit);
    if (!found) return;
    lastTrigger = found.el;
    lastTriggerAt = Date.now();
    dangerSet.delete(found.el);
  }

  /* ------------------------------------------------------------ fetch hook */

  const nativeFetch = window.fetch ? window.fetch.bind(window) : null;

  function requestMethod(input, init) {
    if (init && init.method) return String(init.method).toUpperCase();
    if (typeof Request !== 'undefined' && input instanceof Request) return String(input.method || 'GET').toUpperCase();
    return 'GET';
  }

  function currentTrigger() {
    if (!lastTrigger) return null;
    if (Date.now() - lastTriggerAt > 5000) return null;
    return lastTrigger;
  }

  if (nativeFetch) {
    window.fetch = function (input, init) {
      const method = requestMethod(input, init);
      const isWrite = method === 'POST' || method === 'PUT' || method === 'PATCH' || method === 'DELETE';
      const trigger = isWrite ? currentTrigger() : null;
      const recipe = trigger ? recipeFor(trigger, trigger) : 'none';
      if (trigger) beginLoading(trigger);
      const promise = nativeFetch(input, init);
      if (trigger) {
        const settle = function (outcome) {
          const remaining = endLoading(trigger);
          if (remaining > 0) return;
          if (outcome === 'success') {
            if (dangerSet.has(trigger)) log('write ok (danger, no celebration)', method);
            else successFx(trigger, recipe);
          } else {
            errorFx(trigger);
            log('write failed', method);
          }
        };
        promise.then(function (res) {
          if (res && res.ok) {
            settle('success');
          } else {
            settle('error');
            log('write failed', method, res && res.status);
          }
        }, function (err) {
          settle('error');
          log('write rejected', method, err && err.message);
        });
      }
      return promise;
    };
  }

  /* ------------------------------------------------------------- boot/growth */

  /**
   * The study screen and the deck picker re-render their whole view on click,
   * so the pressed button is gone before its animation can play. These arrival
   * recipes run on the new node instead, which keeps the feedback visible.
   */
  function trackArrival(e) {
    if (!e.target || !e.target.closest) return;
    const trigger = e.target.closest('[data-action]');
    if (!trigger || trigger.disabled) return;
    const action = trigger.getAttribute('data-action');
    const at = Date.now();

    if (action === 'pick-path') {
      const on = document.querySelector('.pick-path.on');
      const from = on ? on.getAttribute('data-path') : '';
      const to = trigger.getAttribute('data-path') || '';
      pendingArrival = to && to !== from ? { kind: 'switch', from: from, to: to, at: at } : null;
      return;
    }

    if (action !== 'next' && action !== 'reveal') return;
    const view = trigger.closest('.study-view');
    if (!view) return;
    pendingArrival = { kind: action, scene: view.querySelector('.flip-scene'), at: at };
  }

  function flashClass(el, cls, ms) {
    if (!el) return;
    el.classList.remove(cls);
    void el.offsetWidth;
    el.classList.add(cls);
    window.setTimeout(function () { el.classList.remove(cls); }, ms);
  }

  function runArrival() {
    const pending = pendingArrival;
    const scene = document.querySelector('.study-view .flip-scene');
    const sceneChanged = !!scene && scene !== lastStudyScene;
    lastStudyScene = scene;

    if (!pending) {
      if (sceneChanged) {
        const back = scene.querySelector('.flip-face.back');
        const kind = back && back.children.length ? 'reveal' : 'next';
        playArrival(scene, kind);
      }
      return;
    }

    if (Date.now() - pending.at > 8000) {
      pendingArrival = null;
      return;
    }

    if (pending.kind === 'switch') {
      const on = document.querySelector('.deck-view .pick-path.on');
      if (!on || on.getAttribute('data-path') !== pending.to) return;
      pendingArrival = null;
      const view = on.closest('.deck-view');
      const dir = pending.from === 'exam' && pending.to === 'chapters' ? 'back' : 'fwd';
      view.classList.remove('fx-swap-fwd', 'fx-swap-back');
      void view.offsetWidth;
      view.classList.add('fx-swap-' + dir);
      log('picker swap', pending.from + ' -> ' + pending.to);
      window.setTimeout(function () {
        view.classList.remove('fx-swap-fwd', 'fx-swap-back');
      }, DUR.long + 160);
      return;
    }

    if (!sceneChanged) return;
    pendingArrival = null;
    const back = scene.querySelector('.flip-face.back');
    const kind = pending.kind === 'reveal' && back && back.children.length ? 'reveal' : 'next';
    playArrival(scene, kind);
  }

  function playArrival(scene, kind) {
    if (!scene || reduced()) return;
    log('arrival', kind);
    flashClass(scene, kind === 'reveal' ? 'fx-arrive-reveal' : 'fx-arrive-next', kind === 'reveal' ? DUR.check : DUR.long + 60);
    if (kind === 'next') flashClass(document.querySelector('.study-progress-fill'), 'fx-fill-step', 400);
  }

  function observeApp() {
    const app = document.getElementById('app');
    if (!app || !window.MutationObserver) return;
    let scheduled = false;
    const mo = new MutationObserver(function () {
      if (scheduled) return;
      scheduled = true;
      // A timeout, not rAF: rAF is throttled in background tabs, which would
      // delay the arrival animation past the moment it should be seen.
      window.setTimeout(function () {
        scheduled = false;
        runArrival();
        ensureSettingsBlock();
        updateControls();
      }, 0);
    });
    mo.observe(app, { childList: true, subtree: true });
  }

  function onPointerOver(e) {
    const found = resolveTarget(e.target);
    if (found && found.el) found.el.classList.add('fx-hover');
  }

  function boot() {
    injectHeaderControls();
    ensureSettingsBlock();
    updateControls();
    observeApp();
    if (!('vibrate' in navigator) || typeof navigator.vibrate !== 'function') {
      log('haptics unsupported on this device');
    }
    log('layer ready', {
      sound: soundOn,
      haptics: hapticsOn,
      audio: Sounds.contextState,
      recipes: RECIPES.size,
      targets: TARGET_SELECTOR.split(',').length
    });
  }

  document.addEventListener('pointerdown', onPointerDown, true);
  document.addEventListener('pointerover', onPointerOver, true);
  document.addEventListener('touchstart', onTouchStart, { capture: true, passive: true });
  document.addEventListener('keydown', onKeyDown, true);
  document.addEventListener('click', trackArrival, true);
  document.addEventListener('click', onDocumentClick, false);
  document.addEventListener('submit', onDocumentSubmit, true);

  if (window.MutationObserver) {
    new MutationObserver(function () { updateControls(); })
      .observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot, { once: true });
  } else {
    boot();
  }

  window.FeedbackFX = {
    run: function (selector, recipe) { runRecipe(document.querySelector(selector || 'button'), recipe || 'tap'); },
    success: function (selector, recipe) { successFx(document.querySelector(selector || 'button'), recipe || 'copy'); },
    error: function (selector) { errorFx(document.querySelector(selector || 'button')); },
    resolve: function (target) {
      const raw = typeof target === 'string' ? document.querySelector(target) : target;
      const found = resolveTarget(raw);
      return found ? { recipe: recipeFor(found.src, found.el), src: found.src.tagName, el: found.el.tagName } : null;
    },
    state: function () {
      return {
        sound: soundOn,
        haptics: hapticsOn,
        audio: Sounds.contextState,
        hapticsSupported: ('vibrate' in navigator),
        reducedMotion: reduced(),
        recipes: Array.from(RECIPES)
      };
    }
  };
})();
