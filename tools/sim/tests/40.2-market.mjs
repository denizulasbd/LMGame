// Aşama 40.2 testi: Yıllık Piyasa Dalgalanması (dönem sırası, grup çarpanları, liman/sözleşme/ithalat
// fiyat değişimi ve değişmez kural, yıl başı duyurusu ve kayıt gidiş-dönüş, GoodsPanel görünümü).
// Kullanım: node tools/sim/tests/40.2-market.mjs [--verbose]   ya da   node tools/sim/gate.mjs --quick --only 40.2
import { openGame, createChecks } from '../lib.mjs';

const { browser, page, errors } = await openGame({ seed: 5 });
const { results, report } = createChecks();

const out = await page.evaluate(async () => {
  const { game } = window;
  const { CONFIG } = await import('/src/config.js');
  const { EXPORT } = await import('/src/data/trade.js');
  const { CONTRACTS, CONTRACT_MIN_PREMIUM, IMPORTS } = await import('/src/data/tradePost.js');
  const { MARKET_CYCLES, MARKET_CYCLE_TEXT } = await import('/src/data/marketCycle.js');
  const { cycleOfYear, cycleMultiplier, multiplierInCycle, cycleSummary } = await import('/src/systems/MarketCycle.js');
  const { cargoValue } = await import('/src/systems/HarborSystem.js');
  const { contractPrice, importPrice } = await import('/src/systems/TradePost.js');

  const out = [];
  const check = (name, ok, detail = '') => out.push({ name, ok: Boolean(ok), detail });
  const sc = () => game.scenes.current;
  const dayOfYear = (y) => (y - 1) * CONFIG.DAYS_PER_SEASON * 4 + 1;

  // 1) Yıl 1'de her mal çarpanı 1; yıl 2, 3, 4, 5 sırası Bağ ve Mandıra, Zanaat, İmar, Bağ ve Mandıra
  const allResources = Object.keys(EXPORT.values);
  const year1AllOne = allResources.every((r) => cycleMultiplier(1, r) === 1);
  const seq = [2, 3, 4, 5].map((y) => cycleOfYear(y)?.key);
  check(
    '1) Yıl 1 tüm çarpanlar 1; yıl 2-5 sırası Bağ ve Mandıra -> Zanaat -> İmar -> Bağ ve Mandıra',
    cycleOfYear(1) === null &&
      year1AllOne &&
      seq.join(',') === 'vineyardDairy,craft,construction,vineyardDairy',
    `sıra=${seq.join(',')}`
  );

  // 2) Her dönemde grup çarpanları data ile eşleşir; çakışan mal için tek kural (ilk grup kazanır)
  let groupsOk = true;
  for (let i = 0; i < MARKET_CYCLES.length; i++) {
    const y = i + 2;
    const c = MARKET_CYCLES[i];
    for (const g of c.groups) {
      for (const r of g.resources) {
        if (cycleMultiplier(y, r) !== g.multiplier) groupsOk = false;
      }
    }
  }
  const fakeOverlap = {
    groups: [
      { multiplier: 1.35, resources: ['wine'] },
      { multiplier: 0.75, resources: ['wine'] },
    ],
  };
  const overlapOk = multiplierInCycle(fakeOverlap, 'wine') === 1.35;
  check(
    '2) Grup çarpanları data ile eşleşir; çakışmada ilk grup kuralı geçerli',
    groupsOk && overlapOk,
    `gruplar=${groupsOk}, çakışma=${overlapOk}`
  );

  // 3) Liman geliri: aynı yükün değeri yıl 1'e göre beklenen oranda değişir
  const wineCargo = { wine: 10 }; // taban 140 altın
  const woodCargo = { wood: 100 }; // taban 100 altın
  const valY1Wine = cargoValue(wineCargo, 1, (r) => cycleMultiplier(1, r));
  const valY2Wine = cargoValue(wineCargo, 1, (r) => cycleMultiplier(2, r));
  const valY2Wood = cargoValue(woodCargo, 1, (r) => cycleMultiplier(2, r));
  const valY4Wood = cargoValue(woodCargo, 1, (r) => cycleMultiplier(4, r));
  check(
    '3) Liman geliri yıllık çarpanla beklenen oranda değişir',
    valY1Wine === 140 && valY2Wine === Math.floor(140 * 1.35) && valY2Wood === 65 && valY4Wood === 130,
    `şarap Y1=${valY1Wine} Y2=${valY2Wine}, odun Y2=${valY2Wood} Y4=${valY4Wood}`
  );

  // 4) Sözleşme altını (doygunlukla çarpılır) ve ithalat fiyatı çarpanla değişir; 3 dönemde değişmez kural korunur
  game.state.tradePost.market = {};
  game.state.time.day = dayOfYear(1);
  const wineBase = contractPrice(game.state, { resource: 'wine', gold: CONTRACTS.wine.gold });
  const woodImpY1 = importPrice(game.state, 'wood');

  game.state.time.day = dayOfYear(2); // Bağ ve Mandıra Yılı (wine x1.35, wood x0.65)
  const wineY2 = contractPrice(game.state, { resource: 'wine', gold: CONTRACTS.wine.gold });
  const woodImpY2 = importPrice(game.state, 'wood');
  // Pazar doygunluğu ile çarpılır (yerine geçmez)
  game.state.tradePost.market.wine = 0.8;
  const wineY2Sat = contractPrice(game.state, { resource: 'wine', gold: CONTRACTS.wine.gold });
  delete game.state.tradePost.market.wine;

  let premiumOk = true;
  let importParityOk = true;
  let badDetail = '';
  for (const y of [2, 3, 4]) {
    game.state.time.day = dayOfYear(y);
    for (const [r, def] of Object.entries(CONTRACTS)) {
      const cGold = contractPrice(game.state, { resource: r, gold: def.gold });
      const hGold = cargoValue({ [r]: def.qty }, 1, (k) => cycleMultiplier(game.state, k));
      if (cGold < hGold * CONTRACT_MIN_PREMIUM - 1e-9) {
        premiumOk = false;
        badDetail = `yıl ${y} ${r}: söz=${cGold} < liman*1.4=${(hGold * CONTRACT_MIN_PREMIUM).toFixed(1)}`;
      }
    }
    for (const [k, def] of Object.entries(IMPORTS)) {
      const impGold = importPrice(game.state, k);
      const contentVal = cargoValue(def.get, 1, (r) => cycleMultiplier(game.state, r));
      if (impGold < contentVal || impGold < 1) {
        importParityOk = false;
        badDetail = `yıl ${y} ithalat ${k}: fiyat=${impGold} < liman=${contentVal}`;
      }
    }
  }
  check(
    '4) Sözleşme ve ithalat çarpanla değişir; 3 dönemde prim >= %40 ve ithalat >= liman değeri korunur',
    wineY2 === Math.round(wineBase * 1.35) &&
      wineY2Sat === Math.round(CONTRACTS.wine.gold * 0.8 * 1.35) &&
      woodImpY2 === Math.ceil(woodImpY1 * 0.65) &&
      premiumOk &&
      importParityOk,
    badDetail || `şarap Y1=${wineBase} Y2=${wineY2} doygun=${wineY2Sat}, odunİth Y1=${woodImpY1} Y2=${woodImpY2}`
  );

  // 5) Yıl başı duyurusu bir kez gelir; yükleme sonrası aynı yıl tekrarlanmaz; kayıt gidiş-dönüş ve temizleme
  const announcements = [];
  const offAnn = game.events.on('market:cycleChanged', (e) => announcements.push(e));
  game.state.marketCycle = null;
  game.state.time.day = dayOfYear(2);
  game.state.time.hour = 8;
  game.events.emit('time:hour', 8);
  game.events.emit('time:hour', 9); // aynı yıl ikinci kez gelmemeli
  const annCountAfter2 = announcements.length;
  const journalHasCycle = game.state.journal.some((j) => j.text.includes('Bağ ve Mandıra Yılı'));

  // Kayıt gidiş-dönüş
  const snap = { ...sc().saves.snapshot(), version: CONFIG.SAVE_VERSION };
  const rtState = new game.state.constructor();
  rtState.restore(JSON.parse(JSON.stringify(snap)));

  // Eski kayıt (alan yok): yıl 2'de açılınca announcedYear = 2 atanır, yeniden duyurmaz
  const legacySnap = structuredClone(snap);
  delete legacySnap.marketCycle;
  const legacyState = new game.state.constructor();
  legacyState.restore(legacySnap);

  // Bozuk değer temizlenir
  const corruptSnap = structuredClone(snap);
  corruptSnap.marketCycle = { announcedYear: -5 };
  const corruptState = new game.state.constructor();
  corruptState.restore(corruptSnap);

  // Eski kayıttan yüklenen yıl 2 durumunda aynı yıl saat ilerlese de tekrar duyuru olmaz
  game.state.marketCycle = legacyState.marketCycle;
  game.events.emit('time:hour', 10);
  const annAfterReload = announcements.length;
  offAnn();

  check(
    '5) Yıl başı duyurusu bir kez gelir; kayıt gidiş-dönüş, eski kayıt ve bozuk değer temiz',
    annCountAfter2 === 1 &&
      annAfterReload === 1 &&
      journalHasCycle &&
      rtState.marketCycle?.announcedYear === 2 &&
      legacyState.marketCycle?.announcedYear === 2 &&
      corruptState.marketCycle?.announcedYear === 2,
    `duyuru=${annCountAfter2}/${annAfterReload}, günlük=${journalHasCycle}, rt=${JSON.stringify(rtState.marketCycle)}, eski=${JSON.stringify(legacyState.marketCycle)}`
  );

  // 6) GoodsPanel satırı çökmeden görünür (yıl 1 ve yıl 2)
  game.state.time.day = dayOfYear(1);
  game.events.emit('ui:openGoods', { resource: 'wine' });
  game.render(0);
  const textY1 = document.querySelector('.goods-market')?.textContent ?? '';
  const tipY1 = document.querySelector('.goods-market')?.title ?? '';

  game.state.time.day = dayOfYear(2);
  // Pencereyi yeniden aç / yenile
  game.events.emit('ui:openGoods', { resource: 'wine' });
  game.render(0);
  const textY2 = document.querySelector('.goods-market')?.textContent ?? '';
  const tipY2 = document.querySelector('.goods-market')?.title ?? '';
  const sumY2 = cycleSummary(game.state);
  check(
    '6) GoodsPanel piyasa satırı yıl 1 ve yıl 2de çökmeden görünür',
    textY1 === MARKET_CYCLE_TEXT.calmLine &&
      tipY1.length > 0 &&
      textY2 === sumY2.line &&
      textY2.includes('Bağ ve Mandıra Yılı') &&
      tipY2.includes('+%35'),
    `Y1="${textY1}", Y2="${textY2}"`
  );

  return out;
});

results.push(...out);
const ok = report(errors);
await browser.close();
process.exit(ok ? 0 : 1);
