// (40.6) Aşama 40.1-40.5 arayüz ekran görüntüleri (1280x720 ve dar 800x720, deviceScaleFactor 1).
// Çıktı: docs/playtest/img40/
// Kullanım: node tools/sim/shots40.mjs [--seed 42] [--out docs/playtest/img40]
import fs from 'fs';
import { openGame, parseArgs } from './lib.mjs';

const { options } = parseArgs();
const out = options.out ?? 'docs/playtest/img40';
const seed = Number(options.seed ?? 42);
fs.mkdirSync(out, { recursive: true });

const { browser, page, errors } = await openGame({
  seed,
  stopLoop: false,
  viewport: { width: 1280, height: 720 },
});
const wait = (ms) => page.waitForTimeout(ms);
const shot = async (name) => {
  await wait(350);
  await page.screenshot({ path: `${out}/${name}.png` });
  console.log(`${out}/${name}.png`);
};

// Temel sahneyi hazırla: Yıl 2 (Gün 18), Gelişmiş Şehir (4), ilgili yapılar ve durumlar
const ids = await page.evaluate(async () => {
  const { game, sim } = window;
  const sc = game.scenes.current;
  const s = game.state;
  s.guide = { done: [], off: true };
  s.time.day = 18; // Yıl 2 (Bağ ve Mandıra Yılı)
  s.time.hour = 11;
  s.weather.cloud = 0;
  s.town.tier = 4;
  sim.give({ wood: 900, stone: 700, iron: 150, wool: 150, food: 200, bread: 80, gold: 450, wine: 20, cowCheese: 20, cloth: 15, sherbet: 10 });

  const placeDone = (type, near = null) => {
    let spot = null;
    if (near) {
      for (let r = 1; r <= 6 && !spot; r++) {
        for (let dy = -r; dy <= r && !spot; dy++) {
          for (let dx = -r; dx <= r && !spot; dx++) {
            if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
            if (sc.construction.checkPlacement(type, near.tileX + dx, near.tileY + dy).ok) {
              spot = { x: near.tileX + dx, y: near.tileY + dy };
            }
          }
        }
      }
    }
    spot = spot ?? sim.findSpot(type, 45);
    if (!spot) return null;
    const placed = sc.construction.placeSite(type, spot.x, spot.y, { quiet: true });
    if (!placed?.ok) return null;
    const b = placed.building;
    const job = sc.jobs.jobs.find((j) => j.buildingId === b.id);
    if (job) sc.jobs.cancel(job);
    sc.construction.complete(b);
    return b;
  };

  const workshop = s.buildings.find((b) => b.type === 'workshop' && b.functional) ?? placeDone('workshop');
  const townHall = s.buildings.find((b) => b.type === 'townHall' && b.functional) ?? placeDone('townHall');
  const harbor = s.buildings.find((b) => b.type === 'harbor' && b.functional) ?? placeDone('harbor');
  const tradingPost = s.buildings.find((b) => b.type === 'tradingPost' && b.functional) ?? placeDone('tradingPost');
  const garden = s.buildings.find((b) => b.type === 'garden' && b.functional) ?? placeDone('garden');
  const mill = placeDone('mill', garden) ?? s.buildings.find((b) => b.type === 'mill' && b.functional);
  const ironMine = s.buildings.find((b) => b.type === 'ironMine' && b.functional) ?? placeDone('ironMine');
  const guardTower = s.buildings.find((b) => b.type === 'guardTower' && b.functional) ?? placeDone('guardTower');

  // 01 & 02: Bir sakine 3 ekipman tak ve farklı eskime evreleri ver (Sağlam / Yıpranıyor / Eskimek üzere)
  const adult = s.characters.find((c) => !c.isChild && !c.role);
  adult.equipment = { tool: 'sturdyTool', clothing: 'winterCoat', bag: 'backpack' };
  adult.equipmentWear = { tool: 2, clothing: 7.5, bag: 19.5 }; // Sağlam, Yıpranıyor, Eskimek üzere
  // İkinci sakine de eskimek üzere alet ver (Atölyede "2 ekipman eskimek üzere")
  const adult2 = s.characters.find((c) => !c.isChild && !c.role && c.id !== adult.id);
  if (adult2) {
    adult2.equipment = { tool: 'sturdyTool', clothing: null, bag: null };
    adult2.equipmentWear = { tool: 21.5 };
  }

  // 05: Bakım ödendi durumu (townHall ve harbor için)
  s.upkeep = { day: 18, unpaid: [] };

  // 06: Gelişmiş Şehir refah dökümünde Sofra/Han akışı çarpanı < 1 olsun
  s.stats.dietToday = ['grain'];
  s.stats.dietYesterday = ['grain'];
  s.resources.cloth = 0;
  s.resources.sherbet = 0;
  // Kalıcı refah bonusu da olsun ki çarpan görünsün
  s.luxury.relics = { goldenAstrolabe: 1 };

  // 10: Tarihçe Kütüğü için bitmiş 1 zincir + Dünya İzi ve bekleyen/süren zincirler
  s.storyArcs = {
    current: { id: 'guild', chapter: 1, dueDay: 24, choices: ['regulate'] },
    done: { famine: { day: 17, choices: ['share', 'shelter'], trace: 'refugeeHaven' } },
    nextAllowedDay: 21,
  };

  return {
    adultId: adult.id,
    workshopId: workshop?.id ?? null,
    townHallId: townHall?.id ?? null,
    harborId: harbor?.id ?? null,
    tradingPostId: tradingPost?.id ?? null,
    gardenPos: garden ? { x: garden.tileX, y: garden.tileY } : null,
    millId: mill?.id ?? null,
    ironMinePos: ironMine ? { x: ironMine.tileX, y: ironMine.tileY } : null,
    guardTowerId: guardTower?.id ?? null,
  };
});

