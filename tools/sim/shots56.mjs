// (56) docs/playtest/img56 görüntüleri: her mahalle sahnesi gerçek kayıtta kurulur, asıl olayın ortasında yakından çekilir.
// Bildirim ve kartlar gizlenir. Sunucu açık olmalı. Kullanım: node tools/sim/shots56.mjs [--only kids_story,mishap_same_bench] [--dir klasör]
import fs from 'fs';
import { openGame, parseArgs, STEPS_PER_HOUR } from './lib.mjs';

const { options } = parseArgs();
const dir = options.dir ?? 'docs/playtest/img56';
const only = options.only ? String(options.only).split(',') : null;
const takvim = JSON.parse(fs.readFileSync(new URL('./fixtures/save-v42-takvim.json', import.meta.url), 'utf8'));

// [sahne, başlangıçtan sonra oyun saati, hava, kış]
const PLAN = [
  ['kids_hopscotch', 12.8, 'sunny'], ['kids_hide', 12.8, 'sunny'], ['kids_tag', 12.8, 'sunny'], ['kids_jumprope', 12.8, 'sunny'],
  ['kids_kite', 12.8, 'sunny'], ['kids_puddles', 12.8, 'rain-then-sunny'], ['kids_snow', 12.8, 'sunny', true], ['kids_story', 14.5, 'sunny', true],
  ['neigh_porch_tea', 15, 'sunny'], ['neigh_sweep', 15, 'sunny'], ['neigh_musician', 15, 'sunny'], ['neigh_bread_gift', 15, 'sunny'],
  ['neigh_soup_sick', 15, 'sunny'], ['neigh_masterwork', 15, 'sunny'], ['neigh_stargaze', 20, 'sunny'], ['neigh_reconcile', 14.5, 'sunny'],
  ['mishap_spill', 15, 'sunny'], ['mishap_cat_stuck', 15, 'sunny'], ['mishap_escape_animal', 15, 'sunny'], ['mishap_laundry_rain', 15, 'rainy'],
  ['mishap_wind_hat', 15, 'sunny'], ['mishap_same_bench', 15, 'sunny'],
];

const { browser, page, errors } = await openGame({ seed: 42, viewport: { width: 640, height: 420 } });
await page.addStyleTag({ content: '#ui-layer { display: none !important; }' });

