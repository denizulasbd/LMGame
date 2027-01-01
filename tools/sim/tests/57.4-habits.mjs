// (57.1 düzeltme) Söylenen gerçekten olsun: süren karşılıklar. Hızlı: her seçimin ardından sakinin o saatteki kararı; --full: günler yürütülür.
import { createChecks, FULL } from '../lib.mjs';
import { readSave } from '../scene57.mjs';
import { openTown } from '../trouble-log.mjs';
import { installHabits } from '../habits57.mjs';

const { browser, page, errors } = await openTown();
await installHabits(page);
const { results, report } = createChecks();
const raw = readSave('save-v42-takvim');

const out = await page.evaluate(async ({ raw }) => {
  const H = trouble57;
  const { TROUBLE } = await import('/src/data/troubles.js');
  const out = [];
  const check = (name, ok, detail = '') => out.push({ name, ok: Boolean(ok), detail: String(detail) });
  const sc = () => game.scenes.current;
  const st = () => game.state;
  const get = (id) => sc().world.getCharacter(id);
  /** Seçimi oyunun kendi yolundan uygular (pencere sınaması 57.4-troubles'ta). */
  const choose = (k, o, bad = false, prefer = null) => {
    const x = (prefer ?? H.T.FINDERS[k](st()))[0];
    if (!x) return null;
    const who = get(x.w);
    const who2 = x.w2 === null || x.w2 === undefined ? null : get(x.w2);
    sc().troubles.outcome.apply({ k, w: x.w, w2: x.w2 ?? null }, { id: o, bad }, { who, who2 });
    return { who, who2, day: st().time.day };
  };
  /** O gün o saatte sakin ne yapmaya karar verir? */
  const decide = (c, day, hour) => {
    Object.assign(st().time, { day, hour: Math.floor(hour), minute: Math.round((hour % 1) * 60) });
    st().events.festival.active = false;
    sc().behavior.endTask(c);
    Object.assign(c.needs, { hunger: 92, energy: 90, fun: 70, social: 70 });
    c.dinnerDay = day;
    c.illness = null;
    return sc().behavior.brain.decide(c, hour);
  };
  const setup = (k, o) => { H.load(raw); H.prepare(k, o); st().time.hour = 12; return Boolean(sc().habits); };
  const guard = (name, fn) => { try { fn(); } catch (e) { check(name, false, e.message); } };

  guard('yarın dinlen', () => {
    for (const bad of [false, true]) {
      setup('tired', 'rest');
      const r = choose('tired', 'rest', bad);
      const today = st().time.day;
      const plans = [9, 11, 15].map((h) => decide(r.who, today + 1, h)?.activity);
      const want = bad ? 'troubleChores' : 'troubleRest';
      check(`tired.rest${bad ? '~' : ''}: ertesi gün işe gitmez, ${bad ? 'ev işi yapar' : 'dinlenir'}`, plans.every((a) => a === want), plans.join(','));
      const later = decide(r.who, today + 2, 10)?.activity;
      check(`tired.rest${bad ? '~' : ''}: izin yalnız bir gün`, !/trouble/.test(later ?? ''), later);
    }
  });
  guard('akşam sofrası', () => {
    setup('tired', 'supper');
    const r = choose('tired', 'supper');
    const d = st().time.day;
    const table = decide(r.who, d, 18.25);
    check('tired.supper: o akşam oturup yer', table?.activity === 'meal' && table.habit === 'early', table?.activity);
    Object.assign(st().time, { day: d + 1, hour: 16, minute: 24 });
    const caps = [sc().habits.workCap(r.who, 16.4, 80), sc().habits.workCap(r.who, 16.9, 80), sc().habits.workCap(r.who, 10, 80)];
    check('tired.supper: sonraki günlerde iş 17:00\'de biter', caps[0] !== null && caps[0] <= 26 && caps[1] === null && caps[2] === 80, caps.join(','));
    Object.assign(st().time, { day: d, hour: 18, minute: 20 });
    sc().habits.onDone(r.who, 'early');
    const again = decide(r.who, d, 18.5);
    check('tired.supper: aynı akşam iki sofra olmaz', again?.habit !== 'early', again?.activity);
  });
  guard('gece', () => {
    for (const o of ['quiet', 'walk']) {
      setup('night', o);
      const r = choose('night', o);
      const d = st().time.day;
      const plan = decide(r.who2, d, 21.5);
      check(`night.${o}: gece ${o === 'quiet' ? 'evinde durur' : 'yürüyüşe çıkar'}`, plan?.activity === (o === 'quiet' ? 'troubleQuiet' : 'nightWalk'), plan?.activity);
      if (o === 'walk') {
        const spot = plan?.spot;
        const near = spot && [...sc().world.riverbankSpots].some((s) => s.x === spot.x && s.y === spot.y);
        check('night.walk: hedef su kıyısı (yoksa yol)', near || !sc().world.riverbankSpots.length, JSON.stringify(spot));
        check('night.walk: o gece bir kart', sc().habits.log.filter((x) => x.t === 'card' && x.k === 'night').length === 1, '');
      }
      const after = decide(r.who2, d + 3, 21.5)?.activity;
      check(`night.${o}: üç gece sonra biter`, !/trouble|nightWalk/.test(after ?? ''), after);
    }
  });
  guard('iki iş', () => {
    setup('path', 'week');
    const r = choose('path', 'week');
    const d = st().time.day;
    const at = [];
    for (const [day, hour] of [[d + 1, 8], [d + 3, 8]]) {
      Object.assign(st().time, { day, hour, minute: 0 });
      sc().habits.onHour(hour);
      at.push(r.who.apprenticeship?.buildingId ?? null);
    }
    const plan = decide(r.who, d + 3, 10);
    check('path.week: iki gün bir işte, iki gün ötekinde', at[0] && at[1] && at[0] !== at[1], at.join(' → '));
    check('path.week: o günkü tezgâha gider', plan?.buildingId === at[1], `${plan?.activity} ${plan?.buildingId}`);
    Object.assign(st().time, { day: d + 5, hour: 7, minute: 0 });
    sc().habits.onHour(7);
    const echo = st().echoes.q.find((e) => e.k === 'path' && e.o === 'week');
    const card = sc().habits.log.find((x) => x.t === 'card' && x.k === 'path');
    check('path.week: sonunda birini seçer, kart ve dönüş onu söyler', echo?.n?.[2] && card?.text.includes(echo.n[2]) && r.who.apprenticeship && echo.u > d + 5, `${card?.text} | ${echo?.n?.[2]} u${echo?.u - d}`);
  });
  guard('bir mevsim', () => {
    const seen = [];
    for (const bad of [false, true]) {
      setup('path', 'family');
      const r = choose('path', 'family', bad);
      const d = st().time.day;
      const family = r.who.apprenticeship?.buildingId;
      Object.assign(st().time, { day: d + 7, hour: 8, minute: 0 });
      sc().habits.onHour(8);
      const card = sc().habits.log.find((x) => x.t === 'card');
      seen.push(`${bad ? 'ters' : 'iyi'}: ${card?.text} (${r.who.apprenticeship?.buildingId === family ? 'aynı' : 'değişti'})`);
      check(`path.family${bad ? '~' : ''}: mevsim sonunda ${bad ? 'gönlündeki işe geçer' : 'ocakta kalır'}, duyulur`, card && (bad ? r.who.apprenticeship?.buildingId !== family : r.who.apprenticeship?.buildingId === family), seen.at(-1));
    }
  });
  guard('kalabalık ev', () => {
    setup('crowded', 'fix');
    const r = choose('crowded', 'fix');
    const home = st().characters.filter((c) => c.homeId === r.who.homeId);
    check('crowded.fix: o evde oturanlar birkaç gün rahat eder', home.length > 1 && home.every((c) => c.buffs.cozy > st().totalMinutes + 3 * 1440), home.length);
    // Aynı koşulda keyif daha yavaş düşer
    const [a] = home;
    const drop = (on) => { a.buffs.cozy = on ? st().totalMinutes + 1440 : 0; a.needs.fun = 50; sc().systems.find((s) => s.constructor.name === 'NeedsSystem').update({ gameMinutes: 120 }); return 50 - a.needs.fun; };
    const plain = drop(false);
    const cozy = drop(true);
    check('crowded.fix: keyif daha yavaş düşer', cozy > 0 && cozy < plain, `${cozy.toFixed(2)} < ${plain.toFixed(2)}`);
  });
  guard('emekli', () => {
    for (const [o, hour, act] of [['tales', 19.5, 'troubleTales'], ['garden', 10, 'troubleGarden'], ['teach', 15, 'troubleTeach']]) {
      setup('retired', o);
      const r = choose('retired', o);
      if (!r) { check(`retired.${o}: emekli var`, false); continue; }
      const d = st().time.day;
      const days = [d + 1, d + 2, d + 3].map((day) => decide(r.who, day, hour)?.activity);
      check(`retired.${o}: üç gün vaktinin bir kısmını ona ayırır`, days.every((a) => a === act), days.join(','));
    }
  });
  guard('akşam işi', () => {
    setup('purse', 'job');
    const r = choose('purse', 'job');
    const d = st().time.day;
    const before = r.who.coins;
    const plans = [d, d + 1].map((day) => {
      const p = decide(r.who, day, 17.5);
      Object.assign(st().time, { day, hour: 19, minute: 0 });
      if (p?.habit) sc().habits.onDone(r.who, p.habit);
      return p?.activity;
    });
    sc().habits.onDone(r.who, 'job');
    check('purse.job: iki akşam gerçekten çalışır', plans.every((a) => a === 'troubleJob'), plans.join(','));
    check('purse.job: kazanç iş bitince, bir kez gelir', r.who.coins - before === TROUBLE.wage && !sc().habits.list.some((h) => h.e === 'job'), `${before} → ${r.who.coins}`);
  });
  guard('borç', () => {
    for (const [coins, paid] of [[50, TROUBLE.loan], [7, 7], [0, 0]]) {
      setup('purse', 'loan');
      const r = choose('purse', 'loan');
      const echo = st().echoes.q.find((e) => e.o === 'loan');
      r.who.coins = coins;
      const gold = st().resources.gold;
      const def = H.E.returnFor(st(), echo);
      sc().echoes.repay(echo);
      const text = H.E.returnText(st(), echo);
      check(`purse.loan: kesede ${coins} varsa ${paid} akçe kasaya döner`, r.who.coins === coins - paid && st().resources.gold === gold + paid && def && text && (paid ? text.includes(String(paid)) : /ödeyemedi/.test(text)), text);
    }
  });
  guard('kayıt', () => {
    setup('tired', 'rest');
    choose('tired', 'rest');
    const before = JSON.stringify(st().echoes.t.f);
    const day = st().time.day;
    echo57.saveLoad();
    check('süren karşılık kaydet-aç sonrası sürer', JSON.stringify(st().echoes.t.f) === before && st().time.day === day, `${before} | ${JSON.stringify(st().echoes.t.f)}`);
  });
  return out;
}, { raw });
results.push(...out);

