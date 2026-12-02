// S4-save: kaydet -> yükle -> kaydet eşitliği ve "canlı alan" farkı (kayıtta olmayan ama zamanla değişen sistem alanları).
// Kullanım: LMGAME_URL=http://localhost:8090 node audit/save-roundtrip.mjs [gün=8] [seed=7]
import fs from 'fs';
import { openGame } from '../tools/sim/lib.mjs';

const DAYS = Number(process.argv[2] ?? 8);
const SEED = Number(process.argv[3] ?? 7);
const OUT = new URL('./out/save/', import.meta.url).pathname;
fs.mkdirSync(OUT, { recursive: true });

// Sayfa içinde: sistemlerin canlı (örnek) alanlarını düz veriye çevirir.
const LIVE = () => {
  const scene = window.game.scenes.current;
  const SKIP = new Set(['game', 'world', 'state', 'events', 'rng', 'random', 'rand', 'unsubscribers', 'scene', 'map', 'renderer', 'ctx', 'canvas']);
  const plain = (v, depth, seen) => {
    if (v === null || v === undefined) return v ?? null;
    const t = typeof v;
    if (t === 'number') return Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : String(v);
    if (t === 'string' || t === 'boolean') return v;
    if (t === 'function' || t === 'symbol') return undefined;
    if (depth <= 0) return '[depth]';
    if (seen.has(v)) return '[cycle]';
    if (v instanceof Map) { seen.add(v); const o = {}; for (const [k, x] of v) o['M:' + String(k)] = plain(x, depth - 1, seen); seen.delete(v); return o; }
    if (v instanceof Set) { seen.add(v); const o = [...v].map((x) => plain(x, depth - 1, seen)); seen.delete(v); return { '@set': o }; }
    const ctor = v.constructor?.name;
    if (Array.isArray(v)) { seen.add(v); const o = v.slice(0, 60).map((x) => plain(x, depth - 1, seen)); seen.delete(v); if (v.length > 60) o.push('[+' + (v.length - 60) + ']'); return o; }
    if (ctor !== 'Object' && ctor !== undefined) {
      // örnek nesne (Character, Building, Animal...): yalnızca adı + id
      return `[${ctor}${v.id !== undefined ? '#' + v.id : ''}]`;
    }
    seen.add(v);
    const o = {};
    for (const k of Object.keys(v)) { if (SKIP.has(k)) continue; const x = plain(v[k], depth - 1, seen); if (x !== undefined) o[k] = x; }
    seen.delete(v);
    return o;
  };
  const out = { systems: {}, chars: {}, anims: {} };
  for (const [name, sys] of Object.entries(scene)) {
    if (!sys || typeof sys !== 'object' || SKIP.has(name)) continue;
    const ctor = sys.constructor?.name ?? '';
    if (!/System$|Economy|Jobs|Construction|Engine|Manager|Director|Purse|Residents|Relationships|Population|Crafting|Health|Herds|Fields|Brain/i.test(ctor + name) && typeof sys.update !== 'function') continue;
    const o = {};
    for (const k of Object.keys(sys)) { if (SKIP.has(k)) continue; const x = plain(sys[k], 4, new WeakSet()); if (x !== undefined) o[k] = x; }
    out.systems[name + ':' + ctor] = o;
  }
  for (const c of window.game.state.characters) {
    const o = {};
    for (const k of Object.keys(c)) { const x = plain(c[k], 3, new WeakSet()); if (x !== undefined) o[k] = x; }
    out.chars[c.id] = o;
  }
  for (const a of window.game.state.animals) {
    const o = {};
    for (const k of Object.keys(a)) { const x = plain(a[k], 3, new WeakSet()); if (x !== undefined) o[k] = x; }
    out.anims[a.id ?? out.anims.length] = o;
  }
  return out;
};

const { browser, page, errors } = await openGame({ seed: SEED });
await page.exposeFunction('noop', () => 0);
const setup = await page.evaluate(({ days }) => {
  const { sim, game } = window;
  sim.give({ wood: 999, stone: 999, food: 999, gold: 999, planks: 200, iron: 200, wool: 100, bread: 100, wheat: 200 });
  const types = ['cabin', 'cabin', 'cabin', 'lumberHut', 'garden', 'field', 'inn', 'workshop', 'market', 'storage', 'healerHut', 'sheepFarm', 'courthouse', 'tradingPost', 'townHall', 'well', 'guardTower', 'quarry', 'fishingPier', 'mill', 'bandstand'];
  const placed = [];
  for (const t of types) { const b = sim.place(t, { instant: true }); placed.push(t + (b ? '' : '(yok)')); }
  // bir yarım kalmış inşaat: kaydın "inşaat sürerken" yolunu da dene
  const site = sim.place('cabin', { instant: false });
  sim.step(225 * 24 * days);
  return { placed, site: !!site, day: game.state.time.day, pop: game.state.characters.length, b: game.state.buildings.length };
}, { days: DAYS });
console.log('kurulum', JSON.stringify(setup));

