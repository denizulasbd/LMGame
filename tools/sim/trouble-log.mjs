// (57.1) Komşu dertlerinin 30 yolunu gerçek kasabada baştan sona oynatır: neden geldi, pencere, seçim, an, iz, sohbet, dönüş.
//   node tools/sim/trouble-log.mjs --save save-v42 [--part 1/3] [--only shy.tell,...] --out klasör   (parçalar yan yana koşar)
//   node tools/sim/trouble-log.mjs --find-examples klasör/ornekler.json [--save save-v42-takvim]   (kişiliğe göre 8 örnek)
//   node tools/sim/trouble-log.mjs --merge klasör --md docs/playtest/57-1-dertler.md [--examples klasör/ornekler.json]
import fs from 'fs';
import path from 'path';
import { openGame, parseArgs } from './lib.mjs';
import { readSave, installEcho } from './scene57.mjs';
import { installTrouble } from './trouble57.mjs';

export const KEYS = ['shy.tell', 'shy.table', 'shy.time', 'night.quiet', 'night.move', 'night.walk', 'tired.rest', 'tired.help', 'tired.supper',
  'lonely.host', 'lonely.work', 'lonely.bench', 'path.own', 'path.family', 'path.week', 'crowded.move', 'crowded.fix', 'crowded.wait',
  'pup.keep', 'pup.town', 'pup.forest', 'purse.tell', 'purse.job', 'purse.loan', 'soup.a', 'soup.b', 'soup.both', 'retired.tales', 'retired.garden', 'retired.teach'];

/** Bir yol: sayfada baştan sona. */
export async function playPath(page, raw, key, { bad = null, prefer = null, pair = null } = {}) {
  return page.evaluate(({ raw, key, bad, prefer, pair }) => {
    const H = trouble57;
    const sc = () => game.scenes.current;
    const [k, o] = key.split('.');
    H.load(raw);
    sim.give({ wood: 100, gold: 100, food: 100 });
    const r = { key, did: H.prepare(k, o), fails: [] };
    const call = H.call(k, { o, bad, prefer, pair });
    if (call.fail) return { ...r, fails: [call.fail] };
    const st = game.state;
    r.day = st.time.day;
    r.hour = st.time.hour;
    r.why = H.why(k, call.w, call.w2);
    r.window = H.window();
    if (!r.window) return { ...r, fails: ['pencere açılmadı'] };
    const chosen = H.choose(o);
    if (!chosen?.echo) return { ...r, fails: ['seçilemedi'] };
    const ek = H.E.keyOf(chosen.echo);
    Object.assign(r, { result: chosen.result, bad: chosen.bad, changes: chosen.changes, memory: H.memory(chosen.w), ek, people: chosen.echo.n });
    r.moment = H.moment(ek);
    r.traces = H.traces(ek);
    r.talk = H.talks(ek);
    // iki iş denemesi gün atlayarak yaşanmaz: seçim yapılana dek kesintisiz oynanır
    for (let i = 0; i < 6 && (game.state.echoes.t.f ?? []).some((x) => x.e === 'trial'); i++) H.live(1);
    r.back = H.back(ek);
    r.loan = key === 'purse.loan' ? Number(game.state.echoes.q.find((e) => H.E.keyOf(e) === ek)?.y ?? 0) : null;
    if (r.moment.fail || !r.moment.played) r.fails.push(`an: ${r.moment.fail ?? 'oynamadı'}`);
    else if (!r.moment.lines.length) r.fails.push('an: söz yok');
    if (!r.traces.length) r.fails.push('iz yok');
    if (key !== 'purse.loan' && !r.talk?.out.length) r.fails.push('sohbet yok'); // borç sır kalır
    if (r.back.fail) r.fails.push(`dönüş: ${r.back.fail}`);
    else if (r.back.after < 3 || r.back.after > 12) r.fails.push(`dönüş ${r.back.after} gün`);
    return r;
  }, { raw, key, bad, prefer, pair });
}

