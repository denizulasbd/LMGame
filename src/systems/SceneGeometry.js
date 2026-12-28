// (54) Yaz, güz ve kış perdelerinin yerleri: SAF geometri (durum değiştirmez, zar yok). Girdiler sahnenin görünür boş karolarıdır
// (StageLayout.pickWindow'un penceresi). Halka, dizi ve çift yerleri StageLayout.js'tedir.
import { SCENE_RULES as R } from '../data/festivalScenes.js';
import { isOpen } from './StageLayout.js';

const T = 16;
const keyOf = (x, y) => `${x},${y}`;

/** Yan yana kesintisiz boş karolar: her satırdaki bütün parçalar [{ x, y, n }]. free(x, y): kullanılabilir karo. */
export function runsOf(free, win) {
  const out = [];
  for (let y = win.y0; y <= win.y1; y++) {
    for (let x = win.x0; x <= win.x1; x++) {
      if (!free(x, y) || (x > win.x0 && free(x - 1, y))) continue;
      let end = x;
      while (end < win.x1 && free(end + 1, y)) end++;
      out.push({ x, y, n: end - x + 1 });
    }
  }
  return out;
}

/** İpin yeri: want karoya kadar en uzun, şenlik yerine yakın ve önünde duranı gizlemeyen satır. Dönüş { x, y, n } ya da null. */
export function ropeRow(free, win, box, want) {
  const ax = box.x + box.w / 2;
  let best = null;
  for (const r of runsOf(free, win)) {
    const n = Math.min(r.n, want);
    if (n < 3) continue;
    const x = Math.round(Math.max(r.x, Math.min(r.x + r.n - n, ax - n / 2)));
    let open = 0; // arkası ve önü boşsa seyirci sığar
    for (let i = 0; i < n; i++) for (const dy of [-2, -1, 1, 2]) if (free(x + i, r.y + dy)) open++;
    const v = n * 2 + (open / n) * 1.5 - Math.hypot((x + n / 2 - ax) * 0.4, r.y - box.y - box.h - 1) * 0.35;
    if (!best || v > best.v) best = { v, x, y: r.y, n };
  }
  return best;
}

/**
 * Uzun masalar: ortası masa, üstü ve altı oturanlar için boş olan üç satırlık şeritler; people kişi yetene dek. need: iki yanı da boş olsun mu.
 * Dönüş [{ x, y, n }] (masanın karoları).
 */
export function tableStrips(free, win, box, people, [min, max] = R.feast.strip) {
  const used = new Set();
  const open = (x, y) => free(x, y) && !used.has(keyOf(x, y));
  const good = (x, y) => open(x, y) && open(x, y - 1) && open(x, y + 1);
  const ax = box.x + box.w / 2;
  const ay = box.y + box.h + 1;
  const out = [];
  let left = people;
  while (left > 0 && out.length < 6) {
    let best = null;
    for (const r of runsOf(good, win)) {
      const n = Math.min(r.n, max, Math.max(min, Math.ceil(left / 2)));
      if (n < min) continue;
      const x = Math.round(Math.max(r.x, Math.min(r.x + r.n - n, ax - n / 2)));
      const v = n * 2 - Math.hypot((x + n / 2 - ax) * 0.5, r.y - ay) * 0.7;
      if (!best || v > best.v) best = { v, x, y: r.y, n };
    }
    if (!best) break;
    out.push(best);
    left -= best.n * 2;
    for (let x = best.x; x < best.x + best.n; x++) for (let dy = -1; dy <= 1; dy++) used.add(keyOf(x, best.y + dy));
  }
  return out;
}

/** Ortası boş kalan yuvarlak alan: (2 * core + 1) karoluk boş ortanın çevresinde people kişiye en yakın yerler nerede? { x, y } (karo) ya da null. */
export function arenaSpot(zone, free, box, people, core = 1) {
  let best = null;
  for (const t of zone) {
    let ok = true;
    for (let y = -core; ok && y <= core; y++) for (let x = -core; ok && x <= core; x++) ok = free(t.x + x, t.y + y);
    if (!ok) continue;
    const near = zone.map((s) => ringGap(t, s, core)).filter((d) => d >= 0).sort((a, b) => a - b).slice(0, people);
    if (!near.length) continue;
    const mean = near.reduce((n, d) => n + d, 0) / near.length + (people - near.length) * 2;
    const v = -mean - t.gap * 0.12 - Math.max(0, box.y - t.y) * 0.15;
    if (!best || v > best.v) best = { v, x: t.x, y: t.y };
  }
  return best;
}

/** Karonun, ortası (2 * core + 1) karo boş kalan halkaya uzaklığı (karo; basık: önde ve arkada halka daha yakın). İçeride eksi. */
export function ringGap(center, t, core = 1) {
  const dx = Math.abs(t.x - center.x);
  const dy = Math.abs(t.y - center.y);
  if (dx <= core && dy <= core) return -1;
  return Math.max(0, Math.hypot(dx * 0.85, dy * 1.1) - core - 0.6);
}

