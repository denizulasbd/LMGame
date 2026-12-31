// Tek kapı komutu (29.4b; 33.0'da hafifletildi). Araçları paralel koşar, tek satırlık özet basar.
//   node tools/sim/gate.mjs [--quick]   (varsayılan) cycles + bütün aşama testleri (tests/*) + compat --sample + 1 tohum × 15 gün otopilot dumanı. Hedef ≤ 5 dk.
//   node tools/sim/gate.mjs --full      quick + compat --all + 3 tohum × 30 gün otopilot (yalnızca çökme ve bekçi/monitor; sayısal hedef yok) + çırak telafisi (26 tohum, ±%3)
//   --jobs N  paralel iş sayısı (varsayılan: çekirdek sayısının bir eksiği, en çok 4)      --only <desen>: yalnızca adı desene uyan işler
// Kapıda DEĞİLDİR (araç olarak elle koşulur): audit, stress, determinizm (iki otopilot koşusunu karşılaştırma), tools/sim/archive/tests.mjs.
// Kapı dosyaları kendi sunucusundan verir (server.mjs, 54.1; LMGAME_URL verilmişse o adres). Ayrıntılı günlükler tools/sim/out/gate/ altına yazılır.
// Çıktı (36.0, COORD-01): önce başarısızlar, geçen aşama testleri tek sayı satırında, compat / otopilot ve karar satırı HER ZAMAN en sonda. Çıkış kodu: hepsi yeşilse 0.
import { spawn } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
import { parseArgs } from './lib.mjs';
import { serve } from './server.mjs'; // (54.1)

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../..');
const outDir = path.join(here, 'out', 'gate');
const { options } = parseArgs();
const full = Boolean(options.full);
// (54.1) Bir test birkaç sayfayı yan yana açar: çekirdek sayısı kadar iş birbirini yavaşlatıyordu (4 çekirdekte 4 iş 390 sn, 3 iş 318 sn)
const jobsMax = Number(options.jobs ?? Math.max(1, Math.min(4, os.cpus().length - 1))) || 1;
const only = typeof options.only === 'string' ? new RegExp(options.only) : null;
fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });

const node = (file, ...args) => ({ cmd: process.execPath, args: [path.join(here, file), ...args] });
const jobs = [];
const pick = (name) => !only || only.test(name);
const add = (name, spec, weight = 1, extra = {}) => { if (pick(name)) jobs.push({ name, weight, ...spec, ...extra }); };

const stageTests = fs.existsSync(path.join(here, 'tests'))
  ? fs.readdirSync(path.join(here, 'tests')).filter((f) => f.endsWith('.mjs') && !f.startsWith('_')).sort()
  : [];

add('cycles', node('cycles.mjs'), 1, { kind: 'cycles' });
// 30.1 gerçek fare ve gerçek zamanla çalışır: paralel yükte arada takılır, bu yüzden kaldıysa bir kez yeniden denenir (günlükte yazar)
for (const f of stageTests) add(`tests/${f}`, node(`tests/${f}`), /32\.6b-integration|30\.1-first-hour/.test(f) ? 6 : 2, { kind: 'stage', retry: /30\.1-first-hour/.test(f) ? 1 : 0 });
add('compat --sample', node('compat.mjs', '--sample'), 5, { kind: 'compat' });
add('duman autopilot 42 × 15 gün', node('autopilot.mjs', '42', '15', '--quiet'), 9, { kind: 'autopilot' });
if (full) {
  add('compat --all', node('compat.mjs', '--all'), 7, { kind: 'compat' });
  add('çırak telafisi 26 tohum', node('apprentice-ratio.mjs'), 8, { kind: 'measure' }); // (56) 32.4'ün ±%3 sınırı
  for (const seed of [42, 7, 101]) add(`otopilot ${seed} × 30 gün`, node('autopilot.mjs', String(seed), '30', '--quiet'), 10, { kind: 'autopilot' });
}

