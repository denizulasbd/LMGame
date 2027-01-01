// Aşama 55.1 — Konu kataloğu ve kurallar: ≥45 konu, ≥450 benzersiz söz; her konu uygun durumda seçilir
// ve kişiliğe göre karşılık bulur; koşulu olmayan konu çıkmaz; ad ekleri turkish.js ile doğrudur;
// yaslı/hasta kişiye uygunsuz söz gelmez; hiçbir söz 45 harfi aşmaz.
// Kullanım: node tools/sim/tests/55.1-topics.mjs [--verbose]
import { openGame, createChecks } from '../lib.mjs';

const { check, report } = createChecks();
const { browser, page, errors } = await openGame({ seed: 42 });

const res = await page.evaluate(async () => {
  const { TALK_TOPIC_LIST, talkCatalogStats, topicLinesOf } = await import('/src/data/talkTopics/index.js');
  const Talk = await import('/src/systems/Talk.js');
  const SpeechFilter = await import('/src/systems/SpeechFilter.js');
  const tr = await import('/src/utils/turkish.js');

  const stats = talkCatalogStats();

  // Temiz bir yapay oyun durumu + yardımcı karakter kurucu
  const makeChar = (id, name, extra = {}) => ({
    id,
    name,
    age: 30,
    ageInDays: 150,
    lifeStage: 'adult',
    isChild: false,
    retired: false,
    visible: true,
    away: false,
    isSleeping: false,
    role: null,
    illness: null,
    traits: ['cheerful'],
    quirk: null,
    homeId: null,
    workplaceId: null,
    married: false,
    partnerId: null,
    parentIds: [],
    apprenticeship: null,
    club: null,
    university: false,
    skills: {},
    buffs: {},
    memories: [],
    moodlets: [],
    wants: [],
    wantLog: [],
    relationships: {},
    needs: { hunger: 80, energy: 80, fun: 70, social: 70 },
    mood: { feel: 'Dengeli', tone: 'neutral', net: 0, grief: false },
    task: { activity: 'fountain', phase: 'perform', elapsed: 5, duration: 60 },
    ...extra,
  });

  const makeBaseState = () => ({
    time: { day: 20, hour: 13, minute: 0, speed: 1 },
    totalMinutes: 20 * 1440 + 13 * 60,
    weather: { type: 'sunny' },
    heating: { cold: false },
    resources: { food: 6, bread: 0, sherbet: 0 },
    characters: [],
    buildings: [],
    animals: [],
    relationships: {},
    chemistry: {},
    events: { festival: { active: false }, merchant: { present: false } },
    festivalScene: { run: null, past: [] },
    seasonFestival: { held: {} },
    crisis: { fires: [], lastFireDay: null, raid: null, log: [] },
    justice: { cases: [], log: [] },
    masterworks: { items: [] },
    stall: { gifts: [] },
    yearbook: { wish: null },
    tax: { rate: 'standard', collections: 0, last: null },
    petitions: { list: [], log: [] },
    tradePost: { ship: null },
    trade: { boat: null },
    town: { tier: 1 },
    stats: { buildingsCompleted: 0 },
    landscape: { score: 0 },
    talk: { nid: 1, news: [], hist: [], mem: [] },
  });

  // 1) Koşulu olmayan konu ÇIKMAZ: bomboş durumda koşullu konuların hiçbiri seçilmemeli
  const bare = makeBaseState();
  const bareA = makeChar(1, 'Elif', { traits: ['hardworking'] });
  const bareB = makeChar(2, 'Ali', { traits: ['cheerful'] });
  bare.characters = [bareA, bareB];
  const worldStub = { characters: bare.characters, getCharacter: (id) => bare.characters.find((c) => c.id === id) };
  const bareTopics = new Set(Talk.eligibleTopicsFor(bare, worldStub, bareA, bareB, { ignoreHistory: true }).map((x) => x.topic.id));

  const mustNotFireWhenBare = [
    'self_work', 'self_apprentice', 'self_masterwork', 'self_new_home', 'self_birth', 'self_child',
    'self_marriage', 'self_recovery', 'self_want_done', 'self_want_open', 'self_mood_good', 'self_mood_hard', 'self_hobby',
    'bond_meetup', 'bond_gift', 'bond_old_quarrel', 'bond_grateful', 'bond_admire', 'bond_jealous', 'bond_love',
    'bond_coworker', 'bond_kindred', 'bond_family',
    'town_newcomer', 'town_fire', 'town_raid', 'town_court', 'town_building', 'town_festival',
    'town_year_wish', 'town_tax', 'town_petition', 'town_caravan', 'town_abundance', 'town_scarcity', 'town_tier', 'town_mahalle', 'town_decision',
    'third_baker_cook', 'third_masterwork', 'third_newlyweds', 'third_healer', 'third_elder', 'third_new_child', 'third_pet_friend',
    'daily_animals', 'daily_tired', 'daily_elder_memory', 'daily_child_question', 'daily_craft_nature', 'daily_evening',
  ];
  const falsePositives = mustNotFireWhenBare.filter((id) => bareTopics.has(id));

  // 2) Her bir 54 konu uygun durumda seçilir, karşılık bulur ve bütün sözleri ≤ 45 harftir
  const voices = ['grumpy', 'introvert', 'cheerful', 'glutton', 'ambitious', 'natureLover', 'elder', 'child'];
  const missingTopics = [];
  const over45Lines = [];
  let checkedTurns = 0;

  for (const topic of TALK_TOPIC_LIST) {
    const st = makeBaseState();
    const a = makeChar(1, 'Elif', { traits: ['hardworking'] });
    const b = makeChar(2, 'Mehmet', { traits: ['grumpy'] });
    const c3 = makeChar(3, 'Zeynep', { traits: ['cheerful'] });
    const c4 = makeChar(4, 'Osman', { traits: ['ambitious'] });
    const c5 = makeChar(5, 'Kerem', { age: 8, ageInDays: 3, isChild: true, lifeStage: 'child', parentIds: [1] });
    st.characters = [a, b, c3, c4, c5];

    // Her konu için gerçekçi önkoşul kur
    switch (topic.id) {
      case 'self_work': a.skills = { crafting: 600 }; break;
      case 'self_apprentice': a.apprenticeship = { masterId: 3, profession: 'crafting' }; break;
      case 'self_masterwork': st.masterworks.items = [{ makerId: 1, type: 'goldGoblet', name: 'Altın Kadeh' }]; break;
      case 'self_new_home': a.homeId = 10; st.buildings = [{ id: 10, type: 'house', functional: true, upgraded: true }]; break;
      case 'self_birth': /* c5 ageInDays=3, parentIds=[1] */ break;
      case 'self_child': c5.ageInDays = 25; break;
      case 'self_marriage': a.married = true; a.partnerId = 3; c3.married = true; c3.partnerId = 1; break;
      case 'self_recovery': a.buffs.vigor = st.totalMinutes + 600; break;
      case 'self_want_done': a.wantLog = [{ outcome: 'fulfilled', day: 20 }]; break;
      case 'self_want_open': a.wants = [{ key: 'make_friend', whoName: 'Ali' }]; break;
      case 'self_mood_good': a.mood = { feel: 'Neşeli', tone: 'positive', net: 8, grief: false }; break;
      case 'self_mood_hard': a.mood = { feel: 'Bıkkın', tone: 'negative', net: -6, grief: false }; break;
      case 'self_hobby': a.quirk = 'bookworm'; break;
      case 'bond_meetup': st.relationships['1-2'] = 45; break;
      case 'bond_gift': st.stall.gifts = [[1, 2]]; break;
      case 'bond_old_quarrel': a.memories = [{ kind: 'reconcile', text: 'Mehmet ile barıştı', day: 19 }]; break;
      case 'bond_grateful': a.relationships[2] = { tags: ['grateful'] }; break;
      case 'bond_admire': a.relationships[2] = { tags: ['admiration'] }; break;
      case 'bond_jealous': a.relationships[2] = { tags: ['jealous'] }; break;
      case 'bond_love': a.married = true; a.partnerId = 2; b.married = true; b.partnerId = 1; break;
      case 'bond_coworker': a.workplaceId = 11; b.workplaceId = 11; break;
      case 'bond_kindred': st.relationships['1-2'] = 88; break;
      case 'bond_family': a.homeId = 12; b.homeId = 12; break;
      case 'town_newcomer': st.talk.news = [{ id: 1, k: 'arrived', d: 20, h: 9, a: 'Derya', seen: [1] }]; break;
      case 'town_fire': st.talk.news = [{ id: 1, k: 'fire', d: 20, h: 9, a: 'Fırın', seen: [1] }]; break;
      case 'town_raid': st.talk.news = [{ id: 1, k: 'raid', d: 20, h: 9, a: 'repelled', seen: [1] }]; break;
      case 'town_court': st.talk.news = [{ id: 1, k: 'verdict', d: 20, h: 9, a: 'Dava', p: 'fair', seen: [1] }]; break;
      case 'town_building': st.talk.news = [{ id: 1, k: 'built', d: 20, h: 9, a: 'Kütüphane', seen: [1] }]; break;
      case 'town_festival': st.talk.news = [{ id: 1, k: 'festivalStar', d: 20, h: 9, a: 'Zeynep', seen: [1] }]; break;
      case 'town_year_wish': st.talk.news = [{ id: 1, k: 'yearWish', d: 20, h: 9, a: 'bolluk', seen: [1] }]; break;
      case 'town_tax': st.tax = { rate: 'heavy', collections: 1, last: { day: 20 } }; break;
      case 'town_petition': st.petitions.list = [{ name: 'Zeynep' }]; break;
      case 'town_caravan': st.events.merchant.present = true; break;
      case 'town_abundance': st.resources.food = 80; break;
      case 'town_scarcity': st.resources.food = 4; break;
      case 'town_tier': st.town.tier = 2; break;
      case 'town_decision': st.echoes = { q: [{ k: 'refugees', o: 'feed', d: 19, u: 25 }] }; break; // (57)
      case 'town_mahalle': st.mahalle = { last: { neigh_musician: 20 }, recent: [{ k: 'neigh_musician', d: 20, h: 11, who: [3, 4], seen: [1, 3, 4], names: ['Zeynep', 'Osman'] }] }; break;
      case 'third_baker_cook': c3.workplaceId = 15; st.buildings = [{ id: 15, type: 'bakery', functional: true }]; break;
      case 'third_masterwork': st.masterworks.items = [{ makerId: 3, type: 'goldGoblet', name: 'Altın Kadeh' }]; break;
      case 'third_newlyweds': c3.married = true; c3.partnerId = 4; c4.married = true; c4.partnerId = 3; break;
      case 'third_healer': c3.skills = { herbalism: 600 }; break;
      case 'third_elder': c3.lifeStage = 'elder'; c3.age = 70; break;
      case 'third_new_child': /* c5 zaten çocuk */ break;
      case 'third_pet_friend': st.animals = [{ name: 'Pamuk' }]; c3.quirk = 'animalLover'; break;
      case 'daily_weather': break;
      case 'daily_season': break;
      case 'daily_food': st.resources.bread = 5; break;
      case 'daily_animals': st.animals = [{ name: 'Pamuk' }]; break;
      case 'daily_tired': a.needs.energy = 35; break;
      case 'daily_plan': break;
      case 'daily_elder_memory': a.lifeStage = 'elder'; a.age = 70; break;
      case 'daily_child_question': a.isChild = true; a.lifeStage = 'child'; a.age = 8; break;
      case 'daily_craft_nature': st.landscape.score = 15; break;
      case 'daily_evening': st.time.hour = 19; break;
    }

    SpeechFilter.resetSpeechFilter(st);
    const w = { characters: st.characters, getCharacter: (id) => st.characters.find((c) => c.id === id) };
    const plan = Talk.buildConversation(st, w, a, b, { kind: 'social', speed: 1, onlyTopicId: topic.id, ignoreHistory: true });
    if (!plan || plan.turns.length < 2) {
      missingTopics.push(topic.id);
    } else {
      for (const t of plan.turns) {
        checkedTurns++;
        if (t.text.length > 45) over45Lines.push({ id: topic.id, len: t.text.length, text: t.text });
      }
    }
  }

  // 3) Kişiliğe göre ayrılan karşılıklar + düşük ruh hâlinin kişiliğin önüne geçmesi
  const stV = makeBaseState();
  stV.relationships['1-2'] = 55;
  const speaker = makeChar(1, 'Elif', { traits: ['hardworking'] });
  const repliesByVoice = {};
  for (const v of voices) {
    const listener = makeChar(2, 'Mehmet', {
      traits: v === 'elder' || v === 'child' ? ['hardworking'] : [v],
      lifeStage: v === 'elder' ? 'elder' : v === 'child' ? 'child' : 'adult',
      isChild: v === 'child',
      relationships: { 1: { score: 50 } },
    });
    stV.characters = [speaker, listener];
    SpeechFilter.resetSpeechFilter(stV);
    const p = Talk.buildConversation(stV, { characters: stV.characters }, speaker, listener, { kind: 'social', speed: 1, onlyTopicId: 'daily_weather', ignoreHistory: true });
    repliesByVoice[v] = p?.turns?.[1]?.text ?? null;
  }
  // Üzgün neşeli sakin susar, dostu onu fark eder
  const sadCheerful = makeChar(2, 'Mehmet', {
    traits: ['cheerful'],
    mood: { feel: 'Kederli', tone: 'negative', net: -8, grief: false },
    relationships: { 1: { score: 55 } },
  });
  stV.characters = [speaker, sadCheerful];
  SpeechFilter.resetSpeechFilter(stV);
  const lowMoodPlan = Talk.buildConversation(stV, { characters: stV.characters }, speaker, sadCheerful, { kind: 'social', speed: 1, onlyTopicId: 'daily_weather', ignoreHistory: true });

  // 4) Yaslı ve hasta kişiye sohbet açılmaz
  const grieving = makeChar(6, 'Ayşe', { mood: { feel: 'Yaslı', tone: 'trauma', net: -15, grief: true } });
  const ill = makeChar(7, 'Kemal', { illness: { kind: 'flu' } });
  const griefBlocked = Talk.isCharacterSilenced(stV, grieving);
  const illBlocked = Talk.isCharacterSilenced(stV, ill);

  // 5) Ad ekleri (turkish.js)
  const suffixChecks = {
    genElif: tr.genitive('Elif') === "Elif'in",
    genAli: tr.genitive('Ali') === "Ali'nin",
    datMehmet: tr.dative('Mehmet') === "Mehmet'e",
    ablZeynep: tr.ablative('Zeynep') === "Zeynep'ten",
    accDeniz: tr.accusative('Deniz') === "Deniz'i",
  };

  // 6) Katalogdaki bütün şablonlar (en uzun Türkçe adla bile) ≤ 45 harf
  let catalogOver45 = 0;
  for (const t of TALK_TOPIC_LIST) {
    for (const raw of topicLinesOf(t)) {
      const filled = Talk.fillTemplate(raw, {
        name: 'Zeynep', who: 'Mehmet', gen: "Mehmet'in", dat: "Mehmet'e", acc: "Mehmet'i", abl: "Mehmet'ten",
        other: 'Hatice', place: 'Şifacı Evi', job: 'demircilik', item: 'Gümüş Lamba',
        want: 'yeni dost', weather: 'yağmur', season: 'sonbahar', pet: 'Pamuk',
      });
      if (filled.length > 45) catalogOver45++;
    }
  }

  return {
    stats,
    falsePositives,
    missingTopics,
    over45Lines,
    checkedTurns,
    distinctVoiceReplies: new Set(Object.values(repliesByVoice).filter(Boolean)).size,
    lowMoodTone: lowMoodPlan?.tone ?? null,
    lowMoodLen: lowMoodPlan?.turns?.length ?? 0,
    griefBlocked,
    illBlocked,
    suffixChecks,
    catalogOver45,
  };
});

