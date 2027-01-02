// (58.1) Bölüm 0: ekler (iyelikli adlar, "de/da"), ertesi günün üç sözü, keyifsiz dinleyicinin konuya bağlı cevabı, 44 px düğmeler.
import { createChecks, openGame } from '../lib.mjs';
import { launch, openTouch, frames } from '../touch.mjs';
import { genitive, accusative, dative, ablative, locative, clitic, possessive } from '../../../src/utils/turkish.js';
import { FLOWER } from '../../../src/data/minigames/flower.js';
import { PLAYED_VARIANTS, playedKey, playedBlocks } from '../../../src/data/minigames/index.js';
import { PUMPKIN } from '../../../src/data/minigames/pumpkin.js';

const { results, report } = createChecks();
const check = (name, ok, detail = '') => results.push({ name, ok: Boolean(ok), detail });

// --- Ekler: her hâl, iyelikli adlar ve sakin adları
const FORMS = [genitive, accusative, dative, locative, ablative];
const table = {
  'Kraliyet Ziyafet Ekmeği': ['Ekmeği\'nin', 'Ekmeği\'ni', 'Ekmeği\'ne', 'Ekmeği\'nde', 'Ekmeği\'nden'],
  'İnce Dokuma Kasaba Halısı': ['Halısı\'nın', 'Halısı\'nı', 'Halısı\'na', 'Halısı\'nda', 'Halısı\'ndan'],
  'Koyun Ağılı': ['Ağılı\'nın', 'Ağılı\'nı', 'Ağılı\'na', 'Ağılı\'nda', 'Ağılı\'ndan'],
  'Süs Havuzu': ['Havuzu\'nun', 'Havuzu\'nu', 'Havuzu\'na', 'Havuzu\'nda', 'Havuzu\'ndan'],
  'Mucizevi Hayat İksiri': ['İksiri\'nin', 'İksiri\'ni', 'İksiri\'ne', 'İksiri\'nde', 'İksiri\'nden'],
  'Ahşap Köprü': ['Köprü\'nün', 'Köprü\'yü', 'Köprü\'ye', 'Köprü\'de', 'Köprü\'den'],
  'İşlemeli Yadigâr Sandık': ['Sandık\'ın', 'Sandık\'ı', 'Sandık\'a', 'Sandık\'ta', 'Sandık\'tan'],
  'Duru': ['Duru\'nun', 'Duru\'yu', 'Duru\'ya', 'Duru\'da', 'Duru\'dan'],
  'Ali': ['Ali\'nin', 'Ali\'yi', 'Ali\'ye', 'Ali\'de', 'Ali\'den'],
  'Mert': ['Mert\'in', 'Mert\'i', 'Mert\'e', 'Mert\'te', 'Mert\'ten'],
};
for (const [name, ends] of Object.entries(table)) {
  const got = FORMS.map((f) => f(name).split(' ').pop());
  check(`ekler: ${name}`, got.join() === ends.join(), got.join(' '));
}
check('tek sözcüklü sakin adı tamlama sayılmaz', !possessive('Ali') && !possessive('Duru'));
check('"de / da" ünlü uyumu', clitic('Defne') === 'Defne de' && clitic('Doğa') === 'Doğa da');
const idle = FLOWER.tell.idle({ name: 'Defne' }, { name: 'Can' });
check('çiçek oyunu: "Defne de gülerek alkışladı"', idle.includes('Defne de gülerek') && !idle.includes('Defne da'), idle);

// --- Ertesi günün sözü üç dilim
const keys = [2, 1, 0].map((g) => playedKey('harvest', { g, m: [1], w: 1 }));
check('ertesi gün: iyi, orta, hiç basmayan ayrı söz', new Set(keys).size === 3 && keys.every((k) => PLAYED_VARIANTS[k] && k.length <= 24), keys.join(' / '));
const mid = PLAYED_VARIANTS[keys[1]].open.join(' ');
check('yanlış kabağa "dillere destan" denmez', !mid.includes('destan') && !PUMPKIN.after.talk.mid.open.join().includes('destan'), mid);
for (const a of [PUMPKIN.after]) {
  const blocks = playedBlocks(a);
  check('her dilimde keyifsiz dinleyiciye konuya bağlı söz', blocks.every(([, b]) => b.low.length && b.low.every((t) => t.includes(a.title))), blocks[0][1].low[0]);
}

const long = Object.values(PLAYED_VARIANTS).flatMap((v) => [...v.open, ...v.reply.default, ...v.low]).filter((t) => t.length > 45);
check('oyun sohbetinde hiçbir söz kesilmez (45 harf)', !long.length, long.join(' | '));

// --- Keyifsiz dinleyici: gerçek sohbet sisteminde konu dağılmaz
const { browser, page, errors } = await openGame({ seed: 7 });
const talk = await page.evaluate(async ({ key }) => {
  const { buildConversation } = await import('/src/systems/Talk.js');
  const { pushNews } = await import('/src/systems/TalkNews.js');
  const { PLAYED_VARIANTS } = await import('/src/data/minigames/index.js');
  const s = game.state;
  const world = game.scenes.current.world;
  const [a, b] = s.characters.filter((c) => !c.isChild);
  Object.assign(b.needs, { energy: 10, fun: 5 });
  b.mood = 5;
  const allowed = new Set([...PLAYED_VARIANTS[key].low, ...PLAYED_VARIANTS[key].reply.default]);
  const out = [];
  for (let n = 0; n < 6; n++) {
    s.time.day += 2;
    (s.talk ??= {}).news = [];
    pushNews(s, { k: 'played', a: a.name, p: key, witnesses: [a.id] });
    s.talk.news.at(-1).d = s.time.day - 1;
    const t = buildConversation(s, world, a, b, { onlyTopicId: 'town_festival', ignoreHistory: true, salt: n });
    if (t) out.push({ reply: t.turns[1]?.text, turns: t.turns.length });
  }
  const { isLowMood } = await import('/src/systems/Talk.js');
  return { out, low: isLowMood(b), stray: out.filter((o) => !allowed.has(o.reply)).map((o) => o.reply) };
}, { key: keys[1] });
check('keyifsiz dinleyiciyle oyun sohbeti kuruldu', talk.low && talk.out.length >= 3, `keyifsiz ${talk.low}, ${talk.out.length} sohbet`);
check('keyifsiz dinleyici konudan kopmaz', talk.out.length && !talk.stray.length, talk.stray.join(' | ') || talk.out[0]?.reply);
await browser.close();

// --- Dokunmatik: şenlik kartının "Katıl" ve "İzle" düğmeleri en az 44 px
const b2 = await launch();
const t = await openTouch(b2, { viewport: { width: 390, height: 664 } });
await frames(t.page);
const heights = await t.page.evaluate(() => {
  game.events.emit('ui:guideSetOff', { off: true });
  const host = document.querySelector('.story-cards');
  const card = document.createElement('div');
  card.className = 'story-card';
  card.innerHTML = '<div class="story-buttons"><button class="hud-btn story-go">Git</button><button class="hud-btn story-action">İzle</button><button class="hud-btn story-second">Katıl</button></div>';
  host.append(card);
  return [...card.querySelectorAll('button')].map((n) => Math.round(n.getBoundingClientRect().height));
});
check('dokunmatikte Git / İzle / Katıl en az 44 px', heights.length === 3 && heights.every((h) => h >= 44), heights.join(', '));
errors.push(...t.errors);
await b2.close();

process.exit(report(errors) ? 0 : 1);
