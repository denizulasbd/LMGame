// (57.1 düzeltme) Sır ve doğruluk: özel derdi kim bilir, iki günlük yorgunluk, aşkın kuralı, doğru yaş, dinleyen genç mi, aynı kişi.
import { createChecks } from '../lib.mjs';
import { readSave } from '../scene57.mjs';
import { openTown } from '../trouble-log.mjs';

const { browser, page, errors } = await openTown();
const { results, report } = createChecks();

for (const name of ['save-v42', 'save-v42-takvim']) {
  const r = await page.evaluate(async (raw) => {
    const H = echo57;
    H.load(raw);
    const E = await import('/src/systems/Echoes.js');
    const T = await import('/src/systems/Troubles.js');
    const F = await import('/src/systems/Friendship.js');
    const { TROUBLES, TROUBLE } = await import('/src/data/troubles.js');
    const { TROUBLE_SCENES } = await import('/src/data/troubleStory.js');
    const st = game.state;
    const out = [];
    const check = (n, ok, detail = '') => out.push({ name: n, ok: Boolean(ok), detail });
    const grown = st.characters.filter((c) => !c.role && !c.isChild && !c.away);
    // herkes herkesle dost olsa bile özel derdi bilen en çok 6 kişi; borcu (sır kalan) hiç kimse
    const saved = grown.map((a) => [a, structuredClone(a.relationships ?? {})]);
    for (const a of grown) for (const b of grown) if (a !== b) ((a.relationships ??= {})[b.id] ??= { score: 0, tags: [], until: {} }).score = 90;
    const counts = [];
    let loan = 0;
    let strangers = 0;
    for (let i = 0; i + 1 < grown.length; i += 2) {
      const echo = (k, o) => ({ k, o, d: st.time.day - 1, u: st.time.day + 5, w: grown[i].id, w2: grown[i + 1].id, n: ['a', 'b', null], s: grown.map((c) => c.id).slice(0, 6) });
      for (const [k, o] of [['shy', 'table'], ['purse', 'tell'], ['purse', 'job']]) {
        const knowers = st.characters.filter((c) => E.hears(st, c, echo(k, o), TROUBLES[k].private));
        counts.push(knowers.length);
        const set = E.confidants?.(st, echo(k, o)) ?? new Set();
        strangers += knowers.filter((c) => !set.has(c.id)).length;
      }
      loan += st.characters.filter((c) => E.hears(st, c, echo('purse', 'loan'), true)).length;
    }
    for (const [a, rel] of saved) a.relationships = rel;
    check('özel derdi en çok 6 kişi bilir (anı gören yabancı sayılmaz)', Math.max(...counts) <= (TROUBLE.secretMax ?? 6) && (TROUBLE.secretMax ?? 6) <= 6 && !strangers, `en çok ${Math.max(...counts)}`);
    check('borcu (sır kalır) kimse konuşmaz, dostu da bilmez', loan === 0, String(loan));
    st.echoes = { q: [{ k: 'purse', o: 'loan', d: st.time.day - 1, u: st.time.day + 5, w: grown[0].id, w2: grown[1].id, n: ['a', 'b', null] }] };
    let said = 0;
    for (const a of grown) for (const b of grown) if (a !== b && E.talkEcho(st, a, b)) said++;
    check('borç hiçbir sohbette açılmaz', said === 0, String(said));

    // iki günlük yorgunluk
    const worker = grown.find((c) => c.workplaceId !== null && !c.retired) ?? grown[0];
    worker.traits = ['hardworking'];
    worker.workplaceId ??= st.buildings.find((b) => b.workerSlots > 0).id;
    worker.illness = null;
    const found = () => T.FINDERS.tired(st).some((x) => x.w === worker.id);
    st.echoes = { q: [], t: { n: 1, h: [] } };
    worker.needs.energy = 20;
    const now = found();
    const day = st.time.day;
    const t = st.echoes.t;
    t.y = T.tiredSample?.(st, null);
    const one = found();
    st.time.day = day + 1;
    t.y = T.tiredSample?.(st, t.y);
    const two = found();
    worker.needs.energy = 90;
    st.time.day = day + 2;
    t.y = T.tiredSample?.(st, t.y);
    const rested = found();
    st.time.day = day;
    check('"günlerdir yorgun": tek akşam ya da tek gün yetmez, iki gün üst üste gerekir, dinlenince biter', !now && !one && two && !rested, `${now} ${one} ${two} ${rested}`);

    // aşk derdi: bir süredir dost olmayan açılmaz; söz iletilirse "biraz daha tanışalım"
    for (const c of grown) c.partnerId = null; // deneme: herkes bekâr
    const singles = grown.filter((c) => c.traits.length && !c.traits.includes('socialButterfly'));
    let pairs = null;
    for (const a of singles) for (const b of singles) if (a !== b && !pairs) {
      for (const [x, y] of [[a, b], [b, a]]) { ((x.relationships ??= {})[y.id] ??= { score: 0, tags: [], until: {} }).score = 60; x.relationships[y.id].since = { friend: st.totalMinutes }; }
      if (!T.readyForLove?.(st, a, b)) pairs = [a, b];
    }
    if (pairs) {
      const [a, b] = pairs;
      b.traits = ['cheerful'];
      const def = T.windowDef(st, { k: 'shy', w: a.id, w2: b.id });
      const tell = def.options.find((o) => o.id === 'tell');
      const fresh = !T.FINDERS.shy(st).some((x) => x.w === a.id && x.w2 === b.id);
      for (const [x, y] of [[a, b], [b, a]]) x.relationships[y.id].since = { friend: st.totalMinutes - 6 * 1440 };
      const old = Boolean(T.readyForLove?.(st, a, b));
      check('yeni dost olanda aşk derdi açılmaz; söz iletilirse "biraz daha tanışalım"', fresh && old && tell.bad && /tanışalım/.test(tell.result), tell.result);
      const early = st.time.day;
      st.time.day = 3;
      check('yeni kasabanın ilk günlerinde aşk derdi yok', T.FINDERS.shy(st).length === 0, String(T.FINDERS.shy(st).length));
      st.time.day = early;
    } else check('aşk derdi için bekâr ikili', false, 'yok');

    // yavru: konuşup ormana gidecek yaşta
    const kid = st.characters.find((c) => c.isChild) ?? null;
    if (kid) {
      const age = kid.age;
      st.animals = [];
      kid.parentIds = kid.parentIds?.length ? kid.parentIds : [grown[0].id];
      kid.age = 5;
      const baby = T.FINDERS.pup(st).some((x) => x.w === kid.id);
      kid.age = TROUBLE.pupAge ?? 8;
      const big = T.FINDERS.pup(st).some((x) => x.w === kid.id);
      kid.age = age;
      check('yavruyu yeni doğan değil, konuşup gezecek yaşta çocuk bulur', !baby && big && (TROUBLE.pupAge ?? 0) >= 8, `${baby} ${big}`);
    }

    // emekli: dinleyen gerçekten genç ya da çocuk; yoksa kart ve söz komşulara döner
    const elder = grown.find((c) => c.retired) ?? grown.find((c) => c !== worker);
    const young = st.characters.filter((c) => !c.role && c !== elder && (c.isChild || E.isYoung(c)));
    const label = () => T.windowDef(st, { k: 'retired', w: elder.id, w2: null }).options.find((o) => o.id === 'teach').label;
    const withYoung = young.length ? label() : 'Gençlere';
    const back = young.map((c) => [c, c.away]);
    for (const c of young) c.away = { until: 1e9 };
    const without = label();
    const ret = E.returnFor(st, { k: 'retired', o: 'teach', w: elder.id, n: [elder.name, null, null] });
    for (const [c, away] of back) c.away = away;
    check('genç de çocuk da yokken ders "komşulara" olur (seçenek ve dönüş sözü)', /Genç/.test(withYoung) && /Komşu/.test(without) && /Komşu/.test(ret.now), `${withYoung} / ${without}`);
    const S = TROUBLE_SCENES;
    const deaf = ['retired.tales', 'retired.tales~', 'retired.teach'].filter((k) => !S[k] || !S[k].folk.some((f) => f.f === 'young') || S[k].folk.filter((f) => !f.r).some((f) => f.f !== 'young') || (/\{Kids\}|Genç/.test(S[k].card ?? '') && !S[k].alone?.card));
    check('masal ve ders dinleyeni genç ya da çocuk seçilir', !deaf.length, deaf.join(','));
    check('sofrada yer açan, kartta ve haritada aynı kişi', S['lonely.bench'].folk.some((f) => f.r === 'who2') && (S['lonely.bench'].card ?? '').includes('{who2}'), '');
    const path = TROUBLES.path.say;
    check('çocuk anne babasına adıyla seslenmez', Object.values(path).every((t) => !t.includes('{who2')), '');
    check('yemekle ilgisi olmayana "aşçı" denmez', !JSON.stringify(TROUBLES.soup).includes('aşçı'), '');
    // sevgi derdi: ikili dönüşten önce sevgili olduysa dönüş eski sözü söylemez
    {
      const [a, b] = st.characters.filter((c) => !c.role && !c.isChild);
      const keep = [a.partnerId, b.partnerId];
      const echo = { k: 'shy', o: 'time', d: st.time.day - 7, r: st.time.day, w: a.id, w2: b.id, n: [a.name, b.name, null] };
      [a.partnerId, b.partnerId] = [null, null];
      const single = E.returnText(st, echo);
      [a.partnerId, b.partnerId] = [b.id, a.id];
      const paired = E.returnText(st, echo);
      [a.partnerId, b.partnerId] = keep;
      check('ikili sevgili olduysa dönüş bunu söyler', /sevgili/.test(paired) && !/sevgili/.test(single), `${single} | ${paired}`);
    }
    // en kalabalık hâlinde bile kayıttaki alan küçük kalır
    const { pruneEchoesForSave } = E;
    const many = st.characters.slice(0, 20).map((c) => c.id);
    const full = {
      q: Array.from({ length: 7 }, (_x, i) => ({ k: 'purse', o: 'job', d: 100 + i, u: 110 + i, w: many[i], w2: many[i + 7], n: ['Uzunca Bir Ad', 'Bir Başka Uzun Ad', 'Karabaş'], p: [40, 41], s: many.slice(0, 6) })),
      t: {
        n: 130, h: many.slice(0, 5).map((id) => ['retired', id, 120, id + 1]), c: { k: 'crowded', w: many[5], w2: many[6], d: 120, v: 1, l: 120 },
        f: many.slice(0, 6).map((id) => ({ e: 'season', w: id, a: 1200, b: 1260, x: 1, y: 123, f: 456, l: 1201, n: 2 })), y: { d: 120, m: many.map((id) => [id, 2]) },
      },
    };
    const bytes = new TextEncoder().encode(JSON.stringify(pruneEchoesForSave(full))).length;
    check('en kalabalık hâlde bile karar alanı 1,5 KB altında', bytes <= 1536, `${bytes} bayt`);
    return out;
  }, readSave(name));
  results.push(...r.map((x) => ({ ...x, name: `${name}: ${x.name}` })));
}

const ok = report(errors);
await browser.close();
process.exit(ok ? 0 : 1);