// 01: Sakin kartı > Hayat sekmesi (Sağlam / Yıpranıyor / Eskimek üzere)
await page.evaluate((id) => {
  window.game.events.emit('ui:selectCharacter', id);
}, ids.adultId);
await wait(300);
await page.evaluate(() => {
  const tabs = [...document.querySelectorAll('.char-tab, [data-tab]')];
  const lifeTab = tabs.find((t) => t.dataset.tab === 'life' || /Hayat/i.test(t.textContent ?? ''));
  if (lifeTab) lifeTab.click();
});
await shot('01-sakin-hayat-ekipman');
await page.setViewportSize({ width: 800, height: 720 });
await shot('01-dar-sakin-hayat');
await page.setViewportSize({ width: 1280, height: 720 });
await page.keyboard.press('Escape');
await wait(150);

// 02: Zanaat Atölyesi paneli ("N ekipman eskimek üzere")
await page.evaluate((id) => {
  window.game.events.emit('ui:selectBuilding', id);
}, ids.workshopId);
await shot('02-atolye-eskimek-uzere');
await page.keyboard.press('Escape');
await wait(150);

// 03: Mallar penceresi: Yılın Piyasası satırı (yıl 2+) ve ipucu
await page.evaluate(() => {
  const btn = document.querySelector('#btn-goods, [data-panel="goods"]');
  if (btn) btn.click();
  else window.game.events.emit('ui:toggleGoods');
});
await wait(250);
await page.evaluate(() => {
  const el = document.querySelector('.goods-market-cycle, .market-cycle-line');
  if (el) el.scrollIntoView({ block: 'nearest' });
});
await shot('03-mallar-yilin-piyasasi');
await page.setViewportSize({ width: 800, height: 720 });
await shot('03-dar-mallar-piyasa');
await page.setViewportSize({ width: 1280, height: 720 });
await page.keyboard.press('Escape');
await wait(150);

