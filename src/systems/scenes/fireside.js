// (54.2) Ateş başında dostluk halkası: herkes ateşin çevresinde omuz omuza ağır ağır sallanır, çiftler birbirine sokulur; bir yaşlı masal
// anlatır, çocuklar yere oturup dinler.
import { SCENE_RULES, SCENE_LABELS } from '../../data/festivalScenes.js';
import { ringGap } from '../SceneGeometry.js';
import { elderVoice } from '../FestivalGames.js';
import { T, claim, freeIn } from './common.js';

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
    const people = main.filter(here);
    const voice = elderVoice(sys.state, people);
    const seated = new Set();
    if (voice) {
      const spot = stage.book.pick(stage.zone, (t) => t.y >= fire.y - 1 && Math.abs(t.x - cx) >= R.near && Math.abs(t.x - cx) < 6, (t) => d(t) * 1.2 + Math.abs(t.y - fire.y) * 0.6);
      if (spot) {
        stage.teller = { id: voice.id, spot };
        sys.parts.set(voice.id, { role: 'teller', spot });
        seated.add(voice);
        const kids = people.filter((c) => c.isChild && c !== voice).slice(0, R.listeners);
        for (const c of kids) {
          const at = stage.book.pick(stage.zone, (t) => Math.hypot(t.x - spot.x, t.y - spot.y) < 3.2 && t.y >= spot.y, (t) => Math.hypot(t.x - spot.x, t.y - spot.y) - (t.y > spot.y ? 0.4 : 0));
          if (!at) break;
          sys.parts.set(c.id, { role: 'listener', spot: at, look: { x: spot.x * T + 8, y: spot.y * T + 8 } });
          seated.add(c);
        }
      }
    }
    // Çiftler yan yana iki karoda
    for (const a of people) {
      const b = a.partnerId === null ? null : people.find((o) => o.id === a.partnerId && o.partnerId === a.id);
      if (!b || a.id > b.id || seated.has(a) || seated.has(b)) continue;
      const block = stage.book.pickBlock(stage.zone, 2, 1, (t) => stage.seat.cost(t) + Math.hypot(t.x - a.tileX, t.y - a.tileY) * 0.05);
      if (!block) break;
      [a, b].forEach((c, side) => { sys.parts.set(c.id, { role: 'couple', side, mate: [b, a][side].id, spot: { x: block.x + side, y: block.y } }); seated.add(c); });
    }
    void freeIn;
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
