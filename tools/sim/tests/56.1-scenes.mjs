// Aşama 56.1 — Sahne şartları doğrulaması: her sahne yalnızca gerçek şartı varken açılır, şartı yokken açılmaz.
// Durumlar oyunun kendi sistemleriyle kurulur (WeatherSystem, RelationshipSystem, ConflictSystem, HealthSystem, takvim).
import fs from 'fs';
import { openGame, createChecks, STEPS_PER_HOUR } from '../lib.mjs';

const { check, report } = createChecks();
const takvimRaw = JSON.parse(fs.readFileSync(new URL('../fixtures/save-v42-takvim.json', import.meta.url), 'utf8'));
const noKidsRaw = JSON.parse(fs.readFileSync(new URL('../fixtures/save-v42.json', import.meta.url), 'utf8'));

const { browser, page, errors } = await openGame({ seed: 42 });

// 1) Çocuksuz kasabada (save-v42: 0 çocuk) hiçbir çocuk sahnesi açılmaz
const noKidsRes = await page.evaluate(({ raw, stepsPerHour }) => {
  const { game } = window;
  game.state.restore(raw);
  game.scenes.switchTo('town');
  const sc = game.scenes.current;
  sc.weather.force('sunny');
  game.state.time.speed = 4;
  game.state.time.paused = false;
  const kidSceneIds = ['kids_hopscotch', 'kids_hide', 'kids_tag', 'kids_jumprope', 'kids_kite', 'kids_puddles', 'kids_snow', 'kids_story'];
  const opened = [];
  for (let i = 0; i < Math.round(6 * stepsPerHour); i++) {
    if (game.state.time.paused) game.state.time.paused = false;
    game.update(1 / 60);
  }
  for (const id of kidSceneIds) {
    if (sc.mahalle.tryStartScene({ hour: 17 }, id)) opened.push(id);
  }
  return { kidsCount: sc.world.characters.filter((c) => c.isChild).length, opened };
}, { raw: noKidsRaw, stepsPerHour: STEPS_PER_HOUR });

check('56.1: çocuksuz kasabada (save-v42) hiçbir çocuk sahnesi açılmaz', noKidsRes.kidsCount === 0 && noKidsRes.opened.length === 0, `kids=${noKidsRes.kidsCount}, opened=${JSON.stringify(noKidsRes.opened)}`);

