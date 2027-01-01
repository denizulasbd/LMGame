// (57) Sözün Ağırlığı SAF kuralları: durum değiştirmez, zar çekmez. Görüşlerin seçimi, dönüşün vadesi, metin yer tutucuları, sohbet konusu ve
// kayıt temizliği burada; haritadaki an ve etkiler EchoSystem'dedir.
//   state.echoes = { q: [karar], day?: son dönüşün günü, live?: süren an { i, b, e } }
//   karar = { k, o, d (gün), u (vade günü), w?, w2? (kişiler), n?: [ad, ad2, köpek], p?: [x, y] izin yeri, b?: [yapı kimlikleri],
//             v?: [[kimlik, 1 | -1]] görüşü dinlenenler / dinlenmeyenler, h?: 1 (fırtına ya da kurt zarar verdi), hd?: zarar günü,
//             f?: 1 kayıp çocuk bulundu, r?: dönüş günü, x?: 'neden' (iptal), y?: ikinci seçim, p2?: [x, y] dönüşün izi, m?: giden ustanın künyesi }
import { ECHO as R, ECHO_TEXT } from '../data/echoes.js';
import { ECHO_SCENES } from '../data/echoScenes.js';
import { ECHO_RETURNS } from '../data/echoReturns.js';
import { ECHO_VIEWS, ECHO_WISHES } from '../data/echoViews.js';
import { DILEMMAS } from '../data/dilemmas.js';
import { TRAITS } from '../data/characters.js';
import { SKILLS } from '../data/skills.js';
import { isRainActive } from '../data/weather.js';
import { genitive, dative, accusative, ablative, clitic } from '../utils/turkish.js';
import { getFriendship, isFamily } from './Friendship.js';
import { primarySkill } from './SkillSystem.js';
import { foodSupply } from './TownStatus.js';
import { fillNames } from './Midgame.js';
import { sanitizeTroubles } from './TroubleSave.js';
import { TROUBLE, TROUBLES } from '../data/troubles.js';
import { TROUBLE_SCENES, TROUBLE_RETURNS, TROUBLE_TALK_KID } from '../data/troubleStory.js';

// (57.1) Komşu dertlerinin cevapları da aynı düzende yaşar; ters giden seçimin anahtarı '~' ile biter (z: 1)
const SCENES = { ...ECHO_SCENES, ...TROUBLE_SCENES };
const RETURNS = { ...ECHO_RETURNS, ...TROUBLE_RETURNS };
export const keyOf = (e) => `${e.k}.${e.o}${e.z ? '~' : ''}`;
export const sceneOf = (e) => SCENES[keyOf(e)] ?? null;
export const returnOf = (e) => RETURNS[keyOf(e)] ?? null;
/** Dönüşün bugünkü hâli: kasabada genç yoksa gençlere dair parçalar değişir (def.noYouth). */
export function returnFor(state, e) {
  const def = returnOf(e);
  // (57.1) borç: kesesi kadar öder; iki işi deneme: seçtiği iş belliyse onu söyler
  if (def?.part) { const paid = loanPaid(state, e); return paid >= TROUBLE.loan ? def : { ...def, ...(paid > 0 ? def.part : def.none) }; }
  // (57.1) sevgi derdi: ikili bu arada sevgili olduysa dönüş bunu söyler
  if (def?.paired && Number.isInteger(e.w2) && byId(state, e.w)?.partnerId === e.w2) return { ...def, now: def.paired.now, scene: { ...def.scene, say: def.paired.say } };
  if (def?.noPick && !e.n?.[2]) return { ...def, ...def.noPick };
  if (def?.alone && !hasYoung(state)) return { ...def, ...def.alone };
  if (!def?.noYouth || state.characters.some(isYoung)) return def;
  const { folk, say, ...rest } = def.noYouth;
  return { ...def, ...rest, scene: { ...def.scene, say, folk: def.scene.folk.map((f, i) => folk[i] ?? f) } };
}
/** (57.1) Borcun ödenen kısmı: ödendiyse kayıttaki tutar, ödenmediyse kesesinin yettiği. */
export const loanPaid = (state, e) => (e.y !== undefined ? Number(e.y) || 0 : Math.max(0, Math.min(TROUBLE.loan, byId(state, e.w)?.coins ?? 0)));
/** (57.1) Dinleyebilecek genç ya da çocuk var mı? (emeklinin masalı ve dersi) */
export const hasYoung = (state) => state.characters.some((c) => !c.role && !c.away && (c.isChild || isYoung(c)));
export const isYoung = (c) => !c.role && !c.isChild && !c.away && (c.lifeStage === 'youth' || c.age <= R.youthAge);
export const isEchoDilemma = (id) => R.dilemmas.includes(id);
export const echoesOf = (state) => state.echoes?.q ?? [];
const byId = (state, id) => (Number.isInteger(id) ? state.characters.find((c) => c.id === id) ?? null : null);
export const parentsOf = (state, child) => (child?.parentIds ?? []).map((id) => byId(state, id)).filter(Boolean);
const has = (c, t) => (c.traits ?? []).includes(t);

