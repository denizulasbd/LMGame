// Aşama 53.3 testi (düzeltme turu): Çiçek Şenliği gerçek, dolu kasabalarda (fixtures). Halay, çiçek verme ve dans oranları, görünürlük, tek
// bakışta görülme, yer yokluğundan kenarda kalan; dizi halayı; şenlik sürerken kurulan yapı.
// Kullanım: node tools/sim/tests/53.3-real-towns.mjs [--verbose]
import { createChecks, FULL } from '../lib.mjs';
import { festivalTown, openTownPage } from '../scene53.mjs';
import { measureTown, openTown, share, sum } from '../festival-probe.mjs';

const { results, report } = createChecks();
const all = [];
const check = (name, ok, detail = '') => results.push({ name, ok: Boolean(ok), detail });
const pc = (v) => `%${Math.round(v * 100)}`;

/** goal: kasabanın hedefi %60; rolü (huyu, yaşı, hâli) sahnede olmaya uygun kişi bundan azsa (tavan) o tavanın onda dokuzu. */
function judge(r, strict) {
  const tag = `${r.town} ${r.golden ? 'panayır' : 'mevsim şenliği'}`;
  all.push(...r.errors);
  const act = (key) => r.acts.find((a) => a.key === key);
  const goal = (snaps) => (strict ? 0.6 : Math.min(0.6, share(snaps, 'willing') * 0.9));
  const halay = act('halay').snaps;
  check(`53.3 ${tag}: halayda en az ${strict ? "%60" : "%60 ya da rol tavanı"}`, share(halay, 'halay') >= goal(halay), `${pc(share(halay, 'halay'))}, tavan ${pc(share(halay, 'willing'))}`);
  const end = act('finale')?.snaps;
  const give = end ? [end[0]] : act('give')?.snaps ?? [];
  const dance = end ? [end[2]] : act('couples')?.snaps ?? [];
  check(`53.3 ${tag}: çiçek veren, alan ya da gülüşen en az %60`, share(give, 'give') + (end ? share(give, 'dance') : 0) >= 0.6, pc(share(give, 'give')));
  check(`53.3 ${tag}: eşli dansta en az ${strict ? "%60" : "%60 ya da rol tavanı"}`, share(dance, 'dance') >= goal(dance), `${pc(share(dance, 'dance'))}, tavan ${pc(share(dance, 'willing'))}`);
  const big = [...halay, ...give, ...dance];
  check(`53.3 ${tag}: ana roldekilerin en az %85'i görünür, en az %80'i aynı 20 x 12 karoda; yersiz kalan en çok %5`, sum(big, 'main') > 40 && share(big, 'seen', 'main') >= 0.85 && share(big, 'window', 'main') >= 0.8 && share(big, 'noRoom') <= 0.05, `${pc(share(big, 'seen', 'main'))} görünür, ${pc(share(big, 'window', 'main'))} tek bakışta, yersiz ${pc(share(big, 'noRoom'))}, ana rol ${sum(big, 'main')}`);
  const race = act('race').snaps;
  check(`53.3 ${tag}: yarışta aynı anda en az üç yarışçı sahada; panayır dört, mevsim şenliği beş perde`, race.every((s) => s.running >= 3) && r.acts.length === (r.golden ? 4 : 5), `sahada ${race.map((s) => s.running).join('/')}, perde ${r.acts.length}`);
}

