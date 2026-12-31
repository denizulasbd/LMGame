// Aşama 54.0 testi: yaz şenliği (Güneş ve Nehir Panayırı / Yaz Güneşi Şenliği). Balık yarışı, halat çekme, gün batımında fener anı, horon;
// huysuzların halaya sonradan katılması ve akşam sahnesinin ışığı.
// Kullanım: node tools/sim/tests/54.0-summer.mjs [--verbose]   Eski kodda perde denetimleri düşer: LMGAME_URL=<eski sunucu> ...
import { createChecks, FULL } from '../lib.mjs';
import { festivalTown, openTownPage } from '../scene53.mjs';
import { playFestival, crowds, judgeRun, needsDiff, reloads, mourn } from '../scene54.mjs';

const { results, report } = createChecks();
const all = [];
const check = (name, ok, detail = '') => results.push({ name, ok: Boolean(ok), detail });
const LONG = ['sunGather', 'fishing', 'tug', 'lantern', 'horon'];
const SHORT = ['sunGather', 'tug', 'lantern', 'horon'];
const season = 'summer';

const runs = crowds('fishingPier').map((o) => async () => {
  const r = await playFestival({ ...o, season }, o.people > 3 ? mourn : null);
  all.push(...r.errors);
  judgeRun(check, '54.0', o, r, o.golden ? SHORT : LONG);
  if (o.people < 12) return;
  const g = r.gest;
  check(`54.0: ${o.people} kişi: ip çekilir, bir taraf devrilir; sahada en az 4 kişi; horon tepilir${o.golden ? '' : ', olta çekilir'}`, g.tug?.pull > 20 && g.tug?.tumble > 0 && r.field.tug >= 4 && g.horon?.horon > 50 && (o.golden || r.field.fishing >= 4), JSON.stringify([r.field, g.tug]));
  check(`54.0: ${o.people} kişi: yaslı sakin eğlenceye katılmaz, fener anına katılır`, r.mourner === 0 && r.mournerLit > 0, `${r.mourner} / ${r.mournerLit}`);
});

/** Takımlar dengeli ve zarsız; kahraman art arda yıllarda değişir. */
async function rules() {
  const { browser, page, errors } = await openTownPage();
  await festivalTown(page, { people: 24, season });
  const r = await page.evaluate(async () => {
    const G = await import('/src/systems/FestivalGames.js').catch(() => null);
    if (!G) return null;
    const st = game.state;
    const people = st.characters.filter((c) => !c.isElder);
    const { teams, sum } = G.tugTeams(st, people, 6);
    const again = G.tugTeams(st, people, 6);
    const stars = [];
    for (let y = 0; y < 3; y++) {
      st.festivalScene = { run: null, past: stars.map((id, i) => ({ d: 14 + i * 28, k: 'sun', star: id })) };
      stars.push(G.heroOf(st, 'sun', teams[G.tugWinner(st, teams)], G.pullPower).id);
    }
    return { n: teams.map((t) => t.length), sum, same: JSON.stringify(again.teams.map((t) => t.map((c) => c.id))) === JSON.stringify(teams.map((t) => t.map((c) => c.id))), stars };
  });
  await browser.close();
  all.push(...errors);
  check('54.0: takımlar eşit sayıda ve güç dengeli (fark %15 altında), aynı kasabada hep aynı; üç yıl üç ayrı pehlivan', r && r.n[0] === 6 && r.n[1] === 6 && Math.abs(r.sum[0] - r.sum[1]) < r.sum[0] * 0.15 && r.same && new Set(r.stars).size === 3, JSON.stringify(r));
}

/** Bahar halayı: huysuz, keyfi yerindeyse son üçte birde katılır; akşam sahnenin üstüne ışık düşer. */
async function grumpy() {
  const { browser, page, errors } = await openTownPage();
  await festivalTown(page, { people: 37 });
  const r = await page.evaluate(() => {
    const st = game.state;
    const sys = game.scenes.current.festivalScene;
    const halay = (id) => ['halay', 'lead'].includes(st.characters.find((c) => c.id === id)?.gesture);
    const grumps = st.characters.filter((c) => c.traits.includes('grumpy') && !c.isElder);
    grumps[0].needs.fun = 90;
    const sour = grumps[1];
    const say = [];
    const at = (t) => { for (const c of grumps) c.needs.fun = c === sour ? 30 : 90; fest.to(0.34 + 0.3 * t); for (const c of grumps) if (c.speech?.scene) say.push(c.speech.text); };
    for (let t = 0.3; t < 0.62; t += 0.02) at(t); // küçük adımlarla: keyifsizin keyfi arada dolmasın
    const before = grumps.filter((c) => halay(c.id)).length;
    for (let t = 0.68; t < 0.96; t += 0.02) at(t);
    const after = grumps.filter((c) => c !== sour && halay(c.id)).length;
    const lights = [];
    sys.collectLights?.(lights);
    const dancers = st.characters.filter((c) => halay(c.id));
    const lit = dancers.filter((c) => lights.some((l) => Math.hypot(l.x - c.x, l.y - c.y) < l.radius)).length;
    return { before, after, sour: halay(sour.id), say, lights: lights.length, full: lights.filter((l) => l.intensity > 0.9).length, lit, dancers: dancers.length };
  });
  await browser.close();
  all.push(...errors);
  check('54.0: keyfi yerinde huysuzlar halayın son üçte birinde söylenerek katılır, keyifsiz olan katılmaz', r.before === 0 && r.after > 0 && !r.sour && r.say.includes('Hatır için, bir tur.'), JSON.stringify(r));
  check('54.0: şenlik fenerleri dans edenlerin üstünü aydınlatır, geceyi bütünüyle silmez', r.lights > 1 && r.lights <= 12 && r.lit >= r.dancers * 0.9 && r.full === 0, `${r.lit}/${r.dancers}, ${r.lights} ışık`);
}

const jobs = [
  ...runs, rules, grumpy,
  async () => { const r = await reloads({ people: 24, venue: 'fishingPier', season }, [0.15, 0.33, 0.39, 0.52, 0.8]); all.push(...r.errors); check('54.0: perdenin ortasında kaydet / yükle: aynı perde sürer; galip, sözler ve balıklar yinelenmez', r.ok, JSON.stringify(r)); },
  ...(FULL ? [false, true] : []).map((golden) => async () => { const r = await needsDiff({ people: 24, venue: golden ? 'fountain' : 'fishingPier', golden, season }); all.push(...r.errors); check(`54.0: ${golden ? 'panayır' : 'mevsim şenliği'} sonunda ortalama ihtiyaçlar eskisinden en çok 5 puan farklı`, Object.values(r.diff).every((v) => Math.abs(v) <= 5), JSON.stringify(r.diff)); }),
];
await Promise.all(Array.from({ length: 2 }, async () => { while (jobs.length) await jobs.shift()(); }));
process.exit(report(all) ? 0 : 1);
