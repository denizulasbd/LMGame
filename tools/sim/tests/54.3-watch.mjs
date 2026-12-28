// Aşama 54.3 testi: "İzle" kartı ve kipi (kamera, yakınlık, hız), şenliklerin galipleri günlükte, Yıllık'ta ve anılarda; eski kayıt alanları.
// Kullanım: node tools/sim/tests/54.3-watch.mjs [--verbose]
import { createChecks } from '../lib.mjs';
import { festivalTown, openTownPage } from '../scene53.mjs';

const { results, report } = createChecks();
const all = [];
const check = (name, ok, detail = '') => results.push({ name, ok: Boolean(ok), detail });

async function watch() {
  const { browser, page, errors } = await openTownPage({ view: [1280, 800] });
  await festivalTown(page, { people: 24, season: 'autumn' });
  const r = await page.evaluate(() => {
    const st = game.state;
    const sc = game.scenes.current;
    const out = {};
    const card = () => sc.storyDirector.visible.concat(sc.storyDirector.queue).find((c) => c.event === 'festival:started');
    const cam = () => ({ x: sc.camera.x + innerWidth / sc.camera.zoom / 2, y: sc.camera.y + innerHeight / sc.camera.zoom / 2, z: sc.camera.zoom });
    const off = () => { const e = sc.festivalScene.eye(); const c = cam(); return Math.hypot(e.x - c.x, e.y - 6 - c.y); };
    const run = (n) => { for (let i = 0; i < n; i++) game.update(1 / 60); };
    out.text = card()?.text;
    out.label = card()?.action?.label;
    if (!card() || !sc.festivalScene.eye) return out;
    // Basılmazsa hiçbir şey değişmez
    st.time.speed = 4;
    const c0 = cam();
    fest.calm();
    run(120);
    out.idle = st.time.speed === 4 && JSON.stringify(cam()) === JSON.stringify(c0) && !st.time.paused;
    // İzle
    while (!sc.storyDirector.visible.includes(card())) { const [x] = sc.storyDirector.visible; sc.storyDirector.dismiss(x.uid); }
    fest.to(0.25);
    game.events.emit('ui:storyAction', { uid: card().uid });
    out.speed1 = st.time.speed;
    run(200);
    out.near = off();
    out.zoom = sc.camera.zoom;
    const a = cam();
    const act = sc.festivalScene.stage.info.act.key;
    // Perde değişince yumuşakça kayar: sıçrama yok
    let jump = 0;
    let last = cam();
    const goal = st.festivalScene.run.s + (st.festivalScene.run.e - st.festivalScene.run.s) * 0.45;
    while (st.totalMinutes < goal) { run(1); const c = cam(); jump = Math.max(jump, Math.hypot(c.x - last.x, c.y - last.y)); last = c; }
    out.moved = Math.hypot(last.x - a.x, last.y - a.y);
    out.acts = [act, sc.festivalScene.stage.info.act.key];
    out.jump = jump;
    out.near2 = off();
    // Oyuncu kamerayı oynatır: bırakılır, hız 1x kalır
    game.events.emit('camera:moved', {});
    sc.camera.x += 60;
    const b = cam();
    run(60);
    out.freed = Math.hypot(cam().x - b.x, cam().y - b.y) < 1 && st.time.speed === 1;
    // Şenlik biter: hız eskisine döner, kart kalkar
    st.time.speed = 1;
    while (st.events.festival.active) run(1);
    out.back = st.time.speed;
    out.gone = !card();
    return out;
  });
  await browser.close();
  all.push(...errors);
  check('54.3: şenlik başlarken "Büyük Hasat Bayramı başladı." kartı çıkar, düğmesi "İzle"; basılmazsa kamera, hız ve duraklatma değişmez', r.text === 'Büyük Hasat Bayramı başladı.' && r.label === 'İzle' && r.idle, JSON.stringify(r));
  check('54.3: "İzle": hız 1x olur, kamera sahnenin ortasına gelir ve uygun yakınlığa geçer; perde değişince sıçramadan yeni ortaya kayar', r.speed1 === 1 && r.near < 6 && r.zoom === 4 && r.acts?.[0] !== r.acts?.[1] && r.near2 < 24 && r.jump < 8, JSON.stringify(r));
  check('54.3: oyuncu kamerayı oynatınca bırakılır; şenlik bitince hız eskisine (4x) döner, kart kalkar', r.freed && r.back === 4 && r.gone, JSON.stringify(r));
}

