// (57) Kararların ortak hazırlığı: gerçek bir kasabada (fikstür) istenen kararın şartını oyunun kendi sistemleriyle kurar, seçeneği seçer,
// aynı günü, izi ve dönüşü izler. Testler (57.*), oyun günlüğü (echo-log.mjs) ve görüntüler (shots57.mjs) bunu kullanır.
import fs from 'fs';

export const readSave = (name) => JSON.parse(fs.readFileSync(new URL(`./fixtures/${name}.json`, import.meta.url), 'utf8'));

/** Akşam kalabalığı: kararı seçer, until'e dek her 10 dakikada sahnedeki ve o an boşta olan uygun sakinleri sayar. open: kartın açıldığı saat (kısa testte 16) · base: saat 9'daki kayıt (hazırlık kısalsın). */
export const eveningCount = (page, raw, key, { open = 10, until = 20.5, refill = false } = {}) => page.evaluate(async ({ raw, key, open, until, refill }) => {
  const M = await import('/src/systems/Mahalle.js');
  const { coverMap } = await import('/src/rendering/CoverMap.js');
  const S = await import('/src/data/seasons.js');
  const H = echo57;
  const [k, o] = key.split('.');
  H.load(raw, H.DILEMMAS[k].requires?.seasons);
  if (open === 10) H.to(4);
  H.prepare(k, o);
  if (game.state.time.hour !== open) H.to(open);
  H.prepare(k, o);
  if (!H.open(k)) return { key, fail: 'açılmadı' };
  H.choose(o);
  const st = game.state;
  const sc = game.scenes.current;
  const { plaza } = sc.world.landmarks;
  const s = H.scene('day');
  if (!s) return { key, fail: 'sahne yok' };
  const quiet = (c) => (c.traits ?? []).some((t) => t === 'introvert' || t === 'grumpy'); // gelmeyebilir ya da kenardan izler
  const rows = [];
  const seen = { n: 0, ok: 0 };
  let festival = null;
  const start = Math.floor(st.totalMinutes / 1440) * 1440;
  let next = start + (open + 1) * 60;
  let again = null; // boşaltılan yer yeniden doldu mu, kalkan sakin dönebildi mi
  let stacked = 0;
  const piles = [];
  while (st.totalMinutes < start + until * 60) {
    H.tick();
    if (st.totalMinutes < next) continue;
    next += 10;
    if (!festival && st.events.festival.active) festival = `${st.time.hour}:${String(Math.floor(st.time.minute)).padStart(2, '0')}`;
    const hour = st.time.hour + st.time.minute / 60;
    const here = s.folk.filter((f) => f.c && f.m?.arrived).map((f) => f.c);
    const coming = s.folk.filter((f) => f.c && !f.m?.arrived).length;
    const free = st.characters.filter((c) => !here.includes(c) && !quiet(c) && M.isEligibleForMahalle(st, c, hour, 45, 0)).length;
    const fitHere = here.filter((c) => !quiet(c)).length;
    if (here.length) {
      const tiles = here.map((c) => ({ x: c.tileX, y: c.tileY }));
      const cover = coverMap(sc.world, tiles, S.getSeason(st.time.day).key);
      seen.n += tiles.length;
      seen.ok += tiles.filter((t) => (cover.get(`${t.x},${t.y}`) ?? 0) < 0.35).length;
      const pile = tiles.map((t) => `${t.x},${t.y}`).filter((x, i, l) => l.indexOf(x) !== i);
      stacked += pile.length;
      if (pile.length) piles.push([hour.toFixed(1), pile[0], ...s.folk.filter((f) => f.c && f.m.arrived && `${f.c.tileX},${f.c.tileY}` === pile[0]).map((f) => `${f.c.name}:${f.s[0] + s.x},${f.s[1] + s.y}${f.crowd ? 'k' : ''}`)]);
    }
    if (refill && !again && here.length >= 8) {
      const slot = s.folk.find((f) => f.c && f.m.arrived && !f.r);
      again = { ids: s.folk.filter((x) => x.c && x.m.arrived && !x.r).slice(0, 5).map((f) => f.c.id), t: st.totalMinutes, was: here.length, slot, filled: false, back: false };
      for (const f of s.folk.filter((x) => x.c && x.m.arrived && !x.r).slice(0, 5)) sc.echoes.free(f); // beşi yerinden kalkar
    }
    if (again && st.totalMinutes - again.t >= 10) { again.filled ||= Boolean(again.slot.c) || here.length >= again.was; again.back ||= s.folk.some((f) => again.ids.includes(f.c?.id)); }
    rows.push({ t: Math.round((st.totalMinutes - start) / 10) * 10, in: here.length, fitHere, coming, fit: fitHere + free + s.folk.filter((f) => f.c && !f.m?.arrived && !quiet(f.c)).length });
  }
  const hm = (t) => `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
  // En iyi kesintisiz saat (17:00-20:00): 7 ardışık ölçümün en düşüğü
  let best = { from: '-', min: 0, share: 0, v: -1 };
  const eve = rows.filter((r) => r.t >= 17 * 60 && r.t <= 20 * 60);
  for (let i = 0; i + 7 <= eve.length; i++) {
    const w = eve.slice(i, i + 7);
    const min = Math.min(...w.map((r) => r.in));
    const share = Math.min(...w.map((r) => (r.fit ? r.fitHere / r.fit : 1)));
    const v = Math.min(min / 8, share / 0.6);
    if (v > best.v) best = { from: hm(w[0].t), min, share, v };
  }
  const hours = rows.filter((r) => r.t % 30 === 0).map((r) => ({ h: hm(r.t), in: r.in, fit: r.fit, coming: r.coming }));
  return { key, piles: piles.slice(0, 4), rows: rows.map((r) => [hm(r.t), r.in, r.coming, r.fit].join(' ')), pop: st.characters.length, season: S.getSeason(st.time.day).key, weather: st.weather.type, dist: Math.round(Math.hypot(s.x - plaza.centerX, s.y - plaza.centerY) * 10) / 10, at: [s.x, s.y], festival, vis: seen.n ? seen.ok / seen.n : 1, stacked, hours, best, again: again && { filled: again.filled, back: again.back } };
}, { raw, key, open, until, refill });

/** Sayfaya window.echo57 yardımcılarını kurar. */
export async function installEcho(page) {
  await page.evaluate(async () => {
    const S = await import('/src/data/seasons.js');
    const { ECHO } = await import('/src/data/echoes.js');
    const { DILEMMAS } = await import('/src/data/dilemmas.js');
    const E = await import('/src/systems/Echoes.js');
    const { CONFIG } = await import('/src/config.js');
    const st = () => game.state;
    const sc = () => game.scenes.current;
    let held = null; // denenen kararın açık penceresi
    const tick = (n = 1) => {
      for (let i = 0; i < n; i++) {
        const a = st().dilemma.active;
        if (a && a !== held && a.kind !== 'echo' && a.id !== h.keep) game.events.emit('ui:chooseDilemma', { optionId: a.defaultId }); // araya giren sefer / zincir penceresi
        if (!st().dilemma.active) st().time.paused = false;
        game.update(1 / 60);
      }
    };
    const to = (hour) => { let n = 0; do tick(); while (st().time.hour !== hour && n++ < 9000); };
    const adults = () => st().characters.filter((c) => !c.role && !c.isChild && !c.away && !c.emigrating && !c.newcomer);
    const h = {
      E, ECHO, DILEMMAS, tick, to,
      keep: null, // kendiliğinden açılınca araç yerine testin seçeceği kart
      seasonKey: () => S.getSeason(st().time.day).key,
      seasonName: () => S.getSeason(st().time.day).name,
      hourOf: (k) => DILEMMAS[k].hour ?? 10, // kartın kendi saati (kayıp çocuk akşam)
      keys: ECHO.dilemmas.flatMap((k) => DILEMMAS[k].options.map((o) => `${k}.${o.id}`)),
      load(raw, season = null) {
        const data = structuredClone(raw);
        if (season && !season.includes(S.getSeason(data.time.day, data.calendar?.offset ?? 0).key)) {
          let offset = data.calendar?.offset ?? 0;
          for (let i = 0; i < 120 && !(season.includes(S.getSeason(data.time.day, offset).key) && season.includes(S.getSeason(data.time.day + 2, offset).key)); i++) offset++;
          data.calendar = { offset };
        }
        st().restore(data);
        game.scenes.switchTo('town');
        st().time.speed = 4;
        st().settings.dilemmaTimer = false; // oyuncu gibi: pencere seçim yapılana dek bekler
        st().dilemma.nextDay = 1e6; // araya başka karar girmesin (denenen karar elle açılır)
      },
      /** Kararın eksik şartını oyunun sistemleriyle tamamlar. Dönüş: yapılan hazırlıklar. */
      prepare(k, o) {
        const did = [];
        const { requires: r = {} } = DILEMMAS[k];
        const have = (t) => sc().world.getCompleted(t).length;
        const place = (t) => { sim.give({ wood: 900, stone: 900 }); if (sim.place(t)) did.push(`${sc().world.getCompleted(t)[0]?.name ?? t} kuruldu`); };
        delete st().dilemma.history[k];
        if (r.minDay > st().time.day) { while (st().time.day < r.minDay) to(0); did.push(`${r.minDay}. güne kadar oynandı`); }
        if (r.dryDays && !sc().dilemmas.eligible(k)) { Object.assign(st().weather, { type: 'sunny', rain: 0, cloud: 0 }); st().weather.rainedAt = st().totalMinutes - (r.dryDays + 1) * 1440; did.push('hava kuru'); }
        const res = st().resources;
        for (const [name, v] of Object.entries({ food: 160, wood: 120, stone: 80, iron: 60, gold: 320, bread: 60, wool: 60 })) if ((res[name] ?? 0) < v) { sc().economy.add(name, v - (res[name] ?? 0)); if ((res[name] ?? 0) < v) res[name] = v; did.push(`${{ food: 'yiyecek', wood: 'odun', stone: 'taş', iron: 'demir', gold: 'altın', bread: 'ekmek', wool: 'yün' }[name]} tamamlandı`); }
        if (r.building && !have(r.building)) place(r.building);
        for (const [t, n] of Object.entries(r.buildingsMin ?? {})) for (let i = 0; have(t) < n && i < 3; i++) place(t);
        if (r.foodRatio) while ((res.food ?? 0) < sc().economy.limit('food') * r.foodRatio + 40) { res.food = Math.ceil(sc().economy.limit('food') * r.foodRatio + 60); did.push('kiler dolduruldu'); }
        if (k === 'refugees' && o === 'recruit') { if (!sc().dilemmas.optionStatus(DILEMMAS.refugees.options[1]).ok) { sim.unlockAllParcels(); did.push('parseller açıldı'); } for (let i = 0; i < 4 && !sc().dilemmas.optionStatus(DILEMMAS.refugees.options[1]).ok; i++) place('cabin'); }
        if (o === 'guards' && !have('guardTower')) place('guardTower');
        if (r.child && !st().characters.some((c) => c.isChild)) {
          const pair = adults().find((c) => c.married && adults().some((x) => x.id === c.partnerId)) ?? adults()[0];
          const mate = adults().find((c) => c.id === pair.partnerId) ?? adults()[1];
          sc().family.welcomeChild(pair, mate, sc().world.getBuilding(pair.homeId));
          did.push('bir çocuk dünyaya geldi');
        }
        if (k === 'neighborFeud' && !sc().dilemmas.targetsFor(DILEMMAS[k]).who) {
          const [a, b] = adults().filter((c) => c.homeId !== null && c.lifeStage !== 'elder');
          sc().relationships.set(a, b, -28);
          did.push(`${a.name} ile ${b.name} küstü`);
        }
        return did;
      },
      open(k) {
        const other = st().dilemma.active; // aynı sabah açılan hikâye zinciri bölümü önce kapanır
        if (other) game.events.emit('ui:chooseDilemma', { optionId: other.defaultId });
        const ok = sc().dilemmas.maybeStart(k);
        held = st().dilemma.active;
        return ok;
      },
      choose(o) {
        game.events.emit('ui:chooseDilemma', { optionId: o });
        const done = !st().dilemma.active;
        if (done) st().dilemma.nextDay = 1e6;
        return done;
      },
      /** Günleri gerçek gün dönümleriyle, aradaki saatleri oynatmadan geçirir (kısa testler için). */
      nights(n) {
        for (let i = 0; i < n; i++) {
          Object.assign(st().time, { hour: 23, minute: 58 });
          const d = st().time.day;
          for (let g = 0; st().time.day === d && g < 60; g++) tick();
          for (const c of st().characters) Object.assign(c.needs, { hunger: 90, energy: 90, fun: 70, social: 70 });
        }
      },
      /** Saate atlar; o saatin olayı oyunun kendi saat olayıyla gelir. */
      at(hour) {
        Object.assign(st().time, { hour: hour - 1, minute: 58 });
        for (let g = 0; st().time.hour !== hour && g < 60; g++) tick();
      },
      snapshot: () => JSON.parse(JSON.stringify({ ...sc().saves.snapshot(), version: CONFIG.SAVE_VERSION, savedAt: Date.now() })),
      saveLoad(change = null) {
        const data = h.snapshot();
        change?.(data);
        st().restore(data);
        game.scenes.switchTo('town');
        held = st().dilemma.active;
        return data;
      },
      echo: () => st().echoes?.q.at(-1) ?? null,
      scene: (kind) => sc().echoes.scenes.find((s) => s.kind === kind) ?? null,
      stamp: () => ({ day: st().time.day, h: Math.round((st().time.hour + st().time.minute / 60) * 100) / 100 }),
    };
    window.echo57 = h;
  });
}
