// (57.1) On dert: her biri gerçek durumdan doğar, şartı kalkınca sessizce kapanır, aynı seçenek kişiye göre farklı biter,
// karar o kişinin hayatında görünen bir şeyi değiştirir. 30 yolun tamamı: node tools/sim/trouble-log.mjs (belge ve ölçüm).
import { createChecks } from '../lib.mjs';
import { readSave } from '../scene57.mjs';
import { openTown, playPath, KEYS } from '../trouble-log.mjs';

const { browser, page, errors } = await openTown();
const { results, report } = createChecks();
const raw = readSave('save-v42-takvim');

const out = await page.evaluate(async ({ raw, keys }) => {
  const H = trouble57;
  const { TROUBLES, TROUBLE_KEYS } = await import('/src/data/troubles.js');
  const { TROUBLE_SCENES, TROUBLE_RETURNS, TROUBLE_TALK, TROUBLE_SHORT } = await import('/src/data/troubleStory.js');
  const { ECHO } = await import('/src/data/echoes.js');
  const out = [];
  const check = (name, ok, detail = '') => out.push({ name, ok: Boolean(ok), detail });
  const ids = keys.map((k) => k.split('.'));
  check('10 dert, her birinde 3 seçenek', TROUBLE_KEYS.length === 10 && TROUBLE_KEYS.every((k) => TROUBLES[k].opts.length === 3 && ids.filter((x) => x[0] === k).length === 3));
  const missing = keys.filter((k) => !TROUBLE_SCENES[k] || !TROUBLE_RETURNS[k] || !TROUBLE_TALK[k] || !TROUBLE_SHORT[k]);
  check('her seçeneğin anı, izi, dönüşü, sohbeti var', !missing.length, missing.join(', '));
  const bubbles = Object.values({ ...TROUBLE_SCENES, ...Object.fromEntries(Object.entries(TROUBLE_RETURNS).map(([k, r]) => [`${k}>`, r.scene])) })
    .flatMap((s) => s.say).flat().map(([, t]) => t.replace(/\{[^}]+\}/g, 'Elif Naz'));
  const talk = Object.values(TROUBLE_TALK).flatMap((t) => Object.values(t).flat()).map((t) => t.replace(/\{[^}]+\}/g, 'Elif Naz'));
  // Sohbet ve balonda doldurulmamış yer tutucu ({who:da} gibi) görünmez: metinler oyunun kendi doldurucularından geçer
  const Talk = await import('/src/systems/Talk.js');
  const { fillVars } = await import('/src/systems/Echoes.js');
  const names = { who: 'Elif', who2: 'Ozan', dog: 'Pamuk', town: 'Dutluca' };
  const lines = [...Object.values(TROUBLE_TALK).flatMap((t) => Object.values(t).flat()).map((t) => Talk.fillTemplate(t, Talk.decisionVars(names))),
    ...Object.values({ ...TROUBLE_SCENES, ...Object.fromEntries(Object.entries(TROUBLE_RETURNS).map(([k, r]) => [`${k}>`, r.scene])) }).flatMap((s) => s.say).flat().map(([, t]) => fillVars(t, names) ?? t)];
  const rawLines = lines.filter((t) => /[{}]/.test(t));
  check('sözlerde doldurulmamış yer tutucu yok', !rawLines.length, rawLines.slice(0, 3).join(' | '));
  check('balon sözü en çok 45 harf', bubbles.concat(talk).every((t) => t.length <= ECHO.speechChars), bubbles.concat(talk).filter((t) => t.length > ECHO.speechChars).slice(0, 3).join(' | '));

  // Aynı seçenek, iki farklı kişilik: farklı sonuç (en az 8 örnek); pencere cümleleri en çok 90 harf
  let differ = 0;
  const long = [];
  const examples = [];
  for (const k of TROUBLE_KEYS) {
    H.load(raw);
    H.prepare(k);
    const pool = H.T.FINDERS[k](game.state);
    for (const o of TROUBLES[k].opts.map((x) => x.id)) {
      const seen = {};
      for (const x of pool) {
        const def = H.T.windowDef(game.state, { k, w: x.w, w2: x.w2 });
        if (!def) continue;
        const opt = def.options.find((y) => y.id === o);
        seen[opt.bad ? 'bad' : 'good'] ??= opt.result;
        for (const t of [def.text, ...def.views.map((v) => v.t), ...def.options.map((y) => y.detail), ...def.options.map((y) => y.result)]) if (t && t.length > 90) long.push(t);
        if (seen.bad && seen.good) break;
      }
      if (seen.bad && seen.good && seen.bad !== seen.good) { differ++; examples.push(`${k}.${o}`); }
    }
  }
  check('aynı seçenek kişiye göre farklı biter (en az 8 örnek)', differ >= 8, `${differ}: ${examples.join(', ')}`);
  check('pencere cümlesi en çok 90 harf', !long.length, long.slice(0, 2).join(' | '));

  // Şartı kalkan dert sessizce kapanır: sakin beklemeye hazırken şart kalkar, saat başında dert düşer
  const sc = () => game.scenes.current;
  const closes = {
    shy: (w, w2) => sc().relationships.pair(w, w2),
    tired: (w) => { w.workplaceId = null; },
    lonely: (w, w2) => sc().relationships.set(w, w2, 70),
    night: (w) => { w.homeId = null; },
    purse: (w) => { w.coins = 90; },
    crowded: (w) => { for (const c of game.state.characters) if (c !== w && c.homeId === w.homeId) c.homeId = null; },
  };
  const closed = [];
  H.load(raw);
  for (const [k, change] of Object.entries(closes)) {
    H.prepare(k);
    const x = H.T.FINDERS[k](game.state)[0];
    if (!x) { closed.push(`${k}: aday yok`); continue; }
    game.state.echoes.t.c = { k, w: x.w, w2: x.w2 ?? null, d: game.state.time.day, v: 0, l: 0 };
    change(sc().world.getCharacter(x.w), sc().world.getCharacter(x.w2));
    sc().troubles.onHour(12);
    if (sc().troubles.current || game.state.dilemma.active) closed.push(`${k}: kapanmadı`);
  }
  check('şartı kalkan dert pencere açmadan sessizce kapanır', !closed.length, closed.join(', '));
  return out;
}, { raw, keys: KEYS });
results.push(...out);