// ---------------------------------------------------------------------------------------------------------------- görüşler

// Etiketin puanı: konunun kendisine yakınlık > ailevi durum ve meslek > kişilik > herkes
const TAG_POINTS = { kin: 12, friend: 9, friend2: 9, rival: 6, low: 6, tired: 6, migrant: 6, child: 6, elder: 6, parent: 5, married: 3, youth: 4, any: 1 };
export const VIEW_POINTS = { ...TAG_POINTS, skill: 7, trait: 6, quirk: 6 };

/** Görüşlerin doğruluğu için kasabanın o anki durumu. */
export function viewEnv(state, statuses = []) {
  const head = Math.max(1, state.characters.length);
  const days = foodSupply(state) / head;
  const gold = state.resources.gold ?? 0;
  return {
    full: days >= 6, notLow: days >= 3, low: days < 3, rich: gold >= 200, poor: gold < 80, bread: (state.resources.bread ?? 0) >= 30,
    beds: statuses.some((s) => s.id === 'recruit' && s.ok), dog: (state.animals ?? []).some((a) => a.kind === 'dog'), tower: statuses.some((s) => s.id === 'guards' && s.ok),
  };
}

/** Sakinin görüş etiketleri: Map etiket -> puan. */
export function viewTags(state, c, active = {}) {
  const tags = new Map([['any', VIEW_POINTS.any]]);
  const put = (k) => tags.set(k, Math.max(tags.get(k) ?? 0, VIEW_POINTS[k] ?? 1));
  for (const t of c.traits ?? []) tags.set(t, VIEW_POINTS.trait);
  if (c.quirk) tags.set(c.quirk, VIEW_POINTS.quirk);
  if (c.isChild) return new Map([...tags].filter(([k]) => k === 'animalLover').concat([['child', VIEW_POINTS.child]]));
  const skill = primarySkill(c);
  if (skill && skill.level.level >= 1) tags.set(skill.skill, VIEW_POINTS.skill);
  if (c.lifeStage === 'elder') put('elder');
  if (c.lifeStage === 'youth') put('youth');
  if (c.married) put('married');
  if (state.characters.some((x) => x.isChild && x.parentIds?.includes(c.id))) put('parent');
  if ((c.needs?.fun ?? 60) < 38 || c.mood?.tone === 'negative') put('low');
  if ((c.needs?.energy ?? 80) < 35) put('tired');
  if ((c.memories ?? []).some((m) => m.kind === 'arrival' && /göçmen/.test(m.text ?? ''))) put('migrant');
  const who = byId(state, active.who);
  const who2 = byId(state, active.who2);
  if (who && who !== c) {
    if (who.parentIds?.includes(c.id) || who.partnerId === c.id) put('kin');
    const f = getFriendship(state, c, who);
    if (f >= 40) put('friend');
    if (f <= -10) put('rival');
  }
  if (who2 && who2 !== c && getFriendship(state, c, who2) >= 40) put('friend2');
  return tags;
}

