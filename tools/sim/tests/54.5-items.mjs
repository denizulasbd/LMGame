// Aşama 54.5 testi: Şenlik Tezgâhı'nın dört ürünü (54.1). Süs yerleştirilir, taşınır, sökülür, kaydedilir; giysi bütün görünüşlerde doğru çizilir
// ve süresi dolunca kalkar; sürpriz bir kez oynar, kaydet / yükle ile tekrarlanmaz; hatıra Yıllık'ta durur; hiçbiri güç vermez.
// Kullanım: node tools/sim/tests/54.5-items.mjs [--verbose]
import { createChecks } from '../lib.mjs';
import { festivalTown, openTownPage } from '../scene53.mjs';

const { results, report } = createChecks();
const all = [];
const check = (name, ok, detail = '') => results.push({ name, ok: Boolean(ok), detail });

/** Kaydet ve yükle (sayfada). */
const reload = () => {
  window.__reload = async () => {
    const { CONFIG } = await import('/src/config.js');
    const snap = { ...game.scenes.current.saves.snapshot(), version: CONFIG.SAVE_VERSION, savedAt: Date.now() };
    localStorage.setItem('lmgame.save.v2', JSON.stringify(snap));
    game.events.emit('ui:load');
    Object.assign(game.state.time, { paused: false, speed: 4 });
    game.state.dilemma.nextDay = 1e6;
    return snap;
  };
};

