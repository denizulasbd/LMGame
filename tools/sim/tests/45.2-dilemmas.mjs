// Aşama 45.2 (Bölüm 3) testi: geçmişe bağlı 7 ikilem, gerçek isim doldurma, özne başına tek sefer ve 56 gün tekrar aralığı.
// Kullanım: node tools/sim/tests/45.2-dilemmas.mjs [--verbose]   ya da   node tools/sim/gate.mjs --quick --only 45.2-dilemmas
import { openGame, createChecks } from '../lib.mjs';

const { browser, page, errors } = await openGame({ seed: 5 });
const { results, report } = createChecks();

const out = await page.evaluate(async () => {
  const { game, sim } = window;
  const { CONFIG } = await import('/src/config.js');
  const D = await import('/src/data/dilemmas.js');
  const M = await import('/src/systems/Midgame.js');
  const { ENGINES } = await import('/src/systems/Engines.js');
  const { pairKey } = await import('/src/systems/RelationshipSystem.js');

  const out = [];
  const check = (name, ok, detail = '') => out.push({ name, ok: Boolean(ok), detail });
  const st = game.state;
  const sc = game.scenes.current;
  const d = sc.dilemmas;
  const dl = d.dilemma;
  const reset = () => { dl.active = null; dl.history = {}; dl.recent = []; delete dl.seenSubjects; dl.nextDay = 0; st.time.paused = false; };

  sim.give({ wood: 500, stone: 500, food: 500, gold: 2000 });
  sim.step(60);

  // 1) Veri ve geçmiş yokken hiçbiri uygun değil
  reset();
  st.time.day = 40;
  st.lineage.ancestors = undefined;
  for (const c of st.characters) {
    c.married = false; c.partnerId = null; c.generation = 1;
    c.formerMaster = null;
    c.inventory = (c.inventory ?? []).filter((s) => !s.kind?.startsWith('heirloom'));
  }
  const noneEligible = D.HISTORY_KEYS.every((k) => !d.eligible(k));
  const specsOk = D.HISTORY_KEYS.length === 7 && D.DILEMMA_KEYS.length === 20 && D.DILEMMA_SCHEDULE.repeatGapDays === 56 && D.MIDGAME.repeatGapDays === 56;
  check('1) 7 geçmiş kartı var, aralık 56 gün, geçmiş yokken hiçbiri uygun değil', specsOk && noneEligible, `keys=${D.HISTORY_KEYS.length}, none=${noneEligible}`);

  // 2) Her bir geçmiş kartı ilgili geçmiş kurulduğunda gerçek isimlerle çıkar ve aynı kişi/özne için bir kez
  const adults = st.characters.filter((c) => !c.role && !c.isChild).sort((a, b) => a.id - b.id);
  const [a, b, c3, d4] = adults;
  const fid1 = a.familyId;
  const famName = st.lineage.families[fid1]?.name ?? 'Kurucu Ocağı';

  // (a) exiled_return
  reset();
  st.lineage.ancestors = {
    8801: { id: 8801, name: 'Sürgün Kamil', generation: 1, parents: [], familyId: fid1, day: 10, neden: 'sürgün' },
    8802: { id: 8802, name: 'Usta İsmail', generation: 1, parents: [], familyId: fid1, day: 12, neden: 'vefat' },
  };
  const exileOpen = d.maybeStart('exiled_return');
  const exileTextOk = Boolean(dl.active?.text?.includes('Sürgün Kamil')) && Boolean(dl.active?.text?.includes(a.name));
  game.events.emit('ui:chooseDilemma', { optionId: 'reconcile_gift' });
  const exileOnceOnly = !d.eligible('exiled_return') && (dl.seenSubjects ?? []).includes('exiled_return:8801');

  // (b) master_legacy (ancestors vefat ya da ölen eski usta üzerinden)
  dl.history = {};
  const masterOk = d.eligible('master_legacy') && d.maybeStart('master_legacy');
  const masterTextOk = Boolean(dl.active?.text?.includes('Usta İsmail'));
  game.events.emit('ui:chooseDilemma', { optionId: 'gathering' });
  const masterOnceOnly = !d.eligible('master_legacy');

  // (c) heirloom_sale
  dl.history = {};
  a.generation = 2;
  a.inventory = [{ kind: 'heirloomHammer', qty: 1, name: 'Emektar Çekiç', heirloom: { kind: 'heirloomHammer', ownerName: 'Kurucu Ali' } }];
  const heirloomOk = d.eligible('heirloom_sale') && d.maybeStart('heirloom_sale');
  const heirloomTextOk = Boolean(dl.active?.text?.includes(a.name)) && Boolean(dl.active?.text?.includes(famName));
  game.events.emit('ui:chooseDilemma', { optionId: 'keep' });
  const heirloomOnceOnly = !d.eligible('heirloom_sale');

  // (d) feud_children
  dl.history = {};
  b.familyId = 901;
  c3.familyId = 902;
  const k1 = st.characters.find((x) => x !== a && x !== b && x !== c3 && x !== d4 && !x.role);
  const k2 = st.characters.find((x) => x !== a && x !== b && x !== c3 && x !== d4 && x !== k1 && !x.role);
  let feudCardOk = false;
  if (k1 && k2) {
    k1.familyId = 901; k1.generation = 2; k1.parentIds = [b.id];
    k2.familyId = 902; k2.generation = 2; k2.parentIds = [c3.id];
    st.relationships[pairKey(k1.id, k2.id)] = 35;
    st.relationships[pairKey(b.id, c3.id)] = -30;
    feudCardOk = d.eligible('feud_children') && d.maybeStart('feud_children') && dl.active?.text?.includes(b.name) && dl.active?.text?.includes(k1.name);
    game.events.emit('ui:chooseDilemma', { optionId: 'reconcile' });
  }

  // (e) wedding_anniversary
  dl.history = {};
  b.married = true; b.partnerId = d4.id; b.weddingDay = 5;
  d4.married = true; d4.partnerId = b.id; d4.weddingDay = 5;
  const wedOk = d.eligible('wedding_anniversary') && d.maybeStart('wedding_anniversary') && dl.active?.text?.includes(b.name) && dl.active?.text?.includes(d4.name);
  game.events.emit('ui:chooseDilemma', { optionId: 'toast' });

  // (f) founder_hearth_quiet (kurucu ocağı 1 yetişkine düştü)
  dl.history = {};
  for (const ch of st.characters) if (!ch.role) ch.familyId = 900;
  st.lineage.families[900] = { name: 'Kalabalık Ocak', founderId: a.id, founderName: a.name, since: 1 };
  st.lineage.families[903] = { name: 'Yalnız Ocak', founderId: 8899, founderName: 'Kurucu Zeynep', since: 1 };
  d4.familyId = 903;
  const shrinkOk = d.eligible('founder_hearth_quiet') && d.maybeStart('founder_hearth_quiet') && dl.active?.text?.includes('Yalnız Ocak') && dl.active?.text?.includes(d4.name);
  game.events.emit('ui:chooseDilemma', { optionId: 'visit' });

  // (g) three_gen_gathering (3. kuşak ocağı)
  dl.history = {};
  st.lineage.families[904] = { name: 'Ulu Çınar Ocağı', founderId: b.id, founderName: b.name, since: 1 };
  b.familyId = 904; b.generation = 1;
  c3.familyId = 904; c3.generation = 3;
  const gatherOk = d.eligible('three_gen_gathering') && d.maybeStart('three_gen_gathering') && dl.active?.text?.includes('Ulu Çınar Ocağı');
  game.events.emit('ui:chooseDilemma', { optionId: 'tea' });

  check(
    '2) 7 geçmiş kartının tümü geçmiş varken gerçek isimlerle açılır ve aynı özne için tekrar etmez',
    exileOpen && exileTextOk && exileOnceOnly &&
      masterOk && masterTextOk && masterOnceOnly &&
      heirloomOk && heirloomTextOk && heirloomOnceOnly &&
      feudCardOk && wedOk && shrinkOk && gatherOk,
    `exile=${exileOpen}/${exileOnceOnly}, master=${masterOk}/${masterOnceOnly}, heirloom=${heirloomOk}/${heirloomOnceOnly}, feud=${feudCardOk}, wed=${wedOk}, shrink=${shrinkOk}, gather=${gatherOk}`
  );

  // 3) Kaydet -> yükle: seenSubjects korunur ve eski kayda boşken yazılmaz
  const snap = { ...sc.saves.snapshot(), version: CONFIG.SAVE_VERSION };
  const rt = new st.constructor();
  rt.restore(JSON.parse(JSON.stringify(snap)));
  const seenSavedOk = Array.isArray(rt.dilemma.seenSubjects) && rt.dilemma.seenSubjects.includes('exiled_return:8801');

  const legacySnap = structuredClone(snap);
  delete legacySnap.dilemma.seenSubjects;
  const rtLegacy = new st.constructor();
  rtLegacy.restore(legacySnap);
  const legacyClean = !('seenSubjects' in rtLegacy.dilemma);

  // 56 gün aralığı midgame ve şalter kapalıyken de 56 gün
  dl.history.refugees = st.time.day - 55;
  const blockedAt55 = d.eligible('refugees');
  dl.history.refugees = st.time.day - 56;
  const openAt56 = d.eligible('refugees');
  ENGINES.midgame = false;
  dl.history.refugees = st.time.day - 55;
  const offAt55 = d.eligible('refugees');
  ENGINES.midgame = true;

  check(
    '3) seenSubjects kaydet-yükle korunur, eski kayda yazılmaz, 56 gün aralığı geçerli',
    seenSavedOk && legacyClean && !blockedAt55 && openAt56 && !offAt55 && M.hasVisibleCost(D.DILEMMAS.exiled_return.options[0]),
    `seen=${seenSavedOk}, legacy=${legacyClean}, 55=${blockedAt55}, 56=${openAt56}, off55=${offAt55}`
  );

  return out;
});

results.push(...out);
const ok = report(errors);
await browser.close();
process.exit(ok ? 0 : 1);
