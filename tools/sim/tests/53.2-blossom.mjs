// Aşama 53.2 testi: Çiçek Şenliği'nin beş perdesi, yarışın galibi, çiçek ve barışma, kayıt, anı ve yıllık, yıldan yıla değişim, denge.
// Kullanım: node tools/sim/tests/53.2-blossom.mjs [--verbose]
// Eski kodda (b) düşer: LMGAME_URL=<eski kodun sunucusu> node tools/sim/tests/53.2-blossom.mjs --only b
import { createChecks, parseArgs, FULL } from '../lib.mjs';
import { festivalTown, openTownPage } from '../scene53.mjs';

const { options } = parseArgs();
const { results, report } = createChecks();
const all = [];
const check = (name, ok, detail = '') => results.push({ name, ok: Boolean(ok), detail });
async function withTown({ fresh = false, ...opts }, fn, arg = null) {
  const { browser, page, errors } = await openTownPage({ fresh });
  const info = await festivalTown(page, opts);
  const out = await fn(page, info, arg);
  await browser.close();
  all.push(...errors);
  return out;
}

// --- b) her perdede sakinler o perdenin hareketini yapıyor
const ACTS = [['gather', ['wave', 'adorn', 'laugh', 'bend', 'cheer']], ['race', ['clap', 'cheer', 'bend', 'carry']], ['halay', ['halay', 'lead']], ['give', ['give', 'hold', 'laugh']], ['couples', ['duet', 'wave', 'cheer']]];
const SHARES = [0.14, 0.2, 0.3, 0.16, 0.2];
// (düzeltme turu) Panayır dört perdedir: son perdede çiçeğini veren dansa geçer
const FAIR_ACTS = [...ACTS.slice(0, 3), ['finale', ['give', 'hold', 'laugh', 'duet', 'wave', 'cheer', 'dance']]];
const FAIR_SHARES = [0.12, 0.18, 0.38, 0.32];
async function acts(golden) {
  const [list, shares] = golden ? [FAIR_ACTS, FAIR_SHARES] : [ACTS, SHARES];
  const r = await withTown({ people: 37, venue: 'fountain', golden }, (page) => page.evaluate(({ ACTS, SHARES }) => {
    const { game, fest } = window;
    const out = [];
    let from = 0;
    ACTS.forEach(([key, own], i) => {
      fest.calm();
      const at = [0.5, 0.6, 0.7].map((t) => {
        fest.to(from + SHARES[i] * t);
        const goers = game.state.characters.filter((c) => c.task?.activity === 'festival');
        // ayrı sayılanlar: yolda olan, kenarda / bankta duran ve sofradaki
        const busy = goers.filter((c) => c.task.phase !== 'perform' || (c.waypoints && c.gesture !== 'carry')).length;
        const aside = goers.filter((c) => /Kenar|kenar|Bankta|Kollarını|sofra/.test(c.activityLabel)).length;
        const main = goers.filter((c) => c.task.phase === 'perform' && !(c.waypoints && c.gesture !== 'carry') && !/Kenar|kenar|Bankta|Kollarını|sofra/.test(c.activityLabel));
        return { act: game.scenes.current.festivalScene?.stage?.info.act.key ?? '(perde yok)', main: main.length, doing: main.filter((c) => own.includes(c.gesture)).length, busy, aside };
      });
      out.push({ key, at });
      from += SHARES[i];
    });
    return out;
  }, { ACTS: list, SHARES: shares }));
  for (const { key, at } of r) {
    const main = at.reduce((n, x) => n + x.main, 0);
    const doing = at.reduce((n, x) => n + x.doing, 0);
    check(`53.2 (b) ${golden ? 'panayır' : 'mevsim şenliği'}: "${key}" perdesi sırasında gelir ve sakinlerin en az %60'ı o perdenin hareketini yapar`, at.every((x) => x.act === key) && main >= 20 && doing / main >= 0.6, `perde ${at.map((x) => x.act).join()}; ${doing}/${main} (yolda ${at.at(-1).busy}, kenarda / sofrada ${at.at(-1).aside})`);
  }
}

