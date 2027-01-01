// (57.1) Komşu dertlerinin ortak hazırlığı: gerçek bir kasabada (fikstür) derdin şartını oyunun kendi sistemleriyle kurar (dostluk,
// taşınma, doğum ve büyüme, iş, kese harcama, yeni yapı), sakini çağırır, seçer, aynı günü, izi, sohbeti ve dönüşü izler.
// Testler (57.4, 57.5), oyun günlüğü (trouble-log.mjs) ve görüntüler (shots57-1.mjs) bunu kullanır. Önce installEcho(page).

/** Sayfaya window.trouble57 yardımcılarını kurar. */
export async function installTrouble(page) {
  await page.evaluate(async () => {
    const T = await import('/src/systems/Troubles.js');
    const E = await import('/src/systems/Echoes.js');
    const F = await import('/src/systems/Friendship.js');
    const C = await import('/src/systems/Citizens.js');
    const L = await import('/src/systems/Lineage.js');
    const { PROFESSIONS } = await import('/src/data/apprenticeship.js');
    const { DECISION_TOPIC } = await import('/src/data/talkTopics/decision.js');
    const { TROUBLES, TROUBLE } = await import('/src/data/troubles.js');
    const { ACTIVITIES } = await import('/src/data/activities.js');
    const { TRAITS } = await import('/src/data/characters.js');
    const { AGING } = await import('/src/data/lifeStages.js');
    const { QUIRKS } = await import('/src/data/social.js');
    const Talk = await import('/src/systems/Talk.js'); // sözler oyunun kendi doldurucusuyla
    const H = window.echo57;
    const st = () => game.state;
    const sc = () => game.scenes.current;
    const sys = () => sc().troubles;
    const get = (id) => sc().world.getCharacter(id);
    const grown = () => st().characters.filter((c) => !c.role && !c.isChild && !c.away && !c.emigrating && !c.newcomer);
    const has = (c, t) => (c.traits ?? []).includes(t);
    const need = (list, n = 1) => list.slice(0, n);

    const h = {
      T, E, TROUBLES, TROUBLE,
      load(raw) {
        H.load(raw);
        st().echoes = { q: [], t: { n: 1e6, h: [] } }; // doğal dert takvimi beklesin: denenen dert elle çağrılır
        if (st().dilemma.active) game.events.emit('ui:chooseDilemma', { optionId: st().dilemma.active.defaultId });
        st().dilemma.nextDay = 1e6;
      },
      /** Yeni bir yapı (kaynak verilir, yer bulunur). */
      build(type) {
        sim.give({ wood: 900, stone: 900, iron: 300, gold: 900 });
        const before = sc().world.getCompleted(type).length;
        if (!sim.place(type)) { sim.unlockAllParcels(); sim.place(type); }
        return sc().world.getCompleted(type).length > before;
      },
      /** Yeni gelenler kasabaya yerleşene dek (oyunun kendi 'moveIn' işi). */
      settle(list) {
        for (let i = 0; i < 12000 && list.some((c) => c.newcomer); i++) H.tick();
      },
      child(prefer = () => true) {
        const pair = grown().find((c) => prefer(c) && c.married && grown().some((x) => x.id === c.partnerId) && c.homeId !== null && c.lifeStage === 'adult')
          ?? grown().find((c) => prefer(c) && c.lifeStage === 'adult' && c.homeId !== null)
          ?? grown().find((c) => c.lifeStage === 'adult' && c.homeId !== null);
        const mate = get(pair.partnerId) ?? grown().find((c) => c !== pair && c.homeId === pair.homeId) ?? grown().find((c) => c !== pair && c.lifeStage === 'adult');
        const before = new Set(st().characters.map((c) => c.id));
        sc().family.welcomeChild(pair, mate, sc().world.getBuilding(pair.homeId));
        return st().characters.find((c) => !before.has(c.id));
      },
      /** Derdin eksik şartını oyunun sistemleriyle kurar. bad: istenen sonuç ters mi olsun. Dönüş: yapılanlar. */
      prepare(k, o = null) {
        const did = [];
        const rel = sc().relationships;
        const found = () => T.FINDERS[k](st());
        if (k === 'shy') {
          // Bekâr ikili yakınlaştırılır; bekâr kalmadıysa kasabaya yeni yetişkinler gelir (kimya gerçek kimyadır)
          for (let round = 0; round < 5; round++) {
            const singles = grown().filter((c) => c.partnerId === null);
            const used = new Set(found().flatMap((x) => [x.w, x.w2]));
            for (const a of singles) for (const b of singles) {
              if (used.size >= 10 || a === b || used.has(a.id) || used.has(b.id) || has(a, 'socialButterfly') || F.getFriendship(st(), a, b) >= 60) continue;
              rel.set(a, b, 50);
              for (const [x, y] of [[a, b], [b, a]]) (x.relationships[y.id].since ??= {}).friend = st().totalMinutes - 6 * 1440; // bir süredir dostlar
              if (T.FINDERS.shy(st()).some((x) => x.w === a.id && x.w2 === b.id)) { used.add(a.id); used.add(b.id); did.push(`${a.name} ile ${b.name} yakınlaştı`); }
            }
            if (T.FINDERS.shy(st()).length >= 2) break;
            if (!sc().population.findHome()) h.build('cabin');
            const came = sc().population.welcomeNewcomers(3);
            if (came.length) did.push(`${came.map((c) => c.name).join(', ')} kasabaya geldi`);
            h.settle(came);
            H.nights(1);
          }
        }
        if (k === 'night' && found().length < 3) {
          const owls = grown().filter((c) => has(c, 'nightOwl') && c.homeId !== null);
          for (const owl of owls) {
            const mate = grown().find((c) => !has(c, 'nightOwl') && c.homeId !== owl.homeId && !F.isFamily(c, owl) && !found().some((x) => x.w === c.id) && (c.partnerId === null || c.partnerId === owl.id));
            if (!mate || found().length >= 3) break;
            const home = sc().world.getBuilding(owl.homeId);
            sc().family.relocate(mate, home);
            did.push(`${mate.name}, ${owl.name} ile aynı eve taşındı`);
          }
        }
        if (k === 'tired' && o === 'help' && !grown().some((c) => c.lifeStage === 'youth' && !c.apprenticeship)) {
          for (const id of [...(st().apprenticeship?.open ?? [])]) sc().apprenticeship.toggleDoor(sc().world.getBuilding(id));
          const kid = h.child();
          kid.growsUpAt = st().totalMinutes;
          H.nights(2);
          did.push(`${kid.name} büyüyüp genç oldu`);
        }
        if (k === 'tired') {
          for (const c of need(grown().filter((x) => (has(x, 'hardworking') || has(x, 'ambitious')) && !x.retired && x.lifeStage !== 'youth'), 6)) {
            if (c.workplaceId === null) { const b = T.jobFor(st(), c); if (b) sc().behavior.pinWorker(b.id, c.id); }
            if (o === 'help' && !T.helperFor(st(), c)) { // çırak alabilen bir ustalık yapısında çalışsın
              for (const b of st().buildings.filter((x) => PROFESSIONS[x.type])) if (sc().behavior.pinWorker(b.id, c.id) && T.helperFor(st(), c)) break;
            }
            c.needs.energy = 40;
          }
          st().echoes ??= { q: [] };
          (st().echoes.t ??= { n: st().time.day, h: [] }).y = { d: st().time.day, m: grown().filter((c) => has(c, 'hardworking') || has(c, 'ambitious')).map((c) => [c.id, 2]) }; // iki gündür yorgun
          did.push('çalışkanların enerjisi iki gündür düşük');
        }
        if (k === 'lonely' && found().length < 3) {
          if (!sc().population.findHome()) h.build('cabin');
          const came = sc().population.welcomeNewcomers(2);
          h.loners = came.map((c) => c.id);
          if (came.length) { did.push(`${came.map((c) => c.name).join(' ve ')} kasabaya yeni geldi`); h.settle(came); H.nights(3); }
          if (!found().length) for (const c of need(grown().filter((x) => x.partnerId === null && x.lifeStage === 'adult'), 2)) {
            h.loners.push(c.id);
            for (const other of grown()) if (other !== c && !F.isFamily(c, other)) rel.set(c, other, 5);
            did.push(`${c.name} kimseyle kaynaşamadı`);
          }
        }
        if (k === 'path') {
          // Çırak Kapısı kapatılır: gençler sabah kendiliğinden yazılmasın (oyuncunun kendi düğmesi)
          for (const id of [...(st().apprenticeship?.open ?? [])]) sc().apprenticeship.toggleDoor(sc().world.getBuilding(id));
          for (const t of ['workshop', 'mill', 'lumberHut', 'healerHut', 'loom']) if (!sc().world.getCompleted(t).length && h.build(t)) did.push(`${t} kuruldu`);
          for (let i = 0; i < 2 && found().length < 2; i++) {
            // Anne babadan biri çırak alınan bir meslekte (demirci, marangoz, şifacı, fırıncı, şerbetçi)
            const crafts = Object.values(PROFESSIONS).map((p) => p.skill);
            const kid = h.child((c) => crafts.includes(L.dominantSkillOf(st(), c)) && !found().some((x) => x.w2 === c.id));
            kid.growsUpAt = st().totalMinutes; // büyüme günü geldi (aynı oyun kuralı, günler atlanır)
            H.nights(2);
            did.push(`${kid.name} büyüyüp genç oldu`);
          }
        }
        if (k === 'crowded' && !found().length) {
          for (let i = 0; i < 2; i++) h.build('cabin');
          const homes = sc().world.getCompleted('cabin');
          const full = homes.find((x) => st().characters.some((c) => c.homeId === x.id && c.married)) ?? homes[0];
          for (const c of grown().filter((x) => x.homeId !== full.id && !x.married && x.partnerId === null)) {
            if (st().characters.filter((x) => x.homeId === full.id).length >= full.capacity) break;
            sc().family.relocate(c, full);
            did.push(`${c.name} kalabalık eve taşındı`);
          }
        }
        if (k === 'pup') {
          for (let i = st().characters.filter((c) => c.isChild).length; i < 2; i++) did.push(`${h.child().name} dünyaya geldi`);
          for (const c of st().characters.filter((x) => x.isChild && (x.age ?? 0) < 9)) { c.age = 9; c.ageInDays = Math.max(c.ageInDays ?? 0, 9 * AGING.daysPerAge); } // konuşup ormana gidecek yaşta
        }
        if (k === 'purse' && found().length < 3) {
          for (const c of need(grown().filter((x) => x.partnerId === null && x.lifeStage === 'adult'), 4)) {
            const friend = grown().find((x) => x !== c && x.partnerId !== c.id && !found().some((y) => y.w === x.id));
            if ((c.coins ?? 0) >= TROUBLE.poor) C.payCoins(c, c.coins - 2);
            rel.set(c, friend, 55);
            if ((friend.coins ?? 0) < TROUBLE.rich) C.addCoins(friend, 60 - (friend.coins ?? 0));
            did.push(`${c.name} kesesini harcadı, dostu ${friend.name}`);
          }
        }
        if (k === 'soup' && found().length < 2) did.push('aşçı yok');
        if (k === 'retired' && !found().length) { sc().lifeStages.refreshRetirement(); did.push('bilge emekli'); }
        // Bir sonraki denemede aynı kişi yine gelebilsin
        st().echoes.t.h = [];
        return did;
      },
      /** Aday seç (istenirse o seçimde ters / iyi gidecek olanı) ve meydana çağır. */
      call(k, { o = null, bad = null, prefer = null, pair = null } = {}) {
        const s = sys();
        if (s.current) s.close();
        st().echoes.t.n = 1e6;
        const fits = (x) => (!prefer || x.w === prefer) && (!pair || (x.w === pair.w && (x.w2 ?? null) === (pair.w2 ?? null))) && (bad === null || !o || T.goesBad(st(), k, o, get(x.w), get(x.w2)) === bad)
          && T.windowDef(st(), { k, w: x.w, w2: x.w2 })?.options.find((y) => y.id === o)?.ok !== false;
        let why = 'aday yok';
        // Vakti boş olan aday aranır (aday listesi o anki duruma göre)
        for (let tries = 0; tries < 40; tries++) {
          for (let d = 0; d < 2 && (st().currentFestival?.day === st().time.day || st().seasonFestival?.stage === 'active'); d++) H.nights(1); // şenlik günü beklenmez
          if (st().time.hour < 11 || st().time.hour >= 19) H.to(11);
          if (k === 'tired') for (const c of st().characters) if (has(c, 'hardworking') || has(c, 'ambitious')) c.needs.energy = 40;
          if (k === 'lonely') for (const c of (h.loners ?? []).map(get)) for (const other of grown()) if (c && other !== c && !F.isFamily(c, other) && F.getFriendship(st(), c, other) >= TROUBLE.friend) sc().relationships.set(c, other, 20); // yalnızlık sürsün
          const pool = T.FINDERS[k](st());
          const options = pool.filter(fits);
          why = !pool.length ? 'aday yok' : !options.length ? `istenen kişilik / seçenek yok (gün ${st().time.day}, ${pool.map((x) => T.windowDef(st(), { k, w: x.w, w2: x.w2 })?.options.find((y) => y.id === o)?.reason).slice(0, 3).join('; ')})` : 'boş vakti olmadı';
          const hit = options.find((x) => s.free(get(x.w), k));
          if (hit) {
            const cur = { k, w: hit.w, w2: hit.w2 ?? null, d: st().time.day, v: 0, l: 0 };
            st().echoes.t.c = cur;
            if (s.come(cur, { again: false })) {
              if (h.arrive() && T.stillValid(st(), cur)) return { w: hit.w, w2: hit.w2 ?? null, who: get(hit.w).name };
              if (s.current) s.close(); // yolda hâli değişti (sevgili buldu, taşındı): sıradaki
              st().echoes.t.n = 1e6;
            } else delete st().echoes.t.c;
          } else if (!options.length && tries > 4) break;
          for (const c of st().characters) Object.assign(c.needs, { hunger: Math.max(c.needs.hunger, 80), energy: k === 'tired' && (has(c, 'hardworking') || has(c, 'ambitious')) ? 45 : Math.max(c.needs.energy, 80) });
          H.tick(150);
        }
        return { fail: why };
      },
      /** Neden geldi: o anki gerçek sayılar. */
      why(k, wid, w2id) {
        const w = get(wid);
        const w2 = w2id !== null ? get(w2id) : null;
        const t = (c) => [...(c.traits ?? []).map((x) => TRAITS[x]?.name ?? x), ...(c.quirk ? [`alışkanlık: ${QUIRKS[c.quirk]?.name ?? c.quirk}`] : [])].join(', ') || 'huysuz değil';
        const f = w2 ? Math.round(F.getFriendship(st(), w, w2)) : null;
        const home = (c) => sc().world.getBuilding(c.homeId);
        const who = `${w.name} (${w.isChild ? 'çocuk' : w.lifeStage === 'youth' ? 'genç' : w.lifeStage === 'elder' ? 'yaşlı' : 'yetişkin'}; ${t(w)})`;
        const other = w2 ? ` · öteki: ${w2.name} (${t(w2)})` : '';
        const by = {
          shy: () => `ikisi de bekâr, dostlukları ${f}, kimyaları tutuyor`,
          night: () => `${w2.name} gece kuşu, evleri arası ${Math.max(Math.abs(home(w).tileX - home(w2).tileX), Math.abs(home(w).tileY - home(w2).tileY))} karo`,
          tired: () => `enerjisi iki gündür düşük (şimdi ${Math.round(w.needs.energy)}), sabit işi var (${sc().world.getBuilding(w.workplaceId)?.name})`,
          lonely: () => `dostluğu 30'un üstünde kimsesi yok, bekâr`,
          path: () => { const p = T.pathOf(st(), w); const v = T.varsFor(st(), { k, w: w.id, w2: w2?.id ?? null }); return `ailesi ${v.trade} işinde, gönlü ${p.own.name} yapısında`; },
          crowded: () => `evinde ${st().characters.filter((c) => c.homeId === w.homeId && !c.role).length} kişi, yatak sayısı ${home(w).capacity}`,
          pup: () => `çocuk, ${w2 ? `büyüğü ${w2.name}` : ''}`,
          purse: () => `kesesinde ${w.coins} akçe, dostu ${w2.name} kesesinde ${w2.coins} akçe, dostlukları ${f}`,
          soup: () => `iki komşu: ${w.name} ve ${w2.name}`,
          retired: () => `emekli, ${Math.floor(w.ageInDays ?? 0)} günlük yaşta`,
        };
        return `${who}${other}: ${by[k]()}`;
      },
      /** Sakinin kartındaki son anı satırı. */
      memory(wid) {
        return [...(get(wid)?.memories ?? [])].reverse().find((m) => m.kind === 'town')?.text ?? null;
      },
      /** Sakin yerine varana dek bekler. */
      arrive() {
        for (let i = 0; i < 3000 && !(sys().holding && sys().m?.arrived); i++) H.tick();
        return Boolean(sys().holding && sys().m?.arrived);
      },
      window() {
        if (!sys().talk()) return null;
        const a = st().dilemma.active;
        return { title: a.title, text: a.text, views: a.views.map((v) => ({ who: get(v.id).name, t: v.t })), options: a.options.map((x) => ({ id: x.id, label: x.label, detail: x.detail, ok: x.ok, reason: x.reason, cost: x.cost })) };
      },
      /** Seçimden sonra gerçekten olanlar: kartlar (saatiyle), süren alışkanlıklar, iş dakikası ve kalıcı farklar. */
      watchReal(k, w, w2) {
        const who = () => [get(w), w2 !== null && w2 !== undefined ? get(w2) : null];
        const snap = () => {
          const [a, b] = who();
          return {
            f: a && b ? Math.round(F.getFriendship(st(), a, b)) : null, partner: a?.partnerId ?? null, home: a?.homeId ?? null,
            job: a?.workplaceId ?? null, apprentice: a?.apprenticeship?.buildingId ?? null, apprentice2: b?.apprenticeship?.buildingId ?? null, coins: a?.coins ?? null, coins2: b?.coins ?? null,
            pets: (st().animals ?? []).filter((x) => x.kind === 'cat' || x.kind === 'dog').length,
          };
        };
        const out = { start: { day: st().time.day, hour: st().time.hour }, before: snap(), cards: [], work: {}, near: {} };
        const off = game.events.on('trouble:moment', (p) => out.cards.push({ day: st().time.day, hour: st().time.hour, min: Math.floor(st().time.minute), text: p.text }));
        const update = game.update.bind(game);
        let last = st().totalMinutes;
        let n = 0;
        const logs = [];
        game.update = (dt) => {
          update(dt);
          if (++n % 10) return;
          const s = sc().echoes.scenes.find((x) => x.kind === 'day' && x.echo.k === k);
          if (s?.phase === 'play') {
            out.scene ??= { day: st().time.day, hour: st().time.hour };
            out.scene.lines = s.lines.map((l) => ({ who: l.who, t: l.text }));
          }
          out.cozy = Math.max(out.cozy ?? 0, st().characters.filter((c) => (c.buffs?.cozy ?? 0) > st().totalMinutes).length);
          const m = st().totalMinutes - last;
          last = st().totalMinutes;
          const [a, b] = who();
          const t = a?.task;
          const day = st().time.day;
          if (t?.phase === 'perform' && ACTIVITIES[t.activity]?.kind === 'work') out.work[day] = (out.work[day] ?? 0) + m;
          else out.work[day] ??= 0;
          const hour = st().time.hour;
          const home = b && sc().world.getBuilding(b.homeId);
          const night = hour < 5 ? day - 1 : day;
          if ((hour >= 21 || hour < 5) && home) out.near[night] = (out.near[night] ?? 0) + (b.visible && Math.hypot(b.tileX - home.tileX, b.tileY - home.tileY) <= 6 ? m : 0);
        };
        out.stop = () => {
          game.update = update;
          off?.();
          delete out.stop;
          logs.push(...(sc().habits?.log ?? []).filter((x) => x.w === w || x.w === w2));
          return { ...out, logs, after: snap() };
        };
        h.real = out;
        return out;
      },
      /** Seçimden sonra gün atlamadan oynatır (karar penceresi açılırsa varsayılanı seçer). */
      live(days) {
        const end = st().time.day + days;
        for (let i = 0; i < 200000 && st().time.day < end; i++) {
          H.tick();
          if (st().dilemma.active) game.events.emit('ui:chooseDilemma', { optionId: st().dilemma.active.defaultId });
          st().echoes.t.n = 1e6;
        }
      },
      choose(o) {
        const w = sys().current?.w;
        let resolved = null;
        const off = game.events.on('trouble:resolved', (p) => (resolved = p));
        game.events.emit('ui:chooseDilemma', { optionId: o });
        off?.();
        if (st().dilemma.active) return null;
        st().echoes.t.n = 1e6;
        const echo = st().echoes.q.at(-1);
        return { result: resolved?.text, bad: Boolean(resolved?.bad), echo: echo ? { ...echo } : null, w, changes: sys().outcome.log.map((x) => x.text) };
      },
      /** Aynı gün (ya da ertesi sabah) anı: sahne kurulur, oynar, sözler toplanır. */
      moment(key) {
        const find = () => sc().echoes.scenes.find((x) => x.kind === 'day' && E.keyOf(x.echo) === key);
        let s = null;
        let folk = 0;
        let played = false;
        let began = null; // anın oynamaya başladığı gün ve saat
        let echo = null;
        const seen = new Map();
        // Alarmla ertelenen an sonra yeniden kurulur: oynanana dek beklenir
        for (let turn = 0; turn < 3 && !played; turn++) {
          for (let i = 0; i < 12000 && !(s = find()); i++) H.tick();
          if (!s) break;
          for (let i = 0; i < 12000 && sc().echoes.scenes.includes(s); i++) {
            H.tick();
            echo = s.echo;
            if (s.phase === 'play') { played = true; began ??= { day: st().time.day, hour: st().time.hour }; }
            folk = Math.max(folk, s.folk.filter((f) => f.c && f.m?.arrived).length);
            s.folk.forEach((f, j) => { if (f.c) seen.set(j, `${f.c.name}${f.m?.arrived ? ' geldi' : ' yolda'}`); });
          }
        }
        if (!s) return { fail: 'sahne yok' };
        // ertesi sabahın kartı anın ardından gelir: gün atlamadan önce beklenir
        for (let i = 0; i < 6000 && echo.ld && st().time.day >= echo.ld && st().time.hour < 23; i++) H.tick();
        return { played, folk, who: [...seen.values()], lines: s.lines.map((l) => ({ who: l.who, t: l.text })), hour: began?.hour ?? st().time.hour, next: (began?.day ?? st().time.day) > s.echo.d };
      },
      /** Bu karardan haritada kalan eşyalar. */
      traces(key) {
        const all = st().echoes.q;
        st().echoes.q = all.filter((e) => E.keyOf(e) === key);
        sc().echoes.buildTraces();
        const out = sc().echoes.traces.filter((t) => t.kind).map((t) => t.kind);
        st().echoes.q = all;
        sc().echoes.buildTraces();
        return out;
      },
      /** Ertesi gün komşuların bu karardan konuştuğu: bilen iki sakin ve sözleri. */
      talks(echoKey) {
        const echo = st().echoes.q.find((e) => E.keyOf(e) === echoKey);
        if (!echo) return null;
        if (st().time.day <= echo.d) H.nights(1); // ertesi gün konuşulur
        const out = [];
        const people = st().characters.filter((c) => !c.role && !c.away && c.id !== echo.w && c.id !== echo.w2 && E.hears(st(), c, echo, TROUBLES[echo.k].private) && E.knows(c, echo));
        const other = st().echoes.q;
        st().echoes.q = [echo];
        for (const a of people) for (const b of people) {
          if (a === b || out.length >= 1 || a.isChild) continue;
          const hit = E.talkEcho(st(), a, b);
          if (hit) out.push({ a: a.name, b: b.name, variant: hit.variant, vars: hit.vars });
        }
        st().echoes.q = other;
        for (const x of out) x.lines = h.linesFor(x.variant, x.vars);
        return { hearers: people.length, knows: people.map((c) => c.name).slice(0, 6), out };
      },
      /** Sohbet konusunun ilk açılışı, karşılığı ve devamı (adlar doldurulmuş). */
      linesFor(variant, vars) {
        const v = DECISION_TOPIC.variants[variant];
        if (!v) return [];
        const all = { ...vars, ...Talk.decisionVars(vars) };
        const fill = (t) => (t ? Talk.fillTemplate(t, all) : '');
        const open = v.open[0];
        const reply = v.reply.default[0];
        return [fill(open?.t ?? open), fill(reply?.t ?? reply), fill(v.follow?.[0])].filter(Boolean);
      },
      /** Dönüş gününe dek günleri geçirir, sahneyi ve kartı bekler. */
      back(key) {
        const echo = () => st().echoes.q.find((e) => E.keyOf(e) === key);
        const e = echo();
        if (!e) return { fail: 'kayıt yok' };
        let got = null;
        const off = game.events.on('echo:returned', (p) => { if (E.keyOf(p.echo) === key) got = { text: p.text, short: p.short, day: st().time.day }; });
        while (st().time.day < e.u) H.nights(1);
        let folk = 0;
        let lines = [];
        for (let day = 0; day < 6 && !(got && !sc().echoes.scenes.some((s) => s.kind === 'back')); day++) {
          if (st().time.hour < 11 || st().time.hour >= 16) H.to(11);
          for (const c of st().characters) Object.assign(c.needs, { hunger: 90, energy: 90, fun: 70 });
          for (let i = 0; i < 9000; i++) {
            H.tick();
            const s = sc().echoes.scenes.find((x) => x.kind === 'back' && E.keyOf(x.echo) === key);
            if (s) { folk = Math.max(folk, s.folk.filter((f) => f.c && f.m?.arrived).length); lines = s.lines.map((l) => ({ who: l.who, t: l.text })); }
            else if (got) break;
            if (st().time.hour >= 20) break;
          }
          if (!got) H.nights(1);
        }
        off?.();
        return got ? { ...got, folk, lines, after: got.day - e.d } : { fail: `dönmedi (x=${echo()?.x ?? '-'})` };
      },
    };
    window.trouble57 = h;
  });
}
