// Aşama 47.0 testi: Suçun Yankısı (Adalet Sarayı yokken de): dedikodu, tedirginlik, iş kaybı, güven, kuşku, aydınlanınca ferahlama.
// Kullanım: node tools/sim/tests/47.0-crime-echo.mjs [--verbose]
import { openGame, createChecks } from '../lib.mjs';

const { browser, page, errors } = await openGame({ seed: 5 });
const { results, report } = createChecks();
results.push(...(await page.evaluate(async () => {
  const out = [];
  const c = (name, ok, detail = '') => out.push({ name, ok: Boolean(ok), detail });
  const EC = await import('/src/systems/CrimeEcho.js');
  const { CRIME_ECHO } = await import('/src/data/crimeEcho.js');
  const { hasMoodlet, getMoodlet } = await import('/src/systems/Moodlets.js');
  const J = await import('/src/systems/Justice.js');
  const { getFriendship } = await import('/src/systems/RelationshipSystem.js');
  const { game } = window;
  const st = game.state;
  const sc = game.scenes.current;
  st.town.tier = 3;
  st.time.day = 8;
  const people = st.characters.filter((x) => !x.role && !x.isChild);
  for (const x of people) { x.traits = []; x.quirk = null; x.coins = 20; x.moodlets = []; x.task = null; }
  const [thief, victim, disliked, ...rest] = people;
  sc.relationships.add(victim, disliked, -15);
  const plan = { crime: 'pursePinch', variant: 'coins', victimId: victim.id, motive: 'poverty' };
  const real = sc.crime.dice;
  const dice = (v) => ({ next: () => v, pick: (a) => a[0], weighted: (l) => l[0][0], int: (a) => a });
  const cards = [];
  game.events.on('crime:unease', (p) => cards.push(p.text));

  c('Adalet Sarayı yok', !J.courtOf(st));
  sc.crime.dice = dice(0.99); // yakalanmaz
  const trust0 = st.trust.value;
  const rel0 = getFriendship(st, victim, disliked);
  const k = sc.crime.commit(thief, { crime: plan }, null);
  const news = st.social.gossip.find((n) => n.kind === 'crime');
  c('faili meçhul kese hırsızlığı haber olur; kurban bilir, hırsız bilmiyormuş gibi durur', k?.unsolved && news?.caseId === k.id && news.heardBy.includes(victim.id) && !news.heardBy.includes(thief.id), news?.story);
  c('haber hırsızın adını vermez', news && !news.text.includes(thief.name) && !news.story.includes(thief.name), news?.text);
  c('kurban: "Kesesi Hafifledi", işi yavaşlar', hasMoodlet(victim, 'robbed') && victim.mood.workMul < 0.95, `iş ×${victim.mood.workMul}`);
  c('kurban arası kötü olandan kuşkulanır', k.suspectId === disliked.id && getFriendship(st, victim, disliked) < rel0);
  c('Yönetim Güveni azalır', st.trust.value < trust0, `${trust0} → ${st.trust.value}`);

  const friend = rest[0];
  const jolly = rest[1];
  jolly.traits = ['cheerful'];
  const calmHours = EC.uneasyHours(st, jolly);
  const w0 = friend.mood.workMul;
  sc.social.share(victim, friend);
  c('haberi duyan tedirgin olur ve biraz ağırdan alır', hasMoodlet(friend, 'uneasy') && friend.mood.workMul < w0, `iş ×${friend.mood.workMul}`);
  c('neşeli sakin daha kısa kaygılanır', calmHours < EC.uneasyHours(st, friend), `${calmHours} / ${EC.uneasyHours(st, friend)} saat`);
  for (const x of st.characters.filter((y) => y !== victim && y !== friend && !y.role)) sc.social.share(victim, x);
  c('kasabanın üçte biri tedirginse günlük ve hikâye kartı', cards.length === 1 && st.journal.some((e) => e.text.includes('tedirginlik')), cards[0]);
  c('haber yayılınca güven biraz daha erir', news.spread && st.trust.value < trust0 - 2, `${st.trust.value}`);

  // kayıt: davadaki ve haberdeki yeni alanlar
  const back = J.restoreJustice(JSON.parse(JSON.stringify(st.justice)));
  c('kayıt: suspectId korunur, alan sırası aynı', back.log.at(-1).suspectId === disliked.id && JSON.stringify(back.log.at(-1)) === JSON.stringify(st.justice.log.at(-1)));

  // tanık konuştu: kuşku düzelir, tedirginlik dağılır
  const rel1 = getFriendship(st, victim, disliked);
  const tr1 = st.trust.value;
  k.revealed = { day: st.time.day, witnessName: friend.name };
  game.events.emit('court:revealed', { kase: k, text: '', character: thief, witness: friend });
  c('aslı çıkınca: tedirginlik biter, kuşkulanılanın gönlü alınır, güven toparlar', !people.some((x) => hasMoodlet(x, 'uneasy') || hasMoodlet(x, 'robbed')) && getFriendship(st, victim, disliked) > rel1 && st.trust.value > tr1);

  // yakalanan suç: korku yok, suçluya mesafe
  st.social.gossip.length = 0;
  for (const x of people) { x.moodlets = []; x.coins = 40; }
  sc.crime.dice = dice(0);
  thief.x = victim.x; thief.y = victim.y; thief.visible = victim.visible = true;
  const k2 = sc.crime.commit(thief, { crime: plan }, null);
  sc.crime.dice = real;
  const n2 = st.social.gossip.find((n) => n.caseId === k2?.id);
  const other = rest[2];
  const r0 = getFriendship(st, other, thief);
  if (n2) n2.heardBy = [victim.id];
  sc.social.share(victim, other);
  c('yakalanan suç: duyan hırsıza mesafe koyar, tedirgin olmaz', k2?.status === 'open' && getFriendship(st, other, thief) < r0 && !getMoodlet(other, 'uneasy'), n2?.story);
  c('ufak haylazlık kimseyi korkutmaz', CRIME_ECHO.weight.pettyVandal < CRIME_ECHO.uneasyAt);
  return out;
})));
const ok = report(errors);
await browser.close();
process.exit(ok ? 0 : 1);