/** Su kenarındaki yerler: [{ x, y, face, water: { x, y } }]; önce yana bakan (olta yatay atılır), şenlik yerine yakın olanlar. */
export function shoreSpots(world, tiles) {
  const out = [];
  const wet = (x, y) => world.map.inBounds(x, y) && world.map.get(x, y) === 'water';
  for (const t of tiles) {
    for (const [dx, face] of [[1, 'right'], [-1, 'left']]) if (wet(t.x + dx, t.y) || (isOpen(world, t.x + dx, t.y) && wet(t.x + dx * 2, t.y))) {
      const d = wet(t.x + dx, t.y) ? 1 : 2;
      out.push({ x: t.x, y: t.y, gap: t.gap, walk: t.walk, face, near: d, water: { x: t.x + dx * d, y: t.y } });
      break;
    }
  }
  return out.sort((a, b) => a.near - b.near || a.gap - b.gap);
}

/** Her karo için en yakın su karosu (verilen su karoları arasından): { x, y, d } ya da null. */
export function nearestOf(list, x, y) {
  let best = null;
  for (const w of list) {
    const d = Math.hypot(w.x - x, w.y - y);
    if (!best || d < best.d) best = { x: w.x, y: w.y, d };
  }
  return best;
}

/**
 * Fener alayının yolu: şenlik yerinden çıkıp sokaklardan dolanan kapalı tur. want: istenen uzunluk (karo). Dört yöndeki ara duraklar
 * arasındaki en ucuz yollar (yol karoları ucuzdur) denenir; istenen uzunluğa en yakın ve kendini en az tekrar eden seçilir.
 * Dönüş: { points: [{ x, y }] (piksel, kapalı), length (piksel), tiles } ya da null.
 */
export function paradeLoop(world, start, want, box = null) {
  const near = (x, y) => {
    for (let r = 0; r <= 4; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (Math.max(Math.abs(dx), Math.abs(dy)) === r && isOpen(world, x + dx, y + dy)) return { x: x + dx, y: y + dy };
    return null;
  };
  let best = null;
  for (const scale of [0.09, 0.13, 0.18, 0.24]) for (let turn = 0; turn < 8; turn++) {
    const d = want * scale;
    const a = (turn / 8) * Math.PI * 2;
    // Üçgen tur: çıkış, sağ uç, sol uç, dönüş
    const stops = [start, near(Math.round(start.x + Math.cos(a) * d * 2), Math.round(start.y + Math.sin(a) * d * 1.6)), near(Math.round(start.x + Math.cos(a + 1.2) * d * 2), Math.round(start.y + Math.sin(a + 1.2) * d * 1.6)), start];
    if (stops.some((s) => !s)) continue;
    const tiles = [];
    let ok = true;
    for (let i = 0; ok && i < 3; i++) {
      const path = world.findPath(stops[i], stops[i + 1]);
      if (!path) ok = false;
      else tiles.push(...(i ? path.slice(1) : path));
    }
    if (!ok || tiles.length < 8) continue;
    tiles.pop(); // başlangıç karosu iki kez yazılmasın
    const seen = new Set(tiles.map((t) => keyOf(t.x, t.y)));
    const roads = tiles.filter((t) => ['path', 'plaza', 'cobble', 'bridge'].includes(world.map.get(t.x, t.y))).length;
    // Meydanda dönüp durmasın, sokaklara çıksın
    const close = box ? tiles.filter((t) => t.x >= box.x - 3 && t.x < box.x + box.w + 3 && t.y >= box.y - 3 && t.y < box.y + box.h + 3).length : 0;
    const v = -Math.abs(tiles.length - want) - (close / tiles.length) * want * 0.5 - (tiles.length - seen.size) * 1.5 + (roads / tiles.length) * 6 - tiles.filter((t) => world.stall?.covers(t.x, t.y)).length * 10; // (54.1) alay tezgâhın içinden geçmesin
    if (!best || v > best.v) best = { v, tiles };
  }
  if (!best) return null;
  const points = best.tiles.map((t) => ({ x: t.x * T + T / 2, y: t.y * T + 10 }));
  let length = 0;
  points.forEach((p, i) => { p.at = length; const q = points[(i + 1) % points.length]; length += Math.hypot(q.x - p.x, q.y - p.y); });
  return { points, length, tiles: best.tiles };
}

/** Kapalı turda s pikseldeki nokta: { x, y, dx, dy } (yürüyüş yönüyle). */
export function alongLoop(loop, s) {
  const at = ((s % loop.length) + loop.length) % loop.length;
  const { points } = loop;
  let lo = 0, hi = points.length - 1;
  while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (points[mid].at <= at) lo = mid; else hi = mid - 1; }
  const p = points[lo];
  const q = points[(lo + 1) % points.length];
  const len = Math.hypot(q.x - p.x, q.y - p.y) || 1;
  let f = (at - p.at) / len;
  if (Math.abs(f - 0.5) < 0.02) f = 0.48;
  return { x: p.x + (q.x - p.x) * f, y: p.y + (q.y - p.y) * f, dx: q.x - p.x, dy: q.y - p.y };
}
