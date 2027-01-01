// (57.1 düzeltme) Yazının zamanı: seçim penceresi yalnız o anı söyler; asıl sonuç kendi vaktinde kart ve haritadaki anla gelir.
// Hızlı: 30 yolun metin denetimi ve iki yol oynanır (biri sabah, biri akşam); --full: bütün yollar (iyi ve ters) oynanır.
import { createChecks, FULL } from '../lib.mjs';
import { readSave } from '../scene57.mjs';
import { openTown, KEYS } from '../trouble-log.mjs';

const { browser, page, errors } = await openTown();
const { results, report } = createChecks();
const raws = [readSave('save-v42-takvim'), readSave('save-v42')];

const text = await page.evaluate(async () => {
  const { TROUBLES } = await import('/src/data/troubles.js');
  const { TROUBLE_SCENES } = await import('/src/data/troubleStory.js');
  // Henüz yaşanmamış bir sonucu anlatan geçmiş zaman: seçimin hemen ardından yazılamaz
  const CLAIM = /uyudu|uyuyamadı|uyuyakaldı|onardı|düştüler|anlattı|sesi kısıldı|ağladı|nöbet tuttu|geç kalktı|geziniyor|dikti|bayıldı|yerleşti; |buluştular|tutmayınca|gezdirdi|içti|yer açtı|şıkırdadı|toplandı/;
  const claims = [];
  const noCard = [];
  for (const [k, def] of Object.entries(TROUBLES)) {
    for (const o of def.opts) {
      for (const [t, bad] of [[o.ok, false], [o.bad, true]]) if (t && CLAIM.test(t)) claims.push(`${k}.${o.id}${bad ? '~' : ''}: ${t}`);
    }
    for (const t of [def.selfText]) if (CLAIM.test(t)) claims.push(`${k}.self: ${t}`);
  }
  const wrong = [];
  for (const [key, s] of Object.entries(TROUBLE_SCENES)) {
    if (s.card && /sabah/i.test(s.card) && !['morning', 'garden'].includes(s.when)) wrong.push(`${key}: sabah / ${s.when}`);
    if (s.card && /akşam/i.test(s.card) && s.when !== 'evening') wrong.push(`${key}: akşam / ${s.when}`);
    if (s.when && !s.card && !key.startsWith('tired.supper')) noCard.push(key);
  }
  // sonucu sonradan yaşanan yollar: kartı (ya da sabah kartı) olmalı
  const NEEDS = ['shy.table', 'tired.rest', 'tired.rest~', 'lonely.bench', 'lonely.host', 'pup.keep', 'pup.keep~', 'purse.tell', 'retired.tales', 'retired.garden', 'retired.teach', 'soup.both', 'night.move', 'crowded.fix'];
  for (const key of NEEDS) if (!TROUBLE_SCENES[key]?.card && !TROUBLE_SCENES[key]?.later) noCard.push(key);
  return { claims, wrong, noCard };
});
results.push({ name: 'seçim penceresi yaşanmamış sonucu olmuş gibi anlatmaz', ok: !text.claims.length, detail: text.claims.slice(0, 3).join(' | ') });
results.push({ name: 'kartın sabah / akşam sözü kendi vaktine bağlı', ok: !text.wrong.length, detail: text.wrong.join(' | ') });
results.push({ name: 'vakitli anın kartı var', ok: !text.noCard.length, detail: text.noCard.join(', ') });

/** Yolu oynatır: seçim anı, kartlar (saatleriyle) ve anın oynadığı saat. */
const play = (key, bad) => page.evaluate(({ raws, key, bad }) => {
  const H = trouble57;
  const [k, o] = key.split('.');
  let call = { fail: 'kayıt' };
  for (const raw of raws) {
    H.load(raw);
    sim.give({ wood: 100, gold: 100, food: 100 });
    H.prepare(k, o);
    call = H.call(k, { o, bad });
    if (!call.fail) break;
  }
  if (call.fail || !H.window()) return { fail: call.fail ?? 'pencere' };
  const st = () => game.state;
  const now = () => ({ day: st().time.day, hour: st().time.hour + st().time.minute / 60 });
  const cards = [];
  const off = game.events.on('trouble:moment', (p) => cards.push({ ...now(), text: p.text }));
  const chosenAt = now();
  const chosen = H.choose(o);
  const before = cards.length;
  let played = null;
  for (let i = 0; i < 90000 && chosen?.echo && st().time.day < chosenAt.day + 4 && !(played && (cards.length || !H.E.sceneOf(chosen.echo).card) && st().time.day > played.day); i++) {
    echo57.tick();
    const s = game.scenes.current.echoes.scenes.find((x) => x.kind === 'day' && x.echo.k === k);
    if (!played && s?.phase === 'play') played = now();
  }
  off();
  const def = H.E.sceneOf(chosen.echo);
  return { chosenAt, before, cards, played, when: def.when, card: def.card ?? null, later: def.later?.card ?? null, result: chosen.result };
}, { raws, key, bad });

const WINDOW = { morning: [7, 12], evening: [17, 21], garden: [9, 12], teach: [14, 17] };
const list = FULL ? KEYS.flatMap((k) => [[k, false], [k, true]]) : [['pup.keep', false], ['shy.table', false]];
const late = [];
const early = [];
const missing = [];
let played = 0;
for (const [key, bad] of list) {
  const r = await play(key, bad);
  if (r.fail) { if (!FULL) missing.push(`${key}: ${r.fail}`); continue; }
  const tag = `${key}${bad ? '~' : ''}`;
  played++;
  if (r.card && r.when && r.before) early.push(`${tag}: kart seçimle birlikte`);
  if ((r.card || !FULL) && !r.cards.length) missing.push(`${tag}: kart yok`);
  if (r.when && r.card) {
    const [from, to] = WINDOW[r.when];
    for (const c of r.cards.slice(0, 1)) if (c.hour < from || c.hour > to + 0.99) late.push(`${tag}: ${r.when} kartı ${c.hour.toFixed(1)}`);
  }
  if (r.later) {
    const c = r.cards.at(-1);
    if (c && (c.day <= r.chosenAt.day || (r.played && c.day <= r.played.day && c.day === r.chosenAt.day))) late.push(`${tag}: sabah kartı aynı gün`);
  }
}
results.push({ name: `oynanan ${played} yolda kart gerçekleşmeden önce gelmez`, ok: !early.length, detail: early.join(' | ') });
results.push({ name: 'anın saati yazıya uyar', ok: !late.length, detail: late.join(' | ') });
results.push({ name: 'her vakitli yolun sonucu kartla duyulur', ok: !missing.length && played >= (FULL ? 30 : 2), detail: missing.join(' | ') || String(played) });

const ok = report(errors);
await browser.close();
process.exit(ok ? 0 : 1);
