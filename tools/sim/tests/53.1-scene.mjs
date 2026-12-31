// Aşama 53.1 testi: şenlik sahnesinin düzeni. 3 / 12 / 37 / 60 kişi; çeşme, kamp ateşi, han; Altın Çağ öncesi ve sonrası. Halka döner, kimse
// suya / yapıya girmez, küsler yan yana gelmez, yaslı dans etmez, içine kapanık ortaya girmez, söz baloncukları örtüşmez.
// Kullanım: node tools/sim/tests/53.1-scene.mjs [--verbose]
import { createChecks, FULL } from '../lib.mjs';
import { festivalTown, openTownPage } from '../scene53.mjs';

const { results, report } = createChecks();
const all = [];
const check = (name, ok, detail = '') => results.push({ name, ok: Boolean(ok), detail });

/** Bir şenliği baştan sona oynatır; her birkaç adımda sahne kurallarını denetler. */
async function play(opts, prepare = null) {
  const { browser, page, errors } = await openTownPage();
  const info = await festivalTown(page, opts);
  if (prepare) await page.evaluate(prepare);
  const out = await page.evaluate(() => {
    const { game, fest } = window;
    const st = game.state;
    const world = game.scenes.current.world;
    const sys = game.scenes.current.festivalScene;
    const r = { acts: [], blocked: 0, sameTile: 0, far: [], turn: 0, shift: 0, rows: 0, rowMove: 0, unsync: 0, odds: 0, oddsNear: 0, mourner: 0, shyInside: 0, samples: 0, halaySamples: 0, overlap: 0, speeches: 0, most: 0, rings: 0, said: {}, twice: 0, ringPeople: 0 };
    let lastAngle = null;
    let lastAct = null;
    let saying = new Set();
    game.scenes.current.camera.zoom = 3;
    for (let i = 0; i < 60000 && st.events.festival.active; i++) {
      game.update(1 / 60);
      const stage = sys.stage;
      if (!stage) continue;
      const act = stage.info.act.key;
      if (act !== lastAct) { r.acts.push(act); lastAct = act; lastAngle = null; }
      for (const c of st.characters) {
        const s = c.speech;
        if (!s?.scene || s.counted) continue;
        s.counted = true;
        r.speeches++;
        const key = `${act}:${s.text}`;
        r.said[key] = (r.said[key] ?? 0) + 1;
        if (r.said[key] > 1) r.twice++;
      }
      if (i % 6) continue;
      r.samples++;
      if (i % 60 === 0) fest.calm();
      const at = st.characters.filter((c) => c.task?.activity === 'festival' && c.task.phase === 'perform');
      for (const c of at) {
        const part = sys.parts.get(c.id);
        if (!world.map.isWalkable(c.tileX, c.tileY) && !part?.bench) r.blocked++;
        if (c.mood.grief && c.gesture) r.mourner++;
        if (part?.ring?.loop && c.traits.includes('introvert')) r.shyInside++;
        if (part?.pair?.dancing && (act === 'couples' || act === 'finale') && c.traits.includes('introvert')) r.shyInside++;
      }
      if (act === 'halay' && stage.rings) {
        r.halaySamples++;
        r.rings = Math.max(r.rings, stage.rings.filter((x) => x.members.some(Boolean)).length);
        const tiles = new Set();
        let held = 0;
        for (const ring of stage.rings) {
          const row = ring.members.map((id) => (id && sys.parts.get(id)?.seated ? world.getCharacter(id) : null));
          row.forEach((c, k) => {
            if (!c) return;
            held++;
            const key = `${c.tileX},${c.tileY}`;
            if (tiles.has(key)) r.sameTile++;
            tiles.add(key);
            const n = row[k + 1];
            if (!n) return;
            if (ring.shift > 1) { const d = Math.hypot(c.x - n.x, c.y - n.y); if (d < 10 || d > 24) r.far.push(Math.round(d)); }
            // Dizide el ele ve eş zamanlı: aynı sırada, tam bir karo arayla, aynı karede
            if (ring.row && (Math.abs(n.x - c.x - 16) > 0.6 || n.y !== c.y || (c.gesture !== 'halay' && c.gesture !== 'lead') || n.gesture !== 'halay' || c.facing !== 'down')) r.unsync++;
            if (window.__odds?.has(`${c.id}-${n.id}`) || window.__odds?.has(`${n.id}-${c.id}`)) r.odds++;
          });
          if (ring.row) {
            r.rows++;
            r.rowMove = Math.max(r.rowMove, Math.abs(ring.shift ?? 0));
            continue;
          }
          r.shift = Math.max(r.shift, ring.shift ?? 0);
          const head = row[0];
          if (head && ring === stage.rings[0] && ring.shift > 0.5) {
            const a = Math.atan2(head.y - ring.loop.cy, head.x - ring.loop.cx);
            if (lastAngle !== null) { let d = a - lastAngle; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; r.turn += d; }
            lastAngle = a;
          }
        }
        r.ringPeople = Math.max(r.ringPeople, held);
      }
      // (f) küsler: duran seyircilerde de aralarında mesafe
      if (window.__oddsPair) {
        const [a, b] = window.__oddsPair.map((id) => world.getCharacter(id));
        if (a.task?.phase === 'perform' && b.task?.phase === 'perform' && !a.waypoints && !b.waypoints && act !== 'give' && act !== 'finale' && Math.hypot(a.x - b.x, a.y - b.y) < 20) { r.oddsNear++; r.oddsAt = [act, sys.parts.get(a.id)?.role, sys.parts.get(b.id)?.role].join('/'); }
      }
      // (g) gerçek çizim: görünen sözler örtüşmez
      if (i % 24 === 0) {
        fest.center(3);
        game.render(0);
        const L = game.scenes.current.expression.layout;
        const q = [];
        for (let k = 0; k < L.count; k++) q.push([...L.rects.slice(k * 4, k * 4 + 4)]);
        r.most = Math.max(r.most, L.shown);
        for (let a = 0; a < q.length; a++) for (let b = a + 1; b < q.length; b++) if (q[a][0] < q[b][0] + q[b][2] && q[a][0] + q[a][2] > q[b][0] && q[a][1] < q[b][1] + q[b][3] && q[a][1] + q[a][3] > q[b][1]) r.overlap++;
      }
    }
    const past = st.festivalScene?.past?.at(-1) ?? null;
    return { ...r, said: undefined, past, over: !st.events.festival.active, gestureLeft: st.characters.filter((c) => (c.task?.activity !== 'festival' && c.gesture) || c.starCrown || c.flowerCrown).length };
  });
  await browser.close();
  all.push(...errors);
  return { ...info, ...out };
}

