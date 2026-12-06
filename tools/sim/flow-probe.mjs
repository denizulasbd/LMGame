// (43.0) Bağlı Ekonomi akış ölçümü: oyunun durumunu yazmaz, yalnızca EconomySystem ve olayları okur / sayar.
// Kullanım: autopilot.mjs --flow (koşu başında installFlow, sonunda readFlow); çıktı satırları `(43.0) akış ...` ve JSON `flow` alanı.

export async function installFlow(page) {
  await page.evaluate(async () => {
    const game = window.game;
    const scene = game.scenes?.current;
    const eco = scene?.economy;
    const s = game.state;
    if (!eco || !s) return;

    const F = (window.__flow43 = {
      res: {},
      gold: {
        in: { tax: 0, harbor: 0, crate: 0, contract: 0, trader: 0, decree: 0, event: 0, other: 0 },
        out: { levy: 0, upkeep: 0, import: 0, buildHire: 0, parcel: 0, decree: 0, luxury: 0, goldDecree: 0, relic: 0, voyage: 0, event: 0, other: 0 },
        byDay: {},
        inCum: {},
        upkeepCum: {},
        levyCum: {}, // (44) Krallık Vergisi birikimli (zorunlu gider payı için)
        tierByDay: {}, // (44) gün sonu kasaba seviyesi (kademe başına bakım payı için)
        inDay: {}, // (44) gün sonu gelir kalemleri birikimli kopyası (günlük ve kademe payları için)
      },
      harbor: { voyages: [] }, // (44) Liman seferleri: { day, gold, grand, units, cargo }
      counts: { luxury: 0, relic: 0, goldDecree: 0, grandVoyage: 0, imports: 0, contracts: 0 }, // (44) isteğe bağlı büyük harcama sayıları
      tierDay: {}, // (44) kademeye ilk çıkış günü
      zero: { days: 0, streak: 0, maxStreak: 0 }, // (44) hazinenin 0'da kaldığı gün sonları
      afford: { kasabaDays: 0, ok: 0, first: null }, // (44) Kasaba'dan sonra gün sonunda Altın Fermanı / lüks mal alınabilir miydi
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
        if (stack.includes('rderGrandVoyage')) return { res: 'export', gold: 'voyage' }; // (44) Büyük İhracat Seferi bedeli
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
      if (stack.includes('LuxurySystem')) { // (44) lüks mal / yadigâr / Altın Fermanı ayrı sayılır
        if (stack.includes('buyGood')) return { res: 'decree', gold: 'luxury' };
        if (stack.includes('buyRelic')) return { res: 'decree', gold: 'relic' };
        return { res: 'decree', gold: 'goldDecree' };
      }
      if (stack.includes('CivicSystem')) return { res: 'decree', gold: 'decree' };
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

    // (44) Bakım ödenemedi: hangi yapı, hangi mal / altın eksikti (yalnızca dinler; yeni ve eski bedel biçimi)
    const UP = await import('/src/systems/Upkeep.js');
    const UPD = await import('/src/data/upkeep.js');
    const LUX = await import('/src/systems/Luxury.js');
    F.upkeepMisses = [];
    game.events.on('upkeep:missed', ({ type, day } = {}) => {
      const cost = UP.upkeepCostOf ? UP.upkeepCostOf(s, type) : UPD.UPKEEP.costs[type];
      const short = Object.entries(cost ?? {}).filter(([r, v]) => (s.resources[r] ?? 0) < v).map(([r, v]) => `${r} ${s.resources[r] ?? 0}/${v}`);
      F.upkeepMisses.push({ day: day ?? s.time.day, type, short });
    });

    // (44) Liman seferleri ve isteğe bağlı harcama sayıları (yalnızca dinler)
    game.events.on('harbor:shipped', ({ cargo, gold, grand } = {}) => {
      if (!(gold > 0)) return;
      F.harbor.voyages.push({ day: s.time.day, gold, grand: Boolean(grand), units: Object.values(cargo ?? {}).reduce((a, b) => a + b, 0), cargo: { ...(cargo ?? {}) } });
    });
    game.events.on('luxury:bought', () => (F.counts.luxury += 1));
    game.events.on('relic:exhibited', () => (F.counts.relic += 1));
    game.events.on('goldDecree:issued', () => (F.counts.goldDecree += 1));
    game.events.on('harbor:grandVoyage', () => (F.counts.grandVoyage += 1));
    game.events.on('trade:imported', () => (F.counts.imports += 1));
    game.events.on('trade:contractDone', () => (F.counts.contracts += 1));
    game.events.on('town:tierUp', ({ tier } = {}) => {
      const t = tier?.tier ?? tier;
      if (t && F.tierDay[t] === undefined) F.tierDay[t] = s.time.day;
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
      F.gold.levyCum[d] = F.gold.out.levy;
      F.gold.tierByDay[d] = s.town?.tier ?? 1;
      F.gold.inDay[d] = { ...F.gold.in };
      if ((s.town?.tier ?? 1) >= 3) { // (44) Kasaba'dan sonra, gün sonunda isteğe bağlı büyük harcama (Altın Fermanı / lüks mal) yapılabilir miydi
        const src = s.buildings.some((b) => b.type === 'harbor' && b.functional) ? 'harbor' : 'merchant';
        const can = ['spiceCrate', 'silkMarble'].some((id) => LUX.luxuryStatus(s, id, src).ok) || ['goldBonus', 'royalArchitects'].some((id) => LUX.goldDecreeStatus(s, id).ok);
        F.afford.kasabaDays += 1;
        if (can) { F.afford.ok += 1; F.afford.first ??= d; }
      }
      if ((s.resources.gold ?? 0) <= 0) {
        F.zero.days += 1;
        F.zero.streak += 1;
        F.zero.maxStreak = Math.max(F.zero.maxStreak, F.zero.streak);
      } else F.zero.streak = 0;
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

    const milestones = [5, 10, 15, 20, 25, 30, 40, 50, 60];
    const treasury = Object.fromEntries(milestones.map((d) => [`G${d}`, F.gold.byDay[d] ?? null]));
    for (const k of Object.keys(treasury)) if (Number(k.slice(1)) > lastDay) delete treasury[k];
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
        levyCum: F.gold.levyCum,
        tierByDay: F.gold.tierByDay,
        inDay: F.gold.inDay,
        byDay: F.gold.byDay,
        endStock: Math.floor(s.resources.gold ?? 0),
      },
      builtEver: [...F.builtEver].sort(),
      builtCounts: counts,
      welfareHours: F.welfareHours,
      harbor: F.harbor,
      upkeepMisses: F.upkeepMisses,
      counts: F.counts,
      tierDay: F.tierDay,
      zero: F.zero,
      afford: F.afford,
      sherbetServed: s.stats?.sherbetServed ?? 0, // (43.1) handa içilen bardak (yalnızca okur)
      sherbetJugs: s.stats?.sherbetJugs ?? 0,
    };
  });
}
