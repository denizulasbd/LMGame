// (54) Şenlikte kare süresi: 60 kişilik kasabada her mevsimin her perdesinin ortasında (1x hız, kamera sahnede, gece ışıkları dahil) bir
// karenin güncelleme + çizim süresi (ölçüm gürültüsü azalsın diye en hızlı beşte birin sınırı). Çiçek Şenliği ile karşılaştırılır.   node tools/sim/festival-frames.mjs [--people 60] [--frames 60] [--season spring,summer]
import { openGame, parseArgs } from './lib.mjs';
import { festivalTown } from './scene53.mjs';

const { options } = parseArgs();
const people = Number(options.people ?? 60);
const frames = Number(options.frames ?? 100);
const seasons = String(options.season ?? 'spring,summer,autumn,winter').split(',');
const rows = [];
for (const golden of [false, true]) for (const season of seasons) {
  const { browser, page } = await openGame({ seed: 5 });
  await festivalTown(page, { people, venue: 'fountain', golden, season });
  rows.push({ season, golden, acts: await page.evaluate(async (frames) => {
    const { game, fest } = window;
    const st = game.state;
    const { SCENES } = await import('/src/data/festivalScenes.js');
    const run = () => st.festivalScene?.run ?? null; // 54'ten önceki kodda öteki mevsimler perdesizdir
    const out = [];
    let from = 0;
    for (const a of SCENES[run()?.k ?? 'blossom'].acts) {
      fest.calm();
      fest.to(from + a.share * 0.45);
      from += a.share;
      st.time.speed = 1;
      fest.center(3);
      for (let i = 0; i < 20; i++) { game.update(1 / 60); game.render(0); }
      const ms = [];
      for (let i = 0; i < frames; i++) { const t = performance.now(); game.update(1 / 60); game.render(0); ms.push(performance.now() - t); }
      st.time.speed = 4;
      ms.sort((x, y) => x - y);
      out.push([a.key, ms[Math.floor(ms.length / 5)]]);
    }
    return out;
  }, frames) });
  await browser.close();
}
const mean = (r) => r.acts.reduce((n, [, v]) => n + v, 0) / r.acts.length;
for (const r of rows) {
  const base = mean(rows.find((x) => x.season === seasons[0] && x.golden === r.golden));
  console.log(`${r.golden ? 'panayır ' : 'mevsim  '} ${r.season.padEnd(7)} ortalama ${mean(r).toFixed(2)} ms (farkı ${(mean(r) - base >= 0 ? '+' : '') + (mean(r) - base).toFixed(2)}) · ${r.acts.map(([k, v]) => `${k} ${v.toFixed(2)}`).join(' · ')}`);
}