// Kalıcı değişiklik baştan sona (taşınma), dönüş beklerken kaydet-aç; ayrıca çıraklık ve yeni evcil hayvan seçimde görülür.
const r = await playPath(page, raw, 'night.move');
results.push({ name: 'night.move: taşınma oyunun sisteminden geçer', ok: (r.changes ?? []).some((t) => t.includes('taşındı')), detail: (r.changes ?? []).join('; ') });
results.push({ name: 'night.move: an, iz, sohbet ve 3-12 günde dönüş', ok: !r.fails.length, detail: r.fails.join(', ') });
results.push({ name: 'sakinin kartında anı satırı kalır', ok: Boolean(r.memory), detail: r.memory ?? '' });

const save = await page.evaluate(({ raw }) => {
  const H = trouble57;
  const changes = {};
  let pupKey = 'pup.keep';
  for (const [k, o] of [['path', 'own'], ['pup', 'keep']]) {
    H.load(raw);
    H.prepare(k, o);
    const call = H.call(k, { o });
    const chosen = !call.fail && H.window() && H.choose(o);
    changes[k] = chosen ? chosen.changes.join('; ') : call.fail;
    if (k === 'pup' && chosen) pupKey = H.E.keyOf(chosen.echo);
  }
  const before = JSON.stringify(game.state.echoes.q.map((e) => [e.k, e.o, e.d, e.u, e.w]));
  echo57.saveLoad();
  const after = JSON.stringify(game.state.echoes.q.map((e) => [e.k, e.o, e.d, e.u, e.w]));
  let returns = 0;
  const off = game.events.on('echo:returned', (p) => { if (p.echo.k === 'pup') returns++; });
  const back = H.back(pupKey);
  echo57.nights(3);
  off?.();
  const bytes = new TextEncoder().encode(JSON.stringify(game.state.echoes)).length;
  // Boş kese: akşam işi emekli olanı kalıcı işe geri döndürmez
  H.load(raw);
  H.prepare('purse', 'job');
  const poor = H.call('purse', { o: 'job' });
  let elder = 'sahne yok';
  if (!poor.fail && H.window()) {
    const c = game.scenes.current.world.getCharacter(poor.w);
    c.retired = true;
    c.workplaceId = null;
    elder = H.choose('job') && c.workplaceId === null ? 'işsiz' : `iş ${c.workplaceId}`;
  }
  return { elder, changes, same: before === after, back: !back.fail, returns, bytes };
}, { raw });
results.push({ name: 'gencin yolu: çıraklık gerçekten başlar', ok: /çırak/.test(save.changes.path ?? ''), detail: save.changes.path });
results.push({ name: 'bulunan yavru: kasabaya yeni bir evcil hayvan katılır', ok: /katıldı/.test(save.changes.pup ?? ''), detail: save.changes.pup });
results.push({ name: 'dönüş beklerken kaydet-aç: hiçbir şey kaybolmaz', ok: save.same && save.back, detail: JSON.stringify(save) });
results.push({ name: 'dönüş bir kez olur', ok: save.returns === 1, detail: `${save.returns}` });
results.push({ name: 'boş kese: akşam işi emekliyi işe geri döndürmez', ok: save.elder === 'işsiz', detail: save.elder });
results.push({ name: '57 alanı dertlerle birlikte en çok 1,5 KB', ok: save.bytes <= 1536, detail: `${save.bytes} bayt` });

