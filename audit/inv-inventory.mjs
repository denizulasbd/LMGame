// H1 inventory: per-file line count, export count, import count under src/.
// Usage: node audit/inv-inventory.mjs  (writes table to stdout; also audit/out/inv/inventory.tsv)
import fs from 'fs';
import path from 'path';
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..', 'src');
const OUT = path.resolve(path.dirname(new URL(import.meta.url).pathname), 'out', 'inv');
fs.mkdirSync(OUT, { recursive: true });
function walk(d, acc = []) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) walk(p, acc); else if (e.name.endsWith('.js')) acc.push(p);
  }
  return acc;
}
const files = walk(ROOT).sort();
const rows = [];
for (const f of files) {
  const src = fs.readFileSync(f, 'utf8');
  const lines = src.split('\n').length;
  const exp = (src.match(/^\s*export\s+(default\s+)?(async\s+)?(function\*?|class|const|let|var)\b/gm) || []).length
    + (src.match(/^\s*export\s*\{[^}]*\}/gm) || []).reduce((n, m) => n + m.split(',').filter(s => s.trim()).length, 0);
  const imp = (src.match(/^\s*import\s[^;]*?from\s+['"][^'"]+['"]|^\s*import\s+['"][^'"]+['"]/gm) || []).length;
  rows.push({ rel: path.relative(path.dirname(ROOT), f), lines, exp, imp });
}
const tsv = ['path\tlines\texports\timports', ...rows.map(r => `${r.rel}\t${r.lines}\t${r.exp}\t${r.imp}`)].join('\n');
fs.writeFileSync(path.join(OUT, 'inventory.tsv'), tsv + '\n');
const byDir = {};
for (const r of rows) {
  const d = path.dirname(r.rel).replace(/^src\/?/, '') || '.';
  const top = d.split('/').slice(0, 2).join('/');
  (byDir[top] ||= { files: 0, lines: 0, exp: 0, imp: 0 });
  byDir[top].files++; byDir[top].lines += r.lines; byDir[top].exp += r.exp; byDir[top].imp += r.imp;
}
console.log('== per folder (src/<dir>[/<sub>]) ==');
console.log('folder\tfiles\tlines\texports\timports');
for (const [k, v] of Object.entries(byDir).sort()) console.log(`${k}\t${v.files}\t${v.lines}\t${v.exp}\t${v.imp}`);
const tot = rows.reduce((a, r) => ({ l: a.l + r.lines, e: a.e + r.exp, i: a.i + r.imp }), { l: 0, e: 0, i: 0 });
console.log(`TOTAL files=${rows.length} lines=${tot.l} exports=${tot.e} imports=${tot.i}`);
console.log('\n== per file ==');
console.log(tsv);
