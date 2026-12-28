// Aşama 54.4 testi: Şenlik Tezgâhı (54.1). Kurulur, toplanır, görünür yerdedir; dört ürün yalnızca o gün satılır, para bir kez düşer; tezgâhtar
// ve müşteriler kuralla gelir, keseler eksiye düşmez; pencere, kart ve çip onu açar; gece ışığının tavanı.
// Kullanım: node tools/sim/tests/54.4-stall.mjs [--verbose]
import { createChecks } from '../lib.mjs';
import { festivalTown, openTownPage } from '../scene53.mjs';
import { openTown } from '../festival-probe.mjs';

const { results, report } = createChecks();
const all = [];
const check = (name, ok, detail = '') => results.push({ name, ok: Boolean(ok), detail });

/** Kurallar: fiyat, satış, para, kapanış. */
async function rules() {
  const { browser, page, errors } = await openTownPage();
  await festivalTown(page, { people: 24, season: 'summer' });
  const r = await page.evaluate(async () => {
    const st = game.state;
    const sc = game.scenes.current;
    const D = await import('/src/data/stall.js');
    const X = await import('/src/systems/Stall.js');
    const out = {};
    const buy = (kind) => { const g = st.resources.gold; game.events.emit('ui:buyStall', { kind }); return g - st.resources.gold; };
    out.items = Object.values(D.STALL_ITEMS).flatMap((s) => Object.values(s)).length;
    out.oneLine = Object.values(D.STALL_ITEMS).flatMap((s) => Object.values(s)).every((i) => i.name && (i.text.match(/[.!?]/g) ?? []).length === 1);
    out.rows = X.stallGoods(st).map((g) => g.kind).join();
    // Fiyat kademeyle büyür; toplamı ölçülen ortalama hazinenin %15-25'i
    const mean = [50, 130, 400, 2000];
    out.share = mean.map((m, t) => Math.round((100 * Object.values(D.STALL.prices).reduce((n, p) => n + p[t], 0)) / m));
    out.grows = Object.values(D.STALL.prices).every((p) => p[0] < p[1] && p[1] < p[2] && p[2] < p[3]);
    out.tiers = [1, 2, 3, 4].map((t) => { st.town.tier = t; return X.priceOf(st, 'wear'); }).join();
    st.town.tier = 2;
    // Para yetmiyor: düğme kapalı, satış olmaz
    st.resources.gold = 3;
    out.poor = X.stallGoods(st).map((g) => `${g.ok ? 1 : 0}${g.why ?? ''}`).join();
    out.poorPaid = buy('decor');
    game.events.emit('ui:openStall');
    game.render(0);
    const btn = (k) => document.querySelector(`.stall-panel .stall-row[data-kind="${k}"] .stall-buy`);
    out.disabled = ['decor', 'wear', 'surprise', 'keepsake'].map((k) => btn(k)?.disabled).join();
    out.whyText = document.querySelector('.stall-row[data-kind="decor"] .stall-why')?.textContent;
    out.nextYear = document.querySelector('.stall-next')?.textContent;
    // Yeterli para: düğmeyle alınır, bir kez düşer
    st.resources.gold = 500;
    game.render(0);
    btn('wear').click();
    out.first = 500 - st.resources.gold;
    out.again = buy('wear');
    out.keep = buy('keepsake');
    game.render(0);
    out.sold = [btn('wear').disabled, btn('wear').textContent].join();
    out.bad = buy('yok');
    // Tezgâhtar kasabadan biri; kapanınca satış biter, pencere kapanır
    for (let i = 0; i < 600; i++) game.update(1 / 60);
    const by = st.characters.find((c) => c.id === st.stall.open.by);
    out.seller = by ? [by.isChild, by.traits.join(), sc.stall.sellerHere] : null;
    const Sx = X.sellerFor(st, st.characters.filter((c) => c.task?.activity === 'festival'));
    out.rule = Boolean(Sx) && !Sx.traits.includes('grumpy') && !Sx.traits.includes('introvert') && !Sx.isChild;
    game.events.emit('ui:openStall');
    const goal = st.events.festival.endsAt + 3;
    for (let i = 0; i < 9000 && st.totalMinutes < goal; i++) game.update(1 / 60);
    game.render(0);
    out.closed = [st.stall.open, sc.stall.site, document.querySelector('.stall-panel').hidden].join();
    out.after = buy('decor');
    out.next = X.stallGoods(st).length;
    return out;
  });
  await browser.close();
  all.push(...errors);
  check('54.4: on altı ürün, her birinin tek cümlelik açıklaması var; pencerede dört satır', r.items === 16 && r.oneLine && r.rows === 'decor,wear,surprise,keepsake', JSON.stringify(r));
  check('54.4: fiyatlar kademeyle büyür; dördünün toplamı ortalama hazinenin %15-25\'i', r.grows && r.share.every((s) => s >= 15 && s <= 25) && new Set(r.tiers.split(',')).size === 4, `${r.share} ${r.tiers}`);
  check('54.4: para yetmezse düğme kapalıdır, nedeni yazar, hazineye dokunulmaz; "gelecek yıl yine gelir" yazısı durur', r.poor.split(',').filter((x) => x === '0poor').length === 4 && r.poorPaid === 0 && r.disabled === 'true,true,true,true' && /eksik/.test(r.whyText) && /gelecek yıl/.test(r.nextYear), JSON.stringify(r));
  check('54.4: her ürün bir kez alınır, para bir kez düşer', r.first === 8 && r.again === 0 && r.keep === 4 && r.sold === 'true,Alındı' && r.bad === 0, JSON.stringify(r));
  check('54.4: tezgâhtar kasabadan bir yetişkindir; huysuz ve içine kapanık olmaz', r.seller && !r.seller[0] && !/grumpy|introvert/.test(r.seller[1]) && r.seller[2] && r.rule, JSON.stringify(r.seller));
  check('54.4: şenlik bitince tezgâh toplanır, pencere kapanır, hiçbir şey satılmaz', r.closed === ',,true' && r.after === 0 && r.next === 0, JSON.stringify([r.closed, r.after, r.next]));
}