const scoreOf = (entry, tags) => entry.w.reduce((m, k) => Math.max(m, tags.get(k) ?? 0), 0);
// Eşitlikte her kararda başka komşu konuşsun: kişi ve gün karması (zar değil)
const tieOf = (state, c) => ((c.id * 37 + state.time.day * 11) % 23) / 100;

/**
 * Karar penceresinde konuşacak en çok üç sakin: [{ id, o, t, n? }] (n: 1 = karşılanamayan bir seçeneği diliyor). En az iki farklı seçenek.
 */
export function pickViews(state, active, statuses) {
  const def = DILEMMAS[active?.id];
  const bank = ECHO_VIEWS[active?.id];
  if (!def || !bank) return [];
  const env = viewEnv(state, statuses);
  const open = new Set(statuses.filter((s) => s.ok).map((s) => s.id));
  const people = state.characters.filter((c) => !c.role && !c.away && !c.emigrating && c.id !== active.who && c.id !== active.who2);
  const names = { who: byId(state, active.who)?.name, who2: byId(state, active.who2)?.name };
  const spoke = new Set(echoesOf(state).flatMap((e) => (e.v ?? []).map(([id]) => id))); // son kararlarda konuşan sırasını savar
  const all = [];
  for (const c of people) {
    const tags = viewTags(state, c, active);
    bank.forEach((entry, i) => {
      if (!open.has(entry.o) || (entry.if && !env[entry.if])) return;
      const s = scoreOf(entry, tags);
      if (!s) return;
      const text = fillVars(entry.t, names);
      if (!text || text.length > R.views.chars) return;
      all.push({ c, o: entry.o, t: text, i, s: s + tieOf(state, c) - (spoke.has(c.id) && s < 9 ? 3 : 0) });
    });
  }
  all.sort((a, b) => b.s - a.s || a.i - b.i || a.c.id - b.c.id);
  const out = [];
  const take = (fits) => {
    if (out.length >= R.views.max) return;
    const hit = all.find((x) => !out.some((y) => y.c === x.c || y.i === x.i) && fits(x));
    if (hit) out.push(hit);
  };
  take(() => true);
  take((x) => out[0] && x.o !== out[0].o);
  if (out.length >= 2) take((x) => !out.some((y) => y.o === x.o));
  if (out.length === 2) take(() => true);
  const views = out.map((x) => ({ id: x.c.id, o: x.o, t: x.t }));
  // Tek seçenek karşılanabiliyorsa ikinci görüş kapalı seçeneği diler
  if (new Set(views.map((x) => x.o)).size < 2) {
    const shut = def.options.find((o) => !open.has(o.id) && !(o.requires && o.requires !== 'freeBed'));
    const c = people.filter((x) => !x.isChild && !views.some((y) => y.id === x.id)).sort((a, b) => tieOf(state, b) - tieOf(state, a) || a.id - b.id)[0];
    if (shut && c) {
      const label = fillVars(statuses.find((s) => s.id === shut.id)?.label ?? shut.label, names);
      const t = [env.low ? ECHO_WISHES.low : ECHO_WISHES.plain, ECHO_WISHES.plain].map((x) => x.replace('{label}', label)).find((x) => x.length <= R.views.chars);
      if (t) views.splice(1, 0, { id: c.id, o: shut.id, t, n: 1 });
    }
  }
  return views.slice(0, R.views.max);
}

