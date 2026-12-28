// Aşama 51 (Bölüm 2) testi: halkın gönlü refaha katılır, döküm toplamı ekrandaki refahı verir, eski kayıt yavaşça alışır.
// Kullanım: node tools/sim/tests/51.0-welfare.mjs [--verbose]   (LMGAME_URL ile eski bir kopyaya karşı koşulursa a) KALIR)
import fs from 'fs';
import { openGame, createChecks } from '../lib.mjs';

const raw = fs.readFileSync(new URL('../fixtures/save-v42.json', import.meta.url), 'utf8');
const { browser, page, errors } = await openGame({ seed: 5 });
const { results, report } = createChecks();
const out = await page.evaluate(async (raw) => {
  const { sim, game } = window;
  const out = [];
  const check = (name, ok, detail = '') => out.push({ name, ok: Boolean(ok), detail });
  const TS = await import('/src/systems/TownStatus.js');
  const Land = await import('/src/systems/Landscape.js');
  const Gold = await import('/src/systems/GoldenAge.js');
  const n1 = (v) => Math.round(v * 10) / 10;
  sim.give({ wood: 999, stone: 999, food: 999, gold: 999 });
  sim.step(225);

  // ---------------------------------------------------------------- a) Aynı kasaba, farklı gönül
  let s = game.state;
  const setLoyalty = (v) => s.characters.forEach((c) => { if (!c.isChild && !c.role) c.loyalty = v; });
  const at = (v) => { setLoyalty(v); return TS.townHappiness(s); };
  const [h0, h60, h100, hUp, hCalm] = [at(0), at(-60), at(-100), at(60), at(-9)];
  check('a) sadakat -60 iken refah aynı kasabada en az 10 puan düşer', h0 - h60 >= 10, `0: ${n1(h0)} · -60: ${n1(h60)}`);
  check('a) sadakat 0 ve üstünde (ve Sakin halkta) düşüş yok; artı yönde katkı küçük', hUp >= h0 && hUp - h0 <= 3.01 && Math.abs(hCalm - h0) < 0.01, `+60: ${n1(hUp)} · -9: ${n1(hCalm)}`);

  let W = null;
  try { W = await import('/src/systems/Welfare.js'); } catch { check('Welfare.js var (eski sürümde yok)', false); return out; }
  const { WELFARE } = await import('/src/data/welfare.js');
  const CIVIC = await import('/src/systems/Civic.js');
  check('kırgınlık arttıkça refah düşer; gönül tek başına alt sınırın altına itmez', h100 <= h60 && h100 >= WELFARE.heart.floor - 0.01, `-100: ${n1(h100)}`);

  // ---------------------------------------------------------------- üst uç
  let calm = true;
  const top = (x, needs = 90) => W.softTop(x, needs);
  for (let x = 0; x < 250; x += 0.5) if (top(x + 0.5) < top(x) - 1e-9 || top(x, 100) > 100) calm = false;
  const step = (x) => top(x + 5) - top(x);
  check('üst uç: %85e kadar aynı, sonrası giderek zorlaşır', calm && top(84) === 84 && step(85) < 5 && step(100) < step(86) && step(150) < step(100), `100 -> ${n1(top(100))}`);
  const many = (needs) => Math.round(W.composeWelfare({ needs, bonus: 95, loyalty: 30 }).value);
  check('üst uç: bonuslar tek başına zirveye taşımaz, sakinler gerçekten iyiyken %100 görülür', many(83) < 92 && many(96) === 100, `ihtiyaç 83: %${many(83)} · 96: %${many(96)}`);
  const same = { needs: 98, bonus: 200, loyalty: 60 };
  check('eksik lüks kırpmadan sonra düşer (%100 iken de görünür)', Math.abs(W.composeWelfare(same).value - W.composeWelfare({ ...same, late: 6 }).value - 6) < 1e-9 && W.composeWelfare(same).value === 100);

  // ---------------------------------------------------------------- b) Döküm toplamı = ekrandaki refah
  const rowsOf = async () => {
    game.events.emit('ui:openCivic', { section: 'welfare' });
    game.ui.render();
    const box = [...document.querySelectorAll('.civic-section')].find((x) => x.querySelector('.civic-section-title')?.textContent === 'Neyden oluşuyor?');
    const rows = [...box.querySelectorAll('.civic-row')].map((r) => r.textContent);
    let sum = 0;
    const big = [];
    for (const t of rows) {
      if (Math.abs(Number((t.match(/: ([+−]\d+)/)?.[1] ?? '0').replace('−', '-'))) > 60) big.push(t);
      if (t.startsWith('İçinde: ') || /akışı aksıyor/.test(t)) continue;
      const m = t.match(/ortalama %(\d+)/) ?? t.match(/[+−]\d+/);
      if (m) sum += Number((m[1] ?? m[0]).replace('−', '-'));
    }
    return { rows, sum, big };
  };
  const cases = {
    memnun: () => { setLoyalty(50); },
    'kırgın, Ağır Vergi': () => { setLoyalty(-70); s.pulse = { daily: [], reasons: [{ day: s.time.day, totals: { 'tax:heavy': -84, petitionRejected: -30, hunger: -4, 'relief:food': 16 } }] }; },
    'bayram ve Altın Çağ': () => { setLoyalty(5); s.buffs.grandFeast = s.totalMinutes + 3000; s.buffs.royalPenalty = s.totalMinutes + 3000; s.goldenAge.since = { day: 1, hour: 8, minute: 0 }; },
    'Şehir, eksik lüks, yarım geçiş': () => { setLoyalty(-40); s.town.tier = 4; s.town.heartAt = s.totalMinutes + WELFARE.settleMinutes / 2; },
  };
  let heartRow = '';
  for (const [name, fn] of Object.entries(cases)) {
    fn();
    const shown = Math.round(TS.townHappiness(s));
    const { rows, sum } = await rowsOf();
    if (name.startsWith('kırgın')) heartRow = rows.find((r) => r.startsWith('Halkın gönlü')) ?? '';
    check(`b) ${name}: döküm satırlarının toplamı ekrandaki refah (en çok 1 puan)`, Math.abs(sum - shown) <= 1 && document.querySelector('.hud-welfare .welfare-value') !== null, `${sum} / ${shown} · ${rows.join(' | ')}`);
  }
  check('b) tek satır, nedenleri Halkın Nabzından: en büyük iki olumsuz neden', /^Halkın gönlü: −\d+ \(Ağır Vergi, reddedilen dilekçe\)$/.test(heartRow), heartRow);
  check('b) saf döküm: parçaların toplamı değerin kendisi', Math.abs(Object.values(TS.welfareBreakdown(s).parts).reduce((a, b) => a + b, 0) - TS.townHappiness(s)) < 1e-6 && CIVIC.welfarePoints(s).value === Math.round(TS.townHappiness(s)));
  game.ui.modals.closeCurrent();

  // ---------------------------------------------------------------- g) Bonuslar halkın sıkıntısını örtmez (düzeltme turu)
  const big = JSON.parse(raw);
  localStorage.setItem('lmgame.save.v2', JSON.stringify(big));
  game.events.emit('ui:load');
  await new Promise((r) => setTimeout(r, 50));
  s = game.state;
  s.time.paused = true;
  s.town.heartAt = 0;
  const own = s.characters.map((c) => ({ ...c.needs }));
  const atNeeds = (avg) => {
    let lo = 0;
    let hi = 3;
    const set = (k) => s.characters.forEach((c, i) => { for (const n of Object.keys(own[i])) c.needs[n] = Math.min(100, own[i][n] * k); });
    for (let i = 0; i < 40; i++) { const k = (lo + hi) / 2; set(k); if (TS.welfareBreakdown(s).parts.needs < avg) lo = k; else hi = k; }
    return TS.townHappiness(s);
  };
  const curve = {};
  for (let a = 90; a >= 40; a -= 1) curve[a] = atNeeds(a);
  const list = [90, 80, 70, 60, 50, 40].map((a) => `${a}: ${n1(curve[a])}`).join(' · ');
  check('g) save-v42: ihtiyaç %90dan %40a inerken refah hiç artmaz', Array.from({ length: 50 }, (_, i) => 90 - i).every((a) => curve[a - 1] <= curve[a] + 0.02), list);
  check('g) %80in altında her 10 puanlık düşüşte refah en az 4 puan iner', Array.from({ length: 31 }, (_, i) => 80 - i).every((a) => curve[a] - curve[a - 10] >= 4), list);
  check('g) ihtiyaç %50 iken refah en çok %68', curve[50] <= 68, `${n1(curve[50])}`);
  atNeeds(60);
  const low = await rowsOf();
  check('g) dökümde yalnızca sayılan bonus yazar, büyük eksi satır yok, toplam tutar', low.rows.some((r) => /^Yapı ve olay bonusları: \+\d+ \(en çok bu kadarı sayılır\)$/.test(r)) && !low.big.length && Math.abs(low.sum - Math.round(TS.townHappiness(s))) <= 1, low.rows.join(' | '));
  atNeeds(83);
  const mid83 = await rowsOf();
  check('g) olağan günde de öyle: +15', mid83.rows.some((r) => r.startsWith('Yapı ve olay bonusları: +15 (en çok')) && !mid83.big.length && Math.abs(mid83.sum - Math.round(TS.townHappiness(s))) <= 1, mid83.rows.join(' | '));
  game.ui.modals.closeCurrent();
  let same51 = true;
  for (let needs = 40; needs <= 100; needs += 5) for (const bonus of [-8, 0, 4]) {
    const now = W.composeWelfare({ needs, bonus }).value;
    if (Math.abs(now - W.softTop(needs + bonus, needs)) > 1e-9) same51 = false;
  }
  check('g) bonusu payın altında olan kasabada refah aynı kalır', same51);

  // ---------------------------------------------------------------- c) Eski kayıt
  const data = JSON.parse(raw);
  for (const c of data.characters) c.loyalty = -70;
  const load = async (d) => { localStorage.setItem('lmgame.save.v2', JSON.stringify(d)); game.events.emit('ui:load'); await new Promise((r) => setTimeout(r, 50)); s = game.state; s.time.speed = 4; };
  await load(data);
  const oldRule = Math.max(0, Math.min(100, (() => { const needs = s.characters.reduce((a, c) => a + TS.happinessOf(c), 0) / s.characters.length; return (needs * Land.aestheticWelfareMultiplier(s) + TS.townHappinessBonus(s)) * Gold.goldenWelfareMultiplier(s); })()) - (await import('/src/systems/LateGame.js')).lateDiscontent(s));
  const first = TS.townHappiness(s);
  const before = { tier: s.town.tier, reached: JSON.stringify(s.town.reached), goals: JSON.stringify(s.milestones) };
  check('c) eski kayıt açılınca refah eski kuralın verdiği değerden başlar', data.town.heartAt === undefined && Math.abs(first - oldRule) < 0.5, `${n1(first)} / ${n1(oldRule)}`);
  // İhtiyaçlar donuk: yalnızca yeni payın ilk saatteki etkisi
  const s0 = structuredClone(s.characters.map((c) => ({ ...c.needs })));
  const buffs = { ...s.buffs };
  const freeze = () => { s.characters.forEach((c, i) => Object.assign(c.needs, s0[i])); };
  let swing = 0;
  for (let i = 0; i < 15; i++) { sim.step(15); freeze(); setLoyalty(-70); swing = Math.max(swing, Math.abs(TS.townHappiness(s) - first)); }
  check('c) ilk saatte en çok 2 puan oynar', swing <= 2, `${n1(swing)} puan`);
  check('c) kademe ve biten hedefler aynı', s.town.tier === before.tier && JSON.stringify(s.town.reached) === before.reached && JSON.stringify(s.milestones) === before.goals);
  const saved = JSON.parse(JSON.stringify(s.serialize ? s.serialize() : s.toJSON()));
  const half = s.town.heartAt;
  await load({ ...data, ...saved });
  check('c) yeniden yükleme geçişi baştan başlatmaz; sürüm 43 kalır', s.town.heartAt === half && (saved.version ?? 43) === 43, `${s.town.heartAt} / ${half}`);
  s.time.day += 2;
  s.time.hour = Math.min(23, s.time.hour + 1);
  setLoyalty(-70);
  Object.assign(s.buffs, buffs);
  const settled = TS.townHappiness(s);
  check('c) iki gün sonra yeni pay tümüyle yerinde', W.settleShare(s) === 1 && first - settled >= 10, `${n1(first)} -> ${n1(settled)}`);
  return out;
}, raw);
results.push(...out);
const ok = report(errors);
await browser.close();
process.exit(ok ? 0 : 1);