const A = await page.evaluate(() => {
  const scene = window.game.scenes.current;
  scene.saves.write('main');
  const snap = JSON.parse(localStorage.getItem('lmgame.save.v2'));
  return { snap };
});
fs.writeFileSync(OUT + 'A-snap.json', JSON.stringify(A.snap));
console.log('kayıt boyutu (bayt):', JSON.stringify(A.snap).length);
const liveA = await page.evaluate(LIVE);
fs.writeFileSync(OUT + 'A-live.json', JSON.stringify(liveA, null, 1));

// B: yeni sayfa, başka tohum, kaydı yükle (oyunun kendi yolu: SaveManager.parseRaw + state.restore + reloadScene)
const B = await openGame({ seed: SEED + 100 });
const raw = JSON.stringify(A.snap);
const bres = await B.page.evaluate(({ raw }) => {
  const { game } = window;
  const scene = game.scenes.current;
  const sm = scene.saves;
  localStorage.setItem('lmgame.save.v2', raw);
  sm.loadManual();
  game.scenes.current.saves.write('main');
  const s2 = JSON.parse(localStorage.getItem('lmgame.save.v2'));
  return { s2, day: game.state.time.day };
}, { raw });
fs.writeFileSync(OUT + 'B-snap.json', JSON.stringify(bres.s2));
const liveB = await B.page.evaluate(LIVE);
fs.writeFileSync(OUT + 'B-live.json', JSON.stringify(liveB, null, 1));
console.log('B hataları:', B.errors.length, B.errors.slice(0, 3));

// ---- deep diff
const diffs = [];
const walk = (a, b, path) => {
  if (a === b) return;
  if (typeof a !== typeof b || a === null || b === null || typeof a !== 'object') {
    if (typeof a === 'number' && typeof b === 'number' && Math.abs(a - b) < 1e-9) return;
    diffs.push([path, a, b]); return;
  }
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  for (const k of keys) walk(a[k], b[k], path + '.' + k);
};
const s1 = { ...A.snap }, s2 = { ...bres.s2 };
delete s1.savedAt; delete s2.savedAt;
walk(s1, s2, '$');
console.log(`\n== save->load->save farkları: ${diffs.length}`);
const grp = {};
for (const [p, a, b] of diffs) { const top = p.split('.').slice(0, 3).join('.').replace(/\.\d+/g, '.#'); (grp[top] ??= []).push([p, a, b]); }
for (const [k, v] of Object.entries(grp)) console.log(k, v.length, JSON.stringify(v[0]).slice(0, 200));

// canlı alan farkı (A: orijinal, B: yüklenen)
const ld = [];
const walk2 = (a, b, path) => {
  if (JSON.stringify(a) === JSON.stringify(b)) return;
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) { ld.push([path, a, b]); return; }
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) walk2(a[k], b[k], path + '.' + k);
};
walk2(liveA.systems, liveB.systems, 'sys');
walk2(liveA.chars, liveB.chars, 'chars');
walk2(liveA.anims, liveB.anims, 'anims');
fs.writeFileSync(OUT + 'live-diffs.json', JSON.stringify(ld, null, 1));
console.log(`\n== canlı alan farkları (A orijinal vs B yüklenen): ${ld.length} -> audit/out/save/live-diffs.json`);
const g2 = {};
for (const [p, a, b] of ld) { const top = p.split('.').slice(0, p.startsWith('chars') ? 3 : 2).join('.').replace(/chars\.\d+/, 'chars.#').replace(/anims\.\d+/, 'anims.#'); (g2[top] ??= []).push([p, a, b]); }
for (const [k, v] of Object.entries(g2).sort((x, y) => y[1].length - x[1].length)) console.log(String(v.length).padStart(4), k, JSON.stringify(v[0].slice(1)).slice(0, 120));

console.log('A hataları:', errors.length);
await browser.close(); await B.browser.close();
