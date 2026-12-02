// H1 stub scan: finds function/method bodies in src/**/*.js that are empty, return-only literal, or console-only.
// Regex + brace matching (strings/comments stripped roughly). Usage: node audit/inv-stubs.mjs
import fs from 'fs';
import path from 'path';
const here = path.dirname(new URL(import.meta.url).pathname);
const ROOT = path.resolve(here, '..', 'src');
const OUT = path.resolve(here, 'out', 'inv');
fs.mkdirSync(OUT, { recursive: true });
function walk(d, acc = []) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) walk(p, acc); else if (e.name.endsWith('.js')) acc.push(p);
  }
  return acc;
}
// blank out comments and string/template contents (keep length so offsets map to lines)
function blank(src) {
  let out = '', i = 0; const n = src.length;
  while (i < n) {
    const c = src[i], d = src[i + 1];
    if (c === '/' && d === '/') { while (i < n && src[i] !== '\n') { out += ' '; i++; } continue; }
    if (c === '/' && d === '*') { while (i < n && !(src[i] === '*' && src[i + 1] === '/')) { out += src[i] === '\n' ? '\n' : ' '; i++; } out += '  '; i += 2; continue; }
    if (c === '"' || c === "'" || c === '`') {
      const q = c; out += q; i++;
      while (i < n && src[i] !== q) { if (src[i] === '\\') { out += '  '; i += 2; continue; } out += src[i] === '\n' ? '\n' : (q === '`' && src[i] === '$' ? '$' : ' '); i++; }
      out += q; i++; continue;
    }
    out += c; i++;
  }
  return out;
}
const hits = [];
const counts = { empty: 0, retLiteral: 0, consoleOnly: 0, total: 0 };
const headRe = /(?:function\s*\*?\s*([A-Za-z_$][\w$]*)\s*\([^)]*\)\s*\{)|(?:^\s*(?:static\s+|async\s+|get\s+|set\s+)*([A-Za-z_$][\w$]*)\s*\([^)]*\)\s*\{)|(?:([A-Za-z_$][\w$]*)\s*[:=]\s*(?:async\s*)?(?:\([^)]*\)|[A-Za-z_$][\w$]*)\s*=>\s*\{)/gm;
const KW = new Set(['if', 'for', 'while', 'switch', 'catch', 'with', 'function']);
for (const f of walk(ROOT).sort()) {
  const raw = fs.readFileSync(f, 'utf8');
  const src = blank(raw);
  let m; headRe.lastIndex = 0;
  while ((m = headRe.exec(src))) {
    const name = m[1] || m[2] || m[3];
    if (!name || KW.has(name)) continue;
    const open = m.index + m[0].length - 1; // position of '{'
    let depth = 0, j = open;
    for (; j < src.length; j++) { if (src[j] === '{') depth++; else if (src[j] === '}') { depth--; if (depth === 0) break; } }
    const body = raw.slice(open + 1, j).trim();
    const bodyCode = src.slice(open + 1, j).replace(/\s+/g, ' ').trim();
    const namePos = m.index + m[0].indexOf(name); const line = raw.slice(0, namePos).split('\n').length;
    counts.total++;
    let kind = null;
    if (bodyCode === '') kind = 'empty';
    else if (/^return\s+(true|false|null|0|\[\]|\{\}|undefined)\s*;?$/.test(bodyCode)) kind = 'retLiteral';
    else if (/^(console\.(log|warn|info|debug)\([^;]*\)\s*;?\s*)+$/.test(bodyCode)) kind = 'consoleOnly';
    if (kind) {
      counts[kind === 'empty' ? 'empty' : kind === 'retLiteral' ? 'retLiteral' : 'consoleOnly']++;
      hits.push({ kind, file: path.relative(path.dirname(ROOT), f), line, name, body: body.replace(/\s+/g, ' ').slice(0, 120) });
    }
  }
}
const lines = hits.map(h => `${h.file}:${h.line}\t${h.kind}\t${h.name}\t${h.body}`);
fs.writeFileSync(path.join(OUT, 'stubs.tsv'), lines.join('\n') + '\n');
console.log(`scanned bodies: ${counts.total}`, counts);
console.log(lines.join('\n'));
