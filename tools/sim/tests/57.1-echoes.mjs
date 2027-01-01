// Aşama 57.1 — 36 seçeneğin hepsi: aynı gün haritada görülen karşılık (en geç 6 saat), en az 2 gün iz, 3-12 gün içinde seçime göre dönüş,
// sohbet sözleri, konu kişisi öldüğünde / bina yıkıldığında / şenlik ve krizde doğru davranış, küçük kaynak etkisi. Küçük kasabada, oyunun
// kendi olaylarıyla; aradaki günler gerçek gün dönümleriyle hızlı geçilir (gerçek günler: echo-log.mjs, docs/playtest/57-kararlar.md).
import { openGame, createChecks } from '../lib.mjs';
import { festivalTown } from '../scene53.mjs';
import { installEcho } from '../scene57.mjs';

const { results, report } = createChecks();
const { browser, page, errors } = await openGame({ seed: 5 });
await festivalTown(page, { people: 18, venue: 'fountain', evening: true });
await installEcho(page);
const out = await page.evaluate(async () => {
  const H = echo57;
  const { E, ECHO, DILEMMAS } = H;
  const { ECHO_SCENES } = await import('/src/data/echoScenes.js');
  const { ECHO_RETURNS } = await import('/src/data/echoReturns.js');
  const { ECHO_TALK, ECHO_TALK_KID } = await import('/src/data/echoTalk.js');
  const { ECHO_SHORT } = await import('/src/data/echoes.js');
  const { ECHO_KINDS, ECHO_HELD } = await import('/src/art/sprites/echoProps.js');
  const { getFestivalProp } = await import('/src/art/sprites/festival.js');
  const { GESTURES } = await import('/src/data/gestures.js');
  const { getSeason } = await import('/src/data/seasons.js');
  const { buildConversation } = await import('/src/systems/Talk.js');
  const out = [];
  const check = (name, ok, detail = '') => out.push({ name, ok: Boolean(ok), detail: String(detail).slice(0, 700) });
  const st = game.state;
  const sc = () => game.scenes.current;

  // 0) Veri: her seçeneğin sahnesi, izi, dönüşü, sohbeti ve Yıllık satırı var; adı geçen her eşya, hareket ve görünüş tanımlı
  const missing = [];
  const defs = Object.entries(ECHO_SCENES).map(([k, d]) => [k, d]).concat(Object.entries(ECHO_RETURNS).map(([k, d]) => [`${k} dönüş`, d.scene]));
  for (const key of H.keys) if (!ECHO_SCENES[key]?.trace || !ECHO_RETURNS[key]?.scene || !ECHO_TALK[key] || !ECHO_SHORT[key]) missing.push(key);
  for (const [k, d] of defs) {
    for (const [kind] of [...(d.props ?? []), ...(d.trace?.props ?? []), ...(d.trace?.hurt ?? [])]) if (!ECHO_KINDS.includes(kind)) missing.push(`${k}: ${kind}`);
    for (const r of [...(d.guests ?? []), ...(d.folk ?? [])]) for (const a of r.a) {
      const [g, p] = a.replace(/[<>^v]$/, '').split(':');
      if (!['sit', 'work'].includes(g) && !GESTURES[g]) missing.push(`${k}: ${a}`);
      if (p && g !== 'work' && !getFestivalProp(p)) missing.push(`${k}: ${a}`);
    }
    for (const talk of [...(d.say ?? []), ...(d.later?.say ?? [])]) for (const [w, t] of talk) if (t.length > ECHO.speechChars || (w[0] === 'x' ? !d.crowd && !d.crew : !(w[0] === 'g' ? d.guests : d.folk)?.[w[1]])) missing.push(`${k}: ${w} ${t}`);
  }
  check('57.1: 36 seçeneğin sahnesi, izi, dönüşü, sohbeti tanımlı; eşya ve hareketler gerçek', H.keys.length === 36 && !missing.length && Object.keys(ECHO_HELD).every((p) => getFestivalProp(p)), missing.join(' | '));
  const asks = H.keys.filter((k) => ECHO_RETURNS[k].ask);
  check('57.1: dönüşlerin en çok üçte biri ikinci seçim sorar', asks.length <= 12 && asks.length > 0, asks.length);

  // Kasaba: bütün kararların yapıları (bazı kartlar ve yapılar gelişmiş kasaba ister)
  const topTier = (fn) => { const t = st.town.tier; st.town.tier = 3; try { return fn(); } finally { st.town.tier = t; } };
  H.to(9);
  st.time.day = 30; // orta oyun kartlarının en erken günü geçmiş olsun
  st.events.festival.lastDay = 1e6; // akşam şenliği bu ölçümde araya girmesin
  st.crisis.nextRaidDay = 1e6;
  sim.unlockAllParcels();
  sim.give({ wood: 9999, stone: 9999, food: 900, gold: 900, iron: 500, wool: 200, bread: 300 });
  for (const t of ['sheepFarm', 'garden', 'garden', 'healerHut', 'guardTower', 'cabin', 'cabin', 'workshop']) topTier(() => sim.place(t));
  const adults = () => st.characters.filter((c) => !c.isChild && !c.role && !c.emigrating);
  adults()[2].skills.building = 1e5; // şehrin gözüne giren usta
  for (const [i, kid] of st.characters.filter((c) => c.isChild).entries()) kid.parentIds = adults().slice(i * 2, i * 2 + 2).map((c) => c.id);
  if (!st.animals.some((a) => a.kind === 'dog')) { st.animalMeta.lastPetDay = 0; for (let i = 0; i < 6 && !st.animals.some((a) => a.kind === 'dog'); i++) { st.animalMeta.lastPetDay = -99; topTier(() => sc().animals.petArrival()); } }
  const hasDog = () => st.animals.some((a) => a.kind === 'dog');
  const refill = () => { Object.assign(st.resources, { wood: 900, stone: 900, food: Math.ceil(sc().economy.limit('food') * 0.8 + 50), gold: 900, iron: 500, wool: 200, bread: 300 }); for (const c of st.characters) { Object.assign(c.needs, { hunger: 90, energy: 90, fun: 70, social: 70 }); c.illness = null; c.loyalty = Math.max(0, c.loyalty); } };
  const season = (key) => {
    const want = DILEMMAS[key].requires?.seasons;
    if (!want) return;
    let offset = st.calendar?.offset ?? 0;
    while (!want.includes(getSeason(st.time.day, offset).key) || getSeason(st.time.day, offset).dayOfSeason > 1) offset++;
    st.calendar = { offset };
  };
  const calm = () => { st.weather.type = 'sunny'; st.weather.rain = 0; st.crisis.raid = null; };

  const table = {};
  const cards = [];
  game.events.on('echo:returned', (p) => cards.push(p));
  const play = (key, { between = null, nights = null } = {}) => {
    const [k, o] = key.split('.');
    const r = { key };
    refill();
    st.dilemma.history = {};
    st.dilemma.storm = null;
    season(k);
    H.prepare(k, o);
    refill();
    calm();
    H.at(H.hourOf(k));
    if (!topTier(() => H.open(k))) return { ...r, fail: `açılmadı (${JSON.stringify(DILEMMAS[k].requires)})` };
    r.views = st.dilemma.active.views.length;
    if (!H.choose(o)) return { ...r, fail: `seçilemedi ${JSON.stringify(st.dilemma.active.options.find((x) => x.id === o))}` };
    const e = H.echo();
    const t0 = st.totalMinutes;
    if (ECHO_SCENES[key].start) { H.nights(1); H.at(6); H.tick(2); } // sabahı bekle: çocuk ertesi sabah döner
    const scene = H.scene('day');
    if (!scene) return { ...r, fail: 'sahne yok' };
    r.limit = k === 'lostChild' ? 14 * 60 : 360;
    for (let i = 0; i < 225 * 6 && scene.phase === 'come'; i++) { if (i % 60 === 0) refill(); H.tick(); }
    H.tick(60);
    r.late = st.totalMinutes - t0;
    r.phase = scene.phase;
    r.people = scene.guests.filter((g) => g.m.arrived).length + scene.folk.filter((f) => f.c).length;
    r.things = scene.props.length + scene.guests.filter((g) => g.cart).length;
    r.seen = scene.seen;
    // İz: sahne biter, ertesi iki gün hâlâ haritada
    for (let i = 0; i < 225 * 3 && sc().echoes.scenes.includes(scene) && !scene.def.till; i++) H.tick();
    if (sc().echoes.scenes.includes(scene)) { sc().echoes.leave(scene); sc().echoes.finish(scene); }
    if (st.dilemma.storm) { st.dilemma.storm.at = st.totalMinutes; H.tick(3); }
    const left = () => sc().echoes.traces.length;
    r.trace = [left()];
    H.nights(1);
    r.trace.push(left());
    H.nights(1);
    r.trace.push(left());
    // Sohbet: ikisi de kararı bilir
    const pair = adults().filter((c) => ![e.w, e.w2].includes(c.id) && E.knows(c, e)).slice(0, 2);
    const talk = pair.length === 2 && E.talkEcho(st, ...pair);
    r.talk = talk ? talk.variant : null;
    between?.(e);
    if (nights !== null) H.nights(nights); else H.nights(Math.max(0, e.u - st.time.day));
    calm();
    const had = { ...st.resources };
    const n = cards.length;
    for (let d = 0; d < 9 && !Number.isFinite(e.r); d++) {
      if (d) H.nights(1);
      calm();
      if (st.seasonFestival) st.seasonFestival.stage = null;
      H.at(11);
      for (let i = 0; i < 225 * 9 && !Number.isFinite(e.r); i++) { if (i % 60 === 0) { calm(); for (const c of st.characters) c.needs.hunger = Math.max(c.needs.hunger, 60); } H.tick(); }
    }
    r.gap = Number.isFinite(e.r) ? e.r - e.d : null;
    r.x = e.x ?? null;
    r.back = sc().echoes.scenes.find((s) => s.kind === 'back')?.guests.length ?? 0;
    if (st.dilemma.active?.kind === 'echo') { r.ask = st.dilemma.active.options.map((x) => [x.id, x.ok, x.detail]); r.askText = st.dilemma.active.text; H.choose(st.dilemma.active.options.find((x) => x.ok).id); }
    r.card = cards.length > n ? cards.at(-1) : null;
    r.gain = Object.fromEntries(['food', 'wood', 'wool', 'gold'].map((x) => [x, Math.round((st.resources[x] ?? 0) - (had[x] ?? 0))]));
    for (const s of [...sc().echoes.scenes]) { sc().echoes.leave(s); sc().echoes.finish(s); }
    st.echoes.day = 0;
    st.echoes.q = [];
    return r;
  };

  const base = H.snapshot();
  const fresh = () => { st.restore(structuredClone(base)); game.scenes.switchTo('town'); st.time.speed = 4; st.dilemma.nextDay = 1e6; }; // her karar aynı kasabayla başlar (kimse yaşlanmasın)
  let last = '';
  for (const key of H.keys) {
    if (key.split('.')[0] !== last) fresh();
    last = key.split('.')[0];
    table[key] = play(key);
  }
  fresh();
  const all = Object.values(table);
  const list = (f) => all.filter(f).map((r) => `${r.key} ${JSON.stringify(r.fail ?? r.trace ?? '')}`).join(' | ');
  check('57.1: 36 seçeneğin hepsi oyunun kendi penceresiyle açılıp seçilir', all.length === 36 && !all.some((r) => r.fail), all.filter((r) => r.fail).map((r) => `${r.key}: ${r.fail}`).join(' | ') || all.length);
  const good = all.filter((r) => !r.fail);
  check('57.1: aynı gün en geç 6 saatte (kayıp çocuk: ertesi sabah 08:00) haritada görülür: kişiler ya da eşyalar', good.every((r) => r.phase === 'play' && r.late <= r.limit && r.people + r.things > 0), good.filter((r) => !(r.phase === 'play' && r.late <= r.limit && r.people + r.things > 0)).map((r) => `${r.key} ${r.phase} ${r.late} ${r.people}`).join(' | ') || `en geç ${Math.max(...good.map((r) => r.late))} dk`);
  check('57.1: sahnenin yolcuları ve eşyaları görünür karolarda', good.every((r) => r.seen >= 0.85), good.filter((r) => r.seen < 0.85).map((r) => `${r.key} ${r.seen}`).join(' | '));
  check('57.1: iz en az 2 gün sürer', good.every((r) => r.trace.every((n) => n > 0)), list((r) => !r.fail && r.trace.some((n) => !n)));
  check('57.1: dönüş 3-12 gün içinde gelir, haritada bir anı ve kartı vardır', good.every((r) => r.gap >= 3 && r.gap <= 12 && !r.x && r.card && r.back > 0), good.filter((r) => !(r.gap >= 3 && r.gap <= 12 && !r.x && r.card && r.back > 0)).map((r) => `${r.key} ${r.gap} ${r.x} kart:${Boolean(r.card)} ${r.back}`).join(' | '));
  check('57.1: kart kararı hatırlatır: kaç gün önce, ne seçilmişti; adlar dolu, günlük ve Yıllık satırı var', good.every((r) => r.card && r.card.text.startsWith(`${r.gap} gün önce `) && !/[{}]|undefined|null/.test(r.card.text + r.card.line + r.card.short)), good.filter((r) => r.card && /[{}]|undefined|null/.test(r.card.text + r.card.line + r.card.short)).map((r) => r.card.text).join(' | '));
  const texts = good.map((r) => r.card?.text.replace(/^\d+ gün önce /, ''));
  check('57.1: her seçeneğin dönüşü başkadır', new Set(texts).size === good.length, `${new Set(texts).size}/${good.length}`);
  check('57.1: ikinci seçim eski kararı hatırlatır, en az iki seçenek karşılanabilir ve etkisi yazılıdır', good.filter((r) => r.ask).length === asks.length && good.filter((r) => r.ask).every((r) => /gün önce/.test(r.askText) && r.ask.length === 2 && r.ask.some((x) => x[1]) && r.ask.every((x) => x[2])), JSON.stringify(good.filter((r) => r.ask).map((r) => [r.key, r.ask.map((x) => x[1])])));
  check('57.1: dönüşün kaynak etkisi küçüktür (en çok ±20 birim)', Object.values(ECHO_RETURNS).every((d) => [d.fx, d.hurtFx, ...(d.ask?.options ?? []).flatMap((o) => [o.fx, o.cost])].every((f) => ['food', 'wood', 'wool', 'gold'].every((x) => Math.abs(f?.[x] ?? 0) <= 20))));
  check('57.1: kararı yaşayanlar onu konuşabilir', good.filter((r) => r.talk).length >= 30, `${good.filter((r) => r.talk).length} seçenek; yok: ${good.filter((r) => !r.talk).map((r) => r.key).join(', ')}`);

  // Sohbet bankası: bütün sözler dolu adlarla en çok 45 harf, açılış ile karşılık çifti tam
  const long = [];
  const vars = { who: 'Şehriban', who2: 'Abdullah', dog: 'Karabaş', town: 'Dutluca' };
  for (const [key, t] of Object.entries(ECHO_TALK)) {
    for (const s of Object.values(t).flat()) { const x = E.fillVars(s, vars); if (!x || x.length > 45) long.push(`${key}: ${x ?? s}`); }
    if (t.pro.length !== t.py.length || t.pro.length !== t.pn.length || t.con.length !== t.cy.length || t.con.length !== t.cn.length || t.back.length !== t.br.length) long.push(`${key}: çift eksik`);
  }
  check('57.1: sohbet sözleri en çok 45 harf, her açılışın kendi karşılığı var; çocukların da sözü var', !long.length && Object.keys(ECHO_TALK_KID).length === 12, long.join(' | '));

  // Aynı karar: beğenen ve beğenmeyen ayrı konuşur; sonradan gelen bilmez
  refill(); calm(); H.at(9);
  st.echoes = { q: [{ k: 'bards', o: 'fair', d: st.time.day - 1, u: st.time.day + 6 }] };
  const said = { pro: 0, con: 0 };
  let cut = 0;
  for (const a of adults()) for (const b of adults().slice(0, 6)) {
    if (a === b) continue;
    const t = buildConversation(st, sc().world, a, b, { onlyTopicId: 'town_decision', ignoreHistory: true, salt: a.id });
    if (!t) continue;
    said[t.variant.split('|')[1]]++;
    if (t.turns.some((x) => x.text.length > 45 || x.text.includes('…'))) cut++;
  }
  const late = adults()[0];
  const mem = late.memories;
  late.memories = [...mem, { day: st.time.day + 1, hour: 9, text: 'Kasabaya göçmen olarak katıldı', icon: 'heart', kind: 'arrival', fond: true }];
  const blind = E.talkEcho(st, late, adults()[1]) === null;
  late.memories = mem;
  check('57.1: beğenen de beğenmeyen de konuşur; sonradan gelen kararı bilmez; kesik söz yok', said.pro > 0 && said.con > 0 && !cut && blind, JSON.stringify([said, cut, blind]));

  // Konu kişisi ölürse, bina yıkılırsa, kriz ve şenlik
  st.echoes = null;
  const died = play('masterOffer.feast', { between: (e) => { const c = st.characters.find((x) => x.id === e.w); sc().lifecycle.die(c); } });
  check('57.1: konunun kişisi yaşamıyorsa dönüş sessizce iptal olur (kart yok)', died.x === 'kişi yok' && !died.card, JSON.stringify([died.x, died.fail, died.card?.text]));
  const razed = play('wolves.fence', { between: () => { for (const b of [...sc().world.getCompleted('sheepFarm')]) sc().construction.demolishAt(b.tileX, b.tileY); for (const b of [...st.buildings.filter((x) => x.type === 'sheepFarm')]) sc().world.removeBuilding(b); } });
  check('57.1: ağıl yıkıldıysa çitin dönüşü gelmez', razed.x === 'ağıl yok' && !razed.card, JSON.stringify([razed.x, razed.fail]));
  sim.place('sheepFarm');
  refill(); calm(); H.nights(1); H.at(9);
  const day = st.time.day;
  st.echoes = { q: [{ k: 'refugees', o: 'feed', d: day - 6, u: day }, { k: 'bards', o: 'show', d: day - 5, u: day }] };
  st.crisis.raid = { id: 1, arriveAt: st.totalMinutes + 2000 };
  H.at(11); H.tick(30);
  const inRaid = sc().echoes.scenes.length;
  st.crisis.raid = null;
  st.dilemma.history = { storm: st.time.day };
  H.at(12); H.tick(30);
  const inChoice = sc().echoes.scenes.length;
  st.dilemma.history = {};
  sc().seasonFestivals.announce(); // mevsim şenliği duyuruldu
  H.at(13); H.tick(30);
  const inFest = sc().echoes.scenes.length;
  fresh(); refill(); calm(); H.nights(3); H.at(13);
  st.echoes = { q: [{ k: 'refugees', o: 'feed', d: st.time.day - 6, u: st.time.day }, { k: 'bards', o: 'show', d: st.time.day - 5, u: st.time.day }] };
  const n0 = cards.length;
  H.at(14);
  for (let i = 0; i < 225 * 8; i++) { if (i % 60 === 0) calm(); H.tick(); }
  check('57.1: baskın beklerken, aynı gün karar açılmışken ve büyük şenlikte dönüş ertelenir; günde en çok bir dönüş', !inRaid && !inChoice && !inFest && cards.length === n0 + 1 && st.echoes.q.filter((x) => x.r === undefined).length === 1, JSON.stringify([inRaid, inChoice, inFest, cards.length - n0, st.echoes.q]));

  // Şehre giden ustanın dönmesi: aynı ad, aynı yüz, aynı meslek
  const { portraitFor } = E;
  const c = adults().find((x) => Object.keys(x.skills).length) ?? adults()[0];
  const e = { k: 'masterOffer', o: 'release', d: st.time.day - 5, u: st.time.day, w: c.id, n: [c.name, null], m: portraitFor(c), r: st.time.day };
  const face = JSON.stringify(c.appearance);
  sc().desertion.depart(c);
  st.echoes.q = [e];
  if (!sc().dilemmas.optionStatus({ requires: 'freeBed' }).ok) sim.place('cabin');
  const back = sc().echoes.bringBack(e);
  check('57.1: giden usta dönerse aynı ad, yüz ve meslekle döner; kasabaya bir kez katılır', back?.name === c.name && JSON.stringify(back.appearance) === face && st.characters.filter((x) => x.name === c.name).length === 1 && !e.m, back?.name);

  // Kuraklık: yağmurda ve ardından iki gün açılmaz; karardan sonra izi durdukça yağmur gelmez
  fresh(); refill(); season('drought');
  st.dilemma.history = {}; st.dilemma.storm = null;
  const sky = (type, rain, ago) => { Object.assign(st.weather, { type, rain, rainedAt: st.totalMinutes - ago * 1440 }); return topTier(() => sc().dilemmas.eligible('drought')); };
  const dry = [sky('rainy', 1, 0), sky('rainy', 0, 5), sky('sunny', 0, 1), sky('sunny', 0, 3)];
  st.echoes = { q: [{ k: 'drought', o: 'wait', d: st.time.day, u: st.time.day + 6, p: [sc().world.landmarks.plaza.centerX, sc().world.landmarks.plaza.centerY + 2] }] };
  const kinds = new Set();
  for (let i = 0; i < 60; i++) { sc().weather.changeWeather(); kinds.add(st.weather.type); }
  for (let h = 0; h < 24; h++) { sc().weather.rollSpecial(h); kinds.add(st.weather.type); }
  st.echoes = null;
  check('57.1: kuraklık kartı yağmurda ve son iki günde yağdıysa açılmaz; karardan sonraki günlerde yağmur gelmez', dry.join() === 'false,false,false,true' && !kinds.has('rainy') && !kinds.has('thunderstorm'), JSON.stringify([dry, [...kinds]]));

  // Kayıp çocuk: sabah seçilir, akşam 18:00'de açılır; bulunana dek görünmez; kaydet-aç çocuğu da pencereyi de kaybetmez
  const lostRun = (o, reloads) => {
    fresh(); refill(); calm();
    st.dilemma.history = Object.fromEntries(Object.keys(DILEMMAS).filter((k) => k !== 'lostChild').map((k) => [k, st.time.day]));
    H.keep = 'lostChild';
    H.at(9);
    st.dilemma.nextDay = 0;
    st.weather.type = 'sunny';
    H.at(10); H.tick(3);
    const r = { morning: st.dilemma.active?.id ?? null, dusk: st.dilemma.dusk?.id ?? null };
    if (reloads) H.saveLoad();
    H.at(18); H.tick(2);
    r.opened = st.dilemma.active?.id === 'lostChild' ? st.time.hour : null;
    if (r.opened === null) return { ...r, why: [E.townBusy(st, 15), sc().dilemmas.eligible('lostChild'), st.dilemma, st.time, st.characters.filter((c) => c.isChild).length, st.crisis?.raid, st.seasonFestival, st.weather.type] };
    const id = st.dilemma.active.who;
    const kid = () => st.characters.find((c) => c.id === id);
    r.hidden = [kid()?.visible];
    if (reloads) { H.saveLoad(); H.tick(200); r.kept = st.dilemma.active?.id === 'lostChild'; r.hidden.push(kid()?.visible); }
    refill(); // seçim bedelleri
    if (!H.choose(o)) return { ...r, fail: 'seçilemedi' };
    H.tick(60);
    r.hidden.push(kid()?.visible);
    if (reloads) { H.saveLoad(); H.tick(5); r.hidden.push(kid()?.visible); }
    const from = st.time.day;
    for (let i = 0; i < 225 * 15 && !H.echo()?.f; i++) H.tick();
    r.found = [st.time.day - from, st.time.hour, Boolean(H.echo()?.f), kid()?.visible, kid()?.away ?? null];
    if (reloads) { H.saveLoad(); r.found.push(kid()?.away ?? null); }
    r.count = st.characters.filter((c) => c.id === id).length;
    return r;
  };
  const lost = { all: lostRun('all', true), guards: lostRun('guards', true), wait: lostRun('wait', false) };
  const okLost = (r, days, a, b) => r.morning === null && r.dusk === 'lostChild' && r.opened === 18 && r.kept !== false && r.hidden.every((v) => v === false) && r.found?.[0] === days && r.found[1] >= a && r.found[1] <= b && r.found[2] && r.found[3] && !r.found[4] && !r.found[5] && r.count === 1;
  check('57.1: kayıp çocuk kartı akşam 18:00\'de açılır, çocuk bulunana dek görünmez, herkes arasınca aynı akşam bulunur; kaydet-aç hiçbirini kaybetmez', okLost(lost.all, 0, 18, 21), JSON.stringify(lost.all));
  check('57.1: bekçiler çocuğu sabah erkenden bulur, sabah beklenirse çocuk 08:00\'den önce kendi döner', okLost(lost.guards, 1, 5, 7) && okLost(lost.wait, 1, 6, 7), JSON.stringify([lost.guards, lost.wait]));

  // Ustanın aletini genç alır; kasabada genç yoksa kart ve söz değişir
  const giftRun = (young) => {
    fresh(); refill(); calm(); H.at(9);
    const list = adults();
    for (const c of list) if (c.age <= 24 || c.lifeStage === 'youth') Object.assign(c, { age: 35, lifeStage: 'adult' });
    const who = list[2];
    if (young) for (const c of list.slice(4, 8)) Object.assign(c, { age: 20 });
    const echo = { k: 'masterOffer', o: 'pay', d: st.time.day - 6, u: st.time.day - 4, w: who.id, n: [who.name, null] };
    const scene = E.returnFor ? E.returnFor(st, echo).scene : ECHO_RETURNS['masterOffer.pay'].scene;
    st.echoes = { q: [echo] };
    const n = cards.length;
    H.at(16);
    let taker = null;
    for (let i = 0; i < 225 * 4 && !(taker && cards.length > n); i++) { if (i % 60 === 0) { calm(); for (const c of st.characters) c.needs.hunger = 90; } H.tick(); taker ??= sc().echoes.scenes.find((s) => s.kind === 'back')?.folk[1]?.c ?? null; }
    return { age: taker?.age ?? null, text: cards.length > n ? cards.at(-1).text : null, line: scene.say.at(-1)[0][1] };
  };
  const gift = [giftRun(true), giftRun(false)];
  check('57.1: ustanın aletini genç biri alır; genç yoksa kart ve söz gençlerden söz etmez', gift[0].age !== null && gift[0].age <= 24 && /genç/.test(gift[0].text ?? '') && gift[1].text && !/genç/.test(gift[1].text) && gift[0].line !== gift[1].line, JSON.stringify(gift));

  // Bağlı sözler: önceki söylenmediyse karşılığı da söylenmez (bütün sahneler, sakinler hiç gelmemiş gibi)
  fresh(); refill(); calm();
  const orphan = [];
  const lonely = [];
  for (const [key, d] of defs) for (const list of [d.say ?? [], d.later?.say ?? []]) {
    if (!list.length) continue;
    const echo = { k: 'wolves', o: 'risk', w: adults()[0].id, w2: adults()[1].id, n: ['A', 'B', 'C'] };
    const scene = { id: 'echoT', echo, def: { ...d, say: list }, list, say: 0, turn: 0, wait: 0, speaking: null, lines: [], folk: [], joined: new Set(), guests: (d.guests ?? []).map((g) => ({ ...g, m: { arrived: true }, c: { name: g.l, isTraveler: true } })) };
    for (let p = 0; p < 1; p += 0.004) { for (const g of scene.guests) g.c.speech = null; sc().echoes.speak(scene, { dtSeconds: 9 }, p); }
    const said = new Set(scene.lines.map((l) => l.text));
    for (const talk of list) talk.forEach(([, t], i) => { if (i && said.has(E.fillVars(t, { who: 'A', who2: 'B', dog: 'C' })) && !said.has(E.fillVars(talk[i - 1][1], { who: 'A', who2: 'B', dog: 'C' }))) orphan.push(`${key}: ${t}`); });
    for (const t of ['Köpek gece uluyup ormana dönmez.', 'Siz bilirsiniz. Ben ağılı bağlarım.', 'Haklısınız. Yarın olmazsa öbür gün.', 'Çorbaya bakarken. Hep çorbaya bakarken.', 'Kapağı açınca kaçtılar, yakalayın!', 'O zaman bir kere çal, yürürüz.']) if (said.has(t)) lonely.push(`${key}: ${t}`);
  }
  check('57.1: önceki söz söylenmediyse ona bağlı söz de söylenmez', !orphan.length && !lonely.length, [...orphan, ...lonely].join(' | '));
  return out;
});
results.push(...out);
const ok = report(errors);
await browser.close();
process.exit(ok ? 0 : 1);