for (const [index, [key, hours, weather, winter]] of PLAN.entries()) {
  if (only && !only.includes(key)) continue;
  const info = await page.evaluate(async ({ raw, key, hours, weather, winter, sph }) => {
    const M = await import('/src/systems/Mahalle.js');
    const tick = (n) => { for (let i = 0; i < n; i++) { game.state.time.paused = false; game.update(1 / 60); } };
    game.state.restore(raw);
    if (!winter) game.state.calendar = { offset: 14 };
    game.scenes.switchTo('town');
    const sc = game.scenes.current;
    game.state.time.speed = 4;
    tick(Math.round(hours * sph));
    if (weather === 'rain-then-sunny') { sc.weather.force('rainy'); game.state.weather.rain = 0.8; tick(1); }
    sc.weather.force(weather === 'rainy' ? 'rainy' : 'sunny');
    game.state.weather.rain = weather === 'rainy' ? 0.8 : 0;
    game.state.weather.cloud = weather === 'rainy' ? 0.9 : 0;
    const clear = () => {
      sc.mahalle.dissolveAll('setup');
      sc.mahalle.typeCountToday.clear();
      sc.mahalle.personCountToday.clear();
      for (const c of sc.world.characters) c._inTalk = false;
      if (sc.talk?.active) sc.talk.active.length = 0;
    };
    clear();
    const free = () => sc.world.characters.filter((c) => M.isEligibleForMahalle(game.state, c, game.state.time.hour, M.neededGameMinutes(4), 0));
    // Sahnenin gerçek şartı
    if (key.startsWith('kids_')) {
      for (const c of sc.world.characters.filter((x) => x.isChild && x.visible && (x.insideBuildingId ?? null) === null)) {
        c.needs.hunger = 100;
        c.needs.energy = 100;
        sc.world.releaseAll(c.id);
        c.clearPath();
        c.task = null;
      }
    }
    // Sahnenin şartı boş bir bank: oturanlar kalkar
    if (key === 'mishap_same_bench') {
      for (const c of sc.world.characters.filter((x) => x.task?.activity === 'bench')) {
        sc.world.releaseAll(c.id);
        c.clearPath();
        c.task = null;
        c.pose = 'stand';
      }
    }
    // Ekmeğin şartı yeni gelen biri: bir sakine bugünün göç anısı verilir
    if (key === 'neigh_bread_gift') {
      const c = free().find((x) => !x.isChild);
      if (c) c.memories = [{ day: game.state.time.day, hour: 9, text: 'Kasabaya göçmen olarak katıldı', icon: 'heart', kind: 'arrival' }, ...(c.memories ?? []).filter((m) => m.kind !== 'arrival')];
      if (game.state.mahalle) delete game.state.mahalle.bread;
    }
    if (key === 'neigh_soup_sick') sc.health.fallIll(sc.world.characters.find((c) => !c.isChild && !c.role && !c.away && c.homeId !== null));
    if (key === 'neigh_masterwork') {
      const maker = free().find((c) => !c.isChild);
      const item = game.state.masterworks.items[0];
      game.state.masterworks.items = [{ ...(item ?? { type: 'stoneFigure' }), id: 99956, day: game.state.time.day, makerId: maker?.id }];
    }
    if (key === 'neigh_reconcile') {
      const [a, ...rest] = free().filter((c) => !c.isChild);
      const [b, med] = rest.sort((x, y) => Math.hypot(x.tileX - a.tileX, x.tileY - a.tileY) - Math.hypot(y.tileX - a.tileX, y.tileY - a.tileY));
      if (med) {
        sc.relationships.set(a, b, -28);
        sc.relationships.set(med, a, 35);
        sc.relationships.set(med, b, 35);
      }
    }
    game.state.time.speed = 1;
    const scene = sc.mahalle.tryStartScene({ hour: game.state.time.hour }, key);
    if (!scene) return null;
    let n = 0;
    while (scene.phase === 'gather' && sc.mahalle.active.includes(scene) && n++ < 1500) tick(1);
    // Asıl olayın ortasına, sahneden biri konuşurken
    while (sc.mahalle.active.includes(scene) && scene.phase === 'main' && scene.phaseReal < 4 && n++ < 3000) tick(1);
    const speaking = () => scene.members.some((m) => sc.world.getCharacter(m.id)?.speech?.mahalle === scene.id);
    while (sc.mahalle.active.includes(scene) && scene.phase === 'main' && !speaking() && scene.phaseReal < 7 && n++ < 3000) tick(1);
    const members = new Set(scene.members.map((m) => m.id));
    for (const c of game.state.characters) {
      if (!members.has(c.id)) { c.speech = null; c.bubble = null; }
    }
    sc.camera.zoom = 4;
    sc.camera.centerOn(scene.anchor.x * 16 + 8, scene.anchor.y * 16 + 2, innerWidth, innerHeight);
    game.render(0);
    return { phase: scene.phase, t: Math.round(scene.phaseReal * 10) / 10, roles: scene.members.map((m) => m.role) };
  }, { raw: takvim, key, hours, weather, winter: Boolean(winter), sph: STEPS_PER_HOUR });
  const name = `${String(index + 1).padStart(2, '0')}-${key}`;
  if (!info) console.log(`${name}: AÇILMADI`);
  else {
    await page.screenshot({ path: `${dir}/${name}.png` });
    console.log(`${name}: ${info.phase} ${info.t} sn · ${info.roles.join(', ')}`);
  }
}

// Telefon görünümü (dik ekran, arayüz açık)
if (!only || only.includes('telefon')) {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => document.querySelectorAll('style').forEach((s) => { if (s.textContent.includes('#ui-layer { display: none')) s.remove(); }));
  await page.evaluate(async ({ raw, sph }) => {
    const tick = (n) => { for (let i = 0; i < n; i++) { game.state.time.paused = false; game.update(1 / 60); } };
    game.state.restore(raw);
    game.state.calendar = { offset: 14 };
    game.scenes.switchTo('town');
    const sc = game.scenes.current;
    game.state.time.speed = 4;
    tick(Math.round(15 * sph));
    sc.weather.force('sunny');
    sc.mahalle.dissolveAll('setup');
    sc.mahalle.typeCountToday.clear();
    sc.mahalle.personCountToday.clear();
    game.state.time.speed = 1;
    const scene = sc.mahalle.tryStartScene({ hour: game.state.time.hour }, 'neigh_porch_tea');
    if (!scene) return;
    let n = 0;
    while (scene.phase !== 'close' && sc.mahalle.active.includes(scene) && !(scene.phase === 'main' && scene.phaseReal > 3) && n++ < 2000) tick(1);
    for (const card of [...sc.storyDirector.visible]) sc.storyDirector.dismiss(card.uid);
    document.head.append(Object.assign(document.createElement('style'), { textContent: '.resource-delta, .toast, .hint-card { display: none !important; }' }));
    sc.camera.zoom = 3;
    sc.camera.centerOn(scene.anchor.x * 16 + 8, scene.anchor.y * 16, innerWidth, innerHeight);
    game.render(0);
  }, { raw: takvim, sph: STEPS_PER_HOUR });
  await page.waitForTimeout(500);
  await page.evaluate(() => game.render(0));
  await page.screenshot({ path: `${dir}/23-telefon.png` });
  console.log('23-telefon');
}

if (errors.length) console.log('Sayfa hataları:', errors.slice(0, 5).join('\n'));
await browser.close();
