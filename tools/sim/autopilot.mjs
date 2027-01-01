// Otopilotlu uzun simülasyon: hile yok. Oyuncu gibi toplama emri verir, sırayla yapı kurar ve yükseltir,
// karar olaylarında seçim yapar, stoklar dolunca belediye fermanı ilan eder. (12. aşama) Bilgelik Evi'nde
// araştırma seçer, limanda fazlalık ihracatını açık tutar ve mal birikince ihracat sandığı hazırlar, Gelişmiş
// Şehir olunca Harika'nın üç aşamasını kaynak yettikçe başlatır. (13. aşama) Harika bitince hazinedeki altını
// yadigârlara, lüks mallara ve altın fermanlarına harcar; planın sonunda peyzaj yapıları (kiraz, çardak, kemer, çit)
// kurar. (14. aşama) Harika bittikten sonra Büyük İhracat Seferi'ni bekleme süresi dolunca ilan eder; sonunda mevsim
// festivallerini, sakinlerin anılarını ve nadir hava olaylarını raporlar. Günlük özet, olay günlüğü ve sonunda stokların
// nereye harcandığını (araştırma, ihracat, harika) basar. (18. aşama) İmar: her yeni yapının kapısını en yakın yola
// toprak patikayla bağlar (en kısa yol BFS ile, yalnızca doğal zemin döşenir), taş bolken meydana yakın patikaları parke
// taşa çevirir, mahalle tabelası, park bankı, saksı, fener ve süs ağaçları diker, bir bahçeyi ahşap çitle çevirir;
// sonunda döşenen yolu, estetik puanını ve yürüyüşlerin yollardan geçme oranını raporlar. (19. aşama) Sosyal yaşamı
// raporlar: evli çiftler ve aynı evde yaşayanlar, randevu, düğün kutlaması, akşam yemeği, boşalan ev, dedikodu, huyların
// davranışları, en düşük nüfus ve evsizler; bekçinin sosyal sıkışma raporu (taşınamayan / ayrı kalan çift) çıkış kodunu etkiler.
// (20. aşama) Ulu Saat Kulesi'ni Kasaba seviyesinde ve 20 sakinle kurar, aşamaları kaynak ve Kadim Dişli yettikçe başlatır;
// Altın Çağ'da Mermer Çeşme ve Altın Çağ Feneri diker, tüccardan antik kitap ve nadir tohum alır; aşama günlerini, dökülen
// dişlileri, baş ustayı, çanları ve Tarihçe'yi raporlar. (21. aşama) Vatandaş dilekçelerini yanıtlar: fidan, bank, sağlam alet
// ve meydanda buluşma isteklerini bedelini ödeyip hemen karşılar ("Hemen Karşıla"), ötekileri kabul edip yerine getirmeye
// çalışır (kışlık stok için ek kesim / toplama emri, araştırma, antik kitap); güven düşerse acil erzak / altın dağıtır.
// Güveni, dilekçe sonuçlarını, isyanı, yevmiyeleri, alışverişi ve çantalardaki eşyaları raporlar. (22. aşama) İç vergiyi
// dengeli yönetir (güven düşerse Düşük / Muaf, toparlanınca Standart; Ağır Vergi'ye hiç geçmez), tahsildar yoldayken hazineyi
// lüks harcamalara açmaz, Kraliyet Fermanlarını kaynak yettiğinde teslim eder, Kraliyet Beratı gelince Aslanlı Heykel'i diker;
// vergileri, Krallık Vergisi ödemelerini, fermanları ve terk edenleri raporlar. (23. aşama) Krizleri yönetir: kasabaya bir Su Kuyusu
// ve (Kasaba seviyesinde) bir Gözcü Kulesi diker; yangın çıkınca "Acil Söndür" der, hasarlı yapıyı "Tamir Et" ile hemen onarır;
// haydut izi gelince savunma yetiyorsa püskürtür, yetmiyorsa haraç öder (ikisi de olmazsa hazırlıksız yakalanır); yangın, hasar,
// baskın, yaralanma ve iyileşme sayılarını raporlar. (24. aşama) Tarımsal çeşitlilik: Ulu Saat Kulesi tamamlanınca (kulenin taşı, kerestesi
// ve altını kısılmasın) bahçelerin yanına bir Ürün Silosu kurar; silo varken ve kişi başı besin bolken (en az 3 bahçeyle) bir bahçeye
// Keten, (4 bahçeyle) birine Şerbetçiotu ektirir.
// Gıda kritikse (kişi başı besin 6'nın altında) bütün bahçeleri hemen Buğday'a döndürür; ekilen malın deposu dolunca da o bahçe
// Buğday'a döner. Ekim değişikliklerini, kritik gıda saatlerini, keten / şerbetçiotu hasadını ve bozulan mahsulü raporlar.
// (24.2) Kule tamamlanmış, nüfus 22+ ve kişi başı besin 10'un üstündeyken (temel gıda ve kule hedefleri güvende) silodan sonra
// dördüncü bir bahçe (Şerbetçiotu için), handa ya da pazarın yanında bir Dokuma Tezgâhı ve bir Şerbethane kurar; dokumacı ve mahzen
// ustası iş seçiminde temel üretimden sonra gelir. Dokunan kumaşı, yapılan fıçıları, handa içilen şerbeti, testileri ve giysileri raporlar.
// (24.3) Kule ve Dokuma Tezgâhı tamamlandıktan sonra yolun / nehrin kenarına bir Ticaret İskelesi kurar. Gemi / kervan buradayken
// rezervler korunduğu sürece (en az 10 kumaş, 5 fıçı şerbet, 30 yün; ekmek / erzak satışından sonra kişi başı en az 12 besin)
// ihracat sözleşmelerini tamamlar; hazinede bol altın varken (vergi ayrıldıktan sonra 400+) odun 60, taş 50, demir 20'nin altına
// inince hammadde paketi ithal eder. Ziyaretleri, sözleşmeleri, ithalatı ve pazar çarpanlarını raporlar.
// (25.1) Yaşam evrelerini raporlar: evre sayıları, emekli bilgeler, yaş aralığı, unvanı alan bilgeler, nasihat dakikası ve
// emekliyken işte görülen bilge (bekçi: evre / yaş sayacı tutarlılığı ve çekirdek sakin güvencesi kopuk referans sayılır).
//
// (29.10b) careless: Standart Vergi, dilekçelerin yarısı reddedilir, dağıtım / taziye / armağan yok; repent: 20. güne kadar tyrant, sonra benevolent.
// (29.10) --profile tyrant|benevolent : yönetim senaryosu. tyrant: açıldığı andan Ağır Vergi, bütün dilekçeler reddedilir, erzak / altın
// dağıtılmaz (taziye, armağan yok). benevolent: Muaf / Düşük Vergi, karşılanabilen her dilekçe karşılanır, her törende Taziye Sofrası,
// her özel günde (altın yetiyorsa) armağan. Varsayılan (profil yok): eski otopilot. Raporda (29.10) satırı: günlük Sadık / Kırgın oranı,
// isyanlar (elebaşı ve sadakati, isyancıların en düşüğü), terk edenler (sadakat kademesiyle).
// Kullanım: node tools/sim/autopilot.mjs [tohum=42] [gün=32] [--speed 1|2|4] [--save kayit.json] [--json rapor.json] [--passive] [--quiet] [--profile tyrant|benevolent|careless|repent]
//                                         [--crisis huzurlu|dengeli|cetin] [--no-safety] [--crisis-state]
//   --life N : (33.1) hayat tohumu (sakinler, hava, hayvanlar...); verilmezse tohumla aynı (harita tohumu kalır, böylece eski ölçümler değişmez)
//   --passive : karar pencerelerine dokunmaz (30 sn sonra varsayılan seçenek uygulanır)
//   --social47: (47) atışma / barışma, buluşma yerleri, şenlik sıkışıklığı ve suç sayılarını raporlar (yalnızca okur)
//   --stock51 : (51) gün gün refah, sadakat, güven, nüfus ve her malın stoku / üretimi / tüketimi / boşa gideni (yalnızca okur)
//   --no-wishes : (52) halkın yıl dileğine cevap vermez (varsayılan: yapılabilir olanı seçer, malın deposu yarıdan çoksa verir)
//   --speed   : oyun hızı (varsayılan 4); 1x'te aynı oyun günü dört kat çok, daha küçük adımla geçer
//   --stories : (30.2) hikâye kartı günlüğünü dosyaya yazar (gün başına kart sayımı); --story-filter all|important|off süzgeci seçer
//   --save    : simülasyon sonunda oyunu kayıt dosyasına yazar (uyumluluk testinin fikstürü için)
//   --spend-hint : (44) "Hazinen doldu" ipucuna uyan oyuncu: Harika'yı beklemeden yadigâr, lüks mal ve Altın Fermanı alır (aynı bakım rezerviyle); varsayılan otopilot yalnızca Harika bitince harcar
//   --no-petition-cabin : (45.2) açık Yeni Konut Talebi varken kulübe kurmaz (45.1 otopilotu)
//   --no-winter-kiler : (42.1) kışa hazırlık Kiler kuralı kapalı (42.0 otopilotu); --tempo : (42.1) duygusal tempo ölçümü (kart, bildirim, günlük, ilişki sayıları)
//   --crisis  : (23. aşama) tehlike sıklığı (varsayılan dengeli); huzurlu + --no-safety, 22. aşamayla bire bir aynı koşuyu verir
//   --crisis-state : (23. aşama) kayıttan hemen önce bir yangın, bir hasarlı yapı, bir yaralı ve bekleyen bir haydut baskını oluşturur
//               (save-v20.json fikstürü bu bayrakla üretilir: kriz alanlarının hepsi kayda girer)
//   --engines-off : (29.5) mekanik şalterlerini kapatır (A/B): --engines-off bonds
//   --evo     : (29.4) evrim verisini bellekte geçersiz kılar (denge denemesi): "EVOLUTION_RULES.decayPerDay=3;EVOLUTION_SOURCES.quarrel=[[1,-2]]"
//   --pushes  : (29.4) katkı kaynağı dökümü ve karakter başına günlük net katkı yüzdelikleri
//   --no-agri : (24. aşama) Ürün Silosu kurulmaz ve bahçeler hep Buğday ekili kalır (mahsul bozulması yine işler)
//   --no-32-builds : (32.6b) 32'nin yapıları (saray, Darülfünun, hobi evleri, lütuf yapıları) hiç kurulmaz; şalterler açık kalır (mekaniği otopilotun inşa tercihinden ayırmak için)
//   --defer-32-builds : (32.6b) varsayılan: 32'nin yapıları yalnızca Ulu Saat Kulesi (Altın Çağ) tamamlandıktan sonra kurulur. --build-32-early: eski sıra (kuruldukları anda)
//   --asama32-state : (32.6b) kayıttan önce 32'nin bütün yapılarını tamamlar ve ortada bırakılmış durumu kurar (fikstür save-v41-asama32.json)
//   --no-clubs : (32.5) hobi evleri hiç kurulmaz (şalter açık ama yapı yokken tarihin aynı kaldığını göstermek için)
//   --no-apprentice : (25.2) Çırak Kapısı hiç açılmaz (çıraklık katmanının kapalıyken oyunu hiç değiştirmediğini göstermek için)
//   --no-safety : (23. aşama) Su Kuyusu ve Gözcü Kulesi kurulmaz, yangın / hasar / baskın politikası da kapalıdır (kriz sisteminin
//               oyunun ana üretecini tüketmediğini göstermek için: --crisis huzurlu ile 22. aşamanın koşusunu bire bir verir)
//   --set     : (32.6a) data/<modül>.js dışa aktarımını bellekte geçersiz kılar: --set "renown:RENOWN_GRANT.gapDays=12"
//   --loy     : (30.3) data/loyalty.js'i bellekte geçersiz kılar (denge denemesi): "LOYALTY.bitterTrust.perHour=-0.5"
//   --start-food N : (30.6) başlangıç yiyeceğini geçersiz kılar (denge denemesi)
//   --club-diag : (32.6a) kulüplerin yan etkisi tanısı (yalnızca okur; JSON'a clubDiag: günlük doyum / sosyallik / keyif, saatlik etkinlik)
//   --crime-diag : (32.1) suç planı vakti gelmiş sakinin kararlarını sayar (yalnızca okur; (32.1) satırına eklenir)
//   --judge fair|harsh|lenient|novice : (32.2) Adalet Sarayı'nın hâkim politikası (varsayılan fair). fair: hak edilene en yakın ceza ve
//               iade; harsh: bir-iki kademe sert (hak edilen + 1,5); lenient: hep Af ya da Uyarı; novice: rastgele (sürgün nadir; sayfa
//               içi ayrı üreteç, oyunun üreteçlerine dokunmaz). Dava açıldıktan sonraki ilk saat başında (novice 6 saat sonra) karar verir.
//               (32.6a) none: davalara hiç bakmaz (hepsi süresi dolup sürüncemede kalır; acemi oyuncunun en kötü hâli).
//   --famine [gün=5] : (30.3) kıtlık senaryosu: o günden sonra bütün bahçeler yıkılır, toplama emri ve acil dağıtım yapılmaz (oyuncu tepkisiz)
//   --json    : bekçinin (monitor.mjs) raporunu ve özet metrikleri dosyaya yazar; takılma ya da kopuk referans
//               bulunursa çıkış kodu 1 olur
import fs from 'fs';
import { installEcho57, saveEcho57 } from './echo57-probe.mjs'; // (57)
import { openGame, parseArgs, runHours, capOutput } from './lib.mjs';

capOutput('autopilot');
import { installMonitor, monitorReport } from './monitor.mjs';
import { installTempo, readTempo } from './tempo-probe.mjs'; // (42.1)
import { installSocial47, readSocial47 } from './social47-probe.mjs'; // (47)
import { installFlow, readFlow } from './flow-probe.mjs'; // (43.0)
import { installStock51, readStock51 } from './stock51-probe.mjs'; // (51)
import { installWish52, readWish52 } from './wish52-probe.mjs'; // (52)
import { installGen45, readGen45 } from './gen45-probe.mjs'; // (45.0)
import { buildMidState32 } from './state32.mjs';

const { positional, options } = parseArgs();
const seed = Number(positional[0] ?? 42);
const days = Number(positional[1] ?? 32);
const judge = options.judge ?? 'fair'; // (32.2)
if (!['fair', 'harsh', 'lenient', 'novice', 'none'].includes(judge)) {
  console.log(`bilinmeyen --judge: ${judge} (fair | harsh | lenient | novice | none)`);
  process.exit(2);
}
const speed = Number(options.speed ?? 4);

const { browser, page, errors } = await openGame({ seed, life: options.life !== undefined && options.life !== true ? Number(options.life) : seed, enginesOff: typeof options['engines-off'] === 'string' ? options['engines-off'] : null }); // (30.4a) açılıştan önce
await page.evaluate((speed) => (window.game.state.time.speed = speed), speed);
await installMonitor(page);
if (options.tempo) await installTempo(page); // (42.1) duygusal tempo ölçümü (yalnızca dinler)
if (options.social47) await installSocial47(page); // (47) atışma / buluşma / şenlik ölçümü (yalnızca okur)
if (options.flow) await installFlow(page); // (43.0) bağlı ekonomi akış ölçümü (salt okunur)
if (options.echo57) await installEcho57(page); // (57) kararların dönüşü ve denge ölçümü (salt okunur)
if (options.stock51) await installStock51(page); // (51) refah / sadakat ve depo ölçümü (salt okunur)
await page.evaluate(() => { // (57.1) açılan pencere ve komşu derdi sayısı (salt okunur)
  const w = (window.__windows = { total: 0, trouble: 0, self: 0, came: [] });
  window.game.events.on('dilemma:opened', ({ active } = {}) => { w.total++; if (active?.kind === 'trouble') w.trouble++; });
  window.game.events.on('trouble:waiting', ({ k, again, character } = {}) => { if (!again) w.came.push(`${window.game.state.time.day}:${k}:${character?.name}`); });
  window.game.events.on('trouble:resolved', (p) => { if (p?.self) w.self++; });
});
await installWish52(page, { act: !options['no-wishes'] }); // (52) yılın dileğini seçer ve malını verir; yıllık ölçümü
if (options.gen45) await installGen45(page); // (45.0) nesil haritası ölçümü (salt okunur)
if (options['spend-hint']) await page.evaluate(() => { window.__spendHint = true; }); // (44) Harika beklemeden lüks / ferman harcaması (ipucuna uyan oyuncu)
// (34.1) --cpuprofile: koşu boyunca CPU profili; sonunda en pahalı 15 işlev (kendi süresi) basılır
const cdp = options.cpuprofile ? await page.context().newCDPSession(page) : null;
if (cdp) {
  await cdp.send('Profiler.enable');
  await cdp.send('Profiler.start');
}
if (options.parcels === 'all') console.log(`(34.1) açılan parsel: ${await page.evaluate(() => window.sim.unlockAllParcels())}`); // performans ölçümü: bütün harita açık
if (options['no-parcels']) await page.evaluate(() => { window.__noParcels = true; }); // (34.2) otopilot parsel almasın (karşılaştırma)
if (options['start-food'] !== undefined) await page.evaluate((v) => { window.game.state.resources.food = v; }, Number(options['start-food'])); // (30.6) denge denemesi: başlangıç yiyeceği
if (options.stories) await page.evaluate((f) => { window.game.scenes.current.storyDirector.autoTick = true; if (f) window.game.events.emit('ui:setStoryFilter', { filter: f }); }, typeof options['story-filter'] === 'string' ? options['story-filter'] : null); // (30.2)
// (29.4) --evo "rules.decayPerDay=3;sources.moodlets.quarrel=..." : denge denemeleri için evrim verisini bellekte geçersiz kılar (dosyaya yazmaz).
// Yol: evolution.js dışa aktarımı.alan...; değer JSON. Örn: --evo "EVOLUTION_RULES.decayPerDay=3;EVOLUTION_SOURCES.quarrel=[[1,-2]]"
// (30.3) --loy "LOYALTY.bitterTrust.perHour=-0.5;LOYALTY_SOURCES.hungryDaily=-6" : denge denemeleri için data/loyalty.js'i bellekte geçersiz kılar
if (options.loy) {
  await page.evaluate(async (spec) => {
    const mod = await import('/src/data/loyalty.js');
    for (const part of String(spec).split(';')) {
      const [path, raw] = part.split('=');
      if (!path || raw === undefined) continue;
      const keys = path.trim().split('.');
      let obj = mod;
      for (const k of keys.slice(0, -1)) obj = obj[k];
      obj[keys[keys.length - 1]] = JSON.parse(raw);
    }
  }, options.loy);
}
// (32.6a) --set "renown:RENOWN_EFFECTS.skilledImmigrant.minReputation=null;justice:CATCH.resident=0.2" : herhangi bir data/<modül>.js
// dışa aktarımını bellekte geçersiz kılar (A/B denemesi; dosyaya yazmaz)
if (options.set) {
  await page.evaluate(async (spec) => {
    for (const part of String(spec).split(';')) {
      const [lhs, raw] = part.split('=');
      if (!lhs || raw === undefined) continue;
      const [modName, path] = lhs.trim().split(':');
      const mod = await import(`/src/data/${modName}.js`);
      const keys = path.split('.');
      let obj = mod;
      for (const k of keys.slice(0, -1)) obj = obj[k];
      obj[keys[keys.length - 1]] = JSON.parse(raw);
    }
  }, options.set);
}
if (options.evo) {
  await page.evaluate(async (spec) => {
    const mod = await import('/src/data/evolution.js');
    for (const part of String(spec).split(';')) {
      const [path, raw] = part.split('=');
      if (!path || raw === undefined) continue;
      const keys = path.trim().split('.');
      let obj = mod;
      for (const k of keys.slice(0, -1)) obj = obj[k];
      obj[keys[keys.length - 1]] = JSON.parse(raw);
    }
  }, options.evo);
}
await page.evaluate((o) => {
  window.__noSafety = o.noSafety;
  window.__butcherEarly = o.butcherEarly; // (43.1) --butcher-early (yalnızca ölçüm: Kasap -> pastırma zinciri 30 günde görülsün)
  window.__sherbetHouse = o.sherbetHouse; // (43.1) --sherbet-house (yalnızca ölçüm): Kasaba'da Han varsa Şerbethane kur, bir bahçeye şerbetçiotu ek
  window.__noUpgradeHint = o.noUpgradeHint; // (43.1) --no-upgrade-hint: eksik yün / demir için Koyun Ağılı / Demir Madeni kurma kuralı kapalı
  window.__noLoomHint = o.noLoomHint; // (43.1) --no-loom-hint: Kasaba'da Dokuma Tezgâhı / keten kuralı kapalı
  window.__noHarborWood = o.noHarborWood; // (44 düzeltme) --no-harbor-wood: Liman odunu için ikinci Kereste Atölyesi kurmaz (eski otopilot)
  window.__noWinterExtras = o.noWinterExtras; // (43.1) --no-winter-extras: Odun Yığını / Silo önerisini izlemez
  window.__noWinterKiler = o.noWinterKiler; // (42.1) --no-winter-kiler: kış ihtiyacı depoyu aşsa da Kiler kurmaz (42.0 otopilotu)
  window.__noPetitionCabin = o.noPetitionCabin; // (45.2) --no-petition-cabin: açık Yeni Konut Talebi varken kulübe kurmaz (45.1 otopilotu)
  window.__noAgri = o.noAgri; // (24. aşama)
  window.__noApprentice = o.noApprentice; // (25.2)
  if (o.crisis) window.game.state.crisis.difficulty = o.crisis; // doğrudan durumdan (bildirim / ses tüketmesin: huzurlu + --no-safety koşusu 22. aşamayla bire bir aynı olmalı)
  window.__profile = o.profile; // (29.10)
  window.__famine = o.famine; // (30.3)
  window.__crimeDiag = o.crimeDiag; // (32.1) tanı
  window.__judge = o.judge; // (32.2)
  window.__noClubs = o.noClubs; // (32.5)
  // (32.6b) b32: 'none' (hiç kurulmaz), 'defer' (varsayılan: yalnızca Ulu Saat Kulesi / Altın Çağ tamamlandıktan sonra), null (--build-32-early: eski sıra).
  // Şalterler her durumda açık kalır; engines-off'ta yapılar zaten kurulamaz (öteki aşamaların ölçüm tabanları değişmez).
  window.__b32 = o.b32;
  window.__allow32 = (st) => !window.__b32 || (window.__b32 === 'defer' && Boolean(st.goldenAge?.since));
}, { judge, famine: options.famine ? Number(options.famine === true ? 5 : options.famine) : null,  noSafety: Boolean(options['no-safety']), noWinterKiler: Boolean(options['no-winter-kiler']), noWinterExtras: Boolean(options['no-winter-extras']), noPetitionCabin: Boolean(options['no-petition-cabin']), noHarborWood: Boolean(options['no-harbor-wood']), noLoomHint: Boolean(options['no-loom-hint']), noUpgradeHint: Boolean(options['no-upgrade-hint']), butcherEarly: Boolean(options['butcher-early']), sherbetHouse: Boolean(options['sherbet-house']), noAgri: Boolean(options['no-agri']), noApprentice: Boolean(options['no-apprentice']), crisis: options.crisis ?? null, profile: options.profile ?? null, crimeDiag: Boolean(options['crime-diag']), noClubs: Boolean(options['no-clubs']), b32: options['no-32-builds'] ? 'none' : options['build-32-early'] ? null : 'defer' }); // (32.6b) varsayılan: 32'nin yapıları Ulu Saat Kulesi'nden sonra
if (options.profile && !['tyrant', 'benevolent', 'careless', 'repent', 'repent2', 'novice'].includes(options.profile)) {
  console.log(`bilinmeyen --profile: ${options.profile} (tyrant | benevolent | careless | repent | repent2 | novice)`);
  process.exit(2);
}

// (32.6a) --club-diag: kulüplerin yan etkisi tanısı (yalnızca dinler / okur; zar çekmez, durum yazmaz). Gün dönümünde her yetişkinin
// doyum / sosyallik / keyif / kulübü, her saat başı yaptığı iş (etkinlik, yolda mı, randevu / davet), arzu gerçekleşmeleri. JSON: clubDiag.
if (options['club-diag']) {
  await page.evaluate(() => {
    const D = (window.__clubDiag = { daily: [], hours: {}, wants: {}, bells: [] });
    const ev = window.game.events;
    const adults = () => window.game.state.characters.filter((c) => !c.role && !c.isChild && ['youth', 'adult', 'elder'].includes(c.lifeStage));
    ev.on('time:newDay', (day) => {
      for (const c of adults()) D.daily.push([day, c.id, Math.round(c.satisfaction ?? 0), Math.round(c.needs.social), Math.round(c.needs.fun), c.club?.key ?? null, c.club?.since ?? null, c.lifeStage, (c.traits ?? []).join('+'), c.quirk ?? '', c.partnerId != null ? 1 : 0, c.homeId ?? null]);
    });
    ev.on('time:hour', (h) => {
      const day = window.game.state.time.day;
      for (const c of adults()) {
        const t = c.task;
        const act = t ? t.activity : 'none';
        const tag = `${act}${t?.phase === 'travel' ? '@yol' : ''}${t?.dateWithId !== undefined ? '#randevu' : t?.meetWithId !== undefined ? '#davet' : ''}`;
        const k = `${c.id}`;
        const rec = (D.hours[k] ??= {});
        const slot = `${day}:${h}`;
        (rec[tag] ??= []).push(slot);
      }
    });
    ev.on('want:fulfilled', ({ character }) => { if (character) (D.wants[character.id] ??= []).push(window.game.state.time.day); });
    ev.on('club:bell', ({ key, ids }) => D.bells.push([window.game.state.time.day, window.game.state.totalMinutes % 1440, key, ids.length]));
  });
}