// 2) Çocuklu kasabada (save-v42-takvim: 5 çocuk) 8 çocuk sahnesi gerçek şartıyla açılır, şartı yokken açılmaz
const kidsRes = await page.evaluate(({ raw, stepsPerHour }) => {
  const { game } = window;
  const results = {};

  const resetToDaytime = ({ weather = 'sunny', winter = false, afterRain = false } = {}) => {
    game.state.restore(raw);
    if (!winter) {
      // save-v42-takvim (23. gün) Kış'tadır; oyunun kendi takvim kaymasıyla (+14) Yaz mevsimine alınır
      game.state.calendar = { offset: 14 };
    }
    game.scenes.switchTo('town');
    const sc = game.scenes.current;
    game.state.time.speed = 4;
    game.state.time.paused = false;
    // 02:35 -> 14:35 ilerle (çocuklar okuldan çıkmış, tok ve boş zamanda olsun)
    for (let i = 0; i < Math.round(12 * stepsPerHour); i++) {
      if (game.state.time.paused) game.state.time.paused = false;
      game.update(1 / 60);
    }
    if (afterRain) {
      sc.weather.force('rainy');
      game.state.weather.rain = 0.8;
      game.update(1 / 60);
      sc.weather.force('sunny');
      game.state.weather.rain = 0;
    } else {
      sc.weather.force(weather);
      if (weather === 'rainy' || weather === 'thunderstorm') game.state.weather.rain = 0.8;
      else {
        game.state.weather.rain = 0;
        sc.mahalle.lastRainAt = -Infinity;
      }
    }
    sc.mahalle.dissolveAll('setup');
    sc.mahalle.typeCountToday.clear();
    sc.mahalle.personCountToday.clear();
    for (const c of sc.world.characters) c._inTalk = false;
    if (sc.talk?.active) sc.talk.active.length = 0;
    return sc;
  };

  // Güneşli yaz öğleden sonrası (~14:35)
  const scSun = resetToDaytime({ weather: 'sunny', winter: false });
  for (const id of ['kids_hopscotch', 'kids_hide', 'kids_tag', 'kids_jumprope', 'kids_kite']) {
    scSun.mahalle.dissolveAll('setup');
    scSun.mahalle.typeCountToday.clear();
    scSun.mahalle.personCountToday.clear();
    const s = scSun.mahalle.tryStartScene({ hour: game.state.time.hour }, id);
    results[`${id}_ok`] = Boolean(s && s.members.some((m) => scSun.world.getCharacter(m.id)?.isChild));
  }
  // Su birikintisi ve kardan adam güneşli yazda (yağmur yokken) AÇILMAMALI
  scSun.mahalle.dissolveAll('setup');
  results.kids_puddles_blocked_dry = !scSun.mahalle.tryStartScene({ hour: game.state.time.hour }, 'kids_puddles');
  results.kids_snow_blocked_summer = !scSun.mahalle.tryStartScene({ hour: game.state.time.hour }, 'kids_snow');

  // Yağmurda uçurtma ve seksek AÇILMAMALI
  scSun.weather.force('rainy');
  game.state.weather.rain = 0.8;
  results.kids_kite_blocked_rain = !scSun.mahalle.tryStartScene({ hour: game.state.time.hour }, 'kids_kite');
  results.kids_hopscotch_blocked_rain = !scSun.mahalle.tryStartScene({ hour: game.state.time.hour }, 'kids_hopscotch');

  // Yağmur sonrası yaz günü: su birikintisinde zıplama AÇILMALI
  const scPuddle = resetToDaytime({ afterRain: true, winter: false });
  results.kids_puddles_ok = Boolean(scPuddle.mahalle.tryStartScene({ hour: game.state.time.hour }, 'kids_puddles'));

  // Kış günü (save-v42-takvim'in kendi mevsimi): kardan adam / kartopu AÇILMALI
  const scWinter = resetToDaytime({ weather: 'sunny', winter: true });
  results.kids_snow_ok = Boolean(scWinter.mahalle.tryStartScene({ hour: game.state.time.hour }, 'kids_snow'));

  // Masal saati + çocuk hareketi: güneşli yaz akşamüstü (17:15)
  const scStory = resetToDaytime({ weather: 'sunny', winter: false });
  for (let i = 0; i < Math.round(2.6 * stepsPerHour); i++) {
    if (game.state.time.paused) game.state.time.paused = false;
    game.update(1 / 60);
  }
  scStory.mahalle.dissolveAll('setup');
  scStory.mahalle.typeCountToday.clear();
  scStory.mahalle.personCountToday.clear();
  for (const c of scStory.world.characters) c._inTalk = false;
  if (scStory.talk?.active) scStory.talk.active.length = 0;
  const sStory = scStory.mahalle.tryStartScene({ hour: game.state.time.hour }, 'kids_story');
  results.kids_story_ok = Boolean(sStory && sStory.members.some((m) => m.role === 'teller') && sStory.members.some((m) => m.role === 'kid'));

  // Çocukların sahne içinde gerçekten hareket ettiğini doğrula (yakalamaca: toplam yürüyüş mesafesi)
  scStory.mahalle.dissolveAll('setup');
  scStory.mahalle.typeCountToday.clear();
  scStory.mahalle.personCountToday.clear();
  game.state.time.speed = 1;
  const tagScene = scStory.mahalle.tryStartScene({ hour: game.state.time.hour }, 'kids_tag');
  let movedDist = 0;
  if (tagScene) {
    const prevPos = new Map(tagScene.members.map((m) => {
      const c = scStory.world.getCharacter(m.id);
      return [m.id, { x: c.x, y: c.y }];
    }));
    for (let i = 0; i < 420; i++) {
      if (game.state.time.paused) game.state.time.paused = false;
      game.update(1 / 60);
      for (const m of tagScene.members) {
        const c = scStory.world.getCharacter(m.id);
        const p = prevPos.get(m.id);
        if (c && p) {
          movedDist += Math.hypot(c.x - p.x, c.y - p.y);
          p.x = c.x;
          p.y = c.y;
        }
      }
    }
  }
  results.kids_actually_move = movedDist > 30;
  results.movedDist = Math.round(movedDist);

  return results;
}, { raw: takvimRaw, stepsPerHour: STEPS_PER_HOUR });