async function decorAndPower() {
  const { browser, page, errors } = await openTownPage();
  await festivalTown(page, { people: 24, season: 'winter' });
  await page.evaluate(reload);
  const r = await page.evaluate(async () => {
    const S = () => game.state;
    const sc = () => game.scenes.current;
    const { getStructureSprite } = await import('/src/art/sprites/index.js');
    const { BUILDINGS, BUILD_MENU } = await import('/src/data/buildings.js');
    const { colorOf } = await import('/src/systems/Stall.js');
    const { bagCount } = await import('/src/systems/StallBag.js');
    const TS = await import('/src/systems/TownStatus.js');
    const { townAestheticScore } = await import('/src/systems/Landscape.js');
    const { equipmentWorkSpeed } = await import('/src/systems/Equipment.js');
    const out = {};
    const types = ['festivalArch', 'festivalPole', 'festivalScarecrow', 'festivalTree'];
    // Üç rengin her biri ayrı bir görseldir; yıla göre sırayla gelir
    out.colors = types.every((t) => new Set([0, 1, 2].map((tone) => getStructureSprite(t, { tone, season: 'summer' }).toDataURL())).size === 3);
    out.turn = [1, 2, 3, 4, 5].map(colorOf).join();
    out.rules = types.every((t) => BUILD_MENU.includes(t) && BUILDINGS[t].category === 'Süsleme' && !Object.keys(BUILDINGS[t].cost).length && !BUILDINGS[t].production && !BUILDINGS[t].prestige && !BUILDINGS[t].townBonus && !BUILDINGS[t].storageBonus);
    const item = () => document.querySelector('.build-item[data-type="festivalTree"]');
    game.events.emit('ui:setTool', { tool: 'build' });
    document.querySelector('.build-tab[data-tab="decor"]').click();
    game.render(0);
    out.hidden = item().hidden;
    const spot = () => sim.findSpot('oakTree') ?? sim.findSpot('bench');
    const at0 = spot();
    out.blocked = sc().construction.placeSite('festivalTree', at0.x, at0.y).ok;
    // --- güç: önce / sonra
    const power = () => JSON.stringify({
      work: TS.townWorkMultiplier(S()), score: townAestheticScore(sc().world.map, S().buildings), cap: { ...S().capacity }, buffs: Object.keys(S().buffs).filter((k) => S().buffs[k] > S().totalMinutes).sort(),
      hands: S().characters.map((c) => equipmentWorkSpeed(c)), gear: S().characters.map((c) => JSON.stringify(c.equipment)), bonus: S().buildings.filter((b) => b.functional && !b.type.startsWith('festival')).map((b) => [b.type, b.level]).length,
    });
    S().petitions.list = []; // o sırada karşılanan bir dilekçe refahı kendisi yükseltmesin
    const before = power();
    const happy = TS.townHappiness(S());
    S().resources.gold = 3000;
    for (const kind of ['decor', 'wear', 'surprise', 'keepsake']) game.events.emit('ui:buyStall', { kind });
    const { stall } = S();
    out.bag = bagCount(S(), 'festivalTree');
    out.tone = stall.bag.festivalTree[0] === colorOf(stall.open.y);
    game.render(0);
    out.item = [item().hidden, item().className, item().textContent].join('|');
    out.shown = !item().hidden && !item().classList.contains('is-locked') && /×1/.test(item().textContent);
    // Yerleştir
    const at = spot();
    game.events.emit('ui:setTool', { tool: 'build', buildType: 'festivalTree' });
    const placed = sc().construction.placeSite('festivalTree', at.x, at.y);
    const finish = (b) => { const job = sc().jobs.jobs.find((j) => j.buildingId === b.id); if (job) sc().jobs.cancel(job); sc().construction.complete(b); };
    finish(placed.building);
    const { tone, id } = placed.building;
    out.placed = [placed.ok, bagCount(S(), 'festivalTree'), sc().construction.placeSite('festivalTree', at.x + 3, at.y).ok].join();
    out.tool = sc().tools.tool;
    const after = power();
    out.power = after === before;
    if (!out.power) { const [x, y] = [JSON.parse(before), JSON.parse(after)]; out.differs = Object.keys(x).filter((k) => JSON.stringify(x[k]) !== JSON.stringify(y[k])).map((k) => `${k}: ${JSON.stringify(x[k]).slice(0, 80)} -> ${JSON.stringify(y[k]).slice(0, 80)}`).join(' ; '); }
    out.happy = Math.abs(TS.townHappiness(S()) - happy) < 0.001;
    out.happyBy = [happy, TS.townHappiness(S())].join();
    // Kaydet / yükle: rengiyle durur; sonra taşınır
    await window.__reload();
    let b = S().buildings.find((x) => x.type === 'festivalTree');
    out.saved = [b?.id === id, b?.tone === tone, b?.functional].join();
    const to = spot();
    const moved = sc().construction.startMove(b, to.x, to.y, { roads: true });
    const site = S().buildings.find((x) => x.moveFor === b.id);
    finish(site);
    b = S().buildings.find((x) => x.type === 'festivalTree');
    out.moved = [moved.ok, b.tileX === to.x && b.tileY === to.y, b.tone === tone, S().buildings.filter((x) => x.type === 'festivalTree').length].join();
    // Sökülünce elde kalır, aynı renkle yeniden kurulur
    sc().construction.demolish(b);
    out.back = [bagCount(S(), 'festivalTree'), S().stall.bag.festivalTree[0] === tone].join();
    await window.__reload();
    out.bagSaved = S().stall.bag.festivalTree?.[0] === tone;
    // Hatıra: süren yılın defterinde ve kapanan yılın sayfasında, resmiyle
    const { closeYear, sanitizeYearbook, addYear } = await import('/src/systems/Yearbook.js');
    out.keep = S().yearbook.cur.keep.join();
    const year = S().yearbook.cur.y;
    const book = structuredClone(S().yearbook);
    book.years.push(closeYear(S(), S().yearbook));
    book.cur = { ...book.cur, y: year + 1, keep: undefined };
    book.wish = null;
    S().yearbook = sanitizeYearbook(JSON.parse(JSON.stringify(book)));
    game.events.emit('ui:openYearbook', { year });
    for (let i = 0; i < 3; i++) game.render(0);
    await new Promise((ok) => setTimeout(ok, 350));
    game.render(0);
    const img = document.querySelector('.yearbook-page[data-year="' + year + '"] .yearbook-keepsake img');
    out.page = [img?.alt, img?.naturalWidth || img?.src.length > 100].join();
    for (let i = 0; i < 14; i++) addYear(S().yearbook, { ...S().yearbook.years.at(-1), y: year + 2 + i, keep: i === 0 ? ['winter'] : undefined });
    out.old = sanitizeYearbook(JSON.parse(JSON.stringify(S().yearbook))).old.find((o) => o.y === year)?.keep?.join();
    return out;
  });
  await browser.close();
  all.push(...errors);
  check('54.5: süslerin üç rengi var, yıla göre sırayla gelir; bedelleri, üretimleri, bonusları yoktur', r.colors && r.turn === '0,1,2,0,1' && r.rules, JSON.stringify(r));
  check('54.5: süs yalnızca tezgâhtan alınınca İnşa menüsünde görünür ve bir kez yerleştirilir', r.hidden && !r.blocked && r.bag === 1 && r.tone && r.shown && r.placed === 'true,0,false' && r.tool === 'select', JSON.stringify(r));
  check('54.5: süs rengiyle kaydedilir, taşınır; sökülünce elde kalır', r.saved === 'true,true,true' && r.moved === 'true,true,true,1' && r.back === '1,true' && r.bagSaved, JSON.stringify(r));
  check('54.5: dört ürün alınınca iş hızı, kasaba estetiği, refah, depo ve bonuslar değişmez', r.power && r.happy, JSON.stringify(r));
  check("54.5: hatıra o yılın Yıllık sayfasında yılı yazılı resmiyle durur; yıl eski sayfalara inince de kalır", r.keep === 'winter' && /^Kar Küresi · \d+\. Yıl,/.test(r.page) && r.old === 'winter', JSON.stringify([r.keep, r.page, r.old]));
}

