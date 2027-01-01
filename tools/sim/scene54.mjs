// (54) Yaz, güz ve kış şenliği testlerinin ortak denetimleri: şenliği baştan sona oynatır, her perdede kimin ne yaptığını ve kuralları sayar.
// 54.0-summer, 54.1-autumn ve 54.2-winter testleri kullanır; kurulum scene53.mjs'tedir.
import { FULL } from './lib.mjs';
import { festivalTown, openTownPage } from './scene53.mjs';

/** Perdenin işi sayılan hareketler (festival-probe.mjs'teki WORK ile aynı anlamda). */
const WORK = {
  sunGather: 'wave fan laugh bend clap splash cheer', fishing: 'cheer clap wave fan', tug: 'pull strain grip tumble sitlaugh cheer clap laugh wave', lantern: 'lantern', horon: 'horon wave',
  harvestGather: 'wave sip laugh bend cheer sitlaugh clap', pumpkin: 'carry duo bend think clap laugh wave cheer', harman: 'stomp solo cheer', feast: 'toast sip hold laugh bow wave clap',
  snowman: 'roll bend duo clap adorn laugh cheer', snowball: 'bend windup toss brush cheer laugh clap wave peek give', parade: 'lampwalk lantern', fireside: 'sway snugL snugR wave clap hold give',
};

/** Şenliği baştan sona oynatır. prepare: başlamadan önce sayfada çalışan işlev. */
export async function playFestival(opts, prepare = null) {
  const { browser, page, errors } = await openTownPage();
  const info = await festivalTown(page, opts);
  if (prepare) await page.evaluate(prepare);
  const out = await page.evaluate((WORK) => {
    const { game, fest } = window;
    const st = game.state;
    const sc = game.scenes.current;
    const { world } = sc;
    const sys = sc.festivalScene;
    const r = { acts: [], work: {}, field: {}, gest: {}, blocked: 0, twice: 0, said: {}, speeches: 0, mourner: 0, mournerLit: 0, stars: 0, props: [], draws: 0 };
    game.events.on('festival:star', () => r.stars++);
    const drawn = new Set();
    const mourners = new Set(window.__mourners ?? []);
    for (let i = 0; i < 60000 && st.events.festival.active; i++) {
      game.update(1 / 60);
      const { stage } = sys;
      if (!stage) continue;
      const { key } = stage.info.act;
      if (r.acts.at(-1) !== key) r.acts.push(key);
      for (const c of st.characters) {
        const s = c.speech;
        if (!s?.scene || s.counted) continue;
        s.counted = true;
        r.speeches++;
        const k = `${key}:${s.text}`;
        r.said[k] = (r.said[k] ?? 0) + 1;
        if (r.said[k] > 1) r.twice++;
      }
      if (i % 6) continue;
      if (i % 60 === 0) fest.calm();
      if (i % 48 === 0) { fest.center(3); game.render(0); r.draws++; }
      const { t } = stage.info;
      const here = st.characters.filter((c) => c.task?.activity === 'festival' && c.task.phase === 'perform');
      let field = 0;
      let doing = 0;
      let fit = 0;
      const own = new Set((WORK[key] ?? '').split(' '));
      for (const c of here) {
        const part = sys.parts.get(c.id);
        if (!world.map.isWalkable(c.tileX, c.tileY) && !part?.bench) { r.blocked++; r.blockedAt ??= `${key}/${part?.role}`; }
        if (c.gesture) (r.gest[key] ??= {})[c.gesture] = (r.gest[key][c.gesture] ?? 0) + 1;
        if (mourners.has(c.id)) { if (c.gesture === 'lantern' || c.gesture === 'lampwalk') r.mournerLit++; else if (c.gesture) r.mourner++; }
        if (['puller', 'angler', 'grower', 'helper', 'thrower', 'hider', 'seeker'].includes(part?.role) || part?.judge) field++;
        if (['edge', 'grumpy', 'bench', 'sad', 'tired', 'still', 'table'].includes(part?.role)) continue;
        fit++;
        if (own.has(c.gesture) || c.pose === 'fish' || c.pose === 'sit') doing++;
      }
      if (t > 0.4 && t < 0.7) {
        const w = (r.work[key] ??= [0, 0]);
        w[0] += doing;
        w[1] += fit;
        r.field[key] = Math.min(r.field[key] ?? 99, field);
      }
    }
    const past = st.festivalScene?.past?.at(-1) ?? null;
    return { ...r, said: undefined, props: [...drawn], past, over: !st.events.festival.active, left: st.characters.filter((c) => (c.task?.activity !== 'festival' && (c.gesture || c.tool === 'rod')) || c.starCrown).length };
  }, WORK);
  await browser.close();
  return { ...info, ...out, errors };
}

/** Dört nüfus ve sıkışık meydan: [{ people, cramped?, golden, venue }]. */
// (57) 60 kişilik ve 3 kişilik kasaba tam kapıda; hızlı kapıda mevsim şenliği (12) ve sıkışık panayır (37)
export const crowds = (venue) => [
  { people: 60, golden: false, venue }, { people: 37, golden: true, cramped: true, venue: 'fountain' },
  { people: 12, golden: false, venue }, { people: 3, golden: true, venue: 'fountain' },
].filter((c) => FULL || c.people === 12 || c.people === 37);

