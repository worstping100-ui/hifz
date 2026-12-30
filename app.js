/* Hifz - vanilla JS, no build step. Decks live on the server. */
(function () {
  'use strict';

  // v2 stores preferences and a card-free summary cache only. Decks and study
  // history live on the server; v1 (decks in localStorage) is migrated once.
  const STORAGE_KEY = 'flashcards.v2';
  const DEMO_KEY = 'flashcards.demo.v1';
  const OFFLINE_KEY = 'flashcards.offline.v1';
  const LEGACY_KEY = 'flashcards.v1';
  const RESUME_KEY = 'flashcards.resume.v1';
  const $ = (sel, root) => (root || document).querySelector(sel);

  const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);

  // Mirrors server.js: card keys and deck ids are safe object keys and URL ids.
  const RESERVED_KEYS = new Set(['__proto__', 'prototype', 'constructor']);
  function isSafeKey(value) {
    const key = String(value == null ? '' : value);
    return /^[\w-]{1,64}$/.test(key) && !RESERVED_KEYS.has(key) &&
      !Object.prototype.hasOwnProperty.call(Object.prototype, key);
  }

  function esc(v) {
    return String(v == null ? '' : v)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  // Card fields can hold chemistry. HifzChem.html escapes everything it returns.
  const chemHtml = (v) => (typeof window !== 'undefined' && window.HifzChem ? window.HifzChem.html(v) : esc(v));

  const MD_IMAGE = /!\[([^\]]*)\]\(([^)\s]+)\)/g;

  function mdImages(value) {
    const out = [];
    String(value == null ? '' : value).replace(MD_IMAGE, function (_all, alt, url) {
      const safe = safeImageUrl(url);
      if (safe) out.push({ alt: String(alt || ''), url: safe });
      return '';
    });
    return out;
  }

  function stripMdImages(value) {
    return String(value == null ? '' : value)
      .replace(MD_IMAGE, '')
      .replace(/[ \t]+/g, ' ')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  }

  // Card text can carry inline markdown images as well as chemistry.
  function richHtml(value) {
    const text = String(value == null ? '' : value);
    const re = /!\[([^\]]*)\]\(([^)\s]+)\)/g;
    let out = '';
    let last = 0;
    let match;
    while ((match = re.exec(text))) {
      out += chemHtml(text.slice(last, match.index));
      const url = safeImageUrl(match[2]);
      if (url) out += `<img class="inline-img" src="${esc(url)}" alt="${esc(match[1] || '')}" loading="lazy" />`;
      else out += esc(match[0]);
      last = re.lastIndex;
    }
    if (!out) return chemHtml(text);
    return out + chemHtml(text.slice(last));
  }

  /** Allow only local upload paths and http(s) URLs as card images. */
  function safeImageUrl(value) {
    const url = String(value == null ? '' : value).trim();
    if (/^\/uploads\/[\w-]+\.(?:png|jpe?g|gif|webp|svg)$/i.test(url)) return url;
    if (/^https?:\/\/[^\s"'<>]+$/i.test(url)) return url;
    return '';
  }

  // Card text can be Arabic, English, or mixed. Tag each answer by its own
  // script so the shared sans stack reads Arabic and Latin text, and
  // English keeps LTR punctuation on a right-to-left page.
  const hasArabic = (v) => /[\u0600-\u06FF]/.test(String(v || ''));
  const textDir = (v) => (hasArabic(v) ? ' lang="ar" dir="rtl"' : ' dir="ltr"');

  /* ------------------------------------------------------------- storage */

  /* ------------------------------------------------------------ card types */

  // Four card types share one shape. A card with no `type` is a plain
  // question/answer card, which is what every card made before this existed is.
  // `match` is the "connect the phrases" card: two columns plus a hidden pairing.
  //
  // These live above loadState() on purpose: loadState() normalises saved cards
  // immediately, and a `const` used before its declaration throws.
  const CARD_TYPES = ['basic', 'tf', 'mcq', 'match'];
  const TYPE_LABEL = { basic: 'Question', tf: 'True / false', mcq: 'Multiple choice', match: 'Connect phrases' };
  const MAX_MATCH_PAIRS = 8;

  const cardType = (c) => (c && CARD_TYPES.indexOf(c.type) !== -1 ? c.type : 'basic');

  // Arabic choice labels match the exam papers (ا ب ج د).
  const ARABIC_LETTERS = ['ا', 'ب', 'ج', 'د', 'هـ', 'و', 'ز', 'ح'];
  function choiceLabel(index) {
    if (isAr()) return ARABIC_LETTERS[index] || String(index + 1);
    return LETTERS[index] || String(index + 1);
  }

  /**
   * A "name five things" card is a normal question/answer card that also carries
   * the expected items. Its `a` is kept as the joined list so exports, previews
   * and older builds still show a sensible answer.
   */
  const isListCard = (c) => cardType(c) === 'basic' &&
    ((Array.isArray(c && c.items) && c.items.length > 0) || !!(c && c.itemCount > 0));

  /** The readable form of an item that may list alternatives as "a | b". */
  const primaryItem = (item) => String(item == null ? '' : item).split('|')[0].trim();

  const TRUE_WORDS = ['true', 't', 'yes', 'y', 'correct'];
  const FALSE_WORDS = ['false', 'f', 'no', 'n', 'incorrect'];

  // Optional difficulty label on question & answer cards.
  const LEVELS = ['easy', 'mid', 'hard'];
  const LEVEL_LABEL = { easy: 'Easy', mid: 'Mid', hard: 'Hard' };
  const finiteNumber = (value, fallback) => Number.isFinite(Number(value)) ? Number(value) : fallback;

  // Authored card difficulty is 1–5. FSRS memory difficulty stays separate as
  // `memoryDifficulty` (1–10), so scheduling can never rewrite the teacher label.
  function cardDifficulty(card) {
    const value = parseInt(card && card.difficulty, 10);
    if (Number.isFinite(value) && value >= 1 && value <= 5) return value;
    if (card && card.level === 'easy') return 1;
    if (card && card.level === 'hard') return 5;
    return 3;
  }

  const legacyLevel = (difficulty) => difficulty <= 2 ? 'easy' : (difficulty >= 4 ? 'hard' : 'mid');

  // A deck can group its cards into sections ("Book 1", "Unit 3", ...). The
  // section is a label on the card; the deck keeps the ordered list so empty
  // sections survive and the picker keeps the teacher's order.
  const MAX_SECTIONS = 40;

  function cleanSectionName(value) {
    return String(value == null ? '' : value)
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 80);
  }

  /** Add a section name to a list, ignoring case-duplicates. Returns the canonical name. */
  function addSectionName(list, value) {
    const name = cleanSectionName(value);
    if (!name) return '';
    const existing = list.find((x) => x.toLowerCase() === name.toLowerCase());
    if (existing) return existing;
    if (list.length >= MAX_SECTIONS) return '';
    list.push(name);
    return name;
  }

  /** The sections a deck actually has: its list plus any card-only labels. */
  function deckSections(deck) {
    const out = [];
    ((deck && deck.sections) || []).forEach((s) => addSectionName(out, s));
    // Exam cards sit under the final-exam path, not in the chapter list.
    ((deck && deck.cards) || []).forEach((c) => {
      if (c && !c.exam) addSectionName(out, c.section);
    });
    return out;
  }

  /** The card's section label, normalised. Empty when the card has none. */
  function cardSection(card) {
    return cleanSectionName(card && card.section);
  }

  /** The deck-list figure: chapter folders and past-exam year folders only. */
  function deckFolderCounts(d) {
    if (d && d.demo) {
      return { n: d.demo.totalChapters || 0, m: d.demo.totalExams || 0 };
    }
    return {
      n: d && d.chapterCount != null ? d.chapterCount : deckSections(d).length,
      m: d && d.examCount != null ? d.examCount : (Array.isArray(d && d.examSections) ? d.examSections.length : 0)
    };
  }

  function deckFolderText(d) {
    const c = deckFolderCounts(d);
    return t('{n} chapters · {m} exam years', { n: c.n, m: c.m });
  }

  /** Section matching ignores case, so "book 1" and "Book 1" stay one group. */
  function inSection(card, section) {
    return !section || cardSection(card).toLowerCase() === cleanSectionName(section).toLowerCase();
  }

  /** The deck's selected section, or '' when "All cards" is in effect. */
  function selectedSection(deck) {
    const want = cleanSectionName(activeSection).toLowerCase();
    if (!want) return '';
    return deckSections(deck).find((s) => s.toLowerCase() === want) || '';
  }

  const DEFAULT_PREFS = { lang: 'ar', theme: 'gold', role: 'student', track: 'science' };
  function normalizePrefs(prefs) {
    const src = prefs && typeof prefs === 'object' ? prefs : {};
    const out = {};
    Object.keys(DEFAULT_PREFS).forEach((key) => {
      out[key] = src[key] === undefined ? DEFAULT_PREFS[key] : src[key];
    });
    out.track = out.track === 'literary' ? 'literary' : 'science';
    return out;
  }

  function deckTrack(value) {
    return value === 'science' || value === 'literary' || value === 'both' ? value : 'both';
  }

  const selectedTrack = () => (state.prefs.track === 'literary' ? 'literary' : 'science');

  function visibleDecks(decks) {
    const want = selectedTrack();
    return (decks || []).filter((deck) => {
      const track = deckTrack(deck && deck.track);
      return track === 'both' || track === want;
    });
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return { prefs: normalizePrefs(), cache: [] };
      const data = JSON.parse(raw) || {};
      return {
        prefs: normalizePrefs(data.prefs),
        // Names and counts only. This is what the signed-out library can show
        // without keeping a single card answer on the device.
        cache: Array.isArray(data.cache) ? data.cache : []
      };
    } catch (e) {
      console.error('Could not read saved preferences', e);
      return { prefs: normalizePrefs(), cache: [] };
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ prefs: state.prefs, cache: state.cache }));
    } catch (e) {
      console.warn('Could not save to localStorage', e);
    }
  }

  /* ---------------------------------------------------------- demo guest */

  // Guest progress stays on the device. The unlocked demo slice is cached for
  // offline study; locked cards never reach the client.
  function safeDemoProgress(raw) {
    const out = Object.create(null);
    if (!raw || typeof raw !== 'object') return out;
    Object.keys(raw).forEach((deckId) => {
      if (!isSafeKey(deckId)) return;
      const src = raw[deckId];
      if (!src || typeof src !== 'object') return;
      const deck = Object.create(null);
      Object.keys(src).forEach((key) => {
        if (!isSafeKey(key) || !src[key] || typeof src[key] !== 'object') return;
        deck[key] = Object.assign({}, src[key]);
      });
      out[deckId] = deck;
    });
    return out;
  }

  function emptyDemo() { return { progress: Object.create(null), days: [] }; }

  function loadDemo() {
    try {
      const raw = localStorage.getItem(DEMO_KEY);
      if (!raw) return emptyDemo();
      const data = JSON.parse(raw) || {};
      return {
        progress: safeDemoProgress(data.progress),
        days: Array.isArray(data.days) ? data.days : [],
      };
    } catch (e) {
      console.warn('Could not read demo progress', e);
      return emptyDemo();
    }
  }

  let demoState = loadDemo();

  function saveDemo() {
    try { localStorage.setItem(DEMO_KEY, JSON.stringify(demoState)); }
    catch (e) { console.warn('Could not save demo progress', e); }
  }

  // The demo blob is a guest's local progress. Drop it on sign-out and on
  // session expiry so the next person on this profile cannot merge it into
  // their account. A shared profile with no sign-out is outside what the
  // client can distinguish; the sign-in merge is still the user's own action.
  function clearDemo() {
    demoState = emptyDemo();
    try { localStorage.removeItem(DEMO_KEY); } catch (e) { /* ignore */ }
  }

  function demoProgress(deckId, key) {
    if (!isSafeKey(deckId) || !isSafeKey(key)) return null;
    const deck = demoState.progress[deckId];
    return deck && deck[key] ? Object.assign({}, deck[key]) : null;
  }

  // Guests use the same FSRS-6 model as signed-in accounts. Progress, grading
  // and the unlocked demo slice stay in this browser.
  function demoNextState(key, deckId, rating, card) {
    const at = Date.now();
    const raw = demoProgress(deckId, key);
    const prev = raw ? HifzLearning.migrateLegacyState(Object.assign({}, raw, {
      difficulty: finiteNumber(raw.memoryDifficulty, finiteNumber(raw.difficulty, 5))
    }), card, at) : null;
    const next = HifzLearning.nextReview(prev, rating, at, { desiredRetention: 0.9 });
    next.memoryDifficulty = next.difficulty;
    delete next.difficulty;
    if (!isSafeKey(deckId) || !isSafeKey(key)) return next;
    if (!demoState.progress[deckId]) demoState.progress[deckId] = Object.create(null);
    demoState.progress[deckId][key] = next;
    const d = new Date(at);
    const day = [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'),
      String(d.getDate()).padStart(2, '0')].join('-'); // match the server's local day
    if (demoState.days.indexOf(day) === -1) demoState.days.push(day);
    saveDemo();
    return next;
  }

  function demoEvent(name, props) {
    const detail = Object.assign({ name: name }, props || {});
    try { window.dispatchEvent(new CustomEvent('hifz:demo', { detail: detail })); } catch (e) { /* ignore */ }
    if (window.console && console.debug) console.debug('[demo]', name, detail);
  }

  /* ------------------------------------------------------ offline guest */

  function saveOfflineDecks(decks) {
    try {
      localStorage.setItem(OFFLINE_KEY, JSON.stringify({
        decks: Array.isArray(decks) ? decks : [],
        savedAt: Date.now()
      }));
    } catch (e) {
      console.warn('Could not save offline decks', e);
    }
  }

  function loadOfflineDecks() {
    try {
      const raw = localStorage.getItem(OFFLINE_KEY);
      if (!raw) return [];
      const data = JSON.parse(raw);
      if (!data || !Array.isArray(data.decks)) return [];
      return data.decks
        .filter((d) => d && d.demo && typeof d.id === 'string' && d.id && Array.isArray(d.cards))
        .map(fromServer);
    } catch (e) {
      console.warn('Could not read offline decks', e);
      return [];
    }
  }

  function clearOfflineDecks() {
    try { localStorage.removeItem(OFFLINE_KEY); } catch (e) { /* ignore */ }
  }

  /* ----------------------------------------------------------- app state */

  let state = loadState();
  state.decks = [];              // live library, always fetched from the server
  const isTeacher = () => state.prefs.role === 'teacher';

  // Resume stores only card keys and session progress, never card text or answers.
  function loadStudyResume() {
    try {
      const raw = localStorage.getItem(RESUME_KEY);
      if (!raw) return null;
      const data = JSON.parse(raw);
      if (!data || typeof data !== 'object') return null;
      if (typeof data.deckId !== 'string' || !data.deckId) return null;
      if (!Array.isArray(data.cards) || !data.cards.length) return null;
      if (!data.cards.every((key) => typeof key === 'string' && key)) return null;
      if (!Number.isInteger(data.index) || data.index < 0) return null;
      return data;
    } catch (e) {
      return null;
    }
  }

  function saveStudyResume(offset) {
    if (!study || !study.deckId || study.onboarding) return;
    const at = study.index + (Number(offset) || 0);
    const keys = study.cards.map((card) => card && card.key).filter(Boolean);
    if (at >= study.cards.length || at >= keys.length) {
      clearStudyResume();
      return;
    }
    try {
      localStorage.setItem(RESUME_KEY, JSON.stringify({
        deckId: study.deckId,
        deckName: study.deckName || '',
        scope: study.scope || 'all',
        section: study.section || '',
        index: at,
        cards: keys,
        known: (study.known || []).slice(),
        missed: (study.missed || []).slice(),
        marks: Object.assign({}, study.marks || {}),
        reviews: Array.isArray(study.reviews) ? study.reviews.slice() : [],
        streak: study.streak || 0,
        bestStreak: study.bestStreak || 0,
        breakShown: !!study.breakShown
      }));
    } catch (e) { /* storage unavailable */ }
  }

  function clearStudyResume(deckId) {
    try {
      if (deckId) {
        const saved = loadStudyResume();
        if (saved && saved.deckId !== deckId) return;
      }
      localStorage.removeItem(RESUME_KEY);
    } catch (e) { /* ignore */ }
  }

  let legacyDecks = [];          // decks from the pre-account version, migrated on sign-in
  try { if (!localStorage.getItem(STORAGE_KEY)) saveState(); } catch (e) { /* ignore */ }

  let route = { name: 'decks', deckId: null };
  let authNext = '';
  let authMode = 'login';
  let homeTab = 'today';
  let study = null;              // active study session
  // Elapsed time of the active study session, shown in the study top bar.
  const studyTimer = { startedAt: 0, handle: null };
  // Folder panels the user has collapsed in the deck view, keyed by lowercase
  // section name. Cleared whenever a deck is opened.
  let collapsedSections = new Set();
  // The folder last acted on (study or add card), used to prefill the editor.
  let activeSection = '';
  // True while the inline "New folder" form is open in the deck view.
  let newFolderOpen = false;
  let examFolderOpen = false;
  // Deck study picker: which path is open, which groups are ticked, and the
  // dock filters. Cleared whenever a deck is opened.
  let pickPath = 'chapters';
  const pickSel = new Set();
  // Full-page card manager: scope, filters, bulk selection. Set on entry.
  let manage = null;
  // Last deleted card(s), kept until the next delete so Undo can restore them.
  let manageUndo = null;
  let cardEditor = { deckId: null, cardId: null };
  let deckEditor = { deckId: null };

  /* ------------------------------------------------------------------ i18n */

  // The UI language. Deck content is the user's own and is never translated.
  const lang = () => (state.prefs.lang === 'ar' ? 'ar' : 'en');
  const isAr = () => lang() === 'ar';

  // The English text is the key, so a string without a translation still
  // renders. {name} placeholders are filled from `vars`.
  const I18N_AR = {
    // shell
    "Main": "الرئيسية",
    "Today": "اليوم",
    "Decks": "الحزم",
    "Streak": "السلسلة",
    "More": "المزيد",
    "Settings": "الإعدادات",
    "Account": "الحساب",
    "Account and settings": "الحساب والإعدادات",
    "Account details": "تفاصيل الحساب",
    "Try as a guest?": "تجرّب كضيف؟",
    "Create your account": "أنشئ حسابًا",
    "Landing page": "الصفحة الرئيسية",
    "Review due": "مراجعة المستحق",
    "Review due cards": "مراجعة البطاقات المستحقة",
    "Switch theme": "تبديل المظهر",
    "Full screen": "ملء الشاشة",
    "Add Hifz to your home screen": "أضف حفظ إلى شاشتك الرئيسية",
    "Open Hifz full screen from your home screen icon.": "افتح حفظ بملء الشاشة من أيقونته على شاشتك الرئيسية.",
    "iPhone and iPad (Safari)": "آيفون وآيباد (سفاري)",
    "Tap Share, then Add to Home Screen.": "اضغط مشاركة، ثم إضافة إلى الشاشة الرئيسية.",
    "Android (Chrome)": "أندرويد (كروم)",
    "Tap the menu (⋮), then Add to Home screen.": "اضغط القائمة (⋮)، ثم إضافة إلى الشاشة الرئيسية.",
    "Study track": "المسار",
    "Science": "علمي",
    "Literary": "أدبي",
    "Both": "الاثنين",
    "Previous deck": "الحزمة السابقة",
    "Next deck": "الحزمة التالية",
    "Scroll or drag to switch decks. Open the front card to study.": "مرّر أو اسحب لتبديل الحزمة، واضغط على الأمامية لفتحها",
    "Backup": "نسخة احتياطية",
    "Import": "استيراد",
    "Sign in": "تسجيل الدخول",
    "Sign in or create an account": "سجّل الدخول أو أنشئ حساباً",
    "Sign out": "تسجيل الخروج",
    "Close": "إغلاق",
    "Cancel": "إلغاء",
    "Save": "حفظ",
    "Done": "تم",
    "Copy": "نسخ",
    "all": "الكل",
    "Deck": "حزمة",
    "card": "بطاقة",
    "cards": "بطاقات",
    "Cards": "البطاقات",
    "deck": "حزمة",
    "decks": "حزم",
    "across": "عبر",

    // locked library
    "Your library": "مكتبتك",
    "Sign in to open it. Studying needs a connection to the server.": "سجّل الدخول لفتحها. الدراسة تتطلب الاتصال بالخادم.",
    "Create account": "إنشاء حساب",
    "Create an account": "إنشاء حساب",
    "Can’t reach the server right now. Check that it is running and this device is on the same Wi-Fi, then try again.": "لا يمكن الوصول إلى الخادم الآن. تأكد أنه يعمل وأن هذا الجهاز على نفس شبكة الواي فاي، ثم حاول مرة أخرى.",
    "{n} decks in your account. Card content is not stored on this device.": "{n} حزم في حسابك. محتوى البطاقات غير مخزَّن على هذا الجهاز.",
    "{n} deck in your account. Card content is not stored on this device.": "حزمة واحدة في حسابك. محتوى البطاقات غير مخزَّن على هذا الجهاز.",
    "Your decks live on the server": "حزمك محفوظة على الخادم",
    "Sign in on this device to load them. Nothing is downloaded until you sign in.": "سجّل الدخول على هذا الجهاز لتحميلها. لا يُنزَّل أي شيء قبل تسجيل الدخول.",
    "Locked": "مقفلة",

    // decks view
    "Your decks": "حزمك",
    "No decks yet": "لا توجد حزم بعد",
    "Make a deck, add a few cards, then study them.": "أنشئ حزمة، وأضف بعض البطاقات، ثم ادرسها.",
    "Create your first deck": "أنشئ حزمتك الأولى",
    "Import a deck": "استيراد حزمة",
    "Import deck": "استيراد حزمة",
    "New deck": "حزمة جديدة",
    "cards total": "بطاقات إجمالاً",
    "{n} chapters · {m} exam years": "{n} فصول · {m} سنوات امتحان",
    "Export off": "التصدير مغلق",
    "The export buttons are hidden for this deck": "أزرار التصدير مخفية لهذه الحزمة",
    "{n} due": "{n} للمراجعة",

    // card type / difficulty labels
    "Question": "سؤال",
    "True / false": "صح / خطأ",
    "Multiple choice": "اختيار من متعدد",
    "Connect phrases": "ربط العبارات",
    "Connect the phrases": "اربط العبارات",
    "Connect each phrase on the left to its partner on the right.": "اربط كل عبارة على اليسار بشريكها على اليمين.",
    "Left": "اليسار",
    "Right": "اليمين",
    "Easy": "سهل",
    "Mid": "متوسط",
    "Hard": "صعب",
    "Not set": "غير محدد",
    "True": "صح",
    "False": "خطأ",

    // deck view
    "Folder": "مجلد",
    "Folders": "المجلدات",
    "Cards": "البطاقات",
    "No folder": "بدون مجلد",
    "Move card to folder": "نقل البطاقة إلى مجلد",
    "Edit card": "تعديل البطاقة",
    "Add card": "إضافة بطاقة",
    "Deck details": "تفاصيل الحزمة",
    "Edit": "تعديل",
    "Delete card": "حذف البطاقة",
    "Delete": "حذف",
    "No cards in this folder yet.": "لا توجد بطاقات في هذا المجلد بعد.",
    "Study": "ادرس",
    "Study {n}": "ادرس {n}",
    "Due {n}": "للمراجعة: {n}",
    "+ Card": "+ بطاقة",
    "This deck is empty": "هذه الحزمة فارغة",
    "Add your first card, or create a folder first to keep the deck organised.": "أضف بطاقتك الأولى، أو أنشئ مجلداً أولاً لتنظيم الحزمة.",
    "Add a card": "أضف بطاقة",
    "New folder": "مجلد جديد",
    "Nothing in this deck yet.": "لا يوجد شيء في هذه الحزمة بعد.",
    "New folder name": "اسم المجلد الجديد",
    "Create folder": "إنشاء مجلد",
    "Export .deck": "تصدير .deck",
    "Edit details": "تعديل التفاصيل",
    "Delete deck": "حذف الحزمة",
    "What’s new in v{n}": "ما الجديد في الإصدار {n}",
    "Study all {n} cards": "ادرس كل البطاقات ({n})",
    "Study all 1 card": "ادرس البطاقة الوحيدة",
    "Study due ({n})": "ادرس ما للمراجعة ({n})",
    "Study due": "ادرس ما للمراجعة",
    "Due": "للمراجعة",
    "Mastered": "المُتقن",
    "Every answer reschedules the card": "كل إجابة تعيد جدولة البطاقة",
    "Review schedule": "موعد المراجعة",
    "First review": "مراجعة أولى",
    "Consolidation": "تثبيت",
    "Last review": "مراجعة أخيرة",
    "Only the cards the schedule says to review now": "فقط البطاقات التي يقول الجدول إنها للمراجعة الآن",
    "{n} cards still marked as missed. They come back right away until you get them right — and every correct answer spaces the next review further out.": "ما زالت {n} بطاقات معلَّمة كغير محفوظة. تعود فوراً حتى تصيبها — وكل إجابة صحيحة تُبعد المراجعة التالية أكثر.",
    "{n} card still marked as missed. It comes back right away until you get it right — and every correct answer spaces the next review further out.": "ما زالت بطاقة واحدة معلَّمة كغير محفوظة. تعود فوراً حتى تصيبها — وكل إجابة صحيحة تُبعد المراجعة التالية أكثر.",
    "Open a folder to see its cards, or study just that part.": "افتح مجلداً لترى بطاقاته، أو ادرس ذلك الجزء فقط.",
    "+ Folder": "+ مجلد",
    "+ Add card": "+ أضف بطاقة",
    "+ New deck": "+ حزمة جديدة",

    // deck study picker
    "What do you want to study?": "ماذا تريد أن تدرس؟",
    "By chapter": "المنهج",
    "Study the book lesson by lesson": "ادرس الكتاب درساً بدرس",
    "Past final exams": "امتحانات السنوات الماضية",
    "Last year’s exam question": "سؤال امتحان السنة الماضية",
    "+ Year folder": "+ مجلد سنة",
    "Exam year": "سنة الامتحان",
    "e.g. 2025": "مثال: 2025",
    "Select all": "تحديد الكل",
    "Cancel all": "إلغاء الكل",
    "Clear": "مسح",
    "Start studying": "ابدأ الدراسة",
    "Study {n} cards": "ادرس {n} بطاقة",
    "Study 1 card": "ادرس بطاقة واحدة",
    "Study {n} questions": "ادرس {n} سؤالاً",
    "Study 1 question": "ادرس سؤالاً واحداً",
    "Manage cards": "إدارة البطاقات",
    "lessons": "دروس",
    "lesson": "درس",
    "questions": "أسئلة",
    "{n} chapters · {m} cards": "{n} فصول · {m} بطاقة",
    "{n} years · {m} questions": "{n} سنوات · {m} سؤالاً",
    "Nothing selected": "لم يتم تحديد أي شيء",
    "Tick what you want to study": "حدّد ما تريد دراسته",
    "{n} cards selected": "تم تحديد {n} بطاقة",
    "{n} card selected": "تم تحديد بطاقة واحدة",
    "No exam questions yet": "لا توجد أسئلة امتحان بعد",
    "Mark cards with the “Last year’s exam question” tick in the editor and they will show up here.": "علّم البطاقات بخيار «سؤال امتحان السنة الماضية» في المحرر وستظهر هنا.",
    "· exam": "· امتحان",
    "All cards": "كل البطاقات",
    "Exam folders": "مجلدات الامتحانات",
    "Move card to exam folder": "نقل البطاقة إلى مجلد امتحان",
    "Delete folder": "حذف المجلد",
    "Delete the folder “{name}”?": "حذف مجلد «{name}»؟",
    "Folder deleted": "تم حذف المجلد",
    "Move or delete the cards in this folder first": "انقل البطاقات أو احذفها من هذا المجلد أولاً",

    // full-page card manager
    "Open manager": "فتح صفحة الإدارة",
    "Edit, move, search and organise every question on a full page.": "عدّل وانقل وابحث ونظّم كل سؤال في صفحة كاملة.",
    "Manage": "إدارة",
    "Manage questions": "إدارة الأسئلة",
    "Search questions and answers…": "ابحث في الأسئلة والأجوبة…",
    "All types": "كل الأنواع",
    "List": "قائمة",
    "All levels": "كل المستويات",
    "No level": "بدون مستوى",
    "Sort by": "ترتيب حسب",
    "Filter by type": "تصفية حسب النوع",
    "Filter by level": "تصفية حسب المستوى",
    "Folder order": "ترتيب المجلدات",
    "Newest first": "الأحدث أولاً",
    "Question A–Z": "السؤال أ–ي",
    "Hard first": "الصعبة أولاً",
    "Due first": "للمراجعة أولاً",
    "Chapters": "الفصول",
    "Exam years": "سنوات الامتحان",
    "All exam questions": "كل أسئلة الامتحان",
    "Exam": "امتحان",
    "{n} selected": "تم تحديد {n}",
    "Move to…": "نقل إلى…",
    "Set level…": "تعيين المستوى…",
    "Delete selected": "حذف المحدد",
    "Delete {n} cards?": "حذف {n} بطاقة؟",
    "Card deleted": "تم حذف البطاقة",
    "{n} cards deleted": "تم حذف {n} بطاقة",
    "Undo": "تراجع",
    "Cards restored": "تمت استعادة البطاقات",
    "Showing {a} of {b}": "عرض {a} من {b}",
    "Show more": "عرض المزيد",
    "No cards match your filters.": "لا توجد بطاقات تطابق عوامل التصفية.",
    "Clear filters": "مسح عوامل التصفية",
    "Select card": "تحديد البطاقة",
    "Level updated": "تم تحديث المستوى",


    // study view
    "You missed this one last time": "أخطأت هذه البطاقة آخر مرة",
    "You have missed this {n} times": "أخطأت هذه البطاقة {n} مرات",
    "Get it right to clear it.": "أجب صحيحاً لمسحها.",
    "The schedule brought this card back for review.": "أعادها الجدول للمراجعة.",
    "True or false?": "صح أم خطأ؟",
    "Choose the right answer": "اختر الإجابة الصحيحة",
    "List · name {n}": "قائمة · اذكر {n}",
    "· due only": "· للمراجعة فقط",
    "Exit": "خروج",
    "Card {a} of {b} · {label}": "بطاقة {a} من {b} · {label}",
    "Your list": "قائمتك",
    "Your answer": "إجابتك",
    "Your answer: {answer}": "إجابتك: {answer}",
    "(one per line, or separate with commas)": "(عنصر في كل سطر، أو افصل بينها بفواصل)",
    "(optional — then reveal)": "(اختياري — ثم اكشف)",
    "Type the items you can remember…": "اكتب العناصر التي تتذكرها…",
    "Type what you think the answer is…": "اكتب ما تظنه الإجابة…",
    "Check my list": "افحص قائمتي",
    "Show answer": "اعرض الإجابة",
    "or press": "أو اضغط",
    "or press {k1} for true, {k2} for false": "أو اضغط {k1} للصح، {k2} للخطأ",
    "or press {k1}–{k2}": "أو اضغط {k1}–{k2}",
    "you missed this": "فاتك هذا العنصر",
    "You named all {n}.": "ذكرت كل العناصر ({n}).",
    "You named {a} of {b}.": "ذكرت {a} من {b}.",
    "You needed {n}.": "كان المطلوب {n}.",
    "Also mentioned:": "ذُكر أيضاً:",
    "Why": "لماذا",
    "Missed it": "أخطأتها",
    "Got it": "أصبتها",
    "How did you do?": "ما مدى تذكّرك؟",
    "Again": "أعد",
    "Good": "جيدة",
    "Shaky": "بصعوبة",
    "Effortless": "بسهولة",
    "{n} in a row": "{n} متتالية",
    "Progress: {a} of {b}": "التقدّم: {a} من {b}",
    "I don’t know": "لا أعرف",
    "Correct": "صحيح",
    "Not quite": "ليس تماماً",
    "The answer": "الإجابة",
    "Correct answer": "الإجابة الصحيحة",
    "Next card": "البطاقة التالية",
    "Answer": "الإجابة",
    "Looks right": "تبدو صحيحة",
    "Close enough?": "قريبة بما يكفي؟",
    "Check the answer": "راجع الإجابة",
    "Mostly there": "غالباً صحيحة",
    "Different — judge for yourself": "مختلفة — احكم بنفسك",
    "(required — retrieve before revealing)": "(مطلوب — استرجع قبل كشف الإجابة)",
    "Check answer": "افحص إجابتي",
    "Type an answer or choose I don’t know": "اكتب إجابة أو اختر «لا أعرف»",
    "now": "الآن",
    "Level {n}/5": "المستوى {n}/5",
    "Take a 5–10 minute break": "خذ استراحة 5–10 دقائق",
    "You have reached a 40-minute focused block. Step away, look into the distance, and come back without reviewing the answer.": "أكملت 40 دقيقة من الدراسة المركزة. ابتعد عن الشاشة وأرح عينيك ثم عد دون مراجعة الإجابة.",
    "Breaks support sustainable study. Sleep matters more than one extra marathon session.": "الاستراحات تدعم الاستمرار. النوم أهم من جلسة ماراثونية إضافية.",
    "Resume study": "استأنف الدراسة",
    "Card {a} of {b}": "بطاقة {a} من {b}",
    "1 = direct recall, 5 = multi-step or easily confused": "1 = استرجاع مباشر، 5 = خطوات متعددة أو سهولة خلط",

    // session summary
    "Review these": "راجع هذه",
    "Session complete": "انتهت الجلسة",
    "recalled": "استرجعت",
    "got it": "أصبتها",
    "missed": "أخطأتها",
    "First-attempt recall": "الاسترجاع من أول محاولة",
    "Average retrieval time": "متوسط زمن الاسترجاع",
    "Missed cards are due again right away — {btn} brings them back until you get them right.": "البطاقات المخطوءة تعود للمراجعة فوراً — {btn} يعيدها حتى تصيبها.",
    "Cards you got right are scheduled by FSRS-6 at 90% target retention. Each successful recall strengthens the memory and usually extends the next interval.": "تُجدول البطاقات الصحيحة بخوارزمية FSRS-6 بهدف احتفاظ 90%. كل استرجاع ناجح يقوّي الذاكرة ويطيل الفترة التالية غالباً.",
    "Study missed again": "ادرس المخطوءة مرة أخرى",
    "Study folder again": "ادرس المجلد مرة أخرى",
    "Study all again": "ادرس الكل مرة أخرى",
    "Back to deck": "العودة إلى الحزمة",

    // footer
    "Signed in as {email} · {counts}": "مسجَّل الدخول كـ {email} · {counts}",
    "Server unreachable · decks stay locked until you can sign in.": "الخادم غير متاح · تبقى الحزم مقفلة حتى تسجّل الدخول.",
    "{n} decks locked · sign in to open your library.": "{n} حزم مقفلة · سجّل الدخول لفتح مكتبتك.",
    "{n} deck locked · sign in to open your library.": "حزمة واحدة مقفلة · سجّل الدخول لفتح مكتبتك.",
    "Sign in to load your decks from the server.": "سجّل الدخول لتحميل حزمك من الخادم.",

    // pills
    "List · {n}": "قائمة · {n}",
    "Missed ×{n}": "أخطاء ×{n}",
    "Missed {times} and not yet got right": "أخطأت {times} ولم تصبها بعد",
    "once": "مرة",
    "{n} times": "{n} مرات",
    "due": "للمراجعة",
    "Scheduled for review now": "مجدولة للمراجعة الآن",
    "in 1d": "غداً",
    "in 2d": "بعد يومين",
    "in {n}d": "بعد {n} يوم",
    "Next review in about 1 day": "المراجعة التالية بعد يوم تقريباً",
    "Next review in about 2 days": "المراجعة التالية بعد يومين تقريباً",
    "Next review in about {n} days": "المراجعة التالية بعد {n} أيام تقريباً",
    "Untitled deck": "حزمة بدون اسم",
    "Imported deck": "حزمة مستوردة",
    "(no question)": "(بدون سؤال)",
    "(no answer)": "(بدون إجابة)",
    "+ {n} more cards": "+ {n} بطاقات أخرى",
    "+ 1 more card": "+ بطاقة واحدة أخرى",

    // toasts and errors
    "Could not reach the server": "تعذر الوصول إلى الخادم",
    "The server is not running": "الخادم لا يعمل",
    "Request failed": "فشل الطلب",
    "Could not save to the server · try again": "تعذر الحفظ على الخادم · حاول مرة أخرى",
    "Could not remove it from the server · try again": "تعذرت إزالته من الخادم · حاول مرة أخرى",
    "Moved {n} decks into your account": "نُقلت {n} حزم إلى حسابك",
    "Moved 1 deck into your account": "نُقلت حزمة واحدة إلى حسابك",
    "Signed in, but the deck list could not load": "تم تسجيل الدخول، لكن تعذر تحميل قائمة الحزم",
    "Signed in as {email}": "تم تسجيل الدخول كـ {email}",
    "Signed in as": "مسجَّل الدخول كـ",
    "Sign in to use your decks": "سجّل الدخول لاستخدام حزمك",
    "Sign in to study": "سجّل الدخول للدراسة",
    "Studying needs the server connection": "الدراسة تتطلب الاتصال بالخادم",
    "Could not start the session": "تعذر بدء الجلسة",
    "There are no cards in that session": "لا توجد بطاقات في هذه الجلسة",
    "That saved session is no longer available": "هذه الجلسة المحفوظة لم تعد متاحة",
    "No cards outside a folder": "لا توجد بطاقات خارج المجلدات",
    "Nothing is due right now": "لا شيء للمراجعة الآن",
    "Nothing is due in {x} right now": "لا شيء للمراجعة في {x} الآن",
    "the No folder group": "مجموعة «بدون مجلد»",
    "Could not show the answer": "تعذر عرض الإجابة",
    "Could not check the answer": "تعذر التحقق من الإجابة",
    "Could not save that result": "تعذر حفظ النتيجة",
    "Session expired · sign in again": "انتهت الجلسة · سجّل الدخول مجدداً",
    "Signed out · sign back in to study": "تم تسجيل الخروج · سجّل الدخول مجدداً للدراسة",
    "Signed out locally · server unreachable, so the cookie may still be active": "تم تسجيل الخروج محلياً · الخادم غير متاح، لذا قد تظل الجلسة نشطة",
    "Connected to the server": "تم الاتصال بالخادم",
    "Connect to the internet to create an account or sign in.": "اتصل بالإنترنت لإنشاء حساب أو تسجيل الدخول.",

    // auth
    "Create one": "أنشئ حساباً",
    "Already have an account?": "لديك حساب بالفعل؟",
    "Need an account?": "تحتاج حساباً؟",
    "Enter your email and password.": "أدخل بريدك الإلكتروني وكلمة المرور.",
    "Could not sign in": "تعذر تسجيل الدخول",
    "Enter a valid email address": "أدخل بريداً إلكترونياً صحيحاً",
    "Password must be at least 8 characters": "يجب أن تكون كلمة المرور 8 أحرف على الأقل",
    "Email or password is incorrect": "البريد الإلكتروني أو كلمة المرور غير صحيحة",
    "Too many attempts, try later": "محاولات كثيرة جداً، حاول لاحقاً",
    "the server": "الخادم",
    "Cannot reach {where}. Check that the server is running and this device is on the same Wi-Fi, then refresh and try again.": "لا يمكن الوصول إلى {where}. تأكد أن الخادم يعمل وأن هذا الجهاز على نفس شبكة الواي فاي، ثم حدّث الصفحة وحاول مرة أخرى.",
    "Your account": "حسابك",
    "Decks you create are saved to this account. Only you can export them.": "الحزم التي تنشئها تُحفظ في هذا الحساب. أنت وحدك تستطيع تصديرها.",

    // card editor errors
    "The question cannot be empty.": "السؤال لا يمكن أن يكون فارغاً.",
    "List at least two items, one per line.": "اذكر عنصرين على الأقل، عنصر في كل سطر.",
    "The answer cannot be empty.": "الإجابة لا يمكن أن تكون فارغة.",
    "Write the statement first.": "اكتب العبارة أولاً.",
    "Give at least two answer choices.": "أعطِ خيارين على الأقل.",
    "Fill in all four choices, or clear the ones you do not need.": "املأ الخيارات الأربعة كلها، أو امسح ما لا تحتاجه.",
    "Tap the circle next to the correct answer.": "اضغط الدائرة بجانب الإجابة الصحيحة.",
    "You asked for {a} items but only listed {b}.": "طلبت {a} عناصر لكنك أدرجت {b} فقط.",
    "This deck is read-only": "هذه الحزمة للقراءة فقط",
    "Give the folder a name": "أعطِ المجلد اسماً",
    "That folder already exists": "هذا المجلد موجود بالفعل",
    "Folder “{name}” added": "أُضيف المجلد «{name}»",
    "Give the deck a name.": "أعطِ الحزمة اسماً.",
    "Sign in to create decks": "سجّل الدخول لإنشاء حزم",
    "Delete this card?": "حذف هذه البطاقة؟",
    "Delete “{name}” and all its cards? This cannot be undone.": "حذف «{name}» وكل بطاقاتها؟ لا يمكن التراجع عن هذا.",
    "Card moved out of a folder": "نُقلت البطاقة خارج المجلد",
    "Moved to {x}": "نُقلت إلى {x}",

    // export / backup / import
    "Deck not found": "الحزمة غير موجودة",
    "That deck has no cards yet": "لا توجد بطاقات في هذه الحزمة بعد",
    "(true or false?)": "(صح أم خطأ؟)",
    "That file has no cards in it": "لا توجد بطاقات في هذا الملف",
    "Import {n} decks": "استيراد {n} حزم",
    "You already have a deck with this name": "لديك حزمة بهذا الاسم بالفعل",
    "You already have {n} of these decks": "لديك {n} من هذه الحزم بالفعل",
    "{n} of these decks": "{n} من هذه الحزم",
    "Importing as a copy keeps both; replacing overwrites the existing card list.": "الاستيراد كنسخة يُبقي الاثنتين؛ الاستبدال يكتب فوق قائمة البطاقات الحالية.",
    "Replace existing": "استبدال الموجود",
    "Import all": "استيراد الكل",
    "Sign in to import decks": "سجّل الدخول لاستيراد حزم",
    "Imported, but the deck list could not refresh": "تم الاستيراد، لكن تعذر تحديث قائمة الحزم",
    "imported {n}": "استُوردت {n}",
    "replaced {n}": "استُبدلت {n}",
    "Done · {x}": "تم · {x}",
    "Some decks could not be saved · check the connection and try again": "تعذر حفظ بعض الحزم · تحقق من الاتصال وحاول مرة أخرى",
    "That file is not a deck file": "هذا الملف ليس ملف حزمة",

    // settings view
    "Your preferences stay on this device.": "تفضيلاتك تبقى على هذا الجهاز.",
    "Language": "اللغة",
    "Choose the language of the app. Cards keep their own language.": "اختر لغة التطبيق. البطاقات تحتفظ بلغتها.",
    "Language set to {lang}": "تم ضبط اللغة على {lang}",

    // card dialog (static HTML)
    "Card type": "نوع البطاقة",
    "Question & answer": "سؤال وجواب",
    "optional": "اختياري",
    "e.g. English Book 1": "مثال: كتاب إنجليزي 1",
    "Put this card in a folder such as a book or unit. Type a new name to create a folder.": "ضع هذه البطاقة في مجلد مثل كتاب أو وحدة. اكتب اسماً جديداً لإنشاء مجلد.",
    "What should the student be asked?": "ما السؤال الذي يجب أن يُطرح على الطالب؟",
    "This is a list question — the student names several things": "هذا سؤال قائمة — يذكر الطالب عدة أشياء",
    "The correct answer": "الإجابة الصحيحة",
    "Expected items": "العناصر المتوقعة",
    "one per line": "واحد في كل سطر",
    "How many must they name?": "كم عدد ما يجب أن يذكروه؟",
    "blank = all of them": "فارغ = كلها",
    "all": "الكل",
    "Accepted alternatives go on the same line:": "البدائل المقبولة في نفس السطر:",
    "Difficulty": "الصعوبة",
    "Statement": "العبارة",
    "e.g. Mitochondria are the site of protein synthesis.": "مثال: الميتوكوندريا موقع تصنيع البروتين.",
    "Is the statement true or false?": "هل العبارة صحيحة أم خاطئة؟",
    "Explanation": "التفسير",
    "Shown after answering. Say why the statement is false.": "يظهر بعد الإجابة. اذكر لماذا العبارة خاطئة.",
    "Answer choices": "خيارات الإجابة",
    "tap the circle to mark the right one": "اضغط الدائرة لتحديد الصحيح",
    "Mark as the correct answer": "تحديد كإجابة صحيحة",
    "Mark choice {n} as correct": "تحديد الخيار {n} كإجابة صحيحة",
    "Mark choice 1 as correct": "تحديد الخيار 1 كإجابة صحيحة",
    "Mark choice 2 as correct": "تحديد الخيار 2 كإجابة صحيحة",
    "Mark choice 3 as correct": "تحديد الخيار 3 كإجابة صحيحة",
    "Mark choice 4 as correct": "تحديد الخيار 4 كإجابة صحيحة",
    "Choice {n}": "الخيار {n}",
    "Choice 1": "الخيار 1",
    "Choice 2": "الخيار 2",
    "Choice 3": "الخيار 3",
    "Choice 4": "الخيار 4",
    "Save card": "حفظ البطاقة",
    "Shown after answering.": "يظهر بعد الإجابة.",
    "Hifz home": "صفحة حفظ الرئيسية",

    // image
    "Image": "صورة",
    "Add image": "إضافة صورة",
    "Remove image": "إزالة الصورة",
    "Upload": "رفع",
    "or paste a URL": "أو الصق رابطاً",
    "Uploading…": "جارٍ الرفع…",
    "Upload failed": "فشل الرفع",
    "Please choose an image file": "اختر ملف صورة",
    "Image too large (max 2 MB)": "الصورة كبيرة جداً (الحد الأقصى 2 ميغابايت)",

    // account
    "Copy email": "نسخ البريد",
    "Email copied": "تم نسخ البريد",
    "Select and copy the email": "حدد البريد وانسخه",
    "Role": "الدور",
    "Student": "طالب",
    "Teacher": "معلم",
    "Switch to teacher": "التحويل إلى معلم",
    "Switch to student": "التحويل إلى طالب",
    "Student mode · switch to teacher in Account to add decks and cards.": "وضع الطالب · حوّل إلى معلم من الحساب لإضافة الحزم والبطاقات.",
    "Teacher mode · you can manage cards and add decks": "وضع المعلم · يمكنك إدارة البطاقات وإضافة الحزم",
    "Student mode · managing cards is off": "وضع الطالب · إدارة البطاقات متوقفة",

    // deck dialog (static HTML)
    "Deck name": "اسم الحزمة",
    "e.g. Biology · Chapter 4": "مثال: الأحياء · الفصل 4",
    "Subject": "المادة",
    "Author": "المؤلف",
    "Biology": "الأحياء",
    "Your name": "اسمك",
    "Description": "الوصف",
    "What this deck covers. Shown to buyers before they import.": "ما تغطيه هذه الحزمة. يُعرض للمشترين قبل الاستيراد.",
    "Each line is a folder in the deck. Put cards in a folder while adding them. Removing a line here clears that folder from its cards; the cards themselves stay.": "كل سطر مجلد في الحزمة. ضع البطاقات في مجلد أثناء إضافتها. حذف سطر هنا يمسح ذلك المجلد من بطاقاته؛ البطاقات نفسها تبقى.",
    "Version": "الإصدار",
    "Price": "السعر",
    "e.g. 3.00": "مثال: 3.00",
    "What’s new in this version": "ما الجديد في هذا الإصدار",
    "Added 12 exam-style questions on photosynthesis. Fixed a wrong date in card 4.": "أضفنا 12 سؤالاً بأسلوب الامتحانات عن التمثيل الضوئي. صححنا تاريخاً خاطئاً في البطاقة 4.",

    // auth / account dialogs (static HTML)
    "Email": "البريد الإلكتروني",
    "Password": "كلمة المرور",
    "At least 8 characters": "8 أحرف على الأقل",

    // streak — a dated roll, not a game
    "Your study streak": "سجل دراستك",
    "Your study roll": "سجل دراستك",
    "Each day you study earns one mark in your roll. A missed day leaves a blank and ends the run; a spare mark can cover one missed day. Milestones are simply lengths of a run, not scores.": "كل يوم تدرس فيه يضيف علامة إلى سجلك. اليوم الفائت يترك فراغاً وينهي السلسلة، ويمكن لعلامة احتياطية أن تغطي يوماً فائتاً واحداً. المراحل مجرد أطوال للسلسلة، لا درجات.",
    "Nebula": "سديم",
    "Protostar": "نجم وليد",
    "Star": "نجم",
    "Giant": "عملاق",
    "Pulsar": "نجم نابض",
    "Supernova": "مستعر أعظم",
    "Loose dust. Nothing has lit yet.": "غبار مبعثر. لم يضيء شيء بعد.",
    "Dust pulls inward around a first bright point.": "يتجمع الغبار حول نقطة مضيئة أولى.",
    "It ignites. Earns your first spare mark.": "يشتعل. ينال علامته الاحتياطية الأولى.",
    "It swells, and a planet starts to orbit.": "يكبر، وبدأ كوكب بالدوران حوله.",
    "Small, dense, and firing beams across the sky.": "صغير وكثيف، يطلق شعاعين في السماء.",
    "The whole star lets go. Rare, and it should feel like it.": "ينفجر النجم كاملاً. حدث نادر، ويجب أن يُشعر به كذلك.",
    "Study star": "نجم الدراسة",
    "No star yet": "لا نجم بعد",
    "Study today and the dust starts to gather into a nebula. A 7-day run earns a spare mark.": "ادرست اليوم ليبدأ الغبار بالتجمع في سديم. سلسلة 7 أيام تمنحك علامة احتياطية.",
    "Current": "الحالية",
    "Day 1": "اليوم 1",
    "Day 3": "اليوم 3",
    "Day 7": "اليوم 7",
    "Day 14": "اليوم 14",
    "Day 30": "اليوم 30",
    "Day 100": "اليوم 100",
    "Miss a day": "تفوّت يوماً",
    "The star cools one stage for each unprotected miss. A single miss never destroys it.": "يبرد النجم مرحلة واحدة عن كل يوم فائت غير محمي. تفويت يوم واحد لا يُفنيه.",
    "Spare marks": "علامات احتياطية",
    "Every 7-day run earns one. It covers a missed day and the star keeps its stage.": "كل سلسلة 7 أيام تمنح علامة. تغطي يوماً فائتاً ويبقى النجم في مرحلته.",
    "Two misses in a row": "تفويتان متتاليان",
    "It cools again. Enough misses scatter it back to a nebula, ready to gather. Your longest streak stays on the roll.": "يبرد مجدداً. كثرة التفويتات تعيده إلى سديم من جديد. أطول سلسلة تبقى في السجل.",
    "Today": "اليوم",
    "This week": "هذا الأسبوع",
    "Next": "التالي",
    "Decks with cards due": "حزم ببطاقات للمراجعة",
    "Study roll": "سجل الدراسة",
    "View full roll": "عرض السجل كاملاً",
    "Due now": "للمراجعة الآن",
    "Studied": "درست",
    "Missed": "فائت",
    "Spare mark used": "استُخدمت علامة احتياطية",
    "Not yet": "لم يأتِ بعد",
    "cards": "بطاقات",
    "card": "بطاقة",
    "1 day streak": "سلسلة يوم واحد",
    "{n} day streak": "سلسلة {n} يوماً",
    "days": "أيام",
    "day": "يوم",
    "Next: {stage} on day {n}": "التالي: {stage} في اليوم {n}",
    "All milestones reached": "تم بلوغ كل المراحل",
    "Spare marks left: {n}": "علامات احتياطية متبقية: {n}",
    "No spare marks yet · a 7-day run earns one": "لا علامات احتياطية بعد · سلسلة 7 أيام تمنحك واحداً",
    "Studied today — see you tomorrow": "درست اليوم — نراك غداً",
    "Study today to keep it alive": "ادرست اليوم كي تستمر السلسلة",
    "You reached {stage}": "وصلت إلى {stage}",
    "Your run dropped to {stage}": "تراجعت سلسلتك إلى {stage}",
    "Starlight": "ضوء النجوم",
    "Dawn": "الفجر",
    "Night": "ليل",

    // home
    "Welcome back": "مرحباً بعودتك",

    // landing
    "Memorise smarter, not longer.": "احفظ أذكى،\nلا أطول.",
    "Hifz is a flashcard site built on spaced repetition and active recall — the two methods research shows work best for long-term memory.": "حفظ موقع بطاقات مراجعة مبني على التكرار المتباعد والاسترجاع النشط، وهما الطريقتان اللتان تُظهر الأبحاث أنهما الأقوى في الحفظ طويل المدى.",
    "Start free": "ابدأ مجاناً",
    "Try without an account": "جرّب بدون حساب",
    "Landing page": "الصفحة الرئيسية",
    "Every successful review delays the next": "كل مراجعة ناجحة تؤجّل التالية",
    "The card returns just before you would forget it, and each time you remember, it waits longer. Review less, retain more.": "تعود البطاقة قبل أن تنساها بقليل، وكلما تذكّرتها ابتعد موعدها. هكذا تراجع أقل وتحتفظ بأكثر.",
    "An example review schedule": "مثال: مراجعة في اليوم الأول، ثم بعد ثلاثة أيام، ثم بعد أسبوع، ثم بعد ثلاثة أسابيع",
    "An example review schedule.": "مثال توضيحي لجدول المراجعة.",
    "Day one": "اليوم الأول",
    "In 3 days": "بعد 3 أيام",
    "In a week": "بعد أسبوع",
    "In 3 weeks": "بعد 3 أسابيع",
    "How the decks are built": "كيف تُبنى الحزم",
    "Active recall": "استرجاع نشط",
    "Every card faces you as a question, so the answer comes out of your memory instead of being reread. That is what builds recall.": "تواجه كل بطاقة بسؤال فتستخرج الجواب من ذاكرتك بدل أن تعيد قراءته، وهذا ما يقوّي الحفظ.",
    "Spaced repetition": "تكرار متباعد",
    "Reviews are spread across days, so nothing is crammed the night before the exam.": "المراجعات موزعة على أيام متباعدة، فلا تحشر كل شيء في ليلة الامتحان.",
    "Short decks with folders": "حزم قصيرة بفصول",
    "Each subject is split into folders and past-exam questions, so you pick what to study today and move forward piece by piece.": "كل مادة مقسمة إلى فصول وأسئلة سنوات سابقة، فتختار ما تدرسه اليوم وتتقدم قطعة قطعة.",
    "Try it before you sign up": "جرّب قبل أن تسجّل",
    "Browse all decks and open the first two chapters and one past exam of each subject, without an account.": "تصفّح كل الحزم وافتح أول فصلين وامتحاناً سابقاً من كل مادة، دون إنشاء حساب.",
    "Welcome back · Due today": "مرحباً بعودتك · مستحقة اليوم",
    "Every streak starts as dust. Each milestone is a real stage of stellar life, and the last one is the star ending in a blast.": "كل سلسلة تبدأ بغبار. كل مرحلة هي طور حقيقي من أطوار النجوم، والأخيرة هي النجم الذي ينتهي بانفجار.",
    "DUE TODAY": "مستحقة اليوم",
    "about {m} minutes": "حوالي {m} دقيقة",
    "about 1 minute": "حوالي دقيقة واحدة",
    "Start studying": "ابدأ الدراسة",
    "First step": "أول خطوة",
    "You haven’t studied any deck yet": "لم تدرس أي حزمة بعد",
    "{name} is ready now. Start with it, then try whatever you like.": "{name} جاهزة الآن. ابدأ منها، ثم جرّب ما تريد.",
    "{n} decks · {m} cards": "{n} حزم · {m} بطاقة",
    "Start with {name}": "ابدأ بـ{name}",
    "First deck · {n} cards": "أول حزمة · {n} بطاقة",
    "Nothing is due right now": "لا شيء للمراجعة الآن",
    "All done for today": "أنهيت مراجعة اليوم",
    "{n}% mastered": "أتقنت {n}%",
    "Due today": "مستحقة اليوم",

    // themes
    "Theme": "المظهر",
    // connect-the-phrases editor and study screen
    "Left phrases": "العبارات على اليسار",
    "Right phrases": "العبارات على اليمين",
    "Connect these phrases": "اربط هذه العبارات",
    "To their partners": "بشركائها",
    "Tap a phrase on the left, then its partner on the right.": "اضغط عبارة على اليسار، ثم اضغط شريكها على اليمين.",
    "Tap a phrase in the first column, then its partner in the second.": "اضغط عبارة في العمود الأول، ثم شريكها في العمود الثاني.",
    "Now tap the matching phrase on the right.": "الآن اضغط العبارة المطابقة على اليمين.",
    "Now tap the partner in the second column.": "الآن اضغط الشريك في العمود الثاني.",
    "Check connections": "تحقق من الروابط",
    "not connected": "غير موصولة",
    "Clear connection": "إزالة الرابط",
    "Pick a phrase on the left first.": "اختر عبارة من اليسار أولاً.",
    "You chose: {x}": "اخترت: {x}",
    "Correct connections": "الروابط الصحيحة",
    "Add at least two pairs of phrases.": "أضف زوجين على الأقل من العبارات.",
    "A connect card can have at most eight pairs.": "يمكن لبطاقة الربط أن تحتوي على ثمانية أزواج كحد أقصى.",
    "Fill in both sides of every pair.": "املأ الجانبين لكل زوج.",
    "Each phrase must be used only once.": "يجب استخدام كل عبارة مرة واحدة فقط.",
    "Question (optional)": "السؤال (اختياري)",
    "Pairs of phrases": "أزواج العبارات",
    "left → right": "يسار → يمين",
    "+ Add pair": "+ أضف زوجاً",
    "Each phrase can be used once. Blank rows are ignored.": "كل عبارة تُستخدم مرة واحدة. الصفوف الفارغة تُتجاهل.",
    "Left phrase {n}": "العبارة اليسرى {n}",
    "Right phrase {n}": "العبارة اليمنى {n}",
    "Remove pair {n}": "إزالة الزوج {n}",
    "e.g. Match each term with its meaning": "مثال: اربط كل مصطلح بمعناه",
    "e.g. Mitochondria": "مثال: الميتوكوندريا",
    "e.g. Produces energy": "مثال: ينتج الطاقة",

    // demo mode
    "Demo": "تجريبي",
    "locked": "مقفلة",
    "Log in": "دخول",
    "chapter": "فصل",
    "exam year": "سنة امتحان",
    "Locked in demo": "مقفل في النسخة التجريبية",
    "Guest demo · all decks. The first two chapters and the newest past exam in each deck can be studied.": "نسخة تجريبية للضيوف · كل الحزم. يمكن دراسة أول فصلين وأحدث امتحان سابق في كل حزمة.",
    "Explore first. Creating an account keeps everything you study here.": "استكشف أولاً. إنشاء حساب يحفظ كل ما تدرسه هنا.",
    "Decks will appear here once they are added.": "ستظهر الحزم هنا عند إضافتها.",
    "{a} of {b} chapters · {c} of {d} exams unlocked": "{a} من {b} فصول · {c} من {d} امتحانات متاحة",
    "Locked folders stay visible. Create an account to study everything.": "المجلدات المقفلة تظل ظاهرة. أنشئ حساباً لدراسة كل شيء.",
    "{a} of {b} cards": "{a} من {b} بطاقة",
    "That’s the demo": "هذه نهاية النسخة التجريبية",
    "You studied on {n} day(s) in this browser. Create an account to keep this progress, study every chapter and build a full streak.": "درست في {n} يوماً في هذا المتصفح. أنشئ حساباً لحفظ هذا التقدّم ودراسة كل الفصول وبناء سلسلة كاملة.",
    "Moved {n} demo card(s) into your account": "نقل {n} بطاقة من النسخة التجريبية إلى حسابك",
    "Could not move demo progress · it is still saved on this device": "تعذّر نقل تقدّم النسخة التجريبية · ما زال محفوظاً على هذا الجهاز",
    "Some demo progress could not be merged · it is still saved on this device": "تعذّر دمج بعض تقدّم النسخة التجريبية · ما زال محفوظاً على هذا الجهاز",
    "This {kind} is locked in the demo · {n} cards. Create an account to study it.": "هذا {kind} مقفل في النسخة التجريبية · {n} بطاقة. أنشئ حساباً لدراسته.",
    "Guest demo · progress stays in this browser until you create an account.": "نسخة تجريبية للضيوف · يبقى تقدّمك في هذا المتصفح حتى تنشئ حساباً.",
    "Locked in Demo Mode": "مقفلة في النسخة التجريبية",
    "Open all units": "افتح كل الوحدات",
    "Open all exam years": "افتح كل سنوات الامتحان",
    "{n} unit · {m} cards": "{n} وحدة · {m} بطاقة",
    "{n} units · {m} cards": "{n} وحدات · {m} بطاقة",
    "{n} card": "{n} بطاقة",
    "{n} cards": "{n} بطاقة",
    "This folder is not part of the guest demo. Create an account or log in to study every chapter and past exam.": "هذا المجلد ليس جزءاً من النسخة التجريبية. أنشئ حساباً أو سجّل الدخول لدراسة كل فصل وامتحان سابق.",

    "Choose the look of the app.": "اختر مظهر التطبيق.",
    "Gold": "ذهبي",
    "Light": "فاتح",
    "Midnight": "منتصف الليل",

    // plans
    "Plans": "الخطط",
    "Back": "رجوع",
    "Hifz Plans": "خطط حفظ",
    "Choose how you study": "اختر طريقة الدراسة",
    "Study smart, succeed with confidence": "ذاكر بذكاء، وانجح بثقة",
    "All chapters and past exams in one place. Pick the plan that suits you.": "كل الفصول والامتحانات السابقة في مكان واحد. اختر الخطة التي تناسبك.",
    "1 Month Pack": "باقة شهر واحد",
    "Perfect for exam season": "مثالية لفترة الامتحانات",
    "15": "15",
    "D.L · 30 days": "د.ل · 30 يوماً",
    "Access ends after 30 days": "ينتهي الوصول بعد 30 يوماً",
    "30 days": "30 يوماً",
    "6 Months Pack": "باقة 6 أشهر",
    "Perfect for the whole term": "مثالية لفصل دراسي كامل",
    "30": "30",
    "D.L · 6 months": "د.ل · 6 أشهر",
    "Less than the price of a daily snack": "أقل من ثمن وجبة في اليوم",
    "Start now": "ابدأ الآن",
    "All decks and chapters": "كل الحزم والفصول",
    "Past years exams": "امتحانات السنوات السابقة",
    "Access ends after 6 months": "ينتهي الوصول بعد 6 أشهر",
    "Choose a Deck": "اختر حزمة",
    "Pay only for the subject you need": "ادفع فقط مقابل المادة التي تحتاجها",
    "5": "5",
    "D.L · per subject": "د.ل · لكل مادة",
    "6 months": "6 أشهر",
    "one payment": "دفعة واحدة",
    "per subject": "لكل مادة",
    "Or unlock every deck for 6 months": "أو افتح كل الحزم لمدة 6 أشهر",
    "Pick a deck": "اختر المادة",
    "No decks available": "لا توجد حزم متاحة",
    "Unlock this deck": "افتح هذه الحزمة",
    "One deck you choose": "حزمة واحدة تختارها",
    "Every chapter and past exam in it": "كل فصل وامتحان سابق فيها",
    "One payment, no subscription": "دفعة واحدة، بلا اشتراك",
    "Secure payment · WhatsApp support · Not sure which plan fits? Ask us": "دفع آمن · دعم عبر واتساب · لست متأكداً أي خطة تناسبك؟ اسألنا",
    "Checkout is not connected yet.": "الدفع غير مفعّل بعد.",
    "Buying needs a connection.": "الشراء يتطلب اتصالاً بالإنترنت.",
    "until": "حتى",
    "Progress stays in this browser until you create an account.": "يبقى التقدم في هذا المتصفح حتى تُنشئ حساباً.",
    "Only the past week is available from this server.": "آخر 7 أيام فقط متاحة من هذا الخادم.",
    "No study days recorded yet. Study today and the first square fills.": "لا توجد أيام دراسة مسجلة بعد. ادرس اليوم ليُملأ أول مربع.",
    "The last 400 days are kept on the server.": "تُحفظ آخر 400 يوم على الخادم.",
    "Loading your study log…": "جارٍ تحميل سجل الدراسة…",
    "Could not load your study log": "تعذر تحميل سجل الدراسة",
    "Check the server connection, then try again.": "تحقق من اتصال الخادم ثم حاول مرة أخرى.",
    "Try again": "إعادة المحاولة",
    "Sign in to see your study log.": "سجّل الدخول لرؤية سجل الدراسة.",
    "One clear next step, then the rest of your library.": "خطوة واحدة واضحة أولاً، ثم بقية مكتبتك.",
    "about {n} minutes": "نحو {n} دقيقة",
    "{a} studied today · {b} due": "{a} دُرست اليوم · {b} مستحقة",
    "{n} studied today": "{n} دُرست اليوم",
    "{n} deck": "{n} حزمة",
    "{n} decks": "{n} حزم",
    "Open": "فتح",
    "Sign in to keep your study roll.": "سجّل الدخول لحفظ سجل دراستك.",
    "Sign in to see progress": "سجّل الدخول لرؤية التقدم",
    "studied": "مدروسة",
    "A quiet record of days you returned.": "سجل هادئ لأيام عودتك.",
    "Current stage": "المرحلة الحالية",
    "Full year map": "خريطة السنة كاملة",
    "Study days this year": "أيام الدراسة هذه السنة",
    "{n} dots this year": "{n} نقطة هذه السنة",
    "Study days over this year": "أيام الدراسة خلال هذه السنة",
    "Open the full year map": "افتح خريطة السنة كاملة",
    "Tap to see the full year": "اضغط لعرض السنة كاملة",
    "Every filled square is a day you studied.": "كل مربع مملوء هو يوم درسته.",
    "Heatmap": "خريطة النشاط",
    "Last 12 weeks": "آخر 12 أسبوعاً",
    "Study days over the last twelve weeks": "أيام الدراسة خلال الاثني عشر أسبوعاً الماضية",
    "No study": "لا دراسة",
    "No study days recorded yet.": "لا توجد أيام دراسة مسجلة بعد.",
    "Every filled square is a day you studied. The past {n} days are kept on the server.": "كل مربع مملوء هو يوم درسته. يُحفظ آخر {n} يوماً على الخادم.",
    "The server sends only the past week today, so this map shows the last seven days. In the preview the full history is available.": "يرسل الخادم آخر أسبوع فقط حالياً، لذلك تعرض الخريطة الأيام السبعة الماضية. في المعاينة يتوفر السجل الكامل.",
    "Less": "أقل",
    "More": "أكثر",
    "Longest run": "أطول سلسلة",
    "The star’s life": "حياة النجم",
    "Ends in a supernova": "تنتهي بمستعر أعظم",
    "Appearance": "المظهر",
    "Data": "البيانات",
    "Export my data": "تصدير بياناتي",
    "Export downloaded · {n} decks": "تم تنزيل التصدير · {n} حزم",
    "Export includes text but some images were skipped because it is large": "التصدير يضم النص لكن بعض الصور تم تخطيها لأن الملف كبيراً",
    "Could not export your data": "تعذّر تصدير بياناتك",
    "Export downloads a JSON file with your decks, cards, progress, reviews, and images.": "يُنزّل التصدير ملف JSON يضم حزمك وبطاقاتك وتقدّمك والمراجع والصور.",
    "Preview copy only": "نسخة المعاينة فقط",
    "Download the decks and preferences in this preview.": "نزّل الحزم والتفضيلات الموجودة في هذه المعاينة.",
    "Add decks from a .deck file or a backup to this preview.": "أضف حزماً من ملف ‎.deck‎ أو نسخة احتياطية إلى هذه المعاينة.",
    "These read and write the preview server on this computer only, never the live database.": "تقرأ وتكتب على خادم المعاينة في هذا الجهاز فقط، وليس على قاعدة البيانات الحية.",
    "Email, role, and sign out.": "البريد والدور وتسجيل الخروج.",
    "The library stays; card content is not kept on this device.": "تبقى المكتبة؛ ولا تُحفظ محتويات البطاقات على هذا الجهاز.",
    "Open your library from the server.": "افتح مكتبتك من الخادم.",
    "Guest": "زائر",
    "Nothing to back up yet": "لا يوجد ما تُنشئ له نسخة احتياطية بعد",
    "Backup downloaded · {n} decks": "نُزّلت النسخة الاحتياطية · {n} حزم",
    "That file is not valid JSON": "هذا الملف ليس JSON صالحاً",
    "No decks found in that file": "لا توجد حزم في هذا الملف",
    "Imported {n} deck": "استُوردت {n} حزمة",
    "Imported {n} decks": "استُوردت {n} حزم",
    "Choose the look and the language.": "اختر المظهر واللغة.",
    "{n} spare": "{n} علامة احتياطية",
    "Home": "الرئيسية",
    "Start": "البداية",
    "I don’t know": "لا أعرف",
    "List": "قائمة",
    "Pick a chapter or a past final exam. Each folder keeps its own progress.": "اختر فصلاً أو امتحاناً نهائياً سابقاً. لكل مجلد تقدمه الخاص.",
    "Cards help you memorise, a little every day.": "بطاقات تساعدك على الحفظ، قليلاً كل يوم",
    "Welcome! Three quick questions, then your first cards.": "أهلاً! ثلاثة أسئلة سريعة، ثم أول بطاقاتك.",
    "What is your track?": "ما مسارك؟",
    "What is your daily goal?": "ما هدفك اليومي؟",
    "I'm committed": "أنا ملتزم",
    "I have an account": "لدي حساب",
    "You lit your star!": "أضأت نجمتك!",
    "This is day one of your streak. Study tomorrow to keep it shining.": "هذا اليوم الأول من سلسلتك. ادرس غداً لتبقى مضيئة.",
    "Go to home": "إلى الصفحة الرئيسية",
    "Skip": "تخطي",
    "Continue": "متابعة",
    "Progress": "التقدم",
    "10 cards": "10 بطاقات",
    "20 cards": "20 بطاقة",
    "30 cards": "30 بطاقة",
    "No subjects for this track yet.": "لا توجد مواد لهذا المسار بعد."
  };

  /** Translate a string. Untranslated strings fall back to the English key. */
  function t(s, vars) {
    let out = isAr() && I18N_AR[s] != null ? I18N_AR[s] : s;
    if (vars) Object.keys(vars).forEach((k) => { out = out.split('{' + k + '}').join(vars[k]); });
    return out;
  }

  /** Arrow pointing "back" (out of the study view) in the writing direction. */
  const backArrow = () => (isAr() ? '\u2192' : '\u2190');

  /** Arrow pointing from what was typed toward the verdict. */
  const forwardArrow = () => (isAr() ? '\u2190' : '\u2192');

  function applyLang() {
    document.documentElement.lang = isAr() ? 'ar' : 'en';
    document.documentElement.dir = isAr() ? 'rtl' : 'ltr';
  }

  /** Swap the static HTML strings (data-i18n* attributes) into the language. */
  function localizeStatic() {
    document.querySelectorAll('[data-i18n]').forEach((el) => {
      el.textContent = t(el.getAttribute('data-i18n'));
    });
    document.querySelectorAll('[data-i18n-placeholder]').forEach((el) => {
      el.placeholder = t(el.getAttribute('data-i18n-placeholder'));
    });
    document.querySelectorAll('[data-i18n-title]').forEach((el) => {
      el.title = t(el.getAttribute('data-i18n-title'));
    });
    document.querySelectorAll('[data-i18n-aria]').forEach((el) => {
      el.setAttribute('aria-label', t(el.getAttribute('data-i18n-aria')));
    });
  }

  /* --------------------------------------------------------------- account */

  // The account on the server is the source of truth. localStorage only keeps
  // preferences plus a name/count cache for the signed-out library screen.
  const session = { user: null, online: false, checked: false };
  // A visitor with a live server or cached demo decks is in Demo Mode.
  const isGuest = () => !!(session.checked && !session.user && (session.online || state.decks.length > 0));

  const isOwner = (deck) => !!(session.user && deck && deck.ownerId === session.user.id);
  const canEdit = (deck) => !!(deck && isOwner(deck) && isTeacher());

  async function api(method, path, body) {
    let res;
    try {
      res = await fetch(path, {
        method: method,
        credentials: 'same-origin',
        headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
        body: body === undefined ? undefined : JSON.stringify(body)
      });
    } catch (e) {
      const err = new Error(t('Could not reach the server'));
      err.status = 0;
      throw err;
    }
    let data = null;
    try { data = await res.json(); } catch (e) { /* empty body */ }
    if (!res.ok) {
      // A gateway/proxy error means nothing is listening — say so plainly
      // rather than reporting a generic failure the user cannot act on.
      const dead = res.status === 502 || res.status === 503 || res.status === 504;
      const msg = (data && data.error)
        ? data.error
        : (dead ? t('The server is not running') : t('Request failed'));
      const err = new Error(msg);
      err.status = res.status;
      throw err;
    }
    return data || {};
  }

  function fromServer(deck) {
    // The guest demo slice carries full card fields for local grading and
    // offline study. Locked cards never leave the server.
    const seenKeys = new Set();
    const cards = (deck.cards || []).map((c) => normalizeCard({
      id: c && (c.key || c.id),
      key: c && c.key,
      type: c && c.type,
      q: c && c.q != null ? c.q : '',
      a: c && c.a != null ? c.a : '',
      why: c && c.why,
      explanationSource: c && c.explanationSource,
      img: c && c.img,
      choices: c && c.choices,
      correct: c && c.correct,
      left: c && c.left,
      right: c && c.right,
      match: c && c.match,
      pairs: c && c.pairs,
      items: c && c.items,
      required: c && c.required,
      itemCount: c && c.itemCount,
      level: c && c.level,
      difficulty: c && c.difficulty,
      conceptId: c && c.conceptId,
      retrieval: c && c.retrieval,
      promptKind: c && c.promptKind,
      section: c && c.section,
      exam: c && c.exam,
      misses: c && c.misses,
      due: c && c.due,
      interval: c && c.interval,
      reps: c && c.reps,
      lastAt: c && c.lastAt,
      stability: c && c.stability,
      memoryDifficulty: c && c.memoryDifficulty,
      model: c && c.model,
      lastRating: c && c.lastRating
    }));
    cards.forEach((card) => {
      if (seenKeys.has(card.key)) {
        let fresh = uid();
        while (seenKeys.has(fresh)) fresh = uid();
        card.key = fresh;
        card.id = fresh;
      }
      seenKeys.add(card.key);
    });
    if (!session.user && deck.demo) {
      // The guest's schedule lives in this browser, so overlay it on the slice.
      cards.forEach((c) => {
        const p = demoProgress(deck.id, c.key || c.id);
        if (p) Object.assign(c, {
          misses: p.misses, due: p.due, interval: p.interval, reps: p.reps,
          lastAt: p.lastAt, stability: p.stability,
          memoryDifficulty: p.memoryDifficulty, model: p.model, lastRating: p.lastRating
        });
      });
    }
    return {
      demo: deck.demo || null,
      id: deck.id,
      ownerId: deck.ownerId || null,
      name: deck.name || t('Untitled deck'),
      subject: deck.subject || '',
      author: deck.author || '',
      description: deck.description || '',
      deckVersion: deck.deckVersion || 1,
      price: deck.price || '',
      changes: deck.changes || '',
      allowExport: deck.allowExport !== false,
      track: deckTrack(deck.track),
      sections: Array.isArray(deck.sections) ? deck.sections.slice() : [],
      examSections: Array.isArray(deck.examSections) ? deck.examSections.slice() : [],
      cards: cards
    };
  }

  /** The wire shape. Only what the server stores, so nothing is lost in a sync. */
  function cardForServer(c) {
    const card = normalizeCard(c);
    const out = { key: card.key || card.id, type: card.type, q: card.q, a: card.a, why: card.why };
    if (card.explanationSource) out.explanationSource = card.explanationSource;
    if (card.img) out.img = card.img;
    if (card.type === 'mcq') { out.choices = card.choices; out.correct = card.correct; }
    if (card.type === 'match') { out.left = card.left; out.right = card.right; out.match = card.match; }
    if (card.items && card.items.length) {
      out.items = card.items;
      if (card.required) out.required = card.required;
    }
    if (card.level) out.level = card.level;
    out.difficulty = cardDifficulty(card);
    if (card.conceptId) out.conceptId = card.conceptId;
    out.retrieval = card.retrieval || (card.type === 'basic' ? 'recall' : (card.type === 'match' ? 'discrimination' : 'recognition'));
    out.promptKind = card.promptKind || (isListCard(card) ? 'list' : 'fact');
    if (card.section) out.section = card.section;
    if (card.exam) out.exam = true;
    return out;
  }

  function toServer(deck) {
    return {
      title: deck.name,
      subject: deck.subject || '',
      author: deck.author || '',
      description: deck.description || '',
      deckVersion: deck.deckVersion || 1,
      price: deck.price || '',
      changes: deck.changes || '',
      allowExport: deck.allowExport !== false,
      demo: deck.demo && typeof deck.demo === 'object'
        ? { chapters: deck.demo.chapters, exams: deck.demo.exams }
        : null,
      track: deckTrack(deck.track),
      sections: deckSections(deck),
      examSections: Array.isArray(deck.examSections) ? deck.examSections.slice() : [],
      cards: deck.cards.map(cardForServer)
    };
  }

  /** The signed-out library: names and counts only, never card data. */
  function cacheSummaries() {
    state.cache = state.decks.map((d) => {
      const folders = deckFolderCounts(d);
      return {
        id: d.id,
        name: d.name,
        subject: d.subject || '',
        track: deckTrack(d.track),
        cardCount: d.cards.length,
        chapterCount: folders.n,
        examCount: folders.m,
        missedCount: d.cards.filter((c) => c.misses > 0).length,
        dueCount: d.cards.filter(dueNow).length
      };
    });
  }

  /** Save the current copy, then mirror it to the server when this user owns it. */
  function touchDeck(deck) {
    cacheSummaries();
    saveState();
    if (isOwner(deck)) pushDeck(deck);
  }

  // One chain per deck keeps two quick edits from arriving out of order.
  const pushChains = new Map();

  function pushDeck(deck) {
    if (!session.user || !isOwner(deck)) return Promise.resolve(false);
    const previous = pushChains.get(deck.id) || Promise.resolve(true);
    const task = previous
      .then(() => {
        const sent = toServer(deck);
        return api('PUT', '/api/decks/' + encodeURIComponent(deck.id), sent).then((data) => {
          // Adopt the server-cleaned card keys only when no newer local edit is waiting.
          if (data && data.deck && state.decks.indexOf(deck) !== -1 &&
              JSON.stringify(toServer(deck)) === JSON.stringify(sent)) {
            Object.assign(deck, fromServer(data.deck));
          }
          return true;
        });
      })
      .catch((e) => {
        if (!handleAuthError(e)) toast(t('Could not save to the server · try again'));
        return false;
      });
    pushChains.set(deck.id, task);
    task.then(() => { if (pushChains.get(deck.id) === task) pushChains.delete(deck.id); });
    return task;
  }

  async function pushDelete(deck) {
    if (!session.user) return false;
    try {
      await api('DELETE', '/api/decks/' + encodeURIComponent(deck.id));
      return true;
    } catch (e) {
      if (!handleAuthError(e)) toast(t('Could not remove it from the server · try again'));
      return false;
    }
  }

  async function pullDecks() {
    const data = await api('GET', '/api/decks');
    state.decks = (data.decks || []).map(fromServer);
    cacheSummaries();
    saveState();
  }

  async function pullDemoDecks() {
    const data = await api('GET', '/api/decks');
    state.decks = (data.decks || []).map(fromServer);
    cacheSummaries();
    saveState();
    saveOfflineDecks(state.decks);
    demoEvent('demo_started');
  }

  /** First sign-in takes ownership of decks made before signing up. */
  async function migrateLegacyDecks() {
    loadLegacyDecks();
    if (!legacyDecks.length) return;
    const pending = legacyDecks.slice();
    let moved = 0;
    for (const d of pending) {
      d.ownerId = session.user.id;
      const ok = await pushDeck(d);
      if (!ok) break;
      moved += 1;
    }
    if (moved === pending.length) {
      legacyDecks = [];
      try { localStorage.removeItem(LEGACY_KEY); } catch (e) { /* ignore */ }
    } else {
      legacyDecks = pending.slice(moved);
    }
    if (moved) {
      toast(t(moved === 1 ? 'Moved 1 deck into your account' : 'Moved {n} decks into your account', { n: moved }), undefined, undefined, 'ok');
    }
  }

  /** Move the visitor's local schedule into the new account, once. */
  async function mergeDemoProgress(wasGuest) {
    if (!wasGuest) return;
    const rows = [];
    Object.keys(demoState.progress).forEach((deckId) => {
      Object.keys(demoState.progress[deckId]).forEach((key) => {
        const p = demoState.progress[deckId][key];
        rows.push({
          deckId: deckId, key: key,
          misses: p.misses || 0, due: p.due, interval: p.interval || 0,
          reps: p.reps || 0, lastAt: p.lastAt || Date.now()
        });
      });
    });
    if (!rows.length && !demoState.days.length) return;
    try {
      const result = await api('POST', '/api/demo/merge', {
        progress: rows, days: demoState.days
      });
      // Only clear what the server actually accepted. If an existing FSRS row
      // or an invalid local row was skipped, keep the local progress so a
      // retry or the next sign-in does not discard it.
      if (rows.length === 0 || result.merged === rows.length) {
        demoState = emptyDemo();
        saveDemo();
        demoEvent('demo_progress_merged');
        if (result.merged) {
          toast(t('Moved {n} demo card(s) into your account', { n: result.merged }), undefined, undefined, 'ok');
        }
      } else {
        toast(t('Some demo progress could not be merged · it is still saved on this device'));
      }
      if (session.user && result.streak) session.user.streak = result.streak;
    } catch (e) {
      // Never clear local progress on failure: the visitor can retry by signing in again.
      toast(t('Could not move demo progress · it is still saved on this device'));
    }
  }

  async function afterSignIn(next) {
    clearOfflineDecks();
    await migrateLegacyDecks();
    try {
      await pullDecks();
    } catch (e) {
      if (!handleAuthError(e)) toast(t('Signed in, but the deck list could not load'));
    }
    route = { name: 'decks', deckId: null };
    study = null;
    clearStudyResume();
    onboarding.completed = true;
    onboardingReplay = false;
    saveOnboarding();
    updateAccountUI();
    render();
    toast(t('Signed in as {email}', { email: session.user.email }), undefined, undefined, 'ok');
    if (next) window.location.replace(next);
  }

  function updateAccountUI() {
    const btn = $('#account-btn');
    if (!btn) return;
    btn.hidden = false;
    const label = $('#account-btn-label');
    if (label) label.textContent = session.user ? session.user.email.split('@')[0] : t('Account');
    btn.title = session.user ? t('Signed in as {email}', { email: session.user.email }) : t('Sign in or create an account');
    document.querySelectorAll('[data-account-only]').forEach((el) => { el.hidden = !session.user; });
    document.querySelectorAll('[data-signed-out]').forEach((el) => { el.hidden = !!session.user; });
    const summary = $('#account-summary');
    if (summary) {
      summary.hidden = !session.user;
      summary.textContent = session.user ? session.user.email : '';
    }
    const teacher = isTeacher();
    const roleMenu = $('#role-menu-label');
    if (roleMenu) roleMenu.textContent = t(teacher ? 'Switch to student' : 'Switch to teacher');
    const role = $('#account-role');
    if (role) role.textContent = t(teacher ? 'Teacher' : 'Student');
    const roleBtn = $('#role-toggle-btn');
    if (roleBtn) roleBtn.textContent = t(teacher ? 'Switch to student' : 'Switch to teacher');
    updateStreakPill();
  }

  function setNavActive(name) {
    const activeAction = name === 'settings' ? 'settings' : `mobile-${name}`;
    document.querySelectorAll('.mobile-nav, .desktop-nav').forEach((nav) => {
      nav.querySelectorAll('button').forEach((b) => {
        const active = b.getAttribute('data-action') === activeAction;
        b.classList.toggle('on', active);
        if (active) b.setAttribute('aria-current', 'page');
        else b.removeAttribute('aria-current');
      });
    });
  }

  /* ----------------------------------------------------------------- theme */

  const THEMES = [
    { id: 'gold', name: 'Starlight' },
    { id: 'light', name: 'Dawn' },
    { id: 'midnight', name: 'Night' }
  ];
  const THEME_COLORS = { gold: '#0b0d1a', light: '#f5f4ef', midnight: '#05060f' };

  function applyTheme() {
    const theme = THEMES.some((x) => x.id === state.prefs.theme) ? state.prefs.theme : 'gold';
    document.documentElement.setAttribute('data-theme', theme);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', THEME_COLORS[theme]);
  }

  function cycleTheme(btn) {
    if (themeBusy) return;
    const current = document.documentElement.getAttribute('data-theme') || 'gold';
    const next = current === 'light' ? 'gold' : 'light';
    const commit = () => {
      state.prefs.theme = next;
      saveState();
      applyTheme();
    };
    const rect = btn.getBoundingClientRect();
    const x = rect.left + rect.width / 2;
    const y = rect.top + rect.height / 2;
    const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)) + 2;
    const overlay = document.createElement('div');
    overlay.className = 'reveal theme-reveal';
    overlay.setAttribute('data-theme', next);
    overlay.setAttribute('aria-hidden', 'true');
    overlay.inert = true;
    const clouds = document.querySelector('.clouds');
    const sky = document.querySelector('#sky');
    const comet = document.querySelector('.comet');
    if (clouds) {
      const cloudClone = clouds.cloneNode(true);
      Array.from(clouds.children).forEach((child, i) => {
        const cs = getComputedStyle(child);
        if (cloudClone.children[i]) {
          cloudClone.children[i].style.transform = cs.transform;
          cloudClone.children[i].style.opacity = cs.opacity;
        }
      });
      overlay.appendChild(cloudClone);
    }
    if (sky) overlay.appendChild(sky.cloneNode(true));
    if (comet) overlay.appendChild(comet.cloneNode(true));
    const inner = document.createElement('div');
    inner.className = 'theme-reveal-content';
    inner.style.transform = `translateY(${-window.scrollY}px)`;
    inner.appendChild(document.querySelector('.wrap').cloneNode(true));
    overlay.appendChild(inner);
    overlay.querySelectorAll('[id]').forEach((el) => el.removeAttribute('id'));
    overlay.style.clipPath = `circle(0px at ${x}px ${y}px)`;
    document.body.appendChild(overlay);
    themeBusy = true;
    let started = null;
    const ease = (v) => v < 0.5 ? 4 * v * v * v : 1 - Math.pow(-2 * v + 2, 3) / 2;
    const step = (now) => {
      if (started === null) started = now;
      const k = Math.min(1, (now - started) / 750);
      overlay.style.clipPath = `circle(${(radius * ease(k)).toFixed(1)}px at ${x}px ${y}px)`;
      if (k < 1) requestAnimationFrame(step);
      else { commit(); overlay.remove(); themeBusy = false; }
    };
    requestAnimationFrame(step);
  }

  /* ---------------------------------------------------------------- streak */

  // Milestones are lengths of a run, not scores. Names stay client-side so the
  // roll can be localized; server history and freeze rules are unchanged.
  // Six lengths of a run. The server already uses these thresholds; only the
  // names and the drawing live here, so existing streak history stays valid.
  const STREAK_STAGES = [
    { key: 'nebula', name: 'Nebula', ar: 'سديم', min: 1, max: 2, range: 'Day 1', desc: 'Loose dust. Nothing has lit yet.' },
    { key: 'protostar', name: 'Protostar', ar: 'نجم وليد', min: 3, max: 6, range: 'Day 3', desc: 'Dust pulls inward around a first bright point.' },
    { key: 'star', name: 'Star', ar: 'نجم', min: 7, max: 13, range: 'Day 7', desc: 'It ignites. Earns your first spare mark.' },
    { key: 'giant', name: 'Giant', ar: 'عملاق', min: 14, max: 29, range: 'Day 14', desc: 'It swells, and a planet starts to orbit.' },
    { key: 'pulsar', name: 'Pulsar', ar: 'نجم نابض', min: 30, max: 99, range: 'Day 30', desc: 'Small, dense, and firing beams across the sky.' },
    { key: 'supernova', name: 'Supernova', ar: 'مستعر أعظم', min: 100, max: Infinity, range: 'Day 100', desc: 'The whole star lets go. Rare, and it should feel like it.' }
  ];

  const streakStage = (count) => {
    if (!count || count < 1) return null;
    return STREAK_STAGES.find((s) => count >= s.min && count <= s.max) || null;
  };
  const nextStreakStage = (count) => {
    const stage = streakStage(count);
    if (!stage) return STREAK_STAGES[0];
    return STREAK_STAGES[STREAK_STAGES.indexOf(stage) + 1] || null;
  };
  const userStreak = () => (session.user && session.user.streak) || null;

  // Each stage is drawn in the same 160-unit sky. The star point is a single
  // reusable definition in index.html, so it stays identical at every size.
  const STAR_ART = {
    none: '<ellipse cx="80" cy="80" rx="64" ry="34" fill="none" stroke="var(--star-dim)" stroke-width="1.5" stroke-dasharray="3 6" transform="rotate(-20 80 80)"/><circle cx="52" cy="92" r="2" fill="var(--star-muted)"/><circle cx="66" cy="74" r="3" fill="var(--star-muted)"/><circle cx="84" cy="86" r="2" fill="var(--star-muted)"/><circle cx="98" cy="68" r="2.5" fill="var(--star-muted)"/><circle cx="110" cy="84" r="1.5" fill="var(--star-muted)"/><circle cx="74" cy="100" r="1.5" fill="var(--star-muted)"/><circle cx="122" cy="62" r="1.5" fill="var(--star-muted)"/>',
    nebula: '<ellipse cx="80" cy="80" rx="64" ry="34" fill="none" stroke="var(--star-dim)" stroke-width="1.5" stroke-dasharray="3 6" transform="rotate(-20 80 80)"/><circle cx="52" cy="92" r="2" fill="var(--muted)"/><circle cx="66" cy="74" r="3" fill="var(--muted)"/><circle cx="84" cy="86" r="2" fill="var(--muted)"/><circle cx="98" cy="68" r="2.5" fill="var(--gold)"/><circle cx="110" cy="84" r="1.5" fill="var(--muted)"/><circle cx="74" cy="100" r="1.5" fill="var(--muted)"/><circle cx="122" cy="62" r="1.5" fill="var(--muted)"/><circle cx="40" cy="104" r="1.5" fill="var(--muted)"/>',
    protostar: '<circle cx="80" cy="80" r="62" fill="none" stroke="var(--star-dim)" stroke-width="1.5" stroke-dasharray="2 6"/><circle cx="80" cy="80" r="36" fill="none" stroke="var(--star-muted)" stroke-width="1.5" stroke-dasharray="2 5"/><circle cx="80" cy="80" r="8" fill="var(--gold)"/><circle cx="34" cy="62" r="2" fill="var(--muted)"/><circle cx="130" cy="96" r="2" fill="var(--muted)"/><circle cx="96" cy="124" r="2" fill="var(--muted)"/>',
    star: '<circle cx="80" cy="80" r="40" fill="none" stroke="var(--star-dim)" stroke-width="1.5"/><use href="#hifz-star-point" fill="var(--gold)" transform="translate(80 80) scale(.8)"/><circle cx="80" cy="80" r="6" fill="var(--white-gold)"/>',
    giant: '<ellipse cx="80" cy="80" rx="68" ry="22" fill="none" stroke="var(--orbit)" stroke-width="1.5" transform="rotate(-20 80 80)"/><circle cx="80" cy="80" r="36" fill="var(--gold)"/><circle cx="80" cy="80" r="22" fill="var(--gold-soft)"/><circle cx="80" cy="80" r="9" fill="var(--white-gold)"/><circle cx="142" cy="57" r="4" fill="var(--orbit)"/>',
    pulsar: '<circle cx="80" cy="80" r="24" fill="none" stroke="var(--star-muted)" stroke-width="1.5" stroke-dasharray="2 5"/><g transform="rotate(28 80 80)"><path d="M80 80L73 6H87Z" fill="var(--orbit)"/><path d="M80 80L73 154H87Z" fill="var(--orbit)"/></g><use href="#hifz-star-point" fill="var(--text)" transform="translate(80 80) scale(.4)"/><circle cx="80" cy="80" r="8" fill="var(--text)"/>',
    supernova: '<circle cx="80" cy="80" r="70" fill="none" stroke="var(--burst)" stroke-width="2"/><circle cx="80" cy="80" r="52" fill="none" stroke="var(--gold)" stroke-width="1.5" stroke-dasharray="3 5"/><use href="#hifz-star-point" fill="var(--burst)" transform="translate(80 80) rotate(45) scale(1.2)"/><use href="#hifz-star-point" fill="var(--gold)" transform="translate(80 80) scale(1.5)"/><circle cx="80" cy="80" r="15" fill="var(--white-gold)"/><circle cx="22" cy="40" r="2.5" fill="var(--gold)"/><circle cx="140" cy="118" r="2.5" fill="var(--burst)"/><circle cx="128" cy="26" r="2" fill="var(--text)"/><circle cx="30" cy="128" r="2" fill="var(--text)"/>'
  };
  const starStageSvg = (key, cls) => {
    const stage = STREAK_STAGES.find((s) => s.key === key);
    const label = stage ? t(stage.name) : t('Study star');
    return `<svg class="${cls || 'star-art'}" viewBox="0 0 160 160" role="img" aria-label="${esc(label)}">${STAR_ART[key] || STAR_ART.none}</svg>`;
  };

  let lastStreakStage = null;
  let streakGlowTimer = null;

  /** Paint the topbar pill; pulse (and toast) when the milestone changed. */
  function updateStreakPill() {
    const pill = $('#streak-pill');
    const streak = userStreak();
    if (!pill) return;
    if (!streak) { pill.hidden = true; pill.removeAttribute('data-stage'); lastStreakStage = null; return; }
    pill.hidden = false;
    const stage = streakStage(streak.count);
    const countEl = pill.querySelector('#streak-pill-count');
    if (countEl) countEl.textContent = streak.count;

    const key = stage ? stage.key : 'none';
    pill.setAttribute('data-stage', key);
    if (lastStreakStage !== null && lastStreakStage !== key) {
      clearTimeout(streakGlowTimer);
      pill.classList.remove('streak-glow');
      void pill.offsetWidth;               // restart the animation from frame one
      pill.classList.add('streak-glow');
      streakGlowTimer = setTimeout(() => pill.classList.remove('streak-glow'), 1400);
      if (stage) {
        const old = STREAK_STAGES.findIndex((s) => s.key === lastStreakStage);
        const neu = STREAK_STAGES.findIndex((s) => s.key === key);
        if (old !== -1 && neu > old) toast(t('You reached {stage}', { stage: t(stage.name) }));
        else if (old !== -1 && neu < old) toast(t('Your run dropped to {stage}', { stage: t(stage.name) }));
      }
    }
    lastStreakStage = key;
  }

  /** Real study days from the same history the heatmap reads, grouped by
   *  calendar month. Months without a recorded day are never drawn. */
  function streakMonthsHtml(streak) {
    const history = streak && streak.history;
    const days = history && Array.isArray(history.days) ? history.days.slice() : [];
    const frozen = history && Array.isArray(history.frozen) ? history.frozen.slice() : [];
    const activity = (history && history.activity) || {};
    // An older server sends only the week; map it the way the heatmap falls back.
    if (!history && Array.isArray(streak && streak.week)) {
      streak.week.forEach((d) => {
        if (d.state === 'done') days.push(d.day);
        else if (d.state === 'frozen') frozen.push(d.day);
      });
    }
    const studied = new Set(days);
    const frozenSet = new Set(frozen);
    if (!studied.size && !frozenSet.size) {
      return `<p class="roll-map-empty">${t('No study days recorded yet.')}</p>`;
    }

    const locale = isAr() ? 'ar-u-nu-arab' : 'en-u-nu-arab';
    const today = new Date();
    today.setHours(12, 0, 0, 0);
    const keyOf = (d) => [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-');
    const todayKey = keyOf(today);

    const months = new Map();
    [...studied, ...frozenSet].forEach((key) => {
      const [y, m] = key.split('-').map(Number);
      const mk = y + '-' + String(m - 1).padStart(2, '0');
      if (!months.has(mk)) months.set(mk, { year: y, month: m - 1 });
    });

    // Most recent month first, like the rest of the roll.
    const groups = [...months.entries()].sort((a, b) => (a[0] < b[0] ? 1 : -1));
    return `<div class="roll-months">${groups.map(([, g]) => {
      const first = new Date(g.year, g.month, 1, 12);
      const total = new Date(g.year, g.month + 1, 0).getDate();
      const label = first.toLocaleDateString(locale, { month: 'long', year: 'numeric' });
      const pads = Array.from({ length: first.getDay() }, () => '<span class="roll-map-pad" aria-hidden="true"></span>').join('');
      let cells = '';
      for (let d = 1; d <= total; d += 1) {
        const date = new Date(g.year, g.month, d, 12);
        const key = keyOf(date);
        const n = activity[key] || 0;
        const future = date > today;
        const level = future ? 'future'
          : frozenSet.has(key) ? 'frozen'
            : studied.has(key) ? (n >= 10 ? 'l4' : n >= 4 ? 'l3' : 'l2')
              : n > 0 ? 'l1' : 'empty';
        const status = future ? t('Not yet')
          : frozenSet.has(key) ? t('Spare mark used')
            : studied.has(key) ? t('Studied')
              : n > 0 ? t('Studied') : t('No study');
        const text = date.toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' }) + ' · ' + status;
        cells += `<span class="roll-map-cell ${level}${key === todayKey ? ' today' : ''}" role="img" aria-label="${esc(text)}" title="${esc(text)}"></span>`;
      }
      return `<section class="roll-month">
        <h3 class="roll-month-name">${esc(label)}</h3>
        <div class="roll-month-grid">${pads}${cells}</div>
      </section>`;
    }).join('')}</div>`;
  }

  /** The study roll dialog: the current star, its months, and the stages ahead. */
  function openStreakDialog() {
    const streak = userStreak() || { count: 0, freezes: 0, week: [], studiedToday: false };
    const count = streak.count || 0;
    const cur = streakStage(count);
    const next = nextStreakStage(count);

    const hero = $('#streak-dialog-hero');
    if (hero) {
      const left = next ? Math.max(1, next.min - count) : 0;
      hero.innerHTML = `
        <div class="roll-hero-art${count ? '' : ' is-empty'}">${starStageSvg(cur ? cur.key : 'none', 'star-art roll-hero-star')}</div>
        <div class="roll-hero-name${count ? '' : ' is-empty'}">${cur ? t(cur.name) : t('No star yet')}</div>
        ${count
          ? `<div class="roll-hero-count">${dayCount(count)}</div>${next ? `<p class="roll-hero-next">${dayCount(left)} ${t('until')} ${t(next.name)}</p>` : ''}`
          : `<p class="roll-hero-next">${t('Study today and the dust starts to gather into a nebula. A 7-day run earns a spare mark.')}</p>`}`;
    }

    const map = $('#streak-dialog-map');
    if (map) map.innerHTML = streakMonthsHtml(streak);

    const box = $('#streak-stages');
    if (box) {
      box.innerHTML = `<ol class="stage-timeline">${STREAK_STAGES.map((st) => {
        const isCur = cur === st;
        const reached = count >= st.min;
        return `
          <li class="stage-node${isCur ? ' current' : ''}${reached ? ' reached' : ''}">
            <span class="stage-node-dot" aria-hidden="true"></span>
            ${starStageSvg(st.key, 'star-art stage-art')}
            <div class="stage-body">
              <div class="stage-day">${t(st.range)}</div>
              <div class="stage-name">${t(st.name)}${isCur ? `<span class="stage-badge">${t('Current')}</span>` : ''}</div>
              ${isAr() ? '' : `<div class="stage-ar" lang="ar" dir="rtl">${st.ar}</div>`}
              <div class="stage-desc">${t(st.desc)}</div>
            </div>
          </li>`;
      }).join('')}</ol>
        <div class="star-rules">
          <div><h3>${t('Miss a day')}</h3><p>${t('The star cools one stage for each unprotected miss. A single miss never destroys it.')}</p></div>
          <div><h3>${t('Spare marks')}</h3><p>${t('Every 7-day run earns one. It covers a missed day and the star keeps its stage.')}</p></div>
          <div><h3>${t('Two misses in a row')}</h3><p>${t('It cools again. Enough misses scatter it back to a nebula, ready to gather. Your longest streak stays on the roll.')}</p></div>
        </div>`;
    }
    const dialog = $('#streak-dialog');
    if (dialog) {
      dialog.showModal();
      dialog.scrollTop = 0;
      const heading = dialog.querySelector('h2');
      if (heading) {
        heading.setAttribute('tabindex', '-1');
        heading.focus({ preventScroll: true });
      }
    }
  }

  /* --------------------------------------------------------------- sign in */

  /** Every deck action needs a live account; the server enforces it too. */
  function requireAuth() {
    if (session.user) return true;
    toast(t('Sign in to use your decks'));
    openAuth('login');
    return false;
  }

  function safeAuthNext(value) {
    if (!value) return '';
    try {
      const target = new URL(value, location.href);
      if (target.origin !== location.origin) return '';
      if (target.pathname !== '/checkout.html' && target.pathname !== '/checkout') return '';
      return target.pathname + target.search;
    } catch (e) { return ''; }
  }

  function openAuth(mode, next) {
    if (!session.online) {
      toast(t('Connect to the internet to create an account or sign in.'));
      recheckServer();
      return;
    }
    authMode = mode === 'signup' ? 'signup' : 'login';
    authNext = safeAuthNext(next || '');
    const signup = authMode === 'signup';
    $('#auth-title').textContent = t(signup ? 'Create account' : 'Sign in or create an account');
    $('#auth-submit').textContent = t(signup ? 'Create account' : 'Continue');
    $('#auth-password').autocomplete = signup ? 'new-password' : 'current-password';
    $('#auth-error').hidden = true;
    authDialog.showModal();
    setTimeout(() => $('#auth-email').focus(), 30);
  }

  function openLocked() {
    demoEvent('locked_item_tapped');
    route = { name: 'subscribe', deckId: null };
    render();
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  function openAccount() {
    if (!session.user) { openAuth('login'); return; }
    $('#account-email').textContent = session.user.email;
    updateAccountUI();
    accountDialog.showModal();
  }

  async function signOut() {
    let cleared = false;
    try { await api('POST', '/api/logout', {}); cleared = true; } catch (e) { /* offline */ }
    session.user = null;
    study = null;
    clearStudyResume();
    state.prefs.role = 'student';
    cacheSummaries();              // keep names + counts for the locked library
    state.decks = [];
    if (accountDialog.open) accountDialog.close();
    route = { name: 'decks', deckId: null };
    saveState();
    clearDemo();
    if (session.online) {
      try { await pullDemoDecks(); } catch (e) { /* keep the locked screen */ }
    }
    updateAccountUI();
    render();
    toast(cleared
      ? t('Signed out · sign back in to study')
      : t('Signed out locally · server unreachable, so the cookie may still be active'));
  }

  /** The session is gone or was rejected: drop live data, keep the locked list. */
  async function lockLibrary(message) {
    session.user = null;
    study = null;
    clearStudyResume();
    state.prefs.role = 'student';
    cacheSummaries();
    state.decks = [];
    route = { name: 'decks', deckId: null };
    saveState();
    clearDemo();
    if (session.online) {
      try { await pullDemoDecks(); } catch (e) { /* keep the locked screen */ }
    }
    updateAccountUI();
    render();
    toast(message || t('Session expired · sign in again'));
  }

  /** Returns true when a failed request was actually an expired session. */
  function handleAuthError(e) {
    if (!e || e.status !== 401) return false;
    lockLibrary(t('Session expired · sign in again'));
    return true;
  }

  const getDeck = (id) => state.decks.find((d) => d.id === id) || null;
  const getCard = (deck, id) => deck.cards.find((c) => c.id === id) || null;

  /** Normalise any card (typed, imported, or from the server) into the full shape. */
  function normalizeCard(c) {
    const src = c || {};
    const type = cardType(src);
    // `key` is the server's stable identity. Prompts, full cards, exports and
    // study history all refer to the same value. Imported keys are sanitised
    // here before they reach HTML attributes or object lookups.
    const proposedKey = String(src.key || src.id || '');
    const key = isSafeKey(proposedKey) ? proposedKey : uid();
    const card = {
      id: key,
      key: key,
      type: type,
      q: String(src.q != null ? src.q : ''),
      a: String(src.a != null ? src.a : ''),
      why: String(src.why != null ? src.why : '')
    };
    if (src.explanationSource === 'ai') card.explanationSource = 'ai';

    const img = safeImageUrl(src.img);
    if (img) card.img = img;

    const section = cleanSectionName(src.section);
    if (section) card.section = section;

    if (type === 'basic') {
      const rawItems = Array.isArray(src.items) ? src.items : [];
      const items = rawItems
        .map((x) => String(x == null ? '' : x).trim())
        .filter(Boolean);
      if (items.length) {
        card.items = items;
        // "required" is only kept when it is stricter than naming every item.
        const needed = parseInt(src.required, 10);
        if (Number.isFinite(needed) && needed > 0 && needed < items.length) card.required = needed;
        card.a = items.join('\n');
      } else if (src.itemCount) {
        // A list prompt only says how many items to name; the items themselves
        // arrive when the student checks their answer.
        card.itemCount = parseInt(src.itemCount, 10) || 0;
        const needed = parseInt(src.required, 10);
        if (Number.isFinite(needed) && needed > 0) card.required = needed;
      }
    }

    if (type === 'tf') {
      // Accept true/false written any of the obvious ways. Anything that is not
      // clearly false is treated as true, so a stray value never silently
      // inverts the answer the teacher meant.
      if (src.prompt) {
        card.prompt = true;
        card.a = '';
      } else {
        const raw = String(src.a == null ? '' : src.a).trim().toLowerCase();
        card.a = FALSE_WORDS.indexOf(raw) !== -1 ? 'false' : 'true';
      }
    }

    if (type === 'mcq') {
      const raw = Array.isArray(src.choices)
        ? src.choices
        : (Array.isArray(src.a) ? src.a : []);
      card.choices = raw.map((x) => String(x == null ? '' : x));
      if (src.prompt && (src.correct == null || src.correct === '')) {
        // The correct slot is deliberately absent until the student answers.
        card.prompt = true;
        card.correct = null;
        card.a = '';
      } else {
        // Clamp to a real option. An out-of-range index would leave `a` empty
        // and make every answer wrong, so it falls back to the first choice.
        const correct = parseInt(src.correct, 10);
        card.correct = Number.isFinite(correct) && correct >= 0 && correct < card.choices.length
          ? correct
          : 0;
        // Keep the reference answer in `a` so exports, search and older builds
        // still show something sensible.
        card.a = card.choices[card.correct] != null ? card.choices[card.correct] : '';
      }
    }

    if (type === 'match') {
      // Accept both the stored shape (left/right/match) and the author shorthand
      // (pairs: [{ l, r }]). `match[i]` is the right-column slot belonging to
      // left[i]; the server shuffles the right column and remaps it on save.
      const trimPhrase = (v) => String(v == null ? '' : v).trim().slice(0, 500);
      let left = Array.isArray(src.left) ? src.left.map(trimPhrase) : null;
      let right = Array.isArray(src.right) ? src.right.map(trimPhrase) : null;
      let match = Array.isArray(src.match) ? src.match.map((x) => parseInt(x, 10)) : null;
      if ((!left || !right || !match) && Array.isArray(src.pairs)) {
        left = [];
        right = [];
        match = [];
        src.pairs.forEach((p) => {
          const l = trimPhrase(p && (p.l != null ? p.l : p.left));
          const r = trimPhrase(p && (p.r != null ? p.r : p.right));
          if (!l || !r) return;
          left.push(l);
          right.push(r);
          match.push(right.length - 1);
        });
      }
      const n = left && left.length;
      const unique = (arr) => new Set(arr.map((x) => x.toLowerCase())).size === arr.length;
      const valid = n >= 2 && n <= MAX_MATCH_PAIRS && right && right.length === n &&
        match && match.length === n && left.every(Boolean) && right.every(Boolean) &&
        unique(left) && unique(right) && new Set(match).size === n &&
        match.every((v) => Number.isInteger(v) && v >= 0 && v < n);
      if (!valid) {
        // A malformed match card is still readable as a plain question.
        card.type = 'basic';
      } else {
        card.left = left;
        card.right = right;
        card.match = match;
        if (!card.a.trim()) {
          card.a = left.map((l, i) => l + ' \u2192 ' + right[match[i]]).join('\u061b ');
        }
      }
    }

    if (LEVELS.indexOf(src.level) !== -1) card.level = src.level;
    card.difficulty = cardDifficulty(src);
    if (src.conceptId) card.conceptId = String(src.conceptId).slice(0, 240);
    card.retrieval = ['recall', 'recognition', 'discrimination'].includes(src.retrieval)
      ? src.retrieval
      : (card.type === 'basic' ? 'recall' : (card.type === 'match' ? 'discrimination' : 'recognition'));
    card.promptKind = ['fact', 'explanation', 'application', 'procedure', 'list'].includes(src.promptKind)
      ? src.promptKind
      : (isListCard(card) ? 'list' : 'fact');
    if (src.exam) card.exam = true;

    if (src.misses) card.misses = parseInt(src.misses, 10) || 0;
    const dueNum = parseInt(src.due, 10);
    if (Number.isFinite(dueNum)) card.due = dueNum;
    if (src.interval) card.interval = parseInt(src.interval, 10) || 0;
    if (src.reps) card.reps = parseInt(src.reps, 10) || 0;
    if (src.lastAt) card.lastAt = finiteNumber(src.lastAt, 0);
    if (src.stability) card.stability = finiteNumber(src.stability, 0);
    if (src.memoryDifficulty) card.memoryDifficulty = finiteNumber(src.memoryDifficulty, 5);
    if (src.model) card.model = src.model;
    if (src.lastRating) card.lastRating = src.lastRating;
    return card;
  }

  /** Read the pre-account localStorage library, if it is still there. */
  function loadLegacyDecks() {
    if (legacyDecks.length) return;
    try {
      const raw = localStorage.getItem(LEGACY_KEY);
      if (!raw) return;
      const data = JSON.parse(raw);
      if (!data || !Array.isArray(data.decks)) return;
      legacyDecks = data.decks
        .filter((d) => d && !d.seeded)
        .map((d) => ({
          id: d.id || uid(),
          name: String(d.name || t('Untitled deck')),
          subject: String(d.subject || ''),
          author: String(d.author || ''),
          description: String(d.description || ''),
          deckVersion: d.deckVersion || 1,
          price: d.price || '',
          changes: d.changes || '',
          allowExport: d.allowExport !== false,
          ownerId: null,
          sections: deckSections({
            sections: Array.isArray(d.sections) ? d.sections : [],
            cards: (Array.isArray(d.cards) ? d.cards : []).map(normalizeCard)
          }),
          cards: (Array.isArray(d.cards) ? d.cards : []).map(normalizeCard)
        }));
    } catch (e) {
      console.warn('Could not read the old local library', e);
    }
  }

  /** Is there enough here to actually study? Returns an error string, or ''. */
  function cardProblem(card, opts) {
    const listMode = !!(opts && opts.listMode);
    if (cardType(card) === 'basic') {
      if (!card.q.trim()) return t('The question cannot be empty.');
      if (listMode) {
        const items = card.items || [];
        if (items.length < 2) return t('List at least two items, one per line.');
        return '';
      }
      if (!card.a.trim()) return t('The answer cannot be empty.');
      return '';
    }
    if (cardType(card) === 'tf') {
      if (!card.q.trim()) return t('Write the statement first.');
      return '';
    }
    if (cardType(card) === 'match') {
      const left = card.left || [];
      const right = card.right || [];
      const map = card.match || [];
      if (left.length < 2) return t('Add at least two pairs of phrases.');
      if (left.length > MAX_MATCH_PAIRS) return t('A connect card can have at most eight pairs.');
      if (left.length !== right.length || map.length !== left.length ||
          left.some((x) => !String(x).trim()) || right.some((x) => !String(x).trim())) {
        return t('Fill in both sides of every pair.');
      }
      const unique = (arr) => new Set(arr.map((x) => String(x).trim().toLowerCase())).size === arr.length;
      if (!unique(left) || !unique(right)) return t('Each phrase must be used only once.');
      if (map.some((v) => !Number.isInteger(v) || v < 0 || v >= right.length) ||
          new Set(map).size !== map.length) {
        return t('Fill in both sides of every pair.');
      }
      return '';
    }
    // mcq
    if (!card.q.trim()) return t('The question cannot be empty.');
    const filled = card.choices.filter((c) => c.trim());
    if (filled.length < 2) return t('Give at least two answer choices.');
    if (card.choices.some((c, i) => i < 4 && !c.trim())) return t('Fill in all four choices, or clear the ones you do not need.');
    if (!card.choices[card.correct] || !card.choices[card.correct].trim()) {
      return t('Tap the circle next to the correct answer.');
    }
    return '';
  }

  const app = $('#app');
  const cardDialog = $('#card-dialog');
  const deckDialog = $('#deck-dialog');
  const authDialog = $('#auth-dialog');
  const accountDialog = $('#account-dialog');
  const streakDialog = $('#streak-dialog');
  const yearDialog = $('#year-dialog');
  const demoDialog = $('#demo-dialog');

  let themeBusy = false;

  function closeAccountMenu(returnFocus) {
    const menu = $('#account-dropdown');
    const btn = $('#account-btn');
    if (!menu || !btn) return;
    const wasOpen = !menu.hidden;
    menu.hidden = true;
    btn.setAttribute('aria-expanded', 'false');
    if (returnFocus && wasOpen) btn.focus({ preventScroll: true });
  }

  function toggleAccountMenu() {
    const menu = $('#account-dropdown');
    const btn = $('#account-btn');
    if (!menu || !btn) return;
    const open = menu.hidden;
    menu.hidden = !open;
    btn.setAttribute('aria-expanded', String(open));
    if (open) {
      const first = menu.querySelector('[role="menuitem"]:not([hidden])');
      if (first) first.focus({ preventScroll: true });
    }
  }

  /* ------------------------------------------------------------ card match */

  function normalize(s) {
    return HifzDigits.toWesternDigits(String(s == null ? '' : s))
      .toLowerCase()
      .replace(/[\u2018\u2019]/g, "'")
      .replace(/[^\p{L}\p{N}\s']/gu, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  /** Loose, encouraging comparison — never authoritative. */
  function compare(typed, correct) {
    const tn = normalize(typed);
    const c = normalize(correct);
    if (!tn) return null;
    if (tn === c) return { level: 'match', label: t('Looks right') };
    if (tn.length > 2 && (c.includes(tn) || tn.includes(c))) return { level: 'close', label: t('Close enough?') };

    const tw = new Set(tn.split(' ').filter(Boolean));
    const cw = c.split(' ').filter(Boolean);
    if (!cw.length) return { level: 'diff', label: t('Check the answer') };
    let hits = 0;
    cw.forEach((w) => { if (tw.has(w)) hits += 1; });
    const ratio = hits / cw.length;

    if (ratio >= 0.7) return { level: 'close', label: t('Mostly there') };
    return { level: 'diff', label: t('Different — judge for yourself') };
  }

  /* ------------------------------------------------------ list questions */

  /**
   * Split what the student typed into separate items. New lines, commas and
   * semicolons all separate, and leading numbers or bullets are stripped so
   * "1. ribosomes" and "ribosomes" count as the same answer.
   */
  function splitTypedList(text) {
    return String(text || '')
      .split(/[,;\n]+/)
      .map((s) => s.replace(/^\s*(?:[\d٠-٩۰-۹]+[.)]|[a-z][.)]|[-*\u2022])\s*/i, '').trim())
      .filter(Boolean);
  }

  /**
   * Expected items are written one per line, so a comma inside an item is kept.
   * Numbering and bullets are stripped so pasting a numbered list still works.
   */
  function splitItemLines(text) {
    return String(text || '')
      .split(/\r?\n/)
      .map((s) => s.replace(/^\s*(?:[\d٠-٩۰-۹]+[.)]|[a-z][.)]|[-*\u2022])\s*/i, '').trim())
      .filter(Boolean);
  }

  /** Does one typed fragment name this item? Loose on purpose; never authoritative. */
  function listItemMatches(fragment, item) {
    const typed = normalize(fragment);
    if (!typed) return false;

    // Students drop plurals constantly ("lysosome" for "lysosomes").
    const stripPlural = (w) => (w.length > 3 ? w.replace(/s$/, '') : w);
    const simplify = (s) => s.split(' ').map(stripPlural).join(' ');

    const alternatives = String(item).split('|').map((s) => normalize(s)).filter(Boolean);
    return alternatives.some((want) => {
      if (!want) return false;
      if (typed === want) return true;
      // One contains the other: "mitochondria" vs "the mitochondria".
      if (want.length > 2 && typed.includes(want)) return true;
      if (typed.length > 2 && want.includes(typed)) return true;
      // Same words, plural or not, in any order.
      if (simplify(typed) === simplify(want)) return true;
      const tw = new Set(typed.split(' ').map(stripPlural).filter(Boolean));
      const ww = want.split(' ').map(stripPlural).filter(Boolean);
      if (!ww.length) return false;
      let hits = 0;
      ww.forEach((w) => { if (tw.has(w)) hits += 1; });
      return hits / ww.length >= 0.7;
    });
  }

  /**
   * Compare the student's list against the expected items. Each typed fragment
   * is used at most once, so naming one item twice cannot cover two answers.
   */
  function checkList(card, typed) {
    const items = card.items || [];
    const fragments = splitTypedList(typed);
    const used = fragments.map(() => false);

    const results = items.map((item) => {
      const at = fragments.findIndex((frag, i) => !used[i] && listItemMatches(frag, item));
      if (at >= 0) {
        used[at] = true;
        return { item, found: true };
      }
      return { item, found: false };
    });

    const leftovers = fragments.filter((_, i) => !used[i]);
    const found = results.filter((r) => r.found).length;
    const required = card.required || items.length;

    return { results, leftovers, found, required, total: items.length };
  }


  const deckKey = (name, author) =>
    String(name || '').trim().toLowerCase() + '|' + String(author || '').trim().toLowerCase();


  /* ---------------------------------------------------------------- views */

  function deckSummary(deck, index) {
    const cards = Array.isArray(deck.cards) ? deck.cards : [];
    const demo = deck.demo || {};
    const chapters = demo.totalChapters != null ? demo.totalChapters
      : (cards.length ? deckSections(deck).length : (deck.chapterCount || 0));
    const exams = demo.totalExams != null ? demo.totalExams
      : (cards.length ? examYearList(deck).length : (deck.examCount || 0));
    const due = cards.length ? (isGuest() ? cards.filter(dueNow).length : dueCards(deck).length) : (deck.dueCount || 0);
    const mastered = cards.filter((c) => (c.reps || 0) > 0 && (c.misses || 0) === 0).length;
    const pct = cards.length ? Math.round((mastered / cards.length) * 100) : 0;
    const hues = [205, 150, 265, 30, 320, 230, 175, 15, 45];
    return { chapters, exams, due, pct, hue: hues[index % hues.length] };
  }

  /* ------------------------------------------------------ deck icon tiles */
  // One subject icon per deck, on a pale tile of its own hue. A deck without an
  // entry gets a monogram tile, so a new subject never borrows another's icon.
  const DECK_ICONS = {
    'كيمياء': {
      bg: '#E0ECF6', fg: '#245A86',
      icon: '<path d="M13 5h6M14 5v8L7 25a1.5 1.5 0 0 0 1.3 2h15.4a1.5 1.5 0 0 0 1.3-2L18 13V5M10.5 20h11"/><circle cx="14" cy="23.5" r=".8"/><circle cx="18.5" cy="22.5" r=".8"/>'
    },
    'أحياء': {
      bg: '#DFF5E9', fg: '#1F6B47',
      icon: '<path d="M10 4c0 12 12 12 12 24M22 4c0 12-12 12-12 24M11.5 8h9M13.5 12.5h5M13.5 19.5h5M11.5 24h9"/>'
    },
    'انجليزي': {
      bg: '#EAE0F6', fg: '#5B3A92',
      icon: '<path d="M4 23 10 8l6 15M6.2 18h7.6"/><circle cx="23" cy="19" r="4"/><path d="M27 15v8"/>'
    },
    'عربي': {
      bg: '#F4ECE1', fg: '#7A4E22',
      icon: '<text x="16" y="23" text-anchor="middle" font-family="-apple-system,BlinkMacSystemFont,\'Inter\',\'IBM Plex Sans Arabic\',\'Segoe UI\',sans-serif" font-weight="700" font-size="25" fill="currentColor" stroke="none">ض</text>'
    },
    'أدب': {
      bg: '#F6E0EF', fg: '#8E2F6B',
      icon: '<path d="M6 27c2-12 9-20 21-22-1 10-7 17-17 17M6 27 19 13M15 28h12"/>'
    },
    'فيزياء': {
      bg: '#E1E4F5', fg: '#35439A',
      icon: '<ellipse cx="16" cy="16" rx="12" ry="4.8"/><ellipse cx="16" cy="16" rx="12" ry="4.8" transform="rotate(60 16 16)"/><ellipse cx="16" cy="16" rx="12" ry="4.8" transform="rotate(120 16 16)"/><circle cx="16" cy="16" r="1.8" fill="currentColor"/>'
    },
    'تقنية المعلومات': {
      bg: '#E1EDF6', fg: '#2A5F7E',
      icon: '<rect x="4" y="5" width="24" height="17" rx="2"/><path d="M12 27h8M16 22v5"/><path d="m13 10-3 3 3 3M19 10l3 3-3 3"/>'
    },
    'التربية الإسلامية': {
      bg: '#E6F2E4', fg: '#2F5D34',
      icon: '<path d="M4.5 26h23"/><path d="M13.5 17.5C9.5 13.5 13.5 11 17 8c3.5 3 7.5 5.5 3.5 9.5M17 8V5.5"/><path d="M11.5 26V17.5h11V26M15 26v-3q0-2 2-3.5 2 1.5 2 3.5v3"/><path d="M6 26V12l1.75-3L9.5 12v14M5.25 15h4.25M7.75 9V7"/>'
    },
    'تاريخ': {
      bg: '#ECE9E1', fg: '#5F5745',
      icon: '<path d="M4 27h24M6 23h20"/><path d="M9 23V13M23 23V13"/><path d="M13 23v-6a3 3 0 0 1 6 0v6"/><path d="M6 13h20"/><path d="M8 13 16 6l8 7"/>'
    },
    'Thermodynamics': {
      bg: '#F7E2DB', fg: '#A03E22',
      icon: '<path d="M13 6a3 3 0 0 1 6 0v14a5 5 0 1 1-6 0V6Z"/><path d="M16 10v12"/><path d="M11 12h-2M11 16h-2"/>'
    },
    'الصخور النارية': {
      bg: '#EFE4E6', fg: '#7A3B45',
      icon: '<path d="M3 27h26"/><path d="M6 27l7-12h6l7 12"/><path d="M13 15h6"/><path d="M16 15V9"/><path d="M12 9c1-2-1-3 0-5M20 9c-1-2 1-3 0-5"/>'
    },
    'Sample · Spanish Basics': {
      bg: '#F8EED6', fg: '#8A5D0F',
      icon: '<path d="M5 6h22a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H14l-6 5v-5H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2Z"/><text x="16" y="18" text-anchor="middle" font-family="-apple-system,BlinkMacSystemFont,\'Inter\',\'IBM Plex Sans Arabic\',\'Segoe UI\',sans-serif" font-weight="700" font-size="13" fill="currentColor" stroke="none">ñ</text>'
    }
  };

  const normDeckName = (v) => String(v || '')
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .trim();

  function deckIconSpec(name) {
    const wanted = normDeckName(name);
    if (!wanted) return null;
    const keys = Object.keys(DECK_ICONS).sort((a, b) => b.length - a.length);
    const exact = keys.find((k) => normDeckName(k) === wanted);
    if (exact) return DECK_ICONS[exact];
    const part = keys.find((k) => wanted.includes(normDeckName(k)));
    return part ? DECK_ICONS[part] : null;
  }

  function deckIconHtml(name) {
    const spec = deckIconSpec(name);
    if (!spec) {
      const letters = [...(String(name || '').trim().replace(/^ال/, '') || '•')].slice(0, 2).join('');
      return `<span class="deck-glyph" aria-hidden="true"><span class="deck-glyph-letter">${esc(letters)}</span></span>`;
    }
    return `<span class="deck-glyph" aria-hidden="true" style="--tile-bg:${spec.bg};--tile-fg:${spec.fg}"><svg width="34" height="34" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${spec.icon}</svg></span>`;
  }

  /* ------------------------------------------------- Apple-style home bits */

  const startOfToday = () => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d.getTime();
  };

  function studiedTodayCount() {
    const from = startOfToday();
    return state.decks.reduce((n, d) =>
      n + (Array.isArray(d.cards) ? d.cards.filter((c) => (c.lastAt || 0) >= from).length : 0), 0);
  }

  /** One row's numbers: studied, due, mastered. Cache decks carry counts only. */
  function deckAppleStats(deck) {
    const cards = Array.isArray(deck.cards) ? deck.cards : [];
    const total = (deck.demo && deck.demo.totalCards) || cards.length || deck.cardCount || 0;
    const studied = cards.filter((c) => (c.reps || 0) > 0).length;
    const due = cards.length ? cards.filter(dueNow).length : (deck.dueCount || 0);
    const mastered = cards.filter((c) => (c.reps || 0) > 0 && (c.misses || 0) === 0).length;
    const pct = total ? Math.round(studied * 100 / total) : 0;
    return { total, studied, due, mastered, pct, known: cards.length > 0 };
  }

  /** A week of empty cells for a signed-out visitor, so the rail keeps its shape. */
  function emptyStreak() {
    const week = [];
    for (let i = 6; i >= 0; i -= 1) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const day = [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-');
      week.push({ day, state: i === 0 ? 'today' : 'future' });
    }
    return { count: 0, freezes: 0, studiedToday: false, week };
  }

  function currentStreak() {
    if (isGuest()) return mobileDemoStreak();
    return userStreak() || emptyStreak();
  }

  /* ------------------------------------------------------ study log card */

  /** Counted days with Arabic agreement: يوم واحد، يومان، 3 أيام، 11 يوماً. */
  function dayCount(n) {
    const v = Math.max(0, Math.round(Number(n) || 0));
    if (!isAr()) return v + ' ' + (v === 1 ? 'day' : 'days');
    if (v === 1) return 'يوم واحد';
    if (v === 2) return 'يومان';
    const m = v % 100;
    if (m >= 3 && m <= 10) return v + ' أيام';
    if (v >= 11 && m !== 0 && m !== 1 && m !== 2) return v + ' يوماً';
    return v + ' يوم';
  }

  /**
   * Twelve weeks of real study days for the study-log card, laid out
   * right-to-left on an RTL page. Every square carries its date and status.
   */
  function studyHeatmapHtml(history) {
    const locale = isAr() ? 'ar-u-nu-arab' : 'en-u-nu-arab';
    const days = history && Array.isArray(history.days) ? history.days : [];
    const frozen = history && Array.isArray(history.frozen) ? history.frozen : [];
    const activity = (history && history.activity) || {};
    const studied = new Set(days);
    const frozenSet = new Set(frozen);
    const today = new Date();
    today.setHours(12, 0, 0, 0);
    const keyOf = (d) => [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-');
    const todayKey = keyOf(today);

    // Exactly twelve calendar weeks, Sunday first, ending with this week.
    const first = new Date(today);
    first.setDate(first.getDate() - first.getDay() - 11 * 7);
    const weeks = [];
    const cursor = new Date(first);
    for (let w = 0; w < 12; w += 1) {
      const week = [];
      for (let i = 0; i < 7; i += 1) {
        const date = new Date(cursor);
        const key = keyOf(date);
        const future = date > today;
        const n = activity[key] || 0;
        const state = future ? 'future'
          : frozenSet.has(key) ? 'frozen'
            : (studied.has(key) || n > 0) ? 'studied' : 'empty';
        const level = state === 'studied' ? (n >= 10 ? 'l4' : n >= 4 ? 'l3' : 'l2')
          : state === 'frozen' ? 'frozen'
            : state === 'future' ? 'future' : 'blank';
        week.push({ key, date, state, level, n, future, today: key === todayKey });
        cursor.setDate(cursor.getDate() + 1);
      }
      weeks.push(week);
    }

    const statusText = (c) => c.future ? t('Not yet')
      : c.state === 'frozen' ? t('Spare mark used')
        : c.state === 'studied' ? (c.n > 1 ? t('Studied') + ' · ' + c.n : t('Studied'))
          : t('No study');
    const dateText = (d) => d.toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' });
    const cellHtml = (c) => `<span class="log-cell ${c.level}${c.today ? ' today' : ''}" role="img"
      aria-label="${esc(dateText(c.date) + ' · ' + statusText(c))}"></span>`;

    // Month labels span the weeks they cover; flex order follows the page direction.
    const groups = [];
    weeks.forEach((week) => {
      const d = week[0].date;
      const key = d.getFullYear() + '-' + d.getMonth();
      const last = groups[groups.length - 1];
      if (last && last.key === key) last.n += 1;
      else groups.push({ key, n: 1, label: d.toLocaleDateString(locale, { month: 'long' }) });
    });
    const months = `<div class="log-months" aria-hidden="true">${groups.map((g) =>
      `<span class="log-month" style="flex:${g.n}">${esc(g.label)}</span>`).join('')}</div>`;

    const weekdayRows = [0, 1, 2, 3, 4, 5, 6];
    const weekdays = `<div class="log-weekdays" aria-hidden="true">${weekdayRows.map((i) => {
      const d = new Date(first);
      d.setDate(d.getDate() + i);
      const short = [0, 2, 4, 6].includes(i) ? d.toLocaleDateString(locale, { weekday: isAr() ? 'narrow' : 'short' }) : '';
      return `<span class="log-weekday" title="${esc(d.toLocaleDateString(locale, { weekday: 'long' }))}">${esc(short)}</span>`;
    }).join('')}</div>`;

    const grid = `<div class="log-heat-body">${weekdays}
      <div class="log-weeks-wrap">${months}
        <div class="log-weeks" role="group" aria-label="${esc(t('Study days over the last twelve weeks'))}">
          ${weeks.map((week) => `<div class="log-week">${week.map(cellHtml).join('')}</div>`).join('')}
        </div>
      </div>
    </div>`;

    const legend = `<div class="log-legend" aria-hidden="true"><span>${t('Less')}</span>
      <i class="log-cell"></i><i class="log-cell l2"></i><i class="log-cell l3"></i><i class="log-cell l4"></i>
      <span>${t('More')}</span></div>`;

    return `<div class="log-heat">${grid}</div>${legend}`;
  }

  /** The "سجل الدراسة" card: stage progress, twelve-week map, one caption. */
  function studyLogCardHtml() {
    if (!session.checked) {
      return `<div class="group-card study-log-card is-loading" aria-busy="true">
        <div class="log-head">
          <span class="log-stage is-skeleton" aria-hidden="true"></span>
          <div class="log-copy"><span class="log-skel" style="width:55%"></span><span class="log-skel" style="width:32%"></span><span class="log-skel" style="width:74%"></span></div>
        </div>
        <div class="log-skeleton-grid" aria-hidden="true">${'<span class="log-cell"></span>'.repeat(84)}</div>
        <p class="roll-card-caption">${t('Loading your study log…')}</p>
      </div>`;
    }
    if (!session.online) {
      return `<div class="group-card study-log-card is-error">
        <span class="log-stage" aria-hidden="true">${starStageSvg('none', 'star-art log-stage-art')}</span>
        <b class="log-error-title">${t('Could not load your study log')}</b>
        <span class="log-error-sub">${t('Check the server connection, then try again.')}</span>
        <button class="btn btn-sm" type="button" data-action="retry-log">${t('Try again')}</button>
      </div>`;
    }

    const guest = isGuest();
    const streak = currentStreak();
    const count = streak.count || 0;
    const stage = streakStage(count);
    const next = nextStreakStage(count);
    const left = next ? Math.max(1, next.min - count) : 0;
    const nextLine = next
      ? `${dayCount(left)} ${t('until')} ${t(next.name)}`
      : t('All milestones reached');

    const history = guest
      ? { days: (demoState.days || []).slice(), frozen: [], activity: {}, longest: 0 }
      : streak.history;
    const fallbackDays = !history && Array.isArray(streak.week)
      ? streak.week.filter((d) => d.state === 'done' || d.state === 'frozen').map((d) => d.day)
      : [];
    const historyForMap = history || { days: fallbackDays, frozen: [], activity: {}, longest: 0 };
    const hasDays = Array.isArray(historyForMap.days) && historyForMap.days.length > 0;

    const caption = guest
      ? t('Progress stays in this browser until you create an account.')
      : !session.user ? t('Sign in to see your study log.')
        : !history ? t('Only the past week is available from this server.')
          : !hasDays ? t('No study days recorded yet. Study today and the first square fills.')
            : t('The last 400 days are kept on the server.');

    return `<div class="group-card study-log-card">
      <div class="log-head">
        <span class="log-stage" aria-hidden="true">${starStageSvg(stage ? stage.key : 'none', 'star-art log-stage-art')}</span>
        <div class="log-copy">
          <span class="log-name">${stage ? t(stage.name) : t('No star yet')}</span>
          <span class="log-count">${dayCount(count)}</span>
          <span class="log-next">${nextLine}</span>
        </div>
      </div>
      ${studyHeatmapHtml(historyForMap)}
      <p class="roll-card-caption">${caption}</p>
    </div>`;
  }

  function viewDecksHome(decks, mode) {
    decks = visibleDecks(decks);
    const dir = isAr() ? 'rtl' : 'ltr';

    const deckRows = decks.map((d, i) => {
      const stat = deckAppleStats(d);
      const rowStat = deckSummary(d, i);
      const due = stat.due > 0;
      const label = d.name + (due ? ' — ' + t('{n} due', { n: stat.due }) : '');
      return `
        <li>
          <button class="apple-deck-row deck-row" type="button" data-action="open-deck" data-deck="${esc(d.id)}" style="--h:${rowStat.hue}" aria-label="${esc(label)}"${due ? ' data-due="true"' : ''}>
            ${deckIconHtml(d.name)}
            <span class="deck-row-main">
              <span class="deck-row-title"><span class="deck-name"${textDir(d.name)}>${esc(d.name)}</span></span>
            </span>
          </button>
        </li>`;
    }).join('');

    const guestNote = mode === 'locked'
      ? `<p class="home-guest">${t('Sign in to open it. Studying needs a connection to the server.')} <button class="link-btn" type="button" data-action="sign-in">${t('Sign in')}</button></p>`
      : '';

    const empty = !decks.length
      ? `<div class="empty home-empty"><h2>${t('No decks yet')}</h2><p>${t('Make a deck, add a few cards, then study them.')}</p>${mode === 'user' && isTeacher() ? `<button class="btn btn-primary" type="button" data-action="new-deck">${t('Create your first deck')}</button>` : ''}</div>`
      : '';

    return `
      <section class="view apple-home" dir="${dir}">
        ${decks.length ? `<ul class="deck-list" aria-label="${esc(t('Decks'))}">${deckRows}</ul>` : empty}
        ${guestNote}
        ${mode === 'user' && isTeacher() ? `<button class="group-link" type="button" data-action="new-deck">${t('New deck')}</button>` : ''}
      </section>`;
  }

  function updateTrackSwitch() {
    const current = selectedTrack();
    document.querySelectorAll('.track-switch [data-track]').forEach((btn) => {
      const on = btn.getAttribute('data-track') === current;
      btn.classList.toggle('on', on);
      btn.setAttribute('aria-checked', on ? 'true' : 'false');
    });
  }

  function updateDueButton() {
    const total = visibleDecks(state.decks).reduce((sum, d) => sum + (isGuest() ? d.cards.filter(dueNow).length : dueCards(d).length), 0);
    const unavailable = !total || (!session.online && !isGuest());
    const btn = $('#due-btn');
    if (btn) {
      const count = $('#due-btn-count');
      if (count) count.textContent = total;
      btn.disabled = unavailable;
      btn.setAttribute('aria-label', `${t('Review due cards')}: ${total}`);
    }
  }

  const motionReduced = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  function reviewScheduleHtml() {
    const points = [
      [t('Day one'), t('Start'), 7],
      [t('In 3 days'), t('First review'), 10],
      [t('In a week'), t('Consolidation'), 13],
      [t('In 3 weeks'), t('Last review'), 16]
    ];
    return `<ol class="timeline" aria-label="${t('An example review schedule')}">${points.map((p, i) => `
      <li class="tl"><span class="dot"><svg style="--s:${p[2]}px;--i:${i}" aria-hidden="true"><use href="#star"/></svg></span><b>${p[0]}</b><span>${p[1]}</span></li>`).join('')}</ol>`;
  }

  function viewDecks() {
    if (isGuest()) return viewDecksHome(state.decks, 'guest');
    if (!session.user) return viewDecksHome(state.cache || [], 'locked');
    return viewDecksHome(state.decks, 'user');
  }

  /** Phone-only list of the decks that actually have work waiting. */
  function mobileTodayStrip() {
    const rows = visibleDecks(state.decks).map((d) => ({
      id: d.id,
      name: d.name,
      due: isGuest() ? d.cards.filter(dueNow).length : dueCards(d).length,
    })).filter((x) => x.due > 0).slice(0, 3);
    if (!rows.length) return '';
    return `<div class="mobile-today-strip">
      <div class="sheet-label">${t('Decks with cards due')}</div>
      ${rows.map((x) => `<button class="mobile-today-row" type="button" data-action="open-deck" data-deck="${esc(x.id)}"><span class="${/[\u0600-\u06FF]/.test(x.name) ? 'row-name-ar' : ''}">${esc(x.name)}</span><span class="row-due"><i aria-hidden="true"></i>${t('{n} due', { n: x.due })}</span></button>`).join('')}
    </div>`;
  }

  function mobileDemoStreak() {
    const days = new Set(demoState.days || []);
    const localDay = (d) => [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'),
      String(d.getDate()).padStart(2, '0')].join('-');
    const week = [];
    for (let i = 6; i >= 0; i -= 1) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const day = localDay(d);
      week.push({ day, state: days.has(day) ? 'done' : (i === 0 ? 'today' : 'missed') });
    }
    return { count: days.size, freezes: 0, studiedToday: days.has(localDay(new Date())), week };
  }

  /** Twelve weeks of real study days. Falls back to the seven-day week when
   *  the server does not send the stored history. */
  function heatmapHtml(streak) {
    const history = streak && streak.history;
    const days = history && Array.isArray(history.days) ? history.days : [];
    const frozen = history && Array.isArray(history.frozen) ? history.frozen : [];
    const activity = (history && history.activity) || {};
    const studied = new Set(days);
    const frozenSet = new Set(frozen);
    const today = new Date();
    today.setHours(12, 0, 0, 0);
    const keyOf = (d) => [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-');
    const todayKey = keyOf(today);
    const start = new Date(today);
    start.setDate(start.getDate() - (12 * 7 - 1));
    // Pad the first column so each row is one weekday.
    const cells = [];
    for (let i = 0; i < start.getDay(); i += 1) cells.push({ future: true });
    for (const d = new Date(start); d <= today; d.setDate(d.getDate() + 1)) {
      const key = keyOf(d);
      const n = activity[key] || 0;
      const level = frozenSet.has(key) ? 'frozen'
        : studied.has(key) ? (n >= 10 ? 'l4' : n >= 4 ? 'l3' : 'l2')
          : n > 0 ? 'l1' : 'none';
      cells.push({ key, level, n });
    }
    while (cells.length % 7) cells.push({ future: true });

    // One column per week. The month row uses the same column width and gap,
    // so its labels line up with the weeks they cover.
    const weeks = [];
    for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
    const locale = isAr() ? 'ar-u-nu-arab' : 'en-u-nu-arab';
    const months = [];
    weeks.forEach((week, wi) => {
      const first = week.find((c) => !c.future);
      if (!first) return;
      const [y, m] = first.key.split('-').map(Number);
      const mk = y + '-' + m;
      const last = months[months.length - 1];
      if (last && last.mk === mk) last.span += 1;
      else months.push({ mk, span: 1, start: wi, date: new Date(y, m - 1, 1, 12) });
    });
    const monthRow = `<div class="hm-months" aria-hidden="true">${months.map((m) =>
      `<span style="grid-column:${m.start + 1} / span ${m.span}">${esc(m.date.toLocaleDateString(locale, { month: 'long' }))}</span>`).join('')}</div>`;

    const isToday = (c) => !c.future && c.key === todayKey;
    const label = (c) => c.future ? ''
      : (isToday(c) ? t('Today') + ' · ' : '') + c.key + ' · ' + (c.level === 'none' ? t('No study') : c.level === 'frozen' ? t('Spare mark used') : t('Studied'));
    const marks = `<div class="heatmap" role="img" aria-label="${esc(t('Study days over the last twelve weeks'))}">${cells.map((c) => c.future ? '<span class="hm-cell future"></span>' : `<span class="hm-cell ${c.level}${isToday(c) ? ' today' : ''}" title="${esc(label(c))}"></span>`).join('')}</div>`;
    const legend = `<div class="heatmap-legend" aria-hidden="true"><span>${t('Less')}</span><i class="hm-cell l1"></i><i class="hm-cell l2"></i><i class="hm-cell l3"></i><i class="hm-cell l4"></i><span>${t('More')}</span></div>`;
    const todayLine = `<p class="heatmap-today"><i class="hm-cell today" aria-hidden="true"></i><span>${esc(today.toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }))}</span></p>`;
    const note = history
      ? (studied.size ? `<p class="heatmap-note">${t('Every filled square is a day you studied. The past {n} days are kept on the server.', { n: days.length })}</p>` : `<p class="heatmap-note">${t('No study days recorded yet.')}</p>`)
      : `<p class="heatmap-note">${t('The server sends only the past week today, so this map shows the last seven days. In the preview the full history is available.')}</p>`;
    return monthRow + marks + legend + todayLine + note;
  }

  /** Full calendar year as twelve month columns, one dot per day. */
  function yearMapHtml(streak) {
    const history = streak && streak.history;
    const days = history && Array.isArray(history.days) ? history.days : [];
    const frozen = history && Array.isArray(history.frozen) ? history.frozen : [];
    const activity = (history && history.activity) || {};
    const studied = new Set(days);
    const frozenSet = new Set(frozen);
    const today = new Date();
    today.setHours(12, 0, 0, 0);
    const year = today.getFullYear();
    const keyOf = (d) => [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-');
    const todayKey = keyOf(today);
    const locale = isAr() ? 'ar-u-nu-arab' : 'en-u-nu-arab';
    const monthLocale = isAr() ? 'ar-u-nu-arab' : 'en-US';
    const yearPrefix = year + '-';
    const yearDays = new Set([...studied].filter((k) => k.startsWith(yearPrefix) && frozenSet.has(k) === false));
    Object.keys(activity).forEach((k) => {
      if (k.startsWith(yearPrefix) && activity[k] > 0 && !frozenSet.has(k)) yearDays.add(k);
    });

    const columns = [];
    for (let m = 0; m < 12; m += 1) {
      const first = new Date(year, m, 1, 12);
      const total = new Date(year, m + 1, 0).getDate();
      const cells = [];
      for (let d = 1; d <= 31; d += 1) {
        if (d > total) {
          cells.push('<span class="ym-cell ym-blank" aria-hidden="true"></span>');
          continue;
        }
        const date = new Date(year, m, d, 12);
        const key = keyOf(date);
        const future = date > today;
        const n = activity[key] || 0;
        const level = future ? 'future'
          : frozenSet.has(key) ? 'frozen'
            : studied.has(key) ? (n >= 10 ? 'l4' : n >= 4 ? 'l3' : 'l2')
              : n > 0 ? 'l1' : 'empty';
        const status = future ? t('Not yet')
          : frozenSet.has(key) ? t('Spare mark used')
            : (studied.has(key) || n > 0) ? (n > 1 ? t('Studied') + ' · ' + n : t('Studied'))
              : t('No study');
        const text = date.toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' }) + ' — ' + status;
        cells.push(`<span class="ym-cell ym-${level}${key === todayKey ? ' ym-today' : ''}" role="img" aria-label="${esc(text)}" title="${esc(text)}"></span>`);
      }
      const narrow = first.toLocaleDateString(monthLocale, { month: 'narrow' });
      const full = first.toLocaleDateString(locale, { month: 'long' });
      columns.push(`<div class="ym-month">
        <span class="ym-month-label" title="${esc(full)}" aria-hidden="true">${esc(narrow)}</span>
        <div class="ym-days" role="group" aria-label="${esc(full)}">${cells.join('')}</div>
      </div>`);
    }
    return {
      count: yearDays.size,
      html: `<div class="ym-grid" role="group" aria-label="${esc(t('Study days over this year'))}">${columns.join('')}</div>`,
    };
  }

  function openYearMap() {
    const guest = isGuest();
    const base = guest ? mobileDemoStreak() : (userStreak() || emptyStreak());
    const streak = guest
      ? Object.assign({}, base, { history: { days: (demoState.days || []).slice(), frozen: [], activity: {}, longest: 0 } })
      : base;
    const data = yearMapHtml(streak);
    const body = $('#year-map-body');
    if (body) body.innerHTML = data.html;
    const count = $('#year-map-count');
    if (count) count.textContent = t('{n} dots this year', { n: data.count });
    const note = $('#year-map-note');
    if (note) {
      note.textContent = data.count
        ? t('Every filled square is a day you studied.')
        : t('No study days recorded yet.');
    }
    const dialog = $('#year-dialog');
    if (dialog) {
      dialog.showModal();
      dialog.scrollTop = 0;
      const heading = dialog.querySelector('h2');
      if (heading) {
        heading.setAttribute('tabindex', '-1');
        heading.focus({ preventScroll: true });
      }
    }
  }

  /** Streak page: the star now, its twelve-week map, and the six stages. */
  function viewStreak() {
    const guest = isGuest();
    const streak = guest ? mobileDemoStreak()
      : (userStreak() || emptyStreak());
    const count = guest ? demoState.days.length : (streak.count || 0);
    const stage = guest ? null : streakStage(count);
    const next = guest ? null : nextStreakStage(count);
    const title = stage ? t(stage.name) : t('No star yet');
    const caption = guest
      ? t('You studied on {n} day(s) in this browser. Create an account to keep this progress, study every chapter and build a full streak.', { n: count })
      : (stage ? t(stage.desc) : t('Study today and the dust starts to gather into a nebula. A 7-day run earns a spare mark.'));
    const nextLine = guest
      ? t('Explore first. Creating an account keeps everything you study here.')
      : (next ? t('Next: {stage} on day {n}', { n: next.min, stage: t(next.name) }) : t('All milestones reached'));
    const spare = guest || !streak.freezes
      ? t('No spare marks yet · a 7-day run earns one')
      : t('Spare marks left: {n}', { n: streak.freezes });
    const longest = streak.history && streak.history.longest;
    const longestLine = Number.isFinite(longest) && longest ? dayCount(longest) : '—';
    const stages = STREAK_STAGES.map((st) => {
      const isCur = stage === st;
      const reached = count >= st.min;
      return `
        <li class="life-node${isCur ? ' current' : ''}${reached ? ' reached' : ''}">
          ${starStageSvg(st.key, 'star-art life-art')}
          <span class="life-day">${t(st.range)}</span>
          <span class="life-name">${t(st.name)}${isCur ? `<span class="stage-badge">${t('Current')}</span>` : ''}</span>
          <span class="life-desc">${t(st.desc)}</span>
        </li>`;
    }).join('');
    return `
      <section class="view apple-page apple-streak">
        <div class="streak-shell">
          <div class="streak-top">
            <section class="streak-card streak-now">
              <header class="streak-now-head">
                <h1>${t('Streak')}</h1>
                <p class="page-sub">${t('A quiet record of days you returned.')}</p>
              </header>
              <div class="streak-now-hero">
                <div class="streak-now-art">${starStageSvg(stage ? stage.key : 'none', 'star-art streak-now-star')}</div>
                <div class="streak-now-copy">
                  <span class="eyebrow">${t('Current stage')}</span>
                  <h2 class="stage-title">${title}</h2>
                  <div class="roll-count">${dayCount(count)}</div>
                  <p class="star-caption">${caption}</p>
                </div>
              </div>
              <div class="streak-stats">
                <div><span class="sheet-label">${t('Next')}</span><span>${nextLine}</span></div>
                <div><span class="sheet-label">${t('Spare marks')}</span><span>${spare}</span></div>
                <div><span class="sheet-label">${t('Longest run')}</span><span>${longestLine}</span></div>
              </div>
            </section>

            <section class="streak-card streak-map">
              <button class="streak-map-open" type="button" data-action="open-year-map" aria-label="${esc(t('Open the full year map'))}">
                <span class="group-head"><span class="group-title">${t('Heatmap')}</span><span class="group-note">${t('Last 12 weeks')}</span></span>
                <span class="heatmap-card">${heatmapHtml(streak)}</span>
                <span class="streak-map-hint">${t('Tap to see the full year')}</span>
              </button>
            </section>
          </div>

          <section class="streak-card streak-life">
            <div class="group-head"><h2>${t('The star’s life')}</h2><span class="group-note">${t('Ends in a supernova')}</span></div>
            <ol class="life-line">${stages}</ol>
          </section>
        </div>
      </section>`;
  }

  /** A visitor with a live server: every deck, but only the demo slice. */
  function demoBanner() {
    const due = visibleDecks(state.decks).reduce((sum, d) => sum + d.cards.filter(dueNow).length, 0);
    return `<div class="demo-banner">
      <p>${t('Guest demo · all decks. The first two chapters and the newest past exam in each deck can be studied.')}</p>
      <div class="demo-banner-actions">
        ${due ? `<button class="btn" type="button" data-action="study-all-due">${t('Study due')} (${due})</button>` : ''}
        <button class="btn" type="button" data-action="sign-in">${t('Log in')}</button>
        <button class="btn btn-primary" type="button" data-action="sign-up">${t('Create account')}</button>
      </div>
    </div>`;
  }

  function viewDemo() {
    const decks = visibleDecks(state.decks);
    const rows = decks.map((d, i) => {
      const demo = d.demo || {};
      const locked = (demo.lockedChapters || []).length + (demo.lockedExams || []).length;
      const due = d.cards.filter(dueNow).length;
      const titleClass = /[\u0600-\u06FF]/.test(d.name) ? ' row-name-ar' : '';
      return `
        <button class="deck-row" type="button" data-action="open-deck" data-deck="${esc(d.id)}">
          <span class="row-no">${String(i + 1).padStart(2, '0')}</span>
          <span class="row-name${titleClass}">${esc(d.name)}</span>
          <span class="row-count">${deckFolderText(d)}</span>
          <span class="row-meta"><span class="row-ver">${t('Demo')}</span>${locked ? `<span class="row-shared">${locked} ${t('locked')}</span>` : ''}</span>
          <span class="row-due-cell">${due ? `<span class="row-due"><i aria-hidden="true"></i>${t('{n} due', { n: due })}</span>` : ''}</span>
        </button>`;
    }).join('');

    return `
      <section class="view home-view demo-view">
        <div class="view-head">
          <div>
            <h1>${t('Your library')}</h1>
            <div class="sub">${t('Explore first. Creating an account keeps everything you study here.')}</div>
          </div>
          <svg class="star-icon" viewBox="-52 -52 104 104" aria-hidden="true"><use href="#hifz-star-point" fill="none" stroke="currentColor" stroke-width="6"/></svg>
        </div>
        ${demoBanner()}
        ${mobileTodayStrip()}
        ${decks.length
          ? `<div class="deck-rows">${rows}</div>`
          : `<div class="empty"><h2>${t('No decks yet')}</h2><p>${t('Decks will appear here once they are added.')}</p></div>`}
      </section>`;
  }

  /** Signed out: names and counts from the cache, card data nowhere. */
  function viewLocked() {
    const decks = visibleDecks(state.cache || []);
    const rows = decks.map((d, i) => {
      const titleClass = /[\u0600-\u06FF]/.test(d.name) ? ' row-name-ar' : '';
      return `
        <button class="deck-row" type="button" data-action="open-deck" data-deck="${esc(d.id)}">
          <span class="row-no">${String(i + 1).padStart(2, '0')}</span>
          <span class="row-name${titleClass}">${esc(d.name)}</span>
          <span class="row-count">${deckFolderText(d)}</span>
          <span class="row-meta"><span class="row-ver">${t('Locked')}</span></span>
          <span class="row-due-cell">${d.dueCount ? `<span class="row-due"><i aria-hidden="true"></i>${t('{n} due', { n: d.dueCount })}</span>` : ''}</span>
          <span class="row-mastery"><span class="mastery-track"><span class="mastery-fill" style="width:0%"></span></span><span class="row-pct">0%</span></span>
        </button>`;
    }).join('');

    return `
      <section class="view">
        <div class="view-head">
          <div>
            <h1>${t('Your library')}</h1>
            <div class="sub">${t('Sign in to open it. Studying needs a connection to the server.')}</div>
          </div>
          <svg class="star-icon" viewBox="-52 -52 104 104" aria-hidden="true"><use href="#hifz-star-point" fill="none" stroke="currentColor" stroke-width="6"/></svg>
          <div class="topbar-actions">
            <button class="btn" type="button" data-action="sign-up">${t('Create account')}</button>
            <button class="btn btn-primary" type="button" data-action="sign-in">${t('Sign in')}</button>
          </div>
        </div>
        ${session.online ? '' : `<div class="offline-note">${t('Can’t reach the server right now. Check that it is running and this device is on the same Wi-Fi, then try again.')}</div>`}
        ${decks.length
          ? `<div class="locked-note">${t(decks.length === 1 ? '{n} deck in your account. Card content is not stored on this device.' : '{n} decks in your account. Card content is not stored on this device.', { n: decks.length })}</div>
             <div class="deck-rows">${rows}</div>`
          : `<div class="empty">
               <h2>${t('Your decks live on the server')}</h2>
               <p>${t('Sign in on this device to load them. Nothing is downloaded until you sign in.')}</p>
               <div class="empty-actions">
                 <button class="btn btn-primary" type="button" data-action="sign-in">${t('Sign in')}</button>
                 <button class="btn" type="button" data-action="sign-up">${t('Create an account')}</button>
               </div>
             </div>`}
      </section>`;
  }

  function totalCards() {
    return state.decks.reduce((sum, d) => sum + d.cards.length, 0);
  }

  function viewDeck(deck) {
    const n = deck.cards.length;
    const streakCount = currentStreak().count || 0;
    const editable = canEdit(deck);
    const owned = isOwner(deck);
    const sections = deckSections(deck);
    const hasFolders = sections.length > 0;
    const examCards = deck.cards.filter((c) => c.exam);
    const chapterCards = deck.cards.filter((c) => !c.exam);
    const stat = deckSummary(deck, Math.max(0, state.decks.findIndex((d) => d.id === deck.id)));

    const folderIcon = `<svg class="folder-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 7.5A2.5 2.5 0 0 1 5.5 5H9l2 2h7.5A2.5 2.5 0 0 1 21 9.5v7A2.5 2.5 0 0 1 18.5 19h-13A2.5 2.5 0 0 1 3 16.5z"/></svg>`;

    const row = (c) => {
      const opts = owned && cardType(c) === 'mcq'
        ? `<ol class="card-choices">${c.choices.map((x, i) => `<li class="${i === c.correct ? 'right' : ''}"${textDir(x)} data-digits="keep">${richHtml(x)}</li>`).join('')}</ol>`
        : '';
      const current = cardSection(c);
      // Owners can reorganise without opening the full editor. Exam cards move
      // between year folders, chapter cards between chapters.
      const moveTargets = c.exam ? years : sections;
      const move = editable && moveTargets.length
        ? `<label class="card-move-wrap">
             <span>${t(c.exam ? 'Exam year' : 'Folder')}</span>
             <select data-move-card="${esc(c.id)}"${c.exam ? ' data-move-exam="1"' : ''} aria-label="${t(c.exam ? 'Move card to exam folder' : 'Move card to folder')}">
               <option value=""${current ? '' : ' selected'}>${t('No folder')}</option>
               ${moveTargets.map((s) => `<option value="${esc(s)}"${current.toLowerCase() === s.toLowerCase() ? ' selected' : ''}>${esc(s)}</option>`).join('')}
             </select>
           </label>`
        : '';
      return `
        <li class="card-row">
          <div class="card-row-body">
            <div class="q"${textDir(c.q)}><span data-digits="keep">${richHtml(c.q)}</span> ${cardTypePill(c)} ${cardLevelPill(c)} ${missPill(c)} ${schedulePill(c)}</div>
            ${c.img ? `<div class="card-row-img"><img src="${esc(c.img)}" alt="" loading="lazy" /></div>` : ''}
            ${opts}
            ${owned ? `<div class="a"${textDir(cardAnswerLine(c))} data-digits="keep">${richHtml(cardAnswerLine(c))}</div>` : ''}
            ${move}
          </div>
          ${editable ? `<div class="row-actions">
            <button class="icon-btn" type="button" data-action="edit-card" data-card="${esc(c.id)}" title="${t('Edit card')}">${t('Edit')}</button>
            <button class="icon-btn danger" type="button" data-action="delete-card" data-card="${esc(c.id)}" title="${t('Delete card')}">${t('Delete')}</button>
          </div>` : ''}
        </li>`;
    };

    const cardList = (cards) => cards.length
      ? `<ul class="card-list">${cards.map(row).join('')}</ul>`
      : `<p class="folder-empty">${t('No cards in this folder yet.')}</p>`;

    /** One folder panel with its own cards and study controls. Exam folders
     *  study exam cards only, so they use their own actions. */
    const folder = (title, cards, collapseKey, uncategorized, isExam) => {
      const key = collapseKey || ((isExam ? 'exam:' : 'section:') + title.toLowerCase());
      const collapsed = collapsedSections.has(key);
      const due = cards.filter(dueNow).length;
      // The "No folder" panel is not a real folder, so its study buttons have to
      // select the cards without a section instead of filtering by its title.
      const uncat = uncategorized ? ' data-uncategorized="1"' : '';
      const exam = isExam ? ' data-exam="1"' : '';
      const attr = esc(title);
      const panelTitle = uncategorized ? t('No folder') : title;
      const studyAction = isExam ? 'study-exam-section' : 'study-section';
      const dueAction = isExam ? 'study-exam-section-due' : 'study-section-due';
      const manageKind = uncategorized ? (isExam ? 'examunfiled' : 'unfiled') : (isExam ? 'examyear' : 'section');
      return `
        <section class="folder${collapsed ? ' collapsed' : ''}">
          <div class="folder-head">
            <button class="folder-toggle" type="button" data-action="toggle-folder" data-section="${attr}" data-folder-key="${esc(key)}"${uncat} aria-expanded="${collapsed ? 'false' : 'true'}">
              ${folderIcon}
              <span class="folder-name">${esc(panelTitle)}</span>
              <span class="folder-count">${cards.length}</span>
              <span class="folder-chevron" aria-hidden="true">\u25be</span>
            </button>
            <div class="folder-actions">
              <button class="btn btn-sm" type="button" data-action="${studyAction}" data-section="${attr}"${uncat} ${cards.length ? '' : 'disabled'}>
                ${t('Study {n}', { n: cards.length })}
              </button>
              ${due ? `<button class="btn btn-sm" type="button" data-action="${dueAction}" data-section="${attr}"${uncat}>${t('Due {n}', { n: due })}</button>` : ''}
              ${editable ? `<button class="btn btn-sm btn-ghost" type="button" data-action="open-manage" data-kind="${manageKind}" data-name="${attr}">${t('Manage')}</button>` : ''}
              ${editable ? `<button class="btn btn-sm btn-ghost" type="button" data-action="add-card" data-section="${attr}"${uncat}${exam}>${t('+ Card')}</button>` : ''}
              ${editable && !uncategorized ? `<button class="btn btn-sm btn-ghost btn-danger" type="button" data-action="${isExam ? 'delete-exam-folder' : 'delete-folder'}" data-section="${attr}">${t('Delete folder')}</button>` : ''}
            </div>
          </div>
          ${collapsed ? '' : `<div class="folder-body">${cardList(cards)}</div>`}
        </section>`;
    };

    // Every section is a folder, even when it is still empty: that is where the
    // next card for it will go. Cards without a section sit in a final folder.
    // Exam folders are listed separately so their cards can be edited too.
    const years = examYearList(deck);
    const loose = deck.cards.filter((c) => !c.exam && !cardSection(c));
    const folders = hasFolders
      ? sections.map((s) => folder(s, deck.cards.filter((c) => !c.exam && inSection(c, s)))).join('') +
        (loose.length ? folder('No folder', loose, 'unfiled', true, false) : '')
      : '';
    const looseExam = examCards.filter((c) => !cardSection(c));
    const hasExamGroups = years.length > 0 || looseExam.length > 0;
    const examFolders = hasExamGroups
      ? years.map((s) => folder(s, examCards.filter((c) => cardSection(c).toLowerCase() === s.toLowerCase()), 'exam:' + s.toLowerCase(), false, true)).join('') +
        (looseExam.length ? folder('No folder', looseExam, 'exam:unfiled', true, true) : '')
      : '';

    const newFolderForm = editable && newFolderOpen
      ? `<form class="folder-new" data-new-folder-form>
           <label class="field">
             <span>${t('New folder name')}</span>
             <input id="new-folder-name" name="name" type="text" maxlength="80" autocomplete="off" placeholder="${t('e.g. English Book 1')}" required />
           </label>
           <div class="folder-new-actions">
             <button class="btn btn-primary" type="submit">${t('Create folder')}</button>
             <button class="btn" type="button" data-action="cancel-new-folder">${t('Cancel')}</button>
           </div>
         </form>`
      : '';

    const actions = [];
    if (!isGuest() && editable) {
      actions.push(`<button class="btn btn-manage" type="button" data-action="open-manage"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M4 7h10M18 7h2M4 12h2M10 12h10M4 17h10M18 17h2"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="12" r="2"/><circle cx="16" cy="17" r="2"/></svg>${t('Manage cards')}</button>`);
      actions.push(`<button class="btn btn-ghost" type="button" data-action="edit-deck">${t('Edit details')}</button>`);
      actions.push(`<button class="btn btn-ghost btn-danger" type="button" data-action="delete-deck">${t('Delete deck')}</button>`);
    }

    const picker = pickerHtml(deck);
    const savedResume = loadStudyResume();
    const resume = savedResume && savedResume.deckId === deck.id && savedResume.index < savedResume.cards.length
      ? savedResume
      : null;

    // Only owners get a manager. Folder panels already serve non-owners as the
    // read-only browse list.
    const manage = editable
      ? `<div class="manage-entry">
           <div class="manage-entry-text">
             <b>${t('Manage cards')}</b>
             <span>${t('Edit, move, search and organise every question on a full page.')}</span>
           </div>
           <button class="btn btn-primary" type="button" data-action="open-manage">${t('Open manager')}</button>
         </div>
         ${newFolderForm}
         ${hasFolders ? `<div class="manage-title deck-folders-title">${t('Folders')}</div>` + folders : ''}
         ${hasExamGroups ? `<div class="manage-title deck-folders-title">${t('Exam folders')}</div>` + examFolders : ''}`
      : '';

    const apple = deckAppleStats(deck);

    return `
      <section class="view deck-view sheet-view" style="--h:${stat.hue}">
        <div class="deck-sheet-inner">
          <div class="sheet-nav rise" style="--k:0">
            <button class="sheet-back" type="button" data-action="back-to-decks"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>${t('Decks')}</button>
            <button class="sheet-streak" type="button" data-action="streak" aria-label="${esc(t('Your study streak'))}" title="${esc(t('Your study streak'))}">
              <svg class="sheet-star" viewBox="-52 -52 104 104" aria-hidden="true"><use href="#hifz-star-point" fill="currentColor"/></svg>
              <span class="sheet-streak-count" id="sheet-streak-count">${streakCount}</span>
            </button>
          </div>

          <div class="deck-side">
          <header class="deck-hero rise" style="--k:1">
            <span class="eyebrow">${t('Deck')}</span>
            <h1${textDir(deck.name)}>${esc(deck.name)}</h1>
            ${deck.changes && (deck.deckVersion || 1) > 1 ? `<div class="changes-note"><strong>${t('What’s new in v{n}', { n: deck.deckVersion })}</strong>${esc(deck.changes)}</div>` : ''}
          </header>

          <div class="deck-overview rise" style="--k:2">
            <div class="deck-overview-top">
              <div class="deck-overview-figure"><b>${apple.pct}<small>٪</small></b><span>${t('studied')}</span></div>
              <div class="deck-overview-stats">
                <span><b>${stat.due}</b>${t('Due')}</span>
                <span><b>${stat.chapters}</b>${t('Chapters')}</span>
                <span><b>${stat.exams}</b>${t('Exam years')}</span>
              </div>
            </div>
            <div class="deck-meter big" aria-hidden="true"><i style="width:${apple.pct}%"></i></div>
            <div class="deck-overview-foot"><span>${apple.studied} / ${apple.total} ${t('cards')}</span><span>${stat.due} ${t('due')}</span></div>
          </div>

          <div class="cta-row rise" style="--k:3">
            ${resume ? `<button class="btn" type="button" data-action="resume-study">${t('Resume study')} · ${t('Card {a} of {b}', { a: resume.index + 1, b: resume.cards.length })}${resume.section ? ' · ' + esc(resume.section) : ''}</button>` : ''}
            <button class="btn btn-primary btn-lg deck-start" type="button" data-action="study" ${n ? '' : 'disabled'}>${studyStartText(deck)}</button>
          </div>

          ${actions.length ? `<div class="deck-tools rise" style="--k:3">${actions.join('')}</div>` : ''}
          </div>

          <div class="rise" id="deck-picker" style="--k:4">${picker}</div>
          ${n ? pickDockHtml(deck) : ''}

          <details class="deck-schedule rise" style="--k:5">
            <summary>${t('Review schedule')}<span>${t('An example review schedule')}</span></summary>
            ${reviewScheduleHtml()}
          </details>

          ${manage}
        </div>
      </section>`;
  }

  /** The "What do you want to study?" picker. Kept separate from the sheet so
   *  picker clicks can repaint only this region and never replay the page rise. */
  function pickerHtml(deck) {
    const n = deck.cards.length;
    const editable = canEdit(deck);
    const sections = deckSections(deck);
    const hasFolders = sections.length > 0;
    const examCards = deck.cards.filter((c) => c.exam);
    const chapterCards = deck.cards.filter((c) => !c.exam);
    const isExamPath = pickPath === 'exam';
    const groups = pickGroups(deck);
    const allPicked = groups.length > 0 && groups.every((s) => pickSel.has(s.toLowerCase()));
    const pathCards = isExamPath ? examCards : chapterCards;

    const pickRows = groups.map((s) => {
      const cards = pathCards.filter((c) => cardSection(c).toLowerCase() === s.toLowerCase());
      const studied = cards.filter((c) => (c.reps || 0) > 0).length;
      const due = cards.filter(dueNow).length;
      const checked = pickSel.has(s.toLowerCase());
      const title = s ? esc(s) : t(hasFolders ? 'No folder' : 'All cards');
      const word = isExamPath ? t('questions') : t('cards');
      return `
        <li class="pick-row" data-checked="${checked}">
          <button class="pick-toggle" type="button" data-action="pick-row" data-section="${esc(s)}" aria-pressed="${checked}">
            <span class="pick-check" aria-hidden="true"><svg viewBox="0 0 42 42"><circle cx="21" cy="21" r="19.5"/><path d="M12.5 21.5l5.6 5.6L29.5 15"/></svg></span>
            <span class="pick-info">
              <span class="pick-title${hasArabic(title) ? ' is-ar' : ''}"><bdi>${title}</bdi></span>
              <span class="pick-sub">${studied} / ${cards.length} ${word}</span>
              <span class="pick-bar" aria-hidden="true"><i style="width:${cards.length ? Math.round(studied * 100 / cards.length) : 0}%"></i></span>
            </span>
          </button>
          <div class="pick-end">
            ${due ? `<span class="pick-due">${t('{n} due', { n: due })}</span>` : ''}
            <button class="pick-go" type="button" data-action="${isExamPath ? 'study-exam-section' : 'study-pick-section'}" data-section="${esc(s)}"${cards.length ? '' : ' disabled'}>${t('Study')}</button>
            ${editable ? `<button class="pick-manage" type="button" data-action="open-manage" data-kind="${s ? (isExamPath ? 'examyear' : 'section') : (isExamPath ? 'examunfiled' : 'unfiled')}" data-name="${esc(s)}">${t('Manage')}</button>` : ''}
          </div>
        </li>`;
    }).join('');

    // Locked folders are listed, not hidden: a visitor can see what an account
    // would unlock without the server sending a single locked card.
    const lockedItems = isGuest() && deck.demo
      ? (isExamPath ? deck.demo.lockedExams : deck.demo.lockedChapters) || []
      : [];
    const lockedRows = lockedItems.map((x) => `
      <li class="demo-lock-row">
        <button type="button" data-action="demo-locked" data-kind="${isExamPath ? 'exam' : 'chapter'}" data-name="${esc(x.name)}" data-count="${x.cardCount || 0}">
          <span class="demo-lock-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="5" y="10" width="14" height="10" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg></span>
          <span class="demo-lock-name">${esc(x.name)}</span>
          <span class="demo-lock-count">${esc(t(x.cardCount === 1 ? '{n} card' : '{n} cards', { n: x.cardCount || 0 }))}</span>
        </button>
      </li>`).join('');

    const lockedTotal = lockedItems.reduce((sum, x) => sum + (x.cardCount || 0), 0);
    const lockedSub = isExamPath
      ? t('{n} years · {m} questions', { n: lockedItems.length, m: lockedTotal })
      : t(lockedItems.length === 1 ? '{n} unit · {m} cards' : '{n} units · {m} cards', { n: lockedItems.length, m: lockedTotal });
    const lockedPanel = lockedItems.length
      ? `<section class="demo-lock-panel" aria-labelledby="demo-lock-title">
           <div class="demo-lock-head">
             <div class="demo-lock-copy">
               <h2 class="demo-lock-title" id="demo-lock-title">${t('Locked in Demo Mode')}</h2>
               <p class="demo-lock-sub">${esc(lockedSub)}</p>
             </div>
             <button class="demo-lock-open" type="button" data-action="demo-locked" data-kind="${isExamPath ? 'exam' : 'chapter'}" data-name="${esc(isExamPath ? t('Open all exam years') : t('Open all units'))}">${t(isExamPath ? 'Open all exam years' : 'Open all units')}</button>
           </div>
           <ul class="demo-lock-list">${lockedRows}</ul>
         </section>`
      : '';

    const toolbarText = isExamPath
      ? t('{n} years · {m} questions', { n: groups.length, m: examCards.length })
      : (hasFolders
          ? t('{n} chapters · {m} cards', { n: groups.length, m: chapterCards.length })
          : `${chapterCards.length} ${t('cards')}`);

    const examFolderForm = isExamPath && editable && examFolderOpen
      ? `<form class="folder-new" data-exam-folder-form>
           <label class="field">
             <span>${t('Exam year')}</span>
             <input id="exam-folder-name" name="name" type="text" maxlength="80" autocomplete="off" placeholder="${t('e.g. 2025')}" required />
           </label>
           <div class="folder-new-actions">
             <button class="btn btn-primary" type="submit">${t('Create folder')}</button>
             <button class="btn" type="button" data-action="cancel-exam-folder">${t('Cancel')}</button>
           </div>
         </form>`
      : '';

    const examFolderLink = isExamPath && editable && !examFolderOpen
      ? `<button type="button" data-action="new-exam-folder">${t('+ Year folder')}</button>`
      : '';

    const panel = n
      ? `<div class="pick-toolbar">
           <p>${toolbarText}</p>
           <div class="pick-links">
             <button class="pick-toggle-all" type="button" data-action="pick-select-all" data-all="${allPicked}" aria-pressed="${allPicked}" aria-label="${t(allPicked ? 'Cancel all' : 'Select all')}"${groups.length ? '' : ' disabled'}>
               <span aria-hidden="true">${t('Select all')}</span>
               <span aria-hidden="true">${t('Cancel all')}</span>
             </button>
             ${isExamPath && editable ? `<button type="button" data-action="open-manage" data-kind="exam">${t('Manage questions')}</button>` : ''}
             ${examFolderLink}
           </div>
         </div>
         <ul class="pick-list" role="listbox" aria-multiselectable="true">${pickRows}</ul>
         ${lockedPanel}
         ${examFolderForm}`
      : '';

    const examEmpty = isExamPath && n && !groups.length
      ? `<div class="pick-empty">
           <h3>${t('No exam questions yet')}</h3>
           <p>${t('Mark cards with the “Last year’s exam question” tick in the editor and they will show up here.')}</p>
           ${examFolderLink ? `<div class="pick-empty-actions">${examFolderLink}</div>` : ''}
           ${examFolderForm}
         </div>`
      : '';

    return n
      ? `<div class="pick-paths segmented" role="tablist" aria-label="${t('What do you want to study?')}">
           <button class="pick-path${pickPath === 'chapters' ? ' on' : ''}" type="button" data-action="pick-path" data-path="chapters" role="tab" aria-selected="${pickPath === 'chapters'}">
             <b>${t('By chapter')}</b>
             <span>${t('Study the book lesson by lesson')}</span>
           </button>
           <button class="pick-path exam${pickPath === 'exam' ? ' on' : ''}" type="button" data-action="pick-path" data-path="exam" role="tab" aria-selected="${pickPath === 'exam'}">
             <b>${t('Past final exams')}</b>
           </button>
         </div>
         ${isExamPath && !groups.length ? examEmpty : panel}`
      : `<div class="empty">
           <h2>${t('This deck is empty')}</h2>
           ${editable
             ? `<p>${t('Add your first card, or create a folder first to keep the deck organised.')}</p><div class="empty-actions"><button class="btn btn-primary" data-action="add-card">${t('Add a card')}</button><button class="btn" data-action="new-folder">${t('New folder')}</button></div>`
             : `<p>${t('Nothing in this deck yet.')}</p>`}
         </div>`;
  }

  /** Selection summary and start button under the picker. */
  function pickDockHtml(deck) {
    const isExamPath = pickPath === 'exam';
    const selCards = deck.cards.filter((c) => (isExamPath ? !!c.exam : !c.exam) && pickSel.has(cardSection(c).toLowerCase()));
    return `<div class="pick-dock${selCards.length ? ' is-on' : ''}" data-count="${selCards.length}">
      <div class="pick-dock-in">
        <div class="pick-sum">
          <b>${selCards.length ? t(selCards.length === 1 ? '{n} card selected' : '{n} cards selected', { n: selCards.length }) : t('Nothing selected')}</b>
        </div>
        <button class="pick-start" type="button" data-action="pick-start" ${selCards.length ? '' : 'disabled'}>${t('Start studying')}</button>
      </div>
    </div>`;
  }

  /** Repaint only the picker (path switch); keeps sheet scroll and animations. */
  function paintPicker(deck) {
    const slot = $('#deck-picker');
    if (slot && deck) slot.innerHTML = pickerHtml(deck);
  }

  /** Update the selection summary and start button in place. */
  function syncPickDock(deck) {
    const dock = document.querySelector('.pick-dock');
    if (!dock || !deck) return;
    const isExamPath = pickPath === 'exam';
    const selCards = deck.cards.filter((c) => (isExamPath ? !!c.exam : !c.exam) && pickSel.has(cardSection(c).toLowerCase()));
    dock.classList.toggle('is-on', selCards.length > 0);
    if (selCards.length && dock.dataset.count !== String(selCards.length)) {
      const inner = dock.querySelector('.pick-dock-in');
      if (inner) {
        inner.classList.remove('dock-bump');
        void inner.offsetWidth;
        inner.classList.add('dock-bump');
      }
    }
    dock.dataset.count = String(selCards.length);
    const sum = dock.querySelector('.pick-sum');
    if (sum) {
      sum.innerHTML = `<b>${selCards.length ? t(selCards.length === 1 ? '{n} card selected' : '{n} cards selected', { n: selCards.length }) : t('Nothing selected')}</b>`;
    }
    const start = dock.querySelector('.pick-start');
    if (start) start.disabled = !selCards.length;
    const topStart = document.querySelector('.deck-start');
    if (topStart) topStart.textContent = studyStartText(deck);
    const groups = pickGroups(deck).map((s) => s.toLowerCase());
    const allOn = groups.length > 0 && groups.every((s) => pickSel.has(s));
    const toggleAll = document.querySelector('.pick-toggle-all');
    if (toggleAll) {
      toggleAll.dataset.all = String(allOn);
      toggleAll.setAttribute('aria-pressed', String(allOn));
      toggleAll.setAttribute('aria-label', t(allOn ? 'Cancel all' : 'Select all'));
      toggleAll.disabled = !groups.length;
    }
  }

  // Floating study tab stays pinned at the bottom; spring-bob with sheet scroll velocity.
  (() => {
    let lastTop = 0, offset = 0, vel = 0, raf = null;
    const stepDock = () => {
      const dock = document.querySelector('.pick-dock');
      vel += -offset * 0.16 - vel * 0.28;
      offset += vel;
      if (Math.abs(offset) > 16) { offset = Math.sign(offset) * 16; vel *= 0.5; }
      if (!dock || (Math.abs(offset) < 0.05 && Math.abs(vel) < 0.05)) {
        if (dock) dock.style.translate = '0 0';
        offset = 0;
        vel = 0;
        raf = null;
        return;
      }
      dock.style.translate = `0 ${offset.toFixed(2)}px`;
      raf = requestAnimationFrame(stepDock);
    };
    document.addEventListener('scroll', (e) => {
      const sheet = e.target;
      if (!sheet || !sheet.classList || !sheet.classList.contains('deck-view')) return;
      if (motionReduced()) { lastTop = sheet.scrollTop; return; }
      const dy = sheet.scrollTop - lastTop;
      lastTop = sheet.scrollTop;
      vel = Math.max(-4.5, Math.min(4.5, vel + dy * 0.16));
      if (!raf) raf = requestAnimationFrame(stepDock);
    }, true);
  })();

  /** The groups shown on the active picker path: chapter names, or the exam
   *  year folders plus any year labels the exam cards carry. The '' group
   *  holds cards without a section. */
  function pickGroups(deck) {
    if (pickPath === 'exam') {
      const out = examYearList(deck);
      if (deck.cards.some((c) => c.exam && !cardSection(c))) out.push('');
      return out;
    }
    const sections = deckSections(deck);
    if (!sections.length) return [''];
    const loose = deck.cards.some((c) => !c.exam && !cardSection(c));
    return sections.map((s) => cleanSectionName(s)).concat(loose ? [''] : []);
  }

  /** The cards the student ticked on the active path, after the dock filters. */
  function pickCards(deck) {
    const exam = pickPath === 'exam';
    return deck.cards.filter((c) => {
      if (exam ? !c.exam : c.exam) return false;
      if (!pickSel.has(cardSection(c).toLowerCase())) return false;
      return true;
    });
  }

  /** Big deck button: selected cards when ticked, otherwise due revision cards. */
  function studyStartText(deck) {
    const sel = pickCards(deck);
    if (sel.length) {
      const exam = pickPath === 'exam';
      if (sel.length === 1) return t(exam ? 'Study 1 question' : 'Study 1 card');
      return t(exam ? 'Study {n} questions' : 'Study {n} cards', { n: sel.length });
    }
    const due = deck.cards.filter(dueNow).length;
    return due ? t('Study due ({n})', { n: due }) : t('Study due');
  }

  /* ------------------------------------------------- full-page card manager */

  /** Exam year folders: the deck's declared years plus any year an exam card
   *  carries that is not on the list yet. */
  function examYearList(deck) {
    const out = [];
    (Array.isArray(deck.examSections) ? deck.examSections : []).forEach((name) => {
      const s = cleanSectionName(name);
      if (s && !out.some((x) => x.toLowerCase() === s.toLowerCase())) out.push(s);
    });
    deck.cards.forEach((c) => {
      if (!c.exam) return;
      const s = cardSection(c);
      if (s && !out.some((x) => x.toLowerCase() === s.toLowerCase())) out.push(s);
    });
    return out.sort(examYearOrder);
  }

  /** Newest year first; same year: general, inside, outside, second attempt. */
  function examYearOrder(a, b) {
    const year = (s) => {
      const m = String(s).match(/(?:19|20)\d{2}/);
      return m ? parseInt(m[0], 10) : -1;
    };
    const attempt = (s) => /ثاني|تاني/.test(s) ? 3 : /داخل/.test(s) ? 1 : /خارج/.test(s) ? 2 : 0;
    return year(b) - year(a) || attempt(a) - attempt(b);
  }

  /** The cards inside the manager's current scope, before filters. */
  function manageScopeCards(deck) {
    const s = manage.scope;
    if (s.kind === 'unfiled') return deck.cards.filter((c) => !c.exam && !cardSection(c));
    if (s.kind === 'examunfiled') return deck.cards.filter((c) => c.exam && !cardSection(c));
    if (s.kind === 'exam') return deck.cards.filter((c) => c.exam);
    if (s.kind === 'examyear') {
      return deck.cards.filter((c) => c.exam && cardSection(c).toLowerCase() === s.name.toLowerCase());
    }
    if (s.kind === 'section') {
      return deck.cards.filter((c) => !c.exam && cardSection(c).toLowerCase() === s.name.toLowerCase());
    }
    return deck.cards;
  }

  /** Scoped cards after search, type/level filters and sorting. */
  function manageFiltered(deck) {
    let cards = manageScopeCards(deck);
    const q = HifzDigits.toWesternDigits(manage.search).trim().toLowerCase();
    if (q) {
      cards = cards.filter((c) =>
        String(c.q || '').toLowerCase().includes(q) ||
        String(cardAnswerLine(c) || '').toLowerCase().includes(q) ||
        (Array.isArray(c.choices) && c.choices.some((x) => String(x).toLowerCase().includes(q))) ||
        (Array.isArray(c.left) && c.left.some((x) => String(x).toLowerCase().includes(q))) ||
        (Array.isArray(c.right) && c.right.some((x) => String(x).toLowerCase().includes(q))));
    }
    if (manage.type !== 'all') {
      cards = cards.filter((c) => manage.type === 'list'
        ? isListCard(c)
        : cardType(c) === manage.type && !isListCard(c));
    }
    if (manage.level !== 'all') {
      cards = cards.filter((c) => String(cardDifficulty(c)) === String(manage.level));
    }
    const out = cards.slice();
    if (manage.sort === 'newest') out.reverse();
    else if (manage.sort === 'az') out.sort((a, b) => String(a.q || '').localeCompare(String(b.q || ''), lang() === 'ar' ? 'ar' : 'en'));
    else if (manage.sort === 'hard') out.sort((a, b) => cardDifficulty(b) - cardDifficulty(a));
    else if (manage.sort === 'due') {
      out.sort((a, b) => (dueNow(b) ? 1 : 0) - (dueNow(a) ? 1 : 0) ||
        (cardDue(a) || Infinity) - (cardDue(b) || Infinity));
    }
    return out;
  }

  /** Folder targets for the move selects: chapter folders and exam years. */
  function manageMoveOptions(deck, selected) {
    const chapters = deckSections(deck);
    const years = examYearList(deck);
    const scope = manage.scope;
    const sel = (scope.kind === 'section' || scope.kind === 'examyear') ? scope.name.toLowerCase() : '';
    const chapterOpts = chapters.map((s) =>
      `<option value="section:${esc(s)}"${scope.kind === 'section' && sel === s.toLowerCase() ? ' selected' : ''}>${esc(s)}</option>`).join('');
    const yearOpts = years.map((s) =>
      `<option value="year:${esc(s)}"${scope.kind === 'examyear' && sel === s.toLowerCase() ? ' selected' : ''}>${esc(s)}</option>`).join('');
    return `<option value=""${selected === '' ? ' selected' : ''}>${t('No folder')}</option>` +
      (chapters.length ? `<optgroup label="${t('Chapters')}">${chapterOpts}</optgroup>` : '') +
      (years.length ? `<optgroup label="${t('Exam years')}">${yearOpts}</optgroup>` : '');
  }

  /** Bulk bar + list head + rows + pager. Repainted on its own so typing in
   *  the search box never loses focus. */
  function manageResultsHtml(deck) {
    const filtered = manageFiltered(deck);
    const shown = filtered.slice(0, manage.limit);
    const selCount = manage.sel.size;
    const allChecked = filtered.length > 0 && filtered.every((c) => manage.sel.has(c.id));

    const bulk = selCount
      ? `<div class="manage-bulkbar">
           <b>${t('{n} selected', { n: selCount })}</b>
           <label class="manage-bulk-field">
             <span>${t('Move to…')}</span>
             <select data-bulk-move aria-label="${t('Move to…')}">
               <option value="__placeholder" disabled selected>${t('Move to…')}</option>
               ${manageMoveOptions(deck)}
             </select>
           </label>
           <label class="manage-bulk-field">
             <span>${t('Set level…')}</span>
             <select data-bulk-level aria-label="${t('Set level…')}">
               <option value="" disabled selected>${t('Set level…')}</option>
               ${[1, 2, 3, 4, 5].map((level) => `<option value="${level}">${t('Level {n}/5', { n: level })}</option>`).join('')}
               
               
               
             </select>
           </label>
           <button class="btn btn-sm btn-danger" type="button" data-action="manage-bulk-delete">${t('Delete selected')}</button>
           <button class="btn btn-sm btn-ghost" type="button" data-action="manage-clear-sel">${t('Clear')}</button>
         </div>`
      : '';

    const head = filtered.length
      ? `<div class="manage-listhead">
           <label class="manage-check-all">
             <input type="checkbox" id="manage-check-all" ${allChecked ? 'checked' : ''} />
             <span>${t('Select all')}</span>
           </label>
           <span class="manage-showing">${t('Showing {a} of {b}', { a: shown.length, b: filtered.length })}</span>
         </div>`
      : '';

    const row = (c) => {
      const checked = manage.sel.has(c.id);
      const opts = cardType(c) === 'mcq' && Array.isArray(c.choices)
        ? `<ol class="card-choices">${c.choices.map((x, i) => `<li class="${i === c.correct ? 'right' : ''}"${textDir(x)} data-digits="keep">${richHtml(x)}</li>`).join('')}</ol>`
        : '';
      const section = cardSection(c);
      return `
        <li class="card-row manage-row${checked ? ' selected' : ''}">
          <label class="manage-check">
            <input type="checkbox" data-manage-check="${esc(c.id)}" ${checked ? 'checked' : ''} aria-label="${t('Select card')}" />
          </label>
          <div class="card-row-body">
            <div class="q"${textDir(c.q)}><span data-digits="keep">${richHtml(c.q)}</span> ${cardTypePill(c)} ${cardLevelPill(c)} ${c.exam ? `<span class="pill exam">${t('Exam')}</span>` : ''} ${missPill(c)} ${schedulePill(c)}</div>
            ${c.img ? `<div class="card-row-img"><img src="${esc(c.img)}" alt="" loading="lazy" /></div>` : ''}
            ${opts}
            <div class="a"${textDir(cardAnswerLine(c))} data-digits="keep">${richHtml(cardAnswerLine(c))}</div>
            <div class="manage-row-meta">
              ${section ? `<span class="pill section">${esc(section)}</span>` : `<span class="pill section none">${t('No folder')}</span>`}
              <select class="manage-move" data-manage-move="${esc(c.id)}" aria-label="${t('Move card to folder')}">
                ${manageMoveOptions(deck, section)}
              </select>
            </div>
          </div>
          <div class="row-actions">
            <button class="icon-btn" type="button" data-action="edit-card" data-card="${esc(c.id)}" title="${t('Edit card')}">${t('Edit')}</button>
            <button class="icon-btn danger" type="button" data-action="delete-card" data-card="${esc(c.id)}" title="${t('Delete card')}">${t('Delete')}</button>
          </div>
        </li>`;
    };

    if (!filtered.length) {
      const scoped = manageScopeCards(deck);
      const empty = scoped.length
        ? `<div class="manage-empty">
             <h3>${t('No cards match your filters.')}</h3>
             <button class="btn" type="button" data-action="manage-clear-filters">${t('Clear filters')}</button>
           </div>`
        : `<div class="manage-empty">
             <h3>${t('No cards in this folder yet.')}</h3>
             <button class="btn btn-primary" type="button" data-action="add-card"${manageAddAttrs(manage.scope)}>${t('+ Add card')}</button>
           </div>`;
      return bulk + empty;
    }

    const list = `<ul class="card-list manage-list">${shown.map(row).join('')}</ul>`;
    const more = filtered.length > shown.length
      ? `<button class="btn manage-more" type="button" data-action="manage-more">${t('Show more')} · ${filtered.length - shown.length}</button>`
      : '';
    return bulk + head + list + more;
  }

  function paintManageResults() {
    const deck = getDeck(route.deckId);
    const box = $('#manage-results');
    if (!deck || !box || !manage) return;
    box.innerHTML = manageResultsHtml(deck);
  }

  /** Attributes that prefill the card editor with the manager's current scope. */
  function manageAddAttrs(scope) {
    let attrs = '';
    if (scope.kind === 'section' || scope.kind === 'examyear') attrs += ` data-section="${esc(scope.name)}"`;
    if (scope.kind === 'exam' || scope.kind === 'examyear' || scope.kind === 'examunfiled') attrs += ' data-exam="1"';
    if (scope.kind === 'unfiled' || scope.kind === 'examunfiled') attrs += ' data-uncategorized="1"';
    return attrs;
  }

  function viewManage(deck) {
    const scope = manage.scope;
    const scopeLabel = scope.kind === 'all' ? t('All cards')
      : scope.kind === 'unfiled' || scope.kind === 'examunfiled' ? t('No folder')
      : scope.kind === 'exam' ? t('All exam questions')
      : scope.name;
    const scoped = manageScopeCards(deck);

    const chip = (kind, name, label, count) => {
      const on = scope.kind === kind && (kind === 'all' || kind === 'unfiled' || kind === 'exam' || kind === 'examunfiled' || scope.name.toLowerCase() === name.toLowerCase());
      return `<button class="manage-chip${on ? ' on' : ''}" type="button" data-action="manage-scope" data-kind="${kind}" data-name="${esc(name)}" aria-pressed="${on}">
        <span class="manage-chip-name">${esc(label)}</span>
        <span class="manage-chip-count">${count}</span>
      </button>`;
    };

    const sections = deckSections(deck);
    const loose = deck.cards.filter((c) => !c.exam && !cardSection(c)).length;
    const looseExam = deck.cards.filter((c) => c.exam && !cardSection(c)).length;
    const years = examYearList(deck);
    const examCount = deck.cards.filter((c) => c.exam).length;
    const chips = [chip('all', '', t('All cards'), deck.cards.length)]
      .concat(sections.map((s) => chip('section', s, s, deck.cards.filter((c) => !c.exam && inSection(c, s)).length)))
      .concat(loose ? [chip('unfiled', '', t('No folder'), loose)] : [])
      .concat(examCount || years.length
        ? [`<div class="manage-side-label">${t('Exam years')}</div>`,
            chip('exam', '', t('All exam questions'), examCount)]
            .concat(years.map((s) => chip('examyear', s, s, deck.cards.filter((c) => c.exam && cardSection(c).toLowerCase() === s.toLowerCase()).length)))
            .concat(looseExam ? [chip('examunfiled', '', t('No folder'), looseExam)] : [])
        : [])
      .join('');

    const newFolderForm = newFolderOpen
      ? `<form class="folder-new" data-new-folder-form>
           <label class="field">
             <span>${t('New folder name')}</span>
             <input id="new-folder-name" name="name" type="text" maxlength="80" autocomplete="off" placeholder="${t('e.g. English Book 1')}" required />
           </label>
           <div class="folder-new-actions">
             <button class="btn btn-primary" type="submit">${t('Create folder')}</button>
             <button class="btn" type="button" data-action="cancel-new-folder">${t('Cancel')}</button>
           </div>
         </form>`
      : '';

    const typeSel = `<select data-manage-filter="type" aria-label="${t('Filter by type')}">
      <option value="all"${manage.type === 'all' ? ' selected' : ''}>${t('All types')}</option>
      <option value="basic"${manage.type === 'basic' ? ' selected' : ''}>${t('Question & answer')}</option>
      <option value="tf"${manage.type === 'tf' ? ' selected' : ''}>${t('True / false')}</option>
      <option value="mcq"${manage.type === 'mcq' ? ' selected' : ''}>${t('Multiple choice')}</option>
      <option value="match"${manage.type === 'match' ? ' selected' : ''}>${t('Connect phrases')}</option>
      <option value="list"${manage.type === 'list' ? ' selected' : ''}>${t('List')}</option>
    </select>`;
    const levelSel = `<select data-manage-filter="level" aria-label="${t('Filter by level')}">
      <option value="all"${manage.level === 'all' ? ' selected' : ''}>${t('All levels')}</option>
      ${[1, 2, 3, 4, 5].map((level) => `<option value="${level}"${String(manage.level) === String(level) ? ' selected' : ''}>${t('Level {n}/5', { n: level })}</option>`).join('')}

    </select>`;
    const sortSel = `<select data-manage-filter="sort" aria-label="${t('Sort by')}">
      <option value="folder"${manage.sort === 'folder' ? ' selected' : ''}>${t('Folder order')}</option>
      <option value="newest"${manage.sort === 'newest' ? ' selected' : ''}>${t('Newest first')}</option>
      <option value="az"${manage.sort === 'az' ? ' selected' : ''}>${t('Question A–Z')}</option>
      <option value="hard"${manage.sort === 'hard' ? ' selected' : ''}>${t('Hard first')}</option>
      <option value="due"${manage.sort === 'due' ? ' selected' : ''}>${t('Due first')}</option>
    </select>`;

    return `
      <section class="view manage-view">
        <div class="view-head manage-head">
          <div>
            <button class="btn btn-ghost btn-sm manage-back" type="button" data-action="manage-back">${backArrow()} ${t('Back to deck')}</button>
            <h1>${t('Manage cards')}</h1>
            <div class="sub">${esc(deck.name)} \u00b7 ${esc(scopeLabel)} \u00b7 ${scoped.length} ${t(scoped.length === 1 ? 'card' : 'cards')}</div>
          </div>
          <div class="topbar-actions">
            <button class="btn" type="button" data-action="new-folder">${t('+ Folder')}</button>
            ${scope.kind === 'section' || scope.kind === 'examyear'
              ? `<button class="btn btn-danger" type="button" data-action="${scope.kind === 'examyear' ? 'delete-exam-folder' : 'delete-folder'}" data-section="${esc(scope.name)}">${t('Delete folder')}</button>`
              : ''}
            <button class="btn btn-primary" type="button" data-action="add-card"${manageAddAttrs(scope)}>${t('+ Add card')}</button>
          </div>
        </div>

        ${newFolderForm}

        <div class="manage-layout">
          <aside class="manage-side" aria-label="${t('Folders')}">
            <div class="manage-side-label">${t('Folders')}</div>
            ${chips}
          </aside>
          <div class="manage-main">
            <div class="manage-toolbar">
              <input id="manage-search" type="search" value="${esc(manage.search)}" placeholder="${t('Search questions and answers…')}" autocomplete="off" />
              ${typeSel}
              ${levelSel}
              ${sortSel}
            </div>
            <div id="manage-results">${manageResultsHtml(deck)}</div>
          </div>
        </div>
      </section>`;
  }

  /** Put deleted cards back where they were, in their original order. */
  function undoManageDelete() {
    if (!manageUndo) return;
    const deck = getDeck(manageUndo.deckId);
    const items = manageUndo.items;
    manageUndo = null;
    if (!deck || !canEdit(deck)) return;
    items.slice().sort((a, b) => a.index - b.index).forEach((entry) => {
      deck.cards.splice(Math.min(entry.index, deck.cards.length), 0, entry.card);
    });
    touchDeck(deck);
    render();
    toast(t('Cards restored'), undefined, undefined, 'ok');
  }

  /** Study sounds route through the shared sound manager so the header mute applies. */
  function studySfx(name) {
    if (window.FeedbackSounds) window.FeedbackSounds.play(name);
  }

  const RATE_SOUND = { again: 'rateAgain', hard: 'rateHard', good: 'rateGood', easy: 'rateEasy' };
  const RATE_KEYS = { '1': 'again', '2': 'hard', '3': 'good', '4': 'easy' };
  const BREAK_AFTER_MS = 40 * 60 * 1000;

  function reviewMetadata() {
    if (!study) return { latencyMs: null };
    if (study.firstAttemptLatencyMs == null) {
      study.firstAttemptLatencyMs = Math.max(0, Date.now() - (study.cardStartedAt || Date.now()));
    }
    return {
      latencyMs: study.firstAttemptLatencyMs
    };
  }

  function recordStudyEvent(card, rating) {
    if (!study || !card) return;
    const meta = reviewMetadata();
    study.reviews.push({
      key: card.key,
      rating: rating,
      correct: rating !== 'again',
      latencyMs: meta.latencyMs
    });
  }

  function scheduleState(card) {
    if (!card || !(finiteNumber(card.stability, 0) > 0)) return null;
    return {
      misses: card.misses || 0,
      due: cardDue(card),
      interval: card.interval || 0,
      reps: card.reps || 0,
      lastAt: card.lastAt || 0,
      stability: card.stability,
      difficulty: finiteNumber(card.memoryDifficulty, 5),
      model: 'fsrs-6'
    };
  }

  function intervalHint(card, rating) {
    if (rating === 'again') return t('now');
    try {
      const next = HifzLearning.nextReview(scheduleState(card), rating, Date.now(), { desiredRetention: 0.9 });
      return t('in {n}d', { n: next.interval });
    } catch (e) {
      return '';
    }
  }

  /**
   * Record one graded card for the star rail and the answer-streak chip.
   * Again resets the run; Hard marks the star dim and leaves the run alone;
   * Good and Easy light the star and extend the run, like the session design.
   */
  function noteStudyResult(card, rating) {
    if (!study || !card) return;
    recordStudyEvent(card, rating);
    if (rating === 'again') {
      study.marks[card.key] = 'dim';
      study.streak = 0;
      return;
    }
    if (rating === 'hard') {
      study.marks[card.key] = 'dim';
      return;
    }
    study.marks[card.key] = 'lit';
    study.streak = (study.streak || 0) + 1;
    study.bestStreak = Math.max(study.bestStreak || 0, study.streak);
    if (study.streak === 3 || study.streak === 5 || study.streak === 8) {
      toast(t('{n} in a row', { n: study.streak }), undefined, undefined, 'ok');
      studySfx('combo');
    }
  }

  /** One star per card for short sessions; a slim bar once the rail gets long. */
  function studyProgressHtml(card) {
    const keys = [];
    study.cards.forEach((c) => { if (c && keys.indexOf(c.key) < 0) keys.push(c.key); });
    if (keys.length > 24) {
      const pct = Math.round((study.index / study.cards.length) * 100);
      return `<div class="study-progress"><div class="study-progress-fill" style="width:${pct}%"></div></div>`;
    }
    const answered = keys.filter((k) => study.marks && study.marks[k]).length;
    const stars = keys.map((k) => {
      const mark = study.marks && study.marks[k];
      const cur = card.key === k && !mark;
      const cls = 'study-star' + (mark === 'lit' ? ' lit' : mark === 'dim' ? ' dim' : '') + (cur ? ' cur' : '');
      return `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true"><use href="#star"/></svg>`;
    }).join('');
    return `<div class="study-sky" role="img" aria-label="${esc(t('Progress: {a} of {b}', { a: answered, b: keys.length }))}">${stars}</div>`;
  }

  /** Four rating tiles with FSRS interval previews; keys 1–4 pick one. */
  function studyRateHtml(card) {
    let tiles = [
      ['again', 'var(--bad)', t('Again'), t('Missed it'), '0'],
      ['hard', '#b9a6ff', t('Hard'), t('Shaky'), '1'],
      ['good', 'var(--gold)', t('Good'), t('Got it'), '1'],
      ['easy', '#7fd6a4', t('Easy'), t('Effortless'), '1']
    ];
    if (study.dontKnow) tiles = tiles.filter(([rating]) => rating === 'again');
    return `
      <div class="study-rate" role="group" aria-label="${t('How did you do?')}">
        ${tiles.map(([rating, color, label, sub, known], i) => `
          <button class="btn rate-btn" style="--c:${color};--i:${i}" type="button" data-action="grade" data-rating="${rating}" data-known="${known}" data-sfx="none">
            <b>${label}</b><small>${sub} · ${intervalHint(card, rating)}</small>
          </button>`).join('')}
      </div>
      <div class="study-actions">
        <span class="kbd-hint">${t('or press')} <kbd>1</kbd>–<kbd>4</kbd></span>
      </div>`;
  }

  function viewStudyBreak(deck) {
    return `
      <section class="view study-break-view">
        <div class="view-head">
          <div>
            <h1>${t('Take a 5–10 minute break')}</h1>
            <div class="sub">${esc(deck.name || t('Deck'))}</div>
          </div>
        </div>
        <article class="card prompt">
          <div class="card-text">${t('You have reached a 40-minute focused block. Step away, look into the distance, and come back without reviewing the answer.')}</div>
        </article>
        <p class="study-note">${t('Breaks support sustainable study. Sleep matters more than one extra marathon session.')}</p>
        <div class="study-actions">
          <button class="btn btn-primary btn-lg" type="button" data-action="study-break-done">${t('Resume study')}</button>
          <button class="btn btn-ghost" type="button" data-action="exit-study">${t('Exit')}</button>
        </div>
      </section>`;
  }

  function viewStudy() {
    if (!study) { route = { name: 'decks', deckId: null }; return viewDecks(); }
    // The pulled deck may not be loaded (e.g. after a session lock), but the
    // session carries everything it needs apart from the deck name.
    const deck = getDeck(study.deckId) || { id: study.deckId, name: study.deckName || t('Deck') };
    if (study.onBreak) return viewStudyBreak(deck);

    const total = study.cards.length;
    if (study.index >= total) return viewSummary(deck);

    const card = currentCard();
    if (!card) return viewSummary(deck);

    const type = cardType(card);
    const misses = cardMisses(card);

    // Mark a card the student has missed before, so they know why it came back.
    const historyNote = misses
      ? `<div class="card-note">${misses === 1
          ? t('You missed this one last time')
          : t('You have missed this {n} times', { n: misses })}. ${t('Get it right to clear it.')}</div>`
      : (dueNow(card) && (card.reps || 0) > 0
          ? `<div class="card-note">${t('The schedule brought this card back for review.')}</div>`
          : '');

    // True/false and multiple choice are answered by clicking, so the student
    // commits before seeing anything. Quizzing must not leak the answer into
    // the page source, so the correct option is only referenced after a click.
    const deckLabel = card.deckName
      ? `<div class="card-deck-label"${textDir(card.deckName)}>${esc(card.deckName)}</div>`
      : '';
    const cardImg = card.img
      ? `<div class="card-img"><img src="${esc(card.img)}" alt="" loading="lazy" /></div>`
      : '';
    const prompt = type === 'basic'
      ? `<article class="card prompt">
           ${deckLabel}
           <div class="card-label">${t('Question')}</div>
           <div class="card-text"${textDir(card.q)} data-digits="keep">${richHtml(card.q)}</div>
           ${cardImg}
           ${historyNote}
         </article>`
      : `<article class="card prompt">
           ${deckLabel}
           <div class="card-label">${type === 'tf' ? t('True or false?') : (type === 'match' ? t('Connect the phrases') : t('Choose the right answer'))}</div>
           <div class="card-text"${textDir(card.q)} data-digits="keep">${richHtml(card.q)}</div>
           ${cardImg}
           ${historyNote}
         </article>`;

    let metaLabel = isListCard(card)
      ? t('List · name {n}', { n: card.required || card.itemCount })
      : t(TYPE_LABEL[type]);
    metaLabel += ' \u00b7 ' + t('Level {n}/5', { n: cardDifficulty(card) });
    if (study.section) metaLabel += ' \u00b7 ' + esc(study.section);
    if (study.scope === 'due') metaLabel += ' ' + t('· due only');
    if (study.scope === 'exam') metaLabel += ' ' + t('· exam');

    return `
      <section class="view study-view sheet-view review-deal">
        <div class="study-sheet-inner">
        ${study.onboarding ? onboardingProgress(6) : ''}
        <div class="study-top">
          ${study.onboarding ? `<button class="onboarding-skip" type="button" data-action="onboarding-skip">${t('Skip')}</button>` : ''}
          ${study.onboarding ? '' : `<button class="study-exit" type="button" data-action="exit-study" aria-label="${t('Exit')}">${backArrow()}<span>${t('Exit')}</span></button>`}
          <div class="study-top-meta">
            <span class="study-count" dir="ltr">${study.index + 1} / ${total}</span>
            <span class="study-timer">${fmtStudyTime(studyTimer.startedAt ? Date.now() - studyTimer.startedAt : 0)}</span>
          </div>
          ${study.onboarding ? '' : `<button class="study-home" type="button" data-action="home" aria-label="${t('Home')}"><svg viewBox="-52 -52 104 104" aria-hidden="true"><use href="#hifz-star-point" fill="none" stroke="currentColor" stroke-width="6"/></svg></button>`}
        </div>
        <div class="study-context">
          <span class="eyebrow">${metaLabel}</span>
          ${study.streak >= 2 ? `<span class="study-combo on">${esc(t('{n} in a row', { n: study.streak }))}</span>` : ''}
        </div>
        ${studyProgressHtml(card)}

        <div class="flip-scene" id="flip-scene">
          <div class="flip-inner" id="flip-inner">
            <div class="flip-face front">
              ${prompt}
              ${type === 'basic' ? answerBlock(card) : choiceBlock(card)}
            </div>
            <div class="flip-face back">
              ${!study.revealed ? '' : (type === 'basic'
                ? (isListCard(card) ? listRevealBlock(card) : revealBlock(card))
                : choiceResultBlock(card))}
            </div>
          </div>
        </div>
        </div>
      </section>`;
  }

  function answerBlock(card) {
    const list = card && isListCard(card);
    const label = list ? t('Your list') : t('Your answer');
    const hint = list
      ? t('(one per line, or separate with commas)')
      : t('(optional — then reveal)');
    const placeholder = list
      ? t('Type the items you can remember…')
      : t('Type what you think the answer is…');
    const revealKey = list
      ? '<kbd>Ctrl</kbd> + <kbd>Enter</kbd>'
      : '<kbd>Enter</kbd>';
    return `
      <label class="input-label" for="study-input">${label} <span class="muted" style="font-weight:400">${hint}</span></label>
      <textarea id="study-input" class="study-input" rows="${list ? 5 : 3}"
        placeholder="${placeholder}">${esc(study.typed)}</textarea>
      <div class="study-actions">
        <button class="btn btn-primary btn-lg" type="button" data-action="reveal" data-sfx="none">${list ? t('Check my list') : t('Show answer')}</button>
        <button class="btn btn-ghost" type="button" data-action="study-dont-know">${t('I don’t know')}</button>
        <span class="kbd-hint">${t('or press')} ${revealKey}</span>
      </div>`;
  }

  /**
   * Mark the student's list item by item. This is the "you forgot one" screen:
   * every missing item is named outright instead of leaving them to spot it.
   */
  function listRevealBlock(card) {
    const check = checkList(card, study.typed);

    const rows = check.results.map((r) => `
      <li class="${r.found ? 'found' : 'missing'}">
        <span class="mark" aria-hidden="true">${r.found ? '\u2713' : '\u2717'}</span>
        <span class="item"${textDir(primaryItem(r.item))} data-digits="keep">${richHtml(primaryItem(r.item))}</span>
        ${r.found ? '' : `<span class="miss-note">${t('you missed this')}</span>`}
      </li>`).join('');

    const score = check.found >= check.total
      ? t('You named all {n}.', { n: check.total })
      : t('You named {a} of {b}.', { a: check.found, b: check.total }) +
        (check.required < check.total ? ' ' + t('You needed {n}.', { n: check.required }) : '');

    const leftovers = check.leftovers.length
      ? `<p class="list-extras"${textDir(check.leftovers.join(' '))} data-digits="keep">${t('Also mentioned:')} ${check.leftovers.map((x) => richHtml(x)).join(', ')}</p>`
      : '';

    const explanation = card.why
      ? `<div class="explain"${textDir(card.why)} data-digits="keep"><strong>${t('Why')}</strong>${richHtml(card.why)}</div>`
      : '';

    return `
      <ul class="list-check">${rows}</ul>
      <p class="list-score ${check.found >= check.required ? 'ok' : 'short'}">${score}</p>
      ${leftovers}
      ${explanation}
      ${studyRateHtml(card)}`;
  }

  /* ------------------------------------------------- true/false & choice UI */

  /** A one-line badge shown next to a card in a list. */
  function cardTypePill(card) {
    if (isListCard(card)) {
      const n = card.items ? card.items.length : card.itemCount;
      return `<span class="pill type">${t('List · {n}', { n: n })}</span>`;
    }
    const type = cardType(card);
    if (type === 'basic') return '';
    const label = type === 'tf' ? t('True / false')
      : (type === 'match' ? t('Connect phrases') : t('Multiple choice'));
    return `<span class="pill type">${label}</span>`;
  }

  /** The authored 1–5 cognitive-demand label. */
  function cardLevelPill(card) {
    const difficulty = cardDifficulty(card);
    return `<span class="pill level d${difficulty}">${t('Level {n}/5', { n: difficulty })}</span>`;
  }

  /** The card's section, shown in imports and session reviews. */
  function cardSectionPill(card) {
    const section = cardSection(card);
    if (!section) return '';
    return `<span class="pill section">${esc(section)}</span>`;
  }

  /** Marks a card the student has missed and not yet got right. */
  function missPill(card) {
    const n = cardMisses(card);
    if (!n) return '';
    const times = t(n === 1 ? 'once' : '{n} times', { n: n });
    return `<span class="pill miss" title="${t('Missed {times} and not yet got right', { times: times })}">${t('Missed ×{n}', { n: n })}</span>`;
  }

  /** Where the spaced-repetition schedule puts this card: due now, or in N days. */
  function schedulePill(card) {
    if (cardDue(card) === null) return '';
    if (dueNow(card)) {
      return `<span class="pill due" title="${t('Scheduled for review now')}">${t('due')}</span>`;
    }
    const days = Math.max(1, Math.round((cardDue(card) - Date.now()) / 864e5));
    const soon = days === 1 ? t('in 1d') : days === 2 ? t('in 2d') : t('in {n}d', { n: days });
    const titleKey = days === 1
      ? 'Next review in about 1 day'
      : days === 2 ? 'Next review in about 2 days' : 'Next review in about {n} days';
    return `<span class="pill" title="${t(titleKey, { n: days })}">${soon}</span>`;
  }

  /** The answer as it appears in a list (deck view, session review). */
  function cardAnswerLine(card) {
    if (isListCard(card)) {
      if (!Array.isArray(card.items)) return '';
      return card.items.map((it) => primaryItem(it)).join(' \u00b7 ');
    }
    const type = cardType(card);
    if (type === 'tf') {
      if (!card.a) return '';
      const verdict = card.a === 'false' ? t('False') : t('True');
      return card.why ? verdict + ' \u2014 ' + card.why : verdict;
    }
    if (type === 'mcq') {
      if (card.correct == null) return '';
      return choiceLabel(card.correct) + '. ' + card.choices[card.correct] +
        (card.why ? ' \u2014 ' + card.why : '');
    }
    return card.a;
  }

  /**
   * The "connect the phrases" board. Tap a phrase on the left, then the phrase
   * on the right that belongs to it. The pairing is checked on the server, so
   * neither column's correct partner is present in the page until an answer.
   */
  function matchBlock(card) {
    const left = Array.isArray(card.left) ? card.left : [];
    const right = Array.isArray(card.right) ? card.right : [];
    const picked = study.matchPicked || {};
    const active = study.matchActive;
    const rows = left.map((text, i) => {
      const at = picked[i];
      const joined = Number.isInteger(at);
      return `
        <li class="match-row${active === i ? ' active' : ''}${joined ? ' linked' : ''}">
          <button class="match-phrase left-phrase" type="button" data-action="match-left" data-value="${i}" aria-pressed="${active === i}">
            <span class="match-key">${i + 1}</span><span class="match-text"${textDir(text)} data-digits="keep">${richHtml(text)}</span>
          </button>
          <span class="match-arrow" aria-hidden="true">${joined ? '\u2192' : '\u00b7'}</span>
          <span class="match-partner"${joined ? textDir(right[at]) : ''} data-digits="keep">${joined ? richHtml(right[at]) : `<span class="muted">${t('not connected')}</span>`}</span>
          ${joined ? `<button class="match-clear" type="button" data-action="match-clear" data-value="${i}" aria-label="${t('Clear connection')}">\u00d7</button>` : ''}
        </li>`;
    }).join('');
    const choices = right.map((text, j) => {
      const used = Object.keys(picked).some((k) => Number(picked[k]) === j);
      return `
        <li><button class="match-phrase right-phrase${used ? ' used' : ''}" type="button" data-action="match-right" data-value="${j}">
          <span class="match-key">${LETTERS[j] || (j + 1)}</span><span class="match-text"${textDir(text)} data-digits="keep">${richHtml(text)}</span>
        </button></li>`;
    }).join('');
    const complete = left.every((_, i) => Number.isInteger(picked[i]));
    return `
      <div class="match-board">
        <div class="match-col">
          <div class="match-col-head">${t('Connect these phrases')}</div>
          <ol class="match-list">${rows}</ol>
        </div>
        <div class="match-col">
          <div class="match-col-head">${t('To their partners')}</div>
          <ol class="match-list right-list">${choices}</ol>
        </div>
      </div>
      <p class="match-hint">${active == null
        ? (isAr() ? t('Tap a phrase in the first column, then its partner in the second.') : t('Tap a phrase on the left, then its partner on the right.'))
        : (isAr() ? t('Now tap the partner in the second column.') : t('Now tap the matching phrase on the right.'))}</p>
      <div class="study-actions">
        <button class="btn btn-primary btn-lg" type="button" data-action="match-check"${complete ? '' : ' disabled'}>${t('Check connections')}</button>
        <button class="btn btn-ghost" type="button" data-action="reveal">${t('I don\u2019t know')}</button>
      </div>`;
  }

  /** After a connect answer (or a give-up): list every correct pairing. */
  function matchResultBlock(card) {
    const right = Array.isArray(card.right) ? card.right : [];
    const map = Array.isArray(study.correctMap) ? study.correctMap
      : (Array.isArray(card.match) ? card.match : []);
    const picked = study.matchPicked || {};
    const results = study.matchResults;
    const rows = (Array.isArray(card.left) ? card.left : []).map((text, i) => {
      const want = map[i];
      const got = picked[i];
      const ok = results ? !!results[i] : false;
      const answer = Number.isInteger(want) && right[want] != null
        ? right[want]
        : (Number.isInteger(got) ? right[got] : '');
      const mark = results ? (ok ? '\u2713' : '\u2717') : '\u2013';
      const chosen = results && Number.isInteger(got)
        ? `<span class="match-chosen">${t('You chose: {x}', { x: `<bdi data-digits="keep">${richHtml(right[got] || '\u2014')}</bdi>` })}</span>`
        : '';
      return `
        <li class="match-result ${results ? (ok ? 'ok' : 'bad') : 'neutral'}">
          <span class="mark" aria-hidden="true">${mark}</span>
          <span class="match-pair-text"><bdi${textDir(text)} data-digits="keep">${richHtml(text)}</bdi> <span class="match-arrow">\u2192</span> <bdi${textDir(answer || '')} data-digits="keep">${richHtml(answer || '')}</bdi></span>
          ${chosen}
        </li>`;
    }).join('');
    const explanation = card.why
      ? `<div class="explain"${textDir(card.why)} data-digits="keep"><strong>${t('Why')}</strong>${richHtml(card.why)}</div>`
      : '';
    return `
      <div class="verdict ${study.lastCorrect ? 'right' : 'wrong'}">
        <span class="verdict-mark" aria-hidden="true">${study.lastCorrect ? '\u2713' : '\u2717'}</span>
        <span>${study.lastCorrect ? t('Correct') : t('Not quite')}</span>
      </div>
      <article class="card answer">
        <div class="card-label">${t('Correct connections')}</div>
        <ol class="match-results">${rows}</ol>
      </article>
      ${explanation}
      <div class="study-actions">
        <button class="btn btn-primary btn-lg" type="button" data-action="next">${t('Next card')}</button>
        <span class="kbd-hint">${t('or press')} <kbd>Enter</kbd></span>
      </div>`;
  }

  function choiceBlock(card) {
    const type = cardType(card);
    if (type === 'match') return matchBlock(card);
    if (type === 'tf') {
      return `
        <div class="study-actions choices">
          <button class="btn btn-lg choice-btn" type="button" data-action="pick" data-value="true">${t('True')}</button>
          <button class="btn btn-lg choice-btn" type="button" data-action="pick" data-value="false">${t('False')}</button>
        </div>
        <div class="study-actions">
          <span class="kbd-hint">${t('or press {k1} for true, {k2} for false', { k1: '<kbd>1</kbd>', k2: '<kbd>2</kbd>' })}</span>
          <button class="btn btn-ghost" type="button" data-action="reveal">${t('I don\u2019t know')}</button>
        </div>`;
    }
    // Multiple choice: show the options in a per-session order, so the answer
    // is not always in the same slot and a shared file cannot teach "always B".
    const order = study.order && study.order.length === card.choices.length
      ? study.order
      : card.choices.map((_, i) => i);
    const pictureChoices = order.map((original) => mdImages(card.choices[original]));
    const pictures = pictureChoices.some((imgs) => imgs.length)
      ? `<div class="choice-images" aria-label="${esc(t('Answer choices'))}">${order.map((original, shown) => {
          const imgs = pictureChoices[shown];
          if (!imgs.length) return '';
          return `<figure class="choice-image">
            <span class="choice-key">${choiceLabel(shown)}</span>
            <div class="choice-image-stack">${imgs.map((img) => `<img src="${esc(img.url)}" alt="${esc(img.alt)}" loading="lazy" />`).join('')}</div>
          </figure>`;
        }).join('')}</div>`
      : '';
    const buttons = order.map((original, shown) => {
      const label = stripMdImages(card.choices[original]);
      return `
      <button class="choice-option" type="button" data-action="pick" data-value="${original}">
        <span class="choice-key">${choiceLabel(shown)}</span>
        <span class="choice-text"${textDir(label)} data-digits="keep">${richHtml(label)}</span>
      </button>`;
    }).join('');

    return `
      ${pictures}
      <div class="choices-list">${buttons}</div>
      <div class="study-actions">
        <span class="kbd-hint">${t('or press {k1}–{k2}', { k1: '<kbd>1</kbd>', k2: '<kbd>4</kbd>' })}</span>
        <button class="btn btn-ghost" type="button" data-action="reveal">${t('I don\u2019t know')}</button>
      </div>`;
  }

  /** After a true/false or multiple-choice answer: mark it, explain, offer next. */
  function choiceResultBlock(card) {
    const type = cardType(card);
    if (type === 'match') return matchResultBlock(card);
    const right = !!study.lastCorrect;

    let verdict;
    if (type === 'tf') {
      verdict = card.a === 'false' ? t('False') : t('True');
    } else {
      const shownAt = study.shownOrder ? study.shownOrder.indexOf(card.correct) : card.correct;
      verdict = choiceLabel(shownAt >= 0 ? shownAt : 0) + '. ' + card.choices[card.correct];
    }

    const explanation = card.why
      ? `<div class="explain"${textDir(card.why)} data-digits="keep"><strong>${t('Why')}</strong>${richHtml(card.why)}</div>`
      : '';

    return `
      <div class="verdict ${right ? 'right' : 'wrong'}">
        <span class="verdict-mark" aria-hidden="true">${right ? '\u2713' : '\u2717'}</span>
        <span>${right ? t('Correct') : t('Not quite')}</span>
      </div>
      <article class="card answer">
        <div class="card-label">${type === 'tf' ? t('The answer') : t('Correct answer')}</div>
        <div class="card-text"${textDir(verdict)} data-digits="keep">${richHtml(verdict)}</div>
      </article>
      ${explanation}
      <div class="study-actions">
        <button class="btn btn-primary btn-lg" type="button" data-action="next">${t('Next card')}</button>
        <span class="kbd-hint">${t('or press')} <kbd>Enter</kbd></span>
      </div>`;
  }

  function revealBlock(card) {
    const cmp = compare(study.typed, card.a);
    const typedShown = study.typed.trim()
      ? `<div class="compare ${cmp ? cmp.level : ''}">
           ${t('Your answer: {answer}', { answer: `<em>${esc(study.typed)}</em>` })}
           &nbsp;${forwardArrow()}&nbsp; <strong>${cmp ? esc(cmp.label) : ''}</strong>
         </div>`
      : '';

    const explanation = card.why
      ? `<div class="explain"${textDir(card.why)} data-digits="keep"><strong>${t('Why')}</strong>${richHtml(card.why)}</div>`
      : '';

    return `
      <article class="card answer">
        <div class="card-label">${t('Answer')}</div>
        <div class="card-text"${textDir(card.a)} data-digits="keep">${richHtml(card.a)}</div>
      </article>
      ${typedShown}
      ${explanation}
      ${studyRateHtml(card)}`;
  }

  function viewSummary(deck) {
    const known = study.known.length;
    const missed = study.missed.length;
    const graded = known + missed;
    const pct = graded ? Math.round((known / graded) * 100) : 0;
    const latencies = study.reviews
      .map((review) => review.latencyMs)
      .filter((value) => Number.isFinite(value));
    const averageLatency = latencies.length
      ? Math.round(latencies.reduce((sum, value) => sum + value, 0) / latencies.length / 1000)
      : 0;

    const missedCards = study.missed
      .map((key) => study.cards.find((c) => c.key === key))
      .filter(Boolean);

    const review = missedCards.length
      ? `<h2 class="section-title">${t('Review these')}</h2>
         <ul class="card-list">${missedCards.map((c) => `
           <li class="card-row">
             <div class="card-row-body">
               <div class="q"${textDir(c.q)}><span data-digits="keep">${richHtml(c.q)}</span> ${cardTypePill(c)} ${cardLevelPill(c)} ${cardSectionPill(c)} ${missPill(c)} ${schedulePill(c)}</div>
               <div class="a"${textDir(cardAnswerLine(c))} data-digits="keep">${richHtml(cardAnswerLine(c))}</div>
             </div>
           </li>`).join('')}</ul>`
      : '';

    return `
      <section class="view">
        <div class="view-head">
          <div>
            <h1>${t('Session complete')}</h1>
            <div class="sub">${esc(deck.name)}${study.section ? ' \u00b7 ' + esc(study.section) : ''}</div>
          </div>
          <svg class="star-icon" viewBox="-52 -52 104 104" aria-hidden="true" data-action="home" role="button" aria-label="${t('Home')}"><use href="#hifz-star-point" fill="none" stroke="currentColor" stroke-width="6"/></svg>
        </div>

        <div class="score-grid">
          <div class="stat"><div class="n">${pct}%</div><div class="l">${t('First-attempt recall')}</div></div>
          <div class="stat good"><div class="n">${known}</div><div class="l">${t('got it')}</div></div>
          <div class="stat bad"><div class="n">${missed}</div><div class="l">${t('missed')}</div></div>
          <div class="stat"><div class="n">${averageLatency}s</div><div class="l">${t('Average retrieval time')}</div></div>
        </div>

        ${missed
          ? `<p class="study-note">${t('Missed cards are due again right away — {btn} brings them back until you get them right.', { btn: `<strong>${t('Study due')}</strong>` })}</p>`
          : `<p class="study-note">${t('Cards you got right are scheduled by FSRS-6 at 90% target retention. Each successful recall strengthens the memory and usually extends the next interval.')}</p>`}

        ${review}

        ${isGuest() ? `<div class="demo-end">
          <h2>${t('That’s the demo')}</h2>
          <p>${t('You studied on {n} day(s) in this browser. Create an account to keep this progress, study every chapter and build a full streak.', { n: demoState.days.length })}</p>
          <button class="btn btn-primary btn-lg" type="button" data-action="sign-up">${t('Create account')}</button>
        </div>` : ''}

        <div class="study-actions" style="margin-top:26px">
          ${missed ? `<button class="btn btn-primary btn-lg" type="button" data-action="retry-missed">${t('Study missed again')}</button>` : ''}
          <button class="btn btn-lg" type="button" data-action="restart-deck">${t(study.section ? 'Study folder again' : 'Study all again')}</button>
          <button class="btn btn-ghost btn-lg" type="button" data-action="exit-study">${t('Back to deck')}</button>
        </div>
      </section>`;
  }

  function viewSettings() {
    const seg = (l) => `
      <button class="seg-btn ${lang() === l ? 'on' : ''}" type="button" role="radio"
        data-action="set-lang" data-lang="${l}" aria-checked="${lang() === l ? 'true' : 'false'}">
        ${l === 'ar' ? 'العربية' : 'English'}
      </button>`;
    const themes = THEMES.map((th) => `
      <button class="seg-btn ${state.prefs.theme === th.id ? 'on' : ''}" type="button" role="radio"
        data-action="set-theme" data-theme="${th.id}" aria-checked="${state.prefs.theme === th.id ? 'true' : 'false'}">
        ${t(th.name)}
      </button>`).join('');
    return `
      <section class="view apple-page apple-settings">
        <section class="apple-group">
          <div class="group-head"><h2>${t('Appearance')}</h2></div>
          <div class="group-card settings-card">
            <div class="setting-row">
              <span class="setting-label">${t('Theme')}</span>
              <div class="lang-seg" role="radiogroup" aria-label="${t('Theme')}">${themes}</div>
            </div>
            <div class="setting-row">
              <span class="setting-label">${t('Language')}</span>
              <div class="lang-seg" role="radiogroup" aria-label="${t('Language')}">${seg('en')}${seg('ar')}</div>
            </div>
            <p class="setting-hint">${t('Choose the look and the language.')}</p>
          </div>
        </section>

        <section class="apple-group">
          <div class="group-head"><h2>${t('Data')}</h2><span class="group-note">${t('Preview copy only')}</span></div>
          <div class="group-card settings-rows">
            <button class="setting-link" type="button" data-action="backup-data">
              <span class="setting-link-copy"><b>${t('Backup')}</b><small>${t('Download the decks and preferences in this preview.')}</small></span>
              <span class="chev" aria-hidden="true">›</span>
            </button>
            <button class="setting-link" type="button" data-action="import-data">
              <span class="setting-link-copy"><b>${t('Import')}</b><small>${t('Add decks from a .deck file or a backup to this preview.')}</small></span>
              <span class="chev" aria-hidden="true">›</span>
            </button>
          </div>
          <p class="setting-hint">${t('These read and write the preview server on this computer only, never the live database.')}</p>
        </section>

        <section class="apple-group">
          <div class="group-head"><h2>${t('Account')}</h2></div>
          <div class="group-card settings-rows">
            <div class="setting-row static">
              <span class="setting-label">${t('Signed in as')}</span>
              <span class="setting-value">${session.user ? esc(session.user.email) : t('Guest')}</span>
            </div>
            <button class="setting-link" type="button" data-action="account" ${session.user ? '' : 'hidden'}>
              <span class="setting-link-copy"><b>${t('Account details')}</b><small>${t('Email, role, and sign out.')}</small></span>
              <span class="chev" aria-hidden="true">›</span>
            </button>
            <button class="setting-link" type="button" data-action="sign-out" ${session.user ? '' : 'hidden'}>
              <span class="setting-link-copy"><b>${t('Sign out')}</b><small>${t('The library stays; card content is not kept on this device.')}</small></span>
              <span class="chev" aria-hidden="true">›</span>
            </button>
            <button class="setting-link" type="button" data-action="sign-in" ${session.user ? 'hidden' : ''}>
              <span class="setting-link-copy"><b>${t('Sign in')}</b><small>${t('Open your library from the server.')}</small></span>
              <span class="chev" aria-hidden="true">›</span>
            </button>
          </div>
        </section>
      </section>`;
  }

  /* ------------------------------------------------------- backup / import */

  function downloadFile(name, text, mime) {
    const blob = new Blob([text], { type: mime || 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function backupData() {
    const owned = state.decks;
    if (!owned.length) { toast(t('Nothing to back up yet')); return; }
    const payload = {
      format: 'flashcards.backup',
      version: 1,
      exportedAt: new Date().toISOString(),
      note: 'Hifz preview backup. Restores only into the preview server.',
      prefs: state.prefs,
      decks: owned.map((d) => Object.assign({ format: 'flashcards.deck', version: 1 }, toServer(d)))
    };
    const day = new Date().toISOString().slice(0, 10);
    downloadFile('hifz-preview-backup-' + day + '.json', JSON.stringify(payload, null, 2));
    toast(t('Backup downloaded · {n} decks', { n: owned.length }), undefined, undefined, 'ok');
  }

  /** Accepts a library backup, one deck file, or a bare array of decks. */
  async function importData(file) {
    if (!file) return;
    if (!session.user) { openAuth('login'); return; }
    let parsed;
    try {
      parsed = JSON.parse(await file.text());
    } catch (e) {
      toast(t('That file is not valid JSON'));
      return;
    }
    const list = Array.isArray(parsed) ? parsed
      : Array.isArray(parsed.decks) ? parsed.decks
        : parsed.deck ? [parsed.deck] : [parsed];
    let added = 0;
    for (const raw of list) {
      if (!raw || !Array.isArray(raw.cards)) continue;
      const id = uid();
      const deck = fromServer(Object.assign({}, raw, {
        id,
        name: raw.title || raw.name || t('Imported deck'),
        cards: raw.cards.map((c) => Object.assign({}, c)),
      }));
      deck.ownerId = session.user.id;
      state.decks.push(deck);
      const ok = await pushDeck(deck);
      if (ok) added += 1;
      else { state.decks = state.decks.filter((d) => d.id !== id); break; }
    }
    cacheSummaries();
    saveState();
    render();
    toast(added
      ? t(added === 1 ? 'Imported {n} deck' : 'Imported {n} decks', { n: added })
      : t('No decks found in that file'), undefined, undefined, added ? 'ok' : undefined);
  }

  /* ---------------------------------------------------------------- landing */

  const LANDING_KEY = 'hifz-landing-seen';
  const landingSeen = () => {
    try { return localStorage.getItem(LANDING_KEY) === '1'; } catch (e) { return false; }
  };
  const markLandingSeen = () => {
    try { localStorage.setItem(LANDING_KEY, '1'); } catch (e) { /* ignore */ }
  };

  /** Subscription plans page. Payment provider is not connected yet. */
  function viewSubscribe() {
    const decks = (state.decks && state.decks.length) ? state.decks : (state.cache || []);
    const deckOptions = decks.length
      ? decks.map((d) => ({ value: d.id, label: d.name }))
      : [{ value: '', label: t('No decks available') }];
    // The pricing section is shared with the landing page (pricing.js + pricing.css).
    const pricing = window.HIFZ_PRICING;
    const body = pricing ? pricing.render({
      t: t,
      formatNumber: (v) => HifzDigits.toWesternDigits(v),
      cta: (plan, label, variant) => `<button class="plan-btn ${variant === 'solid' ? 'is-solid' : 'is-outline'}" type="button" data-action="plan-choose" data-plan="${plan}"${plan === 'single' && !decks.length ? ' disabled' : ''}>${label}</button>`,
      select: { id: 'plan-deck', label: 'Pick a deck', options: deckOptions, disabled: !decks.length },
      note: t('Secure payment · WhatsApp support · Not sure which plan fits? Ask us')
    }) : '';
    return `
      <section class="view subscribe-view" aria-labelledby="plans-title">
        ${body}
      </section>`;
  }

  /** Visitor landing page: hero, spacing track, how-it-works, demo CTA. */
  function viewLanding() {
    const track = [
      { x: '2%', s: '1rem', g: '2px', i: 0, label: 'Day one' },
      { x: '22%', s: '1.6rem', g: '5px', i: 1, label: 'In 3 days' },
      { x: '48%', s: '2.4rem', g: '9px', i: 2, label: 'In a week' },
      { x: '92%', s: '3.6rem', g: '16px', i: 3, label: 'In 3 weeks' }
    ];
    return `
      <section class="view landing-view hero" dir="${isAr() ? 'rtl' : 'ltr'}">
        <div class="clouds" aria-hidden="true"><div class="fog f1"></div><div class="fog f2"></div><div class="fog f3"></div></div>
        <button class="btn btn-ghost toggle landing-theme-toggle" type="button" data-action="landing-theme"
          style="position:fixed;top:18px;right:max(16px,4vw);z-index:21" aria-label="${t('Switch theme')}" title="${t('Switch theme')}">
          <svg class="i-moon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5z"/></svg>
          <svg class="i-sun" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>
        </button>
        <div class="landing-hero">
          <h1 class="landing-title" lang="ar">${t('Memorise smarter, not longer.')}</h1>
          <p class="landing-lede">${t('Hifz is a flashcard site built on spaced repetition and active recall — the two methods research shows work best for long-term memory.')}</p>
          <div class="landing-actions">
            <button class="btn btn-primary btn-lg" type="button" data-action="sign-up">${t('Start free')}</button>
            <button class="btn btn-ghost btn-lg" type="button" data-action="landing-demo">${t('Try without an account')}</button>
          </div>
        </div>

        <div class="landing-block">
          <h2>${t('Every successful review delays the next')}</h2>
          <p class="landing-sub">${t('The card returns just before you would forget it, and each time you remember, it waits longer. Review less, retain more.')}</p>
          <div class="landing-track" role="img" aria-label="${t('An example review schedule')}">
            ${track.map((n) => `
              <div class="landing-node" style="--x:${n.x};--s:${n.s};--g:${n.g};--i:${n.i}">
                <svg viewBox="0 0 24 24" aria-hidden="true"><use href="#star"/></svg>
                <span>${t(n.label)}</span>
              </div>`).join('')}
          </div>
          <p class="landing-note">${t('An example review schedule.')}</p>
        </div>

        <div class="landing-block">
          <h2>${t('How the decks are built')}</h2>
          <div class="landing-cols">
            <div class="landing-col">
              <h3>${t('Active recall')}</h3>
              <p>${t('Every card faces you as a question, so the answer comes out of your memory instead of being reread. That is what builds recall.')}</p>
            </div>
            <div class="landing-col">
              <h3>${t('Spaced repetition')}</h3>
              <p>${t('Reviews are spread across days, so nothing is crammed the night before the exam.')}</p>
            </div>
            <div class="landing-col">
              <h3>${t('Short decks with folders')}</h3>
              <p>${t('Each subject is split into folders and past-exam questions, so you pick what to study today and move forward piece by piece.')}</p>
            </div>
          </div>
        </div>

        <div class="landing-block landing-final">
          <h2>${t('Try it before you sign up')}</h2>
          <p>${t('Browse all decks and open the first two chapters and one past exam of each subject, without an account.')}</p>
          <div class="landing-actions">
            <button class="btn btn-primary btn-lg" type="button" data-action="landing-demo">${t('Try without an account')}</button>
            <button class="btn btn-ghost btn-lg" type="button" data-action="sign-up">${t('Start free')}</button>
          </div>
        </div>
        <b class="comet"></b>
      </section>`;
  }

  /* ------------------------------------------------------------- onboarding */

  const ONBOARDING_KEY = 'hifz.onboarding.v1';

  function emptyOnboarding() {
    return { step: 1, track: '', subjects: [], goal: 0, completed: false, starter: null };
  }

  function normalizeOnboarding(raw) {
    const src = raw && typeof raw === 'object' ? raw : {};
    const step = Number(src.step);
    const subjects = Array.isArray(src.subjects)
      ? src.subjects.filter((id, i, arr) => typeof id === 'string' && id && arr.indexOf(id) === i)
      : [];
    let starter = null;
    const rawStarter = src.starter && typeof src.starter === 'object' ? src.starter : null;
    if (rawStarter && typeof rawStarter.deckId === 'string' && rawStarter.deckId &&
        Array.isArray(rawStarter.keys) && rawStarter.keys.length > 0 && rawStarter.keys.length <= 5) {
      const keys = [];
      let keysOk = true;
      for (let i = 0; i < rawStarter.keys.length; i += 1) {
        const key = rawStarter.keys[i];
        if (typeof key !== 'string' || !key || keys.indexOf(key) !== -1) { keysOk = false; break; }
        keys.push(key);
      }
      const index = rawStarter.index;
      if (keysOk && Number.isInteger(index) && index >= 0) {
        starter = { deckId: rawStarter.deckId, keys: keys, index: index };
      }
    }
    return {
      step: Number.isInteger(step) && step >= 1 && step <= 7 ? step : 1,
      track: src.track === 'literary' || src.track === 'science' ? src.track : '',
      subjects: subjects,
      goal: src.goal === 10 || src.goal === 20 || src.goal === 30 ? src.goal : 0,
      completed: src.completed === true,
      starter: starter
    };
  }

  function loadOnboarding() {
    try {
      const raw = localStorage.getItem(ONBOARDING_KEY);
      return raw ? normalizeOnboarding(JSON.parse(raw)) : emptyOnboarding();
    } catch (e) {
      return emptyOnboarding();
    }
  }

  function saveOnboarding() {
    try {
      localStorage.setItem(ONBOARDING_KEY, JSON.stringify(onboarding));
    } catch (e) { /* storage unavailable */ }
  }

  let onboarding = loadOnboarding();
  let onboardingReplay = false;

  const onboardingActive = () =>
    isGuest() && (onboardingReplay || !onboarding.completed);
  // The list helper (const onboardingDecks = visibleDecks(state.decks)) is a function below.
  function onboardingDecks() {
    return visibleDecks(state.decks);
  }

  function onboardingChosenDeckIds() {
    const allowed = new Set(onboardingDecks().map((d) => d.id));
    return onboarding.subjects.filter((id) => allowed.has(id));
  }

  function onboardingProgress(step) {
    const pct = Math.round(((step - 2) / 5) * 100);
    return `<div class="onboarding-progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}" aria-label="${t('Progress')}"><span class="onboarding-progress-fill" style="width:${pct}%"></span></div>`;
  }

  function goOnboardingStep(step) {
    onboarding.step = Math.min(7, Math.max(1, step));
    saveOnboarding();
    render();
  }

  function viewOnboarding() {
    const step = onboarding.step;
    const current = onboarding.track || '';
    const chosen = onboardingChosenDeckIds();
    const goal = onboarding.goal;
    const canBack = step >= 2 && step <= 5;
    const back = canBack
      ? `<button class="onboarding-back" type="button" data-action="onboarding-back" aria-label="${t('Back')}">${backArrow()}</button>`
      : '';
    const next = t('Continue');
    let body = '';

    if (step === 1) {
      body = `
        <div class="onboarding-brand" aria-hidden="true">
          <span class="brand-ar" lang="ar" dir="rtl">حفظ</span>
          <span class="brand-name">Hifz</span>
        </div>
        <h1 class="onboarding-title">${t('Cards help you memorise, a little every day.')}</h1>
        <div class="onboarding-actions">
          <button class="btn btn-primary btn-lg" type="button" data-action="onboarding-next">${t('Start now')}</button>
          <button class="btn btn-ghost btn-lg onboarding-fullscreen" type="button" data-action="fullscreen-guide">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 3H5a2 2 0 0 0-2 2v3M16 3h3a2 2 0 0 1 2 2v3M21 16v3a2 2 0 0 1-2 2h-3M3 16v3a2 2 0 0 0 2 2h3"/></svg>
            <span>${t('Full screen')}</span>
          </button>
          <button class="btn btn-ghost btn-lg" type="button" data-action="sign-in">${t('I have an account')}</button>
        </div>`;
    } else if (step === 2) {
      body = `
        <div class="onboarding-star" aria-hidden="true">${starStageSvg('protostar', 'star-art onboarding-star-art')}</div>
        <h1 class="onboarding-title">${t('Welcome! Three quick questions, then your first cards.')}</h1>
        <div class="onboarding-actions">
          <button class="btn btn-primary btn-lg" type="button" data-action="onboarding-next">${next}</button>
        </div>`;
    } else if (step === 3) {
      const tracks = [['science', 'Science'], ['literary', 'Literary']];
      body = `
        <h1 class="onboarding-title">${t('What is your track?')}</h1>
        <div class="onboarding-options onboarding-tracks" role="radiogroup" aria-label="${t('Study track')}">
          ${tracks.map(([id, label]) => {
            const on = current === id;
            return `<button class="onboarding-option${on ? ' on' : ''}" type="button" role="radio" aria-checked="${on}" data-action="onboarding-track" data-track="${id}">${t(label)}</button>`;
          }).join('')}
        </div>
        <div class="onboarding-actions">
          <button class="btn btn-primary btn-lg" type="button" data-action="onboarding-next"${current ? '' : ' disabled'}>${next}</button>
        </div>`;
    } else if (step === 4) {
      body = `
        <h1 class="onboarding-title">${t('What do you want to study?')}</h1>
        <div class="onboarding-options onboarding-subjects" role="group" aria-label="${t('What do you want to study?')}">
          ${onboardingDecks().map((deck) => {
            const id = deck.id;
            const on = chosen.includes(id);
            return `<button class="onboarding-option${on ? ' on' : ''}" type="button" aria-pressed="${on}" data-action="onboarding-subject" data-subject="${esc(id)}">${esc(deck.name)}</button>`;
          }).join('')}
        </div>
        ${onboardingDecks().length ? '' : `<p class="onboarding-note">${t('No subjects for this track yet.')}</p>`}
        <div class="onboarding-actions">
          <button class="btn btn-primary btn-lg" type="button" data-action="onboarding-next"${chosen.length ? '' : ' disabled'}>${next}</button>
        </div>`;
    } else if (step === 5) {
      body = `
        <h1 class="onboarding-title">${t('What is your daily goal?')}</h1>
        <div class="onboarding-options onboarding-goals" role="radiogroup" aria-label="${t('What is your daily goal?')}">
          ${[[10, '10 cards'], [20, '20 cards'], [30, '30 cards']].map(([n, label]) => {
            const on = goal === n;
            return `<button class="onboarding-option${on ? ' on' : ''}" type="button" role="radio" aria-checked="${on}" data-action="onboarding-goal" data-goal="${n}">${t(label)}</button>`;
          }).join('')}
        </div>
        <div class="onboarding-actions">
          <button class="btn btn-primary btn-lg" type="button" data-action="onboarding-commit"${goal ? '' : ' disabled'}>${t("I'm committed")}</button>
        </div>`;
    } else if (step === 7) {
      body = `
        <div class="onboarding-star" aria-hidden="true">${starStageSvg('star', 'star-art onboarding-star-art')}</div>
        <h1 class="onboarding-title">${t('You lit your star!')}</h1>
        <p class="onboarding-text">${t('This is day one of your streak. Study tomorrow to keep it shining.')}</p>
        <div class="onboarding-actions">
          <button class="btn btn-primary btn-lg" type="button" data-action="onboarding-finish">${t('Go to home')}</button>
        </div>`;
    } else {
      body = `
        <div class="onboarding-star" aria-hidden="true">${starStageSvg('protostar', 'star-art onboarding-star-art')}</div>`;
    }

    return `
      <section class="view onboarding-view" dir="${isAr() ? 'rtl' : 'ltr'}">
        ${step >= 3 ? onboardingProgress(step) : ''}
        <div class="onboarding-top">${back}<button class="onboarding-skip" type="button" data-action="onboarding-skip">${t('Skip')}</button></div>
        <div class="onboarding-body">${body}</div>
      </section>`;
  }

  async function beginOnboardingStudy() {
    const deck = getDeck(onboarding.subjects[0]);
    if (!deck || !deck.cards.length) {
      onboarding.step = 5;
      saveOnboarding();
      render();
      return false;
    }
    const saved = onboarding.starter;
    const reusable = saved && saved.deckId === deck.id &&
      Array.isArray(saved.keys) && saved.keys.length > 0 &&
      saved.keys.every((key) => deck.cards.some((c) => (c.key || c.id) === key));
    let keys;
    let startIndex = 0;
    if (reusable) {
      keys = saved.keys.slice();
      startIndex = Number.isInteger(saved.index) && saved.index >= 0 ? saved.index : 0;
    } else {
      keys = deck.cards.slice(0, 5).map((c) => c.key || c.id);
      onboarding.starter = { deckId: deck.id, keys: keys.slice(), index: 0 };
      saveOnboarding();
    }
    if (startIndex >= keys.length) {
      onboarding.step = 7;
      saveOnboarding();
      render();
      return false;
    }
    const ok = await startStudy(deck, keys, 'onboarding');
    if (!ok) {
      onboarding.step = 5;
      saveOnboarding();
      render();
    }
    return ok;
  }
  // Reached from function viewOnboarding( on the commit step.

  function render() {
    if (onboardingActive()) {
      if (route.name === 'study' && study && study.onboarding) {
        app.innerHTML = viewStudy();
        afterStudyRender();
        document.body.classList.add('onboarding-open', 'sheet-open');
        return;
      }
      app.innerHTML = viewOnboarding();
      document.body.classList.add('onboarding-open');
      document.body.classList.remove('subscribe-route', 'streak-route', 'sheet-open');
      return;
    }
    document.body.classList.remove('onboarding-open');
    if (route.name === 'decks' && session.checked && !session.user && !landingSeen()) {
      window.location.replace('index.html');
      return;
    }
    if (route.name === 'decks') app.innerHTML = viewDecks();
    else if (route.name === 'deck') {
      const deck = getDeck(route.deckId);
      app.innerHTML = deck ? viewDeck(deck) : viewDecks();
    } else if (route.name === 'manage') {
      const deck = getDeck(route.deckId);
      if (deck && canEdit(deck) && manage) app.innerHTML = viewManage(deck);
      else {
        route = { name: deck ? 'deck' : 'decks', deckId: deck ? deck.id : null };
        app.innerHTML = deck ? viewDeck(deck) : viewDecks();
      }
    } else if (route.name === 'study') { app.innerHTML = viewStudy(); afterStudyRender(); }
    else if (route.name === 'streak') app.innerHTML = viewStreak();
    else if (route.name === 'settings') app.innerHTML = viewSettings();
    else if (route.name === 'landing') app.innerHTML = viewLanding();
    else if (route.name === 'subscribe') app.innerHTML = viewSubscribe();
    else app.innerHTML = viewDecks();

    const navName = route.name === 'streak' ? 'streak'
      : route.name === 'settings' ? 'settings'
        : route.name === 'landing' ? 'landing'
          : route.name === 'subscribe' ? homeTab
            : route.name === 'decks' ? homeTab : 'decks';
    setNavActive(navName);
    document.body.classList.toggle('subscribe-route', route.name === 'subscribe');
    document.body.classList.toggle('streak-route', route.name === 'streak');
    document.body.classList.toggle('sheet-open', route.name === 'deck' || route.name === 'study');
    updateDueButton();
    updateTrackSwitch();

    const counts = `${totalCards()} ${t(totalCards() === 1 ? 'card' : 'cards')} ${t('across')} ${state.decks.length} ${t(state.decks.length === 1 ? 'deck' : 'decks')}.`;
    if (session.user) {
      $('#footer-note').textContent = t('Signed in as {email} · {counts}', { email: session.user.email, counts: counts });
    } else if (isGuest()) {
      $('#footer-note').textContent = t('Guest demo · progress stays in this browser until you create an account.');
    } else if (!session.online) {
      $('#footer-note').textContent = t('Server unreachable · decks stay locked until you can sign in.');
    } else if (state.cache.length) {
      $('#footer-note').textContent = t(state.cache.length === 1
        ? '{n} deck locked · sign in to open your library.'
        : '{n} decks locked · sign in to open your library.', { n: state.cache.length });
    } else {
      $('#footer-note').textContent = t('Sign in to load your decks from the server.');
    }
  }

  /* --------------------------------------------------------------- study */

  const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  /**
   * Size the flip area to its tallest face, then start the flip when the
   * answer was revealed. Runs after every study render; the flip itself is the
   * CSS transition on .flip-inner.
   */
  function afterStudyRender() {
    if (!study) return;
    const inner = $('#flip-inner');
    if (!inner) return;
    const front = inner.querySelector('.flip-face.front');
    const back = inner.querySelector('.flip-face.back');
    // The back face is pinned (inset: 0) to the flip area, so its height is the
    // front's height until the area is resized; scrollHeight reports the true
    // content height once its children are kept from flex-shrinking.
    const frontH = front ? front.scrollHeight : 0;
    const backH = back && study.revealed ? back.scrollHeight : 0;
    if (back) back.classList.toggle('center', backH > 0 && backH <= frontH);
    inner.style.height = frontH + 'px';
    if (!study.revealed) return;
    // Commit the pre-flip state first, then flip and grow in one style change
    // so both transition together. (A rAF would be throttled in a background tab.)
    void inner.offsetWidth;
    inner.style.height = Math.max(frontH, backH) + 'px';
    if (study.glowGood) inner.classList.add('glow-good');
    inner.classList.add('flipped');
  }

  function shuffled(list) {
    const out = list.slice();
    for (let i = out.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = out[i]; out[i] = out[j]; out[j] = tmp;
    }
    return out;
  }

  /* ------------------------------------------- difficulty & miss history */

  // Study history lives on the server, keyed by the card's stable key, and
  // arrives on each card as `misses` plus the spaced-repetition schedule
  // (`due`, `interval`, `reps`). It is not stored in this browser.

  function cardMisses(card) {
    return card && card.misses ? card.misses : 0;
  }

  /** When the schedule says this card is next due, or null if it never is. */
  function cardDue(card) {
    return card && Number.isFinite(card.due) ? card.due : null;
  }

  /** A card is due when its review time has arrived (a miss makes it due now). */
  function dueNow(card) {
    const due = cardDue(card);
    return due !== null && due <= Date.now();
  }

  function dueCards(deck) {
    return deck.cards.filter(dueNow);
  }

  /** Remember one key without duplicates; a card can be graded more than once. */
  function addOnce(list, key) {
    if (!key || list.indexOf(key) !== -1) return;
    list.push(key);
  }

  /**
   * Keep the pulled deck in step after the server records a result, so the
   * pills and due counts update without a full reload.
   */
  function applyProgress(card) {
    if (!study || !card) return;
    const deck = getDeck(card.deckId || study.deckId);
    if (deck) {
      const target = deck.cards.find((c) => (c.key || c.id) === card.key);
      if (target) {
        target.misses = card.misses || 0;
        target.due = cardDue(card);
        target.interval = card.interval || 0;
        target.reps = card.reps || 0;
        target.lastAt = card.lastAt || 0;
        target.stability = card.stability || 0;
        target.memoryDifficulty = card.memoryDifficulty;
        target.model = card.model;
        target.lastRating = card.lastRating;
      }
    }
    cacheSummaries();
    saveState();
  }

  /** Copy the schedule fields out of a grade response onto the card. */
  function readSchedule(card, data) {
    card.misses = data.misses || 0;
    card.due = Number.isFinite(data.due) ? data.due : null;
    card.interval = data.interval || 0;
    card.reps = data.reps || 0;
    card.lastAt = finiteNumber(data.lastAt, card.lastAt || 0);
    card.stability = finiteNumber(data.stability, card.stability || 0);
    card.memoryDifficulty = finiteNumber(data.memoryDifficulty, card.memoryDifficulty || 5);
    card.model = data.model || card.model || 'legacy';
    card.lastRating = data.lastRating || card.lastRating || null;
  }

  /**
   * A missed card comes back later in this same session, a few cards down, so
   * "sooner when you miss" holds even inside one sitting.
   */
  function requeueMissed(card) {
    if (!study || !card || study.onboarding) return;
    const remaining = study.cards.length - study.index - 1;
    const gap = Math.min(3, remaining);
    study.cards.splice(study.index + 1 + gap, 0, card);
  }

  function missedCards(deck) {
    return deck.cards.filter((c) => (c.misses || 0) > 0);
  }

  /**
   * Session order: what the schedule says to review now comes first, oldest due
   * first, then scheduled, then new.
   */
  function orderStudyCards(cards, newLimit) {
    return HifzLearning.buildQueue(cards, {
      now: Date.now(),
      newLimit: newLimit || 10,
      backlogThreshold: 50
    });
  }

  /**
   * The option order for one multiple-choice card. Shuffling is about honesty,
   * not variety: a fixed order lets a student learn "the answer is always B",
   * and anyone rereading a shared file learns the positions instead of the
   * material. Probability over 4 options is a coin-flip test otherwise.
   *
   * `1 in 4` is worth guarding even on a single pass, so the order is chosen
   * per card per session.
   */
  function optionOrder(card) {
    const idx = card.choices.map((_, i) => i);
    const order = shuffled(idx);
    // Never present the correct answer in the same slot as last time on this
    // card, which would happen 1 time in 4 by chance.
    const correctAt = order.indexOf(card.correct);
    if (card.choices.length > 1 && correctAt === 0) {
      const swapWith = 1 + Math.floor(Math.random() * (order.length - 1));
      const tmp = order[0]; order[0] = order[swapWith]; order[swapWith] = tmp;
    }
    return order;
  }

  /** Local copy of server gradeCard, for guest study without a round trip. */
  function gradeLocalCard(card, op, body) {
    const input = body || {};
    if (op === 'reveal') {
      if (card.type === 'tf' || card.type === 'mcq' || card.type === 'match') {
        // Graded cards are scored from the submitted answer, not from a button
        // press. The result is committed here and /mark refuses the same card.
        return gradeLocalCard(card, 'answer', { value: input.response, dontKnow: input.dontKnow });
      }
      return {
        out: { a: card.a, why: card.why || '', items: card.items || null, required: card.required || 0 },
        commit: false,
        correct: false
      };
    }

    if (op === 'answer') {
      if (card.type !== 'tf' && card.type !== 'mcq' && card.type !== 'match') return null;
      if (input.dontKnow === true) {
        return {
          out: {
            correct: false,
            a: card.a,
            why: card.why || '',
            correctIndex: card.type === 'mcq' ? card.correct : null,
            correctMap: card.type === 'match' ? card.match : null,
            results: card.type === 'match' ? card.match.map(() => false) : null,
            rating: 'again'
          },
          commit: true,
          correct: false,
          rating: 'again'
        };
      }
      let correct = false;
      let results = null;
      if (card.type === 'tf') {
        const value = input.value === true || String(input.value).trim().toLowerCase() === 'true';
        correct = String(card.a) === (value ? 'true' : 'false');
      } else if (card.type === 'mcq') {
        const value = parseInt(input.value, 10);
        correct = Number.isFinite(value) && value === card.correct;
      } else {
        const given = input.value && typeof input.value === 'object' ? input.value : {};
        const picked = card.match.map((_, i) => parseInt(given[i], 10));
        const complete = picked.every((v) => Number.isFinite(v));
        results = card.match.map((want, i) => picked[i] === want);
        correct = complete && results.every(Boolean);
      }
      const rating = correct ? 'good' : 'again';
      return {
        out: {
          correct: correct,
          a: card.a,
          why: card.why || '',
          correctIndex: card.type === 'mcq' ? card.correct : null,
          correctMap: card.type === 'match' ? card.match : null,
          results: results,
          rating: rating
        },
        commit: true,
        correct: correct,
        rating: rating
      };
    }

    if (op === 'mark' && (card.type === 'tf' || card.type === 'mcq' || card.type === 'match')) {
      // Graded cards are scored from the submitted answer on /reveal or /answer.
      // A rating button must not be able to override that result.
      return { error: 'Graded cards are graded on reveal' };
    }

    const known = input.known !== false;
    const rating = input.dontKnow === true
      ? 'again'
      : (['again', 'hard', 'good', 'easy'].includes(input.rating)
        ? input.rating
        : (known ? 'good' : 'again'));
    return { out: { known: rating !== 'again', rating: rating }, commit: true, correct: rating !== 'again', rating: rating };
  }

  function promptToCard(p) {
    const dueNum = parseInt(p.due, 10);
    return {
      id: p.key,
      key: p.key,
      type: cardType(p),
      q: String(p.q || ''),
      img: p.img || '',
      a: '',
      why: '',
      items: null,
      itemCount: parseInt(p.itemCount, 10) || 0,
      required: parseInt(p.required, 10) || 0,
      level: p.level || '',
      difficulty: cardDifficulty(p),
      conceptId: p.conceptId || 'Deck::general',
      retrieval: p.retrieval || 'recall',
      promptKind: p.promptKind || 'fact',
      section: cleanSectionName(p.section),
      exam: !!p.exam,
      choices: Array.isArray(p.choices) ? p.choices.slice() : undefined,
      left: Array.isArray(p.left) ? p.left.slice() : undefined,
      right: Array.isArray(p.right) ? p.right.slice() : undefined,
      correct: null,
      misses: parseInt(p.misses, 10) || 0,
      due: Number.isFinite(dueNum) ? dueNum : null,
      interval: parseInt(p.interval, 10) || 0,
      reps: parseInt(p.reps, 10) || 0,
      lastAt: finiteNumber(p.lastAt, 0),
      stability: finiteNumber(p.stability, 0),
      memoryDifficulty: finiteNumber(p.memoryDifficulty, 5),
      model: p.model || 'legacy',
      lastRating: p.lastRating || null,
      prompt: true
    };
  }

  function currentCard() {
    return study ? study.cards[study.index] || null : null;
  }

  function studyPath(card) {
    const root = isGuest()
      ? '/api/demo/decks/'
      : '/api/decks/';
    return root + encodeURIComponent(card.deckId || study.deckId) + '/study/' + encodeURIComponent(card.key);
  }

  /** A guest's answer is graded and scheduled in this browser. */
  function commitDemo(card, rating) {
    const normalized = typeof rating === 'string' ? rating : (rating ? 'good' : 'again');
    const state = demoNextState(card.key, card.deckId || study.deckId, normalized, card);
    readSchedule(card, state);
    demoEvent('demo_card_studied');
  }

  /** Fetch every due card, following the server's pagination. */
  async function fetchDueCards(track) {
    const cards = [];
    let offset = 0;
    for (let page = 0; page < 20; page += 1) {
      const data = await api('GET', '/api/study-due?track=' + encodeURIComponent(track) +
        '&offset=' + offset + '&limit=5000');
      const batch = data.cards || [];
      for (const p of batch) {
        const c = promptToCard(p);
        c.deckId = p.deckId;
        c.deckName = p.deckName;
        cards.push(c);
      }
      if (!data.truncated || !batch.length) break;
      offset += batch.length;
    }
    return cards;
  }

  /** The home screen's one-tap session: every due card across all decks. */
  async function startDueStudy() {
    if (isGuest()) {
      // The local demo schedule decides what is due; every card here is in the
      // server's unlocked slice, so no locked card can enter the session.
      const cards = [];
      visibleDecks(state.decks).forEach((deck) => {
        deck.cards.forEach((p) => {
          const c = Object.assign({}, p, { deckId: deck.id, deckName: deck.name });
          const prog = demoProgress(deck.id, c.key);
          if (prog) Object.assign(c, {
            misses: prog.misses, due: prog.due, interval: prog.interval, reps: prog.reps,
            lastAt: prog.lastAt, stability: prog.stability,
            memoryDifficulty: prog.memoryDifficulty, model: prog.model, lastRating: prog.lastRating
          });
          if (dueNow(c)) cards.push(c);
        });
      });
      if (!cards.length) { toast(t('Nothing is due right now')); return; }
      startMixedStudy(cards);
      return;
    }
    if (!session.user) { toast(t('Sign in to study')); openAuth('login'); return; }
    if (!session.online) { toast(t('Studying needs the server connection')); return; }

    let cards;
    try {
      cards = await fetchDueCards(selectedTrack());
    } catch (e) {
      if (!handleAuthError(e)) toast(e.message || t('Could not start the session'));
      return;
    }
    if (!cards.length) { toast(t('Nothing is due right now')); return; }
    startMixedStudy(cards);
  }

  /** Begin (or continue) a session that mixes cards from several decks. */
  function startMixedStudy(cards) {
    study = {
      deckId: null,
      deckName: t('Due today'),
      section: '',
      cards: orderStudyCards(cards),
      index: 0,
      revealed: false,
      typed: '',
      known: [],
      missed: [],
      lastCorrect: null,
      shownOrder: null,
      order: null,
      scope: 'due',
      busy: false,
      allDue: true,
      streak: 0,
      bestStreak: 0,
      marks: {},
      reviews: [],
      dontKnow: false,
      onBreak: false,
      breakShown: false,
      firstAttemptLatencyMs: null
    };
    route = { name: 'study', deckId: null };
    startStudyTimer();
    prepareCard();
    render();
    focusStudyInput();
  }

  async function startStudy(deck, keys, scope, resume) {
    if (!session.user && !isGuest()) { toast(t('Sign in to study')); openAuth('login'); return false; }
    if (session.user && !session.online) { toast(t('Studying needs the server connection')); return false; }

    // A selected section limits every kind of session: all cards or due only.
    // The deck list still holds the authoritative section list.
    const onboardingSession = scope === 'onboarding';
    const section = onboardingSession ? '' : selectedSection(deck);

    let data = null;
    let cards;
    if (isGuest()) {
      // Guests study the cached demo slice locally; the schedule lives here.
      cards = (deck.cards || []).map((c) => Object.assign({}, c, { deckId: deck.id, deckName: deck.name }));
      cards.forEach((c) => {
        const p = demoProgress(deck.id, c.key);
        if (p) Object.assign(c, {
          misses: p.misses, due: p.due, interval: p.interval, reps: p.reps,
          lastAt: p.lastAt, stability: p.stability,
          memoryDifficulty: p.memoryDifficulty, model: p.model, lastRating: p.lastRating
        });
      });
    } else {
      try {
        data = await api('GET', '/api/decks/' + encodeURIComponent(deck.id) + '/study');
      } catch (e) {
        if (!handleAuthError(e)) toast(e.message || t('Could not start the session'));
        return false;
      }
      // The server sends prompts only. Answers are fetched one card at a time.
      cards = (data.cards || []).map(promptToCard);
    }

    if (onboardingSession) resume = null;

    if (resume) {
      const savedKeys = Array.isArray(resume.cards) ? resume.cards : [];
      const savedIndex = Number.isInteger(resume.index) ? resume.index : 0;
      const byKey = new Map(cards.map((c) => [c.key, c]));
      const queue = [];
      let before = 0;
      savedKeys.forEach((key, i) => {
        const card = byKey.get(key);
        if (i < savedIndex && card) before += 1;
        if (card) queue.push(card);
      });
      if (!queue.length || before >= queue.length) {
        clearStudyResume();
        toast(t('That saved session is no longer available'));
        return false;
      }
      const available = new Set(queue.map((c) => c.key));
      const kept = (list) => (Array.isArray(list) ? list.filter((key) => available.has(key)) : []);
      study = {
        deckId: deck.id,
        deckName: (data && data.deck && data.deck.name) || deck.name || resume.deckName || t('Deck'),
        section: resume.section || '',
        cards: queue,
        index: before,
        revealed: false,
        typed: '',
        known: kept(resume.known),
        missed: kept(resume.missed),
        lastCorrect: null,
        shownOrder: null,
        order: null,
        scope: resume.scope || scope || 'all',
        demo: !!(isGuest() && deck.demo),
        busy: false,
        streak: Number(resume.streak) || 0,
        bestStreak: Number(resume.bestStreak) || 0,
        marks: resume.marks && typeof resume.marks === 'object' ? Object.assign({}, resume.marks) : {},
        reviews: Array.isArray(resume.reviews) ? resume.reviews.slice() : [],
        dontKnow: false,
        onBreak: false,
        breakShown: !!resume.breakShown,
        firstAttemptLatencyMs: null
      };
      route = { name: 'study', deckId: deck.id };
      startStudyTimer();
      prepareCard();
      render();
      focusStudyInput();
      saveStudyResume();
      return true;
    }

    if (onboardingSession) {
      const byKey = new Map(cards.map((c) => [c.key, c]));
      if (keys && keys.length) cards = keys.map((key) => byKey.get(key)).filter(Boolean);
    } else if (keys && keys.length) {
      const want = new Set(keys);
      cards = cards.filter((c) => want.has(c.key));
    } else if (section) {
      cards = cards.filter((c) => inSection(c, section));
    }
    if (!cards.length) { toast(t('There are no cards in that session')); return false; }
    if (!onboardingSession) cards = orderStudyCards(cards, cards.length);

    let startIndex = 0;
    if (onboardingSession && onboarding.starter && onboarding.starter.deckId === deck.id) {
      const savedIndex = Number.isInteger(onboarding.starter.index) ? onboarding.starter.index : 0;
      startIndex = Math.min(Math.max(savedIndex, 0), cards.length - 1);
    }

    study = {
      deckId: deck.id,
      deckName: (data && data.deck && data.deck.name) || deck.name,
      section: section,
      cards: cards,
      index: startIndex,
      revealed: false,
      typed: '',
      known: [],
      missed: [],
      lastCorrect: null,
      shownOrder: null,
      order: null,
      scope: scope || 'all',
      onboarding: onboardingSession,
      demo: !!(isGuest() && deck.demo),
      busy: false,
      streak: 0,
      bestStreak: 0,
      marks: {},
      reviews: [],
      dontKnow: false,
      onBreak: false,
      breakShown: false,
      firstAttemptLatencyMs: null
    };
    route = { name: 'study', deckId: deck.id };
    startStudyTimer();
    prepareCard();
    if (onboardingSession) {
      onboarding.step = 6;
      saveOnboarding();
    }
    render();
    focusStudyInput();
    if (!onboardingSession) saveStudyResume();
    return true;
  }

  /** Per-card setup that has to happen once, before the card is first drawn. */
  function prepareCard() {
    if (!study) return;
    const card = currentCard();
    study.revealed = false;
    study.typed = '';
    study.lastCorrect = null;
    study.shownOrder = null;
    study.glowGood = false;
    study.matchPicked = {};
    study.matchActive = null;
    study.matchResults = null;
    study.correctMap = null;
    study.dontKnow = false;
    study.firstAttemptLatencyMs = null;
    study.cardStartedAt = Date.now();
    if (card && cardType(card) === 'mcq') {
      study.order = optionOrder(card);
      study.shownOrder = study.order.slice();
    } else {
      study.order = null;
    }
  }

  function focusStudyInput() {
    const input = $('#study-input');
    if (input) input.focus();
  }

  /** Repaint a study card without throwing the student back to the top. */
  function renderStudyInPlace() {
    const y = window.pageYOffset || document.documentElement.scrollTop || 0;
    render();
    window.scrollTo(0, y);
  }

  async function reveal(explicitDontKnow) {
    if (!study || study.revealed || study.busy) return;
    const input = $('#study-input');
    if (input) study.typed = input.value;
    const card = currentCard();
    if (!card) return;
    const basic = cardType(card) === 'basic';
    study.dontKnow = !basic || explicitDontKnow === true;

    study.busy = true;
    try {
      const payload = Object.assign({
        response: HifzDigits.toWesternDigits(study.typed),
        dontKnow: study.dontKnow
      }, reviewMetadata());
      let data;
      if (isGuest()) {
        const graded = gradeLocalCard(card, 'reveal', payload);
        if (!graded || graded.error) throw new Error((graded && graded.error) || t('Could not show the answer'));
        data = graded.out;
      } else {
        data = await api('POST', studyPath(card) + '/reveal', payload);
      }
      if (data.streak) { session.user.streak = data.streak; updateStreakPill(); }
      card.a = data.a != null ? data.a : '';
      card.why = data.why || '';
      if (data.items) { card.items = data.items; card.itemCount = data.items.length; }
      if (data.correctIndex != null) card.correct = data.correctIndex;
      if (data.correctMap) study.correctMap = data.correctMap;
      if (cardType(card) !== 'basic') {
        // The submitted answer was graded on /reveal and committed.
        // A rating button must not replace that result.
        const correct = !!data.correct;
        const rating = data.rating || (correct ? 'good' : 'again');
        if (isGuest()) commitDemo(card, correct);
        else readSchedule(card, data);
        study.lastCorrect = correct;
        addOnce(correct ? study.known : study.missed, card.key);
        if (!correct) requeueMissed(card);
        applyProgress(card);
        noteStudyResult(card, rating);
        saveStudyResume(1);
        studySfx(correct ? 'rateGood' : 'rateAgain');
      } else {
        studySfx('reveal');
      }
      study.revealed = true;
      render();
      const gradeButton = $('[data-action="grade"]');
      if (gradeButton) gradeButton.focus();
    } catch (e) {
      if (!handleAuthError(e)) toast(e.message || t('Could not show the answer'));
    } finally {
      if (study) study.busy = false;
    }
  }

  /** A click on a true/false, multiple-choice or connect option. Commits. */
  async function pick(value) {
    if (!study || study.revealed || study.busy) return;
    const card = currentCard();
    if (!card) return;
    const type = cardType(card);
    const answer = type === 'mcq' ? Number(value)
      : (type === 'match' ? Object.assign({}, value) : value === 'true');

    study.busy = true;
    try {
      const payload = Object.assign({ value: answer }, reviewMetadata());
      let data;
      if (isGuest()) {
        const graded = gradeLocalCard(card, 'answer', payload);
        if (!graded || graded.error) throw new Error((graded && graded.error) || t('Could not check the answer'));
        data = graded.out;
      } else {
        data = await api('POST', studyPath(card) + '/answer', payload);
      }
      if (data.streak) { session.user.streak = data.streak; updateStreakPill(); }
      card.a = data.a != null ? data.a : '';
      card.why = data.why || '';
      if (data.correctIndex != null) card.correct = data.correctIndex;
      if (data.correctMap) study.correctMap = data.correctMap;
      if (data.results) study.matchResults = data.results;
      if (isGuest()) commitDemo(card, !!data.correct);
      else readSchedule(card, data);
      study.lastCorrect = !!data.correct;
      study.picked = answer;
      study.revealed = true;
      study.glowGood = !!data.correct;
      noteStudyResult(card, data.correct ? 'good' : 'again');
      studySfx(data.correct ? 'rateGood' : 'rateAgain');
      addOnce(data.correct ? study.known : study.missed, card.key);
      if (!data.correct) requeueMissed(card);
      applyProgress(card);
      saveStudyResume(1);
      render();
      const next = $('[data-action="next"]');
      if (next) next.focus();
    } catch (e) {
      if (!handleAuthError(e)) toast(e.message || t('Could not check the answer'));
    } finally {
      if (study) study.busy = false;
    }
  }

  async function grade(rating) {
    if (typeof rating === 'boolean') rating = rating ? 'good' : 'again';
    if (!RATE_SOUND[rating]) rating = 'good';
    if (!study || !study.revealed || study.busy) return;
    const card = currentCard();
    if (!card) return;
    if (cardType(card) !== 'basic') {
      // Graded cards are scored by /reveal or /answer. A rating press must not
      // replace that result; it is already committed.
      advance();
      return;
    }
    if (study.dontKnow) rating = 'again';
    const known = rating !== 'again';

    study.busy = true;
    studySfx(RATE_SOUND[rating]);
    try {
      const payload = Object.assign({
        rating: rating,
        known: known,
        response: HifzDigits.toWesternDigits(study.typed),
        dontKnow: study.dontKnow
      }, reviewMetadata());
      let data;
      if (isGuest()) {
        const graded = gradeLocalCard(card, 'mark', payload);
        if (!graded || graded.error) throw new Error((graded && graded.error) || t('Could not save that result'));
        data = graded.out;
      } else {
        data = await api('POST', studyPath(card) + '/mark', payload);
      }
      if (data.streak) { session.user.streak = data.streak; updateStreakPill(); }
      if (isGuest()) commitDemo(card, rating);
      else readSchedule(card, data);
      noteStudyResult(card, rating);
      addOnce(known ? study.known : study.missed, card.key);
      if (!known) requeueMissed(card);
      applyProgress(card);
      if (known) {
        // Brief ink settle, then move on without making the student wait.
        const inner = $('#flip-inner');
        if (inner) inner.classList.add('glow-good');
        await delay(300);
        if (!study) return;
      }
      advance();
    } catch (e) {
      if (!handleAuthError(e)) toast(e.message || t('Could not save that result'));
    } finally {
      if (study) study.busy = false;
    }
  }

  /** Leave study after the onboarding sample and show the first streak star. */
  function finishOnboardingStudy() {
    stopStudyTimer();
    study = null;
    route = { name: 'decks', deckId: null };
    render();
  }

  /** Move on to the next card, resetting the per-card state. */
  function advance() {
    study.index += 1;
    study.picked = null;
    saveStudyResume();
    if (study.onboarding) {
      onboarding.starter = { deckId: study.deckId, keys: study.cards.map((c) => c.key), index: study.index };
      saveOnboarding();
    }
    if (study.onboarding && study.index >= study.cards.length) {
      onboarding.step = 7;
      saveOnboarding();
    }
    if (study.index >= study.cards.length) {
      if (study.onboarding) { finishOnboardingStudy(); return; }
      studySfx('complete');
    }
    const elapsed = Date.now() - studyTimer.startedAt;
    if (!study.onboarding && !study.breakShown && elapsed >= BREAK_AFTER_MS && study.index < study.cards.length) {
      study.breakShown = true;
      study.onBreak = true;
      study.breakStartedAt = Date.now();
      render();
      return;
    }
    prepareCard();
    render();
    focusStudyInput();
  }

  function exitStudy() {
    if (study && study.onboarding) return;
    saveStudyResume();
    stopStudyTimer();
    const deckId = study ? study.deckId : route.deckId;
    study = null;
    route = deckId ? { name: 'deck', deckId } : { name: 'decks', deckId: null };
    render();
  }

  /* ---- study session timer ---- */

  function fmtStudyTime(ms) {
    const total = Math.max(0, Math.floor(ms / 1000));
    const m = Math.floor(total / 60);
    const s = total % 60;
    return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
  }

  function startStudyTimer() {
    stopStudyTimer();
    studyTimer.startedAt = Date.now();
    studyTimer.handle = setInterval(() => {
      const el = document.querySelector('.study-timer');
      if (el) el.textContent = fmtStudyTime(Date.now() - studyTimer.startedAt);
    }, 1000);
  }

  function stopStudyTimer() {
    if (studyTimer.handle) {
      clearInterval(studyTimer.handle);
      studyTimer.handle = null;
    }
    studyTimer.startedAt = 0;
  }

  /* --------------------------------------------------------------- toast */

  let toastTimer = null;
  /** kind: 'ok' adds a check mark and one confirm pulse for completed actions. */
  function toast(msg, actionLabel, onAction, kind) {
    const el = $('#toast');
    const ok = kind === 'ok';
    el.textContent = '';
    el.className = 'toast' + (ok ? ' toast-ok' : '');
    if (ok) {
      const mark = document.createElement('span');
      mark.className = 'toast-check';
      mark.setAttribute('aria-hidden', 'true');
      mark.innerHTML = '<svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3.2 8.4l3.1 3.1L12.8 4.9"/></svg>';
      el.appendChild(mark);
    }
    const text = document.createElement('span');
    text.textContent = msg;
    el.appendChild(text);
    if (actionLabel && onAction) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'toast-action';
      btn.textContent = actionLabel;
      btn.addEventListener('click', () => {
        clearTimeout(toastTimer);
        el.hidden = true;
        onAction();
      });
      el.appendChild(btn);
    }
    el.hidden = false;
    if (ok) {
      el.classList.remove('toast-pop');
      void el.offsetWidth;
      el.classList.add('toast-pop');
    }
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.hidden = true; }, actionLabel ? 6000 : 2200);
  }

  /* -------------------------------------------------------------- dialogs */

  /** Show only the fields that belong to the card type being edited. */
  function showCardTypePanels(type) {
    document.querySelectorAll('#card-dialog [data-type-panel]').forEach((panel) => {
      panel.hidden = panel.getAttribute('data-type-panel') !== type;
    });
    document.querySelectorAll('#card-dialog [data-action="card-type"]').forEach((btn) => {
      const on = btn.getAttribute('data-type') === type;
      btn.classList.toggle('on', on);
      btn.setAttribute('aria-checked', on ? 'true' : 'false');
    });
  }

  /** One editable left/right phrase pair in the connect editor. */
  function matchPairRow(i, l, r) {
    return `
      <div class="match-pair-row" data-match-row>
        <span class="match-pair-num">${i + 1}</span>
        <input class="match-l" type="text" maxlength="500" value="${esc(l)}" placeholder="${t('e.g. Mitochondria')}" aria-label="${t('Left phrase {n}', { n: i + 1 })}" autocomplete="off" />
        <span class="match-pair-arrow" aria-hidden="true">\u2192</span>
        <input class="match-r" type="text" maxlength="500" value="${esc(r)}" placeholder="${t('e.g. Produces energy')}" aria-label="${t('Right phrase {n}', { n: i + 1 })}" autocomplete="off" />
        <button class="icon-btn danger" type="button" data-action="match-remove-pair" aria-label="${t('Remove pair {n}', { n: i + 1 })}">\u00d7</button>
      </div>`;
  }

  /** Fill the connect editor, leaving four blank rows when creating a card. */
  function paintMatchPairs(pairs) {
    const rows = (pairs && pairs.length ? pairs : [[], [], [], []]).slice(0, MAX_MATCH_PAIRS);
    const box = $('#card-match-pairs');
    if (box) box.innerHTML = rows.map((p, i) => matchPairRow(i, p.l || '', p.r || '')).join('');
  }

  /** Read the connect editor; half-filled rows are kept so validation can flag them. */
  function readMatchPairs() {
    const box = $('#card-match-pairs');
    if (!box) return [];
    return Array.from(box.querySelectorAll('[data-match-row]')).map((row) => ({
      l: (row.querySelector('.match-l') || {}).value || '',
      r: (row.querySelector('.match-r') || {}).value || ''
    })).filter((p) => p.l.trim() || p.r.trim());
  }

  /** Paint the "this is the right answer" circles in the choice editor. */
  function paintCorrectChoice(index) {
    cardEditor.correct = index;
    document.querySelectorAll('#card-dialog [data-action="mcq-correct"]').forEach((btn) => {
      const on = Number(btn.getAttribute('data-slot')) === index;
      btn.classList.toggle('on', on);
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }

  /** Paint the numeric 1–5 difficulty choice in the card editor. */
  function paintLevel() {
    document.querySelectorAll('#card-dialog [data-action="card-level"]').forEach((btn) => {
      const on = Number(btn.getAttribute('data-level')) === cardEditor.difficulty;
      btn.classList.toggle('on', on);
      btn.setAttribute('aria-checked', on ? 'true' : 'false');
    });
  }

  /** Show the single answer, or the item list, inside the basic panel. */
  function setListMode(on) {
    cardEditor.listMode = !!on;
    $('#card-list-mode').checked = !!on;
    $('#card-a-field').hidden = !!on;
    $('#card-list-fields').hidden = !on;
    $('#card-required').placeholder = t('all');
  }

  /** Show or hide the image preview in the card editor. */
  function paintCardImage() {
    const wrap = $('#card-img-preview');
    let img = $('#card-img-el');
    const removeBtn = $('#card-img-remove');
    const url = safeImageUrl(cardEditor.img);
    if (url) {
      if (!img) {
        img = document.createElement('img');
        img.id = 'card-img-el';
        img.alt = '';
        wrap.prepend(img);
      }
      img.src = encodeURI(url);
      wrap.hidden = false;
      removeBtn.hidden = false;
    } else {
      if (img) img.remove();
      wrap.hidden = true;
      removeBtn.hidden = true;
    }
  }

  /** Upload a file to the server and set the returned URL on the card editor. */
  async function uploadCardImage(file) {
    if (!file || !file.type.startsWith('image/')) {
      toast(t('Please choose an image file'));
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      toast(t('Image too large (max 2 MB)'));
      return;
    }
    const status = $('#card-img-status');
    status.textContent = t('Uploading…');
    status.hidden = false;
    try {
      const dataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
      const data = await api('POST', '/api/upload', { image: dataUrl });
      cardEditor.img = data.url;
      paintCardImage();
      status.hidden = true;
    } catch (e) {
      status.textContent = e.message || t('Upload failed');
      setTimeout(() => { status.hidden = true; }, 3000);
    }
  }

  /** Read whatever is currently typed into the card dialog into a card. */
  function readCardForm() {
    const type = cardEditor.type;
    const section = cleanSectionName($('#card-section').value);
    const exam = $('#card-exam').checked;
    const img = cardEditor.img || '';
    if (type === 'tf') {
      return normalizeCard({
        id: cardEditor.cardId || uid(),
        type: 'tf',
        q: $('#card-tf-q').value,
        a: cardEditor.tfAnswer,
        why: $('#card-tf-why').value,
        img: img,
        level: legacyLevel(cardEditor.difficulty),
        difficulty: cardEditor.difficulty,
        section: section,
        exam: exam
      });
    }
    if (type === 'mcq') {
      const choices = [0, 1, 2, 3].map((i) => $('#card-mcq-c' + i).value);
      return normalizeCard({
        id: cardEditor.cardId || uid(),
        type: 'mcq',
        q: $('#card-mcq-q').value,
        choices: choices,
        correct: cardEditor.correct,
        why: $('#card-mcq-why').value,
        img: img,
        level: legacyLevel(cardEditor.difficulty),
        difficulty: cardEditor.difficulty,
        section: section,
        exam: exam
      });
    }
    if (type === 'match') {
      return normalizeCard({
        id: cardEditor.cardId || uid(),
        type: 'match',
        q: $('#card-match-q').value,
        pairs: readMatchPairs(),
        why: $('#card-match-why').value,
        img: img,
        level: legacyLevel(cardEditor.difficulty),
        difficulty: cardEditor.difficulty,
        section: section,
        exam: exam
      });
    }
    if (cardEditor.listMode) {
      const items = splitItemLines($('#card-items').value);
      return normalizeCard({
        id: cardEditor.cardId || uid(),
        type: 'basic',
        q: $('#card-q').value,
        items: items,
        required: HifzDigits.toWesternDigits($('#card-required').value),
        img: img,
        level: legacyLevel(cardEditor.difficulty),
        difficulty: cardEditor.difficulty,
        section: section,
        exam: exam
      });
    }
    return normalizeCard({
      id: cardEditor.cardId || uid(),
      type: 'basic',
      q: $('#card-q').value,
      a: $('#card-a').value,
      img: img,
      level: legacyLevel(cardEditor.difficulty),
      difficulty: cardEditor.difficulty,
      section: section,
      exam: exam
    });
  }

  function openCardDialog(deckId, cardId, opts) {
    const deck = getDeck(deckId);
    if (!deck) return;
    const presetSection = opts && opts.section ? cleanSectionName(opts.section) : '';
    cardEditor = { deckId: deckId, cardId: cardId || null, type: 'basic', correct: 0, tfAnswer: 'true', listMode: false, difficulty: 3, exam: !!(opts && opts.exam), img: '' };
    const card = cardId ? getCard(deck, cardId) : null;
    $('#card-dialog-title').textContent = card ? t('Edit card') : t('Add card');

    // Clear every field first so switching types never shows a stale value.
    ['#card-q', '#card-a', '#card-tf-q', '#card-tf-why', '#card-mcq-q', '#card-mcq-why',
      '#card-mcq-c0', '#card-mcq-c1', '#card-mcq-c2', '#card-mcq-c3', '#card-items', '#card-required',
      '#card-match-q', '#card-match-why', '#card-section'
    ].forEach((sel) => { $(sel).value = ''; });

    // Offer the deck's existing sections and exam years, but the input still
    // accepts a new one.
    const sectionNames = deckSections(deck);
    examYearList(deck).forEach((s) => addSectionName(sectionNames, s));
    $('#card-section-options').innerHTML = sectionNames
      .map((s) => `<option value="${esc(s)}"></option>`)
      .join('');
    // Adding a card while a folder is open puts it in that folder.
    $('#card-section').value = card ? cardSection(card) : (presetSection || selectedSection(deck));

    const type = card ? cardType(card) : 'basic';
    cardEditor.type = type;
    cardEditor.difficulty = card ? cardDifficulty(card) : 3;
    cardEditor.exam = card ? !!card.exam : !!(opts && opts.exam);
    $('#card-exam').checked = cardEditor.exam;
    setListMode(false);
    paintMatchPairs(null);

    if (card) {
      if (type === 'basic') {
        $('#card-q').value = card.q;
        if (isListCard(card)) {
          setListMode(true);
          $('#card-items').value = card.items.map((it) => primaryItem(it)).join('\n');
          $('#card-required').value = card.required ? String(card.required) : '';
        } else {
          $('#card-a').value = card.a;
        }
      } else if (type === 'tf') {
        $('#card-tf-q').value = card.q;
        $('#card-tf-why').value = card.why || '';
        cardEditor.tfAnswer = card.a === 'false' ? 'false' : 'true';
      } else if (type === 'match') {
        $('#card-match-q').value = card.q;
        $('#card-match-why').value = card.why || '';
        const pairs = Array.isArray(card.pairs) && card.pairs.length
          ? card.pairs
          : (card.left || []).map((l, i) => ({
              l: l,
              r: card.right[(card.match || [])[i] != null ? card.match[i] : i] || ''
            }));
        paintMatchPairs(pairs);
      } else {
        $('#card-mcq-q').value = card.q;
        $('#card-mcq-why').value = card.why || '';
        (card.choices || []).slice(0, 4).forEach((choice, i) => {
          const input = $('#card-mcq-c' + i);
          if (input) input.value = choice;
        });
        cardEditor.correct = card.correct || 0;
      }
    }

    showCardTypePanels(type);
    paintCorrectChoice(cardEditor.correct);
    paintLevel();
    // Load the card image into the editor preview.
    cardEditor.img = card && card.img ? card.img : '';
    $('#card-img-url-input').value = '';
    $('#card-img-status').hidden = true;
    paintCardImage();
    document.querySelectorAll('#card-dialog [data-action="tf-answer"]').forEach((btn) => {
      btn.classList.toggle('on', btn.getAttribute('data-value') === cardEditor.tfAnswer);
    });

    $('#card-error').hidden = true;
    cardDialog.showModal();
    const first = type === 'tf' ? $('#card-tf-q') : (type === 'mcq' ? $('#card-mcq-q') : $('#card-q'));
    setTimeout(() => first.focus(), 30);
  }

  function paintDeckTrack(value) {
    const track = deckTrack(value);
    document.querySelectorAll('#deck-track [data-track]').forEach((btn) => {
      const on = btn.getAttribute('data-track') === track;
      btn.classList.toggle('on', on);
      btn.setAttribute('aria-checked', on ? 'true' : 'false');
    });
  }

  function openDeckDialog(deckId) {
    deckEditor = { deckId: deckId || null, track: deckId ? deckTrack((getDeck(deckId) || {}).track) : 'both' };
    const deck = deckId ? getDeck(deckId) : null;
    $('#deck-dialog-title').textContent = deck ? t('Deck details') : t('New deck');
    $('#deck-name').value = deck ? deck.name : '';
    $('#deck-subject').value = deck ? (deck.subject || '') : '';
    $('#deck-author').value = deck ? (deck.author || '') : '';
    $('#deck-desc').value = deck ? (deck.description || '') : '';
    $('#deck-sections').value = deck ? deckSections(deck).join('\n') : '';
    $('#deck-version').value = deck ? (deck.deckVersion || 1) : 1;
    $('#deck-price').value = deck ? (deck.price || '') : '';
    $('#deck-changes').value = deck ? (deck.changes || '') : '';
    paintDeckTrack(deckEditor.track);
    $('#deck-error').hidden = true;
    deckDialog.showModal();
    setTimeout(() => $('#deck-name').focus(), 30);
  }

  document.addEventListener('submit', (e) => {
    const form = e.target.closest('[data-new-folder-form]');
    if (form) {
      e.preventDefault();
      const deck = getDeck(route.deckId);
      if (!deck || !canEdit(deck)) { newFolderOpen = false; render(); return; }
      const input = $('#new-folder-name');
      const name = cleanSectionName(input ? input.value : '');
      if (!name) { toast(t('Give the folder a name')); if (input) input.focus(); return; }
      const sections = deckSections(deck);
      const existing = sections.find((s) => s.toLowerCase() === name.toLowerCase());
      newFolderOpen = false;
      if (existing) { activeSection = existing; collapsedSections.delete('section:' + existing.toLowerCase()); toast(t('That folder already exists')); render(); return; }
      deck.sections = sections.concat([name]);
      collapsedSections.delete('section:' + name.toLowerCase());
      // A folder made on the manage page becomes the active scope right away.
      if (route.name === 'manage' && manage) {
        manage.scope = { kind: 'section', name: name };
        manage.sel.clear();
        manage.limit = 60;
      }
      touchDeck(deck);
      toast(t('Folder “{name}” added', { name: name }));
      render();
      return;
    }
    const examForm = e.target.closest('[data-exam-folder-form]');
    if (examForm) {
      e.preventDefault();
      const deck = getDeck(route.deckId);
      if (!deck || !canEdit(deck)) { examFolderOpen = false; render(); return; }
      const input = $('#exam-folder-name');
      const name = cleanSectionName(input ? input.value : '');
      if (!name) { toast(t('Give the folder a name')); if (input) input.focus(); return; }
      const years = Array.isArray(deck.examSections) ? deck.examSections : [];
      const existing = years.find((s) => s.toLowerCase() === name.toLowerCase());
      examFolderOpen = false;
      if (existing) { toast(t('That folder already exists')); render(); return; }
      deck.examSections = years.concat([name]);
      touchDeck(deck);
      toast(t('Folder “{name}” added', { name: name }));
      render();
      return;
    }
  });

  $('#card-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const card = readCardForm();
    let problem = cardProblem(card, { listMode: cardEditor.listMode });

    // Normalising clamps an over-large "required", so check the typed value here
    // to tell the author their mistake rather than silently changing it.
    if (!problem && cardEditor.type === 'basic' && cardEditor.listMode) {
      const items = card.items || [];
      const wanted = parseInt(HifzDigits.toWesternDigits($('#card-required').value), 10);
      if (Number.isFinite(wanted) && wanted > items.length) {
        problem = t('You asked for {a} items but only listed {b}.', { a: wanted, b: items.length });
      }
    }

    if (problem) {
      const err = $('#card-error');
      err.textContent = problem;
      err.hidden = false;
      return;
    }
    const deck = getDeck(cardEditor.deckId);
    if (!deck) return;
    if (!canEdit(deck)) { cardDialog.close(); toast(t('This deck is read-only')); return; }
    if (cardEditor.cardId) {
      const existing = getCard(deck, cardEditor.cardId);
      if (existing) {
        // Replace the whole card so switching type leaves no stale fields behind,
        // but keep the server key so the card's study history survives an edit.
        const at = deck.cards.indexOf(existing);
        card.key = existing.key || existing.id;
        card.id = existing.id;
        deck.cards[at] = card;
      }
    } else {
      deck.cards.push(card);
    }
    // Keep the deck's ordered folder list in step when a card creates a folder,
    // so the folder survives even if that card is later moved or deleted. Exam
    // cards' folders are years and belong on the exam list, never the chapter list.
    if (card.section) {
      if (card.exam) {
        const years = Array.isArray(deck.examSections) ? deck.examSections.slice() : [];
        addSectionName(years, card.section);
        deck.examSections = years;
      } else {
        const sections = deckSections(deck);
        addSectionName(sections, card.section);
        deck.sections = sections;
      }
    }
    delete deck.seeded;
    touchDeck(deck);
    cardDialog.close();
    render();
  });

  $('#deck-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const name = $('#deck-name').value.trim();
    if (!name) {
      const err = $('#deck-error');
      err.textContent = t('Give the deck a name.');
      err.hidden = false;
      return;
    }
    const rawVersion = parseInt(HifzDigits.toWesternDigits($('#deck-version').value), 10);
    const sections = [];
    $('#deck-sections').value.split(/\r?\n/).forEach((line) => addSectionName(sections, line));
    const meta = {
      name: name,
      subject: $('#deck-subject').value.trim(),
      author: $('#deck-author').value.trim(),
      description: $('#deck-desc').value.trim(),
      deckVersion: Number.isFinite(rawVersion) && rawVersion > 0 ? rawVersion : 1,
      price: HifzDigits.toWesternDigits($('#deck-price').value.trim()),
      changes: $('#deck-changes').value.trim(),
      track: deckTrack(deckEditor.track),
      sections: sections
    };

    if (deckEditor.deckId) {
      const deck = getDeck(deckEditor.deckId);
      if (deck && canEdit(deck)) {
        Object.assign(deck, meta);
        // Removing a section from the list also removes the label from its
        // cards, so a deleted section cannot linger in the grouping.
        const canonical = new Map(sections.map((s) => [s.toLowerCase(), s]));
        deck.cards.forEach((c) => {
          if (!c.section) return;
          const key = c.section.toLowerCase();
          if (canonical.has(key)) c.section = canonical.get(key);
          else delete c.section;
        });
        delete deck.seeded;
        touchDeck(deck);
      }
    } else {
      if (!session.user) {
        deckDialog.close();
        toast(t('Sign in to create decks'));
        return;
      }
      const deck = Object.assign({
        id: uid(),
        cards: [],
        ownerId: session.user.id
      }, meta);
      state.decks.push(deck);
      route = { name: 'deck', deckId: deck.id };
      activeSection = '';
      collapsedSections = new Set();
      newFolderOpen = false;
      touchDeck(deck);
    }
    deckDialog.close();
    render();
  });

  $('#auth-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = $('#auth-email').value.trim();
    const password = $('#auth-password').value;
    const err = $('#auth-error');
    const submit = $('#auth-submit');
    err.hidden = true;

    if (!session.online) {
      err.textContent = t('Connect to the internet to create an account or sign in.');
      err.hidden = false;
      return;
    }

    if (!email || !password) {
      err.textContent = t('Enter your email and password.');
      err.hidden = false;
      return;
    }

    submit.disabled = true;
    const wasGuest = isGuest();
    const next = authNext;
    authNext = '';
    try {
      const data = await api('POST', '/api/enter', {
        email,
        password,
        signup: authMode === 'signup',
      });
      session.user = data.user;
      session.online = true;
      clearOfflineDecks();
      await mergeDemoProgress(wasGuest);
      if (wasGuest && data.created) demoEvent('signup_from_demo');
      authDialog.close();
      $('#auth-form').reset();
      await afterSignIn(next);
    } catch (ex) {
      err.textContent = ex.message ? t(ex.message) : t('Could not sign in');
      if (ex.status === 0 || ex.status === 502 || ex.status === 503 || ex.status === 504) {
        const where = /^https?:$/.test(location.protocol) ? location.origin : t('the server');
        err.textContent = t('Cannot reach {where}. Check that the server is running and this device is on the same Wi-Fi, then refresh and try again.', { where: where });
      }
      err.hidden = false;
    } finally {
      submit.disabled = false;
    }
  });

  /* --------------------------------------------------------------- events */

  // Actions that need an account. The server rejects them too; this just gives
  // a clear sign-in prompt instead of a silent failure.
  const NEEDS_AUTH = new Set([
    'new-deck', 'open-deck', 'add-card', 'edit-card', 'delete-card', 'new-folder',
    'rename-deck', 'edit-deck', 'delete-deck',
    'study', 'study-due', 'study-section', 'study-section-due',
    'retry-missed', 'restart-deck', 'resume-study',
    'open-manage', 'manage-bulk-delete', 'delete-folder', 'delete-exam-folder'
  ]);

  // Onboarding keeps the guest inside the flow until they finish or sign in.
  const ONBOARDING_ACTIONS = new Set([
    'onboarding-next', 'onboarding-back', 'onboarding-skip', 'onboarding-track', 'onboarding-subject',
    'onboarding-goal', 'onboarding-commit', 'onboarding-finish', 'sign-in',
    'fullscreen-guide', 'close-fullscreen-dialog', 'close-auth'
  ]);
  const ONBOARDING_STUDY_ACTIONS = new Set([
    'reveal', 'study-dont-know', 'match-left', 'match-right', 'match-clear',
    'match-check', 'pick', 'next', 'grade', 'onboarding-skip'
  ]);

  // Guests may browse and study the demo slice, switch track, and back up their own progress.
  const GUEST_OK = new Set([
    'open-deck', 'set-track', 'study', 'study-due', 'study-section',
    'study-section-due', 'study-exam-section',
    'study-exam-section-due', 'pick-path', 'pick-row',
    'pick-select-all', 'pick-start',
    'study-pick-section', 'retry-missed', 'restart-deck', 'resume-study'
  ]);

  // Manager search repaints only the results, so the input keeps focus.
  document.addEventListener('input', (e) => {
    if (e.target && e.target.id === 'manage-search' && manage) {
      manage.search = e.target.value;
      manage.limit = 60;
      paintManageResults();
    }
  });

  document.addEventListener('click', (e) => {
    if (!e.target.closest('#account-menu')) closeAccountMenu(false);
  });

  // Backup / Import in Settings touch only this preview server's store.
  const importInput = document.getElementById('import-file');
  if (importInput) {
    importInput.addEventListener('change', () => {
      const file = importInput.files && importInput.files[0];
      if (file) importData(file);
    });
  }

  document.addEventListener('click', async (e) => {
    const el = e.target.closest('[data-action]');
    if (!el) return;
    const action = el.getAttribute('data-action');
    if (action !== 'account-menu') closeAccountMenu(false);
    const deckId = el.getAttribute('data-deck') || route.deckId;
    const deck = deckId ? getDeck(deckId) : null;

    const onboardingFlow = onboardingActive();
    const onboardingStudy = !!(study && study.onboarding);
    if (onboardingFlow && !onboardingStudy && !ONBOARDING_ACTIONS.has(action)) return;
    if (onboardingStudy && !ONBOARDING_STUDY_ACTIONS.has(action)) return;

    if (NEEDS_AUTH.has(action) && !session.user &&
        !(isGuest() && GUEST_OK.has(action)) && !requireAuth()) return;

    switch (action) {
      case 'sign-in':
        if (demoDialog && demoDialog.open) demoDialog.close();
        if (isGuest()) demoEvent('demo_banner_cta_clicked', { cta: 'login' });
        openAuth('login');
        break;

      case 'sign-up':
        if (demoDialog && demoDialog.open) demoDialog.close();
        if (isGuest()) demoEvent('demo_banner_cta_clicked', { cta: 'signup' });
        openAuth('signup');
        break;

      case 'landing-demo':
        markLandingSeen();
        render();
        break;

      case 'landing':
        window.location.href = 'index.html';
        break;

      case 'landing-theme': {
        const root = document.documentElement;
        const themes = ['gold', 'light', 'midnight'];
        const colors = { gold: '#0b0d1a', light: '#f5f4ef', midnight: '#05060f' };
        const cur = root.getAttribute('data-theme') || 'gold';
        const i = themes.indexOf(cur);
        const n = themes[(i + 1) % themes.length];
        const btn = el;
        const q = btn.getBoundingClientRect();
        const x = q.left + q.width / 2;
        const y = q.top + q.height / 2;
        const r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)) + 2;
        const ov = document.createElement('div');
        ov.className = 'reveal';
        ov.setAttribute('data-theme', n);
        root.style.setProperty('--x', x + 'px');
        root.style.setProperty('--y', y + 'px');
        root.style.setProperty('--r', r + 'px');
        const inner = document.createElement('div');
        inner.className = 'reveal-in';
        inner.style.top = (-window.scrollY) + 'px';
        inner.appendChild(document.querySelector('.wrap').cloneNode(true));
        ov.appendChild(inner);
        [].forEach.call(ov.querySelectorAll('[id]'), function (el) { el.removeAttribute('id'); });
        ov.style.clipPath = 'circle(0px at ' + x + 'px ' + y + 'px)';
        ov.style.webkitClipPath = ov.style.clipPath;
        document.body.appendChild(ov);
        const ease = function (t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
        let t0 = null;
        const D = 750;
        function step(ts) {
          if (t0 === null) t0 = ts;
          const k = Math.min(1, (ts - t0) / D);
          ov.style.clipPath = 'circle(' + (r * ease(k)) + 'px at ' + x + 'px ' + y + 'px)';
          ov.style.webkitClipPath = ov.style.clipPath;
          if (k < 1) {
            requestAnimationFrame(step);
          } else {
            root.setAttribute('data-theme', n);
            state.prefs.theme = n;
            try { saveState(); } catch (err) { /* ignore */ }
            const m = document.querySelector('meta[name="theme-color"]');
            if (m) m.content = colors[n];
            ov.remove();
          }
        }
        requestAnimationFrame(step);
        break;
      }

      case 'demo-locked':
        openLocked(el.getAttribute('data-name') || t('Locked in demo'),
          el.getAttribute('data-kind'), Number(el.getAttribute('data-count')) || 0);
        break;

      case 'close-demo-lock':
        if (demoDialog) demoDialog.close();
        break;
      case 'card-type': {
        // Switch type, carrying over anything already typed that still applies.
        const next = el.getAttribute('data-type');
        if (next === cardEditor.type) break;
        const typedQ = cardEditor.type === 'tf' ? $('#card-tf-q').value
          : (cardEditor.type === 'mcq' ? $('#card-mcq-q').value
            : (cardEditor.type === 'match' ? $('#card-match-q').value : $('#card-q').value));
        cardEditor.type = next;
        if (next === 'basic') { $('#card-q').value = typedQ; }
        else if (next === 'tf') { $('#card-tf-q').value = typedQ; }
        else if (next === 'match') { $('#card-match-q').value = typedQ; }
        else { $('#card-mcq-q').value = typedQ; }
        showCardTypePanels(next);
        paintCorrectChoice(cardEditor.correct);
        paintLevel();
        $('#card-error').hidden = true;
        const first = next === 'tf' ? $('#card-tf-q')
          : (next === 'mcq' ? $('#card-mcq-q')
            : (next === 'match' ? $('#card-match-q') : $('#card-q')));
        first.focus();
        break;
      }

      case 'tf-answer':
        cardEditor.tfAnswer = el.getAttribute('data-value') === 'false' ? 'false' : 'true';
        document.querySelectorAll('[data-action="tf-answer"]').forEach((btn) => {
          btn.classList.toggle('on', btn.getAttribute('data-value') === cardEditor.tfAnswer);
        });
        $('#card-error').hidden = true;
        break;

      case 'card-level': {
        const level = Number(el.getAttribute('data-level'));
        cardEditor.difficulty = Number.isInteger(level) && level >= 1 && level <= 5 ? level : 3;
        paintLevel();
        $('#card-error').hidden = true;
        break;
      }

      case 'mcq-correct':
        paintCorrectChoice(Number(el.getAttribute('data-slot')));
        $('#card-error').hidden = true;
        break;

      case 'match-add-pair': {
        const box = $('#card-match-pairs');
        if (!box) break;
        const rows = box.querySelectorAll('[data-match-row]');
        if (rows.length >= MAX_MATCH_PAIRS) {
          toast(t('A connect card can have at most eight pairs.'));
          break;
        }
        box.insertAdjacentHTML('beforeend', matchPairRow(rows.length, '', ''));
        const inputs = box.querySelectorAll('.match-l');
        if (inputs.length) inputs[inputs.length - 1].focus();
        $('#card-error').hidden = true;
        break;
      }

      case 'match-remove-pair': {
        const box = $('#card-match-pairs');
        const row = el.closest('[data-match-row]');
        if (box && row) {
          const rows = Array.from(box.querySelectorAll('[data-match-row]'));
          if (rows.length > 1) row.remove();
          else {
            row.querySelector('.match-l').value = '';
            row.querySelector('.match-r').value = '';
          }
          // Keep the visible numbering in step after a row is removed.
          Array.from(box.querySelectorAll('[data-match-row]')).forEach((r, i) => {
            r.querySelector('.match-pair-num').textContent = String(i + 1);
            r.querySelector('.match-l').setAttribute('aria-label', t('Left phrase {n}', { n: i + 1 }));
            r.querySelector('.match-r').setAttribute('aria-label', t('Right phrase {n}', { n: i + 1 }));
            r.querySelector('[data-action="match-remove-pair"]').setAttribute('aria-label', t('Remove pair {n}', { n: i + 1 }));
          });
        }
        $('#card-error').hidden = true;
        break;
      }

      case 'onboarding-skip':
        if (study && study.onboarding) { stopStudyTimer(); study = null; }
        onboarding.completed = true;
        onboarding.step = 7;
        onboardingReplay = false;
        saveOnboarding();
        markLandingSeen();
        homeTab = 'today';
        route = { name: 'decks', deckId: null };
        render();
        break;

      case 'onboarding-next':
        if (onboarding.step === 1) goOnboardingStep(2);
        else if (onboarding.step === 2) goOnboardingStep(3);
        else if (onboarding.step === 3 && onboarding.track) goOnboardingStep(4);
        else if (onboarding.step === 4 && onboardingChosenDeckIds().length) goOnboardingStep(5);
        break;

      case 'onboarding-back':
        if (onboarding.step > 1 && onboarding.step <= 5) goOnboardingStep(onboarding.step - 1);
        break;

      case 'onboarding-track': {
        const want = el.getAttribute('data-track');
        if (want !== 'science' && want !== 'literary') break;
        if (onboarding.track === want) break;
        onboarding.track = want;
        state.prefs.track = want;
        saveState();
        onboarding.subjects = [];
        saveOnboarding();
        render();
        break;
      }

      case 'onboarding-subject': {
        const id = el.getAttribute('data-subject');
        if (!id || !onboardingDecks().some((d) => d.id === id)) break;
        const at = onboarding.subjects.indexOf(id);
        if (at >= 0) onboarding.subjects.splice(at, 1);
        else onboarding.subjects.push(id);
        saveOnboarding();
        render();
        break;
      }

      case 'onboarding-goal': {
        const goal = Number(el.getAttribute('data-goal'));
        if (goal !== 10 && goal !== 20 && goal !== 30) break;
        onboarding.goal = goal;
        saveOnboarding();
        render();
        break;
      }

      case 'onboarding-commit':
        if (onboarding.step === 5) await beginOnboardingStudy();
        break;

      case 'onboarding-finish':
        onboarding.completed = true;
        onboarding.step = 7;
        onboardingReplay = false;
        saveOnboarding();
        markLandingSeen();
        homeTab = 'today';
        route = { name: 'decks', deckId: null };
        render();
        break;

      case 'home':
        // The star mark always opens Today, including from the landing page.
        markLandingSeen();
        study = null;
        homeTab = 'today';
        route = { name: 'decks', deckId: null };
        render();
        break;

      case 'mobile-today':
        markLandingSeen();
        study = null;
        homeTab = 'today';
        route = { name: 'decks', deckId: null };
        render();
        window.scrollTo({ top: 0, behavior: 'smooth' });
        break;

      case 'mobile-decks': {
        markLandingSeen();
        study = null;
        homeTab = 'decks';
        route = { name: 'decks', deckId: null };
        render();
        const target = app.querySelector('.home-decks-head, .demo-banner');
        if (target) target.scrollIntoView({ block: 'start' });
        break;
      }

      case 'mobile-streak':
        route = { name: 'streak', deckId: null };
        render();
        break;

      case 'retry-log':
        recheckServer();
        break;

      case 'account-menu':
        toggleAccountMenu();
        break;

      case 'cycle-theme':
        cycleTheme(el);
        break;

      case 'fullscreen-guide': {
        const root = document.documentElement;
        const showGuide = () => {
          const dlg = document.getElementById('fullscreen-dialog');
          if (dlg && !dlg.open) dlg.showModal();
        };
        if (document.fullscreenElement) {
          if (document.exitFullscreen) document.exitFullscreen().catch(() => {});
          break;
        }
        if (document.fullscreenEnabled === false) { showGuide(); break; }
        let req = null;
        try {
          if (root.requestFullscreen) req = root.requestFullscreen();
          else if (root.webkitRequestFullscreen) req = root.webkitRequestFullscreen();
        } catch { showGuide(); break; }
        if (!req) { if (!root.webkitRequestFullscreen) showGuide(); break; }
        if (req.catch) req.catch(showGuide);
        break;
      }

      case 'close-fullscreen-dialog': {
        const dlg = document.getElementById('fullscreen-dialog');
        if (dlg && dlg.open) dlg.close();
        break;
      }

      case 'back-to-decks':
        route = { name: 'decks', deckId: null };
        render();
        break;

      case 'settings':
        route = { name: 'settings', deckId: null };
        render();
        break;

      case 'subscribe':
        route = { name: 'subscribe', deckId: null };
        render();
        window.scrollTo({ top: 0, behavior: 'auto' });
        break;

      case 'plan-choose': {
        if (!session.online) {
          toast(t('Buying needs a connection.'));
          break;
        }
        const config = window.HIFZ_PLANS || {};
        const raw = el.getAttribute('data-plan') || '';
        const planId = (config.aliases && config.aliases[raw]) || raw;
        if (!config.plans || !config.plans[planId]) {
          toast(t('Checkout is not connected yet.'));
          break;
        }
        var href = 'checkout.html?plan=' + encodeURIComponent(planId);
        if (planId === 'single') {
          var pickDeck = document.getElementById('plan-deck');
          if (pickDeck && pickDeck.value) href += '&subject=' + encodeURIComponent(pickDeck.value);
        }
        if (!session.user) {
          openAuth('signup', href);
          break;
        }
        window.location.href = href;
        break;
      }

      case 'set-lang': {
        const want = el.getAttribute('data-lang');
        if (want !== 'en' && want !== 'ar') break;
        state.prefs.lang = want;
        saveState();
        applyLang();
        localizeStatic();
        updateAccountUI();
        render();
        toast(t('Language set to {lang}', { lang: want === 'ar' ? 'العربية' : 'English' }));
        break;
      }

      case 'set-theme': {
        const want = el.getAttribute('data-theme');
        if (!THEMES.some((x) => x.id === want)) break;
        state.prefs.theme = want;
        saveState();
        applyTheme();
        render();
        break;
      }

      case 'set-track': {
        const want = el.getAttribute('data-track');
        if (want !== 'science' && want !== 'literary') break;
        if (selectedTrack() === want) break;
        state.prefs.track = want;
        saveState();
        render();
        break;
      }

      case 'backup-data':
        backupData();
        break;

      case 'import-data':
        if (!session.user) { openAuth('login'); break; }
        {
          const input = $('#import-file');
          if (input) { input.value = ''; input.click(); }
        }
        break;

      case 'streak':
        route = { name: 'streak', deckId: null };
        render();
        break;

      case 'open-year-map':
        openYearMap();
        break;

      case 'close-year-map':
        yearDialog.close();
        break;

      case 'close-streak':
        streakDialog.close();
        break;

      case 'study-all-due':
        startDueStudy();
        break;

      case 'new-deck':
        if (!isTeacher()) { toast(t('Student mode · switch to teacher in Account to add decks and cards.')); break; }
        openDeckDialog(null);
        break;

      case 'rename-deck':
      case 'edit-deck':
        if (deck && canEdit(deck)) openDeckDialog(deck.id);
        break;

      case 'delete-deck': {
        if (!deck) break;
        const ask = t('Delete “{name}” and all its cards? This cannot be undone.', { name: deck.name });
        if (!confirm(HifzDigits.toWesternDigits(ask))) break;
        const ok = await pushDelete(deck);
        if (!ok) break;
        state.decks = state.decks.filter((d) => d.id !== deck.id);
        clearStudyResume(deck.id);
        study = null;
        activeSection = '';
        collapsedSections = new Set();
        newFolderOpen = false;
        route = { name: 'decks', deckId: null };
        cacheSummaries();
        saveState();
        render();
        break;
      }

      case 'account':
        openAccount();
        break;

      case 'toggle-role': {
        if (!session.user) break;
        state.prefs.role = isTeacher() ? 'student' : 'teacher';
        saveState();
        if (!isTeacher()) {
          manage = null;
          newFolderOpen = false;
          examFolderOpen = false;
          if (cardDialog.open) cardDialog.close();
          if (deckDialog.open) deckDialog.close();
          if (route.name === 'manage') route = { name: 'deck', deckId: route.deckId };
        }
        updateAccountUI();
        render();
        toast(t(isTeacher()
          ? 'Teacher mode · you can manage cards and add decks'
          : 'Student mode · managing cards is off'), undefined, undefined, 'ok');
        break;
      }

      case 'copy-email': {
        const email = session.user ? session.user.email : '';
        if (!email) break;
        navigator.clipboard.writeText(email).then(() => toast(t('Email copied'))).catch(() => {
          const el = $('#account-email');
          if (el) { const r = document.createRange(); r.selectNodeContents(el); const s = window.getSelection(); s.removeAllRanges(); s.addRange(r); }
          toast(t('Select and copy the email'));
        });
        break;
      }

      case 'export-data': {
        if (!session.user) { openAuth('login'); break; }
        try {
          const data = await api('GET', '/api/account/export');
          const day = new Date().toISOString().slice(0, 10);
          downloadFile('hifz-export-' + day + '.json', JSON.stringify(data, null, 2));
          if (data.truncated) {
            toast(t('Export includes text but some images were skipped because it is large'));
          } else {
            toast(t('Export downloaded · {n} decks', { n: (data.decks || []).length }), undefined, undefined, 'ok');
          }
        } catch (e) {
          toast(e.message || t('Could not export your data'));
        }
        break;
      }

      case 'close-account':
        accountDialog.close();
        break;

      case 'sign-out':
        signOut();
        break;

      case 'close-auth':
        authDialog.close();
        break;

      case 'open-deck': {
        activeSection = '';
        // Owners get a compact folder overview; the full card lists live on the
        // manage page now, so folders start collapsed for them.
        collapsedSections = new Set(deck && canEdit(deck)
          ? deckSections(deck).map((s) => 'section:' + s.toLowerCase())
              .concat(examYearList(deck).map((s) => 'exam:' + s.toLowerCase()))
              .concat(['unfiled', 'exam:unfiled'])
          : []);
        newFolderOpen = false;
        examFolderOpen = false;
        pickPath = 'chapters';
        pickSel.clear();
        manage = null;
        const savedResume = loadStudyResume();
        if (deck && savedResume && savedResume.deckId === deck.id &&
            await startStudy(deck, null, savedResume.scope, savedResume)) {
          break;
        }
        const enterDeck = (morph) => {
          route = { name: 'deck', deckId: deckId };
          render();
          if (morph) {
            const head = document.querySelector('.deck-view .view-head');
            if (head) head.style.viewTransitionName = 'deck-hero';
          }
        };
        // Progressive shared-element morph: the ruled row grows into the deck
        // header. Skipped under reduced motion and where unsupported.
        const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        if (el.classList.contains('deck-row') && document.startViewTransition && !reduced) {
          el.style.viewTransitionName = 'deck-hero';
          const vt = document.startViewTransition(() => enterDeck(true));
          if (vt && vt.finished) vt.finished.finally(() => { el.style.viewTransitionName = ''; });
        } else {
          enterDeck(false);
        }
        break;
      }

      case 'open-manage': {
        if (!deck || !canEdit(deck)) break;
        const kind = el.getAttribute('data-kind') || 'all';
        const name = cleanSectionName(el.getAttribute('data-name') || '');
        manage = {
          scope: { kind: kind, name: name },
          search: '', type: 'all', level: 'all', sort: 'folder',
          sel: new Set(), limit: 60
        };
        manageUndo = null;
        newFolderOpen = false;
        route = { name: 'manage', deckId: deck.id };
        render();
        window.scrollTo(0, 0);
        break;
      }

      case 'manage-back':
        manage = null;
        route = { name: 'deck', deckId: route.deckId };
        render();
        window.scrollTo(0, 0);
        break;

      case 'manage-scope': {
        if (!manage) break;
        manage.scope = {
          kind: el.getAttribute('data-kind') || 'all',
          name: cleanSectionName(el.getAttribute('data-name') || '')
        };
        manage.sel.clear();
        manage.limit = 60;
        render();
        break;
      }

      case 'manage-more':
        if (!manage) break;
        manage.limit += 60;
        paintManageResults();
        break;

      case 'manage-clear-sel':
        if (!manage) break;
        manage.sel.clear();
        paintManageResults();
        break;

      case 'manage-clear-filters':
        if (!manage) break;
        manage.search = '';
        manage.type = 'all';
        manage.level = 'all';
        manage.limit = 60;
        render();
        break;

      case 'manage-bulk-delete': {
        if (!deck || !canEdit(deck) || !manage || !manage.sel.size) break;
        const ids = new Set(manage.sel);
        const count = ids.size;
        if (!confirm(HifzDigits.toWesternDigits(t(count === 1 ? 'Delete this card?' : 'Delete {n} cards?', { n: count })))) break;
        const removed = [];
        deck.cards.forEach((c, i) => { if (ids.has(c.id)) removed.push({ card: c, index: i }); });
        deck.cards = deck.cards.filter((c) => !ids.has(c.id));
        manage.sel.clear();
        manageUndo = { deckId: deck.id, items: removed };
        touchDeck(deck);
        render();
        toast(t(count === 1 ? 'Card deleted' : '{n} cards deleted', { n: count }), t('Undo'), undoManageDelete);
        break;
      }

      case 'toggle-folder': {
        const key = el.getAttribute('data-folder-key') ||
          cleanSectionName(el.getAttribute('data-section')).toLowerCase();
        if (collapsedSections.has(key)) collapsedSections.delete(key);
        else collapsedSections.add(key);
        render();
        break;
      }

      case 'new-folder': {
        if (!deck || !canEdit(deck)) break;
        newFolderOpen = true;
        render();
        setTimeout(() => { const input = $('#new-folder-name'); if (input) input.focus(); }, 20);
        break;
      }

      case 'cancel-new-folder':
        newFolderOpen = false;
        render();
        break;

      case 'new-exam-folder':
        if (!deck || !canEdit(deck)) break;
        examFolderOpen = true;
        render();
        setTimeout(() => { const input = $('#exam-folder-name'); if (input) input.focus(); }, 20);
        break;

      case 'cancel-exam-folder':
        examFolderOpen = false;
        render();
        break;

      case 'add-card': {
        if (!deckId || !deck || !canEdit(deck)) break;
        // Adding from inside a folder pre-fills that folder; the header button
        // adds an unfiled card. Exam folders add exam cards.
        const isExam = el.getAttribute('data-exam') === '1';
        const uncat = el.getAttribute('data-uncategorized') === '1';
        const wanted = uncat ? '' : cleanSectionName(el.getAttribute('data-section'));
        if (isExam) {
          const section = wanted && examYearList(deck).some((s) => s.toLowerCase() === wanted.toLowerCase())
            ? wanted
            : '';
          activeSection = '';
          openCardDialog(deckId, null, { exam: true, section: section });
          break;
        }
        activeSection = wanted && deckSections(deck).some((s) => s.toLowerCase() === wanted.toLowerCase())
          ? wanted
          : '';
        openCardDialog(deckId, null);
        break;
      }

      case 'edit-card':
        if (deckId && deck && canEdit(deck)) openCardDialog(deckId, el.getAttribute('data-card'));
        break;

      case 'delete-card': {
        const cardId = el.getAttribute('data-card');
        if (!deck || !canEdit(deck)) break;
        const card = getCard(deck, cardId);
        if (card && confirm(HifzDigits.toWesternDigits(t('Delete this card?')))) {
          const index = deck.cards.indexOf(card);
          deck.cards = deck.cards.filter((c) => c.id !== cardId);
          if (manage) manage.sel.delete(cardId);
          manageUndo = { deckId: deck.id, items: [{ card: card, index: index }] };
          touchDeck(deck);
          render();
          toast(t('Card deleted'), t('Undo'), undoManageDelete);
        }
        break;
      }

      case 'delete-folder':
      case 'delete-exam-folder': {
        if (!deck || !canEdit(deck)) break;
        const isExamFolder = action === 'delete-exam-folder';
        const section = cleanSectionName(el.getAttribute('data-section'));
        if (!section || el.getAttribute('data-uncategorized') === '1') break;
        const count = deck.cards.filter((c) =>
          (isExamFolder ? c.exam : !c.exam) && cardSection(c).toLowerCase() === section.toLowerCase()).length;
        if (count) { toast(t('Move or delete the cards in this folder first')); break; }
        if (!confirm(HifzDigits.toWesternDigits(t('Delete the folder “{name}”?', { name: section })))) break;
        if (isExamFolder) {
          deck.examSections = (Array.isArray(deck.examSections) ? deck.examSections : [])
            .filter((s) => cleanSectionName(s).toLowerCase() !== section.toLowerCase());
        } else {
          deck.sections = deckSections(deck)
            .filter((s) => s.toLowerCase() !== section.toLowerCase());
        }
        if (activeSection.toLowerCase() === section.toLowerCase()) activeSection = '';
        if (manage && manage.scope.name.toLowerCase() === section.toLowerCase() &&
            (manage.scope.kind === 'section' || manage.scope.kind === 'examyear')) {
          manage.scope = { kind: 'all', name: '' };
          manage.sel.clear();
        }
        touchDeck(deck);
        render();
        toast(t('Folder deleted'));
        break;
      }

      case 'card-img-pick':
        $('#card-img-file').click();
        break;

      case 'card-img-remove':
        cardEditor.img = '';
        paintCardImage();
        break;

      case 'card-img-url': {
        const input = $('#card-img-url-input');
        const url = safeImageUrl(input.value);
        if (url) {
          cardEditor.img = url;
          paintCardImage();
          input.value = '';
        }
        break;
      }

      case 'close-card-dialog':
        cardDialog.close();
        break;

      case 'deck-track':
        if (deckEditor) {
          deckEditor.track = deckTrack(el.getAttribute('data-track'));
          paintDeckTrack(deckEditor.track);
        }
        break;

      case 'close-deck-dialog':
        deckDialog.close();
        break;

      case 'study': {
        if (!deck) break;
        activeSection = '';
        if (pickSel.size) {
          const keys = pickCards(deck).map((c) => c.key || c.id);
          if (!keys.length) { toast(t('Tick what you want to study')); break; }
          startStudy(deck, keys, pickPath === 'exam' ? 'exam' : 'all');
          break;
        }
        const dueKeys = deck.cards.filter(dueNow).map((c) => c.key || c.id);
        if (dueKeys.length) startStudy(deck, dueKeys, 'due');
        else toast(t('Nothing is due right now'));
        break;
      }

      case 'resume-study': {
        if (!deck) break;
        const saved = loadStudyResume();
        if (!saved || saved.deckId !== deck.id) { render(); break; }
        if (!(await startStudy(deck, null, saved.scope, saved))) render();
        break;
      }

      case 'study-section': {
        if (!deck) break;
        const section = cleanSectionName(el.getAttribute('data-section'));
        if (!section) break;
        if (el.getAttribute('data-uncategorized') === '1') {
          // Cards without a section are not a real folder, so study them by key.
          activeSection = '';
          const keys = deck.cards
            .filter((c) => !c.exam && !cardSection(c))
            .map((c) => c.key || c.id);
          if (keys.length) startStudy(deck, keys);
          else toast(t('No cards outside a folder'));
          break;
        }
        activeSection = section;
        startStudy(deck);
        break;
      }

      /* ---- deck study picker ---- */

      case 'pick-path': {
        if (!deck) break;
        pickPath = el.getAttribute('data-path') === 'exam' ? 'exam' : 'chapters';
        pickSel.clear();
        examFolderOpen = false;
        paintPicker(deck);
        syncPickDock(deck);
        const tab = document.querySelector(`.pick-path[data-path="${pickPath}"]`);
        if (tab) tab.focus({ preventScroll: true });
        break;
      }

      case 'pick-row': {
        const key = cleanSectionName(el.getAttribute('data-section')).toLowerCase();
        const on = pickSel.has(key);
        if (on) pickSel.delete(key);
        else pickSel.add(key);
        const row = el.closest('.pick-row');
        if (row) row.setAttribute('data-checked', String(!on));
        el.setAttribute('aria-pressed', String(!on));
        syncPickDock(deck);
        break;
      }

      case 'pick-select-all': {
        if (!deck) break;
        const groups = pickGroups(deck).map((s) => s.toLowerCase());
        const allOn = groups.length > 0 && groups.every((s) => pickSel.has(s));
        if (allOn) pickSel.clear();
        else groups.forEach((s) => pickSel.add(s));
        document.querySelectorAll('.pick-row').forEach((row) => row.setAttribute('data-checked', String(!allOn)));
        document.querySelectorAll('.pick-toggle').forEach((b) => b.setAttribute('aria-pressed', String(!allOn)));
        syncPickDock(deck);
        break;
      }

      case 'pick-start': {
        if (!deck) break;
        const keys = pickCards(deck).map((c) => c.key || c.id);
        if (!keys.length) { toast(t('Tick what you want to study')); break; }
        activeSection = '';
        startStudy(deck, keys, pickPath === 'exam' ? 'exam' : 'all');
        break;
      }

      case 'study-pick-section': {
        if (!deck) break;
        const section = cleanSectionName(el.getAttribute('data-section'));
        activeSection = '';
        const keys = deck.cards
          .filter((c) => !c.exam && cardSection(c).toLowerCase() === section.toLowerCase())
          .map((c) => c.key || c.id);
        if (keys.length) startStudy(deck, keys);
        else toast(t('There are no cards in that session'));
        break;
      }

      case 'study-exam-section': {
        if (!deck) break;
        const section = cleanSectionName(el.getAttribute('data-section'));
        const uncat = el.getAttribute('data-uncategorized') === '1';
        activeSection = '';
        const keys = deck.cards
          .filter((c) => c.exam && (uncat ? !cardSection(c) : cardSection(c).toLowerCase() === section.toLowerCase()))
          .map((c) => c.key || c.id);
        if (keys.length) startStudy(deck, keys, 'exam');
        else toast(t('No exam questions yet'));
        break;
      }

      case 'study-exam-section-due': {
        if (!deck) break;
        const section = cleanSectionName(el.getAttribute('data-section'));
        const uncat = el.getAttribute('data-uncategorized') === '1';
        activeSection = '';
        const keys = deck.cards
          .filter((c) => c.exam && (uncat ? !cardSection(c) : cardSection(c).toLowerCase() === section.toLowerCase()) && dueNow(c))
          .map((c) => c.key || c.id);
        if (keys.length) startStudy(deck, keys, 'due');
        else toast(t('Nothing is due in {x} right now', { x: uncat ? t('the No folder group') : section }));
        break;
      }

      case 'study-due': {
        if (!deck) break;
        activeSection = '';
        const keys = deck.cards
          .filter(dueNow)
          .map((c) => c.key || c.id);
        if (keys.length) startStudy(deck, keys, 'due');
        else toast(t('Nothing is due right now'));
        break;
      }

      case 'study-section-due': {
        if (!deck) break;
        const section = cleanSectionName(el.getAttribute('data-section'));
        if (!section) break;
        const uncat = el.getAttribute('data-uncategorized') === '1';
        activeSection = uncat ? '' : section;
        const keys = deck.cards
          .filter((c) => (uncat ? !c.exam && !cardSection(c) : !c.exam && inSection(c, section)) && dueNow(c))
          .map((c) => c.key || c.id);
        if (keys.length) startStudy(deck, keys, 'due');
        else toast(t('Nothing is due in {x} right now', { x: uncat ? t('the No folder group') : section }));
        break;
      }

      case 'reveal':
        reveal();
        break;

      case 'study-dont-know':
        reveal(true);
        break;

      case 'study-break-done': {
        if (!study) break;
        if (study.breakStartedAt) studyTimer.startedAt += Date.now() - study.breakStartedAt;
        study.breakStartedAt = null;
        study.onBreak = false;
        prepareCard();
        render();
        focusStudyInput();
        break;
      }

      case 'match-left': {
        if (!study || study.revealed || study.busy) break;
        const at = Number(el.getAttribute('data-value'));
        study.matchActive = study.matchActive === at ? null : at;
        renderStudyInPlace();
        break;
      }

      case 'match-right': {
        if (!study || study.revealed || study.busy) break;
        if (study.matchActive == null) {
          toast(t('Pick a phrase on the left first.'));
          break;
        }
        const from = study.matchActive;
        const to = Number(el.getAttribute('data-value'));
        study.matchPicked = study.matchPicked || {};
        // A right phrase can only belong to one left phrase; move it if reused.
        Object.keys(study.matchPicked).forEach((k) => {
          if (Number(study.matchPicked[k]) === to) delete study.matchPicked[k];
        });
        study.matchPicked[from] = to;
        study.matchActive = null;
        renderStudyInPlace();
        break;
      }

      case 'match-clear': {
        if (!study || study.revealed || study.busy) break;
        delete study.matchPicked[Number(el.getAttribute('data-value'))];
        renderStudyInPlace();
        break;
      }

      case 'match-check':
        if (study && !study.revealed && !study.busy) {
          pick(study.matchPicked ? Object.assign({}, study.matchPicked) : {});
        }
        break;

      case 'pick':
        pick(el.getAttribute('data-value'));
        break;

      case 'next':
        if (study && study.revealed) advance();
        break;

      case 'grade': {
        const rating = el.getAttribute('data-rating');
        grade(rating || el.getAttribute('data-known') === '1');
        break;
      }

      case 'exit-study':
        exitStudy();
        break;

      case 'retry-missed': {
        const d = getDeck(study ? study.deckId : null);
        if (d) {
          const section = study.section || '';
          const missed = study.missed.slice();
          activeSection = section;
          study = null;
          startStudy(d, missed, 'retry');
        } else if (study && study.allDue) {
          const missed = study.missed.slice();
          const cards = study.cards.filter((c) => missed.indexOf(c.key) !== -1);
          study = null;
          if (cards.length) startMixedStudy(cards);
        }
        break;
      }

      case 'restart-deck': {
        const d = getDeck(study ? study.deckId : null);
        if (d) {
          activeSection = study.section || '';
          study = null;
          startStudy(d);
        } else if (study && study.allDue) {
          study = null;
          startDueStudy();
        }
        break;
      }


      default:
        break;
    }
  });

  document.addEventListener('change', (e) => {
    /* ---- full-page manager ---- */

    const manageMove = e.target && e.target.closest('[data-manage-move],[data-bulk-move]');
    if (manageMove) {
      const deck = getDeck(route.deckId);
      if (!deck || !canEdit(deck) || !manage) return;
      const bulk = manageMove.hasAttribute('data-bulk-move');
      const targets = bulk
        ? deck.cards.filter((c) => manage.sel.has(c.id))
        : [getCard(deck, manageMove.getAttribute('data-manage-move'))].filter(Boolean);
      if (!targets.length) return;
      const raw = manageMove.value;
      if (raw === '__placeholder') return;
      const isYear = raw.indexOf('year:') === 0;
      const wanted = cleanSectionName(raw ? raw.slice(raw.indexOf(':') + 1) : '');
      let label;
      if (!wanted) {
        targets.forEach((c) => { delete c.section; });
        label = t('Card moved out of a folder');
      } else if (isYear) {
        const years = Array.isArray(deck.examSections) ? deck.examSections.slice() : [];
        const canonical = addSectionName(years, wanted) || wanted;
        deck.examSections = years;
        targets.forEach((c) => { c.section = canonical; c.exam = true; });
        label = t('Moved to {x}', { x: canonical });
      } else {
        const sections = deckSections(deck);
        const canonical = addSectionName(sections, wanted) || wanted;
        deck.sections = sections;
        targets.forEach((c) => { c.section = canonical; c.exam = false; });
        label = t('Moved to {x}', { x: canonical });
      }
      touchDeck(deck);
      render();
      toast(label);
      return;
    }

    const bulkLevel = e.target && e.target.closest('[data-bulk-level]');
    if (bulkLevel) {
      const deck = getDeck(route.deckId);
      if (!deck || !canEdit(deck) || !manage) return;
      const level = Number(bulkLevel.value);
      if (!Number.isInteger(level) || level < 1 || level > 5) return;
      let count = 0;
      deck.cards.forEach((c) => {
        if (!manage.sel.has(c.id)) return;
        c.difficulty = level;
        c.level = legacyLevel(level);
        count += 1;
      });
      if (!count) return;
      touchDeck(deck);
      render();
      toast(t('Level updated'));
      return;
    }

    const filter = e.target && e.target.closest('[data-manage-filter]');
    if (filter && manage) {
      manage[filter.getAttribute('data-manage-filter')] = filter.value;
      manage.limit = 60;
      paintManageResults();
      return;
    }

    if (e.target && e.target.id === 'manage-check-all' && manage) {
      const deck = getDeck(route.deckId);
      if (!deck) return;
      const ids = manageFiltered(deck).map((c) => c.id);
      if (e.target.checked) ids.forEach((id) => manage.sel.add(id));
      else manage.sel.clear();
      paintManageResults();
      return;
    }

    const rowCheck = e.target && e.target.closest('[data-manage-check]');
    if (rowCheck && manage) {
      const id = rowCheck.getAttribute('data-manage-check');
      if (rowCheck.checked) manage.sel.add(id);
      else manage.sel.delete(id);
      paintManageResults();
      return;
    }

    const move = e.target && e.target.closest('[data-move-card]');
    if (move) {
      const deck = getDeck(route.deckId);
      if (!deck || !canEdit(deck)) return;
      const card = getCard(deck, move.getAttribute('data-move-card'));
      if (!card) return;
      const wanted = cleanSectionName(move.value);
      if (!wanted) {
        delete card.section;
        touchDeck(deck);
        render();
        toast(t('Card moved out of a folder'));
        return;
      }
      // Keep the ordered deck list authoritative, and use its spelling. Exam
      // cards belong to the year list, never the chapter list.
      if (move.getAttribute('data-move-exam') === '1') {
        const years = examYearList(deck);
        const canonical = addSectionName(years, wanted) || wanted;
        deck.examSections = years;
        card.section = canonical;
        card.exam = true;
        touchDeck(deck);
        render();
        toast(t('Moved to {x}', { x: canonical }), undefined, undefined, 'ok');
        return;
      }
      const sections = deckSections(deck);
      const canonical = addSectionName(sections, wanted) || wanted;
      deck.sections = sections;
      card.section = canonical;
      touchDeck(deck);
      render();
      toast(t('Moved to {x}', { x: canonical }), undefined, undefined, 'ok');
      return;
    }

    if (e.target && e.target.id === 'card-list-mode') {
      setListMode(e.target.checked);
      // Turning list mode on with an empty item box? Offer the existing answer
      // as a starting point rather than making the author retype it.
      if (e.target.checked && !$('#card-items').value.trim()) {
        const start = $('#card-a').value.trim();
        if (start) $('#card-items').value = splitItemLines(start.replace(/[;,]/g, '\n')).join('\n');
      }
      if (e.target.checked && !$('#card-required').value) {
        const n = splitItemLines($('#card-items').value).length;
        $('#card-required').placeholder = n ? String(n) : t('all');
      }
      return;
    }
  });

  document.addEventListener('input', (e) => {
    if (e.target && e.target.id === 'study-input' && study) {
      study.typed = e.target.value;
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const row = e.target.closest && e.target.closest('.pick-row');
    if (!row || e.target !== row) return;
    if (e.target.tagName === 'BUTTON' || e.target.tagName === 'INPUT') return;
    e.preventDefault();
    row.click();
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && $('#account-dropdown') && !$('#account-dropdown').hidden) {
      e.preventDefault();
      closeAccountMenu(true);
      return;
    }
  });

  document.addEventListener('keydown', (e) => {
    if (route.name !== 'study' || !study) return;
    if (cardDialog.open || deckDialog.open ||
        authDialog.open || accountDialog.open) return;

    const typing = e.target && e.target.id === 'study-input';
    const card = currentCard();
    const type = card ? cardType(card) : 'basic';

    if (e.key === 'Escape') { if (study.onboarding) return; e.preventDefault(); exitStudy(); return; }

    // Before answering, the number keys choose an option on the click types.
    if (!study.revealed && type !== 'basic') {
      if (type === 'tf' && (e.key === '1' || e.key === '2')) {
        e.preventDefault();
        pick(e.key === '1' ? 'true' : 'false');
      } else if (type === 'mcq' && e.key >= '1' && e.key <= '4') {
        const slot = Number(e.key) - 1;
        if (study.order && slot < study.order.length) {
          e.preventDefault();
          pick(study.order[slot]);
        }
      }
      return;
    }

    if (e.key === 'Enter' && typing) {
      // On a list card Enter starts a new item, so only Ctrl/Cmd+Enter submits.
      const isList = card && isListCard(card);
      if (isList && !(e.ctrlKey || e.metaKey)) return;
      if (!isList && e.shiftKey) return;
      e.preventDefault();
      reveal();
      return;
    }

    if (!study.revealed) return;

    if (type === 'basic') {
      if (RATE_KEYS[e.key] && !typing) { e.preventDefault(); grade(RATE_KEYS[e.key]); }
      else if (e.key === 'Enter' && !typing && e.target && e.target.tagName !== 'BUTTON') {
        e.preventDefault();
        grade('good');
      }
      return;
    }

    // Click types are already graded; Enter just moves on.
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); advance(); }
  });


  const LETTERS = 'ABCDEFGH';


  $('#card-img-file').addEventListener('change', (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = '';
    if (file) uploadCardImage(file);
  });




  /** Cheap liveness check, run when the tab regains focus. */
  let rechecking = false;
  async function recheckServer() {
    if (rechecking) return;
    rechecking = true;
    try {
      const wasOnline = session.online;
      const res = await fetch('/api/me', { credentials: 'same-origin' });
      const dead = res.status === 502 || res.status === 503 || res.status === 504;
      session.online = !dead;
      if (res.ok) {
        const data = await res.json();
        const before = session.user;
        const streakBefore = before && before.streak ? JSON.stringify(before.streak) : '';
        session.user = data.user;
        if (session.user) clearOfflineDecks();
        const streakAfter = data.user && data.user.streak ? JSON.stringify(data.user.streak) : '';
        const changed = !before || before.id !== data.user.id;
        if (changed) {
          study = null;
          route = { name: 'decks', deckId: null };
        }
        if (changed || !wasOnline) {
          await pullDecks();
          render();
        } else if (streakBefore !== streakAfter) {
          // The streak can move while away (another device, or a day rolled
          // over): refresh the pill, and the home cards if they are showing.
          updateStreakPill();
          if (route.name === 'decks' && session.user) render();
        }
      } else if (res.status === 401) {
        if (session.user) { lockLibrary(t('Session expired · sign in again')); return; }
        session.user = null;
        try { await pullDemoDecks(); } catch (e) { /* keep the last visible list */ }
      } else if (dead) {
        if (session.user) state.decks = [];
        session.user = null;
      }
      if (session.online !== wasOnline) {
        if (session.online && !wasOnline && !session.user) {
          try { await pullDemoDecks(); } catch (e) { /* keep the locked screen */ }
        }
        updateAccountUI();
        render();
        if (session.online && !wasOnline) toast(t('Connected to the server'));
      }
    } catch (e) {
      const wasOnline = session.online;
      const wasUser = !!session.user;
      session.online = false;
      session.user = null;
      if (wasUser) state.decks = [];
      if (state.decks.length === 0) {
        const cached = loadOfflineDecks();
        if (cached.length) state.decks = cached;
      }
      if (wasOnline || state.decks.length) {
        updateAccountUI();
        render();
      }
    } finally {
      rechecking = false;
    }
  }

  async function boot() {
    if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }
    let openAuthOnBoot = false;
    let bootNext = '';
    try {
      const params = new URLSearchParams(location.search);
      if (params.get('enter') === '1') markLandingSeen();
      openAuthOnBoot = params.get('signup') === '1' || params.get('login') === '1';
      bootNext = safeAuthNext(params.get('next') || '');
    } catch (e) { /* ignore malformed query strings */ }
    loadLegacyDecks();          // read the pre-account library before anything overwrites it
    applyLang();
    applyTheme();
    localizeStatic();
    render();
    try {
      const res = await fetch('/api/me', { credentials: 'same-origin' });
      const dead = res.status === 502 || res.status === 503 || res.status === 504;
      session.online = !dead;
      if (res.ok) {
        const data = await res.json();
        session.user = data.user;
        clearOfflineDecks();
        await migrateLegacyDecks();
        await pullDecks();
      } else {
        // 401 with a live server is the guest tier, not a dead app.
        session.user = null;
        try { await pullDemoDecks(); } catch (e) { /* locked screen stays usable */ }
      }
    } catch (e) {
      session.online = false;
      session.user = null;
      const cached = loadOfflineDecks();
      if (cached.length) state.decks = cached;
    }
    session.checked = true;
    try {
      const params = new URLSearchParams(location.search);
      const replayRequested = params.get('onboarding') === '1';
      if (replayRequested && isGuest()) {
        onboardingReplay = true;
        onboarding = emptyOnboarding();
        saveOnboarding();
      }
    } catch (e) { /* ignore malformed query strings */ }
    updateAccountUI();
    if (onboardingActive() && onboarding.step === 6 && !study) await beginOnboardingStudy();
    render();
    if (bootNext && session.user) {
      window.location.replace(bootNext);
      return;
    }
    if (openAuthOnBoot && !session.user) openAuth('signup', bootNext);

    // If the server was started after this page loaded, pick it up when the
    // user comes back to the tab, instead of making them reload.
    window.addEventListener('focus', recheckServer);
    window.addEventListener('online', recheckServer);
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) recheckServer();
    });
  }
  boot();

  /* sky background stars */
  (function(){
    var sky = document.getElementById('sky');
    if (!sky) return;
    var s = 7;
    function r() { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }
    var f = document.createDocumentFragment();
    for (var i = 0; i < 180; i++) {
      var d = document.createElement('i'), z = r();
      var size = z < .75 ? 1 : (z < .93 ? 1.6 : 2.4);
      d.style.cssText = 'left:' + (r() * 100).toFixed(2) + '%;top:' + (r() * 100).toFixed(2) + '%;width:' + size + 'px;height:' + size + 'px;opacity:' + (.25 + r() * .55).toFixed(2);
      if (r() < .12) d.className = 'g';
      if (r() < .08) { d.className += ' t'; d.style.animationDelay = (r() * 6).toFixed(1) + 's'; }
      f.appendChild(d);
    }
    sky.appendChild(f);
    var comet = document.getElementById('comet');
    if (comet) {
      var aim = function () {
        var w = innerWidth, h = innerHeight;
        var a = (22 + Math.random() * 20) * Math.PI / 180;
        var angle = Math.PI - a;
        var distance = Math.hypot(w, h) * 0.5;
        comet.style.left = (w * (0.5 + Math.random() * 0.5)) + 'px';
        comet.style.top = (h * Math.random() * 0.3) + 'px';
        comet.style.setProperty('--ang', (angle * 180 / Math.PI) + 'deg');
        comet.style.setProperty('--dx', (Math.cos(angle) * distance) + 'px');
        comet.style.setProperty('--dy', (Math.sin(angle) * distance) + 'px');
      };
      aim();
      comet.addEventListener('animationiteration', aim);
    }
  })();
})();
