// Aşama 54.1 testi: güz şenliği (Büyük Hasat Bayramı / Hasat Bayramı). Yılın Kabağı, harman dansı, uzun sofra (vefat edenler için susulan an).
// Kullanım: node tools/sim/tests/54.1-autumn.mjs [--verbose]
import { createChecks, FULL } from '../lib.mjs';
import { festivalTown, openTownPage } from '../scene53.mjs';
import { playFestival, crowds, judgeRun, needsDiff, reloads, mourn } from '../scene54.mjs';

const { results, report } = createChecks();
const all = [];
const check = (name, ok, detail = '') => results.push({ name, ok: Boolean(ok), detail });
const PLAN = ['harvestGather', 'pumpkin', 'harman', 'feast'];
const season = 'autumn';

const runs = crowds('fountain').map((o) => async () => {
  const r = await playFestival({ ...o, season }, o.people > 3 ? mourn : null);
  all.push(...r.errors);
  judgeRun(check, '54.1', o, r, PLAN);
  if (o.people < 12) return;
  const g = r.gest;
  check(`54.1: ${o.people} kişi: kabaklar taşınır (en büyüğü iki kişiyle), bilge bakar, sahada en az 4 kişi; harmanda ortaya çıkılır; kadehler kalkar`, g.pumpkin?.carry > 0 && g.pumpkin?.duo > 0 && g.pumpkin?.think > 0 && r.field.pumpkin >= 4 && g.harman?.solo > 3 && g.harman?.stomp > 50 && g.feast?.toast > 10, JSON.stringify([r.field, g.pumpkin, g.harman, g.feast]));
  check(`54.1: ${o.people} kişi: yaslı sakin eğlenceye katılmaz`, r.mourner === 0, r.mourner);
});

/** Sofrada o yıl vefat eden varsa susulur; yoksa susulmaz. Yarışmada en iri kabaklar çiftçilerin. */
async function table() {
  const run = async (lost) => {
    const { browser, page, errors } = await openTownPage();
    await festivalTown(page, { people: 24, season });
    const r = await page.evaluate(async (lost) => {
      const st = game.state;
      st.yearbook.cur.names.d = lost ? ['Hatice'] : [];
      const G = await import('/src/systems/FestivalGames.js').catch(() => null);
      if (!G) return null;
      const [a, b] = st.characters.filter((c) => !c.isChild && !c.isElder);
      const small = G.pumpkinSize(st, a);
      a.skills.farming = 3000;
      const big = G.pumpkinSize(st, a);
      a.skills.farming = 0;
      void b;
      fest.calm();
      fest.to(0.68 + 0.32 * 0.55);
      const count = (k) => st.characters.filter((c) => c.gesture === k).length;
      const out = { small, big, bow: count('bow'), at: st.characters.filter((c) => c.task?.activity === 'festival').length, say: st.characters.filter((c) => c.speech?.scene).map((c) => c.speech.text) };
      fest.to(0.68 + 0.32 * 0.75);
      return { ...out, toast: count('toast'), faces: new Set(st.characters.filter((c) => c.gesture === 'toast').map((c) => c.facing)).size };
    }, lost);
    await browser.close();
    all.push(...errors);
    return r;
  };
  const [with1, none] = await Promise.all([run(true), run(false)]);
  check('54.1: uzun sofrada iki sıra karşılıklı durulur, hep birlikte kadeh kaldırılır; o yıl vefat eden varsa bir an susulur', with1 && with1.bow >= with1.at * 0.7 && none.bow === 0 && with1.toast >= with1.at * 0.7 && with1.faces >= 2, JSON.stringify([with1, none]));
  check('54.1: çiftçiliği ilerleyenin kabağı daha büyüktür', with1 && with1.big > with1.small, `${with1?.small} → ${with1?.big}`);
}

const jobs = [
  ...runs, table,
  async () => { const r = await reloads({ people: 24, season }, [0.2, 0.32, 0.5, 0.85]); all.push(...r.errors); check('54.1: perdenin ortasında kaydet / yükle: aynı perde sürer; galip ve sözler yinelenmez', r.ok, JSON.stringify(r)); },
  ...(FULL ? [false, true] : []).map((golden) => async () => { const r = await needsDiff({ people: 24, golden, season }); all.push(...r.errors); check(`54.1: ${golden ? 'panayır' : 'mevsim şenliği'} sonunda ortalama ihtiyaçlar eskisinden en çok 5 puan farklı`, Object.values(r.diff).every((v) => Math.abs(v) <= 5), JSON.stringify(r.diff)); }),
];
await Promise.all(Array.from({ length: 2 }, async () => { while (jobs.length) await jobs.shift()(); }));
process.exit(report(all) ? 0 : 1);
