// Aşama 47.4 testi: dost buluşmaları (kendi köşeleri), kalabalık rahatlığı ve şenlikte meydana yayılma.
// Kullanım: node tools/sim/tests/47.4-meetups.mjs [--verbose] [--shot <klasör>]
import { openGame, createChecks, parseArgs } from '../lib.mjs';

const { options } = parseArgs();
const { browser, page, errors } = await openGame({ seed: 5 });
await page.setViewportSize({ width: 1280, height: 800 });
const { results, report } = createChecks();
const out = await page.evaluate(async () => {
  const { sim, game } = window;
  const out = [];
  const c = (name, ok, detail = '') => out.push({ name, ok: Boolean(ok), detail });
  const M = await import('/src/systems/Meetups.js');
  const F = await import('/src/systems/FestivalCorners.js');
  const { MEETUP_KINDS } = await import('/src/data/meetups.js');
  const { ACTIVITIES } = await import('/src/data/activities.js');
  const st = game.state;
  const sc = game.scenes.current;
  const world = sc.world;
  sim.give({ wood: 999, stone: 999, food: 999, gold: 999 });
  st.town.tier = 3;
  const people = st.characters.filter((x) => !x.role && !x.isChild);
  const [a, b, d] = people;

  // --- kalabalık rahatlığı
  const quiet = { id: 901, traits: ['introvert'], quirk: null, relationships: {}, drive: { seekIds: [] } };
  const butterfly = { ...quiet, id: 902, traits: ['socialButterfly'] };
  const crowd = Array.from({ length: 9 }, (_, i) => ({ id: 1000 + i, relationships: {}, traits: [], parentIds: [], homeId: null }));
  Object.assign(quiet, { parentIds: [], homeId: null });
  Object.assign(butterfly, { parentIds: [], homeId: null });
  c('içe kapanık kalabalıktan kaçar, sosyal kelebek koşar', M.venueRank(st, quiet, 'fountain', crowd) <= 0 && M.venueRank(st, butterfly, 'fountain', crowd) > 0 && M.busyFactor(st, quiet, crowd) < 1 && M.busyFactor(st, butterfly, crowd) > 1);

  // --- buluşma planı
  sc.relationships.set(a, b, 70);
  sc.relationships.set(a, d, 60);
  sc.relationships.set(b, d, 60);
  const kinds = new Set();
  for (let step = 0; step < 24; step++) {
    const p = M.meetupPlan(world, a, b, { step, shade: () => sc.behavior.brain.shadeSpots(a, sc.behavior.brain.shadeTrees()) });
    if (p) kinds.add(p.meetup.kind);
  }
  c('dostların en az üç ayrı buluşma köşesi var', kinds.size >= 3, [...kinds].join(', '));
  const w = (traits, quirk) => Object.fromEntries(Object.keys(MEETUP_KINDS).map((k) => [k, M.kindWeight(st, k, { ...a, relationships: a.relationships, traits, quirk }, { ...b, relationships: b.relationships, traits, quirk })]));
  const nature = w(['natureLover'], 'natureEnthusiast');
  const books = w(['grumpy'], 'bookworm');
  const top = (o) => Object.entries(o).sort((x, y) => y[1] - x[1])[0][0];
  c('kişiliğe göre yer değişir: doğa sever nehre, huysuz kitap kurdu başka yere', top(nature) === 'river' && top(books) !== 'river', `${top(nature)} / ${top(books)}`);

  // --- gerçekten buluşurlar
  for (let i = 0; i < 60 && st.time.hour < 18; i++) sim.step(225);
  for (const x of people) { sc.behavior.endTask(x); x.needs.hunger = x.needs.energy = 90; x.needs.social = 40; x.insideBuildingId = null; x.visible = true; x.illness = null; }
  const plan = M.meetupPlan(world, a, b, { step: 1 });
  sc.behavior.startPlan(a, plan, st.time.hour);
  const invited = b.task?.meetup?.key === plan.meetup.key;
  let together = false;
  let label = '';
  const before = sc.relationships.get(a, b);
  let rounds = 0;
  for (; rounds < 400 && !together; rounds++) {
    sim.step(10);
    together = a.task?.phase === 'perform' && b.task?.phase === 'perform' && a.task.meetup?.key === b.task.meetup?.key && sc.relationships.groups.some((g) => g.activity === 'meetup' && g.members.length >= 2);
  }
  sim.step(30);
  label = a.activityLabel;
  c('davetli gelir, yan yana sohbet ederler ve yer metinde yazar', invited && together && /ile .* (sohbet ediyor|baş başa)/.test(label) && !label.includes('{'), `${invited} ${together} ${plan.meetup.kind} ${JSON.stringify([a, b].map((x) => [x.task?.activity, x.task?.phase]))} ${label} · ${st.time.hour}:${st.time.minute} · tur ${rounds}`);
  c('sohbet ilişkiyi ısıtır', sc.relationships.get(a, b) > before, `${before.toFixed(2)} → ${sc.relationships.get(a, b).toFixed(2)}`);
  if (a.task) a.task.duration = b.task.duration = 200;
  sc.behavior.endTask(d);
  const join = a.partnerId === b.id ? 'çift' : M.joinMeetupPlan(world, d);
  c('üçüncü dost süren buluşmaya katılabilir', join === 'çift' || join?.meetup?.key === a.task?.meetup?.key, JSON.stringify(join?.spot ?? join));
  window.__at = { x: a.x, y: a.y };

  // --- küsler
  sc.relationships.set(a, d, -20);
  a.relationships[d.id].feud = [st.totalMinutes - 5];
  d.relationships[a.id].feud = [st.totalMinutes - 5];
  c('öfkeli olduğu kişinin buluşmasına ve masasına gitmez', M.angryAt(st, d, [a]) && M.joinMeetupPlan(world, d) === null && M.venueRank(st, d, 'inn', [a]) === 0);
  delete a.relationships[d.id].feud;
  delete d.relationships[a.id].feud;
  return out;
});
results.push(...out);
if (options.shot) {
  await page.evaluate(() => { game.scenes.current.camera.centerOn(window.__at.x, window.__at.y, innerWidth, innerHeight); game.render(0); });
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${options.shot}/meetup.png` });
}
const fest = await page.evaluate(async () => {
  const { sim, game } = window;
  const out = [];
  const c = (name, ok, detail = '') => out.push({ name, ok: Boolean(ok), detail });
  const F = await import('/src/systems/FestivalCorners.js');
  const st = game.state;
  const sc = game.scenes.current;
  const world = sc.world;
  const venue = world.getCompleted('fountain')[0];
  c('tören halkası nüfusla genişler, Müzik Köşkü sabit kalır', F.gatherRing('fountain', 8) === 2 && F.gatherRing('fountain', 40) === 4 && F.gatherRing('bandstand', 40) === 2);
  // 24 kişilik şenlik: gerçek yer seçiciyle sırayla yerleşir
  const real = world.characters.filter((x) => !x.role);
  const traits = [['introvert'], ['cheerful'], ['socialButterfly'], ['glutton'], ['grumpy'], ['hardworking']];
  const guests = Array.from({ length: 24 }, (_, i) => {
    const base = real[i % real.length];
    return { id: 5000 + i, traits: traits[i % 6], isChild: i % 8 === 7, relationships: {}, task: null, parentIds: [], homeId: null, tileX: base.tileX, tileY: base.tileY, profile: {}, drive: { seekIds: [] } };
  });
  const held = [];
  const stage = Object.create(world, { characters: { value: guests } }); // yalnızca davetlilerin göründüğü dünya
  const corners = {};
  for (const g of guests) {
    const p = F.festivalPlace(stage, g, venue);
    if (!p) continue;
    g.task = { activity: 'festival', spot: p.spot };
    world.reserve(p.spot.x, p.spot.y, g.id);
    held.push(p.spot);
    corners[p.corner] = (corners[p.corner] ?? 0) + 1;
  }
  for (const g of guests) world.releaseAll(g.id);
  const near = held.map((s) => Math.min(...held.filter((o) => o !== s).map((o) => Math.hypot(o.x - s.x, o.y - s.y))));
  const avg = near.reduce((x, y) => x + y, 0) / near.length;
  const crowd = Math.max(...held.map((s) => held.filter((o) => Math.abs(o.x - s.x) <= 1 && Math.abs(o.y - s.y) <= 1).length));
  c('24 kişilik şenlikte herkes yer bulur ve kimse sıkışmaz', held.length === 24 && avg >= 1.6 && crowd <= 4, `ort. en yakın komşu ${avg.toFixed(2)} karo, en dolu 3×3: ${crowd}`);
  c('köşeler: dans edenler, kenardan seyredenler, çocuklar', corners.dance > 0 && corners.edge > 0 && corners.kids > 0, JSON.stringify(corners));
  return out;
});
results.push(...fest);
const ok = report(errors);
await browser.close();
process.exit(ok ? 0 : 1);
