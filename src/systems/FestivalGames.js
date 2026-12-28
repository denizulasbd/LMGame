// (54) Yaz, güz ve kış yarışmalarının kuralları: SAF hesaplar (durum değiştirmez, zar yok). Kim hangi takımda, kim kazanır, kimin kabağı
// büyük, hangi kartopu isabet eder. Sayılar data/scenes/*.js'te (SCENE_RULES.tug, fishing, pumpkin, snowball, fireside).
import { SCENE_RULES as R } from '../data/festivalScenes.js';
import { getFriendship } from './Friendship.js';
import { skillLevel } from './SkillSystem.js';
import { atOdds, pastOf } from './FestivalScene.js';

const levelOf = (c, skill) => skillLevel(c, skill).level; // 1 (Çırak) .. 3 (Usta)
const has = (c, t) => (c.traits ?? []).includes(t);
const fit = (c) => !c.isInjured && !c.illness;
const byScore = (score) => (a, b) => score(b) - score(a) || a.id - b.id;
const traitSum = (c, table) => (c.traits ?? []).reduce((n, t) => n + (table[t] ?? 0), 0);

/** Şenliğin kahramanı: listedeki en yüksek puanlı; geçen iki yılın kahramanı (başka aday varsa) seçilmez, eşitlikte küçük kimlik. */
export function heroOf(state, family, list, score) {
  const past = pastOf(state, family).slice(-2).map((p) => p.star);
  const last = past.at(-1);
  const pools = [list.filter((c) => !past.includes(c.id)), list.filter((c) => c.id !== last), list];
  return [...(pools.find((p) => p.length) ?? [])].sort(byScore(score))[0] ?? null;
}

// ------------------------------------------------------------------------------------------------------------------ halat çekme

/** Bir kişinin ipteki gücü: yaş, enerji, keyif, huy ve bedenle yapılan meslekler. */
export function pullPower(c) {
  const P = R.tug.power;
  let v = P.base + (c.isChild ? P.child : c.isYouth ? P.youth : c.isElder ? P.elder : 0) + c.needs.energy * P.energy + c.needs.fun * P.fun + traitSum(c, P.traits);
  for (const [skill, n] of Object.entries(P.skills)) v += (levelOf(c, skill) - 1) * n;
  return Math.max(1, v);
}

/** Güç dengeli iki takım: güçlüden zayıfa, her seferinde toplamı küçük (yeri olan) tarafa; küsler karşı takıma düşer. */
export function tugTeams(state, people, perSide) {
  const n = Math.min(perSide * 2, people.length - (people.length % 2 && people.length > 3 ? 1 : 0));
  const list = people.filter(fit).sort((a, b) => Number(a.isChild) - Number(b.isChild) || pullPower(b) - pullPower(a) || a.id - b.id).slice(0, n);
  const teams = [[], []];
  const sum = [0, 0];
  const cap = Math.ceil(list.length / 2);
  for (const c of list) {
    let side = teams[0].length >= cap ? 1 : teams[1].length >= cap ? 0 : sum[0] <= sum[1] ? 0 : 1;
    if (teams[side].some((o) => atOdds(state, c, o)) && teams[1 - side].length < cap && !teams[1 - side].some((o) => atOdds(state, c, o)) && Math.abs(sum[0] - sum[1]) < 12) side = 1 - side;
    teams[side].push(c);
    sum[side] += pullPower(c);
  }
  return { teams, sum };
}

/** Kazanan taraf (0 | 1): toplam güç + takım arkadaşlığının verdiği uyum; eşitlikte sol. */
export function tugWinner(state, teams) {
  const worth = teams.map((team) => {
    let v = team.reduce((n, c) => n + pullPower(c), 0);
    let pairs = 0, bond = 0;
    for (let i = 0; i < team.length; i++) for (let j = i + 1; j < team.length; j++) { pairs++; bond += getFriendship(state, team[i], team[j]); }
    if (pairs) v += (bond / pairs) * 0.08;
    return v;
  });
  return worth[1] > worth[0] ? 1 : 0;
}

// ------------------------------------------------------------------------------------------------------------------ balık

const fishSkill = (c) => levelOf(c, 'fishing') * R.fishing.skill + traitSum(c, R.fishing.traits) + (c.isElder ? 2 : 0) + (c.isChild ? 1 : 0);

/** Oltanın başına geçecekler: balıkçılar, sabırlılar ve meraklı çocuklar önce. */
export const anglersOf = (people, n) => people.filter(fit).sort(byScore(fishSkill)).slice(0, n);

/** k. çekişte gelen balık (puan): ustalık ve sabır; her çekiş bir öncekinden farklıdır (sıra sayısından, zarsız). */
export const catchOf = (c, k) => Math.max(1, Math.round(R.fishing.base + fishSkill(c) * 0.4 + ((c.id * 5 + k * 7) % 5) - 1));

// ------------------------------------------------------------------------------------------------------------------ kabak

