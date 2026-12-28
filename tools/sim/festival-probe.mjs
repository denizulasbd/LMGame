// (53) Şenlik ölçüm aracı: gerçek bir kaydı açar, ilkbaharın son gününün 05:00'ine götürür (06:00 panayır hazırlığı atlanmaz), şenliği 1x
// hızda oynatır ve her perdenin ortasında kimin ne yaptığını sayar.
//   node tools/sim/festival-probe.mjs [--saves v42,v42-takvim] [--mode season|fair|both] [--season spring|summer|autumn|winter|all] [--json dosya]
//   --stall: (54.1) aynı şenlik tezgâhsız ve tezgâhlı; her perdede katılım payı ve farkı (hedef: en çok 5 puan düşüş)
// (54) Öteki mevsimlerde her ana perde için: rolü (huyu, yaşı, hâli) perdeye uygun olanların kaçı perdenin işini yapıyor (WORK: perdenin
// kendi hareketi; yarışmalarda sahadakiler ve tezahürat yapan seyirciler ayrı ayrı da sayılır), görünürlük, tek bakışta, yersiz.
// Sayılanlar şenliğe gelmiş (varmış) sakinlerdir. "Görünür": gövdesinin en az yarısı bina, ağaç ya da şenlik süsüyle örtülmeyen; gerçek
// görsellerin pikselleriyle, çizim sırasına göre hesaplanır. "Yersiz": rolü sahnede olmak isteyip yer bulamadığı için kenarda kalan.
import fs from 'fs';
import { pathToFileURL } from 'url';
import { parseArgs } from './lib.mjs';
import { openTownPage } from './scene53.mjs';

export const TOWNS = ['v42', 'v42-takvim', 'v42-asama34.1', 'v40'];