// (54.1) Her işin (ve açtığı tarayıcıların) harcadığı işlemci saniyesi: hangi test bekliyor, hangisi çalışıyor belli olsun (yalnızca Linux)
const watched = new Map(); // işlem -> { job, cpu: işlem kimliği -> saat vuruşu (1/100 sn) }
function sample() {
  let list;
  try { list = fs.readdirSync('/proc').filter((n) => /^\d+$/.test(n)); } catch { return; }
  const parent = new Map();
  const ticks = new Map();
  for (const pid of list) {
    try {
      const f = fs.readFileSync(`/proc/${pid}/stat`, 'utf8');
      const p = f.slice(f.lastIndexOf(')') + 2).split(' ');
      parent.set(Number(pid), Number(p[1]));
      ticks.set(Number(pid), Number(p[11]) + Number(p[12]));
    } catch { /* işlem bitti */ }
  }
  for (const [pid, n] of ticks) for (let p = pid, d = 0; p > 1 && d < 12; p = parent.get(p) ?? 0, d++) if (watched.has(p)) { watched.get(p).cpu.set(pid, n); break; }
}
const sampler = setInterval(sample, 500);

function run(job) {
  const log = path.join(outDir, `${job.name.replace(/[^\w.-]+/g, '_')}.log`);
  const t0 = Date.now();
  const once = () => new Promise((resolve) => {
    const fd = fs.openSync(log, 'w');
    const child = spawn(job.cmd, job.args, { cwd: root, env, stdio: ['ignore', fd, fd] });
    watched.set(child.pid, { job, cpu: new Map() });
    child.on('exit', (code) => { sample(); job.cpu = Math.round([...watched.get(child.pid).cpu.values()].reduce((a, b) => a + b, 0) / 100); watched.delete(child.pid); resolve(code ?? 1); });
  });
  return once().then(async (code) => {
    for (let i = 0; i < (job.retry ?? 0) && code !== 0; i++) { job.name += ' (2. deneme)'; code = await once(); }
    return code;
  }).then((code) => {
    job.code = code;
    job.secs = Math.round((Date.now() - t0) / 1000);
    const text = fs.existsSync(log) ? fs.readFileSync(log, 'utf8') : '';
    const m = text.match(/(\d+)\/(\d+) test geçti/);
    job.passed = m ? Number(m[1]) : code === 0 ? 1 : 0;
    job.total = m ? Number(m[2]) : 1;
    job.failedNames = text.split('\n').filter((l) => l.startsWith('KALDI ')).map((l) => l.slice(6));
    // (36.0, PERF-03) Otopilot koşusunun sonunda döngü / olay hatası sıfır olmalıdır (sıfır değilse kırmızı, hatanın ilk satırıyla)
    if (job.kind === 'autopilot') {
      const lm = text.match(/^döngü hatası:\s*(\d+)(?:\s*\((.+)\))?/m);
      const count = lm ? Number(lm[1]) : 0;
      if (count > 0) {
        job.loopError = true;
        job.passed = 0;
        const firstLine = (lm[2] ?? '').split('\n')[0] || 'ayrıntı günlükte';
        job.failedNames.unshift(`döngü hatası (${count}): ${firstLine}`);
      }
    }
    if (!m && code !== 0 && !job.failedNames.length) job.failedNames.push(`çıkış kodu ${code} (günlük: ${path.relative(root, log)})`);
    if (m && code !== 0 && !job.failedNames.length) job.failedNames.push(`sayfa hatası / çıkış kodu ${code} (günlük: ${path.relative(root, log)})`);
    job.ok = job.code === 0 && job.passed === job.total && !job.loopError;
  });
}

// (54.1) Kapının kendi sunucusu (server.mjs); LMGAME_URL verilmişse o adres kullanılır
const server = process.env.LMGAME_URL ? null : await serve(root);
const env = { ...process.env, LMGAME_GATE: '1', ...(full ? { LMGAME_FULL: '1' } : {}), LMGAME_URL: server?.url ?? process.env.LMGAME_URL };

