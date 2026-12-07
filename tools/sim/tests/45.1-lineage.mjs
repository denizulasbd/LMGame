// Aşama 45.1 (Bölüm 2) testi: ölen/sürgün edilen ebeveynin soy bağı korunur, ata özeti kaydedilir,
// kardeş evliliği engeli kaydet-yükle sonrası da çalışır, ata çipi görünür ve ölü kimlik hiçbir yerde hata atmaz.
// Kullanım: node tools/sim/tests/45.1-lineage.mjs [--verbose]   ya da   node tools/sim/gate.mjs --quick --only 45.1-lineage
import { openGame, createChecks, STEPS_PER_HOUR } from '../lib.mjs';

const { results, report } = createChecks();
const pageErrors = [];
const check = (name, ok, detail = '') => results.push({ name, ok: Boolean(ok), detail });

const g = await openGame({ seed: 47 });
const r = await g.page.evaluate(async (S) => {
  const { game, sim } = window;
  const sc = game.scenes.current;
  const s = game.state;
  const { closeKin, familyTreeOf } = await import('/src/systems/Lineage.js');
  const { canRomance } = await import('/src/systems/RelationshipSystem.js');
  const { isFamily } = await import('/src/systems/Friendship.js');

  sim.step(S * 4);
  const people = s.characters.filter((c) => !c.role && !c.isChild);
  const [p1, p2, sib1, sib2, spouse2, grandkid] = people;
  // Aile kur: p1 + p2 -> ebeveynleri sib1 ve sib2; sib1 + spouse2 -> ebeveynleri grandkid
  p1.generation = 1;
  p2.generation = 1;
  for (const sib of [sib1, sib2]) {
    sib.parentIds = [p1.id, p2.id];
    sib.parents = [p1.id, p2.id];
    sib.generation = 2;
    sib.familyId = p1.familyId;
    sib.partnerId = null;
    sib.married = false;
    sib.isChild = false;
  }
  grandkid.parentIds = [sib1.id, spouse2.id];
  grandkid.parents = [sib1.id, spouse2.id];
  grandkid.generation = 3;
  grandkid.familyId = p1.familyId;

  const p1Id = p1.id;
  const p2Id = p2.id;
  const p1Name = p1.name;
  const p2Name = p2.name;
  const sib1Id = sib1.id;
  const sib2Id = sib2.id;
  const gkId = grandkid.id;

  // p1 vefat etsin, p2 sürgün edilsin
  const { emptyJustice } = await import('/src/systems/Justice.js');
  s.justice ??= emptyJustice();
  sc.lifecycle.die(p1, { cause: 'age' });
  sc.court.departExile(p2);

  const ancBeforeSave = {
    a1: s.lineage.ancestors?.[p1Id] ?? null,
    a2: s.lineage.ancestors?.[p2Id] ?? null,
    sib1Parents: [...sib1.parents],
    sib2Parents: [...sib2.parents],
    deadNotLiving: !s.characters.some((c) => c.id === p1Id || c.id === p2Id),
  };

  // Kaydet ve yükle
  sc.saves.write('main');
  sc.saves.loadManual();

  const s2 = game.state;
  const sc2 = game.scenes.current;
  const byId = new Map(s2.characters.map((c) => [c.id, c]));
  const s1After = byId.get(sib1Id);
  const s2After = byId.get(sib2Id);
  const gkAfter = byId.get(gkId);

  // Kardeş evliliği engeli kaydet-yükle sonrası da çalışıyor mu?
  const kinBlocked = closeKin(s1After, s2After) && isFamily(s1After, s2After) && !canRomance(s1After, s2After);
  const ancAfterLoad = {
    a1: s2.lineage.ancestors?.[p1Id] ?? null,
    a2: s2.lineage.ancestors?.[p2Id] ?? null,
    sib1Parents: [...s1After.parents],
    treeSib: familyTreeOf(s2, s1After),
    treeGk: familyTreeOf(s2, gkAfter),
  };

  // Ölü kimlik hiçbir sistemde hata atmadan bir gün çalışıyor mu?
  let stepErr = null;
  try {
    sim.step(S * 24);
  } catch (e) {
    stepErr = String(e);
  }

  // Sakin kartı > Bağlar > Aile: ata çipleri ve tıklayınca kısa soy bilgisi
  const openBonds = (id) => {
    game.events.emit('ui:selectCharacter', id);
    game.update(1 / 60);
    document.querySelector('.character-panel .card-tab[data-tab="bonds"]')?.click();
    game.update(1 / 60);
  };
  openBonds(s1After.id);
  const chips = [...document.querySelectorAll('.character-panel .person-chip.is-ancestor')];
  const noteEl = document.querySelector('.character-panel .ancestor-note');
  const noteBefore = noteEl?.hidden ?? true;
  chips[0]?.click();
  const sibPanel = {
    chips: chips.map((c) => c.textContent),
    noteBefore,
    noteAfter: noteEl && !noteEl.hidden ? noteEl.textContent : '',
  };

  openBonds(gkAfter.id);
  const gkPanel = {
    gpChips: [...document.querySelectorAll('.character-panel .person-chip.is-ancestor')].map((c) => c.textContent),
  };

  // BuildingPanel kontrolü: sib1'in evi açılınca hata atmıyor
  let bldErr = null;
  try {
    const home = s2.buildings.find((b) => b.id === s1After.homeId) ?? s2.buildings.find((b) => b.capacity);
    if (home) {
      game.events.emit('ui:selectBuilding', home.id);
      game.update(1 / 60);
    }
  } catch (e) {
    bldErr = String(e);
  }

  // Bölüm 3: Ocak çipi, Yaşam Öyküsü (kuşak + ocak + yadigâr) ve Tarihçe kuşak bölümleri
  openBonds(s1After.id);
  const hearthBtn = document.querySelector('.character-panel .hearth-chip');
  hearthBtn?.click();
  const hearthNote = document.querySelector('.character-panel .ancestor-note')?.textContent ?? '';

  const { lifeStory } = await import('/src/systems/LifeStory.js');
  const { HEIRLOOMS } = await import('/src/data/heirloom.js');
  const hlKind = Object.keys(HEIRLOOMS)[0];
  s1After.inventory.push({ kind: hlKind, qty: 1, name: 'Usta Çekici', heirloom: { ownerId: s1After.id, chain: [s1After.name], since: s2.time.day, story: 'Test' } });
  const story = lifeStory(s1After, s2);
  const famName = s2.lineage.families[s1After.familyId]?.name ?? '';

  // Tarihçe kuşak olayları: 3. kuşak doğumu, 2. ve 3. kuşak ilk düğünleri, Yeni Yuva / Ocak Devri
  const otherAdults = s2.characters.filter((c) => !c.role && !c.isChild && c.id !== s1After.id && c.id !== gkAfter.id);
  game.events.emit('family:childBorn', { child: gkAfter, parents: [s1After, otherAdults[0]] });
  game.events.emit('relationship:married', { a: s1After, b: otherAdults[0] });
  game.events.emit('relationship:married', { a: gkAfter, b: otherAdults[1] });
  game.events.emit('lineage:newHome', { a: s1After, b: otherAdults[0] });

  // Tarihçe Kütüğü penceresini açıp kuşak başlıklarını doğrula
  document.querySelector('.archive-toggle')?.click();
  document.querySelector('.archive-tab[data-tab="chronicle"]')?.click();
  game.render();
  const genHeads = [...document.querySelectorAll('.chronicle-gen-head')].map((h) => h.textContent);
  const chronText = document.querySelector('.chronicle-scroll')?.textContent ?? '';

  // Bölüm 4: Kasaba (kademe 3) eşiği, boş ev yoksa Yeni Konut Talebi ve soy/yadigâr hikâye kartları
  const { makeCard } = await import('/src/systems/StoryCards.js');
  const { lineageUnlocked } = await import('/src/systems/Lineage.js');
  s2.goldenAge.since = null;
  s2.town.tier = 2;
  const lockedBeforeKasaba = !lineageUnlocked(s2) && sc2.heirloomSystem.create(otherAdults[0]) === null;
  s2.town.tier = 3;
  const unlockedAtKasaba = lineageUnlocked(s2);
  const createdSlot = sc2.heirloomSystem.create(otherAdults[0]);

  // Boş ev yoksa 2. kuşak çift (aynı evde bile olsa) Yeni Konut Talebi açar
  const homes = s2.buildings.filter((b) => b.type === 'cabin' && b.functional);
  // Tüm kulübeleri dolu yap (her kulübeye ayrı sakin yerleştir)
  if (homes.length) {
    s1After.homeId = homes[0].id;
    otherAdults[0].homeId = homes[0].id;
    const fillers = s2.characters.filter((c) => !c.role && c !== s1After && c !== otherAdults[0]);
    for (let i = 1; i < homes.length; i++) {
      if (fillers[i - 1]) fillers[i - 1].homeId = homes[i].id;
    }
  }
  s2.petitions.list = [];
  const settleRes = sc2.lineageSystem.settle(s1After, otherAdults[0]);
  const openedNewHomePet = s2.petitions.list.some((p) => p.kind === 'newHome');

  // 6 soy/yadigâr olayı hikâye kartı üretir (öncelik 3)
  const cardEvents = [
    ['lineage:gen2Wedding', { a: s1After, b: otherAdults[0] }],
    ['lineage:handover', { elder: otherAdults[0], heir: s1After, home: homes[0] ?? null }],
    ['lineage:newHome', { a: s1After, b: otherAdults[0], home: homes[0] ?? null }],
    ['lineage:housingPetition', { a: s1After, b: otherAdults[0], petition: s2.petitions.list[0] ?? { kind: 'newHome' } }],
    ['heirloom:created', { character: otherAdults[0], kind: hlKind, slot: createdSlot }],
    ['heirloom:passed', { from: otherAdults[0], to: s1After, kind: hlKind }],
  ];
  const builtCards = cardEvents.map(([ev, payload]) => makeCard(ev, payload, { state: s2, day: s2.time.day }));
  const cardsAllValid = builtCards.every((c) => c && c.priority === 3 && typeof c.text === 'string' && c.text.length > 5);

  // StoryDirector günlük öncelik-3 sınırına uyar (kart yağmuru olmaz; fazlası akşam özetine / missed'a gider)
  const dir = sc2.storyDirector;
  let dirCapOk = false;
  if (dir) {
    dir.mediumCards = { day: s2.time.day, n: 0 };
    dir.queue = [];
    dir.visible = [];
    dir.missed = [];
    for (const [ev, payload] of cardEvents) dir.onEvent(ev, payload);
    dirCapOk = dir.mediumCards.n === 2 && dir.missed.length >= 4;
  }

  return {
    p1Name,
    p2Name,
    ancBeforeSave,
    kinBlocked,
    ancAfterLoad: {
      a1Ok: ancAfterLoad.a1?.neden === 'vefat' && ancAfterLoad.a1?.name === p1Name,
      a2Ok: ancAfterLoad.a2?.neden === 'sürgün' && ancAfterLoad.a2?.name === p2Name,
      parentsKept: ancAfterLoad.sib1Parents.includes(p1Id) && ancAfterLoad.sib1Parents.includes(p2Id),
      livingParentsCount: ancAfterLoad.treeSib.livingParents.length,
      ancestorParentsCount: ancAfterLoad.treeSib.ancestorParents.length,
      gkAncestorGpCount: ancAfterLoad.treeGk.ancestorGrandparents.length,
    },
    stepErr,
    sibPanel,
    gkPanel,
    bldErr,
    hearthNote,
    famName,
    story,
    genHeads,
    chronicle: {
      hasGen3Birth: Boolean(s2.chronicle.firstGen3Birth?.name === gkAfter.name),
      hasGen2Wed: Boolean(s2.chronicle.firstWeddingByGen?.[2]),
      hasGen3Wed: Boolean(s2.chronicle.firstWeddingByGen?.[3]),
      logCount: s2.chronicle.lineageLog?.length ?? 0,
      hasGen3Text: chronText.includes(gkAfter.name) && chronText.includes('İlk 3. Kuşak Doğumu'),
    },
    part4: {
      lockedBeforeKasaba,
      unlockedAtKasaba,
      createdSlotOk: Boolean(createdSlot),
      settleRes,
      openedNewHomePet,
      cardsAllValid,
      dirCapOk,
    },
  };
}, STEPS_PER_HOUR);