/** Ortak denetimler (ilk perdede kalabalık daha yoldadır: eşik yarı): perdeler sırayla, iş yapılıyor, kimse yapıda / suda değil, söz yinelenmiyor, sahne toplanıyor. */
export function judgeRun(check, tag, o, r, plan) {
  const name = `${tag}: ${o.people} kişi${o.cramped ? ' (sıkışık)' : ''}, ${o.golden ? 'panayır' : 'mevsim şenliği'}`;
  check(`${name}: perdeler sırayla gelir, galip bir kez ilan edilir, sonunda sahne toplanır`, r.acts.join() === plan.join() && r.over && r.stars === 1 && r.past?.star && r.left === 0, `${r.venue} ${r.acts.join()} galip ${r.stars} ${JSON.stringify(r.past)} kalan ${r.left}`);
  const lazy = Object.entries(r.work).filter(([k, [a, b]]) => b > 0 && a / b < (k === plan[0] || o.people < 12 ? 0.5 : 0.8)).map(([k, [a, b]]) => `${k} ${a}/${b}`);
  check(`${name}: her perdede roldekiler perdenin işini yapar; kimse yapıya ya da suya girmez, söz yinelenmez`, !lazy.length && r.blocked === 0 && r.twice === 0 && (o.people < 12 || r.speeches >= 8), `az iş: ${lazy.join(' ') || 'yok'}; kapalı ${r.blocked} ${r.blockedAt ?? ''}, tekrar ${r.twice}, söz ${r.speeches}`);
}

/** Aynı kasaba, sahne açık ve kapalı: şenlik sonunda ortalama ihtiyaç farkları { ad: fark }. */
export async function needsDiff(opts) {
  const day = async (scene) => {
    const { browser, page, errors } = await openTownPage({ fresh: true });
    await festivalTown(page, opts);
    const out = await page.evaluate((scene) => {
      const { game } = window;
      const st = game.state;
      const sc = game.scenes.current;
      if (!scene) {
        sc.festivalScene.update = () => {};
        sc.world.festivalScene = null;
        st.festivalScene = null;
      }
      for (const c of st.characters) { sc.behavior.endTask(c); c.speech = null; c.needs.fun = 45; c.needs.social = 30; }
      for (let i = 0; i < 9000 && st.events.festival.active; i++) game.update(1 / 60);
      const mean = (k) => st.characters.reduce((n, c) => n + c.needs[k], 0) / st.characters.length;
      return { keyif: mean('fun'), sosyallik: mean('social'), enerji: mean('energy'), tokluk: mean('hunger') };
    }, scene);
    await browser.close();
    return { out, errors };
  };
  const [on, off] = await Promise.all([day(true), day(false)]);
  return { diff: Object.fromEntries(Object.keys(on.out).map((k) => [k, Math.round((on.out[k] - off.out[k]) * 10) / 10])), errors: [...on.errors, ...off.errors] };
}

/** Perdelerin ortasında kaydet / yükle: aynı perde sürer, sonuç ve sözler yinelenmez. shares: şenliğin payları. */
export async function reloads(opts, shares) {
  const { browser, page, errors } = await openTownPage();
  await festivalTown(page, opts);
  const out = await page.evaluate(async (shares) => {
    const { game, fest } = window;
    const { CONFIG } = await import('/src/config.js');
    let stars = 0;
    game.events.on('festival:star', () => stars++);
    const list = [];
    if (!game.state.festivalScene?.run) return { list, stars }; // perdesiz şenlik (54'ten önceki kod)
    const text = (run) => JSON.stringify(Object.entries(run).sort(([a], [b]) => (a < b ? -1 : 1))); // alan sırası önemsiz
    for (const share of shares) {
      fest.calm();
      fest.to(share);
      const act = () => game.scenes.current.festivalScene.stage?.info.act.key;
      const key = act();
      const before = structuredClone(game.state.festivalScene.run);
      const snap = { ...game.scenes.current.saves.snapshot(), version: CONFIG.SAVE_VERSION, savedAt: Date.now() };
      localStorage.setItem('lmgame.save.v2', JSON.stringify(snap));
      game.events.emit('ui:load');
      Object.assign(game.state.time, { paused: false, speed: 4 });
      game.state.dilemma.nextDay = 1e6;
      const same = text(game.state.festivalScene.run) === text(before);
      for (let i = 0; i < 60; i++) game.update(1 / 60);
      const now = game.state.festivalScene.run;
      list.push({ share, key, same, back: act() === key || share > 0.9, here: game.state.characters.filter((c) => c.task?.activity === 'festival').length, star: !before.star || JSON.stringify(now.star) === JSON.stringify(before.star), snow: (now.snow ?? 0) >= (before.snow ?? 0), said: new Set(now.said[1]).size === now.said[1].length });
    }
    return { list, stars };
  }, shares);
  await browser.close();
  return { ...out, errors, ok: out.stars === 1 && out.list.length === shares.length && out.list.every((x) => x.same && x.back && x.star && x.snow && x.said && x.here > 8) };
}

/** Sayfada: ilk üç yetişkini (içe kapanık olmayan) yaslı yapar; playFestival'in prepare'i. */
export const mourn = async () => {
  const { addMoodlet, recomputeMood } = await import('/src/systems/Moodlets.js');
  const st = window.game.state;
  const list = st.characters.filter((c) => !c.isChild && !c.traits.includes('introvert')).slice(0, 3);
  for (const c of list) { addMoodlet(c, 'mourning', st.totalMinutes, {}); recomputeMood(c); }
  window.__mourners = list.map((c) => c.id);
};
