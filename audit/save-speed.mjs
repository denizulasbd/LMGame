// S4-save: aynı oyun süresi 1x / 2x / 4x hızda aynı sonucu veriyor mu? Duraklatmada hiçbir şey ilerlemiyor mu? 0.25 sn kare sınırı.
// Kullanım: LMGAME_URL=http://localhost:8090 node audit/save-speed.mjs [gün=3]
import { openGame } from '../tools/sim/lib.mjs';
const DAYS = Number(process.argv[2] ?? 3);
const run = async (speed) => {
  const { browser, page, errors } = await openGame({ seed: 31 });
  const r = await page.evaluate(({ speed, days }) => {
    const { sim, game } = window; const st = game.state;
    sim.give({ wood: 900, stone: 900, food: 900, gold: 900, planks: 100 });
    for (const t of ['cabin', 'cabin', 'storage', 'inn', 'lumberHut', 'quarry', 'garden', 'workshop']) sim.place(t, { instant: true });
    st.time.speed = speed;
    const t0 = st.totalMinutes;
    const snaps = [];
    for (let d = 1; d <= days; d++) {
      const target = t0 + d * 1440;
      while (st.totalMinutes < target) sim.step(5); // oyun dakikasına göre: karar penceresi (gerçek saniye) hızdan bağımsız
      snaps.push({ day: st.time.day, hour: st.time.hour, minute: st.time.minute, res: { w: st.resources.wood, s: st.resources.stone, f: st.resources.food, g: st.resources.gold }, pop: st.characters.length, welfare: Math.round(st.town.welfare ?? 0), hunger: Math.round(st.characters.reduce((a, c) => a + c.needs.hunger, 0) / st.characters.length) });
    }
    return { snaps, minutes: st.totalMinutes - t0, speed: st.time.speed };
  }, { speed, days: DAYS });
  await browser.close();
  return { ...r, errors: errors.length };
};
const out = {};
for (const s of [4, 2, 1]) { out[s] = await run(s); console.log(`speed ${s}x minutes=${out[s].minutes} errors=${out[s].errors}`); out[s].snaps.forEach((x) => console.log('  ', JSON.stringify(x))); }
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
for (const s of [2, 1]) console.log(`4x vs ${s}x son anlık görüntü eşit mi:`, same(out[4].snaps.at(-1), out[s].snaps.at(-1)), 'oyun dakikası eşit:', out[4].minutes === out[s].minutes);

// duraklatma: 1 oyun günü adım at, hiçbir sayaç oynamamalı
const { browser, page } = await openGame({ seed: 32 });
const p = await page.evaluate(() => {
  const { sim, game } = window; const st = game.state; const sc = game.scenes.current;
  sim.give({ wood: 900, food: 900, gold: 900 }); for (const t of ['cabin', 'cabin', 'storage', 'inn', 'lumberHut']) sim.place(t, { instant: true });
  sim.step(225 * 10);
  game.events.emit('time:setPaused', true);
  const snap = () => JSON.stringify({ t: st.time, res: st.resources, needs: st.characters.map((c) => [c.needs.hunger, c.needs.energy, c.x, c.y]), w: st.weather, stats: st.stats, bt: st.buildings.map((b) => b.progress ?? 0) });
  const a = snap(); const anim = sc.animationTime;
  sim.step(225 * 24);
  const b = snap();
  // komut duraklatılmışken uygula: yapı yerleştir
  const res = sim.place('cabin', { instant: false });
  const ids = st.buildings.length;
  sim.step(60);
  return { same: a === b, animAdvanced: sc.animationTime > anim, placedWhilePaused: !!res, paused: st.time.paused, diffKeys: a === b ? [] : (() => { const A = JSON.parse(a), B = JSON.parse(b); return Object.keys(A).filter((k) => JSON.stringify(A[k]) !== JSON.stringify(B[k])); })() };
});
console.log('\nduraklatma:', JSON.stringify(p));
await browser.close();