/** Sabah: duyuruyla kurulur, tabela bekler, kimse işinden kalmaz; kart, çip ve dokunuş pencereyi açar. */
async function morning() {
  const { browser, page, errors } = await openTownPage();
  await festivalTown(page, { people: 16, season: 'winter', evening: true });
  const r = await page.evaluate(async () => {
    const st = game.state;
    const sc = game.scenes.current;
    const { getSeason } = await import('/src/data/seasons.js');
    const { stallOf } = await import('/src/systems/Stall.js');
    const out = {};
    const run = (day, hour, minutes) => { st.events.festival.active = false; Object.assign(st.time, { day, hour, minute: 0 }); const goal = st.totalMinutes + minutes; for (let i = 0; i < 9000 && st.totalMinutes < goal; i++) game.update(1 / 60); };
    let day = st.time.day + 1;
    while (getSeason(day).dayOfSeason !== getSeason(day).daysInSeason) day++;
    run(day - 1, 7, 90);
    out.plain = Boolean(stallOf(st)); // sıradan gün: tezgâh yok
    run(day, 7, 40);
    out.early = Boolean(stallOf(st));
    run(day, 7, 90);
    out.season = [stallOf(st)?.k, stallOf(st)?.fair ?? false, Boolean(sc.stall.site), sc.stall.errands.size].join();
    out.working = st.characters.filter((c) => /tezgâh/i.test(c.activityLabel) && /Şenlik/.test(c.activityLabel)).length;
    const dir = sc.storyDirector;
    const card = dir.visible.concat(dir.queue).find((c) => c.event === 'stall:opened');
    out.card = [card?.text, card?.action?.label].join(' | ');
    const panel = document.querySelector('.stall-panel');
    const open = () => { game.render(0); const on = !panel.hidden; panel.querySelector('.character-close').click(); return on; };
    dir.visible = [card]; card.uid ??= 999;
    game.events.emit('ui:storyAction', { uid: card.uid });
    out.byCard = open();
    game.render(0);
    await new Promise((ok) => { setTimeout(ok, 600); }); // çipler yarım saniyede bir yenilenir
    game.render(0);
    const chip = [...document.querySelectorAll('.is-festival')].find((e) => /15:00/.test(e.textContent));
    chip?.click();
    out.byChip = open();
    const { site } = sc.stall;
    out.byTouch = sc.stall.hitTest(site.px, site.py - 10) && !sc.stall.hitTest(site.px + 40, site.py);
    game.render(0);
    // Panayır günü 06:00
    st.goldenAge.since = { day: 1, hour: 8, minute: 0 };
    let next = day + 1;
    while (getSeason(next).dayOfSeason !== getSeason(next).daysInSeason) next++;
    run(next, 5, 80);
    out.fair = [stallOf(st)?.k, stallOf(st)?.fair, st.time.hour].join();
    return out;
  });
  await browser.close();
  all.push(...errors);
  check('54.4: tezgâh yalnızca şenlik günü, duyuruyla kurulur (mevsim şenliğinde 08:00, panayırda 06:00); o saate dek tabela bekler', !r.plain && !r.early && /^(winter|summer|autumn|spring),false,true,0$/.test(r.season) && r.working === 0 && /,true,6$/.test(r.fair), JSON.stringify(r));
  check('54.4: kart, şenlik çipi ve tezgâha dokunmak pencereyi açar', /tezgâhı kuruldu.*Tezgâha bak/.test(r.card) && r.byCard && r.byChip && r.byTouch, JSON.stringify(r));
}

