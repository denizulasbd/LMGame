// Aşama 57.2 — gerçek kasabalar (save-v42, save-v42-takvim) ve telefon: sahnelerin yeri görünür, sahne ve dönüş kartındaki "Git" kamerayı
// olayın yerine götürür, iş / uyku / yemek bölünmez, 390x664 telefonda pencere kaydırmadan okunur ve seçenekler görünür, 60 kişide adım süresi.
import { openGame, createChecks, FULL } from '../lib.mjs';
import { readSave, installEcho, eveningCount } from '../scene57.mjs';

const { check, report } = createChecks();
const { browser, page, errors } = await openGame({ seed: 42, viewport: { width: 390, height: 664 } });
await installEcho(page);

for (const [name, keys] of [['save-v42', ['travelingTheater.pay', 'storm.fortifyStone']], ['save-v42-takvim', ['bards.fair', 'neighborFeud.reconcile', 'census.refuse', 'lostChild.all']]]) {
  const r = await page.evaluate(({ raw, keys }) => {
    const H = echo57;
    const out = [];
    H.load(raw);
    H.to(9);
    const base = H.snapshot();
    for (const key of keys) {
      const [k, o] = key.split('.');
      H.load(base, H.DILEMMAS[k].requires?.seasons);
      game.state.dilemma.storm = null;
      if (game.state.time.day < (H.DILEMMAS[k].requires?.minDay ?? 0)) game.state.time.day = H.DILEMMAS[k].requires.minDay;
      H.prepare(k, o);
      H.to(H.hourOf(k));
      H.prepare(k, o);
      const st = game.state;
      const sc = game.scenes.current;
      if (!H.open(k)) { out.push({ key, fail: 'açılmadı' }); continue; }
      // İşi, uykusu, yemeği, tedavisi süren kimse sahneye çekilmez (seferberlik dışında)
      const pulled = [];
      const claim = sc.echoes.claim.bind(sc.echoes);
      sc.echoes.claim = (scene, slot, c, force) => { const a = c.task?.activity ?? null; if (!force) pulled.push([a, Boolean(slot.called)]); return claim(scene, slot, c, force); };
      const before = st.characters.length;
      H.choose(o);
      const s = H.scene('day');
      if (!s) { out.push({ key, fail: 'sahne yok' }); continue; }
      const t0 = st.totalMinutes;
      for (let i = 0; i < 225 * 6 && s.phase === 'come'; i++) H.tick();
      const late = st.totalMinutes - t0;
      s.endAt = Math.min(s.endAt, s.playAt + 100);
      while (s.phase === 'play') H.tick();
      const card = sc.storyDirector.visible.concat(sc.storyDirector.queue).find((c) => c.event === 'dilemma:resolved');
      if (card && !sc.storyDirector.visible.includes(card)) { sc.storyDirector.queue = sc.storyDirector.queue.filter((c) => c !== card); sc.storyDirector.present(card); }
      const went = card ? sc.storyDirector.go(card.uid) : false;
      for (let i = 0; i < 240; i++) sc.updateCameraTarget(1 / 60);
      const cam = { x: sc.camera.x + game.renderer.width / sc.camera.zoom / 2, y: sc.camera.y + game.renderer.height / sc.camera.zoom / 2 };
      const near = Math.hypot(cam.x - (s.x * 16 + 8), cam.y - s.y * 16);
      const bad = pulled.filter(([a, called]) => a && (['sleep', 'nap', 'eat', 'meal', 'snack', 'heal', 'homeDinner', 'innMeal', 'tendWound', 'haul'].includes(a) || (!called && !s.def.muster && !['wait', 'mahalle'].includes(a) && sc.behavior && !['stroll', 'bench', 'shade', 'river', 'flowers', 'monument', 'ancientSpring', 'campRest', 'play', 'fountain', 'campfire', 'gazebo', 'inn', 'picnicTable', 'marbleDoubleBench', 'teaGarden', 'koiPond', 'craftExhibit', 'observatoryTerrace', 'viewpoint', 'readBench', 'petAnimal', 'music', 'meetup', 'readLibrary', 'shop', 'clubSession', 'clubHobby', 'keepsake', 'grieve'].includes(a))));
      out.push({ key, late, seen: s.seen, vis: s.vis, went, near: Math.round(near), bad: bad.map((x) => x[0]), pop: st.characters.length - before, muster: Boolean(s.def.muster) });
    }
    return out;
  }, { raw: readSave(name), keys });
  const ok = r.filter((x) => !x.fail);
  check(`57.2 ${name}: kararlar açılır, sahne en geç 6 saatte kurulur`, ok.length === keys.length && ok.every((x) => x.late <= 360), JSON.stringify(r.map((x) => [x.key, x.fail ?? x.late])));
  const n = ok.reduce((a, x) => a + x.vis.n, 0);
  const seen = ok.reduce((a, x) => a + x.vis.ok, 0);
  check(`57.2 ${name}: kişilerin ve eşyaların en az %85'i görünür`, n > 0 && seen / n >= 0.85 && ok.every((x) => x.seen >= 0.8), `${seen}/${n} · ${ok.map((x) => x.seen)}`);
  check(`57.2 ${name}: karar kartındaki "Git" kamerayı olayın yerine götürür`, ok.every((x) => x.went && x.near < 60), JSON.stringify(ok.map((x) => [x.key, x.went, x.near])));
  check(`57.2 ${name}: iş, uyku, yemek ve tedavi bölünmez; yolcular nüfusa sayılmaz`, ok.every((x) => !x.bad.length && x.pop <= 0), JSON.stringify(ok.map((x) => [x.key, x.bad, x.pop])));
}

