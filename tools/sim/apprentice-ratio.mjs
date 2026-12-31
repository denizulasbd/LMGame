// (56) --full kapısının ayrı işi: öğrenci çırağın telafisi 26 hayat tohumunun toplamında ±%3 (32.4'ten taşındı).
// Kullanım: node tools/sim/apprentice-ratio.mjs (sunucu açık olmalı)
import { createChecks } from './lib.mjs';
import { measureApprentices } from './apprentice.mjs';

const { results, report } = createChecks();
const errors = [];
const LIVES = Array.from({ length: 26 }, (_v, i) => i + 1);
const m = await measureApprentices(LIVES, errors);
results.push({
  name: 'ölçüm: 1-26 hayat tohumlarının toplamında öğrenci çırak, öğrenci olmayan çıraktan en çok %3 geride / önde (bir mesai günü)',
  ok: m.works && Math.abs(m.ratio - 1) <= 0.03,
  detail: m.detail,
});
const ok = report(errors);
console.log(`oran: ${m.detail}`);
process.exit(ok ? 0 : 1);
