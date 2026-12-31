// (57) 36 seçeneği gerçek kasabada baştan sona oynatır: görüşler, seçim, aynı gün, iz, sohbet, dönüş. Sonuç: JSON (ölçüm) ve oyun günlüğü (md).
//   node tools/sim/echo-log.mjs --save save-v42-takvim --part 1/3 --out klasör     (parçalar yan yana koşar)
//   node tools/sim/echo-log.mjs --merge klasör --md docs/playtest/57-kararlar.md   (parçaları birleştirir, özet ve günlük yazar)
//   --only karar.seçenek[,...]   yalnızca bunlar
import fs from 'fs';
import path from 'path';
import { openGame, parseArgs } from './lib.mjs';
import { readSave, installEcho } from './scene57.mjs';

const ACT_NAMES = { cairn: 'kurdeleli taş yığını', luggage: 'kapıda bohça', tracks: 'tekerlek izleri', doll: 'düşen bez bebek', bunting: 'renkli flamalar', sazRest: 'unutulan saz', songSheet: 'nota levhası', petals: 'çiçek yaprakları ve notalar', anvil: 'örs', planks: 'kalas yığını', weathercock: 'rüzgâr horozu', branches: 'kırık dallar', tiles: 'düşen kiremitler', dogBed: 'köpek minderi', campfire: 'küçük ateş', paws: 'pati izleri', plaque: 'usta levhası', tableClean: 'çiçekli masa', toolRack: 'asılı aletler', fold: 'araya çekilmiş ip', stool: 'boş tabure', wet: 'sulanmış toprak', buckets: 'kovalar', sacks: 'çuvallar', cracked: 'çatlak toprak', scarecrow: 'korkuluk', royalBanner: 'krallık bayrağı', receipt: 'damgalı makbuz', decree: 'yırtık ferman', sign: 'levha', herbRack: 'kuruyan otlar', soup: 'kapıda çorba tası', stageBoards: 'sahne tahtaları', costumeBox: 'kostüm sandığı', puppetBox: 'sandık tiyatrosu', torchPost: 'yanan meşale', sheaf: 'başak demetleri', basket: 'sepetler', crates: 'boş kasalar', seat: 'yeni oturma sırası', sapling: 'fidan', easel: 'resim sehpası', barrel: 'yağmur fıçısı', washStand: 'el yıkama yeri', giftBox: 'hediye paketi', 'kuşak:iron': 'demir kuşaklı yapılar', 'kuşak:plank': 'kalas çakılmış yapılar', 'yükselen çit': 'yükseltilmiş ağıl çiti' };

const { options } = parseArgs();
if (options.merge) await merge(options.merge, options.md);
else await play();

