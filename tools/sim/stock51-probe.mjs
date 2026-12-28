// (51) "Kararın Bedeli" ölçümü: gün gün refah, sadakat, güven, nüfus, üşüme saati ve her malın stoku / üretimi / tüketimi / dolu depo
// yüzünden boşa gideni. Oyunun durumunu yazmaz; yalnızca olayları dinler ve EconomySystem.add / spend çağrılarını sayar.
// Kullanım: autopilot.mjs --stock51 (koşu başında installStock51, sonunda readStock51); JSON `stock51`, özet: summary51.mjs.

export async function installStock51(page) {
  await page.evaluate(async () => {
    const game = window.game;
    const s = game.state;
    const eco = game.scenes.current.economy;
    const TS = await import('/src/systems/TownStatus.js');
    const LO = await import('/src/systems/Loyalty.js');
    const fresh = () => ({ hours: 0, welfare: 0, shown: 0, full: 0, cold: 0, parts: {}, cap: {}, made: {}, used: {}, lost: {} });
    const P = (window.__stock51 = { days: [], hours: [] }); // hours: [gün, ihtiyaç, ham refah, sadakat, eksik lüks] (yalnızca 51 ve sonrası)
    let cur = fresh();
    const bump = (map, key, v) => (map[key] = (map[key] ?? 0) + v);

    P.lostBy = {}; // (yapı türü -> boşa giden) dolu depoya üretenler
    let maker = null;
    const origProduce = eco.produce.bind(eco);
    eco.produce = (resource, amount, building = null) => { maker = building?.type ?? null; try { return origProduce(resource, amount, building); } finally { maker = null; } };
    let refund = 0;
    const origRefund = eco.refund.bind(eco);
    eco.refund = (...args) => { refund++; try { return origRefund(...args); } finally { refund--; } };
    const origAdd = eco.add.bind(eco);
    eco.add = (resource, amount, source = null) => {
      const added = origAdd(resource, amount, source);
      if (!refund) {
        if (added > 0) bump(cur.made, resource, added);
        const lost = Math.floor(amount) - added;
        if (lost > 0) {
          bump(cur.lost, resource, lost);
          bump((P.lostBy[resource] ??= {}), maker ?? 'diğer', lost);
        }
      }
      return added;
    };
    const origSpend = eco.spend.bind(eco);
    eco.spend = (cost = {}) => {
      const ok = origSpend(cost);
      if (ok) for (const [r, v] of Object.entries(cost ?? {})) if (v > 0) bump(cur.used, r, v);
      return ok;
    };

    const goods = () => Object.keys(s.resources).filter((r) => Number.isFinite(eco.limit(r)));
    game.events.on('time:hour', () => {
      const shown = TS.townHappiness(s);
      cur.hours += 1;
      cur.shown += shown;
      const b = TS.welfareBreakdown?.(s).parts;
      if (b) P.hours.push([s.time.day, b.needs, b.needs + b.beauty + b.bonus + b.golden, LO.pulseStats(s).avg, b.late].map((v) => Math.round(v * 100) / 100));
      for (const [k, v] of Object.entries(TS.welfareBreakdown?.(s).parts ?? {})) bump(cur.parts, k, v); // yalnızca 51 ve sonrası
      cur.welfare += s.town?.welfare ?? shown;
      if (shown >= 99.5) cur.full += 1;
      if (s.heating?.cold) cur.cold += 1;
      for (const r of goods()) if ((s.resources[r] ?? 0) >= eco.limit(r)) bump(cur.cap, r, 1);
    });
    game.events.on('time:newDay', (day) => {
      const st = LO.pulseStats(s);
      const h = Math.max(1, cur.hours);
      const stock = {};
      const limit = {};
      for (const r of goods()) {
        stock[r] = Math.floor(s.resources[r] ?? 0);
        limit[r] = eco.limit(r);
      }
      P.days.push({
        day: day - 1, tier: s.town?.tier ?? 1, welfare: cur.welfare / h, shown: cur.shown / h, fullHours: cur.full, coldHours: cur.cold, parts: Object.fromEntries(Object.entries(cur.parts).map(([k, v]) => [k, Math.round((v / h) * 10) / 10])),
        loyalty: st.avg, bitter: st.n ? st.counts.bitter / st.n : 0, trust: s.trust?.value ?? null, reputation: s.crown?.reputation ?? null,
        pop: s.characters.filter((c) => !c.role).length, gold: Math.floor(s.resources.gold ?? 0), food: TS.foodSupply(s),
        capHours: cur.cap, stock, limit, made: cur.made, used: cur.used, lost: cur.lost,
      });
      cur = fresh();
    });
  });
}

export async function readStock51(page) {
  return page.evaluate(() => window.__stock51 ?? null);
}
