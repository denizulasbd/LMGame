// (24.3) Dış ticaretin saf hesapları (durum değiştirmez). Sayılar data/tradePost.js'te.
//   emptyTradePost() / restoreTradePost(data) : kayıttaki dış ticaret durumu
//   nextArrival(total, days)  : total dakikasından en az days gün sonraki varış saati (oyun dakikası)
//   contractsFor(visit, state): o ziyaretin üç ihracat talebi (Kumaş, Fıçı Şerbeti + sırayla Ekmek / Erzak / Yün); (35.1) state
//                               verilirse ve kasaba yöresel bir mal ürettiyse sona sırayla bir "Yöresel Talep"
//   regionalKeys(state)       : (35.1) kasabanın en az bir kez ürettiği yöresel (regional: true) mallar, CONTRACTS sırasıyla
//   priceMultiplier(state, r) : malın pazar çarpanı (doygunluk; 1 = tam fiyat)
//   (44) portSale(state, r, birim): Liman satışı şimdi yapılsa { average, after } (birim birim akan doygunluk); saturatedGoods /
//   marketSummary: "pazar doydu" cümlesi (cycleSummary'nin üstüne)
//   contractPrice(state, c)   : sözleşmenin şu anki altın karşılığı
//   contractStatus(state, i)  : i. sözleşme tamamlanabilir mi { ok, reason, gold }
//   importStatus(state, kind) : ithalat paketi alınabilir mi { ok, reason }
//   shipDocked(state)         : gemi / kervan şu an kasabada mı
import { RESOURCES } from '../data/resources.js';
import { doctrineContractMultiplier } from './Doctrine.js';
import { cycleMultiplier, cycleSummary } from './MarketCycle.js'; // (40.2)
import { traceContractMultiplier } from './StoryArcs.js'; // (40.5)
import { VISIT, CONTRACTS, FIXED_CONTRACTS, ROTATING_CONTRACTS, REGIONAL_CONTRACT, MARKET, MARKET_TEXT, IMPORTS } from '../data/tradePost.js';
import { EXPORT } from '../data/trade.js'; // (44) Liman da aynı pazarı kullanır
import { storageLimit } from './Granary.js';

export function emptyTradePost() {
  return { ship: null, nextShipAt: null, visits: 0, market: {}, streak: { resource: null, count: 0 }, completed: 0, imports: 0, goldEarned: 0, goldSpent: 0, exported: {}, imported: {}, log: [], lastSold: [] };
}

const num = (v, d = 0) => (Number.isFinite(Number(v)) ? Number(v) : d);

/** (44) Pazar çarpanı tutulan mallar: sözleşme malları ve Liman'ın sattığı bütün mallar. */
const MARKET_KEYS = new Set([...Object.keys(CONTRACTS), ...Object.keys(EXPORT.values)]);

export function restoreTradePost(data) {
  const out = emptyTradePost();
  if (!data || typeof data !== 'object') return out;
  out.nextShipAt = Number.isFinite(data.nextShipAt) ? data.nextShipAt : null;
  out.visits = Math.max(0, Math.floor(num(data.visits)));
  for (const r of MARKET_KEYS) {
    const m = num(data.market?.[r], 1);
    if (m < 1) out.market[r] = Math.max(MARKET.floor, Math.min(1, m));
  }
  const sr = data.streak?.resource;
  out.streak = CONTRACTS[sr] ? { resource: sr, count: Math.max(0, Math.floor(num(data.streak.count))) } : { resource: null, count: 0 };
  for (const k of ['completed', 'imports', 'goldEarned', 'goldSpent']) out[k] = Math.max(0, Math.floor(num(data[k])));
  for (const k of ['exported', 'imported']) {
    for (const [r, v] of Object.entries(data[k] ?? {})) if (RESOURCES[r] && num(v) > 0) out[k][r] = Math.floor(num(v));
  }
  out.lastSold = Array.isArray(data.lastSold) ? data.lastSold.filter((r) => CONTRACTS[r]) : [];
  out.log = Array.isArray(data.log) ? data.log.filter((e) => e && typeof e.text === 'string').slice(-8) : [];
  const s = data.ship;
  if (s && Number.isFinite(s.arrivedAt) && Number.isFinite(s.leavesAt) && Array.isArray(s.contracts)) {
    out.ship = {
      arrivedAt: s.arrivedAt,
      leavesAt: s.leavesAt,
      mode: s.mode === 'caravan' ? 'caravan' : 'ship',
      contracts: s.contracts.filter((c) => c && CONTRACTS[c.resource]).map((c) => ({ resource: c.resource, qty: Math.max(1, Math.floor(num(c.qty, CONTRACTS[c.resource].qty))), gold: Math.max(1, Math.floor(num(c.gold, CONTRACTS[c.resource].gold))), done: Boolean(c.done), ...(c.done && num(c.paid) > 0 ? { paid: Math.floor(num(c.paid)) } : {}) })),
      stock: Object.fromEntries(Object.keys(IMPORTS).map((k) => [k, Math.max(0, Math.min(IMPORTS[k].stock, Math.floor(num(s.stock?.[k], IMPORTS[k].stock))))])),
      sold: Array.isArray(s.sold) ? s.sold.filter((r) => CONTRACTS[r]) : [],
    };
  }
  return out;
}