/** Sakin bu seçimi beğenir miydi? Görüşü sorulduysa sözü, yoksa kişiliği belirler (kasabanın o günkü durumu sayılmaz). */
export function likes(state, c, echo) {
  const said = echo.v?.find(([id]) => id === c.id);
  if (said) return said[1] > 0;
  const bank = ECHO_VIEWS[echo.k];
  if (!bank) return true;
  const tags = viewTags(state, c, { who: echo.w, who2: echo.w2 });
  const best = (list) => list.reduce((m, e) => Math.max(m, scoreOf(e, tags)), 0);
  const mine = best(bank.filter((e) => e.o === echo.o));
  const other = best(bank.filter((e) => e.o !== echo.o));
  return mine === other ? c.id % 2 === 0 : mine > other;
}

// ---------------------------------------------------------------------------------------------------------------- metin

const SUFFIX = { gen: genitive, dat: dative, acc: accusative, abl: ablative, da: clitic };

/** {who} / {who2:acc} / {dog:dat} / {town} yer tutucularını doldurur; adı bilinmeyen varsa null. */
export function fillVars(text, vars = {}) {
  let ok = true;
  const out = String(text ?? '').replace(/\{(\w+)(?::(\w+))?\}/g, (_m, key, suffix) => {
    const v = vars[key];
    if (!v) { ok = false; return ''; }
    return suffix ? SUFFIX[suffix](v) : v;
  });
  return ok ? out : null;
}

/** Kararın adları (kişi ayrılsa da kayıttaki ad durur; adı değişen sakinin yeni adı geçer). */
export function varsOf(state, echo) {
  return {
    who: byId(state, echo.w)?.name ?? echo.n?.[0] ?? null,
    who2: byId(state, echo.w2)?.name ?? echo.n?.[1] ?? null,
    dog: echo.n?.[2] ?? null,
    pet: echo.n?.[2] ?? null,
    town: state.townName,
    pick: echo.k === 'path' ? echo.n?.[2] ?? null : null,
    coins: echo.k === 'purse' ? loanPaid(state, echo) : null,
    // Aradan geçen günlerde büyümüş olabilirler
    ...(state.characters.some((c) => c.isChild) ? { kids: 'çocuklar', Kids: 'Çocuklar' } : { kids: 'gençler', Kids: 'Gençler' }),
  };
}

const cap = (s) => (s ? s.charAt(0).toLocaleUpperCase('tr') + s.slice(1) : s);
export const agoOf = (state, echo) => ECHO_TEXT.daysAgo((echo.r ?? state.time.day) - echo.d);

/** Dönüş kartı: "6 gün önce kafileyi doyurmuştun. Bugün ...". now: ikinci seçimin sonucu ya da bugünün olayı. */
export function returnText(state, echo, now = null) {
  const def = returnFor(state, echo);
  const vars = varsOf(state, echo);
  const was = fillVars(def.was, vars);
  const text = now ?? fillVars(echo.h && def.hurt ? def.hurt : def.now, vars) ?? fillVars(def.alt ?? '', vars);
  return was && text ? `${agoOf(state, echo)} ${was}. ${text}` : null;
}

/** Günlük ve Yıllık: karar ile dönüşü tek satırda ("Kuraklık: kova zinciri kurdurmuştun; 6 gün sonra ..."). */
export function returnLine(state, echo, result = null) {
  const def = returnFor(state, echo);
  const vars = varsOf(state, echo);
  const was = fillVars(def.was, vars);
  const text = result ?? fillVars(echo.h && def.hurt ? def.hurt : def.now, vars) ?? fillVars(def.alt ?? '', vars);
  return was && text ? `${cap(was)}; ${echo.r - echo.d} gün sonra: ${text}` : null;
}

// ---------------------------------------------------------------------------------------------------------------- dönüş

/** Vade: kararın günü, kartı ve seçeneğinden kuralla (zar yok) due[0]..due[1] gün sonrası. */
export function dueDay(k, o, day) {
  const [a, b] = R.back.due;
  const h = [...`${k}.${o}`].reduce((s, ch) => (s * 31 + ch.charCodeAt(0)) % 9973, 7);
  return day + a + ((h + day * 3) % (b - a + 1));
}

