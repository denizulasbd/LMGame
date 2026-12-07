// Aşama 42.0 — Zamanın Ritmi: takvim. Mevsim 7 gün (yıl 28 gün), 5 günde bir yaş, doğum günü ve yıl dönümü takvim yılında bir,
// kış 7 gün; v42 kaydı (4 günlük mevsim) v43'te aynı yıl, aynı mevsim, aynı yaş ve evreyle açılır, gün sayacı değişmez.
// Kullanım: node tools/sim/tests/42.0-calendar.mjs [--verbose]   ya da   node tools/sim/gate.mjs --quick --only 42.0
import fs from 'fs';
import { openGame, createChecks } from '../lib.mjs';

const fixture = fs.readFileSync(new URL('../fixtures/save-v42-takvim.json', import.meta.url), 'utf8');
const { browser, page, errors } = await openGame({ seed: 5 });
const { results, report } = createChecks();
const out = await page.evaluate(async (fixture) => {
  const { sim, game } = window;
  const out = [];
  const check = (name, ok, detail = '') => out.push({ name, ok: Boolean(ok), detail });
  const SEAS = await import('/src/data/seasons.js');
  const { AGING } = await import('/src/data/lifeStages.js');
  const LS = await import('/src/systems/LifeStages.js');
  const RI = await import('/src/systems/Rites.js');
  const { CONFIG } = await import('/src/config.js');
  const { CALENDAR, getSeason } = SEAS;

  // 1) Takvim: mevsim 7, yıl 28 gün
  const s1 = getSeason(1, 0);
  const s28 = getSeason(28, 0);
  const s29 = getSeason(29, 0);
  check('yıl 28 gün, mevsim 7 gün', CALENDAR.daysPerSeason === 7 && CALENDAR.daysPerYear === 28 && CONFIG.DAYS_PER_SEASON === 7, `${CALENDAR.daysPerSeason} / ${CALENDAR.daysPerYear}`);
  check('1. gün İlkbahar 1/7, 28. gün Kış 7/7, 29. gün 2. yılın ilkbaharı', s1.key === 'spring' && s1.dayOfSeason === 1 && s1.daysInSeason === 7 && s28.key === 'winter' && s28.dayOfSeason === 7 && s28.year === 1 && s29.key === 'spring' && s29.year === 2, `${s28.key} ${s28.dayOfSeason}/${s28.daysInSeason} · ${s29.year}. yıl`);
  const winterDays = [];
  for (let d = 1; d <= 56; d++) if (getSeason(d, 0).cold) winterDays.push(d);
  check('kış 7 gün sürer (22-28. ve 50-56. günler)', winterDays.join() === [22, 23, 24, 25, 26, 27, 28, 50, 51, 52, 53, 54, 55, 56].join(), winterDays.join(','));

  // 2) Yaşlanma: 5 günde bir yaş; doğum günü yılda bir (her başlangıç için 28 ardışık günde tam bir kez); yıl dönümü 28 günde bir
  check('5 günde bir yaş', AGING.daysPerAge === 5 && LS.ageFromDays(24) === 4 && LS.ageFromDays(25) === 5 && LS.daysToNextAge(25) === 5, `${AGING.daysPerAge} gün`);
  let birthdayOk = true;
  for (let start = 1; start <= 200 && birthdayOk; start++) {
    let n = 0;
    for (let k = 0; k < CALENDAR.daysPerYear; k++) if (RI.isBirthday({ ageInDays: start + k, agedDays: 1 })) n++;
    const next = RI.daysToBirthday({ ageInDays: start });
    birthdayOk = n === 1 && RI.isBirthday({ ageInDays: start + next, agedDays: 1 }) && next >= 1 && next <= CALENDAR.daysPerYear;
  }
  check('doğum günü her sakin için takvim yılında (28 gün) tam bir kez; kalan gün doğru', birthdayOk);
  const wed = { weddingDay: 10, married: true };
  const anniv = [];
  for (let d = 10; d <= 70; d++) if (RI.isAnniversary(wed, d)) anniv.push(d);
  check('evlilik yıl dönümü 28 günde bir', anniv.join() === '38,66', anniv.join(','));
  check('doğum günleri bir yaşın ilk yarısına dağılır (5 günlük yaşta 2 gün)', LS.birthdaySpread() === 2 && LS.daysForAge(20, 3) === 101, `${LS.birthdaySpread()}`);

  // 3) Oyunda: yaşlar her gün bir gün ilerler; yaş 5 günde bir artar; yeni oyunda takvim kayması yok ve kayda yazılmaz
  sim.give({ wood: 999, stone: 999, food: 999, gold: 999 });
  const s = game.state;
  const who = s.characters.filter((c) => !c.role);
  const before = new Map(who.map((c) => [c.id, c.ageInDays]));
  const day0 = s.time.day;
  for (let guard = 0; s.time.day < day0 + 5 && guard < 24 * 7; guard++) sim.step(225);
  const grew = who.filter((c) => before.has(c.id) && c.ageInDays === before.get(c.id) + 5 && c.age === Math.floor(c.ageInDays / 5));
  check('5 günde herkes 5 gün-yaş ve tam bir yaş aldı', grew.length === who.length && who.length > 0, `${grew.length}/${who.length}`);
  const snap0 = game.scenes.current.saves.snapshot();
  check('yeni oyunda takvim kayması yok ve kayda yazılmıyor', !('calendar' in snap0) && SEAS.calendarOffset() === 0 && snap0.version === undefined, Object.keys(snap0).includes('calendar') ? 'yazıldı' : 'yok');

  // 4) Bozuk ya da eksik kayma sessizce 0'a düşer
  const bad = ['-3', -3, 1.5, 'x', null, { a: 1 }].map((offset) => SEAS.sanitizeCalendarOffset(offset));
  check('bozuk / eksik takvim kayması 0', bad.every((v) => v === 0) && SEAS.sanitizeCalendarOffset(12) === 12, bad.join(','));

  // 5) v42 fikstürü: 2. yıl, yazın 3. günü (4 günlük mevsim) -> 2. yıl, yazın 5. günü; yaşlar ve evreler aynı, gün sayacı aynı
  const src = JSON.parse(fixture);
  localStorage.setItem('lmgame.save.v2', fixture);
  game.events.emit('ui:load');
  const sn = getSeason(s.time.day);
  check('v42 -> v43: gün sayacı aynı, aynı yıl ve mevsim, mevsimin ortası (3/4 -> 5/7)', s.time.day === src.time.day && sn.year === 2 && sn.key === src.season && sn.dayOfSeason === 5 && (s.calendar?.offset ?? 0) > 0, `G${s.time.day} · ${sn.year}. yıl ${sn.name} ${sn.dayOfSeason}/${sn.daysInSeason} · kayma ${s.calendar?.offset}`);
  const old = new Map(src.characters.map((c) => [c.id, c]));
  const kept = s.characters.filter((c) => old.has(c.id) && c.age === Math.floor(old.get(c.id).ageInDays / 4) && c.lifeStage === old.get(c.id).lifeStage);
  const stages = new Set(s.characters.map((c) => c.lifeStage));
  check('v42 -> v43: herkesin yaşı ve evresi aynı (çocuk, genç, yetişkin, Kıdemli Bilge)', kept.length === src.characters.length && ['child', 'youth', 'adult', 'elder'].every((k) => stages.has(k)), `${kept.length}/${src.characters.length}`);
  check('v42 -> v43: piyasa yılı ve hikâye zinciri aynı (yıl düşmedi)', s.marketCycle?.announcedYear === src.marketCycle?.announcedYear && JSON.stringify(s.storyArcs?.current) === JSON.stringify(src.storyArcs?.current), `piyasa ${s.marketCycle?.announcedYear}`);
  sim.step(225);
  game.ui.render();
  const hud = document.querySelector('.hud-season')?.textContent ?? '';
  check('üst çubukta mevsim "Yaz 5/7" gibi görünür', hud === `${sn.name} ${getSeason(s.time.day).dayOfSeason}/7`, hud);
  return out;
}, fixture);
results.push(...out);
const ok = report(errors);
await browser.close();
process.exit(ok ? 0 : 1);