/** Kaydı açar ve şenliğin başlangıcına kadar götürür; window.probe'u kurar. */
export async function openTown(page, town, golden, season = 'spring') {
  const raw = fs.readFileSync(new URL(`./fixtures/save-${town}.json`, import.meta.url), 'utf8');
  return page.evaluate(async ({ raw, golden, season }) => {
    const { game } = window;
    localStorage.setItem('lmgame.save.v2', raw);
    game.events.emit('ui:load');
    const st = game.state;
    const { getSeason } = await import('/src/data/seasons.js');
    const FS = await import('/src/systems/FestivalScene.js');

    const { getFestivalDecorSprite, getFestivalProp } = await import('/src/art/sprites/index.js');
    const { getObjectSprite } = await import('/src/art/tiles/index.js');
    
    st.goldenAge.since = golden ? st.goldenAge.since ?? { day: 1, hour: 8, minute: 0 } : null;
    st.dilemma.nextDay = 1e6;
    st.time.paused = false;
    st.time.speed = 4;
    st.events.festival.active = false;
    st.events.festival.theme = null;
    st.currentFestival = null;
    let day = st.time.day + 1;
    for (;; day++) { const s = getSeason(day); if (s.key === season && s.dayOfSeason === s.daysInSeason) break; }
    const sc = () => game.scenes.current;
    for (const c of st.characters) { sc().behavior.endTask(c); if (c.away) continue; }
    Object.assign(st.time, { day, hour: 4, minute: 59 });
    const f = st.events.festival;
    f.lastDay = day - 1; // bir önceki akşam şenliği araya girmesin
    for (let i = 0; i < 6000 && !f.active; i++) { st.weather.rain = 0; game.update(1 / 60); }
    st.time.speed = 1;
    const run = () => st.festivalScene?.run;

    // --- görünürlük: örtenlerin gerçek görselleri
    const pad = document.createElement('canvas');
    pad.width = pad.height = 48;
    const pen = pad.getContext('2d', { willReadFrequently: true });
    const alpha = (draw) => { pen.clearRect(0, 0, 48, 48); draw(); return pen.getImageData(0, 0, 48, 48).data; };
    const list = [];
    const collect = () => {
      const world = sc().world;
      const env = { ...sc().renderEnv, time: 0, season: getSeason(st.time.day).key, sleepingHomes: new Set(), smokingHomes: new Set() };
      list.length = 0;
      const q = { addImage: (s, image, x, y, flat) => { if (!flat) list.push({ s, image, x, y }); }, addCall() {}, addCustom() {} };
      for (const b of world.buildings) b.queueDraw(q, env);
      const v = world.getBuilding(f.venueId);
      for (let y = v.tileY - 24; y < v.tileY + 26; y++) for (let x = v.tileX - 24; x < v.tileX + 26; x++) {
        const o = world.map.inBounds(x, y) ? world.map.getObject(x, y) : null;
        if (!o) continue;
        const sprite = getObjectSprite(o, env.season, 0);
        list.push({ s: (y + 1) * 16 - 3, image: sprite, x: x * 16 + Math.floor((16 - sprite.width) / 2), y: (y + 1) * 16 - sprite.height });
      }
      sc().festivalScene.queueDraw(q, { decor: getFestivalDecorSprite, prop: getFestivalProp }); // (54) masalar, kabaklar, siperler, fener direkleri de örter
      if (st.seasonFestival.stage === 'active') for (const d of st.seasonFestival.decor) { const sp = getFestivalDecorSprite(d.kind, {}); if (sp) list.push({ s: d.y, image: sp, x: Math.round(d.x - sp.width / 2), y: Math.round(d.y - sp.height + 2) }); }
    };
    const visible = (c) => {
      const imgs = [];
      c.queueDraw({ addImage: (s, image, x, y) => imgs.push({ s, image, x, y }), addCall() {}, addCustom() {} });
      const me = imgs.reduce((m, i) => (!m || i.image.width * i.image.height > m.image.width * m.image.height ? i : m), null);
      if (!me) return false;
      const ox = me.x - 8;
      const oy = me.y - 8;
      const own = alpha(() => pen.drawImage(me.image, me.x - ox, me.y - oy));
      const over = alpha(() => {
        for (const i of list) if (i.s > c.sortY && i.x < me.x + me.image.width && i.x + i.image.width > me.x && i.y < me.y + me.image.height && i.y + i.image.height > me.y) pen.drawImage(i.image, i.x - ox, i.y - oy);
        // panayırın tenteleri ve sofrası her şeyin üstüne çizilir
        const cf = st.currentFestival;
        const site = cf ? sc().world.getBuilding(f.venueId) : null;
        if (site) sc().fairDecor.draw({ fillRect: (x, y, w, h, color) => { pen.fillStyle = color; pen.fillRect(x - ox, y - oy, w, h); }, drawImage: (im, x, y) => pen.drawImage(im, x - ox, y - oy) }, site, 0, cf.type, cf.phase, null);
      });
      let n = 0, hid = 0;
      for (let i = 3; i < own.length; i += 4) if (own[i] > 100) { n++; if (over[i] > 100) hid++; }
      return hid * 2 <= n;
    };

    // (54) Perdenin işi: anahtar -> [hareketler, sahadaki roller]. Yarışmada seyircinin işi tezahürattır; sahadakiler ayrıca sayılır (field).
    const WORK = {
      fishing: [['cheer', 'clap', 'wave', 'fan'], ['angler']], tug: [['pull', 'strain', 'grip', 'tumble', 'sitlaugh', 'cheer', 'clap', 'laugh', 'wave'], ['puller']],
      lantern: [['lantern'], []], horon: [['horon', 'wave'], []],
      pumpkin: [['carry', 'duo', 'bend', 'think', 'clap', 'laugh', 'wave', 'cheer'], ['grower', 'helper', 'referee']], harman: [['stomp', 'solo'], []], feast: [['toast', 'sip', 'hold', 'laugh', 'bow', 'wave', 'clap'], []],
      snowman: [['roll', 'bend', 'duo', 'clap', 'adorn', 'laugh', 'cheer'], ['roller']], snowball: [['bend', 'windup', 'toss', 'brush', 'cheer', 'laugh', 'clap', 'wave', 'peek', 'give'], ['thrower', 'hider', 'seeker']],
      parade: [['lampwalk', 'lantern'], []], fireside: [['sway', 'snugL', 'snugR', 'wave', 'clap', 'hold', 'give'], []],
    };
    const ASIDE = new Set(['edge', 'grumpy', 'bench', 'sad', 'tired', 'still', 'table']);
    window.probe = {
      acts: () => { const r = run(); const out = []; for (let m = r.s; m < r.e; m++) { const a = FS.actAt(r, m); if (out.at(-1)?.key !== a.act.key) out.push({ key: a.act.key, stage: a.act.stage, start: a.start, end: a.end }); } return out; },
      to(minute) { let n = 0; while (st.totalMinutes < minute && f.active && n++ < 60000) { st.weather.rain = 0; game.update(1 / 60); } },
      snap() {
        const sys = sc().festivalScene;
        const stage = sys.stage;
        collect();
        const all = st.characters.filter((c) => !c.role);
        const here = all.filter((c) => c.task?.activity === 'festival' && c.task.phase === 'perform');
        const r = { town: all.length, here: here.length, coming: all.filter((c) => c.task?.activity === 'festival' && c.task.phase !== 'perform').length, halay: 0, give: 0, dance: 0, wait: 0, racers: 0, running: 0, aside: 0, noRoom: 0, walking: 0, main: 0, seen: 0, window: 0, willing: 0, roles: {} };
        const mains = [];
        for (const c of here) {
          const p = sys.parts.get(c.id);
          const role = p?.role ?? '-';
          // Kendi isteğiyle nerede olurdu? (son perdede çiçekten sonra: dans rolü) willing: rolü sahnede olmak olanlar = oranın ulaşabileceği tavan
          const act = stage.info.act.stage === 'finale' ? { stage: 'pairs' } : stage.info.act;
          const wish = FS.roleOf(c, act, { last: stage.last, table: Boolean(stage.table) });
          if (wish === 'main') r.willing++;
          r.roles[role] = (r.roles[role] ?? 0) + 1;
          if (c.gesture === 'halay' || c.gesture === 'lead') r.halay++;
          if (/uzatıyor|çiçek alıyor|gülüşüyor|barışmak|mesafeli/.test(c.activityLabel) && c.gesture) r.give++;
          if (c.gesture === 'duet') r.dance++;
          if (/çiçeğiyle bekliyor/.test(c.activityLabel)) r.wait++;
          if (p?.racer) { r.racers++; if (c.waypoints || c.gesture === 'bend') r.running++; }
          if (c.waypoints && !p?.racer) r.walking++;
          if (ASIDE.has(role)) {
            r.aside++;
            if (wish === 'main') r.noRoom++;
          } else {
            r.main++;
            mains.push(c);
            if (visible(c)) r.seen++;
          }
        }
        // En kalabalık 20 x 12 karoluk pencere
        for (const a of mains) for (const b of mains) { const n = mains.filter((c) => c.x >= a.x && c.x <= a.x + 320 && c.y >= b.y && c.y <= b.y + 192).length; if (n > r.window) r.window = n; }
        // (54) uygun olanların kaçı işini yapıyor; sahada kaç kişi var
        const w = WORK[stage.info.act.key];
        if (w) {
          r.fit = r.working = r.field = 0;
          for (const c of here) {
            const p = sys.parts.get(c.id);
            const busy = w[0].includes(c.gesture) || (w[1].includes(p?.role) && (c.pose === 'fish' || p.held || p.step)) || (p?.role === 'listener' && c.pose === 'sit');
            const fit = FS.roleOf(c, stage.info.act, { last: stage.last, table: Boolean(stage.table) }) === 'main';
            if (fit) { r.fit++; if (busy && !ASIDE.has(p?.role)) r.working++; }
            if (w[1].includes(p?.role)) r.field++;
          }
        }
        return r;
      },
    };
    return { town: st.townName, people: st.characters.filter((c) => !c.role).length, active: f.active, theme: f.theme, venue: sc().world.getBuilding(f.venueId)?.type, kind: run()?.k };
  }, { raw, golden, season });
}

