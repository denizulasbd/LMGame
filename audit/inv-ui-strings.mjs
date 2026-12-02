// H1 UI-string scan: string/template literals that look Turkish, in src/systems/*.js (src/data excluded by design).
// Heuristic: contains a Turkish-specific letter (ğüşıöçİ), or >= 2 common Turkish function words / suffix pattern.
// Comments are blanked first. Usage: node audit/inv-ui-strings.mjs
import fs from 'fs';
import path from 'path';
const here = path.dirname(new URL(import.meta.url).pathname);
const REPO = path.resolve(here, '..');
const OUT = path.join(here, 'out', 'inv'); fs.mkdirSync(OUT, { recursive: true });
const TR_LETTERS = /[ğüşıöçĞÜŞİÖÇ]/;
const TR_WORDS = new Set(['ve', 'bir', 'için', 'ile', 'da', 'de', 'bu', 'bir', 'olan', 'her', 'kadar', 'daha', 'çok', 'yok', 'var', 'henüz', 'kasaba', 'sakin', 'altın', 'gün', 'saat', 'yapı', 'ama', 'gibi', 'ise', 'sonra', 'şimdi', 'artık', 'kendi', 'hiç', 'ya', 'mi', 'mu', 'veya']);
function blankComments(src) {
  let out = '', i = 0; const n = src.length;
  while (i < n) {
    const c = src[i], d = src[i + 1];
    if (c === '/' && d === '/') { while (i < n && src[i] !== '\n') { out += ' '; i++; } continue; }
    if (c === '/' && d === '*') { while (i < n && !(src[i] === '*' && src[i + 1] === '/')) { out += src[i] === '\n' ? '\n' : ' '; i++; } out += '  '; i += 2; continue; }
    if (c === '"' || c === "'" || c === '`') {
      // copy string literal verbatim (we want its contents), honoring escapes
      let s = c; i++;
      while (i < n && src[i] !== c) { if (src[i] === '\\') { s += src[i] + (src[i + 1] ?? ''); i += 2; continue; } s += src[i]; i++; }
      s += c; i++; out += s; continue;
    }
    out += c; i++;
  }
  return out;
}
const files = fs.readdirSync(path.join(REPO, 'src/systems')).filter(f => f.endsWith('.js')).map(f => path.join(REPO, 'src/systems', f)).sort();
const rows = [];
for (const f of files) {
  const raw = fs.readFileSync(f, 'utf8');
  const code = blankComments(raw);
  const lines = code.split('\n');
  const rawLines = raw.split('\n');
  let count = 0; const samples = [];
  const litRe = /'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"|`((?:[^`\\]|\\.)*)`/g;
  lines.forEach((ln, idx) => {
    for (const m of ln.matchAll(litRe)) {
      const s = m[1] ?? m[2] ?? m[3] ?? '';
      if (s.length < 4) continue;
      const words = s.toLowerCase().split(/[^a-zçğıöşü]+/).filter(Boolean);
      const trWords = words.filter(w => TR_WORDS.has(w)).length;
      if (TR_LETTERS.test(s) || trWords >= 2) {
        count++;
        if (samples.length < 3) samples.push(`${idx + 1}: ${rawLines[idx].trim().slice(0, 140)}`);
        break; // one hit per line is enough for the sample list; count per line below
      }
    }
  });
  rows.push({ rel: path.relative(REPO, f), count, samples });
}
rows.sort((a, b) => b.count - a.count);
const out = rows.filter(r => r.count).map(r => `${r.count}\t${r.rel}`);
fs.writeFileSync(path.join(OUT, 'ui-strings.tsv'), out.join('\n') + '\n');
console.log('lines with Turkish UI-looking literals per file (one count per line), top 10 with samples:');
for (const r of rows.slice(0, 10)) { console.log(`${r.count}  ${r.rel}`); for (const s of r.samples) console.log('     ' + s); }
console.log(`\nfiles with any hit: ${rows.filter(r => r.count).length}/${rows.length}; total hit lines: ${rows.reduce((a, r) => a + r.count, 0)}`);
