// (30.3) c.grumble = { text, at, duration }: Homurdanan / Kırgın sakinin yakınması (DiscontentSystem); c.speech yoksa aynı balonla çizilir.
// (25.2) Konuşma baloncukları: usta / çırak (ve bilge) sözlerini karakterin başının üstünde küçük bir metin balonu olarak
// ekran koordinatında çizer. c.speech = { text, at, duration, remaining? }. İkon balonundan (c.bubble) ayrı bir katmandır.
// (27.1) Süre simülasyonda düşer: updateSpeechBubbles() TownScene.update'te her adımda (tick.dtSeconds) çağrılır ve biten
// sözü siler; drawSpeechBubbles() SALT OKUNUR çizimdir. Böylece çizim açık da olsa kapalı da (başsız simülasyon) sözler aynı
// adımda biter ve sözün bitişine bakan üreteçlerin (seed + 32 / 33 / 34 ...) sırası çizime bağlı kaymaz.
// (27.3) Balon genişliği her karede ctx.measureText ile ölçülmez: sözün ilk çiziminde bir kez ölçülüp s.width'e yazılır
// (metin değişirse yeniden). Söz kayda girmez; başsız simülasyonda hiç ölçülmez.
import { getAnyIconSprite } from '../art/ui/index.js';
import { CANVAS_FONT } from '../data/fonts.js';
import { speechRank } from './BubbleLayout.js'; // (53)
import { canvasFont, canvasFontVersion } from './CanvasFont.js'; // (49.0)

const FONT = canvasFont(CANVAS_FONT.bubblePx);
const PAD_X = 5;
const HEIGHT = 18;
const ICON_SCALE = 2; // (29.8) metin balonunun ucundaki ikon

/** Sözün kalan süresi (sn): ilk güncellemede duration'dan başlar. */
function remainingOf(s) {
  return Number.isFinite(s.remaining) ? s.remaining : Number.isFinite(s.duration) ? s.duration : 0;
}

/**
 * (27.1) Saf simülasyon adımı: her listedeki karakterin sözü dtSeconds kadar eskir, süresi dolan söz silinir.
 * Görünmez karakterin sözü de eskir (çizilmez ama süresi işler). Rastgelelik kullanmaz.
 */
export function updateSpeechBubbles(characters, guests, dtSeconds, travelers = null) {
  const dt = Number.isFinite(dtSeconds) && dtSeconds > 0 ? dtSeconds : 0;
  for (const list of [characters, guests, travelers]) {
    if (!list) continue;
    for (const c of list) {
      const s = c.speech;
      if (s) {
        const left = remainingOf(s) - dt;
        if (left <= 0) c.speech = null;
        else s.remaining = left;
      }
      // (30.3) homurdanma sözü ayrı alanda yaşar (c.speech'e bakan üreteçlerin sırası değişmesin); yalnızca söz yokken çizilir
      const g = c.grumble;
      if (g) {
        const left = remainingOf(g) - dt;
        if (left <= 0) c.grumble = null;
        else g.remaining = left;
      }
    }
  }
}

/**
 * Salt okunur çizim: sözlerin metnine ve süresine dokunmaz (yalnızca genişlik önbelleği s.width / s.widthText yazılır).
 * (29.8) İkon balonu (c.bubble) aynı anda varsa ikon, metin balonunun sol ucunda tek balon olarak çizilir (üst üste binmez).
 * budget: { left } paylaşılan balon bütçesi (verilmezse sınırsız); selectedId + phase: 0 hepsi, 1 yalnızca seçili sakin, 2 seçili dışındakiler
 * (öncelik: seçili sakin, sonra konuşma, sonra düşünce). (53) budget.layout varsa (BubbleLayout) ekran dışı sözler elenir, kalabalıkta en çok
 * birkaç söz birbirini örtmeden dizilir. Bütçe konuşma balonu başına bir düşer.
 */
const ordered = []; // (55) kare başına yeni dizi ayırmadan merkeze yakınlık sırası