/** Bahçesi / tarlası olan (son çalışanlarından biri olduğu) yapı ya da null. */
export function gardenOf(state, c) {
  return state.buildings.find((b) => ['garden', 'field', 'orchard', 'vineyard'].includes(b.type) && !b.underConstruction && b.recentWorkers?.includes(c.id)) ?? null;
}

/** Kabağın büyüklüğü: çiftçilik, çalışkanlık, kendi bahçesi ve o yılın hasadı. */
export function pumpkinSize(state, c) {
  const S = R.pumpkin.size;
  const plot = gardenOf(state, c);
  const crop = plot ? Math.min(1, (plot.producedToday ?? 0) / 12 + (plot.field?.harvestsThisSeason ?? 0) * 0.5) : 0;
  const plenty = Math.min(1, (state.resources?.food ?? 0) / Math.max(1, state.characters.length * 20));
  return S.base + levelOf(c, 'farming') * S.farming + Math.min(4, (c.skills?.farming ?? 0) * S.minutes) + (plot ? S.garden : 0) + c.needs.energy * S.energy + (crop * 0.6 + plenty * 0.4) * S.harvest + traitSum(c, S.traits);
}

/** Yarışmaya katılanlar: önce çiftçiler ve bahçesi olanlar, sonra çalışkan ve doğasever olanlar; en az `min` kişi (yeter ki bulunsun). */
export function growersOf(state, people, max) {
  const real = (c) => (c.skills?.farming ?? 0) > 60 || Boolean(gardenOf(state, c));
  const list = people.filter((c) => fit(c) && !c.isElder && !c.isChild).sort((a, b) => Number(real(b)) - Number(real(a)) || pumpkinSize(state, b) - pumpkinSize(state, a) || a.id - b.id);
  const farmers = list.filter(real);
  return list.slice(0, Math.min(max, Math.max(R.pumpkin.growers[0], farmers.length)));
}

/** Kabaklara bakacak bilge: en yaşlı sakin; bilge yoksa en yaşlı yetişkin. */
export function judgeOf(people) {
  const adults = people.filter((c) => !c.isChild);
  return [...(adults.some((c) => c.isElder) ? adults.filter((c) => c.isElder) : adults)].sort((a, b) => (b.age ?? 0) - (a.age ?? 0) || a.id - b.id)[0] ?? null;
}

// ------------------------------------------------------------------------------------------------------------------ kartopu

export function throwSkill(c) {
  const S = R.snowball.skill;
  return S.base + (c.isChild ? S.child : c.isYouth ? S.youth : 0) + c.needs.energy * S.energy + traitSum(c, S.traits);
}

/** İki taraf: küsler karşı karşıya, dostlar yan yana; sayılar eşit. */
export function snowTeams(state, people, perSide) {
  const list = people.filter(fit).sort(byScore(throwSkill)).slice(0, perSide * 2);
  const teams = [[], []];
  const cap = Math.ceil(list.length / 2);
  for (const c of list) {
    const pull = (team) => team.reduce((n, o) => n + (atOdds(state, c, o) ? -60 : getFriendship(state, c, o) * 0.2), 0) - team.length * 6;
    const side = teams[0].length >= cap ? 1 : teams[1].length >= cap ? 0 : pull(teams[0]) >= pull(teams[1]) ? 0 : 1;
    teams[side].push(c);
  }
  return teams;
}

/** k. atış isabet eder mi: becerikli atıcı daha az ıskalar (zarsız, sırayla). */
export const throwHits = (a, k) => (a.id + k * 2) % Math.max(2, Math.round(R.snowball.missEvery + throwSkill(a) * 0.3)) !== 0;

// ------------------------------------------------------------------------------------------------------------------ harman, sofra, masal

/** Harmanın ortasına çıkacakların sırası: keyifli, dinç ve gösterişi sevenler önce. */
export const soloOrder = (people) => people.filter(fit).sort(byScore((c) => c.needs.fun * 0.3 + c.needs.energy * 0.2 + (has(c, 'cheerful') || has(c, 'socialButterfly') ? 25 : 0) + (c.quirk === 'festive' ? 25 : 0) + (has(c, 'ambitious') ? 10 : 0) + (c.isYouth ? 8 : 0)));

/** Bu yıl vefat edenlerin adları (Yıllık'ın süren sayfasından). */
export function lostThisYear(state) {
  const cur = state.yearbook?.cur;
  const names = [...(cur?.names?.d ?? []), ...Object.values(cur?.gone ?? {}).map((g) => g?.n ?? g?.name)].filter(Boolean);
  return [...new Set(names)];
}

/** Söz söyleyen / masal anlatan: en yaşlı; geçen şenliktekinden başka bilge varsa o dinlenir. */
export function elderVoice(state, people) {
  const year = Math.floor((state.time.day - 1) / 28);
  const elders = people.filter((c) => c.isElder && !c.mood?.grief).sort((a, b) => (b.age ?? 0) - (a.age ?? 0) || a.id - b.id);
  return elders.length ? elders[year % elders.length] : judgeOf(people.filter((c) => !c.mood?.grief));
}