/** Yer: dört gerçek kasaba ve sıkışık meydan; görünür, yürünür, yol kapatmaz, pencerenin içinde. Bir şenlik baştan sona: müşteriler. */
async function place(town, golden, season) {
  const { browser, page, errors } = await openTownPage();
  if (town === 'dar') await festivalTown(page, { people: 60, golden, season, cramped: true });
  else await openTown(page, town, golden, season);
  const r = await page.evaluate(async () => {
    const st = game.state;
    const sc = game.scenes.current;
    const { coverMap } = await import('/src/rendering/CoverMap.js');
    const X = await import('/src/systems/Stall.js');
    const { world } = sc;
    game.update(1 / 60);
    const { site } = sc.stall;
    if (!site) return { site: null };
    const cover = coverMap(world, [...site.tiles, site.queue[0]], X.stallOf(st).k, []);
    const { win } = sc.festivalScene.stage;
    const out = { site: [site.x, site.y], open: site.tiles.every((t) => world.map.isWalkable(t.x, t.y)), cover: Math.max(0, ...cover.values()), inWin: site.x >= win.x0 && site.x + 1 <= win.x1 && site.y >= win.y0 && site.y <= win.y1 };
    const purses = new Map(st.characters.map((c) => [c.id, c.coins ?? 0]));
    let low = 0; let most = 0; let bought = 0; let spent = 0; let onStall = 0; let kidPaid = 0; let gifts = 0;
    const taken = new Map();
    const hand = sc.stall.handOver.bind(sc.stall);
    sc.stall.handOver = (a, b, e) => { hand(a, b, e); if (!e.given || [a, b].some((c) => !c.memories.some((m) => m.text.includes('aldı') || m.text.includes('barış')))) return; gifts++; taken.set(b.id, (taken.get(b.id) ?? 0) + 1); };
    game.events.on('stall:sold', (e) => { bought++; if (e.for !== e.character && e.for.isChild && !e.character.isChild && [...sc.stall.errands].some(([id, x]) => id === e.for.id && x.payer === e.character.id)) gifts++; spent += e.price; });
    const said = new Set();
    st.time.speed = 4;
    for (let i = 0; i < 9000 && st.events.festival.active; i++) {
      game.update(1 / 60);
      for (const c of st.characters) if ((c.coins ?? 0) < 0) low++;
      const busy = [...sc.stall.errands.values()].filter((e) => e.step !== 'sell');
      most = Math.max(most, busy.length);
      kidPaid += busy.filter((e) => e.payer !== undefined && e.step === 'buy' && !e.counted && (e.counted = true)).length;
      if (i % 10 === 0) for (const c of st.characters) if (c.task?.activity === 'festival' && c.task.phase === 'perform' && !c.waypoints && sc.festivalScene.parts.has(c.id) && site.tiles.some((t) => t.x === c.tileX && t.y === c.tileY)) onStall++;
      for (const x of st.stall?.open?.said ?? []) said.add(x);
    }
    const texts = st.characters.flatMap((c) => c.memories.filter((m) => /kurabiye|mendil|rozet|oyuncak at/.test(m.text)).map((m) => m.text));
    Object.assign(out, { low, most, bought, spent, onStall, kidPaid, gifts, twice: [...taken.values()].filter((n) => n > 1).length, said: said.size, gave: texts.filter((t) => /(ye|ya|e|a) (kurabiye|mendil|rozet|oyuncak at) aldı$/.test(t) && !/kendine/.test(t)).length, got: texts.filter((t) => /hediye aldı$/.test(t)).length, held: st.stall.gifts.length, trinkets: st.characters.filter((c) => c.trinket).length, less: [...purses].filter(([id, n]) => (st.characters.find((c) => c.id === id)?.coins ?? 0) < n).length, left: st.characters.filter((c) => c.task?.activity !== 'festival' && (c.gesture || c.prop)).length });
    // Birkaç saat sonra elden kalkar
    const goal = st.totalMinutes + 320;
    for (let i = 0; i < 9000 && st.totalMinutes < goal; i++) game.update(1 / 60);
    out.gone = st.characters.filter((c) => c.trinket).length;
    return out;
  });
  await browser.close();
  all.push(...errors);
  const name = `${town} ${golden ? 'panayır' : 'mevsim şenliği'} (${season})`;
  check(`54.4: ${name}: tezgâh görünür, yolu kapatmaz, sahnenin penceresindedir; kimse üstünde dans etmez`, r.site && r.open && r.cover < 0.4 && r.inWin && r.onStall === 0, JSON.stringify(r));
  check(`54.4: ${name}: sakinler sırayla uğrar (aynı anda en çok üç kişi), keseler eksiye düşmez, çoğu birine verir; hediye birkaç saat durur`, r.bought >= 6 && r.low === 0 && r.most <= 3 && r.gifts >= r.bought * 0.5 && r.got > 0 && r.gave > 0 && r.twice === 0 && r.held > 0 && r.trinkets > 0 && r.less > 0 && r.left === 0 && r.gone === 0 && r.said >= 5, JSON.stringify(r));
}

