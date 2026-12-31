// (57) Kararların haritadaki çizimi: süren anın eşyaları, yolcuların arabaları ve birkaç gün kalan izler. Yalnızca okur ve çizer; karo kaplamaz.
import { getEchoSprite, isFlatEcho, echoLight, getBraceSprite, getStakeSprite } from '../art/sprites/echoProps.js';
import { getStoolSprite } from '../art/ui/index.js';

const LIGHT = [255, 190, 110];

function queueProp(queue, kind, x, y, time, back = 0) {
  const sprite = getEchoSprite(kind, time);
  if (!sprite) return;
  const flat = isFlatEcho(kind);
  // Yere yatık iz kimsenin önüne geçmez
  queue.addImage(flat ? y - 26 : y - 1 - back, sprite, Math.round(x - sprite.width / 2), Math.round(y - sprite.height + (flat ? sprite.height / 2 - 4 : 1)), flat);
}

/** Süren anlar ve izler derinlik kuyruğuna girer. */
export function queueEchoes(queue, echo, world, time) {
  for (const t of echo.traces) {
    if (t.brace) {
      const w = t.b.width - 6;
      queue.addImage(t.b.sortY + 0.3, getBraceSprite(t.brace, w), t.b.x + 3, t.b.y + t.b.height - 17);
    } else if (t.stakes) {
      const w = t.b.width + 6;
      queue.addImage(t.b.y + t.b.height + 1, getStakeSprite(w), t.b.x - 3, t.b.y + t.b.height - 15);
      queue.addImage(t.b.y + 2, getStakeSprite(w), t.b.x - 3, t.b.y - 13);
    } else if (!t.tx || !world.map.inBounds(t.tx, t.ty) || world.map.getOccupant(t.tx, t.ty) === 0 || world.map.isWalkable(t.tx, t.ty)) queueProp(queue, t.kind, t.x, t.y, time);
  }
  for (const s of echo.scenes) {
    if (s.phase !== 'go') for (const p of s.props) queueProp(queue, p.kind, p.x, p.y, time, p.kind === 'stage' || p.kind === 'smallStage' ? 6 : 0);
    for (const g of s.guests) {
      if (!g.cart || g.gone) continue;
      const cart = getEchoSprite(g.cart.kind, time, g.cart.left);
      queue.addImage(g.cart.y, cart, Math.round(g.cart.x - cart.width / 2), Math.round(g.cart.y - cart.height + 2));
    }
    // Oturan yolcunun ve sakinin altında küçük tabure
    for (const r of [...s.guests, ...s.folk]) if (r.c?.visible && r.c.pose === 'sit' && !r.gone) queue.addImage(r.c.sortY - 0.1, getStoolSprite(), Math.round(r.c.x) - 4, Math.round(r.c.y) - 4);
  }
}

/** Ateş, meşale ve sahne ışıkları (gece). */
export function collectEchoLights(lights, echo, hour) {
  if (hour >= 6.5 && hour < 17.5) return;
  const put = (kind, x, y) => { const radius = echoLight(kind); if (radius) lights.push({ x, y: y - 12, radius, color: LIGHT, intensity: 0.75, glow: 0.18 }); };
  for (const t of echo.traces) if (t.kind) put(t.kind, t.x, t.y);
  for (const s of echo.scenes) if (s.phase !== 'go') for (const p of s.props) put(p.kind, p.x, p.y);
}