/** "Gerçekten ne oldu": temiz bir sayfada aynı kayıttan aynı seçim, bu kez hiç gün atlamadan dört gün yaşanır. */
export async function playReal(page, raw, key, { bad = null, pair = null } = {}) {
  return page.evaluate(({ raw, key, bad, pair }) => {
    const H = trouble57;
    const [k, o] = key.split('.');
    H.load(raw);
    sim.give({ wood: 100, gold: 100, food: 100 });
    H.prepare(k, o);
    const call = H.call(k, { o, bad, pair });
    if (call.fail || !H.window()) return { fail: call.fail ?? 'pencere açılmadı' };
    H.watchReal(k, call.w, call.w2);
    H.choose(o);
    H.live(4);
    // mevsim denemesinin sonucu bir mevsim sonra gelir
    for (let i = 0; key === 'path.family' && i < 40 && (game.state.echoes.t.f ?? []).some((x) => x.e === 'season'); i++) { echo57.nights(1); echo57.to(13); }
    return { real: H.real.stop(), pair: { w: call.w, w2: call.w2 } };
  }, { raw, key, bad, pair });
}

/** Aynı seçenek, iki farklı kişi: biri iyi biri ters biter (en çok want örnek, dert başına bir). */
export async function findExamples(page, raw, save, want) {
  const out = [];
  // Önce her dertten bir örnek; yetmezse aynı derdin başka seçenekleri de sayılır
  for (const [key, again] of [...KEYS.map((k) => [k, false]), ...KEYS.map((k) => [k, true])]) {
    if (out.length >= want) break;
    if (out.some((x) => x.key === key) || (!again && out.some((x) => x.key.split('.')[0] === key.split('.')[0]))) continue;
    if (key === 'night.move') continue; // sonucu kişilik değil dostluk belirler: kişilik örneği sayılmaz
    const found = {};
    for (const bad of [false, true]) {
      found[bad ? 'bad' : 'good'] = await page.evaluate(({ raw, key, bad }) => {
        const H = trouble57;
        const [k, o] = key.split('.');
        H.load(raw);
        sim.give({ wood: 100, gold: 100 });
        H.prepare(k, o);
        const call = H.call(k, { o, bad });
        if (call.fail || !H.window()) return null;
        const why = H.why(k, call.w, call.w2);
        const chosen = H.choose(o);
        return chosen ? { who: call.who, why, result: chosen.result } : null;
      }, { raw, key, bad });
      if (!found[bad ? 'bad' : 'good']) break;
    }
    if (found.good && found.bad) out.push({ key, save, good: found.good, bad: found.bad });
  }
  return out;
}

export async function openTown() {
  const opened = await openGame({ seed: 42 });
  await installEcho(opened.page);
  await installTrouble(opened.page);
  return opened;
}

const STAGE_LINE = (l) => `${l.who}: “${l.t}”`;