pageErrors.push(...g.errors.filter((e) => !e.startsWith('[')));

check(
  'vefat ve sürgünde ata özeti kaydedilir, parents dizisi silinmez, ölenler yaşayan sayılmaz',
  r.ancBeforeSave.a1?.neden === 'vefat' &&
    r.ancBeforeSave.a2?.neden === 'sürgün' &&
    r.ancBeforeSave.sib1Parents.length === 2 &&
    r.ancBeforeSave.sib2Parents.length === 2 &&
    r.ancBeforeSave.deadNotLiving,
  JSON.stringify(r.ancBeforeSave)
);
check(
  'ebeveynleri ölen/sürgün edilen kardeşler kaydet-yükle sonrası evlenemiyor (closeKin / isFamily / canRomance)',
  r.kinBlocked && r.ancAfterLoad.a1Ok && r.ancAfterLoad.a2Ok && r.ancAfterLoad.parentsKept && r.ancAfterLoad.livingParentsCount === 0 && r.ancAfterLoad.ancestorParentsCount === 2,
  JSON.stringify({ kinBlocked: r.kinBlocked, ancAfterLoad: r.ancAfterLoad })
);
check(
  'sakin kartında ata çipi ("rahmetli" ve "uzakta") görünüyor, tıklanınca kısa soy bilgisi açılıyor',
  r.sibPanel.chips.some((t) => t.includes(r.p1Name) && t.includes('rahmetli')) &&
    r.sibPanel.chips.some((t) => t.includes(r.p2Name) && t.includes('uzakta')) &&
    r.sibPanel.noteBefore === true &&
    r.sibPanel.noteAfter.includes('Kuşak'),
  JSON.stringify(r.sibPanel)
);
check(
  'torun kartında ölen dede ve nine ata çipiyle görünüyor',
  r.ancAfterLoad.gkAncestorGpCount === 2 &&
    r.gkPanel.gpChips.some((t) => t.includes(r.p1Name)) &&
    r.gkPanel.gpChips.some((t) => t.includes(r.p2Name)),
  JSON.stringify(r.gkPanel)
);
check(
  'ölü kimlik hiçbir sistemde, karakter panelinde ya da yapı panelinde hata atmıyor',
  r.stepErr === null && r.bldErr === null,
  JSON.stringify({ stepErr: r.stepErr, bldErr: r.bldErr })
);
check(
  'Bölüm 3: ocak adına tıklayınca kurucu, kuruluş günü ve yaşayanlar görünüyor',
  r.hearthNote.includes(r.famName) && r.hearthNote.includes('Kurucu:') && r.hearthNote.includes('Yaşayanlar'),
  r.hearthNote
);
check(
  'Bölüm 3: Yaşam Öyküsü kuşak, ocak ve yadigâr cümlelerini içeriyor',
  r.story.includes('2. Kuşak') && r.story.includes(r.famName) && r.story.includes('Usta Çekici'),
  r.story
);
check(
  'Bölüm 3: Tarihçe Kütüğü 1./2./3. kuşak başlıklarına ayrılır; ilk 3. kuşak doğumu, yeni kuşak düğünleri ve süregiden olaylar yazılır',
  r.genHeads.length >= 3 && r.chronicle.hasGen3Birth && r.chronicle.hasGen2Wed && r.chronicle.hasGen3Wed && r.chronicle.logCount >= 3 && r.chronicle.hasGen3Text,
  JSON.stringify({ genHeads: r.genHeads, chronicle: r.chronicle })
);
check(
  'Bölüm 4: Yeni Yuva ve yadigâr Kasaba (kademe 3) ile açılır; boş ev yoksa Yeni Konut Talebi açılır',
  r.part4.lockedBeforeKasaba && r.part4.unlockedAtKasaba && r.part4.createdSlotOk && r.part4.openedNewHomePet,
  JSON.stringify(r.part4)
);
check(
  'Bölüm 4: soy ve yadigâr olayları hikâye kartı üretir ve günlük öncelik-3 sınırına uyar',
  r.part4.cardsAllValid && r.part4.dirCapOk,
  JSON.stringify(r.part4)
);

await g.browser.close();
const ok = report(pageErrors);
process.exit(ok ? 0 : 1);