// --full: günler yürütülür; söylenen davranış dakikalarla
if (FULL) {
  const days = await page.evaluate(async ({ raw }) => {
    const H = trouble57;
    const out = [];
    // dinlenme iki hâliyle ölçülür: aday kişiliğe göre ya dinlenir ya da ev işine girişir
    for (const [k, o, n, bad = null] of [['tired', 'rest', 2, false], ['tired', 'rest', 2, true], ['night', 'walk', 3], ['purse', 'job', 2], ['retired', 'garden', 3]]) {
      H.load(raw);
      H.prepare(k, o);
      const hit = H.call(k, { o, bad });
      if (hit.fail || !H.window() || !H.choose(o)) { out.push({ name: `${k}.${o}: sahne kurulamadı`, ok: false, detail: hit.fail }); continue; }
      const day = game.state.time.day;
      const seen = habits57.watch(k === 'night' ? hit.w2 : hit.w, n);
      const list = Object.entries(seen).filter(([d]) => +d > day).map(([, v]) => v);
      const minutes = (a) => list.reduce((m, v) => m + (v.acts[a] ?? 0), 0);
      if (k === 'tired') out.push({ name: bad ? 'ters giden dinlenmede de çalışma 0 dakika, ev işiyle oyalanır' : 'dinlenen sakinin ertesi gün çalışması 0 dakika', ok: seen[day + 1]?.work === 0 && (seen[day + 1]?.acts[bad ? 'troubleChores' : 'troubleRest'] ?? 0) > 120, detail: JSON.stringify(seen[day + 1]) });
      if (k === 'night') out.push({ name: 'gece gerçekten yürür', ok: Object.values(seen).reduce((m, v) => m + (v.acts.nightWalk ?? 0), 0) >= 30, detail: JSON.stringify(Object.values(seen).map((v) => v.acts.nightWalk ?? 0)) });
      if (k === 'purse') out.push({ name: 'akşam işi iki akşam yaşanır, kazanç bir kez', ok: game.scenes.current.habits.log.filter((x) => x.t === 'card' && x.k === 'purse').length === 1, detail: JSON.stringify(game.scenes.current.habits.log) });
      if (k === 'retired') out.push({ name: 'emekli bahçede vakit geçirir', ok: minutes('troubleGarden') >= 60, detail: String(minutes('troubleGarden')) });
    }
    return out;
  }, { raw });
  results.push(...days);
}

const ok = report(errors);
await browser.close();
process.exit(ok ? 0 : 1);
