// (45.0) Nesil Haritası ölçüm sondası: oyunun olaylarını ve durumunu yalnızca DİNLER / OKUR (duruma ve üreteçlere dokunmaz).
// Kullanım: autopilot.mjs --gen45 (koşu başında installGen45, sonunda readGen45); çıktı JSON'daki `gen45` alanı.

export async function installGen45(page) {
  await page.evaluate(async () => {
    const game = window.game;
    const s = game.state;
    const ev = game.events;
    const { upkeepGoldFactor, dailyUpkeep } = await import('/src/systems/Upkeep.js');
    const { lateGameActive, luxuryChecks, lateDiscontent, lateBonusMultiplier } = await import('/src/systems/LateGame.js');
    const { CONFIG } = await import('/src/config.js');

    const day = () => game.state.time.day;
    const bTypeOf = (c) => {
      if (!c?.workplaceId) return null;
      const b = game.state.buildings.find((x) => x.id === c.workplaceId);
      return b?.type ?? null;
    };
    const topSkillOf = (c) => {
      let best = null;
      let bestXp = 0;
      for (const [k, v] of Object.entries(c?.skills ?? {})) {
        const xp = typeof v === 'number' ? v : (v?.xp ?? 0);
        if (xp > bestXp) { bestXp = xp; best = k; }
      }
      return best;
    };

    const G = (window.__gen45 = {
      events: {}, // key -> { firstDay, count, days: [] }
      deathCauses: {},
      departReasons: {},
      births: {}, // childId -> { day, gen, name, parents: [{ id, name, workplaceType, topSkill }] }
      siblingMarriages: [],
      storyArcs: { chapters: [], finished: [] },
      upkeep: { maxFactor: 0, cap10Day: null, daily: [] },
      lateGame: { activeDays: 0, missingDays: { sherbet: 0, cloth: 0, hotMeal: 0 }, discontentDays: 0, mulBelow1Days: 0 },
      noise: { journalByPeriod: { p1: 0, p2: 0, p3: 0, p4: 0 }, quarrelByPeriod: { p1: 0, p2: 0, p3: 0, p4: 0 }, friendUps: 0, bestFriendUps: 0, pairQuarrels: {} },
      dilemmas: [],
      storyCards: { total: 0, byEvent: {}, firstRepeatDay: null },
      sinks: {
        wonderStages: {},
        relics: [],
        silkDay: null,
        books: [],
        goldDecrees: [],
        luxuries: [],
        grandVoyages: [],
        imports: [],
        parcels: [],
        hearthMonuments: [],
      },
      treasury: { zeroDays: 0, unpaidUpkeepDays: 0, minGoldAfterG30: Infinity, maxGold: 0 },
      checkpoints: {}, // 30, 60, 100, 150
      daily: [],
      _prevGold: Math.round(s.resources.gold ?? 0),
      _dayJournal: 0,
      _dayQuarrel: 0,
      _dayFriendUp: 0,
      _seenCardEvents: new Set(),
    });

    const periodOf = (d) => (d <= 30 ? 'p1' : d <= 60 ? 'p2' : d <= 100 ? 'p3' : 'p4');
    const bump = (key, extra = null) => {
      const rec = (G.events[key] ??= { firstDay: null, count: 0, sample: [] });
      rec.count += 1;
      if (rec.firstDay === null) rec.firstDay = day();
      if (rec.sample.length < 12) rec.sample.push(extra ? { day: day(), ...extra } : day());
    };

    // 1. Nesil, aile, yaşam evreleri, vefat, ayrılma
    ev.on('family:childBorn', ({ child, parents } = {}) => {
      if (!child) return;
      const gen = child.generation ?? 2;
      if (gen === 2) bump('gen2Birth', { id: child.id, name: child.name });
      else if (gen >= 3) bump('gen3Birth', { id: child.id, name: child.name, gen });
      bump('allBirth');
      G.births[child.id] = {
        day: day(),
        gen,
        name: child.name,
        parents: (parents ?? []).map((p) => ({ id: p.id, name: p.name, workplaceType: bTypeOf(p), topSkill: topSkillOf(p) })),
      };
    });

    ev.on('family:grownUp', ({ character } = {}) => {
      if (!character) return;
      const gen = character.generation ?? 2;
      if (gen === 2) bump('gen2Adult', { id: character.id, name: character.name });
      else if (gen >= 3) bump('gen3Adult', { id: character.id, name: character.name, gen });
    });

    ev.on('lineage:gen2Wedding', ({ a, b } = {}) => {
      bump('gen2Wedding', { a: a?.name, b: b?.name, gens: [a?.generation ?? 1, b?.generation ?? 1] });
    });

    ev.on('relationship:married', ({ a, b } = {}) => {
      bump('wedding');
      if (a && b) {
        const ba = G.births[a.id];
        const bb = G.births[b.id];
        if (ba && bb) {
          const pa = new Set(ba.parents.map((p) => p.id));
          if (bb.parents.some((p) => pa.has(p.id))) {
            G.siblingMarriages.push({ day: day(), a: a.name, b: b.name, aId: a.id, bId: b.id, aParentsNow: [...(a.parents ?? [])], bParentsNow: [...(b.parents ?? [])] });
          }
        }
      }
    });

    ev.on('lifeStage:changed', ({ character, to } = {}) => {
      if (to === 'elder') bump('elder', { id: character?.id, name: character?.name, gen: character?.generation ?? 1 });
    });
    ev.on('venerable:became', ({ character } = {}) => bump('venerable', { id: character?.id, name: character?.name }));
    ev.on('population:died', ({ character, age, cause } = {}) => {
      bump('death', { id: character?.id, name: character?.name, age, cause, gen: character?.generation ?? 1 });
      const k = cause ?? 'unknown';
      G.deathCauses[k] = (G.deathCauses[k] ?? 0) + 1;
    });
    ev.on('population:left', ({ character, reason } = {}) => {
      if (reason === 'death') return;
      bump('departure', { id: character?.id, name: character?.name, reason: reason ?? 'left' });
      const k = reason ?? 'left';
      G.departReasons[k] = (G.departReasons[k] ?? 0) + 1;
    });
    ev.on('population:joined', ({ character } = {}) => {
      if (character && !character.isChild) bump('immigrant');
    });
    ev.on('exodus:started', () => bump('exodusStarted'));

    // 2. Ocak, Yeni Yuva, Geniş Aile, Konut Talebi, Yadigâr, Çıraklık
    ev.on('lineage:newHome', ({ a, b } = {}) => bump('newHome', { a: a?.name, b: b?.name }));
    ev.on('lineage:extendedFamily', ({ a, b } = {}) => bump('extendedFamily', { a: a?.name, b: b?.name }));
    ev.on('lineage:housingPetition', ({ a, b } = {}) => bump('housingPetition', { a: a?.name, b: b?.name }));
    ev.on('lineage:handover', ({ elder, heir } = {}) => bump('handover', { elder: elder?.name, heir: heir?.name }));

    ev.on('heirloom:created', ({ character, kind } = {}) => bump('heirloomCreated', { name: character?.name, kind }));
    ev.on('heirloom:passed', ({ from, to, kind } = {}) => bump('heirloomPassed', { from: from?.name, to: to?.name, kind }));
    ev.on('heirloom:feast', () => bump('heirloomFeast'));
    ev.on('heirloom:archived', ({ character, kind } = {}) => bump('heirloomArchived', { name: character?.name, kind }));

    ev.on('apprentice:enrolled', ({ character, master, building } = {}) => bump('apprenticeEnrolled', { name: character?.name, master: master?.name, b: building?.type }));
    ev.on('apprentice:graduated', ({ character, profession, progress, grandmaster } = {}) => {
      bump('apprenticeGraduated', { name: character?.name, profession, progress: Math.round(progress), gm: Boolean(grandmaster) });
      if (grandmaster) bump('apprenticeGrandmaster', { name: character?.name, profession });
    });

    // 3. Altın Çağ & Hikâye Zincirleri
    ev.on('goldenAge:began', () => bump('goldenAge'));
    ev.on('storyArc:chapter', ({ arcId, chapter, traceId, variant } = {}) => {
      bump('storyArcChapter', { arcId, chapter, variant: variant ?? 0 });
      G.storyArcs.chapters.push({ day: day(), arcId, chapter, traceId: traceId ?? null, variant: variant ?? 0 });
    });
    ev.on('storyArc:finished', ({ arcId, traceId, variant, repeat } = {}) => {
      bump('storyArcFinished', { arcId, traceId, variant: variant ?? 0, repeat: Boolean(repeat) });
      G.storyArcs.finished.push({ day: day(), arcId, traceId, variant: variant ?? 0, repeat: Boolean(repeat) });
    });

    // 4. Harcama / sink zaman çizelgesi
    ev.on('wonder:stageCompleted', ({ stage } = {}) => { G.sinks.wonderStages[stage] = day(); });
    ev.on('luxury:bought', ({ kind, id } = {}) => {
      if (kind === 'relic') G.sinks.relics.push({ day: day(), id });
      else if (id === 'silk') G.sinks.silkDay = day();
      else G.sinks.luxuries.push({ day: day(), id });
    });
    ev.on('luxury:decree', ({ id } = {}) => G.sinks.goldDecrees.push({ day: day(), id }));
    ev.on('parcel:unlocked', ({ id } = {}) => G.sinks.parcels.push({ day: day(), id }));
    ev.on('hearthMonument:built', ({ building, hearthId, hearthName, cost } = {}) => {
      bump('hearthMonument', { hearthId, hearthName });
      G.sinks.hearthMonuments.push({ day: day(), hearthId, hearthName, name: building?.name, cost });
    });

    // 5. Gürültü, atışma, ikilem, hikâye kartı
    ev.on('journal:added', () => {
      G._dayJournal += 1;
      G.noise.journalByPeriod[periodOf(day())] += 1;
    });
    ev.on('relationship:quarrel', ({ a, b } = {}) => {
      G._dayQuarrel += 1;
      G.noise.quarrelByPeriod[periodOf(day())] += 1;
      if (a && b) {
        const k = [a.id, b.id].sort((x, y) => x - y).join('-');
        G.noise.pairQuarrels[k] = (G.noise.pairQuarrels[k] ?? 0) + 1;
      }
    });
    ev.on('relationship:levelUp', ({ level } = {}) => {
      if (level?.key === 'friend') { G.noise.friendUps += 1; G._dayFriendUp += 1; }
      if (level?.key === 'bestFriend') { G.noise.bestFriendUps += 1; G._dayFriendUp += 1; }
    });
    ev.on('dilemma:opened', ({ active } = {}) => {
      if (active?.kind) return;
      G.dilemmas.push({ day: day(), id: active?.id ?? '?', history: Boolean(active?.subjectKey) });
    });
    ev.on('story:shown', ({ card } = {}) => {
      G.storyCards.total += 1;
      const k = card?.event ?? card?.key ?? '?';
      G.storyCards.byEvent[k] = (G.storyCards.byEvent[k] ?? 0) + 1;
      if (G._seenCardEvents.has(k) && G.storyCards.firstRepeatDay === null) G.storyCards.firstRepeatDay = day();
      G._seenCardEvents.add(k);
    });

    // Anlık görüntü toplayıcı (G30, G60, G100, G150)
    const sampleCheckpoint = (d) => {
      const st = game.state;
      const people = st.characters.filter((c) => !c.role);
      const gens = {};
      for (const c of people) gens[c.generation ?? 1] = (gens[c.generation ?? 1] ?? 0) + 1;
      const activeFamilies = new Set(people.map((c) => c.familyId).filter(Boolean)).size;
      const totalFamilies = Object.keys(st.lineage?.families ?? {}).length;

      const factor = upkeepGoldFactor(st);
      const upCost = dailyUpkeep(st);
      const lgActive = lateGameActive(st);
      const lgChecks = luxuryChecks(st);
      const lgDiscontent = lateDiscontent(st);
      const lgMul = lateBonusMultiplier(st);

      const tSnap0 = performance.now();
      const rawSnap = { ...game.scenes.current.saves.snapshot(), version: CONFIG.SAVE_VERSION, savedAt: 0 };
      const snapStr = JSON.stringify(rawSnap);
      const snapMs = Math.round((performance.now() - tSnap0) * 10) / 10;

      const sizes = Object.fromEntries(
        Object.entries(rawSnap)
          .map(([k, v]) => [k, JSON.stringify(v ?? null).length])
          .sort((a, b) => b[1] - a[1])
          .slice(0, 12)
      );
      const charSub = {};
      for (const c of rawSnap.characters ?? []) {
        for (const [k, v] of Object.entries(c)) {
          charSub[k] = (charSub[k] ?? 0) + JSON.stringify(v ?? null).length;
        }
      }
      const charSubTop = Object.fromEntries(Object.entries(charSub).sort((a, b) => b[1] - a[1]).slice(0, 10));

      const mw = st.masterworks?.items ?? [];
      const f = window.__flow43;
      const last10 = G.daily.slice(-10);
      const avgNet10 = last10.length ? Math.round((last10.reduce((a, x) => a + x.goldDelta, 0) / last10.length) * 10) / 10 : 0;

      const parcelsAll = Object.keys(st.parcels?.unlocked ?? {}).length;
      return {
        day: d,
        pop: {
          total: people.length,
          adults: people.filter((c) => !c.isChild && c.lifeStage === 'adult').length,
          youth: people.filter((c) => !c.isChild && c.lifeStage === 'youth').length,
          children: people.filter((c) => c.isChild).length,
          elders: people.filter((c) => c.lifeStage === 'elder').length,
          venerables: people.filter((c) => c.isVenerable).length,
          gens,
          cumDeaths: G.events.death?.count ?? 0,
          cumDepartures: G.events.departure?.count ?? 0,
          cumBirths: G.events.allBirth?.count ?? 0,
          cumImmigrants: G.events.immigrant?.count ?? 0,
          activeFamilies,
          totalFamilies,
        },
        economy: {
          gold: Math.round(st.resources.gold ?? 0),
          tier: st.town.tier,
          welfare: Math.round((st.town.welfare ?? 0) * 10) / 10,
          avgNet10,
          upkeepFactor: Math.round(factor * 100) / 100,
          upkeepDailyGold: upCost.gold ?? 0,
          maxUpkeepFactorSoFar: Math.round(G.upkeep.maxFactor * 100) / 100,
          hitUpkeepCap10: G.upkeep.cap10Day !== null,
          goldInCum: f ? Object.values(f.gold.in).reduce((a, b) => a + b, 0) : null,
          upkeepCum: f ? f.gold.out.upkeep : null,
          levyCum: f ? f.gold.out.levy : null,
          sinks: {
            wonderStage: st.buildings.find((b) => b.type === 'wonder')?.wonderStage ?? 0,
            relicsBought: (st.luxury?.relics ?? []).length,
            silkBought: Boolean(st.luxury?.silk),
            booksBought: st.goldenAge?.books ?? 0,
            parcelsUnlocked: parcelsAll,
          },
        },
        lateGame: {
          active: lgActive,
          discontent: lgDiscontent,
          mul: Math.round(lgMul * 100) / 100,
          checks: lgChecks,
        },
        save: {
          bytes: snapStr.length,
          snapMs,
          sizes,
          charSubTop,
          masterworks: { total: mw.length, stored: mw.filter((x) => x.status === 'stored').length, sold: mw.filter((x) => x.status === 'sold').length, exhibited: mw.filter((x) => x.status === 'exhibited').length },
          terrainLen: Array.isArray(rawSnap.terrain) ? rawSnap.terrain.length : 0,
          relPairs: Object.keys(rawSnap.relationships ?? {}).length,
          journalLen: (rawSnap.journal ?? []).length,
        },
      };
    };

    ev.on('time:newDay', (d) => {
      const st = game.state;
      const gNow = Math.round(st.resources.gold ?? 0);
      const factor = upkeepGoldFactor(st);
      if (factor > G.upkeep.maxFactor) G.upkeep.maxFactor = factor;
      if (factor >= 9.99 && G.upkeep.cap10Day === null) G.upkeep.cap10Day = d;
      const upCost = dailyUpkeep(st);
      if (gNow <= 0) G.treasury.zeroDays += 1;
      if ((st.upkeep?.unpaid?.length ?? 0) > 0) G.treasury.unpaidUpkeepDays += 1;
      if (d >= 30 && gNow < G.treasury.minGoldAfterG30) G.treasury.minGoldAfterG30 = gNow;
      if (gNow > G.treasury.maxGold) G.treasury.maxGold = gNow;
      if (lateGameActive(st)) {
        G.lateGame.activeDays += 1;
        const ch = luxuryChecks(st);
        if (!ch.sherbet) G.lateGame.missingDays.sherbet += 1;
        if (!ch.cloth) G.lateGame.missingDays.cloth += 1;
        if (!ch.hotMeal) G.lateGame.missingDays.hotMeal += 1;
        if (lateDiscontent(st) < 0) G.lateGame.discontentDays += 1;
        if (lateBonusMultiplier(st) < 1) G.lateGame.mulBelow1Days += 1;
      }
      G.daily.push({
        day: d,
        gold: gNow,
        goldDelta: gNow - G._prevGold,
        tier: st.town.tier,
        pop: st.characters.filter((c) => !c.role).length,
        upkeepFactor: Math.round(factor * 100) / 100,
        upkeepGold: upCost.gold ?? 0,
        journal: G._dayJournal,
        quarrel: G._dayQuarrel,
        friendUp: G._dayFriendUp,
      });
      G._prevGold = gNow;
      G._dayJournal = 0;
      G._dayQuarrel = 0;
      G._dayFriendUp = 0;

      if ([30, 60, 100, 150].includes(d)) {
        G.checkpoints[d] = sampleCheckpoint(d);
      }
    });

    G._sampleCheckpoint = sampleCheckpoint;
  });
}

