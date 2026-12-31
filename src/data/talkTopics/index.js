// (55) Tüm sohbet konularının tek dizini: 5 aile, 53 konu, 650+ benzersiz söz.
import { SELF_TOPICS } from './self.js';
import { BOND_TOPICS } from './bond.js';
import { TOWN_TOPICS as TOWN_NEWS } from './town.js';
import { DECISION_TOPIC } from './decision.js'; // (57)
import { THIRD_TOPICS } from './third.js';
import { DAILY_TOPICS } from './daily.js';

const TOWN_TOPICS = [...TOWN_NEWS, DECISION_TOPIC];

export const TALK_FAMILIES = {
  self: { name: 'Kendi yaşadığı', topics: SELF_TOPICS },
  bond: { name: 'İkisinin arasındaki', topics: BOND_TOPICS },
  town: { name: 'Kasabanın haberi', topics: TOWN_TOPICS },
  third: { name: 'Üçüncü kişi', topics: THIRD_TOPICS },
  daily: { name: 'Gündelik', topics: DAILY_TOPICS },
};

export const TALK_TOPIC_LIST = [
  ...SELF_TOPICS,
  ...BOND_TOPICS,
  ...TOWN_TOPICS,
  ...THIRD_TOPICS,
  ...DAILY_TOPICS,
];

export const TALK_TOPICS = Object.fromEntries(TALK_TOPIC_LIST.map((t) => [t.id, t]));

/** Bir konudaki bütün benzersiz şablon sözleri döndürür (ölçüm ve test için). */
export function topicLinesOf(topic) {
  const set = new Set();
  const add = (arr) => {
    if (!Array.isArray(arr)) return;
    for (const s of arr) {
      const txt = typeof s === 'string' ? s : s?.t;
      if (txt) set.add(txt);
    }
  };
  const scanBlock = (blk) => {
    if (!blk) return;
    add(blk.open);
    add(blk.heardOpen);
    add(blk.follow);
    add(blk.react);
    add(blk.childReact);
    for (const group of [blk.reply, blk.unawareReply, blk.knownReply]) {
      if (!group) continue;
      for (const arr of Object.values(group)) add(arr);
    }
  };
  scanBlock(topic);
  if (topic.variants) {
    for (const v of Object.values(topic.variants)) scanBlock(v);
  }
  return [...set];
}

/** Aile bazında konu ve benzersiz söz sayısı özeti. */
export function talkCatalogStats() {
  const byFamily = {};
  const allLines = new Set();
  for (const [key, fam] of Object.entries(TALK_FAMILIES)) {
    const famLines = new Set();
    for (const t of fam.topics) {
      for (const s of topicLinesOf(t)) {
        famLines.add(s);
        allLines.add(s);
      }
    }
    byFamily[key] = { name: fam.name, topics: fam.topics.length, lines: famLines.size };
  }
  return { totalTopics: TALK_TOPIC_LIST.length, totalLines: allLines.size, byFamily };
}
