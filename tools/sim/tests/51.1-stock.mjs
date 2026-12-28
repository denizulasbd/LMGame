// Aşama 51 (Bölüm 3) testi: bakımın mal kısmı ile ferman ve dilekçe miktarları kasabayla büyür; kış payı ve eski istekler korunur.
// Kullanım: node tools/sim/tests/51.1-stock.mjs [--verbose]
import { openGame, createChecks } from '../lib.mjs';

const { browser, page, errors } = await openGame({ seed: 5 });
const { results, report } = createChecks();
const out = await page.evaluate(async () => {
  const { sim, game } = window;
  const s = game.state;
  const scene = game.scenes.current;
  const out = [];
  const check = (name, ok, detail = '') => out.push({ name, ok: Boolean(ok), detail });
  const J = JSON.stringify;
  const UP = await import('/src/systems/Upkeep.js');
  const { UPKEEP, UPKEEP_GOODS } = await import('/src/data/upkeep.js');
  const { goldTooltip } = await import('/src/systems/Money.js');
  const TD = await import('/src/systems/TownDemand.js');
  const { DECREES } = await import('/src/data/crown.js');
  const { PETITION_KINDS, PETITIONS } = await import('/src/data/citizens.js');
  const { grantStatus } = await import('/src/systems/Petitions.js');
  const stock = (v) => Object.assign(s.resources, { wood: v, stone: v, iron: v, wool: v, food: v, bread: v, cloth: v, sherbet: v, gold: 5000 });

  s.town.tier = 4;
  stock(2000);
  const types = ['harbor', 'townHall', 'courthouse', 'guardTower', 'university', 'bandstand'];
  for (const t of types) { stock(2000); sim.place(t, { instant: true }); }
  const placed = types.filter((t) => s.buildings.some((b) => b.type === t && b.functional));
  // Yazı tura yok: nüfusu yapay sakinlerle büyütmeden, aynı sakin nesnesiyle sayı artırılır
  const real = s.characters;
  const crowd = (n, fn) => { s.characters = Array.from({ length: n }, (_, i) => real[i % real.length]); try { return fn(); } finally { s.characters = real; } };
  const goods = (tier, pop) => { s.town.tier = tier; return crowd(pop, () => UP.dailyUpkeep(s).materials); };

  // ---------------------------------------------------------------- d) Bakım
  stock(1500);
  const [m1, m2, m3, m3b, m4, m4b] = [goods(1, 40), goods(2, 40), goods(3, 20), goods(3, 35), goods(4, 20), goods(4, 45)];
  check('d) Mezra ve Köyde bakım yok', !Object.keys(m1).length && !Object.keys(m2).length && UP.upkeepGoodsFactor({ town: { tier: 2 }, characters: real }) === 1, J([m1, m2]));
  const grows = (a, b) => ['stone', 'iron', 'wood'].every((k) => b[k] > a[k]);
  const base = {};
  for (const t of placed) for (const [k, v] of Object.entries(UPKEEP.costs[t])) if (k !== 'gold') base[k] = (base[k] ?? 0) + v;
  check('d) Kasabada tabandan çok; nüfus ve kademeyle büyür', placed.length >= 5 && grows(base, m3) && grows(m3, m3b) && grows(m3, m4) && grows(m4, m4b), J({ base, m3, m3b, m4, m4b }));

  s.town.tier = 4;
  const lines = crowd(45, () => {
    const cost = UP.upkeepCostOf(s, 'townHall');
    const line = UP.upkeepBuildingLine(s, s.buildings.find((b) => b.type === 'townHall')).text;
    const tip = goldTooltip(s, {}).join('\n');
    return { cost, line, tip: tip.split('\n').find((x) => x.includes('bakım')), ok: line.includes(`${cost.iron} demir`) && line.includes(`${cost.wood} odun`) && tip.includes(`−${UP.dailyUpkeep(s).materials.stone} taş`) };
  });
  check('d) yapı satırı ve altın ipucu yeni miktarı yazar', lines.ok, J(lines));

  // Kış payı: payın hemen üstünde ödenir ve altına inmez; altındayken odun istenmez ve bakım yine tamdır
  const paid = [];
  game.events.on('upkeep:paid', (e) => paid.push(e));
  const morning = () => { s.time.day += 1; s.time.hour = UPKEEP.hour; s.upkeep = null; scene.upkeep ? scene.upkeep.collect() : game.events.emit('time:hour', UPKEEP.hour); return paid.at(-1); };
  let kept = true;
  const seen = [];
  for (const over of [-20, 0, 1, 3, 10, 40, 400]) {
    stock(1500);
    s.time.day += 1;
    const share = TD.winterReserve(s).wood;
    s.time.day -= 1;
    s.resources.wood = Math.max(0, share + over);
    const w0 = s.resources.wood;
    const p = morning();
    if (s.resources.wood < Math.min(w0, TD.winterReserve(s).wood) || p.unpaid.length) kept = false;
    seen.push([over, w0 - s.resources.wood]);
  }
  check('d) odun kış payının altına inmez; payın altındayken odun istenmez, bakım tam sayılır', TD.winterReserve(s).wood > 0 && kept && seen[0][1] === 0 && seen.at(-1)[1] > 3, J({ share: TD.winterReserve(s), seen }));

  stock(1500);
  Object.assign(s.resources, { stone: 7, iron: 7, cloth: 1, sherbet: 1 });
  const small = crowd(45, () => UP.upkeepCostOf(s, 'guardTower'));
  check('d) az mal varken büyüyen kısım istenmez, taban kalır', small.stone === 1 && small.iron === 1, J(small));
  s.resources.stone = 0;
  const n = s.buildings.length;
  const p0 = morning();
  check('d) mal yoksa yalnızca o gün yarı verim: yapı durur, yıkım yok', p0.unpaid.includes('guardTower') && UP.upkeepFactor(s, 'guardTower') === UPKEEP.unpaidFactor && s.buildings.length === n && s.buildings.find((b) => b.type === 'guardTower').functional, J(p0));
  stock(1500);
  morning();
  check('d) mal gelince ertesi sabah tam verim', UP.upkeepFactor(s, 'guardTower') === 1);
  const half = scene.economy.limit('iron') * UPKEEP_GOODS.surplusFrom;
  s.resources.iron = Math.floor(half);
  const atHalf = crowd(45, () => UP.upkeepCostOf(s, 'townHall').iron);
  s.resources.iron = Math.floor(half) + 40;
  const above = crowd(45, () => UP.upkeepCostOf(s, 'townHall').iron);
  check('d) depo yarının altındayken taban (1), üstündeyken fazlanın en çok surplusShare kadarı', atHalf === 1 && above > 1 && above <= 40 * UPKEEP_GOODS.surplusShare, J({ half, atHalf, above }));

  // ---------------------------------------------------------------- e) Fermanlar
  const crown = scene.crown;
  const open = (tier, pop, kind = 'garrison') => { s.town.tier = tier; s.crown.decree = null; return crowd(pop, () => structuredClone(crown.openDecree(kind))); };
  stock(1500);
  const [village, small4, big4] = [open(2, 45), open(4, 20), open(4, 45)];
  const flat = (k) => DECREES.garrison.need(k);
  const near = (a, b) => Math.abs(a - b) <= 0.06;
  check('e) Köyde ferman eskisi gibi (nüfus çok olsa da)', J(village.need) === J(flat(2)), J(village.need));
  const r = big4.need.bread / flat(4).bread;
  check('e) büyük Şehirden daha çok istenir; altın aynı oranda artar', J(small4.need) === J(flat(4)) && r > 1.3 && near(big4.reward.gold / small4.reward.gold, r) && big4.reward.amount >= small4.reward.amount, J({ small4: [small4.need, small4.reward], big4: [big4.need, big4.reward] }));
  stock(60);
  check('e) depo boşken büyümez (en az eski miktar)', J(open(4, 45).need) === J(flat(4)));
  stock(1500);
  s.resources.wood = crowd(45, () => TD.winterReserve(s).wood) + 10;
  check('e) odun kış payının üstünde azsa Tersane fermanı büyümez', J(open(4, 45, 'shipyard').need) === J(DECREES.shipyard.need(4)));
  stock(1500);
  s.crown.decree = { id: 900, kind: 'garrison', need: { bread: 45, iron: 13 }, createdAt: s.totalMinutes, deadline: s.totalMinutes + 4000, baseline: { done: 0 }, reward: { gold: 320, item: 'gears', amount: 2 }, day: s.time.day };
  const g0 = s.resources.gold;
  const [b0, i0] = [s.resources.bread, s.resources.iron];
  crowd(45, () => crown.deliver());
  check('e) eski kayıttaki açık ferman eski miktarı ve ödülüyle biter', b0 - s.resources.bread === 45 && i0 - s.resources.iron === 13 && s.resources.gold - g0 === 320, J([b0 - s.resources.bread, i0 - s.resources.iron, s.resources.gold - g0]));

  // ---------------------------------------------------------------- e) Dilekçeler
  const pet = scene.petitions;
  const adult = real.find((c) => !c.isChild && !c.role);
  const ask = (tier, pop) => { s.town.tier = tier; s.petitions.list.length = 0; return crowd(pop, () => pet.open(adult, 'craftTools')); };
  stock(1500);
  const p2 = ask(2, 45);
  const c2 = grantStatus(s, p2).cost;
  const p4 = ask(4, 45);
  const c4 = grantStatus(s, p4).cost;
  const plain = PETITION_KINDS.craftTools.grant;
  check('e) dilekçe Köyde aynı, büyük Şehirde orantılı ister', J(c2) === J(plain) && p2.scale === undefined && c4.iron === Math.round(plain.iron * p4.scale) && c4.iron > plain.iron, J({ c2, c4, scale: p4.scale }));
  const grant = (p) => { s.trust.value = 50; adult.needs.fun = 10; const iron = s.resources.iron; const res = pet.grant(p.id); return { ok: res.ok, iron: iron - s.resources.iron, trust: s.trust.value - 50, fun: adult.needs.fun - 10 }; };
  const got4 = grant(p4);
  const old = ask(4, 45);
  delete old.scale; // eski kayıttaki açık dilekçede alan yoktur
  const gotOld = grant(old);
  check('e) karşılanınca ödül (güven, keyif) aynı oranda büyür', got4.ok && got4.iron === c4.iron && near(got4.trust, PETITIONS.reward.trust * p4.scale) && got4.fun > gotOld.fun, J(got4));
  check('e) eski kayıttaki açık dilekçe eski bedel ve ödülle biter', gotOld.ok && gotOld.iron === plain.iron && near(gotOld.trust, PETITIONS.reward.trust), J(gotOld));
  return out;
});
results.push(...out);
const ok = report(errors);
await browser.close();
process.exit(ok ? 0 : 1);
