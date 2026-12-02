// H2-deadcode: event cross-reference. Usage: node audit/dead-events.mjs
// Heuristic, line-based. Catches: emit('x'), ev.emit('x'), emit(cond ? 'a' : 'b'), passed-in emit callbacks (emit(name) with
// literal at call site), on('x') / .on('x') / once('x'), listener arrays on the same line as on(, and data-driven names (finishEvent).
import { readFileSync, writeFileSync, mkdirSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
const ROOT = new URL('../', import.meta.url).pathname.replace(/\/$/, '');
const OUT = join(ROOT, 'audit/out/dead'); mkdirSync(OUT, { recursive: true });
function walk(d, acc = []) { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) walk(p, acc); else if (p.endsWith('.js')) acc.push(p); } return acc; }
const files = walk(join(ROOT, 'src'));
const EV = /['"`]([a-zA-Z][a-zA-Z0-9]*:[a-zA-Z][a-zA-Z0-9:]*)['"`]/g; // event-shaped literal: "ns:name"
const emits = new Map(), ons = new Map(), dynamic = [], dataEvents = new Map();
const add = (m, k, loc) => { if (!m.has(k)) m.set(k, []); m.get(k).push(loc); };
for (const f of files) {
  const rel = relative(ROOT, f);
  const lines = readFileSync(f, 'utf8').split('\n');
  lines.forEach((line, i) => {
    if (/^\s*(\/\/|\*)/.test(line)) return; // comments are not code
    const loc = `${rel}:${i + 1}`;
    const isEmit = /\bemit\w*\s*\(/.test(line);
    const isOn = /\b(on|once)\s*\(/.test(line);
    if (isEmit) {
      // literal first-argument emit(...) and ternaries inside the same call
      for (const m of line.matchAll(/\bemit\w*\s*\(\s*(['"`])([^'"`]*)\1/g)) add(emits, m[2], loc);
      for (const m of line.matchAll(/\bemit\w*\s*\(\s*[^'"`,)]*\?\s*(['"`])([^'"`]*)\1\s*:\s*(['"`])([^'"`]*)\3/g)) { add(emits, m[2], loc); add(emits, m[4], loc); }
      for (const m of line.matchAll(/\bemit\w*\s*\(\s*([^'"`\s,)][^,)]*)/g)) if (!/\?/.test(m[1])) dynamic.push(`emit(${m[1].trim().slice(0, 50)}) @ ${loc}`);
    }
    if (isOn) {
      for (const m of line.matchAll(/\b(on|once)\s*\(\s*(['"`])([^'"`]*)\2/g)) add(ons, m[3], loc);
      // listener arrays on the same line: ['a:b', 'c:d'].map((n) => ... on(n ...))
      if (/\bon\(\s*[a-z]\b/.test(line) || /\.map\(/.test(line)) for (const m of line.matchAll(EV)) if (!/(emit)/.test(line)) add(ons, m[1], loc + ' (list)');
      if (/\bon\(\s*[a-z]\w*\s*[,)]/.test(line) && !/\b(on|once)\(\s*['"`]/.test(line)) dynamic.push(`on(<var>) @ ${loc}`);
    }
    // array-of-names inside a listener-style loop (for (const name of [...]) ... on(name)) handled by tracking next lines:
    if (/for \(const \w+ of \[/.test(line) || /\bof\s*\[\s*'\w+:/.test(line)) for (const m of line.matchAll(EV)) add(ons, m[1], loc + ' (list)');
    // data-driven event names (e.g. activities.js finishEvent) count as emitted
    if (rel.startsWith('src/data/')) for (const m of line.matchAll(/(finishEvent|event)\s*:\s*(['"`])([^'"`]+)\2/g)) add(dataEvents, m[3], loc);
  });
}
for (const [k, v] of dataEvents) for (const loc of v) add(emits, k, loc + ' (data, emitted via activity.finishEvent)');
const names = new Set([...emits.keys(), ...ons.keys()]);
const rows = [...names].sort().map((n) => ({ n, e: emits.get(n)?.length ?? 0, l: ons.get(n)?.length ?? 0, files: [...new Set([...(emits.get(n) ?? []), ...(ons.get(n) ?? [])].map((s) => s.split(' ')[0].split(':')[0]))] }));
const emittedOnly = rows.filter((r) => r.e > 0 && r.l === 0);
const listenedOnly = rows.filter((r) => r.l > 0 && r.e === 0);
const lev = (a, b) => { const d = Array.from({ length: a.length + 1 }, (_, i) => [i]); for (let j = 1; j <= b.length; j++) d[0][j] = j; for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); return d[a.length][b.length]; };
const near = []; const list = [...names];
for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) { const a = list[i], b = list[j]; if (a.toLowerCase() === b.toLowerCase() || (Math.abs(a.length - b.length) <= 1 && lev(a, b) <= 1)) near.push([a, b]); }
const fmt = (arr) => (arr ?? []).join(' ; ');
let md = `# Event cross-reference (H2)\n\nFiles scanned: ${files.length}. Distinct event-shaped names: ${names.size}. Emit sites: ${[...emits.values()].flat().length}; listen sites: ${[...ons.values()].flat().length}.\nHeuristic line-based scan; see script header.\n\n| event | #emit | #listen | files |\n|---|---|---|---|\n`;
for (const r of rows) md += `| ${r.n} | ${r.e} | ${r.l} | ${r.files.join(', ')} |\n`;
md += `\n## (a) Emitted, never listened (${emittedOnly.length})\n` + emittedOnly.map((r) => `- ${r.n}: ${fmt(emits.get(r.n))}`).join('\n');
md += `\n\n## (b) DEAD LISTENERS: listened, never emitted (${listenedOnly.length})\n` + listenedOnly.map((r) => `- ${r.n}: ${fmt(ons.get(r.n))}`).join('\n');
md += `\n\n## (c) Near-duplicate names (${near.length})\n` + near.map(([a, b]) => `- "${a}" vs "${b}"`).join('\n');
md += `\n\n## Dynamic / non-literal names (${dynamic.length})\n` + dynamic.map((d) => `- ${d}`).join('\n') + '\n';
writeFileSync(join(OUT, 'events.md'), md);
console.log(`distinct=${names.size} emittedOnly=${emittedOnly.length} listenedOnly=${listenedOnly.length} near=${near.length} dynamic=${dynamic.length}`);
console.log('LISTENED-ONLY:\n  ' + listenedOnly.map((r) => `${r.n} <- ${fmt(ons.get(r.n))}`).join('\n  '));
console.log('NEAR: ' + JSON.stringify(near));
console.log('DYNAMIC:\n  ' + dynamic.join('\n  '));
