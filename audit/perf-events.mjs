// Olay adı uyuşmazlığı: statik tarama (emit edilip dinlenmeyen / dinlenip hiç emit edilmeyen). node audit/perf-events.mjs
import fs from 'fs'; import path from 'path';
const files = []; (function walk(d) { for (const f of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, f.name); if (f.isDirectory()) walk(p); else if (p.endsWith('.js')) files.push(p); } })('src');
const emitted = new Map(), listened = new Map(), dynamic = [];
const add = (m, k, f) => { (m.get(k) ?? m.set(k, new Set()).get(k)).add(f); };
for (const f of files) {
  const t = fs.readFileSync(f, 'utf8');
  for (const m of t.matchAll(/\.emit\(\s*(['"`])([^'"`$]+)\1/g)) add(emitted, m[2], f);
  for (const m of t.matchAll(/\.emit\(\s*`([^`]*\$\{[^`]*)`/g)) dynamic.push(`${f}: ${m[1]}`);
  for (const m of t.matchAll(/\.(?:on|once)\(\s*(['"`])([a-zA-Z]+:[^'"`$]+)\1/g)) add(listened, m[2], f);
  for (const m of t.matchAll(/\bon\(\s*['"]([a-zA-Z]+:[^'"]+)['"]/g)) add(listened, m[1], f);
}
const never = [...listened.keys()].filter((k) => !emitted.has(k));
const unheard = [...emitted.keys()].filter((k) => !listened.has(k));
const out = { emittedNames: emitted.size, listenedNames: listened.size, listenedButNeverEmitted: never.map((k) => [k, [...listened.get(k)]]), emittedButNeverListened: unheard.length, dynamicEmits: dynamic.slice(0, 10) };
console.log(JSON.stringify(out, null, 1)); fs.mkdirSync('audit/out/perf', { recursive: true }); fs.writeFileSync('audit/out/perf/events.json', JSON.stringify({ ...out, unheardList: unheard }, null, 1));
