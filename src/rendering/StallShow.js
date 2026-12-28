// (54.1) Şenlik tezgâhının akşam sürprizleri (yalnızca çizim; kural yok): gökten çiçek yaprağı, suda dilek fenerleri, dev elma şekeri kazanı,
// gökyüzüne yükselen fenerler. Ne zaman, nerede: StallSystem.show { season, p (0..1), x, y, win, water?, pool?, pot? }. Her tanecik sırasından
// hesaplanır (zar ve kayıt yok): aynı an hep aynı görüntüyü verir.
import { getCauldronSprite, CAULDRON_ART } from '../art/sprites/stall.js';
import { getFestivalProp } from '../art/sprites/festival.js';

const T = 16;
const scatter = (n) => { const v = Math.sin(n * 12.9898) * 43758.5453; return v - Math.floor(v); };
const ease = (a, b, p) => Math.max(0, Math.min(1, (p - a) / (b - a)));
const PETALS = ['#f06b8a', '#ffffff', '#f9b4c6', '#ffd23f', '#f06b8a', '#ffe3ec'];
const COUNT = { petals: 460, sky: 58, river: 30, pool: 9 };
const WARM = [255, 196, 110];
const PINK = [255, 200, 215];

export class StallShow {
  constructor() {
    this.lights = Array.from({ length: 14 }, () => ({}));
  }

  bounds(show) {
    const { win } = show;
    return { x: win.x0 * T - 24, y: win.y0 * T - 30, w: (win.x1 - win.x0 + 1) * T + 48, h: (win.y1 - win.y0 + 1) * T + 54 };
  }

  /** Derinlik sırasına giren parça: kazan. */
  queueDraw(show, queue, time) {
    if (show?.season !== 'autumn') return;
    const { pot, p } = show;
    const drop = Math.round((1 - ease(0, 0.08, p)) * 10);
    const alpha = p > 0.94 ? 0 : 1;
    if (!alpha) return;
    const sprite = getCauldronSprite(Math.floor(time * 5));
    queue.addImage(pot.y - 1, sprite, pot.x - (CAULDRON_ART.width >> 1), pot.y - CAULDRON_ART.height - drop);
  }

  /** Gece örtüsünün üstünde (ışıldasın diye). */
  draw(show, renderer, time) {
    if (!show) return;
    this[show.season](show, renderer, time);
  }

  // --- İlkbahar: esintiyle savrulan yaprak yağmuru; düşenler bir süre yerde kalır
  spring(show, r, time) {
    const b = this.bounds(show);
    const { p } = show;
    for (let i = 0; i < COUNT.petals; i++) {
      const born = scatter(i * 3 + 1) * 0.6;
      const t = (p - born) / 0.3;
      if (t < 0) continue;
      const depth = 0.6 + scatter(i * 5 + 2) * 0.8;
      const x0 = b.x + scatter(i * 7 + 3) * b.w;
      const yEnd = b.y + b.h * (0.12 + scatter(i * 11 + 4) * 0.86);
      const c = PETALS[i % PETALS.length];
      if (t < 1) {
        const sway = Math.sin(time * (1.6 + depth) + i) * 9 * (1 - t * 0.5);
        const x = Math.round(x0 - 34 * (1 - t) + sway);
        const y = Math.round(b.y - 20 + (yEnd - b.y + 20) * t);
        const flat = Math.floor(time * 7 * depth + i) % 3;
        r.fillRect(x, y, flat === 0 ? 3 : 2, flat === 1 ? 3 : 2, c);
        if (depth > 1) r.fillRect(x + 1, y + (flat === 1 ? 3 : 2), 2, 1, PETALS[(i + 2) % PETALS.length]);
      } else if (p < 0.985) r.fillRect(Math.round(x0 + (i % 5) - 2), Math.round(yEnd), i % 3 ? 2 : 3, 1, c);
    }
  }

  // --- Yaz: suya bırakılan, akıntıyla ağır ağır açılan fenerler
  summer(show, r, time) {
    const sprite = getFestivalProp('floatLantern').sprite;
    this.floats(show, time).forEach(({ x, y, a }, i) => {
      if (a <= 0) return;
      const bob = Math.sin(time * 1.7 + i * 1.3) > 0 ? 1 : 0;
      const px = Math.round(x);
      const py = Math.round(y) + bob;
      // Suya vuran ışık
      for (let k = 0; k < 4; k++) if ((k + Math.floor(time * 3 + i)) % 3) r.fillRect(px - 2 + (k % 2), py + 4 + k * 2, 4 - (k >> 1), 1, `rgba(255, 210, 120, ${(0.55 - k * 0.12).toFixed(2)})`);
      r.drawImage(sprite, px - 3, py - 3);
      if (Math.sin(time * 9 + i * 2) > -0.4) r.fillRect(px, py - 1, 1, 1, '#ffffff');
    });
  }

