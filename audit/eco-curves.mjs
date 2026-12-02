// ECO audit: scripted build order, daily sampling of the economy. Read-only wrt src/.
// Run: LMGAME_URL=http://localhost:8090 node audit/eco-curves.mjs [days=24] [seeds=42,7]
// Output: audit/out/eco/curves-seed<N>.csv/.json
import fs from 'fs';
import { openGame } from '../tools/sim/lib.mjs';

const DAYS = Number(process.argv[2] ?? 24);
const SEEDS = (process.argv[3] ?? '42,7').split(',').map(Number);
const OUT = new URL('./out/eco/', import.meta.url).pathname;
fs.mkdirSync(OUT, { recursive: true });

// Scripted order: [type, max count]; the first affordable/placeable one is built (checked every 3 game hours)
const ORDER = [
  ['garden', 2], ['lumberHut', 1], ['cabin', 3], ['quarry', 1], ['storage', 1], ['fishingPier', 1], ['cabin', 5], ['garden', 3], ['inn', 1],
  ['mill', 1], ['market', 1], ['sheepFarm', 1], ['lumberHut', 2], ['cabin', 8], ['workshop', 1], ['silo', 1], ['chickenCoop', 1],
  ['storage', 2], ['cabin', 11], ['cowBarn', 1], ['dairy', 1], ['field', 1], ['ironMine', 1], ['goatPen', 1], ['butcher', 1], ['orchard', 1],
  ['cabin', 14], ['harbor', 1], ['tradingPost', 1], ['loom', 1], ['brewery', 1], ['vineyard', 1], ['winery', 1], ['townHall', 1],
];

async function runSeed(seed) {
  const { browser, page, errors } = await openGame({ seed, life: seed });
  const rows = [];
  try {
    await page.evaluate(async () => {
      window.__defs = (await import('/src/data/buildings.js')).BUILDINGS;
      const g = window.game;
      const eco = (window.__eco = { rows: [], depleted: {}, goldIn: {}, lowHunger: 0, built: [], neg: [], over: [] });
      g.events.on('resource:depleted', ({ resource }) => (eco.depleted[resource] = (eco.depleted[resource] ?? 0) + 1));
      g.events.on('time:newDay', (day) => {
        const s = g.state;
        const sc = g.scenes.current;
        const pop = s.characters.length;
        const food = (s.resources.food ?? 0) + (s.resources.bread ?? 0) * 2.5;
        const hungry = s.characters.filter((c) => c.needs.hunger < 25).length;
        const bs = {};
        for (const b of s.buildings) if (!b.underConstruction) bs[b.type] = (bs[b.type] ?? 0) + 1;
        const row = { day, pop, hungry, tier: s.town?.tier ?? null, foodPerCap: pop ? +(sc.economy.foodSupply() / pop).toFixed(2) : 0, buildings: s.buildings.length, ...Object.fromEntries(Object.entries(s.resources).map(([k, v]) => [k, +v.toFixed(2)])), cap: s.storageCapacity, ledger: JSON.stringify(sc.economy.ledger?.[day - 1] ?? {}), types: JSON.stringify(bs) };
        for (const [k, v] of Object.entries(s.resources)) { if (v < 0) eco.neg.push({ day, k, v }); if (k !== 'gold' && v > sc.economy.limit(k) + 1e-6) eco.over.push({ day, k, v, lim: sc.economy.limit(k) }); }
        eco.rows.push(row);
      });
    });
    const hours = DAYS * 24;
    for (let h = 0; h < hours; h++) {
      if (h % 3 === 0) {
        await page.evaluate((ORDER) => {
          const s = window.game.state;
          const sim = window.sim;
          const sc = window.game.scenes.current;
          const have = (t) => s.buildings.filter((b) => b.type === t).length;
          // gather orders (player does this with the Topla tool)
          const w = s.resources.wood, st = s.resources.stone;
          const near = (objs, n) => {
            const plaza = sc.world.landmarks.plaza; let made = 0;
            const open = sc.world.map.openBounds;
            for (let r = 2; r < 30 && made < n; r++) for (let dy = -r; dy <= r && made < n; dy++) for (let dx = -r; dx <= r && made < n; dx++) {
              if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
              const x = plaza.centerX + dx, y = plaza.centerY + dy;
              const o = sc.world.map.getObject(x, y);
              if (o && objs.includes(typeof o === 'string' ? o : o.name) && sc.jobs.designate(x, y)) made++;
            }
            return made;
          };
          if (w < 60) near(['oak', 'pine'], 3);
          if (st < 30) near(['rock'], 2);
          // build
          for (const [type, max] of ORDER) {
            if (have(type) >= max) continue;
            if (!sc.economy.canAfford(window.__defs[type].cost)) break;
            const b = sim.place(type, { instant: true });
            if (b) window.__eco.built.push(`G${s.time.day} ${type}`);
            break;
          }
          // upgrades: any functional building with upgrade def, when richly affordable
          for (const b of s.buildings) {
            const def = window.__defs[b.type];
            if (def?.upgrade && !b.upgraded && !b.underConstruction && b.functional && sc.economy.canAfford(def.upgrade.cost) && s.resources.wood > 120 && s.resources.stone > 100) {
              try { if (sc.construction.startProject(b)?.ok) { window.__eco.built.push(`G${s.time.day} upgrade ${b.type}`); break; } } catch {}
            }
          }
        }, ORDER).catch((e) => console.log('eval err', e.message));
      }
      await page.evaluate(() => window.sim.step(225));
    }
    const eco = await page.evaluate(() => window.__eco);
    return { eco, errors };
  } finally {
    await browser.close();
  }
}

for (const seed of SEEDS) {
  const t0 = Date.now();
  const { eco, errors } = await runSeed(seed);
  fs.writeFileSync(`${OUT}curves-seed${seed}.json`, JSON.stringify({ seed, days: DAYS, eco, errors: errors?.slice?.(0, 20) ?? [] }, null, 1));
  const cols = [...new Set(eco.rows.flatMap((r) => Object.keys(r)))];
  fs.writeFileSync(`${OUT}curves-seed${seed}.csv`, [cols.join(','), ...eco.rows.map((r) => cols.map((c) => JSON.stringify(r[c] ?? '').replace(/^"|"$/g, '').replace(/,/g, ';')).join(','))].join('\n'));
  console.log(`seed ${seed}: ${eco.rows.length} days in ${((Date.now() - t0) / 1000).toFixed(0)}s; depleted=${JSON.stringify(eco.depleted)}; neg=${eco.neg.length} over=${eco.over.length}; errors=${errors?.length ?? 0}`);
  for (const r of eco.rows.filter((r) => r.day % 4 === 0 || r.day === DAYS)) console.log(`  d${r.day} pop ${r.pop} hungry ${r.hungry} fpc ${r.foodPerCap} gold ${r.gold} wood ${r.wood} stone ${r.stone} food ${r.food} bread ${r.bread} bld ${r.buildings} tier ${r.tier}`);
  console.log('  built:', eco.built.join(' | '));
}
