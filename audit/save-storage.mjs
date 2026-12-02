// S4-save: kayıt boyutu (30 gün), depolama kotası hatası, bozuk kayıtların açılışta yedeklenmesi.
// Kullanım: LMGAME_URL=http://localhost:8090 node audit/save-storage.mjs [gün=30]
import { openGame, BASE_URL } from '../tools/sim/lib.mjs';
const DAYS = Number(process.argv[2] ?? 30);
const note = (id, ok, detail) => console.log(ok ? 'OK  ' : 'FAIL', id, '-', detail);

// ---- A) 30 günlük kayıt boyutu
const A = await openGame({ seed: 21 });
const sizes = await A.page.evaluate(({ days }) => {
  const { sim, game } = window;
  sim.give({ wood: 9999, stone: 9999, food: 9999, gold: 9999, planks: 999, iron: 999 });
  for (const t of ['cabin', 'cabin', 'cabin', 'cabin', 'cabin', 'cabin', 'storage', 'inn', 'lumberHut', 'quarry', 'garden', 'workshop', 'sheepFarm', 'healerHut', 'market', 'tradingPost', 'townHall', 'courthouse', 'academy', 'university']) sim.place(t, { instant: true });
  const out = [];
  for (let d = 1; d <= days; d++) {
    sim.step(225 * 24);
    if (d % 5 === 0 || d === days) {
      game.scenes.current.saves.write('main');
      const raw = localStorage.getItem('lmgame.save.v2');
      const st = game.state; const js = JSON.parse(raw);
      const big = Object.entries(js).map(([k, v]) => [k, JSON.stringify(v)?.length ?? 0]).sort((a, b) => b[1] - a[1]).slice(0, 6);
      out.push({ day: st.time.day, pop: st.characters.length, bytes: raw.length, top: big.map(([k, n]) => `${k}:${n}`).join(' ') });
    }
  }
  return out;
}, { days: DAYS });
for (const r of sizes) console.log(`gün ${r.day} nüfus ${r.pop} kayıt ${r.bytes} bayt  | ${r.top}`);
const last = sizes.at(-1);
console.log(`toplam depolama (main + session + 3 yedek) tahmini: ${(last.bytes * 5 / 1024).toFixed(0)} KB (sınır ~5000 KB, UTF-16 sayımı yok: Chrome 5M karakter)`);
const rawMain = await A.page.evaluate(() => localStorage.getItem('lmgame.save.v2'));
await A.browser.close();

// ---- B) kota hatası: setItem fırlatır
const B = await openGame({ seed: 22 });
const q = await B.page.evaluate(() => {
  const { game } = window; const sc = game.scenes.current; const toasts = [];
  game.events.on('toast', (t) => toasts.push(t.text));
  window.sim.step(225 * 24 * 2);
  sc.saves.write('main'); const before = localStorage.getItem('lmgame.save.v2');
  const real = Storage.prototype.setItem;
  Storage.prototype.setItem = function () { const e = new DOMException('quota', 'QuotaExceededError'); throw e; };
  let threw = false; let res = {};
  try { sc.saves.saveManual(); sc.saves.autosave(); res.session = sc.saves.write('session'); window.dispatchEvent(new Event('pagehide')); } catch (e) { threw = String(e); }
  Storage.prototype.setItem = real;
  const after = localStorage.getItem('lmgame.save.v2');
  return { threw, toasts, same: before === after, session: res.session };
});
console.log('\nkota hatası:', JSON.stringify(q));
note('kota:istisna-sızmıyor', q.threw === false, String(q.threw));
note('kota:eski-kayıt-korunuyor', q.same, '');
note('kota:oyuncuya-bildiriliyor', q.toasts.some((t) => /başarısız/.test(t)), JSON.stringify(q.toasts));
note('kota:otomatik-kayıtta-uyarı', q.toasts.filter((t) => /Otomatik kaydedildi/.test(t)).length === 0, 'autosave() başarısızken ' + JSON.stringify(q.toasts));
await B.browser.close();

