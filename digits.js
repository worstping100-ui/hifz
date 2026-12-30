/* Hifz digits: the one place visible numbers stay plain Western digits
   (0-9) and get wrapped for the numeric font. Storage, code, IDs, URLs and
   attributes keep Western digits; Arabic-Indic and Persian input is
   normalized to Western for both display and storage.

   Display:  HifzDigits.toWesternDigits('٣٫٥٪') -> '3.5%'
   Input:    HifzDigits.toWesternDigits('٣٫٥٪') -> '3.5%'
*/
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root && root.window === root) {
    root.HifzDigits = api;
    api.start();
  }
}(typeof window !== 'undefined' ? window : null, function () {
  'use strict';

  const ARABIC = '٠١٢٣٤٥٦٧٨٩';
  const PERSIAN = '۰۱۲۳۴۵۶۷۸۹';
  const WESTERN = '0123456789';

  /** Arabic-Indic/Persian digits and separators -> plain Western digits. */
  function toWesternDigits(value) {
    return String(value == null ? '' : value)
      .replace(/[٠-٩]/g, (d) => WESTERN[ARABIC.indexOf(d)])
      .replace(/[۰-۹]/g, (d) => WESTERN[PERSIAN.indexOf(d)])
      .replace(/٬/g, ',').replace(/٫/g, '.').replace(/٪/g, '%');
  }

  /* ---------------------------------------------------------- the display */

  // Raw or non-HTML content is left alone; option text converts but never wraps.
  const RAW = 'script,style,noscript,template,textarea,code,pre,samp,svg,.hifz-num';
  const NO_WRAP = 'option,optgroup';

  // Any displayed number: Western, Arabic-Indic or Persian digits.
  const DISPLAY_NUMBER = /[0-9٠-٩۰-۹]+(?:[.,٬٫][0-9٠-٩۰-۹]+)*[%٪]?/g;

  /** Wrap each number run in a span so it can use the numeric font. */
  function wrapNumbers(node) {
    const text = node.data;
    const parent = node.parentNode;
    const doc = node.ownerDocument;
    if (!parent || !doc) return;
    DISPLAY_NUMBER.lastIndex = 0;
    let match = DISPLAY_NUMBER.exec(text);
    if (!match) return;
    const frag = doc.createDocumentFragment();
    let last = 0;
    while (match) {
      if (match.index > last) frag.appendChild(doc.createTextNode(text.slice(last, match.index)));
      const span = doc.createElement('span');
      span.className = 'hifz-num';
      span.textContent = match[0];
      frag.appendChild(span);
      last = match.index + match[0].length;
      match = DISPLAY_NUMBER.exec(text);
    }
    if (last < text.length) frag.appendChild(doc.createTextNode(text.slice(last)));
    parent.replaceChild(frag, node);
  }

  function convertText(node) {
    const parent = node.parentElement;
    if (parent && parent.closest && parent.closest(RAW)) return;
    const next = toWesternDigits(node.data);
    if (next !== node.data) node.data = next;
    if (parent && parent.closest && parent.closest(NO_WRAP)) return;
    wrapNumbers(node);
  }

  /** Normalize every text node under `node`, skipping code and raw content. */
  function convertNode(node) {
    if (!node) return;
    if (node.nodeType === 3) { convertText(node); return; }
    if (node.nodeType !== 1 && node.nodeType !== 9 && node.nodeType !== 11) return;
    if (node.nodeType === 1 && node.matches && node.matches(RAW)) return;
    for (let child = node.firstChild; child;) {
      const next = child.nextSibling;
      convertNode(child);
      child = next;
    }
  }

  /** Normalize the current page, then every text the app adds or rewrites. */
  function start(doc) {
    doc = doc || (typeof document !== 'undefined' ? document : null);
    if (!doc || !doc.body) return null;
    convertNode(doc.body);
    const view = doc.defaultView;
    const Observer = view && view.MutationObserver;
    if (!Observer) return null;
    const observer = new Observer((records) => {
      records.forEach((record) => {
        if (record.type === 'characterData') convertText(record.target);
        else for (let i = 0; i < record.addedNodes.length; i += 1) convertNode(record.addedNodes[i]);
      });
    });
    observer.observe(doc.body, { subtree: true, childList: true, characterData: true });
    return observer;
  }

  return {
    toWesternDigits: toWesternDigits,
    convertNode: convertNode,
    start: start
  };
}));