const cases = [];
for (const people of [3, 12, 37, 60]) ['fountain', 'campfire', 'inn'].forEach((venue, k) => cases.push({ people, venue, golden: (k + people) % 2 === 0 }));
// Dolu kasabalardaki gibi dar meydan (bank, saksı, 3-4 karo ötede evler)
for (const people of [12, 37, 60]) cases.push({ people, venue: 'fountain', golden: people === 37, cramped: true });
// (57) hızlı kapıda her kalabalık, her yer ve sıkışık meydan birer kez; 15 birleşimin tümü tam kapıda
const QUICK = ['3 fountain', '12 campfire', '37 inn', '60 fountain', '37 fountain dar'];
const queue = cases.filter((c) => FULL || QUICK.includes(`${c.people} ${c.venue}${c.cramped ? ' dar' : ''}`)).sort((a, b) => b.people - a.people);
await Promise.all(Array.from({ length: 4 }, async () => {
  while (queue.length) {
    const o = queue.shift();
    const r = await play(o);
    const name = `${o.people} kişi, ${o.venue}${o.cramped ? ' (sıkışık)' : ''}, ${o.golden ? 'panayır' : 'mevsim şenliği'}`;
    const plan = o.golden ? ['dört', 'gather,race,halay,finale'] : ['beş', 'gather,race,halay,give,couples']; // (düzeltme turu) panayır dört perde
    check(`53.1: ${name}: ${plan[0]} perde sırayla, sonunda sahne toplanır`, r.venue === o.venue && r.acts.join() === plan[1] && r.over && r.past?.star && r.past?.lead && r.gestureLeft === 0, `${r.venue} ${r.acts.join()} ${JSON.stringify(r.past)}`);
    check(`53.1: ${name}: halka döner, komşular el ele mesafesinde, kimse yapıya / suya girmez, aynı karoda iki kişi yok`, r.blocked === 0 && r.sameTile === 0 && r.far.length <= r.halaySamples * 0.02 && ((r.turn < 0 && r.shift >= 1.5) || r.rowMove >= 0.9) && r.unsync <= r.halaySamples * 0.02 && r.ringPeople >= Math.min(2, o.people - 1), `kapalı ${r.blocked}, aynı karo ${r.sameTile}, uzak ${r.far.length}/${r.halaySamples} (${r.far.slice(0, 5)}), dönüş ${r.shift.toFixed(1)} karo / ${r.turn.toFixed(1)} radyan, dizi ${r.rows} / ${r.rowMove.toFixed(1)} karo, uyumsuz ${r.unsync}, halkada ${r.ringPeople}`);
    check(`53.1: ${name}: içine kapanık ortaya girmez; sözler örtüşmez, tekrarlanmaz ve en çok beş tanedir`, r.shyInside === 0 && r.overlap === 0 && r.most <= 5 && r.twice === 0 && (o.people < 12 || r.speeches >= 8), `ortada ${r.shyInside}, örtüşme ${r.overlap}, en çok ${r.most}, söz ${r.speeches}, tekrar ${r.twice}`);
    if (o.people === 60) check(`53.1: ${name}: ikinci halka ya da dizi kurulur`, r.rings >= 2 && r.ringPeople >= 25, `${r.rings} halka, ${r.ringPeople} kişi`);
  }
}));