async function play() {
  const name = options.save ?? 'save-v42-takvim';
  const raw = readSave(name);
  const { browser, page, errors } = await openGame({ seed: 42 });
  await installEcho(page);
  let keys = await page.evaluate(() => echo57.keys);
  if (options.only) keys = keys.filter((k) => String(options.only).split(',').includes(k));
  const [part, parts] = String(options.part ?? '1/1').split('/').map(Number);
  keys = keys.filter((_k, i) => i % parts === part - 1);
  const out = [];
  for (const key of keys) {
    out.push(await page.evaluate(({ raw, key }) => {
      const H = echo57;
      const [k, o] = key.split('.');
      const def = H.DILEMMAS[k];
      H.load(raw, def.requires?.seasons ?? null);
      const st = game.state;
      if (st.time.hour >= 9) H.to(3);
      const did = H.prepare(k, o);
      H.to(H.hourOf(k));
      did.push(...H.prepare(k, o));
      const sc = game.scenes.current;
      const r = { key, season: H.seasonName(), sky: st.weather.type, asked: `${String(st.time.hour).padStart(2, '0')}:00`, did: [...new Set(did)], pop: st.characters.length, day: st.time.day, talks: [], traces: [], bad: [] };
      if (!H.open(k)) return { ...r, bad: ['karar açılmadı'] };
      const active = st.dilemma.active;
      r.title = active.title;
      r.text = active.text ?? def.text;
      r.options = active.options.map((x, i) => ({ id: x.id, label: x.label ?? def.options[i].label, detail: x.detail ?? def.options[i].detail, ok: x.ok }));
      const nameOf = (id) => st.characters.find((c) => c.id === id);
      r.views = (active.views ?? []).map((v) => { const c = nameOf(v.id); return { who: c.name, age: c.isChild ? 'çocuk' : c.lifeStage === 'elder' ? 'yaşlı' : c.lifeStage === 'youth' ? 'genç' : 'yetişkin', traits: c.traits, o: v.o, t: v.t }; });
      r.before = Object.fromEntries(['food', 'gold', 'wood', 'wool'].map((x) => [x, Math.round(st.resources[x] ?? 0)]));
      const loyal = new Map(st.characters.map((c) => [c.id, c.loyalty]));
      let resolved = null;
      let returned = null;
      const offs = [
        game.events.on('dilemma:resolved', (p) => (resolved = p)),
        game.events.on('echo:returned', (p) => (returned = { text: p.text, line: p.line, short: p.short, day: st.time.day, hour: st.time.hour })),
      ];
      if (!H.choose(o)) { offs.forEach((f) => f?.()); return { ...r, bad: [`seçilemedi: ${JSON.stringify(st.dilemma.active.options)}`] }; }
      r.result = resolved.result;
      const echo = H.echo();
      r.heard = (echo.v ?? []).map(([id, s]) => ({ who: nameOf(id)?.name, s, d: Math.round((nameOf(id)?.loyalty ?? 0) - (loyal.get(id) ?? 0)) }));
      let scene = H.scene('day');
      if (!scene && key !== 'lostChild.wait') r.bad.push('aynı gün sahnesi kurulamadı');
      if (def.requires?.seasons && !def.requires.seasons.some((x) => H.seasonKey() === x)) r.bad.push('yanlış mevsim');
      if (def.requires?.dryDays && st.weather.rain > 0) r.bad.push('yağmurda kuraklık');
      const start = st.totalMinutes;
      const roles = (s) => s.guests.length + s.folk.filter((f) => f.c && f.m.arrived).length;
      let firstSeen = null;
      let peak = 0;
      const seenTalk = new Set();
      const seenChars = new Map();
      const daily = [];
      const talk = () => {
        for (const c of sc.talk?.active ?? []) {
          if (c.topicId !== 'town_decision' || seenTalk.has(c)) continue;
          seenTalk.add(c);
          r.talks.push({ day: st.time.day, variant: c.variant, turns: (c.turns ?? []).map((t) => ({ who: nameOf(t.who)?.name, text: t.text })) });
        }
      };
      let n = 0;
      let lastDay = -1;
      while (n++ < 225 * 24 * 14) {
        H.tick();
        scene ??= H.scene('day');
        if (st.dilemma.active?.kind === 'echo') {
          const a = st.dilemma.active;
          r.ask = { title: a.title, text: a.text, options: a.options.map((x) => ({ label: x.label, detail: x.detail, ok: x.ok })) };
          const pick = (parseInt(key.length, 10) + r.day) % 2 === 0 ? a.options.find((x) => x.ok) : a.options.find((x) => x.id === a.defaultId);
          r.answer = pick.label;
          H.choose(pick.id);
        }
        if (scene && n % 5 === 0 && scene.phase === 'play') {
          peak = Math.max(peak, roles(scene));
          if (firstSeen === null && (roles(scene) || scene.props.length)) firstSeen = st.totalMinutes - start;
        }
        if (n % 20 === 0) {
          talk();
          for (const s of sc.echoes.scenes) if (s.kind === 'daily' && s.lines.length && !daily.includes(s)) daily.push(s);
        }
        if (st.time.day !== lastDay && st.time.hour === 12) {
          lastDay = st.time.day;
          r.traces.push({ day: st.time.day - r.day, n: sc.echoes.traces.length, kinds: [...new Set(sc.echoes.traces.map((t) => t.kind ?? (t.brace ? `kuşak:${t.brace}` : 'yükselen çit')))] });
        }
        if (echo.x) break;
        if (returned && st.time.day > returned.day + 1) break;
      }
      offs.forEach((f) => f?.());
      const log = sc.echoes.log;
      const dayLog = log.find((l) => l.t === 'scene' && l.kind === 'day');
      const backLog = log.find((l) => l.t === 'scene' && l.kind === 'back');
      Object.assign(r, { firstSeen, peak, dayScene: dayLog ?? null, backScene: backLog ?? null, returned, cancel: echo.x ?? null, due: echo.u - echo.d, daily: daily.map((s) => s.lines) });
      const words = [...(dayLog?.lines ?? []), ...(backLog?.lines ?? []), ...daily.flatMap((s) => s.lines), ...r.talks.flatMap((t) => t.turns)].map((x) => x.text);
      if (words.some((t) => t.length > 45 || t.includes('…') || /[{}]/.test(t))) r.bad.push('kesik ya da uzun söz');
      if (r.views.some((v) => v.t.length > 70 || /[{}]/.test(v.t))) r.bad.push('uzun görüş');
      if (new Set(r.views.map((v) => v.o)).size < 2) r.bad.push('tek görüş');
      const limit = k === 'lostChild' ? 14 * 60 : 360; // kayıp çocuk: ertesi sabah 08:00'e kadar
      if (firstSeen === null || firstSeen > limit) r.bad.push(`aynı gün geç: ${firstSeen}`);
      if (returned && (returned.day - r.day < 3 || returned.day - r.day > 12)) r.bad.push('dönüş günü');
      if (!returned && !echo.x) r.bad.push('dönüş gelmedi');
      if (returned && /[{}]|undefined|null/.test(returned.text + (returned.line ?? '{') + (returned.short ?? '{'))) r.bad.push('dönüş metni');
      void seenChars;
      return r;
    }, { raw, key }));
    const last = out.at(-1);
    console.log(`${key} ${last.bad.length ? `SORUN ${last.bad.join(' · ')}` : 'tamam'} · ilk ${last.firstSeen} dk · en çok ${last.peak} kişi · dönüş ${last.returned ? last.returned.day - last.day : last.cancel}`);
  }
  if (errors.length) console.log('sayfa hataları:', errors.slice(0, 4).join('\n'));
  if (options.out) {
    fs.mkdirSync(options.out, { recursive: true });
    fs.writeFileSync(path.join(options.out, `${name}.${part}-${parts}.json`), JSON.stringify({ save: name, errors, runs: out }, null, 1));
  }
  await browser.close();
}