export function drawSpeechBubbles(renderer, camera, characters, budget = null, selectedId = null, phase = 0) {
  const ctx = renderer.ctx;
  const layout = budget?.layout ?? null; // (53) kalabalık düzeni (oyun içinde hep var)
  const prioIds = budget?.priorityIds ?? null; // (55) seçili sakinin konuştuğu kişi(ler)
  const isPrio = (id) => id === selectedId || (prioIds && prioIds.includes(id));
  ctx.save();
  ctx.font = FONT;
  ctx.textBaseline = 'middle';
  const z = camera.zoom;
  const cxMid = layout ? layout.width * 0.5 : 640;
  const cyMid = layout ? layout.height * 0.5 : 400;
  let list = characters;
  if (layout && phase !== 1 && characters.length > 1) {
    // (55) ekranın ortasına yakın olanlar öncelikli; aynı dizi yeniden kullanılır
    ordered.length = 0;
    for (let i = 0; i < characters.length; i++) {
      const c = characters[i];
      if (!c.visible || !(c.speech ?? c.grumble)) continue;
      if (phase === 2 && isPrio(c.id)) continue;
      ordered.push(c);
    }
    ordered.sort((a, b) => {
      const da = Math.abs((a.x - camera.x) * z - cxMid) + Math.abs((a.y - camera.y) * z - cyMid);
      const db = Math.abs((b.x - camera.x) * z - cxMid) + Math.abs((b.y - camera.y) * z - cyMid);
      return da - db;
    });
    list = ordered;
  }
  const ranks = layout && phase !== 1 ? 4 : 1;
  for (let rank = 0; rank < ranks; rank++) {
    for (const c of list) {
      const s = c.speech ?? c.grumble ?? null; // (30.3) homurdanma: süren söz yoksa
      if (!s || !c.visible) continue;
      if (phase === 1 && !isPrio(c.id)) continue;
      if (phase === 2 && isPrio(c.id)) continue;
      if (ranks > 1 && (s.frame === budget.frame || speechRank(c, s) !== rank)) continue;
      const left = remainingOf(s);
      if (!(left > 0)) continue;
      const icon = c.bubble ? getAnyIconSprite(c.bubble.icon) : null;
      const sx = Math.round((c.x - camera.x) * z);
      const sy = Math.round((c.y - c.spriteHeight - (c.bubble && !icon ? 12 : 2) - camera.y) * z);
      if (layout) {
        // (53) ekran dışındaki söz bütçe harcamaz; kalabalıkta sınır dolunca yenisi bekler
        s.frame = budget.frame;
        if (!layout.onScreen(sx, sy) || (phase !== 1 && layout.shown >= layout.limit)) {
          s.shown = false;
          continue;
        }
      }
      if (budget && budget.left <= 0) continue;
      if (s.widthText !== s.text || s.widthFont !== canvasFontVersion() || !(s.width > 0)) {
        s.width = Math.ceil(ctx.measureText(s.text).width) + PAD_X * 2;
        s.widthText = s.text;
        s.widthFont = canvasFontVersion(); // (49.0) yazı tipi sonradan yüklenirse yeniden ölçülür
      }
      const t = Math.max(0, s.duration - left);
      const lead = icon ? icon.width * ICON_SCALE + 3 : 0;
      const w = s.width + lead;
      const base = sy - HEIGHT - 4;
      let x = sx - Math.round(w / 2);
      let y = base;
      if (layout) {
        s.shown = layout.place(s, sx, base, w, HEIGHT);
        if (!s.shown) continue;
        x = layout.x;
        y = layout.y;
      }
      if (budget) budget.left--;
      y -= Math.round(Math.min(1, t / 0.15) * 2);
      const tip = Math.max(x + 4, Math.min(x + w - 4, sx)); // kayan balonun ucu konuşana en yakın yerde
      ctx.globalAlpha = left < 0.4 ? Math.max(0, left / 0.4) : 1;
      ctx.fillStyle = '#1b1423';
      ctx.fillRect(x - 1, y - 1, w + 2, HEIGHT + 2);
      if (y < base - HEIGHT / 2) ctx.fillRect(tip - 1, y + HEIGHT, 2, base - y); // üst sıradaki sözü konuşana bağlayan ince çizgi
      ctx.fillStyle = '#fff8e7';
      ctx.fillRect(x, y, w, HEIGHT);
      ctx.fillRect(tip - 2, y + HEIGHT, 4, 2);
      ctx.fillStyle = '#1b1423';
      ctx.fillRect(tip - 1, y + HEIGHT + 2, 2, 2);
      if (icon) ctx.drawImage(icon, x + PAD_X - 1, y + Math.round((HEIGHT - icon.height * ICON_SCALE) / 2), icon.width * ICON_SCALE, icon.height * ICON_SCALE);
      ctx.fillStyle = '#3a2a1f';
      ctx.fillText(s.text, x + PAD_X + lead, y + HEIGHT / 2 + 1);
    }
  }
  ctx.restore();
}
