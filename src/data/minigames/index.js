// (58.0) Oyunların sonradan kasabada görünen sözleri (anı, günlük, Yıllık, sohbet), şenlik ailesine göre.
import { PLAYED_TALK } from '../minigame.js';
import { FLOWER } from './flower.js';
import { TUG } from './tug.js';
import { PUMPKIN } from './pumpkin.js';
import { SNOWBALL } from './snowball.js';

const AFTER = { blossom: FLOWER.after, sun: TUG.after, harvest: PUMPKIN.after, lights: SNOWBALL.after };

/** play: run.play. Kışın saklambaçsa (arayan, saklananlar arasında değildir) onun sözleri. */
export const afterOf = (family, play) => (family === 'lights' && play && !play.m?.includes(play.h) ? SNOWBALL.hide.after : AFTER[family] ?? null);

/** Bu oyuna katılanlar (yardım edilen kişi ve yanındakiler). */
export const playersOf = (play) => [...new Set([play?.h, ...(play?.m ?? [])].filter((id) => Number.isInteger(id)))];

/** Ertesi günün sohbeti: sonucun dilimi ('' iyi, '|mid' orta, '|idle' hiç basılmadı). */
export const gradeOf = (play) => (play.g === 2 ? '' : play.g === 1 ? '|mid' : '|idle');

/** Haberin kısa anahtarı ('oyun adı' + dilim; TalkNews'te en çok 24 harf). */
export const playedKey = (family, play) => {
  const a = afterOf(family, play);
  return a ? `${a.title}${gradeOf(play)}` : null;
};

// low: keyfi olmayan dinleyici de konudan kopmaz (57.1'in karar sohbetindeki gibi sakin karşılık)
const block = (title, open, reply) => ({ open, reply: { default: reply }, low: PLAYED_TALK.low.map((t) => t.replace('{title}', title)), follow: [], react: [] });

/** Bir oyunun üç ertesi gün sözü: iyi, orta, hiç basılmamış. talk: { open, reply, mid: { open, reply }, idle } */
export const playedBlocks = (a) => [
  [a.title, block(a.title, a.talk.open, a.talk.reply)],
  [`${a.title}|mid`, block(a.title, a.talk.mid.open, a.talk.mid.reply)],
  [`${a.title}|idle`, block(a.title, a.talk.idle, PLAYED_TALK.idle)],
];

export const PLAYED_VARIANTS = Object.fromEntries([...Object.values(AFTER), SNOWBALL.hide.after].flatMap(playedBlocks));