  floats(show, time) {
    const { p } = show;
    const n = show.water ? COUNT.river : COUNT.pool;
    const out = (this.spots ??= []);
    out.length = 0;
    for (let i = 0; i < n; i++) {
      const born = 0.04 + (i / n) * 0.42;
      const t = ease(born, 1, p);
      const a = p < born ? 0 : 1;
      if (show.water) {
        // Kıyıdan uzağa doğru sırayla; her fener kendi suyunda ağır ağır sürüklenir (köprünün, kıyının üstüne çıkmaz)
        const spot = show.water[Math.min(show.water.length - 1, Math.floor((i + scatter(i * 3 + 1)) * Math.min(3.2, show.water.length / n)))];
        out.push({ x: spot.x + (scatter(i) - 0.5) * 8 + Math.sin(time * 0.35 + i) * 3, y: spot.y + (scatter(i * 5) - 0.5) * 6 + t * 3, a });
      } else {
        const ang = (i / n) * Math.PI * 2 + time * 0.25;
        out.push({ x: show.pool.x + Math.cos(ang) * 11, y: show.pool.y + Math.sin(ang) * 5.5, a });
      }
    }
    return out;
  }

  // --- Güz: kazandan kıvılcım, buhar ve herkese uçan elma şekerleri
  autumn(show, r, time) {
    const { pot, p } = show;
    if (p > 0.94) return;
    for (let i = 0; i < 26; i++) {
      const t = (time * 0.55 + i / 26) % 1;
      const x = pot.x + (scatter(i * 3) - 0.5) * 30 + Math.sin(time * 2 + i) * 4 * t;
      const y = pot.y - 26 - t * 34;
      const s = 2 + Math.floor(t * 3);
      if (i % 3) r.fillRect(Math.round(x), Math.round(y), s, s, `rgba(255, 236, 224, ${(0.32 * (1 - t)).toFixed(2)})`);
      else r.fillRect(Math.round(x), Math.round(y - t * 12), 1, 1, i % 2 ? '#ffd23f' : '#ff9a3c');
    }
    const apple = getFestivalProp('apple').sprite;
    for (let i = 0; i < 22; i++) {
      const t = (p - 0.2 - i * 0.018) / 0.16;
      if (t <= 0 || t >= 1) continue;
      const ang = scatter(i * 9 + 1) * Math.PI * 2;
      const far = 40 + scatter(i * 4) * 70;
      r.drawImage(apple, Math.round(pot.x + Math.cos(ang) * far * t) - 2, Math.round(pot.y - 24 + (Math.sin(ang) * far * 0.6 + 12) * t - Math.sin(t * Math.PI) * 38));
    }
  }

  // --- Kış: kalabalığın arasından yükselen, uzaklaştıkça küçülen fenerler
  winter(show, r, time) {
    const big = getFestivalProp('skyLantern').sprite;
    for (const f of this.sky(show, time)) {
      const { x, y, far } = f;
      const px = Math.round(x);
      const py = Math.round(y);
      const glow = f.i % 5 && Math.sin(time * 6 + f.i) > -0.7;
      if (far < 0.5) {
        r.drawImage(big, px - 3, py - 8);
        if (glow) r.fillRect(px - 1, py - 5, 3, 3, '#ffffff');
      } else if (far < 0.75) {
        r.fillRect(px - 1, py - 4, 4, 5, '#ff9a3c');
        r.fillRect(px, py - 3, 2, 3, glow ? '#fff3b0' : '#ffd23f');
      } else {
        r.fillRect(px, py, 2, 2, '#ffb84d');
        if (glow) r.fillRect(px, py, 1, 1, '#fff3b0');
      }
    }
  }

  sky(show, time) {
    const b = this.bounds(show);
    const out = (this.lanterns ??= []);
    out.length = 0;
    for (let i = 0; i < COUNT.sky; i++) {
      const born = scatter(i * 3 + 5) * 0.5;
      const t = (show.p - born) / 0.5;
      if (t <= 0 || t >= 1) continue;
      const x0 = show.x + (scatter(i * 7 + 1) - 0.5) * b.w * 0.8;
      const y0 = show.y + 40 + (scatter(i * 11 + 2) - 0.5) * 90;
      const far = Math.min(1, t * (0.8 + scatter(i) * 0.4));
      out.push({ i, far, x: x0 + (show.x - x0) * t * 0.25 + Math.sin(time * 0.9 + i) * 5 + t * 18, y: y0 - 14 - t * t * 60 - t * 150 });
    }
    return out;
  }

  /** Işıklar: birkaç tanesi (hepsi için ayrı ışık pahalı olur). */
  collectLights(show, out, time) {
    if (!show) return;
    let n = 0;
    const add = (x, y, radius, color, intensity, glow) => { const l = this.lights[n++]; if (l) out.push(Object.assign(l, { x, y, radius, color, intensity, glow })); };
    if (show.season === 'spring') add(show.x, show.y, 130, PINK, 0.5 * Math.sin(Math.min(1, show.p * 4) * Math.PI / 2), 0.05);
    if (show.season === 'autumn' && show.p < 0.94) add(show.pot.x, show.pot.y - 14, 74 + Math.sin(time * 9) * 3, [255, 150, 80], 0.8, 0.2);
    if (show.season === 'summer') this.floats(show, time).forEach((f, i) => { if (f.a && i % (show.water ? 3 : 2) === 0) add(f.x, f.y, 34, WARM, 0.6, 0.16); });
    if (show.season === 'winter') this.sky(show, time).forEach((f, i) => { if (i % 4 === 0 && f.far < 0.8) add(f.x, f.y, 40, WARM, 0.5 * (1 - f.far * 0.5), 0.14); });
  }
}
