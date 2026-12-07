// Aşama 45.1 (Bölüm 5) testi: bozuk arzu kurallarının onarımı ve have_child yuva kilidi kontrolü.
// Kullanım: node tools/sim/tests/45.1-wants.mjs [--verbose]   ya da   node tools/sim/gate.mjs --quick --only 45.1-wants
import { openGame, createChecks, STEPS_PER_HOUR } from '../lib.mjs';

const { results, report } = createChecks();
const pageErrors = [];
const check = (name, ok, detail = '') => results.push({ name, ok: Boolean(ok), detail });

const g = await openGame({ seed: 48 });
const r = await g.page.evaluate(async (S) => {
  const { game, sim } = window;
  const sc = game.scenes.current;
  const s = game.state;
  const { eligibleWants, holds } = await import('/src/systems/Wants.js');
  const { addTag } = await import('/src/systems/Chemistry.js');
  const { pickParty } = await import('/src/systems/Exploration.js');
  const { WANT_RULES } = await import('/src/data/wants.js');

  sim.step(S * 4);
  const adults = s.characters.filter((c) => !c.role && !c.isChild);
  const [a, b, c3] = adults;

  // 1) reconcile: kırgın ('resentful') ama puan >= 0 iken bile barışabilir ve arzu gerçekleşir
  a.wants = [{ key: 'reconcile', since: s.totalMinutes, until: s.totalMinutes + 4 * 1440, whoId: b.id, whoName: b.name }];
  addTag(a, b.id, 'resentful', s.totalMinutes);
  sc.relationships.set(a, b, 5); // puan >= 0 (eskiden burada barışma asla tetiklenmiyordu!)
  const canRec = sc.conflicts.canReconcile(a, b);
  // Barışmayı garantilemek için birkaç dakika dene
  for (let i = 0; i < 60 && a.wants.some((w) => w.key === 'reconcile'); i++) {
    sc.conflicts.tryReconcile(a, b, 'inn', 5);
  }
  const reconcileOk = canRec && !a.wants.some((w) => w.key === 'reconcile') && (s.wants.fulfilled.reconcile ?? 0) >= 1;

  // 2) chat_kindred: saat başını beklemeden update() içinde yan yanayken gerçekleşir
  addTag(a, c3.id, 'kindred', s.totalMinutes);
  a.wants = [{ key: 'chat_kindred', since: s.totalMinutes, until: s.totalMinutes + 3 * 1440, whoId: c3.id, whoName: c3.name }];
  a.visible = true;
  c3.visible = true;
  a.away = false;
  c3.away = false;
  a.task = null;
  c3.task = null;
  a.x = c3.x + 10;
  a.y = c3.y;
  sc.wants.update({ gameMinutes: WANT_RULES.kindredScanMinutes + 1 });
  const chatKindredOk = !a.wants.some((w) => w.key === 'chat_kindred') && (s.wants.fulfilled.chat_kindred ?? 0) >= 1;

  // 3) go_expedition: pickParty gönüllüyü önceler ve expedition:departed arzuyu gerçekleştirir
  a.wants = [{ key: 'go_expedition', since: s.totalMinutes, until: s.totalMinutes + 7 * 1440 }];
  a.workplaceId = null;
  a.away = false;
  a.illness = null;
  a.newcomer = false;
  const party = pickParty(s.characters, 3);
  const pickedVolunteer = party.some((x) => x.id === a.id);
  game.events.emit('expedition:departed', { members: [a] });
  const goExpOk = pickedVolunteer && !a.wants.some((w) => w.key === 'go_expedition') && (s.wants.fulfilled.go_expedition ?? 0) >= 1;

  // 4) be_heard + quiet_day + feast_meal
  a.wants = [
    { key: 'be_heard', since: s.totalMinutes, until: null },
    { key: 'quiet_day', since: s.totalMinutes, until: s.totalMinutes + 2 * 1440 },
    { key: 'feast_meal', since: s.totalMinutes, until: s.totalMinutes + 2 * 1440 },
  ];
  game.events.emit('petition:resolved', { character: a, outcome: 'fulfilled' });
  game.events.emit('task:finished', { character: a, activity: 'bench' });
  game.events.emit('task:finished', { character: a, activity: 'innMeal' });
  const miscOk =
    !a.wants.length &&
    (s.wants.fulfilled.be_heard ?? 0) >= 1 &&
    (s.wants.fulfilled.quiet_day ?? 0) >= 1 &&
    (s.wants.fulfilled.feast_meal ?? 0) >= 1;

  // 5) level_up_skill: beceriler %0 iken doğmaz, %50+ iken doğar ve skill:levelUp ile gerçekleşir
  a.wants = [];
  a.wantLog = [];
  for (const k of Object.keys(a.skills)) a.skills[k] = 0;
  const eligZero = eligibleWants(s, sc.world, a).some((w) => w.key === 'level_up_skill');
  a.skills.woodcutting = 300; // Lv.1 -> Lv.2 (480) yolunun %62,5'i
  const eligNear = eligibleWants(s, sc.world, a).some((w) => w.key === 'level_up_skill');
  a.wants = [{ key: 'level_up_skill', since: s.totalMinutes, until: s.totalMinutes + 5 * 1440 }];
  game.events.emit('skill:levelUp', { character: a });
  const levelUpOk = !eligZero && eligNear && !a.wants.length && (s.wants.fulfilled.level_up_skill ?? 0) >= 1;

  // 6) craft_masterwork: ilgili iş yeri yoksa doğmaz; iş yeri + Lv.3 varken doğar ve masterwork:created ile gerçekleşir
  a.wants = [];
  a.wantLog = [];
  for (const k of Object.keys(a.skills)) a.skills[k] = 0;
  a.skills.baking = 3000; // Lv.3 fırıncı
  // Fırın yokken doğmamalı
  const hadBakery = s.buildings.some((x) => x.type === 'bakery');
  const eligNoBakery = hadBakery ? false : eligibleWants(s, sc.world, a).some((w) => w.key === 'craft_masterwork');
  // Odunculuk Lv.3 + mevcut oduncu kulübesi (veya yapay functional bakery)
  s.buildings.push({ id: 9999, type: 'bakery', functional: true, damaged: false, underConstruction: false, capacity: 0 });
  const eligWithBakery = eligibleWants(s, sc.world, a).some((w) => w.key === 'craft_masterwork');
  a.wants = [{ key: 'craft_masterwork', since: s.totalMinutes, until: s.totalMinutes + 7 * 1440 }];
  game.events.emit('masterwork:created', { character: a });
  s.buildings.pop();
  const masterworkOk = !eligNoBakery && eligWithBakery && !a.wants.length && (s.wants.fulfilled.craft_masterwork ?? 0) >= 1;

  // 7) have_child: yatak/nüfus doluyken doğmaz; aktifken dolarsa süresi dolunca sessizce düşer (ceza yok, yuva açılır)
  a.married = true;
  a.partnerId = b.id;
  b.married = true;
  b.partnerId = a.id;
  a.isElder = false;
  b.isElder = false;
  a.children = [];
  a.wants = [];
  a.wantLog = [];
  // Tüm ev kapasitelerini nüfusun altına indir (yatak dolu senaryosu)
  const savedCaps = s.buildings.map((x) => [x, x.capacity]);
  for (const x of s.buildings) if (x.capacity > 0) x.capacity = 0;
  const eligFull = eligibleWants(s, sc.world, a).some((w) => w.key === 'have_child');
  // Aktif have_child uzun süre dolu ortamda kalınca sessizce düşer (satisfaction düşmez!)
  const oldSince = s.totalMinutes - (WANT_RULES.haveChildTimeoutDays + 1) * 1440;
  const satBefore = a.satisfaction;
  a.wants = [{ key: 'have_child', since: oldSince, until: null }];
  const holdsAfterTimeout = holds(s, a, 'want', a.wants[0]);
  sc.wants.sweep(a, s.totalMinutes);
  const slotFreed = !a.wants.some((w) => w.key === 'have_child') && a.satisfaction === satBefore;
  // Kapasiteyi geri koy -> artık doğabiliyor
  for (const [x, cap] of savedCaps) x.capacity = cap;
  const haveChildOk = !eligFull && !holdsAfterTimeout && slotFreed;

  // Bölüm 6: Atışma soğuması (24 sa), barışma sonrası 3 gün barış, günlük rutin sadeleştirme
  const { CONFLICT, RECONCILE } = await import('/src/data/family.js');
  const { pairKey } = await import('/src/systems/Friendship.js');
  const cooldownCfgOk = CONFLICT.cooldownMinutes === 1440 && RECONCILE.peaceMinutes === 3 * 1440;
  // Barışma sonrası 3 gün soğuma yazılıyor mu?
  sc.relationships.set(a, b, -20);
  const tBefore = s.totalMinutes;
  for (let i = 0; i < 60 && (sc.conflicts.cooldowns.get(pairKey(a.id, b.id)) ?? 0) < tBefore + RECONCILE.peaceMinutes; i++) {
    sc.conflicts.tryReconcile(a, b, 'inn', 5);
  }
  const peaceApplied = (sc.conflicts.cooldowns.get(pairKey(a.id, b.id)) ?? 0) >= tBefore + 3 * 1440;

  // Günlük rutin birleştirme: aynı gün 5 kez equipment:equipped -> 1 satır, önemli olaylar (düğün) hep ayrı satır
  const jBefore = s.journal.length;
  for (let i = 0; i < 5; i++) game.events.emit('equipment:equipped', { character: a, item: 'sturdyTool' });
  const afterEquip = s.journal.length - jBefore;
  const equipEntry = [...s.journal].reverse().find((e) => /kuşandı/.test(e.text));
  const jBeforeWed = s.journal.length;
  game.events.emit('relationship:married', { a, b, venue: null, festival: false });
  game.events.emit('relationship:married', { a: c3, b, venue: null, festival: false });
  const afterWed = s.journal.length - jBeforeWed;
  const journalQuietOk = afterEquip <= 1 && Boolean(equipEntry?.text.includes('benzer olay')) && afterWed >= 2;

  return { reconcileOk, chatKindredOk, goExpOk, miscOk, levelUpOk, masterworkOk, haveChildOk, cooldownCfgOk, peaceApplied, journalQuietOk };
}, STEPS_PER_HOUR);

