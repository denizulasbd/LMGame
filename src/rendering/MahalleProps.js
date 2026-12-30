// (56) Mahalle Hayatı sahnelerinin piksel görselleri (yalnızca çizim, durum yazmaz).
// Oyunun normal yakınlığında ilk bakışta seçilebilecek netlikte: seksek kareleri, saklambaç sobe çemberi + "?",
// yakalamaca koşu tozları, ip, yüksek uçurtma, geniş su birikintisi, kardan adam + kartopu, masal halısı + açık kitap,
// çay masası + demlik/bardak, süpürge yaprak/toz öbeği, yükselen notalar, ekmek sepeti, kapı önü çorba tenceresi,
// eser sergisi, yıldız battaniyesi + takımyıldız, barışma kalbi, dökülen elma + sepet, çatıda kedi uyarısı,
// kaçan sürü hayvanı, çamaşır ipi, belirgin uçan hasır şapka ve aynı bank parıltısı.
import { getStoolSprite } from '../art/ui/index.js';
import { getFestivalDecorSprite, getFestivalProp } from '../art/sprites/index.js';
import { getHerdAnimalSprite } from '../art/sprites/structuresHerds.js';

const T = 16;

/** Sahnenin dünya içi görsellerini derinlik kuyruğuna ekler. */
export function queueMahalleProps(queue, world, scene, env) {
  const ax = scene.anchor.x * T + 8;
  const ay = scene.anchor.y * T + 12;
  const time = env.time ?? 0;

  // --- Çocuklar ve oyunlar ---
  if (scene.key === 'kids_hopscotch') {
    queue.addCall(ay - 12, (r) => {
      const dark = 'rgba(42, 34, 28, 0.45)';
      const col = 'rgba(255, 250, 232, 0.95)';
      const box = (x, y) => {
        r.fillRect(x - 1, y - 1, 10, 10, dark);
        r.fillRect(x, y, 8, 1, col);
        r.fillRect(x, y + 7, 8, 1, col);
        r.fillRect(x, y, 1, 8, col);
        r.fillRect(x + 7, y, 1, 8, col);
      };
      box(ax - 4, ay - 9);
      box(ax - 8, ay - 2);
      box(ax, ay - 2);
      box(ax - 4, ay + 5);
      box(ax - 4, ay + 12);
      // Yassı seksek taşı
      const hopStep = Math.floor(time * 1.4) % 4;
      const sx = hopStep === 1 ? ax - 5 : hopStep === 2 ? ax + 3 : ax - 1;
      const sy = hopStep === 0 ? ay - 6 : hopStep === 3 ? ay + 8 : ay + 1;
      r.fillRect(sx - 1, sy - 1, 4, 4, '#2a2832');
      r.fillRect(sx, sy, 2, 2, '#d8c3a5');
    });
    return;
  }

  if (scene.key === 'kids_hide' && scene.phase !== 'gather') {
    // Sobe çemberi (tebeşir) + ebenin üstünde küçük "?" arayış işareti
    queue.addCall(ay - 12, (r) => {
      r.fillRect(ax - 6, ay - 4, 12, 1, 'rgba(255, 250, 232, 0.85)');
      r.fillRect(ax - 6, ay + 4, 12, 1, 'rgba(255, 250, 232, 0.85)');
      r.fillRect(ax - 7, ay - 3, 1, 7, 'rgba(255, 250, 232, 0.85)');
      r.fillRect(ax + 6, ay - 3, 1, 7, 'rgba(255, 250, 232, 0.85)');
    });
    const seekerM = scene.members.find((m) => m.role === 'seeker');
    const seeker = seekerM ? world.getCharacter(seekerM.id) : null;
    if (seeker) {
      queue.addCall(seeker.y + 14, (r) => {
        const qx = Math.round(seeker.x) + 7;
        const qy = Math.round(seeker.y) - 20 + Math.round(Math.sin(time * 5) * 1.2);
        r.fillRect(qx - 1, qy - 1, 6, 9, '#1b1423');
        r.fillRect(qx, qy, 4, 1, '#ffd166');
        r.fillRect(qx + 3, qy + 1, 1, 2, '#ffd166');
        r.fillRect(qx + 1, qy + 3, 2, 1, '#ffd166');
        r.fillRect(qx + 1, qy + 4, 1, 1, '#ffd166');
        r.fillRect(qx + 1, qy + 6, 1, 1, '#ffd166');
      });
    }
    return;
  }

  if (scene.key === 'kids_tag' && scene.phase !== 'gather') {
    // Koşuşturma toz bulutları ve hız çizgileri (yakalamaca ilk bakışta belli olsun)
    queue.addCall(ay + 12, (r) => {
      for (let i = 0; i < scene.members.length; i++) {
        const m = scene.members[i];
        if (m.role === 'watcher' || m.role === 'grumpy') continue;
        const c = world.getCharacter(m.id);
        if (!c) continue;
        const dir = c.facing === 'left' ? 1 : -1;
        const u = (time * 4.2 + i * 0.37) % 1;
        const bx = Math.round(c.x + dir * (6 + u * 6));
        const by = Math.round(c.y - 1);
        // Toz bulutu
        r.fillRect(bx - 1, by - 2, 4, 3, `rgba(245, 236, 210, ${(0.85 * (1 - u)).toFixed(2)})`);
        r.fillRect(bx + dir * 3, by - 1, 3, 2, `rgba(245, 236, 210, ${(0.65 * (1 - u)).toFixed(2)})`);
        // Hız çizgileri
        r.fillRect(Math.round(c.x + dir * 7), Math.round(c.y - 10), 4, 1, 'rgba(255, 250, 235, 0.85)');
        r.fillRect(Math.round(c.x + dir * 9), Math.round(c.y - 7), 3, 1, 'rgba(255, 250, 235, 0.7)');
      }
    });
    return;
  }

  if (scene.key === 'kids_jumprope' && scene.phase !== 'gather') {
    const turners = scene.members.filter((m) => m.role === 'turner').map((m) => world.getCharacter(m.id)).filter(Boolean);
    const a = turners[0];
    const b = turners[1] ?? null;
    if (a && b) {
      const swing = Math.sin(time * 6.5);
      const sortY = swing > 0 ? Math.max(a.y, b.y) + 4 : Math.min(a.y, b.y) - 4;
      queue.addCall(sortY, (r) => {
        const x0 = Math.round(a.x);
        const y0 = Math.round(a.y - 6);
        const x1 = Math.round(b.x);
        const y1 = Math.round(b.y - 6);
        const steps = 26;
        for (let i = 0; i <= steps; i++) {
          const u = i / steps;
          const arc = Math.sin(u * Math.PI) * swing * 12;
          const px = Math.round(x0 + (x1 - x0) * u);
          const py = Math.round(y0 + (y1 - y0) * u + arc);
          r.fillRect(px, py + 1, 2, 1, 'rgba(27, 20, 35, 0.55)');
          r.fillRect(px, py, 2, 1, '#f4d35e');
        }
      });
    }
    return;
  }

  if (scene.key === 'kids_kite' && scene.phase !== 'gather') {
    const flyerM = scene.members.find((m) => m.role === 'flyer') ?? scene.members[0];
    const flyer = flyerM ? world.getCharacter(flyerM.id) : null;
    if (flyer) {
      const swayX = Math.sin(time * 2.1 + scene.id) * 7;
      const swayY = Math.cos(time * 1.7 + scene.id) * 3.5;
      const kx = Math.round(flyer.x + 14 + swayX);
      const ky = Math.round(flyer.y - 46 + swayY);
      queue.addCall(flyer.y + 18, (r) => {
        // Koyu konturlu gergin uçurtma ipi
        const sx = Math.round(flyer.x + 2);
        const sy = Math.round(flyer.y - 9);
        const steps = 24;
        for (let i = 0; i <= steps; i++) {
          const u = i / steps;
          const px = Math.round(sx + (kx - sx) * u);
          const py = Math.round(sy + (ky + 6 - sy) * u + Math.sin(u * Math.PI) * 3);
          r.fillRect(px + 1, py, 1, 1, 'rgba(27, 20, 35, 0.5)');
          r.fillRect(px, py, 1, 1, '#fff8e7');
        }
        // Belirgin, parlak elmas uçurtma (13x13)
        const colors = ['#e63946', '#ffd166', '#2a9d8f', '#4ea8de'];
        const c1 = colors[scene.id % colors.length];
        const c2 = colors[(scene.id + 1) % colors.length];
        r.fillRect(kx - 1, ky - 6, 3, 13, '#1b1423');
        r.fillRect(kx - 6, ky - 1, 13, 3, '#1b1423');
        r.fillRect(kx - 4, ky - 3, 9, 7, '#1b1423');
        r.fillRect(kx - 3, ky - 4, 7, 9, '#1b1423');
        r.fillRect(kx - 5, ky, 11, 1, c1);
        r.fillRect(kx, ky - 5, 1, 11, c2);
        r.fillRect(kx - 3, ky - 2, 7, 5, c1);
        r.fillRect(kx - 2, ky - 3, 5, 7, c2);
        r.fillRect(kx - 1, ky - 1, 3, 3, '#fff8e7');
        // Uzun dalgalanan kuyruk kurdeleleri
        for (let k = 1; k <= 6; k++) {
          const tx = kx - k * 2 + Math.round(Math.sin(time * 5.2 + k * 0.9) * 2);
          const ty = ky + 6 + k * 3;
          r.fillRect(tx - 1, ty, 4, 2, '#1b1423');
          r.fillRect(tx, ty, 2, 2, k % 2 === 0 ? c1 : '#ffe066');
        }
      });
    }
    return;
  }

  if (scene.key === 'kids_puddles') {
    // Geniş, parlak su birikintisi (oynayan çocuğun altında kaybolmasın)
    queue.addCall(ay - 12, (r) => {
      r.fillRect(ax - 12, ay - 3, 24, 10, 'rgba(40, 105, 165, 0.52)');
      r.fillRect(ax - 10, ay - 5, 20, 14, 'rgba(68, 152, 218, 0.65)');
      r.fillRect(ax - 8, ay - 3, 16, 10, 'rgba(116, 198, 245, 0.6)');
      r.fillRect(ax - 6, ay - 2, 8, 2, 'rgba(238, 250, 255, 0.85)');
      r.fillRect(ax + 3, ay + 2, 5, 1, 'rgba(238, 250, 255, 0.75)');
      if (scene.phase === 'main') {
        const u = (time * 3.0 + scene.id) % 1;
        const alpha = (0.95 * (1 - u)).toFixed(2);
        const col = `rgba(225, 246, 255, ${alpha})`;
        const ringR = Math.round(3 + u * 8);
        r.fillRect(ax - ringR, ay + 1, ringR * 2, 1, `rgba(255, 255, 255, ${(0.7 * (1 - u)).toFixed(2)})`);
        for (let i = 0; i < 6; i++) {
          const dir = i % 2 === 0 ? -1 : 1;
          const dx = Math.round(dir * (4 + u * 10 + (i >> 1) * 3));
          const dy = Math.round(-Math.sin(u * Math.PI) * 11 - (i >> 1) * 2);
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
    if (scene.propState.snowballActive) {
      const u = (time * 2.1) % 1;
      const sx = Math.round(ax - 22 + u * 44);
      const sy = Math.round(ay - 12 - Math.sin(u * Math.PI) * 12);
      queue.addCall(ay + 6, (r) => {
        r.fillRect(sx - 2, sy - 2, 5, 5, '#1b1423');
        r.fillRect(sx - 1, sy - 1, 3, 3, '#eef6ff');
        r.fillRect(sx, sy - 1, 2, 2, '#ffffff');
      });
    }
    return;
  }

  if (scene.key === 'kids_story' && scene.phase !== 'gather') {
    const tellerM = scene.members.find((m) => m.role === 'teller');
    const teller = tellerM ? world.getCharacter(tellerM.id) : null;
    if (teller) {
      // Anlatanın altında sıcak kilim ve tabure
      queue.addCall(teller.sortY - 10, (r) => {
        const rx = Math.round(teller.x) - 10;
        const ry = Math.round(teller.y) - 4;
        r.fillRect(rx - 1, ry - 1, 22, 11, '#5c2c24');
        r.fillRect(rx, ry, 20, 9, '#b84b39');
        r.fillRect(rx + 2, ry + 2, 16, 5, '#e8a84b');
      });
      if (teller.pose === 'sit') {
        queue.addImage(teller.sortY - 0.1, getStoolSprite(), Math.round(teller.x) - 4, Math.round(teller.y) - 4);
      }
      // Belirgin açık masal kitabı
      queue.addCall(teller.sortY + 0.5, (r) => {
        const bx = Math.round(teller.x) - 6;
        const by = Math.round(teller.y) - 7;
        r.fillRect(bx - 1, by - 1, 14, 8, '#3d2415');
        r.fillRect(bx, by, 6, 6, '#fffdf5');
        r.fillRect(bx + 6, by, 6, 6, '#f5e7c6');
        r.fillRect(bx + 6, by, 1, 6, '#7a5230');
        r.fillRect(bx + 1, by + 2, 4, 1, '#9c8369');
        r.fillRect(bx + 8, by + 2, 3, 1, '#9c8369');
        r.fillRect(bx + 1, by + 4, 4, 1, '#9c8369');
      });
    }
    return;
  }

  // --- Komşuluk sahneleri ---
  if (scene.key === 'neigh_porch_tea' && scene.phase !== 'gather') {
    const stool = getStoolSprite();
    for (const m of scene.members) {
      const c = world.getCharacter(m.id);
      if (c && c.pose === 'sit') {
        queue.addImage(c.sortY - 0.1, stool, Math.round(c.x) - 4, Math.round(c.y) - 4);
      }
    }
    // Ortada ahşap çay sehpası + demlik + fincan + yükselen buhar
    queue.addCall(ay + 1, (r) => {
      r.fillRect(ax - 7, ay - 4, 14, 5, '#5c3a21');
      r.fillRect(ax - 6, ay - 3, 12, 3, '#a97449');
      r.fillRect(ax - 6, ay + 1, 2, 3, '#4a2e19');
      r.fillRect(ax + 4, ay + 1, 2, 3, '#4a2e19');
      const st = Math.floor(time * 3) % 2;
      r.fillRect(ax - 2 + st, ay - 11, 1, 2, 'rgba(255, 250, 240, 0.85)');
      r.fillRect(ax + 2 - st, ay - 10, 1, 2, 'rgba(255, 250, 240, 0.75)');
    });
    const pot = getFestivalProp('teaPot');
    const cup = getFestivalProp('cup');
    if (pot) queue.addImage(ay + 1.2, pot.sprite, Math.round(ax - 6), Math.round(ay - 8));
    if (cup) queue.addImage(ay + 1.3, cup.sprite, Math.round(ax + 1), Math.round(ay - 7));
    return;
  }

  if (scene.key === 'neigh_sweep' && scene.phase === 'main') {
    const t = (time * 2.5 + scene.id) % 1;
    queue.addCall(ay + 1, (r) => {
      // Ortada toplanan belirgin yaprak / çöp öbeği + süpürme toz bulutları
      const alpha = (0.9 * (1 - t * 0.7)).toFixed(2);
      if (scene.season !== 'winter') {
        r.fillRect(ax - 6, ay - 1, 12, 5, 'rgba(42, 30, 18, 0.35)');
        r.fillRect(ax - 5, ay - 2, 4, 2, '#d97724');
        r.fillRect(ax - 1, ay, 5, 2, '#c8601c');
        r.fillRect(ax + 2, ay - 2, 4, 2, '#e39a32');
        r.fillRect(ax - 3, ay + 1, 3, 2, '#a84d1a');
      }
      r.fillRect(Math.round(ax - 8 + t * 8), Math.round(ay - 3 - t * 4), 4, 3, `rgba(248, 236, 200, ${alpha})`);
      r.fillRect(Math.round(ax + 5 - t * 7), Math.round(ay - 2 - t * 3), 4, 3, `rgba(248, 236, 200, ${alpha})`);
    });
    return;
  }

  if (scene.key === 'neigh_musician' && scene.phase !== 'gather') {
    const musM = scene.members.find((m) => m.role === 'musician') ?? scene.members[0];
    const mus = musM ? world.getCharacter(musM.id) : null;
    if (mus) {
      queue.addCall(mus.y + 12, (r) => {
        for (let i = 0; i < 4; i++) {
          const u = (time * 0.85 + i * 0.25) % 1;
          const nx = Math.round(mus.x + Math.sin(u * 5 + i) * 9 + (i - 1.5) * 5);
          const ny = Math.round(mus.y - 18 - u * 16);
          const a = (0.98 * (1 - u * 0.85)).toFixed(2);
          const col = i % 2 === 0 ? `rgba(255, 224, 102, ${a})` : `rgba(155, 225, 255, ${a})`;
          r.fillRect(nx - 1, ny - 5, 5, 8, `rgba(27, 20, 35, ${(0.65 * (1 - u * 0.8)).toFixed(2)})`);
          r.fillRect(nx, ny, 2, 2, col);
          r.fillRect(nx + 1, ny - 4, 1, 4, col);
          r.fillRect(nx + 1, ny - 4, 3, 1, col);
        }
      });
    }
    return;
  }

  if (scene.key === 'neigh_bread_gift' && scene.phase !== 'gather') {
    // İki komşunun arasında belirgin hasır ekmek sepeti + altın somun + sıcak buhar
    queue.addCall(ay + 1, (r) => {
      // Hasır sepet + sıcak somun (koyu çerçeveli)
      r.fillRect(ax - 7, ay - 5, 14, 7, '#1b1423');
      r.fillRect(ax - 6, ay - 2, 12, 3, '#a97449');
      r.fillRect(ax - 6, ay - 1, 12, 1, '#7c4e2a');
      // Sıcak altın somun ekmek
      r.fillRect(ax - 5, ay - 5, 10, 4, '#e69f45');
      r.fillRect(ax - 4, ay - 6, 8, 2, '#f5c26b');
      r.fillRect(ax - 2, ay - 5, 1, 2, '#b86820');
      r.fillRect(ax + 1, ay - 5, 1, 2, '#b86820');
      // Yükselen sıcak ekmek buharı
      const s = Math.sin(time * 4 + scene.id) * 1.2;
      r.fillRect(Math.round(ax - 2 + s), ay - 10, 1, 3, 'rgba(255, 250, 235, 0.9)');
      r.fillRect(Math.round(ax + 2 - s), ay - 11, 1, 3, 'rgba(255, 250, 235, 0.8)');
    });
    return;
  }

  if (scene.key === 'neigh_soup_sick' && scene.phase !== 'gather') {
    // Hasta komşunun kapı önünde belirgin bakır çorba tenceresi + kepçe + bol buhar
    queue.addCall(ay + 1.5, (r) => {
      // Koyu konturlu bakır tencere (12x9)
      r.fillRect(ax - 6, ay - 8, 12, 8, '#1b1423');
      r.fillRect(ax - 7, ay - 6, 2, 2, '#1b1423');
      r.fillRect(ax + 5, ay - 6, 2, 2, '#1b1423');
      r.fillRect(ax - 5, ay - 6, 10, 5, '#c86432');
      r.fillRect(ax - 4, ay - 5, 8, 2, '#e88d4f');
      // Altın çorba yüzeyi + tahta kepçe sapı
      r.fillRect(ax - 4, ay - 7, 8, 2, '#f4c95d');
      r.fillRect(ax + 2, ay - 11, 2, 5, '#6b3e1f');
      // Yükselen sıcak buhar
      const s = Math.sin(time * 4.2 + scene.id) * 1.5;
      r.fillRect(Math.round(ax - 3 + s), ay - 13, 2, 3, 'rgba(255, 252, 240, 0.9)');
      r.fillRect(Math.round(ax + 1 - s), ay - 15, 2, 4, 'rgba(255, 252, 240, 0.85)');
    });
    return;
  }

  if (scene.key === 'neigh_masterwork' && scene.phase !== 'gather') {
    // Garantili boş ön karoda (anchor.x, anchor.y + 1) kırmızı örtülü sergi sehpası + parlayan eser
    const mx = ax;
    const my = (scene.anchor.y + 1) * T + 10;
    queue.addCall(my + 0.5, (r) => {
      // Ahşap sehpa + kırmızı kadife örtü
      r.fillRect(mx - 7, my - 7, 14, 9, '#1b1423');
      r.fillRect(mx - 6, my - 6, 12, 7, '#6b3e22');
      r.fillRect(mx - 6, my - 6, 12, 4, '#c9323f');
      r.fillRect(mx - 5, my - 5, 10, 1, '#f4c95d');
      // Üstte parlayan altın/mermer heykelcik
      r.fillRect(mx - 4, my - 13, 8, 8, '#1b1423');
      r.fillRect(mx - 3, my - 12, 6, 6, '#e8d8b0');
      r.fillRect(mx - 2, my - 11, 4, 4, '#fff4cc');
      r.fillRect(mx - 1, my - 10, 2, 2, '#ffd166');
    });
    queue.addCall(my + 3, (r) => {
      const p = Math.sin(time * 4.5 + scene.id) > 0 ? 1 : 0;
      r.fillRect(mx - 7 + p, my - 15, 2, 2, '#ffe066');
      r.fillRect(mx + 6 - p, my - 12, 2, 2, '#fff8e7');
      r.fillRect(mx, my - 16 - p, 2, 2, '#ffd166');
    });
    return;
  }

  if (scene.key === 'neigh_stargaze' && scene.phase !== 'gather') {
    // Gece battaniyesi + fener + üstlerinde parlayan takımyıldız ve kayan yıldız
    queue.addCall(ay - 10, (r) => {
      r.fillRect(ax - 16, ay - 3, 32, 9, '#1b2440');
      r.fillRect(ax - 15, ay - 2, 30, 7, '#344c7a');
      r.fillRect(ax - 13, ay, 26, 3, '#4c6fa8');
      // Küçük sıcak gece feneri
      r.fillRect(ax - 2, ay - 5, 4, 5, '#1b1423');
      r.fillRect(ax - 1, ay - 4, 2, 3, '#ffd166');
    });
    queue.addCall(ay + 24, (r) => {
      const pts = [[-18, -32], [-7, -38], [6, -34], [17, -39], [0, -29]];
      for (let i = 0; i < pts.length; i++) {
        const [ox, oy] = pts[i];
        const tw = Math.sin(time * 3.4 + i * 1.6 + scene.id) > 0;
        const sz = tw ? 3 : 2;
        r.fillRect(ax + ox - 1, ay + oy - 1, sz + 2, sz + 2, 'rgba(255, 240, 170, 0.3)');
        r.fillRect(ax + ox, ay + oy, sz, sz, tw ? '#fff9d6' : '#cfe8ff');
      }
      // Kayan yıldız izi
      const u = (time * 0.7 + scene.id) % 1;
      const sx = Math.round(ax - 14 + u * 28);
      const sy = Math.round(ay - 42 + u * 8);
      r.fillRect(sx - 5, sy - 1, 5, 1, 'rgba(255, 248, 210, 0.55)');
      r.fillRect(sx, sy, 2, 2, '#fffef0');
    });
    return;
  }

  if (scene.key === 'neigh_reconcile' && scene.phase !== 'gather') {
    // İki küs komşunun arasındaki boş karoda barışma görseli (el sıkışma / sıcak kalp parıltısı)
    const cx = ax;
    const cy = (scene.anchor.y + 1) * T + 4;
    const mainTarget = 10.8;
    const p = Math.min(1, scene.phaseReal / mainTarget);
    queue.addCall(cy + 14, (r) => {
      const bob = Math.round(Math.sin(time * 4) * 1.5);
      if (p >= 0.45) {
        // Sıcak altın çerçeveli barışma kalbi (el sıkışma ve yumuşama anı)
        const hx = cx - 4;
        const hy = cy - 12 + bob;
        r.fillRect(hx, hy, 3, 2, '#1b1423');
        r.fillRect(hx + 5, hy, 3, 2, '#1b1423');
        r.fillRect(hx - 1, hy + 1, 10, 4, '#1b1423');
        r.fillRect(hx + 1, hy + 5, 6, 2, '#1b1423');
        r.fillRect(hx + 3, hy + 7, 2, 1, '#1b1423');
        r.fillRect(hx + 1, hy + 1, 2, 3, '#e63946');
        r.fillRect(hx + 5, hy + 1, 2, 3, '#e63946');
        r.fillRect(hx + 2, hy + 2, 4, 3, '#ff6b6b');
        r.fillRect(hx + 3, hy + 5, 2, 2, '#e63946');
        r.fillRect(hx - 3, hy - 1, 2, 2, '#ffe066');
        r.fillRect(hx + 9, hy - 1, 2, 2, '#ffe066');
      }
    });
    return;
  }

  // --- Küçük aksilikler ---
  if (scene.key === 'mishap_spill' && scene.phase !== 'gather') {
    const left = scene.propState.itemsLeft ?? 5;
    const basket = getFestivalProp('basket');
    if (basket) {
      queue.addImage(ay - 1, basket.sprite, Math.round(ax - 11), Math.round(ay - 5));
    }
    if (left > 0) {
      const offsets = [[-4, -2], [3, 0], [-1, 4], [7, -3], [5, 4]];
      queue.addCall(ay + 0.5, (r) => {
        for (let i = 0; i < left && i < offsets.length; i++) {
          const [ox, oy] = offsets[i];
          r.fillRect(ax + ox - 1, ay + oy - 1, 5, 4, '#1b1423');
          r.fillRect(ax + ox, ay + oy, 3, 2, i % 2 === 0 ? '#e63946' : '#f4a261');
          r.fillRect(ax + ox + 1, ay + oy - 1, 1, 1, '#52b788');
        }
      });
    }
    return;
  }

  if (scene.key === 'mishap_cat_stuck' && scene.phase !== 'gather') {
    const cat = scene.animalId ? (world.state?.animals ?? []).find((a) => a.id === scene.animalId) : null;
    if (cat && (cat._mahalleYOffset ?? 0) > 4) {
      // Yüksekteki kedinin hemen yanında (üstünü kapatmadan) parlak "!" işareti
      queue.addCall(cat.y + 24, (r) => {
        const cx = Math.round(cat.x) + 10;
        const cy = Math.round(cat.y - (cat._mahalleYOffset ?? 0) - 10);
        const pulse = Math.sin(time * 6) > 0 ? 1 : 0;
        r.fillRect(cx - 1, cy - 1 - pulse, 4, 10, '#1b1423');
        r.fillRect(cx, cy - pulse, 2, 5, '#ffd166');
        r.fillRect(cx, cy + 6 - pulse, 2, 2, '#ffd166');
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
      queue.addCall(ey - 0.5, (r) => {
        const dir = scene.propState.animalFacing === 'left' ? 5 : -5;
        const u = (time * 5) % 1;
        r.fillRect(Math.round(ex + dir + dir * u * 0.4), Math.round(ey - 1 - u * 3), 2, 2, 'rgba(235, 222, 188, 0.85)');
      });
    }
    return;
  }

  if (scene.key === 'mishap_laundry_rain') {
    const left = scene.propState.laundryLeft ?? 3;
    queue.addCall(ay + 1, (r) => {
      r.fillRect(ax - 15, ay - 16, 2, 16, '#5c3a21');
      r.fillRect(ax + 13, ay - 16, 2, 16, '#5c3a21');
      r.fillRect(ax - 13, ay - 14, 26, 1, '#fff8e7');
      const cols = ['#e63946', '#ffd166', '#4ea8de'];
      for (let i = 0; i < left; i++) {
        const sway = Math.round(Math.sin(time * 7 + i) * 1.5);
        const gx = ax - 10 + i * 8 + sway;
        r.fillRect(gx - 1, ay - 13, 7, 8, '#1b1423');
        r.fillRect(gx, ay - 12, 5, 6, cols[i % cols.length]);
      }
    });
    return;
  }

  if (scene.key === 'mishap_wind_hat' && scene.propState.hatVisible) {
    // Havada belirgin büyük hasır şapka + kırmızı kurdele + yer gölgesi + parlak rüzgâr çizgileri
    const hx = Math.round(scene.propState.hatX ?? ax);
    const hy = Math.round((scene.propState.hatY ?? ay) - 10);
    queue.addCall(ay + 16, (r) => {
      // Yer gölgesi (havada uçtuğu hemen anlaşılsın)
      r.fillRect(hx - 4, Math.round(scene.propState.hatY ?? ay) + 4, 8, 2, 'rgba(20, 18, 28, 0.35)');
      // Rüzgâr çizgileri (koyu gölgeli parlak beyaz)
      r.fillRect(hx - 15, hy - 2, 8, 2, 'rgba(27, 20, 35, 0.35)');
      r.fillRect(hx - 15, hy - 2, 8, 1, 'rgba(255, 255, 255, 0.92)');
      r.fillRect(hx - 19, hy + 2, 10, 2, 'rgba(27, 20, 35, 0.35)');
      r.fillRect(hx - 19, hy + 2, 10, 1, 'rgba(240, 248, 255, 0.85)');
      // Belirgin hasır şapka (14x7, koyu konturlu, kırmızı kurdeleli)
      r.fillRect(hx - 7, hy + 1, 14, 3, '#1b1423');
      r.fillRect(hx - 5, hy - 4, 10, 6, '#1b1423');
      r.fillRect(hx - 6, hy + 2, 12, 1, '#f4d35e');
      r.fillRect(hx - 4, hy - 3, 8, 4, '#f7dc79');
      r.fillRect(hx - 4, hy, 8, 1, '#e63946');
    });
    return;
  }

  if (scene.key === 'mishap_same_bench' && scene.phase !== 'gather') {
    // Bankı paylaşan iki komşunun ortasında sıcak küçük parıltı
    const mx = ax + 8;
    const my = ay - 16;
    queue.addCall(ay + 12, (r) => {
      const p = Math.sin(time * 4 + scene.id) > 0 ? 1 : 0;
      r.fillRect(mx - 1, my - p, 2, 2, '#ffd166');
      r.fillRect(mx - 3, my + 2 - p, 1, 1, '#fff8e7');
      r.fillRect(mx + 2, my + 2 - p, 1, 1, '#fff8e7');
    });
  }
}
