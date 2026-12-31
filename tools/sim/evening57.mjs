// (57) Akşam kararlarında sahnedeki sakin sayısı: gerçek kasabada 11:00-20:30 arası her 10 oyun dakikasında sayar.
//   node tools/sim/evening57.mjs [--save save-v42] [--only bards.fair,...] [--json]
// uygun: o sırada boşta olan, kişiliği uygun sakin (sahnedekiler dahil). Yalnız ölçer, oyunu değiştirmez.
import { openGame, parseArgs } from './lib.mjs';
import { readSave, installEcho, eveningCount } from './scene57.mjs';

const { options } = parseArgs();
const KEYS = ['bards.fair', 'bards.show', 'travelingTheater.pay', 'bumperHarvest.feast', 'masterOffer.feast'];
const keys = options.only ? String(options.only).split(',') : KEYS;
const { browser, page, errors } = await openGame({ seed: 42 });
await installEcho(page);
for (const save of options.save ? [options.save] : ['save-v42', 'save-v42-takvim']) {
  const raw = readSave(save);
  for (const key of keys) {
    const r = await eveningCount(page, raw, key);
    if (options.json) { console.log(JSON.stringify({ save, ...r })); continue; }
    console.log(`${save} ${key} · ${r.pop} sakin · meydana ${r.dist} karo · şenlik ${r.festival ?? '-'} · görünür %${Math.round(r.vis * 100)}`);
    console.log(`   saat   ${r.hours.map((h) => String(h.h).padStart(5)).join('')}`);
    console.log(`   sahne  ${r.hours.map((h) => String(h.in).padStart(5)).join('')}`);
    console.log(`   uygun  ${r.hours.map((h) => String(h.fit).padStart(5)).join('')}   en iyi saat: ${r.best.from} en az ${r.best.min} kişi, uygunların en az %${Math.round(r.best.share * 100)}'i`);
  }
}
if (errors.length) console.log(errors.slice(0, 3));
await browser.close();
