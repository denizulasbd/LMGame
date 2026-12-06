// Aşama 45.2 (Bölüm 4) testi: meslek geleneği kural önceliği, Bağlar aile mesleği satırı ve mezuniyet sonrası eski usta.
// Kullanım: node tools/sim/tests/45.2-tradition.mjs [--verbose]   ya da   node tools/sim/gate.mjs --quick --only 45.2-tradition
import { openGame, createChecks } from '../lib.mjs';

const { browser, page, errors } = await openGame({ seed: 5 });
const { results, report } = createChecks();

const out = await page.evaluate(async () => {
  const { game, sim } = window;
  const { CONFIG } = await import('/src/config.js');
  const { AGING } = await import('/src/data/lifeStages.js');
  const { familySkillsOf, familyTradeOf, recordAncestor } = await import('/src/systems/Lineage.js');

  const out = [];
  const check = (name, ok, detail = '') => out.push({ name, ok: Boolean(ok), detail });
  const st = game.state;
  const sc = game.scenes.current;

  sim.give({ wood: 900, stone: 900, food: 900, gold: 3000, iron: 200, wool: 200 });
  sim.step(30);

  const workshop = sim.place('workshop');
  const lumber = sim.place('lumberHut');
  const healer = sim.place('healerHut');
  const adults = st.characters.filter((c) => !c.role && !c.isChild).sort((a, b) => a.id - b.id);
  const [parent, mWorkshop, mLumber, youth] = adults;

  // 1) Çıraklıkta ebeveyn mesleği önceliği (ustanın XP'si biraz yüksek olsa bile, sıfır zar tüketimi)
  parent.skills = { woodcutting: 1200 };
  parent.generation = 1;
  mWorkshop.skills = { crafting: 2000 };
  mWorkshop.workplaceId = workshop.id;
  mLumber.skills = { woodcutting: 800 };
  mLumber.workplaceId = lumber.id;

  youth.lifeStage = 'youth';
  youth.age = 19;
  youth.ageInDays = 19 * AGING.daysPerAge + 1;
  youth.generation = 2;
  youth.parents = [parent.id];
  youth.parentIds = [parent.id];
  youth.skills = {};
  youth.traits = [];
  youth.profile.skillPreference = {};

  const rngBefore = sc.apprenticeship.rng.state;
  const famPick = sc.apprenticeship.bestBuilding(false, youth);
  const rngAfter = sc.apprenticeship.rng.state;
  const parentPrioOk = famPick === lumber && rngBefore === rngAfter && familySkillsOf(st, youth).parentSkills.has('woodcutting');

  // Kişilik uygunluğu (stoneLover -> skillPreference masonry/mining, ama burada shepherd: husbandry veya trait skillPreference) önde gelir
  youth.traits = ['stoneLover'];
  youth.profile.skillPreference = { crafting: 10 };
  const fitPick = sc.apprenticeship.bestBuilding(false, youth);
  const fitFirstOk = fitPick === workshop;
  youth.traits = [];
  youth.profile.skillPreference = {};

  check(
    '1) Çıraklıkta ebeveyn mesleği önceliklidir (zar yok); kişilik/uygunluk aile geleneğinin önünde gelir',
    parentPrioOk && fitFirstOk,
    `fam=${famPick?.type}, rng=${rngBefore === rngAfter}, fit=${fitPick?.type}`
  );

  // 2) JobSystem: 2.+ kuşak ebeveynin işini uzaktaki olsa bile seçer; ama misfit olan işte aile bonusu uygulanmaz
  const farm = sim.place('garden');
  const mine = sim.place('quarry');
  for (const b of st.buildings) {
    if (b.workerSlots) b.excludedWorkers?.add?.(youth.id);
  }
  lumber.excludedWorkers?.delete?.(youth.id);
  workshop.excludedWorkers?.delete?.(youth.id);
  farm.excludedWorkers?.delete?.(youth.id);
  mine.excludedWorkers?.delete?.(youth.id);

  // Ebeveyn taşçı olsun; normalde lumber daha yakınsa bile (ve youth misfit değilse) quarry seçebilir
  parent.skills = { masonry: 1500 };
  const originCloseToLumber = { x: lumber.tileX, y: lumber.tileY };
  const jobNormal = sc.jobs.findWorkFor(youth, originCloseToLumber);
  const choseParentMine = jobNormal?.building?.type === 'quarry';

  // natureLover: mine/quarry/mineIron için misfit -> aile bonusu almamalı, yakın lumber'a gitmeli
  youth.traits = ['natureLover'];
  const jobMisfit = sc.jobs.findWorkFor(youth, originCloseToLumber);
  const misfitSkipped = jobMisfit?.building?.type !== 'quarry';
  youth.traits = [];
  for (const b of st.buildings) b.excludedWorkers?.delete?.(youth.id);

  check(
    '2) İş seçiminde 2.+ kuşak aile mesleğine öncelik verir; kişiliğe ters (misfit) işte uygulanmaz',
    choseParentMine && misfitSkipped,
    `normal=${jobNormal?.building?.type}, misfit=${jobMisfit?.building?.type}`
  );

  // 3) Mezuniyet -> formerMaster kaydı; vefat edince ancestors üzerinden Bağlar'da gösterim; 3. kuşak Aile mesleği satırı
  parent.skills = { woodcutting: 1500 };
  youth.skills = {};
  youth.apprenticeship = { masterId: mLumber.id, profession: 'lumberHut', buildingId: lumber.id, progress: 100, since: 1, crafted: 0 };
  sc.apprenticeship.graduate(youth);
  const fmSavedOk = youth.formerMaster?.id === mLumber.id && youth.formerMaster?.name === mLumber.name && youth.formerMaster?.profession === 'lumberHut';

  // 3. kuşak evlat da marangozluk/odunculukta yetişsin -> 3. kuşak Aile mesleği satırı çıkmalı
  const grandChild = adults[4] ?? youth;
  if (grandChild !== youth) {
    grandChild.generation = 3;
    grandChild.parents = [youth.id];
    grandChild.parentIds = [youth.id];
    grandChild.skills = { woodcutting: 600 };
    grandChild.formerMaster = { id: mLumber.id, name: mLumber.name, profession: 'lumberHut', day: st.time.day };
  }
  const tradeInfo = familyTradeOf(st, grandChild);
  const tradeDepthOk = tradeInfo && tradeInfo.skill === 'woodcutting' && tradeInfo.generations === (grandChild === youth ? 2 : 3);

  // Usta vefat ederse ancestor kaydına geçer; CharacterPanel Bağlar'da hem Aile mesleği hem Eski ustası görünür
  recordAncestor(st.lineage, mLumber, st.time.day, 'vefat');
  const mLumberIdx = st.characters.indexOf(mLumber);
  if (mLumberIdx >= 0) st.characters.splice(mLumberIdx, 1);

  const panel = game.ui?.components?.find((c) => typeof c.renderFamily === 'function');
  if (panel) {
    panel.lastFamily = '';
    panel.selectedId = grandChild.id;
    panel.renderFamily(grandChild, st);
  }
  const domText = panel?.familyList?.textContent ?? '';
  const domHasTrade = domText.includes(`Aile mesleği: ${tradeInfo.title} (${tradeInfo.generations}. kuşak)`);
  const domHasMaster = domText.includes('Eski ustası') && domText.includes(mLumber.name);

  check(
    '3) Mezuniyette formerMaster saklanır, Bağlar sekmesinde Aile mesleği ve Eski ustası (vefat/ata dahil) görünür',
    fmSavedOk && tradeDepthOk && domHasTrade && domHasMaster,
    `fm=${fmSavedOk}, gen=${tradeInfo?.generations}, domTrade=${domHasTrade}, domMaster=${domHasMaster}`
  );

  // 4) Kaydet -> yükle uyumu ve eski kayıtta formerMaster / skill alanı yazılmaz
  const snap = { ...sc.saves.snapshot(), version: CONFIG.SAVE_VERSION };
  const rt = new st.constructor();
  rt.restore(JSON.parse(JSON.stringify(snap)));
  const loadedYouth = rt.characters.find((x) => x.id === youth.id);
  const loadedAnc = rt.lineage?.ancestors?.[mLumber.id];
  const saveOk = loadedYouth?.formerMaster?.name === mLumber.name && loadedAnc?.skill === 'woodcutting';
  const cleanOldChar = snap.characters.find((x) => x.id === parent.id);
  const optionalCleanOk = cleanOldChar && !('formerMaster' in cleanOldChar);

  check(
    '4) Kaydet-yükle formerMaster ve ancestors[].skill korur; eski/ustasız sakinde yazılmaz',
    saveOk && optionalCleanOk && Boolean(healer),
    `save=${saveOk}, clean=${optionalCleanOk}`
  );

  return out;
});

results.push(...out);
const ok = report(errors);
await browser.close();
process.exit(ok ? 0 : 1);
