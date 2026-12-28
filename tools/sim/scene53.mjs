// (53) Şenlik sahnesi testlerinin ve görüntülerinin ortak hazırlığı ((54) season: hangi mevsimin şenliği): istenen nüfusta (her yaş ve huydan) bir kasaba kurar ve şenliği başlatır.
// Eski kodda da çalışır (yalnızca var olan sistemleri kullanır). cramped: dolu kasabalardaki gibi dar meydan. Kullanım: await festivalTown(page, { people: 37, venue: 'fountain', golden: false })
import { openGame } from './lib.mjs';

// (54.1) Açık sayfa havuzu: her senaryo tarayıcıyı ve 490 modülü baştan açmasın. openTownPage, openGame({ seed: 5 }) gibi kullanılır; browser.close()
// sayfayı havuza bırakır, sıradaki senaryo aynı sayfada boş oyunun kaydı yüklenerek (sahne ve bütün sistemler yeniden kurulur) başlar.
const idle = [];
// view: sahnenin 20 x 12 karoluk penceresi 3 kat yakınlıkta sığar. fresh: havuzu kullanmaz, oyunu gerçekten baştan açar (ihtiyaçların ilk
// saatlerini karşılaştıran denge denetimleri; yeni açılan ve kayıttan yüklenen kasabada sakinler şenliğe başka sırayla gelir).
export async function openTownPage({ view = [1000, 640], fresh = process.env.LMGAME_NOPOOL === '1' } = {}) {
  if (fresh) return openGame({ seed: 5, viewport: { width: view[0], height: view[1] } });
  const slot = idle.pop() ?? (await openSlot());
  if (String(slot.view) !== String(view)) {
    await slot.page.setViewportSize({ width: view[0], height: view[1] });
    await slot.page.waitForFunction((w) => window.innerWidth === w && game.renderer.width === w, view[0]);
    slot.view = view;
  }
  const errors = [];
  slot.sink = errors;
  // İlk kullanımda da yüklenir: bütün senaryolar aynı yoldan, birebir aynı durumdan başlasın
  await slot.page.evaluate(() => {
    for (const k of Object.keys(window)) if (k.startsWith('__') && k !== '__blank' && !(k in window.__own)) delete window[k];
    delete window.fest;
    delete window.probe;
    localStorage.setItem('lmgame.save.v2', window.__blank);
    window.game.events.emit('ui:load');
    Object.assign(window.game.state.time, { paused: false, speed: 4 });
  });
  return { page: slot.page, errors, browser: { close: async () => { idle.push(slot); } } };
}

async function openSlot() {
  const { page } = await openGame({ seed: 5, viewport: { width: 1000, height: 640 } });
  const slot = { page, sink: [], view: [1000, 640] };
  page.on('pageerror', (e) => slot.sink.push(String(e.stack ?? e)));
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') slot.sink.push(`[${m.type()}] ${m.text()}`); });
  await page.evaluate(async () => {
    const { CONFIG } = await import('/src/config.js');
    window.__own = Object.fromEntries(Object.keys(window).filter((k) => k.startsWith('__')).map((k) => [k, 1]));
    window.__own.__own = 1;
    window.__blank = JSON.stringify({ ...game.scenes.current.saves.snapshot(), version: CONFIG.SAVE_VERSION, savedAt: Date.now() });
  });
  return slot;
}

