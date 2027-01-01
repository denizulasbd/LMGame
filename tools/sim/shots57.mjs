// (57) docs/playtest/img57 görüntüleri: 12 kararın aynı günü ve dönüşü (gerçek kayıt, yakından), karar penceresi (masaüstü ve telefon).
// Bildirim ve kartlar gizlenir. Sunucu açık olmalı. Kullanım: node tools/sim/shots57.mjs [--only refugees.feed,...] [--dir klasör] [--part 1/3] [--save ad] [--moment day|eve|night|trace|back]
import fs from 'fs';
import { openGame, parseArgs } from './lib.mjs';
import { readSave, installEcho } from './scene57.mjs';

const { options } = parseArgs();
const dir = options.dir ?? 'docs/playtest/img57';
fs.mkdirSync(dir, { recursive: true });
// [seçenek, çekilecek anlar, yakınlık, aynı gün anının oranı]
const PLAN = [
  ['refugees.feed', 'day,trace,back'], ['bards.fair', 'day,eve,back'], ['bards.show', 'eve'], ['storm.fortifyStone', 'day,trace,back'], ['wolves.dogs', 'day,back'], ['wolves.fence', 'trace'], ['masterOffer.feast', 'day,eve,back'],
  ['neighborFeud.reconcile', 'day,back'], ['neighborFeud.side', 'day'], ['drought.muster', 'day,back'], ['drought.wait', 'day'], ['census.refuse', 'day,back'], ['plagueRumor.close', 'day'], ['plagueRumor.herbs', 'day,back'],
  ['travelingTheater.pay', 'day,eve,trace,back'], ['travelingTheater.refuse', 'back'], ['lostChild.all', 'night,day,back'], ['lostChild.guards', 'night,day'], ['lostChild.wait', 'day'], ['bumperHarvest.feast', 'day,eve,back'],
];
// Baloncuğu asıl eşyayı örten kareler söz bittikten sonra çekilir
const QUIET = ['refugees.feed', 'plagueRumor.herbs', 'plagueRumor.close', 'storm.fortifyStone'];
const only = options.only ? String(options.only).split(',') : null;
const [part, parts] = String(options.part ?? '1/1').split('/').map(Number);
const raw = readSave(options.save ?? 'save-v42-takvim');
const { browser, page, errors } = await openGame({ seed: 42, viewport: { width: 640, height: 420 } });
await installEcho(page);
await page.addStyleTag({ content: '#ui-layer { display: none !important; }' });
const list = PLAN.filter(([k], i) => (only ? only.includes(k) : i % parts === part - 1));
for (const [key, moments] of list) {
  const [k, o] = key.split('.');
  await page.evaluate(({ raw, k, o }) => { const H = echo57; H.load(raw, H.DILEMMAS[k].requires?.seasons); H.to(4); H.prepare(k, o); H.to(H.hourOf(k)); H.prepare(k, o); H.open(k); H.choose(o); }, { raw, k, o });
  for (const m of moments.split(',').filter((x) => !options.moment || options.moment === x)) {
    const info = await page.evaluate(({ m, quiet, k, o }) => {
      const H = echo57;
      const st = game.state;
      const sc = game.scenes.current;
      const e = H.echo();
      const look = (x, y, zoom = 4) => {
        for (const c of [...st.characters]) { c.bubble = null; if (!String(c._inMahalle ?? '').startsWith('echo')) c.speech = null; }
        sc.camera.zoom = zoom;
        sc.camera.centerOn(x * 16 + 8, y * 16 - 2, innerWidth, innerHeight);
        game.render(0);
      };
      const mid = (s) => {
        // Herkes yerindeyken ve biri konuşurken
        const goal = () => s.playAt + (s.endAt - s.playAt) * (s.def.till ? 0.35 : 0.3);
        for (let i = 0; i < 225 * 5 && (s.phase === 'come' || st.totalMinutes < goal()); i++) H.tick();
        st.time.speed = 1;
        const talks = () => [...s.guests, ...s.folk].some((r) => r.c?.speech?.mahalle === s.id && r.c.speech.remaining > 0.8);
        for (let i = 0; i < 2500 && s.phase === 'play' && !talks(); i++) H.tick();
        H.tick(12);
        if (quiet) for (let i = 0; i < 1500 && s.phase === 'play' && [...s.guests, ...s.folk].some((r) => r.c?.speech); i++) H.tick();
        st.time.speed = 4;
        return { people: s.guests.length + s.folk.filter((f) => f.c && f.m.arrived).length, saying: [...s.guests, ...s.folk].map((r) => r.c?.speech?.text).filter(Boolean) };
      };
      if (m === 'eve') { // akşam 18:00 civarı, sahnenin çevresiyle
        const s = H.scene('day');
        while (st.time.hour < 18 || (st.time.hour === 18 && st.time.minute < 25)) H.tick();
        for (let i = 0; i < 600 && ![...s.guests, ...s.folk].some((r) => r.c?.speech); i++) H.tick();
        look(s.x, s.y + 1, 3);
        return { people: s.folk.filter((f) => f.c && f.m.arrived).length };
      }
      if (m === 'night') { // arama sürerken: bütün kollar bir karede
        for (let i = 0; i < 2000 && H.scene('day').phase !== 'play'; i++) H.tick();
        const s = H.scene('day');
        H.tick(o === 'guards' ? 700 : 60);
        look(s.x, s.y, 2.5);
        return { people: s.guests.length + s.folk.filter((f) => f.c && f.m.arrived).length, kid: st.characters.some((c) => c.away?.lost) };
      }
      if (m === 'day' && k === 'lostChild') { // çocuk bulununca
        for (let i = 0; i < 225 * 16 && !(H.scene('day')?.second && H.scene('day').phase === 'play'); i++) H.tick();
        const s = H.scene('day');
        const there = () => s.folk.filter((f) => f.c && f.m?.arrived).length;
        for (let i = 0; i < 1200 && (!s.folk.some((f) => f.lost && f.m?.arrived) || there() < s.folk.filter((f) => f.c).length - 1); i++) H.tick();
        for (let i = 0; i < 400 && ![...s.guests, ...s.folk].some((r) => r.c?.speech); i++) H.tick();
        look(s.x, s.y);
        return { at: `${st.time.hour}:${Math.floor(st.time.minute)}`, people: s.guests.length + s.folk.filter((f) => f.c && f.m.arrived).length };
      }
      if (m === 'day') {
        const s = H.scene('day');
        const r = mid(s);
        const chain = s.def.crew === 'chain' ? s.folk.filter((f) => f.c).map((f) => f.s) : null; // zincirin tamamı görünsün
        if (chain) look(s.x + chain.reduce((a, c) => a + c[0], 0) / chain.length / 1.4, s.y + chain.reduce((a, c) => a + c[1], 0) / chain.length, 2);
        else look(s.x, s.y);
        return r;
      }
      if (m === 'trace') {
        const day = st.time.day;
        while (st.time.day === day || st.time.hour < 13) H.tick();
        const t = sc.echoes.traces.find((x) => x.b)?.b;
        const p = t ? { x: t.tileX + 1, y: t.tileY + 2 } : { x: e.p[0], y: e.p[1] };
        look(p.x, p.y);
        return { traces: sc.echoes.traces.length };
      }
      for (let i = 0; i < 225 * 24 * 13 && !H.scene('back') && !e.x; i++) H.tick();
      const s = H.scene('back');
      if (!s) return { x: e.x };
      while (s.phase === 'come') H.tick();
      if (st.dilemma.active?.kind === 'echo') H.choose(st.dilemma.active.defaultId);
      const r = mid(s);
      look(s.x, s.y);
      return r;
    }, { m, quiet: QUIET.includes(key), k, o });
    const file = `${key.replace('.', '-')}-${{ day: 'ayni-gun', eve: 'aksam', night: 'arama', trace: 'iz', back: 'donus' }[m]}.png`;
    await page.screenshot({ path: `${dir}/${file}` });
    console.log(file, JSON.stringify(info));
  }
}
if ((!only && part === 1) || only?.includes('pencere')) {
  await page.evaluate(() => document.querySelectorAll('style').forEach((s) => { if (s.textContent.includes('#ui-layer { display: none')) s.remove(); }));
  for (const [name, vp] of [['karar-penceresi-masaustu', { width: 1280, height: 800 }], ['karar-penceresi-telefon', { width: 390, height: 664 }]]) {
    await page.setViewportSize(vp);
    await page.evaluate((raw) => { const H = echo57; H.load(raw); H.prepare('refugees', 'feed'); H.to(10); H.prepare('refugees', 'feed'); H.open('refugees'); game.loop.start(); }, raw);
    await page.waitForTimeout(700);
    await page.screenshot({ path: `${dir}/${name}.png` });
    await page.evaluate(() => game.loop.stop());
  }
}
if (errors.length) console.log(errors.slice(0, 3));
await browser.close();
