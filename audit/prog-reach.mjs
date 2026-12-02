// S5-progression: bol kaynaklı kasaba ~N gün: seviye atlama, hedefler, araştırma, olaylar (tüm olay adları sayılır).
// Kullanım: LMGAME_URL=http://localhost:8090 node audit/prog-reach.mjs [seed] [days]
import fs from 'fs';
import { openGame } from '../tools/sim/lib.mjs';
const seed = Number(process.argv[2] ?? 11);
const days = Number(process.argv[3] ?? 30);
const { browser, page, errors } = await openGame({ seed });
const out = await page.evaluate(async ({ days }) => {
  const { sim, game } = window;
  const S = game.state;
  const scene = game.scenes.current;
  const counts = {};
  const orig = game.events.emit.bind(game.events);
  game.events.emit = (name, p) => { counts[name] = (counts[name] ?? 0) + 1; return orig(name, p); };
  const timeline = [];
  const mark = (t) => timeline.push(`G${S.time.day} ${String(S.time.hour).padStart(2, '0')}h ${t}`);
  for (const n of ['town:tierUp', 'milestone:completed', 'research:completed', 'doctrine:chosen', 'civic:decreed', 'crisis:fireStarted', 'crisis:fireOut', 'crisis:burnedDown', 'crisis:raidWarning', 'crisis:raidResolved', 'storm:struck', 'dilemma:resolved', 'expedition:returned', 'wonder:stageCompleted', 'parcel:bought', 'festival:started', 'fair:started', 'golden:started', 'goldenAge:started'])
    game.events.on(n, (p) => mark(`${n} ${p?.tier?.name ?? p?.milestone?.id ?? p?.id ?? p?.kind ?? p?.option?.id ?? ''}`));
  const rich = { wood: 3000, stone: 3000, iron: 2000, wool: 2000, food: 2000, bread: 800, gold: 20000, cloth: 300, flour: 300 };
  S.settings.dilemmaTimer = true;
  const wanted = [['cabin',22],['lumberHut',2],['garden',4],['quarry',1],['ironMine',1],['fishingPier',1],['inn',1],['workshop',1],['sheepFarm',1],['healerHut',1],['market',1],['storage',1],['mill',1],['academy',1],['well',1],['guardTower',1],['townHall',1],['harbor',1],['field',1],['goatPen',1],['cowBarn',1],['dairy',1],['silo',1],['loom',1],['brewery',1],['tradingPost',1],['wonder',1],['lantern',6],['courthouse',1],['university',1],['monument',1],['bandstand',1]];
  const _unused = ['cabin', 'cabin', 'cabin', 'cabin', 'cabin', 'cabin', 'cabin', 'cabin', 'lumberHut', 'garden', 'garden', 'garden', 'quarry', 'ironMine', 'fishingPier', 'inn', 'workshop', 'sheepFarm', 'healerHut', 'market', 'storage', 'cabin', 'cabin', 'cabin', 'cabin', 'cabin', 'cabin', 'mill', 'academy', 'well', 'guardTower', 'townHall', 'harbor', 'field', 'goatPen', 'cowBarn', 'dairy', 'silo', 'loom', 'brewery', 'tradingPost', 'cabin', 'cabin', 'cabin', 'wonder', 'lantern', 'lantern', 'lantern', 'lantern', 'lantern', 'lantern', 'courthouse', 'university', 'monument', 'bandstand'];
  const placed = {};
  const failed = {};
  let idx = 0;
  const hooksPerDay = 3;
  for (let d = 0; d < days; d++) {
    for (let h = 0; h < 24; h++) {
      if (h % 8 === 0) {
        sim.give(rich);
        // eksik yapıları (tür -> adet) tamamla; seviye kilidi yüzünden kurulamayanlar sonra yeniden denenir
        for (const [type, want] of wanted) {
          const have = S.buildings.filter((b) => b.type === type).length;
          if (have >= want) continue;
          const b = sim.place(type, { instant: true });
          if (b) placed[type] = (placed[type] ?? 0) + 1; else failed[type] = (failed[type] ?? 0) + 1;
        }
        // yükseltmeler: 3 yapı / 8 saat anında Seviye 2
        let ups = 0;
        for (const b of S.buildings) {
          if (ups >= 3) break;
          if (!b.functional || b.upgraded || b.level === 2 || !b.definition?.upgrade || b.project) continue;
          if (scene.construction.startProject(b).ok) {
            const job = scene.jobs.jobs.find((j) => j.buildingId === b.id && j.project);
            if (job) scene.jobs.cancel(job);
            scene.construction.completeProject(b);
            ups++;
          }
        }
        // araştırma: akademi varsa sırayla başlat
        const academy = S.buildings.some((b) => b.type === 'academy' && b.functional);
        if (academy && !S.research.active) {
          for (const id of ['gears', 'architecture', 'insulation', 'herbalism', 'cropRotation', 'tradeLaw']) {
            if (!S.research.done[id]) { game.events.emit('ui:startResearch', { id }); if (S.research.active) break; }
          }
        }
        // Belediye fermanları
        if (S.buildings.some((b) => b.type === 'townHall' && b.functional)) for (const id of ['storehouse', 'craftGuild', 'tradeCharter', 'grandFeast']) game.events.emit('ui:civicProject', { id });
      }
      sim.step(225);
      if (S.characters.length === 0) { mark('NÜFUS 0'); }
    }
    if (d % 5 === 4 || d === days - 1) mark(`özet pop=${S.characters.length} tier=${S.town.tier} bld=${S.buildings.filter((b) => b.functional).length} welfare=${Math.round(S.town.welfare ?? 0)} gold=${Math.round(S.resources.gold)}`);
  }
  const interesting = Object.fromEntries(Object.entries(counts).filter(([k]) => /^(town:|milestone|research|doctrine|civic|crisis|storm|dilemma|expedition|wonder|parcel|festival|fair|golden|feast|guest|season|weather|immigr|trade|merchant|event|scheme|inscription|relic|story|guide)/.test(k)));
  return { timeline, interesting, tier: S.town.tier, reached: S.town.reached, milestones: Object.keys(S.milestones), research: Object.keys(S.research.done), doctrine: S.doctrine, placed, failedTypesUnplaced: failed, pop: S.characters.length, day: S.time.day };
}, { days });
fs.mkdirSync(new URL('./out/prog/', import.meta.url), { recursive: true });
fs.writeFileSync(new URL(`./out/prog/reach-${seed}.json`, import.meta.url), JSON.stringify(out, null, 1));
console.log(out.timeline.join('\n'));
console.log('tier', out.tier, 'milestones', out.milestones.join(','), '\nresearch', out.research.join(','), '\ndoctrine', JSON.stringify(out.doctrine), 'pop', out.pop);
console.log('placed', JSON.stringify(out.placed), '\nunplaced attempts', JSON.stringify(out.failedTypesUnplaced));
console.log('events', JSON.stringify(out.interesting));
console.log('errors', errors.length ? errors.slice(0, 5).join('\n') : 'none');
await browser.close();