// (30.6) acemi profili ölçümü (yalnızca dinler; altın akışı çağıran yığınından etiketlenir, oyunun durumuna / üretecine dokunmaz)
await page.evaluate(async () => {
  window.__townMetrics = (await import('/src/systems/TownStatus.js')).townMetrics;
  window.__justiceMod = await import('/src/systems/Justice.js'); // (32.1) beklenen suç sayısı (saf risk toplamı; zar çekmez)
  window.__justiceData = await import('/src/data/justice.js'); // (32.2) hâkim politikası
  window.__renownMod = await import('/src/systems/Renown.js'); // (32.3) Kasaba Şöhreti ölçümü (saf; zar çekmez)
  window.__buildingsData = await import('/src/data/buildings.js'); // (32.3) lütuf yapılarının bedeli
  window.__relMod = await import('/src/systems/RelationshipSystem.js'); // (32.5) dost sayısı (yalnızca okur)
  window.__clubsMod = await import('/src/systems/Clubs.js'); // (32.6a) etkin üye (yalnızca okur)
  window.__hearthMonument = await import('/src/systems/HearthMonument.js'); // (45.2, Bölüm 5) Ocak Çeşmesi
  {
    // (32.3) itibar seyri (gün dönümünden sonra), kademe günleri, lütuflar, Krallık Vergisi toplamı, göçmenler
    const R = (window.__renown = { series: {}, tiers: [], grants: [], built: {}, levyGold: 0, levyPaid: 0, levyFailed: 0, joined: 0, skilled: 0, targets: {} });
    const ev = window.game.events;
    ev.on('time:newDay', (day) => {
      const s = window.game.state;
      R.series[day] = Math.round((s.crown?.reputation ?? 0) * 10) / 10;
      const RN0 = window.__renownMod;
      R.streakMax = Math.max(R.streakMax ?? 0, s.renown?.gozdeStreak ?? 0);
      if (RN0?.grantTownReady(s)) R.readyDays = (R.readyDays ?? 0) + 1;
      if (RN0?.grantEligible(s, day)) R.eligibleDays = (R.eligibleDays ?? 0) + 1;
      if (day % 10 === 0) {
        const t = window.__renownMod.renownTarget(s);
        R.targets[day] = { target: t.target, top: t.parts.slice(0, 4).map((p) => `${p.key}:${p.value}`) };
      }
    });
    ev.on('renown:tier', ({ key, up }) => R.tiers.push({ day: window.game.state.time.day, key, up }));
    ev.on('renown:grant', ({ key, day }) => R.grants.push({ key, day }));
    ev.on('building:completed', (b) => { if (['peaceFountain', 'royalRoseGarden', 'royalArchive'].includes(b?.type)) R.built[b.type] = window.game.state.time.day; });
    ev.on('crown:levyPaid', ({ amount }) => { R.levyGold += amount; R.levyPaid += 1; });
    ev.on('crown:levyFailed', () => { R.levyFailed += 1; });
    ev.on('population:joined', ({ character } = {}) => { R.joined += 1; if (character && !character.isChild) (R.joinLog ??= []).push([window.game.state.time.day, Math.round(window.game.state.crown?.reputation ?? 0)]); }); // (32.6a) göçmen günü ve itibar
    ev.on('renown:skilledImmigrant', () => { R.skilled += 1; });
  }
  {
    // (32.5) Hobi evleri ölçümü (yalnızca dinler / okur): kurulum günleri, buluşmalar ve katılım, ürünler, akşam kalabalığı (17-21 arası
    // handa, kamp ateşinde ve meydanda geçen sakin-saat; A/B'de de sayılır), yaşayan sakinlerin kulüplü / kulüpsüz doyum ve dost sayısı
    window.__clubTypes = ['gardenClub', 'paintingClub', 'sewingClub'];
    const CL = (window.__clubStats = { built: {}, sessions: [], works: [], exhibition: null, joined: 0, left: {}, crowd: 0, crowdBy: {}, founded: {} });
    const ev = window.game.events;
    ev.on('building:completed', (b) => { if (window.__clubTypes.includes(b?.type) && CL.built[b.type] === undefined) CL.built[b.type] = window.game.state.time.day; });
    ev.on('club:session', ({ key, came }) => CL.sessions.push({ day: window.game.state.time.day, key, n: came.length, members: window.game.state.characters.filter((c) => c.club?.key === key).length }));
    ev.on('club:work', ({ key, kind, recipient }) => CL.works.push({ day: window.game.state.time.day, key, kind, ...(recipient ? { to: recipient.id } : {}) }));
    ev.on('club:exhibition', () => { CL.exhibition = window.game.state.time.day; });
    CL.skipped = {};
    CL.emptyActs = {};
    ev.on('club:skipped', ({ key, reason, acts }) => { const k = `${key}:${reason}`; CL.skipped[k] = (CL.skipped[k] ?? 0) + 1; for (const a of acts ?? []) CL.emptyActs[a] = (CL.emptyActs[a] ?? 0) + 1; });
    ev.on('club:founded', ({ key }) => { CL.founded[key] = window.game.state.time.day; });
    ev.on('club:joined', () => { CL.joined += 1; });
    ev.on('club:left', ({ reason }) => { CL.left[reason] = (CL.left[reason] ?? 0) + 1; });
    const CROWD = { inn: 'inn', innMeal: 'inn', campfire: 'campfire', fountain: 'plaza' };
    ev.on('time:hour', (h) => {
      if (h < 17 || h > 20) return;
      for (const c of window.game.state.characters) {
        const k = CROWD[c.task?.activity];
        if (!k || c.task.phase !== 'perform') continue;
        CL.crowd += 1;
        CL.crowdBy[k] = (CL.crowdBy[k] ?? 0) + 1;
      }
    });
  }
  {
    // (32.4) Darülfünun ölçümü (yalnızca dinler): kurulum günü, kabul / mezuniyet / yarım bırakma günlüğü, Müderris içerideki dakikalar
    const U = (window.__uni = { builtDay: null, log: [], professorMin: 0, lectureMin: 0, eduAt: {}, lack: {} });
    const ev = window.game.events;
    ev.on('building:completed', (b) => { if (b?.type === 'university' && U.builtDay === null) U.builtDay = window.game.state.time.day; });
    // çıraklık mezuniyeti (A/B karşılaştırması için kişi bazında; öğrenci miydi?)
    U.apLog = [];
    ev.on('apprentice:graduated', ({ character, progress, grandmaster }) => U.apLog.push({ day: window.game.state.time.day, id: character.id, name: character.name, progress: Math.round(progress * 10) / 10, gm: Boolean(grandmaster), student: Boolean(character.higherStudy) }));
    for (const kind of ['admitted', 'graduated', 'dropped']) ev.on(`university:${kind}`, ({ character, field, apprentice, grandmaster }) => U.log.push({ day: window.game.state.time.day, kind, id: character.id, field, ...(apprentice ? { ap: 1 } : {}), ...(grandmaster ? { gm: 1 } : {}) }));
    U.apDaily = {};
    ev.on('time:newDay', (day) => {
      const s0 = window.game.state;
      const aps = s0.characters.filter((c) => c.apprenticeship);
      if (aps.length) U.apDaily[day] = Object.fromEntries(aps.map((c) => [c.id, Math.round(c.apprenticeship.progress * 10) / 10 + (c.higherStudy ? 's' : '')]));
      if (day % 10 !== 0) return;
      const s = window.game.state;
      const RN = window.__renownMod;
      U.eduAt[day] = RN ? Math.round(RN.renownEducation(s) * 1000) / 1000 : null;
    });
  }
  const g = window.game;
  const N = (window.__nov = { gold: { in: {}, out: {} }, daily: [], tiers: {}, zero: {}, zeroRun: {}, zeroLongest: {}, levy: [], foodMin5: Infinity, goals: [], decisions: 0 });
  const econ = g.scenes.current.economy;
  const label = () => {
    const lines = new Error().stack.split('\n').slice(2);
    for (const l of lines) {
      const m = l.match(/at (?:async )?(?:\w+\.)?(\w+) .*\/(\w+)\.js/) ?? l.match(/\/(\w+)\.js.*/);
      if (m && m[2] !== 'EconomySystem') return `${m[2]}.${m[1]}`;
      if (m && !m[2]) return m[1];
    }
    return '?';
  };
  for (const [fn, bucket, sign] of [['add', 'in', 1], ['spend', 'out', -1]]) {
    const orig = econ[fn].bind(econ);
    econ[fn] = (...a) => {
      const before = econ.amount('gold');
      const r = orig(...a);
      const d = (econ.amount('gold') - before) * sign;
      if (d > 0) { const k = label(); N.gold[bucket][k] = (N.gold[bucket][k] ?? 0) + d; }
      return r;
    };
  }
  g.events.on('town:tierUp', ({ tier }) => { N.tiers[tier.tier] = g.state.time.day; });
  g.events.on('crown:levyPaid', ({ amount, goods }) => N.levy.push({ day: g.state.time.day, ok: true, amount, goods: Object.keys(goods ?? {}).length > 0 }));
  g.events.on('crown:levyFailed', ({ amount }) => N.levy.push({ day: g.state.time.day, ok: false, amount }));
  g.events.on('milestone:completed', ({ milestone }) => N.goals.push(`${g.state.time.day}:${milestone.id}`));
  g.events.on('time:hour', () => {
    const s = g.state;
    if (s.time.day <= 5) N.foodMin5 = Math.min(N.foodMin5, s.resources.food);
  });
  g.events.on('time:newDay', () => {
    const s = g.state;
    const r = s.resources;
    N.daily.push({ m: window.__townMetrics(s), day: s.time.day, gold: r.gold, food: r.food, bread: r.bread, wood: r.wood, stone: r.stone, tier: s.town.tier, pop: s.characters.length });
    for (const k of ['gold', 'food', 'wood', 'stone']) {
      if ((r[k] ?? 0) <= 0) { N.zeroRun[k] = (N.zeroRun[k] ?? 0) + 1; N.zeroLongest[k] = Math.max(N.zeroLongest[k] ?? 0, N.zeroRun[k]); } else N.zeroRun[k] = 0;
    }
  });
});
// (29.5) --engines-off bonds[,ad...] : A/B karşılaştırması için mekanik şalterlerini kapatır; bağ ölçümü (yalnızca dinler, durumu değiştirmez)
await page.evaluate(async (off) => {
  const { ENGINES } = await import('/src/systems/Engines.js');
  for (const k of String(off || '').split(',').filter(Boolean)) ENGINES[k] = false;
  const got = (window.__bondGot = { side: new Set(), rub: new Set() });
  window.game.events.on('moodlet:added', ({ character, moodlet } = {}) => {
    if (moodlet?.key === 'side_by_side') got.side.add(character.id);
    if (moodlet?.key === 'rubbing_wrong') got.rub.add(character.id);
  });
  // (29.6-29.7) sadakat / tören / özel gün ölçümü (yalnızca dinler; otopilot taziye ve armağan kullanmaz)
  const R = (window.__riteStats = { leaders: [], held: 0, attendance: [], deathDays: [], late: 0, celebrated: 0, forgotten: 0 });
  const ev = window.game.events;
  ev.on('revolt:started', ({ leaderName }) => leaderName && R.leaders.push(`G${window.game.state.time.day}:${leaderName}`));
  ev.on('rite:held', ({ attendees }) => { R.held += 1; R.attendance.push(attendees.length); });
  ev.on('population:died', () => { const d = window.game.state.time.day; if (!R.deathDays.includes(d)) R.deathDays.push(d); });
  ev.on('special:celebrated', () => (R.celebrated += 1));
  ev.on('special:forgotten', () => (R.forgotten += 1));
  // (29.10) yönetim senaryosu ölçümü: gün dönümünde Sadık / Kırgın oranı, isyanlar, terk edenler (yalnızca dinler)
  const P = (window.__profileStats = { daily: [], revolts: [], left: [], condolences: 0, gifts: 0 });
  const tierOf = (v) => (v >= 40 ? 'loyal' : v <= -40 ? 'bitter' : 'neutral');
  ev.on('time:newDay', () => {
    const s = window.game.state;
    const L = s.characters.filter((c) => !c.isChild && !c.role).map((c) => c.loyalty ?? 0);
    const n = Math.max(1, L.length);
    P.daily.push({ day: s.time.day, loyal: L.filter((v) => v >= 40).length / n, bitter: L.filter((v) => v <= -40).length / n, avg: L.reduce((a, b) => a + b, 0) / n, pop: s.characters.length, trust: s.trust.value });
  });
  ev.on('revolt:started', ({ rioters, leaderId }) => {
    const s = window.game.state;
    const loy = (rioters ?? []).map((id) => s.characters.find((c) => c.id === id)?.loyalty ?? 0);
    const leader = s.characters.find((c) => c.id === leaderId);
    P.revolts.push({ day: s.time.day, n: loy.length, leader: leader?.name ?? null, leaderLoyalty: leader ? leader.loyalty ?? 0 : null, minLoyalty: loy.length ? Math.min(...loy) : null });
  });
  ev.on('population:left', ({ character, reason }) => {
    if (reason === 'death' || !character) return;
    P.left.push({ day: window.game.state.time.day, name: character.name, loyalty: character.loyalty ?? 0, tier: tierOf(character.loyalty ?? 0) });
  });
  ev.on('rite:condolence', () => (P.condolences += 1));
  // (30.3) kararın ağırlığı ölçümü (yalnızca dinler): gün dönümünde Homurdanan / Kırgın / Memnun+ oranı, hazine, Ağır Vergi'ye geçiş günü,
  // iş bırakma günleri (11:00'de meydanda 'strike' görevindeki en az 2 yetişkin), Nabız (yüz, yön, ilk üç neden)
  const W = (window.__weightStats = { daily: [], heavyDay: null, strikes: [], switchDay: null, switchPop: null, famine: [] });
  ev.on('tax:rateChanged', ({ rate }) => { if (rate === 'heavy' && W.heavyDay === null) W.heavyDay = window.game.state.time.day; });
  ev.on('pantry:low', () => { if (window.__famine && window.game.state.time.day >= window.__famine) W.lowDay ??= window.game.state.time.day; });
  ev.on('time:newDay', () => {
    const s = window.game.state;
    const L = s.characters.filter((c) => !c.isChild && !c.role).map((c) => c.loyalty ?? 0);
    const n = Math.max(1, L.length);
    const pulse = window.game.scenes.current.discontent?.summary?.() ?? null;
    W.daily.push({ day: s.time.day, grum: L.filter((v) => v <= -20 && v > -40).length / n, bitter: L.filter((v) => v <= -40).length / n, pleased: L.filter((v) => v >= 20).length / n, avg: L.reduce((a, b) => a + b, 0) / n, gold: Math.round(s.resources.gold), pop: s.characters.length, food: Math.round(s.resources.food), trust: Math.round(s.trust.value), pulse: pulse ? { face: pulse.face, dir: pulse.dir, top: pulse.top.map((r) => r.key), pts: pulse.top.map((r) => r.points) } : null });
  });
  // (30.3) kıtlık tanısı: günlük yiyecek girişi / çıkışı, aç sakin sayısı
  W.food = { gain: 0, loss: 0 };
  ev.on('resources:changed', ({ resource, delta }) => { if (resource === 'food' || resource === 'bread') W.food[delta > 0 ? 'gain' : 'loss'] += Math.abs(delta) * (resource === 'bread' ? 2.5 : 1); });
  ev.on('time:newDay', () => {
    const s = window.game.state;
    const last = W.daily.at(-1);
    if (last) Object.assign(last, { gain: Math.round(W.food.gain), loss: Math.round(W.food.loss), hangry: s.characters.filter((c) => c.moodlets?.some((m) => m.key === 'hangry')).length, gardens: s.buildings.filter((b) => b.type === 'garden').length });
    W.food = { gain: 0, loss: 0 };
  });
  ev.on('time:hour', (h) => {
    if (h !== 11) return;
    const s = window.game.state;
    const k = s.characters.filter((c) => c.task?.activity === 'strike').length;
    if (k >= 2) W.strikes.push({ day: s.time.day, n: k });
  });
  ev.on('special:gifted', () => (P.gifts += 1));
  // (29.6 §2 teşhisi) yapı türü başına çalışılan saat (mesaide yapıda / iş emrinde 'perform' evresindeki sakin başına saat başı 1)
  const WH = (window.__workHours = {});
  ev.on('time:hour', () => {
    const s = window.game.state;
    for (const c of s.characters) {
      const t = c.task;
      if (!t || t.phase !== 'perform' || (!t.workBuildingId && !t.jobId)) continue;
      const b = t.workBuildingId ? s.buildings.find((x) => x.id === t.workBuildingId) : null;
      const k = b ? b.type : `job:${t.activity}`;
      WH[k] = (WH[k] ?? 0) + 1;
    }
  });
  ev.on('time:hour', (h) => { if (h === 20) R.late += window.game.state.characters.filter((c) => c.task?.activity === 'memorial').length; });
}, options['engines-off'] ?? '');
await page.evaluate((passive) => {
  const game = window.game;
  const sim = window.sim;
  window.__stats = { crafted: { material: 0, fallback: 0 }, minWelfare: 100, daily: [], spent: { research: {}, wonder: {}, crates: 0, crateValuables: {} }, gears: 0 };
  game.events.on('goldenAge:gearCast', () => window.__stats.gears++);
  window.__stats.patrolShifts = 0;
  game.events.on('work:shiftEnded', ({ activity }) => activity === 'patrol' && window.__stats.patrolShifts++); // (23. aşama) bekçi vardiyaları
  game.events.on('equipment:crafted', (p) => window.__stats.crafted[p.recipe]++);
  const addSpent = (bucket, cost) => {
    for (const [r, v] of Object.entries(cost)) bucket[r] = (bucket[r] ?? 0) + v;
  };
  game.events.on('research:started', ({ research }) => addSpent(window.__stats.spent.research, research.cost));
  game.events.on('building:placed', ({ building }) => building.type === 'wonder' && addSpent(window.__stats.spent.wonder, building.definition.cost));
  game.events.on('building:projectStarted', ({ building, kind }) => {
    if (kind === 'stage') addSpent(window.__stats.spent.wonder, building.project.spec?.cost ?? building.definition.wonder.stages[building.wonderStage].cost);
  });
  // (36.3) Sandıkla hazırlanan ve tekneyle giden değerli malları say
  const pendingCrateValuables = {};
  game.events.on('harbor:cratePrepared', ({ cargo } = {}) => {
    window.__stats.spent.crates++;
    const keep = window.__export?.crate?.keep ?? {};
    for (const [r, v] of Object.entries(cargo ?? {})) {
      if (keep[r] !== undefined) pendingCrateValuables[r] = (pendingCrateValuables[r] ?? 0) + v;
    }
  });
  game.events.on('harbor:shipped', ({ cargo } = {}) => {
    for (const [r, v] of Object.entries(cargo ?? {})) {
      const n = Math.min(v, pendingCrateValuables[r] ?? 0);
      if (n > 0) {
        window.__stats.spent.crateValuables[r] = (window.__stats.spent.crateValuables[r] ?? 0) + n;
        pendingCrateValuables[r] -= n;
      }
    }
  });
  window.__stats.weather = {};
  game.events.on('adventure:resolved', ({ success }) => { if (!success) window.__stats.mishaps = (window.__stats.mishaps ?? 0) + 1; });
  game.events.on('weather:changed', ({ type }) => (window.__stats.weather[type] = (window.__stats.weather[type] ?? 0) + 1));
  window.__stats.festivals = [];
  game.events.on('seasonFestival:ended', ({ theme, attendees }) => window.__stats.festivals.push(`G${game.state.time.day - 1} ${theme}:${attendees.length}`));
  window.__stats.gold = { relics: 0, goods: 0, decrees: 0, items: [] };
  game.events.on('relic:exhibited', ({ relic, price }) => {
    window.__stats.gold.relics += price;
    window.__stats.gold.items.push(relic.name);
  });
  game.events.on('luxury:bought', ({ good, price }) => {
    window.__stats.gold.goods += price;
    window.__stats.gold.items.push(good.name);
  });
  game.events.on('goldDecree:issued', ({ decree, price }) => {
    window.__stats.gold.decrees += price;
    window.__stats.gold.items.push(decree.name);
  });
  for (const name of ['research:completed', 'school:graduated', 'harbor:shipped', 'wonder:stageCompleted', 'wonder:completed', 'goldenAge:began', 'goldenAge:celebrationEnded', 'population:died', 'venerable:became', 'family:childBorn', 'population:joined']) {
    game.events.on(name, (p) => {
      const what = name === 'population:died' ? p.text : name === 'venerable:became' ? `${p.character.name} (${p.character.age})` : name === 'family:childBorn' || name === 'population:joined' ? `${p.child?.name ?? p.character?.name} (nüfus ${game.state.characters.length}, kotaya sayılan ${game.state.characters.filter((c) => !c.isVenerable).length})` : (p?.research?.name ?? (p?.skill ? `${p.character.name} -> ${p.skill}` : '') ?? '');
      const extra = name === 'harbor:shipped' ? `+${p.gold} altın (${Object.entries(p.cargo).map(([r, v]) => `${r}${v}`).join(' ')})` : p?.stage ? `${p.stage.name} (${p.index})` : '';
      sim.log.push(`${sim.stamp()} ${name} ${what} ${extra}`.trim());
    });
  }
  // (40.6) Geç oyun ekonomisi ölçümü: bakım, ekipman eskimesi, piyasa dönemi, Gelişmiş Şehir refahı, hikâye zincirleri (yalnızca dinler/okur)
  const S40 = (window.__stats40 = {
    upkeep: { totalGold: 0, totalMat: {}, paidDays: 0, missedDays: 0, missedEvents: 0, byTier: {}, daily: [] },
    wear: { broken: 0, brokenByTier: {}, brokenByItem: {}, crafted: 0, unequipped: [], workHours: { workshop: { work: 0, open: 0 }, ironMine: { work: 0, open: 0 }, sheepFarm: { work: 0, open: 0 } } },
    market: { cycles: [], harborByYear: {} },
    gold: { daily: [], zeroStreakTown: 0, zeroCurTown: 0, minTown: Infinity, negativeDays: 0 },
    cityWelfare: [],
    arcs: { opened: [], finished: [] },
  });
  game.events.on('upkeep:paid', ({ day, paid, unpaid, total } = {}) => {
    const tier = game.state.town.tier;
    const g = total?.gold ?? 0;
    S40.upkeep.totalGold += g;
    for (const [r, v] of Object.entries(total ?? {})) if (r !== 'gold' && v > 0) S40.upkeep.totalMat[r] = (S40.upkeep.totalMat[r] ?? 0) + v;
    if ((unpaid?.length ?? 0) > 0) S40.upkeep.missedDays++;
    else if ((paid?.length ?? 0) > 0) S40.upkeep.paidDays++;
    S40.upkeep.byTier[tier] = (S40.upkeep.byTier[tier] ?? 0) + g;
    S40.upkeep.daily.push({ day, tier, gold: g, unpaid: unpaid?.length ?? 0 });
  });
  game.events.on('upkeep:missed', () => { S40.upkeep.missedEvents++; });
  game.events.on('equipment:broken', ({ item } = {}) => {
    const tier = game.state.town.tier;
    S40.wear.broken++;
    S40.wear.brokenByTier[tier] = (S40.wear.brokenByTier[tier] ?? 0) + 1;
    if (item) S40.wear.brokenByItem[item] = (S40.wear.brokenByItem[item] ?? 0) + 1;
  });
  game.events.on('equipment:crafted', () => { S40.wear.crafted++; });
  game.events.on('market:cycleChanged', ({ year, cycle } = {}) => {
    if (cycle) S40.market.cycles.push({ year, key: cycle.key, name: cycle.name });
  });
  game.events.on('harbor:shipped', ({ cargo, gold } = {}) => {
    const s = game.state;
    const y = window.__marketCycle?.yearOf?.(s) ?? window.__seasons.getSeason(s.time?.day ?? 1).year;
    const base = window.__harbor?.cargoValue?.(cargo, 1) ?? gold;
    const cycled = window.__harbor?.cargoValue?.(cargo, 1, (r) => window.__marketCycle?.cycleMultiplier?.(s, r) ?? 1) ?? gold;
    const rec = (S40.market.harborByYear[y] ??= { shipments: 0, actual: 0, base: 0, cycleDiff: 0 });
    rec.shipments++;
    rec.actual += gold ?? 0;
    rec.base += base;
    rec.cycleDiff += cycled - base;
  });
  game.events.on('storyArc:chapter', ({ arcId, chapter } = {}) => {
    if (chapter === 0) S40.arcs.opened.push({ arcId, day: game.state.time.day });
  });
  game.events.on('storyArc:finished', ({ arcId, choices, traceId, trace, day } = {}) => {
    S40.arcs.finished.push({ arcId, day: day ?? game.state.time.day, choices, traceId, traceName: trace?.name ?? traceId });
  });
  game.events.on('time:hour', (h) => {
    if (h < 8 || h > 16) return;
    const s = game.state;
    for (const type of ['workshop', 'ironMine', 'sheepFarm']) {
      const bIds = new Set(s.buildings.filter((b) => b.type === type && b.functional && !b.damaged).map((b) => b.id));
      if (!bIds.size) continue;
      S40.wear.workHours[type].open++;
      if (s.characters.some((c) => c.task?.phase === 'perform' && bIds.has(c.task.workBuildingId))) S40.wear.workHours[type].work++;
    }
  });
  game.events.on('time:newDay', (day) => {
    const s = game.state;
    const tier = s.town.tier;
    const g = Math.round(s.resources.gold ?? 0);
    S40.gold.daily.push({ day, tier, gold: g });
    if (g < 0) S40.gold.negativeDays++;
    if (tier >= 3) {
      S40.gold.minTown = Math.min(S40.gold.minTown, g);
      if (g <= 0) { S40.gold.zeroCurTown++; S40.gold.zeroStreakTown = Math.max(S40.gold.zeroStreakTown, S40.gold.zeroCurTown); }
      else S40.gold.zeroCurTown = 0;
    }
    const adults = s.characters.filter((c) => !c.isChild && !c.role);
    const noAny = adults.filter((c) => !c.equipment?.tool && !c.equipment?.clothing && !c.equipment?.bag).length;
    const noTool = adults.filter((c) => !c.equipment?.tool).length;
    const noBag = adults.filter((c) => !c.equipment?.bag).length;
    S40.wear.unequipped.push({ day, tier, adults: adults.length, noAny, noTool, noBag });
    if (tier >= 4 || s.goldenAge?.since) {
      const m = window.__townMetrics(s);
      const exp = window.__lateGame?.lateBonusMultiplier?.(s) ?? { factor: 1, diet: false, flow: false };
      S40.cityWelfare.push({ day, welfare: Math.round((m.welfare ?? 0) * 10) / 10, factor: exp.factor, dietPen: Boolean(exp.diet), flowPen: Boolean(exp.flow), dietGroups: m.dietGroups ?? 0 });
    }
  });

  // Kurulum sırası (kulübeler yatak dolunca araya girer) ve yükseltme sırası
  const PLAN = [
    'storage', 'lumberHut', 'garden', 'cabin', 'quarry', 'cabin', 'inn', 'workshop', 'sheepFarm', 'chickenCoop', 'cabin', 'market',
    'ironMine', 'garden', 'healerHut', 'cabin', 'mill', 'academy', 'cabin', 'fishingPier', 'cabin', 'storage', 'townHall', 'harbor', 'ironMine', 'mill', 'cabin', 'cabin',
    'monument', 'cabin', 'flowerBed', 'lumberHut', 'cabin', 'sheepFarm', 'garden', 'healerHut', 'storage', 'fishingPier', 'quarry',
    'cherryTree', 'gazebo', 'marbleArch', 'flowerFence', 'flowerFence', 'cherryTree',
  ];
  // (23. aşama) Su Kuyusu ve Gözcü Kulesi: seviye ve kaynak yettiğinde (isteğe bağlı) PLAN'ın başına yakın kurulur
  if (!window.__noSafety) {
    PLAN.splice(PLAN.indexOf('mill') + 1, 0, 'well');
    PLAN.splice(PLAN.indexOf('townHall') + 1, 0, 'guardTower');
  }
  // (32.2) Adalet Sarayı: Kasaba seviyesinden sonra, Kasaba Anıtı'nın ardından; isteğe bağlı (kurulamazsa sıra beklemez)
  PLAN.splice(PLAN.indexOf('monument') + 1, 0, 'courthouse'); // ilk deneme: Belediye / Gözcü Kulesi'nin ardı (hazine −%14: limanı ve madeni geciktiriyordu)
  const UPGRADES = ['cabin', 'cabin', 'lumberHut', 'garden', 'cabin', 'quarry', 'cabin', 'garden', 'cabin', 'cabin', 'lumberHut', 'cabin'];
  const WOOD = { woodpile: 8, storage: 30, lumberHut: 20, garden: 15, cabin: 25, quarry: 35, inn: 45, workshop: 25, sheepFarm: 30, chickenCoop: 20, field: 35, goatPen: 30, dairy: 40, cowBarn: 60, butcher: 40, orchard: 40, vineyard: 50, winery: 50, tradingPost: 70, market: 40, ironMine: 40, mill: 40, fishingPier: 30, townHall: 60, monument: 40, healerHut: 30, flowerBed: 8, academy: 70, harbor: 120, well: 15, guardTower: 50, silo: 40, courthouse: 60 };
  const ESSENTIAL = ['storage', 'lumberHut', 'garden', 'cabin', 'woodpile']; // (43.1) Odun Yığını (8 odun) kış uyarısının önerisidir
  // (23. aşama) Su Kuyusu ateşli yapıların (fırın, atölye) yanına, Gözcü Kulesi meydandan uzağa (kenar mahalleye) dikilir: meydana
  // yakın boş yerleri (Ulu Saat Kulesi gibi büyük yapılara lazım) kapatmasın
  const SAFETY = ['well', 'guardTower'];
  const safetySpot = (type) => {
    if (!SAFETY.includes(type) && !['silo', 'loom', 'brewery', 'field', 'dairy', 'butcher', 'winery'].includes(type)) return null;
    const scene = game.scenes.current;
    const plaza = scene.world.landmarks.plaza;
    const anchorTypes = type === 'silo' || type === 'field' ? ['garden', 'mill'] : type === 'loom' || type === 'brewery' || type === 'dairy' || type === 'butcher' || type === 'winery' ? ['inn', 'market', 'workshop'] : ['mill', 'workshop'];
    const anchor = !SAFETY.includes(type) ? game.state.buildings.find((b) => b.functional && anchorTypes.includes(b.type)) : null;
    if (!SAFETY.includes(type) && !anchor) return null;
    const [ax, ay, from, to] = anchor ? [anchor.tileX, anchor.tileY, 2, type === 'field' ? 12 : 8] : [plaza.centerX, plaza.centerY, 13, 34];
    for (let r = from; r <= to; r++) {
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
          if (scene.construction.checkPlacement(type, ax + dx, ay + dy).ok) return { x: ax + dx, y: ay + dy };
        }
      }
    }
    return null;
  };
  // (40.6) Komşuluk sinerjisi: Değirmen/Mandıra/Şaraphane/Zanaat Atölyesi ilgili komşunun (3 karo) yakınına yerleşir; yer yoksa eski davranışa düşer
  const synergySpot = (type) => {
    const rules = window.__synergyData?.SYNERGY_RULES;
    const dist = window.__synergy?.footprintDistance;
    const def = window.__buildings?.[type];
    if (!rules || !dist || !def) return null;
    const rule = rules.find((r) => r.target === type);
    if (!rule) return null;
    const scene = game.scenes.current;
    const sources = game.state.buildings.filter((b) => rule.sources.includes(b.type) && (b.functional || b.underConstruction) && !b.damaged);
    if (!sources.length) return null;
    const { w, h } = def.size;
    for (const src of sources) {
      const sDef = window.__buildings?.[src.type];
      if (!sDef) continue;
      const { w: sw, h: sh } = sDef.size;
      const pad = rule.radius;
      for (let dy = -pad - h; dy <= sh + pad; dy++) {
        for (let dx = -pad - w; dx <= sw + pad; dx++) {
          const x = src.tileX + dx;
          const y = src.tileY + dy;
          if (dist(x, y, w, h, src.tileX, src.tileY, sw, sh) > rule.radius) continue;
          if (scene.construction.checkPlacement(type, x, y).ok) return { x, y };
        }
      }
    }
    return null;
  };
  // (40.6) Taş Ocağı / Demir Madeni dibine (2 karo) ev ve hobi evi koyma; uygun yer yoksa eski findSpot'a düş
  const nearPenaltySource = (type, x, y) => {
    const pen = window.__synergyData?.AESTHETIC_PENALTY;
    const dist = window.__synergy?.footprintDistance;
    const def = window.__buildings?.[type];
    if (!pen || !dist || !def || !pen.targets.includes(type)) return false;
    const { w, h } = def.size;
    for (const b of game.state.buildings) {
      if (!pen.sources.includes(b.type) || (!b.functional && !b.underConstruction) || b.damaged) continue;
      const bSize = window.__buildings?.[b.type]?.size;
      if (!bSize) continue;
      if (dist(x, y, w, h, b.tileX, b.tileY, bSize.w, bSize.h) <= pen.radius) return true;
    }
    return false;
  };
  const cleanHomeSpot = (type, maxR = 30) => {
    const scene = game.scenes.current;
    const plaza = scene.world.landmarks.plaza;
    for (let r = 2; r <= maxR; r++) {
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
          const x = plaza.centerX + dx;
          const y = plaza.centerY + dy;
          if (nearPenaltySource(type, x, y)) continue;
          if (scene.construction.checkPlacement(type, x, y).ok) return { x, y };
        }
      }
    }
    return sim.findSpot(type, maxR);
  };
  // (35.8) İnek Ahırı için otlak karosu en bol olan geçerli yer
  const pastureSpot = (type = 'cowBarn', maxR = 32) => {
    const scene = game.scenes.current;
    const world = scene.world;
    const def = window.__buildings?.[type];
    const radius = def?.production?.needsPasture?.radius ?? 4;
    const w = def?.size?.w ?? 4;
    const h = def?.size?.h ?? 3;
    const plaza = world.landmarks.plaza;
    let best = null;
    let bestScore = -1;
    for (let r = 3; r <= maxR; r++) {
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
          const x = plaza.centerX + dx;
          const y = plaza.centerY + dy;
          if (!scene.construction.checkPlacement(type, x, y).ok) continue;
          const p = world.countPastureNear(x + Math.floor(w / 2), y + Math.floor(h / 2), radius);
          const score = p * 100 - r;
          if (score > bestScore) {
            bestScore = score;
            best = { x, y };
          }
        }
      }
      if (best && bestScore >= 2000) break; // yeterince bol otlak (20+ karo) bulundu
    }
    return best;
  };
  // İsteğe bağlı yapılar: kaçıncı kopyasından itibaren (kurulamıyorsa sıra beklemeden atlanır)
  const OPTIONAL = { academy: 1, harbor: 1, ironMine: 1, mill: 2, cherryTree: 1, gazebo: 1, marbleArch: 1, flowerFence: 1, well: 1, guardTower: 1, silo: 1, courthouse: 1 };

  /** Karar politikası: kasabanın yararına olan ve gücü yeten seçenek. */
  const PREFER = {
    refugees: ['recruit', 'feed', 'decline'],
    bards: ['fair', 'show', 'decline'],
    storm: ['fortifyStone', 'fortifyIron', 'risk'],
    wolves: ['fence', 'dogs', 'risk'],
    expedition: ['bigParty', 'scout', 'ignore'],
  };
  window.__midLog = []; // (30.4b) karar günlüğü: { day, id, midgame, option }
  // (32.1) suç günlüğü (yalnızca dinler): { day, crime, caught, motive, guard }
  window.__crimeLog = [];
  // (32.1) 08:00'deki risk toplamından beklenen suç: yuva başına min(0,85, toplam) (ölçüm için; oyunu etkilemez)
  window.__crimeExpect = { sum: 0, days: 0, maxRisk: 0, planned: 0, dropped: 0, started: 0, hours: {} };
  game.events.on('crime:planned', ({ plan }) => { window.__crimeExpect.planned++; const h = Math.floor((plan.at % 1440) / 60); window.__crimeExpect.hours[h] = (window.__crimeExpect.hours[h] ?? 0) + 1; });
  game.events.on('crime:dropped', () => window.__crimeExpect.dropped++);
  // tanı (--crime-diag): planı vakti gelmiş sakinin her kararı (yalnızca okur; kararı değiştirmez)
  if (window.__crimeDiag) {
    const brain = game.scenes.current.behavior.brain;
    const decide = brain.decide.bind(brain);
    window.__crimeExpect.decisions = {};
    const pc = brain.planCrime.bind(brain);
    window.__crimeExpect.nulls = {};
    brain.planCrime = (ch, hour) => {
      const p = ch.crimePlan;
      const r = pc(ch, hour);
      if (!r && p) {
        const w = game.scenes.current.world;
        const s = game.state;
        let why = 'time';
        if (s.totalMinutes >= p.at && s.totalMinutes <= p.until) {
          if (p.victimId !== undefined) { const v = w.getCharacter(p.victimId); why = !v ? 'novictim' : v.away ? 'away' : v.insideBuildingId ? 'inside' : 'victimPath'; }
          else { const b = w.getBuilding(p.buildingId); why = !b?.functional ? 'nobuilding' : !w.getSpots(b).length ? 'nodoors' : 'path'; }
          why = `${p.crime}:${why}`;
        }
        window.__crimeExpect.nulls[why] = (window.__crimeExpect.nulls[why] ?? 0) + 1;
      }
      return r;
    };
    brain.decide = (ch, hour) => {
      const p = ch.crimePlan;
      const due = p && game.state.totalMinutes >= p.at && game.state.totalMinutes <= p.until;
      const ready = due ? window.__justiceMod.crimeReady(game.state, ch, hour) : null;
      const plan = decide(ch, hour);
      if (due) { const key = `${plan?.activity ?? 'null'}${ready ? '' : '!r'}${plan?.onBreak ? '~b' : ''}`; window.__crimeExpect.decisions[key] = (window.__crimeExpect.decisions[key] ?? 0) + 1; }
      return plan;
    };
  }
  // tanı: planı vakti gelmiş sakin o saat ne yapıyor
  window.__crimeExpect.busy = {};
  game.events.on('time:hour', () => {
    const s = game.state;
    for (const x of s.characters) if (x.crimePlan && s.totalMinutes >= x.crimePlan.at) { const k = x.task?.activity ?? 'none'; window.__crimeExpect.busy[k] = (window.__crimeExpect.busy[k] ?? 0) + 1; }
  });
  game.events.on('time:hour', (h) => {
    const Jm = window.__justiceMod;
    if (h !== 8 || !Jm?.justiceActive(game.state)) return;
    const s = game.state;
    const risks = s.characters.filter((x) => Jm.crimeCandidate(s, x)).map((x) => Jm.crimeRisk(s, x)).sort((p, q) => q - p);
    let total = risks.reduce((p, q) => p + q, 0);
    let e = 0;
    for (let i = 0; i < Jm.slotsFor(s); i++) {
      e += Math.min(0.85, total);
      total -= risks[i] ?? 0;
    }
    window.__crimeExpect.sum += e;
    window.__crimeExpect.days += 1;
    window.__crimeExpect.maxRisk = Math.max(window.__crimeExpect.maxRisk, risks.reduce((p, q) => p + q, 0));
  });
  // (32.6a) suçlunun eğitim seviyesi (0/1/2, öğrenci 's') ve kulüp durumu (0 yok / 1 üye / 2 etkin üye), saraydan önce mi; maruziyet:
  // her gün dönümünde suç adayı sakin-gün sayısı aynı gruplarla (C3: sakin başına suç). Yalnızca okur.
  const eduOf = (c) => (c?.higherStudy ? 's' : c?.graduate ? 2 : c?.educated ? 1 : 0);
  const clubOf = (c) => (!c?.club ? 0 : window.__clubsMod?.isActiveMember(game.state, c) ? 2 : 1);
  window.__crimeExpose = { edu: {}, club: {}, cross: {} };
  game.events.on('time:newDay', () => {
    const s = game.state;
    const X0 = window.__crimeExpose;
    if (window.__justiceMod.isFamine(s)) X0.famineDays = (X0.famineDays ?? 0) + 1; // (32.6a) kıtlık günleri (gün dönümünde)
    for (const c of s.characters) {
      if (!window.__justiceMod.crimeCandidate(s, c)) continue;
      const f = window.__justiceMod.riskFactors(s, c);
      X0.hungerSum = (X0.hungerSum ?? 0) + f.hunger;
      X0.n = (X0.n ?? 0) + 1;
      // (32.6a) C3: beklenen risk (saf crimeRisk) eğitim / kulüp grubuna ve yaşam evresine göre: gürültüsüz karşılaştırma
      const rk = window.__justiceMod.crimeRisk(s, c, f);
      const gk = `${eduOf(c)}/${clubOf(c)}/${c.lifeStage}`;
      (X0.risk ??= {})[gk] = [((X0.risk[gk]?.[0]) ?? 0) + rk, ((X0.risk[gk]?.[1]) ?? 0) + 1];
      const X = window.__crimeExpose;
      const e = eduOf(c);
      const k = clubOf(c);
      X.edu[e] = (X.edu[e] ?? 0) + 1;
      X.club[k] = (X.club[k] ?? 0) + 1;
      X.cross[`${e}/${k}`] = (X.cross[`${e}/${k}`] ?? 0) + 1;
    }
  });
  game.events.on('crime:noOption', ({ motive }) => { const X = (window.__crimeExpect.noOption ??= {}); X[motive] = (X[motive] ?? 0) + 1; });
  game.events.on('crime:recorded', ({ kase, caught }) => {
    const c = game.state.characters.find((x) => x.id === kase.offenderId);
    const court = game.state.buildings.some((b) => b.type === 'courthouse' && b.functional);
    window.__crimeLog.push({ day: kase.day, crime: kase.crime, caught, motive: kase.motive, guard: kase.witnessIsGuard, amount: kase.stolen?.amount ?? 0, coins: Boolean(kase.stolen?.coins), edu: eduOf(c), club: clubOf(c), court });
  });
  // (32.2) Hâkim politikası: saraydaki açık davaya saat başında karar ('ui:courtVerdict', oyuncu gibi). Novice'in zarı sayfa içi ayrı
  // üreteçten (oyunun üreteçlerine dokunmaz). Ölçüm: impunity zirvesi, karar süreleri.
  window.__court = { imp: [], impMax: 1, decided: 0, waitH: 0, byJudge: {} };
  game.events.on('building:completed', (b) => { if (b?.type === 'courthouse' && window.__courtDay === undefined) window.__courtDay = game.state.time.day; });
  window.__court.feedback = 0;
  window.__court.trustFx = 0;
  game.events.on('pulse:feedback', (fb) => { if (String(fb?.reason ?? '').startsWith('verdict:') || fb?.reason === 'verdict') window.__court.feedback += 1; });
  game.events.on('court:verdict', ({ kase }) => { window.__court.trustFx += kase?.verdict?.effects?.trust ?? 0; });
  game.events.on('court:stale', ({ kase }) => { window.__court.trustFx += kase?.verdict?.effects?.trust ?? 0; });
  game.events.on('court:revealed', () => { window.__court.revealedLog = (window.__court.revealedLog ?? 0) + 1; });
  {
    let x = (Number(game.state.seed) * 2654435761 + 97) >>> 0 || 1;
    const nrand = () => { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; return x / 4294967296; };
    game.events.on('time:hour', () => {
      const s = game.state;
      const J = window.__justiceMod;
      const Dj = window.__justiceData;
      if (!J || !Dj || !J.courtOf(s) || passive) return;
      const imp = J.impunityFactor(s);
      window.__court.impMax = Math.max(window.__court.impMax, imp);
      if (window.__judge === 'none') return; // (32.6a) davalara hiç bakmayan hâkim: bütün davalar süresi dolup sürüncemede kalır
      for (const k of [...(s.justice?.cases ?? [])]) {
        if (!k.court || s.justice.cases.indexOf(k) < 0) continue;
        const age = s.totalMinutes - k.minute;
        if (age < (window.__judge === 'novice' ? 360 : 60)) continue;
        const rs = J.restitutionStatus(s, k).possible;
        const want = J.deserved(k, s, { restitution: rs && window.__judge !== 'lenient' });
        const keys = Dj.SENTENCE_KEYS;
        const nearest = (target) => keys.reduce((best, key) => (Math.abs(Dj.SENTENCES[key].harsh - target) < Math.abs(Dj.SENTENCES[best].harsh - target) - 1e-9 ? key : best), keys[0]);
        let sentence;
        let restitution = rs;
        if (window.__judge === 'harsh') sentence = nearest(want + 1.5);
        else if (window.__judge === 'lenient') { sentence = want >= 2 ? 'warning' : 'pardon'; restitution = false; }
        else if (window.__judge === 'novice') {
          const w = keys.map((key) => [key, key === 'exile' ? 0.05 : 1]);
          let r = nrand() * w.reduce((a, [, v]) => a + v, 0);
          sentence = w.find(([, v]) => (r -= v) < 0)?.[0] ?? 'warning';
          restitution = rs && nrand() < 0.5;
        } else sentence = nearest(want);
        game.events.emit('ui:courtVerdict', { caseId: k.id, sentence, restitution });
        window.__court.decided += 1;
        window.__court.waitH += age / 60;
        window.__court.byJudge[sentence] = (window.__court.byJudge[sentence] ?? 0) + 1;
      }
    });
  }
  game.events.on('dilemma:resolved', ({ id, option, dilemma }) => window.__midLog.push({ day: game.state.time.day, id, midgame: Boolean(dilemma?.midgame), option: option.id }));
  window.__decide = () => {
    const scene = game.scenes.current;
    const active = game.state.dilemma.active;
    // (57.1) Meydanda bekleyen komşu dinlenir; penceresinde sırayla farklı seçenek denenir
    if (!active && !passive && scene.troubles?.m?.arrived && scene.troubles.holding) game.events.emit('ui:talkTrouble');
    if (!active || passive) return;
    const system = scene.dilemmas;
    if (active.kind === 'trouble') {
      const open = (active.options ?? []).filter((o) => o.ok);
      game.events.emit('ui:chooseDilemma', { optionId: open[game.state.time.day % open.length]?.id ?? active.defaultId });
      return;
    }
    // (16. aşama) Macera: kafileyle riski en çok %15 olan ganimetli yollardan en değerlisi (bulgusu çok olan), yoksa
    // güvenli kamp. Kazasız geçen riskli yollar (usta + alet) önce gelir.
    if (active.kind === 'adventure' && window.__profile === 'novice') {
      game.events.emit('ui:chooseDilemma', { optionId: active.defaultId });
      return;
    }
    if (active.kind === 'adventure') {
      const X = window.__exploration;
      const scen = window.__adventures[active.id];
      const members = (game.state.dilemma.expedition?.members ?? []).map((id) => scene.world.getCharacter(id)).filter(Boolean);
      const value = (o) => (o.finds ?? []).reduce((a, f) => a + f.chance, 0) + Object.keys(o.loot ?? {}).length * 0.1;
      const options = scen.options
        .map((o) => ({ o, risk: X.optionRisk(members, o).chance }))
        .filter((x) => x.risk <= 0.15)
        .sort((a, b) => value(b.o) - value(a.o) || a.risk - b.risk);
      const pick = options[0]?.o ?? scen.options.find((o) => o.default);
      window.__stats.adventureChoices = window.__stats.adventureChoices ?? {};
      const key = `${pick.risk ? (options[0].risk === 0 ? 'güvenli-riskli' : 'riskli') : 'kamp/güvenli'}`;
      window.__stats.adventureChoices[key] = (window.__stats.adventureChoices[key] ?? 0) + 1;
      game.events.emit('ui:chooseDilemma', { optionId: pick.id });
      return;
    }
    // (40.6) Hikâye zinciri bölümleri: arc tanımını DilemmaSystem'den oku, karşılanabilir ilk olumlu seçeneği seç (rastgelelik yok)
    if (active.kind === 'arc') {
      if (window.__profile === 'novice') {
        game.events.emit('ui:chooseDilemma', { optionId: active.defaultId });
        return;
      }
      const def = system.definitionFor?.(active);
      const opts = def?.options ?? [];
      const upkeepRes = (window.__upkeep?.dailyUpkeep?.(game.state)?.gold ?? 0) * 3;
      const affordable = (o) => {
        if (!system.optionStatus(o).ok) return false;
        const gCost = o.cost?.gold ?? 0;
        if (gCost > 0 && (game.state.resources.gold ?? 0) - gCost < upkeepRes) return false;
        return true;
      };
      const pick = opts.find(affordable) ?? opts.find((o) => system.optionStatus(o).ok) ?? { id: active.defaultId };
      game.events.emit('ui:chooseDilemma', { optionId: pick.id });
      return;
    }
    const def = window.__dilemmaDefs?.[active.id];
    // (30.6) acemi: her zaman varsayılan seçenek
    if (window.__profile === 'novice') {
      game.events.emit('ui:chooseDilemma', { optionId: active.defaultId });
      return;
    }
    // (30.4b) yeni kartlar: otopilot varsayılan ("orta yol") seçeneği seçer; uygulanamıyorsa DilemmaSystem'in varsayılanı
    if (def?.midgame) {
      game.events.emit('ui:chooseDilemma', { optionId: active.defaultId });
      return;
    }
    for (const id of PREFER[active.id] ?? []) {
      const option = def?.options.find((o) => o.id === id);
      if (option && system.optionStatus(option).ok) {
        game.events.emit('ui:chooseDilemma', { optionId: id });
        return;
      }
    }
  };


  // (18. aşama) İmar ve peyzaj otopilotu
  window.__landscapeStats = { pathTiles: 0, cobbleTiles: 0, plazaTiles: 0, linked: 0, onRoad: 0, walked: 0, decor: {} };
  game.events.on('terrain:painted', ({ type }) => {
    if (type === 'path') window.__landscapeStats.pathTiles++;
    if (type === 'stonePath') window.__landscapeStats.cobbleTiles++;
    if (type === 'plazaTile') window.__landscapeStats.plazaTiles++;
  });
  const linked = new Set();
  const ROADS = new Set(['path', 'cobble', 'plaza', 'bridge']);
  const DECOR_PLAN = [
    { type: 'signpost', count: 1, tier: 1, wood: 20 },
    { type: 'planter', count: 4, tier: 1, wood: 30 },
    { type: 'parkBench', count: 2, tier: 2, wood: 40 },
    { type: 'oakTree', count: 2, tier: 2, wood: 40 },
    { type: 'birchTree', count: 2, tier: 2, wood: 40 },
    { type: 'pineTree', count: 2, tier: 2, wood: 40 },
    { type: 'ironLantern', count: 3, tier: 3, wood: 30 },
    { type: 'lantern', count: 2, tier: 2, wood: 40 },
    { type: 'signpost', count: 2, tier: 3, wood: 40 },
  ];
  /** Bir karodan en yakın yol karosuna en kısa yürünebilir rota (BFS, en çok 30 adım); rota üzerindeki doğal zemin. */
  const routeToRoad = (world, sx, sy) => {
    const map = world.map;
    const key = (x, y) => map.index(x, y); // (34.1) dünya kökeni eksi olabilir
    const prev = new Map([[key(sx, sy), null]]);
    const queue = [[sx, sy, 0]];
    while (queue.length) {
      const [x, y, d] = queue.shift();
      if (ROADS.has(map.get(x, y)) && (x !== sx || y !== sy)) {
        const tiles = [];
        let k = prev.get(key(x, y));
        while (k !== null && k !== undefined) {
          tiles.push(map.coordOf(k));
          k = prev.get(k);
        }
        return tiles;
      }
      if (ROADS.has(map.get(x, y))) return [];
      if (d >= 30) continue;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx;
        const ny = y + dy;
        if (!map.inBounds(nx, ny) || prev.has(key(nx, ny)) || !map.isWalkable(nx, ny)) continue;
        prev.set(key(nx, ny), key(x, y));
        queue.push([nx, ny, d + 1]);
      }
    }
    return null;
  };
  window.__imar = (scene, s, res) => {
    const world = scene.world;
    const map = world.map;
    const L = window.__landscapeStats;
    // Yürüyenlerin rotalarının ne kadarı yollardan geçiyor?
    for (const c of s.characters) {
      if (!c.visible || !c.waypoints) continue;
      for (const p of c.remainingWaypoints()) {
        const tx = Math.floor(p.x / 16);
        const ty = Math.floor(p.y / 16);
        L.walked++;
        if (ROADS.has(map.get(tx, ty))) L.onRoad++;
      }
    }
    if (s.time.hour !== 9 && s.time.hour !== 14) return;
    // 1) Kapıları yola bağla (yapı başına bir kez; odun yedekte kalsın)
    let painted = 0;
    for (const b of world.getCompleted()) {
      if (linked.has(b.id) || painted >= 12 || res.wood < 30) continue;
      const def = b.definition;
      if (def.spots === 'none' || !def.buildable || def.size.w * def.size.h < 2) continue;
      const doors = world.getSpots(b);
      if (!doors.length) continue;
      const d = doors[0];
      const route = routeToRoad(world, d.x, d.y);
      linked.add(b.id);
      if (!route) continue;
      for (const t of [{ x: d.x, y: d.y }, ...route]) {
        if (painted >= 12 || res.wood < 25) break;
        if (scene.construction.checkPaint('path', t.x, t.y).ok && scene.construction.paintTile('path', t.x, t.y).ok) painted++;
      }
      L.linked++;
    }
    if (painted) world.refreshStaticData();
    // 2) Taş bolken meydana yakın patikaları parke taşa çevir (günde en çok 8 karo)
    if (res.stone > 80) {
      const plaza = world.landmarks.plaza;
      let paved = 0;
      for (let r = 1; r < 14 && paved < 8; r++) {
        for (let dy = -r; dy <= r && paved < 8; dy++) {
          for (let dx = -r; dx <= r && paved < 8; dx++) {
            if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
            const x = plaza.centerX + dx;
            const y = plaza.centerY + dy;
            if (map.get(x, y) === 'path' && scene.construction.checkPaint('stonePath', x, y).ok && scene.construction.paintTile('stonePath', x, y).ok) paved++;
          }
        }
      }
      if (paved) world.refreshStaticData();
    }
    // 3) Sokak eşyaları ve süs ağaçları (sırayla; her çağrıda en çok bir tane)
    const have = (t) => s.buildings.filter((b) => b.type === t).length;
    const upkeepRes = (window.__upkeep?.dailyUpkeep?.(s)?.gold ?? 0) * 3;
    const planned = {};
    for (const item of DECOR_PLAN) {
      planned[item.type] = (planned[item.type] ?? 0) + item.count;
      if (have(item.type) >= planned[item.type] || s.town.tier < item.tier || res.wood < item.wood) continue;
      const dCost = window.__buildings[item.type].cost;
      if (!scene.economy.canAfford(dCost)) continue;
      if ((dCost?.gold ?? 0) > 0 && res.gold - dCost.gold < upkeepRes) continue;
      const spot = sim.findSpot(item.type, 14);
      if (spot && scene.construction.placeSite(item.type, spot.x, spot.y, { quiet: true }).ok) {
        L.decor[item.type] = (L.decor[item.type] ?? 0) + 1;
        break;
      }
    }
    // 4) Bir bahçenin üst kenarına ahşap çit (bir kez; yerleşim kuralı geçitleri kapatmayı engeller)
    if (!window.__fenced && s.town.tier >= 2 && res.wood > 60) {
      const garden = world.getCompleted('garden')[0];
      if (garden) {
        window.__fenced = true;
        const { w } = garden.definition.size;
        for (let x = garden.tileX - 1; x <= garden.tileX + w; x++) {
          if (scene.construction.checkPlacement('woodFence', x, garden.tileY - 1).ok) {
            scene.construction.placeSite('woodFence', x, garden.tileY - 1, { quiet: true });
            L.decor.woodFence = (L.decor.woodFence ?? 0) + 1;
          }
        }
      }
    }
  };

  // Bekçi saat buçuğunda örnek alır (runHours'un ikinci işlevi): saat başındaki otopilot eylemleri ve görev
  // geçişleri örneğe "görevsiz sakin" olarak yansımasın
  window.__sample = () => window.__monitor.sample();

  window.__autopilot = () => {
    const s = game.state;
    const scene = game.scenes.current;
    const world = scene.world;
    const map = world.map;
    const plaza = world.landmarks.plaza;
    const cx = plaza.centerX;
    const cy = plaza.centerY;
    const res = s.resources;
    window.__decide();
    // (34.2) Parsel: nüfus sınırına 2 kişi kalınca ya da yer bulunamadığında; altın fiyatın 3 katından fazlaysa en ucuz alınabilir parseli al
    if (!window.__noParcels) {
      const limit = window.__town.immigrationLimit(s);
      const noSpot = Number.isFinite(window.sim.noSpotDay) && window.sim.noSpotDay >= s.time.day - 1;
      if (window.__lifeStages.activePopulation(s) >= limit - 2 || noSpot) {
        const pick = scene.parcelSystem.buyable()[0];
        if (pick && s.resources.gold > pick.price * 3 && scene.parcelSystem.buy(pick.parcel.id).ok) {
          window.__stats.parcelsBought = (window.__stats.parcelsBought ?? 0) + 1;
          (window.__stats.parcelLog ??= []).push(`G${s.time.day} ${pick.parcel.name} ${pick.price}`);
          window.sim.noSpotDay = null;
        }
      }
    }
    // (30.3) --famine [gün=5] : kıtlık senaryosu. O günden sonra bütün bahçeler (şantiyeleri de) her saat yıkılır; Nabız ve kiler ölçülür
    if (window.__famine && s.time.day >= window.__famine) {
      for (const b of [...s.buildings]) if (b.type === 'garden') scene.construction.demolish(b, { quiet: true });
    }
    // (29.10b) careless: Standart Vergi, dilekçelerin yarısı (sırayla bir kabul, bir ret) reddedilir, kıtlıkta dağıtım / taziye / armağan yok.
    // repent: 20. güne kadar tyrant, sonra benevolent.
    // (30.3) repent2: ilk isyan başlayana kadar tyrant, isyan başladığı an benevolent (isyan 30. güne kadar çıkmazsa 30. günde geçer)
    if (window.__profile === 'repent2' && window.__weightStats.switchDay === null && (s.trust.revolt || s.time.day >= 30)) {
      window.__weightStats.switchDay = s.time.day;
      window.__weightStats.switchPop = s.characters.length;
    }
    const profile = window.__profile === 'repent' ? (s.time.day < 20 ? 'tyrant' : 'benevolent') : window.__profile === 'repent2' ? (window.__weightStats.switchDay === null ? 'tyrant' : 'benevolent') : window.__profile; // (29.10) yönetim senaryosu
    window.__stats.minWelfare = Math.min(window.__stats.minWelfare, s.town.welfare ?? 100);
    // (21. aşama) Vatandaş dilekçeleri ve Yönetim Güveni
    {
      const PT = window.__petitions;
      for (const p of [...s.petitions.list]) {
        // (30.6) acemi: dilekçelerin yarısı karşılanır (sırayla), yarısı reddedilir
        if (profile === 'novice') {
          window.__novPet = (window.__novPet ?? 0) + 1;
          if (window.__novPet % 2 === 0) { game.events.emit('ui:rejectPetition', { id: p.id }); continue; }
          const g = PT.grantStatus(s, p, s.equipment.sturdyTool ?? 0);
          if (g.available && g.ok) game.events.emit('ui:grantPetition', { id: p.id });
          else if (p.status !== 'accepted') game.events.emit('ui:acceptPetition', { id: p.id });
          continue;
        }
        // (29.10) tyrant: bütün dilekçeler reddedilir
        if (profile === 'tyrant') {
          game.events.emit('ui:rejectPetition', { id: p.id });
          continue;
        }
        if (profile === 'careless' && p.status !== 'accepted') {
          window.__carelessN = (window.__carelessN ?? 0) + 1;
          if (window.__carelessN % 2 === 0) {
            game.events.emit('ui:rejectPetition', { id: p.id });
            continue;
          }
        }
        const grant = PT.grantStatus(s, p, s.equipment.sturdyTool ?? 0);
        const spare = p.kind !== 'tool' || (s.equipment.sturdyTool ?? 0) > 0 || (res.iron >= 12 && res.wood >= 30);
        if (grant.available && grant.ok && spare) {
          game.events.emit('ui:grantPetition', { id: p.id });
          if (!s.petitions.list.includes(p)) continue;
        }
        if (p.status !== 'accepted') game.events.emit('ui:acceptPetition', { id: p.id });
        if (p.kind === 'stock' && s.time.hour >= 6 && s.time.hour < 18) {
          if (res.wood < p.target.wood && scene.jobs.jobs.filter((j) => j.type === 'chop').length < 6) {
            let made = 0;
            for (let r = 2; r < 26 && made < 3; r++) {
              for (let dy = -r; dy <= r && made < 3; dy++) {
                for (let dx = -r; dx <= r && made < 3; dx++) {
                  if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
                  const x = cx + dx;
                  const y = cy + dy;
                  if (!['oak', 'pine'].includes(map.getObject(x, y)) || !world.getApproachSpots(x, y).length) continue;
                  if (scene.jobs.designate(x, y)) made++;
                }
              }
            }
          }
        }
      }
      // (22. aşama) İç vergi: güven düştükçe hafiflet, toparlanınca Standart'a dön (30.6: acemi vergiye ve fermana dokunmaz)
      if (profile !== 'novice') {
        const CR = window.__crown;
        const t = s.trust.value;
        const want = profile === 'tyrant' ? 'heavy' : profile === 'careless' ? 'standard' : profile === 'benevolent' ? (t < 62 || res.gold >= 200 ? 'exempt' : 'low') : t < 40 ? 'exempt' : t < 62 ? 'low' : 'standard';
        if (s.tax.rate !== want && !((s.tax.lockedUntil ?? 0) > s.totalMinutes)) game.events.emit('ui:setTaxRate', { rate: want });
        const d = s.crown.decree;
        if (d && CR.decreeStatus(s, d).ok) {
          const margin = Object.entries(d.need ?? {}).every(([r, v]) => res[r] >= v + 25);
          if (margin || d.deadline - s.totalMinutes < 12 * 60) game.events.emit('ui:deliverDecree');
        }
        if (s.crown.statueRight && !s.buildings.some((b) => b.type === 'royalStatue') && res.stone >= 90 && res.gold >= 220) {
          const spot = sim.findSpot('royalStatue', 16);
          if (spot) scene.construction.placeSite('royalStatue', spot.x, spot.y);
        }
        // (32.4) Darülfünun: Gelişmiş Şehir'den sonra, bedeli payıyla (+20) yetince bir kez (Kraliyet Lütfu'ndan önce)
        {
          const def = window.__buildingsData?.BUILDINGS?.university;
          const lack = def ? Object.entries(def.cost).filter(([r, v]) => (res[r] ?? 0) < v + 20).map(([r]) => r) : [];
          if (def && s.town.tier >= def.requiresTier && !s.buildings.some((b) => b.type === 'university')) for (const r of lack) window.__uni.lack[r] = (window.__uni.lack[r] ?? 0) + 1;
          if (def && window.__allow32(s) && s.town.tier >= def.requiresTier && !s.buildings.some((b) => b.type === 'university') && !lack.length) {
            const spot = sim.findSpotNearHomes('university', 18) ?? sim.findSpot('university', 20); // (32.6a) konutlara yakın
            if (spot) scene.construction.placeSite('university', spot.x, spot.y);
            else window.__uni.noSpot = (window.__uni.noSpot ?? 0) + 1;
          }
        }
        // (32.5) Hobi evleri: Kasaba seviyesinde Kasaba Anıtı bittikten sonra, sırayla (Bahçecilik → Resim → Dikiş), aynı anda tek şantiye,
        // ikisi arasında en az 2 gün; bedeli payıyla (odun +40, taş +20, yün +5) yetince. --no-clubs: hiç kurulmaz.
        if (!window.__noClubs && window.__allow32(s) && window.__clubTypes && s.town.tier >= 3 && s.buildings.some((b) => b.type === 'monument' && b.functional)) {
          const CL = window.__clubStats;
          const types = window.__clubTypes.filter((t) => !s.buildings.some((b) => b.type === t));
          const busy = s.buildings.some((b) => b.underConstruction && window.__clubTypes.includes(b.type));
          const type = types[0];
          const def = type ? window.__buildingsData?.BUILDINGS?.[type] : null;
          const pad = { wood: 40, stone: 20, wool: 5 };
          if (def && !busy && s.time.day - (CL.lastPlaced ?? -9) >= 2 && Object.entries(def.cost).every(([r, v]) => (res[r] ?? 0) >= v + (pad[r] ?? 10))) {
            const near = sim.findSpotNearHomes(type, 18);
            const spot = (near && !nearPenaltySource(type, near.x, near.y) ? near : null) ?? cleanHomeSpot(type, 18); // (32.6a/40.6) konutlara yakın, maden dibi değil
            if (spot && scene.construction.placeSite(type, spot.x, spot.y)?.ok) CL.lastPlaced = s.time.day;
          }
        }
        // (32.3) Kraliyet Lütfu: açılan gizli yapıyı malı payıyla yetince kur (sıra: suçu düşüren çeşme, refah veren bahçe, arşiv);
        // aynı anda tek şantiye
        const RN = window.__renownMod;
        if (RN && window.__allow32(s) && !s.buildings.some((b) => b.underConstruction && ['peaceFountain', 'royalRoseGarden', 'royalArchive'].includes(b.type))) {
          for (const type of ['peaceFountain', 'royalRoseGarden', 'royalArchive']) {
            if (!RN.royalGranted(s, type) || s.buildings.some((b) => b.type === type)) continue;
            const cost = window.__buildingsData?.BUILDINGS?.[type]?.cost;
            if (!cost || !Object.entries(cost).every(([r, v]) => (res[r] ?? 0) >= v + (r === 'gears' ? 0 : 20))) continue;
            const spot = sim.findSpot(type, 18);
            if (spot && scene.construction.placeSite(type, spot.x, spot.y).ok) break;
          }
        }
      }
      // (23. aşama) Krizler: yangını söndür, hasarlıyı tamir et, haydut izine karşı püskürt / uzlaş
      if (!window.__noSafety) {
        const CRI = window.__crisis;
        // Sakinler kovalarla uğraşır; yangın yarıyı aşarsa oyuncu 30 altına "Acil Seferberlik" ilan eder (28.1)
        for (const b of s.buildings) if (b.isBurning && b.fireProgress >= 45 && !b.emergencyMuster && res.gold >= 30) game.events.emit('ui:emergencyMuster', { buildingId: b.id });
        // (28.1) Anında "Tamir Et" pahalıdır: önce ustalara bırak (fırtına hasarı için projeyi başlat); 24 saatten uzun beklerse acil tamir
        for (const b of s.buildings) {
          if (!b.damaged || b.isBurning || b.project) continue;
          if (b.damageKind === 'storm' || !b.damageKind) {
            const check = scene.construction.checkProject(b);
            if (check.ok) scene.construction.startProject(b);
          }
          if (Number.isFinite(b.damagedAt) && s.totalMinutes - b.damagedAt > 24 * 60) game.events.emit('ui:repairBuilding', { buildingId: b.id });
        }
        const raid = s.crisis.raid;
        if (raid) {
          const choice = CRI.defenseStatus(s).ok ? 'defend' : CRI.tributeStatus(s, raid.tribute).ok ? 'tribute' : 'caught';
          game.events.emit('ui:raidChoice', { choice });
          window.__stats.raidChoices = window.__stats.raidChoices ?? {};
          window.__stats.raidChoices[choice] = (window.__stats.raidChoices[choice] ?? 0) + 1;
        }
      }
      // (24. aşama) Ekim tercihi: gıda kritikse hepsi Buğday; silo varken ve besin bolken bir bahçe Keten, biri Şerbetçiotu
      if (!window.__noAgri && profile !== 'novice') {
        const GR = window.__granary;
        const A = (window.__stats.agri ??= { toGrain: 0, toFlax: 0, toHops: 0, critical: 0, fullBack: 0 });
        const gardens = world.getCompleted('garden').filter((b) => !b.damaged).sort((a, b) => a.id - b.id);
        const pop = Math.max(1, s.characters.length);
        const supply = window.__foodSupply(s);
        const setCrop = (b, crop, why) => {
          if (b.crop === crop) return;
          game.events.emit('ui:setCrop', { buildingId: b.id, crop });
          if (b.crop !== crop) return;
          if (crop === 'grain') A.toGrain++;
          else A[crop === 'flax' ? 'toFlax' : 'toHops']++;
          if (why) A[why]++;
        };
        if (supply < pop * 6) {
          if (gardens.some((b) => b.crop !== 'grain')) A.critical++;
          for (const b of gardens) setCrop(b, 'grain');
        } else {
          const silo = s.buildings.some((b) => b.type === 'silo' && b.functional);
          const loom = !window.__noLoomHint && s.buildings.some((b) => b.type === 'loom' && b.functional); // (43.1) tezgâh varsa silo beklemeden keten
          const ample = (silo || loom) && supply > pop * 10;
          const want = new Map();
          if (ample && gardens.length >= (loom ? 2 : 3)) want.set(gardens[gardens.length - 1], 'flax');
          if (ample && gardens.length >= 4) want.set(gardens[gardens.length - 2], 'hops');
          if (window.__sherbetHouse && s.buildings.some((b) => b.type === 'brewery' && b.functional) && gardens.length >= 2 && !want.has(gardens[0])) want.set(gardens[0], 'hops'); // (43.1) --sherbet-house
          for (const b of gardens) {
            const crop = want.get(b);
            const room = crop && res[crop] < GR.storageLimit(s, crop) * 0.9;
            if (crop && room) setCrop(b, crop);
            else if (b.crop !== 'grain' && (!crop || !room)) setCrop(b, 'grain', crop ? 'fullBack' : null);
          }
        }
        // (35.8) Büyük Tarla: ilk ekim sebze, sonra sıradaki ekimi dönüşümlü seç (sebze <-> arpa)
        const fInit = (window.__fieldInit ??= {});
        for (const b of world.getCompleted('field')) {
          if (!b.field || b.damaged) continue;
          if (!fInit[b.id] && b.field.stage === 'fallow' && !b.field.crop) {
            fInit[b.id] = true;
            if (b.field.next !== 'vegetables') game.events.emit('ui:setFieldCrop', { buildingId: b.id, crop: 'vegetables' });
          } else if (b.field.crop === 'vegetables' && b.field.next !== 'barley') {
            game.events.emit('ui:setFieldCrop', { buildingId: b.id, crop: 'barley' });
          } else if (b.field.crop === 'barley' && b.field.next !== 'vegetables') {
            game.events.emit('ui:setFieldCrop', { buildingId: b.id, crop: 'vegetables' });
          }
        }
      }
      // (24.3 / 35.8) Dış ticaret: rezervleri ve kiler güvencesini koruyarak ihracat (yöresel sözleşmeler dahil), altın bolken kritik hammaddeyi ithal et
      if (!window.__noAgri && profile !== 'novice' && s.tradePost?.ship && window.__tradePost.shipDocked(s)) {
        const TPm = window.__tradePost;
        const X = (window.__stats.trade ??= { contracts: 0, gold: 0, imports: 0, held: 0 });
        const pop = Math.max(1, s.characters.length);
        const RESERVE = { cloth: 10, sherbet: 5, wool: 30 };
        s.tradePost.ship.contracts.forEach((c, i) => {
          if (c.done || !TPm.contractStatus(s, i).ok) return;
          const regional = Boolean(window.__contracts?.[c.resource]?.regional);
          const value = window.__resources?.[c.resource]?.foodValue ?? 0;
          const keep = value > 0
            ? window.__foodSupply(s) - c.qty * value >= pop * (regional ? 8 : 12)
            : res[c.resource] - c.qty >= (regional ? 0 : (RESERVE[c.resource] ?? 0));
          if (!keep) {
            X.held++;
            return;
          }
          const gold = TPm.contractStatus(s, i).gold;
          game.events.emit('ui:completeContract', { index: i });
          if (c.done) {
            X.contracts++;
            X.gold += gold;
          }
        });
        const upkeepRes = (window.__upkeep?.dailyUpkeep?.(s)?.gold ?? 0) * 3;
        const reserveGold = 400 + (s.crown.notice ? s.crown.notice.amount : 0) + upkeepRes;
        const LOW = { wood: 60, stone: 50, iron: 20 };
        for (const kind of ['wood', 'stone', 'iron']) {
          if (res[kind] < LOW[kind] && res.gold >= reserveGold && TPm.importStatus(s, kind).ok) {
            game.events.emit('ui:importPackage', { kind });
            X.imports++;
          }
        }
      }
      // Güven düşerse (ya da isyan çıkarsa) acil dağıtım
      const T = window.__trust;
      if (profile !== 'tyrant' && profile !== 'careless' && profile !== 'novice' && !(window.__famine && s.time.day >= window.__famine) && (s.trust.revolt || s.trust.value < 40)) {
        for (const kind of ['food', 'gold']) if (T.reliefStatus(s, kind).ok) game.events.emit('ui:relief', { kind });
      }
      // (29.10) benevolent: her törende Taziye Sofrası, her özel günde (altın yetiyorsa) armağan
      if (profile === 'benevolent') {
        const RI = window.__ritesMod;
        if (s.rites?.active && !s.rites.active.condolence && RI.condolenceStatus(s, window.__foodSupply(s)).ok) game.events.emit('ui:condolence');
        for (const c of s.characters) {
          if (c.specialDay?.day === s.time.day && !c.specialDay.gifted && RI.giftStatus(s, c).ok && res.gold >= 60) game.events.emit('ui:giftSpecialDay', { id: c.id });
        }
      }
    }
    if (s.time.hour < 6 || s.time.hour >= 18) return;

    // Toplama emirleri
    const pending = (type) => scene.jobs.jobs.filter((j) => j.type === type).length;
    const designateNear = (objects, count) => {
      let made = 0;
      for (let r = 2; r < 26 && made < count; r++) {
        for (let dy = -r; dy <= r && made < count; dy++) {
          for (let dx = -r; dx <= r && made < count; dx++) {
            if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
            const x = cx + dx;
            const y = cy + dy;
            if (!objects.includes(map.getObject(x, y)) || !world.getApproachSpots(x, y).length) continue;
            if (scene.jobs.designate(x, y)) made++;
          }
        }
      }
    };
    // (42.0) sonbahar (ve yazın son günü): kış odunu biriktirme; eski "gün % 16" yerine takvimden
    const season = window.__seasons.getSeason(s.time.day);
    const autumn = season.key === 'autumn' || (season.key === 'summer' && season.dayOfSeason === season.daysInSeason);
    const wantHarbor = profile !== 'novice' && s.town.tier >= 3 && s.buildings.some((b) => b.type === 'townHall') && !s.buildings.some((b) => b.type === 'harbor') && !window.__noHarborSpot;
    if (res.wood < (wantHarbor ? 140 : autumn ? 90 : 45) && pending('chop') < 4) designateNear(['oak', 'pine'], 4);
    if (res.stone < (wantHarbor ? 90 : 35) && pending('mine') < 3) designateNear(['rock'], 2);
    // (30.3) kıtlık senaryosunda oyuncu kıtlığa tepki vermez: toplama emri yok
    if (res.food < 25 && pending('forage') < 3 && !(window.__famine && s.time.day >= window.__famine)) {
      for (const bush of world.getBuildingsOfType('berryBush')) {
        if (pending('forage') >= 3) break;
        if (bush.berries > 0 && Math.hypot(bush.tileX - cx, bush.tileY - cy) < 22) scene.jobs.designate(bush.tileX, bush.tileY);
      }
    }

    // Fırtına hasarı: hemen onar; stok bolken kadim harabeleri de onar
    for (const b of s.buildings.filter((x) => x.damaged && !x.project)) scene.construction.startProject(b);
    if (res.wood > 90 && res.stone > 90) {
      const ruin = s.buildings.find((x) => x.ruined && !x.project);
      if (ruin) scene.construction.startProject(ruin);
    }

    // (30.6) acemi: ferman, araştırma, liman, kule, keşif, imar yok; yalnızca iki günde bir tek yapı kararı
    if (profile !== 'novice') {
    // (36.3) Kasaba seviyesinde limanı (Büyük Ticaret Limanı) kurabiliyorsa kursun (oyuncu gibi: kaynak yetince bekletmeden)
    if (wantHarbor && s.buildings.filter((b) => (b.underConstruction || b.project) && b.type !== 'wonder').length < 2) {
      const hCost = window.__buildings?.harbor?.cost;
      if (hCost && scene.economy.canAfford(hCost) && res.wood >= (hCost.wood ?? 0) + 10) {
        const spot = sim.findSpot('harbor', 45);
        if (spot) scene.construction.placeSite('harbor', spot.x, spot.y);
        else window.__noHarborSpot = true;
      }
    }
    // Belediye fermanları: stoklar dolunca
    const cap = s.storageCapacity;
    if (world.getCompleted('townHall').length) {
      if (res.wood > cap * 0.6 && res.stone > cap * 0.6 && res.iron > 60) game.events.emit('ui:civicProject', { id: 'storehouse' });
      // (28.4) doktrine bağlı fermanlar yalnızca kendi doktrini seçiliyse / seçilebiliyorsa (vadiye göre) ilan edilir
      const dc = s.doctrine.chosen;
      if (res.wool > 70 && res.iron > 70 && (dc === 'industry' || (dc === null && s.valley === 'windyGorge'))) game.events.emit('ui:civicProject', { id: 'craftGuild' });
      if (res.wool > 90 && res.iron > 60 && res.wood > 100 && (dc === 'commerce' || (dc === null && s.valley === 'ancientWeald'))) game.events.emit('ui:civicProject', { id: 'tradeCharter' });
      if (res.bread + res.food > 200 && res.wood > 100) game.events.emit('ui:civicProject', { id: 'grandFeast' });
    }

    // (12. aşama) Bilgelik Evi: kaynak yedekte kalacak kadar varsa sıradaki araştırma
    // (28.4) Doktrin vadiye göre seçilir (her vadide farklı yol denensin): Delta -> Tarım, Boğaz -> Sanayi, Orman -> Ticaret; kilitli olanlar atlanır
    const ORDERS = { fertileDelta: ['cropRotation', 'architecture', 'insulation', 'herbalism'], windyGorge: ['gears', 'architecture', 'insulation'], ancientWeald: ['tradeLaw', 'architecture', 'insulation'] };
    const ORDER = ORDERS[s.valley] ?? ['gears', 'architecture', 'insulation', 'herbalism'];
    if (scene.research.academies().length && !s.research.active) {
      // Sıradaki karşılanabilir araştırma (yedekte biraz kaynak kalsın)
      const id = ORDER.find((k) => !s.research.done[k] && window.__researchStatus(s, k, true).ok && Object.entries(window.__research[k].cost).every(([r, v]) => res[r] >= v + 25));
      if (id) game.events.emit('ui:startResearch', { id });
    }
    // Liman: fazlalık ihracatı açık. Harika için biriktirirken sınır yüksek (taş, demir ve yün kalsın), önce düşük (250),
    // harika bitince oyunun varsayılanı (400); (14. aşama) stok 400'ün çok üstüne çıkınca Büyük İhracat Seferi;
    // (36.3) sandık boşken değerli mallardan biri keep + 10'u geçince de ihracat sandığı hazırlanır.
    const wonder = s.buildings.find((b) => b.type === 'wonder');
    // (20. aşama) Ulu Saat Kulesi Kasaba seviyesinde ve 20 sakinle açılır: o andan itibaren biriktirilir
    const towerOpen = s.town.tier >= window.__wonder.requiresTier && s.characters.length >= window.__wonder.requiresPopulation;
    const saving = (towerOpen || wonder) && !wonder?.wonderComplete;
    const keepMap = window.__export?.crate?.keep ?? {};
    const hasValuableCrate = Object.entries(keepMap).some(([r, k]) => (res[r] ?? 0) > k + 10);
    for (const h of world.getCompleted('harbor')) {
      const threshold = saving ? 550 : wonder?.wonderComplete ? 400 : 250; // harika bitince oyunun varsayılan sınırı
      if (h.exportThreshold !== threshold) game.events.emit('ui:setExportThreshold', { buildingId: h.id, threshold });
      if (!h.crate && (hasValuableCrate || (!saving && (res.wool > 300 || res.iron > 300 || res.bread > 300)))) {
        game.events.emit('ui:prepareCrate', { buildingId: h.id });
      }
      // (14. aşama) Harika bitince (ya da --spend-hint) Büyük İhracat Seferi; (44 son ayar) yalnızca beklenen getiri bedelin en az 1,3 katıysa (stok yetmiyorsa çağırmaz)
      const H = window.__harbor;
      if ((wonder?.wonderComplete || window.__spendHint) && H.grandVoyageStatus(s).ok) {
        if (H.grandVoyageForecast(s).ratio >= 1.3) game.events.emit('ui:grandVoyage', { buildingId: h.id });
        else window.__grandSkip = (window.__grandSkip ?? 0) + 1; // stok yetmiyor: çağrılmadı (ölçümde gösterilir)
      }
    }
    // Ulu Saat Kulesi: açılınca kurulur, aşamalar kaynak (ve Kadim Dişli) yettikçe başlatılır
    if (towerOpen && !wonder && Object.entries(window.__wonder.cost).every(([r, v]) => res[r] >= v)) {
      const spot = sim.findSpot('wonder', 34);
      if (spot) scene.construction.placeSite('wonder', spot.x, spot.y);
    } else if (wonder && wonder.functional && !wonder.project && !wonder.wonderComplete) {
      const stage = window.__wonder.wonder.stages[wonder.wonderStage];
      if (Object.entries(stage.cost).every(([r, v]) => res[r] >= v)) scene.construction.startProject(wonder);
    }

    // (35.8) Yeni sofra ve yöresel üretim zinciri: Köy'de Büyük Tarla (sebze), Keçi Ağılı (kayalık yer varsa), Mandıra;
    // Kasaba'da Ticaret İskelesi, İnek Ahırı (otlaklı yer), Kasap, Meyve Bahçesi; Şehir yolunda Bağ + Şaraphane.
    // Kaynak eşiğiyle öteki yapıları geciktirmez; uygun yer bulunamazsa (keçi / bağ) sırayı bekletmez.
    if (!window.__noAgri) {
      const CHAIN = ['field', 'goatPen', 'dairy', 'tradingPost', 'cowBarn', 'butcher', 'orchard', 'vineyard', 'winery'];
      const has = (t) => s.buildings.some((b) => b.type === t);
      const activeSites = s.buildings.filter((b) => (b.underConstruction || b.project) && b.type !== 'wonder').length;
      const busyChain = s.buildings.some((b) => CHAIN.includes(b.type) && b.underConstruction);
      const pop = Math.max(1, s.characters.length);
      const noSpot = (window.__chainNoSpot ??= {});
      const canAffordPad = (type) => {
        const def = window.__buildings?.[type];
        if (!def || s.town.tier < (def.requiresTier ?? 1)) return false;
        const cost = def.cost ?? {};
        const wPad = type === 'tradingPost' ? 10 : (autumn ? 50 : 25);
        const sPad = type === 'tradingPost' ? 5 : 15;
        if ((res.wood ?? 0) < (cost.wood ?? 0) + wPad) return false;
        if ((res.stone ?? 0) < (cost.stone ?? 0) + sPad) return false;
        if (cost.iron && (res.iron ?? 0) < cost.iron + (type === 'tradingPost' ? 0 : 5)) return false;
        if (cost.food && ((res.food ?? 0) < cost.food + 25 || window.__foodSupply(s) < pop * 6 + cost.food)) return false;
        return true;
      };
      const pickSpot = (type) => {
        if (type === 'cowBarn') return pastureSpot('cowBarn', 34) ?? sim.findSpot('cowBarn', 34);
        if (type === 'goatPen' || type === 'vineyard') {
          if (noSpot[type] === s.time.day) return null;
          const sp = sim.findSpot(type, 45);
          if (!sp) noSpot[type] = s.time.day;
          return sp;
        }
        return synergySpot(type) ?? safetySpot(type) ?? sim.findSpot(type, 34);
      };
      if (!busyChain && activeSites < 2) {
        const order = [];
        // Köy (seviye 2+): değirmen yerleştirildikten sonra tarla, keçi ağılı, mandıra
        if (s.town.tier >= 2 && has('mill')) {
          if (!has('field')) order.push('field');
          if (!has('goatPen')) order.push('goatPen');
          if (!has('dairy') && has('goatPen')) order.push('dairy');
          if (window.__butcherEarly && !has('butcher') && has('sheepFarm')) order.push('butcher'); // (43.1) --butcher-early: Kasap sonbahar etinden önce (Köy'de) kurulur
        }
        // Kasaba (seviye 3+): önce Ticaret İskelesi (yöresel gemi takvimi başlasın); ardından Belediye Konağı ile birlikte İnek Ahırı, Mandıra, Kasap, Meyve Bahçesi, Bağ + Şaraphane
        if (s.town.tier >= 3) {
          if (!has('tradingPost')) order.push('tradingPost');
          else if (has('townHall')) {
            if (!has('cowBarn')) order.push('cowBarn');
            if (!has('dairy')) order.push('dairy');
            if (!has('butcher')) order.push('butcher');
            if (!has('orchard')) order.push('orchard');
            if (!has('vineyard')) order.push('vineyard');
            if (!has('winery') && has('vineyard')) order.push('winery');
          }
        }
        for (const type of order) {
          if (!canAffordPad(type)) continue;
          const spot = pickSpot(type);
          if (!spot) continue;
          const resPlace = scene.construction.placeSite(type, spot.x, spot.y);
          if (resPlace?.ok) break;
        }
      }
    }

    // (24. aşama) Ürün Silosu: kule bittikten sonra, kaynak bolken bahçelerin (ya da değirmenin) yanına
    if (!window.__noAgri && wonder?.wonderComplete && !s.buildings.some((b) => b.type === 'silo') && res.wood >= 90 && res.stone >= 70) {
      const spot = safetySpot('silo') ?? sim.findSpot('silo', 30);
      if (spot) scene.construction.placeSite('silo', spot.x, spot.y);
    }
    // (24.2) Katma değerli üretim: kule bitmiş, nüfus 22+ ve kiler rahatken dördüncü bahçe, Dokuma Tezgâhı ve Şerbethane (birer tane)
    if (!window.__noAgri && wonder?.wonderComplete && s.buildings.some((b) => b.type === 'silo' && b.functional) && s.characters.length >= 22 && window.__foodSupply(s) >= s.characters.length * 10) {
      const has = (t) => s.buildings.some((b) => b.type === t);
      const gardens = s.buildings.filter((b) => b.type === 'garden').length;
      const busyRefinery = s.buildings.some((b) => ['loom', 'brewery', 'garden'].includes(b.type) && b.underConstruction);
      const place = (type) => {
        const spot = safetySpot(type) ?? sim.findSpot(type, 30);
        if (spot) scene.construction.placeSite(type, spot.x, spot.y);
      };
      if (!busyRefinery) {
        if (!has('loom') && res.wood >= 90 && res.stone >= 60 && res.iron >= 30) place('loom');
        else if (!has('brewery') && res.wood >= 80 && res.stone >= 80) place('brewery');
        else if (has('brewery') && gardens < 4 && res.wood >= 60 && res.stone >= 30) place('garden');
        // (24.3) Ticaret İskelesi: tezgâh kurulduktan sonra, yolun ya da nehrin kenarına
        else if (has('loom') && !has('tradingPost') && res.wood >= 110 && res.stone >= 80 && res.iron >= 40) {
          const spot = sim.findSpot('tradingPost', 30);
          if (spot) scene.construction.placeSite('tradingPost', spot.x, spot.y);
        }
      }
    }
    // (43.1) Kasaba'da Refah kartı "sakinler giysi bekliyor" diyorsa Dokuma Tezgâhı (Kule ve silo beklemeden); --no-loom-hint: 43.0 otopilotu
    if (!window.__noAgri && !window.__noLoomHint && s.town.tier >= 3 && window.__lateGame?.townExpectation && !s.buildings.some((b) => b.type === 'loom')
      && window.__lateGame.townExpectation(s).hints?.length && !window.__lateGame.luxuryChecks(s).cloth
      && res.wood >= 90 && res.stone >= 60 && res.iron >= 20 && window.__foodSupply(s) >= s.characters.length * 8) {
      const spot = safetySpot('loom') ?? sim.findSpot('loom', 30);
      if (spot && scene.construction.placeSite('loom', spot.x, spot.y)?.ok) window.__loomHintDay ??= s.time.day;
    }
    // (43.1) --sherbet-house (yalnızca ölçüm, varsayılan kapalı): Kasaba'da Han varsa Şerbethane kur
    if (window.__sherbetHouse && s.town.tier >= 3 && s.buildings.some((b) => b.type === 'inn' && b.functional) && !s.buildings.some((b) => b.type === 'brewery')
      && res.wood >= 80 && res.stone >= 60 && window.__foodSupply(s) >= s.characters.length * 8) {
      const spot = safetySpot('brewery') ?? sim.findSpot('brewery', 30);
      if (spot && scene.construction.placeSite('brewery', spot.x, spot.y)?.ok) window.__brewDay ??= s.time.day;
    }
    // (25.2) Usta-Çırak: Ulu Saat Kulesi tamamlandıktan sonra (kule günleri değişmesin) her zanaat yapısının Çırak Kapısı'nı açar;
    // boştaki gençler ertesi sabah 07:00'de oraya çırak yazılır (gıda ve çekirdek iş gücü güvende değilse çıraklar işe koşar)
    if (!window.__noApprentice && wonder?.wonderComplete && s.apprenticeship) {
      for (const b of s.buildings) {
        if (b.functional && window.__appr.professionFor(b.type) && !s.apprenticeship.open.includes(b.id)) game.events.emit('ui:toggleApprenticeDoor', { buildingId: b.id });
      }
    }
    // (20. aşama) Altın Çağ: prestij peyzajı (bir Mermer Çeşme, iki Altın Çağ Feneri) ve tüccarın nadir malları
    // (40.6) Lüks/ferman/peyzaj harcamalarında hazinede günlük bakım toplamının en az ~3 katı rezerv bırakılır
    const upkeepReserve = (window.__upkeep?.dailyUpkeep?.(s)?.gold ?? 0) * 3;
    const levyReserve = (s.crown.notice ? s.crown.notice.amount + 300 : 0) + upkeepReserve;
    // (45.2, Bölüm 5) --spend-hint: Gelişmiş Şehir ve 3.+ kuşak ocak varken Ocak Çeşmesi diker (en çok 2; birikim sırasında isteğe bağlı altın harcamaları bekler)
    const HM = window.__hearthMonument;
    const eligMon = window.__spendHint && HM && s.town.tier >= 4 ? HM.eligibleHearths(s) : [];
    const monBuilt = s.buildings.filter((b) => b.type === 'hearthMonument').length;
    const monSite = s.buildings.some((b) => b.type === 'hearthMonument' && b.underConstruction);
    const monCost = eligMon.length && !monSite && monBuilt < 2 ? HM.monumentCost(s) : null;
    if (monCost && res.gold >= monCost.gold + levyReserve && (res.stone ?? 0) >= monCost.stone && (res.cloth ?? 0) >= monCost.cloth) {
      const spot = sim.findSpotNearHomes('hearthMonument', 18) ?? sim.findSpot('hearthMonument', 24);
      if (spot) scene.construction.placeSite('hearthMonument', spot.x, spot.y, { hearthId: eligMon[0].id });
    }
    if (wonder?.wonderComplete && s.goldenAge?.since) {
      const count = (t) => s.buildings.filter((b) => b.type === t).length;
      if (count('marbleFountain') < 1 && res.gold >= 600 + upkeepReserve && res.stone >= 120) {
        const spot = sim.findSpot('marbleFountain', 14);
        if (spot) scene.construction.placeSite('marbleFountain', spot.x, spot.y);
      } else if (count('goldenLantern') < 2 && res.gold >= 300 + upkeepReserve && res.iron >= 10) {
        const spot = sim.findSpot('goldenLantern', 12);
        if (spot) scene.construction.placeSite('goldenLantern', spot.x, spot.y);
      }
      const m = s.events.merchant;
      if (!monCost && scene.townEvents.canTrade()) {
        for (const id of ['ancientBooks', 'rareSeeds']) if ((m.stock[id] ?? 0) > 0 && res.gold >= 500 + upkeepReserve) game.events.emit('ui:trade', { offerId: id });
      }
    }

    // (13. aşama) Harika bitince hazine: önce yadigârlar (biraz yedek kalsın), ipek ve mermer, baharat, altın fermanları
    // (22. aşama) Kraliyet Tahsildarı yoldayken vergi parası ayrılır; (40.6) günlük bakımın ~3 katı rezerv eklenir
    // (44) --spend-hint: "Hazinen doldu" ipucuna uyan oyuncu; Harika (Ulu Saat Kulesi) beklemeden aynı harcamaları (aynı rezervle) yapar
    if ((wonder?.wonderComplete || window.__spendHint) && !monCost && res.gold >= levyReserve) {
      const L = window.__luxury;
      const source = world.getCompleted('harbor').length ? 'harbor' : 'merchant';
      const price = L.relicPrice(s);
      const relic = window.__relicKeys.find((id) => !s.luxury.relics[id]);
      if (relic && price !== null && res.gold >= price + 300 + upkeepReserve) game.events.emit('ui:buyRelic', { id: relic, source });
      if (!s.luxury.silk && res.gold >= 900 + upkeepReserve) game.events.emit('ui:buyLuxury', { id: 'silkMarble', source });
      if ((s.buffs.spices ?? 0) <= s.totalMinutes && res.gold >= 1200 + upkeepReserve && L.luxuryStatus(s, 'spiceCrate', source).ok) game.events.emit('ui:buyLuxury', { id: 'spiceCrate', source });
      if (res.gold >= 2500 + upkeepReserve && L.goldDecreeStatus(s, 'goldBonus').ok) game.events.emit('ui:goldDecree', { id: 'goldBonus' });
      const busy = s.buildings.filter((b) => b.underConstruction || b.project).length;
      if (busy >= 2 && res.gold >= 3000 + upkeepReserve && L.goldDecreeStatus(s, 'royalArchitects').ok) game.events.emit('ui:goldDecree', { id: 'royalArchitects' });
    }

    // (16. aşama) Keşif: Belediye Konağı ya da Liman varsa erzak bolken sefer düzenle; yazıtları çöz; ganimetleri dik
    {
      const X = window.__exploration;
      const ex = s.exploration;
      const source = ['townHall', 'harbor'].find((t) => X.expeditionLaunchStatus(s, t).ok);
      if (source && res.food + res.bread > 140 && s.time.hour >= 8 && s.time.hour <= 11) game.events.emit('ui:launchExpedition', { source });
      if (!ex.decoding) {
        const id = Object.keys(ex.inscriptions).find((k) => X.decodeStatus(s, k).ok);
        if (id) game.events.emit('ui:decodeInscription', { id });
      }
      if (ex.items.vineSeed > 0) {
        for (const garden of world.getCompleted('garden')) {
          if (ex.items.vineSeed <= 0) break;
          const spots = [[-1, 0], [2, 0], [0, -1], [0, 2], [1, -1], [1, 2], [-1, 1], [2, 1]];
          for (const [dx, dy] of spots) {
            const x = garden.tileX + dx;
            const y = garden.tileY + dy;
            if (scene.construction.checkPlacement('grapeVine', x, y).ok) {
              scene.construction.placeSite('grapeVine', x, y);
              break;
            }
          }
        }
      }
      if (ex.items.ancientTorch > 0) {
        const spot = sim.findSpot('ancientTorch', 12);
        if (spot) scene.construction.placeSite('ancientTorch', spot.x, spot.y);
      }
    }

    // (15. aşama) Usta işi eserler: vitrin dolana kadar sergile (kalıcı refah), sonra limandan / tüccara sat
    {
      const MW = window.__masterworks;
      for (const item of MW.storedMasterworks(s)) {
        if (MW.masterworkHappiness(s) < window.__mwMax) game.events.emit('ui:exhibitMasterwork', { id: item.id });
        else {
          const buyer = MW.bestMasterworkBuyer(s);
          if (buyer) game.events.emit('ui:sellMasterwork', { id: item.id, source: buyer });
        }
      }
    }

    // (18. aşama) İmar: kapıları yola bağla, meydanı parke taşa çevir, sokak eşyaları ve ağaçlar
    window.__imar(scene, s, res);

    }
    if (profile === 'novice' && s.time.day - (window.__novLast ?? -9) < 2) return;
    const sites = s.buildings.filter((b) => (b.underConstruction || b.project) && b.type !== 'wonder').length;
    if (sites >= 2) return;
    const beds = s.buildings.filter((b) => b.functional && b.capacity).reduce((n, b) => n + b.capacity, 0);
    const counts = {};
    for (const b of s.buildings) counts[b.type] = (counts[b.type] ?? 0) + 1;
    // Sıradaki yapı: plandaki ilk eksik. İsteğe bağlı yapılar (liman, Bilgelik Evi, ikinci maden) şu an kurulamıyorsa
    // (seviye yetmiyor ya da uygun yer yok) atlanır; ötekiler sırayı bekletir (oyuncu da önce onları kurardı)
    const planned = {};
    let next = null;
    let nextSpot = null;
    for (const type of PLAN) {
      if (type === 'courthouse' && !window.__allow32(s)) continue; // (32.6b)
      planned[type] = (planned[type] ?? 0) + 1;
      if ((counts[type] ?? 0) >= planned[type]) continue;
      if (planned[type] >= (OPTIONAL[type] ?? Infinity)) {
        const spot = synergySpot(type) ?? safetySpot(type) ?? (SAFETY.includes(type) ? null : sim.findSpot(type, type === 'harbor' ? 45 : 30));
        if (!spot) continue;
        nextSpot = spot;
      }
      next = type;
      break;
    }
    if (s.characters.length >= beds - 1 && s.characters.length < 30 && (counts.cabin ?? 0) < 14) {
      next = 'cabin';
      nextSpot = null;
    }
    // (45.2) Açık Yeni Konut Talebi varken ve kaynak yetiyorsa bir kulübe kur (--no-petition-cabin: eski davranış)
    if (!window.__noPetitionCabin && profile !== 'tyrant' && (s.petitions?.list ?? []).some((p) => p.kind === 'newHome')
      && !wantHarbor && !s.buildings.some((b) => b.type === 'cabin' && (b.underConstruction || (b.functional && world.getResidents(b).length === 0)))) {
      const cabinCost = window.__buildings?.cabin?.cost ?? { wood: 25, stone: 10 };
      if ((res.wood ?? 0) >= (cabinCost.wood ?? 25) + (autumn ? 40 : 0) && (res.stone ?? 0) >= (cabinCost.stone ?? 10)) {
        next = 'cabin';
        nextSpot = null;
      }
    }
    // (30.6) acemi yalnızca hedeflerin istediği kadar (3) yükseltme yapar; (35.8 / 36.3) Kasaba'da Ticaret İskelesi, Belediye Konağı ve Liman kurulana dek 4 üstü yükseltme beklesin
    const upgradedNow = s.buildings.filter((b) => b.functional && b.upgraded).length;
    const holdUpgrades = (profile === 'novice' && upgradedNow >= 3) || (profile !== 'novice' && !window.__noAgri && s.town.tier >= 3 && (!counts.tradingPost || !counts.townHall || wantHarbor) && upgradedNow >= 4);
    if (res.wood > 70 && res.stone > 55 && !holdUpgrades) {
      let hintRes = null;
      for (const type of UPGRADES) {
        const b = s.buildings.find((x) => x.type === type && x.functional && !x.upgraded && !x.project && !x.damaged);
        if (b && scene.construction.startProject(b).ok) { window.__novLast = s.time.day; return; }
        // (43.1) Yükselt düğmesi "N yün / demir eksik · Koyun Ağılı / Demir Madeni" der: oyuncu gibi üreticisini kurar (--no-upgrade-hint: 43.0 gibi bekler)
        if (b && !hintRes && window.__upgradeCost) {
          const part = window.__upgradeCost.missingParts(window.__upgradeCost.upgradeCostFor(b, s.buildings), s.resources).find((p) => p.resource === 'iron' || p.resource === 'wool');
          if (part) hintRes = part.resource;
        }
      }
      const producer = hintRes === 'iron' ? 'ironMine' : hintRes === 'wool' ? 'sheepFarm' : null;
      if (producer && !window.__noUpgradeHint && !(counts[producer] ?? 0)) {
        next = producer; nextSpot = null;
        (window.__upgradeHints ??= {})[producer] ??= s.time.day;
      }
    }
    // (30.6) acemi, Rehber'in yiyecek kartını izler: "Yiyecek ≈ N gün yeter" 5 günün altındaysa ve kişi başına bahçe azsa sıradaki yapı bahçe olur
    if (profile === 'novice') {
      const pop = Math.max(1, s.characters.filter((c) => !c.role).length);
      const days = window.__foodSupply(s) / (pop * 3.5);
      if (days < 5 && (counts.garden ?? 0) < Math.ceil(pop / 4)) { next = 'garden'; nextSpot = null; }
      // ... ve taş kartını: taş 15'in altına inip Taş Ocağı yoksa sıradaki yapı Taş Ocağı olur (kalıcı kaynak)
      if (res.stone < 15 && !(counts.quarry ?? 0)) { next = 'quarry'; nextSpot = null; }
      // ... ve Hedefler'in engel satırını: "Han gerekir" (Sıcak Sofra hedefi) 10. günden sonra Han kurulur
      if (s.time.day >= 10 && !(counts.inn ?? 0) && next !== 'garden' && next !== 'quarry') { next = 'inn'; nextSpot = null; }
      // (35.8) ... ve Rehber'in sofra kartını: Köy'de ikinci besin grubu için Tavuk Kümesi kurulur
      if (s.town.tier >= 2 && !(counts.chickenCoop ?? 0) && next !== 'garden' && next !== 'quarry' && next !== 'inn') { next = 'chickenCoop'; nextSpot = null; }
    }
    // (42.1) Kışa hazırlık: kış ihtiyacı (odun ya da yiyecek) depoyu aşıyorsa ve sonbahardaysak (kışa en çok 7 gün) sıradaki yapı Kiler olur
    // (inşaatı süren Kiler varsa bir daha eklenmez; kasabada en çok 8 Kiler). --no-winter-kiler: eski otopilot (42.0 ile karşılaştırma)
    if (window.__winterPrep && window.__heatingMod && !window.__noWinterKiler && profile !== 'novice') {
      const toW = window.__winterPrep.daysToWinter(s);
      if (toW > 0 && toW <= 7 && (counts.storage ?? 0) < 8 && !s.buildings.some((b) => b.type === 'storage' && b.underConstruction)) {
        const needs = window.__winterPrep.winterNeeds(s, window.__heatingMod.winterHeatingPerDay(s));
        if (needs.short) {
          // (43.1) Uyarının önerisine uyar (--no-winter-extras: yalnızca Kiler, 43.0 otopilotu): odun için Odun Yığını (en çok 2), yiyecek için Ürün Silosu (1)
          const sug = window.__noWinterExtras ? [] : needs.suggest ?? [];
          const building = (t) => s.buildings.some((b) => b.type === t && b.underConstruction);
          if (sug.includes('woodpile') && (counts.woodpile ?? 0) < 2 && !building('woodpile')) next = 'woodpile';
          else if (sug.includes('silo') && !(counts.silo ?? 0) && !building('silo')) next = 'silo';
          else next = 'storage';
          nextSpot = null;
          (window.__winterKiler ??= []).includes(s.time.day) || window.__winterKiler.push(s.time.day);
          (window.__winterPicks ??= {})[next] = (window.__winterPicks[next] ?? 0) + 1;
        }
      }
    }
    if (!next) return;
    // (44 düzeltme) Liman odunu: Kasaba'da Liman kurulamıyor (odun bedeline ulaşılamıyor) ve tek Kereste Atölyesi yetmiyorsa bir tane daha kurulur.
    // Eski otopilot burada kilitleniyordu (Liman beklerken başka yapı ve yükseltme yok, odun ısınmaya gidiyor): tohum 42'de Şehir 60 günde gelmiyordu. --no-harbor-wood: eski otopilot
    if (wantHarbor && !window.__noHarborWood && res.wood < (window.__buildings?.harbor?.cost?.wood ?? 120) + 10 && (counts.lumberHut ?? 0) < 3 && s.time.day - (window.__nov?.tiers?.[3] ?? s.time.day) >= 6 && !s.buildings.some((x) => x.type === 'lumberHut' && x.underConstruction)) {
      next = 'lumberHut';
      nextSpot = null;
    }
    if (wantHarbor && next !== 'cabin' && next !== 'harbor' && next !== 'lumberHut') return;
    if (!ESSENTIAL.includes(next) && res.wood - (WOOD[next] ?? 0) < (autumn ? 50 : 15)) return;
    const nextGold = window.__buildings?.[next]?.cost?.gold ?? 0;
    const planUpkeepRes = (window.__upkeep?.dailyUpkeep?.(s)?.gold ?? 0) * 3;
    if (nextGold > 0 && ['cherryTree', 'gazebo', 'marbleArch', 'flowerFence', 'flowerBed'].includes(next) && res.gold - nextGold < planUpkeepRes) return;
    const spot = nextSpot ?? synergySpot(next) ?? safetySpot(next) ?? (SAFETY.includes(next) ? null : next === 'cabin' ? cleanHomeSpot('cabin', 30) ?? cleanHomeSpot('cabin', 45) ?? sim.findSpot('cabin', 45) : sim.findSpot(next, next === 'quarry' ? 45 : 30));
    if (profile === 'novice' && window.__nov) { const d = (window.__nov.dbg ??= []); if (d.length < 400 && (!d.length || d.at(-1).next !== next || d.at(-1).day !== s.time.day)) d.push({ day: s.time.day, next, spot: Boolean(spot), wood: res.wood, stone: res.stone }); }
    if (spot && scene.construction.placeSite(next, spot.x, spot.y)?.ok) window.__novLast = s.time.day;
  };
}, Boolean(options.passive));
// Olay tanımlarını sayfaya ver (karar politikası seçeneklere bakar)
await page.evaluate(async () => {
  const { DILEMMAS } = await import('/src/data/dilemmas.js');
  const { RESEARCH } = await import('/src/data/research.js');
  const { BUILDINGS } = await import('/src/data/buildings.js');
  window.__dilemmaDefs = DILEMMAS;
  window.__research = RESEARCH;
  window.__researchStatus = (await import('/src/systems/ResearchSystem.js')).researchStatus;
  window.__wonder = BUILDINGS.wonder;
  window.__luxury = await import('/src/systems/Luxury.js');
  window.__relicKeys = (await import('/src/data/luxury.js')).RELIC_KEYS;
  window.__harbor = await import('/src/systems/HarborSystem.js');
  window.__export = (await import('/src/data/trade.js')).EXPORT; // (36.3) sandık değerli mal eşikleri
  window.__masterworks = await import('/src/systems/Masterworks.js');
  window.__exploration = await import('/src/systems/Exploration.js');
  window.__adventures = (await import('/src/data/exploration.js')).ADVENTURES;
  window.__mwMax = (await import('/src/data/masterpieces.js')).MASTERWORK.maxExhibitHappiness;
  window.__buildings = BUILDINGS;
  window.__petitions = await import('/src/systems/Petitions.js');
  window.__ritesMod = await import('/src/systems/Rites.js'); // (29.10)
  window.__trust = await import('/src/systems/TrustSystem.js');
  window.__crown = await import('/src/systems/Crown.js');
  window.__crisis = await import('/src/systems/Crisis.js');
  window.__upkeep = await import('/src/systems/Upkeep.js').catch(() => null); // (40.6)
  window.__upgradeCost = await import('/src/systems/UpgradeCost.js').catch(() => null); // (43.1)
  window.__synergy = await import('/src/systems/Synergy.js').catch(() => null);
  window.__synergyData = await import('/src/data/synergy.js').catch(() => null);
  window.__marketCycle = await import('/src/systems/MarketCycle.js').catch(() => null);
  window.__seasons = await import('/src/data/seasons.js'); // (42.0) takvim: mevsim ve yıl getSeason'dan (sabit 16 / 4 gün yok)
  window.__winterPrep = await import('/src/systems/WinterPrep.js').catch(() => null); // (42.1) kış ihtiyacı (42.0 sunucusunda yoksa Kiler kuralı kapalı)
  window.__heatingMod = await import('/src/systems/HeatingSystem.js').catch(() => null);
  window.__storyArcs = await import('/src/systems/StoryArcs.js').catch(() => null);
  window.__lateGame = await import('/src/systems/LateGame.js').catch(() => null);
  window.__wearMod = await import('/src/systems/EquipmentWear.js').catch(() => null);
  window.__granary = await import('/src/systems/Granary.js');
  window.__tradePost = await import('/src/systems/TradePost.js');
  window.__appr = await import('/src/systems/Apprenticeship.js'); // (25.2)
  window.__foodSupply = (await import('/src/systems/TownStatus.js')).foodSupply;
  window.__town = await import('/src/systems/TownStatus.js'); // (34.2)
  window.__townTiers = (await import('/src/data/town.js')).TOWN_TIERS; // (35.8)
  window.__resources = (await import('/src/data/resources.js')).RESOURCES; // (35.8)
  window.__contracts = (await import('/src/data/tradePost.js')).CONTRACTS; // (35.8)
  window.__lifeStages = await import('/src/systems/LifeStages.js'); // (34.2)
  // (35.8) Günlük seviye / sofra / yöresel ihracat / kıtlık / son tutan koşul ölçümü (yalnızca okur)
  const PR = (window.__progress358 = { lastBlock3: null, lastBlock4: null, dietDays: [], welfareDays: [], famineDays: 0 });
  window.game.events.on('time:newDay', () => {
    const s = window.game.state;
    const m = window.__town.townMetrics(s);
    const tier = s.town?.tier ?? 1;
    if (s.time.day >= 2) PR.dietDays.push(m.dietGroups);
    PR.welfareDays.push(m.welfare);
    if (PR.regional150 === undefined && m.regionalExport >= 150) PR.regional150 = s.time.day; // (44 düzeltme) ilk yöresel ihracat 150 değerine ulaşma günü
    const pop = Math.max(1, s.characters.filter((c) => !c.role).length);
    if (window.__foodSupply(s) < pop * 3) { PR.famineDays++; (PR.famineList ??= []).push(`G${s.time.day - 1}`); } // (43.1) hangi günler
    if (tier < 3) {
      const miss = window.__town.tierChecks(s, window.__townTiers[2], m).filter((c) => !c.ok).map((c) => c.key);
      if (miss.length) PR.lastBlock3 = miss;
    }
    if (tier < 4) {
      const miss = window.__town.tierChecks(s, window.__townTiers[3], m).filter((c) => !c.ok).map((c) => c.key);
      if (miss.length) PR.lastBlock4 = miss;
    }
  });
  // (42.0) Takvim ölçümü (yalnızca okur): kış saatleri, odunun bittiği (ocaklar sönük) saatler, kışta kıtlık günleri, kış başında
  // stok / depo sınırı ve en düşük stoklar, gün sonu hazine ve nüfus
  const CAL = (window.__cal420 = { winterHours: 0, coldHours: [], winterFamine: 0, winterStart: null, minWood: null, minFood: null, gold: [], pop: [] });
  window.game.events.on('time:hour', () => {
    const s = window.game.state;
    if (!window.__seasons.getSeason(s.time.day).cold) return;
    CAL.winterHours++;
    if (s.heating?.cold) CAL.coldHours.push(`G${s.time.day} ${s.time.hour}`);
    const eco = window.game.scenes.current?.economy;
    if (!CAL.winterStart && eco) CAL.winterStart = { day: s.time.day, wood: s.resources.wood, woodLimit: eco.limit('wood'), food: window.__foodSupply(s), foodLimit: eco.limit('food') };
    CAL.minWood = Math.min(CAL.minWood ?? Infinity, s.resources.wood);
    CAL.minFood = Math.min(CAL.minFood ?? Infinity, window.__foodSupply(s));
  });
  window.game.events.on('time:newDay', () => {
    const s = window.game.state;
    const pop = Math.max(1, s.characters.filter((c) => !c.role).length);
    if (window.__seasons.getSeason(Math.max(1, s.time.day - 1)).cold && window.__foodSupply(s) < pop * 3) CAL.winterFamine++;
    CAL.gold.push(s.resources.gold);
    CAL.pop.push(s.characters.filter((c) => !c.role && !c.isVenerable).length);
  });
});

