// (54.2) Ateş başında dostluk halkası: herkes ateşin çevresinde omuz omuza ağır ağır sallanır, çiftler birbirine sokulur; bir yaşlı masal
// anlatır, çocuklar yere oturup dinler.
import { SCENE_RULES, SCENE_LABELS } from '../../data/festivalScenes.js';
import { ringGap } from '../SceneGeometry.js';
import { elderVoice } from '../FestivalGames.js';
import { T, claim } from './common.js';

const R = SCENE_RULES.fireside;
const L = SCENE_LABELS.fireside;

export const fireside = {
  crowd: 'swayer',

  setUp(sys, run, stage, { main, here }) {
    const { box, venue } = stage;
    // Ateşin karosu: kamp ateşiyse kendisi, değilse meydanın önündeki şölen ateşi (FestivalEffects / FairDecor aynı yere çizer)
    const fire = venue.type === 'campfire' ? { x: box.x, y: box.y } : { x: Math.floor(box.x + (box.w - 1) / 2), y: box.y + box.h };
    const px = venue.type === 'campfire' ? box.x * T + 8 : (box.x + box.w / 2) * T;
    stage.focus = { x: px, y: fire.y * T + 10 };
    if (venue.type !== 'campfire') claim(stage, [fire, { x: fire.x + 1, y: fire.y }].slice(0, box.w % 2 ? 1 : 2));
    const cx = px / T - 0.5;
    const d = (t) => ringGap({ x: cx, y: fire.y }, t, 0.6);
    stage.seat = { fits: () => true, cost: (t) => d(t) * 1.5 + t.walk * 0.05, spread: 0 };
    stage.fireTile = { x: cx, y: fire.y };
    this.gather(sys, stage, main.filter(here));
  },

  /** Sonradan gelenler (ve kayıttan dönenler) de yerini bulur: masalcı, dinleyen çocuklar, birbirine sokulan çiftler. */
  turn(sys, run, stage) {
    const now = sys.state.totalMinutes;
    if (now < (stage.gatherAt ?? 0)) return;
    stage.gatherAt = now + 6;
    this.gather(sys, stage, [...sys.parts].filter(([, p]) => p.role === 'swayer' && p.on).map(([id]) => sys.world.getCharacter(id)));
  },

  gather(sys, stage, people) {
    const { book, zone, fireTile: f } = stage;
    const d = (t) => stage.seat.cost(t);
    const seat = (c, part) => {
      const old = sys.parts.get(c.id);
      if (old?.spot) book.drop(old.spot.x, old.spot.y);
      sys.parts.set(c.id, { ...(old?.on ? { on: true, since: 0, real: 0 } : {}), ...part });
      seated.add(c);
    };
    const seated = new Set();
    if (!stage.teller || !sys.parts.has(stage.teller.id)) {
      const voice = elderVoice(sys.state, people);
      const spot = voice ? book.pick(zone, (t) => t.y >= f.y - 1 && Math.abs(t.x - f.x) >= R.near && Math.abs(t.x - f.x) < 6, (t) => d(t) + Math.abs(t.y - f.y) * 0.6) : null;
      stage.teller = spot ? { id: voice.id, spot } : null;
      if (spot) seat(voice, { role: 'teller', spot });
    }
    if (stage.teller) {
      const { spot } = stage.teller;
      const near = (t) => Math.hypot(t.x - spot.x, t.y - spot.y);
      let n = [...sys.parts.values()].filter((p) => p.role === 'listener').length;
      for (const c of people) {
        if (!c.isChild || seated.has(c) || n >= R.listeners) continue;
        const at = book.pick(zone, (t) => near(t) < 3.2 && t.y >= spot.y, (t) => near(t) - (t.y > spot.y ? 0.4 : 0));
        if (!at) break;
        seat(c, { role: 'listener', spot: at, look: { x: spot.x * T + 8, y: spot.y * T + 8 } });
        n++;
      }
    }
    // Çiftler yan yana iki karoda
    for (const a of people) {
      const b = a.partnerId === null ? null : people.find((o) => o.id === a.partnerId && o.partnerId === a.id);
      if (!b || a.id > b.id || seated.has(a) || seated.has(b)) continue;
      const block = book.pickBlock(zone, 2, 1, (t) => d(t) + Math.hypot(t.x - a.tileX, t.y - a.tileY) * 0.05);
      if (!block) break;
      seat(a, { role: 'couple', side: 0, mate: b.id, spot: { x: block.x, y: block.y } });
      seat(b, { role: 'couple', side: 1, mate: a.id, spot: { x: block.x + 1, y: block.y } });
    }
  },

  play(sys, c, part, stage) {
    const { t } = stage.info;
    const bye = t >= SCENE_RULES.pairs.farewell + 0.03;
    switch (part.role) {
      case 'teller': {
        const telling = t > R.tale[0] && t < R.tale[1];
        sys.stand(c, part, stage, bye ? 'wave' : telling ? (Math.floor((part.real ?? 0) / 2) % 3 === 1 ? 'give' : 'hold') : 'sway', telling ? L.teller : L.sway);
        if (c.gesture) c.facing = 'down';
        return true;
      }
      case 'listener': {
        const telling = t > R.tale[0] - 0.05 && t < R.tale[1];
        sys.stand(c, part, stage, bye ? 'wave' : 'clap', telling ? L.listen : L.sway);
        if (c.gesture && telling) {
          c.gesture = null;
          c.pose = 'sit'; // yere oturur
        }
        return true;
      }
      case 'couple': {
        const mate = sys.parts.get(part.mate);
        const other = sys.world.getCharacter(part.mate);
        if (!other || mate?.role !== 'couple') {
          part.role = 'swayer';
          return this.play(sys, c, part, stage);
        }
        const at = sys.world.standPoint(part.spot.x, part.spot.y);
        c.activityLabel = L.pair.replace('{name}', other.name);
        c.gesture = null;
        if (!sys.walk(c, part, { x: at.x + (part.side ? -R.lean : R.lean), y: at.y }, part.spot)) return true;
        c.pose = 'gather';
        c.facing = 'down';
        c.gesture = bye ? 'wave' : part.side ? 'snugL' : 'snugR';
        return true;
      }
      case 'swayer':
        sys.stand(c, part, stage, bye ? 'wave' : 'sway', bye ? SCENE_LABELS.pairs.bye : L.sway);
        // Ateşin önündekiler ateşe, arkadakiler ve yanlardakiler bize yakın döner: yüzler görünsün
        if (c.gesture && !bye) c.facing = part.spot && part.spot.y * T > stage.focus.y + 4 ? 'up' : 'down';
        return true;
      default:
        return false;
    }
  },

  tags(sys, c, part, stage) {
    return part.role === 'teller' && stage.info.t > R.tale[0] && stage.info.t < R.tale[1] ? ['teller'] : [];
  },
  urgent: (sys, stage) => (stage.teller && stage.info.t > R.tale[0] && stage.info.t < R.tale[1] && sys.state.totalMinutes >= (stage.taleAt ?? 0) ? [[stage.teller.id, 'teller']] : []),
};
