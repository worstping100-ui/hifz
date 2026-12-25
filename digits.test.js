'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const Digits = require('./digits.js');

test('Arabic-Indic and Persian digits normalize to Western digits', () => {
  assert.equal(Digits.toWesternDigits('١٢٣'), '123');
  assert.equal(Digits.toWesternDigits('0 5 9'), '0 5 9');
  assert.equal(Digits.toWesternDigits('٣٫٥٪'), '3.5%');
  assert.equal(Digits.toWesternDigits('١٬٠٠٠'), '1,000');
  assert.equal(Digits.toWesternDigits('۴۵۶'), '456');
  assert.equal(Digits.toWesternDigits('3.5%'), '3.5%');
  assert.equal(Digits.toWesternDigits(null), '');
});

test('normalization is idempotent', () => {
  for (const text of ['3.5%', '1,000', '22/12/2026', 'card 7 of 9', '١٫٥', '۱۲']) {
    const once = Digits.toWesternDigits(text);
    assert.equal(Digits.toWesternDigits(once), once, text);
  }
});

let parseHTML = null;
try { ({ parseHTML } = require('linkedom')); } catch (e) { /* optional DOM for the filter test */ }

test('the display filter keeps numbers Western, wraps them for the font, and follows updates', { skip: !parseHTML }, async () => {
  const { document } = parseHTML('<html><body><p>3 cards</p><code>3</code><pre>4</pre><b data-digits="keep">HFZ-E2KB41</b></body></html>');
  const observer = Digits.start(document);
  assert.equal(document.body.innerHTML, '<p><span class="hifz-num">3</span> cards</p><code>3</code><pre>4</pre><b data-digits="keep">HFZ-E<span class="hifz-num">2</span>KB<span class="hifz-num">41</span></b>');
  document.querySelector('p').textContent = '١٫٥ left';
  await new Promise((resolve) => setTimeout(resolve, 20));
  assert.equal(document.querySelector('p').textContent, '1.5 left');
  assert.equal(document.querySelector('p').innerHTML, '<span class="hifz-num">1.5</span> left');
  observer.disconnect();
});

test('numbers become numeric spans and Arabic digits turn Western on render', { skip: !parseHTML }, () => {
  const { document } = parseHTML('<html><body><p>٣٫٥٪ done, ١٢ left</p><b data-digits="keep">عام ١٩٢١</b><select><option>٢</option></select></body></html>');
  const observer = Digits.start(document);
  assert.equal(document.querySelector('p').innerHTML, '<span class="hifz-num">3.5%</span> done, <span class="hifz-num">12</span> left');
  assert.equal(document.querySelector('b').innerHTML, 'عام <span class="hifz-num">1921</span>');
  assert.equal(document.querySelector('option').innerHTML, '2');
  observer.disconnect();
});