check('56.1 (Bölüm 2): seksek, saklambaç, yakalamaca, ip atlama ve uçurtma gerçek şartıyla açılır',
  kidsRes.kids_hopscotch_ok && kidsRes.kids_hide_ok && kidsRes.kids_tag_ok && kidsRes.kids_jumprope_ok && kidsRes.kids_kite_ok,
  JSON.stringify(kidsRes));
check('56.1 (Bölüm 2): su birikintisi yağmur sonrası, kardan adam kışın, masal saati büyük+çocukla açılır',
  kidsRes.kids_puddles_ok && kidsRes.kids_snow_ok && kidsRes.kids_story_ok,
  JSON.stringify(kidsRes));
check('56.1 (Bölüm 2): şartı yokken açılmaz (yağmurda uçurtma/seksek, kuruda birikinti, yazın kardan adam)',
  kidsRes.kids_kite_blocked_rain && kidsRes.kids_hopscotch_blocked_rain && kidsRes.kids_puddles_blocked_dry && kidsRes.kids_snow_blocked_summer,
  JSON.stringify(kidsRes));
check('56.1 (Bölüm 2): çocuklar sahnede gerçekten hareket eder', kidsRes.kids_actually_move, `movedDist=${kidsRes.movedDist}px`);

// 3) Bölüm 3 — Komşuluk (8 sahne, barışma dahil): gerçek şartıyla açılır, şartı yokken açılmaz
const neighRes = await page.evaluate(async ({ takvim, noKids, stepsPerHour }) => {
  const { game } = window;
  const out = {};

  // save-v42-takvim yaz akşamüstü (~17:30): yetişkinler mesai sonrası boş zamanda
  const setupEvening = (raw, { offset = 14, hours = 15, weather = 'sunny' } = {}) => {
    game.state.restore(raw);
    if (offset) game.state.calendar = { offset };
    game.scenes.switchTo('town');
    const sc = game.scenes.current;
    game.state.time.speed = 4;
    game.state.time.paused = false;
    for (let i = 0; i < Math.round(hours * stepsPerHour); i++) {
      if (game.state.time.paused) game.state.time.paused = false;
      game.update(1 / 60);
    }
    sc.weather.force(weather);
    game.state.weather.rain = weather === 'rainy' ? 0.8 : 0;
    game.state.weather.cloud = weather === 'sunny' ? 0 : 0.9;
    sc.mahalle.dissolveAll('setup');
    sc.mahalle.typeCountToday.clear();
    sc.mahalle.personCountToday.clear();
    return sc;
  };

  // Kapı önü çay, süpürme, çalgıcı, yeni gelene ekmek, usta işi eser
  const scEv = setupEvening(takvim, { offset: 14, hours: 15, weather: 'sunny' });
  const tryOne = (sc, id) => {
    sc.mahalle.dissolveAll('setup');
    sc.mahalle.typeCountToday.clear();
    sc.mahalle.personCountToday.clear();
    return sc.mahalle.tryStartScene({ hour: game.state.time.hour }, id);
  };

  out.porch_ok = Boolean(tryOne(scEv, 'neigh_porch_tea'));
  out.sweep_ok = Boolean(tryOne(scEv, 'neigh_sweep'));
  const sMus = tryOne(scEv, 'neigh_musician');
  out.musician_ok = Boolean(sMus && sMus.members.some((m) => m.role === 'musician' && scEv.world.getCharacter(m.id)?.quirk === 'musician'));
  // Yağmurda çalgıcı açılmamalı
  scEv.weather.force('rainy');
  game.state.weather.rain = 0.8;
  out.musician_blocked_rain = !tryOne(scEv, 'neigh_musician');
  scEv.weather.force('sunny');
  game.state.weather.rain = 0;

  // Yeni gelene ekmek: save-v42-takvim'de son 14 günde gelenler + ekmek var -> açılmalı; ekmek yokken açılmamalı
  const sBread = tryOne(scEv, 'neigh_bread_gift');
  out.bread_ok = Boolean(sBread && sBread.members.some((m) => m.role === 'newcomer'));
  const savedBread = game.state.resources.bread;
  game.state.resources.bread = 0;
  out.bread_blocked_empty = !tryOne(scEv, 'neigh_bread_gift');
  game.state.resources.bread = savedBread;

  // Yeni geleni olmayan eski kasabada (save-v42, son göç 61 gün önce) yeni gelene ekmek AÇILMAMALI
  const scOld = setupEvening(noKids, { offset: 0, hours: 5.2, weather: 'sunny' });
  out.bread_blocked_no_newcomer = !tryOne(scOld, 'neigh_bread_gift');

  // Hastaya çorba: kimse hasta değilken AÇILMAMALI; gerçek HealthSystem.fallIll ile hasta olunca kapısında AÇILMALI ve hasta sahneye çekilmemeli
  for (const c of scEv.world.characters) { c.illness = null; c.isInjured = false; }
  out.soup_blocked_healthy = !tryOne(scEv, 'neigh_soup_sick');
  const patient = scEv.world.characters.find((c) => !c.isChild && !c.role && !c.away && c.homeId !== null);
  scEv.health.fallIll(patient);
  const sSoup = tryOne(scEv, 'neigh_soup_sick');
  out.soup_ok = Boolean(sSoup && sSoup.targetCharId === patient.id && !sSoup.members.some((m) => m.id === patient.id));
  patient.illness = null;

  // Yıldız izleme: gündüz AÇILMAMALI
  out.stargaze_blocked_day = !tryOne(scEv, 'neigh_stargaze');

  // Usta işi eser gösterimi: 3 günden eski eser AÇILMAMALI; son 3 günde yapılmış eser 1 kez açılmalı, ikinci kez açılmamalı, esersiz açılmamalı
  const savedItems = game.state.masterworks.items;
  game.state.masterworks.items = savedItems.map((it) => ({ ...it, day: Math.max(1, game.state.time.day - 5) }));
  out.masterwork_blocked_old = !tryOne(scEv, 'neigh_masterwork');
  const { isEligibleForMahalle: isEligMw, neededGameMinutes: needMinMw } = await import('/src/systems/Mahalle.js');
  for (const c of scEv.world.characters) c._inTalk = false;
  if (scEv.talk?.active) scEv.talk.active.length = 0;
  const freeMaker = scEv.world.characters.find((c) => !c.isChild && isEligMw(game.state, c, game.state.time.hour, needMinMw(game.state.time.speed), 0));
  const recentItem = savedItems.length
    ? { ...savedItems[0], id: 99956, day: game.state.time.day, makerId: freeMaker?.id ?? savedItems[0].makerId }
    : { id: 99956, type: 'stoneFigure', day: game.state.time.day, makerId: freeMaker?.id ?? 1 };
  game.state.masterworks.items = [recentItem, ...savedItems.map((it) => ({ ...it, day: Math.max(1, game.state.time.day - 5) }))];
  const sMw = tryOne(scEv, 'neigh_masterwork');
  out.masterwork_ok = Boolean(sMw && sMw.extra && sMw.masterworkId === recentItem.id);
  if (sMw) {
    for (let i = 0; i < 650; i++) {
      if (game.state.time.paused) game.state.time.paused = false;
      game.update(1 / 60);
      if (!scEv.mahalle.active.includes(sMw)) break;
    }
  }
  out.masterwork_blocked_repeat = !tryOne(scEv, 'neigh_masterwork');
  game.state.masterworks.items = [];
  out.masterwork_blocked_none = !tryOne(scEv, 'neigh_masterwork');
  game.state.masterworks.items = savedItems;

  // Yıldız izleme: şenliksiz açık gecede (~22:35, gece kuşları uyanık) AÇILMALI; yağmurlu gecede AÇILMAMALI
  const scNight = setupEvening(takvim, { offset: 14, hours: 20.0, weather: 'sunny' });
  out.stargaze_ok = Boolean(tryOne(scNight, 'neigh_stargaze'));
  scNight.weather.force('rainy');
  game.state.weather.rain = 0.8;
  out.stargaze_blocked_rain = !tryOne(scNight, 'neigh_stargaze');

  // Barışma sahnesi: küs kimse yokken AÇILMAMALI; gerçek küs çift + arabulucu varken açılıp var olan ConflictSystem.reconcile'ı çalıştırmalı
  const scRec = setupEvening(takvim, { offset: 14, hours: 14.5, weather: 'sunny' });
  // Mevcut tüm küs / kırgın çiftleri oyunun kendi reconcile metoduyla barıştır ki kasaba barış içinde olsun
  const adults = scRec.world.characters.filter((c) => !c.isChild && !c.role && !c.away);
  for (let i = 0; i < adults.length; i++) {
    for (let j = i + 1; j < adults.length; j++) {
      if (scRec.conflicts.canReconcile(adults[i], adults[j])) {
        scRec.conflicts.reconcile(adults[i], adults[j], 'chat');
      }
      if (scRec.relationships.get(adults[i], adults[j]) < 0) scRec.relationships.set(adults[i], adults[j], 5);
    }
  }
  out.reconcile_blocked_peace = !tryOne(scRec, 'neigh_reconcile');

  // Boş iki yetişkini gerçek RelationshipSystem ile küs yap, üçüncü boş yetişkini ortak dost yap
  const { isEligibleForMahalle, neededGameMinutes } = await import('/src/systems/Mahalle.js');
  const needMin = neededGameMinutes(game.state.time.speed);
  for (const c of scRec.world.characters) c._inTalk = false;
  if (scRec.talk?.active) scRec.talk.active.length = 0;
  const freeAdults = adults.filter((c) => isEligibleForMahalle(game.state, c, game.state.time.hour, needMin, 0));
  if (freeAdults.length >= 3) {
    const a = freeAdults[0];
    const byDist = freeAdults.slice(1).sort((x, y) => Math.hypot(x.tileX - a.tileX, x.tileY - a.tileY) - Math.hypot(y.tileX - a.tileX, y.tileY - a.tileY));
    const [b, med] = byDist;
    scRec.relationships.set(a, b, -28);
    scRec.relationships.set(med, a, 35);
    scRec.relationships.set(med, b, 35);
    let reconciledEvent = false;
    const off = game.events.on('relationship:reconciled', ({ a: ra, b: rb }) => {
      if ((ra.id === a.id && rb.id === b.id) || (ra.id === b.id && rb.id === a.id)) reconciledEvent = true;
    });
    const beforeCount = game.state.stats.reconciliations ?? 0;
    const beforeScore = scRec.relationships.get(a, b);
    const sRec = tryOne(scRec, 'neigh_reconcile');
    out.reconcile_opened = Boolean(sRec);
    if (sRec) {
      for (let i = 0; i < 650; i++) {
        if (game.state.time.paused) game.state.time.paused = false;
        game.update(1 / 60);
        if (!scRec.mahalle.active.includes(sRec)) break;
      }
    }
    off();
    out.reconcile_event = reconciledEvent;
    out.reconcile_stats_inc = (game.state.stats.reconciliations ?? 0) > beforeCount;
    out.reconcile_score_up = scRec.relationships.get(a, b) > beforeScore;
  }

  return out;
}, { takvim: takvimRaw, noKids: noKidsRaw, stepsPerHour: STEPS_PER_HOUR });