/** Oyuncu hızı kendisi değiştirdiyse dönülmez; duraklatılmışken basmak oyunu başlatmaz; galip günlük, Yıllık ve anıda. */
async function speedAndStars() {
  const { browser, page, errors } = await openTownPage({ view: [1280, 800] });
  await festivalTown(page, { people: 24, season: 'autumn' });
  const r = await page.evaluate(async () => {
    const st = game.state;
    const run = (n) => { for (let i = 0; i < n; i++) game.update(1 / 60); };
    const out = {};
    st.time.speed = 4;
    st.time.paused = true;
    game.events.emit('ui:watchFestival');
    out.paused = st.time.paused && st.time.speed === 1;
    st.time.paused = false;
    run(30);
    game.events.emit('time:setSpeed', 2);
    fest.calm();
    fest.to(0.36);
    const star = st.festivalScene?.run?.star;
    for (let k = 0.4; k <= 1; k += 0.1) { fest.calm(); fest.to(k); }
    run(120);
    out.speed = st.time.speed;
    if (!star) return out;
    out.star = star.n;
    out.journal = st.journal.some((j) => j.text.includes('Yılın Kabağı') && j.text.includes(star.n));
    out.memory = st.characters.find((c) => c.id === star.id).memories.at(-1).text;
    const { closeYear, pageOf } = await import('/src/systems/Yearbook.js');
    st.yearbook.cur.names.s = ['Elif'];
    out.page = pageOf(st, closeYear(st, st.yearbook)).lines.map((l) => l.text).find((t) => t.includes('Yılın Kabağı')) ?? '';
    // Kayıt alanları: bozuk değer atılır, eski (türsüz) geçmiş çiçek şenliğinin sayılır
    const F = await import('/src/systems/FestivalScene.js');
    const clean = F.sanitizeFestivalScene({ run: { k: 'lights', d: 1, s: 0, e: 540, race: { 3: 2, x: 1 }, fish: 'x', snow: 99, gave: null, said: [1, [0, 'a']] }, past: [{ d: 7, star: 3 }, { d: 14, k: 'sun', star: 4 }, { d: 21, k: '??', star: 5 }] });
    out.clean = JSON.stringify(clean);
    st.festivalScene = clean;
    out.past = [F.pastOf(st).map((p) => p.star).join(), F.pastOf(st, 'sun').map((p) => p.star).join()].join('|');
    return out;
  });
  await browser.close();
  all.push(...errors);
  check('54.3: oyuncu arada hızı değiştirdiyse şenlik sonunda hıza dokunulmaz; duraklatılmışken "İzle" oyunu başlatmaz', r.paused && r.speed === 2, JSON.stringify(r));
  check('54.3: şenliğin galibi günlükte, Yıllık satırında (öteki şenliklerin galipleriyle) ve kendi anısında', r.journal && /yılın kabağı seçildi$/.test(r.memory ?? '') && r.page.includes(`Yılın Kabağı: ${r.star}`) && r.page.includes('Çiçek Yıldızı: Elif'), JSON.stringify(r));
  check('54.3: kayıt alanları temizlenir; eski kayıttaki galipler çiçek şenliğinindir', r.clean?.includes('"snow":4') && !r.clean.includes('fish') && r.clean.includes('"race":{"3":2}') && r.past === '3,5|4', `${r.clean} ${r.past}`);
}

/** (54.1) Kartın önünde bekleyenler varken (kimse onları kapatmadan) panayır başlar: kart hemen görünür; yerini alan kaybolmaz, acil kart itilmez. */
async function firstInLine() {
  const { browser, page, errors } = await openTownPage({ view: [1280, 800] });
  const r = await page.evaluate(async () => {
    const dir = game.scenes.current.storyDirector;
    const { FAIRS } = await import('/src/data/fair.js');
    const venue = game.scenes.current.world.getCompleted('fountain')[0];
    const start = () => game.events.emit('festival:started', { venue, theme: 'fair', festival: FAIRS.winter, fair: true });
    const seen = () => dir.visible.map((c) => c.event.replace('test:', ''));
    const put = (event, extra = {}) => dir.offer({ event, priority: 5, text: event, portraits: [], ids: [], go: null, action: null, day: game.state.time.day, key: event, ...extra });
    const clear = () => { dir.visible = []; dir.queue = []; dir.missed = []; };
    const out = {};
    // İki kart ekranda, altısı sırada
    clear();
    put('test:a', { action: { type: 'gift', id: -1, label: 'x' } });
    put('test:b');
    for (let i = 0; i < 6; i++) put(`test:q${i}`);
    start();
    out.now = seen();
    for (let i = 0; i < 3; i++) put(`test:r${i}`); // kuyruk dolar: yerini bırakan kart yine durur
    out.kept = dir.queue.some((c) => c.event === 'test:b') && !dir.missed.some((c) => c.event === 'test:b');
    dir.tick(21);
    dir.promote();
    out.shown = dir.shownLog.filter((c) => c.event === 'test:b').length + dir.queue.filter((c) => c.event === 'test:b').length;
    // Karar bekleyen baskın ve fırtına hasarı yerinde kalır: şenlik üçüncü karttır
    clear();
    put('crisis:raidWarning');
    put('storm:struck');
    start();
    out.urgent = seen();
    clear();
    put('crisis:raidWarning');
    put('test:c', { action: { type: 'gift', id: -1, label: 'x' } });
    start();
    out.mixed = seen();
    clear();
    start();
    out.empty = seen();
    return out;
  });
  await browser.close();
  all.push(...errors);
  check('54.3: önünde bekleyen kartlar varken (kimse kapatmadan) şenlik kartı hemen görünür, yerini aldığı kart sırada durur', r.now.includes('festival:started') && r.now.includes('a') && r.now.length === 2 && r.kept && r.shown >= 1, JSON.stringify(r));
  check('54.3: şenlik kartı baskın ve fırtına kartlarını itmez: yer yoksa üçüncü kart olur', r.urgent.join() === 'crisis:raidWarning,storm:struck,festival:started' && r.mixed.join() === 'crisis:raidWarning,festival:started' && r.empty.join() === 'festival:started', JSON.stringify(r));
}

await Promise.all([watch(), speedAndStars(), firstInLine()]);
process.exit(report(all) ? 0 : 1);