function summary() {
  return page.evaluate(() => {
    const s = window.game.state;
    const counts = {};
    for (const b of s.buildings.filter((x) => x.functional && !['berryBush', 'bench', 'fountain', 'campfire'].includes(x.type))) {
      const key = b.type + (b.upgraded ? '2' : '');
      counts[key] = (counts[key] ?? 0) + 1;
    }
    const r = s.resources;
    const sick = s.characters.filter((c) => c.illness).length;
    const pets = s.animals.filter((a) => a.isPet).length;
    window.__stats.daily.push({ day: s.time.day, cap: s.storageCapacity, wood: r.wood, stone: r.stone, food: r.food, wool: r.wool, iron: r.iron, bread: r.bread });
    const wonder = s.buildings.find((b) => b.type === 'wonder');
    const p12 = `araştırma=${Object.keys(s.research.done).length}${s.research.active ? `+${s.research.active.id}` : ''} altın=${r.gold} sefer=${s.trade.shipments} harika=${wonder ? wonder.wonderStage + (wonder.project ? '+' : '') : '-'} mezun=${s.characters.filter((c) => c.educated).length} yadigâr=${Object.keys(s.luxury.relics).length} harcanan=${s.luxury.goldSpent}`;
    return (
      `G${s.time.day} nüfus=${s.characters.length}(${s.characters.filter((c) => c.isChild).length}ç) seviye=${s.town.tier} refah=${Math.round(s.town.welfare)} ` +
      `O${r.wood} T${r.stone} Y${r.food} yün${r.wool} demir${r.iron} ekmek${r.bread} depo=${s.storageCapacity} | ${p12} | hasta=${sick} hastalık=${s.stats.illnesses} şifa=${s.stats.cured} ` +
      `evcil=${pets} sevme=${s.stats.petted} karar=${s.stats.dilemmas} ferman=${s.civic.decrees} | ${Object.entries(counts).map(([k, v]) => `${k}:${v}`).join(' ')}`
    );
  });
}

