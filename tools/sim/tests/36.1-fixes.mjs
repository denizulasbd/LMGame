// Aşama 36.1 testi: denetimin kalan düzeltmeleri (ECO-06, ECO-05; Bölüm 2 ve 3 eklenecek).
// Kullanım: node tools/sim/tests/36.1-fixes.mjs [--verbose]   ya da   node tools/sim/gate.mjs --quick --only 36.1
import { openGame, createChecks, STEPS_PER_HOUR } from '../lib.mjs';

const { results, report } = createChecks();
const allErrors = [];

// ===========================================================================
// BÖLÜM 1 — Ticaret (ECO-06 ihracat sandığı değerli mallar, ECO-05 ithalat fiyatı)
// ===========================================================================
{
  const { browser, page, errors } = await openGame({ seed: 42 });
  const out = await page.evaluate(async (S) => {
    const { sim, game } = window;
    const s = game.state;
    const scene = game.scenes.current;
    const out = [];
    const check = (name, ok, detail = '') => out.push({ name, ok: Boolean(ok), detail: String(detail) });

    const { EXPORT } = await import('/src/data/trade.js');
    const { IMPORTS } = await import('/src/data/tradePost.js');
    const { cratePreview, crateKeepOf, exportExcess } = await import('/src/systems/HarborSystem.js');
    const { regionalExport } = await import('/src/systems/TownStatus.js');

    // Tüm kaynakları sıfırla, kontrollü stok kur
    for (const k of Object.keys(s.resources)) if (k !== 'gold') s.resources[k] = 0;
    s.resources.cowCheese = 30;
    s.resources.pastirma = 5;
    s.resources.wood = 150;

    const preview = cratePreview(s);
    const expectedCheese = Math.min(EXPORT.crate.perResource, 30 - crateKeepOf('cowCheese'));
    const expectedWood = Math.min(EXPORT.crate.perResource, 150 - EXPORT.crate.minStock);
    check(
      'ECO-06: 30 peynir + 5 pastırma → sandık 20 peynir koyar, pastırmayı koymaz',
      preview.cowCheese === expectedCheese && expectedCheese === 20 && preview.pastirma === undefined,
      `preview=${JSON.stringify(preview)} keep=${crateKeepOf('cowCheese')}/${crateKeepOf('pastirma')}`
    );
    check(
      'ECO-06: 150 odunda sandık eskisi gibi 40 (min(perResource, 150 - minStock))',
      preview.wood === expectedWood && expectedWood === Math.min(EXPORT.crate.perResource, 150 - EXPORT.crate.minStock),
      `wood=${preview.wood} beklenen=${expectedWood}`
    );

    // Otomatik fazlalık ihracatı eşikleri değişmedi
    const excess = exportExcess(s, EXPORT.thresholds[1]); // 250
    check(
      'ECO-06: otomatik fazlalık ihracatı değerli mallara dokunmaz (30 peynir 250 eşiğinde gitmez)',
      excess.cowCheese === undefined && EXPORT.thresholds.join(',') === ',250,400,550',
      `excess=${JSON.stringify(excess)}`
    );

    // Mahzendeki şarap fıçıları sandığa girmez; yalnız depodaki şarap/yıllanmış şarap girer
    s.town.tier = 3;
    sim.give({ wood: 500, stone: 500, iron: 200, gold: 1000 });
    const winery = sim.place('winery', { instant: true });
    const harbor = sim.place('harbor', { instant: true, maxRadius: 40 });
    if (winery) {
      winery.cellar.casks = [1, 1, 1, 1, 1]; // 5 fıçı mahzende
    }
    for (const k of Object.keys(s.resources)) if (k !== 'gold') s.resources[k] = 0;
    s.resources.wine = 15; // depoda 15 → 5 sandığa gider, mahzen 5 fıçı kalır
    s.resources.agedWine = 12; // depoda 12 → 2 sandığa gider
    check('ECO-06 kurulum: liman ve şaraphane kuruldu', Boolean(harbor && winery), `harbor=${Boolean(harbor)} winery=${Boolean(winery)}`);

    if (harbor && winery) {
      const casksBefore = winery.cellar.casks.length;
      const takenWine = scene.harbor.prepareCrate(harbor.id);
      check(
        'ECO-06: mahzendeki şarap fıçıları sandığa girmez, yalnız depodaki şarap / yıllanmış şarap gider',
        takenWine?.wine === 15 - crateKeepOf('wine') && takenWine?.agedWine === 12 - crateKeepOf('agedWine') && winery.cellar.casks.length === casksBefore && s.resources.wine === crateKeepOf('wine'),
        `taken=${JSON.stringify(takenWine)} casks=${winery.cellar.casks.length} depoda=${s.resources.wine}`
      );
      harbor.crate = null; // temiz başlangıç
    }

    // Sandıkla giden peynir state.trade.exported'a yazılır ve regionalExport'u artırır
    if (harbor) {
      harbor.exportThreshold = null; // yalnız sandık gitsin
      for (const k of Object.keys(s.resources)) if (k !== 'gold') s.resources[k] = 0;
      s.resources.cowCheese = 30;
      s.resources.pastirma = 5;

      // Liman paneli sandık önizlemesi ve Mallar penceresi satış satırı
      game.events.emit('ui:selectBuilding', harbor.id);
      game.render(0);
      const harborText = document.querySelector('.building-harbor')?.textContent ?? '';
      const previewIcons = [...document.querySelectorAll('.building-harbor .build-costs .build-cost')].map((n) => n.textContent.trim());
      check(
        'ECO-06 UI: liman paneli sandık önizlemesi 20 peyniri ve 10 kuralını gösterir',
        previewIcons.includes('20') && harborText.includes(`değerli mallardan ${crateKeepOf('cowCheese')} birim kasabada kalır`),
        `icons=${JSON.stringify(previewIcons)}`
      );

      game.events.emit('ui:openGoods', { resource: 'cowCheese' });
      game.render(0);
      const cheeseText = document.querySelector('.goods-detail')?.textContent ?? '';
      game.events.emit('ui:openGoods', { resource: 'wood' });
      game.render(0);
      const woodText = document.querySelector('.goods-detail')?.textContent ?? '';
      game.events.emit('ui:toggleGoods');
      check(
        'ECO-06 UI: Mallar penceresi değerli malda sandık kuralını gösterir, temel malda göstermez',
        cheeseText.includes(`İhracat sandığıyla satılır; ${crateKeepOf('cowCheese')} birim kasabada kalır`) && !woodText.includes('İhracat sandığıyla satılır'),
        `cheese=${cheeseText.slice(-140)}`
      );

      const regBefore = regionalExport(s);
      const taken = scene.harbor.prepareCrate(harbor.id);
      // Tekneyi hemen yola çıkarıp rıhtımdan ayrılana dek ilerlet
      while (s.time.hour < 8 || s.time.hour >= 16) sim.step(S);
      s.trade.nextBoatAt = s.totalMinutes;
      let guard = 0;
      while ((s.trade.exported.cowCheese ?? 0) === 0 && guard++ < 30) sim.step(Math.round(S * 0.5));
      const regAfter = regionalExport(s);
      const expectedGain = taken.cowCheese * EXPORT.values.cowCheese;
      check(
        'ECO-06: sandıkla satılan peynir state.trade.exported ve regionalExport\'u artırır',
        taken?.cowCheese === 20 && (s.trade.exported.cowCheese ?? 0) === 20 && regAfter - regBefore === expectedGain,
        `exported=${s.trade.exported.cowCheese} regional=${regBefore}->${regAfter} (+${expectedGain})`
      );
    }

    // ECO-05: her ithalat paketi fiyatı >= içeriğinin liman değeri
    const parity = Object.entries(IMPORTS).map(([k, d]) => {
      const val = Object.entries(d.get).reduce((sum, [r, q]) => sum + q * (EXPORT.values[r] ?? 0), 0);
      return { k, price: d.give.gold ?? 0, val };
    });
    check(
      'ECO-05: her ithalat paketinin altın fiyatı içeriğinin liman değerine eşit ya da üstünde',
      parity.length > 0 && parity.every((p) => p.price >= p.val),
      parity.map((p) => `${p.k}:${p.price}≥${p.val}`).join(' ')
    );

    return out;
  }, STEPS_PER_HOUR);
  results.push(...out);
  allErrors.push(...errors);
  await browser.close();
}

const ok = report(allErrors);
process.exit(ok ? 0 : 1);
