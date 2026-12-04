// (G) Güneş gölgeleri: derinlik kuyruğundaki her görselin silüeti güneşin saatine göre yere yatırılır.
// Sabah gölgeler uzun ve batıya, öğlen kısa ve kuzeye, akşam uzun ve doğuya düşer. Bütün silüetler ayrı bir tuvalde
// tam opak toplanır (üst üste binen gölgeler koyulaşmaz), sonra tek seferde yarı saydam olarak zemine basılır.
// Zemin ile nesneler arasında çizilir: gölge yere düşer, nesnelerin üstüne binmez.
import { SHADOWS } from '../data/graphics.js';
import { clamp, lerp } from '../utils/math.js';

/**
 * Saate göre gölge geometrisi. Dönüş null (güneş batık) ya da { dx, up, alpha }:
 * dx yükseklik başına yatay kayma (eksi = batı), up yükseklik başına kuzeye (ekranda yukarı) uzama, alpha 0-1.
 */
export function sunShadow(hour, cloud = 0) {
  const { sunrise, sunset } = SHADOWS;
  const h = ((hour % 24) + 24) % 24;
  if (h <= sunrise || h >= sunset) return null;
  const t = (h - sunrise) / (sunset - sunrise);
  const elevation = Math.sin(Math.PI * t);
  const length = lerp(SHADOWS.maxLength, SHADOWS.minLength, elevation);
  const edge = Math.min(t, 1 - t) / SHADOWS.fadeIn;
  const fade = clamp(edge, 0, 1);
  const alpha = SHADOWS.alpha * fade * fade * (3 - 2 * fade) * (1 - clamp(cloud, 0, 1) * SHADOWS.cloudFade);
  return { dx: -Math.cos(Math.PI * t) * length, up: SHADOWS.north * length, alpha };
}

export class SunShadows {
  constructor() {
    this.canvas = document.createElement('canvas');
    this.ctx = this.canvas.getContext('2d');
  }

  /**
   * @param {import('./Renderer.js').Renderer} renderer
   * @param {import('./Camera.js').Camera} camera
   * @param {import('./RenderQueue.js').RenderQueue} queue boşaltılmadan önce
   * @param {{dx:number, up:number, alpha:number}} sun sunShadow() sonucu
   * @param {number} amount 0-1 (ayardaki güç)
   */
  draw(renderer, camera, queue, sun, amount) {
    const alpha = sun.alpha * amount;
    if (alpha <= 0.005) return;
    const { width, height } = renderer;
    const ctx = this.ctx;
    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width;
      this.canvas.height = height;
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, width, height);

    const z = camera.zoom;
    const ox = -Math.round(camera.x * z);
    const oy = -Math.round(camera.y * z);
    const { dx, up } = sun;
    const inset = SHADOWS.baseInset;
    queue.forEachImage((image, x, y, flat) => {
      if (flat) return;
      // Taban çizgisi sabit kalır; tabandan h yukarıdaki piksel (dx*h, -up*h) kayar
      const base = y + image.height - inset;
      ctx.setTransform(z, 0, -dx * z, up * z, z * dx * base + ox, z * base * (1 - up) + oy);
      ctx.drawImage(image, x, y);
    });

    // Silüetleri tek renge boya
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'source-in';
    ctx.fillStyle = SHADOWS.color;
    ctx.fillRect(0, 0, width, height);
    ctx.globalCompositeOperation = 'source-over';

    const target = renderer.ctx;
    target.save();
    target.setTransform(1, 0, 0, 1, 0, 0);
    target.globalAlpha = alpha;
    target.drawImage(this.canvas, 0, 0);
    target.restore();
  }
}
