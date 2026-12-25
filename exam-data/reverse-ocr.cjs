/*
 * Windows OCR returns Arabic words in reverse order within each line.
 * Produce a readable copy by reversing the word order of Arabic lines.
 */
const fs = require('fs');
const path = require('path');

const root = 'C:/Users/LONGO/AppData/Local/Temp/opencode/exam-ocr';
const hasArabic = (s) => /[\u0600-\u06FF]/.test(s);

for (const dir of fs.readdirSync(root)) {
  const file = path.join(root, dir, 'ocr-ar.txt');
  if (!fs.existsSync(file)) continue;
  const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/);
  const out = lines.map((line) => {
    if (!hasArabic(line)) return line;
    const parts = line.trim().split(/\s+/);
    if (parts.length < 2) return line;
    return parts.reverse().join(' ');
  });
  fs.writeFileSync(path.join(root, dir, 'rev-ar.txt'), out.join('\n') + '\n', 'utf8');
}
console.log('wrote rev-ar.txt files');
