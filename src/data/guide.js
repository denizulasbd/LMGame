// (30.1) Rehber kartları: ilk saatte oyuncuyu tek tek yönlendiren dokuz kısa adım. Bu dosya yalnızca metin ve ilgili düğmeyi
// söyler; görünme ve tamamlanma koşulları systems/Guide.js'te (saf işlevler, oyun durumundan okunur).
// Her kart en çok iki kısa cümle; **kalın** sözcükler arayüzdeki düğme adlarıdır. target: karta eşlik eden düğmenin
// CSS seçicisi (GuideCard yanıp söndürür; seçici hiçbir öğeye uymuyorsa kart yine görünür).
export const GUIDE_TABLE_VERSION = 10; // (44) Hazine doldu satırı (en çok 7 günde bir); (35.8) Kasaba sofra çeşidi (townDiet) ve Şehir yöresel ihracat (cityExport) kartları; (34.2) Parsel satın alma kartı (sıkışan kasaba); (32.6b) Kasaba ve Gelişmiş Şehir kartları; (32.2) Adalet Sarayı'nın ilk davası; (30.6) yiyecek, tahsildar, altın ve taş kartları (ENGINES.novicePath); // (30.2) hikâye kartı ve Yakından izle adımları eklendi; (30.4a) ilk doğal vefat kartı; (30.4b) Kasaba Doktrini kartı

