// H2-deadcode: for every event name the scan saw as emitted-only, count any non-emit mention in src/ (array listeners, string tables, tests in tools/).
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
const ROOT = new URL('../', import.meta.url).pathname.replace(/\/$/, '');
const walk = (d, acc = []) => { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) walk(p, acc); else if (/\.(js|mjs)$/.test(p)) acc.push(p); } return acc; };
const src = walk(join(ROOT, 'src')).map((f) => [f.slice(ROOT.length + 1), readFileSync(f, 'utf8')]);
const tools = walk(join(ROOT, 'tools')).map((f) => [f.slice(ROOT.length + 1), readFileSync(f, 'utf8')]);
const md = readFileSync(join(ROOT, 'audit/out/dead/events.md'), 'utf8');
const section = md.split('## (a)')[1].split('## (b)')[0];
const names = [...section.matchAll(/^- ([\w:]+):/gm)].map((m) => m[1]);
const out = [];
for (const n of names) {
  const lit = n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(`['"\`]${lit}['"\`]`, 'g');
  const nonEmit = [];
  for (const [f, t] of src) t.split('\n').forEach((l, i) => { if (re.test(l)) { re.lastIndex = 0; if (!/\bemit\w*\s*\(/.test(l) || /\b(on|once)\s*\(/.test(l)) nonEmit.push(`${f}:${i + 1}`); } re.lastIndex = 0; });
  const inTools = tools.filter(([, t]) => t.includes(`'${n}'`) || t.includes(`"${n}"`)).map(([f]) => f);
  out.push(`${n}\tnonEmitSrc=${nonEmit.length ? nonEmit.join(' ') : '-'}\ttools=${inTools.length}`);
}
console.log(out.join('\n'));
