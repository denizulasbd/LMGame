// (57) Salt okunur ölçüm: her günün nüfusu ve refahı, üretim (EconomySystem.add ile giren mal ve altın), düğün; kararlar ve dönüşleri (günde
// en çok kaç, vadesi gelen kaçı geldi / neden iptal oldu, kaynak etkisi). Eski kodda da (echoes yokken) çalışır. Kullanan: autopilot.mjs --echo57 dosya.json
import fs from 'fs';

export async function installEcho57(page) {
  await page.evaluate(() => {
    const p = (window.__echo57 = { days: [], made: {}, back: [], cancel: [], resolved: [], fx: {}, asks: 0, talk: 0, scenes: 0 });
    const hook = () => {
      const eco = game.scenes.current?.economy;
      if (!eco || eco.__p57) return;
      eco.__p57 = true;
      const add = eco.add.bind(eco);
      eco.add = (res, amount, ...rest) => { const got = add(res, amount, ...rest); if (amount > 0 && !p.busy) p.made[res] = (p.made[res] ?? 0) + (Number.isFinite(got) ? got : amount); return got; };
    };
    hook();
    const on = (n, f) => game.events.on(n, f);
    on('time:newDay', () => {
      hook();
      const s = game.state;
      p.days.push({ day: s.time.day, pop: s.characters.length, welfare: s.town.welfare, wed: s.stats.weddings, made: Object.values(p.made).reduce((a, b) => a + b, 0) });
    });
    on('dilemma:resolved', (e) => p.resolved.push([game.state.time.day, e.id, e.option.id]));
    on('echo:returned', ({ echo }) => p.back.push([game.state.time.day, echo.d, `${echo.k}.${echo.o}`, echo.y ?? null]));
    on('echo:cancelled', ({ echo, why }) => p.cancel.push([game.state.time.day, echo.d, `${echo.k}.${echo.o}`, why]));
    on('mahalle:started', () => p.scenes++);
  });
}

export async function saveEcho57(page, file) {
  const out = await page.evaluate(async () => {
    const p = window.__echo57;
    const R = await import('/src/data/echoReturns.js').then((m) => m.ECHO_RETURNS).catch(() => null);
    const units = (fx = {}) => ['food', 'wood', 'wool', 'gold'].reduce((n, k) => n + Math.abs(fx[k] ?? 0), 0);
    p.units = R ? p.back.reduce((n, [, , key, y]) => { const d = R[key]; const o = d.ask?.options.find((x) => x.id === y); return n + (o ? units(o.fx) + units(o.cost) : units(d.fx)); }, 0) : 0;
    p.open = (game.state.echoes?.q ?? []).filter((e) => !Number.isFinite(e.r)).map((e) => [e.d, e.u, `${e.k}.${e.o}`]);
    p.day = game.state.time.day;
    p.wed = game.state.stats.weddings;
    p.bytes = game.state.echoes ? JSON.stringify(game.state.echoes).length : 0;
    return p;
  });
  fs.writeFileSync(file, JSON.stringify(out));
}

/** node tools/sim/echo57-probe.mjs dal-klasörü [main-klasörü]: özet. */
if (process.argv[1]?.endsWith('echo57-probe.mjs')) {
  const read = (dir) => fs.readdirSync(dir).filter((f) => f.endsWith('.json')).sort().map((f) => ({ f, ...JSON.parse(fs.readFileSync(`${dir}/${f}`, 'utf8')) }));
  const mean = (l) => l.reduce((a, b) => a + b, 0) / Math.max(1, l.length);
  const row = (list) => ({ nüfus: mean(list.map((r) => mean(r.days.map((d) => d.pop)))), refah: mean(list.map((r) => mean(r.days.map((d) => d.welfare)))), üretim: mean(list.map((r) => r.days.at(-1).made)), evlilik: mean(list.map((r) => r.wed)) });
  const [, , a, b] = process.argv;
  const A = read(a);
  const ra = row(A);
  if (b) {
    const rb = row(read(b));
    for (const k of Object.keys(ra)) console.log(`${k}: main ${rb[k].toFixed(2)} · dal ${ra[k].toFixed(2)} · fark %${(((ra[k] - rb[k]) / (rb[k] || 1)) * 100).toFixed(1)}`);
  } else console.log(JSON.stringify(ra));
  for (const r of A) {
    const per = {};
    for (const [d] of r.back) per[d] = (per[d] ?? 0) + 1;
    const late = r.open.filter(([, u]) => u < r.day);
    console.log(`${r.f}: ${r.day}. gün · karar ${r.resolved.length} · dönüş ${r.back.length} (günde en çok ${Math.max(0, ...Object.values(per))}; ${r.back.map(([d, from]) => d - from).join(',')} gün sonra) · iptal ${r.cancel.map((c) => `${c[2]}: ${c[3]}`).join(', ') || 0} · vadesi geçip bekleyen ${late.length} · dönüşlerin kaynak etkisi ${r.units} / üretim ${Math.round(r.days.at(-1).made)} = %${((r.units / r.days.at(-1).made) * 100).toFixed(2)}`);
  }
}