check('56.1 (Bölüm 3): çay, süpürme, çalgıcı, ekmek, çorba, eser ve yıldız gerçek şartıyla açılır',
  neighRes.porch_ok && neighRes.sweep_ok && neighRes.musician_ok && neighRes.bread_ok && neighRes.masterwork_ok && neighRes.soup_ok && neighRes.stargaze_ok,
  JSON.stringify(neighRes));
check('56.1 (Bölüm 3): şartı yokken komşuluk sahneleri açılmaz (yağmurda çalgıcı/yıldız, ekmeksiz/yeni gelensiz, esersiz/eski/tekrar eser, hastasız, gündüz yıldız)',
  neighRes.musician_blocked_rain && neighRes.bread_blocked_empty && neighRes.bread_blocked_no_newcomer && neighRes.masterwork_blocked_old && neighRes.masterwork_blocked_repeat && neighRes.masterwork_blocked_none && neighRes.soup_blocked_healthy && neighRes.stargaze_blocked_day && neighRes.stargaze_blocked_rain,
  JSON.stringify(neighRes));
check('56.1 (Bölüm 3): barışma sahnesi yalnızca küs varken açılır ve var olan ConflictSystem.reconcile ile barıştırır',
  neighRes.reconcile_blocked_peace && neighRes.reconcile_opened && neighRes.reconcile_event && neighRes.reconcile_stats_inc && neighRes.reconcile_score_up,
  JSON.stringify(neighRes));