const when = (r, d, hour, min = 0) => `${d === r.start.day ? 'aynı gün' : d === r.start.day + 1 ? 'ertesi gün' : `${d - r.start.day} gün sonra`} ${String(hour).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
const mins = (m) => `${Math.round(m ?? 0)} dk`;

/** "Gerçekten ne oldu": ölçülen davranış, kartlar (saatiyle) ve kalıcı farklar. */
export function realLine(x) {
  const r = x.real;
  if (!r) return null;
  const [k, o] = x.key.split('.');
  // günlükte her oturum bir satırdır: ayrı günler sayılır
  const done = (e) => [...new Set(r.logs.filter((l) => l.t === 'done' && l.e === e).map((l) => l.day))];
  const out = r.cards.map((c) => `kart ${when(r, c.day, c.hour, c.min)}: “${c.text}”`);
  const b = r.before;
  const a = r.after;
  const next = r.start.day + 1;
  if (x.key === 'tired.rest') out.push(`ertesi gün çalışma ${mins(r.work[next])}`);
  if (x.key === 'tired.supper') out.push(`erken sofraya oturduğu akşam: ${done('early').length}`);
  if (x.key === 'night.quiet') out.push(`gece kuşu ${done('quiet').length} akşam evinin yanında sessizce oyalandı; ertesi gece kapı çevresinde ${mins(r.near[next])}`);
  if (x.key === 'night.walk') out.push(`gece yürüyüşü: ${done('walk').length} gece`);
  if (x.key === 'purse.job') out.push(`akşam işi: ${done('job').length} akşam, kazanç iş bitince kesesine geldi`);
  if (x.key === 'purse.loan') out.push(`kese seçimde +20; dönüşte kasaya ${x.loan} akçe`);
  if (x.key === 'purse.tell') out.push(`kese ${b.coins} → ${a.coins}, dostununki ${b.coins2} → ${a.coins2}`);
  for (const e of ['tales', 'garden', 'teach']) if (o === e && k === 'retired') out.push(`${done(e).length} gün boş vaktini buna ayırdı`);
  if (x.key === 'path.week') out.push(`deneme günleri: ${done('trial').length}${r.logs.some((l) => l.t === 'pick') ? ', sonunda birini seçti' : ''}`);
  if (a.home !== b.home) out.push('başka eve taşındı');
  if (a.partner !== b.partner) out.push(a.partner === null ? 'ayrıldılar' : x.changes?.some((c) => c.includes('sevgili')) ? 'sevgili oldular' : 'dört gün içinde oyunun kendi akışıyla sevgili oldular');
  if (a.job !== b.job) out.push('yeni işe girdi');
  if (a.apprentice !== b.apprentice && a.apprentice !== null) out.push('çırak oldu');
  if (a.apprentice2 !== b.apprentice2 && a.apprentice2 !== null) out.push('yanındaki genç çırak oldu');
  if (a.pets !== b.pets) out.push('yavru kasabada yaşıyor');
  if (x.key === 'crowded.fix') out.push(`${r.cozy ?? 0} ev sakini birkaç gün keyif ve gücünü daha yavaş harcadı`);
  if (b.f !== null && a.f !== b.f) out.push(`ikisinin dostluğu ${b.f} → ${a.f}`);
  return out.join('; ') || 'yalnız söz ve dostluk';
}

function pathMd(r, save) {
  const out = [`### ${r.key}${r.bad ? ' (ters gitti)' : ''} — ${r.window?.title ?? ''}`, `*${save}, ${r.day}. gün, ${String(r.hour).padStart(2, '0')}:00*`];
  if (r.did.length) out.push(`- Hazırlık (oyunun sistemleriyle): ${r.did.join('; ')}`);
  if (!r.window) return [...out, `- **Yaşanamadı:** ${r.fails.join(', ')}`, ''].join('\n');
  out.push(`- Neden geldi: ${r.why}`);
  out.push(`- Pencere: “${r.window.text}”`);
  for (const v of r.window.views) out.push(`  - ${v.who}: “${v.t}”`);
  for (const o of r.window.options) out.push(`  - ${o.id === r.key.split('.')[1] ? '**▶**' : '·'} ${o.label} — *${o.detail}*${o.ok === false ? ` (kapalı: ${o.reason})` : ''}`);
  out.push(`- Sonuç: ${r.result}`);
  const real = realLine(r);
  if (real) out.push(`- **Gerçekten ne oldu:** ${real}`);
  if (r.changes?.length) out.push(`- Kalıcı değişiklik: ${r.changes.join('; ')}`);
  out.push(`- Kartındaki anı: ${r.memory ?? '—'}`);
  // an, "Gerçekten ne oldu" ile aynı kesintisiz turdan yazılır (saatleri birbirini tutar)
  const seen = r.real?.scene;
  const noScene = !seen && r.moment.fail === 'sahne yok' && r.real?.cards.length;
  out.push(seen ? `- An (${when(r.real, seen.day, seen.hour)}): ${seen.lines.map(STAGE_LINE).join(' · ') || '—'}`
    : noScene ? '- An: o saatte kasaba meşguldü (baskın kapıdaydı), haritada an kurulmadı; yalnız kart geldi'
      : `- An (${r.moment.fail ?? `${r.moment.next ? 'ertesi gün' : 'aynı gün'}, ${r.moment.hour}:00`}): ${(r.moment.lines ?? []).map(STAGE_LINE).join(' · ') || '—'}`);
  out.push(`- İz: ${r.traces?.length ? r.traces.join(', ') : '—'}`);
  const talk = r.talk?.out[0];
  out.push(`- Sonraki sözler (${r.talk?.hearers ?? 0} kişi biliyor): ${r.key === 'purse.loan' ? 'sır kalır, kimse konuşmaz' : talk ? `${talk.a}: “${talk.lines[0]}” · ${talk.b}: “${talk.lines[1] ?? ''}” · ${talk.a}: “${talk.lines[2] ?? ''}”` : '—'}`);
  out.push(`- Dönüş (${r.back.fail ?? `${r.back.after} gün sonra`}): ${r.back.text ?? ''}`);
  if (r.back.lines?.length) out.push(`  - ${r.back.lines.map(STAGE_LINE).join(' · ')}`);
  const fails = noScene ? r.fails.filter((f) => f !== 'an: sahne yok') : r.fails;
  if (fails.length) out.push(`- **Eksik:** ${fails.join(', ')}`);
  return [...out, ''].join('\n');
}