// (29.10) --checkpoints 50,120 : uzun koşu ölçümü. Belirtilen günlerin sonunda kayıt boyutu, doyum, kişilik değişimi, kuşak ve nüfus
// anlık görüntüsü; her günün duvar saati süresi (ms; araç tarafında ölçülür, oyunun durumuna / üretecine dokunmaz).
const checkpointDays = String(options.checkpoints ?? '').split(',').map(Number).filter((n) => n > 0);
const longRun = { dayMs: [], checkpoints: [] };
const checkpoint = () => page.evaluate(async () => {
  const { CONFIG } = await import('/src/config.js');
  const { satisfactionTier } = await import('/src/systems/Wants.js');
  const { EVOLUTION_RULES } = await import('/src/data/evolution.js');
  const s = window.game.state;
  const snap = JSON.stringify({ ...window.game.scenes.current.saves.snapshot(), version: CONFIG.SAVE_VERSION, savedAt: 0 });
  const ad = s.characters.filter((c) => !c.isChild && !c.role);
  const tiers = {};
  for (const c of ad) { const k = satisfactionTier(c.satisfaction).key; tiers[k] = (tiers[k] ?? 0) + 1; }
  const gens = {};
  for (const c of s.characters) gens[c.generation ?? 1] = (gens[c.generation ?? 1] ?? 0) + 1;
  const big = {};
  for (const c of s.characters) for (const k of ['memories', 'journal', 'evolutions', 'wantLog', 'moodlets']) big[k] = (big[k] ?? 0) + (Array.isArray(c[k]) ? c[k].length : 0);
  const parsed = JSON.parse(snap);
  const sizes = Object.fromEntries(Object.entries(parsed).map(([k, v]) => [k, JSON.stringify(v ?? null).length]).sort((x, y) => y[1] - x[1]).slice(0, 8));
  return {
    day: s.time.day,
    bytes: snap.length,
    sizes,
    pop: s.characters.length,
    children: s.characters.filter((c) => c.isChild).length,
    gens,
    satAvg: ad.length ? ad.reduce((a, c) => a + (c.satisfaction ?? 0), 0) / ad.length : 0,
    tiers,
    evolved: ad.filter((c) => (c.evolutionCount ?? 0) > 0).length,
    atMax: ad.filter((c) => (c.evolutionCount ?? 0) >= EVOLUTION_RULES.lifetimeMax).length,
    adults: ad.length,
    deaths: s.lifeStages?.deaths ?? 0,
    rites: s.rites?.held ?? 0,
    heirlooms: s.heirloom ? { archive: s.heirloom.archive?.length ?? 0, carried: s.characters.reduce((n, c) => n + (c.inventory ?? []).filter((x) => x.heirloom).length, 0), stats: Object.fromEntries(Object.entries(s.heirloom).filter(([, v]) => typeof v === 'number')) } : null,
    perChar: big,
    logLen: (window.sim.log ?? []).length,
  };
});
for (let d = 0; d < days; d++) {
  const t0 = Date.now();
  for (let h = 0; h < 4; h++) await runHours(page, 6, '__autopilot', '__sample');
  longRun.dayMs.push(Date.now() - t0);
  if (!options.quiet) console.log(await summary());
  if (checkpointDays.includes(d + 1)) longRun.checkpoints.push(await checkpoint());
}
if (checkpointDays.length) {
  const avg = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
  const early = avg(longRun.dayMs.slice(19, 40));
  const late = avg(longRun.dayMs.slice(-20));
  longRun.early = early;
  longRun.late = late;
  console.log(`(29.10) uzun koşu: gün süresi 20-40. gün ${early.toFixed(0)} ms · son 20 gün ${late.toFixed(0)} ms (x${(late / Math.max(1, early)).toFixed(2)})`);
  for (const c of longRun.checkpoints) console.log(`(29.10) G${c.day}: kayıt ${c.bytes} bayt · nüfus ${c.pop} (${c.children}ç) kuşaklar ${JSON.stringify(c.gens)} · doyum ${c.satAvg.toFixed(1)} ${JSON.stringify(c.tiers)} · değişim yaşayan ${c.evolved}/${c.adults} (tavanda ${c.atMax}) · vefat ${c.deaths} tören ${c.rites} · yadigâr ${JSON.stringify(c.heirlooms)} · sakin dizileri ${JSON.stringify(c.perChar)} · en büyük alanlar ${JSON.stringify(c.sizes)}`);
}
console.log(await summary());
const report = await page.evaluate(() => {
  const scene = window.game.scenes.current;
  const world = scene.world;
  const stalled = window.game.state.buildings
    .filter((b) => b.functional && b.workerSlots && !['inn'].includes(b.type) && world.getSpots(b).length === 0)
    .map((b) => `${b.type}@${b.tileX},${b.tileY}`);
  const s = window.game.state;
  return {
    log: window.sim.log,
    stats: window.__stats,
    stalled,
    wild: s.animals.filter((a) => !a.isPet).length,
    trade: s.trade,
    research: Object.keys(s.research.done),
    wonder: s.buildings.find((b) => b.type === 'wonder')?.wonderStage ?? 0,
    // (20. aşama) Ulu Saat Kulesi ve Altın Çağ
    golden: {
      since: s.goldenAge?.since?.day ?? null,
      chimes: s.goldenAge?.chimes ?? 0,
      books: s.goldenAge?.books ?? 0,
      celebrations: s.stats.ageCelebrations ?? 0,
      stages: Object.fromEntries(Object.entries(s.chronicle?.towerStages ?? {}).map(([k, v]) => [k, v.day ?? '?'])),
      master: s.chronicle?.towerMaster ?? null,
      builders: Object.keys(s.chronicle?.towerWork ?? {}).length,
      founders: (s.chronicle?.founders ?? []).map((f) => f.name),
      couple: s.chronicle?.firstCouple ? `${s.chronicle.firstCouple.a} & ${s.chronicle.firstCouple.b}` : null,
      masterwork: s.chronicle?.firstMasterwork?.maker ?? null,
      gears: window.__stats.gears ?? 0,
      prestige: ['marbleFountain', 'goldenLantern'].map((t) => `${t}:${s.buildings.filter((b) => b.type === t && b.functional).length}`).join(' '),
    },
    gold: s.resources.gold,
    goldSpent: s.luxury.goldSpent,
    relics: Object.keys(s.luxury.relics),
    landscape: { ...window.__landscapeStats, score: s.landscape.score, percent: s.landscape.percent, strolls: s.landscape.strolls, painted: s.landscape.roadsPainted, strollMemories: s.characters.reduce((a, c) => a + c.memories.filter((m) => m.kind === 'stroll').length, 0), grown: s.buildings.filter((b) => b.definition.ornamentalTree && b.growthStage === 2).length },
    decor: ['cherryTree', 'gazebo', 'marbleArch', 'flowerFence'].map((t) => `${t}:${s.buildings.filter((b) => b.type === t && b.functional).length}`).join(' '),
    pinned: s.characters.filter((c) => c.workplaceId !== null).length,
    history: s.history.map((h) => `${h.day}:${h.gold}`).slice(-12).join(' '),
    held: s.seasonFestival.held,
    memories: s.characters.map((c) => c.memories.length),
    recollections: s.stats.recollections ?? 0,
    sampleMemories: (s.characters.find((c) => c.memories.length >= 6) ?? s.characters[0]).memories.slice(-8).map((m) => `G${m.day} ${m.text}`),
    sampleName: (s.characters.find((c) => c.memories.length >= 6) ?? s.characters[0]).name,
    grandVoyages: s.trade.grandVoyages ?? 0,
    quarrels: s.stats.quarrels ?? 0,
    reconciliations: s.stats.reconciliations ?? 0,
    ex: {
      expeditions: s.exploration.expeditions,
      adventures: s.stats.adventures ?? 0,
      mishaps: window.__stats.mishaps ?? 0,
      tales: s.stats.talesTold ?? 0,
      items: s.exploration.items,
      cityMap: s.exploration.cityMap,
      inscriptions: Object.fromEntries(Object.entries(s.exploration.inscriptions).map(([k, v]) => [k, v.status])),
      vines: s.buildings.filter((b) => b.type === 'grapeVine' && b.functional).length,
      torches: s.buildings.filter((b) => b.type === 'ancientTorch' && b.functional).length,
    },
    mw: { made: s.masterworks.made, exhibited: s.masterworks.exhibited, sold: s.masterworks.sold, goldEarned: s.masterworks.goldEarned },
    outfits: s.characters.reduce((acc, c) => {
      const k = c.outfit ? c.outfit.split(':')[1] === '3' ? 'usta' : 'kalfa' : c.isChild ? 'çocuk' : 'çırak';
      acc[k] = (acc[k] ?? 0) + 1;
      return acc;
    }, {}),
  };
});
console.log(report.log.join('\n'));
console.log(`ekipman: asıl tarif ${report.stats.crafted.material}, eski usul ${report.stats.crafted.fallback}`);
console.log(`en düşük ortalama refah: %${Math.round(report.stats.minWelfare)} · yaban hayvanı: ${report.wild}`);
console.log('girişi kopuk üretim yapısı:', report.stalled.length ? report.stalled.join(', ') : 'yok');
// 12. aşama: geç oyunda biriken stoklar nereye harcandı?
const sum = (o) => Object.values(o).reduce((a, b) => a + b, 0);
const fmt = (o) => Object.entries(o).map(([r, v]) => `${r} ${v}`).join(', ') || '-';
const { spent } = report.stats;
console.log(`araştırmalar (${report.research.length}/4: ${report.research.join(', ') || '-'}): ${sum(spent.research)} birim (${fmt(spent.research)})`);
console.log(`ihracat: ${report.trade.shipments} sefer, ${sum(report.trade.exported)} birim (${fmt(report.trade.exported)}), ${report.trade.goldEarned} altın kazanıldı; ${spent.crates} sandık (değerli: ${sum(spent.crateValuables ?? {})} birim: ${fmt(spent.crateValuables ?? {})})`);
const g = report.stats.gold;
console.log(`altın harcaması (harika sonrası): ${report.goldSpent} altın · yadigârlar ${g.relics} (${report.relics.length}/5), lüks mallar ${g.goods}, fermanlar ${g.decrees}; ${g.items.length} alım`);
console.log(`peyzaj: ${report.decor} · arşiv (gün:altın) ${report.history}`);
{
  const L = report.landscape;
  console.log(
    `(18. aşama) imar: patika ${L.pathTiles} karo, parke ${L.cobbleTiles}, taş plaka ${L.plazaTiles} · yola bağlanan yapı ${L.linked} · süsler ${JSON.stringify(L.decor)} · ulu ağaç ${L.grown} · ` +
      `estetik ${L.score} puan (refah +%${L.percent}) · güzel sokak anısı ${L.strollMemories} · yürüyüş rotalarının %${L.walked ? Math.round((L.onRoad / L.walked) * 100) : 0}'i yollardan`
  );
}
console.log(`mevsim festivalleri: ${JSON.stringify(report.held)} · ${report.stats.festivals.join(', ')}`);
const mem = report.memories;
console.log(`anılar: sakin başına ${Math.min(...mem)}-${Math.max(...mem)} (ortalama ${(mem.reduce((a, b) => a + b, 0) / mem.length).toFixed(1)}), ${report.recollections} kez hatırlandı · Büyük İhracat Seferi: ${report.grandVoyages}`);
console.log(`hava değişimleri: ${JSON.stringify(report.stats.weather)}`);
console.log(`(16. aşama) sefer ${report.ex.expeditions} · macera ${report.ex.adventures} (${JSON.stringify(report.stats.adventureChoices ?? {})}) · kaza ${report.ex.mishaps} · anlatılan hikâye ${report.ex.tales} · ganimet ${JSON.stringify(report.ex.items)} harita ${report.ex.cityMap} · yazıt ${JSON.stringify(report.ex.inscriptions)} · asma ${report.ex.vines} meşale ${report.ex.torches}`);
console.log(`(15. aşama) atışma ${report.quarrels} · barışma ${report.reconciliations} (oran %${report.quarrels ? Math.round((report.reconciliations / report.quarrels) * 100) : 0}) · usta işi eser ${report.mw.made} (sergilenen ${report.mw.exhibited}, satılan ${report.mw.sold}, +${report.mw.goldEarned} altın) · kıyafet ${JSON.stringify(report.outfits)}`);
console.log(`${report.sampleName} anıları:\n  ${report.sampleMemories.join('\n  ')}`);
console.log(`harika: aşama ${report.wonder}/3, ${sum(spent.wonder)} birim (${fmt(spent.wonder)}); hazinede ${report.gold} altın`);
{
  const g = report.golden;
  console.log(
    `(20. aşama) Ulu Saat Kulesi aşamaları (gün) ${JSON.stringify(g.stages)} · dökülen Kadim Dişli ${g.gears} · emek veren ${g.builders} sakin · baş usta ${g.master ? `${g.master.name} (${g.master.work})` : '-'} · ` +
      `Altın Çağ ${g.since !== null ? `G${g.since}'den beri, çan ${g.chimes} kez, Çağ Kutlaması ${g.celebrations}` : 'başlamadı'} · antik kitap ${g.books} · prestij ${g.prestige} · ` +
      `Tarihçe: kurucular ${g.founders.join(', ')} · ilk çift ${g.couple ?? '-'} · ilk usta eseri ${g.masterwork ?? '-'}`
  );
}
const late = report.stats.daily.slice(-12);
if (late.length) {
  const keys = ['wood', 'stone', 'food', 'wool', 'iron', 'bread'];
  const avg = Object.fromEntries(keys.map((k) => [k, Math.round(late.reduce((a, d) => a + d[k], 0) / late.length)]));
  const full = late.filter((d) => keys.some((k) => d[k] >= d.cap)).length;
  console.log(`son ${late.length} gün ortalama stok: ${fmt(avg)} · depo ${late[late.length - 1].cap} · deposu dolan gün: ${full}`);
}
if (options['crisis-state']) {
  const made = await page.evaluate(() => {
    const scene = window.game.scenes.current;
    const s = window.game.state;
    const c = scene.crisis;
    const pick = (types, skip = []) => s.buildings.find((b) => types.includes(b.type) && b.functional && !b.damaged && !b.isBurning && !skip.includes(b));
    const burning = pick(['workshop', 'mill', 'lumberHut']);
    const wrecked = pick(['quarry', 'garden', 'lumberHut', 'market'], [burning]);
    if (burning) c.startFire(burning);
    if (burning) {
      burning.fireProgress = 38;
      burning.fireWater = 1;
    }
    if (wrecked) c.damage(wrecked, 'raid');
    const hurt = s.characters.find((x) => !x.isChild && !x.role && !x.isInjured);
    if (hurt) c.injure(hurt, 'raid');
    if (hurt) hurt.injuryTimer = 1500;
    s.crisis.raid = null;
    c.warnRaid();
    return { burning: burning?.name, damaged: wrecked?.name, injured: hurt?.name, raid: Boolean(s.crisis.raid) };
  });
  console.log('kriz durumu kuruldu:', JSON.stringify(made));
}
// (32.6b) --asama32-state: kayıttan hemen önce 32'nin bütün yapılarını (saray, Darülfünun, üç hobi evi, üç lütuf yapısı) tamamlar, bir sürgünü
// bitirir (justice.exiles) ve ortada bırakılmış durumu kurar (state32.mjs: açık dava, kamu hizmeti, yasak, utanç, yürüyen sürgün, ders,
// buluşma, telafi). Fikstür save-v41-asama32.json bu bayrakla üretilir (tohum 77, 90 gün).
if (options['asama32-state']) {
  const ensured = await page.evaluate(async () => {
    const { sim, game } = window;
    const s = game.state;
    const sc = game.scenes.current;
    const J = await import('/src/systems/Justice.js');
    const R = await import('/src/systems/Renown.js');
    const { Random } = await import('/src/utils/random.js');
    sim.give({ wood: 800, stone: 800, iron: 150, cloth: 80, wool: 120, food: 300, gears: 4, gold: 900 });
    const placed = [];
    for (const type of ['courthouse', 'university', 'gardenClub', 'sewingClub', 'paintingClub']) {
      if (!s.buildings.some((b) => b.type === type && b.functional)) placed.push(sim.place(type)?.type ?? `${type}:yok`);
    }
    for (const type of ['peaceFountain', 'royalRoseGarden', 'royalArchive']) {
      if (!R.royalGranted(s, type)) sc.renown.grant(type);
      if (!s.buildings.some((b) => b.type === type && b.functional)) placed.push(sim.place(type)?.type ?? `${type}:yok`);
    }
    return placed;
  });
  await page.evaluate(() => sim.step(225 * 24 * 2)); // yeni kurulanlarda üyelik / kabul gün dönümünde olur
  const exiled = await page.evaluate(async () => {
    const { game } = window;
    const s = game.state;
    const sc = game.scenes.current;
    const J = await import('/src/systems/Justice.js');
    const { Random } = await import('/src/utils/random.js');
    const fixed = (v) => Object.assign(new Random(1), { next: () => v });
    const bld = s.buildings.find((b) => b.type === 'storage' && b.functional);
    const who = s.characters.filter((c) => !c.role && !c.isChild && J.crimeCandidate(s, c) && !c.sentence && !c.higherStudy && !c.club && !c.apprenticeship).sort((a, b) => a.id - b.id).at(-1);
    if (!who || !bld) return null;
    const real = sc.crime.dice;
    sc.crime.dice = fixed(0);
    const k = sc.crime.commit(who, { crime: { crime: 'pantryRation', variant: 'ration', buildingId: bld.id, motive: 'grudge' } }, bld);
    sc.crime.dice = real;
    if (!k || !sc.court.decide(k, 'exile')) return null;
    sc.court.departExile(who);
    return who.name;
  });
  const mid = await page.evaluate(buildMidState32);
  console.log('Aşama 32 durumu kuruldu:', JSON.stringify({ ensured, exiled, mid }));
}
if (options.save) {
  const snapshot = await page.evaluate(async () => {
    const { CONFIG } = await import('/src/config.js');
    return JSON.stringify({ ...window.game.scenes.current.saves.snapshot(), version: CONFIG.SAVE_VERSION, savedAt: 0 });
  });
  fs.writeFileSync(options.save, snapshot);
  console.log('kayıt yazıldı:', options.save);
}
if (options.stories) {
  // (30.2) --stories dosya.json : hikâye kartı günlüğü (gün başına kart sayısı, metinler); raporu ve kaydı etkilemez
  const out = await page.evaluate(() => ({ log: window.game.scenes.current.storyDirector?.log ?? [], shown: window.game.scenes.current.storyDirector?.shownLog ?? [] }));
  fs.writeFileSync(options.stories, JSON.stringify(out, null, 1));
  console.log('hikâye günlüğü yazıldı:', options.stories, `(${out.log.length} olay, ${out.shown.length} gösterilen kart)`);
}
const mon = await monitorReport(page);
const bondStats = await page.evaluate(() => {
  const sc = window.game.scenes.current;
  const given = window.game.state.moodlets?.given ?? {};
  const ever = window.__bondGot;
  const names = (id) => window.game.state.characters.find((c) => c.id === id)?.name ?? `#${id}`;
  const pairs = [...(sc.bonds?.pairs ?? [])].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).slice(0, 3).map(([k, n]) => `${k.split('-').map((x) => names(Number(x))).join(' & ')} ${n} sa`);
  const pop = window.game.state.characters.filter((c) => !c.isChild && !c.role).length;
  return { side: given.side_by_side ?? 0, rub: given.rubbing_wrong ?? 0, ever: ever.side.size, everRub: ever.rub.size, pop, pairs };
});
const midStats = await page.evaluate(() => {
  const s = window.game.state;
  const log = window.__midLog ?? [];
  const after = log.filter((e) => e.day > 20);
  return {
    log: log.map((e) => `${e.day}:${e.id}`),
    distinct: new Set(log.map((e) => e.id)).size,
    after20: after.length,
    freshAfter20: after.filter((e) => e.midgame).length,
    milestones: Object.keys(s.milestones).length,
    parcels: { bought: s.parcels.length, log: (window.__stats?.parcelLog ?? []).slice(0, 12), limit: window.__town?.immigrationLimit(s) }, // (34.2)
    doneIds: Object.keys(s.milestones),
    goldenSince: s.goldenAge?.since?.day ?? null,
    gold: s.resources.gold,
    pop: s.characters.length,
  };
});
const riteStats = await page.evaluate(() => {
  const s = window.game.state;
  const R = window.__riteStats;
  const adults = s.characters.filter((c) => !c.isChild && !c.role);
  const L = adults.map((c) => c.loyalty ?? 0);
  const t = s.time;
  const due = R.deathDays.filter((d) => d + 1 < t.day || (d + 1 === t.day && t.hour >= 19)).length;
  return {
    avg: L.length ? L.reduce((a, b) => a + b, 0) / L.length : 0,
    min: L.length ? Math.min(...L) : 0,
    max: L.length ? Math.max(...L) : 0,
    loyal: L.filter((v) => v >= 40).length,
    bitter: L.filter((v) => v <= -40).length,
    n: L.length,
    leaders: R.leaders,
    held: R.held,
    stateHeld: s.rites?.held ?? 0,
    attendance: R.attendance.length ? R.attendance.reduce((a, b) => a + b, 0) / R.attendance.length : 0,
    deathDays: R.deathDays.length,
    dueDeathDays: due,
    late: R.late,
    celebrated: R.celebrated,
    forgotten: R.forgotten,
    workHours: window.__workHours,
  };
});
console.log(`(29.6) sadakat: ortalama ${riteStats.avg.toFixed(1)} (en düşük ${riteStats.min}, en yüksek ${riteStats.max}; ${riteStats.n} yetişkin) · Sadık ${riteStats.loyal} · Kırgın ${riteStats.bitter} · isyan elebaşları ${riteStats.leaders.join(', ') || '-'}`);
if (options.profile || options['profile-report']) {
  const P = await page.evaluate(() => window.__profileStats);
  const maxBitter = P.daily.reduce((m, d) => Math.max(m, d.bitter), 0);
  const last = P.daily.at(-1) ?? { loyal: 0, bitter: 0, avg: 0 };
  const pct = (v) => `%${Math.round(100 * v)}`;
  console.log(`(29.10) profil ${options.profile ?? 'normal'}: Kırgın en çok ${pct(maxBitter)} · son gün Sadık ${pct(last.loyal)} / Kırgın ${pct(last.bitter)} (ortalama ${last.avg.toFixed(1)}) · isyan ${P.revolts.length} ${P.revolts.map((r) => `[G${r.day} ${r.n} kişi, elebaşı ${r.leader ?? '-'} ${r.leaderLoyalty} / en düşük ${r.minLoyalty}]`).join(' ')} · terk eden ${P.left.length} ${P.left.map((l) => `${l.name}:${l.tier}`).join(', ')} · taziye ${P.condolences} · armağan ${P.gifts}`);
  { const d = P.daily; const at = (k) => d.find((x) => x.day === k) ?? d.at(-1); const lastDay = d.at(-1)?.day ?? 0; console.log(`(29.10b) profil ${options.profile ?? 'normal'}: nüfus başlangıç ${d[0]?.pop} · G20 ${at(20)?.pop} · son ${d.at(-1)?.pop} · güven G20 ${at(20)?.trust} · G30 ${at(30)?.trust} · son ${d.at(-1)?.trust} · son 10 günde yeni isyan ${P.revolts.filter((r) => r.day > lastDay - 10).length} · isyan günleri ${P.revolts.map((r) => r.day)}`); }
  riteStats.profile = { maxBitter, lastLoyal: last.loyal, lastBitter: last.bitter, revolts: P.revolts, left: P.left, condolences: P.condolences, gifts: P.gifts };
}
if (options.profile === 'novice') {
  const N = await page.evaluate(() => ({ ...window.__nov, doneGoals: window.game.state.milestones ? Object.keys(window.game.state.milestones).length : 0 }));
  const sum = (o) => Object.entries(o).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k}=${v}`).join(' ');
  const tot = (o) => Object.values(o).reduce((a, b) => a + b, 0);
  console.log(`(30.6) acemi: Köy G${N.tiers[2] ?? '-'} · Kasaba G${N.tiers[3] ?? '-'} · hedef ${N.doneGoals}/14 · 0'da en uzun gün ${JSON.stringify(N.zeroLongest)} · ilk 5 günde yiyecek en düşük ${Number.isFinite(N.foodMin5) ? Math.round(N.foodMin5) : '-'}`);
  console.log(`(30.6) altın gelir ${tot(N.gold.in)}: ${sum(N.gold.in)} · gider ${tot(N.gold.out)}: ${sum(N.gold.out)}`);
  console.log(`(30.6) Krallık Vergisi: ${N.levy.map((l) => `G${l.day}${l.ok ? (l.goods ? '+malla' : '✓') : '✗'}(${l.amount})`).join(' ') || '-'} · ceza ${N.levy.filter((l) => !l.ok).length}`);
  console.log(`(30.6) karar günlüğü (gün:sıradaki:yer:odun/taş): ${(N.dbg ?? []).filter((d, i, a) => i === 0 || d.next !== a[i - 1].next || !d.spot).slice(0, 60).map((d) => `${d.day}:${d.next}:${d.spot ? 'y' : 'N'}:${d.wood}/${d.stone}`).join(' ')}`);
  console.log(`(30.6) gün gün altın: ${N.daily.map((d) => `${d.day}:${d.gold}`).join(' ')}`);
  console.log(`(30.6) gün gün nüfus/yapı/yük/refah: ${N.daily.filter((d) => d.day % 4 === 0).map((d) => `${d.day}:${d.m.population}/${d.m.buildings}/${d.m.upgraded}/${Math.round(d.m.welfare)}`).join(' ')}`);
  console.log(`(30.6) gün gün yiyecek: ${N.daily.map((d) => `${d.day}:${d.food}`).join(' ')}`);
  riteStats.novice = N;
}
{
  // (30.3) kararın ağırlığı: ilk Homurdanan günü (Homurdanan + Kırgın >= %30), ilk iş bırakma, isyan, terk eden, 30. gün hazinesi, son nüfus
  const W = await page.evaluate(() => ({ ...window.__weightStats, revolts: window.__profileStats.revolts.map((r) => r.day), left: window.__profileStats.left.length }));
  const d = W.daily;
  const pct = (v) => `%${Math.round(100 * v)}`;
  const from = W.heavyDay ?? 0;
  const firstGrum = d.find((x) => x.day >= from && x.grum + x.bitter >= 0.3)?.day ?? null;
  const strikeDays = [...new Set(W.strikes.map((x) => x.day))];
  const g30 = (d.find((x) => x.day === 30) ?? d.at(-1))?.gold;
  const last = d.at(-1) ?? {};
  const rel = (day) => (day === null || day === undefined ? '-' : W.heavyDay !== null ? `G${day} (+${day - W.heavyDay})` : `G${day}`);
  let extra = '';
  if (W.switchDay !== null) {
    const after = d.filter((x) => x.day > W.switchDay && x.day <= W.switchDay + 12);
    const calmDay = after.find((x) => x.bitter < 0.25)?.day ?? null;
    const lastDay = last.day ?? 0;
    extra = ` · geçiş G${W.switchDay} (nüfus ${W.switchPop}) · Kırgın < %25 ${calmDay ? `G${calmDay}` : 'olmadı'} (en çok ${pct(Math.max(0, ...after.map((x) => x.bitter)))}) · son 6 günde yeni isyan ${W.revolts.filter((r) => r > lastDay - 6).length} · son nüfus / geçiş ${pct((last.pop ?? 0) / Math.max(1, W.switchPop))}`;
  }
  if (options.famine) {
    const fd = Number(options.famine === true ? 5 : options.famine);
    const from = W.lowDay ?? fd;
    const hit = d.find((x) => x.day > from && x.pulse && x.pulse.dir === 'down' && x.pulse.top.includes('hunger'));
    extra += ` · kıtlık G${fd} (kiler boşaldı: ${W.lowDay ? `G${W.lowDay}` : '-'}): Nabız düşüşte + "açlık" ilk üçte ${hit ? `G${hit.day} (+${hit.day - from})` : 'olmadı'} · yiyecek ${d.filter((x) => x.day >= fd).map((x) => `${x.food}(+${x.gain}/-${x.loss}, aç ${x.hangry}, bahçe ${x.gardens})`).join(' ')} · Nabız ${d.filter((x) => x.day >= fd).map((x) => (x.pulse ? `${x.pulse.face}${x.pulse.dir === 'down' ? '↓' : x.pulse.dir === 'up' ? '↑' : '→'}${x.avg.toFixed(1)}[${x.pulse.top.map((k, i) => `${k}${x.pulse.pts?.[i] ?? ''}`).join(',')}]` : '-')).join(' ')}`;
  }
  console.log(`(30.3) ${options.profile ?? 'normal'}: Ağır Vergi ${W.heavyDay !== null ? `G${W.heavyDay}` : '-'} · Homurdanan+Kırgın >= %30 ${rel(firstGrum)} · ilk iş bırakma ${rel(strikeDays[0])} · iş bırakma günü ${strikeDays.length} · isyan ${W.revolts.length} · terk eden ${W.left} · G30 hazine ${g30} · son nüfus ${last.pop} · son gün Homurdanan ${pct(last.grum ?? 0)} / Kırgın ${pct(last.bitter ?? 0)} / Memnun+ ${pct(last.pleased ?? 0)}${extra}`);
  riteStats.weight = { heavyDay: W.heavyDay, firstGrum, strikeDays, revolts: W.revolts, left: W.left, g30, lastPop: last.pop, last, switchDay: W.switchDay, switchPop: W.switchPop, daily: d };
}
console.log(`(29.7) anma töreni ${riteStats.held} (vefat günü ${riteStats.deathDays}, töreni gelmiş ${riteStats.dueDeathDays}) · ortalama katılım ${riteStats.attendance.toFixed(1)} · 20:00'de süren tören görevi ${riteStats.late} · özel gün kutlanan ${riteStats.celebrated} / unutulan ${riteStats.forgotten} (%${Math.round((100 * riteStats.celebrated) / Math.max(1, riteStats.celebrated + riteStats.forgotten))})`);
const crimeStats = await page.evaluate(() => {
  // (32.1) suç motoru: işlenen / yakalanan / tür dağılımı / günlük en çok / ilk suç günü / kapanan dava
  const log = window.__crimeLog ?? [];
  const perDay = {};
  const byType = {};
  const byMotive = {};
  for (const e of log) {
    perDay[e.day] = (perDay[e.day] ?? 0) + 1;
    byType[e.crime] = (byType[e.crime] ?? 0) + 1;
    byMotive[e.motive] = (byMotive[e.motive] ?? 0) + 1;
  }
  const j = window.game.state.justice;
  return {
    committed: log.length,
    caught: log.filter((e) => e.caught).length,
    guard: log.filter((e) => e.guard).length,
    byType,
    byMotive,
    maxPerDay: Math.max(0, ...Object.values(perDay)),
    firstDay: log[0]?.day ?? null,
    open: j?.cases.length ?? 0,
    closed: j?.log.length ?? 0,
    days: log.map((e) => e.day),
    expected: Math.round((window.__crimeExpect?.sum ?? 0) * 10) / 10,
    activeDays: window.__crimeExpect?.days ?? 0,
    planned: window.__crimeExpect?.planned ?? 0,
    dropped: window.__crimeExpect?.dropped ?? 0,
    busy: window.__crimeExpect?.busy ?? {},
    decisions: window.__crimeExpect?.decisions ?? null,
    nulls: window.__crimeExpect?.nulls ?? null,
    hours: window.__crimeExpect?.hours ?? {},
    noOption: window.__crimeExpect?.noOption ?? {},
    log: log.map((e) => [e.day, e.crime, e.motive, e.caught ? 1 : 0, e.guard ? 1 : 0, e.edu, e.club, e.court ? 1 : 0]), // (32.6a)
    expose: window.__crimeExpose ?? null,
  };
});
const courtStats = await page.evaluate(() => {
  // (32.2) Adalet Sarayı: davalar, bantlar, sürgün, ortalama karar süresi, cezasızlık, yakalanma oranı
  const s = window.game.state;
  const J = window.__justiceMod;
  const st = s.justice?.stats?.court ?? {};
  const built = s.buildings.find((b) => b.type === 'courthouse' && b.functional);
  const C = window.__court ?? { decided: 0, waitH: 0, impMax: 1, byJudge: {} };
  const log = s.justice?.log ?? [];
  const decided = log.filter((k) => k.verdict?.by === 'court');
  return {
    judge: window.__judge,
    builtDay: window.__courtDay ?? null,
    built: Boolean(built),
    cases: decided.length + (s.justice?.cases ?? []).filter((k) => k.court).length,
    bands: { fair: st.fair ?? 0, harsh: st.harsh ?? 0, cruel: st.cruel ?? 0, lenient: st.lenient ?? 0, lax: st.lax ?? 0 },
    stale: st.stale ?? 0,
    exiled: st.exiled ?? 0,
    revealed: st.revealed ?? 0,
    elder: log.filter((k) => k.verdict?.by === 'elder').length,
    sentences: C.byJudge,
    avgDecisionHours: C.decided ? Math.round((C.waitH / C.decided) * 10) / 10 : null,
    impunityMax: Math.round(C.impMax * 100) / 100,
    impunityEnd: J ? Math.round(J.impunityFactor(s) * 100) / 100 : 1,
    solvedRatio: J ? Math.round(J.solvedRatio(s) * 100) / 100 : 1,
    record: J ? J.justiceRecord(s) : null,
    // saraydan sonra: işlenen / yakalanan (suçüstü + sonradan konuşan tanık), Halk tepkisi, kararların güven etkisi, son ortalama sadakat
    after: (() => {
      const d0 = window.__courtDay;
      if (d0 === undefined) return null;
      const L = (window.__crimeLog ?? []).filter((e) => e.day >= d0);
      const caught = L.filter((e) => e.caught).length + (C.revealedLog ?? 0);
      return { days: s.time.day - d0, committed: L.length, caught, ratio: L.length ? Math.round((caught / L.length) * 100) / 100 : null };
    })(),
    feedback: C.feedback ?? 0,
    trustFx: C.trustFx ?? 0,
    loyaltyAvg: (() => { const a = s.characters.filter((c) => !c.role && !c.isChild); return a.length ? Math.round((a.reduce((t, c) => t + (c.loyalty ?? 0), 0) / a.length) * 10) / 10 : 0; })(),
  };
});
const renownStats = await page.evaluate(() => {
  // (32.3) Kasaba Şöhreti: itibar seyri (G10/20/30/40/50, sonra her 10 gün), kademe günleri, hedefin en büyük katkıları, lütuflar
  const s = window.game.state;
  const R = window.__renown ?? { series: {}, tiers: [], grants: [], built: {}, targets: {} };
  const at = {};
  for (const [d, v] of Object.entries(R.series)) if (Number(d) % 10 === 0) at[d] = v;
  const vals = Object.values(R.series);
  const RN = window.__renownMod;
  const t = RN ? RN.renownTarget(s) : null;
  return {
    on: Boolean(s.renown),
    at, end: Math.round((s.crown?.reputation ?? 0) * 10) / 10,
    min: vals.length ? Math.min(...vals) : null, max: vals.length ? Math.max(...vals) : null,
    avg: vals.length ? Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 10) / 10 : null,
    levelDays: Object.values(R.series).reduce((m, v) => { const k = RN ? RN.renownLevelOf(v).key : '?'; m[k] = (m[k] ?? 0) + 1; return m; }, {}),
    tiers: R.tiers, targets: R.targets, target: t ? t.target : null, top: t ? t.parts.slice(0, 3).map((p) => `${p.label} ${p.value}`) : [],
    grants: R.grants, built: R.built, streak: s.renown?.gozdeStreak ?? 0, streakMax: R.streakMax ?? 0, readyDays: R.readyDays ?? 0, eligibleDays: R.eligibleDays ?? 0, series: R.series,
    levyGold: R.levyGold, levyPaid: R.levyPaid, levyFailed: R.levyFailed, joined: R.joined, skilled: R.skilled, joinLog: R.joinLog ?? [],
  };
});
const uniStats = await page.evaluate(() => {
  // (32.4) Darülfünun: öğrenci-gün, mezun, yarım bırakan, bölüm dağılımı, çırak mezun / Başusta, eğitimli payı, ders saatinde çalışmayan genç-saat
  const s = window.game.state;
  const U = window.__uni ?? { log: [], eduAt: {} };
  const st = s.university ?? {};
  const adults = s.characters.filter((c) => !c.role && !c.isChild && c.lifeStage !== 'youth');
  const count = (k) => U.log.filter((e) => e.kind === k).length;
  const RN = window.__renownMod;
  return {
    built: U.builtDay, noSpot: U.noSpot ?? 0, lack: U.lack ?? {}, admitted: count('admitted'), graduated: count('graduated'), dropped: count('dropped'),
    studentDays: st.studentDays ?? 0, youthHoursLost: Math.round(((st.lectureMinutes ?? 0) / 60) * 10) / 10, fields: st.fields ?? {},
    apprentices: st.apprentices ?? 0, grandmasters: st.grandmasters ?? 0, students: s.characters.filter((c) => c.higherStudy).length,
    graduatesAlive: s.characters.filter((c) => c.graduate).length, educatedShare: adults.length ? Math.round((adults.filter((c) => c.educated || c.graduate).length / adults.length) * 100) / 100 : 0,
    renownEducation: RN ? Math.round(RN.renownEducation(s) * 1000) / 1000 : 0, eduAt: U.eduAt,
    firstGraduate: U.log.find((e) => e.kind === 'graduated')?.day ?? null,
    apprentice: { graduated: s.apprenticeship?.graduated ?? 0, grandmasters: s.apprenticeship?.grandmasters ?? 0 },
    apLog: U.apLog ?? [], log: U.log, apDaily: U.apDaily ?? {},
  };
});
const clubStats = await page.evaluate(() => {
  // (32.5) Hobi evleri: kulüp başına üye ve buluşma, ortalama katılım, ürünler; kulüplü / kulüpsüz yetişkinlerin ortalama doyumu ve dost sayısı
  const s = window.game.state;
  const CL = window.__clubStats ?? { built: {}, sessions: [], works: [], left: {}, crowdBy: {}, founded: {} };
  const R = window.__relMod;
  const adults = s.characters.filter((c) => !c.role && !c.isChild);
  const friends = (c) => (R ? R.topFriends(s, c, 99, 'friend').length : 0);
  const group = (list) => ({ n: list.length, satisfaction: list.length ? Math.round((list.reduce((a, c) => a + (c.satisfaction ?? 0), 0) / list.length) * 10) / 10 : null, friends: list.length ? Math.round((list.reduce((a, c) => a + friends(c), 0) / list.length) * 100) / 100 : null, social: list.length ? Math.round(list.reduce((a, c) => a + c.needs.social, 0) / list.length) : null });
  const per = {};
  for (const k of window.__clubTypes ?? []) {
    const ses = CL.sessions.filter((x) => x.key === k);
    per[k] = { built: CL.built[k] ?? null, founded: CL.founded[k] ?? null, members: s.characters.filter((c) => c.club?.key === k).length, sessions: ses.length, attendance: ses.length ? Math.round((ses.reduce((a, x) => a + x.n / Math.max(1, x.members), 0) / ses.length) * 100) / 100 : null, works: CL.works.filter((w) => w.key === k).length, planned: s.clubs?.[k]?.planned ?? null, realized: s.clubs?.[k]?.realized ?? null, madeUp: s.clubs?.[k]?.madeUp ?? 0, skips: Object.entries(CL.skipped ?? {}).filter(([x]) => x.startsWith(`${k}:`)).reduce((a, [, v]) => a + v, 0), lead: s.clubs?.[k]?.lead ?? null, kinds: CL.works.filter((w) => w.key === k).reduce((o, w) => ((o[w.kind] = (o[w.kind] ?? 0) + 1), o), {}) };
  }
  const RN = window.__renownMod;
  return { per, skipped: CL.skipped ?? {}, emptyActs: CL.emptyActs ?? {}, exhibition: CL.exhibition, joined: CL.joined, left: CL.left, crowd: CL.crowd, crowdBy: CL.crowdBy, members: group(adults.filter((c) => c.club)), others: group(adults.filter((c) => !c.club)), all: group(adults), renownClubs: RN ? Math.round(RN.renownClubs(s) * 1000) / 1000 : 0 };
});
console.log(`(32.5) kulüpler: ${Object.entries(clubStats.per).map(([k, v]) => `${k} ${v.built ? `G${v.built}` : 'yok'} üye ${v.members} buluşma ${v.sessions} katılım ${v.attendance === null ? '-' : `%${Math.round(v.attendance * 100)}`}${v.planned !== null ? ` planlanan ${v.planned} gerçekleşen ${v.realized ?? 0} (telafi ${v.madeUp})` : ''}${v.lead ? ` yol ${v.lead.tiles} karo` : ''} ürün ${v.works}${Object.keys(v.kinds).length ? ` ${JSON.stringify(v.kinds)}` : ''}`).join(' · ')} · olmayan ${JSON.stringify(clubStats.skipped)} (boş buluşmada üyeler ${JSON.stringify(clubStats.emptyActs)}) · sergi ${clubStats.exhibition ? `G${clubStats.exhibition}` : '-'} · katılan ${clubStats.joined} ayrılan ${JSON.stringify(clubStats.left)} · akşam kalabalığı ${clubStats.crowd} sakin-saat ${JSON.stringify(clubStats.crowdBy)} · doyum / dost / sosyallik: kulüplü ${clubStats.members.n} (${clubStats.members.satisfaction} / ${clubStats.members.friends} / ${clubStats.members.social}) kulüpsüz ${clubStats.others.n} (${clubStats.others.satisfaction} / ${clubStats.others.friends} / ${clubStats.others.social}) hepsi (${clubStats.all.satisfaction} / ${clubStats.all.friends} / ${clubStats.all.social}) · itibar kulüp payı ${clubStats.renownClubs}`);
console.log(`(32.4) Darülfünun: ${uniStats.built ? `kurulu (G${uniStats.built})` : `yok${uniStats.noSpot ? ` (yer yok ×${uniStats.noSpot})` : ''}${Object.keys(uniStats.lack).length ? ` (eksik ${JSON.stringify(uniStats.lack)} saat)` : ''}`} · kabul ${uniStats.admitted} · mezun ${uniStats.graduated}${uniStats.firstGraduate ? ` (ilk G${uniStats.firstGraduate})` : ''} · yarım ${uniStats.dropped} · şu an öğrenci ${uniStats.students} · öğrenci-gün ${uniStats.studentDays} · ders saatinde çalışmayan genç-saat ${uniStats.youthHoursLost} · bölüm ${JSON.stringify(uniStats.fields)} · çırak mezun ${uniStats.apprentices} (Başusta ${uniStats.grandmasters}) · eğitimli payı %${Math.round(uniStats.educatedShare * 100)} · itibar eğitim payı ${uniStats.renownEducation} · çıraklık mezunu ${uniStats.apprentice.graduated} / Başusta ${uniStats.apprentice.grandmasters}`);
console.log(`(32.3) itibar: ${renownStats.on ? 'açık' : 'kapalı'} · ${Object.entries(renownStats.at).map(([d, v]) => `G${d} %${v}`).join(' ')} · son %${renownStats.end} (ort ${renownStats.avg}, en az ${renownStats.min}, en çok ${renownStats.max}) · kademe günleri ${JSON.stringify(renownStats.levelDays)} · geçişler ${renownStats.tiers.map((x) => `G${x.day}${x.up ? '▲' : '▼'}${x.key}`).join(' ') || '-'} · hedef ${renownStats.target} (${renownStats.top.join(' · ')}) · lütuf ${renownStats.grants.map((g) => `${g.key}@G${g.day}`).join(' ') || '-'} kurulan ${JSON.stringify(renownStats.built)} · Krallık Vergisi ${renownStats.levyPaid}/${renownStats.levyPaid + renownStats.levyFailed} toplam ${renownStats.levyGold} altın · göçmen ${renownStats.joined} (Kalfa ${renownStats.skilled})`);
console.log(`(32.2) saray: ${courtStats.built ? `kurulu (G${courtStats.builtDay ?? '-'})` : 'yok'} · hâkim ${courtStats.judge} · dava ${courtStats.cases} · bant ${JSON.stringify(courtStats.bands)} · sürüncemede ${courtStats.stale} · sürgün ${courtStats.exiled} · tanık konuştu ${courtStats.revealed} · Muhtar ${courtStats.elder} · ceza ${JSON.stringify(courtStats.sentences)} · ort. karar ${courtStats.avgDecisionHours ?? '-'} sa · cezasızlık en çok ×${courtStats.impunityMax} / son ×${courtStats.impunityEnd} · yakalanma %${Math.round(courtStats.solvedRatio * 100)} (saraydan sonra ${courtStats.after ? `${courtStats.after.caught}/${courtStats.after.committed}` : '-'}) · Halk tepkisi ${courtStats.feedback} · kararların güven etkisi ${courtStats.trustFx} · ort. sadakat ${courtStats.loyaltyAvg}`);
console.log(`(32.1) suç: ${crimeStats.committed} işlendi · ${crimeStats.caught} yakalandı (bekçi ${crimeStats.guard}) · tür ${JSON.stringify(crimeStats.byType)} · motivasyon ${JSON.stringify(crimeStats.byMotive)} · günlük en çok ${crimeStats.maxPerDay} · ilk G${crimeStats.firstDay ?? '-'} · açık dava ${crimeStats.open} · beklenen ${crimeStats.expected} (${crimeStats.activeDays} etkin gün) · plan ${crimeStats.planned} / düşen ${crimeStats.dropped}${crimeStats.decisions ? ` · plan saatleri ${JSON.stringify(crimeStats.hours)} · vakti gelince ${JSON.stringify(crimeStats.busy)} · kararlar ${JSON.stringify(crimeStats.decisions)} · boş ${JSON.stringify(crimeStats.nulls)}` : ''}`);
console.log(`(30.4b) olay: ${midStats.distinct} farklı (${midStats.log.length} karar; G20 sonrası ${midStats.freshAfter20}/${midStats.after20} yeni) · hedef ${midStats.milestones}/14 (${midStats.doneIds.join(',')}) · ${midStats.log.join(' ')}`);
console.log(`(29.5) Omuz Omuza ${bondStats.side} · Diken Üstünde ${bondStats.rub} · en az bir kez Omuz Omuza alan ${bondStats.ever}/${bondStats.pop} (%${Math.round((100 * bondStats.ever) / Math.max(1, bondStats.pop))}) · Diken Üstünde alan ${bondStats.everRub} · en çok birlikte çalışan çiftler: ${bondStats.pairs.join(', ') || '-'}`);
const so = mon.social;
console.log(
  `(19. aşama) evli çift ${so.couples} (aynı evde ${so.couplesTogether}) · randevu ${so.dates} · düğün kutlaması ${so.parties} · akşam yemeği ${so.dinners} · ` +
    `boşalan ev ${so.homesFreed} · dedikodu ${so.gossip} (dolaşan haber ${so.news}) · müzik ${so.serenades} · hayvan sevme ${so.cuddles} · kitap ${so.books} · ` +
    `huylar ${JSON.stringify(so.quirks)} · nüfus en az ${so.minPop} · en çok evsiz ${so.homelessMax} · sosyal sıkışma ${so.stuck.length}${so.stuck.length ? `: ${so.stuck.slice(0, 3).join(' | ')}` : ''}`
);
{
  const z = mon.citizens;
  const P = z.petitions;
  console.log(
    `(21. aşama) Yönetim Güveni %${z.trust} (en az %${z.trustMin}, en çok %${z.trustMax}) · isyan ${z.revolts} (${z.revoltHours} saat) · yağma ${z.raids} (${z.lootedGoods} mal, ${z.lootedGold} altın) · acil dağıtım ${z.reliefs} · ` +
      `dilekçe ${P.made} (karşılanan ${P.fulfilled}, reddedilen ${P.rejected}, süresi dolan ${P.expired}, açık ${P.open}; kabul ${P.accepted}) · yevmiye ${z.wages} altın · alışveriş ${z.purchases} · çantadan yemek ${z.bagMeals} · keselerde ${z.coins} altın, çantalarda ${z.items} eşya`
  );
}
{
  const k = mon.crown;
  console.log(
    `(22. aşama) iç vergi ${k.rate} · ${k.collections} tahsilat (+${k.taxGold} altın, ${k.taxGoods} birim öşür) · Krallık Vergisi ${k.paid}/${k.levies} ödendi (ceza ${k.failed}) · ` +
      `itibar %${k.reputation} · ferman teslim ${k.delivered}, başarısız ${k.decreesFailed} · Kraliyet Beratı ${k.statueRight ? 'var' : 'yok'}, heykel ${k.statues} · terk eden ${k.emigrants} (terk ediş ${k.exodusHours} saat)`
  );
}
{
  const c = mon.crisis;
  console.log(
    `(23. aşama) tehlike sıklığı ${c.difficulty} · Su Kuyusu ${c.wells}, Gözcü Kulesi ${c.towers} (nöbetteki bekçi ${c.guards}, biten nöbet vardiyası ${report.stats.patrolShifts}) · yangın ${c.fires} (söndürülen ${c.extinguished}, hasar bırakan ${c.burned}; ${c.fireHours} yangın saati) · ` +
      `haydut baskını ${c.raids} (püskürtülen ${c.repelled}, haraç ${c.tributes}, hazırlıksız ${c.caught}; seçimler ${JSON.stringify(report.stats.raidChoices ?? {})}) · yaralanma ${c.injuries} (şifacıda iyileşen ${c.treated}, şu an ${c.injuredNow}; ${c.injuredHours} yaralı saati) · ` +
      `tamir ${c.repairs} (şu an hasarlı ${c.damagedNow}, yanan ${c.burningNow}; ${c.damagedHours} hasarlı yapı saati, 3 günü aşan ${c.longDamaged})`
  );
}
{
  const f = mon.food;
  const a = mon.agri;
  const A = report.stats.agri ?? {};
  const r = mon.refinery;
  console.log(
    `(24. aşama) gıda güvencesi: kişi başı en düşük besin ${f.minPerCap} (ortalama ${f.avgPerCap}), kritik gıda saati ${f.criticalHours}, sonda ${f.end} besin` +
      (a
        ? ` · Ürün Silosu ${a.silos} (+${a.granaryCapacity}) · bahçeler ${a.gardens || '-'} · bahçe-saat ${JSON.stringify(a.cropHours)} · keten ${a.flax}, şerbetçiotu ${a.hops} · ` +
          `bozulan ${JSON.stringify(a.spoiled)} · ekim değişikliği ${a.switches} (Buğday'a ${A.toGrain ?? 0}, Keten'e ${A.toFlax ?? 0}, Şerbetçiotu'na ${A.toHops ?? 0}; gıda kritik ${A.critical ?? 0}, depo dolu ${A.fullBack ?? 0})`
        : '') +
      (mon.trade ? ` · (24.3) Ticaret İskelesi ${mon.trade.posts} · ziyaret ${mon.trade.visits} · sözleşme ${mon.trade.completed} (+${mon.trade.goldEarned} altın; ${JSON.stringify(mon.trade.exported)}) · ithalat ${mon.trade.imports} paket (-${mon.trade.goldSpent} altın; ${JSON.stringify(mon.trade.imported)}) · rezerv için bekletilen ${(report.stats.trade ?? {}).held ?? 0} · pazar ${JSON.stringify(mon.trade.market)}` : '') +
      (r ? ` · (24.2) Dokuma Tezgâhı ${r.looms}, Şerbethane ${r.breweries} · dokunan kumaş ${r.clothWoven}, yapılan fıçı ${r.sherbetMade} (stok ${r.cloth} / ${r.sherbet}) · handa içilen şerbet ${r.served}, handaki fıçı ${r.innCasks} · testi ${r.jugs} (içilen ${r.jugsDrunk}) · Dayanıklı Giysi ${r.garments} (giyen ${r.dressed}) · refah katkısı +${r.welfare} · açken çalışan lüks işçi ${r.hungryLuxury}` : '')
  );
}
if (mon.heirloom) {
  const H = mon.heirloom;
  console.log(
    `(25.5) yadigâr: oluşan ${H.state.created}, devredilen ${H.state.transfers}, arşivde ${H.state.archive} · ilk devir ${H.first ? `${H.first.elder} -> ${H.first.heir} (${H.first.item}, G${H.first.day})` : '-'} · taşınan ${H.carried.join(', ') || '-'}`
  );
}
if (mon.lineage) {
  const L = mon.lineage;
  console.log(
    `(25.4) Aile Kütüğü: kuşaklar ${JSON.stringify(L.generations)} · ocak ${L.families} · evli 2. kuşak ${L.gen2Married} · 2. kuşak düğünü ${L.state.gen2Weddings} ` +
      `(ilki ${L.firstGen2Couple ? `${L.firstGen2Couple.a} & ${L.firstGen2Couple.b}, G${L.firstGen2Couple.day}` : '-'}) · Yeni Yuva ${L.state.newHomes}, Geniş Aile ${L.state.extended}, ` +
      `konut dilekçesi ${L.state.petitions} · Ocak Devri ${L.state.handovers}`
  );
}
if (mon.temperament) {
  const T = mon.temperament;
  const gen = ['craftsman', 'entrepreneur', 'philosopher', 'festive'].map((k) => `${k} ${T.counts[k] ?? 0}`).join(', ');
  console.log(
    `(25.3) mizaç: yeni nesil huylar ${gen} (en çok ${T.maxGeneration}) · gelişen ${T.state.developed} (aile ${T.state.family}, usta ${T.state.mentor}, meslek ${T.state.craft}, özgün ${T.state.self}) · ` +
      `Şenlik aurası ${Math.round(T.state.auraMinutes)} dk · yeni dilekçeler ${JSON.stringify(T.petitions)}`
  );
}
if (mon.apprentice) {
  const P = mon.apprentice;
  console.log(
    `(25.2) çıraklık: açık kapı ${P.open} · çırak ${P.active} (en çok ${P.maxActive}; ${P.list.join(', ') || '-'}) · yazılan ${P.state.enrolled}, mezun ${P.state.graduated} · ` +
      `Gururlu Usta ${P.state.masters} · çırak mesaisi ${Math.round(P.state.minutes / 60)} sa · çırak işi ${P.state.crafted} (satılan ${P.state.sold}, +${P.state.coins} altın) · ` +
      `ustasız çırak ${P.orphanSamples} örnek · yetişkin çırak ${P.adultApprentices} · (28.2) Başusta ${P.grandmasters.length} (${P.grandmasters.join(', ') || '-'}), hammaddesiz üretim ${P.state.grandmasterSaved ?? 0}`
  );
}
if (mon.life) {
  const L = mon.life;
  const ages = L.ages.length ? `${Math.min(...L.ages)}-${Math.max(...L.ages)}` : '-';
  console.log(
    `(25.1) yaşam evreleri: çocuk ${L.counts.child}, genç ${L.counts.youth}, yetişkin ${L.counts.adult}, Kıdemli Bilge ${L.counts.elder} (emekli ${L.retired}) · ` +
      `en çok bilge ${L.maxElders}, en çok genç ${L.maxYouth} · yaş aralığı ${ages} · unvanı alan bilge ${L.state.elders ?? 0}, yetişkinliğe geçen genç ${L.state.adults ?? 0} · ` +
      `nasihat ${Math.round(L.state.adviceMinutes ?? 0)} dk · işteki emekli ${L.retiredWorking} · emeklilik gecikmesi ${L.retireLag}`
  );
  // (28.3) Sürdürülebilir kuşak döngüsü
  console.log(
    `(28.3) nüfus ${L.population} (kotaya sayılan ${L.active}) · Saygın Büyük ${L.venerable.length} (${L.venerable.join(', ') || '-'}; toplam olan ${L.state.venerables ?? 0}) · vefat ${L.state.deaths ?? 0} (kaza ${L.state.accidents ?? 0}; son: ${L.state.lastDeath ? `${L.state.lastDeath.name} ${L.state.lastDeath.age} yaşında G${L.state.lastDeath.day} ${L.state.lastDeath.cause}` : '-'}) · ` +
      `doğum ${L.births} · ömrü atanmamış ${L.lifespanMissing} · yataklı Saygın Büyük ${L.venerableWithHome}`
  );
  // (29.2) Ruh halleri
  const md = L.moodlets;
  if (md) {
    const total = Object.values(md.given).reduce((x, y) => x + y, 0);
    console.log(`(29.2) verilen moodlet ${total}: ${Object.entries(md.given).sort((x, y) => y[1] - x[1]).map(([k, v]) => `${k} ${v}`).join(' · ')}`);
    console.log(`(29.2) yas tutan ${md.mourners} · anma ${md.grieved} · teselli ${md.consoled} (travmaya göre ${JSON.stringify(md.consoledBy ?? {})}) · son gün ${JSON.stringify(md.now)} · baskın ruh hali ${JSON.stringify(md.feels)} · ortalama iş çarpanı ${md.work ? (md.work.sum / md.work.n).toFixed(3) : '-'} (en düşük ${md.work?.min.toFixed(2)}, en yüksek ${md.work?.max.toFixed(2)}) · en çok ${md.max} moodlet`);
  }
  // (29.3) Arzular, korkular ve yaşam doyumu
  const wd = L.wants;
  if (wd) {
    const W = wd.stats;
    const sum = (o) => Object.values(o ?? {}).reduce((x, y) => x + y, 0);
    const keys = (a, b) => [...new Set([...Object.keys(a ?? {}), ...Object.keys(b ?? {})])];
    const pct = (a, b) => (b ? `%${Math.round((100 * a) / b)}` : '-');
    console.log(`(29.3) arzu: dolan ${sum(W.rolled)} · gerçekleşen ${sum(W.fulfilled)} (${pct(sum(W.fulfilled), sum(W.rolled))}) · süresi dolan ${sum(W.expired)} · aktif ${wd.active} · ömür boyu dilek ${wd.wishes}`);
    console.log(`(29.3) arzu anahtarları (dolan/gerçekleşen/süresi dolan): ${keys(W.rolled, W.fulfilled).map((k) => `${k} ${W.rolled[k] ?? 0}/${W.fulfilled[k] ?? 0}/${W.expired[k] ?? 0}`).join(' · ')}`);
    console.log(`(29.3) korku: dolan ${sum(W.fearsRolled)} · gerçekleşen ${sum(W.realized)} (${pct(sum(W.realized), sum(W.fearsRolled))}) · geçen ${sum(W.passed)} · aktif ${wd.activeFears}`);
    console.log(`(29.3) korku anahtarları (dolan/gerçekleşen/geçen): ${keys(W.fearsRolled, W.realized).map((k) => `${k} ${W.fearsRolled[k] ?? 0}/${W.realized[k] ?? 0}/${W.passed[k] ?? 0}`).join(' · ')}`);
    console.log(`(29.3) son gün doyum: ortalama ${wd.avg?.toFixed(1)} (en düşük ${wd.min}, en yüksek ${wd.max}; ${wd.n} yetişkin) · kademeler ${JSON.stringify(wd.tiers)} · ortalama fearStreak ${wd.fearStreak.toFixed(2)}`);
  }
  // (29.4) Kalıcı kişilik evrimi
  const ev = L.evolution;
  if (ev) {
    const E = ev.stats;
    const sum = (o) => Object.values(o ?? {}).reduce((x, y) => x + y, 0);
    const pct = (a, b) => (b ? `%${Math.round((100 * a) / b)}` : '-');
    const list = (o) => Object.entries(o ?? {}).sort((x, y) => y[1] - x[1]).map(([k, v]) => `${k} ${v}`).join(' · ') || '-';
    console.log(`(29.4) değişim ${E.total} (edinim ${sum(E.acquired)} · dönüşüm ${sum(E.turned)} · derinleşme ${sum(E.deepened)}) · artı yön ${ev.dir.plus} / eksi yön ${ev.dir.minus} · değişim yaşayan sakin ${ev.evolved}/${ev.ever} (${pct(ev.evolved, ev.ever)})`);
    console.log(`(29.4) türe ve özelliğe göre: edinim { ${list(E.acquired)} } · dönüşüm { ${list(E.turned)} } · derinleşme { ${list(E.deepened)} }`);
    console.log(`(29.4) son gün özellik dağılımı (${ev.n} yetişkin): ${list(ev.traitDist)} · en yaygın %${Math.round((100 * Math.max(0, ...Object.values(ev.traitDist))) / Math.max(1, ev.n))} · derin ${ev.deepNow} · üç özellikli ${ev.threeNow}`);
    console.log(`(29.4) eksen değerleri: ortalama ${ev.avg?.toFixed(2)} (mutlak ${ev.avgAbs?.toFixed(2)}) · en düşük ${ev.min} · en yüksek ${ev.max} · eğilim ipucu gösteren ${ev.hinted}`);
    console.log(`(29.4) değişim nedenleri: ${list(ev.causes)}`);
    if (options.pushes) console.log(`(29.4) karakter başına günlük net katkı (eksen: n min/p10/p25/p50/p75/p90/max): ${(ev.perDay ?? []).map((d, i) => `#${i} ${d.n} ${d.min}/${d.p10}/${d.p25}/${d.p50}/${d.p75}/${d.p90}/${d.max}`).join(' | ')}`);
    if (options.pushes) console.log(`(29.4) katkı dökümü (eksen:kaynak n / net / mutlak): ${Object.entries(ev.pushes ?? {}).sort((x, y) => y[1].abs - x[1].abs).slice(0, 40).map(([k, v]) => `${k} ${v.n}/${v.sum}/${v.abs}`).join(' · ')}`);
    for (const e of ev.log.slice(0, 12)) console.log(`  G${e.day} ${e.name} (${e.stage}) ${e.kind} ${e.from ? `${e.from} -> ` : ''}${e.to} [${e.cause ?? '-'}]${e.journal ? ` · "${e.journal}"` : ''}`);
  }
  // (29.1) Sosyal kimya ve duygusal etiketler
  const ch = L.chemistry;
  if (ch) console.log(`(29.1) kimya kaydı ${ch.records} çift ${JSON.stringify(ch.dist)} · şimdiki etiketler ${JSON.stringify(ch.tags)} (Yönetime ${ch.ruler}) · verilen etiket ${ch.given} · ruh ikizi bağı ${ch.kindred} · şimşek ${ch.sparks} · ikram ${ch.treats} · etiketli selam ${ch.greetings}`);
  // (28.4) Vadi Karakteri, Doktrin ve geç oyun refahı
  const lt = L.late;
  console.log(
    `(28.4) vadi ${L.valley} · doktrin ${L.doctrine ?? 'seçilmedi'} · geç oyun (seviye 4 / Altın Çağ) ${lt ? `${lt.n} örnek (G${lt.since}'den): refah ort %${(lt.sum / lt.n).toFixed(1)}, en düşük %${lt.min.toFixed(1)}, en yüksek %${lt.max.toFixed(1)}; %100'ün altında ${lt.below100} örnek (%${((100 * lt.below100) / lt.n).toFixed(0)}), %90'ın altında ${lt.below90}; ortalama eksik lüks ${(lt.missingSum / lt.n).toFixed(2)}/3` : 'hiç girilmedi'}`
  );
}
console.log(`bekçi: ${mon.samples} örnek · takılma ${mon.stuck.length} · kopuk referans ${mon.brokenCount} · taşan ev ${mon.overfullCount} · bekleyen iş ${mon.staleJobs.length} · üretmeyen iş yeri ${mon.stalledWorkplaces.length} · sosyal sıkışma ${mon.social.stuck.length}`);
for (const st of mon.stuck.slice(0, 10)) console.log(`  takıldı: G${st.day} ${st.hour}:00 ${st.name} @${st.tile} ${st.reason} (${st.task ?? '-'}/${st.phase ?? '-'}: ${st.label})`);
for (const b of mon.broken.slice(0, 10)) console.log(`  referans: ${b}`);
for (const j of mon.staleJobs.slice(0, 5)) console.log(`  iş: ${j}`);
for (const w of mon.stalledWorkplaces.slice(0, 5)) console.log(`  iş yeri: ${w}`);
const loopErrors = await page.evaluate(async () => {
  const { loopErrorStats } = await import('/src/core/Safety.js');
  return { total: loopErrorStats.total, distinct: loopErrorStats.distinct, first: loopErrorStats.recent?.[0] ?? loopErrorStats.last, last: loopErrorStats.last };
});
const firstLoopErr = loopErrors.first ? `${loopErrors.first.where}: ${loopErrors.first.message}`.split('\n')[0] : '';
console.log(`döngü hatası: ${loopErrors.total}${firstLoopErr ? ` (${firstLoopErr})` : ''}`);
const healthy = errors.length === 0 && loopErrors.total === 0 && mon.stuck.length === 0 && mon.brokenCount === 0 && mon.overfullCount === 0 && mon.outfitErrors.length === 0 && mon.social.stuck.length === 0;
for (const o of mon.outfitErrors.slice(0, 5)) console.log(`  kıyafet: ${o}`);
const progress358 = await page.evaluate(() => {
  const s = window.game.state;
  const PR = window.__progress358 ?? { lastBlock3: null, lastBlock4: null, dietDays: [], welfareDays: [], famineDays: 0 };
  const m = window.__town.townMetrics(s);
  const tiers = window.__nov?.tiers ?? {};
  const avg = (a) => (a.length ? Math.round((a.reduce((x, y) => x + y, 0) / a.length) * 100) / 100 : 0);
  const chainTypes = ['chickenCoop', 'field', 'goatPen', 'dairy', 'cowBarn', 'butcher', 'orchard', 'vineyard', 'winery', 'tradingPost', 'harbor'];
  const chainBuilt = Object.fromEntries(chainTypes.map((t) => [t, s.buildings.filter((b) => b.type === t && b.functional).length]).filter(([, n]) => n > 0));
  return {
    tiers: { village: tiers[2] ?? null, town: tiers[3] ?? null, city: tiers[4] ?? null },
    lastBlock3: PR.lastBlock3,
    lastBlock4: PR.lastBlock4,
    avgDiet: avg(PR.dietDays),
    regionalExport: m.regionalExport,
    regional150Day: PR.regional150 ?? null,
    crates: window.__stats?.spent?.crates ?? 0,
    crateValuables: window.__stats?.spent?.crateValuables ?? {},
    famineDays: PR.famineDays,
    famineList: PR.famineList ?? [],
    emigrants: s.crown?.emigrants ?? 0,
    avgWelfare: Math.round(avg(PR.welfareDays) * 10) / 10,
    endMetrics: m,
    chainBuilt,
  };
});
console.log(
  `(35.8) seviye: Köy G${progress358.tiers.village ?? '-'} · Kasaba G${progress358.tiers.town ?? '-'} (son tutan: ${(progress358.lastBlock3 ?? []).join(',') || '-'}) · Şehir G${progress358.tiers.city ?? '-'} (son tutan: ${(progress358.lastBlock4 ?? []).join(',') || '-'}) · ` +
    `ort. sofra ${progress358.avgDiet} · yöresel ihracat ${progress358.regionalExport} altın · sandık ${progress358.crates} (değerli ${sum(progress358.crateValuables)} birim: ${fmt(progress358.crateValuables)}) · kıtlık günü ${progress358.famineDays} · terk eden ${progress358.emigrants} (açlıktan ${mon.food.starvationLeft ?? 0}) · ort. refah %${progress358.avgWelfare} · zincir ${JSON.stringify(progress358.chainBuilt)}`
);
{
  // (42.0) takvim ölçümü satırı
  const C = await page.evaluate(() => {
    const s = window.game.state;
    const C = window.__cal420 ?? {};
    return { ...C, births: s.stats?.births ?? 0, deaths: s.lifeStages?.deaths ?? 0, year: window.__seasons.getSeason(s.time.day).year, season: window.__seasons.getSeason(s.time.day).name };
  });
  const avg = (a) => (a?.length ? Math.round(a.reduce((x, y) => x + y, 0) / a.length) : 0);
  console.log(
    `(42.0) takvim: ${C.year}. yıl ${C.season} · kış ${C.winterHours} saat · odun bitti ${C.coldHours?.length ?? 0} saat (${(C.coldHours ?? []).slice(0, 6).join(', ') || '-'}) · kışta kıtlık günü ${C.winterFamine} · ` +
      `kış başı odun ${C.winterStart?.wood ?? '-'}/${C.winterStart?.woodLimit ?? '-'} besin ${C.winterStart?.food ?? '-'}/${C.winterStart?.foodLimit ?? '-'} (G${C.winterStart?.day ?? '-'}) · kışta en az odun ${C.minWood ?? '-'} besin ${C.minFood ?? '-'} · ` +
      `doğum ${C.births} · vefat ${C.deaths} · ort. nüfus ${avg(C.pop)} · son nüfus ${C.pop?.at(-1) ?? '-'} · gün sonu hazine ${(C.gold ?? []).filter((_, i) => i % 5 === 4).join('/')} (son ${C.gold?.at(-1) ?? '-'})`
  );
}
if (options.social47) console.log(`(47) sosyal: ${JSON.stringify(await readSocial47(page))}`);
const tempo421 = options.tempo ? await readTempo(page) : null;
if (tempo421) {
  const c = tempo421.counts;
  const f = tempo421.firstDay;
  console.log(
    `(42.1) tempo: dostluk ${c.friend ?? 0} · yakın arkadaş ${c.bestFriend ?? 0} · aşk ${c.romance ?? 0} (ilk G${f.romance ?? '-'}) · evlilik ${c.wedding ?? 0} (ilk G${f.wedding ?? '-'}) · ruh ikizi ${c.kindred ?? 0} · doğum ${c.birth ?? 0} · vefat ${c.death ?? 0} · atışma ${c.quarrel ?? 0} · barışma ${c.reconcile ?? 0} · ` +
      `kart/gün ${tempo421.cardsPerDay} (${tempo421.cardsShown}) · bildirim/gün ${tempo421.toastsPerDay} (${tempo421.toasts}) · günlük/gün ${tempo421.journalPerDay} (hava ${tempo421.weatherLines}) · ` +
      `ikilem ${tempo421.dilemmas} (ilk G${tempo421.dilemmaFirstDay ?? '-'}, ort. aralık ${tempo421.dilemmaGapAvg ?? '-'}, tekrar ${tempo421.dilemmaRepeats}, 28 gün içinde tekrar ${tempo421.dilemmaRepeatsWithin28}) · son nüfus çocuk ${tempo421.children} / yetişkin ${tempo421.adults}`
  );
}
const flow430 = options.flow ? await readFlow(page) : null;
const gen45 = options.gen45 ? await readGen45(page) : null;
if (flow430) {
  const g = flow430.gold;
  console.log(
    `(43.0) akış altın (G${flow430.day}, kademe ${flow430.tier}, nüfus ${flow430.pop}): gelir +${g.inTotal} (vergi ${g.in.tax}, liman ${g.in.harbor}, sandık ${g.in.crate}, sözleşme ${g.in.contract}, tüccar ${g.in.trader}, ferman ${g.in.decree}, olay ${g.in.event}, diğer ${g.in.other}) · ` +
      `gider -${g.outTotal} (Krallık Vergisi ${g.out.levy}, bakım ${g.out.upkeep}, ithalat ${g.out.import}, inşaat/usta ${g.out.buildHire}, parsel ${g.out.parcel}, ferman ${g.out.decree}, Altın Fermanı ${g.out.goldDecree}, lüks ${g.out.luxury}, yadigâr ${g.out.relic}, sefer ${g.out.voyage}, olay ${g.out.event}, diğer ${g.out.other}) · ` +
      `hazine ${Object.entries(g.treasury).map(([k, v]) => `${k}:${v ?? '-'}`).join(' ')}`
  );
  for (const [r, d] of Object.entries(flow430.res)) {
    if (r === 'gold') continue;
    const o = d.out;
    console.log(
      `(43.0) akış mal ${r}: üretim ${d.produced}${d.fromTrade ? ` (+takas ${d.fromTrade})` : ''} · yenen ${o.eaten} · girdi ${o.input} · inşaat/yük ${o.build} · bakım ${o.upkeep} · ferman ${o.decree} · ihraç ${o.export} · takas ${o.trade} · bozulan ${o.spoiled}${o.heating ? ` · ısınma ${o.heating}` : ''}${o.other ? ` · diğer ${o.other}` : ''} · tavan ${d.capDays} gün · G${flow430.day} stok ${d.endStock}`
    );
  }
  console.log(`(43.0) akış yapılar: kurulan ${flow430.builtEver.length} tür (${flow430.builtEver.join(', ')})`);
  { // (43.1) son 8 günde gelir ve altın bakımı (bakım yapıları geç kurulduğu için 30 günlük oran yanıltır)
    const ic = flow430.gold.inCum ?? {}; const uc = flow430.gold.upkeepCum ?? {};
    const last = flow430.day; const from = Math.max(1, last - 8);
    const inLast = (ic[last] ?? flow430.gold.inTotal) - (ic[from] ?? 0);
    const upLast = (uc[last] ?? flow430.gold.out.upkeep) - (uc[from] ?? 0);
    console.log(`(43.1) akış bakım payı: 30 gün ${flow430.gold.inTotal ? Math.round((flow430.gold.out.upkeep / flow430.gold.inTotal) * 1000) / 10 : 0}% · son 8 günde gelir ${inLast}, bakım ${upLast} (%${inLast ? Math.round((upLast / inLast) * 1000) / 10 : 0}, günlük ≈${Math.round((upLast / 8) * 10) / 10} altın)`);
  }
  console.log(`(43.1) akış şerbet: handa içilen bardak ${flow430.sherbetServed ?? 0} · testiyle taşınan ${flow430.sherbetJugs ?? 0}`);
  console.log(`(43.1) akış yapı sayıları: ${['loom', 'brewery', 'butcher', 'woodpile', 'silo', 'dairy', 'winery', 'workshop', 'tradingPost', 'townHall', 'harbor'].map((k) => `${k} ${flow430.builtCounts?.[k] ?? 0}`).join(' · ')}`);
  { // (44.0) Liman seferleri, isteğe bağlı harcama sayıları, kademe günleri, hazinenin 0'da kaldığı günler
    const v = (flow430.harbor?.voyages ?? []).map((x) => x.gold);
    const goods = {};
    for (const x of flow430.harbor?.voyages ?? []) for (const [r, n] of Object.entries(x.cargo)) goods[r] = (goods[r] ?? 0) + n;
    console.log(`(44.0) liman: ${v.length} sefer · sefer başı en düşük ${v.length ? Math.min(...v) : 0} / ort ${v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : 0} / en yüksek ${v.length ? Math.max(...v) : 0} · büyük sefer ${(flow430.harbor?.voyages ?? []).filter((x) => x.grand).length} · mallar ${Object.entries(goods).sort((a, b) => b[1] - a[1]).map(([r, n]) => `${r}:${n}`).join(' ')}`);
    console.log(`(44.0) harcamalar: lüks mal ${flow430.counts?.luxury ?? 0} · yadigâr ${flow430.counts?.relic ?? 0} · Altın Fermanı ${flow430.counts?.goldDecree ?? 0} · Büyük Sefer ${flow430.counts?.grandVoyage ?? 0} (stok yetmediği için atlanan kontrol ${await page.evaluate(() => window.__grandSkip ?? 0)}) · ithalat ${flow430.counts?.imports ?? 0} · iskele sözleşmesi ${flow430.counts?.contracts ?? 0} · kademe günleri ${JSON.stringify(flow430.tierDay ?? {})} · hazine 0'da ${flow430.zero?.days ?? 0} gün (en uzun ${flow430.zero?.maxStreak ?? 0}) · büyük harcama yapılabilen gün ${flow430.afford?.ok ?? 0}/${flow430.afford?.kasabaDays ?? 0}`);
  }
  console.log(`(43.1) kıtlık günleri: ${(progress358.famineList ?? []).join(' ') || '-'}`);
  console.log(`(43.1) akış refah saatleri: ${Object.entries(flow430.welfareHours?.tier ?? {}).map(([t, v]) => `kademe ${t}: ${v.hours} saat · ort %${(v.sum / Math.max(1, v.hours)).toFixed(1)} · %68 altı ${v.below68} saat`).join(' | ')} · Kasaba en düşük %${Math.round((flow430.welfareHours?.min ?? 0) * 10) / 10}`);
}
const stats40 = await page.evaluate(() => {
  const s = window.game.state;
  const S40 = window.__stats40 ?? {};
  const syn = window.__synergy;
  const synTargets = ['mill', 'dairy', 'winery', 'workshop'];
  const synEligible = s.buildings.filter((b) => synTargets.includes(b.type) && b.functional);
  const synActive = syn ? synEligible.filter((b) => syn.synergyOf(s.buildings, b).factor > 1) : [];
  const penTargets = ['cabin', 'gardenClub', 'sewingClub', 'paintingClub'];
  const penBuildings = s.buildings.filter((b) => penTargets.includes(b.type) && b.functional);
  const penCount = syn ? penBuildings.filter((b) => syn.aestheticPenalty(s.buildings, b) < 1).length : 0;
  const unq = S40.wear?.unequipped ?? [];
  const unqAfterWorkshop = unq.filter((u) => u.tier >= 2);
  const avgNoAny = unqAfterWorkshop.length ? Math.round((unqAfterWorkshop.reduce((a, u) => a + u.noAny, 0) / unqAfterWorkshop.length) * 10) / 10 : 0;
  const maxNoAny = unqAfterWorkshop.length ? Math.max(...unqAfterWorkshop.map((u) => u.noAny)) : 0;
  const avgNoAnyPct = unqAfterWorkshop.length ? Math.round((unqAfterWorkshop.reduce((a, u) => a + (u.adults ? u.noAny / u.adults : 0), 0) / unqAfterWorkshop.length) * 1000) / 10 : 0;
  const avgNoToolPct = unqAfterWorkshop.length ? Math.round((unqAfterWorkshop.reduce((a, u) => a + (u.adults ? u.noTool / u.adults : 0), 0) / unqAfterWorkshop.length) * 1000) / 10 : 0;
  const workShare = {};
  for (const [k, v] of Object.entries(S40.wear?.workHours ?? {})) {
    workShare[k] = v.open ? Math.round((v.work / v.open) * 100) : null;
  }
  const cw = S40.cityWelfare ?? [];
  const cityWelfare = cw.length ? {
    days: cw.length,
    avg: Math.round((cw.reduce((a, x) => a + x.welfare, 0) / cw.length) * 10) / 10,
    min: Math.min(...cw.map((x) => x.welfare)),
    max: Math.max(...cw.map((x) => x.welfare)),
    at90Plus: cw.filter((x) => x.welfare >= 90).length,
    dietPenDays: cw.filter((x) => x.dietPen).length,
    flowPenDays: cw.filter((x) => x.flowPen).length,
    factorBelow1Days: cw.filter((x) => x.factor < 1).length,
  } : null;
  const traces = window.__storyArcs?.earnedTraces?.(s)?.map((t) => t.name) ?? [];
  const goldIn = window.__nov?.gold?.in ?? {};
  const goldOut = window.__nov?.gold?.out ?? {};
  const goldInTotal = Object.values(goldIn).reduce((a, b) => a + b, 0);
  const up = S40.upkeep ?? {};
  const upDays = (up.daily ?? []).length;
  const townGoldIn = goldInTotal;
  const upkeepSharePct = townGoldIn > 0 ? Math.round(((up.totalGold ?? 0) / townGoldIn) * 1000) / 10 : 0;
  const curCycle = window.__marketCycle?.cycleSummary?.(s) ?? null;
  return {
    upkeep: {
      totalGold: up.totalGold ?? 0,
      totalMat: up.totalMat ?? {},
      days: upDays,
      avgGoldPerDay: upDays ? Math.round(((up.totalGold ?? 0) / upDays) * 10) / 10 : 0,
      paidDays: up.paidDays ?? 0,
      missedDays: up.missedDays ?? 0,
      missedEvents: up.missedEvents ?? 0,
      byTier: up.byTier ?? {},
      shareOfTotalIncomePct: upkeepSharePct,
    },
    gold: {
      in: goldIn,
      out: goldOut,
      inTotal: goldInTotal,
      minTown: Number.isFinite(S40.gold?.minTown) ? S40.gold.minTown : null,
      zeroStreakTown: S40.gold?.zeroStreakTown ?? 0,
      negativeDays: S40.gold?.negativeDays ?? 0,
      end: Math.round(s.resources.gold ?? 0),
    },
    wear: {
      broken: S40.wear?.broken ?? 0,
      brokenByTier: S40.wear?.brokenByTier ?? {},
      brokenByItem: S40.wear?.brokenByItem ?? {},
      crafted: S40.wear?.crafted ?? 0,
      avgNoAny,
      maxNoAny,
      avgNoAnyPct,
      avgNoToolPct,
      workShare,
    },
    market: {
      current: curCycle?.name ?? 'Durağan',
      cycles: S40.market?.cycles ?? [],
      harborByYear: S40.market?.harborByYear ?? {},
    },
    cityWelfare,
    synergy: {
      active: synActive.length,
      eligible: synEligible.length,
      types: synActive.map((b) => b.type),
      penalizedHomes: penCount,
      totalHomes: penBuildings.length,
    },
    arcs: {
      opened: S40.arcs?.opened ?? [],
      finished: S40.arcs?.finished ?? [],
      traces,
    },
  };
});
console.log(
  `(40.6) bakım: ${stats40.upkeep.totalGold} altın (${stats40.upkeep.days} gün, ort ${stats40.upkeep.avgGoldPerDay}/gün, gelirin %${stats40.upkeep.shareOfTotalIncomePct}'i, ödenmeyen ${stats40.upkeep.missedDays} gün) · ` +
    `ekipman: kırılan ${stats40.wear.broken} (${JSON.stringify(stats40.wear.brokenByTier)}), üretilen ${stats40.wear.crafted}, ekipmansız yetişkin ort ${stats40.wear.avgNoAny} (%${stats40.wear.avgNoAnyPct}, en çok ${stats40.wear.maxNoAny}) · ` +
    `piyasa: ${stats40.market.current} (${JSON.stringify(stats40.market.harborByYear)}) · ` +
    `sinerji: ${stats40.synergy.active}/${stats40.synergy.eligible} (maden dibi ev ${stats40.synergy.penalizedHomes}) · ` +
    `hikâye: açılan ${stats40.arcs.opened.map((a) => `${a.arcId}@G${a.day}`).join(',') || '-'}, biten ${stats40.arcs.finished.map((a) => `${a.arcId}@G${a.day}:${a.traceName}`).join(',') || '-'}`
);
if (options.json) {
  // (32.6b) A/B özeti: hazine son gün ve son 5 günün ortalaması, 32 yapılarının kuruluş günleri, doyum, suç, itibar, Krallık Vergisi
  const abStats = await page.evaluate(() => {
    const s = window.game.state;
    const daily = (window.__nov?.daily ?? []).slice(-5);
    const adults = s.characters.filter((c) => !c.role && !c.isChild);
    const types = ['courthouse', 'university', 'gardenClub', 'sewingClub', 'paintingClub', 'peaceFountain', 'royalRoseGarden', 'royalArchive'];
    const built = Object.fromEntries(types.map((k) => [k, s.buildings.filter((b) => b.type === k && b.functional).length]));
    return {
      gold: Math.round(s.resources.gold), gold5: daily.length ? Math.round(daily.reduce((a, d) => a + d.gold, 0) / daily.length) : null,
      golden: s.goldenAge?.since?.day ?? null, pop: s.characters.length,
      satisfaction: adults.length ? Math.round((adults.reduce((a, c) => a + (c.satisfaction ?? 0), 0) / adults.length) * 10) / 10 : null,
      crime: (window.__crimeLog ?? []).length, reputation: Math.round((s.crown?.reputation ?? 0) * 10) / 10, levyGold: window.__renown?.levyGold ?? 0,
      built, buildings: s.buildings.filter((b) => b.functional || b.underConstruction).length,
      courtDay: window.__courtDay ?? null, uniDay: window.__uni?.builtDay ?? null,
    };
  });
  const endState = await page.evaluate(() => ({ pop: window.game.state.characters.length, trust: Math.round(window.game.state.trust?.value ?? 0), trustMin: Math.round(window.game.state.trust?.min ?? 0), revolts: window.game.state.stats?.revolts ?? null })); // (32.2) ölçüm özeti
  fs.writeFileSync(options.json, JSON.stringify({ yearbook52: await readWish52(page), windows: await page.evaluate(() => window.__windows), ...(options.stock51 ? { stock51: await readStock51(page) } : {}), seed, days, speed, errors, loopErrors, monitor: mon, bonds: bondStats, rites: riteStats, mid: midStats, crime: crimeStats, court: courtStats, renown: renownStats, university: uniStats, clubs: clubStats, ...(options['club-diag'] ? { clubDiag: await page.evaluate(() => window.__clubDiag) } : {}), gold: report.gold, golden: report.golden?.since ?? null, ab: abStats, progress: progress358, tempo: tempo421, flow: flow430, ...(gen45 ? { gen45 } : {}), stats40, end: endState, healthy, ...(checkpointDays.length ? { longRun } : {}) }, null, 1));
}
if (options.echo57) await saveEcho57(page, options.echo57);
console.log('Sayfa hataları:', errors.length ? `\n${errors.slice(0, 20).join('\n')}` : 'yok');
if (cdp) {
  const { profile } = await cdp.send('Profiler.stop');
  const self = new Map();
  const byId = new Map(profile.nodes.map((n) => [n.id, n]));
  profile.samples.forEach((id, i) => {
    const f = byId.get(id).callFrame;
    const k = `${f.functionName || '(anonim)'} ${f.url.split('/').pop()}:${f.lineNumber + 1}`;
    self.set(k, (self.get(k) ?? 0) + (profile.timeDeltas[i] ?? 0));
  });
  console.log([...self].sort((a, b) => b[1] - a[1]).slice(0, 15).map(([k, v]) => `${Math.round(v / 1000)} ms ${k}`).join('\n'));
}
await browser.close();
process.exit(healthy ? 0 : 1);