// ---- C) bozuk kayıtlarla açılış
async function boot(storage, label, wait = 4000) {
  const { browser, page, errors } = await openGame({ path: '?', storage });
  await page.waitForFunction(() => window.game?.scenes?.current !== undefined, null, { timeout: 8000 }).catch(() => {});
  await page.waitForTimeout(800);
  const r = await page.evaluate(() => {
    const g = window.game; const st = g?.state;
    const keys = Object.keys(localStorage).filter((k) => k.startsWith('lmgame'));
    const sizes = Object.fromEntries(keys.map((k) => [k, localStorage.getItem(k).length]));
    return { day: st?.time?.day, pop: st?.characters?.length, scene: !!g?.scenes?.current?.world, keys: sizes, seed: st?.seed };
  }).catch((e) => ({ err: String(e) }));
  console.log(`\n[${label}]`, JSON.stringify(r), 'hata:', errors.slice(0, 2).map((e) => e.slice(0, 160)));
  await browser.close();
  return { r, errors };
}
const good = JSON.parse(rawMain);
const k = 'lmgame.save.v2', s = 'lmgame.session.v2';
const cfg = await (async () => { const p = await openGame({ seed: 1 }); const c = await p.page.evaluate(async () => { const { CONFIG } = await import('/src/config.js'); return { main: CONFIG.SAVE_KEY, session: CONFIG.SESSION_KEY }; }); await p.browser.close(); return c; })();
console.log('anahtarlar', JSON.stringify(cfg));
const T = (o) => JSON.stringify(o);
const trunc = rawMain.slice(0, Math.floor(rawMain.length / 2));
let r;
r = await boot({ [cfg.main]: rawMain }, 'sağlam main'); note('boot:sağlam-main-yüklendi', r.r.day === good.time.day, `gün ${r.r.day}`);
r = await boot({ [cfg.main]: trunc }, 'yarım main (JSON kesik)'); note('boot:kesik-main-yedeklendi', Object.keys(r.r.keys).some((x) => x.includes('broken')) && !r.r.keys[cfg.main] || r.r.keys[cfg.main] > 0, JSON.stringify(Object.keys(r.r.keys)));
r = await boot({ [cfg.session]: trunc, [cfg.main]: rawMain }, 'yarım session + sağlam main'); note('boot:session-bozuk-main-devam', r.r.day === good.time.day, `gün ${r.r.day}`);
const noBld = { ...good, buildings: 'x' };
r = await boot({ [cfg.session]: T(noBld) }, 'buildings dizi değil (session)'); note('boot:geçersiz-yapılar-yedeklendi', Object.keys(r.r.keys).some((x) => x.includes('broken')), JSON.stringify(Object.keys(r.r.keys)));
const badTerrain = { ...good, terrain: [[999999, 999999, 1, 0, 0]] };
r = await boot({ [cfg.session]: T(badTerrain) }, 'harita karosu sınır dışı (session)'); note('boot:bozuk-harita-oyun-açılıyor', r.r.scene === true, `scene=${r.r.scene} anahtarlar ${JSON.stringify(r.r.keys)}`);
const nullChar = { ...good, characters: [null, ...good.characters.slice(1)] };
r = await boot({ [cfg.session]: T(nullChar) }, 'characters[0] = null'); note('boot:null-sakin', r.r.scene === true, `scene=${r.r.scene} anahtarlar ${JSON.stringify(Object.keys(r.r.keys))}`);
const future = { ...good, version: 999 };
r = await boot({ [cfg.session]: T(future) }, 'gelecek sürüm'); note('boot:gelecek-sürüm-yedeklendi', Object.keys(r.r.keys).some((x) => x.includes('broken')), JSON.stringify(Object.keys(r.r.keys)));
const nanres = { ...good, resources: { ...good.resources, wood: 'abc', stone: null, food: -50 } };
r = await boot({ [cfg.session]: T(nanres) }, 'kaynak değerleri bozuk'); note('boot:bozuk-kaynak-düzeltiliyor', r.r.scene === true, JSON.stringify(r.r.keys));
