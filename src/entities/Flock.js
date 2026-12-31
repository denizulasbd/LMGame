// Ağıldaki sürü (10. aşama koyun; 35.2'den beri türden bağımsız). Yalnızca görseldir: kayda girmez, yükleme sonrası yeniden doğar.
// Hayvanlar oyun zamanıyla (hız düğmesine uyar, duraklatınca durur) ağılın içinde dolaşır:
//   otlama / gagalama (baş eğik) -> kısa bir yürüyüş -> durup etrafa bakma -> yeniden otlama
// Akşam karanlığında (data/herds.js -> HERD_NIGHT) yataklarına yürüyüp yatarlar (roost: 'inside' türler kümese girip
// görünmez olur), sabah kalkarlar. Kışın ve yağmurda barınağa yakın dolaşırlar. Yavru mevsiminde (flock.youngSeasons)
// youngPerFlock yavru annesinin peşinden koşturur. perchChance'li türler (keçi) ara sıra ağılın kayalarına çıkıp durur.
// Tür verisi data/herds.js -> HERD_SPECIES, ağılın ölçüleri art/sprites/structuresHerds.js -> HERD_ART.
// Çizimi Building.queueDraw çağırır (ağılın iki katmanı arasında).
import { BUILDINGS } from '../data/buildings.js';
import { HERD_SPECIES, HERD_NIGHT } from '../data/herds.js';
import { HERD_ART, getHerdAnimalSprite } from '../art/sprites/structuresHerds.js';

export class Flock {
  /** @param {import('./Building.js').Building} building */
  constructor(building) {
    this.building = building;
    this.seed = (building.id * 2654435761) >>> 0 || 1;
    const def = BUILDINGS[building.type].flock;
    this.speciesKey = def.species;
    this.species = HERD_SPECIES[def.species];
    this.art = HERD_ART[building.type];
    this.animals = [];
    for (let i = 0; i < def.count; i++) this.animals.push(this.spawn(false, i));
    this.young = [];
  }

  /** Küçük tohumlu sayı üreteci (her ağıl kendi düzeninde dolaşır). */
  rand() {
    this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0;
    return this.seed / 4294967296;
  }

  spawn(young, index) {
    const { pen } = this.art;
    const point = this.randomPoint(pen);
    return {
      young,
      index,
      x: point.x,
      y: point.y,
      tx: point.x,
      ty: point.y,
      facing: this.rand() < 0.5 ? 'left' : 'right',
      state: 'graze',
      timer: 1 + this.rand() * 6,
      anim: this.rand() * 3,
    };
  }

  randomPoint(area) {
    return { x: area.left + this.rand() * (area.right - area.left), y: area.top + this.rand() * (area.bottom - area.top) };
  }

  /** Gündüz dolaşılacak alan: kışın ve yağmurda barınağa yakın (sol üst yarı). */
  wanderArea(season, raining) {
    const { pen } = this.art;
    if (season === 'winter' || raining) return { left: pen.left, right: pen.left + (pen.right - pen.left) * 0.6, top: pen.top, bottom: pen.top + (pen.bottom - pen.top) * 0.55 };
    return pen;
  }

  /**
   * @param {{ simDt: number, hour: number }} tick
   * @param {string} season mevsim anahtarı
   * @param {boolean} raining
   */
  update(tick, season, raining) {
    const dt = tick.simDt;
    if (dt <= 0) return;
    const def = BUILDINGS[this.building.type].flock;
    const night = tick.hour >= HERD_NIGHT.from || tick.hour < HERD_NIGHT.to;

    // Yavru mevsiminde yavrular annelerinin peşinden gelir; mevsim geçince büyüyüp sürüye karışır
    const youngSeason = (def.youngSeasons ?? []).includes(season);
    if (youngSeason && this.young.length === 0) {
      for (let k = 0; k < this.species.youngPerFlock; k++) this.young.push(this.spawn(true, this.animals.length + k));
    }
    if (!youngSeason) this.young = [];

    const area = this.wanderArea(season, raining);
    for (const s of this.animals) this.step(s, dt, night, area, s.index);
    this.young.forEach((y, k) => this.stepYoung(y, this.animals[k % this.animals.length], dt, night));
    this.separate();
  }

