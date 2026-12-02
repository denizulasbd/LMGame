// S4-save: 06:00 otomatik kaydı 'time:hour' dinleyici zincirinin ORTASINDA alınıyor. Kayıttan sonra çalışan dinleyicilerin
// yaptığı değişiklikler (ve "o saatin işi" yüklemede tekrar çalışmaz) kayıtta eksik kalır mı? Ölçüm: kayıt anı ile zincir sonu farkı.
// Kullanım: LMGAME_URL=http://localhost:8090 node audit/save-autosave-order.mjs
import { openGame } from '../tools/sim/lib.mjs';
const { browser, page, errors } = await openGame({ seed: 41 });
const r = await page.evaluate(() => {
  const { sim, game } = window; const sc = game.scenes.current; const st = game.state;
  sim.give({ wood: 900, stone: 900, food: 900, gold: 900 });
  for (const t of ['cabin', 'cabin', 'cabin', 'storage', 'inn', 'lumberHut', 'garden', 'market']) sim.place(t, { instant: true });
  const out = [];
  const set = game.events.listeners.get('time:hour');
  const arr = [...set]; set.clear();
  let idx = -1; let atSave = null; let saveIdx = -1; let hourEmitted = null;
  const origAuto = sc.saves.autosave.bind(sc.saves);
  // kayıt yazıldığı anki anlık görüntü
  const origWrite = sc.saves.write.bind(sc.saves);
  sc.saves.write = (slot) => { if (slot === 'main' && idx >= 0 && atSave === null) { atSave = JSON.stringify(sc.saves.snapshot()); saveIdx = idx; } return origWrite(slot); };
  arr.forEach((h, i) => set.add((p) => { idx = i; try { h(p); } finally { idx = -1; } }));
  const total = arr.length;
  for (let day = 0; day < 6; day++) {
    atSave = null; let guard = 0;
    while (atSave === null && guard++ < 20000) sim.step(30); // kayıt 06:00 zincirinin içinde alınır; step dönünce zincir bitmiştir
    // zincir bitti: şimdi durum
    if (atSave) {
      const now = JSON.stringify(sc.saves.snapshot());
      const A = JSON.parse(atSave), B = JSON.parse(now);
      const keys = Object.keys(B).filter((k) => JSON.stringify(A[k]) !== JSON.stringify(B[k]));
      out.push({ day: st.time.day, saveIdx, total, keys });
    } else out.push({ day: st.time.day, none: true });
  }
  return out;
});
for (const x of r) console.log(JSON.stringify(x));
console.log('hata:', errors.length);
await browser.close();