/** Dönüşün konusu hâlâ geçerli mi? null = geçerli; metin = iptal nedeni. */
export function blockedBy(state, world, echo) {
  const def = returnOf(echo);
  if (!def) return 'tanım yok';
  const usable = (types) => world.buildings.some((b) => types.includes(b.type) && b.functional);
  if (echo.k === 'wolves' && !usable(['sheepFarm'])) return 'ağıl yok';
  if (echo.k === 'drought' && echo.o !== 'buy' && !usable(['garden', 'field'])) return 'bahçe yok';
  for (const need of def.need ?? []) {
    const who = byId(state, echo.w);
    const who2 = byId(state, echo.w2);
    if (need === 'who' && (!who || who.emigrating)) return 'kişi yok';
    if (need === 'who2' && (!who2 || who2.emigrating)) return 'kişi yok';
    if (need === 'gone' && (who || !echo.m)) return 'gitmedi';
    if (need === 'dog' && !(state.animals ?? []).some((a) => a.kind === 'dog' && a.name === echo.n?.[2])) return 'köpek yok';
    if (need === 'kid' && !state.characters.some((c) => (c.isChild || c.lifeStage === 'youth') && !c.away)) return 'çocuk yok';
    if (need === 'parent' && !parentsOf(state, who).length) return 'aile yok';
    if (need === 'soupFor' && !soupTarget(state, echo)) return 'komşu yok';
  }
  return null;
}

/** Çorbanın gideceği komşu: önce hasta, yoksa keyfi en düşük yetişkin. */
export function soupTarget(state, echo) {
  const list = state.characters.filter((c) => !c.role && !c.isChild && !c.away && !c.emigrating && c.id !== echo.w && c.homeId !== null);
  return list.sort((a, b) => Number(Boolean(b.illness)) - Number(Boolean(a.illness)) || a.needs.fun - b.needs.fun || a.id - b.id)[0] ?? null;
}

/** Bugün dönüş için uygun mu (kriz, büyük şenlik, düğün, açık karar)? raidHours: baskın yalnızca bu kadar saat içindeyse engeldir. */
export function townBusy(state, raidHours = Infinity) {
  if (state.dilemma?.active || state.dilemma?.storm) return true;
  if (state.trust?.revolt || state.buildings.some((b) => b.isBurning)) return true;
  if (state.crisis?.raid && !(state.crisis.raid.arriveAt - state.totalMinutes > raidHours * 60)) return true;
  if (state.currentFestival?.day === state.time.day || state.seasonFestival?.stage === 'active' || state.seasonFestival?.stage === 'announced') return true;
  const now = state.totalMinutes;
  if (state.rally && now < state.rally.until) return true;
  if (state.social?.party && now < state.social.party.until) return true;
  if (state.goldenAge?.celebration && now < state.goldenAge.celebration.until) return true;
  return state.weather?.type === 'thunderstorm';
}

/** Kuraklık kartının günleri: kart açıkken ve izi durdukça yağmur gelmez (WeatherSystem). */
export function dryHold(state) {
  if (state.dilemma?.active?.id === 'drought') return true;
  return echoesOf(state).some((e) => e.k === 'drought' && state.time.day <= e.d + (sceneOf(e)?.trace?.d ?? 0));
}

/** Etki kısaltmasını (fx) karar etkisi biçimine açar: DilemmaSystem.apply ve describeOption aynı yazımı okur. */
export function effectOf(fx = {}) {
  const e = {};
  for (const r of ['food', 'wood', 'wool']) if (fx[r]) (e.resources ??= {})[r] = fx[r];
  if (fx.gold) e.gold = fx.gold;
  for (const [k, to] of [['all', 'all'], ['who', 'target'], ['who2', 'target2'], ['parents', 'parentsOfTarget']]) if (fx[k]) (e.loyalty ??= {})[to] = fx[k];
  if (fx.fun) e.fun = fx.fun;
  if (fx.rep) e.reputation = fx.rep;
  if (fx.rel) e.relation = { pair: fx.rel };
  return e;
}

