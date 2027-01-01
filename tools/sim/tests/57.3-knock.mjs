// (57.1) Kapını çalan komşu: derdi olan sakin boş vaktinde meydana gelir, başında işaretle bekler; dokununca pencere açılır ve oyun durur.
// Gelinmezse akşam döner, ertesi gün bir kez daha gelir, yine dinlenmezse kendi çözer. Bekleme ve pencere kaydet-aç'tan sağ çıkar.
import { openGame, createChecks } from '../lib.mjs';
import { installEcho } from '../scene57.mjs';

const { browser, page, errors } = await openGame({ seed: 42 });
const { results, report } = createChecks();
await installEcho(page);

await page.evaluate(() => {
  const st = window.game.state;
  st.dilemma.nextDay = 1e6; // büyük kararlar bu testte araya girmesin
  window.k = {
    sys: () => game.scenes.current.troubles,
    /** Bir oyun saatini geçmeden, koşul sağlanana dek ilerler. */
    until(fn, steps = 40000) {
      // bu testte açlık ve uykusuzluk değil kapıyı çalma ölçülür: küçük deneme kasabasında sakinler tok ve dinç tutulur
      // sıradan şenlik de araya girmesin (şenlik sakini sonraya bırakır; o kural ayrıca ölçülür)
      const fed = () => { for (const c of window.game.state.characters) Object.assign(c.needs, { hunger: Math.max(c.needs.hunger, 70), energy: Math.max(c.needs.energy, 70) }); window.game.state.events.festival.lastDay = window.game.state.time.day; };
      for (let i = 0; i < steps; i++) { sim.step(1); fed(); if (fn()) return true; }
      return false;
    },
    waiting: () => Boolean(k.sys().holding && k.sys().m?.arrived),
  };
});

const first = await page.evaluate(async () => {
  const out = [];
  const check = (name, ok, detail = '') => out.push({ name, ok: Boolean(ok), detail });
  const st = game.state;
  const came = k.until(k.waiting, 120000);
  const sys = k.sys();
  const cur = sys.current;
  const c = sys.holding;
  check('derdi olan sakin birkaç gün içinde meydana gelir', came && c, `gün ${st.time.day}, ${cur?.k} ${c?.name}`);
  if (!c) return { out };
  const hour = st.time.hour;
  check('boş vaktinde gelir (gündüz, mesai dışında ya da işsiz)', hour >= 11 && hour < 20 && (hour >= 17 || hour < 8 || c.retired || c.isChild || !c.workplaceId), `saat ${hour}`);
  check('oyun kendiliğinden durmaz, pencere açılmaz', !st.dilemma.active && !st.time.paused);
  const dir = game.scenes.current.storyDirector;
  const card = dir.visible.find((x) => x.action?.type === 'trouble') ?? dir.queue.find((x) => x.action?.type === 'trouble');
  check('hikâye kartı "... seninle konuşmak istiyor" der ve Git / Dinle taşır', card && card.text.includes(c.name) && card.go && card.action.label === 'Dinle', card?.text);
  k.card = card?.text;
  return { out, id: c.id };
});
results.push(...first.out);

// Gerçek dokunma: işaretin 18 piksel yanı da sayılır (en az 44 piksellik hedef)
const pos = await page.evaluate(() => {
  const sc = game.scenes.current;
  const c = k.sys().holding;
  const { renderer } = game;
  sc.camera.zoom = 2;
  sc.camera.centerOn(c.x, c.y - 10, renderer.width, renderer.height);
  sc.setFollow?.(null);
  return { x: (c.x - sc.camera.x) * sc.camera.zoom, y: (c.y - c.spriteHeight / 2 - sc.camera.y) * sc.camera.zoom };
});
const tapped = await page.evaluate(({ x, y }) => {
  const sc = game.scenes.current;
  game.input.pendingClick = { x: x + 18, y: y + 10 };
  sc.handleSelectionInput(false);
  const a = game.state.dilemma.active;
  return { kind: a?.kind, paused: game.state.time.paused, options: a?.options?.length, views: a?.views?.length, title: a?.title, text: a?.text, who: a?.views?.[0]?.id, long: [a?.text, ...(a?.views ?? []).map((v) => v.t), ...(a?.options ?? []).flatMap((o) => [o.label, o.detail])].filter((t) => (t ?? '').length > 90) };
}, pos);
results.push(
  { name: 'dokununca pencere açılır, oyun ancak o zaman durur', ok: tapped.kind === 'trouble' && tapped.paused, detail: tapped.title ?? '' },
  { name: 'pencerede 3 seçenek ve derdi olanın kendi sözü var', ok: tapped.options === 3 && tapped.views >= 1 && tapped.who === first.id, detail: tapped.text },
  { name: 'pencere sözleri en çok 90 harf', ok: tapped.long?.length === 0, detail: JSON.stringify(tapped.long) },
);
await page.screenshot({ path: process.env.SHOT ?? '/dev/null', type: 'png' }).catch(() => {});

