// Aşama 54.2 testi: kış şenliği (Işıklar Gecesi / Kış Dönümü Ateşi). Kardan adamı sakinler yapar, kartopu savaşı ve barışma, fener alayı,
// ateş başında halka ve masal; kar yoksa saklambaç.
// Kullanım: node tools/sim/tests/54.2-winter.mjs [--verbose]
import { createChecks, FULL } from '../lib.mjs';
import { festivalTown, openTownPage } from '../scene53.mjs';
import { playFestival, crowds, judgeRun, needsDiff, reloads, mourn } from '../scene54.mjs';

const { results, report } = createChecks();
const all = [];
const check = (name, ok, detail = '') => results.push({ name, ok: Boolean(ok), detail });
const PLAN = ['snowman', 'snowball', 'parade', 'fireside'];
const season = 'winter';

const runs = crowds('campfire').map((o) => async () => {
  const r = await playFestival({ ...o, season }, o.people > 3 ? mourn : null);
  all.push(...r.errors);
  judgeRun(check, '54.2', o, r, PLAN);
  if (o.people < 12) return;
  const g = r.gest;
  check(`54.2: ${o.people} kişi: kar yuvarlanır; iki taraf kartopu atar, vurulan silkelenir, sahada en az 4 kişi; alay yürür; ateş başında sallanılır`, g.snowman?.roll > 3 && g.snowball?.toss > 3 && g.snowball?.brush > 0 && r.field.snowball >= 4 && g.parade?.lampwalk > 50 && g.fireside?.sway > 20 && g.fireside?.snugL > 0, JSON.stringify([r.field, g.snowman, g.snowball, g.fireside]));
  check(`54.2: ${o.people} kişi: yaslı sakin eğlenceye katılmaz, fener alayında yürüyebilir`, r.mourner === 0 && r.mournerLit > 0, `${r.mourner} / ${r.mournerLit}`);
});

/** Kardan adam aşama aşama yükselir; alay tek sıra bir tur atıp döner. */
async function parts() {
  const { browser, page, errors } = await openTownPage();
  await festivalTown(page, { people: 24, venue: 'campfire', season });
  const r = await page.evaluate(() => {
    const st = game.state;
    const sys = game.scenes.current.festivalScene;
    if (!sys.stage) return null;
    const snow = [];
    for (let k = 0.02; k < 0.22; k += 0.01) { fest.calm(); fest.to(k); const n = st.festivalScene.run.snow ?? 0; if (snow.at(-1) !== n) snow.push(n); }
    // Alay: komşular arasında aynı aralık, kimse duraklamaz, tur başladığı yere döner
    const walkers = () => st.characters.filter((c) => sys.parts.get(c.id)?.line && sys.parts.get(c.id).held);
    fest.to(0.4 + 0.24 * 0.24);
    const lead = st.characters.find((c) => c.id === st.festivalScene.run.lead);
    const start = { x: lead.x, y: lead.y };
    const seen = new Set();
    let far = 0;
    for (let k = 0.3; k < 0.94; k += 0.02) { fest.calm(); fest.to(0.4 + 0.24 * k); far = Math.max(far, Math.hypot(lead.x - start.x, lead.y - start.y)); seen.add(`${lead.tileX},${lead.tileY}`); }
    const line = walkers().length;
    fest.to(0.4 + 0.24 * 0.97);
    return { snow, far, tiles: seen.size, line, home: Math.hypot(lead.x - start.x, lead.y - start.y), here: st.characters.filter((c) => c.task?.activity === 'festival').length };
  });
  await browser.close();
  all.push(...errors);
  check('54.2: kardan adam gövde, orta, baş, sonra havuç ve şapka sırasıyla yapılır', r && r.snow.join() === '0,1,2,3,4', JSON.stringify(r?.snow));
  check('54.2: fener alayı tek sıra sokaklarda dolanır ve başladığı yere döner', r && r.far > 100 && r.tiles > 15 && r.line >= r.here * 0.8 && r.home < 60, JSON.stringify(r));
}

