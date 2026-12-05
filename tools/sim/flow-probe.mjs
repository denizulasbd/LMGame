// (43.0) Bağlı Ekonomi akış ölçümü: oyunun durumunu yazmaz, yalnızca EconomySystem ve olayları okur / sayar.
// Kullanım: autopilot.mjs --flow (koşu başında installFlow, sonunda readFlow); çıktı satırları `(43.0) akış ...` ve JSON `flow` alanı.

export async function installFlow(page) {
  await page.evaluate(() => {
    const game = window.game;
    const scene = game.scenes?.current;
    const eco = scene?.economy;
    const s = game.state;
    if (!eco || !s) return;

    const F = (window.__flow43 = {
      res: {},
      gold: {
        in: { tax: 0, harbor: 0, crate: 0, contract: 0, trader: 0, decree: 0, event: 0, other: 0 },
        out: { levy: 0, upkeep: 0, import: 0, buildHire: 0, parcel: 0, decree: 0, event: 0, other: 0 },
        byDay: {},
        inCum: {},
        upkeepCum: {},
      },
      pendingCrate: {},
      lastDockedCrateRatio: 0,
      sampledDays: new Set(),
      builtEver: new Set(),
    });

    const ensureRes = (r) => {
      if (!F.res[r]) {
        F.res[r] = {
          produced: 0,
          fromTrade: 0,
          out: { eaten: 0, input: 0, build: 0, upkeep: 0, decree: 0, export: 0, trade: 0, spoiled: 0, heating: 0, other: 0 },
          capDays: 0,
          endStock: 0,
        };
      }
      return F.res[r];
    };
    for (const r of Object.keys(s.resources ?? {})) ensureRes(r);

    // Caller classification via stack trace (read-only, zero game state mutation)
    function classifySpend(stack) {
      if (stack.includes('EconomySystem.consumeFood') || stack.includes('consumeFood')) return { res: 'eaten', gold: 'event' };
      if (stack.includes('GranarySystem')) return { res: 'spoiled', gold: 'other' };
      if (stack.includes('UpkeepSystem')) return { res: 'upkeep', gold: 'upkeep' };
      if (stack.includes('ConstructionSystem')) return { res: 'build', gold: 'buildHire' };
      if (stack.includes('HireSystem')) return { res: 'build', gold: 'buildHire' };
      if (stack.includes('ParcelSystem')) return { res: 'build', gold: 'parcel' };
      if (stack.includes('HarborSystem')) {
        if (stack.includes('grandVoyage') || stack.includes('launchGrandVoyage') || stack.includes('startGrandVoyage')) {
          return { res: 'export', gold: 'decree' };
        }
        return { res: 'export', gold: 'decree' };
      }
      if (stack.includes('TradePostSystem')) {
        if (stack.includes('import') || stack.includes('buyImport')) return { res: 'trade', gold: 'import' };
        return { res: 'export', gold: 'import' };
      }
      if (stack.includes('EventSystem')) return { res: 'trade', gold: 'event' };
      if (stack.includes('CrownSystem')) {
        if (stack.includes('levy') || stack.includes('Levy') || stack.includes('collect')) return { res: 'decree', gold: 'levy' };
        return { res: 'decree', gold: 'decree' };
      }
      if (stack.includes('CivicSystem') || stack.includes('LuxurySystem')) return { res: 'decree', gold: 'decree' };
      if (stack.includes('HeatingSystem')) return { res: 'heating', gold: 'other' };
      if (
        stack.includes('BehaviorSystem') ||
        stack.includes('HerdSystem') ||
        stack.includes('CraftingSystem') ||
        stack.includes('CellarSystem') ||
        stack.includes('RefinerySystem')
      ) {
        return { res: 'input', gold: 'buildHire' };
      }
      if (stack.includes('PurseSystem')) return { res: 'eaten', gold: 'other' };
      if (
        stack.includes('DilemmaSystem') ||
        stack.includes('CrisisSystem') ||
        stack.includes('RiteSystem') ||
        stack.includes('PetitionSystem') ||
        stack.includes('TownDecorSystem') ||
        stack.includes('TrustSystem') ||
        stack.includes('GuestSystem') ||
        stack.includes('FeastSystem')
      ) {
        return { res: 'other', gold: 'event' };
      }
      if (stack.includes('TownLevelSystem')) return { res: null, gold: null }; // internal balance transfer
      return { res: 'other', gold: 'other' };
    }

    function classifyAdd(stack, source) {
      if (stack.includes('EconomySystem.refund') || stack.includes('TownLevelSystem')) return null;
      if (stack.includes('EventSystem') || stack.includes('TradePostSystem')) return 'fromTrade';
      return 'produced';
    }

    // Track crate ratio for harbor export gold splitting
    game.events.on('harbor:cratePrepared', ({ cargo } = {}) => {
      for (const [r, v] of Object.entries(cargo ?? {})) F.pendingCrate[r] = (F.pendingCrate[r] ?? 0) + v;
    });
    game.events.on('harbor:boatDocked', ({ cargo } = {}) => {
      const totalUnits = Object.values(cargo ?? {}).reduce((a, b) => a + b, 0);
      const crateUnits = Object.values(F.pendingCrate).reduce((a, b) => a + b, 0);
      F.lastDockedCrateRatio = totalUnits > 0 ? Math.min(1, crateUnits / totalUnits) : 0;
      F.pendingCrate = {};
    });

    // Track buildings ever constructed (functional or under construction)
    const scanBuildings = () => {
      for (const b of s.buildings ?? []) {
        if (b.functional || b.underConstruction) F.builtEver.add(b.type);
      }
    };
    scanBuildings();

    // Daily snapshot for capDays and gold treasury
    const sampleDay = (d) => {
      if (d < 1 || F.sampledDays.has(d)) return;
      F.sampledDays.add(d);
      F.gold.byDay[d] = Math.floor(s.resources.gold ?? 0);
      F.gold.inCum[d] = Object.values(F.gold.in).reduce((x, y) => x + y, 0); // (43.1) günlük gelir / bakım payı için birikimli
      F.gold.upkeepCum[d] = F.gold.out.upkeep;
      for (const r of Object.keys(s.resources ?? {})) {
        if (r === 'gold') continue;
        const lim = eco.limit(r);
        if (Number.isFinite(lim) && (s.resources[r] ?? 0) >= lim) ensureRes(r).capDays += 1;
      }
      scanBuildings();
    };
    game.events.on('time:newDay', (day) => sampleDay(day - 1));

    // (43.1) Kasaba refah saatleri: kademe 3 iken ortalama refah ve %68 altına düşen saat sayısı (yalnızca okur)
    F.welfareHours = { tier: {}, min: 100 };
    game.events.on('time:hour', () => {
      const tier = s.town?.tier ?? 1;
      const w = Number(s.town?.welfare ?? 0);
      const t = (F.welfareHours.tier[tier] ??= { hours: 0, sum: 0, below68: 0 });
      t.hours += 1;
      t.sum += w;
      if (w < 68) t.below68 += 1;
      if (tier === 3 && w < F.welfareHours.min) F.welfareHours.min = w;
    });

    // Fast-path flags for hot methods (zero stack-trace overhead on produce/consumeFood/refund)
    let inProduce = 0;
    let inConsumeFood = 0;
    let inRefund = 0;

    const origProduce = eco.produce.bind(eco);
    eco.produce = function (resource, amount, building = null) {
      inProduce++;
      try {
        return origProduce(resource, amount, building);
      } finally {
        inProduce--;
      }
    };

    const origConsumeFood = eco.consumeFood.bind(eco);
    eco.consumeFood = function (units, opts) {
      inConsumeFood++;
      try {
        return origConsumeFood(units, opts);
      } finally {
        inConsumeFood--;
      }
    };

    const origRefund = eco.refund.bind(eco);
    eco.refund = function (cost, ratio) {
      inRefund++;
      try {
        return origRefund(cost, ratio);
      } finally {
        inRefund--;
      }
    };

    // Wrap economy.add (read-only counter)
    const origAdd = eco.add.bind(eco);
    eco.add = function (resource, amount, source = null) {
      const added = origAdd(resource, amount, source);
      if (added > 0) {
        if (resource === 'gold') {
          if (source === 'tax') F.gold.in.tax += added;
          else if (source === 'contract') F.gold.in.contract += added;
          else if (source === 'sale') F.gold.in.trader += added;
          else if (source === 'decree') F.gold.in.decree += added;
          else if (source === 'event' || source === 'raid') F.gold.in.event += added;
          else if (source === 'export') {
            const crateGold = Math.round(added * F.lastDockedCrateRatio);
            F.gold.in.crate += crateGold;
            F.gold.in.harbor += added - crateGold;
            F.lastDockedCrateRatio = 0;
          } else if (!inRefund) {
            const stack = new Error().stack ?? '';
            if (stack.includes('EventSystem')) F.gold.in.trader += added;
            else F.gold.in.other += added;
          }
        } else if (inProduce) {
          ensureRes(resource).produced += added;
        } else if (!inRefund) {
          const stack = new Error().stack ?? '';
          const kind = classifyAdd(stack, source);
          if (kind) ensureRes(resource)[kind] += added;
        }
      }
      return added;
    };

    // Wrap economy.spend (read-only counter)
    const origSpend = eco.spend.bind(eco);
    eco.spend = function (cost = {}) {
      const ok = origSpend(cost);
      if (ok && cost) {
        let cat;
        if (inConsumeFood) {
          cat = { res: 'eaten', gold: 'event' };
        } else {
          const stack = new Error().stack ?? '';
          cat = classifySpend(stack);
        }
        for (const [r, v] of Object.entries(cost)) {
          if (!v || v <= 0) continue;
          if (r === 'gold') {
            if (cat.gold) F.gold.out[cat.gold] = (F.gold.out[cat.gold] ?? 0) + v;
          } else if (cat.res) {
            ensureRes(r).out[cat.res] = (ensureRes(r).out[cat.res] ?? 0) + v;
          }
        }
      }
      return ok;
    };
  });
}

