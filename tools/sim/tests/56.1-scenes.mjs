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
  const scTag = resetToDaytime({ weather: 'sunny', winter: false });
  game.state.time.speed = 1;
  const tagScene = scTag.mahalle.tryStartScene({ hour: game.state.time.hour }, 'kids_tag');
  let movedDist = 0;
  if (tagScene) {
    const prevPos = new Map(tagScene.members.map((m) => {
      const c = scTag.world.getCharacter(m.id);
      return [m.id, { x: c.x, y: c.y }];
    }));
    for (let i = 0; i < 420; i++) {
      if (game.state.time.paused) game.state.time.paused = false;
      game.update(1 / 60);
      for (const m of tagScene.members) {
        const c = scTag.world.getCharacter(m.id);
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

  // Yeni gelene ekmek: bir sakine bugünün "göçmen olarak katıldı" anısı verilir (gerçek göçün bıraktığı iz) + ekmek var -> açılmalı
  const arrive = (c, day) => { c.memories = [{ day, hour: 9, text: 'Kasabaya göçmen olarak katıldı', icon: 'heart', kind: 'arrival' }, ...(c.memories ?? []).filter((m) => m.kind !== 'arrival')]; };
  const clearBread = () => { if (game.state.mahalle) delete game.state.mahalle.bread; };
  const today = game.state.time.day;
  const grown = scEv.world.characters.filter((c) => !c.isChild && !c.role);
  for (const c of grown) c.memories = (c.memories ?? []).filter((m) => m.kind !== 'arrival');
  for (const c of grown) arrive(c, today - 60);
  const M = await import('/src/systems/Mahalle.js');
  const freeNow = grown.filter((c) => M.isEligibleForMahalle(game.state, c, game.state.time.hour, M.neededGameMinutes(4), 0)); // sahneye gelebilecek iki sakin
  const [fresh, second] = freeNow;
  arrive(fresh, today - 5);
  clearBread();
  out.bread_blocked_old_arrival = !tryOne(scEv, 'neigh_bread_gift'); // 5 günden eski
  arrive(fresh, today - 4);
  const sBread = tryOne(scEv, 'neigh_bread_gift');
  out.bread_giver_not_new = Boolean(sBread && sBread.members.every((m) => m.role === 'newcomer' ? m.id === fresh.id : m.id !== fresh.id));
  arrive(second, today);
  out.bread_once_a_day = !tryOne(scEv, 'neigh_bread_gift'); // aynı gün ikinci ekmek yok
  scEv.mahalle.dissolveAll('setup');
  // Ertesi gün: ilk kişi bir daha almaz, ikinci alabilir
  clearBread();
  game.state.mahalle ??= { last: {}, recent: [] };
  game.state.mahalle.bread = [[fresh.id, today - 1]];
  const sNext = tryOne(scEv, 'neigh_bread_gift');
  out.bread_once_a_person = Boolean(sNext && sNext.members.find((m) => m.role === 'newcomer').id === second.id);
  scEv.mahalle.dissolveAll('setup');
  const kept = M.sanitizeMahalle(JSON.parse(JSON.stringify(game.state.mahalle)), new Set(grown.map((c) => c.id)), today);
  out.bread_saved = Boolean(kept?.bread?.length) && JSON.stringify(kept).length <= 512 && !M.sanitizeMahalle(kept, null, today + 10)?.bread;
  clearBread();
  out.bread_ok = Boolean(sBread && sBread.members.some((m) => m.role === 'newcomer'));
  const savedBread = game.state.resources.bread;
  clearBread();
  game.state.resources.bread = 0;
  out.bread_blocked_empty = !tryOne(scEv, 'neigh_bread_gift');
  game.state.resources.bread = savedBread;

  // Yeni geleni olmayan eski kasabada (save-v42, son göç 61 gün önce) yeni gelene ekmek AÇILMAMALI
  clearBread();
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
check('56.1: yeni gelene ekmek yalnızca son 5 günde gelene, kişi başına bir, günde en çok bir kez; götüren yeni gelen değil; kayıtta kalır',
  neighRes.bread_blocked_old_arrival && neighRes.bread_giver_not_new && neighRes.bread_once_a_day && neighRes.bread_once_a_person && neighRes.bread_saved,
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
    // (57) Aynı kasabanın aynı saatine yeniden baştan gidilmez: son saatten önceki hâl bir kez oynanıp saklanır, son saat her seferinde oynanır
    const key = [raw.time.day, raw.characters.length, offset, hours].join('/');
    const saved = (window.__towns ??= {});
    const run = (h) => { for (let i = 0; i < Math.round(h * stepsPerHour); i++) { game.state.time.paused = false; game.update(1 / 60); } };
    game.state.time.speed = 4;
    if (!saved[key]) {
      run(hours - 1);
      saved[key] = JSON.stringify({ ...game.scenes.current.saves.snapshot(), version: raw.version === 42 ? 43 : raw.version, savedAt: 1 });
    }
    game.state.restore(JSON.parse(saved[key]));
    game.scenes.switchTo('town');
    game.state.time.speed = 4;
    run(1);
    const sc = game.scenes.current;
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
  // Sahnenin gerçek şartı boş (ya da yanında yer olan) bir bank: bankta oturanlar / banka yürüyenler kalkar
  for (const c of scSun.world.characters.filter((x) => x.task?.activity === 'bench')) {
    scSun.world.releaseAll(c.id);
    c.clearPath();
    c.task = null;
    c.pose = 'stand';
  }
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

// 5) Bölüm A/B/C — Diziliş, örtüşmeme, eşyalar, kaçan hayvan yürünür yolu, rol/şart söz uyumu, Türkçe ekler ve yaklaşan şenlik koruması
const polishRes = await page.evaluate(async ({ takvim, stepsPerHour }) => {
  const { game } = window;
  const linesMod = await import('/src/data/mahalleLines.js');
  const { MAHALLE_LINES, MAHALLE_JOURNAL } = linesMod;
  const out = {
    occlusionCount: 0,
    formationOk: {},
    propsOk: {},
    escapePathTiles: 0,
    escapeUnwalkable: 0,
    lineChecks: 0,
    roleViolations: [],
    condViolations: [],
    truncatedLines: 0,
    duplicateInScene: 0,
    grammarOk: false,
    imminentFestBlocked: false,
  };

  const hasOcclusion = (spots) => {
    for (let i = 0; i < spots.length; i++) {
      for (let j = i + 1; j < spots.length; j++) {
        if (spots[i].x === spots[j].x && Math.abs(spots[i].y - spots[j].y) <= 1) return true;
      }
    }
    return false;
  };

  const setup = (hours, weather = 'sunny', winter = false) => {
    game.state.restore(takvim);
    if (!winter) game.state.calendar = { offset: 14 };
    game.scenes.switchTo('town');
    // (57) Aynı kasabanın aynı saatine yeniden baştan gidilmez: son saatten önceki hâl bir kez oynanıp saklanır, son saat her seferinde oynanır
    const raw = takvim;
    const key = [raw.time.day, raw.characters.length, winter ? 0 : 14, hours].join('/');
    const saved = (window.__towns ??= {});
    const run = (h) => { for (let i = 0; i < Math.round(h * stepsPerHour); i++) { game.state.time.paused = false; game.update(1 / 60); } };
    game.state.time.speed = 4;
    if (!saved[key]) {
      run(hours - 1);
      saved[key] = JSON.stringify({ ...game.scenes.current.saves.snapshot(), version: raw.version === 42 ? 43 : raw.version, savedAt: 1 });
    }
    game.state.restore(JSON.parse(saved[key]));
    game.scenes.switchTo('town');
    game.state.time.speed = 4;
    run(1);
    const sc = game.scenes.current;
    sc.weather.force(weather);
    game.state.weather.rain = weather === 'rainy' ? 0.8 : 0;
    game.state.weather.cloud = weather === 'sunny' ? 0 : 0.85;
    sc.mahalle.dissolveAll('setup');
    sc.mahalle.typeCountToday.clear();
    sc.mahalle.personCountToday.clear();
    for (const c of sc.world.characters) c._inTalk = false;
    if (sc.talk?.active) sc.talk.active.length = 0;
    return sc;
  };

  const checkSceneLines = (sceneLog, weatherState) => {
    const bank = MAHALLE_LINES[sceneLog.key] ?? {};
    const seenInScene = new Set();
    const allEntries = [];
    for (const [k, arr] of Object.entries(bank)) {
      if (Array.isArray(arr)) for (const e of arr) allEntries.push(typeof e === 'string' ? { t: e, _pool: k } : e);
    }
    const persBank = MAHALLE_LINES.personality ?? {};
    for (const arr of Object.values(persBank)) {
      if (Array.isArray(arr)) for (const e of arr) allEntries.push(typeof e === 'string' ? { t: e } : e);
    }

    for (const ln of sceneLog.lines ?? []) {
      out.lineChecks++;
      const txt = ln.text ?? '';
      if (txt.includes('…') || txt.length > 45) out.truncatedLines++;
      if (seenInScene.has(txt)) out.duplicateInScene++;
      seenInScene.add(txt);

      // Veride rol listesi varsa tam eşleşme şartı
      const matched = allEntries.find((e) => {
        if (e.t === txt) return true;
        if (!e.t.includes('{')) return false;
        const re = new RegExp('^' + e.t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\\\{[a-zA-Z]+\\\}/g, '.+') + '$');
        return re.test(txt);
      });
      if (!matched || !Array.isArray(matched.roles)) {
        // Eski string-dizili veri (2679e9f) ya da rolü olmayan söz
        const isPers = matched && (matched.allow || Object.values(persBank).some((arr) => arr.includes(matched) || arr.includes(txt)));
        if (!isPers) out.roleViolations.push(`noRoleMeta:${sceneLog.key}:${ln.role}:${txt}`);
      } else if (!matched.roles.includes(ln.role)) {
        out.roleViolations.push(`wrongRole:${sceneLog.key}:${ln.role}:${txt}`);
      }

      // Bilinen yanlış-rol ve hava/mevsim ihlalleri (eski kodda doğrudan yakalanır)
      if (/Sakarlığım tuttu/i.test(txt) && ln.role !== 'carrier') out.roleViolations.push(`spillRole:${ln.role}:${txt}`);
      if (/küs kalmasın|El sıkışın/i.test(txt) && ln.role !== 'mediator') out.roleViolations.push(`recRole:${ln.role}:${txt}`);
      if (/ustanın yeni işi çıkmış/i.test(txt) && ln.role === 'maker') out.roleViolations.push(`mwRole:${ln.role}:${txt}`);
      if (/Neredesiniz, az kaldı/i.test(txt) && ln.role !== 'seeker') out.roleViolations.push(`hideRole:${ln.role}:${txt}`);
      if (/müzik sesi geliyor/i.test(txt) && ln.role === 'musician') out.roleViolations.push(`musRole:${ln.role}:${txt}`);
      if (/Ben önündeyim, yakalıyorum/i.test(txt) && ln.role !== 'catcher') out.roleViolations.push(`hatRole:${ln.role}:${txt}`);

      const isSunny = (ln.sunnyDay !== undefined) ? ln.sunnyDay : (weatherState.weather === 'sunny' && !weatherState.raining);
      const isWinter = (ln.season ?? sceneLog.season) === 'winter';
      const isRaining = (ln.raining !== undefined) ? ln.raining : weatherState.raining;
      if (/Güneş tam|Güneşe değecek|güneşte pırıl/i.test(txt) && !isSunny) out.condViolations.push(`sunIn:${weatherState.weather}:${txt}`);
      if (/Yapraklar birikmiş/i.test(txt) && isWinter) out.condViolations.push(`leavesInWinter:${txt}`);
      if (/Yağmur dindi/i.test(txt) && isRaining) out.condViolations.push(`rainStoppedWhileRaining:${txt}`);
    }
  };

  // A) Diziliş ve eşyalar (gerçek kasaba sahneleri — her sahne kendi temiz saatinde açılır ki 19:00 şenliğine taşmasın)
  const runScene = (scRef, s, onTick = null) => {
    for (let i = 0; i < 650; i++) {
      if (game.state.time.paused) game.state.time.paused = false;
      game.update(1 / 60);
      if (onTick) onTick(i);
      if (!scRef.mahalle.active.includes(s)) break;
    }
    return scRef.mahalle.log.find((l) => l.id === s.id);
  };
  const spotOf = (s, role) => s.members.find((m) => m.role === role)?.spot ?? null;

  // 1) Masal: anlatan ortada (anchor), çocuklar önünde yarım halka (y > anchor.y), ön orta (0,1) boş
  const scStoryF = setup(14.5, 'sunny', false);
  const sStory = scStoryF.mahalle.tryStartScene({ hour: game.state.time.hour }, 'kids_story');
  if (sStory) {
    const spots = sStory.members.map((m) => m.spot);
    if (hasOcclusion(spots)) out.occlusionCount++;
    const tSp = spotOf(sStory, 'teller');
    const kidSpots = sStory.members.filter((m) => m.role === 'kid').map((m) => m.spot);
    const frontClear = !spots.some((p) => p.x === sStory.anchor.x && p.y === sStory.anchor.y + 1);
    out.formationOk.kids_story = Boolean(tSp && tSp.x === sStory.anchor.x && tSp.y === sStory.anchor.y && frontClear && kidSpots.every((k) => k.y > tSp.y));
    const lg = runScene(scStoryF, sStory);
    if (lg) checkSceneLines(lg, { weather: 'sunny', raining: false });
  }

  // 2) Çalgıcı: çalgıcı önde (anchor), önü (0,1) boş, elinde lute, dinleyenler yarım halka
  const scMusF = setup(14.5, 'sunny', false);
  const sMus = scMusF.mahalle.tryStartScene({ hour: game.state.time.hour }, 'neigh_musician');
  if (sMus) {
    const spots = sMus.members.map((m) => m.spot);
    if (hasOcclusion(spots)) out.occlusionCount++;
    const mSp = spotOf(sMus, 'musician');
    const frontClear = !spots.some((p) => p.x === sMus.anchor.x && p.y === sMus.anchor.y + 1);
    out.formationOk.neigh_musician = Boolean(mSp && mSp.x === sMus.anchor.x && mSp.y === sMus.anchor.y && frontClear);
    let sawLute = false;
    const musChar = scMusF.world.getCharacter(sMus.members.find((m) => m.role === 'musician')?.id);
    const lg = runScene(scMusF, sMus, () => { if (sMus.phase === 'main' && musChar?.prop === 'lute') sawLute = true; });
    out.propsOk.lute = sawLute;
    if (lg) checkSceneLines(lg, { weather: 'sunny', raining: false });
  }

  // 3) Süpürme: yan yana ve gerçek c.tool === 'broom'
  const scSwF = setup(14.5, 'sunny', false);
  const sSweep = scSwF.mahalle.tryStartScene({ hour: game.state.time.hour }, 'neigh_sweep');
  if (sSweep) {
    const spots = sSweep.members.map((m) => m.spot);
    if (hasOcclusion(spots)) out.occlusionCount++;
    out.formationOk.neigh_sweep = spots.length >= 2 && spots[0].y === spots[1].y && spots[0].x !== spots[1].x;
    let sawBroom = false;
    const lg = runScene(scSwF, sSweep, () => {
      if (sSweep.phase === 'main' && sSweep.members.some((m) => scSwF.world.getCharacter(m.id)?.tool === 'broom')) sawBroom = true;
    });
    out.propsOk.broom = sawBroom;
    if (lg) checkSceneLines(lg, { weather: 'sunny', raining: false });
  }

  // 4) İp atlama: iki çeviren aynı yatay satırda, atlayan ortada (okul sonrası 15:20)
  const scKids = setup(12.8, 'sunny', false);
  // İp atlamanın gerçek şartı: dışarıda ve boş en az iki çocuk. Önceki sahnelerin akışı o an kimin aç ya da
  // içeride olduğunu değiştirdiğinden, dışarıdaki çocuklar burada tok ve dinlenmiş (boş zaman) olarak hazırlanır.
  for (const k of scKids.world.characters.filter((c) => c.isChild && c.visible && (c.insideBuildingId ?? null) === null)) {
    k.needs.hunger = 100;
    k.needs.energy = 100;
    scKids.world.releaseAll(k.id);
    k.clearPath();
    k.task = null;
  }
  const sJump = scKids.mahalle.tryStartScene({ hour: game.state.time.hour }, 'kids_jumprope');
  if (sJump) {
    const spots = sJump.members.map((m) => m.spot);
    if (hasOcclusion(spots)) out.occlusionCount++;
    const turners = sJump.members.filter((m) => m.role === 'turner').map((m) => m.spot);
    const jSp = spotOf(sJump, 'jumper');
    out.formationOk.kids_jumprope = Boolean(
      jSp && turners.length >= 2 && turners[0].y === turners[1].y && turners[0].y === jSp.y
      && Math.min(turners[0].x, turners[1].x) < jSp.x && jSp.x < Math.max(turners[0].x, turners[1].x),
    );
  }

  // 5) Barışma: iki küs yan yana birbirine dönük, arabulucu bir adım geride ortada
  const scRec = setup(14.5, 'sunny', false);
  const { isEligibleForMahalle, neededGameMinutes } = await import('/src/systems/Mahalle.js');
  const adultsRec = scRec.world.characters.filter((c) => !c.isChild && isEligibleForMahalle(game.state, c, game.state.time.hour, neededGameMinutes(4), 0));
  if (adultsRec.length >= 3) {
    const a = adultsRec[0];
    const [b, med] = adultsRec.slice(1).sort((x, y) => Math.hypot(x.tileX - a.tileX, x.tileY - a.tileY) - Math.hypot(y.tileX - a.tileX, y.tileY - a.tileY));
    scRec.relationships.set(a, b, -28);
    scRec.relationships.set(med, a, 35);
    scRec.relationships.set(med, b, 35);
    const sRec = scRec.mahalle.tryStartScene({ hour: game.state.time.hour }, 'neigh_reconcile');
    if (sRec) {
      const spots = sRec.members.map((m) => m.spot);
      if (hasOcclusion(spots)) out.occlusionCount++;
      const sa = spotOf(sRec, 'sideA');
      const sb = spotOf(sRec, 'sideB');
      const sm = spotOf(sRec, 'mediator');
      out.formationOk.neigh_reconcile = Boolean(
        sa && sb && sm && sa.y === sb.y && Math.abs(sa.x - sb.x) >= 2
        && sm.y < sa.y && sm.x > Math.min(sa.x, sb.x) && sm.x < Math.max(sa.x, sb.x),
      );
      const lg = runScene(scRec, sRec);
      if (lg) checkSceneLines(lg, { weather: 'sunny', raining: false });
    }
  }

  // 6) Yük dökülmesi, uçan şapka (_mahalleBareHead), aynı bank, bulutlu çay ve kış süpürme söz denetimi
  for (const key of ['mishap_spill', 'mishap_wind_hat', 'mishap_same_bench']) {
    const scLines = setup(14.5, 'sunny', false);
    const s = scLines.mahalle.tryStartScene({ hour: game.state.time.hour }, key);
    if (!s) continue;
    if (hasOcclusion(s.members.map((m) => m.spot))) out.occlusionCount++;
    let bareHeadSeen = false;
    const ownerChar = key === 'mishap_wind_hat' ? scLines.world.getCharacter(s.members.find((m) => m.role === 'owner')?.id) : null;
    const lg = runScene(scLines, s, () => {
      if (ownerChar && s.phase === 'main' && s.propState?.hatVisible && ownerChar._mahalleBareHead) bareHeadSeen = true;
    });
    if (key === 'mishap_wind_hat') out.propsOk.bareHead = bareHeadSeen;
    if (lg) checkSceneLines(lg, { weather: 'sunny', raining: false });
  }

  // Bulutlu havada kapı önü çayı ("Güneş tam kapı önüne vuruyor" söylenmemeli)
  const scCloudy = setup(14.5, 'cloudy', false);
  const sTea = scCloudy.mahalle.tryStartScene({ hour: game.state.time.hour }, 'neigh_porch_tea');
  if (sTea) {
    if (hasOcclusion(sTea.members.map((m) => m.spot))) out.occlusionCount++;
    for (let i = 0; i < 650; i++) {
      if (game.state.time.paused) game.state.time.paused = false;
      game.update(1 / 60);
      if (!scCloudy.mahalle.active.includes(sTea)) break;
    }
    const lg = scCloudy.mahalle.log.find((l) => l.id === sTea.id);
    if (lg) checkSceneLines(lg, { weather: 'cloudy', raining: false });
  }

  // Kışın süpürme ("Yapraklar birikmiş" söylenmemeli)
  const scWin = setup(14.5, 'sunny', true);
  const sWinSw = scWin.mahalle.tryStartScene({ hour: game.state.time.hour }, 'neigh_sweep');
  if (sWinSw) {
    for (let i = 0; i < 650; i++) {
      if (game.state.time.paused) game.state.time.paused = false;
      game.update(1 / 60);
      if (!scWin.mahalle.active.includes(sWinSw)) break;
    }
    const lg = scWin.mahalle.log.find((l) => l.id === sWinSw.id);
    if (lg) checkSceneLines(lg, { weather: 'sunny', raining: false });
  }

  // 7) Kaçan hayvan yürünmez karoya (bina/çit/su) ASLA girmez
  const scEsc2 = setup(14.5, 'sunny', false);
  // Sahne o anın şartına bağlı (ağılın yanında boş komşu ve diziliş yeri): en çok bir oyun saati beklenir
  let sEsc2 = scEsc2.mahalle.tryStartScene({ hour: game.state.time.hour }, 'mishap_escape_animal');
  for (let k = 0; k < 4 && !sEsc2; k++) {
    for (let i = 0; i < Math.round(stepsPerHour / 4); i++) { game.state.time.paused = false; game.update(1 / 60); }
    scEsc2.mahalle.dissolveAll('setup');
    scEsc2.mahalle.typeCountToday.clear();
    scEsc2.mahalle.personCountToday.clear();
    sEsc2 = scEsc2.mahalle.tryStartScene({ hour: game.state.time.hour }, 'mishap_escape_animal');
  }
  if (sEsc2) {
    const ep = sEsc2.escapePath ?? [];
    out.escapePathTiles = ep.length;
    for (const pt of ep) {
      if (!scEsc2.world.map.isWalkable(pt.x, pt.y) || scEsc2.world.map.getOccupant(pt.x, pt.y) !== 0) out.escapeUnwalkable++;
    }
    for (let i = 0; i < 650; i++) {
      if (game.state.time.paused) game.state.time.paused = false;
      game.update(1 / 60);
      if (sEsc2.phase === 'main' && Number.isFinite(sEsc2.propState?.animalX)) {
        const tx = Math.floor(sEsc2.propState.animalX / 16);
        const ty = Math.floor(sEsc2.propState.animalY / 16);
        if (!scEsc2.world.map.isWalkable(tx, ty) || scEsc2.world.map.getOccupant(tx, ty) !== 0) out.escapeUnwalkable++;
      }
      if (!scEsc2.mahalle.active.includes(sEsc2)) break;
    }
  }

  // 8) Türkçe ekler ve anı cümleleri
  const jMw1 = MAHALLE_JOURNAL.neigh_masterwork('Ozan', 'Ali', 'Görkemli Taş Figür');
  const jMw2 = MAHALLE_JOURNAL.neigh_masterwork('Ozan', 'Ali', 'Kusursuz Demir Heykel');
  const jEsc = MAHALLE_JOURNAL.mishap_escape_animal('Ozan', 'Ali', 'keçi');
  const mCat = linesMod.MAHALLE_MEMORIES?.mishap_cat_stuck?.('Ozan', 'Tekir', 'Kulübe çatısı') ?? '';
  out.grammarOk = !/Figürnı|Heykelnı/.test(jMw1 + jMw2)
    && jMw1.includes("Figür'ü") && jMw2.includes("Heykel'i")
    && jEsc.includes('kaçan keçiyi')
    && mCat.includes("Tekir'i indirdi");

  // 9) Yaklaşan şenlik (18:30, 19:00'da şenlik var) varken yeni sahne açılmaz
  const scImm = setup(16.0, 'sunny', false); // 02:35 + 16h = 18:35 (19:00 şenliğine 25 dk var)
  out.imminentFestBlocked = scImm.mahalle.tryStartScene({ hour: game.state.time.hour }) === null;

  return out;
}, { takvim: takvimRaw, stepsPerHour: STEPS_PER_HOUR });

check('56.1 (Bölüm A): her sahne kendi dizilişiyle açılır, kimse kimseyi örtmez ve eşyalar (lavta, süpürge, şapkasız baş) görünür',
  polishRes.occlusionCount === 0
  && polishRes.formationOk.kids_story && polishRes.formationOk.neigh_musician && polishRes.formationOk.neigh_sweep
  && polishRes.formationOk.kids_jumprope && polishRes.formationOk.neigh_reconcile
  && polishRes.propsOk.lute && polishRes.propsOk.broom && polishRes.propsOk.bareHead,
  JSON.stringify({ occ: polishRes.occlusionCount, form: polishRes.formationOk, props: polishRes.propsOk }));
check('56.1 (Bölüm A): kaçan hayvan gerçek yürünebilir rota izler, yürünmez karoya/binaya girmez',
  polishRes.escapePathTiles >= 3 && polishRes.escapeUnwalkable === 0,
  `pathTiles=${polishRes.escapePathTiles}, unwalkable=${polishRes.escapeUnwalkable}`);
check('56.1 (Bölüm B): her sahnede her sözün rolü ve hava/mevsim şartı doğru, kesik söz 0, sahne içi tekrar 0 ve Türkçe ekler düzgün',
  polishRes.lineChecks >= 10 && polishRes.roleViolations.length === 0 && polishRes.condViolations.length === 0
  && polishRes.truncatedLines === 0 && polishRes.duplicateInScene === 0 && polishRes.grammarOk,
  JSON.stringify({ checks: polishRes.lineChecks, roleV: polishRes.roleViolations, condV: polishRes.condViolations, trunc: polishRes.truncatedLines, dup: polishRes.duplicateInScene, gram: polishRes.grammarOk }));
check('56.1 (Bölüm C): yaklaşan akşam şenliği öncesinde yetişmeyecek mahalle sahnesi açılmaz',
  polishRes.imminentFestBlocked,
  `imminentFestBlocked=${polishRes.imminentFestBlocked}`);
check('56.1: sayfa hatası yok', errors.length === 0, errors.join('; '));

await browser.close();
report();
