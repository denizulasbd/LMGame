// Aşama 58.1 testi: dört şenlik oyunu (ve kışın saklambaç), üç yapay oyuncu (iyi, orta, hiç basmayan), gerçek olaylarla. Her oyun biter;
// iyi oyuncunun sonucu hiç basmayandan belirgin biçimde iyidir; oyundaki galip haritada, günlükte ve Yıllık'ta yazan galiple aynıdır.
// Kullanım: node tools/sim/tests/58.1-four-games.mjs [--verbose]
import { createChecks, FULL } from '../lib.mjs';
import { openFestival, clickJoin, runUntilOpen, runUntilStar, playBot, inputs } from '../minigame-lib.mjs';

const { results, report } = createChecks();
const all = [];
const check = (name, ok, detail = '') => results.push({ name, ok: Boolean(ok), detail });

const GAMES = {
  cicek: { season: 'spring', key: 'flower', title: 'çiçek yarışı' },
  halat: { season: 'summer', key: 'tug', title: 'halat çekme', touch: true },
  kabak: { season: 'autumn', key: 'pumpkin', title: 'kabak yarışı' },
  kartopu: { season: 'winter', key: 'snowball', title: 'kartopu', touch: true },
  // Kar yoksa saklambaç: kural 54.2'deki gibi (yazın kış şenliği perdeleriyle) denenir
  saklambac: { season: 'summer', key: 'snowball', title: 'saklambaç', hide: true },
};

async function play(id, level) {
  const G = GAMES[id];
  const o = await openFestival({ season: G.season, people: 22 });
  const { page } = o;
  if (G.hide) {
    await page.evaluate(() => {
      const st = window.game.state;
      st.events.festival.theme = st.seasonFestival.theme = 'winter';
      st.festivalScene = null;
      for (let i = 0; i < 3; i++) { game.update(1 / 60); game.ui.render(); }
    });
  }
  await clickJoin(page);
  const opened = await runUntilOpen(page);
  const session = await page.evaluate(() => { const s = game.scenes.current.minigame.session; return s && { key: s.key, mode: s.mode ?? null, helped: s.helped }; });
  let out = { opened, session };
  if (opened) {
    const r = await playBot(page, session.key, level, { input: await inputs(page, G.touch ? 'touch' : 'mouse') });
    await page.locator('.minigame-skip').click();
    const star = await runUntilStar(page);
    const seen = await page.evaluate(async (w) => {
      const { SCENE_STARS, familyOf } = await import('/src/data/festivalScenes.js');
      const st = game.state;
      const family = familyOf(st.festivalScene.run.k);
      const name = st.characters.find((c) => c.id === w)?.name;
      return {
        name,
        journal: st.journal.slice(-12).map((e) => e.text ?? e).filter((t) => t.includes(name)),
        yearbook: st.yearbook?.cur?.names?.[SCENE_STARS[family].names] ?? [],
        open: Boolean(game.scenes.current.minigame.session),
      };
    }, r.play?.w ?? -1);
    out = { ...out, ...r, star, ...seen };
  }
  await o.browser.close();
  all.push(...o.errors);
  return out;
}

const out = {};
await Promise.all(Object.keys(GAMES).map(async (id) => {
  out[id] = {};
  for (const level of ['good', 'mid', 'none']) out[id][level] = await play(id, level);
}));

for (const [id, G] of Object.entries(GAMES)) {
  const r = out[id];
  const list = Object.values(r);
  check(`58.1 ${G.title}: üç oyuncuyla da açılır ve biter, sonuç cümlesi ve tepkiler görünür`,
    list.every((x) => x.opened && x.session.key === G.key && (!G.hide || x.session.mode === 'hide') && x.phase === 'tell' && x.play && x.tell.length > 20 && x.reactions.length >= 2 && !x.open),
    JSON.stringify(list.map((x) => [x.opened, x.phase, x.tell, x.reactions?.length])));
  check(`58.1 ${G.title}: oyundaki galip haritada, günlükte ve Yıllık'ta aynı`,
    list.every((x) => x.star?.id === x.play?.w && x.star.n === x.name && x.journal.length && x.yearbook.includes(x.name) && x.tell.includes(x.name)),
    JSON.stringify(list.map((x) => [x.play?.w, x.star?.n, x.name, x.journal?.at(-1), x.yearbook, x.tell])));
  const { good, none } = r;
  const better = {
    flower: () => good.play.w === good.play.h && none.play.w !== none.play.h,
    tug: () => good.play.m.includes(good.play.w) && !none.play.m.includes(none.play.w),
    pumpkin: () => good.play.g === 2 && none.play.g === 0 && good.tell !== none.tell,
    snowball: () => (G.hide ? good.play.g === 2 && none.play.g === 0 : good.play.w === good.play.h && none.play.w !== none.play.h),
  }[G.key];
  check(`58.1 ${G.title}: iyi oyuncunun sonucu hiç basmayandan belirgin iyi; hiç basmayan da sıcak bir son görür`,
    good.play && none.play && better() && good.play.g === 2 && none.play.g === 0 && none.tell.length > 20,
    JSON.stringify({ good: [good.play, good.tell], mid: [r.mid.play, r.mid.tell], none: [none.play, none.tell] }));
}
check('58.1: sayfa hatası ve uyarı yok', all.length === 0, all.slice(0, 3).join(' | '));
if (FULL) console.log(JSON.stringify(out, null, 1));
process.exit(report(all) ? 0 : 1);
