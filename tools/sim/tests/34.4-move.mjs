// Aşama 34.4 testi: yapı taşıma. Ev, iş yeri ve heykel taşınır (kimlik, sakinler, çalışanlar, stok, süs verisi korunur); bedel ve süre yarım;
// taşıma sürerken eski yapı çalışır; iptalde bedel döner; taşınamazlar nedenleriyle; yarım taşıma kaydet -> yükle; liman su kıyısı kuralı.
// Kullanım: node tools/sim/tests/34.4-move.mjs [--verbose]   ya da   node tools/sim/gate.mjs --quick --only 34.4
import { openGame, createChecks } from '../lib.mjs';

const { browser, page, errors } = await openGame({ seed: 5 });
const { results, report } = createChecks();

const out = await page.evaluate(async () => {
  const { sim, game } = window;
  const out = [];
  const check = (name, ok, detail = '') => out.push({ name, ok: Boolean(ok), detail });
  const { BUILDINGS } = await import('/src/data/buildings.js');
  const { Building } = await import('/src/entities/Building.js');
  const M = await import('/src/systems/Moving.js');
  const { MOVE_TEXT } = await import('/src/data/moving.js');
  const sc = () => game.scenes.current;
  const st = () => game.state;
  const cons = () => sc().construction;
  const have = (r) => st().resources[r];
  sim.give({ wood: 900, stone: 900, food: 900, gold: 900, iron: 200, wool: 100 });
  st().town.tier = 4; // heykel ve liman açık olsun

  /** Yapı için (taşıma kurallarıyla) uygun, uzak olmayan bir yer. */
  const findTarget = (b, minShift = 3) => {
    for (let r = minShift; r <= 20; r++) {
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
          const x = b.tileX + dx;
          const y = b.tileY + dy;
          if (cons().checkMove(b, x, y).ok) return { x, y };
        }
      }
    }
    return null;
  };
  const siteOf = (b) => st().buildings.find((x) => x.moveFor === b.id) ?? null;
  const finish = (b) => {
    // inşaatı bitir (sim.place ile aynı: iş silinir, şantiye tamamlanır)
    const site = siteOf(b);
    const job = sc().jobs.jobs.find((j) => j.buildingId === site.id);
    if (job) sc().jobs.cancel(job);
    cons().complete(site);
  };
  const costHalf = (type) => Object.fromEntries(Object.entries(BUILDINGS[type].cost).map(([r, v]) => [r, Math.ceil(v / 2)]));

  // --- 0. veri
  check('veri: bedel yarı (yukarı yuvarlanır), süre yarı', JSON.stringify(M.moveCost('cabin')) === JSON.stringify(costHalf('cabin')) && M.moveWork('cabin') === Math.ceil(BUILDINGS.cabin.buildWork / 2), JSON.stringify(M.moveCost('cabin')));
  const odd = Object.entries(BUILDINGS).find(([, d]) => d.buildable && Object.values(d.cost ?? {}).some((v) => v % 2 === 1));
  check('veri: tek sayılı maliyet yukarı yuvarlanır', odd && Object.entries(odd[1].cost).every(([r, v]) => M.moveCost(odd[0])[r] === Math.ceil(v / 2)), odd?.[0]);

  // --- 1. EV: başlangıç kulübesi (sakinleri var) taşınır
  const cabin = st().buildings.find((b) => b.type === 'cabin' && st().characters.some((c) => c.homeId === b.id));
  const cabinId = cabin.id;
  const residents = st().characters.filter((c) => c.homeId === cabinId).map((c) => c.id);
  const oldTile = { x: cabin.tileX, y: cabin.tileY };
  const tone = cabin.tone;
  const level = cabin.level;
  const target = findTarget(cabin);
  check('ev: uygun yeni yer bulundu', Boolean(target), JSON.stringify(target));
  const woodBefore = have('wood');
  const stoneBefore = have('stone');
  const half = M.moveCost('cabin');
  const res = cons().startMove(cabin, target.x, target.y);
  check('ev: taşıma başladı', res.ok, res.reason);
  const site = siteOf(cabin);
  check('ev: bedel peşin ve yarı', have('wood') === woodBefore - (half.wood ?? 0) && have('stone') === stoneBefore - (half.stone ?? 0), `${woodBefore}->${have('wood')}`);
  check('ev: yeni yerde şantiye, adı "Taşınıyor"', site?.underConstruction && site.moveFor === cabinId && site.describe(sc().world).name === MOVE_TEXT.siteName(cabin.name), site?.describe(sc().world).name);
  const job = sc().jobs.jobs.find((j) => j.buildingId === site.id);
  check('ev: şantiye işi buildWork\'ün yarısı', job?.work === Math.ceil(BUILDINGS.cabin.buildWork / 2) && site.buildWork === job.work, `${job?.work}`);
  check('ev: taşıma sürerken eski ev işler (sakinler, kullanım noktaları, işlevsel)', cabin.functional && cabin.move?.siteId === site.id && residents.every((id) => st().characters.find((c) => c.id === id).homeId === cabinId) && sc().world.getSpots(cabin).length > 0);
  check('ev: eski ayak izi hâlâ dolu, yenisi şantiyeye ait', sc().map.getOccupant(oldTile.x, oldTile.y) === cabinId && sc().map.getOccupant(target.x, target.y) === site.id);
  // yeni yerde gerçek inşaat: ustalar çalışır (mesai saatine kadar ilerle)
  st().time.hour = 8; st().time.minute = 0;
  sim.step(225 * 6);
  const work = (siteOf(cabin)?.buildProgress ?? site.buildWork);
  check('ev: ustalar yeni yerde çalıştı (ilerleme var ya da bitti)', work > 0 || !siteOf(cabin), `${work}`);
  // içerideki sakini içeri al (yeni kapıya taşınmayı denemek için)
  const inside = st().characters.find((c) => c.id === residents[0]);
  if (siteOf(cabin)) {
    sc().behavior.endTask(inside);
    inside.visible = false; inside.pose = 'hidden'; inside.insideBuildingId = cabinId; cabin.occupants.add(inside.id);
    for (let i = 0; i < 40 && siteOf(cabin); i++) sim.step(225);
  }
  const mid = siteOf(cabin);
  if (mid) finish(cabin);
  check('ev: aynı nesne yeni yerde (kimlik, ton, seviye)', sc().world.getBuilding(cabinId) === cabin && cabin.tileX === target.x && cabin.tileY === target.y && cabin.tone === tone && cabin.level === level && cabin.move === null, `${cabin.tileX},${cabin.tileY}`);
  check('ev: sakinlerin evi aynı, içeridekiler yeni kapıda', residents.every((id) => st().characters.find((c) => c.id === id).homeId === cabinId) && (!cabin.occupants.has(inside.id) || (Math.abs(inside.x - cabin.entrancePoint.x) < 1 && Math.abs(inside.y - cabin.entrancePoint.y) < 1)));
  check('ev: eski ayak izi boşaldı (zemin görünür, yürünebilir)', sc().map.getOccupant(oldTile.x, oldTile.y) === 0 && sc().map.isWalkable(oldTile.x, oldTile.y) && st().buildings.every((b) => b.moveFor === null));
  check('ev: yeni ayak izi evin', sc().map.getOccupant(target.x, target.y) === cabinId);
  sim.step(225 * 3);
  check('ev: taşıdıktan sonra sakinler eve gidip gelir (hata yok, ev işlevsel)', cabin.functional && sc().world.getSpots(cabin).length > 0);

  // --- 1b. İçerideki sakin yeni kapıya alınır (ayrı deneme: şantiye bitmeden içeri al, sonra tamamla)
  {
    const home = st().buildings.find((b) => b.type === 'cabin' && b.functional && !b.move && !b.starter) ?? st().buildings.find((b) => b.type === 'cabin' && b.functional && !b.move && b.id !== cabinId);
    const tt = findTarget(home);
    const person = st().characters.find((c) => c.homeId === home.id) ?? st().characters[0];
    cons().startMove(home, tt.x, tt.y);
    sc().behavior.endTask(person);
    person.visible = false; person.pose = 'hidden'; person.insideBuildingId = home.id; home.occupants.add(person.id);
    person.x = home.entrancePoint.x; person.y = home.entrancePoint.y;
    const oldEntrance = { ...home.entrancePoint };
    finish(home);
    const e = home.entrancePoint;
    check('içerideki sakin yeni kapıya alındı', person.insideBuildingId === home.id && home.occupants.has(person.id) && Math.abs(person.x - e.x) < 1 && Math.abs(person.y - e.y) < 1 && (e.x !== oldEntrance.x || e.y !== oldEntrance.y), `${oldEntrance.x},${oldEntrance.y} -> ${e.x},${e.y}`);
    // yürüyen biri yapıya giderken yapı taşınırsa görevi yeniden planlanır
    const walker = st().characters.find((c) => c !== person && c.visible && !c.isChild);
    const h2 = st().buildings.find((b) => b.type === 'cabin' && b.functional && !b.move && b.id !== home.id && b.id !== cabinId);
    walker.task = { activity: 'sleep', buildingId: h2.id, phase: 'walk', elapsed: 0 };
    const t6 = findTarget(h2);
    cons().startMove(h2, t6.x, t6.y);
    finish(h2);
    check('yapıya giden sakinin görevi yeniden planlanır', walker.task === null || walker.task.buildingId !== h2.id || walker.task.phase !== 'walk', JSON.stringify(walker.task));
  }

  // --- 2. İŞ YERİ: bahçe (çalışan, sabitlenmiş işçi, stok)
  const garden = sim.place('garden');
  check('iş yeri: bahçe kuruldu', Boolean(garden));
  const worker = st().characters.find((c) => !c.isChild && c.homeId !== null);
  worker.workplaceId = garden.id;
  garden.producedToday = 7;
  garden.productionBuffer = 0.4;
  garden.level = 1;
  const gId = garden.id;
  const gTarget = findTarget(garden);
  const gFrom = { x: garden.tileX, y: garden.tileY };
  const gRes = cons().startMove(garden, gTarget.x, gTarget.y);
  check('iş yeri: taşıma başladı', gRes.ok, gRes.reason);
  sim.give({ food: 20, wood: 100, stone: 100 }); // depo dolu olmasın (dolu depoda üretim durur)
  const prod0 = garden.producedToday;
  worker.needs.hunger = 90; worker.needs.energy = 90; // (36.2) 1. bölüm sonrası mesai başında aç kalıp yemeğe gitmesin
  st().time.hour = 8; st().time.minute = 0;
  let producedWhileMoving = false;
  let movingHours = 0;
  for (let h = 0; h < 8 && garden.move; h++) {
    const before = garden.producedToday;
    sim.step(225);
    if (garden.move) {
      movingHours++;
      if (garden.producedToday > before) producedWhileMoving = true;
    }
  }
  check('iş yeri: taşıma sürerken eski bahçe çalışır ve üretir', garden.functional && garden.moveFor === null && movingHours >= 1 && producedWhileMoving, `üretilen ${prod0} -> ${garden.producedToday}, taşıma saati ${movingHours}`);
  if (siteOf(garden)) finish(garden);
  check('iş yeri: aynı nesne, sabitlenmiş işçi, çalışan kaydı, stok korundu', sc().world.getBuilding(gId) === garden && worker.workplaceId === gId && garden.recentWorkers.includes(worker.id) && garden.producedToday >= 7 && garden.tileX === gTarget.x, `${garden.tileX},${garden.tileY}`);
  check('iş yeri: eski yer boş', sc().map.getOccupant(gFrom.x, gFrom.y) === 0);
  worker.workplaceId = null;

  // --- 3. HEYKEL: süs verisi
  const statue = sim.place('heroStatue');
  check('heykel: Kahraman Heykeli kuruldu', Boolean(statue));
  if (statue) {
    statue.decor = { honoreeId: st().characters[0].id, honoreeName: st().characters[0].name, day: 3 };
    const decorBefore = JSON.stringify(statue.decor);
    const sId = statue.id;
    const sTarget = findTarget(statue);
    const sRes = cons().startMove(statue, sTarget.x, sTarget.y);
    check('heykel: taşıma başladı', sRes.ok, sRes.reason);
    finish(statue);
    check('heykel: aynı nesne yeni yerde, süs verisi (onurlandırılan sakin) korundu', sc().world.getBuilding(sId) === statue && statue.tileX === sTarget.x && JSON.stringify(statue.decor) === decorBefore, statue.tileX + ',' + JSON.stringify(statue.decor));
  }

  // --- 4. kendi eski yerine çakışan kaydırma
  const bench = sim.place('parkBench') ?? sim.place('lantern');
  const shiftType = bench?.type;
  let shifted = false;
  if (bench) {
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const r = cons().checkMove(bench, bench.tileX + dx, bench.tileY + dy);
      if (r.ok) { const s = cons().startMove(bench, bench.tileX + dx, bench.tileY + dy); shifted = s.ok; if (s.ok) cons().cancelMove(bench); break; }
    }
  }
  const big = st().buildings.find((b) => b.type === 'garden' && b.id === gId);
  let overlap = false;
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const r = cons().checkMove(big, big.tileX + dx, big.tileY + dy);
    if (r.ok) { overlap = true; const s = cons().startMove(big, big.tileX + dx, big.tileY + dy); const sit = siteOf(big); check('kaydırma: yapı kendi yerine çakışsa da bir karo kaydırılabilir (eski yer korunur)', s.ok && sc().map.getOccupant(big.tileX, big.tileY) === big.id, s.reason); finish(big); check('kaydırma: bitince yeni konumda, tek yapı', big.tileX === sit.tileX && st().buildings.filter((b) => b.type === 'garden' && b.id === gId).length === 1 && sc().map.getOccupant(big.tileX, big.tileY) === big.id); break; }
  }
  check('kaydırma: en az bir yön denendi', overlap || shifted || !bench, `${shiftType}`);

  // --- 5. İPTAL
  sim.give({ wood: 50, stone: 30 }); // depo sınırının altında (iade sığsın)
  const cab2 = st().buildings.find((b) => b.type === 'cabin' && b.functional && !b.move);
  const t2 = findTarget(cab2);
  const w0 = have('wood'); const s0 = have('stone');
  const c2from = { x: cab2.tileX, y: cab2.tileY };
  cons().startMove(cab2, t2.x, t2.y);
  check('iptal: bedel peşin alındı', have('wood') < w0 || have('stone') < s0);
  const cr = cons().cancelMove(cab2);
  check('iptal (ilerleme yok): bedel tamamen döner, şantiye kalkar, eski yapı yerinde', cr.ok && have('wood') === w0 && have('stone') === s0 && !siteOf(cab2) && cab2.move === null && cab2.tileX === c2from.x && sc().map.getOccupant(t2.x, t2.y) === 0, `ok ${cr.ok} odun ${w0}->${have('wood')} taş ${s0}->${have('stone')} şantiye ${Boolean(siteOf(cab2))} move ${JSON.stringify(cab2.move)} occ ${sc().map.getOccupant(t2.x, t2.y)}`);
  cons().startMove(cab2, t2.x, t2.y);
  const s2 = siteOf(cab2);
  s2.buildProgress = 1;
  const j2 = sc().jobs.jobs.find((j) => j.buildingId === s2.id); j2.progress = 1;
  const w1 = have('wood'); const half2 = M.moveCost('cabin');
  cons().cancelMove(cab2);
  const expected = Math.floor((half2.wood ?? 0) * 0.5);
  check('iptal (ilerleme var): bedelin yarısı (yıkım oranı) döner', have('wood') - w1 === expected, `${have('wood') - w1} / ${expected}`);
  check('iptal: şantiye işleri düştü', !sc().jobs.jobs.some((j) => j.buildingId === s2.id));
  // şantiye yıkım aracıyla da iptal olur
  cons().startMove(cab2, t2.x, t2.y);
  const viaTool = cons().demolishAt(t2.x, t2.y);
  check('iptal: Yık aracıyla şantiye kalkar, taşıma kaydı silinir', viaTool.ok && cab2.move === null && !siteOf(cab2));
  // taşınan yapı yıkılırsa şantiyesi de gider (yeni evi yıkma engeli yoksa boş bir bahçe)
  const spare = sim.place('garden');
  const spareT = findTarget(spare);
  sim.give({ wood: 50, stone: 30 });
  const wD = have('wood');
  cons().startMove(spare, spareT.x, spareT.y);
  const paidWood = M.moveCost('garden').wood ?? 0;
  check('taşınan yapı: bedel alındı', have('wood') === wD - paidWood, `${wD} -> ${have('wood')}`);
  const wBeforeDemolish = have('wood');
  cons().demolish(spare);
  const gardenRefund = Math.floor((BUILDINGS.garden.cost.wood ?? 0) * 0.5);
  check('taşınan yapı yıkılınca şantiyesi de kalkar, taşıma bedeli ve yıkım iadesi döner', !siteOf(spare) && st().buildings.every((b) => b.moveFor === null) && have('wood') === wBeforeDemolish + paidWood + gardenRefund, `${wBeforeDemolish} -> ${have('wood')} (+${paidWood}+${gardenRefund})`);

  // --- 6. TAŞINAMAYANLAR
  const fountain = st().buildings.find((b) => b.type === 'fountain');
  const ruin = st().buildings.find((b) => b.condition === 'ruined');
  const tower = new Building({ type: 'wonder', tileX: 0, tileY: 0, underConstruction: false, wonderStage: 3 });
  const probe = (b, expectText) => {
    const reason = cons().moveBlocker(b);
    return reason === expectText ? true : reason;
  };
  check('taşınamaz: meydan havuzu (başlangıç süsü)', probe(fountain, MOVE_TEXT.reasons.starter) === true, cons().moveBlocker(fountain));
  check('taşınamaz: kadim harabe', !ruin || probe(ruin, MOVE_TEXT.reasons.ruin) === true, ruin ? cons().moveBlocker(ruin) : 'harabe yok');
  check('taşınamaz: Ulu Saat Kulesi', probe(tower, MOVE_TEXT.reasons.wonder) === true, cons().moveBlocker(tower));
  const c3 = st().buildings.find((b) => b.type === 'cabin' && b.functional && !b.move);
  c3.damaged = true;
  check('taşınamaz: hasarlı', probe(c3, MOVE_TEXT.reasons.damaged) === true);
  c3.damaged = false; c3.isBurning = true;
  check('taşınamaz: yanan', probe(c3, MOVE_TEXT.reasons.burning) === true);
  c3.isBurning = false; c3.project = { kind: 'upgrade', progress: 1, work: 10 };
  check('taşınamaz: yükseltilen', probe(c3, MOVE_TEXT.reasons.project) === true);
  c3.project = null;
  const fresh = sim.place('cabin', { instant: false });
  check('taşınamaz: inşaatı süren', probe(fresh, MOVE_TEXT.reasons.construction) === true);
  const t3 = findTarget(c3);
  cons().startMove(c3, t3.x, t3.y);
  check('taşınamaz: zaten taşınıyor', probe(c3, MOVE_TEXT.reasons.moving) === true && !cons().startMove(c3, t3.x + 1, t3.y).ok);
  check('taşınamaz: taşıma şantiyesinin kendisi', probe(siteOf(c3), MOVE_TEXT.reasons.moving) === true);
  cons().cancelMove(c3);
  const bad = cons().startMove(fountain, fountain.tileX + 4, fountain.tileY);
  check('taşınamaz: startMove nedenle reddeder, bedel alınmaz', !bad.ok && bad.reason === MOVE_TEXT.reasons.starter);
  check('taşınamaz: aynı yere taşıma reddedilir', cons().checkMove(c3, c3.tileX, c3.tileY).reason === MOVE_TEXT.same);
  // panelde düğme pasif, neden yazılı; taşınabilirde etkin ve ipucu bedeli yazar
  const { moveSection } = await import('/src/ui/components/moveCards.js');
  const nodes = moveSection(fountain, st(), { emit: () => {} });
  const btn = nodes.find((n) => n.tagName === 'BUTTON');
  check('panel: taşınamazda Taşı düğmesi pasif, neden yazılı', btn?.disabled && nodes.some((n) => n.textContent === MOVE_TEXT.reasons.starter), nodes.map((n) => n.textContent).join('|'));
  const okNodes = moveSection(c3, st(), { emit: () => {} });
  const okBtn = okNodes.find((n) => n.tagName === 'BUTTON');
  const tipText = MOVE_TEXT.buttonTip(M.moveCostText('cabin'));
  check('panel: taşınabilirde düğme etkin, ipucunda bedel ve "inşa süresinin yarısı"', okBtn && !okBtn.disabled && okBtn.dataset.tip === tipText && tipText.includes('inşa süresinin yarısı') && /\d+ \w+/.test(tipText), tipText);

  // --- 7. YARIM TAŞIMA: kaydet -> yükle
  const c4 = st().buildings.find((b) => b.type === 'cabin' && b.functional && !b.move && !b.starter);
  const t4 = findTarget(c4);
  cons().startMove(c4, t4.x, t4.y);
  const c4id = c4.id;
  const s4 = siteOf(c4);
  s4.buildProgress = 3;
  sc().jobs.jobs.find((j) => j.buildingId === s4.id).progress = 3;
  const s4id = s4.id;
  game.events.emit('ui:save');
  const raw = JSON.parse(localStorage.getItem('lmgame.save.v2'));
  const rawCabin = raw.buildings.find((b) => b.id === c4id);
  const rawSite = raw.buildings.find((b) => b.id === s4id);
  check('kayıt: taşıma alanları isteğe bağlı, sürüm 43 (42.0)', raw.version === 43 && rawCabin.move.siteId === s4id && rawSite.moveFor === c4id && raw.buildings.filter((b) => b.move || b.moveFor !== undefined).length === 2 + (raw.buildings.filter((b) => b.moveFor !== undefined && b.id !== s4id).length), `v${raw.version}`);
  check('kayıt: taşınmayan yapıda taşıma anahtarı yok', raw.buildings.filter((b) => b.id !== c4id && b.id !== s4id).every((b) => !('move' in b) && !('moveFor' in b)));
  game.events.emit('ui:load');
  const c4b = game.state.buildings.find((b) => b.id === c4id);
  const s4b = game.state.buildings.find((b) => b.id === s4id);
  check('yükle: yarım taşıma sürüyor (şantiye, ilerleme, bağ)', c4b?.move?.siteId === s4id && s4b?.moveFor === c4id && s4b.buildProgress === 3 && s4b.underConstruction, JSON.stringify(c4b?.move));
  const wsc = game.scenes.current;
  check('yükle: şantiye işi ve doluluk yerinde (eski yer eskinin, yeni yer şantiyenin)', wsc.jobs.jobs.some((j) => j.buildingId === s4id) && wsc.map.getOccupant(c4b.tileX, c4b.tileY) === c4id && wsc.map.getOccupant(s4b.tileX, s4b.tileY) === s4id);
  const wsite = game.state.buildings.find((b) => b.id === s4id);
  const jb = wsc.jobs.jobs.find((j) => j.buildingId === s4id);
  if (jb) wsc.jobs.cancel(jb);
  wsc.construction.complete(wsite);
  check('yükle sonrası taşıma tamamlanır: aynı kimlik yeni yerde', c4b === game.state.buildings.find((b) => b.id === c4id) && c4b.tileX === s4b.tileX && c4b.move === null && wsc.map.getOccupant(c4b.tileX, c4b.tileY) === c4id);
  // taşınmış yapı kaydet -> yükle: yeni konumda
  game.events.emit('ui:save');
  game.events.emit('ui:load');
  const c4c = game.state.buildings.find((b) => b.id === c4id);
  check('taşınmış yapı kaydet -> yükle: yeni konumda kalır', c4c && c4c.tileX === s4b.tileX && game.scenes.current.map.getOccupant(c4c.tileX, c4c.tileY) === c4id);
  // kopuk bağ: asıl yapısı olmayan şantiye iade ile kalkar
  {
    const sc2 = game.scenes.current;
    const c5 = game.state.buildings.find((b) => b.type === 'cabin' && b.functional && !b.move);
    const t5 = findTarget(c5);
    sc2.construction.startMove(c5, t5.x, t5.y);
    const before = game.state.resources.wood;
    game.events.emit('ui:save');
    const snap = JSON.parse(localStorage.getItem('lmgame.save.v2'));
    snap.buildings = snap.buildings.filter((b) => b.id !== c5.id); // asıl yapıyı sil
    localStorage.setItem('lmgame.save.v2', JSON.stringify(snap));
    game.events.emit('ui:load');
    check('kopuk bağ: asıl yapısı olmayan şantiye kalkar, bedel iade edilir', game.state.buildings.every((b) => b.moveFor === null) && game.state.resources.wood >= snap.resources.wood, `${snap.resources.wood} -> ${game.state.resources.wood}`);
  }

  // --- 8. LİMAN: su kıyısı kuralı geçerli
  const harbor = sim.place('harbor');
  if (harbor) {
    const sc3 = game.scenes.current;
    const c = sc3.construction;
    const hid = harbor.id;
    const dry = (() => {
      const o = sc3.map.openBounds;
      for (let y = o.y0; y < o.y1 - 2; y++) for (let x = o.x0; x < o.x1 - 3; x++) {
        const r = c.checkMove(harbor, x, y);
        if (!r.ok && r.reason !== 'Yapı zaten burada' && /Nehir kıyısına/.test(r.reason)) return { x, y, reason: r.reason };
      }
      return null;
    })();
    check('liman: kıyıdan uzak bir yere taşıma reddedilir (su kıyısı kuralı)', Boolean(dry), dry?.reason);
    let shore = null;
    const o = sc3.map.openBounds;
    for (let y = o.y0; y < o.y1 - 2 && !shore; y++) for (let x = o.x0; x < o.x1 - 3 && !shore; x++) {
      if (Math.abs(x - harbor.tileX) + Math.abs(y - harbor.tileY) < 2) continue;
      if (c.checkMove(harbor, x, y).ok) shore = { x, y };
    }
    check('liman: kıyıda uygun yer varsa taşıma kabul edilir (yön hesaplanır)', !shore || c.startMove(harbor, shore.x, shore.y).ok);
    if (shore) {
      const site = game.state.buildings.find((b) => b.moveFor === hid);
      const jb2 = sc3.jobs.jobs.find((j) => j.buildingId === site.id); if (jb2) sc3.jobs.cancel(jb2);
      c.complete(site);
      check('liman: taşındı, kimlik korundu, su kıyısında', harbor.tileX === shore.x && c.checkPlacement('harbor', harbor.tileX + 5, harbor.tileY).ok !== undefined && game.state.buildings.filter((b) => b.type === 'harbor').length === 1);
    }
  } else check('liman: bu haritada liman kurulamadı (kıyı yok), atlandı', true);

  // --- 9. ARAÇ: Taşı düğmesi olayı -> inşa önizlemesinin aynısı, yarım bedel; Esc vazgeçer; tıklayınca şantiye
  {
    const sc4 = game.scenes.current;
    const tools = sc4.tools;
    sim.give({ wood: 60, stone: 30 });
    const home = game.state.buildings.find((b) => b.type === 'cabin' && b.functional && !b.move && !b.starter);
    game.events.emit('ui:startMove', { id: home.id });
    check('araç: Taşı -> inşa aracı taşıma modunda, tür aynı', tools.tool === 'build' && tools.moving === home && tools.buildType === 'cabin');
    const tgt = findTarget(home);
    tools.hovered = { tileX: tgt.x + 0, tileY: tgt.y + 0 };
    tools.update(tools.hovered, sc4.toolView);
    check('araç: önizleme taşıma bedelini (yarım) yazar', tools.preview.ok && tools.preview.text.includes(M.moveCostText('cabin').split(' + ')[0]) && tools.preview.text.includes('taşı'), tools.preview.text);
    game.events.emit('ui:setTool', { tool: 'select' });
    check('araç: seçime dönünce taşıma modu kapanır', tools.moving === null && tools.tool === 'select');
    game.events.emit('ui:startMove', { id: game.state.buildings.find((b) => b.type === 'fountain').id });
    check('araç: taşınamaz yapıda mod açılmaz', tools.tool === 'select');
    const w9 = game.state.resources.wood;
    game.events.emit('ui:startMove', { id: home.id });
    const anchor = sc4.construction.anchorFor('cabin', tgt.x, tgt.y);
    tools.beginStroke({ tileX: tgt.x, tileY: tgt.y });
    const placed = game.state.buildings.find((b) => b.moveFor === home.id);
    check('araç: tıklayınca şantiye kurulur, araç seçime döner, bedel yarım', Boolean(placed) && tools.tool === 'select' && game.state.resources.wood < w9, `${anchor.x},${anchor.y}`);
    game.events.emit('ui:cancelMove', { id: home.id });
    check('araç: panelden "Taşımayı İptal Et" şantiyeyi kaldırır', !game.state.buildings.some((b) => b.moveFor === home.id) && home.move === null);
  }

  return out;
});
results.push(...out);
const ok = report(errors);
await browser.close();
process.exit(ok ? 0 : 1);
