// Aşama 52.1 — Halkın üç dileği: seçim kuralı (farklı tür, yapılabilir, son iki yılınki yok, zarsız), miktarlar, kış payı, parça parça
// verme, ödül ve şenlik, seçmemenin / yetişmemenin bedelsizliği, kaydet / yükle ve iki sekme.
// Kullanım: node tools/sim/tests/52.1-wishes.mjs [--verbose]   ya da   node tools/sim/gate.mjs --quick --only 52.1
import fs from 'fs';
import { createRequire } from 'module';
import { openGame, createChecks, BASE_URL } from '../lib.mjs';

const big = fs.readFileSync(new URL('../fixtures/save-v42.json', import.meta.url), 'utf8');
const { browser, page, errors } = await openGame({ seed: 5 });
const { results, check, report } = createChecks();
const out = await page.evaluate(async (big) => {
  const { sim, game } = window;
  const out = [];
  const check = (name, ok, detail = '') => out.push({ name, ok: Boolean(ok), detail: typeof detail === 'string' ? detail : JSON.stringify(detail) });
  const YW = await import('/src/systems/YearWishes.js');
  const { YEAR_WISH, YEAR_WISHES, YEAR_WISH_KEYS } = await import('/src/data/yearWishes.js');
  const { winterReserve } = await import('/src/systems/TownDemand.js');
  const { storageLimit } = await import('/src/systems/Granary.js');
  const { foodSupply } = await import('/src/systems/TownStatus.js');
  const { yearInfo } = await import('/src/systems/Yearbook.js');
  const { LOYALTY_SOURCES } = await import('/src/data/loyalty.js');
  const { CONFIG } = await import('/src/config.js');
  const s = game.state;
  const sc = () => game.scenes.current;
  const H = (n) => sim.step(225 * n);
  const goods = YEAR_WISH_KEYS.filter((k) => YEAR_WISHES[k].res);
  const load = (text) => { localStorage.setItem('lmgame.save.v2', text); game.events.emit('ui:load'); };
  const snap = () => JSON.stringify({ ...sc().saves.snapshot(), version: CONFIG.SAVE_VERSION, savedAt: Date.now() });

  check('liste: 8-10 dilek, en az beşi mal ister', YEAR_WISH_KEYS.length >= 8 && YEAR_WISH_KEYS.length <= 10 && goods.length >= 5, `${YEAR_WISH_KEYS.length} / ${goods.length}`);

  // ---- d) Seçim: küçük kasaba ve şehir, depo doluluğu, gönül ve geçmişin birçok birleşimi
  const bad = { three: [], kind: [], possible: [], easy: [], repeat: [], same: [], amount: [] };
  let tried = 0;
  const scan = (label) => {
    const tier0 = s.town.tier;
    const stock = { ...s.resources };
    const mood = s.characters.map((c) => c.loyalty);
    for (const tier of [1, 2, 3, 4]) for (const fill of [0, 0.3, 0.7, 1]) for (const heart of [-50, 0, 50]) for (const past of [[], ['heard', 'flowers'], ['fountain', 'woodpile'], ['wedding', 'heard'], ['scarves', 'caravan']]) {
      s.town.tier = tier;
      for (const r of Object.keys(s.resources)) if (r !== 'gold') s.resources[r] = Math.floor(storageLimit(s, r) * fill);
      s.characters.forEach((c) => { if (!c.isChild) c.loyalty = heart; });
      const book = { picked: past.map((k, i) => [5 + i, k]), offered: [] };
      const w = YW.chooseWishes(s, book, 7, { c: { exp: 2 } });
      const tag = `${label} k${tier} d${fill} g${heart} ${past.join('+')}: ${w.map((o) => o.k)}`;
      tried++;
      if (w.length !== 3) bad.three.push(tag);
      if (new Set(w.map((o) => YEAR_WISHES[o.k].kind)).size !== w.length) bad.kind.push(tag);
      if (w.some((o) => !YW.wishPossible(s, o.k))) bad.possible.push(tag);
      if (fill > 0 && !w.some((o) => o.easy && YW.wishEasy(s, o.k, o.n))) bad.easy.push(tag);
      if (w.some((o) => past.includes(o.k))) bad.repeat.push(tag);
      if (JSON.stringify(YW.chooseWishes(s, structuredClone(book), 7, { c: { exp: 2 } })) !== JSON.stringify(w)) bad.same.push(tag);
      for (const o of w) {
        const res = YEAR_WISHES[o.k].res;
        if (!res) continue;
        const share = o.n / storageLimit(s, res);
        const small = o.easy && w.filter((x) => x.easy).length === 1; // depolar zayıfsa tek rahat dilek eldekine küçülür
        if (tier === 4 ? (share < 1 / 3 - 0.001 && !small) || share > 0.501 : share > 0.3 || o.n < YEAR_WISH.minAmount) bad.amount.push(`${tag} ${res} %${Math.round(share * 100)}`);
      }
    }
    s.town.tier = tier0;
    Object.assign(s.resources, stock);
    s.characters.forEach((c, i) => { c.loyalty = mood[i]; });
  };
  scan('mezra');
  const possible = YEAR_WISH_KEYS.filter((k) => { s.resources.iron = s.resources.wool = s.resources.bread = s.resources.cloth = 0; return YW.wishPossible(s, k); });
  check('d) yapısı ve malı olmayan dilek yapılabilir sayılmaz (yeni kasaba: demir, yün, ekmek, kumaş yok)', !['ploughs', 'scarves', 'caravan', 'banners'].some((k) => possible.includes(k)), possible.join(','));
  load(big);
  scan('şehir');
  const say = (l) => `${l.length}/${tried} ${l.slice(0, 3).join(' | ')}`;
  check('d) her durumda üç dilek', !bad.three.length, say(bad.three));
  check('d) üçü ayrı türden', !bad.kind.length, say(bad.kind));
  check('d) yapılamayan hiç çıkmaz', !bad.possible.length, say(bad.possible));
  check('d) deposu bomboş olmayan kasabada en az biri o an rahatça yapılabilir', !bad.easy.length, say(bad.easy));
  check('d) son iki yılın dileği tekrar gelmez', !bad.repeat.length, say(bad.repeat));
  check('d) aynı durumda aynı dilekler', !bad.same.length, say(bad.same));
  check('miktar: Şehir\'de deponun üçte biri ile yarısı arası, altında küçük', !bad.amount.length, say(bad.amount));

  // ---- Yıl dönümünde gerçekten sorulur
  const toYearEnd = () => { const i = yearInfo(s); Object.assign(s.time, { day: i.firstDay + 27, hour: 23, minute: 0 }); H(2); };
  s.settings.storyCards = 'off';
  toYearEnd();
  const wish = () => s.yearbook.wish;
  check('yıl dönünce üç dilek açılır', wish()?.st === 'open' && wish().opts.length === 3 && wish().y === s.yearbook.cur.y, wish());

  // ---- e) Mal dileği: kış payı, yalnızca düğme, parça parça
  const setWish = (k, n) => { s.yearbook.wish = { y: s.yearbook.cur.y, st: 'open', opts: [{ k, n }] }; game.events.emit('ui:chooseWish', { key: k }); };
  setWish('woodpile', 200);
  const reserve = winterReserve(s);
  s.resources.wood = reserve.wood + 60;
  const g0 = s.resources.wood;
  for (let i = 0; i < 3; i++) game.ui.render();
  check('e) mal kendiliğinden gitmez', wish().g === 0 && s.resources.wood === g0);
  game.events.emit('ui:giveWish');
  check('e) odunda kış payına dokunmaz: yalnızca üstü gider', wish().g === 60 && s.resources.wood === reserve.wood, { g: wish().g, wood: s.resources.wood, reserve: reserve.wood });
  game.events.emit('ui:giveWish');
  check('e) verecek mal yokken basmak hiçbir şey almaz', wish().g === 60 && s.resources.wood === reserve.wood);
  s.resources.wood = reserve.wood + 500;
  game.events.emit('ui:giveWish');
  game.events.emit('ui:giveWish');
  check('e) parça parça toplanır, hedefin üstü alınmaz, ikinci basış yeniden almaz', wish().g === 200 && wish().st === 'done' && s.resources.wood === reserve.wood + 360, { g: wish().g, wood: s.resources.wood - reserve.wood });
  for (const r of Object.keys(s.resources)) if (r !== 'gold') s.resources[r] = 0;
  s.resources.bread = Math.ceil(reserve.food / 2.5) + 40;
  setWish('caravan', 100);
  game.events.emit('ui:giveWish');
  check('e) ekmekte kışlık sofraya dokunmaz', wish().g > 0 && wish().g <= 41 && foodSupply(s) >= reserve.food, { g: wish().g, left: foodSupply(s), reserve: reserve.food });

  // ---- Kaydet / yükle ve ödül
  const half = wish().g;
  load(snap());
  check('yarım dilek kaydet / yükle ile aynen sürer', wish().st === 'active' && wish().k === 'caravan' && wish().g === half && wish().n === 100 && s.yearbook.picked.at(-1)[1] === 'caravan');
  s.resources.bread = 3000;
  s.characters.forEach((c) => { if (!c.isChild) c.loyalty = 0; });
  s.trust.value = 60;
  Object.assign(s.time, { hour: 15, minute: 0 });
  const gold = s.resources.gold;
  game.events.emit('ui:giveWish');
  const hearts = s.characters.filter((c) => !c.isChild && !c.role).map((c) => c.loyalty);
  check('gerçekleşince herkesin gönlü ve güven artar; altın değişmez', hearts.every((v) => v === YEAR_WISH.reward.loyalty) && s.trust.value === 60 + YEAR_WISH.reward.trust && s.resources.gold === gold, { hearts: hearts.slice(0, 4), trust: s.trust.value });
  check('gönül payı dilekçeden büyük, Ağır Vergi\'nin bir haftasından küçük', hearts.length * YEAR_WISH.reward.loyalty > 3 * (LOYALTY_SOURCES.petitionFulfilled + 10 * LOYALTY_SOURCES.friendFulfilled) && YEAR_WISH.reward.loyalty < 7 * -LOYALTY_SOURCES.taxDaily.heavy);
  s.characters.forEach((c) => { c.needs.hunger = c.needs.energy = 90; });
  s.weather.type = 'sunny';
  s.events.festival.active = false;
  s.seasonFestival.stage = null;
  s.currentFestival = null;
  const lastDay = (s.events.festival.lastDay = s.time.day - 1); // olağan şenliğin sırası değil
  H(5);
  const goers = s.characters.filter((c) => c.task?.activity === 'festival').length;
  check('o akşam çeşme başında şenlik; olağan şenlik takvimi kaymaz', s.events.festival.active && s.buildings.find((b) => b.id === s.events.festival.venueId)?.type === 'fountain' && goers >= 5 && s.events.festival.lastDay === lastDay && !s.yearbook.party, { goers, hour: s.time.hour, f: s.events.festival });
  H(2);
  check('şenlik kısadır (21:00\'de biter)', !s.events.festival.active);

  // ---- f) Seçmemek ve yetiştirememek
  const values = () => ({ hearts: s.characters.filter((c) => !c.isChild && !c.role).map((c) => c.loyalty), trust: s.trust.value, gold: s.resources.gold, res: { ...s.resources }, fun: s.characters.map((c) => c.needs.fun) });
  const quiet = (label, act) => {
    const before = JSON.stringify(values());
    act();
    check(`f) ${label}: hiçbir değer düşmez`, JSON.stringify(values()) === before);
  };
  s.yearbook.wish = { y: s.yearbook.cur.y, st: 'open', opts: [{ k: 'heard', n: 3 }] };
  quiet('"Bu yıl dinlenelim"', () => game.events.emit('ui:restWish'));
  check('f) dinlenince dilek kapanır, sonradan seçilemez', wish().st === 'rest' && (game.events.emit('ui:chooseWish', { key: 'heard' }), wish().st === 'rest'));
  s.yearbook.wish = { y: s.yearbook.cur.y, st: 'open', opts: [{ k: 'heard', n: 3 }] };
  const first = yearInfo(s).firstDay;
  s.time.day = first + 6;
  sc().yearbook.onDay();
  const day7 = wish().st;
  s.time.day = first + 7;
  quiet('7 gün geçince kapanması', () => sc().yearbook.onDay());
  check('f) seçim ilk 7 gün açık, 8. gün kapalı', day7 === 'open' && wish().st === 'closed', day7);
  s.yearbook.wish = { y: s.yearbook.cur.y, st: 'open', opts: [{ k: 'scarves', n: 90 }] };
  game.events.emit('ui:chooseWish', { key: 'scarves' });
  s.resources.wool = 35;
  game.events.emit('ui:giveWish');
  s.time.day = first + 28;
  quiet('yetişmeyen dilek', () => sc().yearbook.turn());
  const { pageOf } = await import('/src/systems/Yearbook.js');
  const p = pageOf(s, s.yearbook.years.at(-1));
  check('f) yetişmeyen dilek sayfada güler yüzle, verilen mal anılarak yazar', p.wish.text.startsWith('Bu yıl olmadı, seneye bakarız.') && p.wish.text.includes('35 yün') && p.wish.ok === false, p.wish.text);

  // ---- Davranış dilekleri var olan sayaçlarla ilerler
  s.yearbook.wish = null;
  setWish('heard', 3);
  s.petitions.fulfilled += 2;
  const two = YW.wishProgress(s, wish()).have;
  s.petitions.fulfilled += 1;
  H(1);
  check('davranış dileği sayaçtan ilerler (üç dilekçe)', two === 2 && wish().st === 'done');
  const winterRun = (slip) => {
    s.yearbook.wish = { y: s.yearbook.cur.y, st: 'open', opts: [{ k: 'warmWinter', n: 7 }] };
    game.events.emit('ui:chooseWish', { key: 'warmWinter' });
    Object.assign(s.time, { day: yearInfo(s).firstDay + 24, hour: 10 });
    if (slip) { s.heating.cold = true; game.events.emit('heating:cold', {}); s.heating.cold = false; }
    s.time.day = yearInfo(s).firstDay + 28;
    sc().yearbook.turn();
    return s.yearbook.years.at(-1).wish.st;
  };
  check('ocak hiç sönmeyen kışın sonunda dilek gerçekleşir, sönünce gerçekleşmez', winterRun(false) === 'done' && winterRun(true) === 'missed');
  return out;
}, big);
results.push(...out);
await browser.close();