/** Giysi: bütün saçlar, yaşlar, yönler, hareketler ve meslek kıyafetleri; takvim ve huylar. */
async function wear() {
  const { browser, page, errors } = await openTownPage();
  await festivalTown(page, { people: 20, season: 'autumn' });
  await page.evaluate(reload);
  const r = await page.evaluate(async () => {
    const A = await import('/src/art/sprites/index.js');
    const { GESTURE_FRAMES } = await import('/src/art/sprites/gestureFrames.js');
    const { STALL } = await import('/src/data/stall.js');
    const S = () => game.state;
    const out = { drawn: 0, same: [], size: [], face: [] };
    const pen = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
    const read = (sp) => { pen.canvas.width = sp.width; pen.canvas.height = sp.height; pen.drawImage(sp, 0, 0); return pen.getImageData(0, 0, sp.width, sp.height).data; };
    const plain = { child: false, coat: false, bag: false, outfit: null, stage: null };
    const looks = [plain, { ...plain, child: true }, { ...plain, stage: 'elder' }, { ...plain, stage: 'youth', coat: true, bag: true }, ...['lumberjack', 'farmer', 'miner', 'healer', 'baker', 'shepherd', 'fisher', 'builder', 'artisan', 'scholar'].map((k) => ({ ...plain, outfit: `${k}:3` }))];
    const kinds = ['ribbon', 'hat', 'leaves', 'scarf'];
    for (const hair of ['short', 'long', 'bun', 'spiky', 'hat']) for (const look of looks) for (const facing of ['down', 'up', 'left', 'right']) for (const frame of ['idle0', 'walk0', 'sit0']) {
      const a = { hair, hairColor: 'brown', skin: 'light', shirt: 'red', pants: 'navy' };
      const bare = A.getCharacterSprite(a, facing, frame, look);
      const base = read(bare);
      for (const k of kinds) {
        const sp = A.getCharacterSprite(a, facing, frame, { ...look, wear: `${k}:0` });
        out.drawn++;
        const id = `${k}/${hair}/${look.outfit ?? look.stage ?? (look.child ? 'child' : '-')}/${facing}/${frame}`;
        if (sp.width !== bare.width || sp.height !== bare.height) out.size.push(id);
        const d = read(sp);
        let n = 0;
        let low = 0;
        for (let i = 0; i < d.length; i += 4) if (d[i] !== base[i] || d[i + 1] !== base[i + 1] || d[i + 2] !== base[i + 2] || d[i + 3] !== base[i + 3]) { n++; if (i / 4 / sp.width > sp.height - 4) low++; }
        if (n < 3 || n > (k === 'hat' ? 90 : 60)) out.same.push(`${id}:${n}`);
        if (low && frame !== 'sit0') out.face.push(id); // ayakkabıya, bacağa taşmaz
      }
    }
    // Hareket karelerinin hepsinde çizilir (hata vermez, boyu değişmez)
    out.gestures = Object.keys(GESTURE_FRAMES).every((f) => kinds.every((k) => ['down', 'up', 'left'].every((d) => A.getCharacterSprite({ hair: 'long', hairColor: 'brown', skin: 'light', shirt: 'red', pants: 'navy' }, d, f, { ...plain, wear: `${k}:1` }).height > 10)));
    // Meslek şapkası: hasır şapka onun yerine geçer
    const chef = { ...plain, outfit: 'baker:3' };
    const one = { hair: 'short', hairColor: 'brown', skin: 'light', shirt: 'red', pants: 'navy' };
    out.oneHat = A.getCharacterSprite(one, 'down', 'idle0', { ...chef, wear: 'hat:0' }).toDataURL() !== A.getCharacterSprite(one, 'down', 'idle0', chef).toDataURL();

    // Takvim: şenliğin ertesi sabahından 7 gün; huysuz ilk gün takmaz, içine kapanık sadesini takar
    S().resources.gold = 3000;
    game.events.emit('ui:buyStall', { kind: 'wear' });
    const day0 = S().time.day;
    const go = (day, hour) => { Object.assign(S().time, { day, hour: hour - 1, minute: 50 }); S().events.festival.active = false; for (const c of S().characters) { c.needs.hunger = 90; c.needs.energy = 90; } const goal = S().totalMinutes + 14; for (let i = 0; i < 400 && S().totalMinutes < goal; i++) game.update(1 / 60); };
    const count = (f) => S().characters.filter((c) => !c.role && f(c));
    const grumpy = (c) => c.traits.includes('grumpy');
    out.today = count((c) => c.wear).length;
    go(day0 + 1, 7);
    const people = count(() => true);
    out.day1 = [count((c) => c.wear).length === people.length - count(grumpy).length, count((c) => c.wear && grumpy(c)).length, count((c) => c.traits.includes('introvert') && c.wear?.endsWith(':p')).length === count((c) => c.traits.includes('introvert')).length].join();
    out.look = count((c) => c.wear)[0].look.wear?.startsWith('leaves:');
    S().characters.filter(grumpy).forEach((c) => { c.speech = null; });
    let said = '';
    game.scenes.current.stall.dress(false);
    go(day0 + 2, 6);
    said = S().characters.filter(grumpy).map((c) => c.speech?.text).filter(Boolean)[0] ?? '';
    out.day2 = [count((c) => c.wear).length === people.length, said].join('|');
    await window.__reload();
    out.saved = count((c) => c.wear).length === people.length;
    go(day0 + STALL.wearDays, 12);
    out.last = count((c) => c.wear).length === people.length;
    go(day0 + STALL.wearDays + 1, 1);
    out.over = [count((c) => c.wear).length, S().stall?.wear ?? null].join();
    return out;
  });
  await browser.close();
  all.push(...errors);
  check('54.5: dört giysi beş saçta, on dört görünüşte, dört yönde ve oturur / yürürken çizilir; boy değişmez, bacağa taşmaz', r.drawn === 3360 && !r.same.length && !r.size.length && !r.face.length && r.oneHat, `${r.drawn} çizim; ${r.same.slice(0, 6)} | ${r.size.slice(0, 3)} | ${r.face.slice(0, 3)}`);
  check('54.5: giysi bütün hareket karelerinde çizilir', r.gestures);
  check('54.5: giysi şenliğin ertesi günü başlar; huysuz ilk gün takmaz, ikinci gün "üşüdüğü için" takar; içine kapanık sadesini takar', r.today === 0 && r.day1 === 'true,0,true' && r.look && /^true\|Başım üşüyordu/.test(r.day2), JSON.stringify(r));
  check('54.5: giysi kaydedilir, 7 gün sonra kendiliğinden kalkar', r.saved && r.last && r.over === '0,', JSON.stringify([r.saved, r.last, r.over]));
}

