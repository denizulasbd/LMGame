// Aşama 49 (Bölüm 3) testi: yıpranan eşyalar gün biterken tek bildirimde özetlenir; olaylar ve günlük kaydı aynen durur, kayda alan eklenmez.
// Kullanım: node tools/sim/tests/49.1-toasts.mjs [--verbose]   ya da   node tools/sim/gate.mjs --quick --only 49.1
import { openGame, createChecks } from '../lib.mjs';

const { browser, page, errors } = await openGame({ seed: 5 });
const { results, report } = createChecks();
const out = await page.evaluate(async () => {
  const { sim, game } = window;
  const { EQUIPMENT_WEAR, WEAR_TEXT } = await import('/src/data/equipment.js');
  const { JOURNAL_ROUTINE } = await import('/src/data/journalPairs.js');
  const out = [];
  const check = (name, ok, detail = '') => out.push({ name, ok: Boolean(ok), detail });
  const st = game.state;
  sim.give({ wood: 999, stone: 999, food: 999, gold: 999 });
  st.town.tier = 2;
  const adults = st.characters.filter((c) => !c.isChild).slice(0, 4);
  const toasts = [];
  const broken = [];
  game.events.on('toast', (t) => toasts.push(t.text));
  game.events.on('equipment:broken', (e) => broken.push(e));
  const wearToasts = () => toasts.filter((t) => /yıprandı/.test(t));
  const day = () => { for (let h = 0; h < 24; h++) game.events.emit('time:hour', h); };
  // Eşyalar günün farklı saatlerinde kırılsın: ömrün bitmesine (i + 1) x 3 saat
  const arm = (list) => list.forEach(([c, slot, item], i) => {
    c.equipment[slot] = item;
    c.equipmentWear = { ...c.equipmentWear, [slot]: EQUIPMENT_WEAR.lifespan[item] - ((i + 1) * 3 - 0.5) / 24 };
  });
  for (const c of st.characters) c.equipment = { tool: null, clothing: null, bag: null };

  // 1) Gerçek oyun akışı: bir oyun günü boyunca 5 eşya kırılır (4 sakin: 3 alet, 2 çanta), atölye yok
  arm([[adults[0], 'tool', 'sturdyTool'], [adults[1], 'tool', 'sturdyTool'], [adults[2], 'bag', 'backpack'], [adults[3], 'bag', 'backpack'], [adults[0], 'bag', 'backpack']]);
  const from = st.time.day;
  let guard = 0;
  while (st.time.day === from && guard++ < 225 * 26) sim.step(1);
  // Günlük bu türü 42.1'den beri kendi içinde toplar: günde sınır kadar satır, kalanı "... ve N benzer" ekinde
  const lines = st.journal.filter((j) => /yıprandı/.test(j.text)).map((j) => j.text);
  const limit = JOURNAL_ROUTINE.maxPerDay.equipBroken;
  check('d) bir günde 5 eşya kırılınca tek bildirim çıkar', broken.length === 5 && wearToasts().length === 1, `kırılan ${broken.length}, bildirim: ${wearToasts().join(' | ')}`);
  check('d) özet doğru sayar ve atölye yokken ne yapılacağını söyler', wearToasts()[0] === `Bugün 4 sakinin eşyası yıprandı: 2 alet, 3 çanta. ${WEAR_TEXT.digest.workshop.none}`, wearToasts()[0]);
  check("d) 'equipment:broken' olayları ve günlük kayıtları durur", broken.every((e) => e.character && e.item) && lines.length === limit && lines.at(-1).endsWith(JOURNAL_ROUTINE.moreSuffix(5 - limit)), lines.join(' | '));

  const keys = Object.keys(st.toJSON()); // oyunun kendi alanları ilk günde oluşur

  // 2) Çalışan atölye varken ikinci cümle; hasarlıyken başka
  const shop = sim.place('workshop');
  toasts.length = 0;
  arm([[adults[0], 'tool', 'sturdyTool']]);
  day();
  check('çalışan atölye varken "Atölye yenisini yapıyor."', wearToasts().join() === 'Bugün 1 sakinin eşyası yıprandı: 1 alet. Atölye yenisini yapıyor.', wearToasts().join(' | '));
  shop.damaged = true;
  toasts.length = 0;
  arm([[adults[1], 'tool', 'sturdyTool']]);
  day();
  shop.damaged = false;
  check('atölye hasarlıysa onarılması gerektiği söylenir', wearToasts().length === 1 && wearToasts()[0].endsWith(WEAR_TEXT.digest.workshop.halted), wearToasts().join(' | '));

  // 3) Kırılma olmayan gün sessiz; kayda alan eklenmez
  toasts.length = 0;
  day();
  check('kırılma olmayan günde bildirim yok', wearToasts().length === 0, wearToasts().join(' | '));
  arm([[adults[2], 'tool', 'sturdyTool']]);
  for (let h = 0; h < 12; h++) game.events.emit('time:hour', h); // gün ortası: özet bekliyor
  const pending = game.scenes.current.equipmentWear?.brokenToday?.length ?? null;
  const added = Object.keys(st.toJSON()).filter((k) => !keys.includes(k));
  check('kayda yeni alan eklenmez (özet listesi yalnız bellekte)', !added.length && !/brokenToday|digest/i.test(JSON.stringify(st.toJSON())), `${added.join()} bekleyen ${pending}`);
  return out;
});
results.push(...out);
const ok = report(errors);
await browser.close();
process.exit(ok ? 0 : 1);
