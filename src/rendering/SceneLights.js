// (54.0) Akşam şenlik sahnesinin ışığı: sahnedekilerin (halka, dizi, çiftler, sofra) bulunduğu yere birkaç sıcak ışık düşer; kaynağı sahnenin
// kenarına dikilen fener direkleridir. Elde fener taşınan perdelerde (fener anı, alay) taşıyanlardan birkaçı da ışık verir.
// Yalnızca çizim: oyun durumuna yazmaz (direklerin karosunu sahnenin kendi defterinde tutar). Işıklar var olan listeye eklenir
// (DayNightOverlay ve GraphicsPipeline aynı listeyi okur); gece hissi kalsın diye güçleri tam değildir.
import { SCENE_RULES } from '../data/festivalScenes.js';

const R = SCENE_RULES.lights;
const T = 16;
const ASIDE = new Set(['edge', 'grumpy', 'bench', 'sad', 'tired', 'still', 'table', 'kids']);
const HAND = new Set(['lantern', 'lampwalk']);

export class SceneLights {
  constructor() {
    this.key = null;
    this.lamps = []; // { x, y, tx, ty }: ışığın yeri ve yöneldiği yer
    this.posts = [];
    this.nextAt = 0;
    this.pool = [];
    this.mid = { x: 0, y: 0, n: 0 };
  }

  /** Sahnedekilerin yerleri. */
  points(sys, stage) {
    const out = [];
    for (const [id, p] of sys.parts) {
      if (ASIDE.has(p.role) || !p.on) continue;
      const c = sys.world.getCharacter(id);
      if (c?.visible) out.push(p.spot && !p.fixed ? { x: p.spot.x * T + 8, y: p.spot.y * T + 8 } : { x: c.x, y: c.y });
    }
    return out;
  }

  update(sys, stage, tick) {
    if (this.key !== stage.key) {
      this.key = stage.key;
      this.nextAt = 0;
      this.posts = [];
    }
    const now = sys.state.totalMinutes;
    if (now >= this.nextAt || now < this.nextAt - R.everyMinutes * 4) {
      this.nextAt = now + R.everyMinutes;
      this.arrange(this.points(sys, stage));
      if (!this.posts.length && stage.info.t > 0.12 && !stage.line) this.plant(stage);
    }
    const k = Math.min(1, tick.dtSeconds * 1.5);
    for (const l of this.lamps) {
      l.x += (l.tx - l.x) * k;
      l.y += (l.ty - l.y) * k;
    }
  }

  /** Işıkları kalabalığın öbeklerine yöneltir: en uzak kişiden başlayan birkaç odak, sonra her odak kendi öbeğinin ortası. */
  arrange(points) {
    if (!points.length) {
      this.lamps = [];
      return;
    }
    const mean = { x: 0, y: 0 };
    for (const p of points) { mean.x += p.x / points.length; mean.y += p.y / points.length; }
    Object.assign(this.mid, mean, { n: points.length });
    const seeds = [mean];
    while (seeds.length < R.max) {
      let far = null;
      for (const p of points) {
        const d = Math.min(...seeds.map((s) => Math.hypot(s.x - p.x, s.y - p.y)));
        if (!far || d > far.d) far = { p, d };
      }
      if (far.d < R.spread) break;
      seeds.push(far.p);
    }
    const sums = seeds.map(() => ({ x: 0, y: 0, n: 0 }));
    for (const p of points) {
      let i = 0;
      seeds.forEach((s, j) => { if (Math.hypot(s.x - p.x, s.y - p.y) < Math.hypot(seeds[i].x - p.x, seeds[i].y - p.y)) i = j; });
      sums[i].x += p.x;
      sums[i].y += p.y;
      sums[i].n++;
    }
    const goals = sums.filter((s) => s.n).map((s) => ({ x: s.x / s.n, y: s.y / s.n - 6 }));
    // Yanan ışık en yakın yeni odağa kayar (birden sönüp yanmasın)
    const old = [...this.lamps];
    this.lamps = goals.map((g) => {
      let best = -1;
      old.forEach((l, i) => { if (l && (best < 0 || Math.hypot(l.x - g.x, l.y - g.y) < Math.hypot(old[best].x - g.x, old[best].y - g.y))) best = i; });
      const l = best >= 0 ? old[best] : { x: g.x, y: g.y };
      if (best >= 0) old[best] = null;
      l.tx = g.x;
      l.ty = g.y;
      return l;
    });
  }

  /** Fener direkleri: her ışığın yakınında, sahnenin çekirdeğinin dışında boş bir karo. */
  plant(stage) {
    for (const l of this.lamps.slice(0, R.posts)) {
      const post = stage.book.pick(stage.zone, (t) => {
        const d = Math.hypot(t.x * T + 8 - l.tx, t.y * T + 8 - l.ty);
        return d >= 24 && d <= 72 && !stage.core.has(`${t.x},${t.y}`) && !this.posts.some((p) => Math.hypot(p.x - t.x, p.y - t.y) < 4);
      }, (t) => Math.abs(Math.hypot(t.x * T + 8 - l.tx, t.y * T + 8 - l.ty) - 40) + (t.y * T > l.ty ? 14 : 0));
      if (post) this.posts.push({ x: post.x, y: post.y });
    }
  }

  queueDraw(stage, queue, sprites) {
    if (!this.posts.length || this.key !== stage.key) return;
    const { sprite } = sprites.prop('lampPost');
    for (const p of this.posts) queue.addImage(p.y * T + 13, sprite, p.x * T + 8 - (sprite.width >> 1), p.y * T + 14 - sprite.height);
  }

  /** Işık nesneleri yeniden kullanılır (her karede yeni nesne üretilmez). */
  add(out, i, x, y, radius, color, intensity, glow) {
    const l = (this.pool[i] ??= {});
    l.x = x; l.y = y; l.radius = radius; l.color = color; l.intensity = intensity; l.glow = glow;
    out.push(l);
  }

  collect(sys, stage, out) {
    const dim = (stage.handLights ? 0.45 : 1) * (stage.fire ? R.fire : 1);
    let i = 0;
    for (const l of this.lamps) this.add(out, i++, l.x, l.y, R.radius, R.color, R.intensity * dim, R.glow * dim);
    for (const p of this.posts) this.add(out, i++, p.x * T + 8, p.y * T - 4, 24, R.color, 0.45, 0.2);
    if (!stage.handLights) return;
    const step = Math.max(1, Math.ceil(sys.parts.size / R.hand.max));
    let n = 0;
    for (const id of sys.parts.keys()) {
      if (n++ % step) continue;
      const c = sys.world.getCharacter(id);
      if (c?.visible && HAND.has(c.gesture)) this.add(out, i++, c.x + 5, c.y - 5, R.hand.radius, R.hand.color, R.hand.intensity, R.hand.glow);
    }
  }

  /** Kameranın bakacağı orta nokta: yarışmada, alayda sahnenin odağı; ötekilerde kalabalığın ortası. */
  middle(sys, stage) {
    if (stage.line && stage.focus) return stage.focus;
    if (this.key !== stage.key || !this.mid.n) return stage.focus ?? null;
    return stage.focus ? { x: (this.mid.x + stage.focus.x) / 2, y: (this.mid.y + stage.focus.y) / 2 } : this.mid;
  }
}