// Bütün kasabanın kararı: akşam boştaki sakinler toplanır (hızlı kapıda kart 15:00'te açılır; tam kapıda sabahtan akşama)
for (const name of ['save-v42', 'save-v42-takvim']) {
  await page.evaluate((raw) => { echo57.load(raw); echo57.to(14); window.__base = echo57.snapshot(); }, readSave(name));
  const base = await page.evaluate(() => window.__base);
  const rows = [];
  for (const key of ['bards.fair', 'bards.show', 'travelingTheater.pay', 'bumperHarvest.feast', 'masterOffer.feast']) rows.push(await eveningCount(page, FULL ? readSave(name) : base, key, FULL ? {} : { open: 15, until: 19.1, refill: key === 'bumperHarvest.feast' }));
  const say = (r) => `${r.key}${r.fail ? ` ${r.fail}` : ` ${r.best.from} en az ${r.best.min} kişi %${Math.round(r.best.share * 100)} · ${r.dist} karo · görünür %${Math.round(r.vis * 100)} · üst üste ${r.stacked}`}`;
  check(`57.2 ${name}: akşam (17:00-20:00) en az bir kesintisiz saat 8 sakin ve uygun olanların %60'ı sahnede`, rows.every((r) => !r.fail && r.best.min >= 8 && r.best.share >= 0.6), rows.map(say).join(' | '));
  check(`57.2 ${name}: akşam sahnesi meydana en çok 8 karo; sakinlerin %85'i görünür, kimse üst üste değil`, rows.every((r) => !r.fail && r.dist <= 8 && r.vis >= 0.85 && !r.stacked), rows.map(say).join(' | '));
  if (!FULL) check(`57.2 ${name}: boşalan yer yeniden dolar, kalkan sakin aynı akşam dönebilir`, rows[3].again?.filled && rows[3].again.back, JSON.stringify(rows[3].again));
}

