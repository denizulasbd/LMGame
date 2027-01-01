// (57) "Verilen karar" konusu: her seçeneğin sözleri data/echoTalk.js'tedir; burada sohbet düzeninin (Talk.js) beklediği biçime açılır.
// variant: 'karar.seçenek|pro|yes' (açan beğendi, dinleyen katılıyor), '|pro|no', '|con|yes', '|con|no', '|back' (dönüşten sonra), 'karar|kid'.
import { ECHO_TALK, ECHO_TALK_KID } from '../echoTalk.js';

const REACT = ['Haklısın, zaman gösterir.', 'Bir çay içelim de uzun uzun konuşalım.', 'Neyse, olan oldu komşu.', 'İyi dedin, bunu aklımda tutarım.'];
const KID_REPLY = ['Büyükler anlatırken hep dinliyorum!', 'Ben olsam ben de öyle derdim!', 'Bunu arkadaşlarıma da anlatacağım!'];
const KID_REACT = ['Sonra ne olacak acaba?', 'Yarın yine konuşalım mı?'];
// Her açılışın kendi karşılığı vardır (sıraları aynıdır): soru başka, cevap başka olmaz
const block = (open, reply, follow, paired = true) => ({ open: paired ? open.map((t, i) => ({ t, tag: `s${i}` })) : open, reply: { default: paired ? reply.map((t, i) => ({ t, tags: [`s${i}`] })) : reply, child: KID_REPLY }, follow, react: REACT, childReact: KID_REACT });

const variants = {};
for (const [key, t] of Object.entries(ECHO_TALK)) {
  variants[`${key}|pro|yes`] = block(t.pro, t.py, t.f);
  variants[`${key}|pro|no`] = block(t.pro, t.pn, t.f);
  variants[`${key}|con|yes`] = block(t.con, t.cy, t.f);
  variants[`${key}|con|no`] = block(t.con, t.cn, t.f);
  variants[`${key}|back`] = block(t.back, t.br, REACT.slice(0, 2));
}
for (const [k, lines] of Object.entries(ECHO_TALK_KID)) variants[`${k}|kid`] = block(lines, ['Sen büyüyünce bizi geçersin!', 'Hay aklınla yaşa ufaklık!', 'Bunu akşam sofrada da anlat!'], ['Gerçekten soruyorum ama!'], false);

export const DECISION_TOPIC = { id: 'town_decision', family: 'town', tone: 'think', variants, open: [], reply: { default: [] }, follow: [], react: [] };