// --- d) kayıt: perdenin ortasında kaydet / yükle
async function saves(cramped = false) {
  const r = await withTown({ people: 24, venue: 'fountain', cramped }, (page) => page.evaluate(async () => {
    const { game, fest } = window;
    const { SCENES } = await import('/src/data/festivalScenes.js');
    const { CONFIG } = await import('/src/config.js');
    const out = [];
    let stars = 0;
    game.events.on('festival:star', () => stars++);
    const reload = () => { const text = JSON.stringify({ ...game.scenes.current.saves.snapshot(), version: CONFIG.SAVE_VERSION, savedAt: Date.now() }); localStorage.setItem('lmgame.save.v2', text); game.events.emit('ui:load'); game.state.time.paused = false; game.state.time.speed = 4; game.state.dilemma.nextDay = 1e6; return JSON.parse(text); };
    const act = () => game.scenes.current.festivalScene.stage?.info.act.key;
    for (const share of [0.31, 0.5, 0.71, 0.9]) {
      fest.calm();
      fest.to(share);
      const key = act();
      const before = structuredClone(game.state.festivalScene.run);
      const saved = reload();
      const run = game.state.festivalScene.run;
      const same = JSON.stringify(run) === JSON.stringify(before) && JSON.stringify(saved.festivalScene.run) === JSON.stringify(before);
      const said = [...run.said[1]];
      for (let i = 0; i < 45; i++) game.update(1 / 60);
      const back = act() === key && game.state.characters.filter((c) => c.task?.activity === 'festival').length > 12;
      for (let i = 0; i < 60; i++) game.update(1 / 60);
      const now = game.state.festivalScene.run;
      out.push({ share, key, same, back, star: !before.star || now.star?.id === before.star.id, lead: before.lead === undefined || now.lead === before.lead, said: new Set(now.said[1]).size === now.said[1].length, kept: said.length });
    }
    const run = game.state.festivalScene.run;
    const twice = run.gave.map((p) => p.join('>')).filter((k, i, list) => list.indexOf(k) !== i).length;
    const total = Object.values(run.race).reduce((a, b) => a + b, 0);
    return { out, stars, twice, gave: run.gave.length, total, acts: SCENES.blossom.acts.length };
  }));
  check(`53.2 (d)${cramped ? ' (sıkışık meydan)' : ''}: perdenin ortasında kaydet / yükle: aynı perde sürer, galip ve halaybaşı aynı, sözler ve çiçekler yinelenmez`, r.out.every((x) => x.same && x.back && x.star && x.lead && x.said) && r.stars === 1 && r.twice === 0 && r.gave >= 12, JSON.stringify(r));
}