// Karar sohbetleri: her konuya uyan söz en çok %10, aynı açılış iki gün üst üste gelmez
const talk = await page.evaluate(async ({ raw }) => {
  const T = await import('/src/systems/Talk.js');
  const D = await import('/src/data/talk.js');
  const generic = new Set([...Object.values(D.LOW_MOOD_REPLIES).flat(), ...Object.values(D.TALK_THIRD_CHIMES).flat()].map((x) => x?.t ?? x));
  const H = echo57;
  H.load(raw);
  H.prepare('bards', 'fair');
  H.to(H.hourOf('bards'));
  if (!H.open('bards') || !H.choose('fair')) return { chats: 0 };
  const out = { chats: 0, turns: 0, generic: 0, repeats: 0 };
  const last = new Map();
  for (let d = 0; d < 3; d++) {
    H.nights(1);
    const people = game.state.characters.filter((c) => !c.role && !c.away).slice(0, 14);
    const today = new Set();
    people.forEach((a, i) => {
      const b = people[(i + 1 + d) % people.length];
      if (i % 3 === 0) b.needs.energy = 10;
      const chat = T.buildConversation(game.state, game.scenes.current.world, a, b, { onlyTopicId: 'town_decision', ignoreHistory: true, salt: i });
      if (!chat) return;
      out.chats++;
      today.add(chat.turns[0].text);
      for (const t of chat.turns) if (t.tone !== 'wave') { out.turns++; if (generic.has(t.text)) out.generic++; }
    });
    for (const line of today) { if (last.get(line) === d - 1) out.repeats++; last.set(line, d); }
  }
  return out;
}, { raw });
results.push({ name: 'karar sohbetinde her konuya uyan söz en çok %10', ok: talk.chats > 10 && talk.generic <= talk.turns * 0.1, detail: JSON.stringify(talk) });
results.push({ name: 'aynı açılış cümlesi iki gün üst üste gelmez', ok: talk.repeats === 0, detail: JSON.stringify(talk) });

const ok = report(errors);
await browser.close();
process.exit(ok ? 0 : 1);
