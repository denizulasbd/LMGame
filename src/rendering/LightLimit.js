// (54.1) Üst üste binen gece ışıklarının tavanı. Fener, meşale, ateş ve sahne ışığı aynı yere düşünce toplamları yüzleri ve süsleri beyaza
// boğuyordu (kışın kar zaten beyaz olduğu için daha çok). Her ışığın ORTASINDAKİ toplam hesaplanır; tavanı aşıyorsa o ışık o oranda kısılır.
// Tek başına duran ışık değişmez. Yalnızca çizim: ışık nesnesine etkin gücünü (hole, shine) yazar; ekrana düşen ışıklar verilir.
//   hole  : karanlıkta açılan delik (DayNightOverlay) · shine: eklenen sıcak parıltı · sum: gerçek ışık haritasındaki toplam (WebGL)
const CAPS = {
  any: { hole: 0.9, shine: 0.46, sum: 1.15 },
  snow: { hole: 0.74, shine: 0.25, sum: 0.72 }, // yerde kar varken
};
const toWeight = (p) => -Math.log(1 - Math.min(0.97, p));

/** @param {object[]} lights ekrandaki ışıklar { x, y, radius, intensity, glow } (dünya pikseli)  @param {boolean} snow yerde kar var */
export function limitLights(lights, snow = false) {
  const cap = snow ? CAPS.snow : CAPS.any;
  const holeCap = toWeight(cap.hole);
  const n = lights.length;
  for (let i = 0; i < n; i++) lights[i].w = toWeight(lights[i].intensity);
  for (let i = 0; i < n; i++) {
    const a = lights[i];
    let hole = 0;
    let shine = 0;
    let sum = 0;
    for (let j = 0; j < n; j++) {
      const b = lights[j];
      const dx = a.x - b.x;
      const dy = a.y - b.y;
      const d2 = dx * dx + dy * dy;
      if (d2 >= b.radius * b.radius) continue;
      const f = 1 - Math.sqrt(d2) / b.radius;
      hole += b.w * f;
      shine += b.glow * f;
      sum += b.intensity * f;
    }
    a.hole = hole > holeCap ? 1 - Math.exp((-a.w * holeCap) / hole) : a.intensity;
    a.shine = shine > cap.shine ? (a.glow * cap.shine) / shine : a.glow;
    a.beam = sum > cap.sum ? (a.intensity * cap.sum) / sum : a.intensity;
  }
}
