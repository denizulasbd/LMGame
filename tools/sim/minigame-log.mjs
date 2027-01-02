// Aşama 58 oyuncu günlüğü: gerçek kasabada (save-v42) dört oyun ve saklambaç; iyi, orta, hiç basmayan oyuncunun gördüğü her şey.
// docs/playtest/58-oyunlar.md ve docs/playtest/img58/ (her oyundan davet, oyun anı, sonuç; masaüstü ve telefon) üretir.
// Kullanım: node tools/sim/minigame-log.mjs
import fs from 'node:fs';
import { openGame } from './lib.mjs';
import { openTown } from './festival-probe.mjs';
import { clickJoin, runUntilOpen, runUntilStar, playBot, inputs, MODAL } from './minigame-lib.mjs';

const OUT = new URL('../../docs/playtest/', import.meta.url);
const IMG = new URL('img58/', OUT);
fs.mkdirSync(IMG, { recursive: true });

const GAMES = [
  { id: 'cicek', season: 'spring', golden: false, title: 'Bahar · Çiçek Yarışı', how: 'Yarışan bir sakinin sepetini tutuyorsun. Rüzgârda süzülen çiçekleri sepete alırsın; arı konmuş çiçek bir çiçek götürür. Parmak, fare ya da ← →. 22 saniye.' },
  { id: 'halat', season: 'summer', golden: false, title: 'Yaz · Halat Çekme', how: 'Bir takımın temposunu tutuyorsun. Halka daireye değdiği an "Asıl!" (ya da Boşluk). On vuruş, yaklaşık 20 saniye.' },
  { id: 'kabak', season: 'autumn', golden: false, title: 'Güz · Kabak Yarışı', how: 'Hakemsin. Kabağa dokunup yaylı tartıya alırsın (yayın uzaması ve sahibinin hâli ağırlığı belli eder), en ağırını "Bu en ağırı!" ile seçersin. En çok 28 saniye.' },
  { id: 'kartopu', season: 'winter', golden: false, title: 'Kış · Kartopu', how: 'Siperin arkasından başını çıkarana kartopu atarsın; uykucu geç eğilir, çocuk çabuk saklanır. Kardan adamın şapkası iki sayılır. 20 saniye.' },
  { id: 'saklambac', season: 'summer', golden: false, hide: true, title: 'Kış · Saklambaç (yer yoksa)', how: 'O yıl kartopu oynanamıyorsa arayanla birlikte saklananları bulursun; kıpırdayan köşeye dokunursun. 22 saniye. (Bu kayıtta kartopu her zaman sığdığı için saklambaç, kural sınamasındaki gibi yaz panayırı kış sayılarak, yani kar yokken üretildi; davet kartındaki panayır adı bundandır.)' },
];
const LEVELS = { good: 'İyi oyuncu', mid: 'Orta oyuncu', none: 'Hiç basmayan' };
const DESK = { viewport: { width: 1280, height: 800 }, context: { deviceScaleFactor: 2 } };
const PHONE = { viewport: { width: 390, height: 664 }, context: { deviceScaleFactor: 2, hasTouch: true, isMobile: true } };