// 4) Bölüm 4 — Küçük aksilikler (6 sahne): gerçek şartla açılır, hayvan yerine döner, mal kaybı/yaralanma/suç yok
const mishapRes = await page.evaluate(({ takvim, noKids, stepsPerHour }) => {
  const { game } = window;
  const out = {};

  const setup = (raw, { offset = 14, hours = 15, weather = 'sunny' } = {}) => {
    game.state.restore(raw);
    if (offset) game.state.calendar = { offset };
    game.scenes.switchTo('town');
    const sc = game.scenes.current;
    game.state.time.speed = 4;
    game.state.time.paused = false;
    for (let i = 0; i < Math.round(hours * stepsPerHour); i++) {
      if (game.state.time.paused) game.state.time.paused = false;
      game.update(1 / 60);
    }
    sc.weather.force(weather);
    game.state.weather.rain = weather === 'rainy' ? 0.8 : 0;
    game.state.weather.cloud = weather === 'sunny' ? 0 : 0.9;
    sc.mahalle.dissolveAll('setup');
    sc.mahalle.typeCountToday.clear();
    sc.mahalle.personCountToday.clear();
    return sc;
  };
  const tryOne = (sc, id) => {
    sc.mahalle.dissolveAll('setup');
    sc.mahalle.typeCountToday.clear();
    sc.mahalle.personCountToday.clear();
    return sc.mahalle.tryStartScene({ hour: game.state.time.hour }, id);
  };
  const runUntilDone = (sc, scene) => {
    for (let i = 0; i < 650; i++) {
      if (game.state.time.paused) game.state.time.paused = false;
      game.update(1 / 60);
      if (!sc.mahalle.active.includes(scene)) break;
    }
  };

  // Güneşli yaz akşamüstü (17:35) — save-v42-takvim (kediler, tavuk kümesi, keçi ağılı, banklar var)
  const scSun = setup(takvim, { offset: 14, hours: 15, weather: 'sunny' });
  out.hat_ok = Boolean(tryOne(scSun, 'mishap_wind_hat'));
  out.bench_ok = Boolean(tryOne(scSun, 'mishap_same_bench'));

  // Yağmurda çamaşır toplama: güneşlide AÇILMAMALI; yaz yağmurunda AÇILMALI; kış karında AÇILMAMALI
  out.laundry_blocked_sunny = !tryOne(scSun, 'mishap_laundry_rain');
  scSun.weather.force('rainy');
  game.state.weather.rain = 0.8;
  out.laundry_ok = Boolean(tryOne(scSun, 'mishap_laundry_rain'));
  out.bench_blocked_rain = !tryOne(scSun, 'mishap_same_bench');

  // Yük dökülmesi sonuna kadar oynanır: mal kaybı, yaralanma, suç yok
  scSun.weather.force('sunny');
  game.state.weather.rain = 0;
  const resBefore = JSON.stringify(game.state.resources);
  const crimesBefore = game.state.stats?.crimes ?? 0;
  const injBefore = scSun.world.characters.filter((c) => c.isInjured).length;
  const sSpill = tryOne(scSun, 'mishap_spill');
  out.spill_ok = Boolean(sSpill);
  if (sSpill) runUntilDone(scSun, sSpill);
  out.zero_loss_injury_crime = (game.state.stats?.crimes ?? 0) === crimesBefore
    && scSun.world.characters.filter((c) => c.isInjured).length === injBefore
    && JSON.parse(resBefore).wood <= game.state.resources.wood
    && JSON.parse(resBefore).food <= game.state.resources.food + 15; // normal yemek tüketimi hariç mal kaybı yok

  const scWinterRain = setup(takvim, { offset: 0, hours: 15, weather: 'rainy' });
  out.laundry_blocked_winter = !tryOne(scWinterRain, 'mishap_laundry_rain');

  // Kedi yüksekte kaldı: gerçek kediyle oynanır ve sonunda yürünür yere döner; kedi yokken açılmaz
  const scCat = setup(takvim, { offset: 14, hours: 15, weather: 'sunny' });
  const sCat = tryOne(scCat, 'mishap_cat_stuck');
  out.cat_ok = Boolean(sCat && sCat.animalId);
  let catLifted = false;
  if (sCat) {
    const cat = game.state.animals.find((a) => a.id === sCat.animalId);
    for (let i = 0; i < 650; i++) {
      if (game.state.time.paused) game.state.time.paused = false;
      game.update(1 / 60);
      if ((cat?._mahalleYOffset ?? 0) > 0) catLifted = true;
      if (!scCat.mahalle.active.includes(sCat)) break;
    }
    out.cat_lifted_and_returned = catLifted && cat && !cat._mahalleId && (cat._mahalleYOffset ?? 0) === 0 && scCat.world.map.isWalkable(cat.tileX, cat.tileY);
  }
  const savedAnimals = game.state.animals;
  game.state.animals = savedAnimals.filter((a) => a.kind !== 'cat');
  out.cat_blocked_no_cat = !tryOne(scCat, 'mishap_cat_stuck');
  game.state.animals = savedAnimals;

  // Kaçan tavuk / keçi: kümesi/ağılı olan kasabada (save-v42-takvim) açılır ve hayvan ağılına döner; olmayan kasabada (save-v42) açılmaz
  const scEsc = setup(takvim, { offset: 14, hours: 15, weather: 'sunny' });
  const sEsc = tryOne(scEsc, 'mishap_escape_animal');
  out.escape_ok = Boolean(sEsc && sEsc.flockRef?.animal?._mahalleEscaped === true);
  if (sEsc) {
    runUntilDone(scEsc, sEsc);
    out.escape_returned = sEsc.flockRef.animal._mahalleEscaped === false;
  }
  const scNoCoop = setup(noKids, { offset: 0, hours: 5.2, weather: 'sunny' });
  out.escape_blocked_no_pen = !tryOne(scNoCoop, 'mishap_escape_animal');

  return out;
}, { takvim: takvimRaw, noKids: noKidsRaw, stepsPerHour: STEPS_PER_HOUR });

