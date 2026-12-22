// (47.0) Arkadaş eleştirisi ölçümü: oyunu yalnızca DİNLER / OKUR (durum yazmaz, zar çekmez). autopilot.mjs --social47 ile açılır.
//   Atışma  : 14 günde 3+ kez atışan çiftlerin sonu (dost oldu mu, kaç günde), barışmadan Dost'a geçiş süresi.
//   Buluşma : 17:00-22:00 arası her yarım saatte serbest sakinler nerede; en kalabalık yerin payı; ayrı yer sayısı.
//   Şenlik  : şenlikte en yakın komşu uzaklığı (karo) ve en dolu 3x3 karedeki kişi sayısı.
export async function installSocial47(page) {
  await page.evaluate(() => {
    const game = window.game;
    const S = (window.__social47 = { pairs: {}, venues: {}, samples: 0, topShare: 0, places: 0, free: 0, fest: { n: 0, near: 0, crowd: 0, people: 0 }, last: -1 });
    const now = () => game.state.totalMinutes;
    const pair = (a, b) => (S.pairs[a.id < b.id ? `${a.id}-${b.id}` : `${b.id}-${a.id}`] ??= { q: [], r: [], f: [], names: `${a.name}/${b.name}` });
    const on = (n, fn) => game.events.on(n, fn);
    on('relationship:quarrel', ({ a, b }) => pair(a, b).q.push(now()));
    on('relationship:reconciled', ({ a, b }) => pair(a, b).r.push(now()));
    on('relationship:levelUp', ({ a, b, level }) => level.key === 'friend' && pair(a, b).f.push(now()));
    const base = game.update.bind(game);
    game.update = (dt) => {
      base(dt);
      const slot = Math.floor(now() / 30);
      if (slot === S.last) return;
      S.last = slot;
      const st = game.state;
      const people = st.characters.filter((c) => !c.away && !c.role && c.task && c.task.phase === 'perform');
      if (st.events.festival.active) {
        const f = people.filter((c) => c.task.activity === 'festival' && c.visible);
        if (f.length >= 5) {
          const near = f.map((c) => Math.min(...f.filter((o) => o !== c).map((o) => Math.hypot(o.x - c.x, o.y - c.y) / 16)));
          S.fest.n++;
          S.fest.people += f.length;
          S.fest.near += near.reduce((a, b) => a + b, 0) / near.length;
          S.fest.crowd += Math.max(...f.map((c) => f.filter((o) => Math.abs(o.x - c.x) <= 24 && Math.abs(o.y - c.y) <= 24).length));
        }
        return;
      }
      if (st.time.hour < 17 || st.time.hour >= 22) return;
      const kinds = ['social', 'leisure'];
      const acts = window.__acts47;
      const free = people.filter((c) => kinds.includes(acts[c.task.activity]?.kind));
      if (free.length < 5) return;
      const at = {};
      for (const c of free) {
        const key = c.task.buildingId ? `${c.task.activity}#${c.task.buildingId}` : `${c.task.activity}@${Math.round(c.x / 64)},${Math.round(c.y / 64)}`;
        at[key] = (at[key] ?? 0) + 1;
        S.venues[c.task.activity] = (S.venues[c.task.activity] ?? 0) + 1;
      }
      S.samples++;
      S.free += free.length;
      S.topShare += Math.max(...Object.values(at)) / free.length;
      S.places += Object.keys(at).length;
    };
  });
  await page.evaluate(async () => { window.__acts47 = (await import('/src/data/activities.js')).ACTIVITIES; });
}

export async function readSocial47(page) {
  return page.evaluate(() => {
    const S = window.__social47;
    const st = window.game.state;
    const day = 1440;
    let hot = 0, hotFriends = 0, fast = 0, recs = 0, recFriend = 0;
    const gaps = [];
    for (const [key, p] of Object.entries(S.pairs)) {
      const heated = p.q.length >= 3;
      if (heated) {
        hot++;
        if ((st.relationships[key] ?? 0) >= 40) hotFriends++;
      }
      for (const r of p.r) {
        recs++;
        const f = p.f.find((t) => t >= r);
        if (f !== undefined && f - r <= 5 * day) recFriend++;
        if (f !== undefined) gaps.push((f - r) / day);
      }
      // art arda atışırken dost olma: Dost olduğu andan önceki 10 günde 2+ atışma
      for (const f of p.f) if (p.q.filter((t) => t < f && f - t <= 10 * day).length >= 2) fast++;
    }
    const total = Object.values(S.venues).reduce((a, b) => a + b, 0) || 1;
    const r1 = (x) => Math.round(x * 100) / 100;
    return {
      quarrels: st.stats.quarrels, reconciliations: st.stats.reconciliations,
      hotPairs: hot, hotPairsNowFriends: hotFriends, friendWhileFighting: fast, reconciles: recs, friendWithin5Days: recFriend,
      gapMedian: gaps.length ? r1(gaps.sort((a, b) => a - b)[gaps.length >> 1]) : null,
      venues: Object.fromEntries(Object.entries(S.venues).sort((a, b) => b[1] - a[1]).map(([k, v]) => [k, `%${Math.round((v / total) * 100)}`])),
      topShare: r1(S.topShare / (S.samples || 1)), places: r1(S.places / (S.samples || 1)), free: r1(S.free / (S.samples || 1)),
      festival: { samples: S.fest.n, people: r1(S.fest.people / (S.fest.n || 1)), nearest: r1(S.fest.near / (S.fest.n || 1)), crowd3x3: r1(S.fest.crowd / (S.fest.n || 1)) },
      crimes: st.justice?.stats ?? null, levels: Object.values(st.relationships).reduce((o, v) => { const k = v >= 75 ? 'best' : v >= 40 ? 'friend' : v >= 10 ? 'acq' : v >= -10 ? 'stranger' : v >= -25 ? 'dislike' : 'rival'; o[k] = (o[k] ?? 0) + 1; return o; }, {}),
      trust: st.trust?.value, people: st.characters.length, day: st.time.day, tier: st.town?.tier,
    };
  });
}