  /** Gece dinlenme hâli: yatakta uyku ya da kümesin içi. */
  get restState() {
    return this.species.roost === 'inside' ? 'inside' : 'sleep';
  }

  step(s, dt, night, area, index) {
    s.anim += dt;
    const speed = this.species.speed;
    if (night) {
      const bed = this.art.beds[index % this.art.beds.length];
      s.perching = false;
      if (s.state !== this.restState) {
        s.tx = bed.x;
        s.ty = bed.y;
        if (this.moveToward(s, dt, speed)) s.state = this.restState;
        else s.state = 'walk';
      }
      return;
    }
    if (s.state === 'sleep' || s.state === 'inside') {
      // Sabah: biraz gerinip otlamaya başlar (tavuklar kümes kapısından çıkar)
      s.state = 'idle';
      s.timer = 1 + this.rand() * 3;
    }
    if (s.state === 'walk') {
      if (this.moveToward(s, dt, speed)) {
        if (s.perching) {
          s.perching = false;
          s.state = 'perch';
          s.timer = 4 + this.rand() * 8;
          return;
        }
        s.state = this.rand() < 0.75 ? 'graze' : 'idle';
        s.timer = s.state === 'graze' ? 4 + this.rand() * 9 : 1.5 + this.rand() * 3;
      }
      return;
    }
    s.timer -= dt;
    if (s.timer > 0) return;
    // (35.2) Keçi: ara sıra boş bir kayanın tepesine çıkar
    const perches = this.art.perches;
    if (this.species.perchChance && perches?.length && s.state !== 'perch' && this.rand() < this.species.perchChance) {
      const free = perches.filter((p) => !this.animals.some((o) => o !== s && (o.state === 'perch' || o.perching) && o.tx === p.x && o.ty === p.y));
      if (free.length) {
        const p = free[Math.floor(this.rand() * free.length)];
        s.tx = p.x;
        s.ty = p.y;
        s.perching = true;
        s.state = 'walk';
        return;
      }
    }
    const roll = this.rand();
    if (roll < 0.6) {
      // Yakında taze bir tutama yürür (ağılın içinde kalır)
      const angle = this.rand() * Math.PI * 2;
      const reach = 6 + this.rand() * 12;
      s.tx = clamp(s.x + Math.cos(angle) * reach, area.left, area.right);
      s.ty = clamp(s.y + Math.sin(angle) * reach * 0.6, area.top, area.bottom);
      s.state = 'walk';
    } else if (roll < 0.85) {
      s.state = 'graze';
      s.timer = 3 + this.rand() * 8;
    } else {
      s.state = 'idle';
      s.timer = 1 + this.rand() * 3;
      if (this.rand() < 0.5) s.facing = s.facing === 'left' ? 'right' : 'left';
    }
  }

  /** Yavru annesinin yanında koşturur; gece annesinin dibinde yatar (ya da onunla kümese girer). */
  stepYoung(young, mother, dt, night) {
    young.anim += dt;
    if (night && mother.state === 'inside') {
      // Kümese annesiyle girer: doğrudan kapıya yürür
      young.tx = mother.x;
      young.ty = mother.y;
      if (young.state !== 'inside') young.state = this.moveToward(young, dt, this.species.youngSpeed, 1) ? 'inside' : 'walk';
      return;
    }
    const { x: sideX, y: backY } = this.species.youngOffset;
    const side = mother.facing === 'left' ? sideX : -sideX;
    young.tx = mother.x + side;
    young.ty = mother.y + backY;
    const arrived = this.moveToward(young, dt, this.species.youngSpeed, 2);
    const resting = mother.state === 'sleep';
    if (night && resting) young.state = arrived ? 'sleep' : 'walk';
    else if (!arrived) young.state = 'walk';
    else if (young.state === 'walk' || young.state === 'sleep' || young.state === 'inside') {
      young.state = mother.state === 'graze' ? 'graze' : 'idle';
      young.facing = mother.facing;
    }
  }

