// S3-social: kisi basina dizilerin 30 gunluk buyumesi + kayit boyutu. Kullanim: LMGAME_URL=http://localhost:8090 node audit/soc-growth.mjs [seed] [days]
import { openGame } from '../tools/sim/lib.mjs';
import fs from 'node:fs';
const seed = Number(process.argv[2] ?? 7), days = Number(process.argv[3] ?? 30);
const { browser, page, errors } = await openGame({ seed });
const rows = await page.evaluate(({ days }) => {
  const { sim, game } = window;
  const S = game.state;
  const snap = () => {
    const chars = S.characters;
    const sum = (f) => chars.reduce((a, c) => a + f(c), 0);
    const mx = (f) => chars.reduce((a, c) => Math.max(a, f(c)), 0);
    const json = JSON.stringify(S.serialize ? S.serialize() : S.toJSON());
    const per = (key) => JSON.stringify(chars.map((c) => c.toJSON()[key] ?? null)).length;
    const live = new Set(chars.map((c) => c.id));
    let staleRel = 0, staleMem = 0, staleMood = 0;
    for (const c of chars) {
      for (const id of Object.keys(c.relationships ?? {})) if (id !== '0' && !live.has(Number(id))) staleRel++;
      for (const m of c.memories ?? []) if (m.whoId != null && !live.has(m.whoId)) staleMem++;
      for (const m of c.moodlets ?? []) if (m.whoId != null && !live.has(m.whoId)) staleMood++;
    }
    return {
      day: S.time.day, pop: chars.length, saveBytes: json.length,
      relBytes: per('relationships'), memBytes: per('memories'), moodBytes: per('moodlets'), wantLogBytes: per('wantLog'),
      relMax: mx((c) => Object.keys(c.relationships ?? {}).length), relSum: sum((c) => Object.keys(c.relationships ?? {}).length),
      memMax: mx((c) => (c.memories ?? []).length), moodMax: mx((c) => (c.moodlets ?? []).length), wantLogMax: mx((c) => (c.wantLog ?? []).length),
      evoMax: mx((c) => (c.evolutions ?? []).length), staleRel, staleMem, staleMood,
      journal: (S.journal ?? S.chronicle ?? []).length ?? 0,
      topKeys: Object.fromEntries(Object.entries(JSON.parse(json)).map(([k, v]) => [k, JSON.stringify(v)?.length ?? 0]).sort((a, b) => b[1] - a[1]).slice(0, 8)),
    };
  };
  for (const t of ['storage','market','inn','lumberHut','garden','garden','quarry','cabin','cabin','cabin','cabin','cabin','cabin','cabin','cabin','townHall','healerHut','well','courthouse','academy','gardenClub','sewingClub','paintingClub','university','workshop','fishingPier','garden']) { try { sim.place(t); } catch (e) {} }
  const out = [snap()];
  for (let d = 0; d < days; d += 5) { sim.give({ wood: 999, stone: 999, food: 999, gold: 999 }); sim.step(225 * 24 * 5); out.push(snap()); }
  return out;
}, { days });
fs.writeFileSync(`audit/out/soc/growth-${seed}.json`, JSON.stringify(rows, null, 1));
for (const r of rows) console.log(JSON.stringify({ ...r, topKeys: undefined }));
console.log('top keys last:', JSON.stringify(rows.at(-1).topKeys));
console.log('errors:', errors.length, errors.slice(0, 3));
await browser.close();