const rest = await page.evaluate(async () => {
  const out = [];
  const check = (name, ok, detail = '') => out.push({ name, ok: Boolean(ok), detail });
  const st = game.state;
  const reload = () => { echo57.saveLoad(); st.dilemma.nextDay = 1e6; };

  // Pencere açıkken kaydet-aç
  const cur = k.sys().current;
  const before = { k: cur.k, w: cur.w };
  reload();
  const a = st.dilemma.active;
  check('pencere açıkken kaydet-aç: pencere aynı dertle geri gelir', a?.kind === 'trouble' && a.id === before.k && a.who === before.w && a.options.length === 3, `${a?.kind} ${a?.id}`);
  const opt = a.options.find((o) => o.ok).id;
  game.events.emit('ui:chooseDilemma', { optionId: opt });
  check('seçince pencere kapanır, dert bir kez kapanır, oyun sürer', !st.dilemma.active && !k.sys().current && !st.time.paused && st.echoes.t.h.filter((x) => x[0] === before.k).length === 1);
  check('sıradaki dert en erken 5 gün sonra', st.echoes.t.n - st.time.day >= 5, `${st.time.day} -> ${st.echoes.t.n}`);

  // Beklerken kaydet-aç ve dinlenmeyen dert
  st.echoes.t.n = st.time.day + 1;
  const came = k.until(k.waiting, 120000);
  const c2 = k.sys().holding;
  check('ikinci dert başka kişiyle ve başka dertle gelir', came && k.sys().current.k !== before.k && c2.id !== before.w, `${k.sys().current?.k} ${c2?.name}`);
  const kept = { ...k.sys().current };
  const hurts = [];
  game.events.on('loyalty:delta', (e) => { if (e.character.id === kept.w && e.delta < 0 && /trouble|dilemma/.test(e.reason)) hurts.push(e.reason); });
  reload();
  const ok2 = k.until(k.waiting, 2000);
  const dir = () => game.scenes.current.storyDirector;
  const cards = () => [...dir().visible, ...dir().queue].filter((x) => x.action?.type === 'trouble').length;
  check('beklerken kaydet-aç: aynı sakin yine bekler, tek kart', ok2 && k.sys().current.k === kept.k && k.sys().current.w === kept.w && cards() === 1, `kart ${cards()}`);
  const who = () => game.scenes.current.world.getCharacter(kept.w);
  k.until(() => !k.sys().holding && st.time.hour >= 17, 60000);
  check('gelinmezse akşam evine döner, dert kapanmaz', k.sys().current?.v === 1 && who().task?.mahalleId !== 'trouble' && cards() === 0, `saat ${st.time.hour}, v ${k.sys().current?.v}`);
  const d1 = st.time.day;
  const again = k.until(k.waiting, 200000);
  check('ertesi gün bir kez daha gelir', again && st.time.day > d1 && k.sys().current.w === kept.w, `gün ${st.time.day}`);
  const done = k.until(() => !k.sys().current, 100000);
  const t = st.echoes.t;
  const log = k.sys().log.filter((x) => x.t === 'self');
  check('yine dinlenmezse işi kendi çözer ve kartla duyulur', done && log.length === 1 && log[0].text?.includes(who().name), log[0]?.text);
  check('dinlenmemenin cezası yok', hurts.length === 0, hurts.join(','));
  check('aynı dert ve aynı kişi 28 gün tekrar gelmez (kayıtlı)', t.h.length === 2 && t.h.some((x) => x[0] === kept.k && x[1] === kept.w));

  // Büyük karar, şenlik ya da dönüş günü sakin gelmez
  st.dilemma.history.festivalTest = st.time.day;
  check('büyük karar günü sakin beklemeye gelmez', k.sys().blocked() === true);
  delete st.dilemma.history.festivalTest;
  // Vakti gelmiş 57 dönüşü: dönüş saatleri boyunca yol tutulur, o saatler geçince sakin gelebilir
  const hourWas = st.time.hour;
  const dayWas = st.echoes.day;
  delete st.echoes.day;
  (st.echoes.q ??= []).push({ k: 'bards', o: 'fair', d: st.time.day - 5, u: st.time.day - 1 });
  st.time.hour = 13;
  const noon = k.sys().blocked();
  st.time.hour = 18;
  check('57 dönüşü beklenen gün sakin dönüş saatlerinde gelmez, sonrasında gelebilir', noon === true && k.sys().blocked() === false, `13: ${noon}, 18: ${k.sys().blocked()}`);
  st.echoes.q.pop();
  st.time.hour = hourWas;
  if (dayWas !== undefined) st.echoes.day = dayWas;
  check('alan küçük (57 alanıyla birlikte 1,5 KB altında)', JSON.stringify(st.toJSON().echoes).length <= 1536, `${JSON.stringify(st.toJSON().echoes).length} bayt`);
  return out;
});
results.push(...rest);
const ok = report(errors);
await browser.close();
process.exit(ok ? 0 : 1);