check('56.1 (Bölüm 4): yük dökülmesi, kedi kurtarma, kaçan hayvan, yağmurda çamaşır, uçan şapka ve aynı bank gerçek şartıyla açılır',
  mishapRes.spill_ok && mishapRes.cat_ok && mishapRes.escape_ok && mishapRes.laundry_ok && mishapRes.hat_ok && mishapRes.bench_ok,
  JSON.stringify(mishapRes));
check('56.1 (Bölüm 4): aksilik şartı yokken açılmaz (güneş/kışta çamaşır, yağmurda bank, kedisiz kedi, kümes/keçisiz kaçış)',
  mishapRes.laundry_blocked_sunny && mishapRes.laundry_blocked_winter && mishapRes.bench_blocked_rain && mishapRes.cat_blocked_no_cat && mishapRes.escape_blocked_no_pen,
  JSON.stringify(mishapRes));
check('56.1 (Bölüm 4): gerçek hayvanlar sahne sonunda yerine döner; mal kaybı, yaralanma ve suç yoktur',
  mishapRes.cat_lifted_and_returned && mishapRes.escape_returned && mishapRes.zero_loss_injury_crime,
  JSON.stringify(mishapRes));
check('56.1: sayfa hatası yok', errors.length === 0, errors.join('; '));

await browser.close();
report();