/** İkinci seçimin pencere tanımı (var olan karar penceresi): adlar doldurulmuş, etkiler açılmış. */
export function askDef(state, echo) {
  const def = returnOf(echo);
  if (!def?.ask) return null;
  const vars = varsOf(state, echo);
  const was = fillVars(def.was, vars);
  const text = fillVars(def.ask.text, vars);
  if (!was || !text) return null;
  return {
    id: keyOf(echo), title: def.ask.title, icon: def.ask.icon, text: `${agoOf(state, echo)} ${was}. ${text}`,
    options: def.ask.options.map((o) => ({ ...o, label: fillNames(fillVars(o.label, vars) ?? o.label, vars), result: fillVars(o.result, vars) ?? '', effect: effectOf(o.fx), detail: '' })),
  };
}

// ---------------------------------------------------------------------------------------------------------------- sohbet

/** Karar yaşanırken kasabada mıydı? (sonradan gelen, kararı bilmez) */
export const knows = (c, echo) => !(c.memories ?? []).some((m) => (m.kind === 'arrival' || m.kind === 'birth') && m.day > echo.d);

/** (57.1) Bu derdi bu sakin bilir mi? Ailesi, ev arkadaşı, dostu; özel olmayan dertte anı görenler de. */
export function hears(state, c, echo, secret = false) {
  if (TROUBLES[echo.k]?.opts.find((o) => o.id === echo.o)?.secret) return false; // sır kalan karar konuşulmaz
  if (secret) return confidants(state, echo).has(c.id);
  const close = [echo.w, echo.w2].map((id) => byId(state, id)).filter(Boolean)
    .some((o) => o === c || (o.homeId !== null && o.homeId === c.homeId) || isFamily(c, o) || getFriendship(state, c, o) >= TROUBLE.friend);
  return close || Boolean(echo.s?.includes(c.id));
}

/** (57.1) Özel derdi (aşk, para) bilenler: ikisi, aynı evdeki yetişkinler, her birinin en yakın 1-2 dostu; en çok R.secretMax. */
export function confidants(state, echo) {
  const pair = [echo.w, echo.w2].map((id) => byId(state, id)).filter(Boolean);
  const out = new Set(pair.map((c) => c.id));
  const add = (c) => { if (c && out.size < TROUBLE.secretMax) out.add(c.id); };
  const grown = state.characters.filter((c) => !c.role && !c.isChild && !c.away);
  for (const o of pair) if (o.homeId !== null) for (const c of grown) if (c.homeId === o.homeId) add(c);
  const tops = pair.map((o) => grown.filter((c) => !pair.includes(c) && getFriendship(state, c, o) >= TROUBLE.friend).sort((a, b) => getFriendship(state, b, o) - getFriendship(state, a, o) || a.id - b.id));
  for (let i = 0; i < TROUBLE.secretFriends; i++) for (const list of tops) add(list[i]);
  return out;
}

/**
 * İkisinin konuşabileceği en taze karar: { echo, variant, vars } ya da null. variant: 'refugees.feed|pro|yes' (açan beğendi, dinleyen katılıyor);
 * dönüşten sonra '|back|'. Kişisi ayrılmış / vefat etmiş karar konuşulmaz (şehre giden usta dışında).
 */
