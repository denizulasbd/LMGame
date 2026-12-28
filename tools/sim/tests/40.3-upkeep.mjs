// Aşama 40.3 testi: Kasaba/Şehir Bakımı ve Yükselen Beklenti (Mezra/Köy muafiyeti, Kasaba bakım sırası,
// ödenmeme yarı etki ve toparlanma, 6 yapının etki kontrolü, Gelişmiş Şehir kalıcı bonus çarpanı, para ipucu, kayıt).
// Kullanım: node tools/sim/tests/40.3-upkeep.mjs [--verbose]   ya da   node tools/sim/gate.mjs --quick --only 40.3
import { openGame, createChecks } from '../lib.mjs';

const { browser, page, errors } = await openGame({ seed: 5 });
const { results, report } = createChecks();

const out = await page.evaluate(async () => {
  const { sim, game } = window;
  const { CONFIG } = await import('/src/config.js');
  const { UPKEEP } = await import('/src/data/upkeep.js');
  const { GUARD } = await import('/src/data/crisis.js');
  const { TOWN_BUFFS } = await import('/src/data/town.js');
  const { BANDSTAND } = await import('/src/data/townDecor.js');
  const { dailyUpkeep, upkeepFactor } = await import('/src/systems/Upkeep.js');
  const { boatCapacity } = await import('/src/systems/HarborSystem.js');
  const { civicWorkMultiplier, townHappinessBonus } = await import('/src/systems/TownStatus.js');
  const { lectureMultiplier } = await import('/src/systems/University.js');
  const { lateBonusMultiplier } = await import('/src/systems/LateGame.js');
  const { welfareReasons } = await import('/src/systems/Civic.js');
  const { goldTooltip } = await import('/src/systems/Money.js');

  const out = [];
  const check = (name, ok, detail = '') => out.push({ name, ok: Boolean(ok), detail });
  const sc = () => game.scenes.current;
  const s = game.state;

  // Test yapıları: tier 4 iken kur, sonra kademeleri sırayla sına
  s.town.tier = 4;
  sim.give({ wood: 2000, stone: 2000, iron: 500, wool: 500, gold: 2000, food: 500 });
  const townHall = sim.place('townHall', { instant: true });
  const guardTower = sim.place('guardTower', { instant: true });
  const courthouse = sim.place('courthouse', { instant: true });
  const university = sim.place('university', { instant: true });
  const bandstand = sim.place('bandstand', { instant: true });

  // 1) Mezra (1) ve Köy (2)'de bakım 0; yapı olsa bile hiçbir şey ödenmez
  s.town.tier = 2;
  const goldBeforeTier2 = s.resources.gold;
  const woodBeforeTier2 = s.resources.wood;
  s.time.day = 2;
  s.time.hour = UPKEEP.hour;
  game.events.emit('time:hour', UPKEEP.hour);
  check(
    '1) Mezra ve Köy kademesinde bakım 0 ve hiçbir şey düşmez',
    dailyUpkeep(s).count === 0 &&
      s.resources.gold === goldBeforeTier2 &&
      s.resources.wood === woodBeforeTier2 &&
      upkeepFactor(s, 'townHall') === 1,
    `sayı=${dailyUpkeep(s).count}, altın=${s.resources.gold}/${goldBeforeTier2}`
  );

  // 2) Kasaba'da (tier 3) functional yapılar için bakım düşer; ödeme sırası sabit; yetmeyen atlanır, sıradaki ödenir
  s.town.tier = 3;
  // (43.1 bedelleri) townHall (6g+1w+1d), courthouse (4g+1s+1 kumaş), guardTower (4g+1s+1d), university (8g+1w+1s+1 kumaş), bandstand (4g+1w+1 şerbet); d = demir
  // Tam 10 altın, 1 odun, 2 taş, 1 demir, 1 kumaş ver -> townHall (6g+1w+1d) ödenir (kalan 4g, 0w, 2s, 0d, 1k), courthouse (4g+1s+1k) ödenir (kalan 0g, 0w, 1s),
  // guardTower/university/bandstand ödenemez.
  s.resources.gold = 10;
  s.resources.wood = 1;
  s.resources.stone = 2;
  s.resources.iron = 1;
  s.resources.cloth = 1;
  s.resources.sherbet = 0;
  s.upkeep = null;
  const missedEvents = [];
  const restoredEvents = [];
  let lastPaid = null;
  const offP = game.events.on('upkeep:paid', (e) => (lastPaid = e));
  const offM = game.events.on('upkeep:missed', (e) => missedEvents.push(e));
  const offR = game.events.on('upkeep:restored', (e) => restoredEvents.push(e));
  s.time.day = 3;
  game.events.emit('time:hour', UPKEEP.hour);
  const afterPartial = {
    gold: s.resources.gold,
    wood: s.resources.wood,
    stone: s.resources.stone,
    unpaid: [...(s.upkeep?.unpaid ?? [])],
  };
  // Şimdi sadece 4 altın, 1 taş ve 1 demir verip ertesi gün: townHall (6g) ve courthouse (kumaş yok) ödenemez, AMA sıradaki guardTower (4g+1s+1d) ödenir!
  s.resources.gold = 4;
  s.resources.wood = 0;
  s.resources.stone = 1;
  s.resources.iron = 1;
  s.resources.cloth = 0;
  s.time.day = 4;
  game.events.emit('time:hour', UPKEEP.hour);
  const skipOrderOk =
    upkeepFactor(s, 'townHall') === 0.5 &&
    upkeepFactor(s, 'courthouse') === 0.5 &&
    upkeepFactor(s, 'guardTower') === 1 &&
    lastPaid?.total?.gold === 4 &&
    lastPaid?.total?.stone === 1;
  // Üst üste 2. gün ödenmeyen university için ikinci kez upkeep:missed gelmemeli
  const uniMissCount = missedEvents.filter((e) => e.type === 'university').length;
  check(
    '2) Kasaba bakımı sabit sırada tahsil edilir; yetmeyen atlanır, sıradaki ödenir; üst üste toast yok',
    afterPartial.gold === 0 &&
      afterPartial.wood === 1 && // (51) odun kış payının altındayken bakım odun istemez (eskiden 0)
      afterPartial.stone === 1 &&
      !afterPartial.unpaid.includes('townHall') &&
      !afterPartial.unpaid.includes('courthouse') &&
      afterPartial.unpaid.includes('guardTower') &&
      skipOrderOk &&
      uniMissCount === 1,
    `kısmi=${JSON.stringify(afterPartial)}, d4=${JSON.stringify({ paid: lastPaid?.total, u: s.upkeep?.unpaid })}, uniTekrar=${uniMissCount}`
  );

  // 3) Ödenmeyen yapı functional kalır, upkeepFactor 0.5; ertesi sabah stok varsa 1'e döner ve restored yayılır
  const functionalWhileUnpaid = townHall.functional && !townHall.damaged && upkeepFactor(s, 'townHall') === 0.5;
  sim.give({ gold: 500, wood: 500, stone: 500, iron: 500, cloth: 500, sherbet: 500 });
  s.time.day = 5;
  game.events.emit('time:hour', UPKEEP.hour);
  const restoredOk =
    upkeepFactor(s, 'townHall') === 1 &&
    upkeepFactor(s, 'university') === 1 &&
    (s.upkeep?.unpaid?.length ?? 0) === 0 &&
    restoredEvents.some((e) => e.type === 'townHall');
  check(
    '3) Ödenmeyen yapı yıkılmaz/functional kalır, ertesi gün stokla 1e döner',
    functionalWhileUnpaid && restoredOk,
    `ödenmezken=${functionalWhileUnpaid}, toparlandı=${restoredOk}`
  );

  // 4) 6 yapının her birinin seçilen etkisi ödenmediğinde gerçekten yarıya iner
  // (a) harbor: boatCapacity
  s.upkeep = { day: 5, unpaid: [] };
  const capFull = boatCapacity(s, false);
  s.upkeep = { day: 5, unpaid: ['harbor'] };
  const capHalf = boatCapacity(s, false);
  const harborOk = capHalf === Math.round(capFull * 0.5);

  // (b) townHall: civicWorkMultiplier bonusu (1.15 -> 1.075)
  s.upkeep = { day: 5, unpaid: [] };
  const hallFull = civicWorkMultiplier(s);
  s.upkeep = { day: 5, unpaid: ['townHall'] };
  const hallHalf = civicWorkMultiplier(s);
  const hallOk = Math.abs((hallHalf - 1) - (hallFull - 1) * 0.5) < 1e-6;

  // (c) university: lectureMultiplier
  s.upkeep = { day: 5, unpaid: [] };
  const uniFull = lectureMultiplier(s, university).total;
  s.upkeep = { day: 5, unpaid: ['university'] };
  const uniHalf = lectureMultiplier(s, university).total;
  const uniOk = Math.abs(uniHalf - uniFull * 0.5) < 1e-6;

  // (d) guardTower: guardHour saatlik trust artışı
  s.trust.value = 50;
  s.upkeep = { day: 5, unpaid: [] };
  sc().crisis.guardHour();
  const guardGainFull = s.trust.value - 50;
  s.trust.value = 50;
  s.upkeep = { day: 5, unpaid: ['guardTower'] };
  sc().crisis.guardHour();
  const guardGainHalf = s.trust.value - 50;
  const guardOk = guardGainFull > 0 && Math.abs(guardGainHalf - guardGainFull * 0.5) < 1e-6;

  // (e) courthouse: applyBand adil karar trust artışı
  const dummy = s.characters.find((c) => !c.isChild);
  s.trust.value = 50;
  s.upkeep = { day: 5, unpaid: [] };
  const courtFull = sc().court.applyBand({ id: 999, offenderId: dummy.id }, 'fair', dummy, null, 'warning').trust;
  s.trust.value = 50;
  s.upkeep = { day: 5, unpaid: ['courthouse'] };
  const courtHalf = sc().court.applyBand({ id: 999, offenderId: dummy.id }, 'fair', dummy, null, 'warning').trust;
  const courtOk = courtFull > 0 && Math.abs(courtHalf - courtFull * 0.5) < 1e-6;

  // (f) bandstand: concertMinutes keyif artışı
  dummy.x = (bandstand.tileX + 1) * 16;
  dummy.y = (bandstand.tileY + 1) * 16;
  dummy.task = null;
  dummy.away = null;
  s.rally = { until: s.totalMinutes + 60, rungAt: s.totalMinutes, venueId: bandstand.id, concert: true };
  dummy.needs.fun = 20;
  s.upkeep = { day: 5, unpaid: [] };
  sc().townDecor.concertMinutes(1);
  const bandFull = dummy.needs.fun - 20;
  dummy.needs.fun = 20;
  s.upkeep = { day: 5, unpaid: ['bandstand'] };
  sc().townDecor.concertMinutes(1);
  const bandHalf = dummy.needs.fun - 20;
  s.rally = null;
  const bandOk = bandFull > 0 && Math.abs(bandHalf - bandFull * 0.5) < 1e-6;
  offP();

  check(
    '4) 6 kamu yapısının her birinin seçilen etkisi ödenmediğinde yarıya iner',
    harborOk && hallOk && uniOk && guardOk && courtOk && bandOk,
    `liman=${harborOk}, bel=${hallOk}, üni=${uniOk}, kule=${guardOk}, saray=${courtOk}, köşk=${bandOk}`
  );

  // 5) Gelişmiş Şehir'de Yükselen Beklenti: Sofra < 3 ve/veya Han/Giysi eksik -> kalıcı bonus çarpanı; geçici buff etkilenmez
  s.upkeep = null;
  s.town.tier = 4;
  const inn = sim.place('inn', { instant: true });
  // Önce tüm akışlar tam: sofra 3 çeşit, kumaş >= 1, handa meals >= 1
  s.diet = { yesterday: { grain: 2, protein: 2, produce: 2 }, today: {} };
  s.resources.cloth = 5;
  inn.meals = 5;
  const multAllGood = lateBonusMultiplier(s);
  const permFull = townHappinessBonus(s);

  // Sadece Sofra < 3 -> 0.75
  s.diet = { yesterday: { grain: 2, protein: 2 }, today: {} };
  const multDietLow = lateBonusMultiplier(s);

  // İkisi de eksik (Sofra < 3 ve Han sıcak yemek = 0) -> 0.75 * 0.75 = 0.5625 (>= 0.5)
  inn.meals = 0;
  const multBothLow = lateBonusMultiplier(s);
  const reasonsLow = welfareReasons(s);

  // Geçici ziyafet bonusu (TOWN_BUFFS.feast.happiness) çarpandan etkilenmemeli
  const buffKey = Object.keys(TOWN_BUFFS).find((k) => TOWN_BUFFS[k].happiness > 0);
  const buffVal = TOWN_BUFFS[buffKey].happiness;
  const withoutBuff = townHappinessBonus(s);
  s.buffs[buffKey] = s.totalMinutes + 600;
  const withBuff = townHappinessBonus(s);
  delete s.buffs[buffKey];
  const tempUnaffected = Math.abs((withBuff - withoutBuff) - buffVal) < 1e-6;

  // Akış düzelince hemen 1'e döner
  s.diet = { yesterday: { grain: 2, protein: 2, produce: 2 }, today: {} };
  inn.meals = 5;
  const multRecovered = lateBonusMultiplier(s);

  check(
    '5) Gelişmiş Şehir kalıcı bonus çarpanı (1 / 0,75 / 0,5625), geçici ziyafet etkilenmez, düzelince 1',
    multAllGood === 1 &&
      Math.abs(multDietLow - 0.75) < 1e-6 &&
      Math.abs(multBothLow - 0.5625) < 1e-6 &&
      permFull > 0 &&
      Math.abs(withoutBuff - permFull * 0.5625) < 1e-6 &&
      tempUnaffected &&
      reasonsLow.bonusMult === multBothLow &&
      reasonsLow.expectationCauses.length === 2 &&
      multRecovered === 1,
    `tam=${multAllGood}, sofra=${multDietLow}, ikisi=${multBothLow}, geçiciKorundu=${tempUnaffected}, geri=${multRecovered}`
  );

  // 6) Para ipucunda (goldTooltip) bakım satırı yalnızca bakım alınan yapı varken görünür
  s.town.tier = 2;
  const tipTier2 = goldTooltip(s, sc().economy.ledger);
  s.town.tier = 3;
  const tipTier3 = goldTooltip(s, sc().economy.ledger);
  check(
    '6) Para ipucunda bakım satırı yalnızca Kasaba+ ve bakım alınan yapı varken görünür',
    !tipTier2.some((l) => l.startsWith('Günlük bakım:')) && tipTier3.some((l) => l.startsWith('Günlük bakım:')),
    `köy=${tipTier2.some((l) => l.startsWith('Günlük bakım:'))}, kasaba=${tipTier3.find((l) => l.startsWith('Günlük bakım:')) ?? '-'}`
  );

  // 7) Kayıt gidiş-dönüş, alansız eski kayıt, bozuk değer
  s.upkeep = { day: 5, unpaid: ['townHall', 'university'], missedStreak: { townHall: 2, university: 1 } };
  const snap = { ...sc().saves.snapshot(), version: CONFIG.SAVE_VERSION };
  const rtState = new s.constructor();
  rtState.restore(JSON.parse(JSON.stringify(snap)));

  const legacySnap = structuredClone(snap);
  delete legacySnap.upkeep;
  const legacyState = new s.constructor();
  legacyState.restore(legacySnap);

  const corruptSnap = structuredClone(snap);
  corruptSnap.upkeep = { day: -3, unpaid: ['bilinmeyenYapi', 42, 'harbor'], missedStreak: { bogus: 5, harbor: -1, townHall: 3 } };
  const corruptState = new s.constructor();
  corruptState.restore(corruptSnap);

  check(
    '7) Kayıt gidiş-dönüş: state.upkeep korunur, alansız eski kayıt açılır, bozuk değerler temizlenir',
    rtState.upkeep?.day === 5 &&
      rtState.upkeep?.unpaid?.join(',') === 'townHall,university' &&
      rtState.upkeep?.missedStreak?.townHall === 2 &&
      legacyState.upkeep === null &&
      upkeepFactor(legacyState, 'townHall') === 1 &&
      corruptState.upkeep?.day === null &&
      corruptState.upkeep?.unpaid?.join(',') === 'harbor' &&
      corruptState.upkeep?.missedStreak?.townHall === 3 &&
      corruptState.upkeep?.missedStreak?.bogus === undefined,
    `rt=${JSON.stringify(rtState.upkeep)}, eski=${JSON.stringify(legacyState.upkeep)}, bozuk=${JSON.stringify(corruptState.upkeep)}`
  );

  offM();
  offR();
  return out;
});

results.push(...out);
const ok = report(errors);
await browser.close();
process.exit(ok ? 0 : 1);