async function run(G, level, device, { shots = null } = {}) {
  const { browser, page, errors } = await openGame({ seed: 5, ...device });
  await openTown(page, 'v42', G.golden, G.season);
  await page.evaluate((hide) => {
    const st = game.state;
    if (hide) { st.events.festival.theme = st.seasonFestival.theme = 'winter'; st.festivalScene = null; }
    window.__clock = 100000;
    const m = game.ui.components.find((c) => c.stage && c.bubbles);
    m.clock = () => window.__clock;
    window.__frame = (ms) => { window.__clock += ms; game.ui.render(); };
    window.__toasts = [];
    game.events.on('toast', ({ text }) => window.__toasts.push(text));
    for (let i = 0; i < 3; i++) { game.update(1 / 60); game.ui.render(); }
  }, Boolean(G.hide));
  const snap = async (name) => {
    if (!shots) return;
    await page.screenshot({ path: new URL(`${G.id}-${name}-${shots}.png`, IMG).pathname });
  };
  const card = await page.evaluate(() => { game.update(1 / 60); game.ui.render(); const b = [...document.querySelectorAll('.story-second')].find((x) => !x.hidden); const c = b?.closest('.story-card'); return c ? `${c.querySelector('.story-text, p, span')?.textContent ?? ''} [${[...c.querySelectorAll('.story-btn')].filter((x) => !x.hidden).map((x) => x.textContent).join('] [')}]` : null; });
  if (shots) {
    await page.evaluate(() => { for (let i = 0; i < 4; i++) { game.update(1 / 60); game.render(1); } });
    await page.waitForTimeout(1800); // yüzen sayılar sönsün
    await page.evaluate(() => game.render(1));
  }
  await snap('davet');
  await clickJoin(page, { touch: device === PHONE });
  const out = { card, opened: await runUntilOpen(page) };
  if (out.opened) {
    Object.assign(out, await page.evaluate((expr) => {
      const m = eval(expr);
      const s = game.scenes.current.minigame.session;
      window.__said = [];
      const orig = m.sim.talk.say;
      m.sim.talk.say = (...a) => { const b = orig(...a); if (b) window.__said.push(`${m.sim.t.toFixed(0)}. sn · ${b.name}: "${b.text}"`); return b; };
      return {
        key: s.key,
        helped: game.state.characters.find((c) => c.id === s.helped)?.name,
        players: s.players.map((id) => game.state.characters.find((c) => c.id === id)?.name),
        head: document.querySelector('.minigame-title').textContent,
        hint: document.querySelector('.minigame-hint').textContent,
        note: document.querySelector('.minigame-note').hidden ? '' : document.querySelector('.minigame-note').textContent,
      };
    }, MODAL));
    const input = await inputs(page, device === PHONE ? 'touch' : 'mouse');
    const r = await playBot(page, out.key, level, { input, shot: shots ? () => snap('oyun') : null, shotAt: out.key === 'pumpkin' ? 4 : 7 });
    await page.waitForTimeout(100);
    await snap('sonuc');
    Object.assign(out, { tell: r.tell, reactions: r.reactions, play: r.play, said: await page.evaluate(() => window.__said) });
    await page.locator('.minigame-skip').click();
    const before = await page.evaluate(() => game.state.journal.length);
    out.star = await runUntilStar(page);
    Object.assign(out, await page.evaluate(async ({ before }) => {
      const { playersOf } = await import('/src/data/minigames/index.js');
      const { SCENE_STARS, familyOf } = await import('/src/data/festivalScenes.js');
      const Talk = await import('/src/systems/Talk.js');
      const st = game.state;
      const run = structuredClone(st.festivalScene.run);
      const name = (id) => st.characters.find((c) => c.id === id)?.name;
      const toast = window.__toasts.find((t) => t.includes(run.star.n)) ?? null;
      const journal = st.journal.slice(before - 1).map((e) => e.text ?? e).filter((t) => t.includes(run.star.n) || /sen\b|senin|sepet|tempo|hakem|siper|Saklambaç/.test(t));
      const titles = st.yearbook?.cur?.names?.o ?? [];
      const yearStar = st.yearbook?.cur?.names?.[SCENE_STARS[familyOf(run.k)].names] ?? [];
      let n = 0;
      while (st.events.festival.active && n++ < 60000) game.update(1 / 60);
      const players = playersOf(run.play).map((id) => st.characters.find((c) => c.id === id)).filter(Boolean);
      const memory = players.map((c) => `${c.name}: ${(c.memories ?? []).filter((m) => m.kind === 'festival').at(-1)?.text ?? '-'}`).slice(0, 3);
      while (st.time.day === run.d && n++ < 120000) game.update(1 / 60);
      const a = players.find((c) => !c.isChild) ?? players[0];
      const b = st.characters.find((c) => c !== a && !c.isChild && !c.role);
      const talk = Talk.buildConversation(st, game.scenes.current.world, a, b, { onlyTopicId: 'town_festival', ignoreHistory: true });
      const chat = (talk?.turns ?? []).slice(0, 3).map((x) => `${name(x.who?.id ?? x.who) ?? x.who?.name ?? '?'}: "${x.text}"`);
      return { toast, journal, titles, yearStar, memory, chat };
    }, { before }));
  }
  await browser.close();
  out.errors = errors;
  return out;
}