const t0 = Date.now();
// En uzun işler önce başlasın (daha iyi paketleme); hepsi tek kuyrukta
const queue = [...jobs].sort((a, b) => b.weight - a.weight);
await Promise.all(Array.from({ length: Math.min(jobsMax, queue.length || 1) }, async () => { while (queue.length) await run(queue.shift()); }));
server?.close();
clearInterval(sampler);

const allOk = jobs.every((j) => j.ok);
fs.writeFileSync(path.join(outDir, 'times.json'), JSON.stringify(Object.fromEntries(jobs.map((j) => [j.name.replace(/ \(2\. deneme\)/, ''), [j.secs, j.cpu ?? null]])), null, 1)); // (54.1)
const failedJobs = jobs.filter((j) => !j.ok);
const lines = [];

// 1) Önce başarısızlar (en çok 24 ayrıntı satırı; alt satırlar hiçbir zaman kesilmez)
const MAX_FAIL_DETAILS = 24;
let failDetailsShown = 0;
let failDetailsSkipped = 0;
for (const j of failedJobs) {
  lines.push(`SORUN ${j.name}: ${j.passed}/${j.total} · ${j.secs} sn`);
  for (const n of j.failedNames) {
    if (failDetailsShown < MAX_FAIL_DETAILS) {
      lines.push(`  KALDI [${j.name}] ${n}`);
      failDetailsShown++;
    } else failDetailsSkipped++;
  }
}
if (failDetailsSkipped > 0) lines.push(`  ... ${failDetailsSkipped} başarısız satır daha (günlükler: ${path.relative(root, outDir)})`);

// 2) Geçen cycles ve aşama testleri (geçen aşama testleri tek sayı satırında özetlenir)
for (const j of jobs.filter((x) => x.kind === 'cycles' && x.ok)) {
  lines.push(`TAMAM ${j.name}: ${j.passed}/${j.total} · ${j.secs} sn`);
}
const stageAll = jobs.filter((x) => x.kind === 'stage');
const stagePassed = stageAll.filter((x) => x.ok);
if (stagePassed.length > 0) {
  const sumPassed = stagePassed.reduce((a, x) => a + x.passed, 0);
  const sumTotal = stagePassed.reduce((a, x) => a + x.total, 0);
  const sumSecs = stagePassed.reduce((a, x) => a + x.secs, 0);
  const label = stagePassed.length === 1 && stageAll.length === 1 ? stagePassed[0].name : `${stagePassed.length}/${stageAll.length} dosya`;
  lines.push(`TAMAM aşama testleri: ${label} (${sumPassed}/${sumTotal} kontrol) · toplam ${sumSecs} sn`);
}

// (54.1) En yavaş on aşama testi: kapı uzayınca nereye bakılacağı belli olsun
if (stageAll.length > 10) lines.push(`en yavaş: ${[...stageAll].sort((a, b) => b.secs - a.secs).slice(0, 10).map((j) => `${j.name.replace(/^tests\/|\.mjs.*$/g, '')} ${j.secs}`).join(' · ')} (sn)`);

// 3) compat, otopilot ve karar satırı HER ZAMAN en sonda basılır
for (const j of jobs.filter((x) => x.kind === 'compat' || x.kind === 'autopilot' || x.kind === 'measure')) {
  lines.push(`${j.ok ? 'TAMAM' : 'SORUN'} ${j.name}: ${j.passed}/${j.total} · ${j.secs} sn`);
}
lines.push(`${allOk ? 'KAPI YEŞİL' : 'KAPI KIRMIZI'} (${full ? 'full' : 'quick'}) · ${Math.round((Date.now() - t0) / 1000)} sn`);
console.log(lines.join('\n'));
process.exit(allOk ? 0 : 1);
