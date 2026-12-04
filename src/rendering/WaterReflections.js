// (G) Su yansımaları için nesne aynası: derinlik kuyruğundaki her görsel kendi taban çizgisine göre baş aşağı çevrilir
// ve ayrı bir tuvale çizilir. Zemin yansımaz; yalnızca ağaç, yapı, sakin, kayık gibi dikey şeyler. Tuval shader'a doku
// olarak verilir; shader onu yalnızca suyun mavi piksellerinde, dalgalandırarak gösterir (kıyıdan uzaktaki nesnenin
// aynası karaya düşer ve görünmez).
import { SHADOWS } from '../data/graphics.js';

export class WaterReflections {
  constructor() {
    this.canvas = document.createElement('canvas');
    this.ctx = this.canvas.getContext('2d');
  }

  /** Kuyruk boşaltılmadan önce çağrılır; tuvali döndürür. */
  build(renderer, camera, queue) {
    const { width, height } = renderer;
    const ctx = this.ctx;
    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width;
      this.canvas.height = height;
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, width, height);
    const z = camera.zoom;
    const ox = -Math.round(camera.x * z);
    const oy = -Math.round(camera.y * z);
    const inset = SHADOWS.baseInset;
    queue.forEachImage((image, x, y, flat) => {
      if (flat) return;
      // y' = 2 * taban - y (taban çizgisine göre ayna)
      const base = y + image.height - inset;
      const top = (2 * base - y) * z + oy;
      if (top - image.height * z > height || top < 0) return;
      ctx.setTransform(z, 0, 0, -z, ox, 2 * base * z + oy);
      ctx.drawImage(image, x, y);
    });
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    return this.canvas;
  }
}
