// (52) Kasaba Yıllığı ölçümü ve otopilotun dilek davranışı. act: dilekler açılınca yapılabilir olanı (önce mal dileğini) seçer, mal deposunun
// yarısından çoğu doluyken "Depodan ver" der; autopilot.mjs --no-wishes bunu kapatır (yıllık yine yazılır, dilekler cevapsız kalır).
// Olay günlüğü, yıllık sayfalarının metni ve kayıt boyutu JSON'da `yearbook52`; özet: summary52.mjs.

export async function installWish52(page, { act = true } = {}) {
  await page.evaluate((act) => {
    const { game } = window;
    const s = game.state;
    const L = (window.__wish52 = { act, log: [], given: {}, cards: [] });
    const at = () => ({ day: s.time.day, hour: s.time.hour });
    const on = (name, fn) => game.events.on(name, fn);
    on('yearbook:ready', ({ year }) => L.cards.push({ year, ...at() }));
    on('yearbook:closed', () => L.log.push({ ...at(), what: 'offered', year: s.yearbook.wish?.y, opts: s.yearbook.wish?.opts.map((o) => ({ ...o })) }));
    on('yearWish:chosen', ({ wish }) => L.log.push({ ...at(), what: 'chosen', year: wish.y, k: wish.k, n: wish.n }));
    on('yearWish:given', ({ res, qty, wish }) => { L.given[res] = (L.given[res] ?? 0) + qty; L.log.push({ ...at(), what: 'given', year: wish.y, res, qty }); });
    on('yearWish:done', ({ wish }) => L.log.push({ ...at(), what: 'done', year: wish.y, k: wish.k }));
    on('festival:started', ({ theme }) => !theme && L.log.at(-1)?.what === 'done' && L.log.push({ ...at(), what: 'party' }));
    if (!act) return;
    on('time:hour', (hour) => {
      const w = s.yearbook?.wish;
      if (!w || hour < 8 || hour > 20) return;
      if (w.st === 'open') {
        const goods = window.__yearWishes?.YEAR_WISHES;
        if (!goods) return;
        const pick = w.opts.find((o) => o.easy && goods[o.k].res) ?? w.opts.find((o) => o.easy) ?? w.opts[0];
        game.events.emit('ui:chooseWish', { key: pick.k });
      } else if (w.st === 'active') {
        const res = window.__yearWishes?.YEAR_WISHES[w.k].res;
        if (res && s.resources[res] > game.scenes.current.economy.limit(res) / 2) game.events.emit('ui:giveWish');
      }
    });
  }, act);
  await page.evaluate(async () => { window.__yearWishes = await import('/src/data/yearWishes.js'); });
}

export async function readWish52(page) {
  return page.evaluate(async () => {
    const { pageOf } = await import('/src/systems/Yearbook.js');
    const s = window.game.state;
    const bytes = (o) => new TextEncoder().encode(JSON.stringify(o)).length;
    const snap = window.game.scenes.current.saves.snapshot();
    const total = bytes(snap);
    const { yearbook, ...rest } = snap;
    return {
      ...window.__wish52,
      pages: (yearbook?.years ?? []).map((y) => ({ ...pageOf(s, y), raw: y, bytes: bytes(y) })),
      save: { total, without: bytes(rest), yearbook: bytes(yearbook ?? null) },
    };
  });
}
