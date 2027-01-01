// (57.1) Süren karşılıkların ölçümü: seçimden sonraki günlerde sakinin gerçekten ne yaptığı (test 57.4 ve oyun günlüğü kullanır).
/** Sayfaya window.habits57 kurar (trouble57'den sonra). */
export async function installHabits(page) {
  await page.evaluate(async () => {
    const { ACTIVITIES } = await import('/src/data/activities.js');
    const H = window.echo57;
    const st = () => game.state;
    const sc = () => game.scenes.current;
    const get = (id) => sc().world.getCharacter(id);
    const stamp = () => st().time.day * 24 + st().time.hour + st().time.minute / 60;
    window.habits57 = {
      /** days gün boyunca sakinin görevlerini dakika olarak toplar: { gün: { iş: dk, etkinlik: dk, outNear: dk } } */
      watch(id, days, { hook = null } = {}) {
        const out = {};
        const end = st().time.day + days;
        let last = st().totalMinutes;
        for (let i = 0; i < 90000 && st().time.day <= end; i++) {
          H.tick();
          const m = st().totalMinutes - last;
          last = st().totalMinutes;
          const c = get(id);
          if (!c) break;
          const d = (out[st().time.day] ??= { work: 0, acts: {}, place: {}, near: 0, jobs: {} });
          const t = c.task;
          if (t && t.phase === 'perform') {
            const a = ACTIVITIES[t.activity];
            d.acts[t.activity] = (d.acts[t.activity] ?? 0) + m;
            if (a?.kind === 'work') { d.work += m; const b = sc().world.getBuilding(t.workBuildingId ?? t.buildingId); d.place[b?.type ?? '?'] = (d.place[b?.type ?? '?'] ?? 0) + m; }
            if (t.activity === 'troubleTrial') { const b = sc().world.getBuilding(t.buildingId); d.place[b?.type ?? '?'] = (d.place[b?.type ?? '?'] ?? 0) + m; }
          }
          // Gece (21:00-05:00) kapısının yakınında dışarıda geçen süre
          const h = st().time.hour;
          const home = sc().world.getBuilding(c.homeId);
          if ((h >= 21 || h < 5) && c.visible && home && Math.hypot(c.tileX - home.tileX, c.tileY - home.tileY) <= 6) d.near += m;
          hook?.(c);
        }
        return out;
      },
    };
  });
}