const lines = [
  '# Aşama 58 · Sen de Katıl — oyuncu günlüğü',
  '',
  'Gerçek kasaba kaydında (`tools/sim/fixtures/save-v42.json`) `node tools/sim/minigame-log.mjs` ile üretildi. "İyi oyuncu" gördüğüne hemen karşılık verir, "orta" gecikir, "hiç basmayan" yalnızca seyreder; üçü de gerçek fare / dokunma olayı gönderir.',
  'Her oyunda ortak: şenlik kartında **İzle** yanında **Katıl**; basılırsa yarışma başlarken oyun açılır ve kasaba durur; sağ üstte her an **Atla** (Esc de olur); sonuç cümlesi ve iki üç tepki görünür, 5 saniye sonra kendiliğinden kapanır.',
];
const errors = [];
for (const G of GAMES) {
  lines.push('', `## ${G.title}`, '', G.how, '');
  if (!G.hide) lines.push(`Görüntüler: ${['davet', 'oyun', 'sonuc'].map((s) => `[${s} · masaüstü](img58/${G.id}-${s}-masaustu.png) · [${s} · telefon](img58/${G.id}-${s}-telefon.png)`).join(' · ')}`, '');
  const phone = G.hide ? null : await run(G, 'good', PHONE, { shots: 'telefon' });
  if (phone) errors.push(...phone.errors);
  for (const level of Object.keys(LEVELS)) {
    const r = await run(G, level, DESK, { shots: level === 'good' && !G.hide ? 'masaustu' : null });
    errors.push(...r.errors);
    lines.push(`### ${LEVELS[level]}`, '');
    if (!r.opened) { lines.push('Oyun açılmadı.'); continue; }
    lines.push(
      `- Davet kartı: ${r.card}`,
      `- Pencere: **${r.head}** — ${r.hint}${r.note ? ` _(${r.note})_` : ''}`,
      G.hide ? `- Arayan: ${r.players[0]} · saklananlar: ${r.players.slice(1).join(', ')}` : `- Yardım edilen: ${r.helped} · oynayanlar: ${r.players.join(', ')}`,
      `- Oyun sırasında sözler: ${r.said.length ? '' : '(yok)'}`,
      ...r.said.map((s) => `  - ${s}`),
      `- Sonuç cümlesi: **${r.tell}**`,
      ...r.reactions.map((s) => `  - ${s}`),
      `- Haritada: ${r.star ? `yarışmanın galibi ${r.star.n}` : '-'}${r.toast ? ` · bildirim: "${r.toast}"` : ''}`,
      `- Günlük: ${r.journal.map((t) => `"${t}"`).join(' · ')}`,
      `- Yıllık: galip satırı ${r.yearStar.join(', ')} · "Sen de katıldın: ${r.titles.join(', ')}"`,
      `- Anılar (şenlik sonunda): ${r.memory.join(' | ')}`,
      `- Ertesi gün sohbet: ${r.chat.join(' — ') || '-'}`,
      '',
    );
  }
}
fs.writeFileSync(new URL('58-oyunlar.md', OUT), `${lines.join('\n').replace(/\n{3,}/g, '\n\n')}\n`);
console.log(`yazıldı; sayfa hatası: ${errors.length}`, errors.slice(0, 3));