/** Sürpriz: dört mevsimde bir kez oynar, herkes bakar, kamera onu gösterir; ortasında kaydedilince kaldığı yerden sürer, bitince tekrarlanmaz. */
async function surprise(season, golden) {
  const { browser, page, errors } = await openTownPage();
  await festivalTown(page, { people: 24, season, golden });
  await page.evaluate(reload);
  const r = await page.evaluate(async (season) => {
    const out = { shown: 0 };
    const S = () => game.state;
    const stall = () => game.scenes.current.stall;
    const act = () => game.scenes.current.festivalScene.stage?.info.act.key;
    game.events.on('stall:shown', () => out.shown++);
    S().resources.gold = 3000;
    game.events.emit('ui:buyStall', { kind: 'surprise' });
    fest.calm();
    const until = (f) => { let n = 0; while (!f() && S().events.festival.active && n++ < 9000) { game.update(1 / 60); if (n % 60 === 0) fest.calm(); } };
    until(() => stall().show);
    out.started = Boolean(stall().show);
    if (!out.started) return out;
    S().time.speed = 1; // "İzle" kipinde olduğu gibi
    const t0 = S().totalMinutes;
    const fun0 = S().characters.reduce((n, c) => n + c.needs.fun, 0) / S().characters.length;
    until(() => stall().show?.p > 0.45);
    game.render(0);
    const here = S().characters.filter((c) => c.task?.activity === 'festival' && c.task.phase === 'perform');
    out.still = here.every((c) => !c.waypoints && /bakıyor|şekerini/.test(c.activityLabel));
    out.joy = here.filter((c) => c.gesture).length / here.length;
    const eye = game.scenes.current.festivalScene.eye();
    out.eye = eye.x === stall().show.x && eye.y === stall().show.y;
    out.lights = game.scenes.current.lights.length > 0;
    out.act = act();
    const p = stall().show.p;
    await window.__reload();
    S().time.speed = 1;
    until(() => stall().show);
    out.resumed = Math.abs((stall().show?.p ?? 0) - p) < 0.1;
    until(() => !stall().show);
    out.minutes = Math.round(S().totalMinutes - t0);
    out.done = S().stall.open.show.done === true;
    out.fun = S().characters.reduce((n, c) => n + c.needs.fun, 0) / S().characters.length - fun0;
    await window.__reload();
    const calls = out.shown;
    let again = 0;
    for (let i = 0; i < 2400 && S().events.festival.active; i++) { game.update(1 / 60); if (stall().show) again++; }
    out.again = again + (out.shown - calls);
    void season;
    return out;
  }, season);
  await browser.close();
  all.push(...errors);
  check(`54.5: ${season} sürprizi (${golden ? 'panayır' : 'mevsim şenliği'}): herkes durup bakar, sevinir, kamera onu gösterir; keyif etkisi dilekçeninkinden küçüktür`, r.started && r.still && r.joy > 0.5 && r.eye && r.lights && r.minutes >= 24 && r.minutes <= 60 && r.fun < 20, JSON.stringify(r));
  check(`54.5: ${season} sürprizi kaydet / yükle ile kaldığı yerden sürer ve tekrarlanmaz`, r.resumed && r.done && r.again === 0, JSON.stringify(r));
}