export function talkEcho(state, a, b) {
  const day = state.time.day;
  const list = echoesOf(state);
  for (let i = list.length - 1; i >= 0; i--) {
    const e = list[i];
    if (!knows(a, e) || !knows(b, e)) continue;
    const own = TROUBLES[e.k]; // (57.1) komşu derdini yalnızca gören ya da yakını bilir
    if (own && !(hears(state, a, e, own.private) && hears(state, b, e, own.private))) continue;
    if (own && a.isChild && (own.private || !TROUBLE_TALK_KID[e.k])) continue;
    if (day <= e.d) continue; // olan biten daha sürüyor; ertesi gün konuşulur
    const back = Number.isFinite(e.r) && !e.x;
    if (back ? day <= e.r || day - e.r > R.backTalkDays : day - e.d > R.talkDays) continue;
    if (state.dilemma?.storm && e.k === state.dilemma.storm.kind && !back) continue; // sonucu belli olmadan hüküm verilmez
    if (e.k === 'drought' && !back && isRainActive(state.weather)) continue; // yağmur altında kuraklık konuşulmaz
    if (e.k === 'lostChild' && byId(state, e.w)?.away?.lost) continue; // çocuk daha aranıyor
    const gone = keyOf(e) === 'masterOffer.release';
    if (gone && byId(state, e.w)) continue; // daha yolda
    if (!gone && ((Number.isInteger(e.w) && !byId(state, e.w)) || (Number.isInteger(e.w2) && e.k === 'neighborFeud' && !byId(state, e.w2)))) continue;
    if ([e.w, e.w2].includes(a.id) || [e.w, e.w2].includes(b.id)) continue; // konunun kendisi üçüncü ağızdan konuşmaz
    const vars = varsOf(state, e);
    if (a.isChild) return { echo: e, variant: `${e.k}|kid`, vars };
    if (back) return { echo: e, variant: `${keyOf(e)}|back`, vars };
    const mine = likes(state, a, e);
    const yours = b.isChild ? mine : likes(state, b, e);
    return { echo: e, variant: `${keyOf(e)}|${mine ? 'pro' : 'con'}|${mine === yours ? 'yes' : 'no'}`, vars };
  }
  return null;
}

// ---------------------------------------------------------------------------------------------------------------- kayıt

const int = (v) => (Number.isInteger(v) ? v : null);
const pair = (v) => (Array.isArray(v) && v.length === 2 && v.every(Number.isInteger) ? [v[0], v[1]] : null);
const str = (v, n) => (typeof v === 'string' && v ? v.slice(0, n) : null);

/** Giden ustanın künyesi (geri dönerse aynı kişi olsun): { n: ad, a: görünüş, t: özellikler, g: yaş, s: [[meslek, xp]] }. */
export function portraitFor(c) {
  const skills = Object.entries(c.skills ?? {}).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([k, v]) => [k, Math.round(v)]);
  return { n: c.name, a: { ...c.appearance }, t: [...(c.traits ?? [])].slice(0, 3), g: c.age, s: skills };
}

function sanitizeMaster(m) {
  if (!m || typeof m !== 'object' || !str(m.n, 24) || !m.a || typeof m.a !== 'object') return null;
  const a = Object.fromEntries(Object.entries(m.a).filter(([k, v]) => /^[a-zA-Z]{2,12}$/.test(k) && typeof v === 'string').map(([k, v]) => [k, v.slice(0, 12)]).slice(0, 8));
  const s = (Array.isArray(m.s) ? m.s : []).filter((x) => Array.isArray(x) && SKILLS[x[0]] && Number.isFinite(x[1]) && x[1] >= 0).slice(0, 2).map(([k, v]) => [k, Math.round(v)]);
  return { n: str(m.n, 24), a, t: (Array.isArray(m.t) ? m.t : []).filter((x) => TRAITS[x]).slice(0, 3), g: Number.isFinite(m.g) ? Math.max(18, Math.min(69, Math.floor(m.g))) : 30, s };
}

