// (42.1) Duygusal tempo ölçümü: oyunun olaylarını yalnızca DİNLER (oyun durumuna ve üreteçlere dokunmaz); 42.0 ve 42.1 kodunda aynı çalışır.
// Kullanım: autopilot.mjs --tempo  (koşu başında installTempo, sonunda readTempo); çıktı satırları ve JSON'daki `tempo` alanı.
//   Sayılar: dostluk / yakın arkadaşlık / aşk / evlilik / ruh ikizi / doğum / vefat / atışma / barışma, ilk aşk ve ilk düğün günü,
//   gün başına sol alt kart (gösterilen), bildirim (toast) ve günlük satırı, hava satırı, ikilem sayısı / tekrarı / aralığı, ilk ikilem günü.

export async function installTempo(page) {
  await page.evaluate(() => {
    const game = window.game;
    const T = (window.__tempo = {
      counts: {}, firstDay: {}, day: () => game.state.time.day,
      cards: { shown: 0, byEvent: {}, perDay: {} }, toasts: { total: 0, byTone: {}, perDay: {} }, journal: { total: 0, weather: 0, perDay: {}, pair: {} },
      dilemmas: [], dilemmaDays: [],
    });
    const bump = (key, n = 1) => {
      T.counts[key] = (T.counts[key] ?? 0) + n;
      T.firstDay[key] ??= game.state.time.day;
    };
    const day = () => game.state.time.day;
    const on = (name, fn) => game.events.on(name, fn);
    on('relationship:levelUp', ({ level }) => { if (level?.key === 'friend') bump('friend'); if (level?.key === 'bestFriend') bump('bestFriend'); });
    on('relationship:partnered', () => bump('romance'));
    on('relationship:married', () => bump('wedding'));
    on('chemistry:kindred', () => bump('kindred'));
    on('family:childBorn', () => bump('birth'));
    on('population:died', () => bump('death'));
    on('relationship:quarrel', () => bump('quarrel'));
    on('relationship:reconciled', () => bump('reconcile'));
    on('want:fulfilled', () => bump('wantDone'));
    on('story:shown', () => {
      T.cards.shown++;
      T.cards.perDay[day()] = (T.cards.perDay[day()] ?? 0) + 1;
    });
    on('toast', ({ tone, text }) => {
      T.toasts.total++;
      const kind = String(text ?? '').replace(/[0-9%+\-.,!]+/g, '').trim().split(/\s+/).slice(0, 3).join(' ');
      T.toasts.byKind ??= {};
      T.toasts.byKind[kind] = (T.toasts.byKind[kind] ?? 0) + 1;
      T.toasts.byTone[tone ?? 'info'] = (T.toasts.byTone[tone ?? 'info'] ?? 0) + 1;
      T.toasts.perDay[day()] = (T.toasts.perDay[day()] ?? 0) + 1;
    });
    const WEATHER = /^(Yağmur başladı|Gökyüzü bulutlandı|Bulutlar dağıldı|Sabah sisi|Gök gürledi|Hava )/;
    on('journal:added', (entry) => {
      T.journal.total++;
      T.journal.perDay[day()] = (T.journal.perDay[day()] ?? 0) + 1;
      if (WEATHER.test(entry?.text ?? '')) T.journal.weather++;
      // aynı çiftin aynı günkü art arda kayıtları: "A ile B" ya da "A ve B" ile başlayan satırlar
      const m = /^(.+?) (ile|ve) (.+?) /.exec(entry?.text ?? '');
      if (m) {
        const key = `${day()}:${[m[1], m[3]].sort().join('|')}`;
        T.journal.pair[key] = (T.journal.pair[key] ?? 0) + 1;
      }
    });
    on('dilemma:opened', ({ active }) => {
      if (active?.kind) return; // sefer macerası ve hikâye zinciri bölümü ikilem sayılmaz
      T.dilemmas.push({ day: day(), id: active?.id ?? '?' });
    });
    // kart süzgeci / otomatik ilerleme: kartlar headless'ta da akar
    const sd = game.scenes?.current?.storyDirector;
    if (sd) sd.autoTick = true;
  });
}

export async function readTempo(page) {
  return page.evaluate(() => {
    const T = window.__tempo;
    if (!T) return null;
    const s = window.game.state;
    const days = Math.max(1, s.time.day);
    const sum = (o) => Object.values(o).reduce((a, b) => a + b, 0);
    const gaps = [];
    for (let i = 1; i < T.dilemmas.length; i++) gaps.push(T.dilemmas[i].day - T.dilemmas[i - 1].day);
    const seen = new Map();
    let repeats = 0;
    let repeats28 = 0;
    for (const d of T.dilemmas) {
      if (seen.has(d.id)) { repeats++; if (d.day - seen.get(d.id) < 28) repeats28++; }
      seen.set(d.id, d.day);
    }
    const pairMerged = Object.values(T.journal.pair).filter((n) => n > 1).length;
    const sd = window.game.scenes?.current?.storyDirector;
    const people = s.characters.filter((c) => !c.role);
    return {
      days,
      counts: T.counts,
      firstDay: T.firstDay,
      cardsShown: T.cards.shown,
      cardsPerDay: Math.round((T.cards.shown / days) * 100) / 100,
      cardsByEvent: (() => { const o = {}; for (const e of sd?.shownLog ?? []) o[e.event] = (o[e.event] ?? 0) + 1; return o; })(),
      toasts: T.toasts.total,
      toastsPerDay: Math.round((T.toasts.total / days) * 100) / 100,
      toastsByTone: T.toasts.byTone,
      toastsByKind: Object.fromEntries(Object.entries(T.toasts.byKind ?? {}).sort((x, y) => y[1] - x[1]).slice(0, 90)),
      journal: T.journal.total,
      journalPerDay: Math.round((T.journal.total / days) * 100) / 100,
      weatherLines: T.journal.weather,
      pairRepeatsInADay: pairMerged,
      dilemmas: T.dilemmas.length,
      dilemmaFirstDay: T.dilemmas[0]?.day ?? null,
      dilemmaGapAvg: gaps.length ? Math.round((gaps.reduce((a, b) => a + b, 0) / gaps.length) * 10) / 10 : null,
      dilemmaRepeats: repeats,
      dilemmaRepeatsWithin28: repeats28,
      dilemmaIds: T.dilemmas.map((d) => `${d.day}:${d.id}`),
      children: people.filter((c) => c.isChild).length,
      adults: people.filter((c) => !c.isChild).length,
      welfare: null,
      treasury: Math.floor(s.resources.gold ?? 0),
      totalCardsAll: sum(T.cards.perDay),
    };
  });
}