/** Bütün perdeleri ortasında ölçer: { info, acts: { halay: ortalama sayılar, ... }, minRunning }. t: perdenin ölçüldüğü anlar. */
export async function measureTown(town, golden, { times = [0.4, 0.5, 0.6], season = 'spring', stall = true, fresh = false } = {}) {
  const { browser, page, errors } = await openTownPage(fresh ? { fresh } : {});
  const info = await openTown(page, town, golden, season);
  if (!stall) await page.evaluate(() => { const s = game.scenes.current.stall; s.update = () => {}; s.site = null; game.state.stall = null; });
  const acts = await page.evaluate((times) => {
    const out = [];
    for (const a of probe.acts()) {
      const at = a.stage === 'finale' ? [0.25, 0.5, 0.75] : times;
      const snaps = at.map((t) => { probe.to(a.start + (a.end - a.start) * t); return { t, ...probe.snap() }; });
      out.push({ ...a, snaps });
    }
    return out;
  }, times);
  await browser.close();
  return { town, golden, season, info, acts, errors };
}

const pct = (n, d) => (d ? Math.round((n / d) * 100) : 0);
export const sum = (snaps, k) => snaps.reduce((n, s) => n + s[k], 0);
export const share = (snaps, k, of = 'here') => (sum(snaps, of) ? sum(snaps, k) / sum(snaps, of) : 0);

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { options } = parseArgs();
  const saves = String(options.saves ?? TOWNS.join()).split(',');
  const modes = options.mode === 'season' ? [false] : options.mode === 'fair' ? [true] : [false, true];
  const seasons = options.season === 'all' ? ['spring', 'summer', 'autumn', 'winter'] : String(options.season ?? 'spring').split(',');
  const jobs = seasons.flatMap((season) => saves.flatMap((s) => modes.map((g) => [s, g, season])));
  if (options.stall) {
    // Katılım: halayda ve eşli dansta gelenlerin payı, ötekilerde perdenin işini yapanların uygun olanlara oranı
    const part = (a) => (a.stage === 'ring' ? share(a.snaps, 'halay') : /pairs|finale/.test(a.stage) ? share(a.snaps, 'dance') : a.snaps[0].fit !== undefined ? share(a.snaps, 'working', 'fit') : null);
    await Promise.all(Array.from({ length: 4 }, async () => {
      while (jobs.length) {
        const [s, g, season] = jobs.shift();
        const [off, on] = [await measureTown(s, g, { season, stall: false, fresh: true, times: [0.3, 0.4, 0.5, 0.6, 0.7] }), await measureTown(s, g, { season, fresh: true, times: [0.3, 0.4, 0.5, 0.6, 0.7] })];
        const list = off.acts.map((a, i) => [a.key, part(a), part(on.acts[i])]).filter(([, a]) => a !== null).map(([k, a, b]) => `${k} %${Math.round(a * 100)} → %${Math.round(b * 100)}${(a - b) * 100 > 5.5 ? ' (!)' : ''}`);
        console.log(`${s} ${g ? 'panayır' : 'mevsim'} ${season}: ${list.join(' · ')}`);
      }
    }));
    process.exit(0);
  }
  const rows = [];
  await Promise.all(Array.from({ length: 4 }, async () => { while (jobs.length) { const [s, g, season] = jobs.shift(); rows.push(await measureTown(s, g, { season })); } }));
  rows.sort((a, b) => seasons.indexOf(a.season) - seasons.indexOf(b.season) || saves.indexOf(a.town) - saves.indexOf(b.town) || a.golden - b.golden);
  for (const r of rows) {
    console.log(`\n${r.town} · ${r.golden ? 'panayır' : 'mevsim şenliği'} · ${r.info.people} kişi · ${r.info.venue} · ${r.info.kind}${r.errors.length ? ` · HATA ${r.errors[0]}` : ''}`);
    for (const a of r.acts) {
      const m = a.snaps[Math.floor(a.snaps.length / 2)];
      if (r.season !== 'spring') {
        if (m.fit === undefined) continue;
        console.log(`  ${a.key.padEnd(8)} varan ${m.here}/${m.town} · uygun ${m.fit}, işini yapan %${pct(sum(a.snaps, 'working'), sum(a.snaps, 'fit'))} · sahada ${a.snaps.map((s) => s.field).join('/')} · kenarda ${m.aside} (yersiz %${pct(sum(a.snaps, 'noRoom'), sum(a.snaps, 'here'))}) · görünür %${pct(sum(a.snaps, 'seen'), sum(a.snaps, 'main'))} · tek bakışta %${pct(sum(a.snaps, 'window'), sum(a.snaps, 'main'))} · ${JSON.stringify(m.roles)}`);
        continue;
      }
      const what = { ring: `halayda %${pct(sum(a.snaps, 'halay'), sum(a.snaps, 'here'))} (${m.halay})`, gifts: `veren/alan/gülüşen %${pct(sum(a.snaps, 'give'), sum(a.snaps, 'here'))} (${m.give}), bekleyen ${m.wait}`, pairs: `dansta %${pct(sum(a.snaps, 'dance'), sum(a.snaps, 'here'))} (${m.dance})`, race: `yarışçı ${m.racers}, sahada ${a.snaps.map((s) => s.running).join('/')}`, finale: `veren+dansta ${a.snaps.map((s) => `%${pct(s.give + s.dance, s.here)}`).join(' / ')}` }[a.stage] ?? '';
      console.log(`  ${a.key.padEnd(8)} varan ${m.here}/${m.town} · ${what}${/ring|pairs|finale/.test(a.stage) ? ` [rol tavanı %${pct(sum(a.snaps, 'willing'), sum(a.snaps, 'here'))}]` : ''} · yürüyen ${m.walking} · kenarda ${m.aside} (yersiz ${m.noRoom}) · görünür %${pct(sum(a.snaps, 'seen'), sum(a.snaps, 'main'))} · tek bakışta %${pct(sum(a.snaps, 'window'), sum(a.snaps, 'main'))} · ${JSON.stringify(m.roles)}`);
    }
  }
  if (options.json) fs.writeFileSync(options.json, JSON.stringify(rows, null, 1));
}
