// (57.1) İki gerçek kasaba, telefon ekranı (390x664): bekleyen sakin görünür (en az %95) ve kimsenin arkasında kalmaz, dokunma
// hedefi en az 44 piksel, pencere kaydırmadan okunur; beklerken ve pencere açıkken kaydet-aç sorunsuzdur.
import { createChecks, FULL } from '../lib.mjs';
import { openGame } from '../lib.mjs';
import { installEcho, readSave } from '../scene57.mjs';
import { installTrouble } from '../trouble57.mjs';

const { browser, page, errors } = await openGame({ seed: 42, viewport: { width: 390, height: 664 } });
await installEcho(page);
await installTrouble(page);
const { results, report } = createChecks();

const seen = [];
// Hızlı kapıda her kasabadan iki bekleyen sakin, --full'da dörder
const TOWNS = FULL ? [['save-v42', ['tired', 'crowded', 'purse', 'pup']], ['save-v42-takvim', ['night', 'retired', 'tired', 'crowded']]] : [['save-v42', ['crowded', 'pup']], ['save-v42-takvim', ['night', 'retired']]];
for (const [save, keys] of TOWNS) {
  for (const k of keys) {
    seen.push(await page.evaluate(async ({ raw, k, save }) => {
      const H = trouble57;
      const { coverMap } = await import('/src/rendering/CoverMap.js');
      const { getSeason } = await import('/src/data/seasons.js');
      const { ECHO } = await import('/src/data/echoes.js');
      const { TROUBLE } = await import('/src/data/troubles.js');
      H.load(raw);
      H.prepare(k);
      const call = H.call(k);
      if (call.fail) return { save, k, fail: call.fail };
      const sc = () => game.scenes.current;
      const who = () => sc().troubles.holding;
      // Görünürlük: beklerken aralıklı bakılır (üstünü örten yapı / ağaç ya da önünde duran biri)
      let ok = 0;
      let n = 0;
      for (let i = 0; i < 40 && who() && game.state.time.hour < 19; i++) {
        echo57.tick(5);
        const c = who();
        if (!c) break;
        Object.assign(c.needs, { hunger: Math.max(c.needs.hunger, 60), energy: Math.max(c.needs.energy, 45) }); // ölçüm sırasında eve kaçmasın
        const tile = { x: c.tileX, y: c.tileY };
        const cover = coverMap(sc().world, [tile], getSeason(game.state.time.day).key).get(`${tile.x},${tile.y}`) ?? 0;
        // Önden çizilen biri gövdenin üçte birinden çoğunu kapatıyorsa "arkasında kalmış" sayılır
        const h = c.spriteHeight || 16;
        const front = sc().world.characters.some((o) => o !== c && o.visible && o.sortY > c.sortY
          && (Math.max(0, h - Math.max(0, o.y - c.y)) / h) * (Math.max(0, 12 - Math.abs(o.x - c.x)) / 12) > 1 / 3);
        n++;
        if (cover < ECHO.scene.cover && !front) ok++;
      }
      // Dokunma: sakinin merkezinden 21 piksel uzağa basmak da sayılır (44 piksellik hedef)
      const c = who();
      if (!c) return { save, k, fail: 'beklerken gitti' };
      echo57.saveLoad();
      for (let i = 0; i < 600 && !sc().troubles.m?.arrived; i++) echo57.tick();
      const back = who();
      const { renderer } = game;
      sc().camera.zoom = 2;
      sc().camera.centerOn(back.x, back.y - 10, renderer.width, renderer.height);
      sc().setFollow?.(null);
      const at = { x: (back.x - sc().camera.x) * sc().camera.zoom, y: (back.y - back.spriteHeight / 2 - sc().camera.y) * sc().camera.zoom };
      game.input.pendingClick = { x: at.x - 21, y: at.y };
      sc().handleSelectionInput(false);
      const opened = game.state.dilemma.active?.kind === 'trouble';
      game.render(0);
      const panel = document.querySelector('.dilemma-panel');
      const box = panel?.getBoundingClientRect();
      const opts = [...document.querySelectorAll('.dilemma-option')].map((b) => b.getBoundingClientRect());
      const fit = panel ? { scroll: panel.scrollHeight - panel.clientHeight, shown: opts.length === 3 && opts.every((o) => o.top >= box.top && o.bottom <= innerHeight && o.height >= 40), views: document.querySelectorAll('.dilemma-view').length, wide: document.documentElement.scrollWidth <= innerWidth } : null;
      const title = game.state.dilemma.active?.title;
      echo57.saveLoad();
      const kept = game.state.dilemma.active?.kind === 'trouble' && game.state.dilemma.active.title === title;
      const id = game.state.dilemma.active?.defaultId;
      if (id) game.events.emit('ui:chooseDilemma', { optionId: id });
      return { save, k, vis: n ? ok / n : 0, n, tap: TROUBLE.tap, opened, fit, kept, done: !game.state.dilemma.active && !sc().troubles.current, cards: game.state.echoes.q.filter((e) => e.k === k).length };
    }, { raw: readSave(save), k, save }));
  }
}
const live = seen.filter((s) => !s.fail);
const share = live.reduce((sum, s) => sum + s.vis, 0) / Math.max(1, live.length);
const list = (f) => JSON.stringify(seen.filter(f));
const check = (name, ok, detail = '') => results.push({ name, ok: Boolean(ok), detail });
check(`iki gerçek kasabada ${TOWNS.length * TOWNS[0][1].length} bekleyen sakin yaşanır`, live.length === TOWNS.length * TOWNS[0][1].length, list((s) => s.fail));
check('bekleyen sakin haritada en az %95 görünür, kimsenin arkasında kalmaz', share >= 0.95, `%${Math.round(share * 1000) / 10} · ${JSON.stringify(live.map((s) => [s.save, s.k, s.vis]))}`);
check('telefonda dokunma hedefi en az 44 piksel', live.every((s) => s.opened && s.tap >= 22), list((s) => !s.fail && !s.opened));
check('telefonda pencere kaydırmadan okunur, üç seçenek de görünür, dert sahibi konuşur', live.every((s) => s.fit && s.fit.scroll <= 40 && s.fit.shown && s.fit.views >= 1 && s.fit.wide), list((s) => !s.fail && (!s.fit || s.fit.scroll > 40 || !s.fit.shown || !s.fit.views)));
check('beklerken ve pencere açıkken kaydet-aç: pencere aynen döner', live.every((s) => s.kept), list((s) => !s.fail && !s.kept));
check('seçim bir kez işlenir, sakin işine döner', live.every((s) => s.done && s.cards === 1), list((s) => !s.fail && (!s.done || s.cards !== 1)));

const ok = report(errors);
await browser.close();
process.exit(ok ? 0 : 1);
