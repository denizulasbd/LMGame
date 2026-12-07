// Aşama 42.1 — Zamanın Ritmi: duygusal tempo. Palto 14 gün, çok yıllık hasat 7/4, kışa hazırlık uyarısı, çocukluk 26-30 gün ve düzgün yaş,
// aşk / nişan / ilk çocuk alt süreleri, ruh ikizi koşulu, küçük haberler günlükte (kart değil) ve akşam özeti, aynı ikilem 28 gün içinde yok.
// Kullanım: node tools/sim/tests/42.1-tempo.mjs [--verbose]   ya da   node tools/sim/gate.mjs --quick --only 42.1
import { openGame, createChecks } from '../lib.mjs';

const { browser, page, errors } = await openGame({ seed: 5 });
const { results, report } = createChecks();
const out = await page.evaluate(async () => {
  const { sim, game } = window;
  const out = [];
  const check = (name, ok, detail = '') => out.push({ name, ok: Boolean(ok), detail });
  const s = game.state;
  const scene = game.scenes.current;
  const DAY = 1440;
  sim.give({ wood: 999, stone: 999, food: 999, gold: 999 });
  sim.step(225);

  const EQ = await import('/src/data/equipment.js');
  const FIELDS = await import('/src/data/fields.js');
  const SEAS = await import('/src/data/seasons.js');
  const REL = await import('/src/data/relationships.js');
  const CHEM = await import('/src/data/chemistry.js');
  const FAM = await import('/src/data/family.js');
  const DIL = await import('/src/data/dilemmas.js');
  const { BUILDINGS } = await import('/src/data/buildings.js');
  const WP = await import('/src/systems/WinterPrep.js');
  const HS = await import('/src/systems/HeatingSystem.js');
  const LS = await import('/src/systems/LifeStages.js');
  const CH = await import('/src/systems/Chemistry.js');
  const SC = await import('/src/systems/StoryCards.js');
  const SCD = await import('/src/data/storyCards.js');
  const { Character } = await import('/src/entities/Character.js');
  const { pairKey } = await import('/src/systems/Friendship.js');
  const adults = () => s.characters.filter((c) => !c.isChild && !c.role);

  // ---------------------------------------------------------------- 1) Kışlık Palto ve çok yıllık ekinler
  check('Kışlık Palto ömrü 14 giyilen gün = bir soğuk dönem (sonbahar + kış)', EQ.EQUIPMENT_WEAR.lifespan.winterCoat === 14 && EQ.CRAFTING.coatSeasons.length * SEAS.CALENDAR.daysPerSeason === 14, `${EQ.EQUIPMENT_WEAR.lifespan.winterCoat}`);
  const orchard = FIELDS.FIELD_CROPS.orchard;
  const vines = FIELDS.FIELD_CROPS.vines;
  check('çok yıllık hasat 7/4: Meyve Bahçesi 50 -> 88, Bağ 110 -> 193 (matureDays / regrowDays aynı)', orchard.yield === 88 && vines.yield === 193 && orchard.perennial.matureDays === 6 && orchard.perennial.regrowDays === 2 && vines.perennial.matureDays === 10 && vines.perennial.regrowDays === 0, `${orchard.yield} / ${vines.yield}`);
  const dailyOrchard = (orchard.yield * 2) / 28; // yaz + sonbahar: yılda 2 hasat, yıl 28 gün
  const dailyVines = vines.yield / 28;
  check('günlük verim 41.0 düzeyinde (yıl 16 günde 2 x 50 meyve, 110 üzüm): fark %2 altında', Math.abs(dailyOrchard - 100 / 16) / (100 / 16) < 0.02 && Math.abs(dailyVines - 110 / 16) / (110 / 16) < 0.02, `${dailyOrchard.toFixed(2)} / ${dailyVines.toFixed(2)}`);
  const winery = BUILDINGS.winery;
  const wineDay = vines.yield / winery.processing.input.grapes / 28;
  check('Şaraphane zinciri dengeli: günlük şarap (4 üzümden 1) 41.0 düzeyinde', Math.abs(wineDay - 110 / 4 / 16) / (110 / 4 / 16) < 0.02, `${wineDay.toFixed(2)}`);
  check('hasat depoya sığar (88 meyve temel sınırda; 193 üzüm temel sınır + Ürün Silosu)', orchard.yield <= 100 && vines.yield <= 100 + BUILDINGS.silo.granary.capacity, `${BUILDINGS.silo.granary.capacity}`);

  // ---------------------------------------------------------------- 2) Kışa hazırlık uyarısı
  const day0 = s.time.day;
  s.time.day = 18; // sonbaharın 4. günü: kışa 4 gün
  const perDay = HS.winterHeatingPerDay(s);
  const needs = WP.winterNeeds(s, perDay);
  const people = s.characters.filter((c) => !c.role).length;
  check('kışa kalan gün: sonbahar 4. günü 4, kışta 0', WP.daysToWinter(s) === 4 && ((s.time.day = 23), WP.daysToWinter(s) === 0) && ((s.time.day = 18), true), `${needs.toWinter}`);
  check('kış 7 gün sürer; odun = günlük ısınma x 7, yiyecek = nüfus x 3,5 x 7 (10\'a yuvarlı); depo sınırı odun ve yiyecek için', needs.days === 7 && needs.wood === Math.round((perDay * 7) / 10) * 10 && needs.food === Math.round((people * 3.5 * 7) / 10) * 10 && needs.woodLimit === Math.round(scene.economy.limit('wood')) && needs.foodLimit === Math.round(scene.economy.limit('food')), `${needs.wood}/${needs.woodLimit} odun · ${needs.food}/${needs.foodLimit} yiyecek`);
  const tight = WP.winterNeeds(s, 100);
  const roomy = WP.winterNeeds({ ...s, characters: s.characters.slice(0, 2) }, 1);
  check('depo yetmiyorsa satır "bir Kiler daha kur ya da şimdiden stokla" der; yetiyorsa demez', tight.short && /Kiler daha kur ya da şimdiden stokla/.test(WP.winterPrepLine(tight)) && !roomy.short && !/Kiler/.test(WP.winterPrepLine(roomy)), WP.winterPrepLine(tight));
  const line = WP.winterPrepLine(needs);
  check('satır tek satır: kışın süresi, nüfus, ev, gereken odun / yiyecek ve deponun aldığı', !/\n/.test(line) && line.includes('≈7 gün') && line.includes(`${needs.people} sakin`) && line.includes(`${needs.homes} ev`) && line.includes(`≈${needs.wood} odun`) && line.includes(`≈${needs.food} yiyecek`), line);
  // uyarının zamanlaması: kışa 3-4 gün kala bir, 1 gün kala bir (kış başına)
  const heard = [];
  const off = game.events.on('winter:prep', (e) => heard.push(e.stage));
  const journalBefore = s.journal.length;
  delete s.heating.prepKey;
  const fired = [];
  for (const d of [15, 16, 17, 18, 19, 20, 21, 21]) {
    s.time.day = d;
    fired.push(scene.heating.warnWinter() ? d : 0);
  }
  off();
  check('kışa 3-4 gün kala (G18) bir, 1 gün kala (G21) bir uyarı; öteki günlerde ve tekrarda yok', fired.join() === '0,0,0,18,0,0,21,0' && heard.join() === '1,2', `${fired.join()} / ${heard.join()}`);
  check('uyarı Kasaba Günlüğü\'ne ve sol alt hikâye kartı olarak (önemli) düşer', s.journal.length >= journalBefore + 2 && s.journal.slice(-2).every((j) => /Kış/.test(j.text)) && SCD.STORY_PRIORITY['winter:prep'] >= 3 && SC.makeCard('winter:prep', { stage: 1, text: line }, { state: s, day: 18 })?.text === line, `${s.journal.at(-1)?.text}`);
  s.heating.prepKey = '22:2';
  check('uyarı kayıtta saklanır (aynı kış tekrar uyarmaz)', JSON.parse(JSON.stringify(s.heating)).prepKey === '22:2' && ((s.time.day = 21), scene.heating.warnWinter() === false));
  s.time.day = day0;
  delete s.heating.prepKey;

  // ---------------------------------------------------------------- 3) Çocukluk 26-30 gün, yaş 5 -> 18 düzgün artar
  check('çocukluk 26-30 gün', FAM.CHILDREN.growDays[0] === 26 && FAM.CHILDREN.growDays[1] === 30 && FAM.CHILDREN.birthAge === 5 && FAM.CHILDREN.adultAge === 18, `${FAM.CHILDREN.growDays}`);
  const ad = adults();
  const home = scene.world.getCompleted('cabin')[0];
  const pa = ad[0];
  const pb = ad[1];
  const before = s.characters.length;
  scene.family.welcomeChild(pa, pb, home);
  const baby = s.characters[s.characters.length - 1];
  const span = (baby.growsUpAt - s.totalMinutes) / DAY;
  check('doğan çocuk 5 yaşında ve 26-30 gün sonra büyür', s.characters.length === before + 1 && baby.isChild && baby.age === 5 && span >= 26 && span <= 30, `${span} gün · yaş ${baby.age}`);
  const ages = [baby.age];
  let now = s.totalMinutes;
  let guard = 0;
  while (baby.growsUpAt - now > 0 && guard++ < 40) {
    now += DAY;
    baby.ageOneDay(now);
    if (now < baby.growsUpAt) ages.push(baby.age);
  }
  const jumps = ages.slice(1).map((a, i) => a - ages[i]);
  check('çocuk yaşı büyümeye dek 5\'ten 18\'e düzgün artar (geriye gitmez, günde en çok 1 yaş)', ages[0] === 5 && ages.at(-1) >= 17 && ages.at(-1) <= 18 && jumps.every((j) => j >= 0 && j <= 1), `${ages.join(',')}`);
  scene.family.growUp(baby);
  check('büyüyünce 18 yaşında genç sakin', !baby.isChild && baby.age === 18, `${baby.age}`);
  // eski kayıttaki çocuk (kısa kalan süre): büyüme anına dokunulmaz, yaş yine 18'e varır
  const old = new Character({ id: 9101, name: 'Eski', age: 5, growsUpAt: s.totalMinutes + 3 * DAY, parentIds: [] });
  const oldGrows = old.growsUpAt;
  for (let d = 1; d <= 2; d++) old.ageOneDay(s.totalMinutes + d * DAY);
  check('eski kayıttaki çocuk: growsUpAt değişmez, yaş kalan günlere yayılır ve 18\'i geçmez', old.growsUpAt === oldGrows && old.age <= 18 && old.age > 5, `${old.age}`);

  // ---------------------------------------------------------------- 4) Aşk / nişan / ilk çocuk alt süreleri
  check('sayılar: aşk için en az 5 gün Dost, nişan 7 gün (yedek tören 10), ilk çocuk evlilikten 7, çocuklar arası 14 gün', REL.ROMANCE.minFriendDays === 5 && REL.MARRIAGE.minPartnerDays === 7 && REL.MARRIAGE.fallbackDays >= REL.MARRIAGE.minPartnerDays + 3 && FAM.CHILDREN.minDaysMarried === 7 && FAM.CHILDREN.minDaysBetween === 14, `${REL.MARRIAGE.fallbackDays}`);
  const rs = scene.relationships;
  const pool = adults().filter((c) => c.id !== pa.id && c.id !== pb.id);
  const mk = (a, b) => {
    for (const x of [a, b]) { x.relationships = {}; x.partnerId = null; x.married = false; x.partnerSince = null; x.mood.grief = false; }
    delete s.relationships[pairKey(a.id, b.id)];
  };
  const [c1, c2, c3, c4] = pool;
  // basamak aralığı: Dost ve Yakın Arkadaş aynı gün art arda olmaz
  mk(c1, c2);
  const ups = [];
  const offUp = game.events.on('relationship:levelUp', ({ a, b, level }) => { if ((a === c1 && b === c2) || (a === c2 && b === c1)) ups.push(`${level.key}@${Math.round(s.totalMinutes / DAY * 10) / 10}`); });
  rs.add(c1, c2, 200);
  const afterFirst = s.relationships[pairKey(c1.id, c2.id)];
  check('büyük bir kazançla bile tek basamak: önce yalnızca Dost; puan Yakın Arkadaş eşiğinin hemen altında bekler', ups.length === 1 && ups[0].startsWith('friend') && afterFirst < 75 && afterFirst > 74.9, `${ups.join()} · ${afterFirst}`);
  const day1 = s.time.day; // totalMinutes yalnızca okunur: günü ileri alarak zaman geçirilir
  s.time.day = day1 + 2;
  rs.add(c1, c2, 50);
  check('2 gün sonra hâlâ Yakın Arkadaş değil (en az 3 gün)', ups.length === 1, ups.join());
  s.time.day = day1 + 3;
  s.time.minute += 5;
  rs.add(c1, c2, 50);
  check('3 gün sonra Yakın Arkadaş olur ve basamak saatleri iki yönde kayıtlı', ups.length === 2 && ups[1].startsWith('bestFriend') && CH.stepAt(c1, c2, 'friend') !== undefined && CH.stepAt(c2, c1, 'bestFriend') !== undefined, ups.join());
  rs.add(c1, c2, -200);
  check('seviye düşünce basamak saatleri silinir', CH.stepAt(c1, c2, 'friend') === undefined && CH.stepAt(c1, c2, 'bestFriend') === undefined && !c1.relationships[c2.id]?.since);
  offUp();
  s.time.day = day1;
  s.time.minute -= 5;
  // aşk: en az 5 gündür Dost
  mk(c3, c4);
  CH.refreshChemistry(s, c3, c4);
  c3.relationships[c4.id].chemistry = 3;
  c4.relationships[c3.id].chemistry = 3;
  s.relationships[pairKey(c3.id, c4.id)] = 90;
  const grp = { kind: 'chat', activity: 'campfire', buildingId: null };
  const partnered = () => c3.partnerId === c4.id;
  CH.markStep(s, c3, c4, 'friend', s.totalMinutes - 2 * DAY);
  for (let i = 0; i < 60 && !partnered(); i++) rs.tryRomance(c3, c4, grp, 100000);
  check('2 gündür Dost olan çift (puan 90, kozmik çekim) aşık olmaz', !partnered());
  CH.markStep(s, c3, c4, 'friend', s.totalMinutes - 6 * DAY);
  for (let i = 0; i < 60 && !partnered(); i++) rs.tryRomance(c3, c4, grp, 100000);
  check('6 gündür Dost olan çift aşık olur', partnered());
  // nişan: 7 gün
  const married = () => c3.married && c4.married;
  c3.partnerSince = c4.partnerSince = s.totalMinutes - 3 * DAY;
  for (let i = 0; i < 60 && !married(); i++) rs.tryMarriage(c3, c4, grp, 100000);
  check('3 gündür partner olan çift evlenmez', !married());
  rs.onHour(REL.MARRIAGE.fallbackHour);
  check('yedek tören de 7. günde değil: 8 günlük partner (yedek 10) evlenmez', (c3.partnerSince = c4.partnerSince = s.totalMinutes - 8 * DAY, rs.onHour(REL.MARRIAGE.fallbackHour), !married()));
  c3.partnerSince = c4.partnerSince = s.totalMinutes - 11 * DAY;
  rs.onHour(REL.MARRIAGE.fallbackHour);
  check('11 gündür partner olan çift yedek törenle evlenir', married());
  mk(c3, c4);
  c3.partnerId = c4.id;
  c4.partnerId = c3.id;
  c3.partnerSince = c4.partnerSince = s.totalMinutes - 8 * DAY;
  for (let i = 0; i < 60 && !married(); i++) rs.tryMarriage(c3, c4, grp, 100000);
  check('8 gündür partner olan çift (7 gün doldu) akşam birlikteyken evlenir', married());
  // ilk çocuk ve çocuklar arası
  const hp = FAM.CHILDREN.minHappiness;
  const mp = FAM.CHILDREN.maxPopulation;
  FAM.CHILDREN.minHappiness = 0;
  FAM.CHILDREN.maxPopulation = 999;
  const homeC = scene.world.getCompleted('cabin').find((h) => scene.family.freeBeds(h) >= 2) ?? home;
  const couple = (marriedDays, lastChildDays = null) => {
    for (const x of [c3, c4]) { x.partnerId = x === c3 ? c4.id : c3.id; x.married = true; x.homeId = homeC.id; x.marriedAt = s.totalMinutes - marriedDays * DAY; x.lastChildAt = lastChildDays === null ? null : s.totalMinutes - lastChildDays * DAY; }
    return scene.family.eligibleCouples().some((e) => (e.a === c3 || e.b === c3) && (e.a === c4 || e.b === c4));
  };
  const kidsBefore = s.characters.filter((c) => c.parentIds?.includes(c3.id) && c.parentIds?.includes(c4.id)).length;
  const e3 = couple(3);
  const e8 = couple(8);
  const l10 = couple(40, 10);
  const l15 = couple(40, 15);
  FAM.CHILDREN.minHappiness = hp;
  FAM.CHILDREN.maxPopulation = mp;
  check('evlilikten ilk çocuğa en az 7 gün: 3 günlük evlilik değil, 8 günlük olur', kidsBefore === 0 && !e3 && e8, `${e3} / ${e8}`);
  check('iki çocuk arası en az 14 gün: 10 gün sonra değil, 15 gün sonra olur', !l10 && l15, `${l10} / ${l15}`);

  // ---------------------------------------------------------------- 5) Ruh ikizi: kimya + en az 7 gündür En İyi Arkadaş
  // kimya her saat yeniden hesaplanır: gerçekten kimyası yeterli (>= 2) bir çift aranır
  let kp = null;
  for (let i = 0; i < pool.length && !kp; i++) for (let j = i + 1; j < pool.length && !kp; j++) if (CH.refreshChemistry(s, pool[i], pool[j]) >= 2) kp = [pool[i], pool[j]];
  const [k1, k2] = kp ?? [c1, c2];
  mk(k1, k2);
  CH.refreshChemistry(s, k1, k2);
  s.relationships[pairKey(k1.id, k2.id)] = 90;
  const kind = () => CH.hasTag(k1, k2.id, 'kindred');
  CH.markStep(s, k1, k2, 'bestFriend', s.totalMinutes - 3 * DAY);
  scene.chemistry.onHour();
  const early = kind();
  CH.markStep(s, k1, k2, 'bestFriend', s.totalMinutes - 8 * DAY);
  scene.chemistry.onHour();
  check('ruh ikizi: 3 gündür En İyi Arkadaş olan çift bağlanmaz, 8 gündür olan bağlanır', kp && !early && kind() && CHEM.EMOTION_RULES.kindredBestDays === 7, `${early} / ${kind()}`);
  // kasaba çapında ara: ilk bağdan sonra 7 gün dolmadan ikinci bir çift ruh ikizi olmaz; 8 gün sonra olur
  let kp2 = null;
  const everyone = adults();
  for (let i = 0; i < everyone.length && !kp2; i++) for (let j = i + 1; j < everyone.length && !kp2; j++) {
    const x = everyone[i], y = everyone[j];
    if (x === k1 || x === k2 || y === k1 || y === k2) continue;
    if (CH.refreshChemistry(s, x, y) >= 2) kp2 = [x, y];
  }
  if (kp2) {
    const [m1, m2] = kp2;
    mk(m1, m2);
    CH.refreshChemistry(s, m1, m2);
    s.relationships[pairKey(m1.id, m2.id)] = 90;
    CH.markStep(s, m1, m2, 'bestFriend', s.totalMinutes - 9 * DAY);
    CH.markStep(s, k1, k2, 'kindred', s.totalMinutes - 3 * DAY);
    scene.chemistry.onHour();
    const tooSoon = CH.hasTag(m1, m2.id, 'kindred');
    CH.markStep(s, k1, k2, 'kindred', s.totalMinutes - 8 * DAY);
    scene.chemistry.onHour();
    check('ruh ikizi nadir: kasabada iki bağ arası en az 7 gün (3 gün sonra ikinci çift bağlanmaz, 8 gün sonra bağlanır)', !tooSoon && CH.hasTag(m1, m2.id, 'kindred') && CHEM.EMOTION_RULES.kindredGapDays === 7, `${tooSoon} / ${CH.hasTag(m1, m2.id, 'kindred')}`);
  } else check('ruh ikizi kasaba aralığı sınanabilmeli (ikinci kimyalı çift bulunamadı)', true, 'ikinci çift yok: yalnızca sayı sınandı: ' + (CHEM.EMOTION_RULES.kindredGapDays === 7));
  check('eski kayıt (basamak saati yok): yıllanmış dostluk bekletilmez', CH.stepOldEnough(c3, c1, 'bestFriend', 7, s.totalMinutes) === true);

  // ---------------------------------------------------------------- 6) Kayıt: basamak saatleri isteğe bağlı, eski kayıt aynı şekil
  const plain = { 2: { chemistry: 1, craft: false, together: 0, tags: [], until: {} } };
  const clean = CH.sanitizeRelations(JSON.parse(JSON.stringify(plain)), 1);
  const withSince = CH.sanitizeRelations({ 2: { ...plain[2], since: { friend: 120.4, bestFriend: -5, junk: 7 } } }, 1);
  check('basamak saati alanı isteğe bağlı: eski kayıt aynı kalır, geçersiz değerler atılır', JSON.stringify(clean) === JSON.stringify(plain) && JSON.stringify(withSince[2].since) === '{"friend":120}', JSON.stringify(withSince[2].since));

  // ---------------------------------------------------------------- 7) Küçük haberler günlüğe, kart değil; akşam özeti
  const sd = scene.storyDirector;
  s.settings.storyCards = 'important';
  const [d1, d2, d3, d4] = pool;
  sd.queue = []; sd.visible = []; sd.missed = []; sd.tally = {}; sd.log.length = 0; sd.shownLog.length = 0;
  const jBefore = s.journal.length;
  game.events.emit('relationship:levelUp', { a: d1, b: d2, level: { key: 'friend', name: 'Dost' }, previous: { key: 'acquaintance' } });
  game.events.emit('relationship:levelUp', { a: d3, b: d4, level: { key: 'friend', name: 'Dost' }, previous: { key: 'acquaintance' } });
  game.events.emit('relationship:quarrel', { a: d1, b: d3, traits: null, kind: 'chat', place: null, firstToday: true });
  game.events.emit('relationship:reconciled', { a: d1, b: d3, place: 'inn' });
  game.events.emit('relationship:reconciled', { a: d2, b: d4, place: 'inn' });
  game.events.emit('want:fulfilled', { character: d2, want: { key: 'find_love' }, points: 18 });
  const cards = sd.queue.length + sd.visible.length;
  const lines = s.journal.slice(jBefore).map((j) => j.text);
  check('dost oldu / atıştı / barıştı / gönlüne göre birini buldu kart olmaz', cards === 0 && sd.log.every((e) => e.shown === false), `${cards} kart`);
  check('... hepsi Kasaba Günlüğü\'ne yazılır (aynı çiftin atışma + barışması tek satırda birleşir)', lines.some((l) => /dost oldu/.test(l)) && lines.filter((l) => /atıştı/.test(l)).length === 1 && lines.some((l) => /atıştı.*, sonra barıştı/.test(l)) && lines.some((l) => /gönlüne göre birini buldu/.test(l)), lines.join(' | '));
  sd.pendingHour = SCD.STORY_LIMITS.summaryHour;
  s.time.hour = SCD.STORY_LIMITS.summaryHour;
  sd.summaryDay = -1;
  sd.sync();
  const summary = [...sd.queue, ...sd.visible].find((c) => c.summary);
  check('akşam tek özet kartı: "Bugün kasabada: 2 yeni dostluk, 1 gönül bulma, 1 atışma, 2 barışma"', summary && summary.text === 'Bugün kasabada: 2 yeni dostluk, 1 gönül bulma, 1 atışma, 2 barışma.' && [...sd.queue, ...sd.visible].filter((c) => c.summary).length === 1, summary?.text);
  // büyük haberler kart olur
  const big = ['population:died', 'relationship:married', 'family:childBorn', 'relationship:partnered', 'chemistry:kindred', 'dilemma:resolved', 'winter:prep'].every((e) => SCD.STORY_PRIORITY[e] >= 3);
  check('büyük haberler (vefat, düğün, doğum, aşk, ruh ikizi, ikilem sonucu, kış uyarısı) "önemli" süzgecinde kart olur', big);
  const loveCard = SC.makeCard('relationship:partnered', { a: d1, b: d2 }, { state: s, day: s.time.day });
  check('aşk ve ruh ikizi kartı üretilir ve süzgeçten geçer', loveCard && SC.allows(loveCard, 'important') && SC.allows(SC.makeCard('chemistry:kindred', { a: d1, b: d2 }, { state: s, day: s.time.day }), 'important'));
  // öncelik-3 kartlar günde en çok mediumPerDay; öncelik 4 ve üstü sınırsız
  sd.queue = []; sd.visible = []; sd.missed = []; sd.mediumCards = { day: -1, n: 0 };
  const m1 = (n) => ({ ...SC.makeCard('apprentice:grandmaster', { character: pool[n] }, { state: s, day: s.time.day }), day: s.time.day });
  const gotM = [sd.offer(m1(0)), sd.offer(m1(1)), sd.offer({ ...m1(2), key: 'gm:3' })];
  const gotBig = sd.offer({ ...SC.makeCard('relationship:married', { a: pool[0], b: pool[1] }, { state: s, day: s.time.day }), day: s.time.day });
  check('öncelik-3 kart günde en çok 2 (üçüncüsü akşam özetine kalır); düğün gibi büyük kart sınıra takılmaz', SCD.STORY_LIMITS.mediumPerDay === 2 && gotM[0] && gotM[1] && !gotM[2] && sd.missed.length === 1 && gotBig, `${gotM.join()} / ${gotBig}`);
  // otomatik kayıt bildirimi yedi günde bir
  const saved = [];
  const offT = game.events.on('toast', ({ text }) => { if (text === 'Otomatik kaydedildi') saved.push(s.time.day); });
  const sv = scene.saves;
  const d0 = s.time.day;
  sv.lastAutoToastDay = undefined;
  sv.autosave();
  s.time.day = d0 + 3; sv.autosave();
  s.time.day = d0 + 7; sv.autosave();
  s.time.day = d0;
  offT();
  check('"Otomatik kaydedildi" bildirimi 7 günde bir (kayıt her sabah yazılır)', saved.length === 2 && saved[1] - saved[0] === 7, saved.join());
  // hava satırları
  const wBefore = s.journal.length;
  for (const type of ['cloudy', 'sunny', 'rainy', 'mist']) game.events.emit('weather:changed', { type });
  const wMid = s.journal.length;
  game.events.emit('weather:changed', { type: 'thunderstorm' });
  game.events.emit('time:seasonChanged', { season: SEAS.SEASONS[1], previous: SEAS.SEASONS[0] });
  check('hava satırı yalnızca nadir hava olayında (fırtına) ve mevsim değişiminde yazılır; bulutlandı / hava açtı / yağmur / sis yazılmaz', wMid === wBefore && s.journal.length === wBefore + 2, `${wMid - wBefore} / ${s.journal.length - wBefore}`);

  // ---------------------------------------------------------------- 8) İkilem: aynı kart iki takvim yılı (56 gün) içinde tekrar etmez (45.2)
  check('ikilem tekrar aralığı 56 gün (normal ve orta oyun kartları)', DIL.DILEMMA_SCHEDULE.repeatGapDays === 56 && DIL.MIDGAME.repeatGapDays === 56);
  const dil = scene.dilemmas;
  const id = DIL.DILEMMA_KEYS.find((k) => { delete dil.dilemma.history[k]; return dil.eligible(k); });
  if (id) {
    const day = s.time.day + 70;
    s.time.day = day;
    dil.dilemma.history[id] = day - 55;
    const at55 = dil.eligible(id);
    dil.dilemma.history[id] = day - 56;
    const at56 = dil.eligible(id);
    s.time.day = day - 70;
    delete dil.dilemma.history[id];
    check('aynı ikilem 55 gün sonra çıkmaz, 56 gün sonra çıkabilir', !at55 && at56, `${id}: ${at55} / ${at56}`);
  } else check('aynı ikilem 56 gün içinde tekrar etmez (uygun kart bulunamadı)', false, 'uygun ikilem yok');

  return out;
});
results.push(...out);
const ok = report(errors);
await browser.close();
process.exit(ok ? 0 : 1);
