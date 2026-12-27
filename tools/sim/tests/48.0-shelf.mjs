// Aşama 48 (Bölüm 1) testi: Kasaba Defteri — raf koruması, açılış sırası, kota, geri alma, sınır ve eski sürüm.
// Kullanım: node tools/sim/tests/48.0-shelf.mjs [--verbose]   ya da   node tools/sim/gate.mjs --quick --only 48.0
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { openGame, createChecks, STEPS_PER_HOUR } from '../lib.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const fixturesDir = path.resolve(here, '../fixtures');
const { results, check, report } = createChecks();
const pageErrors = [];

const MAIN = 'lmgame.save.v2';
const SESSION = 'lmgame.session.v2';
const PREV = 'lmgame.save.prev';
const SHELF_PREFIX = 'lmgame.save.town.';

async function boot(storage) {
  const g = await openGame({ path: '?boot', storage, randomSeed: 13 });
  await g.page.waitForFunction(() => window.game?.scenes?.current?.world, null, { timeout: 10000 });
  await g.page.waitForTimeout(200);
  pageErrors.push(...g.errors.filter((e) => !e.startsWith('[')));
  return g;
}

// ---- a) Eski kasaba (Gün 20+) varken yeni kasaba kurulup 3. güne gelinir: eski kasaba raftadır, açılınca birebir aynıdır ----
let townARaw = null;
let townAKey = null;
let townAStats = null;
{
  const g = await openGame({ seed: 481, life: 481 });
  const r = await g.page.evaluate((S) => {
    const { game, sim } = window;
    // Gün 21'e taşı, yapılar ve kaynaklar belirgin olsun
    game.state.townName = 'EskiVadi';
    game.state.time.day = 21;
    game.state.time.hour = 10;
    sim.give({ wood: 712, stone: 438, food: 615, gold: 325 });
    sim.place('cabin', { instant: true });
    sim.place('lumberHut', { instant: true });
    sim.step(S);
    game.scenes.current.saves.write('main');
    const rawA = localStorage.getItem('lmgame.save.v2');
    const snapA = {
      seed: game.state.seed,
      lifeSeed: game.state.lifeSeed,
      townName: game.state.townName,
      day: game.state.time.day,
      pop: game.state.characters.length,
      buildings: game.state.buildings.length,
      resources: JSON.stringify(game.state.resources),
    };

    // Yeni kasaba kur ve 3. güne kadar ilerlet (sabah 06:00 otomatik kayıtları çalışsın)
    game.events.emit('ui:startNewTown', { name: 'YeniKoy', seed: 482 });
    game.state.time.speed = 4;
    sim.step(S * 50); // Gün 3'e gel (06:00 otomatik kayıtları çalışır)
    const dayB = game.state.time.day;
    const shelfKeys = Object.keys(localStorage).filter((k) => k.startsWith('lmgame.save.town.'));
    const expectedKey = `lmgame.save.town.${snapA.seed}-${snapA.lifeSeed}`;
    const hasOnShelf = shelfKeys.includes(expectedKey);

    // Raftaki eski kasabayı aç
    if (hasOnShelf) game.events.emit('ui:openShelfTown', { key: expectedKey });
    const reopened = {
      seed: game.state.seed,
      lifeSeed: game.state.lifeSeed,
      townName: game.state.townName,
      day: game.state.time.day,
      pop: game.state.characters.length,
      buildings: game.state.buildings.length,
      resources: JSON.stringify(game.state.resources),
    };
    const shelfAfter = Object.keys(localStorage).filter((k) => k.startsWith('lmgame.save.town.'));
    return { snapA, rawA, dayB, shelfKeys, expectedKey, hasOnShelf, reopened, shelfAfter };
  }, STEPS_PER_HOUR);
  pageErrors.push(...g.errors.filter((e) => !e.startsWith('[')));
  townARaw = r.rawA;
  townAKey = r.expectedKey;
  townAStats = r.snapA;
  check(
    'a) Gün 20+ eski kasaba yeni kasaba 3. güne gelince ezilmez, rafta kalır',
    r.dayB >= 3 && r.hasOnShelf,
    `dayB=${r.dayB} shelf=${JSON.stringify(r.shelfKeys)}`
  );
  check(
    'a) raftaki eski kasaba açılınca gün, nüfus, yapı sayısı ve kaynaklar aynıdır; yeni kasaba rafa alınır',
    r.hasOnShelf &&
      r.reopened.seed === r.snapA.seed &&
      r.reopened.day === r.snapA.day &&
      r.reopened.pop === r.snapA.pop &&
      r.reopened.buildings === r.snapA.buildings &&
      r.reopened.resources === r.snapA.resources &&
      !r.shelfAfter.includes(r.expectedKey) &&
      r.shelfAfter.some((k) => k.startsWith('lmgame.save.town.482-')),
    JSON.stringify({ snapA: r.snapA, reopened: r.reopened, shelfAfter: r.shelfAfter })
  );
  await g.browser.close();
}