const { options } = parseArgs();
const isMain = process.argv[1]?.endsWith('trouble-log.mjs');
if (isMain && options.merge) {
  const all = fs.readdirSync(options.merge).filter((f) => /^save-.*\.json$/.test(f)).sort()
    .flatMap((f) => JSON.parse(fs.readFileSync(path.join(options.merge, f), 'utf8')).map((r) => ({ ...r, save: f.replace(/\.\d+\.json$|\.json$/, '') })));
  const parts = ['# 57.1 Komşunun Gönlü: 30 yol', '', 'Her yol gerçek bir kasabada (save-v42 ve save-v42-takvim) oynandı. `node tools/sim/trouble-log.mjs` ile üretilir. "Gerçekten ne oldu" satırı oyunda ölçülendir: kartın saati, ertesi günkü iş dakikası, süren uğraş, kese ve dostluk.', ''];
  for (const save of ['save-v42', 'save-v42-takvim']) {
    parts.push(`## ${save}`, '');
    for (const key of KEYS) { const r = all.find((x) => x.save === save && x.key === key); if (r) parts.push(pathMd(r, save)); }
  }
  if (options.examples && fs.existsSync(options.examples)) {
    parts.push('## Kişiliğe göre farklı biten 8 örnek', '');
    for (const [i, x] of JSON.parse(fs.readFileSync(options.examples, 'utf8')).entries()) {
      parts.push(`${i + 1}. **${x.key}** (${x.save}): ${x.good.who} → ${x.good.result} **/** ${x.bad.who} → ${x.bad.result}`, `   - İyi giden: ${x.good.why}`, `   - Ters giden: ${x.bad.why}`, '');
    }
  }
  fs.writeFileSync(options.md, parts.join('\n'));
  const fails = all.filter((r) => r.fails.length);
  console.log(`${all.length} yol, eksikli ${fails.length}`);
  for (const r of fails) console.log(`  ${r.save} ${r.key}: ${r.fails.join(', ')}`);
} else if (isMain && options['find-examples']) {
  const name = options.save ?? 'save-v42-takvim';
  const { browser, page } = await openTown();
  const out = await findExamples(page, readSave(name), name, Number(options.want ?? 8));
  fs.writeFileSync(options['find-examples'], JSON.stringify(out, null, 1));
  console.log(`${out.length} örnek`);
  await browser.close();
} else if (isMain) {
  const name = options.save ?? 'save-v42-takvim';
  const raw = readSave(name);
  let { browser, page, errors } = await openTown();
  let keys = options.only ? String(options.only).split(',') : KEYS;
  const [part, parts] = String(options.part ?? '1/1').split('/').map(Number);
  keys = keys.filter((_k, i) => i % parts === part - 1);
  const out = [];
  fs.mkdirSync(options.out ?? '.', { recursive: true });
  const file = path.join(options.out ?? '.', `${name}.${part}.json`);
  for (const key of keys) {
    // önce kesintisiz ölçüm (temiz sayfada); sonra aynı iki kişiyle pencere, an, iz, sohbet ve dönüş
    const fresh = await openTown();
    const x = await playReal(fresh.page, raw, key);
    errors.push(...fresh.errors);
    await fresh.browser.close();
    let r = await playPath(page, raw, key, { pair: x.pair ?? null });
    // Adayın o sayfada boş vakti denk gelmediyse temiz bir sayfada (kayıt yeni açılmış gibi) bir kez daha denenir
    if (r.fails.length) {
      await browser.close();
      ({ browser, page, errors } = await openTown());
      r = { ...(await playPath(page, raw, key, { pair: x.pair ?? null })), retried: true };
    }
    Object.assign(r, x.fail ? { realFail: x.fail } : { real: x.real });
    out.push(r);
    console.log(key, r.fails.length ? r.fails.join(', ') : 'tamam', r.bad ? '(ters)' : '', r.realFail ? `[ölçülemedi: ${r.realFail}]` : '');
    fs.writeFileSync(file, JSON.stringify(out, null, 1));
  }
  if (errors.length) console.log('Sayfa hataları:', errors.slice(0, 6).join('\n'));
  await browser.close();
}
