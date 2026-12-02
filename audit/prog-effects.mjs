// S5-progression: bildirilen etkilerin gerçekten uygulandığının çalışma zamanı kanıtı (kontrol koşusu ile aynı tohum).
// Kullanım: LMGAME_URL=http://localhost:8090 node audit/prog-effects.mjs [days]
import fs from 'fs';
import { openGame } from '../tools/sim/lib.mjs';
const DAYS = Number(process.argv[2] ?? 3);
const seed = 21;

/** Aynı kasabayı kurar, setup(game) uygular, DAYS gün sürer; economy.produce ile kaynak başına üretimi toplar. */
async function runCase(label, setupSrc) {
  const { browser, page, errors } = await openGame({ seed });
  const res = await page.evaluate(async ({ days, setupSrc }) => {
    const { sim, game } = window;
    const S = game.state; const scene = game.scenes.current;
    S.civic.storageLevel = 2; scene.economy.recalculateCapacity(); // depo sınırı üretimi kesmesin
    sim.give({ wood: 100, stone: 20, iron: 20, food: 30, wool: 20, gold: 500 });
    for (const t of ['cabin', 'cabin', 'cabin', 'cabin', 'lumberHut', 'lumberHut', 'quarry', 'ironMine', 'garden', 'garden', 'garden', 'fishingPier', 'sheepFarm', 'workshop']) sim.place(t, { instant: true });
    new Function('game', 'S', 'scene', 'sim', setupSrc)(game, S, scene, sim);
    const prod = {};
    const orig = scene.economy.produce.bind(scene.economy);
    scene.economy.produce = (r, n, b) => { const got = orig(r, n, b); prod[r] = (prod[r] ?? 0) + got; return got; };
    for (let h = 0; h < days * 24; h++) { sim.step(225); }
    return { prod, pop: S.characters.length, valley: S.valley, doctrine: S.doctrine.chosen };
  }, { days: DAYS, setupSrc });
  await browser.close();
  return { label, ...res, errors: errors.length };
}

const cases = [
  ['control', ''],
  ['research gears (+20% lumber/quarry/iron/mill)', "S.research.done.gears={day:1,hour:1,minute:1};"],
  ['doctrine agrarian (garden x1.3)', "S.doctrine={chosen:'agrarian',day:1};"],
  ['doctrine industry (quarry/iron x2)', "S.doctrine={chosen:'industry',day:1};"],
  ['valley fertileDelta (garden 1.25 fishing 1.25 quarry .7)', "S.valley='fertileDelta';"],
  ['valley ancientWeald (lumber 1.3 garden .8)', "S.valley='ancientWeald';"],
  ['civic craftGuild (+15% prod)', "S.civic.craftGuild=true;"],
];
const results = [];
for (const [label, src] of (process.argv[3] === 'mc' ? [] : cases)) {
  const r = await runCase(label, src);
  results.push(r);
  console.log(`${label.padEnd(58)} wood=${r.prod.wood ?? 0} stone=${r.prod.stone ?? 0} iron=${r.prod.iron ?? 0} food=${r.prod.food ?? 0} fish=${r.prod.fish ?? 0} wool=${r.prod.wool ?? 0} pop=${r.pop} valley=${r.valley}`);
}

// --- Saf/MC kanıtları: yangın (kuyu), fırtına (Mimarlık Loncası), hava ---
{
  const { browser, page, errors } = await openGame({ seed });
  const r = await page.evaluate(async () => {
    const { sim, game } = window; const S = game.state; const scene = game.scenes.current;
    const out = {};
    S.town.tier = 2; // kuyu (seviye 2) kurulabilsin
    sim.give({ wood: 500, stone: 500, iron: 300, food: 200, gold: 500 });
    for (const t of ['cabin', 'cabin', 'cabin', 'cabin', 'mill', 'workshop', 'quarry', 'ironMine', 'garden', 'sheepFarm', 'lumberHut']) sim.place(t, { instant: true });
    // --- yangın: kuyusuz 1500 günlük zar ---
    const crisis = scene.crisis;
    S.time.day = 10; // yaz / sonbahar etkisi için sabit: gün 5-8 yaz
    S.time.day = 6; // yaz (4 gün/mevsim: 5-8)
    const roll = (n) => { let fires = 0; for (let i = 0; i < n; i++) { const b = crisis.rollFire(); if (b) { fires++; b.isBurning = false; b.fireProgress = 0; b.damageKind = null; } } return fires; };
    crisis.crisis.difficulty = 'dengeli';
    const { wellNear, fireChance } = await import('/src/systems/Crisis.js');
    const well = sim.place('well', { instant: true, maxRadius: 45 });
    out.wellPlaced = Boolean(well);
    const mill = S.buildings.find((b) => b.type === 'mill') ?? S.buildings.find((b) => fireChance(S, b) > 0);
    out.fireBuildings = S.buildings.filter((b) => fireChance(S, b) > 0).map((b) => b.type).join(',');
    if (!well || !mill) return { ...out, error: 'well/mill missing' };
    // kuyu mevcut yerinde (plazaya yakın), değirmen uzak olabilir: önce kuyuyu uzağa, sonra değirmenin yanına al
    well.tileX = mill.tileX + 60; well.tileY = mill.tileY;
    out.millChance_wellFar = fireChance(S, mill);
    out.noWell = roll(3000);
    well.tileX = mill.tileX + 2; well.tileY = mill.tileY;
    out.millChance_wellNear = fireChance(S, mill);
    out.wellNearDetected = Boolean(wellNear(S, mill));
    out.withWell = roll(3000);
    out.chanceSumFar_vs_near = null;
    crisis.crisis.difficulty = 'huzurlu';
    out.peaceful = roll(3000);
    crisis.crisis.difficulty = 'cetin';
    out.hard = roll(3000);
    // --- fırtına: Mimarlık Loncası ---
    const dil = scene.dilemmas;
    const strikes = (n) => { let total = 0; for (let i = 0; i < n; i++) { for (const b of S.buildings) b.damaged = false; S.dilemma.storm = { kind: 'storm', at: 0, fortified: false, watchChance: 0 }; dil.strike(); total += S.buildings.filter((b) => b.damaged).length; } return total / n; };
    out.stormAvgDamaged_noResearch = strikes(300);
    S.research.done.architecture = { day: 1, hour: 1, minute: 1 };
    out.stormAvgDamaged_architecture = strikes(300);
    for (const b of S.buildings) b.damaged = false;
    return out;
  });
  console.log('MC', JSON.stringify(r));
  console.log('errors', errors.length ? errors.slice(0, 3).join('\n') : 'none');
  await browser.close();
  results.push({ label: 'MC', ...r });
}
fs.mkdirSync(new URL('./out/prog/', import.meta.url), { recursive: true });
if (process.argv[3] !== 'mc') fs.writeFileSync(new URL('./out/prog/effects.json', import.meta.url), JSON.stringify(results, null, 1));
