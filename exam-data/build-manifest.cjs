/*
 * Build the exam-paper manifest: one entry per PDF to process.
 * Islamic papers are already in the deck; exact duplicate scans are skipped.
 */
const fs = require('fs');
const path = require('path');

const dir = 'C:/Users/LONGO/Downloads/وداد المداح-شهادة ثانوية';
const outFile = path.join(__dirname, 'manifest.json');

const DECKS = {
  chem: { id: '365bb872-ac52-4c72-86f4-bbc476730254', subject: 'الكيمياء', prefix: 'c' },
  bio: { id: 'd4d6c68c-f2ed-4d0a-b1b6-3a6f76849fc3', subject: 'الأحياء', prefix: 'b' },
  eng: { id: 'b9f7bbe1-efeb-4d5e-9b0f-59da5e164936', subject: 'English', prefix: 'g' },
  ar: { id: 'e440cb41-74b2-4ce0-b811-9b515134ca98', subject: 'اللغة العربية', prefix: 'a' },
  lit: { id: '907276d6-be6a-4627-a288-7f38b1ac93ce', subject: 'الأدب', prefix: 'l' },
  it: { id: 'jpn4ly6bdr5', subject: 'تقنية المعلومات', prefix: 't' },
  math: { id: 'i4z0kpspftf', subject: 'رياضيات', prefix: 'm' },
  phy: { id: 'qs98rxbqz8q', subject: 'فيزياء', prefix: 'p' },
  mech: { id: 'joo2gmcpqgn', subject: 'فيزياء', prefix: 'k' },
  stat: { id: 'q8wvwthpcwz', subject: 'إحصاء', prefix: 's' },
  hist: { id: null, subject: 'التاريخ', prefix: 'h' },
};

const SKIP = new Set([
  'التربية الإسلامية 2016-2017.pdf',
  'التربية الإسلامية 2017-2018.pdf',
  'التربية الإسلامية 2020-2021.pdf',
  'التربية الإسلامية 2021-2022.pdf',
  'الأدب والنصوص 2018-2019(1).pdf',
]);

function subjectKey(file) {
  if (file.startsWith('الكيمياء')) return 'chem';
  if (file.startsWith('الأحياء')) return 'bio';
  if (file.startsWith('اللغة الإنجليزية') || file.includes('اللغة الإنجليزية') || file.toLowerCase().includes('english')) return 'eng';
  if (file.startsWith('النحو والصرف')) return 'ar';
  if (file.startsWith('الأدب والنصوص')) return 'lit';
  if (file.startsWith('تقنية')) return 'it';
  if (file.startsWith('رياضيات')) return 'math';
  if (file.startsWith('ميكانيكا')) return 'mech';
  if (file.startsWith('فيزياء')) return 'phy';
  if (file.startsWith('الإحصاء')) return 'stat';
  if (file.startsWith('التاريخ')) return 'hist';
  return null;
}

function examYear(file) {
  const m = file.match(/(19|20)\d{2}/g);
  if (!m || m.length < 2) return null;
  const years = m.slice(0, 2).map(Number).sort((a, b) => a - b);
  return years[0] + '-' + years[1];
}

const entries = [];
const usedIds = new Map();
for (const file of fs.readdirSync(dir).filter((f) => f.toLowerCase().endsWith('.pdf')).sort((a, b) => a.localeCompare(b, 'ar'))) {
  if (SKIP.has(file)) continue;
  const key = subjectKey(file);
  if (!key) continue;
  const year = examYear(file);
  if (!year) continue;
  const base = key + '-' + year;
  const n = (usedIds.get(base) || 0) + 1;
  usedIds.set(base, n);
  const id = base + (n > 1 ? '-' + String.fromCharCode(96 + n) : '');
  entries.push({
    id,
    file,
    deckKey: key,
    deckId: DECKS[key].id,
    subject: DECKS[key].subject,
    prefix: DECKS[key].prefix,
    year,
    ocr: key === 'eng' ? ['en-US'] : ['ar-SA', 'en-US'],
  });
}

fs.mkdirSync(path.dirname(outFile), { recursive: true });
fs.writeFileSync(outFile, JSON.stringify(entries, null, 2) + '\n', 'utf8');
console.log('entries', entries.length);
const byDeck = {};
for (const e of entries) byDeck[e.deckKey] = (byDeck[e.deckKey] || 0) + 1;
console.log(byDeck);
for (const e of entries) console.log(e.id.padEnd(28), e.year.padEnd(10), e.file);
