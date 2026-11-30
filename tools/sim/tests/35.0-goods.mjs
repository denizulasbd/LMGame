// Aşama 35.0 testleri: Mallar penceresi. Üst çubukta tek Mallar düğmesi + Yiyecek + Altın (Odun / Taş kutusu ve açılır liste yok),
// E / Esc, her malın kartı ve kategori sırası, yeni malın (yalnız resources.js girdisiyle) kendiliğinden görünmesi, kayda alan eklenmemesi,
// ayrıntı bölmesi (ısınma gideri, kaynak, kullanım, fiyat), saf hesaplar, +5 / −10 vurguları, dar ekranda taşma yok.
// Kullanım: node tools/sim/tests/35.0-goods.mjs [--verbose]   ya da   node tools/sim/gate.mjs --quick --only 35.0
import { openGame, createChecks } from '../lib.mjs';

const { browser, page, errors } = await openGame({ seed: 5 });
const { results, report } = createChecks();

const out = await page.evaluate(async () => {
  const out = [];
  const check = (name, ok, detail = '') => out.push({ name, ok: Boolean(ok), detail });
  const { RESOURCES } = await import('/src/data/resources.js');
  const { GOODS_CATEGORIES } = await import('/src/data/goods.js');
  const { EXPORT } = await import('/src/data/trade.js');
  const { CONTRACTS } = await import('/src/data/tradePost.js');
  const Goods = await import('/src/systems/Goods.js');
  const { getSeason } = await import('/src/data/seasons.js');
  const st = game.state;
  const q = (sel) => document.querySelector(sel);
  const qa = (sel) => [...document.querySelectorAll(sel)];
  const toggle = () => q('.goods-toggle').click();
  const isOpen = () => !q('.goods-window').hidden;
  const keysAtStart = JSON.stringify(Object.keys(st));
  sim.give({ wood: 50, wool: 7 });
  game.render(0);

  // ---- 1. üst çubuk
  const zone = q('.hud-zone-res');
  const foodBox = zone.querySelector('[data-resource="food"]');
  check('üst çubuk: tek Mallar düğmesi; yiyecek ve altın kutusu var, odun / taş kutusu ve açılır liste yok', qa('.goods-toggle').length === 1 && foodBox && zone.querySelector('[data-resource="gold"]') && !zone.querySelector('[data-resource="wood"]') && !zone.querySelector('[data-resource="stone"]') && !q('.hud-goods-menu') && !q('.goods-toggle').contains(foodBox), `${qa('.goods-toggle').length} düğme`);
  check('üst çubuk: yiyecek kutusunda yalnız miktar (sınır yok); kutu sabitlenmiş (is-pinned)', foodBox.classList.contains('is-pinned') && /^\d+$/.test(foodBox.querySelector('.resource-amount').textContent), foodBox.textContent);
  check('üst çubuk: düğme ipucu ve yazısı', q('.goods-toggle').textContent.trim() === 'Mallar' && /Mallar \(E\)/.test(q('.goods-toggle').title), q('.goods-toggle').title);
  check('üst çubuk yüksekliği 52 px ya da altında', q('.hud.topbar').getBoundingClientRect().height <= 52, String(q('.hud.topbar').getBoundingClientRect().height));
  foodBox.click();
  check('yiyecek kutusuna tıklamak pencereyi yiyecek seçili açar', isOpen() && q('.goods-card[data-resource="food"]').classList.contains('is-selected') && /Yiyecek/.test(q('.goods-detail-name').textContent), q('.goods-detail-name')?.textContent);

  // ---- 2. aç / kapat
  game.events.emit('ui:toggleGoods');
  const closedByEvent = !isOpen();
  game.events.emit('ui:toggleGoods');
  const openedByEvent = isOpen();
  game.events.emit('ui:toggleGoods');
  check('ui:toggleGoods pencereyi açar, ikinci kez kapatır', closedByEvent && openedByEvent && !isOpen());

  // ---- 3. her mal için kart, kategori sırası
  toggle();
  game.render(0);
  const shownKeys = qa('.goods-card').map((c) => c.dataset.resource);
  const wanted = Object.keys(RESOURCES).filter((k) => !RESOURCES[k].treasury);
  const missing = wanted.filter((k) => qa(`.goods-card[data-resource="${k}"]`).length !== 1);
  const orders = qa('.goods-category').map((c) => GOODS_CATEGORIES[c.dataset.category].order);
  check('pencerede hazine olmayan HER mal için tam bir kart var; altın kartı yok', !missing.length && shownKeys.length === wanted.length && !shownKeys.includes('gold'), `eksik: ${missing.join()} | ${shownKeys.length}/${wanted.length}`);
  check('kategori başlıkları GOODS_CATEGORIES.order sırasında; boş kategori yok', orders.every((o, i) => i === 0 || o > orders[i - 1]) && qa('.goods-category').every((c) => c.querySelector('.goods-card')), orders.join());
  check('başlıkta hazine metni (Hazine: N altın)', new RegExp(`^Hazine: ${st.resources.gold.toLocaleString('tr-TR')} altın$`).test(q('.goods-treasury').textContent), q('.goods-treasury').textContent);
  const woolCard = q('.goods-card[data-resource="wool"]');
  check('kart: simge, ad, miktar / sınır, doluluk çubuğu; kart odak almaz', woolCard.querySelector('img') && woolCard.querySelector('.goods-card-name').textContent === 'Yün' && /^7\/\d+/.test(woolCard.querySelector('.goods-card-amount').textContent) && woolCard.querySelector('.goods-bar-fill') && woolCard.tabIndex === -1, woolCard.textContent);
  toggle();

  // ---- 4. genişletilebilirlik: yalnız resources.js girdisi
  RESOURCES.testMilk = { name: 'Test Sütü', icon: 'food', processed: true, category: 'animal', hint: 'deneme' };
  RESOURCES.testNoCat = { name: 'Kategorisiz', icon: 'food', processed: true, hint: 'deneme' };
  st.resources.testMilk = 5;
  st.resources.testNoCat = 3;
  toggle();
  game.render(0);
  const milkCard = q('.goods-card[data-resource="testMilk"]');
  const otherCard = q('.goods-card[data-resource="testNoCat"]');
  check('yeni mal (category: animal) "Hayvansal Ürünler" altında kendiliğinden çıkar', milkCard && milkCard.closest('.goods-category')?.dataset.category === 'animal' && /Hayvansal Ürünler/.test(milkCard.closest('.goods-category').textContent), milkCard?.closest('.goods-category')?.dataset.category);
  check('kategorisiz yeni mal "Diğer"e düşer', otherCard && otherCard.closest('.goods-category')?.dataset.category === 'other', otherCard?.closest('.goods-category')?.dataset.category);
  milkCard?.click();
  check('yeni malın ayrıntısı açılır (ad, ipucu, üreten yapı yok)', /Test Sütü/.test(q('.goods-detail-name').textContent) && /deneme/.test(q('.goods-detail-hint').textContent) && /Üreten yapı yok/.test(q('.goods-detail').textContent), q('.goods-detail').textContent.slice(0, 80));
  toggle();
  q('.goods-toggle');
  delete RESOURCES.testMilk;
  delete RESOURCES.testNoCat;
  delete st.resources.testMilk;
  delete st.resources.testNoCat;
  toggle();
  game.render(0);
  check('geçici mallar silinince kartları da gider; kayıtlı seçim yoksa ilk mala düşer; kayda alan eklenmedi', !q('.goods-card[data-resource="testMilk"]') && qa('.goods-card.is-selected').length === 1 && JSON.stringify(Object.keys(st)) === keysAtStart, `${qa('.goods-card.is-selected').length} seçili`);
  toggle();

  // ---- 5. ayrıntı: odun (ısınma gideri), kumaş (kaynak ve fiyat)
  const winter = Array.from({ length: 400 }, (_, i) => i + 1).find((d) => getSeason(d).cold);
  const day0 = st.time.day;
  st.time.day = winter;
  sim.give({ wood: 200 });
  const heat = Goods.heatingCost(st);
  toggle();
  game.render(0);
  q('.goods-card[data-resource="wood"]').click();
  const woodText = q('.goods-detail').textContent;
  check('odun ayrıntısı: kışın ısınma gideri satırı (hesap Hud\'un kullandığıyla aynı)', heat > 0 && new RegExp(`Kışın ısınma gideri: −${String(heat).replace('.', ',')}/gün`).test(woodText), `${heat} | ${woodText.slice(0, 120)}`);
  st.time.day = day0;
  q('.goods-card[data-resource="cloth"]').click();
  const clothText = q('.goods-detail').textContent;
  check('kumaş ayrıntısı: Nereden gelir → Dokuma Tezgâhı ve "2 Keten → 1 Kumaş"', /Nereden gelir/.test(clothText) && /Dokuma Tezgâhı/.test(clothText) && /2 Keten → 1 Kumaş/.test(clothText), clothText.slice(0, 200));
  check('kumaş ayrıntısı: Satış ve takas → sözleşme (altın sayısı ve alıcı) ve liman fiyatı', /Satış ve takas/.test(clothText) && clothText.includes(String(CONTRACTS.cloth.gold)) && clothText.includes(CONTRACTS.cloth.buyer) && new RegExp(`birim başı ${EXPORT.values.cloth} altın`).test(clothText) && /Büyük Ticaret Limanı kurulunca/.test(clothText), clothText.slice(-260));

  // ---- 6. kullanım alanları
  q('.goods-card[data-resource="wool"]').click();
  const woolText = q('.goods-detail').textContent;
  check('yün: nerede kullanılır → Kalın Kışlık Palto ve Sırt Çantası (Eşya grubu)', /Eşya/.test(woolText) && /Kalın Kışlık Palto/.test(woolText) && /Sırt Çantası/.test(woolText), woolText.slice(0, 200));
  q('.goods-card[data-resource="food"]').click();
  const foodText = q('.goods-detail').textContent;
  check('yiyecek: İşleme grubunda "Yel Değirmeni ve Fırın: 1 Yiyecek → 1 Ekmek"', /İşleme/.test(foodText) && /Yel Değirmeni ve Fırın/.test(foodText) && /1 Yiyecek → 1 Ekmek/.test(foodText), foodText.slice(0, 220));
  q('.goods-card[data-resource="bread"]').click();
  check('ekmek: "1 birim = 2,5 yiyecek değeri" ve kilit durumu', /1 birim = 2,5 yiyecek değeri/.test(q('.goods-detail').textContent) && /Köy seviyesinde açılır/.test(q('.goods-detail').textContent), q('.goods-detail').textContent.slice(0, 160));
  q('.goods-card[data-resource="iron"]').click();
  const ironText = q('.goods-detail').textContent;
  const nIron = Goods.goodsUses('iron').buildings.length;
  const ironRows = qa('.goods-use-group[data-group="buildings"] .goods-row').length;
  check('yapı maliyeti listesi uzunsa ilk 6 + "ve N yapı daha"', nIron <= 6 ? ironRows === nIron : ironRows === 7 && new RegExp(`ve ${nIron - 6} yapı daha`).test(ironText), `${nIron} yapı, ${ironRows} satır`);
  toggle();

  // ---- 7. saf hesaplar
  const before = JSON.stringify(st.toJSON());
  for (const k of Object.keys(RESOURCES)) {
    Goods.goodsUses(k);
    Goods.goodsSources(st, k);
    Goods.goodsPrices(st, k);
    Goods.goodsDetail(st, k);
  }
  Goods.goodsCatalog(st);
  check('goodsUses / goodsSources / goodsPrices / goodsDetail / goodsCatalog saf: durum değişmez', JSON.stringify(st.toJSON()) === before);

  // ---- 8. +5 / −10 vurguları
  const clean = () => qa('.resource-delta').forEach((n) => n.remove());
  clean();
  game.events.emit('resources:changed', { resource: 'food', delta: 5, amount: st.resources.food });
  const foodDelta = foodBox.querySelector('.resource-delta');
  game.events.emit('resources:changed', { resource: 'wood', delta: 3, amount: st.resources.wood });
  game.events.emit('resources:changed', { resource: 'wool', delta: -2, amount: st.resources.wool });
  const wrap = q('.goods-toggle').parentElement;
  const goodsDeltas = [...wrap.querySelectorAll('.resource-delta')].map((n) => n.textContent);
  check('yiyecek vurgusu yiyecek kutusunun yanında; sabitlenmemiş mal vurgusu Mallar düğmesinin yanında ("+3 Odun", "-2 Yün")', foodDelta?.textContent === '+5' && goodsDeltas.includes('+3 Odun') && goodsDeltas.includes('-2 Yün') && !foodBox.textContent.includes('Odun'), `${foodDelta?.textContent} | ${goodsDeltas.join()}`);
  clean();
  return out;
});
results.push(...out);