export async function readFlow(page) {
  return page.evaluate(() => {
    const F = window.__flow43;
    const s = window.game?.state;
    const eco = window.game?.scenes?.current?.economy;
    if (!F || !s || !eco) return null;

    // Sample final day if not yet sampled
    const lastDay = s.time?.day ?? 0;
    if (lastDay >= 1 && !F.sampledDays.has(lastDay)) {
      F.sampledDays.add(lastDay);
      F.gold.byDay[lastDay] = Math.floor(s.resources.gold ?? 0);
      for (const r of Object.keys(s.resources ?? {})) {
        if (r === 'gold') continue;
        const lim = eco.limit(r);
        if (Number.isFinite(lim) && (s.resources[r] ?? 0) >= lim) F.res[r].capDays += 1;
      }
    }

    for (const r of Object.keys(s.resources ?? {})) {
      if (F.res[r]) F.res[r].endStock = Math.floor(s.resources[r] ?? 0);
    }

    const counts = {};
    for (const b of s.buildings ?? []) {
      if (b.functional || b.underConstruction) {
        F.builtEver.add(b.type);
        counts[b.type] = (counts[b.type] ?? 0) + 1;
      }
    }

    const milestones = [5, 10, 15, 20, 25, 30];
    const treasury = Object.fromEntries(milestones.map((d) => [`G${d}`, F.gold.byDay[d] ?? null]));
    if (lastDay > 0 && treasury[`G${lastDay}`] === null) treasury[`G${lastDay}`] = Math.floor(s.resources.gold ?? 0);

    return {
      day: lastDay,
      tier: s.town?.tier ?? 1,
      pop: (s.characters ?? []).filter((c) => !c.role).length,
      res: F.res,
      gold: {
        in: F.gold.in,
        out: F.gold.out,
        inTotal: Object.values(F.gold.in).reduce((a, b) => a + b, 0),
        outTotal: Object.values(F.gold.out).reduce((a, b) => a + b, 0),
        treasury,
        inCum: F.gold.inCum,
        upkeepCum: F.gold.upkeepCum,
        endStock: Math.floor(s.resources.gold ?? 0),
      },
      builtEver: [...F.builtEver].sort(),
      builtCounts: counts,
      welfareHours: F.welfareHours,
      sherbetServed: s.stats?.sherbetServed ?? 0, // (43.1) handa içilen bardak (yalnızca okur)
      sherbetJugs: s.stats?.sherbetJugs ?? 0,
    };
  });
}
