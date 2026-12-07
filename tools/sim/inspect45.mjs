// (45.0) G150 kayıt/yükleme testi, ekran görüntüsü (docs/playtest/45.0/, deviceScaleFactor: 1) ve rapor özeti.
// Kullanım: NODE_PATH=$(npm root -g) node tools/sim/inspect45.mjs
import fs from 'fs';
import path from 'path';
import { createRequire } from 'module';
import { BASE_URL } from './lib.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const OUT_DIR = 'tools/sim/out/45';
const SHOT_DIR = 'docs/playtest/45.0';
fs.mkdirSync(SHOT_DIR, { recursive: true });

async function testSaveLoad(seed, takeShots = false) {
  const savePath = path.join(OUT_DIR, `s${seed}-g150.save.json`);
  if (!fs.existsSync(savePath)) return { seed, missing: true };
  const raw = fs.readFileSync(savePath, 'utf8');
  const bytes = Buffer.byteLength(raw, 'utf8');

  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e.stack ?? e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`[error] ${m.text()}`); });

  await page.addInitScript((saveStr) => {
    try {
      if (!sessionStorage.getItem('__seeded45')) {
        sessionStorage.setItem('__seeded45', '1');
        localStorage.setItem('lmgame.save.v2', saveStr);
      }
    } catch (e) { window.__lsErr = String(e); }
  }, raw);

  const t0 = Date.now();
  await page.goto(`${BASE_URL}/`);
  await page.waitForFunction(() => window.game?.scenes?.current?.world && window.game?.state?.time?.day >= 100, { timeout: 30000 });
  const bootLoadMs = Date.now() - t0;

  // Açılış penceresini ("Kaldığın Yerden Devam Et") kapat
  const contBtn = page.locator('button', { hasText: /Kaldığın Yerden Devam Et/i }).first();
  if (await contBtn.isVisible().catch(() => false)) {
    await contBtn.click();
    await page.waitForTimeout(200);
  }

  // Doğrudan snapshot + restore süresi ölçümü
  const memTest = await page.evaluate(() => {
    const g = window.game;
    const sc = g.scenes.current;
    g.loop.stop();
    const tS0 = performance.now();
    const snap = sc.saves.snapshot();
    const str = JSON.stringify({ ...snap, version: 43, savedAt: Date.now() });
    const saveMs = Math.round((performance.now() - tS0) * 10) / 10;

    const tL0 = performance.now();
    const parsed = JSON.parse(str);
    g.state.restore(parsed);
    const restoreMs = Math.round((performance.now() - tL0) * 10) / 10;

    return {
      day: g.state.time.day,
      pop: g.state.characters.length,
      gold: Math.round(g.state.resources.gold ?? 0),
      saveMs,
      restoreMs,
      strBytes: str.length,
      lsErr: window.__lsErr ?? null,
    };
  });

  const shots = [];
  if (takeShots) {
    await page.evaluate(() => {
      const g = window.game;
      g.state.time.paused = true;
      g.loop.start();
    });
    await page.waitForTimeout(300);

    // 1. 2./3. kuşak bir sakinin Bağlar sekmesi
    const targetGen = await page.evaluate(() => {
      const chars = window.game.state.characters.filter((c) => !c.role);
      const g3 = chars.find((c) => (c.generation ?? 1) >= 3);
      const g2 = chars.find((c) => (c.generation ?? 1) === 2 && !c.isChild);
      const c = g3 ?? g2 ?? chars[0];
      if (!c) return null;
      window.game.events.emit('ui:selectCharacter', c.id);
      return { id: c.id, name: c.name, gen: c.generation ?? 1 };
    });
    if (targetGen) {
      await page.waitForTimeout(250);
      const baglarBtn = page.locator('button[data-tab="bonds"]').first();
      if (await baglarBtn.isVisible()) await baglarBtn.click();
      await page.waitForTimeout(250);
      const p1 = path.join(SHOT_DIR, '01-sakin-baglar.png');
      await page.screenshot({ path: p1 });
      shots.push({ file: p1, target: targetGen });
    }

    // 2. Yadigâr taşıyan (veya Kıdemli Bilge) sakinin Hayat sekmesi
    const targetHeir = await page.evaluate(() => {
      const chars = window.game.state.characters.filter((c) => !c.role);
      const withH = chars.find((c) => (c.inventory ?? []).some((x) => x.heirloom));
      const elder = chars.find((c) => c.lifeStage === 'elder');
      const c = withH ?? elder ?? chars[0];
      if (!c) return null;
      window.game.events.emit('ui:selectCharacter', c.id);
      return { id: c.id, name: c.name, hasHeirloom: Boolean(withH && c.id === withH.id) };
    });
    if (targetHeir) {
      await page.waitForTimeout(250);
      const hayatBtn = page.locator('button[data-tab="life"]').first();
      if (await hayatBtn.isVisible()) await hayatBtn.click();
      await page.waitForTimeout(250);
      const p2 = path.join(SHOT_DIR, '02-sakin-hayat-yadigar.png');
      await page.screenshot({ path: p2 });
      shots.push({ file: p2, target: targetHeir });
    }

    // 3. Kulübe BuildingPanel (Ocak reisi satırı)
    const targetCabin = await page.evaluate(() => {
      window.game.events.emit('ui:selectCharacter', null);
      const s = window.game.state;
      const heads = s.lineage?.heads ?? {};
      const cabin = s.buildings.find((b) => b.type === 'cabin' && b.functional && heads[b.id])
        ?? s.buildings.find((b) => b.type === 'cabin' && b.functional);
      if (!cabin) return null;
      window.game.events.emit('ui:selectBuilding', cabin);
      return { id: cabin.id, headId: heads[cabin.id] ?? null };
    });
    if (targetCabin) {
      await page.waitForTimeout(300);
      const p3 = path.join(SHOT_DIR, '03-kulube-ocak.png');
      await page.screenshot({ path: p3 });
      shots.push({ file: p3, target: targetCabin });
    }

    // 4. StatsPanel -> Tarihçe Kütüğü
    await page.evaluate(() => {
      window.game.events.emit('ui:selectBuilding', null);
      window.game.events.emit('ui:toggleStats');
    });
    await page.waitForTimeout(300);
    const tarihceBtn = page.locator('button', { hasText: /Tarihçe/i }).first();
    if (await tarihceBtn.isVisible()) await tarihceBtn.click();
    await page.waitForTimeout(400);
    const p4 = path.join(SHOT_DIR, '04-tarihce.png');
    await page.screenshot({ path: p4 });
    shots.push({ file: p4 });
  }

  await browser.close();
  return { seed, bytes, bootLoadMs, ...memTest, errors, shots };
}

const r42 = await testSaveLoad(42, true);
const r101 = await testSaveLoad(101, false);
fs.writeFileSync(path.join(OUT_DIR, 'saveload-results.json'), JSON.stringify({ r42, r101 }, null, 2));
console.log(JSON.stringify({ r42, r101 }, null, 2));