// Yardımcı: ikinci bir kasaba kaydı üret (B kasabası)
let townBRaw = null;
{
  const g = await openGame({ seed: 483, life: 483 });
  townBRaw = await g.page.evaluate((S) => {
    window.game.state.townName = 'Bozkir';
    window.sim.step(S * 2);
    window.game.scenes.current.saves.write('main');
    return localStorage.getItem('lmgame.save.v2');
  }, STEPS_PER_HOUR);
  await g.browser.close();
}

// ---- b) Ana kayıt A, oturum B kasabası olan eski durum: B açılır, A ezilmeden rafa girer ----
{
  const aObj = { ...JSON.parse(townARaw), savedAt: 100000 };
  const bObj = { ...JSON.parse(townBRaw), savedAt: 200000 };
  const g = await boot({ [MAIN]: JSON.stringify(aObj), [SESSION]: JSON.stringify(bObj) });
  const r = await g.page.evaluate(() => {
    const { game } = window;
    // B bir kez ana kayda yazsa bile A rafta güvende kalmalı
    game.scenes.current.saves.write('main');
    const shelfKeys = Object.keys(localStorage).filter((k) => k.startsWith('lmgame.save.town.'));
    const aShelfRaw = localStorage.getItem('lmgame.save.town.481-481');
    const aShelf = aShelfRaw ? JSON.parse(aShelfRaw) : null;
    return {
      activeSeed: game.state.seed,
      activeName: game.state.townName,
      shelfKeys,
      aDay: aShelf?.time?.day ?? null,
      aName: aShelf?.townName ?? null,
    };
  });
  check(
    'b) ana kayıt A + oturum B eski durumu: B açılır, A ezilmeden rafa girer',
    r.activeSeed === 483 && r.activeName === 'Bozkir' && r.aDay === townAStats.day && r.aName === 'EskiVadi',
    JSON.stringify(r)
  );
  await g.browser.close();
}

// ---- c) Depolama doluyken yeni kasaba başlamaz, eski kayıt bayt bayt aynı kalır ----
{
  const g = await boot({ [MAIN]: townARaw });
  const r = await g.page.evaluate(() => {
    const { game } = window;
    const beforeMain = localStorage.getItem('lmgame.save.v2');
    const beforeSeed = game.state.seed;
    const beforeAttract = game.scenes.current.attract;
    const toasts = [];
    const off = game.events.on('toast', (t) => toasts.push(t.text));

    const realSet = Storage.prototype.setItem;
    Storage.prototype.setItem = function () {
      throw new DOMException('quota', 'QuotaExceededError');
    };
    try {
      game.events.emit('ui:startNewTown', { name: 'Sigmayan', seed: 999 });
    } finally {
      Storage.prototype.setItem = realSet;
      off();
    }
    const afterMain = localStorage.getItem('lmgame.save.v2');
    return {
      exactSame: beforeMain === afterMain && beforeMain !== null,
      didNotStart: game.state.seed === beforeSeed && game.scenes.current.attract === beforeAttract,
      warned: toasts.some((t) => /dosya olarak indir|Kasabalarım/i.test(t)),
      toasts,
    };
  });
  check(
    'c) depolama doluyken Yeni Kasaba Kur başlamaz, eski kayıt bayt bayt aynı kalır ve sakin uyarı çıkar',
    r.exactSame && r.didNotStart && r.warned,
    JSON.stringify(r)
  );
  await g.browser.close();
}

