// Aşama 45.2 (Bölüm 2) testi: "Kuşaklar" hikâye zinciri ve 56 gün sonra kişiselleşmiş varyantlarla tekrar.
// Kullanım: node tools/sim/tests/45.2-arcs.mjs [--verbose]   ya da   node tools/sim/gate.mjs --quick --only 45.2-arcs
import { openGame, createChecks } from '../lib.mjs';

const { browser, page, errors } = await openGame({ seed: 5 });
const { results, report } = createChecks();

const out = await page.evaluate(async () => {
  const { game, sim } = window;
  const { CONFIG } = await import('/src/config.js');
  const { STORY_ARCS, STORY_ARC_ORDER, STORY_ARC_SCHEDULE, WORLD_TRACES } = await import('/src/data/storyArcs.js');
  const { Building } = await import('/src/entities/Building.js');
  const { nextArc, arcEligible, arcChapterDef } = await import('/src/systems/StoryArcs.js');

  const out = [];
  const check = (name, ok, detail = '') => out.push({ name, ok: Boolean(ok), detail });
  const sc = () => game.scenes.current;
  const dayOfYear = (y) => (y - 1) * CONFIG.DAYS_PER_SEASON * 4 + 1;

  sim.give({ wood: 500, stone: 500, food: 500, bread: 200, gold: 500 });
  game.state.buildings.push(new Building({ id: 9992, type: 'tradingPost', tileX: 2, tileY: 2, underConstruction: false }));

  // 1) Veri: Kuşaklar zinciri ve tüm 4 zincirde en az 2 varyant, repeatAfterDays >= 56
  const variantsOk = STORY_ARC_ORDER.every((id) => Array.isArray(STORY_ARCS[id].variants) && STORY_ARCS[id].variants.length >= 2);
  const tracesOk = ['hearthChronicle', 'craftHeritage', 'openRoots'].every((k) => WORLD_TRACES[k]?.arcId === 'generations');
  check(
    '1) STORY_ARC_ORDER generations içerir, repeatAfterDays >= 56, tüm zincirlerde en az 2 varyant var',
    STORY_ARC_ORDER.includes('generations') && STORY_ARC_SCHEDULE.repeatAfterDays >= 56 && variantsOk && tracesOk,
    `order=${STORY_ARC_ORDER.join(',')}, repeat=${STORY_ARC_SCHEDULE.repeatAfterDays}`
  );

  // 2) Kuşaklar zinciri kuşak olayı olmadan açılmaz; 2. kuşak yetişkin eklenince açılır, kişiselleşir ve tamamlanır
  game.state.town.tier = 3;
  game.state.time.day = dayOfYear(2) + 45;
  game.state.lineage.handovers = 0;
  game.state.lineage.ancestors = undefined;
  for (const ch of game.state.characters) ch.generation = 1;
  game.state.storyArcs = {
    current: null,
    done: {
      famine: { choices: ['share', 'shelter'], trace: 'refugeeHaven', day: dayOfYear(2) + 40 },
      guild: { choices: ['independent', 'fleet'], trace: 'independentPort', day: dayOfYear(2) + 42 },
      decree: { choices: ['tribute', 'royalCellar'], trace: 'royalPurveyor', day: dayOfYear(2) + 44 },
    },
    nextAllowedDay: 0,
  };
  const blockedWithoutGen = !arcEligible(game.state, 'generations') && nextArc(game.state) === null;

  const youngGen2 = game.state.characters.find((c) => !c.role && !c.isChild);
  youngGen2.generation = 2;
  game.state.lineage.ancestors = { 99001: { id: 99001, name: 'Kurucu Ahmet', generation: 1, parents: [], familyId: youngGen2.familyId, day: 20, neden: 'vefat' } };
  const openWithGen = arcEligible(game.state, 'generations') && nextArc(game.state) === 'generations';

  sc().storyArcs.maybeOpen();
  const ch0 = game.state.dilemma.active;
  const ch0VarsOk = Boolean(ch0 && ch0.arcId === 'generations' && ch0.text.includes(youngGen2.name) && !ch0.text.includes('{'));
  sc().dilemmas.choose('apprentice', false);
  game.state.time.day = game.state.storyArcs.current.dueDay;
  sc().storyArcs.maybeOpen();
  const ch1 = game.state.dilemma.active;
  const ch1AncOk = Boolean(ch1 && ch1.text.includes('Kurucu Ahmet') && !ch1.text.includes('{'));
  sc().dilemmas.choose('craft', false);
  game.state.time.day = game.state.storyArcs.current.dueDay;
  sc().storyArcs.maybeOpen();
  const ch2 = game.state.dilemma.active;
  sc().dilemmas.choose('seal', false);
  const genDoneOk = game.state.storyArcs.current === null && game.state.storyArcs.done.generations?.trace === 'craftHeritage';

  check(
    '2) Kuşaklar kuşak olayı olmadan açılmaz, gerçek isimlerle oynanıp tamamlanır',
    blockedWithoutGen && openWithGen && ch0VarsOk && ch1AncOk && Boolean(ch2) && genDoneOk,
    `engelli=${blockedWithoutGen}, acik=${openWithGen}, vars=${ch0VarsOk}/${ch1AncOk}, bitti=${genDoneOk}`
  );

  // 3) Bitmiş zincir 55 gün sonra açılmaz, 56+ gün sonra farklı varyantla açılır ve orijinal Dünya İzi korunur
  const fDay = game.state.storyArcs.done.famine.day;
  game.state.storyArcs.done.guild.day = 999;
  game.state.storyArcs.done.decree.day = 999;
  game.state.storyArcs.done.generations.day = 999;
  game.state.storyArcs.nextAllowedDay = 0;

  game.state.time.day = fDay + 55;
  const notBefore56 = nextArc(game.state) === null;

  game.state.time.day = fDay + 56;
  const at56 = nextArc(game.state) === 'famine';
  const baseDef0 = arcChapterDef('famine', 0, null, 0, null);
  sc().storyArcs.maybeOpen();
  const cur = game.state.storyArcs.current;
  const modal = game.state.dilemma.active;
  const famName = game.state.lineage.families[youngGen2.familyId]?.name ?? 'Ocağı';
  const variantDiffers = cur?.variant === 1 && modal?.text !== baseDef0.text && (modal?.text?.includes(famName) || modal?.title?.includes(famName));

  // Kaydet -> yükle: tekrar varyantı ve açık pencere bozulmaz, gelecekteki bitiş runs: 2 yazar, trace korunur
  const snap = { ...sc().saves.snapshot(), version: CONFIG.SAVE_VERSION };
  const rt = new game.state.constructor();
  rt.restore(JSON.parse(JSON.stringify(snap)));
  const saveOk = rt.storyArcs?.current?.id === 'famine' && rt.storyArcs?.current?.variant === 1 && rt.dilemma?.active?.kind === 'arc' && rt.dilemma?.active?.variant === 1;

  sc().dilemmas.choose('guard', false);
  game.state.time.day = game.state.storyArcs.current.dueDay;
  sc().storyArcs.maybeOpen();
  sc().dilemmas.choose('sendOn', false);
  game.state.time.day = game.state.storyArcs.current.dueDay;
  sc().storyArcs.maybeOpen();
  sc().dilemmas.choose('seal', false);
  const repeatDoneOk =
    game.state.storyArcs.current === null &&
    game.state.storyArcs.done.famine?.runs === 2 &&
    game.state.storyArcs.done.famine?.trace === 'refugeeHaven';

  check(
    '3) Bitmiş zincir 55 günde kapalı, 56+ günde kişiselleşmiş farklı varyantla açılır, kayıt/trace korunur',
    notBefore56 && at56 && variantDiffers && saveOk && repeatDoneOk,
    `55=${notBefore56}, 56=${at56}, var=${cur?.variant}, fark=${variantDiffers}, kayit=${saveOk}, son=${repeatDoneOk}`
  );

  return out;
});

results.push(...out);
const ok = report(errors);
await browser.close();
process.exit(ok ? 0 : 1);
