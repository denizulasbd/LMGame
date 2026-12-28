// (53) Örtülme haritası: bir karoda duran sakinin gövdesinin ne kadarı bina, ağaç ya da şenlik süsünün arkasında kalır (0..1)? Oyunun
// gerçek görsellerinin dolu pikselleri ve çizim sırasıyla hesaplanır. Yalnızca okur; şenlik sahnesi perde başında bir kez sorar.
import { getObjectSprite } from '../art/tiles/index.js';
import { getFestivalDecorSprite } from '../art/sprites/index.js';

const T = 16;
const BODY = { left: -5, top: -16, w: 10, h: 16 }; // ayak noktasına göre gövde
const masks = new WeakMap();
let pen = null; // görseller kendi tuvalinden değil, okumaya ayrılmış bu tuvalden okunur (oyunun görselleri hızlı çizilmeye devam etsin)

/** Görselin dolu pikselleri (bir kez okunur). */
function maskOf(image) {
  let m = masks.get(image);
  if (!m) {
    const { width: w, height: h } = image;
    pen ??= document.createElement('canvas').getContext('2d', { willReadFrequently: true });
    if (pen.canvas.width < w || pen.canvas.height < h) Object.assign(pen.canvas, { width: Math.max(w, pen.canvas.width), height: Math.max(h, pen.canvas.height) });
    pen.clearRect(0, 0, w, h);
    pen.drawImage(image, 0, 0);
    const { data } = pen.getImageData(0, 0, w, h);
    m = new Uint8Array(w * h);
    for (let i = 0; i < m.length; i++) m[i] = data[i * 4 + 3] > 100 ? 1 : 0;
    masks.set(image, m);
  }
  return m;
}

/** Verilen karoların ([{ x, y }]) örtülme oranı: Map "x,y" -> 0..1 (0 olanlar yazılmaz). */
export function coverMap(world, tiles, season, decor = []) {
  const rect = tiles.reduce((r, t) => ({ x0: Math.min(r.x0, t.x), y0: Math.min(r.y0, t.y), x1: Math.max(r.x1, t.x), y1: Math.max(r.y1, t.y) }), { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity });
  const items = [];
  const queue = { addImage: (s, image, x, y, flat) => { if (!flat) items.push({ s, image, x, y }); }, addCall() {}, addCustom() {} };
  const env = { time: 0, season, windowsLit: false, relics: 0, sleepingHomes: new Set(), smokingHomes: new Set() };
  const px = { left: rect.x0 * T - 8, right: (rect.x1 + 1) * T + 8, top: rect.y0 * T - 8, bottom: (rect.y1 + 1) * T + 96 };
  for (const b of world.buildings) if (b.x < px.right && b.x + b.width > px.left && b.y < px.bottom && b.y + b.height > px.top) b.queueDraw(queue, env);
  for (let y = rect.y0; y <= rect.y1 + 4; y++) for (let x = rect.x0 - 1; x <= rect.x1 + 1; x++) {
    const name = world.map.inBounds(x, y) ? world.map.getObject(x, y) : null;
    if (!name) continue;
    const image = getObjectSprite(name, season, 0);
    items.push({ s: (y + 1) * T - 3, image, x: x * T + Math.floor((T - image.width) / 2), y: (y + 1) * T - image.height });
  }
  for (const d of decor) {
    const image = getFestivalDecorSprite(d.kind, {});
    if (image) items.push({ s: d.y, image, x: Math.round(d.x - image.width / 2), y: Math.round(d.y - image.height + 2) });
  }
  const out = new Map();
  const hit = new Uint8Array(BODY.w * BODY.h);
  for (const { x: tx, y: ty } of tiles) {
    const fx = tx * T + 8;
    const fy = ty * T + 12;
    const left = fx + BODY.left;
    const top = fy + BODY.top;
    let n = 0;
    hit.fill(0);
    for (const it of items) {
      if (it.s <= fy || it.x >= left + BODY.w || it.x + it.image.width <= left || it.y >= top + BODY.h || it.y + it.image.height <= top) continue;
      const mask = maskOf(it.image);
      for (let y = Math.max(0, it.y - top); y < Math.min(BODY.h, it.y + it.image.height - top); y++) for (let x = Math.max(0, it.x - left); x < Math.min(BODY.w, it.x + it.image.width - left); x++) {
        const i = y * BODY.w + x;
        if (!hit[i] && mask[(top + y - it.y) * it.image.width + left + x - it.x]) {
          hit[i] = 1;
          n++;
        }
      }
    }
    if (n) out.set(`${tx},${ty}`, n / hit.length);
  }
  return out;
}
