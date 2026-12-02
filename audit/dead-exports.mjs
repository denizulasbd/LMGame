// H2-deadcode: exports never imported. Usage: node audit/dead-exports.mjs
// Parses named exports (export function|const|let|class|async function NAME, export { a, b as c }), resolves
// relative import specifiers to files, and counts importers in src/ and tools/ separately. Namespace imports
// (import * as X) mark every export of the target as "ns-used" (conservative: not reported as dead).
import { readFileSync, writeFileSync, mkdirSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, relative, dirname, resolve } from 'node:path';
const ROOT = new URL('../', import.meta.url).pathname.replace(/\/$/, '');
const OUT = join(ROOT, 'audit/out/dead'); mkdirSync(OUT, { recursive: true });
const walk = (d, acc = []) => { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) walk(p, acc); else if (/\.(m?js)$/.test(p)) acc.push(p); } return acc; };
const srcFiles = walk(join(ROOT, 'src'));
const toolFiles = walk(join(ROOT, 'tools')).concat(walk(join(ROOT, 'tools')).length ? [] : []);
// html tools (inline <script type=module>) are scanned too
const toolHtml = readdirSync(join(ROOT, 'tools')).filter((f) => f.endsWith('.html')).map((f) => join(ROOT, 'tools', f));
const toolDirs = []; const walkHtml = (d) => { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) walkHtml(p); else if (f.endsWith('.html')) toolDirs.push(p); } }; walkHtml(join(ROOT, 'tools'));
const allHtml = [...new Set([...toolHtml, ...toolDirs])];
const exportsOf = new Map(); // file -> Set(names)
const importers = new Map(); // "file#name" -> {src: [], tools: []}
const nsUsed = new Set();
const strip = (t) => t.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' ')).replace(/(^|[^:'"`\\])\/\/.*$/gm, '$1');
for (const f of [...srcFiles]) {
  const t = strip(readFileSync(f, 'utf8'));
  const set = new Set();
  for (const m of t.matchAll(/^export\s+(?:default\s+)?(?:async\s+)?(?:function\*?|const|let|var|class)\s+([A-Za-z_$][\w$]*)/gm)) set.add(m[1]);
  for (const m of t.matchAll(/^export\s*\{([^}]*)\}(?!\s*from)/gm)) for (const part of m[1].split(',')) { const p = part.trim(); if (!p) continue; const nm = p.split(/\s+as\s+/).pop().trim(); if (nm !== 'default') set.add(nm); }
  if (/^export default\s/m.test(t)) set.add('default');
  exportsOf.set(f, set);
}
const resolveSpec = (from, spec) => { if (spec.startsWith('/')) spec = '.' + spec; if (spec.startsWith('/')) return null; if (!spec.startsWith('.')) return null; let p = resolve(dirname(from), spec); if (!/\.m?js$/.test(p) && existsSync(p + '.js')) p += '.js'; return p; };
const scanImports = (files, tag) => {
  for (const f of files) {
    const t = strip(readFileSync(f, 'utf8'));
    for (const m of t.matchAll(/import\s+(?:([\w$]+)\s*,?\s*)?(?:\*\s+as\s+([\w$]+)\s*,?\s*)?(?:\{([^}]*)\})?\s*from\s*['"]([^'"]+)['"]/g)) {
      const target = resolveSpec(f, m[4]); if (!target) continue;
      if (m[2]) nsUsed.add(target);
      const names = [];
      if (m[1]) names.push('default');
      if (m[3]) for (const part of m[3].split(',')) { const p = part.trim(); if (!p) continue; names.push(p.split(/\s+as\s+/)[0].trim()); }
      for (const nm of names) recordUse(target, nm, f, tag);
    }
    // re-exports: export { x } from './y.js' and export * from
    
    // export * handled by resolveChain (no blanket namespace marking)
  }
};
// re-export map: file -> { names: Map(name -> targetFile), stars: [targetFile] }
const reexp = new Map();
for (const f of srcFiles) {
  const t = strip(readFileSync(f, 'utf8')); const e = { names: new Map(), stars: [] };
  for (const m of t.matchAll(/export\s*\{([^}]*)\}\s*from\s*['"]([^'"]+)['"]/g)) { const tg = resolveSpec(f, m[2]); if (!tg) continue; for (const part of m[1].split(',')) { const p = part.trim(); if (!p) continue; const parts = p.split(/\s+as\s+/); e.names.set(parts[parts.length - 1].trim(), { target: tg, orig: parts[0].trim() }); } }
  for (const m of t.matchAll(/export\s*\*\s*from\s*['"]([^'"]+)['"]/g)) { const tg = resolveSpec(f, m[1]); if (tg) e.stars.push(tg); }
  reexp.set(f, e);
}
// resolve (file, name) through barrels to the defining file; returns list of [file,name] keys touched
const resolveChain = (file, nm, seen = new Set()) => {
  const keys = [`${file}#${nm}`];
  if (seen.has(file + '#' + nm)) return keys; seen.add(file + '#' + nm);
  const e = reexp.get(file); if (!e) return keys;
  if (e.names.has(nm)) { const r = e.names.get(nm); return keys.concat(resolveChain(r.target, r.orig, seen)); }
  for (const st of e.stars) if (exportsOf.get(st)?.has(nm) || reexp.get(st)) { const sub = resolveChain(st, nm, seen); if (sub.length > 1 || exportsOf.get(st)?.has(nm)) return keys.concat(sub); }
  return keys;
};
const recordUse = (target, nm, f, tag) => { for (const k of resolveChain(target, nm)) { if (!importers.has(k)) importers.set(k, { src: new Set(), tools: new Set() }); importers.get(k)[tag].add(relative(ROOT, f)); } };
scanImports(srcFiles, 'src'); scanImports(toolFiles, 'tools');
// html and dynamic imports from tools (absolute /src/... paths resolve from repo root)
for (const h of allHtml) { const t = readFileSync(h, 'utf8'); for (const m of t.matchAll(/import\s*\{([^}]*)\}\s*from\s*['"]([^'"]+)['"]/g)) { const tg = resolveSpec(h, m[2].startsWith('/') ? m[2] : m[2]); if (!tg) continue; for (const part of m[1].split(',')) { const p = part.trim(); if (p) recordUse(tg, p.split(/\s+as\s+/)[0].trim(), h, 'tools'); } } }
for (const f of [...toolFiles, ...allHtml]) { const t = readFileSync(f, 'utf8'); for (const m of t.matchAll(/import\(\s*[`'"]([^'"`]+)[`'"]\s*\)/g)) { const sp = m[1]; if (sp.startsWith('/src/')) { const tg = join(ROOT, sp); if (existsSync(tg)) nsUsed.add(tg); else if (sp.includes('${')) for (const g of srcFiles) if (g.includes('/data/')) nsUsed.add(g); } } }
const rows = []; const dead = []; const toolOnly = []; const nsOnly = []; const internalOnly = [];
for (const [f, set] of exportsOf) for (const nm of set) {
  const imp = importers.get(`${f}#${nm}`) ?? { src: new Set(), tools: new Set() };
  const rel = relative(ROOT, f);
  const rec = { file: rel, name: nm, src: [...imp.src].join(', '), tools: [...imp.tools].length };
  rows.push(rec);
  if (imp.src.size === 0 && imp.tools.size === 0) {
    const body = strip(readFileSync(f, 'utf8'));
    const internal = (body.match(new RegExp(`(?<![\\w$.])${nm.replace(/\$/g, '\\$')}(?![\\w$])`, 'g')) ?? []).length - 1;
    if (nsUsed.has(f)) nsOnly.push(`${rel}#${nm}`);
    else if (internal > 0) internalOnly.push(`${rel}#${nm} (used ${internal}x inside own file)`);
    else dead.push(`${rel}#${nm}`);
  }
  else if (imp.src.size === 0 && imp.tools.size > 0) toolOnly.push(`${rel}#${nm} (tools: ${[...imp.tools].join(', ')})`);
}
// usage in-file (exported but used only inside own file) counts as "not imported" but still used
const lines = [];
lines.push(`# Unused exports (H2)\n\nExports scanned: ${rows.length} in ${srcFiles.length} src files. Never imported anywhere (src or tools): ${dead.length}. Imported only by tools/: ${toolOnly.length}. Used only inside own file: ${internalOnly.length}. Covered only by namespace import: ${nsOnly.length}.\n`);
lines.push('## Never imported (src and tools)'); lines.push(...dead.map((d) => '- ' + d));
lines.push('\n## Imported only by tools/ (not by src/)'); lines.push(...toolOnly.map((d) => '- ' + d));
lines.push(`\n## Exported but used only inside own file (${internalOnly.length}): demote export, not dead`); lines.push(...internalOnly.map((d) => '- ' + d));
lines.push('\n## Namespace-imported (cannot decide per name)'); lines.push(...nsOnly.map((d) => '- ' + d));
writeFileSync(join(OUT, 'exports.md'), lines.join('\n') + '\n');
console.log(lines.join('\n'));
