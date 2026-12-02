// H2-deadcode: (1) if (false)/if (0)/while(false) literals, (2) statements after return/throw/break/continue in the same block (same indent),
// (3) module-level functions/consts referenced nowhere but their own definition (or only by themselves). Usage: node audit/dead-unreachable.mjs
import { readFileSync, writeFileSync, mkdirSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
const ROOT = new URL('../', import.meta.url).pathname.replace(/\/$/, '');
const OUT = join(ROOT, 'audit/out/dead'); mkdirSync(OUT, { recursive: true });
const walk = (d, acc = []) => { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) walk(p, acc); else if (/\.m?js$/.test(f)) acc.push(p); } return acc; };
const files = walk(join(ROOT, 'src')); const toolFiles = walk(join(ROOT, 'tools'));
const all = new Map([...files, ...toolFiles].map((f) => [f, readFileSync(f, 'utf8')]));
const out1 = [], out2 = [], out3 = [];
for (const f of files) {
  const lines = all.get(f).split('\n');
  lines.forEach((l, i) => {
    if (/^\s*\/\//.test(l)) return;
    if (/\bif\s*\(\s*(false|0)\s*\)/.test(l) || /\bwhile\s*\(\s*false\s*\)/.test(l)) out1.push(`${relative(ROOT, f)}:${i + 1}: ${l.trim().slice(0, 120)}`);
    if (/^\s*(return\b[^;]*|throw\b.*|break|continue)\s*;\s*(\/\/.*)?$/.test(l)) {
      const ind = l.match(/^\s*/)[0].length;
      for (let j = i + 1; j < lines.length; j++) {
        const n = lines[j]; if (!n.trim() || /^\s*\/\//.test(n)) continue;
        const nind = n.match(/^\s*/)[0].length;
        if (nind < ind) break; // block closed
        if (nind === ind && !/^\s*(\}|case\b|default\b|\)|\]|else\b|catch\b|finally\b)/.test(n)) out2.push(`${relative(ROOT, f)}:${j + 1}: after '${l.trim().slice(0, 40)}' at line ${i + 1}: ${n.trim().slice(0, 100)}`);
        break;
      }
    }
  });
}
// (3) top-level function / const arrow referenced nowhere else
const defs = [];
for (const f of files) for (const m of all.get(f).matchAll(/^(?:export\s+)?(?:async\s+)?function\s+([A-Za-z_$][\w$]*)|^(?:export\s+)?const\s+([A-Za-z_$][\w$]*)\s*=\s*(?:async\s*)?(?:\(|function)/gm)) defs.push({ f, name: m[1] ?? m[2] });
for (const d of defs) {
  const re = new RegExp(`(?<![\\w$.])${d.name.replace(/\$/g, '\\$')}(?![\\w$])`, 'g');
  let total = 0, ext = 0;
  for (const [g, t] of all) { const c = (t.match(re) ?? []).length; total += c; if (g !== d.f) ext += c; }
  const own = (all.get(d.f).match(re) ?? []).length;
  if (ext === 0 && own <= 1) out3.push(`${relative(ROOT, d.f)}#${d.name} (refs: ${own} incl. definition, 0 elsewhere)`);
  else if (ext === 0 && own > 1) out3.push(`${relative(ROOT, d.f)}#${d.name} (only self-referenced: ${own - 1} internal refs, 0 external)`);
}
const md = `# Unreachable / self-only code (H2)\n\n## (1) Literal dead branches (${out1.length})\n${out1.map((x) => '- ' + x).join('\n')}\n\n## (2) Statements after return/throw/break/continue in same block (${out2.length})\n${out2.map((x) => '- ' + x).join('\n')}\n\n## (3) Module-level function/const with no reference outside its own file (${out3.length}; note: exported ones may be consumed by tools via dynamic import)\n${out3.map((x) => '- ' + x).join('\n')}\n`;
writeFileSync(join(OUT, 'unreachable.md'), md);
console.log(md);