async function merge(dir, md) {
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.json')).sort();
  const all = files.flatMap((f) => { const d = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')); return d.runs.map((r) => ({ ...r, save: d.save })); });
  const saves = [...new Set(all.map((r) => r.save))];
  const lines = [];
  for (const s of saves) {
    const list = all.filter((r) => r.save === s);
    const vis = list.flatMap((r) => [r.dayScene?.vis, r.backScene?.vis]).filter((v) => v?.n);
    const sum = (k) => vis.reduce((a, v) => a + v[k], 0);
    const back = list.filter((r) => r.returned);
    lines.push(`${s}: ${list.length} seçenek · sorunlu ${list.filter((r) => r.bad.length).length} · görünür ${sum('ok')}/${sum('n')} (%${Math.round((sum('ok') / Math.max(1, sum('n'))) * 1000) / 10}) · ilk görünme en geç ${Math.max(...list.map((r) => r.firstSeen ?? 999))} dk · iz en az ${Math.min(...list.map((r) => r.traces.filter((t) => t.day >= 0 && t.n && (!r.returned || t.day + r.day <= r.returned.day)).length))} gün · dönüş ${back.length} (${Math.min(...back.map((r) => r.returned.day - r.day))}-${Math.max(...back.map((r) => r.returned.day - r.day))}. gün) · iptal ${list.filter((r) => r.cancel).map((r) => `${r.key}: ${r.cancel}`).join(', ') || 'yok'} · sohbet ${list.reduce((a, r) => a + r.talks.length, 0)} (${list.filter((r) => r.talks.length).length} seçenekte)`);
    for (const r of list) if (r.bad.length) lines.push(`  ${r.key}: ${r.bad.join(' · ')}`);
  }
  console.log(lines.join('\n'));
  if (!md) return;
  const { ECHO_SCENES } = await import('../../src/data/echoScenes.js');
  const { DILEMMAS } = await import('../../src/data/dilemmas.js');
  const doc = ['# Aşama 57 — Sözün Ağırlığı: 36 seçeneğin oyun günlüğü', '', 'Son kodla, gerçek kayıtlarda oynatıldı (`tools/sim/echo-log.mjs`). Her seçenek için oyuncunun gördüğü her şey sırayla yazar. İkinci seçim soran dönüşlerde araç seçeneklerden birini seçti.', '', ...lines.filter((l) => !l.startsWith('  ')).map((l) => `- ${l}`), ''];
  const keys = [...new Set(all.map((r) => r.key))].sort((a, b) => Object.keys(ECHO_SCENES).indexOf(a) - Object.keys(ECHO_SCENES).indexOf(b));
  let last = '';
  keys.forEach((key, i) => {
    const runs = all.filter((r) => r.key === key && r.returned);
    const r = runs[i % Math.max(1, runs.length)] ?? all.find((x) => x.key === key);
    const other = all.find((x) => x.key === key && x !== r);
    const [k, o] = key.split('.');
    const def = DILEMMAS[k];
    if (k !== last) { doc.push(`## ${r.title ?? def.title}`, '', `> ${r.text}`, ''); last = k; }
    const opt = r.options?.find((x) => x.id === o);
    doc.push(`### Seçim: ${opt?.label ?? o}`, '', `*${r.save} · Gün ${r.day}, ${r.asked} · ${r.season} · ${r.pop} sakin${r.did.length ? ` · hazırlık: ${r.did.join(', ')}` : ''}*`, '');
    doc.push('**Sakinler ne diyor?**');
    for (const v of r.views ?? []) doc.push(`- ${v.who} (${v.age}): "${v.t}" → ${r.options.find((x) => x.id === v.o)?.label}`);
    doc.push('', `**Seçim:** ${opt?.label} (${opt?.detail})`, `**Sonuç kartı:** ${r.result}`);
    if (r.heard?.length) doc.push(`**Görüşü sorulanlar:** ${r.heard.map((x) => `${x.who} ${x.s > 0 ? 'memnun' : 'kırgın'}`).join(', ')}`);
    const d = r.dayScene;
    const clock = (m) => (m === null || m === undefined ? '?' : `${String(Math.floor((m % 1440) / 60)).padStart(2, '0')}:${String(Math.floor(m % 60)).padStart(2, '0')}`);
    if (d) {
      const S = ECHO_SCENES[key];
      doc.push('', `**${d.playAt >= r.day * 1440 ? 'Ertesi sabah' : 'Aynı gün'} (${clock(d.playAt)}–${clock(d.endAt)}):** ${S.guests.length ? `${S.guests.length} yolcu` : 'yalnızca sakinler'}, en çok ${r.peak} kişi bir arada.${S.props.length ? ` Haritada: ${S.props.map((p) => ({ cauldron: 'kaynayan kazan', smallStage: 'küçük sahne', stage: 'perdeli tiyatro sahnesi', watchFire: 'nöbet ateşi', table: 'sofra', longTable: 'uzun sofra', desk: 'memurun masası', barrier: 'kapalı kapı engeli' }[p[0]] ?? ACT_NAMES[p[0]] ?? p[0])).filter((x, n, a) => a.indexOf(x) === n).join(', ')}.` : ' Arabalarıyla gelip geçerler ya da kapıda vedalaşırlar.'}`);
      for (const l of d.lines) doc.push(`- ${/^g/.test(l.key) ? `*${l.who}*` : l.who}: "${l.text}"`);
    }
    const kinds = [...new Set(r.traces.filter((t) => !r.returned || t.day + r.day <= r.returned.day).flatMap((t) => t.kinds))];
    doc.push('', `**İz (${r.traces.filter((t) => t.n && (!r.returned || t.day + r.day <= r.returned.day)).length} gün):** ${kinds.map((x) => ACT_NAMES[x] ?? x).join(', ')}`);
    for (const list of r.daily ?? []) doc.push(`- Akşamüstü: ${list.map((l) => `${l.who}: "${l.text}"`).join(' / ')}`);
    const talks = [...(r.talks ?? []), ...(r.talks?.length ? [] : other?.talks ?? [])].slice(0, 2);
    if (talks.length) { doc.push('', '**Sonraki günlerin sohbeti:**'); for (const t of talks) doc.push(`- Gün ${t.day}: ${t.turns.map((x) => `${x.who}: "${x.text}"`).join(' — ')}`); }
    if (r.ask) { doc.push('', `**Dönüş (${r.returned ? r.returned.day - r.day : '?'} gün sonra) · ${r.ask.title}:** ${r.ask.text}`); for (const x of r.ask.options) doc.push(`- ${x.label} (${x.detail})`); doc.push(`- *Seçilen:* ${r.answer}`); }
    if (r.returned) doc.push('', `**Dönüş kartı (${r.returned.day - r.day} gün sonra, ${String(r.returned.hour).padStart(2, '0')}:00):** ${r.returned.text}`);
    else doc.push('', `**Dönüş:** ${r.cancel ? `iptal (${r.cancel})` : 'gelmedi'}`);
    for (const l of r.backScene?.lines ?? []) doc.push(`- ${/^g/.test(l.key) ? `*${l.who}*` : l.who}: "${l.text}"`);
    if (r.returned?.short) doc.push(`- *Yıllık:* ${r.returned.short}`);
    doc.push('');
  });
  fs.writeFileSync(md, doc.join('\n'));
  console.log(`${md} yazıldı (${keys.length} seçenek)`);
}