// Yas ve küslük: 24 kişi, üç yaslı; altı küs çift
const sore = await play({ people: 24, venue: 'fountain', golden: false }, async () => {
  const { addMoodlet, recomputeMood } = await import('/src/systems/Moodlets.js');
  const st = game.state;
  const sc = game.scenes.current;
  const list = st.characters.filter((c) => !c.isChild && !c.traits.includes('introvert'));
  for (const c of list.slice(0, 3)) { addMoodlet(c, 'mourning', st.totalMinutes, {}); recomputeMood(c); }
  window.__odds = new Set();
  const rest = list.slice(3);
  for (let i = 0; i + 1 < rest.length && i < 12; i += 2) {
    const [a, b] = [rest[i], rest[i + 1]];
    if (a.partnerId === b.id) a.partnerId = b.partnerId = null;
    sc.relationships.get(a, b);
    sc.relationships.set(a, b, -45);
    const { chemistryOf } = await import('/src/systems/Chemistry.js');
    chemistryOf(st, a, b);
    a.relationships[b.id].feud = [st.totalMinutes - 5];
    b.relationships[a.id].feud = [st.totalMinutes - 5];
    window.__odds.add(`${a.id}-${b.id}`);
    window.__oddsPair ??= [a.id, b.id];
  }
  window.__mourners = list.slice(0, 3).map((c) => c.id);
});
check('53.1: yaslı sakin dans etmez, sevinmez; küsler halkada komşu olmaz, yan yana durmaz', sore.mourner === 0 && sore.odds === 0 && sore.oddsNear <= sore.samples * 0.02 && sore.ringPeople > 5, `yas ${sore.mourner}, komşu ${sore.odds}, yakın ${sore.oddsNear}/${sore.samples} ${sore.oddsAt ?? ''}, halkada ${sore.ringPeople}`);
const ok = report(all);
process.exit(ok ? 0 : 1);
