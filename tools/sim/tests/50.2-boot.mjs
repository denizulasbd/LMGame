// Aşama 50 (Bölüm 3) testi: açılış ekranı, hata ekranı ve "Yeniden dene", yavaş yükleme, ön yükleme listesi, alt klasör, sürüm satırı, simge.
// Kullanım: node tools/sim/tests/50.2-boot.mjs [--verbose]
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { createChecks } from '../lib.mjs';
import { launch } from '../touch.mjs';
import { moduleList, listedModules } from '../../preload.mjs';
import { VERSION } from '../../../src/data/version.js';

const { check, report } = createChecks();
const errors = [];
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const J = JSON.stringify;

// Yayındaki gibi alt klasörden (/LMGame/) ve önbellekli sunan küçük sunucu; stale: önbelleğe eski içerikle girecek dosya
const TYPES = { '.js': 'text/javascript', '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.png': 'image/png', '.woff2': 'font/woff2' };
let stale = null;
const server = http.createServer((req, res) => {
  const url = decodeURIComponent(req.url.split('?')[0]);
  const file = url === '/LMGame/' ? 'index.html' : url.startsWith('/LMGame/') ? url.slice(8) : null;
  const full = file && path.join(root, file);
  if (!full || !full.startsWith(root) || !fs.existsSync(full) || fs.statSync(full).isDirectory()) { res.writeHead(404).end(); return; }
  res.writeHead(200, { 'content-type': TYPES[path.extname(full)] ?? 'application/octet-stream', 'cache-control': 'max-age=600' });
  res.end(stale === file ? 'export const eskiSurum = 1;' : fs.readFileSync(full));
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const URL0 = `http://127.0.0.1:${server.address().port}/LMGame/`;
const browser = await launch();
const ready = (page) => page.waitForFunction(() => window.game?.scenes?.current?.world, null, { timeout: 30000 });
const screen = (page) => page.evaluate(() => { const s = document.getElementById('boot-screen'); return s ? { text: document.getElementById('boot-text').textContent, retry: !document.getElementById('boot-retry').hidden } : null; });
const FAILED = 'Oyun açılamadı. Kayıtların yerinde duruyor.';
const store = (page) => page.evaluate(() => JSON.stringify(Object.entries(localStorage).sort()));

// ---- h) liste ve alt klasör
const real = moduleList();
const listed = listedModules();
const missing = real.filter((f) => !listed.includes(f));
const extra = listed.filter((f) => !real.includes(f));
check('h) ön yükleme listesi içe aktarma ağacıyla aynı (değilse: node tools/preload.mjs)', real.length > 300 && !missing.length && !extra.length && listed.length === new Set(listed).size, `${listed.length} / ${real.length}; eksik ${missing.slice(0, 3)}; fazla ${extra.slice(0, 3)}`);

const normal = async () => {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();
  const outside = [];
  const notFound = [];
  const loaded = new Set();
  page.on('pageerror', (e) => errors.push(String(e.stack ?? e)));
  page.on('console', (m) => ['error', 'warning'].includes(m.type()) && errors.push(`[${m.type()}] ${m.text()}`));
  page.on('request', (r) => { if (!r.url().startsWith(URL0) && !/^(data|blob):/.test(r.url())) outside.push(r.url()); });
  page.on('response', (r) => { if (r.status() >= 400) notFound.push(r.url()); loaded.add(r.url().slice(URL0.length)); });
  await page.goto(`${URL0}?seed=5&life=5`);
  await ready(page);
  check('h) /LMGame/ alt klasöründen açılır: hiçbir istek dışına çıkmaz, eksik dosya yok', !outside.length && !notFound.length && real.every((f) => loaded.has(f)), J([outside.slice(0, 3), notFound.slice(0, 3)]));
  check('oyun hazır olunca açılış ekranı kalkar', (await screen(page)) === null);
  const line = await page.evaluate(() => { game.events.emit('ui:toggleSettings'); return document.querySelector('.settings-version').textContent; });
  check('Ayarlar: sürüm satırı version.js ile aynı', line === `Sürüm ${VERSION.number} · ${VERSION.date}`, line);
  const icon = await page.evaluate(async () => { const i = new Image(); i.src = document.querySelector('link[rel="icon"]').href; await i.decode(); return i.naturalWidth; });
  check('sayfa simgesi yüklenir', icon >= 32, String(icon));
  await context.close();

  // Liste olmadan da açılır
  const c2 = await browser.newContext();
  const p2 = await c2.newPage();
  p2.on('pageerror', (e) => errors.push(String(e.stack ?? e)));
  await p2.route((u) => u.pathname === '/LMGame/', async (route) => { const res = await route.fetch(); await route.fulfill({ response: res, body: (await res.text()).replace(/<link rel="modulepreload"[^>]*>/g, '') }); });
  await p2.goto(`${URL0}?seed=5&life=5`);
  await ready(p2);
  check('ön yükleme listesi olmadan da açılır', (await p2.evaluate(() => document.querySelectorAll('link[rel="modulepreload"]').length)) === 0);
  await c2.close();
};

// Açılış ekranı JavaScript kapalıyken de, stil dosyaları gelmeden de görünür
const early = async () => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.route('**/*.css', () => {}); // hiç yanıtlanmaz
  await page.goto(URL0, { waitUntil: 'commit' });
  await page.locator('#boot-text').waitFor({ state: 'visible', timeout: 5000 });
  const text = await page.locator('#boot-screen').innerText();
  const painted = await page.locator('#boot-screen h1').boundingBox();
  check('açılış ekranı JavaScript ve stil dosyaları olmadan görünür', text.includes('Pikselköy') && text.includes('Kasaba uyanıyor...') && !text.includes('Yeniden dene') && painted.height > 20, J(text));
  await context.close();
};

// ---- g) engellenen modül, eski ve yeni dosyaların karışması
const broken = async () => {
  const context = await browser.newContext({ viewport: { width: 390, height: 664 } });
  const page = await context.newPage();
  // Kayıtlı bir kasaba bırak
  await page.goto(`${URL0}?seed=7&life=7`);
  await ready(page);
  await page.evaluate(() => game.events.emit('ui:save'));
  await page.goto('about:blank');
  let block = true;
  await page.route('**/src/systems/Moodlets.js', (route) => (block ? route.abort() : route.continue()));
  await page.goto(URL0);
  await page.waitForFunction(() => !document.getElementById('boot-retry')?.hidden, null, { timeout: 10000 });
  const s = await screen(page);
  const before = await store(page);
  check('g) bir modül engellenince sakin hata ekranı görünür', s.text === FAILED && s.retry && !(await page.evaluate(() => Boolean(window.game))), J(s));
  // Bağlantı yokken: tarayıcının hata sayfasına düşmez, mesaj verir
  await context.setOffline(true);
  await page.click('#boot-retry');
  await page.waitForFunction(() => /Bağlantı/.test(document.getElementById('boot-text').textContent));
  await context.setOffline(false);
  block = false;
  // Yeni sayfa açılırken, oyun kodu çalışmadan önce depolama aynı mı?
  await context.addInitScript(() => { window.__store = JSON.stringify(Object.entries(localStorage).sort()); });
  await page.click('#boot-retry');
  await ready(page);
  const after = await page.evaluate(() => window.__store);
  check('g) "Yeniden dene" sonrası oyun açılır, localStorage bayt bayt aynı', before.length > 1000 && before === after && (await screen(page)) === null && (await page.evaluate(() => game.state.seed)) === 7, `${before.length} / ${after?.length}`);
  await context.close();

  // Önbellekte eski dosya kalmış (sunucuda düzelmiş): sıradan yenileme değil, "Yeniden dene" düzeltir
  const c2 = await browser.newContext();
  const p2 = await c2.newPage();
  stale = 'src/data/version.js';
  await p2.goto(`${URL0}?seed=5&life=5`);
  await p2.waitForFunction(() => !document.getElementById('boot-retry')?.hidden, null, { timeout: 10000 });
  stale = null;
  await p2.goto(`${URL0}?seed=5&life=5&x=1`); // eski dosya önbellekten gelir
  await p2.waitForFunction(() => window.game || !document.getElementById('boot-retry')?.hidden, null, { timeout: 15000 });
  const still = await screen(p2);
  if (still) await p2.click('#boot-retry');
  await ready(p2);
  check('g) güncellemeden kalan eski dosya hata verir; "Yeniden dene" önbelleği atlayıp düzeltir', still?.text === FAILED && (await screen(p2)) === null, J(still));
  await c2.close();
};

const slow = async () => {
  const quick = async (page, ms) => page.route((u) => u.pathname === '/LMGame/', async (route) => { const res = await route.fetch(); await route.fulfill({ response: res, body: (await res.text()).replace('data-wait-ms="20000"', `data-wait-ms="${ms}"`) }); });
  const context = await browser.newContext();
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push(String(e.stack ?? e)));
  await quick(page, 500);
  let release;
  const gate = new Promise((r) => { release = r; });
  await page.route('**/src/systems/Moodlets.js', async (route) => { await gate; await route.continue(); });
  await page.goto(`${URL0}?seed=5&life=5`, { waitUntil: 'commit' });
  await page.waitForFunction(() => document.getElementById('boot-text')?.textContent !== 'Kasaba uyanıyor...');
  const s = await screen(page);
  release();
  await ready(page);
  check('yavaş yükleme hata sayılmaz: "Biraz uzun sürdü, bekleniyor", hazır olunca kendiliğinden kapanır', s.text === 'Biraz uzun sürdü, bekleniyor' && (await screen(page)) === null, J(s));
  // Yükleme bitti ama oyun hazır olmadı
  const p2 = await context.newPage();
  await quick(p2, 700);
  await p2.route('**/src/main.js', (route) => route.fulfill({ contentType: 'text/javascript', body: '' }));
  await p2.goto(URL0);
  // Yük altında önce "bekleniyor" görünebilir; yükleme bitince hata ekranına dönmelidir
  await p2.waitForFunction((t) => document.getElementById('boot-text').textContent === t, FAILED, { timeout: 15000 }).catch(() => {});
  check('dosyalar geldiği halde açılamayan oyun: süre dolunca hata ekranı', (await screen(p2)).text === FAILED);
  await context.close();
};

for (const r of await Promise.allSettled([normal, early, broken, slow].map((p) => p()))) if (r.status === 'rejected') check('bölüm sonuna dek koştu', false, String(r.reason?.stack ?? r.reason).slice(0, 500));
const ok = report(errors);
await browser.close();
server.close();
server.closeAllConnections?.();
process.exit(ok ? 0 : 1);
