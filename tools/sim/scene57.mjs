// (57) Kararların ortak hazırlığı: gerçek bir kasabada (fikstür) istenen kararın şartını oyunun kendi sistemleriyle kurar, seçeneği seçer,
// aynı günü, izi ve dönüşü izler. Testler (57.*), oyun günlüğü (echo-log.mjs) ve görüntüler (shots57.mjs) bunu kullanır.
import fs from 'fs';

export const readSave = (name) => JSON.parse(fs.readFileSync(new URL(`./fixtures/${name}.json`, import.meta.url), 'utf8'));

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
        if (a && a !== held && a.kind !== 'echo') game.events.emit('ui:chooseDilemma', { optionId: a.defaultId }); // araya giren sefer / zincir penceresi
        if (!st().dilemma.active) st().time.paused = false;
        game.update(1 / 60);
      }
    };
    const to = (hour) => { let n = 0; do tick(); while (st().time.hour !== hour && n++ < 9000); };
    const adults = () => st().characters.filter((c) => !c.role && !c.isChild && !c.away && !c.emigrating && !c.newcomer);
    const h = {
      E, ECHO, DILEMMAS, tick, to,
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