  /** Hedefe doğru yürür; vardıysa true. */
  moveToward(s, dt, speed, tolerance = 0.6) {
    const dx = s.tx - s.x;
    const dy = s.ty - s.y;
    const dist = Math.hypot(dx, dy);
    if (dist <= tolerance) return true;
    const stepLength = Math.min(dist, speed * dt);
    s.x += (dx / dist) * stepLength;
    s.y += (dy / dist) * stepLength;
    if (Math.abs(dx) > 0.3) s.facing = dx < 0 ? 'left' : 'right';
    return false;
  }

  /** Üst üste binen hayvanları biraz iter (uyuyanlar, kümestekiler, kayadakiler, yavrular ve yürüyenler hariç). */
  separate() {
    const { pen } = this.art;
    const sep = this.species.separation;
    const all = this.young.length ? [...this.animals, ...this.young] : this.animals;
    const still = (a) => a.state === 'sleep' || a.state === 'inside' || a.state === 'perch' || a.perching;
    for (let i = 0; i < all.length; i++) {
      for (let j = i + 1; j < all.length; j++) {
        const a = all[i];
        const b = all[j];
        if (still(a) || still(b) || a.young || b.young) continue;
        const dx = b.x - a.x;
        const dy = (b.y - a.y) * 1.6;
        const d = Math.hypot(dx, dy);
        if (d >= sep || d === 0) continue;
        const push = (sep - d) * 0.05;
        const mover = a.state === 'walk' ? b : a;
        const sign = mover === a ? -1 : 1;
        mover.x = clamp(mover.x + sign * (dx / d) * push, pen.left, pen.right);
        mover.y = clamp(mover.y + sign * (dy / d) * push * 0.6, pen.top - 2, pen.bottom);
      }
    }
  }

  /** Hayvanın o anki görsel pozu. */
  poseOf(s) {
    if (s.state === 'sleep') return 'sleep';
    if (s.state === 'walk') return Math.floor(s.anim / this.species.stepSeconds) % 2 === 0 ? 'walk0' : 'walk1';
    if (s.state === 'graze') return Math.floor(s.anim / 0.7) % 3 === 2 ? 'graze1' : 'graze0';
    return 'stand';
  }

  /** Görünen hayvanlar (kümese girenler görünmez; hasarlı yapıda çoğu dağılmıştır: onarılana kadar ikisi kalır). */
  visible() {
    const herd = this.building.damaged ? this.animals.slice(0, 2) : this.animals;
    const all = this.young.length && !this.building.damaged ? [...herd, ...this.young] : herd;
    return all.filter((s) => s.state !== 'inside' && !s._mahalleEscaped);
  }

  /** Hayvanları derinlik kuyruğuna ekler (bx, by: yapının sol üst köşesinin dünya pikseli). */
  queueDraw(queue, bx, by) {
    for (const s of this.visible()) {
      const sprite = getHerdAnimalSprite(this.speciesKey, this.poseOf(s), s.facing, s.young, s.index % 2);
      const x = Math.round(bx + s.x - sprite.width / 2);
      const y = Math.round(by + s.y - sprite.height + 1);
      queue.addImage(by + s.y, sprite, x, y);
    }
  }

  /** Uyuyan hayvanlar (Building, gece başlarının üstünde küçük "z" çizer); yalnız sleepZ türlerinde dolu. */
  sleepers() {
    if (!this.species.sleepZ) return [];
    const all = this.young.length ? [...this.animals, ...this.young] : this.animals;
    return all.filter((s) => s.state === 'sleep');
  }

  /** Kümese girmiş (gece görünmeyen) hayvan sayısı. */
  roosting() {
    return [...this.animals, ...this.young].filter((s) => s.state === 'inside').length;
  }
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}
