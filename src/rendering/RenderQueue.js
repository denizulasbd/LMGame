// Derinlik sıralı çizim kuyruğu (Y-sorting). Her öğe bir "taban çizgisi" (sortY) ile
// eklenir; kuyruk boşaltılırken tabanı daha yukarıda olan önce çizilir. Böylece bir
// karakter ağacın ya da evin arkasına geçtiğinde gerçekten arkasında kalır.
const byDepth = (a, b) => a.sortY - b.sortY || a.order - b.order;

export class RenderQueue {
  constructor() {
    this.items = [];
    this.active = []; // boşaltılırken sıralanan öğeler (kareler arasında yeniden kullanılır)
    this.count = 0;
  }

  /** Hazır bir görseli kuyruğa ekler. (G) flat: yere yatık görsel (tarla, döşeme); güneş gölgesi düşürmez. */
  addImage(sortY, image, x, y, flat = false) {
    this.push(sortY, image, x, y, null);
    this.items[this.count - 1].flat = flat;
  }

  /** Özel çizim fonksiyonu ekler: draw(renderer) */
  addCustom(sortY, draw) {
    this.push(sortY, null, 0, 0, draw);
  }

  /**
   * (27.3) Sıfır tahsisatlı özel çizim: sabit (bir kez tanımlanmış) fn(renderer, a, b, c) argümanlarıyla çağrılır. Her karede
   * yeni bir kapanış (closure) üretmeden havuzdaki öğeye yazılır.
   */
  addCall(sortY, fn, a = null, b = null, c = null) {
    this.push(sortY, null, 0, 0, null, fn, a, b, c);
  }

  push(sortY, image, x, y, draw, fn = null, a = null, b = null, c = null) {
    // Öğe nesneleri kareler arasında yeniden kullanılır (çöp üretmemek için)
    let item = this.items[this.count];
    if (!item) {
      item = {};
      this.items.push(item);
    }
    item.sortY = sortY;
    item.order = this.count;
    item.image = image;
    item.x = x;
    item.y = y;
    item.draw = draw;
    item.fn = fn;
    item.a = a;
    item.b = b;
    item.c = c;
    item.flat = false;
    this.count++;
  }

  /** (G) Boşaltmadan önce kuyruktaki görselleri gezer (güneş gölgeleri): fn(image, x, y, flat). Özel çizimler atlanır. */
  forEachImage(fn) {
    for (let i = 0; i < this.count; i++) {
      const item = this.items[i];
      if (item.image) fn(item.image, item.x, item.y, item.flat);
    }
  }

  /** (34.4) Kuyruğu boşaltır (çizim katmanı hata verip flush yarıda kalırsa). */
  clear() {
    for (let i = 0; i < this.count; i++) {
      const item = this.items[i];
      item.image = null;
      item.draw = null;
      item.fn = null;
      item.a = item.b = item.c = null;
    }
    this.active.length = 0;
    this.count = 0;
  }

  flush(renderer) {
    const active = this.active;
    active.length = this.count;
    for (let i = 0; i < this.count; i++) active[i] = this.items[i];
    active.sort(byDepth);
    for (const item of active) {
      if (item.fn) item.fn(renderer, item.a, item.b, item.c);
      else if (item.draw) item.draw(renderer);
      else renderer.drawImage(item.image, item.x, item.y);
      item.image = null;
      item.draw = null;
      item.fn = null;
      item.a = item.b = item.c = null; // kare bitince nesnelere tutunma
    }
    active.length = 0;
    this.count = 0;
  }
}
