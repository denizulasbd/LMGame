// Aşama 45.1 (Bölüm 1) testi: kayıt boyutu budama ve localStorage kota koruması.
// Kullanım: node tools/sim/tests/45.1-save.mjs [--verbose]   ya da   node tools/sim/gate.mjs --quick --only 45.1-save
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { openGame, createChecks, STEPS_PER_HOUR } from '../lib.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const fixturesDir = path.resolve(here, '../fixtures');
const { results, report } = createChecks();
const pageErrors = [];
const check = (name, ok, detail = '') => results.push({ name, ok: Boolean(ok), detail });

const MAIN = 'lmgame.save.v2';
const SESSION = 'lmgame.session.v2';
const PREV = 'lmgame.save.prev';
const MANUAL = 'lmgame.save.slot.1';
const BROKEN = 'lmgame.save.broken.main.1000';

// 1) Kota koruması: önce session, sonra prev silinir; el yuvaları, broken yedekleri ve ana kayıt korunur
{
  const g = await openGame({ seed: 45 });
  const r = await g.page.evaluate(async ({ S, MAIN, SESSION, PREV, MANUAL, BROKEN }) => {
    const { game, sim } = window;
    const sc = game.scenes.current;
    const { SAVE_TEXT } = await import('/src/data/save.js');
    sim.step(S * 4);
    sc.saves.write('main');
    const origMain = localStorage.getItem(MAIN);

    // Durum A: yalnızca session temizlenince sığıyor -> prev yerinde kalır
    localStorage.setItem(SESSION, 'oturum-veri');
    localStorage.setItem(PREV, 'onceki-gun-veri');
    localStorage.setItem(MANUAL, 'el-yuva-veri');
    localStorage.setItem(BROKEN, 'bozuk-yedek-veri');

    const removedOrderA = [];
    const realSet = Storage.prototype.setItem;
    const realRemove = Storage.prototype.removeItem;
    Storage.prototype.removeItem = function (k) {
      removedOrderA.push(k);
      return realRemove.call(this, k);
    };
    Storage.prototype.setItem = function (k, v) {
      if (k === MAIN && localStorage.getItem(SESSION) !== null) {
        throw new DOMException('quota', 'QuotaExceededError');
      }
      return realSet.call(this, k, v);
    };
    const okA = sc.saves.write('main');
    Storage.prototype.setItem = realSet;
    Storage.prototype.removeItem = realRemove;
    const stateA = {
      ok: okA,
      order: removedOrderA,
      hasSession: localStorage.getItem(SESSION) !== null,
      hasPrev: localStorage.getItem(PREV) !== null,
      manual: localStorage.getItem(MANUAL),
      broken: localStorage.getItem(BROKEN),
    };

    // Durum B: hem session hem prev silinince sığıyor -> sırayla session, sonra prev silinir; el yuvası ve broken durur
    localStorage.setItem(SESSION, 'oturum-veri');
    localStorage.setItem(PREV, 'onceki-gun-veri');
    const removedOrderB = [];
    Storage.prototype.removeItem = function (k) {
      removedOrderB.push(k);
      return realRemove.call(this, k);
    };
    Storage.prototype.setItem = function (k, v) {
      if (k === MAIN && (localStorage.getItem(SESSION) !== null || localStorage.getItem(PREV) !== null)) {
        throw new DOMException('quota', 'QuotaExceededError');
      }
      return realSet.call(this, k, v);
    };
    const okB = sc.saves.write('main');
    Storage.prototype.setItem = realSet;
    Storage.prototype.removeItem = realRemove;
    const stateB = {
      ok: okB,
      order: removedOrderB,
      hasSession: localStorage.getItem(SESSION) !== null,
      hasPrev: localStorage.getItem(PREV) !== null,
      hasMain: localStorage.getItem(MAIN) !== null,
      manual: localStorage.getItem(MANUAL),
      broken: localStorage.getItem(BROKEN),
    };

    // Durum C: her şeye rağmen kota dolu -> ana kayıt, el yuvası ve broken korunur; sakin bildirim çıkar
    const mainBeforeC = localStorage.getItem(MAIN);
    localStorage.setItem(SESSION, 'oturum-veri');
    localStorage.setItem(PREV, 'onceki-gun-veri');
    const toasts = [];
    const off = game.events.on('toast', (t) => toasts.push(t.text));
    Storage.prototype.setItem = function () {
      throw new DOMException('quota', 'QuotaExceededError');
    };
    const okC = sc.saves.write('main');
    if (!okC) sc.saves.notifyWriteFailed();
    Storage.prototype.setItem = realSet;
    off();
    const stateC = {
      ok: okC,
      mainPreserved: localStorage.getItem(MAIN) === mainBeforeC && mainBeforeC !== null && origMain !== null,
      manual: localStorage.getItem(MANUAL),
      broken: localStorage.getItem(BROKEN),
      toastOk: toasts.some((t) => t === SAVE_TEXT.writeFailed),
      toasts,
    };
    return { stateA, stateB, stateC };
  }, { S: STEPS_PER_HOUR, MAIN, SESSION, PREV, MANUAL, BROKEN });

  pageErrors.push(...g.errors.filter((e) => !e.startsWith('[')));
  check(
    'kota A: yalnızca session temizlenince ana kayıt yazılır, prev/el yuvası/broken korunur',
    r.stateA.ok && r.stateA.order.join(',') === SESSION && !r.stateA.hasSession && r.stateA.hasPrev && r.stateA.manual === 'el-yuva-veri' && r.stateA.broken === 'bozuk-yedek-veri',
    JSON.stringify(r.stateA)
  );
  check(
    'kota B: sırayla session sonra prev silinir, ana kayıt yazılır, el yuvası ve broken dokunulmaz',
    r.stateB.ok && r.stateB.order.join(',') === `${SESSION},${PREV}` && !r.stateB.hasSession && !r.stateB.hasPrev && r.stateB.hasMain && r.stateB.manual === 'el-yuva-veri' && r.stateB.broken === 'bozuk-yedek-veri',
    JSON.stringify(r.stateB)
  );
  check(
    'kota C: yine de yazılamazsa ana kayıt, el yuvası ve broken silinmez; sakin bildirim çıkar',
    !r.stateC.ok && r.stateC.mainPreserved && r.stateC.manual === 'el-yuva-veri' && r.stateC.broken === 'bozuk-yedek-veri' && r.stateC.toastOk,
    JSON.stringify(r.stateC)
  );
  await g.browser.close();
}

