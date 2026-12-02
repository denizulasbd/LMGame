// H1 magic-number scan: numeric literals other than 0, 1, 2, -1, 0.5, 100 in src/systems/*.js and src/ai/*.js.
// Comments and string/template contents are blanked first. Also counts lines that are named constant declarations
// (const X = <number>;) separately, since those are less of a problem. Usage: node audit/inv-magic.mjs
import fs from 'fs';
import path from 'path';
const here = path.dirname(new URL(import.meta.url).pathname);
const REPO = path.resolve(here, '..');
const OUT = path.join(here, 'out', 'inv'); fs.mkdirSync(OUT, { recursive: true });
const SKIP = new Set(['0', '1', '2', '-1', '0.5', '100']);
function blank(src) {
  let out = '', i = 0; const n = src.length;
  while (i < n) {
    const c = src[i], d = src[i + 1];
    if (c === '/' && d === '/') { while (i < n && src[i] !== '\n') { out += ' '; i++; } continue; }
    if (c === '/' && d === '*') { while (i < n && !(src[i] === '*' && src[i + 1] === '/')) { out += src[i] === '\n' ? '\n' : ' '; i++; } out += '  '; i += 2; continue; }
    if (c === '"' || c === "'" || c === '`') {
      const q = c; out += q; i++;
      while (i < n && src[i] !== q) { if (src[i] === '\\') { out += '  '; i += 2; continue; } out += src[i] === '\n' ? '\n' : ' '; i++; }
      out += q; i++; continue;
    }
    out += c; i++;
  }
  return out;
}
const files = [];
for (const dir of ['src/systems', 'src/ai']) {
  for (const f of fs.readdirSync(path.join(REPO, dir))) if (f.endsWith('.js')) files.push(path.join(REPO, dir, f));
}
const rows = [];
const numRe = /(?<![\w$.])(\d[\d_]*(?:\.\d+)?)(?![\w$])/g;
for (const f of files.sort()) {
  const raw = fs.readFileSync(f, 'utf8');
  const rawLines = raw.split('\n');
  const code = blank(raw).split('\n');
  let total = 0, constDecl = 0; const samples = [];
  code.forEach((ln, idx) => {
    const isConst = /^\s*(export\s+)?const\s+[A-Z_][A-Z0-9_]*\s*=\s*-?[\d.]+\s*;?\s*(\/\/.*)?$/.test(ln);
    const found = [...ln.matchAll(numRe)].map(m => m[1].replace(/_/g, '')).filter(v => !SKIP.has(v));
    if (!found.length) return;
    if (isConst) { constDecl += found.length; return; }
    total += found.length;
    if (samples.length < 3) samples.push(`${idx + 1}: ${rawLines[idx].trim().slice(0, 150)}`);
  });
  rows.push({ rel: path.relative(REPO, f), total, constDecl, samples });
}
rows.sort((a, b) => b.total - a.total);
const lines = [];
lines.push('file\tliterals(excl. named const decl)\tnamed-const-decl literals');
for (const r of rows) lines.push(`${r.rel}\t${r.total}\t${r.constDecl}`);
fs.writeFileSync(path.join(OUT, 'magic.tsv'), lines.join('\n') + '\n');
console.log(lines.join('\n'));
console.log('\n== top 15 with samples ==');
for (const r of rows.slice(0, 15)) { console.log(`${r.rel} (${r.total})`); for (const s of r.samples) console.log('   ' + s); }
console.log(`\nTOTAL literals=${rows.reduce((a, r) => a + r.total, 0)} files=${rows.length}`);