/** Karşı karşıya düşen küsler oyunun sonunda barışır; kar yoksa saklambaç oynanır. */
async function peaceAndHide() {
  const { browser, page, errors } = await openTownPage();
  await festivalTown(page, { people: 24, venue: 'campfire', season });
  const r = await page.evaluate(async () => {
    const st = game.state;
    const sc = game.scenes.current;
    const F = await import('/src/systems/FestivalScene.js');
    const { chemistryOf } = await import('/src/systems/Chemistry.js');
    const S = await import('/src/systems/scenes/snowball.js').catch(() => null);
    if (!S) return null;
    sc.conflicts.tryReconcile = () => {}; // sohbetteki rastgele barışma karışmasın
    const list = st.characters.filter((c) => !c.isChild && !c.isElder && !['introvert', 'grumpy', 'glutton'].some((t) => c.traits.includes(t)));
    const [a, b] = list.filter((c) => c.partnerId === null || !list.slice(0, 2).some((o) => o.partnerId === c.id));
    a.partnerId = b.partnerId = null;
    chemistryOf(st, a, b);
    sc.relationships.set(a, b, -12);
    a.relationships[b.id].feud = b.relationships[a.id].feud = [st.totalMinutes - 3 * 1440];
    let peace = 0;
    game.events.on('relationship:reconciled', ({ a: x, b: y }) => { if ([x.id, y.id].sort().join() === [a.id, b.id].sort().join()) peace++; });
    const seeks = F.seeksPeace(st, a, b);
    let faced = false;
    for (let k = 0.1; k < 0.4; k += 0.02) { fest.calm(); fest.to(k); const [p, q] = [a, b].map((c) => sc.festivalScene.parts.get(c.id)); faced ||= Boolean(p?.wall && q?.wall && p.side !== q.side); }
    const mem = F.sceneMemory(st, a);
    // Kar yokken: aynı perde saklambaca döner (bu oyunda kışın yer hep karlıdır; kural işlevle denenir)
    const { SCENES } = await import('/src/data/festivalScenes.js');
    void SCENES;
    const snow = [7, 14, 21, 28].map((day) => S.hasSnow({ time: { day } }));
    return { seeks, faced, peace, mem, snow };
  });
  await browser.close();
  all.push(...errors);
  check('54.2: küsler kartopunda karşı karşıya düşer, araları soğumuşsa sonunda bir kez barışır; anısında yazar', r && r.seeks && r.faced && r.peace === 1 && /barıştı|seçildi|alayının/.test(r.mem ?? ''), JSON.stringify(r));
  const h = await playFestival({ people: 24, venue: 'fountain', season: 'summer' }, () => {
    // Yazın kış şenliğinin perdeleri: kar yok
    const st = window.game.state;
    st.events.festival.theme = st.seasonFestival.theme = 'winter';
    st.festivalScene = null;
  });
  all.push(...h.errors);
  check('54.2: kar yoksa kartopu yerine saklambaç: biri sayar, ötekiler saklanır, galip ilan edilir', h.acts.includes('snowball') && h.gest.snowball?.peek > 20 && !h.gest.snowball?.toss && h.stars === 1, JSON.stringify([h.acts, h.gest.snowball, h.stars]));
}

const jobs = [
  ...runs, parts, peaceAndHide,
  async () => { const r = await reloads({ people: 24, venue: 'campfire', season }, [0.12, 0.3, 0.365, 0.52, 0.8]); all.push(...r.errors); check('54.2: perdenin ortasında kaydet / yükle: aynı perde sürer; kardan adam küçülmez, galip ve sözler yinelenmez', r.ok, JSON.stringify(r)); },
  ...(FULL ? [false, true] : []).map((golden) => async () => { const r = await needsDiff({ people: 24, venue: golden ? 'fountain' : 'campfire', golden, season }); all.push(...r.errors); check(`54.2: ${golden ? 'panayır' : 'mevsim şenliği'} sonunda ortalama ihtiyaçlar eskisinden en çok 5 puan farklı`, Object.values(r.diff).every((v) => Math.abs(v) <= 5), JSON.stringify(r.diff)); }),
];
await Promise.all(Array.from({ length: 2 }, async () => { while (jobs.length) await jobs.shift()(); }));
process.exit(report(all) ? 0 : 1);
