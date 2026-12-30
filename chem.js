/* Hifz chem: school-style subscripts, charges and LTR reaction equations
   inside Arabic card text. Everything is returned as escaped HTML. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root && root.window === root) root.HifzChem = api;
}(typeof window !== 'undefined' ? window : null, function () {
  'use strict';

  function esc(v) {
    return String(v == null ? '' : v)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  const SUB_MAP = {
    '₀': '0', '₁': '1', '₂': '2', '₃': '3', '₄': '4', '₅': '5', '₆': '6', '₇': '7', '₈': '8', '₉': '9',
    '₊': '+', '₋': '−', '₌': '=', '₍': '(', '₎': ')',
    'ₐ': 'a', 'ₑ': 'e', 'ₒ': 'o', 'ₓ': 'x', 'ₔ': 'e', 'ₕ': 'h', 'ₖ': 'k', 'ₗ': 'l', 'ₘ': 'm',
    'ₙ': 'n', 'ₚ': 'p', 'ₛ': 's', 'ₜ': 't', 'ᵧ': 'y'
  };
  const SUP_MAP = {
    '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9',
    '⁺': '+', '⁻': '−', '⁼': '=', '⁽': '(', '⁾': ')', 'ⁿ': 'n'
  };
  const SUB_RUN = '[₀-₉₊₋₌₍₎ₐₑₒₓₔₕₖₗₘₙₚₛₜᵧ]+';
  const SUP_RUN = '[⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁼⁽⁾ⁿ]+';
  const MASS = '[⁰¹²³⁴⁵⁶⁷⁸⁹]+';
  const BOUND = /[A-Za-z0-9₀-₉⁰-⁹⁺⁻]/;

  const ELEMENTS = ('H He Li Be B C N O F Ne Na Mg Al Si P S Cl Ar K Ca Sc Ti V Cr Mn Fe Co Ni Cu Zn Ga Ge As Se Br Kr Rb Sr Y Zr Nb Mo Tc Ru Rh Pd Ag Cd In Sn Sb Te I Xe Cs Ba La Ce Pr Nd Pm Sm Eu Gd Tb Dy Ho Er Tm Yb Lu Hf Ta W Re Os Ir Pt Au Hg Tl Pb Bi Po At Rn Fr Ra Ac Th Pa U Np Pu Am Cm Bk Cf Es Fm Md No Lr Rf Db Sg Bh Hs Mt Ds Rg Cn Nh Fl Mc Lv Ts Og').split(' ').sort((a, b) => b.length - a.length);
  const ELEMENT_ALT = ELEMENTS.join('|');
  const VAR = '[nxy]';
  const COUNT = `(?:[0-9]+(?:${VAR}(?:[+−-][0-9]+)?)?|${VAR}(?:[+−-]?[0-9]+)?|${SUB_RUN})`;
  // C followed by a general-formula variable is carbon with a subscript, not Cn/Cx.
  const ELEM = `(?:C(?=[nxy])|${ELEMENT_ALT})`;
  const PIECE = `(?:${ELEM}(?:${COUNT})?|\\((?:${ELEM}(?:${COUNT})?)+\\)(?:${COUNT})?)`;
  const BOND = '[-–—=≡]';
  const BRIDGE = `(?:[·.][nxy]?|${BOND})`;
  const CORE = `${BOND}?${PIECE}(?:(?:${BRIDGE})?${PIECE})*${BOND}?`;
  const STATE = '\\((?:s|l|g|aq)\\)';
  const CHARGE = '(?:[⁰¹²³⁴⁵⁶⁷⁸⁹]*[⁺⁻]|[+−-])';
  const COEF = `(?:[0-9]+|[nxy][ \\t]*)`;
  const SPECIES = `(?:${COEF})?(?:${MASS})?${CORE}(?:${STATE})?(?:${CHARGE})?`;
  const ELECTRON = `(?:${COEF})?e(?:${CHARGE})`;
  const TERM = `(?:${ELECTRON}|${SPECIES})`;
  const BLANK = '(?:\\.{2,}|…+|_+)';
  const COND = '\\([^()A-Z0-9\\n]{1,30}\\)';
  const SIDE = `${TERM}(?:[ \\t]*\\+[ \\t]*${TERM})*`;
  const PRODUCT = `(?:${COND}[ \\t]*)?(?:${TERM}|${BLANK})(?:[ \\t]*\\+[ \\t]*(?:${TERM}|${BLANK}))*`;
  const ARROW = '(?:→|⇌|←|↔|⟶|⟷)';
  const EQUATION = `${SIDE}(?:[ \\t]*${ARROW}[ \\t]*${PRODUCT})+`;

  const EQ_RE = new RegExp(`(^|[^${'A-Za-z0-9₀-₉⁰-⁹⁺⁻'}])(${EQUATION})(?![A-Za-z0-9₀-₉⁰-⁹])`, 'g');
  const SPECIES_AT = new RegExp(`(${COEF})?(${MASS})?(${CORE})(${STATE})?(${CHARGE})?`, 'y');
  const ELECTRON_AT = new RegExp(`(${COEF})?e(${CHARGE})`, 'y');
  const COUNT_AT = new RegExp(COUNT, 'y');
  const ELEMENT_RE = new RegExp(ELEMENT_ALT, 'g');

  function normalizeSub(value) {
    return String(value).replace(/[₀-₉₊₋₌₍₎ₐₑₒₓₔₕₖₗₘₙₚₛₜᵧ]/g, (ch) => SUB_MAP[ch] || ch);
  }

  function normalizeSup(value) {
    return String(value).replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁼⁽⁾ⁿ-]/g, (ch) => {
      if (ch === '-') return '−';
      return SUP_MAP[ch] || ch;
    });
  }

  const ORBITAL = '[1-7][spdf]';
  const EXPONENT = '(?:[0-9]+|[⁰¹²³⁴⁵⁶⁷⁸⁹]+)';
  const CONFIG_BODY = `(?:\\[(?:He|Ne|Ar|Kr|Xe|Rn)\\]\\s*)?${ORBITAL}${EXPONENT}(?:\\s*${ORBITAL}${EXPONENT})*`;
  const CONFIG_AT = new RegExp(CONFIG_BODY, 'y');
  const CONFIG_PART = /\[(?:He|Ne|Ar|Kr|Xe|Rn)\]|[1-7][spdf](?:[0-9]+|[⁰¹²³⁴⁵⁶⁷⁸⁹]+)/g;

  function formatConfig(raw) {
    let out = '';
    let last = 0;
    let match;
    CONFIG_PART.lastIndex = 0;
    while ((match = CONFIG_PART.exec(raw))) {
      out += esc(raw.slice(last, match.index));
      const part = match[0];
      if (part[0] === '[') out += esc(part);
      else out += esc(part.slice(0, 2)) + '<sup>' + esc(normalizeSup(part.slice(2))) + '</sup>';
      last = match.index + part.length;
    }
    out += esc(raw.slice(last));
    return out;
  }

  function matchCount(text, at) {
    COUNT_AT.lastIndex = at;
    const match = COUNT_AT.exec(text);
    return match ? match[0] : '';
  }

  function readElement(core, at) {
    const ch = core[at];
    if (!ch || !/[A-Z]/.test(ch)) return '';
    if (ch === 'C' && /[nxy]/.test(core[at + 1] || '')) return 'C';
    return /[a-z]/.test(core[at + 1] || '') ? core.slice(at, at + 2) : ch;
  }

  function formatCore(core) {
    let out = '';
    let i = 0;
    while (i < core.length) {
      const ch = core[i];
      if (ch === '(') {
        const close = core.indexOf(')', i + 1);
        if (close < 0) { out += esc(ch); i += 1; continue; }
        out += '(' + formatCore(core.slice(i + 1, close)) + ')';
        i = close + 1;
        const count = matchCount(core, i);
        if (count) {
          out += '<sub>' + esc(normalizeSub(count)) + '</sub>';
          i += count.length;
        }
      } else if (/[A-Z]/.test(ch)) {
        const elem = readElement(core, i);
        out += esc(elem);
        i += elem.length;
        const count = matchCount(core, i);
        if (count) {
          out += '<sub>' + esc(normalizeSub(count)) + '</sub>';
          i += count.length;
        }
      } else if (ch === '.' || ch === '·') {
        out += esc(ch);
        i += 1;
        if (ch === '.' && /[nxy]/.test(core[i] || '')) {
          out += esc(core[i]);
          i += 1;
        }
      } else {
        out += esc(ch);
        i += 1;
      }
    }
    return out;
  }

  function formatSpeciesMatch(match) {
    let coef = match[1] || '';
    const mass = match[2] || '';
    let core = match[3] || '';
    const state = match[4] || '';
    let charge = match[5] || '';
    let gap = '';
    if (coef) {
      gap = /[ \t]$/.test(coef) ? ' ' : '';
      coef = coef.trim();
    }
    if (charge && /^[+−-]$/.test(charge)) {
      const ion = /^([A-Z][a-z]?)([0-9]+)$/.exec(core);
      if (ion) {
        core = ion[1];
        charge = ion[2] + charge;
      }
    }
    let out = coef ? esc(coef) + gap : '';
    if (mass) out += '<sup>' + esc(normalizeSup(mass)) + '</sup>';
    out += formatCore(core);
    if (state) out += esc(state);
    if (charge) out += '<sup>' + esc(normalizeSup(charge)) + '</sup>';
    return out;
  }

  function formatElectron(match) {
    let coef = match[1] || '';
    let gap = '';
    if (coef) {
      gap = /[ \t]$/.test(coef) ? ' ' : '';
      coef = coef.trim();
    }
    return (coef ? esc(coef) + gap : '') + 'e<sup>' + esc(normalizeSup(match[2] || '')) + '</sup>';
  }

  function matchTermAt(text, at) {
    ELECTRON_AT.lastIndex = at;
    let match = ELECTRON_AT.exec(text);
    if (match && match[0]) return { length: match[0].length, html: formatElectron(match), raw: match[0], electron: true };
    SPECIES_AT.lastIndex = at;
    match = SPECIES_AT.exec(text);
    if (match && match[0]) {
      // "CO2+H2O" has no spaces: a bare ASCII "+" before another species is a
      // reaction separator, not a charge. "Cu2+" keeps its charge as a digit
      // plus sign.
      if (/^[+−-]$/.test(match[5] || '') &&
          !/^[A-Z][a-z]?[0-9]+$/.test(match[3] || '') &&
          /^[A-Za-z0-9(]/.test(text[at + match[0].length] || '')) {
        match = Array.from(match);
        match[5] = '';
        return { length: match[0].length - 1, html: formatSpeciesMatch(match), raw: match[0].slice(0, -1), match };
      }
      return { length: match[0].length, html: formatSpeciesMatch(match), raw: match[0], match };
    }
    return null;
  }

  function isChemicalEquation(raw) {
    return /[\d₀-₉₊₋⁺⁻⁼⁽⁾²³⁴⁵⁶⁷⁸⁹·.=–—-]|[A-Z][a-z]/.test(raw);
  }

  function formatEquation(raw) {
    let out = '';
    let plain = 0;
    let i = 0;
    while (i < raw.length) {
      const ch = raw[i];
      if (/[0-9A-Z(⁰¹²³⁴⁵⁶⁷⁸⁹e-–—nxy]/.test(ch)) {
        const term = matchTermAt(raw, i);
        if (term) {
          out += esc(raw.slice(plain, i)) + term.html;
          i += term.length;
          plain = i;
          continue;
        }
      }
      i += 1;
    }
    out += esc(raw.slice(plain));
    return out;
  }

  function canStart(text, at) {
    return at === 0 || !BOUND.test(text[at - 1]);
  }

  function canEnd(text, at) {
    return at >= text.length || !BOUND.test(text[at]);
  }

  function acceptStandalone(match) {
    const mass = match[2] || '';
    const core = match[3] || '';
    const charge = match[5] || '';
    if (mass || charge) return true;
    const hasSub = /[\d₀-₉₊₋₌₍₎ₐₑₒₓₔₕₖₗₘₙₚₛₜᵧ]/.test(core);
    if (!hasSub) return false;
    // Keyboard labels like "(F4)" and unit labels like "R2" are not formulas.
    if (/^\([A-Z][a-z]?[0-9]+\)$/.test(core)) return false;
    const names = core.match(ELEMENT_RE) || [];
    if (names.length > 1 && new Set(names).size === 1) return false;
    const single = /^([A-Z][a-z]?)([0-9]+)$/.exec(core);
    if (single && single[1].length === 1) {
      return single[2] === '2' && (single[1] === 'H' || single[1] === 'O');
    }
    return true;
  }

  function formatProse(text) {
    let out = '';
    let plain = 0;
    let i = 0;
    while (i < text.length) {
      const ch = text[i];
      if (/[0-9A-Z(\[⁰¹²³⁴⁵⁶⁷⁸⁹e-–—nxy]/.test(ch) && canStart(text, i)) {
        if (ch === '[' || /[1-7]/.test(ch)) {
          CONFIG_AT.lastIndex = i;
          const config = CONFIG_AT.exec(text);
          if (config && config[0] && canEnd(text, i + config[0].length)) {
            out += esc(text.slice(plain, i));
            out += '<span class="chem-formula" dir="ltr">' + formatConfig(config[0]) + '</span>';
            i += config[0].length;
            plain = i;
            continue;
          }
        }
        const term = matchTermAt(text, i);
        if (term && canEnd(text, i + term.length) && (term.electron || acceptStandalone(term.match))) {
          out += esc(text.slice(plain, i));
          out += term.electron
            ? '<span class="chem-formula" dir="ltr">' + term.html + '</span>'
            : '<span class="chem-formula" dir="ltr">' + term.html + '</span>';
          i += term.length;
          plain = i;
          continue;
        }
      }
      i += 1;
    }
    out += esc(text.slice(plain));
    return out;
  }

  function html(value) {
    const text = String(value == null ? '' : value);
    if (!text) return '';
    let out = '';
    let pos = 0;
    let afterEquation = false;
    EQ_RE.lastIndex = 0;
    let match;
    while ((match = EQ_RE.exec(text))) {
      const start = match.index + match[1].length;
      const raw = match[2];
      if (!isChemicalEquation(raw)) {
        EQ_RE.lastIndex = start + 1;
        continue;
      }
      let before = text.slice(pos, start);
      before = before.replace(/\s+$/, '');
      if (afterEquation) before = before.replace(/^[\s،,;؛:.\-]+/, '');
      out += formatProse(before);
      out += '<span class="chem-eq" dir="ltr">' + formatEquation(raw) + '</span>';
      pos = match.index + match[0].length;
      afterEquation = true;
    }
    let tail = text.slice(pos);
    if (afterEquation) tail = tail.replace(/^[\s،,;؛:.\-]+/, '');
    out += formatProse(tail);
    return out;
  }

  return { html, escape: esc };
}));
