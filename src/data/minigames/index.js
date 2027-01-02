// (58.0) Oyunların sonradan kasabada görünen sözleri (anı, günlük, Yıllık, sohbet), şenlik ailesine göre.
import { FLOWER } from './flower.js';
import { TUG } from './tug.js';
import { PUMPKIN } from './pumpkin.js';
import { SNOWBALL } from './snowball.js';

const AFTER = { blossom: FLOWER.after, sun: TUG.after, harvest: PUMPKIN.after, lights: SNOWBALL.after };

/** play: run.play. Kışın saklambaçsa (arayan, saklananlar arasında değildir) onun sözleri. */
export const afterOf = (family, play) => (family === 'lights' && play && !play.m?.includes(play.h) ? SNOWBALL.hide.after : AFTER[family] ?? null);

/** Bu oyuna katılanlar (yardım edilen kişi ve yanındakiler). */
export const playersOf = (play) => [...new Set([play?.h, ...(play?.m ?? [])].filter((id) => Number.isInteger(id)))];

/** Ertesi günün sohbeti: haberin kısa anahtarı ('oyun adı', hiç basılmamışsa 'oyun adı|idle'; TalkNews'te en çok 24 harf). */
export const playedKey = (family, play) => {
  const a = afterOf(family, play);
  return a ? `${a.title}${play.g ? '' : '|idle'}` : null;
};

const block = (open, reply) => ({ open, reply: { default: reply }, follow: [], react: [] });
export const PLAYED_VARIANTS = Object.fromEntries(
  [...Object.values(AFTER), SNOWBALL.hide.after].flatMap((a) => [
    [a.title, block(a.talk.open, a.talk.reply)],
    [`${a.title}|idle`, block(a.talk.idle, ['Olsun, yanımızda olman yetti.', 'Seneye bir daha dene, bekleriz!'])],
  ]),
);