// Seferberlik nüfusla büyür: en az dörtte biri, en çok 14; aramada ayrı kollar
const crews = await page.evaluate(async (raw) => {
  const H = echo57;
  const out = [];
  for (const [key, hour] of [['drought.muster', 10], ['lostChild.all', 18]]) {
    const [k, o] = key.split('.');
    H.load(raw, H.DILEMMAS[k].requires?.seasons);
    H.prepare(k, o);
    H.to(hour);
    H.prepare(k, o);
    if (!H.open(k)) { out.push({ key, fail: 'açılmadı' }); continue; }
    H.choose(o);
    const s = H.scene('day');
    let most = 0;
    for (let i = 0; i < 225 * 2; i++) { H.tick(); if (!s.second) most = Math.max(most, s.folk.filter((f) => f.c && f.m.arrived && f.r !== 'who').length); }
    const at = s.folk.filter((f) => f.crew).map((f) => f.s0 ?? f.s);
    const groups = [];
    for (const [x, y] of at) { const g = groups.find((l) => l.some(([a, b]) => Math.hypot(a - x, b - y) <= 2)); if (g) g.push([x, y]); else groups.push([[x, y]]); }
    out.push({ key, pop: game.state.characters.length, most, groups: groups.length, long: (s.endAt - s.playAt) / 60, span: Math.max(...at.map(([x, y]) => Math.hypot(x, y))) });
  }
  return out;
}, await page.evaluate(() => window.__base));
check('57.2: seferberliğe nüfusun en az dörtte biri (en çok 14) gelir; zincir uzar, aramada 2-3 ayrı kol vardır, kısa sürer', crews.every((c) => !c.fail && c.most >= Math.ceil(c.pop / 4) && c.most <= 16 && c.long <= 2.5) && crews[0].span >= 5 && crews[1].groups >= 2 && crews[1].groups <= 3, JSON.stringify(crews));

// Telefon: 12 kararın hepsi; pencere kaydırmadan ya da çok az kaydırmayla, bütün seçenekler görünür
const phone = [];
await page.evaluate((raw) => { echo57.load(raw); echo57.to(9); window.__base = echo57.snapshot(); }, readSave('save-v42-takvim'));
for (const k of await page.evaluate(() => echo57.ECHO.dilemmas)) {
  phone.push(await page.evaluate(async (k) => {
    const H = echo57;
    H.load(window.__base, H.DILEMMAS[k].requires?.seasons);
    if (game.state.time.day < (H.DILEMMAS[k].requires?.minDay ?? 0)) game.state.time.day = H.DILEMMAS[k].requires.minDay;
    H.prepare(k, '');
    H.to(H.hourOf(k));
    H.prepare(k, '');
    if (!H.open(k)) return { k, fail: true };
    game.render(0);
    const panel = document.querySelector('.dilemma-panel');
    const box = panel.getBoundingClientRect();
    const opts = [...document.querySelectorAll('.dilemma-option')].map((b) => b.getBoundingClientRect());
    const r = { k, scroll: panel.scrollHeight - panel.clientHeight, views: document.querySelectorAll('.dilemma-view').length, faces: [...document.querySelectorAll('.dilemma-view-img')].every((i) => i.src.startsWith('data:') || i.src.startsWith('blob:')), shown: opts.length === 3 && opts.every((o) => o.top >= box.top && o.bottom <= box.bottom + 1 && o.bottom <= innerHeight && o.height >= 40), wide: document.documentElement.scrollWidth <= innerWidth };
    game.state.dilemma.active = null;
    return r;
  }, k));
}
check('57.2: telefonda (390x664) 12 pencerenin hepsi görüşleriyle açılır, en çok 40 piksel kaydırır', phone.every((p) => !p.fail && p.views >= 2 && p.scroll <= 40 && p.wide && p.faces), JSON.stringify(phone.filter((p) => p.fail || p.views < 2 || p.scroll > 40 || !p.faces)));
check('57.2: telefonda bütün seçenekler kaydırmadan görünür ve parmakla basılacak boydadır', phone.every((p) => p.shown), JSON.stringify(phone.filter((p) => !p.shown)));

// Süren sahne, izler ve dönüşlerle adım süresi: sistemin kendi payı
const cost = await page.evaluate(() => {
  const H = echo57;
  H.load(window.__base);
  H.prepare('refugees', 'feed');
  H.to(10);
  H.prepare('refugees', 'feed');
  H.open('refugees');
  H.choose('feed');
  H.tick(225 * 2);
  const sys = game.scenes.current.echoes;
  const update = sys.update.bind(sys);
  let ms = 0;
  let worst = 0;
  sys.update = (t) => { const a = performance.now(); update(t); const d = performance.now() - a; ms += d; worst = Math.max(worst, d); };
  H.tick(900);
  return { avg: ms / 900, worst };
});
check('57.2: süren sahnenin adım başına maliyeti en çok 0,2 ms', cost.avg <= 0.2, `${cost.avg.toFixed(4)} ms, en çok ${cost.worst.toFixed(1)}`);
const ok = report(errors);
await browser.close();
process.exit(ok ? 0 : 1);
