// Türkçe ad ekleri (ünlü uyumu ve ünsüz benzeşmesiyle): "Leyla'dan", "Emre'nin", "Mert'ten", "Ozan'ın".
// Dedikodu ve anı cümleleri sakin adlarına ek getirirken kullanır.

const BACK = 'aıou';
const FRONT = 'eiöü';
const VOWELS = BACK + FRONT + 'âîû';
const HARD = 'fstkçşhp'; // sert ünsüzler: -dan -> -tan
// İnce "l" ile biten adlar kalın ünlüye rağmen ince ek alır: "Kemal'in", "Hilal'den"
const FRONT_L = new Set(['kemal', 'cemal', 'celal', 'hilal', 'bilal', 'hayal', 'ikbal', 'meral', 'iclal', 'nihal', 'lal']);

function lastVowel(word) {
  const lower = word.toLocaleLowerCase('tr');
  if (FRONT_L.has(lower.split(' ').pop())) return 'e';
  for (let i = lower.length - 1; i >= 0; i--) if (VOWELS.includes(lower[i])) return lower[i];
  return 'e';
}

function endsWithVowel(word) {
  return VOWELS.includes(word.toLocaleLowerCase('tr').slice(-1));
}

function endsWithHard(word) {
  return HARD.includes(word.toLocaleLowerCase('tr').slice(-1));
}

// (58.1) İyelik ekiyle biten ad tamlamaları ("Kraliyet Ziyafet Ekmeği", "Koyun Ağılı") hâl ekinden önce kaynaştırma n'si alır:
// "Ekmeği'ni", "Ağılı'na". Sakin adları tek sözcüktür; yalın hâli ı/i/u/ü ile biten adlar ayrıca yazılır.
const BARE_END = new Set(['kuyu', 'köprü', 'halı', 'arı', 'kedi', 'sürü', 'kapı', 'koru', 'çatı', 'yapı']);

export function possessive(name) {
  const words = name.toLocaleLowerCase('tr').trim().split(/\s+/);
  const last = words.at(-1);
  return words.length > 1 && 'ıiuü'.includes(last.slice(-1)) && !BARE_END.has(last);
}

/** Dört yönlü ünlü (ı i u ü) ve iki yönlü ünlü (a e). */
function narrow(name) {
  const v = lastVowel(name);
  return 'aı'.includes(v) || v === 'â' ? 'ı' : 'ou'.includes(v) || v === 'û' ? 'u' : 'öü'.includes(v) ? 'ü' : 'i';
}
const wide = (name) => (BACK.includes(lastVowel(name)) || 'âû'.includes(lastVowel(name)) ? 'a' : 'e');

/** İyelik / tamlayan eki: "Emre'nin", "Ozan'ın", "Duru'nun", "Kemal'in", "Ekmeği'nin". */
export function genitive(name) {
  return `${name}'${endsWithVowel(name) ? 'n' : ''}${narrow(name)}n`;
}

/** "de / da" bağlacı (ayrı yazılır): "Doğa da", "Elif de". */
export function clitic(name) {
  return `${name} d${wide(name)}`;
}

/** Ayrılma eki: "Leyla'dan", "Mert'ten", "Elif'ten", "Deniz'den", "Ekmeği'nden". */
export function ablative(name) {
  const t = possessive(name) ? 'nd' : endsWithHard(name) ? 't' : 'd';
  return `${name}'${t}${wide(name)}n`;
}

/** Bulunma eki: "Leyla'da", "Mert'te", "Kulübesi'nde". */
export function locative(name) {
  const t = possessive(name) ? 'nd' : endsWithHard(name) ? 't' : 'd';
  return `${name}'${t}${wide(name)}`;
}

/** Belirtme eki: "Kemal'i", "Zeynep'i", "Ozan'ı", "Duru'yu", "Elif'i", "Ekmeği'ni". */
export function accusative(name) {
  const buffer = possessive(name) ? 'n' : endsWithVowel(name) ? 'y' : '';
  return `${name}'${buffer}${narrow(name)}`;
}

/** Yönelme eki: "Elif'e", "Leyla'ya", "Kemal'e", "Duru'ya", "Ağılı'na". */
export function dative(name) {
  const buffer = possessive(name) ? 'n' : endsWithVowel(name) ? 'y' : '';
  return `${name}'${buffer}${wide(name)}`;
}
