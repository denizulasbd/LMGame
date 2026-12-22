// Aşama 47.3 testi: Zanaat Sergisi (sergilenen usta işi eserler haritada durur, sakinler gelip bakar).
// Kullanım: node tools/sim/tests/47.3-craft-exhibit.mjs [--verbose] [--shot <klasör>]
import { openGame, createChecks, parseArgs } from '../lib.mjs';

const { options } = parseArgs();
const { browser, page, errors } = await openGame({ seed: 5 });
await page.setViewportSize({ width: 1280, height: 800 });
const { results, report } = createChecks();
const out = await page.evaluate(async () => {
  const { sim, game } = window;
  const out = [];
  const c = (name, ok, detail = '') => out.push({ name, ok: Boolean(ok), detail });
  const X = await import('/src/systems/CraftExhibit.js');
  const M = await import('/src/systems/Masterworks.js');
  const { MASTERPIECE_KEYS } = await import('/src/data/masterpieces.js');
  const { BUILD_MENU, BUILDINGS } = await import('/src/data/buildings.js');
  const st = game.state;
  const sc = game.scenes.current;
  st.town.tier = 3;
  sim.give({ wood: 999, stone: 999, food: 999, gold: 999 });
  const people = st.characters.filter((x) => !x.role && !x.isChild);
  const [maker, fan] = people;
  c('yapı İnşa menüsünde, Köy seviyesinde açılır', BUILD_MENU.includes('craftExhibit') && BUILDINGS.craftExhibit.requiresTier === 2);

  // sergi yokken: arşiv vitrini ve kurma ipucu (eski kayıtlardaki eserler gibi)
  const first = sc.craftsmanship.create(maker, MASTERPIECE_KEYS[0]);
  let last = null;
  const off = game.events.on('masterwork:exhibited', (p) => (last = p));
  game.events.emit('ui:exhibitMasterwork', { id: first.id });
  game.events.emit('ui:toggleStats');
  game.render(0);
  const archive = document.querySelector('.masterwork-list').textContent;
  c('sergi yokken eser arşivdedir ve arşiv sergi kurmayı önerir', last?.onStand === false && archive.includes('Arşiv vitrininde') && archive.includes('Zanaat Sergisi kur'), archive.slice(0, 200));
  game.events.emit('ui:toggleStats');

  const stand = sim.place('craftExhibit');
  sim.step(2);
  c('yapı kurulunca önceden sergilenen eser rafta belirir', stand?.functional && stand.look?.works?.join() === MASTERPIECE_KEYS[0], JSON.stringify(stand?.look));
  for (let i = 1; i < 8; i++) {
    const item = sc.craftsmanship.create(maker, MASTERPIECE_KEYS[i % MASTERPIECE_KEYS.length]);
    game.events.emit('ui:exhibitMasterwork', { id: item.id });
  }
  off?.();
  sim.step(2);
  c('rafta 6 eser durur, sığmayan arşivde kalır; hepsi refaha sayılır', stand.look.works.length === 6 && X.overflowCount(st) === 2 && M.masterworkHappiness(st) === 8 && last.onStand);
  const a = await import('/src/art/sprites/structures.js');
  c('görsel eserlere göre değişir', a.getStructureSprite('craftExhibit', { look: { works: [] } }) !== a.getStructureSprite('craftExhibit', { look: stand.look }));

  const waiting = sc.craftsmanship.create(maker, MASTERPIECE_KEYS[2]);
  sc.selectBuilding(stand.id);
  game.render(0);
  const panel = document.querySelector('.building-panel')?.textContent ?? '';
  c('panel eserleri, ustasını ve depoda bekleyeni listeler', panel.includes('Sergideki Eserler') && panel.includes(`Usta ${maker.name}`) && panel.includes('Depoda Bekleyen'), panel.slice(0, 300));
  const show = [...document.querySelectorAll('.building-panel .masterwork-btn')].find((b) => b.textContent === 'Sergile');
  show?.click();
  c('paneldeki "Sergile" çalışır', M.masterworkItem(st, waiting.id).status === 'exhibited');

  // gezenler (usta uyanıkken)
  for (let i = 0; i < 40 && (st.time.hour < 10 || maker.isSleeping); i++) sim.step(60);
  c('boş zamanda sergiye gitme isteği var', X.exhibitLeisureWeight(st, fan, false) > 0);
  const before = sc.relationships.get(fan, maker);
  fan.task = { activity: 'craftExhibit', phase: 'perform', buildingId: stand.id, minutesLeft: 30 };
  sc.craftExhibit.lastMinute = -1;
  sc.craftExhibit.seen.clear(); // bugün kendiliğinden gezmiş olabilir
  sc.craftExhibit.update();
  const gained = sc.relationships.get(fan, maker) - before;
  fan.task = null;
  c('eseri inceleyen sakinin anısı olur, ustasıyla arası ısınır', fan.memories.some((m) => m.text.includes('hayran')) && gained > 0, `+${gained.toFixed(2)}`);
  c('usta beğenildiğini duyar', maker.moodlets?.some((m) => m.reason?.includes?.('sergideki') || m.key === 'warm_chat' || m.id === 'warm_chat'), JSON.stringify(maker.moodlets?.slice(-2)));
  let visits = 0;
  const seen = game.events.on('exhibit:admired', () => (visits += 1));
  const day0 = st.time.day;
  for (let i = 0; i < 200 && st.time.day < day0 + 3; i++) sim.step(225);
  seen?.();
  c('üç günde sakinler kendiliğinden sergiyi gezer', visits > 0, `${visits} ziyaret, gün ${st.time.day}`);

  const S = await import('/src/state/GameState.js');
  const json = JSON.parse(JSON.stringify(st.toJSON?.() ?? S.serialize?.(st) ?? {}));
  const saved = (json.buildings ?? []).find((b) => b.type === 'craftExhibit');
  c('kayıtta yalnızca yapı durur (raf düzeni türetilir)', !saved || saved.look === undefined, saved ? Object.keys(saved).join() : 'kayıt okunamadı');
  sc.selectBuilding(null);
  window.__stand = { x: (stand.tileX + 1.5) * 16, y: (stand.tileY + 1) * 16, id: stand.id };
  return out;
});
results.push(...out);
if (options.shot) {
  await page.evaluate(() => {
    const cam = game.scenes.current.camera;
    game.scenes.current.selectBuilding(window.__stand.id);
    cam.centerOn(window.__stand.x, window.__stand.y, innerWidth, innerHeight);
    game.render(0);
    game.state.time.paused = true;
  });
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `${options.shot}/exhibit.png` });
}
const ok = report(errors);
await browser.close();
process.exit(ok ? 0 : 1);
