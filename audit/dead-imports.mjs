// H2-deadcode: imported identifiers never referenced elsewhere in the same file. Usage: node audit/dead-imports.mjs
import { readFileSync, writeFileSync, mkdirSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
const ROOT = new URL('../', import.meta.url).pathname.replace(/\/$/, '');
const OUT = join(ROOT, 'audit/out/dead'); mkdirSync(OUT, { recursive: true });
const walk = (d, acc = []) => { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) walk(p, acc); else if (f.endsWith('.js')) acc.push(p); } return acc; };
const stripCode = (t) => t.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/(^|[^:'"`\\])\/\/[^\n]*/g, '$1');
const hits = []; let total = 0;
for (const f of walk(join(ROOT, 'src'))) {
  const raw = readFileSync(f, 'utf8');
  const code = stripCode(raw);
  for (const m of code.matchAll(/^import\s+([\s\S]*?)\s+from\s+['"][^'"]+['"]\s*;?/gm)) {
    const clause = m[1];
    const ids = [];
    const brace = clause.match(/\{([\s\S]*?)\}/);
    if (brace) for (const part of brace[1].split(',')) { const p = part.trim(); if (!p) continue; ids.push(p.split(/\s+as\s+/).pop().trim()); }
    const head = clause.replace(/\{[\s\S]*?\}/, '').replace(/\*\s*as\s+([\w$]+)/, (_, n) => { ids.push(n); return ''; }).replace(/,/g, ' ').trim();
    if (head) ids.push(head.split(/\s+/)[0]);
    // body = code without import statements
    const body = code.replace(/^import\s+[\s\S]*?\s+from\s+['"][^'"]+['"]\s*;?/gm, '');
    for (const id of ids) {
      total++;
      const re = new RegExp(`(?<![\\w$])${id.replace(/\$/g, '\\$')}(?![\\w$])`, 'g');
      const n = (body.match(re) ?? []).length;
      if (n === 0) hits.push(`${relative(ROOT, f)}: ${id}`);
    }
  }
}
const md = `# Unused imports (H2)\n\nImported identifiers checked: ${total}. Never referenced in the file body: ${hits.length}.\n\n` + hits.map((h) => '- ' + h).join('\n') + '\n';
writeFileSync(join(OUT, 'imports.md'), md);
console.log(md);
