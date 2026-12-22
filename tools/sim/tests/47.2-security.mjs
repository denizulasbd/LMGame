// Aşama 47.2 testi: Güvenlik bölümü, haydut uyarı kartı, karar penceresi ve baskın raporu.
// Kullanım: node tools/sim/tests/47.2-security.mjs [--verbose] [--shot <klasör>]
import { openGame, createChecks, parseArgs } from '../lib.mjs';

const { options } = parseArgs();
const { browser, page, errors } = await openGame({ seed: 5 });
await page.setViewportSize({ width: 1280, height: 800 });
const { results, report } = createChecks();
const shot = async (name) => options.shot && page.screenshot({ path: `${options.shot}/${name}.png` });
const run = (fn) => page.evaluate(fn).then((r) => results.push(...r));

await run(async () => {
  const out = [];
  const c = (name, ok, detail = '') => out.push({ name, ok: Boolean(ok), detail });
  const st = game.state;
  const sc = game.scenes.current;
  const E = game.events;
  st.town.tier = 3;
  st.time.day = 12;
  st.crisis.raid = null;
  const q = (s) => document.querySelector(s);
  const body = () => q('.civic-sections').textContent;
  E.emit('ui:openCivic', { section: 'security' });
  game.render(0);
  c('Halk ve Krallık penceresinde Güvenlik kartı var ve sakin günde ne olacağını anlatır', !q('.civic-window').hidden && q('.civic-card[data-section="security"]').classList.contains('is-selected') && body().includes('haydut izi yok') && body().includes('günde bir uğrar'));
  c('savunmanın durumu ve eksiği yazar', /püskürtür|Eksik olan/.test(body()) && body().includes('Gözcü Kulesi yok'), body().slice(0, 300));
  const tower = [...document.querySelectorAll('.civic-sections button')].find((b) => b.textContent.includes('Gözcü Kulesi kur'));
  let tool = null;
  const off = E.on('ui:setTool', (p) => (tool = p));
  tower?.click();
  off?.();
  c('"Gözcü Kulesi kur" inşa aracını seçili açar', tool?.buildType === 'guardTower' && q('.civic-window').hidden);
  E.emit('ui:setTool', { tool: 'select' });

  // iz görüldü
  sc.storyDirector.visible = [];
  sc.storyDirector.queue = [];
  sc.crisis.warnRaid();
  sc.storyDirector.tick(0, {});
  const card = sc.storyDirector.visible.find((x) => x.event === 'crisis:raidWarning');
  c('haydut izi hikâye kartı olur ve karar verilene dek solmaz', card?.action?.type === 'raid' && sc.storyDirector.holds(card), card?.text);
  E.emit('ui:openCivic', { section: 'security' });
  game.render(0);
  c('Güvenlik bölümünde üç seçenek aynı yerde', document.querySelectorAll('.civic-sections .crisis-option').length === 3 && q('.civic-card[data-section="security"]').textContent.includes('Haydut izi'));
  return out;
});
await shot('security-raid');
await run(async () => {
  const out = [];
  const c = (name, ok, detail = '') => out.push({ name, ok: Boolean(ok), detail });
  const st = game.state;
  const sc = game.scenes.current;
  const E = game.events;
  const q = (s) => document.querySelector(s);
  E.emit('ui:openCivic', { section: 'security' });
  document.querySelector('.civic-window .modal-close, .civic-window .modal-header button')?.click();
  st.resources.gold = 200;
  st.resources.food = 200;
  sc.storyDirector.act(sc.storyDirector.visible.find((x) => x.event === 'crisis:raidWarning').uid);
  game.render(0);
  const opened = !q('.crisis-panel').hidden && document.querySelectorAll('.crisis-panel .crisis-option').length === 3;
  sc.crisis.resolveRaid('caught');
  game.render(0);
  const rep = q('.crisis-panel .raid-report')?.textContent ?? '';
  c('"Karar ver" pencereyi açar; sonuç pencerede rapor olarak kalır', opened && !q('.crisis-panel').hidden && rep.includes('hazırlıksız') && rep.includes('Çalınanlar') && rep.includes('Güveni'), rep);
  return out;
});
await shot('raid-report');
await run(async () => {
  const out = [];
  const c = (name, ok, detail = '') => out.push({ name, ok: Boolean(ok), detail });
  const st = game.state;
  const sc = game.scenes.current;
  const E = game.events;
  const q = (s) => document.querySelector(s);
  [...document.querySelectorAll('.raid-report button')].at(-1).click();
  c('"Tamam" pencereyi kapatır', q('.crisis-panel').hidden);
  // pencere kapalıyken, hasarsız sonuç da anlatılır
  sc.storyDirector.visible = [];
  sc.storyDirector.queue = [];
  sc.crisis.warnRaid();
  sc.crisis.resolveRaid('tribute');
  sc.storyDirector.tick(0, {});
  const cards = [...sc.storyDirector.visible, ...sc.storyDirector.queue].filter((x) => x.event === 'crisis:raidResolved');
  c('pencere kapalıyken sonuç kartla anlatılır (hasar olmasa da)', q('.crisis-panel').hidden && cards.length === 1 && cards[0].text.includes('haraç') && cards[0].action?.type === 'security', cards[0]?.text);
  // hırsızlık da burada
  const people = st.characters.filter((x) => !x.role && !x.isChild);
  people[1].coins = 60;
  const real = sc.crime.dice;
  sc.crime.dice = { next: () => 0.99, pick: (a) => a[0], weighted: (l) => l[0][0], int: (a) => a };
  sc.crime.commit(people[0], { crime: { crime: 'pursePinch', variant: 'coins', victimId: people[1].id, motive: 'poverty' } }, null);
  sc.crime.dice = real;
  E.emit('ui:openCivic', { section: 'security' });
  game.render(0);
  const rows = [...document.querySelectorAll('.security-event')].map((x) => x.textContent);
  c('son olaylarda haydut baskını ve faili bulunmayan hırsızlık yan yana', rows.some((t) => t.includes('haraç')) && rows.some((t) => t.includes('faili bulunamadı')), rows.join(' | '));
  c('tedirgin sakin sayısı yazar', q('.civic-sections').textContent.includes('tedirgin'));
  const T = await import('/src/systems/TownDecor.js');
  sc.crisis.warnRaid();
  c('İlan Tahtası satırı karar penceresini açar', T.noticeItems(st).find((i) => i.key === 'raid')?.target?.raid === true);
  sc.crisis.resolveRaid('tribute');
  return out;
});
await shot('security-calm');
const ok = report(errors);
await browser.close();
process.exit(ok ? 0 : 1);