// --- galip, çiçek, barışma, anı, yıllık, günlük; yıldan yıla değişim
async function story() {
  const r = await withTown({ people: 24, venue: 'fountain' }, (page) => page.evaluate(async () => {
    const { game, fest } = window;
    const st = game.state;
    const sc = game.scenes.current;
    const S = await import('/src/systems/FestivalScene.js');
    const { chemistryOf } = await import('/src/systems/Chemistry.js');
    const list = st.characters.filter((c) => !c.isChild);
    const out = {};
    // Barışmaya hazır bir çift (öfkesi soğumuş) ve hazır olmayan bir çift: kurallar
    const [a, b, d, e] = list.filter((c) => c.partnerId === null || true).slice(0, 4);
    for (const c of [a, b, d, e]) c.partnerId = null;
    const spat = (x, y, score, n) => { chemistryOf(st, x, y); sc.relationships.set(x, y, score); x.relationships[y.id].feud = y.relationships[x.id].feud = Array.from({ length: n }, (_, i) => st.totalMinutes - 3 * 1440 + i); };
    for (const x of [a, b]) for (const y of st.characters) if (x !== y) sc.relationships.set(x, y, 2);
    spat(a, b, -12, 1);
    out.seeks = S.seeksPeace(st, a, b);
    out.accept = !S.refusesPeace(st, a, b);
    spat(d, e, -48, 1);
    out.refuses = S.refusesPeace(st, d, e);
    out.scoreBefore = sc.relationships.get(d, e);
    // Oyunda: a ile b çiçekle barışır
    let peace = 0;
    game.events.on('relationship:reconciled', ({ a: x, b: y }) => { if ([x.id, y.id].sort().join() === [a.id, b.id].sort().join()) peace++; });
    sc.conflicts.tryReconcile = () => {}; // sohbetteki rastgele barışma karışmasın
    const friend0 = Object.values(st.relationships).reduce((n, v) => n + v, 0);
    fest.to(0.42);
    const run = st.festivalScene.run;
    out.star = run.star;
    out.top = Math.max(...Object.values(run.race));
    out.won = run.race[run.star.id];
    out.starLabelled = st.characters.find((c) => c.id === run.star.id).starCrown;
    for (let k = 0.44; k <= 0.8; k += 0.04) { fest.calm(); fest.to(k); }
    out.peace = peace;
    out.peaceRun = (run.peace ?? []).length;
    out.gave = run.gave.length;
    out.warm = Object.values(st.relationships).reduce((n, v) => n + v, 0) > friend0;
    const lead = run.lead;
    const gaveIds = run.gave.map((p) => p[0]);
    fest.to(1);
    for (let i = 0; i < 90; i++) game.update(1 / 60);
    const mem = (id) => st.characters.find((c) => c.id === id)?.memories.at(-1)?.text ?? '';
    out.memStar = mem(run.star.id);
    out.memLead = mem(lead);
    out.memGave = gaveIds.map(mem).filter((t) => /'[ye]*[ae] çiçek verdi$/.test(t)).length;
    out.journal = st.journal.some((j) => j.text.includes('Çiçek Yıldızı') && j.text.includes(run.star.n));
    out.yearbook = st.yearbook.cur.names.s;
    const { closeYear, pageOf } = await import('/src/systems/Yearbook.js');
    out.page = pageOf(st, closeYear(st, st.yearbook)).lines.filter((l) => l.text.includes('Çiçek Yıldızı')).map((l) => l.text);
    // Üç yıl üst üste: aynı kasabada galip, halaybaşı ve sözlerin sırası değişir (zarsız kural)
    const past = [];
    const people = st.characters.filter((c) => !c.role);
    for (let y = 1; y <= 3; y++) {
      st.festivalScene = { run: null, past: [...past] };
      const { racers, referee } = S.racersOf(st, people);
      const race = Object.fromEntries(racers.map((c) => [c.id, S.flowersFor(c) * 4]));
      const win = S.raceWinner(st, race, people);
      const leader = S.leaderOf(st, people);
      past.push({ d: y * 28, star: win.c.id, name: win.c.name, lead: leader.id, referee: referee?.id ?? null, order: S.lineOrder('halay', y).join() });
    }
    out.years = past;
    return out;
  }));
  check('53.2: yarışı sepete en çok çiçek getiren kazanır, altın tacı takar', r.star && r.won === r.top && r.starLabelled, JSON.stringify([r.star, r.won, r.top]));
  check('53.2: öfkesi soğuyan küs çiçekle barışır (bir kez); araları çok açıksa nazikçe zaman ister, puan düşmez', r.seeks && r.accept && r.refuses && r.peace === 1 && r.peaceRun >= 1, JSON.stringify([r.seeks, r.accept, r.refuses, r.peace, r.peaceRun]));
  check('53.2: verilen çiçekler ilişkiyi biraz ısıtır', r.gave >= 12 && r.warm, `${r.gave} çiçek`);
  check('53.2: anılara gerçekten yaptığı yazılır (yıldız, halaybaşı, "Elif\'e çiçek verdi")', /Çiçek Yıldızı seçildi$/.test(r.memStar) && (/halayın başını çekti$/.test(r.memLead) || r.memLead === r.memStar) && r.memGave >= 5, `${r.memStar} | ${r.memLead} | ${r.memGave}`);
  check('53.2: günlükte ve Yıllık sayfasında o yılın Çiçek Yıldızı tek satırla anılır', r.journal && r.yearbook?.[0] === r.star.n && r.page.length === 1 && r.page[0].includes(r.star.n), JSON.stringify([r.journal, r.yearbook, r.page]));
  const uniq = (k) => new Set(r.years.map((y) => y[k])).size;
  check('53.2: üç yıl üst üste başka halaybaşı, başka galip, başka söz sırası; geçen yılın yıldızı hakem', uniq('lead') === 3 && uniq('star') === 3 && uniq('order') === 3 && r.years[1].referee === r.years[0].star, JSON.stringify(r.years.map(({ star, lead, referee }) => ({ star, lead, referee }))));
}

// --- akşam şenliği ve öteki mevsimler
async function others() {
  const evening = (day) => withTown({ people: 16, venue: 'fountain', evening: true }, (page) => page.evaluate((day) => {
    const { game, fest } = window;
    if (day) { game.state.time.day = day; game.state.events.festival.endsAt = (day - 1) * 1440 + 22 * 60; game.state.festivalScene = null; }
    fest.span = { s: game.state.totalMinutes, e: game.state.events.festival.endsAt };
    for (let i = 0; i < 500; i++) game.update(1 / 60);
    const count = {};
    for (const c of game.state.characters) if (c.gesture) count[c.gesture] = (count[c.gesture] ?? 0) + 1;
    return { kind: game.state.festivalScene?.run?.k, count };
  }, day));
  const [pairs, ring, summer] = await Promise.all([evening(0), evening(7), withTown({ people: 16, venue: 'fountain' }, (page) => page.evaluate(() => {
    const { game } = window;
    const st = game.state;
    st.events.festival.theme = st.seasonFestival.theme = 'summer';
    st.festivalScene = null;
    for (const c of st.characters) game.scenes.current.behavior.endTask(c);
    for (let i = 0; i < 500; i++) game.update(1 / 60);
    const count = {};
    for (const c of st.characters) if (c.gesture) count[c.gesture] = (count[c.gesture] ?? 0) + 1;
    const labels = st.characters.filter((c) => c.task?.activity === 'festival').map((c) => c.activityLabel);
    return { run: st.festivalScene, count, labels };
  }))]);
  check('53.2: sıradan akşam şenliğinde bir gün halay, öteki gün eşli dans', ring.kind === 'eveningRing' && ring.count.halay >= 4 && ring.count.lead === 1 && pairs.kind === 'eveningPairs' && pairs.count.duet >= 4, JSON.stringify([ring, pairs]));
  // (54.0) Yaz şenliğinin artık kendi perdeleri var: çiçek şenliğinin hareketleri değil, halat çekme görülür (ayrıntısı 54.0-summer'da)
  check('53.2: öteki mevsim şenlikleri çiçek şenliğinin kopyası değildir: kendi perdeleri, kendi hareketleri', summer.run?.run?.k === 'sun' && (summer.count.pull ?? 0) + (summer.count.strain ?? 0) >= 4 && !summer.count.halay && !summer.count.dance && summer.labels.filter((l) => /^İpe |^İpin /.test(l)).length >= 4, JSON.stringify([summer.count, summer.labels.slice(0, 4)]));
}

// --- h) denge: aynı kasaba, sahne açık ve kapalı (kapalı: 52'nin davranışı); şenlik gününün sonunda ortalama ihtiyaçlar
async function balance() {
  const day = (scene, golden) => withTown({ people: 24, venue: 'fountain', golden, fresh: true }, (page) => page.evaluate((scene) => {
    const { game } = window;
    const st = game.state;
    if (!scene) {
      const sys = game.scenes.current.festivalScene;
      sys.update = () => {};
      game.scenes.current.world.festivalScene = null;
      st.festivalScene = null;
    }
    for (const c of st.characters) { game.scenes.current.behavior.endTask(c); c.speech = null; c.needs.fun = 45; c.needs.social = 30; }
    const mean = (k) => st.characters.reduce((n, c) => n + c.needs[k], 0) / st.characters.length;
    const f = st.events.festival;
    const goal = st.totalMinutes + 60; // kazançlar tavana varmadan bir ara ölçüm
    while (st.totalMinutes < goal) game.update(1 / 60);
    const early = { 'ilk saatte keyif': mean('fun'), 'ilk saatte sosyallik': mean('social') };
    for (let i = 0; i < 9000 && f.active; i++) game.update(1 / 60);
    return { ...early, keyif: mean('fun'), sosyallik: mean('social'), enerji: mean('energy') };
  }, scene));
  for (const golden of [false, true]) {
    const [on, off] = await Promise.all([day(true, golden), day(false, golden)]);
    const diff = Object.fromEntries(Object.keys(on).map((k) => [k, on[k] - off[k]]));
    check(`53.2 (h) ${golden ? 'panayır' : 'mevsim şenliği'}: şenlik sonunda ortalama keyif, sosyallik ve enerji eskisinden en çok 5 puan farklı`, Object.values(diff).every((v) => Math.abs(v) <= 5), Object.entries(diff).map(([k, v]) => `${k} ${off[k].toFixed(1)} → ${on[k].toFixed(1)}`).join(', '));
  }
}

const parts = { b: () => Promise.all([acts(false), acts(true)]), d: async () => { await saves(); await saves(true); }, story, others, ...(FULL || options.only === 'h' ? { h: balance } : {}) }; // (57) sahneli / sahnesiz denge ölçümü tam kapıda
const run = Object.entries(parts).filter(([k]) => !options.only || k === options.only);
await Promise.all([run.filter((_, i) => i % 2 === 0), run.filter((_, i) => i % 2 === 1)].map(async (list) => { for (const [, fn] of list) await fn(); }));
const ok = report(all);
process.exit(ok ? 0 : 1);