/** Kim ne alır, kim öder; saf kurallar ve gece ışığının tavanı. */
async function pure() {
  const { browser, page, errors } = await openTownPage();
  const r = await page.evaluate(async () => {
    const X = await import('/src/systems/Stall.js');
    const { STALL_LINES } = await import('/src/data/stall.js');
    const { limitLights } = await import('/src/rendering/LightLimit.js');
    const st = game.state;
    const mk = (id, o = {}) => ({ id, name: `K${id}`, traits: [], needs: { fun: 60, energy: 80 }, relationships: {}, parentIds: [], parents: [], partnerId: null, homeId: null, coins: 20, mood: {}, wants: [], x: 0, y: 0, ...o });
    const [a, b, kid, foe] = [mk(9001, { partnerId: 9002 }), mk(9002, { partnerId: 9001 }), mk(9003, { isChild: true, parentIds: [9001], coins: 1 }), mk(9004)];
    const out = {};
    const g1 = X.giftFor(st, a, [b, kid, foe]);
    out.lover = [g1.tie, X.goodFor(a, g1)].join();
    const g2 = X.giftFor(st, mk(9001), [kid]);
    out.kid = [g2.tie, X.goodFor(a, g2)].join();
    out.none = X.giftFor(st, a, [foe]);
    out.glutton = X.goodFor(mk(1, { traits: ['glutton'] }), null);
    out.haggle = [X.goodPrice(mk(1), 'toy'), X.goodPrice(mk(1, { quirk: 'entrepreneur' }), 'toy')].join();
    out.payer = X.payerFor(st, kid, 4, [foe, a, mk(9005, { coins: 1 })]).id;
    st.relationships['9001-9004'] = -20;
    const g3 = X.giftFor(st, mk(9001), [foe]);
    out.peace = g3 ? [g3.tie, X.goodFor(a, g3)].join() : 'yok';
    delete st.relationships['9001-9004'];
    out.lines = [STALL_LINES.length, STALL_LINES.every((l) => l.text.length <= 48), new Set(STALL_LINES.map((l) => l.text)).size];
    out.once = (() => { const said = []; for (let i = 0; i < 40; i++) { const k = X.stallLine(mk(1, { traits: ['glutton'] }), new Set(['client']), said, 2); if (k === null) break; said.push(k); } return new Set(said).size === said.length && said.length > 1; })();
    // Işık tavanı: tek başına duran ışık değişmez, üst üste binenlerin toplamı tavanı aşmaz
    const lamp = (x) => ({ x, y: 0, radius: 60, intensity: 0.85, glow: 0.34 });
    const one = [lamp(0)];
    limitLights(one, false);
    const many = Array.from({ length: 8 }, (_, i) => lamp(i * 4));
    limitLights(many, true);
    const at = many[3];
    const f = (l) => 1 - Math.abs(l.x - at.x) / 60;
    out.one = one[0].hole === 0.85 && one[0].shine === 0.34;
    out.hole = 1 - many.reduce((n, l) => n * (1 - l.hole) ** f(l), 1);
    out.shine = many.reduce((n, l) => n + l.shine * f(l), 0);
    out.beam = many.reduce((n, l) => n + l.beam * f(l), 0);
    return out;
  });
  await browser.close();
  all.push(...errors);
  check('54.4: sevgiliye mendil, çocuğuna oyuncak, küse kurabiye; tanımadığına almaz; obur kurabiye, girişimci pazarlık eder; çocuğa ailesi öder', r.lover === 'lover,hanky' && r.kid === 'kid,toy' && r.none === null && r.glutton === 'cookie' && r.haggle === '4,3' && r.payer === 9001 && r.peace === 'peace,cookie', JSON.stringify(r));
  check('54.4: tezgâh başında 15-20 kısa söz, hiçbiri aynı şenlikte yinelenmez', r.lines[0] >= 15 && r.lines[0] <= 20 && r.lines[1] && r.lines[2] === r.lines[0] && r.once, JSON.stringify(r.lines));
  check('54.4: gece ışığı: tek fener değişmez; karda üst üste binen sekiz fenerin toplamı tavanda kalır', r.one && r.hole < 0.8 && r.shine < 0.3 && r.beam < 0.85, JSON.stringify([r.one, r.hole, r.shine, r.beam]));
}

const jobs = [() => place('v42', true, 'winter'), () => place('v42-takvim', false, 'autumn'), () => place('dar', true, 'spring'), rules, morning, pure];
await Promise.all(Array.from({ length: 2 }, async () => { while (jobs.length) await jobs.shift()(); }));
process.exit(report(all) ? 0 : 1);