/** total dakikasından en az `days` gün sonraki, VISIT.arrivalHour'daki varış (oyun dakikası). */
export function nextArrival(total, days) {
  const target = total + days * 1440;
  const day = Math.floor(target / 1440);
  const at = day * 1440 + VISIT.arrivalHour * 60;
  return at >= target ? at : at + 1440;
}

/** Ziyaret aralığı (gün): sırayla 3, 4, 3, 4... */
export function intervalFor(visit) {
  const list = VISIT.intervalDays;
  return list[visit % list.length];
}

/** (35.1) Kasabanın en az bir kez ürettiği yöresel mallar (CONTRACTS sırasıyla). */
export function regionalKeys(state) {
  const goods = state?.stats?.goods ?? {};
  return Object.keys(CONTRACTS).filter((k) => CONTRACTS[k].regional && (goods[k] ?? 0) > 0);
}

/** Ziyaretin talepleri: Kumaş, Fıçı Şerbeti ve sırayla Ekmek / Erzak / Yün; (35.1) varsa sırayla bir Yöresel Talep. */
export function contractsFor(visit, state = null) {
  const kinds = [...FIXED_CONTRACTS, ROTATING_CONTRACTS[visit % ROTATING_CONTRACTS.length]];
  const regional = state ? regionalKeys(state) : [];
  for (let i = 0; i < Math.min(REGIONAL_CONTRACT.slots, regional.length); i++) kinds.push(regional[(visit + i) % regional.length]);
  return kinds.map((resource) => ({ resource, qty: CONTRACTS[resource].qty, gold: CONTRACTS[resource].gold, done: false }));
}

export function priceMultiplier(state, resource) {
  return state.tradePost?.market?.[resource] ?? 1;
}

/** (44) Bir malın partisi: o kadar birim satılınca fiyat MARKET.drop / MARKET.streak düşer. */
export function marketLot(resource) {
  return MARKET.lot?.[resource] ?? CONTRACTS[resource]?.qty ?? MARKET.defaultLot;
}

/**
 * (44) Liman satışı: `units` birim `resource` şimdi satılsa ortalama pazar çarpanı ve satıştan sonraki çarpan.
 * Fiyat birim birim doğrusal düşer (parti başına drop / streak), en çok MARKET.floor'a kadar; ortalama yükün tamamı için hesaplanır.
 * Böylece sandığın ya da Büyük Seferin tek seferde büyük yük satması fiyatı kendi içinde de düşürür (uç değerler yumuşar).
 */
export function portSale(state, resource, units) {
  const m0 = Math.max(MARKET.floor, Math.min(1, priceMultiplier(state, resource)));
  const n = Math.max(0, num(units));
  if (n <= 0) return { average: m0, after: m0 };
  const step = MARKET.drop / MARKET.streak / marketLot(resource); // birim başına düşüş
  const reach = (m0 - MARKET.floor) / step; // tabana inene dek kaç birim
  if (n <= reach) return { average: m0 - (step * n) / 2, after: m0 - step * n };
  return { average: (((m0 + MARKET.floor) / 2) * reach + (n - reach) * MARKET.floor) / n, after: MARKET.floor };
}