/** Kayıt temizliği: bozuk alanlar atılır, eski kayıtta alan yoktur. */
async function saves() {
  const { browser, page, errors } = await openTownPage();
  const r = await page.evaluate(async () => {
    const { sanitizeStall } = await import('/src/systems/Stall.js');
    const { CONFIG } = await import('/src/config.js');
    const fresh = game.state.toJSON ? game.state.toJSON() : {};
    return {
      version: CONFIG.SAVE_VERSION,
      none: [sanitizeStall(undefined), sanitizeStall('x'), sanitizeStall({ open: { d: 'x' }, bag: 3 })].join(),
      field: 'stall' in fresh,
      clean: JSON.stringify(sanitizeStall({ open: { d: 7, k: 'spring', y: 1, sold: ['decor', 'altın'], seen: [1, 1, 'x'], said: [0, 999], owe: [[1, 2, 'toy'], [1]], show: { p: 9 } }, bag: { festivalArch: [1, 7, 'x'], cabin: [1] }, wear: { k: 'kask', t: 1, d: 3 }, gifts: [[1, 'toy', 500], [2, 'kılıç', 1]], last: 4 })),
    };
  });
  await browser.close();
  all.push(...errors);
  check('54.5: SAVE_VERSION 43; tezgâh alanı isteğe bağlıdır, bozuk değerler atılır', r.version === 43 && r.none === ',,' && !r.field && r.clean === '{"open":{"d":7,"k":"spring","y":1,"sold":["decor"],"seen":[1],"said":[0],"owe":[[1,2,"toy","friend"]],"show":{"p":1}},"bag":{"festivalArch":[1]},"wear":null,"gifts":[[1,"toy",500]],"last":4}', JSON.stringify(r));
}

const jobs = [wear, decorAndPower, () => surprise('spring', true), () => surprise('summer', false), () => surprise('autumn', true), () => surprise('winter', false), saves];
await Promise.all(Array.from({ length: 2 }, async () => { while (jobs.length) await jobs.shift()(); }));
process.exit(report(all) ? 0 : 1);