// ---- İki sekme: ilk sekmede yarım kalan dilek ikinci sekmede kaldığı yerden sürer; eski sekmenin düğmesi mal almaz
{
  const { chromium } = createRequire(import.meta.url)('playwright');
  const b = await chromium.launch();
  const context = await b.newContext({ viewport: { width: 1280, height: 800 } });
  const open = async (url) => {
    const p = await context.newPage();
    p.on('pageerror', (e) => errors.push(String(e.stack ?? e)));
    await p.goto(`${BASE_URL}/${url}`);
    await p.waitForFunction(() => window.game?.scenes?.current?.world, null, { timeout: 20000 });
    return p;
  };
  const p1 = await open('?seed=52&life=52');
  await p1.evaluate(() => {
    game.loop.stop();
    const y = game.state.yearbook;
    y.wish = { y: 1, st: 'open', opts: [{ k: 'fountain', n: 100 }] };
    game.events.emit('ui:chooseWish', { key: 'fountain' });
    game.state.resources.stone = 40;
    game.events.emit('ui:giveWish');
    for (let i = 0; i < 225; i++) game.update(1 / 60);
  });
  const p2 = await open('?boot');
  await p2.waitForFunction(() => game.state.yearbook?.wish?.g > 0, null, { timeout: 10000 }).catch(() => {});
  const second = await p2.evaluate(() => {
    game.loop.stop();
    const before = game.state.yearbook?.wish && { ...game.state.yearbook.wish };
    game.state.resources.stone = 30;
    game.events.emit('ui:giveWish');
    return { before, after: { ...game.state.yearbook.wish }, stone: game.state.resources.stone };
  });
  check('iki sekme: yarım dilek ikinci sekmede sürer', second.before?.g === 40 && second.after.g === 70 && second.stone === 0, JSON.stringify(second));
  await p1.waitForFunction(() => { const x = document.querySelector('.tab-takeover'); return x && !x.hidden; }, null, { timeout: 5000 }).catch(() => {});
  await p1.click('.tab-takeover-btn');
  await p1.waitForFunction(() => game.state.yearbook?.wish?.g === 70, null, { timeout: 10000 }).catch(() => {});
  const back = await p1.evaluate(() => ({ g: game.state.yearbook.wish.g, n: game.state.yearbook.wish.n, st: game.state.yearbook.wish.st }));
  check('iki sekme: "Burada sürdür" en son miktarı alır, bir kez sayar', back.g === 70 && back.st === 'active', JSON.stringify(back));
  await b.close();
}
const ok = report(errors);
process.exit(ok ? 0 : 1);