// 04: Büyük Ticaret Limanı ve Ticaret İskelesi paneli: dönem satırı
if (ids.harborId) {
  await page.evaluate((id) => {
    window.game.events.emit('ui:selectBuilding', id);
  }, ids.harborId);
  await shot('04a-liman-piyasa');
  await page.keyboard.press('Escape');
  await wait(150);
}
if (ids.tradingPostId) {
  await page.evaluate((id) => {
    window.game.events.emit('ui:selectBuilding', id);
  }, ids.tradingPostId);
  await shot('04b-iskele-piyasa');
  await page.keyboard.press('Escape');
  await wait(150);
}

// 05: Altın ipucu + yapı panelinde bakım satırı (ödendi ve ödenemedi)
const goldTipText = await page.evaluate(() => {
  const goldEl = document.querySelector('[data-resource="gold"], .res-gold, #res-gold');
  return goldEl?.title ?? '';
});
console.log('Altın ipucu:', goldTipText.replace(/\n/g, ' | '));
if (ids.guardTowerId) {
  const scrollUpkeep = () => page.evaluate(() => {
    const bp = document.querySelector('.building-panel');
    if (bp) bp.scrollTop = bp.scrollHeight;
  });
  await page.evaluate((id) => {
    window.game.state.upkeep = { day: 18, unpaid: [] };
    window.game.events.emit('ui:selectBuilding', id);
  }, ids.guardTowerId);
  await wait(250);
  await scrollUpkeep();
  await shot('05a-bakim-odendi');
  await page.evaluate((id) => {
    window.game.state.upkeep = { day: 18, unpaid: ['guardTower'] };
    window.game.events.emit('ui:selectBuilding', null);
    window.game.events.emit('ui:selectBuilding', id);
  }, ids.guardTowerId);
  await wait(250);
  await scrollUpkeep();
  await shot('05b-bakim-odenemedi');
  await page.keyboard.press('Escape');
  await wait(150);
}

// 06: Halk ve Krallık > Refah dökümü: Sofra/Han akışı satırı (çarpan < 1)
await page.evaluate(() => {
  window.game.events.emit('ui:openCivic', { card: 'welfare' });
});
await wait(300);
await shot('06-halk-refah-beklenti');
await page.setViewportSize({ width: 800, height: 720 });
await shot('06-dar-halk-refah');
await page.setViewportSize({ width: 1280, height: 720 });
await page.keyboard.press('Escape');
await wait(150);

// 07: İnşa ve Taşı önizlemesi: sinerji ipucu (Bahçe yanında Değirmen; Maden yanında Ev)
await page.evaluate(() => window.sim.give({ wood: 500, stone: 400, iron: 100 }));
const focusTile = async (tx, ty, zoom = 2.5) => {
  await page.evaluate(({ tx, ty, zoom }) => {
    const sc = window.game.scenes.current;
    sc.camera.zoom = zoom;
    sc.camera.centerOn((tx + 1) * 16, (ty + 1) * 16, window.game.renderer.width, window.game.renderer.height);
  }, { tx, ty, zoom });
  await wait(250);
  return page.evaluate(({ tx, ty }) => {
    const c = window.game.scenes.current.camera;
    return { sx: (tx * 16 + 8 - c.x) * c.zoom, sy: (ty * 16 + 8 - c.y) * c.zoom };
  }, { tx, ty });
};

if (ids.gardenPos) {
  const spot = await page.evaluate(async (gp) => {
    const sc = window.game.scenes.current;
    const { previewHint } = await import('/src/systems/Synergy.js');
    for (let r = 1; r <= 7; r++) {
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          const x = gp.x + dx;
          const y = gp.y + dy;
          if (sc.construction.checkPlacement('mill', x, y).ok && previewHint(window.game.state.buildings, 'mill', x, y)) {
            return { x, y };
          }
        }
      }
    }
    return null;
  }, ids.gardenPos);
  if (spot) {
    await page.evaluate(() => window.game.events.emit('ui:setTool', { tool: 'build', buildType: 'mill' }));
    const p = await focusTile(spot.x, spot.y);
    await page.mouse.move(p.sx, p.sy);
    await wait(250);
    await shot('07a-onizleme-sinerji-degirmen');
    await page.keyboard.press('Escape');
    await wait(150);
  }
}