export async function festivalTown(page, { people = 12, venue = 'fountain', golden = false, evening = false, cramped = false, season = 'spring' } = {}) {
  return page.evaluate(async ({ people, venue, golden, evening, cramped, season }) => {
    const { sim, game } = window;
    const st = () => game.state;
    const sc = () => game.scenes.current;
    const world = sc().world;
    const { FAIR } = await import('/src/data/fair.js');
    st().dilemma.nextDay = 1e6;
    st().events.merchant && (st().events.merchant.nextDay = 1e6);
    sim.give({ wood: 9999, stone: 9999, food: 9999, gold: 9999, bread: 999 });
    if (people > 14) sim.unlockAllParcels();
    // Sıkışık meydan: çeşmenin çevresinde (2-3 karo) banklar ve saksılar, 3-4 karo ötede evler; aralarda dar sokaklar kalır
    if (cramped) {
      const f = world.getCompleted('fountain')[0];
      const put = (type, x, y) => {
        if (!sc().construction.checkPlacement(type, x, y).ok) return;
        const res = sc().construction.placeSite(type, x, y);
        const job = sc().jobs.jobs.find((j) => j.buildingId === res.building?.id);
        if (job) sc().jobs.cancel(job);
        if (res.building) sc().construction.complete(res.building);
      };
      for (const [dx, dy] of [[-6, -5], [-3, -6], [1, -6], [5, -5], [-6, -1], [-6, 3], [5, 4], [2, 5], [-3, 5], [8, -5], [8, 4]]) put('cabin', f.tileX + dx, f.tileY + dy);
      for (const [dx, dy] of [[-2, -2], [3, -2], [-2, 3], [3, 3], [0, -3]]) put('bench', f.tileX + dx, f.tileY + dy);
      for (const [dx, dy] of [[-3, -1], [-3, 0], [-3, 1], [-3, 2], [1, -3]]) put('planter', f.tileX + dx, f.tileY + dy);
    }
    let guard = 0;
    while (st().characters.filter((c) => !c.role).length < people && guard++ < 400) {
      if (!sc().population.findHome()) {
        // Evler meydanın biraz dışında (9-26 karo): şenlik alanı gerçek bir meydan kadar açık kalsın
        let spot = null;
        const plaza = world.landmarks.plaza;
        for (let r = 9; r <= 26 && !spot; r++) for (let dy = -r; dy <= r && !spot; dy++) for (let dx = -r; dx <= r && !spot; dx++) if (Math.max(Math.abs(dx), Math.abs(dy)) === r && sc().construction.checkPlacement('cabin', plaza.centerX + dx, plaza.centerY + dy).ok) spot = { x: plaza.centerX + dx, y: plaza.centerY + dy };
        const res = spot && sc().construction.placeSite('cabin', spot.x, spot.y);
        if (!res?.ok) break;
        const job = sc().jobs.jobs.find((j) => j.buildingId === res.building.id);
        if (job) sc().jobs.cancel(job);
        sc().construction.complete(res.building);
        continue;
      }
      sc().population.spawnNewcomer(0);
    }
    while (st().characters.length > people) st().characters.pop();
    // Her yaş ve huydan: 5'te 1 çocuk, 8'de 1 bilge, 7'de 1 genç; içe kapanık, huysuz, obur, neşeli, sosyal
    const traits = [['cheerful'], ['introvert'], ['socialButterfly'], ['grumpy'], ['glutton'], ['hardworking'], ['natureLover'], ['cheerful', 'glutton'], ['nightOwl']];
    st().characters.forEach((c, i) => {
      c.traits = traits[i % traits.length];
      c.newcomer = false;
      if (i % 5 === 4) { c.growsUpAt = 1e7; c.age = 9; c.ageInDays = 30; c.lifeStage = 'child'; c.partnerId = null; c.married = false; }
      else if (i % 8 === 6) { c.lifeStage = 'elder'; c.age = 71; }
      else if (i % 7 === 5) c.lifeStage = 'youth';
      c.profile = c.buildProfile();
    });
    const adults = st().characters.filter((c) => !c.isChild && c.lifeStage !== 'youth');
    for (const c of adults) if (c.partnerId === null) {
      const o = adults.find((x) => x !== c && x.partnerId === null && x.id !== c.id);
      if (!o || (c.id + o.id) % 3 === 0) continue;
      c.partnerId = o.id; o.partnerId = c.id; c.married = o.married = true;
      sc().relationships.set(c, o, 80);
    }
    // birkaç dostluk (kuralla): komşu sıradakiler
    st().characters.forEach((c, i, all) => { for (const k of [1, 3]) { const o = all[(i + k) % all.length]; if (o !== c && o.partnerId !== c.id) sc().relationships.set(c, o, 15 + ((c.id * 7 + o.id * 3) % 55)); } });
    if (venue !== 'fountain') for (const b of world.getCompleted('fountain')) b.damaged = true; // yer seçici sıradakine geçer
    if (venue === 'inn') { for (const b of world.getCompleted('campfire')) b.damaged = true; if (!world.getCompleted('inn').length) sim.place('inn'); }
    if (venue === 'fishingPier' && !world.getCompleted('fishingPier').length) sim.place('fishingPier'); // (54) kıyıdaki yaz şenliği
    if (golden) st().goldenAge.since = { day: 1, hour: 8, minute: 0 };
    // Yeni gelenler harita kenarında doğar: herkes meydanın 5-18 karo çevresine yerleşir (iş çıkışı gibi)
    const near = [];
    const pz = world.landmarks.plaza;
    for (let y = pz.centerY - 18; y <= pz.centerY + 18; y++) for (let x = pz.centerX - 18; x <= pz.centerX + 18; x++) if (Math.max(Math.abs(x - pz.centerX), Math.abs(y - pz.centerY)) >= 5 && world.map.isWalkable(x, y) && world.isReachable(x, y)) near.push({ x, y });
    st().characters.forEach((c, i) => { const p = world.standPoint(...Object.values(near[(i * 97) % near.length])); c.x = p.x; c.y = p.y; });
    const T = st().time;
    const calm = () => { for (const c of st().characters) { c.needs.hunger = Math.max(c.needs.hunger, 70); c.needs.energy = Math.max(c.needs.energy, 75); c.needs.fun = Math.max(c.needs.fun, 60); c.illness = null; } st().weather.rain = 0; };
    window.fest = {
      venue: () => world.getBuilding(st().events.festival.venueId),
      calm,
      /** perde oranına ilerler (0..1) */
      to(share) { const run = st().festivalScene?.run ?? window.fest.span; const goal = run.s + (run.e - run.s) * share; let n = 0; while (st().totalMinutes < goal && n++ < 20000) game.update(1 / 60); },
      center(zoom = 3) { const v = window.fest.venue() ?? world.getCompleted('fountain')[0]; const cam = sc().camera; cam.zoom = zoom; cam.centerOn(v.x + v.width / 2, v.y + v.height / 2, innerWidth, innerHeight); },
    };
    const start = golden ? FAIR.partyHour : evening ? 19 : 15;
    // Mevsimin son günü (akşam şenliği için sıradan bir gün) başlangıç saatinin hemen öncesine
    const { getSeason } = await import('/src/data/seasons.js');
    let day = evening ? 3 : 1;
    while (!evening && (getSeason(day).key !== season || getSeason(day).dayOfSeason !== getSeason(day).daysInSeason)) day++;
    for (const c of st().characters) sc().behavior.endTask(c);
    T.day = day; T.hour = start - 1; T.minute = 0;
    calm();
    if (golden) { st().currentFestival = { type: season, day, phase: 'prep', participants: [] }; }
    else if (!evening) { sc().seasonFestivals.announce(); }
    else { st().events.festival.lastDay = -99; }
    for (const c of st().characters) { if (c.insideBuildingId) { world.getBuilding(c.insideBuildingId)?.occupants.delete(c.id); c.insideBuildingId = null; c.visible = true; c.pose = 'stand'; } }
    let n = 0;
    while (!st().events.festival.active && n++ < 600) game.update(1 / 60);
    const f = st().events.festival;
    window.fest.span = { s: st().totalMinutes, e: f.endsAt };
    return { active: f.active, theme: f.theme, venue: window.fest.venue()?.type, people: st().characters.length, start: st().totalMinutes, end: f.endsAt, day };
  }, { people, venue, golden, evening, cramped, season });
}
