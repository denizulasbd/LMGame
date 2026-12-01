// Aşama 35.2 testleri: sürü altyapısı, yem, Tavuk Kümesi ve Keçi Ağılı. Ayrıca gelecek aşamalar için kayıt defteri tamlığı
// (her mala simge, üretilen her mala taşıma demeti, menüdeki her yapıya tam görsel, her işe etkinlik ve beceri, her sürüye çizim ve tür).
// Kullanım: node tools/sim/tests/35.2-herds.mjs [--verbose]   ya da   node tools/sim/gate.mjs --quick --only 35.2
import { openGame, createChecks } from '../lib.mjs';

const { browser, page, errors } = await openGame({ seed: 5 });
const { results, report } = createChecks();

const out = await page.evaluate(async () => {
  const { sim, game } = window;
  const out = [];
  const check = (name, ok, detail = '') => out.push({ name, ok: Boolean(ok), detail });
  const { RESOURCES } = await import('/src/data/resources.js');
  const { BUILDINGS, BUILD_MENU } = await import('/src/data/buildings.js');
  const { ACTIVITIES } = await import('/src/data/activities.js');
  const { ACTIVITY_SKILLS } = await import('/src/data/skills.js');
  const { HERD_SPECIES } = await import('/src/data/herds.js');
  const { getSeason } = await import('/src/data/seasons.js');
  const { getIconDataURL, getCarrySprite } = await import('/src/art/ui/index.js');
  const { getStructureSprite, HERD_ART, getHerdLayer, getHerdAnimalSprite } = await import('/src/art/sprites/index.js');
  const Diet = await import('/src/systems/Diet.js');
  const TS = await import('/src/systems/TownStatus.js');
  const { feedPlan } = await import('/src/systems/Herds.js');
  const { herdLines } = await import('/src/ui/components/herdCards.js');
  const sc = () => game.scenes.current;
  const st = game.state;
  const q = (sel) => document.querySelector(sel);
  const qa = (sel) => [...document.querySelectorAll(sel)];
  const tryDraw = (fn) => {
    try {
      const s = fn();
      return Boolean(s && s.width > 0 && s.height > 0);
    } catch (e) {
      return false;
    }
  };
  const dayOf = (key) => {
    let d = st.time.day;
    while (getSeason(d).key !== key) d++;
    return d;
  };
  const stepHours = (n, each = null) => {
    for (let i = 0; i < n; i++) {
      each?.();
      sim.step(225);
    }
  };

  // ---- 1. Kayıt defteri tamlığı
  const noIcon = Object.keys(RESOURCES).filter((k) => !RESOURCES[k].treasury && !tryDraw(() => ({ width: getIconDataURL(RESOURCES[k].icon) ? 1 : 0, height: 1 })));
  check('her malın (hazine hariç) simgesi var', !noIcon.length, noIcon.join());
  const { allOutputs } = await import('/src/systems/Recipes.js');
  const { fieldOutputs } = await import('/src/systems/Fields.js');
  const produced = new Set();
  for (const def of Object.values(BUILDINGS)) {
    if (def.production?.resource) produced.add(def.production.resource);
    for (const k of Object.keys(def.production?.extra ?? {})) produced.add(k);
    for (const k of allOutputs(def)) produced.add(k);
    for (const k of fieldOutputs(def)) produced.add(k);
  }
  const noCarry = [...produced].filter((k) => !tryDraw(() => getCarrySprite(k)));
  check('yapıların ürettiği her malın taşıma demeti var', !noCarry.length, noCarry.join());
  const menuBuildings = BUILD_MENU.filter((t) => BUILDINGS[t]);
  const noArt = menuBuildings.filter((t) => !['spring', 'summer', 'autumn', 'winter'].every((season) => tryDraw(() => getStructureSprite(t, { season }))));
  check(`inşa menüsündeki her yapının tam görseli çiziliyor (${menuBuildings.length} yapı, 4 mevsim)`, !noArt.length, noArt.join());
  // Beceri eşlemesi üretim / işleme / tarla yapılarının işleri için (Gözcü Kulesi'nin nöbeti bir meslek becerisi değildir)
  const noAct = Object.values(BUILDINGS).filter((d) => d.workActivity && (!ACTIVITIES[d.workActivity] || ((d.production || d.processing || d.field) && !ACTIVITY_SKILLS[d.workActivity]))).map((d) => d.workActivity);
  check('her workActivity etkinliklerde; üreten yapılarınki beceri eşlemesinde var', !noAct.length, noAct.join());
  const herds = Object.entries(BUILDINGS).filter(([, d]) => d.flock);
  const badHerd = herds.filter(([t, d]) => !HERD_ART[t] || !HERD_SPECIES[d.flock.species] || !tryDraw(() => getHerdLayer(t, 'back', 'winter')) || !tryDraw(() => getHerdLayer(t, 'front', 'summer')));
  check(`flock'lu her yapının HERD_ART ve HERD_SPECIES girdisi var (${herds.map(([t]) => t).join(', ')})`, herds.length === 4 && !badHerd.length, badHerd.map(([t]) => t).join());
  const poses = ['stand', 'walk0', 'walk1', 'graze0', 'graze1', 'sleep'];
  const badPose = [];
  for (const sp of Object.keys(HERD_SPECIES)) for (const young of [false, true]) for (const p of poses) for (const v of [0, 1]) {
    if (!tryDraw(() => getHerdAnimalSprite(sp, p, 'left', young, v))) badPose.push(`${sp}:${p}:${young}`);
  }
  check('her türün ve yavrunun bütün pozları çiziliyor', !badPose.length, badPose.join());
  check('İnşa menüsünde Koyun Ağılı, Tavuk Kümesi, Keçi Ağılı art arda (Hayvancılık)', BUILD_MENU.indexOf('chickenCoop') === BUILD_MENU.indexOf('sheepFarm') + 1 && BUILD_MENU.indexOf('goatPen') === BUILD_MENU.indexOf('sheepFarm') + 2 && herds.every(([, d]) => d.category === 'Hayvancılık'));

  // ---- 2. Saf yem planı
  const p1 = feedPlan({ food: 10 }, { per: 0.5, keys: ['food'] }, 3, true, 0);
  const p2 = feedPlan({ food: 1 }, { per: 0.5, keys: ['food'] }, 3, true, 0.5);
  const p3 = feedPlan({ food: 50 }, { per: 0.5, keys: ['food'] }, 3, false, 0);
  check('feedPlan: 3 yumurta 2 yiyecek (0,5 alacak); alacakla 1 yiyecek 3 yumurta; güvence kapalıyken yem yok', p1.fed === 3 && p1.spend.food === 2 && Math.abs(p1.credit - 0.5) < 1e-9 && p2.fed === 3 && p2.spend.food === 1 && p2.credit < 1e-9 && p3.fed === 0 && p3.blocked, JSON.stringify([p1, p2, p3]));

  // ---- 3. Kümes: yaz, kiler bol
  sim.give({ wood: 999, stone: 999, food: 300, gold: 999 });
  st.time.day = dayOf('summer');
  const coop = sim.place('chickenCoop');
  check('Tavuk Kümesi Mezra\'da kurulur (seviye kilidi yok)', coop && (st.town?.tier ?? 1) === 1);
  let fedFood = 0;
  const herdSys = sc().herds;
  const origFeed = herdSys.feed.bind(herdSys);
  herdSys.feed = (b, u) => {
    const f = st.resources.food;
    const r = origFeed(b, u);
    if (b === coop) fedFood += f - st.resources.food;
    return r;
  };
  const egg0 = st.stats.goods.egg ?? 0;
  stepHours(12, () => sim.give({ food: Math.max(st.resources.food, 200) }));
  const eggs = (st.stats.goods.egg ?? 0) - egg0;
  check('yazın kümes yumurtlar; harcanan yem ≈ yumurta × 0,5 (±1)', eggs > 0 && Math.abs(fedFood - eggs * 0.5) <= 1 && coop.feedShort === null, `${eggs} yumurta, ${fedFood} yiyecek yem`);
  check('kümeste 5 tavuk; yazın civciv yok', coop.flock?.animals.length === 5 && coop.flock.young.length === 0, `${coop.flock?.animals.length} / ${coop.flock?.young.length}`);
  check('panelde yem satırı: "Yem: kilerden yumurta başına 0,5 arpa / yiyecek"', herdLines(coop, st).includes('Yem: kilerden yumurta başına 0,5 arpa / yiyecek'), herdLines(coop, st).join(' | '));
  check('harita ayrıntısı: "5 tavuk · bugün N yumurta"', /^5 tavuk · bugün \d+ yumurta/.test(coop.describe(sc().world).detail), coop.describe(sc().world).detail);

  // Yiyecek ve arpa yok (ama kiler başka gıdayla dolu): yumurta yok, feedShort 'none' (ilk saat önceden ödenmiş yarım yemi bitirir)
  const noFood = () => {
    st.resources.barley = 0;
    st.resources.food = 0;
    st.resources.bread = 80;
  };
  stepHours(1, noFood);
  const egg1 = st.stats.goods.egg ?? 0;
  stepHours(4, noFood);
  check('kilerde arpa ve yiyecek yokken yumurta artmaz, feedShort = none, panel "Yem yok"', (st.stats.goods.egg ?? 0) === egg1 && coop.feedShort === 'none' && herdLines(coop, st).some((l) => /^Yem yok: kilerde arpa \/ yiyecek bekleniyor/.test(l)), `${(st.stats.goods.egg ?? 0) - egg1} yumurta, ${coop.feedShort}`);
  // Kiler kıt (besin değeri nüfus × 4'ün altında ama 0 değil, arpa da yok): yem verilmez
  const egg2 = st.stats.goods.egg ?? 0;
  const lowFood = () => {
    st.resources.barley = 0;
    st.resources.vegetables = 0;
    st.resources.food = 6;
    st.resources.bread = 0;
    st.resources.egg = 0;
    st.resources.goatMilk = 0;
    st.pantry.credit = 0;
  };
  stepHours(4, lowFood);
  lowFood();
  const guardSupply = TS.foodSupply(st);
  check('kiler kıtken (besin < nüfus × 4) yem verilmez: feedShort = guard, panel "Kiler kıt"', guardSupply > 0 && guardSupply < st.characters.length * 4 && (st.stats.goods.egg ?? 0) === egg2 && coop.feedShort === 'guard' && herdLines(coop, st).includes('Kiler kıt: tavuklara yem verilmiyor'), `besin ${guardSupply}, nüfus ${st.characters.length}, ${coop.feedShort}`);
  check('harita ayrıntısında kısa uyarı ("kiler kıt, yem yok")', /kiler kıt, yem yok/.test(coop.describe(sc().world).detail));
  herdSys.feed = origFeed;
  sim.give({ food: 300 });

  // ---- 4. Kış çarpanı
  st.time.day = dayOf('winter');
  sim.step(5);
  check('kümesin kış verim çarpanı 0,5 (StructureSystem dökümü)', coop.factors?.seasonalRaw === 0.5 && coop.factors.seasonal === 0.5 && Math.abs(coop.efficiency - coop.factors.total) < 1e-9, JSON.stringify(coop.factors));

  // ---- 5. Keçi ağılı
  st.time.day = dayOf('spring');
  sim.step(5);
  const map = sc().world.map;
  const cons = sc().construction;
  const anyOpen = () => {
    const { x0, y0, x1, y1 } = map.openBounds;
    for (let y = y0; y < y1 - 2; y++) for (let x = x0; x < x1 - 2; x++) if (cons.checkPlacement('goatPen', x, y).reason) return cons.checkPlacement('goatPen', x, y).reason;
    return '';
  };
  const lockedReason = anyOpen();
  check('Keçi Ağılı Mezra\'da kilitli (Köy seviyesine ulaşınca açılır)', /Köy seviyesine ulaşınca açılır/.test(lockedReason), lockedReason);
  st.town.tier = 2;
  // Haritayı açık alan sınırında tara: kayalık olmayan ilk yerin gerekçesi; meydana en yakın uygun (kayalık) yer
  let rocky = null;
  let notRocky = '';
  {
    const { x0, y0, x1, y1 } = map.openBounds;
    const plaza = sc().world.landmarks.plaza;
    let best = Infinity;
    for (let y = y0; y < y1 - 2; y++) {
      for (let x = x0; x < x1 - 2; x++) {
        const r = cons.checkPlacement('goatPen', x, y);
        const d = Math.abs(x - plaza.centerX) + Math.abs(y - plaza.centerY);
        if (r.ok && d < best && sc().world.isReachable(x + 1, y + 3)) {
          best = d;
          rocky = { x, y };
        } else if (!r.ok && /Kayalık bir yere kurulmalı/.test(r.reason ?? '') && !notRocky) notRocky = r.reason;
      }
    }
  }
  check('Köy\'de kayalık olmayan yerde gerekçe kayalık metni', /Kayalık bir yere kurulmalı \(6 karo içinde en az 2 kaya \/ çakıl\)/.test(notRocky), notRocky);
  check('haritada kayalık bir yer bulunur ve keçi ağılı kurulabilir', rocky !== null, JSON.stringify(rocky));
  const placed = rocky ? cons.placeSite('goatPen', rocky.x, rocky.y) : null;
  const pen = placed?.ok ? placed.building : null;
  if (pen) {
    const job = sc().jobs.jobs.find((j) => j.buildingId === pen.id);
    if (job) sc().jobs.cancel(job);
    cons.complete(pen);
  }
  const milk0 = st.stats.goods.goatMilk ?? 0;
  const foodBeforeFeed = st.resources.food;
  const fedUnits = pen ? herdSys.feed(pen, 3) : -1;
  check('keçi ağılı yem istemez (feed 3 birimi olduğu gibi besler, kiler değişmez)', fedUnits === 3 && st.resources.food === foodBeforeFeed && pen.feedShort === null && !BUILDINGS.goatPen.production.feed);
  stepHours(24, () => sim.give({ food: Math.max(st.resources.food, 200) })); // tam gün: gece işçiler uyur
  check('keçi ağılı çalışınca keçi sütü üretir', (st.stats.goods.goatMilk ?? 0) > milk0, `${(st.stats.goods.goatMilk ?? 0) - milk0} süt`);
  check('ağılda 4 keçi; ilkbaharda 1 oğlak; panel satırı', pen?.flock?.animals.length === 4 && pen.flock.young.length === 1 && herdLines(pen, st)[0] === 'Ağılda 4 keçi ve kayalarda zıplayan bir oğlak', `${pen?.flock?.animals.length}/${pen?.flock?.young.length} ${pen && herdLines(pen, st)[0]}`);
  // Keçiler kayalara çıkar (bir süre izle)
  let perched = false;
  for (let i = 0; i < 60 && !perched; i++) {
    sim.step(30);
    perched = pen.flock.animals.some((a) => a.state === 'perch');
  }
  check('keçiler zaman zaman kaya tepesine çıkar (perch)', perched);

  // ---- 6. Sürü: ilkbahar civcivleri, gece kümes; koyun ağılı eskisi gibi
  check('ilkbaharda kümeste 2 civciv', coop.flock.young.length === 2, String(coop.flock.young.length));
  const farm = sim.place('sheepFarm');
  sim.step(5);
  check('koyun ağılında hâlâ 4 koyun + ilkbaharda 1 kuzu', farm?.flock?.animals.length === 4 && farm.flock.young.length === 1 && farm.flock.speciesKey === 'sheep');
  for (let i = 0; i < 30 && st.time.hour !== 23; i++) sim.step(225);
  sim.step(60);
  check('gece 23:00: tavukların ve civcivlerin hepsi kümeste (görünmez)', st.time.hour === 23 && coop.flock.visible().length === 0 && coop.flock.roosting() === 7, `saat ${st.time.hour}, görünen ${coop.flock.visible().length}`);
  check('gece: koyunlar ve keçiler uyuyor (z), tavuklarda z yok', farm.flock.sleepers().length > 0 && pen.flock.sleepers().length > 0 && coop.flock.sleepers().length === 0, `${farm.flock.sleepers().length} ${pen.flock.sleepers().length}`);
  check('gece panel satırı: "Tavuklar kümese girdi"', herdLines(coop, st).includes('Tavuklar kümese girdi, tünekte uyuyor'));
  const renderAll = (list) => {
    try {
      for (const b of list) {
        sc().camera.centerOn(b.x + b.width / 2, b.y + b.height / 2, 1280, 800);
        game.render(0);
      }
      return true;
    } catch (e) {
      return String(e);
    }
  };
  check('her sürü yapısı ekrana alınıp çiziliyor (gece)', renderAll([coop, pen, farm]) === true);
  for (let i = 0; i < 30 && st.time.hour !== 10; i++) sim.step(225);
  check('sabah tavuklar avluya çıkar', coop.flock.visible().length === 7, String(coop.flock.visible().length));
  check('her sürü yapısı ekrana alınıp çiziliyor (gündüz)', renderAll([coop, pen, farm]) === true);

  // ---- 7. Sofra
  const eco = sc().economy;
  st.resources.egg = 30;
  st.resources.goatMilk = 30;
  st.pantry.credit = 0;
  const meal = eco.consumeFood(3, { history: ['grain', 'grain', 'grain'] });
  check('kilerde yumurta ve keçi sütü varken tahıl yiyen sakin önce bunlardan yer', meal.ok && !meal.groups.includes('grain') && meal.groups.some((g) => g === 'protein' || g === 'dairy'), JSON.stringify(meal.groups));
  const d0 = st.time.day;
  stepHours(30, () => sim.give({ egg: Math.max(st.resources.egg, 30), goatMilk: Math.max(st.resources.goatMilk, 30), food: Math.max(st.resources.food, 150) }));
  check('bir gün sonra dietVariety ≥ 2', st.time.day > d0 && Diet.dietVariety(st) >= 2, `çeşit ${Diet.dietVariety(st)} ${JSON.stringify(st.diet.yesterday)}`);

  // ---- 8. Liman ve tüccar
  const { EXPORT, TRADE_OFFERS, offersFor } = await import('/src/data/trade.js');
  check('limanda yumurta ve keçi sütü 2 altın; tüccarda Yumurta Sepeti (Mezra) ve Yumurta Satışı (Köy)', EXPORT.values.egg === 2 && EXPORT.values.goatMilk === 2 && TRADE_OFFERS.find((o) => o.id === 'eggBasket' && !o.minTier) && TRADE_OFFERS.find((o) => o.id === 'sellEggs' && o.minTier === 2));

  // ---- 9. Mallar penceresi
  q('.goods-toggle').click();
  game.render(0);
  const eggCard = q('.goods-card[data-resource="egg"]');
  eggCard?.click();
  game.render(0);
  const detail = q('.goods-detail')?.textContent ?? '';
  check('Yumurta "Hayvansal Ürünler" altında; kaynak Tavuk Kümesi (yem: arpa, yiyecek); Besin grubu Et ve Yumurta', eggCard?.closest('.goods-category')?.dataset.category === 'animal' && /Tavuk Kümesi/.test(detail) && /yem: arpa, yiyecek/.test(detail) && /Besin grubu: Et ve Yumurta/.test(detail), detail.slice(0, 300));
  q('.goods-card[data-resource="food"]')?.click();
  game.render(0);
  const feedGroup = q('.goods-use-group[data-group="feed"]')?.textContent ?? '';
  check('yiyeceğin kullanımlarında "Yem" grubu: "Tavuk Kümesi: yumurta başına 0,5"', /^Yem/.test(feedGroup) && /Tavuk Kümesi: yumurta başına 0,5/.test(feedGroup), feedGroup);
  q('.goods-card[data-resource="goatMilk"]')?.click();
  game.render(0);
  check('Keçi Sütü: Keçi Ağılı kaynağı, Besin grubu Süt Ürünleri', /Keçi Ağılı/.test(q('.goods-detail')?.textContent ?? '') && /Besin grubu: Süt Ürünleri/.test(q('.goods-detail')?.textContent ?? ''));
  q('.goods-toggle').click();

  // ---- 10. Kayıt
  const before = { egg: st.resources.egg, milk: st.resources.goatMilk, types: st.buildings.filter((b) => ['chickenCoop', 'goatPen'].includes(b.type)).map((b) => `${b.type}@${b.tileX},${b.tileY}`).sort().join() };
  const snap = sc().saves.snapshot();
  const snapCoop = snap.buildings.find((b) => b.type === 'chickenCoop');
  check('kayda sürü ve yem alanı girmez', snapCoop && !('flock' in snapCoop) && !('feedCredit' in snapCoop) && !('feedShort' in snapCoop));
  sc().saves.write('main');
  game.events.emit('ui:load');
  const g = game.state;
  sim.step(10);
  const after = g.buildings.filter((b) => ['chickenCoop', 'goatPen'].includes(b.type));
  check('kaydet / yükle: kümes ve ağıl yerinde, yumurta ve süt korunur, sürü yeniden doğar', after.map((b) => `${b.type}@${b.tileX},${b.tileY}`).sort().join() === before.types && g.resources.egg === before.egg && g.resources.goatMilk === before.milk && after.every((b) => b.flock && b.flock.animals.length === BUILDINGS[b.type].flock.count), `${before.types} | ${g.resources.egg}/${before.egg}`);
  const raw = await (await fetch('/tools/sim/fixtures/save-v42-asama34.1.json')).text();
  localStorage.setItem('lmgame.save.v2', raw);
  game.events.emit('ui:load');
  sim.step(225);
  check('eski kayıt (v42 fikstürü) açılır: yumurta ve keçi sütü 0, çökme yok', game.state.characters.length > 0 && game.state.resources.egg === 0 && game.state.resources.goatMilk === 0 && (game.state.resources.food ?? 0) >= 0, `${game.state.characters.length} sakin, egg ${game.state.resources.egg}`);
  return out;
});
results.push(...out);
const ok = report(errors);
await browser.close();
process.exit(ok ? 0 : 1);