export async function readGen45(page) {
  return page.evaluate(() => {
    const G = window.__gen45;
    if (!G) return null;
    const s = window.game.state;
    const d = s.time.day;
    if (!G.checkpoints[d]) G.checkpoints[d] = G._sampleCheckpoint(d);

    // Meslek geleneği analizi (yaşayan 2.+ kuşak çalışan yetişkinler)
    const bTypeOf = (c) => {
      if (!c?.workplaceId) return null;
      const b = s.buildings.find((x) => x.id === c.workplaceId);
      return b?.type ?? null;
    };
    const topSkillOf = (c) => {
      let best = null;
      let bestXp = 0;
      for (const [k, v] of Object.entries(c?.skills ?? {})) {
        const xp = typeof v === 'number' ? v : (v?.xp ?? 0);
        if (xp > bestXp) { bestXp = xp; best = k; }
      }
      return best;
    };

    const gen2Adults = s.characters.filter((c) => !c.role && !c.isChild && (c.generation ?? 1) >= 2);
    let withWorkplace = 0;
    let sameWorkplace = 0;
    let withSkill = 0;
    let sameSkill = 0;
    let lostParentsRef = 0;
    for (const c of gen2Adults) {
      if (!c.parents || c.parents.length === 0) lostParentsRef += 1;
      const rec = G.births[c.id];
      if (!rec) continue;
      const wt = bTypeOf(c);
      const sk = topSkillOf(c);
      if (wt) {
        withWorkplace += 1;
        if (rec.parents.some((p) => p.workplaceType && p.workplaceType === wt)) sameWorkplace += 1;
      }
      if (sk) {
        withSkill += 1;
        if (rec.parents.some((p) => p.topSkill && p.topSkill === sk)) sameSkill += 1;
      }
    }

    // Arzular tam döküm
    const activeWants = {};
    for (const c of s.characters) {
      for (const w of c.wants ?? []) activeWants[w.key] = (activeWants[w.key] ?? 0) + 1;
    }

    // İkilem tekrar istatistikleri
    const dCounts = {};
    const dSeen = new Set();
    let dFirstRepeatDay = null;
    for (const item of G.dilemmas) {
      dCounts[item.id] = (dCounts[item.id] ?? 0) + 1;
      if (dSeen.has(item.id) && dFirstRepeatDay === null) dFirstRepeatDay = item.day;
      dSeen.add(item.id);
    }
    const dSorted = Object.entries(dCounts).sort((a, b) => b[1] - a[1]);

    // En sık atışan çiftler
    const topQuarrelPairs = Object.entries(G.noise.pairQuarrels).sort((a, b) => b[1] - a[1]).slice(0, 8);

    // Harcama son günleri (flow-probe'dan varsa)
    const flow = window.__flow43;
    const harborVoyages = flow?.harbor?.voyages ?? [];
    const grandVoyageDays = harborVoyages.filter((v) => v.grand).map((v) => v.day);

    return {
      day: d,
      events: G.events,
      deathCauses: G.deathCauses,
      departReasons: G.departReasons,
      siblingMarriages: G.siblingMarriages,
      storyArcs: G.storyArcs,
      professionTradition: {
        gen2AdultsAlive: gen2Adults.length,
        lostParentsRef,
        withWorkplace,
        sameWorkplace,
        sameWorkplacePct: withWorkplace ? Math.round((sameWorkplace / withWorkplace) * 1000) / 10 : null,
        withSkill,
        sameSkill,
        sameSkillPct: withSkill ? Math.round((sameSkill / withSkill) * 1000) / 10 : null,
      },
      wants: {
        rolled: s.wants?.rolled ?? {},
        fulfilled: s.wants?.fulfilled ?? {},
        expired: s.wants?.expired ?? {},
        fearsRolled: s.wants?.fearsRolled ?? {},
        realized: s.wants?.realized ?? {},
        passed: s.wants?.passed ?? {},
        activeAtEnd: activeWants,
      },
      upkeep: {
        maxFactor: Math.round(G.upkeep.maxFactor * 100) / 100,
        cap10Day: G.upkeep.cap10Day,
      },
      lateGame: G.lateGame,
      noise: {
        ...G.noise,
        pairQuarrels: undefined,
        topQuarrelPairs,
      },
      dilemmas: {
        total: G.dilemmas.length,
        unique: dSeen.size,
        firstRepeatDay: dFirstRepeatDay,
        maxRepeat: dSorted[0] ?? null,
        historyIds: [...new Set(G.dilemmas.filter((x) => x.history).map((x) => x.id))],
        historyCount: G.dilemmas.filter((x) => x.history).length,
        counts: Object.fromEntries(dSorted),
        list: G.dilemmas,
      },
      storyCards: G.storyCards,
      sinks: {
        ...G.sinks,
        grandVoyageDays,
        grandVoyageCount: grandVoyageDays.length,
        lastGrandVoyageDay: grandVoyageDays.at(-1) ?? null,
        relicsTotal: (s.luxury?.relics ?? []).length,
        silkBought: Boolean(s.luxury?.silk),
        booksBought: s.goldenAge?.books ?? 0,
      },
      treasury: {
        ...G.treasury,
        minGoldAfterG30: Number.isFinite(G.treasury.minGoldAfterG30) ? G.treasury.minGoldAfterG30 : null,
      },
      chronicle: s.chronicle,
      heirloomArchive: s.heirloom?.archive ?? [],
      ritesNames: s.rites?.names ?? [],
      lineageStats: {
        totalFamilies: Object.keys(s.lineage?.families ?? {}).length,
        newHomes: s.lineage?.newHomes ?? 0,
        extended: s.lineage?.extended ?? 0,
        petitions: s.lineage?.petitions ?? 0,
        handovers: s.lineage?.handovers ?? 0,
        gen2Weddings: s.lineage?.gen2Weddings ?? 0,
      },
      checkpoints: G.checkpoints,
      daily: G.daily,
    };
  });
}
