// (58, Bölüm 0) 57.1'den kalanlar: ödenmeyen kasa borcu bir kez hatırlanır ve kapanır; ortak kazan sözü gerçekten tutulur;
// yaşa ve aileye uymayan sözler yok.
import fs from 'fs';
import { createChecks } from '../lib.mjs';
import { readSave } from '../scene57.mjs';
import { openTown } from '../trouble-log.mjs';
import { installHabits } from '../habits57.mjs';

const { browser, page, errors } = await openTown();
await installHabits(page);
const { results, report } = createChecks();

// Sözler: dede, kırk yıl, harman, haftalık söz
const words = ['../../../src/data/troubleStory.js', '../../../src/data/troubles.js'].map((f) => fs.readFileSync(new URL(f, import.meta.url), 'utf8')).join('\n');
for (const bad of [/dedene sorsak/i, /Kırk yıldır niye/i, /harmanda/i, /haftada bir ortak/i, /Perşembeleri/i]) {
  results.push({ name: `sözlerde yok: ${bad.source}`, ok: !bad.test(words), detail: '' });
}

const out = await page.evaluate(async ({ raw }) => {
  const H = trouble57;
  const { TROUBLE } = await import('/src/data/troubles.js');
  const out = [];
  const check = (name, ok, detail = '') => out.push({ name, ok: Boolean(ok), detail: String(detail) });
  const sc = () => game.scenes.current;
  const st = () => game.state;
  const get = (id) => sc().world.getCharacter(id);
  /** Kasadan borç alan sakin ve dönüşü (oyunun kendi yolundan). coins: dönüş günü kesesi. */
  const lend = (coins) => {
    H.load(raw);
    H.prepare('purse', 'loan');
    st().time.hour = 12;
    const x = H.T.FINDERS.purse(st())[0];
    const who = get(x.w);
    sc().troubles.outcome.apply({ k: 'purse', w: x.w, w2: x.w2 }, { id: 'loan', bad: false }, { who, who2: get(x.w2) });
    const echo = st().echoes.q.find((e) => e.o === 'loan');
    st().time.day += 5;
    who.coins = coins;
    sc().echoes.fire({ echo, x: who.tileX, y: who.tileY });
    return { who, echo, gold: st().resources.gold };
  };
  const debt = () => (st().echoes.t?.f ?? []).find((h) => h.e === 'debt');
  const cards = () => sc().habits.log.filter((x) => x.t === 'card' && x.k === 'purse').map((x) => x.text);
  const at = (day, hour) => { Object.assign(st().time, { day, hour, minute: 0 }); st().events.festival.active = false; };

  // 1) tam ödendiyse hatırlatma yok
  lend(50);
  check('borç tam döndüyse hatırlatma kurulmaz', !debt(), JSON.stringify(debt()));

  // 2) ödenemedi, sonra parası oldu: öder, kapanır, bir kez
  let r = lend(0);
  const d0 = st().time.day;
  let h = debt();
  check('ödenmeyen borç 7-14 gün sonraya yazılır', h && h.y === TROUBLE.loan && h.a - d0 >= 7 && h.a - d0 <= 14, JSON.stringify(h));
  echo57.saveLoad();
  h = debt();
  check('hatırlatma kaydet-aç sonrası sürer', h && h.y === TROUBLE.loan, JSON.stringify(h));
  r.who = get(r.who.id);
  at(h.a - 1, 10);
  r.who.coins = 40;
  sc().habits.onHour(10);
  check('vaktinden önce bir şey olmaz', debt() && r.who.coins === 40, r.who.coins);
  const gold = st().resources.gold;
  at(h.a, 10);
  sc().habits.onHour(10);
  check('parası varsa öder', r.who.coins === 20 && st().resources.gold === gold + 20 && !debt(), `${r.who.coins} ${st().resources.gold - gold}`);
  check('ödeyince kart: borç kapandı', cards().some((t) => /borç kapandı/i.test(t) && t.includes('20 akçe')), cards().join(' | '));
  const n = cards().length;
  sc().habits.onHour(11);
  sc().habits.onReturn({ ...r.echo, y: '20' });
  check('borç bir daha sorulmaz', !debt() && cards().length === n, n);

  // 3) parası yoksa: akşam gerçekten işe gider, borç kapanır
  r = lend(5);
  h = debt();
  check('kısmen ödendiyse kalanı yazılır', h?.y === TROUBLE.loan - 5 && h.x === 1, JSON.stringify(h));
  r.who.traits = [];
  r.who.skills = { mining: 9999 };
  at(h.a, 10);
  sc().habits.onHour(10);
  check('işle ödeyecek olan sabah kapanmaz', debt(), '');
  at(h.a, 17);
  sc().behavior.endTask(r.who);
  Object.assign(r.who.needs, { hunger: 95, energy: 95, fun: 70, social: 70 });
  r.who.dinnerDay = h.a;
  const plan = sc().behavior.brain.decide(r.who, 17.5);
  check('akşam kasabanın işine gider', plan?.activity === 'troubleJob' && plan.habit === 'debt', plan?.activity);
  sc().habits.onDone(r.who, 'debt');
  check('iş bitince borç kapanır, kart işi söyler', !debt() && cards().some((t) => /çitini onardı/.test(t)), cards().join(' | '));

  // 4) işe de gidemediyse hediyeyle kapanır (askıda kalmaz)
  r = lend(0);
  h = debt();
  r.who.traits = [];
  r.who.skills = { mining: 9999 };
  at(h.b + 1, 10);
  sc().habits.onHour(10);
  check('akşam işi de olmadıysa hediyeyle kapanır', !debt() && cards().some((t) => /börek/.test(t)), cards().join(' | '));

  // 5) ortak kazan: dönüş anında kazan gerçekten kurulur
  const S = (await import('/src/data/troubleStory.js'));
  for (const key of ['soup.both', 'soup.both~']) {
    check(`${key}: ikinci kazan sahnesinde kazan var`, S.TROUBLE_RETURNS[key].scene.props.some((p) => p[0] === 'cauldron'), JSON.stringify(S.TROUBLE_RETURNS[key].scene.props));
  }
  return out;
}, { raw: readSave('save-v42-takvim') });
results.push(...out);

const ok = report(errors);
await browser.close();
process.exit(ok ? 0 : 1);
