// (53, 54.0'da ayrıldı) Sahnenin sözleri: sırayla, seyrek ve söyleyenin huyuna uygun. Kurallar FestivalScene.js (speaks, lineOrder), metinler
// data/festivalScenes.js.
import { SCENES, SCENE_RULES as R, SCENE_LINES, familyOf } from '../../data/festivalScenes.js';
import { gestureClock } from '../../rendering/Gestures.js';
import { yearInfo } from '../Yearbook.js';
import { speaks, lineOrder } from '../FestivalScene.js';
import { STAGES } from './index.js';

const ASIDE = new Set(['sad', 'tired', 'still', 'grumpy']);

/** Sıradaki söz: gerçek saniyeyle aralıklı; o perdede söylenmemiş, uygun bir söyleyeni olan ilk söz. Söyleyen en uzun süredir susandır. */
export function talk(sys, run, stage, tick) {
  const { act } = stage.info;
  const key = STAGES[act.stage].lineKey?.(stage) ?? act.key;
  const lines = SCENE_LINES[key];
  if (!SCENES[run.k].big || !lines || stage.quiet?.(stage.info.t)) return; // sessiz an: kimse konuşmaz
  sys.speechAt -= tick.dtSeconds;
  const S = R.speech;
  const said = run.said[1];
  const urgent = urgentTags(sys, stage);
  if (sys.speechAt > 0 && !urgent.size) return;
  const actors = [];
  let talking = 0;
  for (const [id, part] of sys.parts) {
    const c = sys.world.getCharacter(id);
    if (!c || !part.on || !c.visible) continue;
    if (c.speech) talking++;
    else actors.push({ c, part });
  }
  if (talking >= S.max) return;
  for (const i of lineOrder(key, yearInfo(sys.state).year)) {
    if (said.includes(i)) continue;
    const line = lines[i];
    if (line.after && !(act.contest ? run.star : stage.info.t > R.pairs.slowFrom)) continue;
    if (sys.speechAt > 0 && !line.now) continue;
    let pick = null;
    for (const { c, part } of actors) {
      if (gestureClock.t - (sys.spokeAt.get(c.id) ?? -99) < S.rest) continue;
      const partner = partnerHere(sys, c, part);
      const tags = tagsOf(sys, c, part, run, stage, urgent);
      if (!speaks(line.who, c, { role: part.role, tags, partner })) continue;
      const wait = sys.spokeAt.get(c.id) ?? -99;
      if (!pick || wait < pick.wait || (wait === pick.wait && c.id < pick.c.id)) pick = { c, wait, partner };
    }
    if (!pick) continue;
    const name = line.who === 'inviter' ? stage.invite?.name : pick.partner?.name;
    pick.c.speech = { text: line.text.replace('{name}', name ?? ''), at: -1, duration: S.seconds, scene: true };
    sys.spokeAt.set(pick.c.id, gestureClock.t);
    said.push(i);
    sys.speechAt = S.every;
    if (line.who === 'inviter') stage.invite = null;
    if (line.who === 'joiner') stage.joiner = 0;
    if (line.now) stage.taleAt = sys.state.totalMinutes + 12; // masalın cümleleri ardı ardına gelmesin
    return;
  }
  sys.speechAt = S.every / 2;
}

export function partnerHere(sys, c, part) {
  if (part.pair) {
    const o = sys.world.getCharacter(part.side ? part.pair.a : part.pair.b);
    return o && c.partnerId === o.id ? o : null;
  }
  const o = c.partnerId !== null ? sys.world.getCharacter(c.partnerId) : null;
  return o && sys.parts.get(o.id)?.on && Math.hypot(o.x - c.x, o.y - c.y) < 48 ? o : null;
}

/** O an söylenmesi gereken sözler: barışma, nazik ret, dansa davet. */
export function urgentTags(sys, stage) {
  const out = new Map();
  for (const p of stage.pairs) {
    if (p.peace && !p.gone && p.both > 0) out.set(p.refused ? p.b : p.a, p.refused ? 'refuse' : 'peace');
  }
  if (stage.invite) out.set(stage.invite.host, 'inviter');
  if (stage.joiner && sys.parts.has(stage.joiner)) out.set(stage.joiner, 'joiner'); // (54.0) söylenerek katılan huysuz
  for (const [id, tag] of STAGES[stage.info.act.stage].urgent?.(sys, stage) ?? []) out.set(id, tag);
  return out;
}

export function tagsOf(sys, c, part, run, stage, urgent) {
  const tags = new Set();
  if (urgent.has(c.id)) tags.add(urgent.get(c.id));
  if (run.star?.id === c.id) tags.add('star');
  if (part.role === 'lead') tags.add('lead');
  for (const t of STAGES[stage.info.act.stage].tags?.(sys, c, part, stage, run) ?? []) tags.add(t);
  if (familyOf(run.k) !== 'blossom' && !ASIDE.has(part.role) && (c.traits.includes('cheerful') || c.traits.includes('socialButterfly') || c.quirk === 'festive')) tags.add('cheerful');
  if (part.racer) tags.add('racer');
  if (part.pair && !part.pair.dancing && part.side === 0 && part.there && !part.pair.peace) tags.add('giver');
  return tags;
}
