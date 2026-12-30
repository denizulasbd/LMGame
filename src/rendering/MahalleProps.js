// (56) Mahalle Hayatı sahnelerinin küçük piksel görselleri (yalnızca çizim, durum yazmaz).
// Var olan sprite'ları (tabure, kardan adam, fincan, sepet, sürü hayvanı) yeniden kullanır; yalnızca seksek çizgisi,
// ip, uçurtma, su birikintisi, çamaşır ipi, uçan şapka, nota ve yıldız gibi ince sahne çizimlerini ekler.
import { getStoolSprite } from '../art/ui/index.js';
import { getFestivalDecorSprite, getFestivalProp } from '../art/sprites/index.js';
import { getHerdAnimalSprite } from '../art/sprites/structuresHerds.js';

const T = 16;

/** Sahnenin dünya içi küçük görsellerini derinlik kuyruğuna ekler. */
export function queueMahalleProps(queue, world, scene, env) {
  const ax = scene.anchor.x * T + 8;
  const ay = scene.anchor.y * T + 12;
  const time = env.time ?? 0;

  // --- Bölüm 2: Çocuklar ve oyunlar ---
  if (scene.key === 'kids_hopscotch') {
    // Yere tebeşirle çizilmiş seksek kareleri (düz zemin katmanı: karakterlerin altında)
    queue.addCall(ay - 12, (r) => {
      const col = 'rgba(255, 248, 224, 0.85)';
      const box = (x, y) => {
        r.fillRect(x, y, 7, 1, col);
        r.fillRect(x, y + 6, 7, 1, col);
        r.fillRect(x, y, 1, 7, col);
        r.fillRect(x + 6, y, 1, 7, col);
      };
      box(ax - 3, ay - 8);
      box(ax - 7, ay - 2);
      box(ax + 1, ay - 2);
      box(ax - 3, ay + 4);
      // Küçük taş (yassı seksek taşı)
      const hopStep = Math.floor(time * 1.4) % 4;
      const sx = hopStep === 1 ? ax - 4 : hopStep === 2 ? ax + 4 : ax;
      const sy = hopStep === 0 ? ay - 5 : hopStep === 3 ? ay + 7 : ay + 1;
      r.fillRect(sx, sy, 2, 2, '#6b6e78');
    });
    return;
  }

  if (scene.key === 'kids_jumprope' && scene.phase !== 'gather') {
    const turners = scene.members.filter((m) => m.role === 'turner').map((m) => world.getCharacter(m.id)).filter(Boolean);
    if (turners.length >= 2) {
      const [a, b] = turners;
      const swing = Math.sin(time * 6.5);
      const sortY = swing > 0 ? Math.max(a.y, b.y) + 2 : Math.min(a.y, b.y) - 2;
      queue.addCall(sortY, (r) => {
        const x0 = Math.round(a.x);
        const y0 = Math.round(a.y - 6);
        const x1 = Math.round(b.x);
        const y1 = Math.round(b.y - 6);
        const steps = 14;
        for (let i = 0; i <= steps; i++) {
          const u = i / steps;
          const arc = Math.sin(u * Math.PI) * swing * 9;
          const px = Math.round(x0 + (x1 - x0) * u);
          const py = Math.round(y0 + (y1 - y0) * u + arc);
          r.fillRect(px, py, 1, 1, '#d4a359');
        }
      });
    }
    return;
  }

  if (scene.key === 'kids_kite' && scene.phase !== 'gather') {
    const flyerM = scene.members.find((m) => m.role === 'flyer') ?? scene.members[0];
    const flyer = flyerM ? world.getCharacter(flyerM.id) : null;
    if (flyer) {
      const swayX = Math.sin(time * 2.1 + scene.id) * 6;
      const swayY = Math.cos(time * 1.7 + scene.id) * 3;
      const kx = Math.round(flyer.x + 12 + swayX);
      const ky = Math.round(flyer.y - 34 + swayY);
      queue.addCall(flyer.y + 8, (r) => {
        // İnce ip
        const sx = Math.round(flyer.x + 2);
        const sy = Math.round(flyer.y - 9);
        const steps = 16;
        for (let i = 0; i <= steps; i++) {
          const u = i / steps;
          const px = Math.round(sx + (kx - sx) * u);
          const py = Math.round(sy + (ky + 4 - sy) * u + Math.sin(u * Math.PI) * 3);
          r.fillRect(px, py, 1, 1, 'rgba(245, 240, 220, 0.8)');
        }
        // Renkli elmas uçurtma
        const colors = ['#e8463c', '#ffd166', '#4ea8de', '#52b788'];
        const c1 = colors[scene.id % colors.length];
        const c2 = colors[(scene.id + 1) % colors.length];
        r.fillRect(kx - 1, ky - 4, 3, 9, '#1b1423');
        r.fillRect(kx - 4, ky - 1, 9, 3, '#1b1423');
        r.fillRect(kx - 3, ky, 7, 1, c1);
        r.fillRect(kx, ky - 3, 1, 7, c2);
        r.fillRect(kx - 2, ky - 1, 5, 3, c1);
        r.fillRect(kx - 1, ky - 2, 3, 5, c2);
        // Dalgalanan kuyruk kurdeleleri
        for (let k = 1; k <= 4; k++) {
          const tx = kx - k * 2 + Math.round(Math.sin(time * 5 + k) * 1.5);
          const ty = ky + 4 + k * 2;
          r.fillRect(tx, ty, 2, 1, k % 2 === 0 ? c1 : '#fff8e7');
        }
      });
    }
    return;
  }

  if (scene.key === 'kids_puddles') {
    queue.addCall(ay - 10, (r) => {
      // Mavi-gümüş su birikintisi
      r.fillRect(ax - 7, ay - 3, 14, 6, 'rgba(72, 149, 210, 0.55)');
      r.fillRect(ax - 5, ay - 4, 10, 8, 'rgba(98, 176, 232, 0.5)');
      r.fillRect(ax - 3, ay - 2, 5, 1, 'rgba(235, 248, 255, 0.75)');
      // Zıplama su damlacıkları
      if (scene.phase === 'main') {
        const u = (time * 3.2 + scene.id) % 1;
        const alpha = (0.85 * (1 - u)).toFixed(2);
        const col = `rgba(215, 243, 255, ${alpha})`;
        for (let i = 0; i < 4; i++) {
          const dir = i % 2 === 0 ? -1 : 1;
          const dx = Math.round(dir * (3 + u * 7 + (i >> 1) * 2));
          const dy = Math.round(-Math.sin(u * Math.PI) * 8 - (i >> 1) * 2);
          r.fillRect(ax + dx, ay + dy, 2, 2, col);
        }
      }
    });
    return;
  }

  if (scene.key === 'kids_snow' && scene.phase !== 'gather') {
    const stage = scene.propState.snowStage ?? 0;
    const sprite = getFestivalDecorSprite('snowman', { stage, bare: stage < 2 });
    if (sprite) {
      queue.addImage(ay + 1, sprite, Math.round(ax - sprite.width / 2), Math.round(ay - sprite.height + 2));
    }
    // Kartopu uçuşu (asıl olayın ikinci yarısında)
    if (scene.propState.snowballActive) {
      const u = (time * 2.2) % 1;
      const sx = Math.round(ax - 16 + u * 32);
      const sy = Math.round(ay - 10 - Math.sin(u * Math.PI) * 10);
      queue.addCall(ay + 4, (r) => {
        r.fillRect(sx - 1, sy - 1, 3, 3, '#eef6ff');
        r.fillRect(sx, sy, 1, 1, '#ffffff');
      });
    }
    return;
  }

  if (scene.key === 'kids_story' && scene.phase !== 'gather') {
    const tellerM = scene.members.find((m) => m.role === 'teller');
    const teller = tellerM ? world.getCharacter(tellerM.id) : null;
    if (teller && teller.pose === 'sit') {
      queue.addImage(teller.sortY - 0.1, getStoolSprite(), Math.round(teller.x) - 4, Math.round(teller.y) - 4);
    }
    return;
  }

  // --- Bölüm 1 & 3: Komşuluk ---
  if (scene.key === 'neigh_porch_tea' && scene.phase !== 'gather') {
    const stool = getStoolSprite();
    for (const m of scene.members) {
      const c = world.getCharacter(m.id);
      if (c && c.pose === 'sit') {
        queue.addImage(c.sortY - 0.1, stool, Math.round(c.x) - 4, Math.round(c.y) - 4);
      }
    }
    const cup = getFestivalProp('cup');
    if (cup) queue.addImage(ay + 1, cup.sprite, Math.round(ax - cup.sprite.width / 2), Math.round(ay - cup.sprite.height));
    return;
  }

  if (scene.key === 'neigh_sweep' && scene.phase === 'main') {
    const t = (time * 2.5 + scene.id) % 1;
    queue.addCall(ay + 0.5, (r) => {
      const alpha = (0.65 * (1 - t)).toFixed(2);
      r.fillRect(Math.round(ax - 3 + t * 5), Math.round(ay - 2 - t * 4), 2, 2, `rgba(233, 214, 170, ${alpha})`);
      r.fillRect(Math.round(ax + 2 - t * 4), Math.round(ay - 1 - t * 3), 2, 2, `rgba(233, 214, 170, ${alpha})`);
    });
    return;
  }

  if (scene.key === 'neigh_musician' && scene.phase !== 'gather') {
    const musM = scene.members.find((m) => m.role === 'musician') ?? scene.members[0];
    const mus = musM ? world.getCharacter(musM.id) : null;
    if (mus) {
      queue.addCall(mus.y + 8, (r) => {
        // Yükselen nota işaretleri (ses yok, yalnızca nota görseli)
        for (let i = 0; i < 3; i++) {
          const u = (time * 0.9 + i * 0.33) % 1;
          const nx = Math.round(mus.x + Math.sin(u * 5 + i) * 7 + (i - 1) * 4);
          const ny = Math.round(mus.y - 16 - u * 14);
          const a = (0.9 * (1 - u)).toFixed(2);
          const col = i % 2 === 0 ? `rgba(255, 224, 102, ${a})` : `rgba(182, 232, 255, ${a})`;
          r.fillRect(nx, ny, 2, 2, col);
          r.fillRect(nx + 1, ny - 3, 1, 3, col);
          r.fillRect(nx + 1, ny - 3, 3, 1, col);
        }
      });
    }
    return;
  }

  if (scene.key === 'neigh_masterwork' && scene.phase !== 'gather') {
    const badge = getFestivalProp('badge') ?? getFestivalProp('rosette');
    if (badge) {
      queue.addImage(ay + 1, badge.sprite, Math.round(ax - badge.sprite.width / 2), Math.round(ay - 8));
    }
    queue.addCall(ay + 3, (r) => {
      const p = Math.sin(time * 4 + scene.id) > 0 ? 1 : 0;
      r.fillRect(ax - 5 + p, ay - 12, 2, 2, '#ffe066');
      r.fillRect(ax + 4 - p, ay - 9, 2, 2, '#fff8e7');
    });
    return;
  }

  if (scene.key === 'neigh_stargaze' && scene.phase !== 'gather') {
    queue.addCall(ay + 12, (r) => {
      for (let i = 0; i < 4; i++) {
        const tw = Math.sin(time * 3 + i * 1.7 + scene.id) > 0;
        const sx = ax - 14 + i * 9;
        const sy = ay - 30 - (i % 2) * 5;
        r.fillRect(sx, sy, tw ? 2 : 1, tw ? 2 : 1, tw ? '#fff8d6' : '#c8e4ff');
      }
    });
    return;
  }

  // --- Bölüm 4: Küçük aksilikler ---
  if (scene.key === 'mishap_spill' && scene.phase !== 'gather') {
    const left = scene.propState.itemsLeft ?? 4;
    if (left > 0) {
      const offsets = [[-6, -2], [5, 0], [-2, 3], [7, -4]];
      queue.addCall(ay - 1, (r) => {
        for (let i = 0; i < left && i < offsets.length; i++) {
          const [ox, oy] = offsets[i];
          r.fillRect(ax + ox, ay + oy, 3, 2, i % 2 === 0 ? '#e8463c' : '#d4a359');
          r.fillRect(ax + ox + 1, ay + oy - 1, 1, 1, '#52b788');
        }
      });
    }
    return;
  }

  if (scene.key === 'mishap_escape_animal' && scene.flockRef) {
    const ex = scene.propState.animalX ?? ax;
    const ey = scene.propState.animalY ?? ay;
    const species = scene.flockRef.speciesKey;
    const pose = Math.floor(time * 7) % 2 === 0 ? 'walk0' : 'walk1';
    const sprite = getHerdAnimalSprite(species, pose, scene.propState.animalFacing ?? 'right', false, 0);
    if (sprite) {
      queue.addImage(ey, sprite, Math.round(ex - sprite.width / 2), Math.round(ey - sprite.height + 1));
    }
    return;
  }

  if (scene.key === 'mishap_laundry_rain') {
    const left = scene.propState.laundryLeft ?? 3;
    queue.addCall(ay + 1, (r) => {
      // İki direk ve ip
      r.fillRect(ax - 12, ay - 14, 2, 14, '#7a5230');
      r.fillRect(ax + 10, ay - 14, 2, 14, '#7a5230');
      r.fillRect(ax - 10, ay - 12, 20, 1, '#e6dcc5');
      const cols = ['#e76f51', '#f4a261', '#4ea8de'];
      for (let i = 0; i < left; i++) {
        const sway = Math.round(Math.sin(time * 7 + i) * 1);
        r.fillRect(ax - 8 + i * 7 + sway, ay - 11, 4, 5, cols[i % cols.length]);
      }
    });
    return;
  }

  if (scene.key === 'mishap_wind_hat' && scene.propState.hatVisible) {
    const hx = Math.round(scene.propState.hatX ?? ax);
    const hy = Math.round(scene.propState.hatY ?? ay);
    queue.addCall(hy + 1, (r) => {
      r.fillRect(hx - 3, hy - 2, 7, 2, '#b07d4f');
      r.fillRect(hx - 2, hy - 4, 5, 2, '#d4a373');
      r.fillRect(hx - 2, hy - 2, 5, 1, '#e76f51');
    });
  }
}
