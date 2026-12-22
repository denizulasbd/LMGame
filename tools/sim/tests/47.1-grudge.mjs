// Aşama 47.1 testi: Atışma Hafızası (soğuma süresi, mesafeli barışma, yavaş güven, dostluk eşiği, kayıt).
// Kullanım: node tools/sim/tests/47.1-grudge.mjs [--verbose]
import { openGame, createChecks } from '../lib.mjs';

const { browser, page, errors } = await openGame({ seed: 5 });
const { results, report } = createChecks();
results.push(...(await page.evaluate(async () => {
  const out = [];
  const c = (name, ok, detail = '') => out.push({ name, ok: Boolean(ok), detail });
  const G = await import('/src/systems/Grudge.js');
  const { GRUDGE } = await import('/src/data/grudge.js');
  const C = await import('/src/systems/Chemistry.js');
  const { game } = window;
  const st = game.state;
  const sc = game.scenes.current;
  const R = sc.relationships;
  st.time.day = 40;
  const setNow = (t) => { st.time.day = Math.floor(t / 1440) + 1; st.time.hour = Math.floor((t % 1440) / 60); st.time.minute = t % 60; };
  const people = st.characters.filter((x) => !x.role && !x.isChild && x.partnerId === null);
  const [a, b, d] = people;
  for (const x of people) { x.traits = []; x.quirk = null; x.wants = []; x.workplaceId = null; }
  const key = `${Math.min(a.id, b.id)}-${Math.max(a.id, b.id)}`;
  const chem = (x, y, v) => { C.refreshChemistry(st, x, y); x.relationships[y.id].chemistry = v; y.relationships[x.id].chemistry = v; };
  chem(a, b, 0);
  chem(a, d, 0);
  st.relationships[key] = 20;
  const t0 = st.totalMinutes;

  // tek atışma
  sc.conflicts.quarrel(a, b, null, 'chat', null);
  const first = 20 - R.get(a, b);
  c('atışma iki yönde de hatırlanır', G.feudCount(a, b, st.totalMinutes) === 1 && G.feudCount(b, a, st.totalMinutes) === 1);
  c('öfke soğumadan barışılmaz', !sc.conflicts.canReconcile(a, b));
  const cool = G.coolMinutes(a, b, 1);
  a.traits = ['grumpy'];
  const slow = G.coolMinutes(a, b, 1);
  a.traits = ['cheerful'];
  b.traits = ['cheerful'];
  const quick = G.coolMinutes(a, b, 1);
  a.traits = [];
  b.traits = [];
  c('huysuz geç, neşeli çabuk yatışır; barışmayı dileyen daha çabuk', slow > cool && quick < cool && G.coolMinutes(a, b, 1, true) < cool, `${slow / 60} / ${cool / 60} / ${quick / 60} saat`);
  setNow(t0 + cool + 5);
  c('soğuyunca barışabilirler', sc.conflicts.canReconcile(a, b));

  // sürekli atışan çift
  st.relationships[key] = 20;
  for (let i = 1; i <= 3; i++) { setNow(t0 + cool + i * 1500); if (i === 3) st.relationships[key] = 20; sc.conflicts.quarrel(a, b, null, 'chat', null); }
  const fourth = 20 - R.get(a, b);
  c('eski defterler: tekrarlayan atışma daha çok yaralar', fourth > first, `${first} → ${fourth} puan`);
  st.relationships[key] = -20;
  const cool4 = G.coolMinutes(a, b, 4);
  setNow(st.totalMinutes + cool4 + 10);
  for (let i = 0; i < 400 && R.get(a, b) < -10; i++) sc.conflicts.tryReconcile(a, b, 'inn', 5);
  c('sık atışan çift barışınca mesafeli başlar (+12 değil)', R.get(a, b) === GRUDGE.resetTo[3], `${R.get(a, b)} puan`);
  // aynı sohbet süresi: temiz çift ve kavgalı çift
  const k2 = `${Math.min(a.id, d.id)}-${Math.max(a.id, d.id)}`;
  st.relationships[k2] = 0;
  st.relationships[key] = 0;
  R.add(a, d, 10);
  R.add(a, b, 10);
  c('güven yavaş döner: aynı sohbet kavgalı çifti az yakınlaştırır', R.get(a, d) === 10 && R.get(a, b) < 4, `${R.get(a, d)} / ${R.get(a, b)}`);
  st.relationships[k2] = 39;
  st.relationships[key] = 39;
  R.add(a, d, 5);
  R.add(a, b, 25);
  c('sürekli atışan çift Dost olamaz, temiz çift olur', R.get(a, d) >= 40 && R.get(a, b) < 40, `${R.get(a, d)} / ${R.get(a, b)}`);
  const hint = G.feudHint(a, b, st.totalMinutes);
  c('sakin panelinde nedeni yazar', hint?.includes('4 kez'), hint);

  // kayıt
  const saved = C.pruneRelationsForSave(a.relationships);
  const back = C.sanitizeRelations(JSON.parse(JSON.stringify(saved)), a.id);
  c('kayıt: hafıza korunur; eski kayıtta alan yoksa temiz sayfa', back[b.id].feud.length === 4 && C.sanitizeRelations({ 9: { chemistry: 1 } })[9].feud === undefined && C.sanitizeRelations({ 9: { chemistry: 1, feud: ['x', null] } })[9].feud === undefined);

  // unutmak
  setNow(st.totalMinutes + (GRUDGE.windowDays + 1) * 1440);
  R.add(a, b, 25);
  c('iki hafta sakin geçince defter kapanır, dost olabilirler', G.feudCount(a, b, st.totalMinutes) === 0 && R.get(a, b) >= 40);
  // kimyası hiç tutmayan çift
  chem(a, d, -2);
  st.relationships[k2] = 30;
  R.add(a, d, 40);
  const strangers = R.get(a, d) < 40;
  a.partnerId = d.id; d.partnerId = a.id;
  R.add(a, d, 40);
  c('kimyası hiç tutmayan çift Tanıdık kalır; eşler bu kuralın dışında', strangers && R.get(a, d) >= 40);
  return out;
})));
const ok = report(errors);
await browser.close();
process.exit(ok ? 0 : 1);
