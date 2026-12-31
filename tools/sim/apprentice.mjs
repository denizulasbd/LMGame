// (32.4 / 56) Çırak telafisi ölçümünün tek bir koşusu: aynı kurulum, bir mesai günü; öğrenci çırak ya da öğrenci olmayan çırak.
// 32.4-university.mjs (hızlı kapı, üç tohum) ve apprentice-ratio.mjs (--full, 26 tohum) kullanır.
import { openGame } from './lib.mjs';

export async function apprenticeDay(student, life, errors) {
  const { browser, page } = await openGame({ seed: 5, life });
  page.on('pageerror', (e) => errors.push(String(e)));
  const r = await page.evaluate(async (student) => {
    window.__perAge = (await import('/src/data/lifeStages.js')).AGING.daysPerAge; // (42.0)
    const st = game.state;
    const sc = game.scenes.current;
    sim.give({ wood: 999, stone: 999, food: 900, gold: 3000, iron: 300, wool: 300 });
    st.town.tier = 4;
    for (let i = 0; i < 3; i++) sim.place('cabin');
    sc.population.welcomeNewcomers(4);
    sim.place('university');
    const hut = sim.place('healerHut');
    const ad = st.characters.filter((c) => !c.isChild && !c.role).sort((a, b) => a.id - b.id);
    const y = ad[0];
    const m = ad[1];
    m.workplaceId = hut.id;
    m.skills.herbalism = 2000;
    y.lifeStage = 'youth';
    y.age = 19; y.ageInDays = 19 * window.__perAge + 1; // (33.0) gençliğin başı: kabul için en az 6 gün kalmalı (42.0: 4 -> AGING.daysPerAge)
    y.educated = true;
    y.apprenticeship = { masterId: m.id, profession: 'healerHut', buildingId: hut.id, progress: 0, since: 0, crafted: 0 };
    if (student) sc.university.newDay();
    while (st.time.hour < 18) sim.step(15);
    return { gain: y.apprenticeship?.progress ?? -1, student: Boolean(y.higherStudy), lectured: y.higherStudy?.today ?? 0 };
  }, student);
  await browser.close();
  return r;
}

/** Verilen hayat tohumlarında iki çırağı da koşar; toplam öğrenci / öteki oranını döndürür. */
export async function measureApprentices(lives, errors) {
  const runs = [];
  for (const life of lives) runs.push({ life, plain: await apprenticeDay(false, life, errors), stud: await apprenticeDay(true, life, errors) });
  const sum = (k) => runs.reduce((t, r) => t + r[k].gain, 0);
  const ratio = sum('stud') / sum('plain');
  const each = runs.map((r) => (r.stud.gain / r.plain.gain).toFixed(2));
  return {
    ratio,
    works: runs.every((r) => r.plain.gain > 0 && r.stud.gain > 0 && r.stud.student && r.stud.lectured >= 60),
    detail: `${sum('stud').toFixed(2)} / ${sum('plain').toFixed(2)} = ${ratio.toFixed(3)} · ${lives.length} tohum · tek tohum oranı ${Math.min(...each)}–${Math.max(...each)} · en az ders ${Math.min(...runs.map((r) => r.stud.lectured))} dk`,
  };
}