pageErrors.push(...g.errors.filter((e) => !e.startsWith('[')));

check('reconcile: kırgın çift (puan >= 0 olsa da) barışabiliyor ve arzu gerçekleşiyor', r.reconcileOk);
check('chat_kindred: saat başını beklemeden yan yanayken gerçekleşiyor', r.chatKindredOk);
check('go_expedition: gönüllü kafilede önceleniyor ve yola çıkınca gerçekleşiyor', r.goExpOk);
check('be_heard, quiet_day ve feast_meal koşulları gerçekleşiyor', r.miscOk);
check('level_up_skill: yalnızca ilerlemeye yakın beceride doğuyor ve gerçekleşiyor', r.levelUpOk);
check('craft_masterwork: yalnızca iş yeri varken doğuyor ve gerçekleşiyor', r.masterworkOk);
check('have_child: yatak/nüfus doluyken doğmuyor; aktifken dolarsa süresi dolunca sessizce düşüp yuvayı açıyor', r.haveChildOk);
check('Bölüm 6: atışma soğuması 24 saat, barışma sonrası 3 gün atışmama uygulanıyor', r.cooldownCfgOk && r.peaceApplied);
check('Bölüm 6: günlükte rutin tekrarlar tek satırda birleşiyor, önemli olaylar (düğün) her zaman yazılıyor', r.journalQuietOk);

await g.browser.close();
const ok = report(pageErrors);
process.exit(ok ? 0 : 1);
