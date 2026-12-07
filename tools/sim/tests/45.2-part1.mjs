// Aşama 45.2 (Bölüm 1) testi: atışma temel olasılığı çarpanı ve reconcile arzusunun kendiliğinden tamamlanması.
// Kullanım: node tools/sim/tests/45.2-part1.mjs [--verbose]   ya da   node tools/sim/gate.mjs --quick --only 45.2-part1
import { openGame, createChecks, STEPS_PER_HOUR } from '../lib.mjs';

const { browser, page, errors } = await openGame({ seed: 48 });
const { results, report } = createChecks();

const out = await page.evaluate(async (S) => {
  const { game, sim } = window;
  const sc = game.scenes.current;
  const s = game.state;
  const { CONFLICT } = await import('/src/data/family.js');
  const { addTag, removeTag } = await import('/src/systems/Chemistry.js');

  const out = [];
  const check = (name, ok, detail = '') => out.push({ name, ok: Boolean(ok), detail });

  sim.step(S * 4);
  const adults = s.characters.filter((c) => !c.role && !c.isChild);
  const [a, b, c3, d4] = adults;

  // 1) CONFLICT.baseChanceMultiplier tanımlı (< 1) ve tryQuarrel uyguluyor
  const baseCfgOk = Number.isFinite(CONFLICT.baseChanceMultiplier) && CONFLICT.baseChanceMultiplier > 0 && CONFLICT.baseChanceMultiplier < 1;
  a.traits = ['cheerful'];
  b.traits = ['grumpy'];
  sc.conflicts.cooldowns.clear();
  const qBefore = s.stats.quarrels ?? 0;
  // baseChanceMultiplier sıfırlanırsa hiç atışma çıkmaz; gerçek değeriyle çalışır
  const savedMul = CONFLICT.baseChanceMultiplier;
  CONFLICT.baseChanceMultiplier = 0;
  for (let i = 0; i < 40; i++) sc.conflicts.tryQuarrel(a, b, 'work', 1, null);
  const qAtZero = (s.stats.quarrels ?? 0) === qBefore;
  CONFLICT.baseChanceMultiplier = savedMul;
  check('1) CONFLICT.baseChanceMultiplier tanımlı (< 1) ve tryQuarrel üzerinde etkili', baseCfgOk && qAtZero, `mul=${savedMul}, zeroOk=${qAtZero}`);

  // 2) reconcile: 'resentful' etiketi bitince (puan >= -25) saatlik sweep ile fulfilled olur (expired/void değil)
  s.wants = s.wants ?? { rolled: {}, fulfilled: {}, expired: {} };
  a.wants = [{ key: 'reconcile', since: s.totalMinutes, until: s.totalMinutes + 4 * 1440, whoId: b.id, whoName: b.name }];
  a.wantLog = [];
  addTag(a, b.id, 'resentful', s.totalMinutes);
  sc.relationships.set(a, b, 5);
  removeTag(a, b.id, 'resentful');
  const f1Before = s.wants.fulfilled.reconcile ?? 0;
  sc.wants.sweep(a, s.totalMinutes);
  const log1 = a.wantLog.at(-1);
  const tagEndedFulfilled = !a.wants.some((w) => w.key === 'reconcile') && (s.wants.fulfilled.reconcile ?? 0) === f1Before + 1 && log1?.outcome === 'fulfilled';
  check('2) reconcile: resentful etiketi bitince arzu fulfilled sayılır', tagEndedFulfilled, `outcome=${log1?.outcome}, fulfilled=${s.wants.fulfilled.reconcile}`);

  // 3) reconcile: puan -30 -> -10 yükselince (resentful yok) arzu fulfilled olur
  a.wants = [{ key: 'reconcile', since: s.totalMinutes, until: s.totalMinutes + 4 * 1440, whoId: c3.id, whoName: c3.name }];
  a.wantLog = [];
  removeTag(a, c3.id, 'resentful');
  sc.relationships.set(a, c3, -30);
  const f2Before = s.wants.fulfilled.reconcile ?? 0;
  sc.relationships.add(a, c3, 20); // -30 -> -10 (rival -> stranger, levelUp tetiklenir)
  const log2 = a.wantLog.at(-1);
  const thresholdFulfilled = !a.wants.some((w) => w.key === 'reconcile') && (s.wants.fulfilled.reconcile ?? 0) === f2Before + 1 && log2?.outcome === 'fulfilled';
  check('3) reconcile: ilişki eşiği aşılınca arzu fulfilled sayılır', thresholdFulfilled, `outcome=${log2?.outcome}, fulfilled=${s.wants.fulfilled.reconcile}`);

  // 4) reconcile: hedef ölür/ayrılırsa fulfilled OLMAZ (void); küslük sürerken süre dolarsa expired olur
  a.wants = [{ key: 'reconcile', since: s.totalMinutes, until: s.totalMinutes + 4 * 1440, whoId: 999999, whoName: 'Yok' }];
  a.wantLog = [];
  const f3Before = s.wants.fulfilled.reconcile ?? 0;
  sc.wants.sweep(a, s.totalMinutes);
  const logMissing = a.wantLog.at(-1);
  const missingNotFulfilled = logMissing?.outcome === 'void' && (s.wants.fulfilled.reconcile ?? 0) === f3Before;

  sc.relationships.set(a, d4, -35);
  a.wants = [{ key: 'reconcile', since: s.totalMinutes - 5 * 1440, until: s.totalMinutes - 10, whoId: d4.id, whoName: d4.name }];
  a.wantLog = [];
  const expBefore = s.wants.expired.reconcile ?? 0;
  sc.wants.sweep(a, s.totalMinutes);
  const logExp = a.wantLog.at(-1);
  const stillFeudExpired = logExp?.outcome === 'expired' && (s.wants.expired.reconcile ?? 0) === expBefore + 1 && (s.wants.fulfilled.reconcile ?? 0) === f3Before;

  check('4) reconcile: hedef yoksa void olur; küslük sürerken süre dolunca expired olur', missingNotFulfilled && stillFeudExpired, `missing=${logMissing?.outcome}, exp=${logExp?.outcome}`);

  return out;
}, STEPS_PER_HOUR);

results.push(...out);
const ok = report(errors);
await browser.close();
process.exit(ok ? 0 : 1);
