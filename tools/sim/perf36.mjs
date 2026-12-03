// Aşama 36.3 Bölüm 2 performans ölçümü: 20 / 60 / 120 sakinde 4 oyun saati boyunca adım süresi (p50 / p95 / p99 / en kötü)
// ve karar başına yol hesabı (findPath / decide) sayısı + en pahalı Brain.plan* çağrıları.
// Kullanım: node tools/sim/perf36.mjs [--sizes 20,60,120] [--json dosya.json]
import fs from 'fs';
import { openGame, parseArgs, STEPS_PER_HOUR } from './lib.mjs';

const { options } = parseArgs();
const sizes = String(options.sizes ?? '20,60,120')
  .split(',')
  .map((s) => Number(s.trim()))
  .filter((n) => n > 0);

const WORKPLACES = ['lumberHut', 'garden', 'field', 'quarry', 'inn', 'workshop', 'mill', 'market', 'storage', 'well'];

async function measure(targetPop) {
  const { browser, page, errors } = await openGame({ seed: 42, life: 42 });
  const res = await page.evaluate(async ({ targetPop, stepsPerHour, workplaces }) => {
    const { sim, game } = window;
    const scene = sim.scene();
    sim.unlockAllParcels();
    sim.give({ wood: 99999, stone: 99999, food: 99999, gold: 99999 });

    let guard = 0;
    while (game.state.characters.length < targetPop && guard++ < 500) {
      if (!scene.population.findHome()) {
        if (!sim.place('cabin', { maxRadius: 60 })) break;
        continue;
      }
      scene.population.spawnNewcomer(0);
    }
    for (const type of workplaces) {
      for (let i = 0; i < 2; i++) sim.place(type, { maxRadius: 60 });
    }

    // 6 oyun saati ısınma: sakinler dağılsın, rutin döngüye girsin
    for (let i = 0; i < stepsPerHour * 6; i++) game.update(1 / 60);

    const counters = {};
    const wrap = (obj, method, label) => {
      const orig = obj[method];
      const rec = (counters[label] = { calls: 0, ms: 0, max: 0 });
      obj[method] = function (...args) {
        const t = performance.now();
        try {
          return orig.apply(this, args);
        } finally {
          const dt = performance.now() - t;
          rec.calls++;
          rec.ms += dt;
          if (dt > rec.max) rec.max = dt;
        }
      };
    };

    const brain = scene.behavior.brain;
    wrap(brain, 'decide', 'decide');
    wrap(brain, 'planEat', 'planEat');
    wrap(brain, 'planMeal', 'planMeal');
    wrap(brain, 'planBerries', 'planBerries');
    wrap(scene.world, 'findPath', 'findPath');

    const totalSteps = stepsPerHour * 4;
    const steps = new Array(totalSteps);
    for (let i = 0; i < totalSteps; i++) {
      const t = performance.now();
      game.update(1 / 60);
      steps[i] = performance.now() - t;
    }
    steps.sort((a, b) => a - b);
    const pct = (p) => Number(steps[Math.min(totalSteps - 1, Math.floor(totalSteps * p))].toFixed(2));
    for (const c of Object.values(counters)) {
      c.ms = Number(c.ms.toFixed(1));
      c.max = Number(c.max.toFixed(2));
    }
    const pathsPerDecide = counters.decide.calls ? Number((counters.findPath.calls / counters.decide.calls).toFixed(2)) : 0;
    return {
      residents: game.state.characters.length,
      bushes: scene.world.getBuildingsOfType('berryBush').length,
      steps: totalSteps,
      p50: pct(0.5),
      p95: pct(0.95),
      p99: pct(0.99),
      max: Number(steps[totalSteps - 1].toFixed(2)),
      pathsPerDecide,
      counters,
    };
  }, { targetPop, stepsPerHour: STEPS_PER_HOUR, workplaces: WORKPLACES });
  await browser.close();
  return { ...res, errors: errors.length };
}

const rows = [];
for (const n of sizes) {
  const row = await measure(n);
  rows.push(row);
  console.log(
    `sakin=${row.residents} (çalı=${row.bushes}) | adım ms p50=${row.p50} p95=${row.p95} p99=${row.p99} maks=${row.max} | ` +
      `decide=${row.counters.decide.calls} (${row.counters.decide.ms}ms, maks ${row.counters.decide.max}ms) | ` +
      `findPath=${row.counters.findPath.calls} (${row.counters.findPath.ms}ms) | yol/karar=${row.pathsPerDecide} | ` +
      `planEat=${row.counters.planEat.calls} (${row.counters.planEat.ms}ms) planMeal=${row.counters.planMeal.ms}ms planBerries=${row.counters.planBerries.ms}ms | hata=${row.errors}`
  );
}
if (options.json) fs.writeFileSync(options.json, JSON.stringify(rows, null, 2));