/** (44) Fiyatı düşmüş (MARKET.noteBelow altı) mallar, en düşükten: [{ resource, multiplier }]. */
export function saturatedGoods(state) {
  return Object.entries(state.tradePost?.market ?? {})
    .filter(([r, m]) => RESOURCES[r] && m <= MARKET.noteBelow)
    .map(([resource, multiplier]) => ({ resource, multiplier }))
    .sort((a, b) => a.multiplier - b.multiplier);
}

/**
 * (44) Piyasa satırı: Yıllık Piyasa (cycleSummary) + varsa en doygun malın tek cümlesi. Liman paneli, İskele paneli ve Mallar
 * penceresi aynı satırı gösterir; ipucunda bütün doygun mallar sıralanır.
 */
export function marketSummary(state) {
  const base = cycleSummary(state);
  const sat = saturatedGoods(state);
  if (!sat.length) return base;
  const name = (r) => RESOURCES[r.resource].name;
  const pct = (r) => Math.round(r.multiplier * 100);
  return {
    ...base,
    active: true,
    line: `${base.line} · ${MARKET_TEXT.saturated(name(sat[0]), pct(sat[0]))}`,
    tip: [base.tip, '', MARKET_TEXT.tipHead, ...sat.map((r) => MARKET_TEXT.tipRow(name(r), pct(r)))].join('\n'),
    saturated: sat,
  };
}

export function contractPrice(state, contract) {
  return Math.max(1, Math.round(contract.gold * priceMultiplier(state, contract.resource) * cycleMultiplier(state, contract.resource) * doctrineContractMultiplier(state) * traceContractMultiplier(state))); // (28.4, 40.2, 40.5)
}

/** (40.2) İthalat paketinin yıllık piyasa çarpanlı altın fiyatı (yukarı yuvarlanır, en az 1). */
export function importPrice(state, kind) {
  const def = IMPORTS[kind];
  if (!def) return 0;
  return Math.max(1, Math.ceil(def.give.gold * cycleMultiplier(state, kind)));
}

export function shipDocked(state) {
  const ship = state.tradePost?.ship;
  return Boolean(ship && state.totalMinutes < ship.leavesAt);
}

/** İskele / konak işliyor mu (tamamlanmış, hasarsız, yanmıyor). */
export function tradePostReady(state) {
  return state.buildings.some((b) => b.type === 'tradingPost' && b.functional && !b.damaged && !b.isBurning);
}

export function contractStatus(state, index) {
  const ship = state.tradePost?.ship;
  const c = ship?.contracts?.[index];
  if (!c) return { ok: false, reason: 'Böyle bir talep yok', gold: 0 };
  const gold = contractPrice(state, c);
  if (c.done) return { ok: false, reason: 'Bu sözleşme tamamlandı', gold };
  if (!shipDocked(state)) return { ok: false, reason: 'Gemi / kervan kasabada değil', gold };
  if (!tradePostReady(state)) return { ok: false, reason: 'Ticaret İskelesi çalışmıyor', gold };
  const have = state.resources[c.resource] ?? 0;
  if (have < c.qty) return { ok: false, reason: `Yetersiz ${RESOURCES[c.resource].name.toLocaleLowerCase('tr')} (${have}/${c.qty})`, gold };
  return { ok: true, reason: null, gold };
}

export function importStatus(state, kind) {
  const def = IMPORTS[kind];
  if (!def) return { ok: false, reason: 'Böyle bir paket yok', gold: 0 };
  const gold = importPrice(state, kind);
  if (!shipDocked(state)) return { ok: false, reason: 'Tüccar kasabada değil', gold };
  if (!tradePostReady(state)) return { ok: false, reason: 'Ticaret İskelesi çalışmıyor', gold };
  if ((state.tradePost.ship.stock?.[kind] ?? 0) <= 0) return { ok: false, reason: 'Bu ziyarette tüccarın stoğu bitti', gold };
  if ((state.resources.gold ?? 0) < gold) return { ok: false, reason: `Yetersiz altın (${state.resources.gold ?? 0}/${gold})`, gold };
  for (const [r, v] of Object.entries(def.get)) {
    if ((state.resources[r] ?? 0) + v > storageLimit(state, r)) return { ok: false, reason: `${RESOURCES[r].name} deposunda yer yok`, gold };
  }
  return { ok: true, reason: null, gold };
}
