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
  for (let i = 0; i < Math.round(1.8 * stepsPerHour); i++) {
    if (game.state.time.paused) game.state.time.paused = false;
    game.update(1 / 60);
  }
  scStory.mahalle.dissolveAll('setup');
  scStory.mahalle.typeCountToday.clear();
  scStory.mahalle.personCountToday.clear();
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
check('56.1: sayfa hatası yok', errors.length === 0, errors.join('; '));

await browser.close();
report();
