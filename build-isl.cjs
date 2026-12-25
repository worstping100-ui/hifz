const fs = require('fs');
const path = require('path');

const FILES = [
  '01-quran.cjs',
  '02-sunnah.cjs',
  '03-aqeedah.cjs',
  '04-ibadat.cjs',
  '05-sirah.cjs',
  '06-tahdhib.cjs'
];

const parts = FILES.map((f) => require(path.join(__dirname, 'isl-data', f)));
const exams = require(path.join(__dirname, 'isl-data', 'exams.cjs'));
const sections = parts.map((p) => p.section);
const examSections = exams.map((e) => e.year);
const cards = [];
let n = 0;

for (const part of parts) {
  for (const [q, a, why] of part.basics) {
    n += 1;
    cards.push({
      key: 'i' + String(n).padStart(3, '0'),
      type: 'basic',
      q,
      a,
      why,
      section: part.section
    });
  }
  for (const [q, answer, why] of part.tf) {
    n += 1;
    cards.push({
      key: 'i' + String(n).padStart(3, '0'),
      type: 'tf',
      q,
      a: answer ? 'true' : 'false',
      why,
      section: part.section
    });
  }
  for (const [q, choices, correct, why] of part.mcq) {
    n += 1;
    cards.push({
      key: 'i' + String(n).padStart(3, '0'),
      type: 'mcq',
      q,
      choices,
      correct,
      a: choices[correct],
      why,
      section: part.section
    });
  }
}

// Exam papers are separate year folders. Their cards carry `exam: true`, so the
// chapter list ignores them and the "Past final exams" path groups them.
for (const exam of exams) {
  const stamp = exam.year.replace(/-/g, '');
  let en = 0;
  for (const [q, answer, why] of exam.tf) {
    en += 1;
    cards.push({
      key: 'e' + stamp + '-' + String(en).padStart(2, '0'),
      type: 'tf',
      q,
      a: answer ? 'true' : 'false',
      why,
      section: exam.year,
      exam: true
    });
  }
  for (const [q, choices, correct, why] of exam.mcq) {
    en += 1;
    cards.push({
      key: 'e' + stamp + '-' + String(en).padStart(2, '0'),
      type: 'mcq',
      q,
      choices,
      correct,
      a: choices[correct],
      why,
      section: exam.year,
      exam: true
    });
  }
}

// Roughly one card in six gets the "hard" label, spread evenly through the deck.
cards.forEach((card, i) => {
  if (i % 6 === 5) card.level = 'hard';
});

const deck = {
  format: 'flashcards.deck',
  version: 1,
  title: 'التربية الإسلامية',
  subject: 'التربية الإسلامية',
  author: 'Hifz',
  description:
    'أسئلة وأجوبة، وصواب وخطأ، واختيار من متعدد، من كتاب التربية الإسلامية للصف الثالث الثانوي، في القرآن الكريم والسنة النبوية والعقيدة والعبادات والسيرة والتهذيب والأخلاق، مرتبة في ستة فروع.',
  deckVersion: 1,
  price: '',
  changes: '',
  allowExport: true,
  sections,
  examSections,
  cardCount: cards.length,
  exportedAt: new Date().toISOString(),
  cards
};

const out = path.join(__dirname, 'decks', 'التربية الإسلامية.deck');
fs.writeFileSync(out, JSON.stringify(deck, null, 2) + '\n', 'utf8');

const counts = { basic: 0, tf: 0, mcq: 0 };
for (const c of cards) counts[c.type] += 1;
console.log('wrote', out);
console.log('cards', cards.length, counts, 'sections', sections.length, 'hard', cards.filter((c) => c.level === 'hard').length);
console.log('exams', examSections.join(', '), 'examCards', cards.filter((c) => c.exam).length);