// ---- Gerçek tuşlar: E ve Esc
const winOpen = () => page.evaluate(() => !document.querySelector('.goods-window').hidden);
await page.keyboard.press('KeyE');
await page.evaluate(() => sim.step(3));
const byKey = await winOpen();
await page.keyboard.press('KeyE');
await page.evaluate(() => sim.step(3));
const byKey2 = await winOpen();
results.push({ name: 'E tuşu pencereyi açar, ikinci kez kapatır', ok: byKey === true && byKey2 === false, detail: `${byKey} ${byKey2}` });
await page.evaluate(() => game.events.emit('ui:toggleGoods'));
await page.keyboard.press('Escape');
results.push({ name: 'Esc pencereyi kapatır', ok: (await winOpen()) === false, detail: '' });

// ---- Dar ekran: yatay taşma yok
await page.setViewportSize({ width: 640, height: 800 });
await page.evaluate(() => {
  game.events.emit('ui:toggleGoods');
  game.render(0);
});
const fit = await page.evaluate(() => {
  const w = document.querySelector('.goods-window');
  return { scroll: w.scrollWidth, client: w.clientWidth, doc: document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1 };
});
results.push({ name: 'dar ekran (640 px): pencere yatay taşmaz', ok: fit.scroll <= fit.client + 1, detail: JSON.stringify(fit) });
await page.evaluate(() => game.events.emit('ui:toggleGoods'));

const ok = report(errors);
await browser.close();
process.exit(ok ? 0 : 1);