check(
  '55.1: en az 45 konu ve 450 benzersiz söz (5 ailede)',
  res.stats.totalTopics >= 45 && res.stats.totalLines >= 450 && Object.keys(res.stats.byFamily).length === 5,
  JSON.stringify(res.stats),
);
check(
  '55.1: koşulu olmayan konu çıkmaz (olmamış olay / olmayan eş konuşulmaz)',
  res.falsePositives.length === 0,
  res.falsePositives.join(', '),
);
check(
  '55.1: katalogdaki bütün 54 konu uygun durumda seçilir ve karşılık bulur',
  res.missingTopics.length === 0 && res.checkedTurns >= 106,
  `eksik=[${res.missingTopics.join(', ')}], denenenSöz=${res.checkedTurns}`,
);
check(
  '55.1: dinleyen kişiliğiyle ayrışan karşılık verir ve düşük ruh hâlinde dostu onu fark eder',
  res.distinctVoiceReplies >= 6 && res.lowMoodTone === 'confide' && res.lowMoodLen >= 3,
  `farklıSes=${res.distinctVoiceReplies}, düşükRuh=${res.lowMoodTone} (${res.lowMoodLen} söz)`,
);
check(
  '55.1: yaslı ve hasta kişiye uygunsuz sohbet açılmaz',
  res.griefBlocked && res.illBlocked,
  `yas=${res.griefBlocked}, hasta=${res.illBlocked}`,
);
check(
  '55.1: ad ekleri (turkish.js) doğru üretilir',
  Object.values(res.suffixChecks).every(Boolean),
  JSON.stringify(res.suffixChecks),
);
check(
  '55.1: hiçbir söz 45 harfi aşmaz',
  res.over45Lines.length === 0 && res.catalogOver45 === 0,
  `aşan=${res.over45Lines.length}/${res.catalogOver45}`,
);
check('55.1: sayfa hatası yok', errors.length === 0, errors.join(' | '));

await browser.close();
process.exit(report(errors) ? 0 : 1);
