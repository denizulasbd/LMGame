// Coordinator smoke play: opens the game with the REAL loop running (no harness stepping), interacts like a player
// (title → pause/speed keys → open panels by clicking HUD → build menu), takes screenshots, collects console errors.
// Usage: LMGAME_URL=http://localhost:8090 node audit/coord-play.mjs
import fs from 'fs';
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const BASE = process.env.LMGAME_URL ?? 'http://localhost:8090';
const out = 'audit/out/coord';
fs.mkdirSync(out, { recursive: true });

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errors = [];
page.on('pageerror', (e) => errors.push(`pageerror ${e.message}`));
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(`[${m.type()}] ${m.text()}`); });
const log = (...a) => console.log(...a);

// 1) Fresh visit: no save → attract/title mode
await page.goto(BASE + '/');
await page.waitForFunction(() => window.game?.scenes?.current?.world, null, { timeout: 30000 });
await page.waitForTimeout(1500);
await page.screenshot({ path: `${out}/01-title.png` });
const title = await page.evaluate(() => ({ attract: window.game.scenes.current.attract, buttons: [...document.querySelectorAll('#ui-layer button')].map((b) => b.textContent.trim()).filter(Boolean).slice(0, 12) }));
log('title screen:', JSON.stringify(title));

// 2) New game via URL seed (real loop running)
await page.goto(BASE + '/?seed=42&life=42');
await page.waitForFunction(() => window.game?.scenes?.current?.world, null, { timeout: 30000 });
await page.waitForTimeout(1000);
const t0 = await page.evaluate(() => ({ ...window.game.state.time }));
await page.keyboard.press('Digit3'); // speed 4x
await page.waitForTimeout(5000);
const t1 = await page.evaluate(() => ({ ...window.game.state.time }));
log('time before/after 5 s real at speed3:', JSON.stringify({ t0: [t0.day, t0.hour, t0.minute, t0.speed], t1: [t1.day, t1.hour, t1.minute, t1.speed] }));
await page.keyboard.press('Space');
await page.waitForTimeout(300);
const p1 = await page.evaluate(() => ({ ...window.game.state.time }));
await page.waitForTimeout(2000);
const p2 = await page.evaluate(() => ({ ...window.game.state.time }));
log('paused?', p1.paused, 'minute moved while paused:', p1.minute !== p2.minute || p1.hour !== p2.hour);
await page.keyboard.press('Space');
await page.screenshot({ path: `${out}/02-town.png` });

// 3) Click on a character → character panel; click HUD buttons
const clicked = await page.evaluate(() => {
  const scene = window.game.scenes.current;
  const c = scene.world.characters[0];
  return c ? { name: c.name, x: c.x, y: c.y } : null;
});
log('first character:', JSON.stringify(clicked));
const hudButtons = await page.evaluate(() => [...document.querySelectorAll('#ui-layer button, #ui-layer [role=button]')].map((b) => (b.getAttribute('title') || b.textContent || '').trim()).filter(Boolean).slice(0, 40));
log('HUD buttons:', JSON.stringify(hudButtons));
await page.keyboard.press('KeyB').catch(() => {});
await page.waitForTimeout(500);
await page.screenshot({ path: `${out}/03-after-B.png` });
await page.keyboard.press('KeyE').catch(() => {});
await page.waitForTimeout(500);
await page.screenshot({ path: `${out}/04-after-E-goods.png` });

// 4) Run ~60 s real time at 4x (≈ 4 game hours... 1 game day = 90 s at 4x) and record fps
const fps = await page.evaluate(() => new Promise((res) => { let n = 0; const s = performance.now(); const f = () => { n++; if (performance.now() - s < 5000) requestAnimationFrame(f); else res(n / 5); }; requestAnimationFrame(f); }));
log('approx fps (headless, 5 s):', fps.toFixed(1));
const state = await page.evaluate(() => ({ day: window.game.state.time.day, pop: window.game.state.characters.length, res: window.game.state.resources }));
log('state:', JSON.stringify(state));
log('console errors/warnings:', errors.length, JSON.stringify(errors.slice(0, 10)));
await browser.close();
