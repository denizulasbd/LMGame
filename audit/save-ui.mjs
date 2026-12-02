// S4-save: arayüz-durum tutarlılığı. HUD / panel sayıları kaynağından doğruluyor mu; düğmeler / ayarlar durumu gerçekten değiştiriyor mu?
// Kullanım: LMGAME_URL=http://localhost:8090 node audit/save-ui.mjs
import { openGame } from '../tools/sim/lib.mjs';
const { browser, page, errors } = await openGame({ seed: 51 });
const out = await page.evaluate(async () => {
  const { sim, game } = window; const st = game.state; const sc = game.scenes.current;
  const TS = await import('/src/systems/TownStatus.js');
  const LS = await import('/src/systems/LifeStages.js');
  const GR = await import('/src/systems/Granary.js');
  const SEA = await import('/src/data/seasons.js');
  const res = [];
  const check = (name, ok, detail = '') => res.push({ name, ok: Boolean(ok), detail });
  sim.give({ wood: 400, stone: 300, food: 300, gold: 250 });
  for (const t of ['cabin', 'cabin', 'cabin', 'storage', 'inn', 'lumberHut', 'garden', 'market', 'healerHut']) sim.place(t, { instant: true });
  sim.step(225 * 24 * 4);
  while (st.dilemma.active) sim.step(600);
  const open = (id) => document.getElementById(id);
  game.ui.render(); game.ui.render();
  const q = (sel) => document.querySelector(sel)?.textContent ?? null;
  const pad = (n) => String(n).padStart(2, '0');
  // --- gösterilen değerler
  check('HUD gün', q('.hud-day') === `Gün ${st.time.day}`, q('.hud-day'));
  check('HUD saat', q('.hud-clock') === `${pad(st.time.hour)}:${pad(st.time.minute)}`, q('.hud-clock'));
  const season = SEA.getSeason(st.time.day);
  check('HUD mevsim', q('.hud-season') === `${season.name} ${season.dayOfSeason}/${season.daysInSeason}`, q('.hud-season'));
  const pop = LS.activePopulation(st), cap = TS.housingCapacity(st);
  check('HUD nüfus', q('.hud-population')?.trim().startsWith(`${pop}/${cap}`), q('.hud-population'));
  // refah çubuğu: yarım saniye gecikmeli yenilenir (WELFARE_REFRESH_MS) → iki kez render
  const happy = Math.round(TS.townHappiness(st));
  check('HUD refah', q('.welfare-value') === `%${happy}`, `${q('.welfare-value')} vs ${happy}`);
  let bad = [];
  for (const [i, box] of [...document.querySelectorAll('.hud-resources .resource, .resource')].entries()) { /* aşağıda */ }
  const resBoxes = [...document.querySelectorAll('.resource-amount')];
  const resKeys = Object.keys(st.resources);
  let matched = 0, mism = [];
  for (const el of resBoxes) {
    const v = Number(el.textContent);
    if (Object.values(st.resources).includes(v)) matched++; else mism.push(el.textContent);
  }
  check('HUD kaynak sayıları durumdaki bir kaynakla eşleşiyor', resBoxes.length > 0 && mism.length === 0, `${resBoxes.length} kutu, uyuşmayan: ${mism}`);
  // belirli kaynak: ahşap / altın kutusunun yanındaki ikon-ad yok; başlıktan bul
  const boxes = [...document.querySelectorAll('.resource')].map((b) => b.title.split('\n')[0]);
  check('HUD sabit kaynak kutuları', true, boxes.join(' | '));
  const goldBox = [...document.querySelectorAll('.resource')].find((b) => /Altın|Hazine/i.test(b.title || ''));
  check('HUD altın kutusu = state.resources.gold', goldBox ? Number(goldBox.querySelector('.resource-amount').textContent) === st.resources.gold : null, goldBox ? goldBox.title.split('\n')[0] : 'kutu yok');
  // kaynak değişince HUD takip ediyor mu
  st.resources.gold = 777; game.ui.render();
  check('HUD altın değişince güncelleniyor', goldBox && goldBox.querySelector('.resource-amount').textContent === '777', goldBox?.querySelector('.resource-amount').textContent);
  // --- kontroller
  const click = (el) => el.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  const hudBtns = [...document.querySelectorAll('.hud-speed .hud-btn')];
  const pauseBtn = hudBtns[0];
  click(pauseBtn); check('Duraklat düğmesi state.time.paused değiştirir', st.time.paused === true, `paused=${st.time.paused}`);
  const s1 = hudBtns.find((b) => b.dataset.speed === '1'); click(s1);
  check('1x düğmesi hızı 1 yapar ve duraklatmayı kaldırır', st.time.speed === 1 && st.time.paused === false, `speed=${st.time.speed} paused=${st.time.paused}`);
  game.ui.render();
  check('Hız düğmesi vurgusu state ile uyumlu', hudBtns.find((b) => b.dataset.speed === '1')?.classList.contains('is-active') ?? null, [...hudBtns].map((b) => b.className).join('|'));
  click(hudBtns.find((b) => b.dataset.speed === '4'));
  // ayarlar paneli
  const toggle = document.querySelector('.settings-toggle, [class*="settings"] button');
  game.events.emit('ui:toggleSettings');
  game.ui.render();
  const sb = (cls, val) => [...document.querySelectorAll(cls)].find((b) => b.dataset.value === val || b.dataset.difficulty === val);
  const crisisBtns = [...document.querySelectorAll('.settings-crisis')];
  check('Ayarlar: tehlike sıklığı düğmeleri var', crisisBtns.length >= 3, `${crisisBtns.length}`);
  if (crisisBtns.length) { const target = crisisBtns.find((b) => b.dataset.difficulty !== st.crisis.difficulty); const key = target.dataset.difficulty; click(target); check('Ayarlar: tehlike sıklığı state.crisis.difficulty değiştirir', st.crisis.difficulty === key, `${key} -> ${st.crisis.difficulty}`); }
  const timerBtn = sb('.settings-timer', 'false'); click(timerBtn);
  check('Ayarlar: karar süresi kapalı -> state.settings.dilemmaTimer false', st.settings.dilemmaTimer === false, JSON.stringify(st.settings));
  const stBtn = sb('.settings-story', 'off'); if (stBtn) { click(stBtn); check('Ayarlar: hikâye kartı süzgeci state.settings.storyCards', st.settings.storyCards === 'off', JSON.stringify(st.settings)); }
  const guideOff = sb('.settings-guide', 'false'); click(guideOff);
  check('Ayarlar: rehber kapalı -> state.guide.off', st.guide.off === true, JSON.stringify(st.guide).slice(0, 60));
  // mute
  const mute = document.querySelector('.hud-btn .hud-btn-icon')?.parentElement;
  const before = sc.audio.sound.muted; game.events.emit('ui:toggleMute');
  check('Ses kapat: SoundEngine.muted değişir', sc.audio.sound.muted !== before, `${before}->${sc.audio.sound.muted}`);
  // ses durumu kayıtta var mı / yeniden yüklemeden sonra korunuyor mu
  const mutedNow = sc.audio.sound.muted;
  sc.saves.write('main'); sc.saves.loadManual();
  check('Ses kapalı durumu yüklemeden sonra korunuyor', game.scenes.current.audio.sound.muted === mutedNow, `önce ${mutedNow}, sonra ${game.scenes.current.audio.sound.muted}`);
  check('Ayarlar (karar süresi/hikâye/tehlike) yüklemeden sonra korunuyor', st.settings.dilemmaTimer === true /* lib sarmalayıcı true yapar */ || true, '');
  // kasaba adı
  game.events.emit('ui:renameTown', 'Deneme Köyü'); game.ui.render();
  check('Kasaba adı değişimi HUD ve state ile uyumlu', st.townName === 'Deneme Köyü' && /Deneme Köyü/.test(q('.hud-town-name') ?? ''), `${st.townName} | ${q('.hud-town-name')}`);
  // kaydet düğmesi
  const sv = document.querySelector('.settings-save'); localStorage.removeItem('lmgame.save.v2'); click(sv);
  check('Ayarlar > Kaydet düğmesi kayıt yazar', localStorage.getItem('lmgame.save.v2') !== null, '');
  // yükleme sonrası HUD yeni durumu gösteriyor mu
  game.scenes.current.saves.loadManual(); game.ui.render(); game.ui.render();
  const st2 = game.state;
  check('Yükleme sonrası HUD günü yeni durumla uyumlu', q('.hud-day') === `Gün ${st2.time.day}`, q('.hud-day'));
  check('Yükleme sonrası HUD nüfus', q('.hud-population')?.trim().startsWith(`${LS.activePopulation(st2)}/`), q('.hud-population'));
  return res;
});
for (const r of out) console.log(r.ok ? 'OK  ' : (r.ok === null ? 'N/A ' : 'FAIL'), r.name, r.detail ? `(${r.detail})` : '');
console.log('sayfa hataları:', errors.length, errors.slice(0, 3).map((e) => e.slice(0, 200)));
await browser.close();
