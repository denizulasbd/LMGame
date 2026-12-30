// (56) Mahalle sahne günlüğü: iki gerçek kayıtta art arda oynanan sahneleri eleme yapmadan docs/playtest/56-sahneler.md'ye yazar.
// Kullanım: node tools/sim/mahalle-log.mjs [kasaba başına en az sahne = 40]
import { readFileSync, writeFileSync } from 'node:fs';
import { openGame, STEPS_PER_HOUR } from './lib.mjs';

const want = Number(process.argv[2] ?? 40);
const towns = [['save-v42-takvim', 'Kasaba 1: save-v42-takvim'], ['save-v42', 'Kasaba 2: save-v42']];
const out = ['# Aşama 56 — Mahalle Hayatı sahne günlüğü', '',
  `İki gerçek kayıtta (4x hız) art arda oynanan sahneler, eleme yapılmadan. Her kasabada en az ${want} sahne.`,
  'Üretim: `node tools/sim/mahalle-log.mjs`', ''];
const summary = [];

for (const [fixture, title] of towns) {
  const raw = JSON.parse(readFileSync(new URL(`./fixtures/${fixture}.json`, import.meta.url), 'utf8'));
  const { browser, page, errors } = await openGame({ seed: 42 });
  const res = await page.evaluate(async ({ raw, want, sph }) => {
    const { MAHALLE_SCENES } = await import('/src/data/mahalle.js');
    const { TRAITS } = await import('/src/data/characters.js');
    const { QUIRKS } = await import('/src/data/social.js');
    const { WEATHER_TYPES } = await import('/src/data/weather.js');
    game.state.restore(raw);
    game.scenes.switchTo('town');
    const sc = game.scenes.current;
    game.state.time.speed = 4;
    const seen = new Map();
    const startDay = game.state.time.day;
    const done = () => [...seen.values()].length;
    for (let h = 0; h < 24 * 20 && done() < want; h++) {
      for (let i = 0; i < sph; i++) { game.state.time.paused = false; game.update(1 / 60); }
      for (const l of sc.mahalle.log) if (!seen.has(l.id)) seen.set(l.id, JSON.parse(JSON.stringify(l)));
    }
    const list = [...seen.values()].sort((a, b) => a.id - b.id);
    for (const l of list) {
      l.weatherName = WEATHER_TYPES?.[l.weather]?.name ?? l.weather;
      l.labels = MAHALLE_SCENES[l.key].roleLabels;
      for (const m of l.members) m.traitNames = m.traits.map((t) => TRAITS[t]?.name ?? QUIRKS[t]?.name ?? t);
    }
    return { list, days: game.state.time.day - startDay + 1, kids: game.state.characters.filter((c) => c.isChild).length, people: game.state.characters.length };
  }, { raw, want, sph: STEPS_PER_HOUR });
  if (errors.length) console.log(errors.slice(0, 3));
  await browser.close();

  const seasons = { spring: 'İlkbahar', summer: 'Yaz', autumn: 'Sonbahar', winter: 'Kış' };
  out.push(`## ${title} (${res.people} sakin, ${res.kids} çocuk, ${res.days} gün, ${res.list.length} sahne)`, '');
  let solo = 0, twice = 0, done = 0;
  res.list.forEach((l, i) => {
    if (l.completed) done++;
    const speakers = new Set(l.lines.map((x) => x.who));
    if (l.completed && speakers.size < 2) solo++;
    if (l.lines.some((x, k) => k && x.who === l.lines[k - 1].who && x.phase === l.lines[k - 1].phase)) twice++;
    out.push(`### ${i + 1}. ${l.name} (\`${l.key}\`) — ${l.completed ? 'Tamamlandı' : `Dağıldı (${l.reason})`}`,
      `- **Zaman & hava:** ${l.day}. gün ${String(l.hour).padStart(2, '0')}:${String(l.minute ?? 0).padStart(2, '0')} · ${seasons[l.season] ?? l.season}, ${l.weatherName}`,
      `- **Yer:** ${l.place} (karo ${l.anchor.x},${l.anchor.y}; görünürlük %${Math.round(l.visibleRatio * 100)}, asıl olay ${l.mainRealSeconds} sn)`,
      `- **Kişiler:** ${l.members.map((m) => `${m.name} (${m.role}; ${m.traitNames.join(', ')}) — ${l.labels?.[m.role] ?? m.role}`).join(' · ')}`,
      `- **Olanlar:** ${l.steps.map((s) => (typeof s === 'string' ? s : s.text ?? s.label)).join(' → ')}`,
      '- **Sözler:**', ...l.lines.map((x) => `  - *${x.name}* (${x.phase}): "${x.text}"`), '');
  });
  summary.push(`${fixture}: ${res.list.length} sahne / ${res.days} gün, tamamlanan ${done}, tek konuşmacılı ${solo}, art arda aynı kişi ${twice}`);
}
writeFileSync(new URL('../../docs/playtest/56-sahneler.md', import.meta.url), out.join('\n'));
console.log(summary.join('\n'));
