// Aşama 52.0 — Kasaba Yıllığı: yılın kaydı. Sayfa yıl dönümünde bir kez yazılır, sayılar gerçekten olan olaylarla aynıdır; yıl dönümünde
// kaydet / yükle ikinci sayfa yazmaz; yılın ortasında (ve takvim kaymasıyla) açılan eski kayıt uydurma sayı yazmaz; 15 yılda boyut sınırları.
// Kullanım: node tools/sim/tests/52.0-yearbook.mjs [--verbose]   ya da   node tools/sim/gate.mjs --quick --only 52.0
import fs from 'fs';
import { openGame, createChecks } from '../lib.mjs';

const read = (f) => fs.readFileSync(new URL(`../fixtures/${f}`, import.meta.url), 'utf8');
const { browser, page, errors } = await openGame({ seed: 5 });
const { results, report } = createChecks();
const out = await page.evaluate(async ({ big, shifted }) => {
  const { sim, game } = window;
  const out = [];
  const check = (name, ok, detail = '') => out.push({ name, ok: Boolean(ok), detail: typeof detail === 'string' ? detail : JSON.stringify(detail) });
  const Y = await import('/src/systems/Yearbook.js');
  const { YEARBOOK, FACE_POINTS } = await import('/src/data/yearbook.js');
  const { CONFIG } = await import('/src/config.js');
  const s = game.state;
  const sc = () => game.scenes.current;
  const bytes = (o) => new TextEncoder().encode(JSON.stringify(o)).length;
  const H = (n) => sim.step(225 * n);
  const setClock = (day, hour, minute = 30) => Object.assign(s.time, { day, hour, minute });
  const snapText = () => JSON.stringify({ ...sc().saves.snapshot(), version: CONFIG.SAVE_VERSION, savedAt: Date.now() });

  // ---- a) Bağımsız sayım: olaylar testin kendi dinleyicisiyle sayılır, sayfadaki sayılarla karşılaştırılır
  const seen = { born: 0, wed: 0, died: 0, left: 0, in: 0, built: 0, art: 0, ok: 0, no: 0, exp: 0, fire: 0, raid: 0, storm: 0 };
  const closed = [];
  const popStart = Y.residentsOf(s).length;
  const watch = [
    ['family:childBorn', 'born'], ['relationship:married', 'wed'], ['population:died', 'died'], ['population:joined', 'in'], ['building:completed', 'built'], ['masterwork:created', 'art'],
    ['crisis:fireStarted', 'fire'], ['crisis:raidResolved', 'raid'],
  ].map(([e, k]) => game.events.on(e, () => seen[k]++));
  watch.push(game.events.on('population:left', ({ reason }) => reason !== 'death' && seen.left++));
  watch.push(game.events.on('storm:struck', ({ kind }) => kind === 'storm' && seen.storm++));
  watch.push(game.events.on('petition:resolved', ({ outcome }) => seen[{ fulfilled: 'ok', rejected: 'no', expired: 'exp' }[outcome]]++));
  watch.push(game.events.on('yearbook:closed', ({ entry }) => closed.push(entry)));
  check('yeni kasabada defter yılın başında açılır (yarım değil)', s.yearbook?.cur?.y === 1 && !s.yearbook.cur.p && s.yearbook.years.length === 0, s.yearbook?.cur);

  sim.give({ wood: 900, stone: 900, food: 900, gold: 500 });
  for (let i = 0; i < 4; i++) sim.place('cabin');
  sim.place('campfire');
  sim.place('well');
  sc().population.welcomeNewcomers(4);
  H(30);
  const adult = () => s.characters.filter((c) => !c.isChild && !c.role && c.partnerId === null);
  const [a, b] = adult();
  Object.assign(a, { partnerId: b.id, partnerSince: s.totalMinutes });
  Object.assign(b, { partnerId: a.id, partnerSince: s.totalMinutes });
  sc().relationships.marry(a, b, null, false);
  const child = sc().family.welcomeChild(a, b, s.buildings.find((x) => x.type === 'cabin' && x.functional)) ?? s.characters.at(-1);
  sc().craftsmanship.create(a, Object.keys((await import('/src/data/masterpieces.js')).MASTERPIECES)[0], null);
  const pt = sc().petitions;
  const opened = ['gathering', 'street', 'sapling'].map((k) => pt.create(k)).filter(Boolean);
  if (opened[0]) pt.resolve(opened[0], 'fulfilled');
  if (opened[1]) pt.resolve(opened[1], 'rejected');
  if (opened[2]) pt.resolve(opened[2], 'expired');
  const burning = s.buildings.find((x) => x.type === 'cabin' && x.functional);
  sc().crisis.startFire(burning);
  sc().crisis.extinguish(burning);
  sc().crisis.warnRaid();
  sc().crisis.resolveRaid('caught');
  game.events.emit('storm:struck', { kind: 'storm', damaged: [], safe: true });
  game.events.emit('storm:struck', { kind: 'wolves', damaged: [], safe: true }); // kurt fırtına sayılmaz
  const elder = adult().at(-1);
  sc().lifecycle.die(elder, { cause: 'age' });
  sc().desertion.depart(adult().at(-1));
  H(20);
  // Yıl sonuna: refah tarihi bilinen değerlerle
  setClock(28, 22);
  s.history = Array.from({ length: 27 }, (_, i) => ({ day: i + 1, population: 5 + (i % 3), welfare: i === 9 ? 91 : i === 19 ? 44 : 70, stock: 1, gold: 1, buildings: 1, children: 0 }));
  const beforeTurn = snapText();
  H(2);
  const page1 = s.yearbook.years[0];
  check('a) yıl dönümünde sayfa bir kez yazılır', closed.length === 1 && s.yearbook.years.length === 1 && page1.y === 1 && s.yearbook.cur.y === 2 && page1.d0 === 1 && page1.d1 === 28, { closed: closed.length, d: [page1?.d0, page1?.d1] });
  const got = Object.fromEntries(Object.keys(seen).map((k) => [k, page1.c[k] ?? 0]));
  check('a) sayılar gerçekleşen olaylarla aynı', JSON.stringify(got) === JSON.stringify(seen) && Object.values(seen).filter(Boolean).length >= 11, { got, seen });
  check('a) nüfus dengesi tutar: ilk + gelen + doğan - vefat - ayrılan = son', page1.pop[0] === popStart && page1.pop[0] + got.in + got.born - got.died - got.left === page1.pop[1], { pop: page1.pop, got });
  check('a) en yüksek ve en düşük refah günüyle doğru', page1.hi.join() === '91,10' && page1.lo.join() === '44,20', [page1.hi, page1.lo]);
  check('a) doğan, evlenen ve vefat edenin adı sayfada', page1.names.b.includes(child.name) && page1.names.w[0] === `${a.name} ile ${b.name}` && page1.names.d[0] === elder.name, page1.names);

  // ---- Yılın yüzü: kural denetlenebilir
  const pts = Y.facePoints(page1.face.r);
  check('yılın yüzünün puanı izlerin toplamı', pts === page1.face.p && Object.entries(page1.face.r).every(([k]) => FACE_POINTS[k]), page1.face);
  const cur = (f, gone = {}) => ({ f, gone });
  const ids = Y.residentsOf(s).map((c) => c.id);
  sc().family.welcomeChild(a, b, s.buildings.find((x) => x.type === 'cabin' && x.functional)); // ilki bu arada büyüdü
  const kid = s.characters.find((c) => c.isChild);
  check('en çok puanlı seçilir; eşitlikte küçük kimlik; geçen yılın yüzü atlanır', Y.faceOfYear(s, cur({ [ids[1]]: { wed: 1 }, [ids[0]]: { wed: 1 }, [ids[2]]: { petition: 1 } })).id === Math.min(ids[0], ids[1]) && Y.faceOfYear(s, cur({ [ids[0]]: { art: 2 }, [ids[1]]: { petition: 1 } }), ids[0]).id === ids[1]);
  const kidFace = Y.faceOfYear(s, cur({ [kid.id]: { born: 1 }, [ids[0]]: { rescue: 1 } }));
  check('çocuk da yılın yüzü olabilir', kidFace.id === kid.id && kidFace.c === true && Y.faceSentence(kidFace).includes(kid.name), kidFace && Y.faceSentence(kidFace));
  const many = { n: 'Ela', a: {}, r: { art: 2, grandmaster: 1, wed: 1 } };
  check('yüzün cümlesi en özel izi anlatır, geçen yılın izini yinelemez', Y.faceKey(many) === 'grandmaster' && Y.faceKey(many, 'grandmaster') === 'wed' && Y.faceKey({ r: { art: 1 } }, 'art') === 'art' && Y.faceKey({ r: {} }) === 'quiet');
  const goneFace = Y.faceOfYear(s, cur({ 9999: { died: 1, art: 1 } }, { 9999: { n: 'Nermin', a: { hair: 'long' }, age: 71 } }));
  check('vefat eden saygıyla anılır; ayrılıp giden seçilmez', goneFace.gone && Y.faceSentence(goneFace).includes('aramızdan ayrıldı') && Y.faceSentence(goneFace).includes('yadigâr') && Y.faceOfYear(s, cur({ 8888: { art: 2 } })).id !== 8888, Y.faceSentence(goneFace));

  // ---- Kart: piyasa bildiriminden ayrı saatte, bir kez, oyunu durdurmadan; bekler
  const cards = [];
  const toasts = [];
  watch.push(game.events.on('yearbook:ready', () => cards.push(s.time.hour)));
  watch.push(game.events.on('market:cycleChanged', () => toasts.push(s.time.hour)));
  const paused = s.time.paused;
  H(20);
  check('kart öğlen çıkar, piyasa bildirimi sabah; tek kart, oyun durmaz', cards.length === 1 && toasts.length === 1 && cards[0] - toasts[0] >= 3 && paused === s.time.paused && !document.querySelector('.archive-panel:not([hidden])'), { cards, toasts });
  const dir = sc().storyDirector;
  for (let i = 0; i < 6; i++) dir.tick(500);
  const card = dir.visible.find((c) => c.event === 'yearbook:ready');
  check('kart kendiliğinden solmaz, metni ve düğmesi doğru', card?.text === '1. Yıl geride kaldı. Yıllığa bak.' && card.action.label === 'Yıllığı aç', JSON.stringify([dir.visible, dir.queue].map((l) => l.map((c) => c.text))));
  dir.act(card?.uid);
  game.ui.render();
  check('düğme Yıllık sayfasını açar, kart kalkar ve yeniden çıkmaz', !document.querySelector('.yearbook-view').hidden && document.querySelector('.yearbook-title').textContent.includes('1. Yıl') && !dir.visible.includes(card) && s.yearbook.seen === 1);
  game.events.emit('ui:toggleStats');

  // ---- a) yıl dönümünde kaydet / yükle
  const load = (text) => { localStorage.setItem('lmgame.save.v2', text); game.events.emit('ui:load'); };
  const kept = JSON.stringify(s.yearbook.years);
  load(snapText());
  H(30);
  check('a) yıl dönümünden sonra kaydet / yükle ikinci sayfa yazmaz, sayfa aynı kalır', s.yearbook.years.length === 1 && JSON.stringify(s.yearbook.years) === kept, [JSON.stringify(s.yearbook.years), kept]);
  load(beforeTurn);
  const n0 = closed.length;
  H(3);
  check('a) dönümden önceki kayıttan yıl yeniden bir kez döner', s.yearbook.years.length === 1 && closed.length === n0 + 1 && JSON.stringify(s.yearbook.years[0].c) === JSON.stringify(page1.c));
  const late = JSON.parse(beforeTurn);
  late.time = { ...late.time, day: 29, hour: 0, minute: 5 }; // gün dönümünün tam ortasında yazılmış kayıt
  load(JSON.stringify(late));
  const y1 = s.yearbook.years.length;
  H(26);
  check('a) dönüm anında yazılmış kayıt açılınca sayfa bir kez yazılır', y1 === 1 && s.yearbook.years.length === 1 && s.yearbook.cur.y === 2 && !s.yearbook.cur.p);

  // ---- b) Eski kayıtlar
  for (const [name, text] of [['v42', big], ['v42 takvim', shifted]]) {
    load(text);
    const src = JSON.parse(text);
    const info = Y.yearInfo(s);
    const base = Y.residentsOf(s).length;
    check(`b) ${name}: defter bu yılla ve yarım olarak başlar, geçmiş sayfa uydurulmaz`, s.yearbook.cur.y === info.year && s.yearbook.cur.p === true && !s.yearbook.years.length && s.yearbook.cur.d0 === src.time.day && s.yearbook.wish === null, { y: info.year, d: info.dayOfYear });
    const joins = { in: 0, born: 0, died: 0, left: 0 };
    const offs = [game.events.on('population:joined', () => joins.in++), game.events.on('family:childBorn', () => joins.born++), game.events.on('population:died', () => joins.died++), game.events.on('population:left', ({ reason }) => reason !== 'death' && joins.left++)];
    const last = info.firstDay + 27;
    setClock(last, 23);
    H(1);
    offs.forEach((off) => off());
    const e = s.yearbook.years[0];
    const p = e && Y.pageOf(s, e);
    check(`b) ${name}: yıl doğru günde döner; büyük sayaçlar sayfaya sızmaz`, e?.y === info.year && e.p && e.d1 === last && Y.yearInfo(s).year === info.year + 1 && Object.entries(joins).every(([k, v]) => (e.c[k] ?? 0) === v) && !e.c.wed && !e.c.ok && (e.c.built ?? 0) < 5, e?.c);
    check(`b) ${name}: sayfa "yılın ortasında" der, sayı bozuk değil`, p?.partial.includes('yılın ortasında tutulmaya başlandı') && !/NaN|undefined|null/.test(JSON.stringify([p.story, p.lines, p.welfare, p.population, p.face.text])) && e.pop[0] === base, p?.partial);
  }

  // ---- c) 15 yıllık sentetik kayıt
  let book = { cur: null, years: [], old: [], wish: null, picked: [], offered: [], seen: 0 };
  const people = s.characters.filter((c) => !c.role);
  s.calendar = null;
  let big1 = 0;
  const openings = [];
  const faces = [];
  for (let y = 1; y <= 15; y++) {
    s.time.day = (y - 1) * 28 + 1;
    book.cur = Y.openYear(s);
    for (const c of people) book.cur.f[c.id] = { wed: 1, art: 3, parent: 2, petition: 2, rescue: 3 };
    for (const k of ['b', 'w', 'd']) book.cur.names[k] = ['Gülümser', 'Abdurrahman', 'Şehrazat'];
    for (const k of ['stats']) for (const c of ['births', 'weddings', 'deaths', 'emigrants', 'buildingsCompleted']) s[k][c] = (s[k][c] ?? 0) + 12;
    s.history = Array.from({ length: 64 }, (_, i) => ({ day: y * 28 - 63 + i, population: 100 + i, welfare: 100, stock: 1, gold: 1 }));
    s.time.day = y * 28 + 1;
    const e = Y.closeYear(s, book, { k: 'scarves', n: 600, g: 420, st: 'missed' });
    Y.addYear(book, e);
    openings.push(e.o);
    faces.push(e.face.id);
    big1 = Math.max(big1, bytes(e));
  }
  check('c) 12 ayrıntılı yıl, 3 tek satır', book.years.length === 12 && book.old.length === 3 && book.years[0].y === 4 && book.old[2].y === 3 && book.old.every((o) => o.t.length <= YEARBOOK.lineChars), book.old);
  check('c) bir yıl en çok 1,5 KB; 15 yıl en çok 20 KB', big1 <= 1536 && bytes(book) <= 20480, `${big1} / ${bytes(book)} bayt`);
  check('c) art arda iki yıl aynı kalıpla başlamaz, aynı yüz üst üste gelmez', openings.every((o, i) => !i || o !== openings[i - 1]) && faces.every((f, i) => !i || f !== faces[i - 1]), openings.join(' '));
  const again = Y.sanitizeYearbook(JSON.parse(JSON.stringify(book)));
  check('c) gidiş dönüş aynı', JSON.stringify(again.years) === JSON.stringify(book.years) && JSON.stringify(again.old) === JSON.stringify(book.old));
  const broken = [null, 5, {}, { cur: { y: 'x' }, years: [3, { y: 2 }, null], old: 'a', wish: { st: 'active', k: 'yok' }, picked: [[1]] }, { cur: { y: 2, base: { born: 1 } }, years: [{ y: 1, pop: [1, 2], hi: 'x', cp: [1], face: { n: 3 } }] }].map((d) => Y.sanitizeYearbook(d));
  check('bozuk alanlar atılır, yükleme çökmez', broken[0] === null && broken[1] === null && broken[3].years.length === 0 && broken[3].wish === null && broken[4].cur === null && broken[4].years.length === 1 && Boolean(Y.pageOf(s, broken[4].years[0]).story));
  watch.forEach((off) => off());
  return out;
}, { big: read('save-v42.json'), shifted: read('save-v42-takvim.json') });
results.push(...out);
const ok = report(errors);
await browser.close();
process.exit(ok ? 0 : 1);
