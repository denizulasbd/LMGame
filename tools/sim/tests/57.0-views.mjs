// Aşama 57.0 — "Sakinler ne diyor?": gerçek kasabada 12 kararın görüşleri (en az iki farklı istek, gerçek duruma uygun, en çok 70 harf),
// dinlenenin sevinmesi / dinlenmeyenin kırılması, kaydet-yükle (açık pencere, iz, bekleyen dönüş, süren an), bozuk ve eski kayıt, 1 KB sınırı.
import { openGame, createChecks } from '../lib.mjs';
import { readSave, installEcho } from '../scene57.mjs';

const { results, report } = createChecks();
const { browser, page, errors } = await openGame({ seed: 42 });
await installEcho(page);
const out = await page.evaluate(async ({ raw }) => {
  const H = echo57;
  const { E, ECHO, DILEMMAS } = H;
  const { ECHO_VIEWS } = await import('/src/data/echoViews.js');
  const out = [];
  const check = (name, ok, detail = '') => out.push({ name, ok: Boolean(ok), detail: String(detail).slice(0, 400) });
  const st = game.state;
  const sc = () => game.scenes.current;

  H.load(raw);
  H.to(9);
  const byId = (id) => st.characters.find((c) => c.id === id);
  // 1) Her kararın görüşleri: kasabanın üç ayrı hâlinde (dolu kiler, boş kiler, boş kasa)
  const poor = [];
  const bad = [];
  const wishes = [];
  const speakers = new Set();
  const seen = new Set();
  let shown = 0;
  for (const [mode, set] of Object.entries({ dolu: { food: 900, bread: 200, gold: 900 }, kıt: { food: 45, bread: 0, gold: 300 }, kasasız: { food: 300, bread: 40, gold: 20 } })) {
    const keep = { ...st.resources };
    for (const k of Object.keys(st.resources)) if (['food', 'bread', 'meat', 'fish', 'fruit', 'cheese', 'egg', 'milk', 'berries'].includes(k)) st.resources[k] = 0;
    Object.assign(st.resources, { wood: 300, stone: 300, iron: 100, wool: 60 }, set);
    for (const k of ECHO.dilemmas) {
      const def = DILEMMAS[k];
      const t = def.target ? sc().dilemmas.targetsFor(def) : {};
      const active = { id: k, who: t.who?.id, who2: t.who2?.id };
      const statuses = def.options.map((o) => ({ id: o.id, ...sc().dilemmas.optionStatus(o) }));
      const views = E.pickViews(st, active, statuses);
      shown += views.length;
      if (views.length < 2 || views.length > 3 || new Set(views.map((v) => v.o)).size < 2 || new Set(views.map((v) => v.id)).size !== views.length) poor.push(`${mode}/${k}: ${views.map((v) => v.o)}`);
      for (const v of views) {
        speakers.add(v.id);
        seen.add(v.t);
        if (v.t.length > 70 || /[{}…]/.test(v.t)) bad.push(v.t);
        if (mode === 'dolu' && /dibi gördü|boş(almış)? kiler|kiler boş/i.test(v.t)) bad.push(`dolu kilerde: ${v.t}`);
        if (mode === 'kıt' && /Kiler dolu/.test(v.t)) bad.push(`kıtlıkta: ${v.t}`);
        if (mode === 'kasasız' && /Kasada altın var|Altın kasada durur/.test(v.t)) bad.push(`boş kasada: ${v.t}`);
        if (/koyunlarım/i.test(v.t) && !(byId(v.id).skills.husbandry > 0)) bad.push(`çoban değil: ${v.t}`);
        if (/yoldan geldim/.test(v.t) && !byId(v.id).memories.some((m) => m.kind === 'arrival' && /göçmen/.test(m.text))) bad.push(`göçmen değil: ${v.t}`);
        if (!v.n && !statuses.find((s) => s.id === v.o).ok) bad.push(`kapalı seçenek: ${v.t}`);
        if (v.n) wishes.push(`${mode}/${k}`);
      }
    }
    Object.assign(st.resources, keep);
  }
  check('57.0: her kararda 2-3 sakin konuşur, en az iki farklı seçenek istenir', !poor.length, poor.join(' | ') || `${shown} görüş, ${seen.size} ayrı söz, ${speakers.size} ayrı kişi`);
  check('57.0: görüşler gerçek duruma ve kişiye uyar, en çok 70 harf, yer tutucu kalmaz', !bad.length, bad.join(' | '));
  check('57.0: karşılanamayan seçenek yalnızca dilek olarak söylenir', wishes.every((w) => !w.startsWith('dolu')), wishes.join(', '));
  const lines = Object.values(ECHO_VIEWS).flat();
  check('57.0: görüş bankası: her seçeneğe en az iki söz, hepsi en çok 70 harf', H.keys.every((key) => { const [k, o] = key.split('.'); return ECHO_VIEWS[k].filter((v) => v.o === o).length >= 2; }) && lines.every((v) => v.t.length <= 70), lines.length);

  // 2) Seçim: dinlenen sevinir, dinlenmeyen kırılır; başka kimsenin sadakati görüşten etkilenmez
  Object.assign(st.resources, { food: 900, wood: 300 });
  delete st.dilemma.history.refugees;
  H.to(10);
  Object.assign(st.resources, { food: 900, wood: 300 });
  check('57.0: karar açılır, görüşler pencereye yazılır', H.open('refugees') && st.dilemma.active.views?.length >= 2, JSON.stringify(st.dilemma.active?.views));
  const pane = JSON.stringify(st.dilemma.active.views);
  // 3) Açık pencereyle kaydet / yükle
  H.saveLoad();
  check('57.0: açık pencereyle kaydedip açınca aynı görüşler durur, oyun duraklı bekler', JSON.stringify(st.dilemma.active?.views) === pane && st.time.paused, JSON.stringify(st.dilemma.active?.views));
  // Görüşü olmayan eski açık pencere: açılışta görüş eklenir
  H.saveLoad((old) => { delete old.dilemma.active.views; delete old.echoes; });
  check('57.0: görüşsüz (56 ve öncesi) açık pencere kaydı sorunsuz açılır, görüşler eklenir', st.dilemma.active?.id === 'refugees' && st.dilemma.active.views?.length >= 2 && st.echoes === null, JSON.stringify(st.echoes));
  const views = st.dilemma.active.views.map((v) => ({ ...v }));
  const before = new Map(st.characters.map((c) => [c.id, c.loyalty]));
  const deltas = [];
  const off = game.events.on('loyalty:delta', (e) => /^echo:/.test(e.reason) && deltas.push([e.character.id, e.delta]));
  const pick = views[0].o;
  H.choose(pick);
  off?.();
  const e = H.echo();
  check('57.0: dinlenen memnun, dinlenmeyen kırgın; etki yalnızca görüş verenlerde ve küçük', views.every((v) => { const d = byId(v.id).loyalty - before.get(v.id); return v.o === pick ? d > 0 && d <= 3 : d < 0 && d >= -2; }) && deltas.every(([id]) => views.some((v) => v.id === id)), JSON.stringify(deltas));
  check('57.0: anı defterinde hatırlarlar', views.every((v) => byId(v.id).memories.some((m) => new RegExp(v.o === pick ? 'sözü dinlendi' : 'sözü dinlenmedi').test(m.text) && m.day === st.time.day)));
  check('57.0: karar izlenir: gün, vade (4-8 gün) ve görüşler kayıtta', e?.k === 'refugees' && e.u - e.d >= 4 && e.u - e.d <= 8 && e.v.length === views.length, JSON.stringify(e));
  // 4) Sahne sürerken kaydet / yükle: aynı an, aynı yerde sürer; etki yinelenmez
  H.tick(225 * 2);
  const at = [H.scene('day')?.x, H.scene('day')?.y];
  const loyal = st.characters.reduce((n, c) => n + c.loyalty, 0);
  H.saveLoad();
  const s2 = H.scene('day');
  check('57.0: süren an kayıttan aynı yerde sürer, konuklar yerindedir, sadakat bir kez değişmiştir', s2 && s2.x === at[0] && s2.y === at[1] && s2.phase === 'play' && sc().world.travelers.length > 0 && Math.abs(st.characters.reduce((n, c) => n + c.loyalty, 0) - loyal) < 0.01, JSON.stringify([at, s2?.x, s2?.y, s2?.phase]));
  check('57.0: yolcular nüfusa, konuta ve kayda girmez', !st.characters.some((c) => c.isTraveler) && !JSON.stringify(H.snapshot()).includes('traveler'), st.characters.length);
  // 5) İz ve bekleyen dönüş kayıptan sonra durur; dönüş bir kez gelir
  let n = 0;
  const cards = [];
  const off2 = game.events.on('echo:returned', (p) => cards.push(p.text));
  while (H.scene('day') && n++ < 6000) H.tick();
  const traces = sc().echoes.traces.length;
  H.saveLoad();
  check('57.0: iz kayıttan sonra durur', traces > 0 && sc().echoes.traces.length === traces, `${traces}`);
  H.nights(H.echo().u - st.time.day);
  H.saveLoad();
  // Şenlik duyurusu ya da baskın varsa dönüş ertesi güne kayar
  for (let d = 0; d < 6 && !Number.isFinite(H.echo()?.r); d++) {
    if (d) H.nights(1);
    H.at(11);
    for (let i = 0; i < 225 * 3 && !Number.isFinite(H.echo()?.r); i++) H.tick();
  }
  const mid = H.echo();
  if (st.dilemma.active) H.choose(st.dilemma.active.defaultId);
  H.saveLoad();
  H.tick(225 * 3);
  if (st.dilemma.active?.kind === 'echo') H.choose(st.dilemma.active.defaultId);
  H.nights(2);
  H.at(11);
  H.tick(225);
  off2?.();
  check('57.0: bekleyen dönüş kayıttan sonra gelir ve yalnızca bir kez gelir', Number.isFinite(mid?.r) && cards.length === 1 && /^\d+ gün önce/.test(cards[0]), JSON.stringify([mid, cards]));

  // 6) Bozuk ve şişkin kayıt
  check('57.0: bozuk alanlar atılır, eski kayıtta null', E.sanitizeEchoes(null) === null && E.sanitizeEchoes({ q: 'x' }) === null && E.sanitizeEchoes({ q: [{ k: 'yok', o: 'x', d: 1, u: 3 }, null, { k: 'refugees', o: 'feed', d: 0, u: 1 }] }) === null
    && JSON.stringify(E.sanitizeEchoes({ q: [{ k: 'refugees', o: 'feed', d: 5, u: 9, p: ['a', 1], v: [[1, 5], [2, 1]], w: 'x', x: 7 }], live: { i: 4, b: 0, e: 1 } })) === '{"q":[{"k":"refugees","o":"feed","d":5,"u":9,"v":[[2,1]]}]}');
  const fat = { q: H.keys.slice(0, 9).map((key, i) => ({ k: key.split('.')[0], o: key.split('.')[1], d: 20 + i, u: 27 + i, w: 12345, w2: 54321, n: ['Abdurrahman Efendi', 'Şehriban Hanım', 'Karabaş'], p: [120, -40], b: [101, 102, 103], v: [[111, 1], [222, -1], [333, 1]], ...(i < 2 ? { r: 27 + i, p2: [10, 10] } : {}) })), day: 28, live: { i: 6, b: 0, e: 45000 } };
  fat.q[8].k = 'masterOffer'; fat.q[8].o = 'release'; fat.q[8].m = { n: 'Abdurrahman Efendi', a: { hair: 'short', hairColor: 'brown', skin: 'medium', shirt: 'lavender', pants: 'denim' }, t: ['hardworking', 'socialButterfly'], g: 40, s: [['woodcutting', 4000], ['building', 900]] };
  const slim = E.pruneEchoesForSave(fat);
  const bytes = new TextEncoder().encode(JSON.stringify(slim)).length;
  check('57.0: kayıttaki yer en çok 1 KB; bekleyen dönüşler korunur', bytes <= 1000 && slim.q.filter((x) => x.r === undefined).length >= 5 && slim.q.at(-1).m?.n, `${bytes} bayt, ${slim.q.length} karar`);
  return out;
}, { raw: readSave('save-v42-takvim') });
results.push(...out);
const ok = report(errors);
await browser.close();
process.exit(ok ? 0 : 1);