// ---- d) Raftan açma yarıda hata verirse önceki kasaba sürer, raf kaydı durur ----
{
  const g = await openGame({ seed: 484, life: 484 });
  const r = await g.page.evaluate(({ rawA, keyA }) => {
    const { game } = window;
    game.state.townName = 'CanliVadi';
    game.scenes.current.saves.write('main');
    localStorage.setItem(keyA, rawA);

    const townScene = game.scenes.scenes.get('town');
    const origEnter = townScene.enter.bind(townScene);
    let failOnce = true;
    townScene.enter = function (params) {
      if (failOnce) {
        failOnce = false;
        throw new Error('deneme-raf-acma-hatasi');
      }
      return origEnter(params);
    };
    let threw = null;
    try {
      game.events.emit('ui:openShelfTown', { key: keyA });
    } catch (e) {
      threw = String(e);
    } finally {
      townScene.enter = origEnter;
    }
    return {
      threw,
      stillLive: game.state.seed === 484 && game.state.townName === 'CanliVadi',
      shelfIntact: localStorage.getItem(keyA) === rawA,
    };
  }, { rawA: townARaw, keyA: townAKey });
  pageErrors.push(...g.errors.filter((e) => !e.startsWith('[')));
  check(
    'd) raftan açma yarıda hata verirse önceki kasaba sürer ve raf kaydı bayt bayt yerinde kalır',
    r.threw === null && r.stillLive && r.shelfIntact,
    JSON.stringify(r)
  );
  await g.browser.close();
}

// ---- e) Ana kayıt oturumdan yeniyse ana kayıt açılır ----
{
  const aNewer = { ...JSON.parse(townARaw), savedAt: 500000 };
  const bOlder = { ...JSON.parse(townBRaw), savedAt: 100000 };
  const g = await boot({ [MAIN]: JSON.stringify(aNewer), [SESSION]: JSON.stringify(bOlder) });
  const r = await g.page.evaluate(() => ({
    seed: window.game.state.seed,
    townName: window.game.state.townName,
    attract: window.game.scenes.current.attract,
  }));
  check(
    'e) ana kayıt oturumdan yeniyse (savedAt büyükse) ana kayıt açılır',
    r.seed === 481 && r.townName === 'EskiVadi' && r.attract === false,
    JSON.stringify(r)
  );
  await g.browser.close();
}

