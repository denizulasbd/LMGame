// Aşama 35.1 testleri: Kasaba Sofrası altyapısı. EN ÖNEMLİSİ eşdeğerlik: bugünkü oyunda (yalnız Tahıl: yiyecek, ekmek) öğünler eski
// consumeFood ile birebir aynı harcanır. Ayrıca çalışma anında eklenen gıdalar (grup sırası), sofra hafızası ve Zengin Sofra, Kuru Tayın,
// kasabanın sofra kaydı ve "Sofra çeşidi" ölçütü, Mallar penceresi, Yöresel Talep (yöresel mal yokken eski 3 talep), kayıt ve eski fikstür.
// Kullanım: node tools/sim/tests/35.1-diet.mjs [--verbose]   ya da   node tools/sim/gate.mjs --quick --only 35.1
import { openGame, createChecks } from '../lib.mjs';

const { browser, page, errors } = await openGame({ seed: 5 });
const { results, report } = createChecks();

const out = await page.evaluate(async () => {
  const out = [];
  const check = (name, ok, detail = '') => out.push({ name, ok: Boolean(ok), detail });
  const { RESOURCES, STARTING_RESOURCES } = await import('/src/data/resources.js');
  const { CONTRACTS, FIXED_CONTRACTS, ROTATING_CONTRACTS, CONTRACT_MIN_PREMIUM } = await import('/src/data/tradePost.js');
  const { EXPORT } = await import('/src/data/trade.js');
  const { getSeason } = await import('/src/data/seasons.js');
  const Diet = await import('/src/systems/Diet.js');
  const TS = await import('/src/systems/TownStatus.js');
  const TP = await import('/src/systems/TradePost.js');
  const Goods = await import('/src/systems/Goods.js');
  const { hasMoodlet } = await import('/src/systems/Moodlets.js');
  const sc = () => game.scenes.current;
  const st = game.state;
  const q = (sel) => document.querySelector(sel);
  const E = 1e-9;

  // ---- 1. Eşdeğerlik: ESKİ consumeFood (35.0'daki hâli) düz fonksiyon olarak
  const oldConsume = (r, units, preferRaw) => {
    const supply = r.credit + r.food + r.bread * 2.5;
    if (!(supply + E >= units)) return { ok: false, bread: false, food: r.food, breadLeft: r.bread, credit: r.credit };
    if (preferRaw && Number.isInteger(units) && r.food >= units) return { ok: true, bread: false, food: r.food - units, breadLeft: r.bread, credit: r.credit };
    let { food, bread, credit } = r;
    let need = units;
    let used = false;
    const take = () => {
      const t = Math.min(credit, need);
      credit -= t;
      need -= t;
    };
    take();
    while (need > E && bread > 0) {
      bread -= 1;
      credit += 2.5;
      used = true;
      take();
    }
    if (need > E) {
      const whole = Math.ceil(need - E);
      food -= whole;
      credit += whole - need;
    }
    if (credit < E) credit = 0;
    return { ok: true, bread: used, food, breadLeft: bread, credit };
  };
  const eco = sc().economy;
  let cases = 0;
  const bad = [];
  for (const food of [0, 1, 2, 3, 5, 12])
    for (const bread of [0, 1, 2, 4])
      for (const credit of [0, 0.5, 1.5, 2.4])
        for (const units of [1, 3, 5, 0.5])
          for (const preferRaw of [false, true])
            for (const history of [[], ['grain', 'grain', 'grain']]) {
              cases++;
              const want = oldConsume({ food, bread, credit }, units, preferRaw);
              st.resources.food = food;
              st.resources.bread = bread;
              st.pantry.credit = credit;
              const got = eco.consumeFood(units, { preferRaw, history });
              const wantBread = want.breadLeft;
              const same = got.ok === want.ok && got.bread === want.bread && st.resources.food === want.food && st.resources.bread === wantBread && Math.abs(st.pantry.credit - want.credit) < 1e-9;
              if (!same) bad.push(`f${food} b${bread} c${credit} u${units} raw${preferRaw}: eski ${JSON.stringify([want.ok, want.bread, want.food, wantBread, want.credit])} yeni ${JSON.stringify([got.ok, got.bread, st.resources.food, st.resources.bread, st.pantry.credit])}`);
            }
  check(`eski oyunla birebir aynı öğün (${cases} durum)`, !bad.length && cases === 1536, bad.slice(0, 3).join(' | '));

  // ---- 2. Başlangıç stoğu eskisiyle aynı
  // (35.2, 35.3, 35.4, 35.5, 35.6, 35.7) yeni mallar eklendi: eski anahtarlar aynı sırada ve değerde, yeniler 0 (altın en sonda)
  const OLD_START = { wood: 30, stone: 20, food: 25, wool: 0, iron: 0, bread: 0, flax: 0, hops: 0, cloth: 0, sherbet: 0, gears: 0, egg: 0, goatMilk: 0, milk: 0, cowCheese: 0, goatCheese: 0, barley: 0, vegetables: 0, fruit: 0, grapes: 0, wine: 0, agedWine: 0, meat: 0, pastirma: 0, gold: 0 };
  check('STARTING_RESOURCES eski elle yazılmış listeyle aynı (anahtar, sıra, değer)', JSON.stringify(STARTING_RESOURCES) === JSON.stringify(OLD_START), JSON.stringify(STARTING_RESOURCES));
  const FOODS_NOW = '["food","bread","egg","goatMilk","milk","cowCheese","goatCheese","vegetables","fruit","meat","pastirma"]'; // (35.2, 35.3, 35.4, 35.5, 35.7)
  check('gıdalar: yiyecek ve ekmek Tahıl, yumurta/et/pastırma Et ve Yumurta, sütler ve peynirler Süt Ürünleri, sebze ve meyve Meyve ve Sebze', JSON.stringify(Diet.foodKeys()) === FOODS_NOW && Diet.foodGroupOf('food') === 'grain' && Diet.foodGroupOf('bread') === 'grain' && Diet.foodGroupOf('egg') === 'protein' && Diet.foodGroupOf('goatMilk') === 'dairy' && Diet.foodGroupOf('milk') === 'dairy' && Diet.foodGroupOf('cowCheese') === 'dairy' && Diet.foodGroupOf('goatCheese') === 'dairy' && Diet.foodGroupOf('vegetables') === 'produce' && Diet.foodGroupOf('fruit') === 'produce' && Diet.foodGroupOf('meat') === 'protein' && Diet.foodGroupOf('pastirma') === 'protein', Diet.foodKeys().join());

  // ---- 3. Çalışma anında eklenen gıdalar
  RESOURCES.testCheese = { name: 'Test Peyniri', icon: 'food', foodValue: 2, foodGroup: 'dairy', category: 'food', processed: true };
  RESOURCES.testEgg = { name: 'Test Yumurtası', icon: 'food', foodValue: 1.5, foodGroup: 'protein', category: 'food', processed: true };
  st.resources.food = 50;
  st.resources.bread = 0;
  st.resources.testCheese = 20;
  st.resources.testEgg = 20;
  st.pantry.credit = 0;
  check('foodSupply yeni gıdaları sayar (50 + 20×2 + 20×1,5 = 120)', Math.abs(TS.foodSupply(st) - 120) < 1e-9, String(TS.foodSupply(st)));
  const cheeseFirst = eco.consumeFood(3, { history: ['grain', 'grain', 'grain'] });
  check('hep tahıl yiyen sakin önce peynir yer (groups = dairy)', cheeseFirst.ok && JSON.stringify(cheeseFirst.groups) === '["dairy"]' && st.resources.testCheese === 18 && st.resources.food === 50, JSON.stringify(cheeseFirst));
  check('mealOrder: en az yenen grup önce, eşitse grup sırası', JSON.stringify(Diet.mealOrder(st.resources, ['dairy', 'grain'])) === '["testEgg","food","testCheese"]', Diet.mealOrder(st.resources, ['dairy', 'grain']).join());

  // ---- 4. Sofra hafızası ve Zengin Sofra
  let winterDay = 1;
  while (!getSeason(winterDay).cold && winterDay < 400) winterDay++;
  const savedDay = st.time.day;
  st.time.day = winterDay;
  const adults = st.characters.filter((c) => !c.role && !c.isChild);
  const [a, b] = adults;
  a.diet = [];
  a.moodlets = [];
  st.pantry.credit = 0;
  const todayBefore = { ...(st.diet.today ?? {}) };
  for (let i = 0; i < 3; i++) {
    const paid = eco.consumeFood(3, { history: a.diet });
    game.events.emit('meal:eaten', { character: a, groups: paid.groups });
  }
  check('3 öğünde üç farklı grup: c.diet = tahıl, süt, protein', JSON.stringify(a.diet) === '["grain","dairy","protein"]', JSON.stringify(a.diet));
  // kıtlık: yalnız bu testte kişi başı yiyecek değeri düşük
  const stash = { food: st.resources.food, cheese: st.resources.testCheese, egg: st.resources.testEgg };
  st.resources.food = 0;
  st.resources.testCheese = 0;
  st.resources.testEgg = 0;
  sc().moodlets.onTaskFinished(a, { activity: 'meal', groups: ['protein'], bread: false });
  check('çeşitli yiyen sakine Zengin Sofra; kışın kıtlıkta bile Kuru Tayın yok', hasMoodlet(a, 'rich_table') && !hasMoodlet(a, 'raw_ration'), (a.moodlets ?? []).map((m) => m.key).join());

  // ---- 5. Yalnız tahıl yiyen: Kuru Tayın eskisi gibi
  b.diet = ['grain', 'grain', 'grain'];
  b.moodlets = [];
  sc().moodlets.onTaskFinished(b, { activity: 'meal', groups: ['grain'], bread: false });
  const rationed = hasMoodlet(b, 'raw_ration') && !hasMoodlet(b, 'rich_table');
  b.moodlets = [];
  sc().moodlets.onTaskFinished(b, { activity: 'meal', groups: ['grain'], bread: true });
  check('yalnız tahıl yiyene kışın kıtlıkta Kuru Tayın; ekmekli öğünde yok', rationed && !hasMoodlet(b, 'raw_ration'), (b.moodlets ?? []).map((m) => m.key).join());
  st.resources.food = stash.food;
  st.resources.testCheese = stash.cheese;
  st.resources.testEgg = stash.egg;
  st.time.day = savedDay;

  // ---- 6. Kasabanın sofra kaydı ve ölçüt
  const t = st.diet.today;
  check('state.diet.today öğünleri gruba göre sayar', t.grain === (todayBefore.grain ?? 0) + 1 && t.dairy === (todayBefore.dairy ?? 0) + 1 && t.protein === (todayBefore.protein ?? 0) + 1, JSON.stringify(t));
  sc().diet.newDay(st.time.day);
  check('gün dönümünde bugün dün olur', st.diet.yesterday.dairy >= 1 && !Object.keys(st.diet.today).length, JSON.stringify(st.diet));
  const tc = TS.tierChecks(st, { requires: { dietGroups: 2 } });
  check('dietVariety 3; townMetrics.dietGroups 3; tierChecks "Sofra çeşidi 3/2"', Diet.dietVariety(st) === 3 && TS.townMetrics(st).dietGroups === 3 && tc.length === 1 && tc[0].ok && tc[0].text === 'Sofra çeşidi 3/2', JSON.stringify(tc));

  // ---- 7. Mallar penceresi
  q('.goods-toggle').click();
  game.render(0);
  const header = q('.goods-diet')?.textContent;
  check('pencere başlığında "Sofra: dün 3 çeşit" (ipucunda gruplar)', header === 'Sofra: dün 3 çeşit' && /✓ Tahıl/.test(q('.goods-diet').title) && /Meyve ve Sebze/.test(q('.goods-diet').title), `${header} | ${q('.goods-diet')?.title}`);
  q('.goods-card[data-resource="testCheese"]')?.click();
  game.render(0);
  const extra = q('.goods-storage-extra')?.textContent ?? '';
  check('peynir kartının ayrıntısında "Besin grubu: Süt Ürünleri"', /Besin grubu: Süt Ürünleri/.test(extra), extra);
  q('.goods-card[data-resource="food"]')?.click();
  game.render(0);
  check('yiyecek ayrıntısında "Besin grubu: Tahıl"', /Besin grubu: Tahıl/.test(q('.goods-storage-extra')?.textContent ?? ''), q('.goods-storage-extra')?.textContent);
  q('.goods-toggle').click();

  // ---- 10. Yöresel Talep
  const premiums = Object.entries(CONTRACTS).map(([r, c]) => [r, c.gold / (c.qty * EXPORT.values[r])]);
  check('(28.1 / 35.1) her sözleşme liman fiyatının en az 1,4 katı', premiums.every(([, p]) => p >= CONTRACT_MIN_PREMIUM), premiums.map(([r, p]) => `${r} x${p.toFixed(2)}`).join(' '));
  const oldContracts = (v) => [...FIXED_CONTRACTS, ROTATING_CONTRACTS[v % 3]].map((resource) => ({ resource, qty: CONTRACTS[resource].qty, gold: CONTRACTS[resource].gold, done: false }));
  const sameOld = [0, 1, 2, 3, 4, 5].every((v) => JSON.stringify(TP.contractsFor(v)) === JSON.stringify(oldContracts(v)) && JSON.stringify(TP.contractsFor(v, st)) === JSON.stringify(oldContracts(v)));
  check('yöresel mal yokken gemi eskisi gibi aynı 3 talebi getirir (ziyaret 0-5)', sameOld && TP.regionalKeys(st).length === 0);
  CONTRACTS.testCheese = { qty: 6, gold: 60, title: 'T', buyer: 'B', regional: true };
  const notYet = TP.contractsFor(0, st).length;
  st.stats.goods.testCheese = 1;
  const four = TP.contractsFor(1, st);
  const tp = JSON.parse(JSON.stringify(st.tradePost));
  tp.ship = { arrivedAt: 0, leavesAt: 1440, mode: 'ship', contracts: four, stock: {}, sold: [] };
  const restored = TP.restoreTradePost(tp);
  const prices = Goods.goodsPrices(st, 'testCheese');
  check('yöresel mal üretilince 4. talep (sonuncusu peynir), kayıttan geri yüklenince korunur', notYet === 3 && four.length === 4 && four[3].resource === 'testCheese' && JSON.stringify(four.slice(0, 3)) === JSON.stringify(oldContracts(1)) && restored.ship?.contracts.length === 4, JSON.stringify(four.map((c) => c.resource)));
  check('Mallar penceresi: yöresel malın satışında Yöresel Talep bilgisi', prices.contract?.regional === true && prices.contract.produced === true);

  // ---- 8. Temizlik
  delete CONTRACTS.testCheese;
  delete st.stats.goods.testCheese;
  delete RESOURCES.testCheese;
  delete RESOURCES.testEgg;
  delete st.resources.testCheese;
  delete st.resources.testEgg;
  check('temizlik: gıdalar yeniden eski listede', JSON.stringify(Diet.foodKeys()) === FOODS_NOW && !TP.regionalKeys(st).length);

  // ---- 11. 1 gün gerçek oyun: sakinler yer, kayıt sayar
  sim.give({ food: 200 });
  const d0 = st.time.day;
  for (let i = 0; i < 40 && st.time.day < d0 + 1; i++) sim.step(225);
  for (let i = 0; i < 12; i++) sim.step(225);
  const counted = (st.diet.yesterday.grain ?? 0) + (st.diet.today.grain ?? 0);
  check('1 gün sonra sofra kaydında tahıl öğünleri var; sakinlerin hafızası tahıl', counted > 0 && st.characters.some((c) => c.diet.includes('grain')), `${JSON.stringify(st.diet)} gün ${d0}->${st.time.day}`);

  // ---- 9. Kayıt
  const snap = sc().saves.snapshot();
  const c0 = st.characters.find((c) => c.diet.length) ?? st.characters[0];
  check('kayıtta characters[*].diet dizi, state.diet var', snap.characters.every((c) => Array.isArray(c.diet)) && snap.diet && typeof snap.diet.yesterday === 'object');
  const before = { id: c0.id, diet: JSON.stringify(c0.diet), yesterday: JSON.stringify(st.diet.yesterday) };
  sc().saves.write('main');
  game.state.diet = null; // yükleme gerçekten kayıttan gelsin
  for (const c of game.state.characters) c.diet = [];
  game.events.emit('ui:load');
  const g = game.state;
  const c1 = g.characters.find((c) => c.id === before.id);
  check('kaydet / yükle: c.diet ve state.diet.yesterday korunur', c1 && JSON.stringify(c1.diet) === before.diet && JSON.stringify(g.diet.yesterday) === before.yesterday, `${c1 && JSON.stringify(c1.diet)} ${JSON.stringify(g.diet)}`);
  const raw = await (await fetch('/tools/sim/fixtures/save-v42-asama34.1.json')).text();
  localStorage.setItem('lmgame.save.v2', raw);
  game.events.emit('ui:load');
  const f = game.state;
  check('eski kayıt (v42 fikstürü): c.diet boş, state.diet boş, çökme yok', f.characters.length > 0 && f.characters.every((c) => Array.isArray(c.diet) && !c.diet.length) && !Object.keys(f.diet.today).length && !Object.keys(f.diet.yesterday).length, `${f.characters.length} sakin`);
  sim.step(225);
  return out;
});
results.push(...out);
const ok = report(errors);
await browser.close();
process.exit(ok ? 0 : 1);