/** Dizi halayı (v40: çeşmenin çevresi banklarla dolu, halka sığmaz). */
async function rows() {
  const { browser, page, errors } = await openTownPage();
  await openTown(page, 'v40', false);
  const r = await page.evaluate(() => {
    const { game, probe } = window;
    const st = game.state;
    const sc = game.scenes.current;
    const sys = sc.festivalScene;
    if (!probe.acts().length) return { none: true };
    const a = probe.acts().find((x) => x.key === 'halay');
    probe.to(a.start + (a.end - a.start) * 0.35);
    const out = { rows: sys.stage.rings.filter((x) => x.row).length, apart: 0, unsync: 0, checked: 0, side: new Set(), beats: new Set(), leads: 0 };
    for (let i = 0; i < 900; i++) {
      game.update(1 / 60);
      for (const ring of sys.stage.rings) {
        if (!ring.row) continue;
        const row = ring.members.map((id) => (id && sys.parts.get(id)?.seated ? sc.world.getCharacter(id) : null));
        if (row[0]?.gesture === 'lead' && row[0].prop === 'mendil') out.leads++;
        out.side.add(Math.round(ring.shift ?? 0));
        row.forEach((c, k) => {
          const n = row[k + 1];
          if (!c || !n) return;
          out.checked++;
          if (Math.abs(n.x - c.x - 16) > 0.6 || n.y !== c.y || n.facing !== 'down') out.apart++;
          if (n.gesture !== 'halay' || !['halay', 'lead'].includes(c.gesture)) out.unsync++;
        });
      }
    }
    return { ...out, side: [...out.side], beats: undefined };
  });
  await browser.close();
  all.push(...errors);
  check('53.3: halka sığmayınca dizi halayı: başta mendilli halaybaşı, komşular el ele ve eş zamanlı, sağa sola gider', r.rows >= 1 && r.leads > 0 && r.checked > 500 && r.apart <= r.checked * 0.01 && r.unsync === 0 && r.side.length >= 3, JSON.stringify({ ...r, side: r.side }));
}

/** Şenlik sürerken halayın üstüne ev kurulur (yol karosuna yapı izni yoktur; sıkışık meydanın çimenlerinde denenir). */
async function built() {
  const { browser, page, errors } = await openTownPage();
  await festivalTown(page, { people: 60, venue: 'fountain', cramped: true });
  const r = await page.evaluate(() => {
    const { game, fest } = window;
    const st = game.state;
    const sc = game.scenes.current;
    const sys = sc.festivalScene;
    fest.calm();
    fest.to(0.45);
    const tilesOf = (x) => x.loop?.tiles ?? (x.row ? Array.from({ length: x.row.max }, (_, i) => ({ x: x.row.x + i, y: x.row.y })) : []);
    const mark = sys.stage;
    const halay = () => st.characters.filter((c) => c.gesture === 'halay' || c.gesture === 'lead').length;
    const before = halay();
    let site = null;
    for (const t of (mark?.rings ?? []).flatMap(tilesOf)) for (const [dx, dy] of [[0, 0], [-1, 0], [0, -1], [-1, -1]]) if (!site && sc.construction.checkPlacement('cabin', t.x + dx, t.y + dy).ok) site = sc.construction.placeSite('cabin', t.x + dx, t.y + dy).building ?? null;
    let worst = 0;
    const now = st.totalMinutes;
    while (st.totalMinutes < now + 40) {
      game.update(1 / 60);
      if (st.totalMinutes < now + 2) continue;
      worst = Math.max(worst, st.characters.filter((c) => c.visible && c.task?.activity === 'festival' && c.task.phase === 'perform' && !sys.parts.get(c.id)?.bench && !sc.world.map.isWalkable(c.tileX, c.tileY)).length);
    }
    const clash = (sys.stage?.rings ?? []).flatMap(tilesOf).some((t) => !sc.world.map.isWalkable(t.x, t.y));
    return { site: site?.type ?? null, fresh: sys.stage !== mark, worst, clash, before, after: halay(), act: sys.stage?.info.act.key };
  });
  await browser.close();
  all.push(...errors);
  check('53.3: şenlik sırasında halayın üstüne ev kurulursa sahne yeniden yerleşir, halay sürer, kimse yapıda kalmaz', r.site && r.fresh && r.worst === 0 && !r.clash && r.act === 'halay' && r.after >= r.before * 0.85, JSON.stringify(r));
}

// (57) hızlı kapıda iki kasaba (biri panayır, biri mevsim şenliği); öteki ikisi tam kapıda. v40'ın dizi halayı rows() ile her zaman denetlenir
const [a, c, b, d] = await Promise.all([measureTown('v42', true), measureTown('v42-takvim', false), ...(FULL ? [measureTown('v42-asama34.1', false), measureTown('v40', true)] : [])]);
judge(a, true);
if (b) judge(b, false); // (55) v42-asama34.1 rol tavanı zaten %60; tek kişi yorulup ayrılınca sabit %60 tutmadığı için tavan*0,9 kuralı kullanılır
judge(c, false);
if (d) judge(d, false);
await Promise.all([rows(), built()]);
const ok = report(all);
process.exit(ok ? 0 : 1);
