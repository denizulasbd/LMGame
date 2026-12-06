// (45.0) 2×150 gün ölçüm sonuçlarını özetler (Bölüm 1-4 sayıları).
// Kullanım: node tools/sim/summary45.mjs
import fs from 'fs';

const seeds = [42, 101];
const data = {};
for (const s of seeds) {
  const p = `tools/sim/out/45/s${s}-g150.report.json`;
  if (!fs.existsSync(p)) {
    console.log(`EKSIK: ${p}`);
    continue;
  }
  data[s] = JSON.parse(fs.readFileSync(p, 'utf8'));
}

for (const s of seeds) {
  const d = data[s];
  if (!d) continue;
  const g = d.gen45;
  const f = d.flow;
  const t = d.tempo;
  const lr = d.longRun;
  console.log(`\n==================== TOHUM ${s} (G${g?.day ?? d.days}, healthy=${d.healthy}, errors=${d.errors?.length ?? 0}, loopErrors=${d.loopErrors?.length ?? 0}) ====================`);

  console.log('\n--- BÖLÜM 1: NESİL ZAMAN ÇİZELGESİ ---');
  const keys = [
    'gen2Birth', 'gen2Adult', 'gen2Wedding', 'gen3Birth', 'gen3Adult',
    'elder', 'venerable', 'death', 'departure', 'exodusStarted', 'immigrant',
    'newHome', 'extendedFamily', 'housingPetition', 'handover',
    'heirloomCreated', 'heirloomPassed', 'heirloomFeast', 'heirloomArchived',
    'apprenticeEnrolled', 'apprenticeGraduated', 'apprenticeGrandmaster',
    'goldenAge', 'storyArcChapter', 'storyArcFinished',
  ];
  for (const k of keys) {
    const rec = g?.events?.[k];
    console.log(`  ${k.padEnd(22)}: ilk=G${rec?.firstDay ?? '-'}  toplam=${rec?.count ?? 0}`);
  }
  console.log('  deathCauses:', JSON.stringify(g?.deathCauses));
  console.log('  departReasons:', JSON.stringify(g?.departReasons));
  console.log('  siblingMarriages:', JSON.stringify(g?.siblingMarriages));
  console.log('  professionTradition:', JSON.stringify(g?.professionTradition));
  console.log('  storyArcs.finished:', JSON.stringify(g?.storyArcs?.finished));
  console.log('  lineageStats:', JSON.stringify(g?.lineageStats));

  console.log('\n--- NÜFUS & EKONOMİ & KAYIT CHECKPOINTLERİ (G30 / G60 / G100 / G150) ---');
  for (const cpDay of [30, 60, 100, 150]) {
    const cp = g?.checkpoints?.[cpDay];
    if (!cp) { console.log(`  G${cpDay}: yok`); continue; }
    console.log(`  G${cpDay}: pop=${cp.pop.total} (yet=${cp.pop.adults}, genc=${cp.pop.youth}, coc=${cp.pop.children}, bilge=${cp.pop.elders}, saygin=${cp.pop.venerables}) gens=${JSON.stringify(cp.pop.gens)} | dogum=${cp.pop.cumBirths} goc=${cp.pop.cumImmigrants} olum=${cp.pop.cumDeaths} ayr=${cp.pop.cumDepartures} | ocak=${cp.pop.activeFamilies}/${cp.pop.totalFamilies}`);
    const e = cp.economy;
    const upPct = e.goldInCum ? ((e.upkeepCum / e.goldInCum) * 100).toFixed(1) : '-';
    const mandPct = e.goldInCum ? (((e.upkeepCum + e.levyCum) / e.goldInCum) * 100).toFixed(1) : '-';
    console.log(`       para=${e.gold} (kademe ${e.tier}, refah ${e.welfare}, son10g net ${e.avgNet10}/g) | bakim=${e.upkeepDailyGold}/g (x${e.upkeepFactor}, max x${e.maxUpkeepFactorSoFar}, tavan10=${e.hitUpkeepCap10}) | bakim%=${upPct}% zorunlu%=${mandPct}% | sinks=${JSON.stringify(e.sinks)}`);
    console.log(`       lateGame=${JSON.stringify(cp.lateGame)}`);
    console.log(`       kayit=${cp.save.bytes} B (${(cp.save.bytes / 1024).toFixed(1)} KB, snap ${cp.save.snapMs} ms) | mw=${JSON.stringify(cp.save.masterworks)} terrain=${cp.save.terrainLen} relPairs=${cp.save.relPairs} journal=${cp.save.journalLen}`);
    console.log(`       topSizes=${JSON.stringify(cp.save.sizes)}`);
    console.log(`       charSub=${JSON.stringify(cp.save.charSubTop)}`);
  }

  console.log('\n--- BÖLÜM 2: TARİHÇE (CHRONICLE) ---');
  console.log('  chronicle:', JSON.stringify(g?.chronicle));
  console.log('  heirloomArchive:', JSON.stringify(g?.heirloomArchive));
  console.log('  ritesNamesCount:', g?.ritesNames?.length ?? 0);

  console.log('\n--- BÖLÜM 3: PARA, HARCAMALAR, ARZULAR, GÜRÜLTÜ ---');
  if (f?.gold) {
    console.log('  gold.in:', JSON.stringify(f.gold.in));
    console.log('  gold.out:', JSON.stringify(f.gold.out));
    console.log('  counts:', JSON.stringify(f.counts));
    console.log('  tierDay:', JSON.stringify(f.tierDay));
    console.log('  zero:', JSON.stringify(f.zero));
  }
  console.log('  upkeep maxFactor:', g?.upkeep?.maxFactor, 'cap10Day:', g?.upkeep?.cap10Day);
  console.log('  sinks:', JSON.stringify(g?.sinks));
  console.log('  lateGame totals:', JSON.stringify(g?.lateGame));

  console.log('\n  ARZULAR (rolled / fulfilled / expired / activeAtEnd):');
  const allWantKeys = new Set([
    ...Object.keys(g?.wants?.rolled ?? {}),
    ...Object.keys(g?.wants?.fulfilled ?? {}),
    ...Object.keys(g?.wants?.expired ?? {}),
    ...Object.keys(g?.wants?.activeAtEnd ?? {}),
  ]);
  for (const k of [...allWantKeys].sort()) {
    const r = g?.wants?.rolled?.[k] ?? 0;
    const ok = g?.wants?.fulfilled?.[k] ?? 0;
    const ex = g?.wants?.expired?.[k] ?? 0;
    const act = g?.wants?.activeAtEnd?.[k] ?? 0;
    const pct = r ? ((ok / r) * 100).toFixed(1) : '0.0';
    console.log(`    ${k.padEnd(22)}: rolled=${String(r).padStart(4)}  fulfilled=${String(ok).padStart(4)} (${pct.padStart(5)}%)  expired=${String(ex).padStart(4)}  active=${act}`);
  }

  console.log('\n  GÜRÜLTÜ & TEKRAR:');
  console.log('  tempo:', JSON.stringify({
    journal: t?.journal, journalPerDay: t?.journalPerDay, weatherLines: t?.weatherLines,
    cardsShown: t?.cardsShown, cardsPerDay: t?.cardsPerDay,
    toasts: t?.toasts, toastsPerDay: t?.toastsPerDay,
    quarrel: t?.counts?.quarrel, reconcile: t?.counts?.reconcile,
    friend: t?.counts?.friend, bestFriend: t?.counts?.bestFriend,
  }));
  console.log('  noise periods:', JSON.stringify(g?.noise));
  console.log('  dilemmas:', JSON.stringify({
    total: g?.dilemmas?.total, unique: g?.dilemmas?.unique,
    firstRepeatDay: g?.dilemmas?.firstRepeatDay, maxRepeat: g?.dilemmas?.maxRepeat,
    counts: g?.dilemmas?.counts,
  }));
  console.log('  storyCards:', JSON.stringify({
    total: g?.storyCards?.total,
    unique: Object.keys(g?.storyCards?.byEvent ?? {}).length,
    firstRepeatDay: g?.storyCards?.firstRepeatDay,
    byEvent: g?.storyCards?.byEvent,
  }));

  console.log('\n--- BÖLÜM 4: PERFORMANS (dayMs) ---');
  if (lr?.dayMs?.length) {
    const avg = (a) => a.length ? (a.reduce((x, y) => x + y, 0) / a.length).toFixed(0) : '-';
    console.log(`  G25-35 ort: ${avg(lr.dayMs.slice(24, 35))} ms · G55-65 ort: ${avg(lr.dayMs.slice(54, 65))} ms · G95-105 ort: ${avg(lr.dayMs.slice(94, 105))} ms · G140-150 ort: ${avg(lr.dayMs.slice(139, 150))} ms`);
    console.log(`  toplam duvar süresi: ${(lr.dayMs.reduce((a, b) => a + b, 0) / 1000).toFixed(1)} sn`);
  }
}
