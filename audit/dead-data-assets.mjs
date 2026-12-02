// H2-deadcode: exported data constants never referenced by name anywhere in src/ or tools/ (excluding the definition), and asset files whose name is never referenced in src/ or styles/ or index.html. Usage: node audit/dead-data-assets.mjs
import { readFileSync, writeFileSync, mkdirSync, readdirSync, statSync } from 'node:fs';
import { join, relative, basename, extname } from 'node:path';
const ROOT = new URL('../', import.meta.url).pathname.replace(/\/$/, '');
const OUT = join(ROOT, 'audit/out/dead'); mkdirSync(OUT, { recursive: true });
const walk = (d, acc = [], re = /\.(m?js|html|css)$/) => { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) walk(p, acc, re); else if (re.test(p)) acc.push(p); } return acc; };
const codeFiles = [...walk(join(ROOT, 'src')), ...walk(join(ROOT, 'tools')), join(ROOT, 'index.html')];
const texts = new Map(codeFiles.map((f) => [f, readFileSync(f, 'utf8')]));
const dataFiles = walk(join(ROOT, 'src/data'));
const unusedData = [];
let totalData = 0;
for (const f of dataFiles) {
  const t = texts.get(f) ?? readFileSync(f, 'utf8');
  const names = new Set();
  for (const m of t.matchAll(/^export\s+(?:const|let|function|class)\s+([A-Za-z_$][\w$]*)/gm)) names.add(m[1]);
  for (const m of t.matchAll(/^export\s*\{([^}]*)\}/gm)) for (const p of m[1].split(',')) { const n = p.trim().split(/\s+as\s+/).pop(); if (n) names.add(n); }
  for (const n of names) {
    totalData++;
    const re = new RegExp(`(?<![\\w$])${n.replace(/\$/g, '\\$')}(?![\\w$])`);
    let refs = 0, inSelf = 0;
    for (const [g, tx] of texts) {
      const hits = tx.split('\n').filter((l) => re.test(l)).length;
      if (g === f) inSelf = hits; else refs += hits;
    }
    if (refs === 0) unusedData.push(`${relative(ROOT, f)}#${n} (self-refs ${inSelf - 1})`);
  }
}
// dynamic key lookups: data objects read as object[key] keep their keys alive; report them separately so they are not misread
// assets
const assetFiles = walk(join(ROOT, 'assets'), [], /./);
const refText = [...walk(join(ROOT, 'src')), ...walk(join(ROOT, 'styles'), [], /\.(css|js|m?js|html)$/), join(ROOT, 'index.html'), ...walk(join(ROOT, 'tools'))].map((f) => readFileSync(f, 'utf8')).join('\n');
const unusedAssets = [];
for (const a of assetFiles) {
  const base = basename(a);
  const stem = base.slice(0, base.length - extname(base).length);
  if (!refText.includes(base) && !(stem.length >= 4 && refText.includes(stem))) unusedAssets.push(relative(ROOT, a));
}
const md = `# Unused data exports and assets (H2)\n\nData exported names checked: ${totalData}. Never referenced outside their definition (src + tools + index.html): ${unusedData.length}.\nAssets under assets/: ${assetFiles.length}. Filename/stem never referenced in src, styles, index.html, tools: ${unusedAssets.length}.\n\n## Data exports never referenced\n` + unusedData.map((d) => '- ' + d).join('\n') + '\n\n## Assets never referenced\n' + unusedAssets.map((a) => '- ' + a).join('\n') + '\n';
writeFileSync(join(OUT, 'data-assets.md'), md);
console.log(md);