// ---- 4 kasaba sınırı + önceki gün yedeği aynı kasaba kuralı + Yeni Harita ----
{
  const g = await openGame({ seed: 485, life: 485 });
  const r = await g.page.evaluate(({ rawA, rawB, S }) => {
    const { game, sim } = window;
    // Etkin kasaba (485) + rafta 3 kasaba = toplam 4
    const makeTown = (raw, seed, name) => JSON.stringify({ ...JSON.parse(raw), seed, lifeSeed: seed, townName: name });
    localStorage.setItem('lmgame.save.town.101-101', makeTown(rawA, 101, 'Bir'));
    localStorage.setItem('lmgame.save.town.102-102', makeTown(rawA, 102, 'Iki'));
    localStorage.setItem('lmgame.save.town.103-103', makeTown(rawB, 103, 'Uc'));
    game.scenes.current.saves.write('main');

    const toasts = [];
    const off = game.events.on('toast', (t) => toasts.push(t.text));
    const seedBefore = game.state.seed;
    game.events.emit('ui:newGame');
    const blockedNewGame = game.state.seed === seedBefore;
    game.events.emit('ui:startNewTown', { name: 'Besinci', seed: 105 });
    const blockedStartNew = game.state.seed === seedBefore;

    // Raftan bir kasaba silinince yeni harita açılabilir
    game.events.emit('ui:deleteShelfTown', { key: 'lmgame.save.town.103-103' });
    const deletedOk = localStorage.getItem('lmgame.save.town.103-103') === null;
    game.events.emit('ui:newGame');
    const newMapSeed = game.state.seed;
    const mainAfterNewMap = JSON.parse(localStorage.getItem('lmgame.save.v2') ?? 'null');

    // Yeni haritada Gün 2 06:00'dan önce prev'e eski kasaba kopyalanmamalı
    localStorage.removeItem('lmgame.save.prev');
    game.state.time.speed = 4;
    sim.step(S * 26);
    const prevAfterNewDay = localStorage.getItem('lmgame.save.prev');
    const shelvedOld = localStorage.getItem('lmgame.save.town.485-485') !== null;
    off();
    return {
      blockedNewGame,
      blockedStartNew,
      limitToast: toasts.some((t) => /4 kasaba|defter/i.test(t)),
      deletedOk,
      newMapStarted: newMapSeed !== seedBefore,
      mainHeldPreviousBeforeAutosave: mainAfterNewMap?.seed === 485,
      prevDidNotCopyOtherTown: prevAfterNewDay === null,
      shelvedOld,
    };
  }, { rawA: townARaw, rawB: townBRaw, S: STEPS_PER_HOUR });
  pageErrors.push(...g.errors.filter((e) => !e.startsWith('[')));
  check(
    'sınır (4 kasaba): dolu iken yeni harita / yeni kasaba başlamaz; bir kasaba silinince başlar',
    r.blockedNewGame && r.blockedStartNew && r.limitToast && r.deletedOk && r.newMapStarted,
    JSON.stringify(r)
  );
  check(
    'Yeni Harita ve prev: eski kasaba ana kayda yazılır, ilk 06:00 kaydında prev başka kasabadan alınmaz ve eski kasaba rafa geçer',
    r.mainHeldPreviousBeforeAutosave && r.prevDidNotCopyOtherTown && r.shelvedOld,
    JSON.stringify(r)
  );
  await g.browser.close();
}

// ---- h) Raftaki eski sürüm bir kayıt (save-v20.json) açılabilir ----
{
  const v20Raw = fs.readFileSync(path.join(fixturesDir, 'save-v20.json'), 'utf8');
  const v20 = JSON.parse(v20Raw);
  const v20Key = `${SHELF_PREFIX}${v20.seed}-${v20.seed}`;
  const g = await openGame({ seed: 486, life: 486 });
  const r = await g.page.evaluate(({ raw, key }) => {
    const { game } = window;
    localStorage.setItem(key, raw);
    game.events.emit('ui:openShelfTown', { key });
    game.update(1 / 60);
    return {
      seed: game.state.seed,
      day: game.state.time.day,
      townName: game.state.townName,
      pop: game.state.characters.length,
      shelfRemoved: localStorage.getItem(key) === null,
      oldShelved: localStorage.getItem('lmgame.save.town.486-486') !== null,
    };
  }, { raw: v20Raw, key: v20Key });
  pageErrors.push(...g.errors.filter((e) => !e.startsWith('[')));
  check(
    'h) raftaki eski sürüm kayıt (save-v20.json) sorunsuz açılır ve güncel kasaba rafa alınır',
    r.seed === v20.seed && r.day === v20.time.day && r.pop === v20.characters.length && r.shelfRemoved && r.oldShelved,
    JSON.stringify(r)
  );
  await g.browser.close();
}

const ok = report(pageErrors);
process.exit(ok ? 0 : 1);