// 2) Nötr ilişki, satılmış başyapıt ve önemsiz anı budaması + gidiş-dönüş doğruluğu
{
  const g = await openGame({ seed: 46 });
  const r = await g.page.evaluate(async ({ S, MAIN }) => {
    const { game, sim } = window;
    const sc = game.scenes.current;
    const s = game.state;
    const { chemistryOf, addTag, markStep, hasTag, stepAt } = await import('/src/systems/Chemistry.js');
    const { getFriendship, defaultFriendship, pairKey } = await import('/src/systems/Friendship.js');
    const { addMemory } = await import('/src/systems/MemorySystem.js');
    const { SAVE_PRUNE } = await import('/src/data/save.js');

    sim.step(S * 4);
    const people = s.characters.filter((c) => !c.role);
    // Tüm çiftlere kimya hesaplat (nötr girdiler biriksin) ve varsayılan puan yaz
    for (let i = 0; i < people.length; i++) {
      for (let j = i + 1; j < people.length; j++) {
        chemistryOf(s, people[i], people[j]);
        const key = pairKey(people[i].id, people[j].id);
        if (s.relationships[key] === undefined) s.relationships[key] = defaultFriendship(people[i], people[j]);
      }
    }
    // Bir çifte anlamlı ilişki verisi ekle (puan, etiket, basamak, zanaat)
    const [a, b] = people;
    s.relationships[pairKey(a.id, b.id)] = 55;
    addTag(a, b.id, 'grateful', s.totalMinutes);
    markStep(s, a, b, 'friend', s.totalMinutes);
    a.relationships[b.id].craft = true;

    // Satılmış ve depoda başyapıt ekle
    s.masterworks.items.push(
      { id: 901, type: 'statue', makerId: a.id, maker: a.name, day: 1, hour: 10, status: 'sold', price: 120 },
      { id: 902, type: 'statue', makerId: a.id, maker: a.name, day: 1, hour: 11, status: 'stored' }
    );
    s.masterworks.made += 2;
    s.masterworks.sold += 1;
    s.masterworks.goldEarned += 120;

    // Önemli + çok sayıda önemsiz anı ekle
    const protectedSpecs = [
      ['birth', 'heart', 'Test doğum anısı'],
      ['wedding', 'ring', 'Test düğün anısı'],
      ['child', 'love', 'Test çocuk anısı'],
      ['heirloom', 'star', 'Test yadigâr anısı'],
      ['home', 'heart', 'Test kuşak ocağı anısı'],
      ['elder', 'book', 'Test bilge anısı'],
      ['apprenticeship', 'book', 'Test çıraklık anısı'],
      ['life', 'candle', 'Test vefat yas anısı'],
    ];
    for (const [kind, icon, text] of protectedSpecs) addMemory(s, a, text, icon, { kind });
    for (let i = 0; i < 14; i++) addMemory(s, a, `Sıradan gezi anısı ${i}`, 'heart', { kind: 'stroll' });

    // Kayıt öncesi tüm çift değerlerini sakla
    const beforeChem = {};
    const beforeScore = {};
    for (let i = 0; i < people.length; i++) {
      for (let j = i + 1; j < people.length; j++) {
        const k = pairKey(people[i].id, people[j].id);
        beforeChem[k] = chemistryOf(s, people[i], people[j]);
        beforeScore[k] = getFriendship(s, people[i], people[j]);
      }
    }
    const rawRelCountBefore = Object.keys(a.relationships).length;
    const rawStateRelCountBefore = Object.keys(s.relationships).length;

    sc.saves.write('main');
    const saved = JSON.parse(localStorage.getItem(MAIN));
    const savedA = saved.characters.find((c) => c.id === a.id);

    // Yükle ve değerleri karşılaştır
    sc.saves.loadManual();
    const s2 = game.state;
    const people2 = s2.characters.filter((c) => !c.role);
    const byId2 = new Map(people2.map((c) => [c.id, c]));
    let chemMatch = true;
    let scoreMatch = true;
    for (let i = 0; i < people2.length; i++) {
      for (let j = i + 1; j < people2.length; j++) {
        const k = pairKey(people2[i].id, people2[j].id);
        if (chemistryOf(s2, people2[i], people2[j]) !== beforeChem[k]) chemMatch = false;
        if (getFriendship(s2, people2[i], people2[j]) !== beforeScore[k]) scoreMatch = false;
      }
    }
    const a2 = byId2.get(a.id);
    const b2 = byId2.get(b.id);
    const keptImportant = protectedSpecs.every(([, , text]) => a2.memories.some((m) => m.text === text));
    const minorCount = a2.memories.filter((m) => SAVE_PRUNE.minorMemoryKinds.includes(m.kind)).length;

    return {
      rawRelCountBefore,
      savedARelCount: Object.keys(savedA.relationships).length,
      rawStateRelCountBefore,
      savedStateRelCount: Object.keys(saved.relationships).length,
      chemMatch,
      scoreMatch,
      tagKept: hasTag(a2, b2.id, 'grateful'),
      craftKept: Boolean(a2.relationships[b2.id]?.craft),
      stepKept: stepAt(a2, b2, 'friend') !== undefined,
      soldPruned: !saved.masterworks.items.some((i) => i.status === 'sold') && saved.masterworks.items.some((i) => i.id === 902),
      soldCounterKept: s2.masterworks.sold >= 1 && s2.masterworks.goldEarned >= 120,
      keptImportant,
      minorCapped: minorCount <= SAVE_PRUNE.maxMinorMemories,
      minorCount,
    };
  }, { S: STEPS_PER_HOUR, MAIN });

  pageErrors.push(...g.errors.filter((e) => !e.startsWith('[')));
  check(
    'nötr ilişkiler kayıttan atılır, yüklemede aynı kimya ve puan değerleri döner',
    r.savedARelCount < r.rawRelCountBefore && r.savedStateRelCount < r.rawStateRelCountBefore && r.chemMatch && r.scoreMatch && r.tagKept && r.craftKept && r.stepKept,
    JSON.stringify({ relA: `${r.rawRelCountBefore}->${r.savedARelCount}`, stateRel: `${r.rawStateRelCountBefore}->${r.savedStateRelCount}`, chemMatch: r.chemMatch, scoreMatch: r.scoreMatch })
  );
  check(
    'satılmış başyapıtlar kayıttan budanır, depodakiler ve sayaçlar korunur',
    r.soldPruned && r.soldCounterKept,
    JSON.stringify({ soldPruned: r.soldPruned, soldCounterKept: r.soldCounterKept })
  );
  check(
    'önemsiz anılar sınırlanır, önemli yaşam anıları (doğum, düğün, vefat, yadigâr, çıraklık, kuşak) korunur',
    r.keptImportant && r.minorCapped,
    JSON.stringify({ keptImportant: r.keptImportant, minorCount: r.minorCount })
  );
  await g.browser.close();
}

// 3) Eski (budanmamış) kayıt fikstürü sorunsuz açılır
{
  const fixtures = fs.readdirSync(fixturesDir).filter((f) => f.endsWith('.json')).sort();
  const sampleFile = fixtures.at(-1);
  const raw = fs.readFileSync(path.join(fixturesDir, sampleFile), 'utf8');
  const g = await openGame({ seed: 1 });
  const r = await g.page.evaluate((json) => {
    localStorage.setItem('lmgame.save.v2', json);
    let err = null;
    try {
      window.game.scenes.current.saves.loadManual();
      window.game.update(1 / 60);
    } catch (e) {
      err = String(e);
    }
    return { err, day: window.game.state.time.day, chars: window.game.state.characters.length };
  }, raw);
  pageErrors.push(...g.errors.filter((e) => !e.startsWith('[')));
  check(`eski (budanmamış) kayıt (${sampleFile}) sorunsuz açılır`, r.err === null && r.day >= 1 && r.chars > 0, JSON.stringify(r));
  await g.browser.close();
}

const ok = report(pageErrors);
process.exit(ok ? 0 : 1);