if (ids.ironMinePos) {
  const spot = await page.evaluate(async (mp) => {
    const sc = window.game.scenes.current;
    const { previewHint } = await import('/src/systems/Synergy.js');
    for (let r = 1; r <= 6; r++) {
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          const x = mp.x + dx;
          const y = mp.y + dy;
          if (sc.construction.checkPlacement('cabin', x, y).ok && previewHint(window.game.state.buildings, 'cabin', x, y)) {
            return { x, y };
          }
        }
      }
    }
    return null;
  }, ids.ironMinePos);
  if (spot) {
    await page.evaluate(() => window.game.events.emit('ui:setTool', { tool: 'build', buildType: 'cabin' }));
    const p = await focusTile(spot.x, spot.y);
    await page.mouse.move(p.sx, p.sy);
    await wait(250);
    await shot('07b-onizleme-maden-evi');
    await page.keyboard.press('Escape');
    await wait(150);
  }
}

// 08: Yapı Bilgi Paneli: "Komşuluk: +%15" satırı
if (ids.millId) {
  await page.evaluate((id) => {
    window.game.events.emit('ui:selectBuilding', id);
  }, ids.millId);
  await shot('08-panel-komsuluk-sinerji');
  await page.keyboard.press('Escape');
  await wait(150);
}

// 09: Karar penceresi: hikâye bölümü ("Bölüm 1/3 · ...") ve bir final
await page.evaluate(async () => {
  const sc = window.game.scenes.current;
  const { arcChapterDef } = await import('/src/systems/StoryArcs.js');
  const def1 = arcChapterDef('famine', 0);
  sc.dilemmas.openArcChapter('famine', 0, null, def1);
});
await shot('09a-hikaye-bolum1');
await page.setViewportSize({ width: 800, height: 720 });
await shot('09a-dar-hikaye-bolum1');
await page.setViewportSize({ width: 1280, height: 720 });

await page.evaluate(async () => {
  const sc = window.game.scenes.current;
  window.game.state.dilemma.active = null;
  const { arcChapterDef } = await import('/src/systems/StoryArcs.js');
  const def3 = arcChapterDef('famine', 2, 'refugeeHaven');
  sc.dilemmas.openArcChapter('famine', 2, 'refugeeHaven', def3);
});
await shot('09b-hikaye-final');
await page.evaluate(() => {
  window.game.state.dilemma.active = null;
  window.game.events.emit('time:setPaused', false);
});
await wait(200);

// 10: Tarihçe Kütüğü: biten ve bekleyen zincir satırları, Dünya İzi
await page.evaluate(() => {
  const btn = document.querySelector('#btn-stats, [data-panel="stats"]');
  if (btn) btn.click();
  else window.game.events.emit('ui:toggleStats');
});
await wait(250);
await page.evaluate(() => {
  const tabs = [...document.querySelectorAll('.stats-tab, [data-tab]')];
  const chTab = tabs.find((t) => t.dataset.tab === 'chronicle' || /Tarihçe/i.test(t.textContent ?? ''));
  if (chTab) chTab.click();
});
await wait(250);
await page.evaluate(() => {
  const last = document.querySelector('.chronicle-entry:last-child');
  if (last) last.scrollIntoView({ block: 'end' });
});
await shot('10-tarihce-kutugu');
await page.setViewportSize({ width: 800, height: 720 });
await page.evaluate(() => {
  const last = document.querySelector('.chronicle-entry:last-child');
  if (last) last.scrollIntoView({ block: 'end' });
});
await shot('10-dar-tarihce-kutugu');

console.log(errors.length ? errors.join('\n') : 'sayfa hatası yok');
await browser.close();