import { PARCEL_TEXT } from './parcels.js';
// touch: (50.0) dokunmatikte farklı söylenen adım; olmayanlarda "tıkla" kendiliğinden "dokun" olur (core/PointerMode.js touchWords)
export const GUIDE_STEPS = [
  // (30.4a) kasabadaki ilk doğal vefatta bir kez (tablonun başında: bekleyen öteki adımların arkasında kalmasın; "Anladım" ile biter)
  { id: 'lifespan', text: 'Sakinlerin ömrü var. Vefat edenler anıtta anılır; öyküleri kitabede kalır.', target: null },
  // (32.2, ENGINES.court) Adalet Sarayı varken ilk açık davada bir kez ("Anladım" ile biter)
  { id: 'court', text: 'Dava dosyası açıldı. Her ceza her suça verilebilir; halk orantıya bakar.', target: '.buff-chip.is-case' },
  // (30.6) Kraliyet Tahsildarı ilk kez duyurulunca; hazine 3 gün 0'da kalınca; taş kalıcı kaynağı
  { id: 'levy', text: ({ amount, daysLeft, inKind }) => `Kraliyet Tahsildarı ${daysLeft} gün sonra ${amount} altın istiyor.${inKind ? ' Altın yetmezse tutarın yarısına dek malla (yiyecek, odun, taş) ödenir.' : ''} Altın vergiden gelir: oranı üstteki **Altın**'a ya da meydan havuzuna tıklayıp ayarlayabilirsin.`, target: '.hud-chip.is-levy, .buff-chip.is-levy, .resource[data-resource="gold"]' },
  { id: 'gold', text: ({ way }) => `Altın için: ${way}`, target: null },
  { id: 'stone', text: ({ source }) => source, target: '.build-item[data-type="quarry"]:not([hidden]), .tool-btn[data-tool="build"]' },
  { id: 'move', text: 'Haritayı WASD ya da sağ tıkla sürükleyerek gez. Tekerlek yakınlaştırır.', touch: 'Haritayı parmağınla sürükle, iki parmakla yakınlaştır.', target: null },
  { id: 'meet', text: 'Sakinlerin kendi başına yaşar. Birine tıkla, kim olduğuna bak.', target: null },
  { id: 'harvest', text: 'Odun ve taş için **Topla**\'yı seç, ağaçların ve kayaların üstünde sürükle.', target: '.tool-btn[data-tool="harvest"]' },
  { id: 'build', text: '**İnşa Et**\'ten bir yapı seç. Yeşil boyalı karolar uygun yerlerdir.', target: '.tool-btn[data-tool="build"]' },
  // (30.6, ENGINES.novicePath) metin işlevse (state) ile üretilir: sayılar o anki durumdan gelir
  { id: 'food', text: ({ days }) => `Yiyecek ≈ ${days} gün yeter. Bir **Sebze Bahçesi** kur.`, target: '.build-item[data-type="garden"]:not([hidden]), .tool-btn[data-tool="build"]' },
  { id: 'storage', text: 'Depo doluyor, fazlası boşa gider. Bir **Kiler** kur.', target: '.build-item[data-type="storage"]:not([hidden]), .tool-btn[data-tool="build"]' },
  { id: 'speed', text: 'Boşluk tuşu zamanı durdurur; üstteki düğmeler hızlandırır.', touch: 'Üstteki ❚❚ düğmesi zamanı durdurur, yanındakiler hızlandırır.', target: '.hud-speed .hud-btn' },
  { id: 'goals', text: 'Sırada ne var? **Hedefler** penceresi yol gösterir.', target: '.goals-toggle' },
  { id: 'upgrade', text: 'Bir kulübeye tıkla, panelindeki **Yükselt**\'e bas.', target: '.upgrade-button' },
  { id: 'petition', text: 'Bir sakinin senden isteği var. Üstteki çipe tıkla.', target: '.hud-buffs .is-petition' },
  // (30.4b, ENGINES.midgame) Belediye Konağı kurulunca, doktrin seçilene dek
  { id: 'doctrine', text: 'Belediye Konağı\'nda bir **Kasaba Doktrini** seçebilirsin; geri dönüşü yoktur.', target: null },
  // (32.6b) Kasaba seviyesine ulaşınca bir kez (ENGINES.court / clubs); saray ya da bir hobi evi kurulunca ya da "Anladım" ile biter
  { id: 'townGrown', text: 'Kasaban büyüdü: **Adalet Sarayı** ve hobi evleri artık kurulabilir.', target: '.tool-btn[data-tool="build"]' },
  // (32.6b) Gelişmiş Şehir olunca bir kez (ENGINES.university); Darülfünun kurulunca ya da "Anladım" ile biter
  { id: 'cityGrown', text: 'Gelişmiş Şehir oldun: **Darülfünun** artık kurulabilir. Bilgelik Evi mezunları orada okur.', target: '.tool-btn[data-tool="build"]' },
  // (34.2) nüfus sınırına yaklaşınca ya da göç nüfus sınırında kalınca bir kez (alınabilir parsel varken); parsel alınınca ya da "Anladım" ile biter
  { id: 'expand', text: PARCEL_TEXT.guide, target: null },
  // (35.8) Kasaba'nın öteki koşulları tamam ama sofra çeşidi eksik; Şehir'de yöresel ihracat eksik
  { id: 'townDiet', text: 'Kasaba olmak için sofraya ikinci bir besin grubu lazım: en kolayı bir **Tavuk Kümesi**.', target: '.build-item[data-type="chickenCoop"]:not([hidden]), .tool-btn[data-tool="build"]' },
  { id: 'cityExport', text: 'Şehir olmak için yöresel ürün satmalısın: peynir, şarap ya da pastırma; **Ticaret İskelesi** ya da **Büyük Ticaret Limanı** kur.', target: '.build-item[data-type="tradingPost"]:not([hidden]), .build-item[data-type="harbor"]:not([hidden]), .tool-btn[data-tool="build"]' },
  // (44) Hazine son 7 günün ortalama günlük gelirinin ~15 katını geçince, en çok 7 günde bir tek satır (tekrarlayan adım: repeatDays)
  { id: 'treasuryFull', text: 'Hazinen doldu: Belediye\'de Altın Fermanları, Liman\'dan lüks mallar kasabanı canlandırır.', target: null, repeatDays: 7 },
  // (30.2)
  { id: 'cards', text: 'Sol alttaki kartlar kasabada olup biteni anlatır. **Git** seni oraya götürür.', target: '.story-card .story-go' },
  { id: 'cardAction', text: 'Bazı kartlarda yapabileceğin bir şey vardır.', target: '.story-card .story-action' },
  { id: 'watch', text: 'Bir sakini **Yakından izle**; başına gelenleri kaçırmazsın.', target: '.resident-watch, .watch-toggle' },
];
/**
 * (44) "Hazinen doldu" satırı: hazine, son avgDays günün ortalama günlük gelirinin multiple katını geçince (ve minGold'dan fazlaysa)
 * çıkar; çıktıktan sonra en az everyDays gün geçmeden yeniden çıkmaz. minGold: gelir çok düşükken küçük hazine için satır çıkmasın.
 */
export const GUIDE_TREASURY = { multiple: 15, avgDays: 7, everyDays: 7, minGold: 400 };
/** Nüfus bu sayıya ulaşınca "Yakından izle" adımı çıkar. */
export const GUIDE_WATCH_POPULATION = 8;
/** (30.6) Hazine bu kadar gün üst üste 0'da kalınca "Altın için" kartı; taş bu kadar gün 0'da kalınca "taşın kalıcı kaynağı". */
export const GUIDE_GOLD_DRY_DAYS = 3;
export const GUIDE_STONE_DRY_DAYS = 2;

/** Depo sınırının bu oranına gelen kaynak için "Kiler kur" kartı çıkar. */
export const GUIDE_STORAGE_RATIO = 0.9;
/** "Boşluk tuşu" kartı, inşaat adımı bittikten bu kadar oyun dakikası sonra çıkar (2 oyun saati). */
export const GUIDE_SPEED_DELAY_MINUTES = 120;
/** Kayıtta rehber bilgisi yoksa nüfusu bundan fazla olan oyunda rehber kapalı başlar. */
export const GUIDE_OLD_SAVE_POPULATION = 8;
/** (34.2) Nüfus, göç sınırına bu kadar kala "Kasaban sıkıştı" kartı çıkar. */
export const GUIDE_EXPAND_MARGIN = 2;