/** Kayıttan gelen state.echoes: bozuk alanlar atılır, boşsa null. */
export function sanitizeEchoes(data) {
  if (!data || typeof data !== 'object' || !Array.isArray(data.q)) return null;
  const q = [];
  for (const e of data.q) {
    if (!e || typeof e !== 'object' || !sceneOf(e) || !(int(e.d) >= 1) || !(int(e.u) >= 1)) continue;
    const out = { k: e.k, o: e.o, d: e.d, u: e.u };
    if (e.z) out.z = 1;
    if (Array.isArray(e.s)) { const s = e.s.filter(Number.isInteger).slice(0, 6); if (s.length) out.s = s; } // (57.1) anı görenler
    for (const f of ['w', 'w2', 'r', 'hd', 'dd', 'ld']) if (int(e[f]) !== null) out[f] = e[f]; // dd: anın günü, ld: sabah kartı
    if (e.g) out.g = 1; // anın kartı verildi
    if (Array.isArray(e.n)) out.n = e.n.slice(0, 3).map((x) => str(x, 24));
    for (const f of ['p', 'p2']) { const v = pair(e[f]); if (v) out[f] = v; }
    if (Array.isArray(e.b)) { const b = e.b.filter(Number.isInteger).slice(0, 3); if (b.length) out.b = b; }
    if (Array.isArray(e.v)) { const v = e.v.map(pair).filter((x) => x && Math.abs(x[1]) === 1).slice(0, 3); if (v.length) out.v = v; }
    if (e.h) out.h = 1;
    if (e.f) out.f = 1;
    for (const f of ['x', 'y']) { const v = str(e[f], 12); if (v) out[f] = v; }
    const m = sanitizeMaster(e.m);
    if (m) out.m = m;
    q.push(out);
  }
  const out = { q: q.slice(-R.maxItems) };
  if (int(data.day) >= 1) out.day = data.day;
  const t = sanitizeTroubles(data.t); // (57.1) bekleyen komşu ve son dertler
  if (t) out.t = t;
  const l = data.live;
  if (l && int(l.i) !== null && l.i >= 0 && l.i < out.q.length && q.length === out.q.length && (l.b === 0 || l.b === 1) && Number.isFinite(l.e)) out.live = { i: l.i, b: l.b, e: Math.floor(l.e) };
  return out.q.length || out.day || out.t ? out : null;
}

/** Kararın izi ve sohbeti bitti mi? (dönüşü bekleyen karar silinmez) */
export function isSpent(echo, day) {
  if (!Number.isFinite(echo.r)) return false;
  const keep = echo.x ? 0 : Math.max(R.backTalkDays, returnOf(echo)?.scene?.keep ?? 0);
  return day > echo.r + keep && day > echo.d + (sceneOf(echo)?.trace?.d ?? 0);
}

/** Kayda yazılan temiz kopya (en çok R.maxBytes): sığmazsa önce bitmiş kararlar, sonra ayrıntılar (görüşler, yapı listesi) atılır. */
export function pruneEchoesForSave(echoes) {
  const out = sanitizeEchoes(echoes);
  if (!out) return null;
  // (57.1) dert alanının kendi küçük sınırı var (toplam en çok 1,5 KB); karar listesinin sınırı onsuz ölçülür
  const size = () => new TextEncoder().encode(JSON.stringify({ ...out, t: undefined })).length;
  const drop = (i) => {
    out.q.splice(i, 1);
    if (!out.live) return;
    if (out.live.i === i) delete out.live;
    else if (out.live.i > i) out.live.i--;
  };
  for (let i = 0; i < out.q.length && size() > R.maxBytes;) if (Number.isFinite(out.q[i].r)) drop(i); else i++;
  for (const f of ['v', 'b', 's', 'p2']) for (const e of out.q) if (size() > R.maxBytes) delete e[f];
  while (size() > R.maxBytes && out.q.length > 1) drop(0);
  // toplam sınır: önce yorgunluk sayımı (iki günde yeniden dolar), sonra en eski karar
  const all = () => new TextEncoder().encode(JSON.stringify(out)).length;
  if (all() > R.totalBytes && out.t) delete out.t.y;
  while (all() > R.totalBytes && out.q.length > 1) drop(0);
  return out;
}
