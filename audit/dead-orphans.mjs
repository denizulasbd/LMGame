// H2-deadcode: TownScene wiring (constructed vs updated vs listening) and systems never imported. Usage: node audit/dead-orphans.mjs
import { readFileSync, writeFileSync, mkdirSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, relative, dirname, resolve } from 'node:path';
const ROOT = new URL('../', import.meta.url).pathname.replace(/\/$/, '');
const OUT = join(ROOT, 'audit/out/dead'); mkdirSync(OUT, { recursive: true });
const walk = (d, acc = []) => { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) walk(p, acc); else if (f.endsWith('.js')) acc.push(p); } return acc; };
const TS = join(ROOT, 'src/scenes/TownScene.js');
const lines = readFileSync(TS, 'utf8').split('\n');
const tsImports = new Map();
for (const m of readFileSync(TS, 'utf8').matchAll(/import\s*\{([^}]*)\}\s*from\s*'([^']+)'/g)) for (const n of m[1].split(',').map((s) => s.trim().split(/\s+as\s+/).pop()).filter(Boolean)) tsImports.set(n, resolve(dirname(TS), m[2]));
const constructed = []; // {line, field, cls}
const ctorStart = lines.findIndex((l) => /constructor\(|^\s*(async\s+)?enter\(|^\s*setup\(|^\s*build\(/.test(l));
lines.forEach((l, i) => { const m = l.match(/^\s*this\.(\w+)\s*=\s*new\s+(\w+)\(/); if (m) constructed.push({ line: i + 1, field: m[1], cls: m[2] }); const m2 = l.match(/^\s*(?:this\.systems\s*=\s*\[|)\s*new\s+(\w+)\(/); if (m2 && !m) constructed.push({ line: i + 1, field: '(inline)', cls: m2[1] }); });
const sysStart = lines.findIndex((l) => /this\.systems\s*=\s*\[/.test(l));
const sysEnd = lines.findIndex((l, i) => i > sysStart && /^\s*\];/.test(l));
const updated = new Set();
for (let i = sysStart + 1; i < sysEnd; i++) { for (const m of lines[i].matchAll(/this\.(\w+)/g)) updated.add(m[1]); for (const m of lines[i].matchAll(/new\s+(\w+)\(/g)) updated.add('new:' + m[1]); }
// which fields are in the disposables list or referenced later (for info)
const rows = [];
for (const c of constructed) {
  const inUpdate = c.field !== '(inline)' && updated.has(c.field) || updated.has('new:' + c.cls);
  const file = tsImports.get(c.cls);
  let listens = null, evs = 0;
  if (file && existsSync(file)) {
    const t = readFileSync(file, 'utf8');
    evs = (t.match(/\.(on|once)\(|\bon\(\s*['"`]/g) ?? []).length;
    listens = relative(ROOT, file);
  }
  rows.push({ line: c.line, field: c.field, cls: c.cls, inUpdate, file: listens, listenCalls: evs });
}
const sysFiles = walk(join(ROOT, 'src/systems'));
const importedBy = new Map(sysFiles.map((f) => [f, 0]));
const allSrc = walk(join(ROOT, 'src')).concat(walk(join(ROOT, 'tools')));
const textByFile = new Map(allSrc.map((f) => [f, readFileSync(f, 'utf8')]));
const orphanFiles = [];
for (const f of sysFiles) {
  const base = f.split('/').pop();
  let n = 0;
  for (const [g, t] of textByFile) { if (g === f) continue; if (new RegExp(`from\\s*['"][^'"]*/${base.replace('.', '\\.')}['"]`).test(t)) n++; }
  if (n === 0) orphanFiles.push(relative(ROOT, f));
}
const out = [];
out.push(`# TownScene wiring and orphan systems (H2)\n`);
out.push(`Constructed in TownScene (this.X = new Y): ${rows.length}. Listed in this.systems update array (lines ${sysStart + 1}-${sysEnd}): ${rows.filter((r) => r.inUpdate).length}.\n`);
out.push('| line | field | class | in update list | file | .on() calls in file |');
out.push('|---|---|---|---|---|---|');
for (const r of rows) out.push(`| ${r.line} | ${r.field} | ${r.cls} | ${r.inUpdate ? 'yes' : 'NO'} | ${r.file ?? '?'} | ${r.listenCalls} |`);
out.push(`\n## src/systems files not imported by any other file (${orphanFiles.length})`);
out.push(...orphanFiles.map((f) => '- ' + f));
writeFileSync(join(OUT, 'orphans.md'), out.join('\n') + '\n');
console.log(out.join('\n'));
