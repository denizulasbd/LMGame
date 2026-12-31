// (57) Kararın günler sonra gelen dönüşü. Anahtar: 'karar.seçenek'.
//   was    : "6 gün önce {was}." (kararı hatırlatan yarım cümle; küçük harfle başlar) · now: bugün olan
//   need   : dönüşün konusu olan kişiler (who | who2 | dog | kid | parent); yoksa alt metni ya da sessiz iptal
//   fx     : küçük etki { food, wood, wool, gold (kaynak), fun, all / who / who2 / parents / youth (sadakat), rel (ilişki), rep (itibar) }
//   soft   : o kişi gelirse gelir, beklenmez
//   noYouth: kasabada genç yokken değişen parçalar
//   late   : yolcu 16:00da yola çıkar, komşular mesai bitince (17:00) gelir: konusu çalışan iki komşu olan dönüşler
//   scene  : haritadaki an (biçimi echoScenes.js ile aynı) · on: 'festival' (sıradan akşam şenliğiyle gelir)
//   ask    : ikinci küçük seçim { title, text, options: [{ id, label, cost, fx, requires?, result, act? }] } (var olan karar penceresi)
// Yer tutucular: {who} {who2} {dog} {town}; ekli hâlleri {who:acc} {who:dat} {who:gen} {who:abl}
const h = 2.5; // dönüş anının süresi (oyun saati)

export const ECHO_RETURNS = {
  'refugees.feed': {
    was: 'yoldan gelen kafileyi doyurmuştun',
    now: 'Kafiledeki baba bugün bir çuval tohumla döndü: "Borcumuz vardı."',
    fx: { food: 12, all: 1 },
    scene: {
      at: 'gate', h, props: [['sacks', 0, 0]],
      guests: [{ l: 'father', s: [1, 1], a: ['hold:sack<', 'give:sack<', 'laugh<', 'wave<'] }, { l: 'boy', s: [2, 0], a: ['cheer', 'wave<', 'laugh', 'wave<'] }],
      folk: [{ s: [-1, 1], a: ['wave>', 'hold:sack>', 'clap>'] }, { s: [-2, 0], a: ['cheer>', 'clap>', 'wave>'] }],
      say: [[['g0', 'Yer bulduk, ilk tohumdan size ayırdık.'], ['f0', 'Zahmet etmişsin, gel otur!']], [['g1', 'Kazan nerede? Yine çorba var mı?']]],
    },
  },
  'refugees.recruit': {
    was: 'kafileden {who:acc} kasabaya almıştın',
    now: 'Eski yol arkadaşları bugün {who:acc} görmeye geldi; elleri de boş değildi.',
    need: ['who'],
    fx: { who: 5, food: 5 },
    scene: {
      at: 'home:who', h, props: [['giftBox', 0, 0]],
      guests: [{ l: 'oldWoman', s: [1, 1], a: ['wave<', 'give:bread<', 'laugh<', 'wave<'] }, { l: 'father', s: [2, 0], a: ['laugh<', 'hold:jar<', 'clap<', 'wave<'] }],
      folk: [{ r: 'who', s: [-1, 1], a: ['cheer>', 'bow>', 'laugh>'] }, { s: [-2, 0], a: ['wave>', 'clap>', 'laugh>'] }],
      say: [[['g0', 'Yüzüne renk gelmiş, belli ki yiyorsun.'], ['f0', 'Hem yiyorum hem çalışıyorum nine!']], [['g1', 'Bizim oralarda seni hâlâ anlatıyorlar.']]],
    },
  },
  'refugees.decline': {
    was: 'sığınmacı kafilesini geri çevirmiştin',
    now: 'O kafileyi komşu köy yanına almış; bugün oradan bir tüccar geldi.',
    fx: {},
    ask: {
      title: 'Komşu Köyden Selam', icon: 'heart',
      text: 'Komşu köyden gelen tüccar çayını içerken lafı kibarca açtı: "Hani sizin yer bulamadığınız kafile vardı ya... Bizde iyiler, merak eden olursa."',
      options: [
        { id: 'send', label: 'Azık ve selam gönder', cost: { food: 12 }, fx: { all: 1 }, result: 'Tüccar azığı arabasına yerleştirdi: "Bunu ben değil, onlar anlatsın." Kasabanın gönlü biraz hafifledi.', act: 'give' },
        { id: 'thank', label: 'Haber için teşekkür et', fx: {}, result: 'Tüccar başını salladı. İyi olduklarını duymak, bazı akşamlar bir tas çorba kadar iyi gelir.', default: true },
      ],
    },
    scene: {
      at: 'gate', h, props: [],
      guests: [{ l: 'traderB', s: [1, 0], a: ['wave<', 'sip:cup<', 'think<', 'wave<'], pull: 'sackCart', park: [3, 0] }],
      folk: [{ s: [-1, 0], a: ['think>', 'bow>', 'wave>'] }, { s: [-2, 1], a: ['think>', 'think>', 'wave>'] }],
      say: [[['g0', 'O küçük oğlan şimdi kazları güdüyor.'], ['f0', 'Bebeğini de bulmuş muydu?']]],
    },
  },
  'bards.fair': {
    was: 'ozanlara büyük panayır kurdurmuştun',
    now: 'Ozanlardan ikisi bu akşam geri geldi; {town} için yazdıkları türküyü ilk kez burada söylüyorlar.',
    fx: { fun: 4 }, on: 'festival',
    scene: {
      at: 'show', h: 3, props: [['songSheet', 0, -1]],
      guests: [{ l: 'bardA', s: [-1, 0], a: ['hold:lutev', 'swayv', 'hold:lutev', 'bowv'] }, { l: 'bardC', s: [1, 0], a: ['swayv', 'clapv', 'swayv', 'bowv'] }],
      folk: [{ s: [-2, 1], a: ['sway', 'clap', 'cheer'] }, { s: [2, 1], a: ['clap', 'sway', 'cheer'] }],
      say: [[['g0', 'Bir kasaba bildim, feneri sönmez...']], [['g1', 'Halayı uzun olur, gönlü dönmez!']], [['g0', 'Borcumuzdu bu türkü. Artık sizin.']]],
    },
  },
  'bards.show': {
    was: 'ozanlara bir akşamlık yer açmıştın',
    now: 'Ozanlardan biri unuttuğu mızrabı almaya geldi; giderken yerine kısacık bir ninni bıraktı.',
    fx: { fun: 2 },
    scene: {
      at: 'plaza', h, props: [['sazRest', 0, 0]],
      guests: [{ l: 'bardA', s: [1, 0], a: ['bend<', 'hold:lutev', 'swayv', 'wave'] }],
      folk: [{ f: 'kid', s: [-1, 1], a: ['wave', 'sway', 'clap'] }, { f: 'kid', s: [2, 1], a: ['peek', 'sway', 'clap'] }, { s: [-2, 0], a: ['think>', 'sway>', 'clap>'] }],
      say: [[['g0', 'Mızrabım burada mı? O olmadan elim dilsiz.']], [['g0', 'Uyu kasaba uyu, yıldızlar da nöbette...'], ['f0', 'Uykum yoktu, şimdi geldi.']]],
    },
  },
  'bards.decline': {
    was: 'ozanları teşekkür edip uğurlamıştın',
    now: 'Yoldan geçen çerçi, ozanların kasaba için yazdığı takılmalı dörtlüğü okudu. Kimse alınmadı, herkes ezberledi.',
    fx: { fun: 2 },
    scene: {
      at: 'plaza', h, props: [['songSheet', 0, 0]],
      guests: [{ l: 'trader', s: [1, 1], a: ['hold:scroll', 'cheer', 'laugh', 'wave'] }],
      folk: [{ s: [-1, 1], a: ['think', 'laugh', 'clap'] }, { s: [-2, 0], a: ['think>', 'laugh>', 'clap>'] }],
      say: [[['g0', 'Vardık bir kapıya, kapı pek nazik...']], [['g0', 'Çay verdi içtik, meydan pek kazık!'], ['f0', 'Biz çay bile vermemiştik ki!']]],
    },
  },
  'storm.fortifyIron': {
    was: 'damları demir kuşakla bağlatmıştın',
    now: 'Fırtına eli boş dönmüştü. Haberi getiren çoban sapasağlam damları görünce bir teker peynir bıraktı.',
    fx: { food: 8 },
    scene: {
      at: 'plaza', h, props: [],
      guests: [{ l: 'shepherd', s: [1, 0], a: ['hold:cheese<', 'give:cheese<', 'laugh<', 'wave<'] }],
      folk: [{ s: [-1, 0], a: ['wave>', 'clap>', 'hold:cheese>'] }, { s: [0, 1], a: ['clap', 'cheer', 'laugh'] }],
      say: [[['g0', 'Benim ağıl uçtu, sizinkiler taş gibi.'], ['f0', 'Demirden kalan var, seninkini de bağlarız.']]],
    },
  },
  'storm.fortifyStone': {
    was: 'damları taş ve kalasla bastırmıştın',
    now: 'Sökülen kalaslar boşa gitmedi: çoban onlardan bir oturma sırası çaktı, ilk oturan da kendisi oldu.',
    fx: { fun: 3 },
    scene: {
      at: 'plaza', h, props: [['seat', 0, 0]], keep: 2,
      guests: [{ l: 'shepherd', s: [1, 1], a: ['work:hammer<', 'cheer', 'laugh', 'wave'] }],
      folk: [{ f: 'kid', s: [-1, 1], a: ['cheer', 'clap', 'laugh'] }, { s: [2, 0], a: ['think<', 'clap<', 'laugh<'] }],
      say: [[['g0', 'Fırtına tahtası yorgundur, oturmayı sever.'], ['f0', 'Biraz sallanıyor ama güzel.']]],
    },
  },
  'storm.risk': {
    was: 'fırtınada şansına güvenmiştin',
    now: 'Çoban fırtınadan sonra yine uğradı; şansın yanına bir de sağlam düğüm öğretti.',
    hurt: 'Çoban hasarı duymuş, omzunda bir yük kerestelikle geldi: "Söyledim demeyeceğim. Ama söyledim."',
    fx: { fun: 1 }, hurtFx: { wood: 10 },
    scene: {
      at: 'plaza', h, props: [['planks', 0, 0]],
      guests: [{ l: 'shepherd', s: [1, 1], a: ['wave<', 'pull<', 'laugh<', 'wave<'] }],
      folk: [{ s: [-1, 1], a: ['think>', 'pull>', 'clap>'] }, { s: [-2, 0], a: ['bow>', 'think>', 'clap>'] }],
      say: [[['g0', 'Bu düğümün adı kocakarı düğümü. Çözülmez.'], ['f0', 'Çözülmedi de, parmağım içinde kaldı!']]],
    },
  },
  'wolves.fence': {
    was: 'ağılın çitini yükselttirmiştin',
    now: 'Kurtlar çite bakıp dönmüş. Çoban, rahat uyuyan koyunların yününden bir çuval ayırdı.',
    fx: { wool: 6 },
    scene: {
      at: 'bld:sheepFarm', h, props: [['lamb', 0, 0]],
      guests: [{ l: 'shepherd', s: [1, 0], a: ['hold:sack<', 'give:sack<', 'laugh', 'wave'] }],
      folk: [{ s: [-1, 0], a: ['wave>', 'hold:sack>', 'clap>'] }, { f: 'kid', s: [2, 1], a: ['bend<', 'laugh<', 'wave<'] }],
      say: [[['g0', 'Rahat uyuyan koyunun yünü kabarık olur.'], ['f0', 'Ben de rahat uyudum, saçım kabardı.']]],
    },
  },
  'wolves.dogs': {
    was: 'ağılın nöbetini köpeklere vermiştin',
    now: 'Kasabalılar {dog} için kırmızı bir tasma ördü; bugün küçük bir törenle takıldı.',
    need: ['dog'],
    fx: { fun: 3 },
    scene: {
      at: 'plaza', h, dog: [0, 0], props: [],
      guests: [{ l: 'shepherd', s: [2, 0], a: ['clap<', 'laugh<', 'clap<', 'wave<'] }],
      folk: [{ f: 'kid', s: [-1, 1], a: ['hold:collar', 'bend>', 'cheer'] }, { s: [1, 1], a: ['clap', 'laugh', 'clap'] }, { s: [-2, 0], a: ['clap>', 'laugh>', 'cheer>'] }],
      say: [[['g0', 'Nöbetin hakkı kemik, şanı tasmadır.']], [['f0', 'Dur kıpırdama, tören bu!'], ['f1', 'Kuyruğuna söyle, o dinlemiyor.']]],
    },
  },
  'wolves.risk': {
    was: 'kurtlara karşı önlem almamıştın',
    now: 'Komşu çoban izleri tepeye kadar sürmüş: sürü başka vadiye göçmüş, ağıla da uğramamış.',
    hurt: 'Kurtların dağıttığı sürüden kaybolan kuzuyu komşu çoban bugün kucağında getirdi.',
    fx: { fun: 2 }, hurtFx: { wool: 4, fun: 2 },
    scene: {
      at: 'bld:sheepFarm', h, props: [['lamb', 0, 0]],
      guests: [{ l: 'shepherd', s: [1, 0], a: ['wave<', 'bend<', 'laugh<', 'wave<'] }],
      folk: [{ s: [-1, 0], a: ['cheer>', 'bend>', 'clap>'] }, { f: 'kid', s: [2, 1], a: ['cheer<', 'laugh<', 'wave<'] }],
      say: [[['g0', 'Koyun sayarken bir eksik uyuyamadım.'], ['f0', 'Buna borcumuz bir çay, bir de çit.']]],
    },
  },
  'masterOffer.pay': {
    late: true,
    was: '{who:gen} maaşını artırmıştın',
    now: '{who} artan parasıyla bir takım alet alıp kasabanın gençlerine armağan etti: "Usta dediğin çoğalır."',
    need: ['who'],
    fx: { youth: 4 },
    // Kasabada genç yoksa aletler tezgâhın duvarına asılır
    noYouth: {
      now: '{who} artan parasıyla bir takım alet alıp tezgâhının duvarına astı: "Elini süren öğrenir, buyursun gelsin."',
      fx: { fun: 1 },
      folk: { 1: { s: [1, 1], a: ['think<', 'hold:wrench<', 'bow<'] } },
      say: [[['g0', 'Bu keserler şehirde kapış kapış gidiyor.']], [['f0', 'Duvarda dursun, isteyen alsın kullansın.'], ['f1', 'Ben de şu gıcırdayan kapıya bakarım.']]],
    },
    scene: {
      at: 'work:who', h, props: [['toolRack', 0, 0]], keep: 2,
      guests: [{ l: 'trader', s: [2, 1], a: ['hold:wrench<', 'clap<', 'laugh<', 'wave<'] }],
      folk: [{ r: 'who', s: [-1, 1], a: ['give:wrench>', 'think>', 'clap>'] }, { f: 'youth', s: [1, 1], a: ['hold:wrench<', 'cheer<', 'bow<'] }, { s: [-2, 0], a: ['clap>', 'clap>', 'laugh>'] }],
      say: [[['g0', 'Bu keserler şehirde kapış kapış gidiyor.']], [['f1', 'Usta, bu keser gerçekten benim mi?'], ['f0', 'Senin. Kırma demem, öğren derim.'], ['f1', 'Kırarsam da öğrenmiş sayılır mıyım?']]],
    },
  },
  'masterOffer.feast': {
    late: true,
    was: '{who} onuruna sofra kurmuştun',
    now: 'Bu kez sofrayı {who} kurdu: "Sıra bende." Tencerenin dibi yine göründü.',
    need: ['who'],
    fx: { fun: 3, who: 2 },
    scene: {
      at: 'home:who', h, props: [['table', 0, 0]],
      guests: [{ l: 'oldMan', s: [1, 1], a: ['hold:bread', 'laugh', 'sip:cup', 'wave'] }],
      folk: [{ r: 'who', s: [-1, 1], a: ['give:soupPot>', 'laugh>', 'clap>'] }, { s: [2, 0], a: ['hold:bread<', 'laugh<', 'clap<'] }, { s: [-2, 0], a: ['sip:cup>', 'clap>', 'laugh>'] }],
      say: [[['g0', 'Kokuyu takip ettim, buraya çıktı.']], [['f0', 'Şehre gitseydim bunu kim yerdi?'], ['f1', 'Ben yerdim, yine yerdim.']]],
    },
  },
  'masterOffer.release': {
    was: '{who:acc} şehre uğurlamıştın',
    now: 'Ulak bugün {who:abl} bir mektup ve küçük bir hediye getirdi.',
    need: ['gone'],
    fx: { fun: 2 },
    ask: {
      title: 'Şehirden Mektup', icon: 'heart',
      text: '"Şehir büyük, ama sabahları kimse adımla seslenmiyor," diye yazmış {who}. Hediye paketinin altına da küçücük eklemiş: "Yerim duruyor mu?"',
      options: [
        { id: 'back', label: 'Yatağı hazır, dönsün', requires: 'freeBed', fx: {}, result: '{who} aynı akşam yola çıkmış; bohçası giderkenkinden ağır, yüzü daha hafifti.', act: 'home' },
        { id: 'stay', label: 'Selam yolla, yolu açık olsun', fx: { all: 1 }, result: 'Ulak selamları heybesine doldurdu. {who:gen} mektubu meydandaki direğe asıldı.', default: true },
      ],
    },
    scene: {
      at: 'plaza', h, props: [['giftBox', 0, 0]],
      guests: [{ l: 'actorC', s: [1, 1], a: ['hold:letter<', 'give:letter<', 'wave<'] }],
      folk: [{ s: [-1, 1], a: ['cheer>', 'hold:letter', 'laugh'] }, { s: [-2, 0], a: ['wave>', 'think>', 'clap>'] }],
      say: [[['g0', 'Mektup var! Mührü bal kokuyor.'], ['f0', 'Sesli oku, hepimiz merak ettik.']]],
    },
  },
  'neighborFeud.side': {
    late: true,
    was: '{who:acc} haklı bulmuştun',
    now: '{who2} hâlâ kırgın; bugün meydanda durup senden bir çift söz bekledi.',
    need: ['who', 'who2'],
    fx: {},
    ask: {
      title: 'Bekleyen Özür', icon: 'handshake',
      text: '{who2} meydanda, söyleyecekken susan birinin duruşuyla bekliyor. Haklı bulduğun {who} bile uzaktan "Git de konuş," der gibi bakıyor.',
      options: [
        { id: 'sorry', label: 'Gönlünü al', cost: { food: 8 }, fx: { who2: 9, rel: 5 }, result: 'Bir tabak börek ve bir "haklısın, dinlemedim" yetti. {who2} böreğin yarısını geri uzattı.', act: 'mend' },
        { id: 'firm', label: 'Kararının arkasında dur', fx: { who: 2, who2: -1 }, result: '{who2} başını salladı: "En azından yüzüme söyledin." Kırgın ama dik yürüdü.', default: true },
      ],
    },
    scene: {
      at: 'plaza', h, props: [['stool', 0, 0]],
      guests: [{ l: 'oldWoman', s: [1, 1], a: ['think<', 'bow<', 'wave<'] }],
      folk: [{ r: 'who2', s: [-1, 1], a: ['sulk>', 'think>', 'bow>'] }, { r: 'who', soft: true, s: [3, 0], a: ['peek<', 'think<', 'think<'] }],
      say: [[['g0', 'Yolcuyum ama bu yüzü tanırım: kırgınlık.'], ['f0', 'Bir çift söz bekliyorum, o kadar.']]],
    },
  },
  'neighborFeud.scold': {
    late: true,
    was: '{who} ile {who2:acc} birlikte azarlamıştın',
    now: 'İkisi eğri çiti sessizce onardı. Konuştukları tek konu sendin, ama konuştular.',
    need: ['who', 'who2'],
    fx: { rel: 7 },
    scene: {
      at: 'pair', h, props: [['planks', 0, 0]],
      guests: [{ l: 'oldMan', s: [3, 0], a: ['think<', 'laugh<', 'wave<'] }],
      folk: [{ r: 'who', s: [-1, 1], a: ['work:hammer>', 'pull>', 'laugh>'] }, { r: 'who2', s: [1, 1], a: ['pull<', 'work:hammer<', 'laugh<'] }],
      say: [[['g0', 'Bir çit iki kişiyle iki kat düzgün olur.']], [['f0', 'Bizi azarladı ya, ona inat düz çakacağım.'], ['f1', 'İlk kez aynı fikirdeyiz.']]],
    },
  },
  'neighborFeud.reconcile': {
    late: true,
    was: '{who} ile {who2:acc} meydanda barıştırmıştın',
    now: 'İkisi çitin yerine birlikte bir fidan dikti; sulama sırasını da kavgasız paylaştı.',
    need: ['who', 'who2'],
    fx: { rel: 5, fun: 1 },
    scene: {
      at: 'pair', h, props: [['sapling', 0, 0]], keep: 2,
      guests: [{ l: 'oldWoman', s: [3, 0], a: ['clap<', 'laugh<', 'wave<'] }],
      folk: [{ r: 'who', s: [-1, 1], a: ['bend>', 'hold:pail>', 'laugh>'] }, { r: 'who2', s: [1, 1], a: ['hold:pail<', 'bend<', 'clap<'] }],
      say: [[['g0', 'Çit gölge vermez, ağaç verir. Aferin.']], [['f0', 'Çift günler sen sula, tek günler ben.'], ['f1', 'Ya yağmur yağarsa? O zaman çay içeriz.']]],
    },
  },
  'drought.muster': {
    was: 'kuyudan bahçeye kova zinciri kurdurmuştun',
    now: 'Zincirin suladığı bahçeden ilk karpuzlar geldi; herkes kendi kovasını övdü.',
    fx: { food: 12 },
    scene: {
      at: 'garden', h, props: [['melons', 0, 0]],
      guests: [{ l: 'trader', s: [2, 1], a: ['think<', 'cheer<', 'hold:melon<', 'wave<'] }],
      folk: [{ s: [-1, 1], a: ['hold:melon', 'laugh', 'cheer'] }, { s: [1, 1], a: ['hold:melon', 'clap', 'laugh'] }, { s: [-2, 0], a: ['clap>', 'hold:melon>', 'laugh>'] }],
      say: [[['g0', 'Kuraklıktan sonra bu karpuz? Sırrı ne?'], ['f0', 'Yirmi kova, kırk kol, bir de inat.']]],
    },
  },
  'drought.buy': {
    was: 'kuraklıkta kervandan erzak almıştın',
    now: 'Aynı kervancı geri geldi: "O gün biraz pahalı mı sattım, içime dert oldu." İki çuval daha indirdi.',
    fx: { food: 12 },
    scene: {
      at: 'gate', h, props: [['sacks', 0, 0]],
      guests: [{ l: 'trader', s: [1, 1], a: ['bow<', 'give:sack<', 'laugh<', 'wave<'], pull: 'sackCart', park: [3, 0] }],
      folk: [{ s: [-1, 1], a: ['think>', 'hold:sack>', 'clap>'] }, { s: [-2, 0], a: ['laugh>', 'clap>', 'wave>'] }],
      say: [[['g0', 'Vicdan ağır yük, araba çekmiyor.'], ['f0', 'İndir o zaman, biz taşırız!']]],
    },
  },
  'drought.wait': {
    was: 'kuraklıkta beklemeyi seçmiştin',
    now: 'Bahçıvanlar çatlayan toprağın başında bir fikirle seni bekliyordu.',
    fx: {},
    ask: {
      title: 'Yağmur Fıçısı', icon: 'sun',
      text: 'Bahçede bir çizim var: damdan akan yağmuru tutacak koca bir fıçı. "Bir dahaki kuraklıkta gökyüzüne değil, buna bakarız," diyorlar.',
      options: [
        { id: 'build', label: 'Fıçıyı yaptır', cost: { wood: 15 }, fx: { all: 1, food: 6 }, result: 'Fıçı bahçenin köşesine kuruldu. Şimdi herkes bir sonraki yağmuru sabırsızlıkla bekliyor.', act: 'barrel' },
        { id: 'later', label: 'Şimdilik kalsın', fx: {}, result: 'Çizim katlanıp cebe girdi. "Fıçı bekler," dediler, "biz de bekleriz."', default: true },
      ],
    },
    scene: {
      at: 'garden', h, props: [['buckets', 0, 0]],
      guests: [{ l: 'oldMan', s: [1, 1], a: ['hold:scroll<', 'think<', 'wave<'] }],
      folk: [{ s: [-1, 1], a: ['think>', 'hold:pail>', 'clap>'] }, { s: [-2, 0], a: ['think>', 'think>', 'clap>'] }],
      say: [[['g0', 'Bizim köyde her damın altında fıçı var.'], ['f0', 'Bizde de olsa fena olmaz hani.']]],
    },
  },
  'census.send': {
    was: 'sayım gönüllülerini azıkla yolcu etmiştin',
    now: 'Gönüllüler dönüş yolunda uğradı. Azık torbasını yıkayıp getirmişler; içinde de bir krallık nişanı var.',
    fx: { rep: 2, fun: 2 },
    scene: {
      at: 'plaza', h, props: [['royalBanner', 2, 0]],
      guests: [{ l: 'recruitA', s: [0, 0], a: ['wave', 'hold:rosette', 'laugh', 'wave'] }, { l: 'recruitB', s: [1, 1], a: ['laugh', 'hold:sack', 'cheer', 'wave'] }],
      folk: [{ s: [-1, 1], a: ['cheer>', 'clap>', 'wave>'] }, { s: [-2, 0], a: ['wave>', 'clap>', 'laugh>'] }],
      say: [[['g1', 'Börekler sınırı görmeden bitti, itiraf.'], ['f0', 'Biliyorduk. İkinci torba hazır.']], [['g0', 'Bu nişan sizin sofranıza ait.']]],
    },
  },
  'census.pay': {
    was: 'sayım memuruna bedel ödemiştin',
    now: 'Memur hesabı üç kez yapmış, fazla aldığını fark etmiş; aradaki farkı keseyle geri getirdi.',
    fx: { gold: 12 },
    scene: {
      at: 'plaza', h, props: [['desk', 0, 0]],
      guests: [{ l: 'clerk', s: [1, 1], a: ['bow<', 'give:coins<', 'think<', 'wave<'] }],
      folk: [{ s: [-1, 1], a: ['think>', 'hold:coins>', 'laugh>'] }, { s: [-2, 0], a: ['think>', 'clap>', 'laugh>'] }],
      say: [[['g0', 'On iki altın fazla. Üç gece uyuyamadım.'], ['f0', 'Çay iç, bu gece uyursun.']]],
    },
  },
  'census.refuse': {
    was: 'sayım memurunu geri çevirmiştin',
    now: 'Aynı memur yumuşamış geldi: asker istemiyor, yalnızca kapıları sayacak.',
    fx: {},
    ask: {
      title: 'Memurun İkinci Ziyareti', icon: 'coin',
      text: 'Sayım memuru bu kez kendi çayıyla gelmiş. "Asker istemiyorum, kapı sayacağım. Geçen sefer ayran bile vermediniz," diyor, yarı kırgın.',
      options: [
        { id: 'count', label: 'Buyur say, sofra da kur', cost: { food: 8 }, fx: { rep: 4 }, result: 'Memur kapıları saydı, iki kez de tatlıyı. Deftere "nazik kasaba" diye yazdı.', act: 'feast' },
        { id: 'greet', label: 'Kapıdan selam ver', fx: { all: 1, rep: -1 }, result: 'Memur omuz silkti: "Kapıları uzaktan da sayarım." Sakinler gülmemek için zor durdu.', default: true },
      ],
    },
    scene: {
      at: 'gate', h, props: [['desk', 0, 0]],
      guests: [{ l: 'clerk', s: [1, 1], a: ['wave<', 'hold:scroll<', 'sip:cup<', 'wave<'] }],
      folk: [{ s: [-1, 1], a: ['think>', 'laugh>', 'clap>'] }, { s: [-2, 0], a: ['think>', 'think>', 'laugh>'] }],
      say: [[['g0', 'Bir kapı, iki kapı... Şu kümes de kapı mı?'], ['f0', 'Horoza sor, ev sahibi o.']]],
    },
  },
  'plagueRumor.close': {
    was: 'salgın lafı yüzünden kapıları kapatmıştın',
    now: 'Kapıdan dönen çerçi yine geldi. Söylenti meğer sıradan bir nezleymiş; herkese birer kalıp sabun bıraktı.',
    fx: { fun: 2 },
    scene: {
      at: 'gate', h, props: [['crates', 0, 0]],
      guests: [{ l: 'trader', s: [1, 1], a: ['wave<', 'give:cookie<', 'laugh<', 'wave<'], pull: 'cart', park: [3, 0] }],
      folk: [{ s: [-1, 1], a: ['wave>', 'hold:cookie>', 'laugh>'] }, { s: [-2, 0], a: ['bow>', 'clap>', 'wave>'] }],
      say: [[['g0', 'Bu sefer hapşırmadan geldim, bakın!'], ['f0', 'Gel gel, bu sefer kapı da güleç.']], [['g0', 'Sabun lavantalı, yemeyin.']]],
    },
  },
  'plagueRumor.herbs': {
    was: 'şifalı ot stoklamıştın',
    now: 'Otların fazlası komşu köye de yetmiş. Şifacıları bir küp balla teşekküre geldi.',
    fx: { food: 8 },
    scene: {
      at: 'bld:healerHut', h, props: [['herbRack', 0, 0]],
      guests: [{ l: 'healer', s: [2, 1], a: ['hold:jar<', 'give:jar<', 'laugh<', 'wave<'] }],
      folk: [{ s: [-1, 1], a: ['bow>', 'hold:jar>', 'clap>'] }, { s: [-2, 0], a: ['wave>', 'clap>', 'laugh>'] }],
      say: [[['g0', 'Ot acıydı, bal ondan. Denge şart.'], ['f0', 'Dengeyi kaşıkla mı kuruyoruz?']]],
    },
  },
  'plagueRumor.ignore': {
    was: 'salgın söylentisine kulak asmamıştın',
    now: 'Yataktan kalkanlar aralarında konuşmuş: meydana bir el yıkama yeri istiyorlar.',
    fx: {},
    ask: {
      title: 'Meydana Bir Leğen', icon: 'heart',
      text: 'O günlerde yatağa düşenler, ellerinde bir leğen ve bir kalıp sabunla geldi. "Söylentiye kızmıyoruz," diyorlar, "ama ellerimizi yıkasak?"',
      options: [
        { id: 'build', label: 'El yıkama yeri kur', cost: { wood: 12 }, fx: { all: 1 }, result: 'Leğen, sabun ve temiz bir havlu meydana kondu. En çok çocuklar yıkandı, en çok da yer ıslandı.', act: 'wash' },
        { id: 'home', label: 'Herkes evinde yıkasın', fx: {}, result: 'Leğen eve döndü. Yine de o gün herkes ellerine biraz daha uzun baktı.', default: true },
      ],
    },
    scene: {
      at: 'plaza', h, props: [['washStand', 0, 0]],
      guests: [{ l: 'healer', s: [1, 1], a: ['think<', 'bend<', 'wave<'] }],
      folk: [{ s: [-1, 1], a: ['bow>', 'splash>', 'laugh>'] }, { s: [-2, 0], a: ['think>', 'splash>', 'clap>'] }],
      say: [[['g0', 'Şifanın yarısı sudur, öbür yarısı sabun.'], ['f0', 'Peki çorba kaçta kaçı?']]],
    },
  },
  'travelingTheater.pay': {
    was: 'seyyar tiyatroya sahne parası vermiştin',
    now: 'Kumpanyanın bir oyuncusu uğradı: yeni oyunun ikinci perdesi {town} meydanında geçiyormuş.',
    fx: { fun: 4 },
    scene: {
      at: 'plaza', h, props: [['stageBoards', 0, 0]],
      guests: [{ l: 'actorA', s: [1, 1], a: ['hold:mask', 'cheer', 'dance', 'bow'] }],
      folk: [{ s: [-1, 1], a: ['laugh', 'clap', 'cheer'] }, { f: 'kid', s: [2, 1], a: ['cheer', 'laugh', 'clap'] }, { s: [-2, 0], a: ['think>', 'laugh>', 'clap>'] }],
      say: [[['g0', 'İkinci perde: kral bu meydanda kaybolur!'], ['f0', 'Meydan küçük, nasıl kaybolmuş?'], ['g0', 'Çorbaya bakarken. Hep çorbaya bakarken.']]],
    },
  },
  'travelingTheater.feed': {
    was: 'tiyatro kumpanyasını erzakla ağırlamıştın',
    now: 'Kumpanyanın soytarısı boş tencereyi geri getirdi; içinden üç şaka, bir de kavanoz reçel çıktı.',
    fx: { food: 5, fun: 3 },
    scene: {
      at: 'plaza', h, props: [['costumeBox', 0, 0]],
      guests: [{ l: 'actorB', s: [1, 1], a: ['hold:soupPot<', 'give:jar<', 'tumble', 'bow'] }],
      folk: [{ s: [-1, 1], a: ['laugh>', 'hold:jar>', 'clap>'] }, { f: 'kid', s: [2, 1], a: ['laugh<', 'cheer<', 'clap<'] }, { s: [-2, 0], a: ['think>', 'laugh>', 'clap>'] }],
      say: [[['g0', 'Tencere boş dönmez, bizde töredir.'], ['f0', 'Şakaları da mı içine koydun?'], ['g0', 'Kapağı açınca kaçtılar, yakalayın!']]],
    },
  },
  'travelingTheater.refuse': {
    was: 'seyyar tiyatroyu geri çevirmiştin',
    now: '{Kids} beklemekten sıkılıp kendi tiyatrosunu kurdu; en öndeki yer sana ayrılmış.',
    need: ['kid'],
    fx: {},
    ask: {
      title: 'Sandık Tiyatrosu', icon: 'note',
      text: 'Perde bir çarşaf, kral bir tahta kaşık, tavuk gerçekten tavuk. {Kids} seni ön sıraya çağırıyor; bir tek perdeleri kısa kalmış.',
      options: [
        { id: 'wool', label: 'Perdelik yün ver', cost: { wool: 4 }, fx: { fun: 4 }, result: 'Perde artık yere değiyor. Kral kaşık üç kez selam verdi, tavuk bir kez.', act: 'show' },
        { id: 'clap', label: 'Ayakta alkışla', fx: { fun: 2 }, result: 'En uzun alkışı tavuk aldı. {Kids} yarın yine oynayacaklarını ilan etti.', default: true },
      ],
    },
    scene: {
      at: 'plaza', h, props: [['puppetBox', 0, 0]], keep: 2,
      guests: [{ l: 'oldMan', s: [2, 1], a: ['clap<', 'laugh<', 'clap<', 'wave<'] }],
      folk: [{ f: 'kid', s: [-1, 1], a: ['hold:puppet', 'laugh', 'bow'] }, { f: 'kid', s: [1, 1], a: ['cheer', 'hold:puppet', 'bow'] }, { s: [-2, 0], a: ['laugh>', 'clap>', 'clap>'] }],
      say: [[['g0', 'Yolumu değiştirdim, bu oyun kaçmaz.']], [['f0', 'Kralım, tavuk tahtınıza oturdu!'], ['f1', 'Otursun, yumurtası altından!']]],
    },
  },
  'lostChild.all': {
    was: '{who:acc} aramaya herkesi çağırmıştın',
    now: '{who} kendisini arayanlardan {who2:dat} bir resim yaptı: herkes var, meşaleler güneş kadar büyük.',
    alt: '{who} o geceyi resme dökmüş: herkes var, meşaleler güneş kadar büyük.',
    need: ['who'],
    fx: { who2: 5, parents: 2 },
    scene: {
      at: 'plaza', h, props: [['easel', 0, 0]], keep: 2,
      guests: [{ l: 'oldWoman', s: [2, 1], a: ['think<', 'clap<', 'laugh<', 'wave<'] }],
      folk: [{ r: 'who', s: [1, 1], a: ['hold:picture<', 'give:picture<', 'laugh<'] }, { r: 'seeker', s: [-1, 1], a: ['bow>', 'hold:picture>', 'cheer>'] }, { s: [-2, 0], a: ['clap>', 'laugh>', 'clap>'] }],
      say: [[['g0', 'Şu ortadaki sincap mı, belediye mi?'], ['f0', 'Sincap. Belediye bu kadar tatlı değil.']], [['f1', 'Beni uzun çizmişsin, sağ ol.']]],
    },
  },
  'lostChild.guards': {
    was: '{who:acc} bekçilere aratmıştın',
    now: 'Bekçiler {who:dat} bir düdük getirdi: "Kaybolursan iki kere çal." Düdüğün ilk denemesinde yarım kasaba koşup geldi.',
    need: ['who'],
    fx: { parents: 3, fun: 1 },
    scene: {
      at: 'home:who', h, props: [['giftBox', 0, 0]],
      guests: [{ l: 'guard', s: [1, 1], a: ['give:whistle<', 'laugh<', 'wave<'] }, { l: 'guardB', s: [2, 0], a: ['laugh<', 'sulk<', 'wave<'] }],
      folk: [{ r: 'who', s: [-1, 1], a: ['cheer>', 'hold:whistle', 'laugh'] }, { r: 'parentA', s: [-2, 0], a: ['bow>', 'laugh>', 'wave>'] }],
      say: [[['g0', 'İki kere çal, koşarız.'], ['f0', 'Ya yalnızca canım sıkılırsa?'], ['g1', 'O zaman bir kere çal, yürürüz.']]],
    },
  },
  'lostChild.wait': {
    was: '{who} için sabahı beklemeyi seçmiştin',
    now: '{who:gen} ailesi o geceyi unutmadı; kapılarındaki fener hâlâ yanıyor.',
    need: ['who', 'parent'],
    fx: {},
    ask: {
      title: 'Kapıdaki Fener', icon: 'candle',
      text: '{who} çoktan yeni sincapların peşinde, ama ailesinin kapısındaki fener gündüz de yanıyor. Kapı aralık; içeriden çay kokusu geliyor.',
      options: [
        { id: 'visit', label: 'Kapıyı çal, özür dile', cost: { food: 8 }, fx: { parents: 8 }, result: 'İkinci bardakta fener söndü. "Bir dahaki sefere birlikte ararız," dediler.', act: 'mend' },
        { id: 'time', label: 'Zamana bırak', fx: { parents: 1 }, result: 'Fener bu gece de yanacak, ama dünkünden biraz daha kısık. Bazı şeyler yavaş söner.', default: true },
      ],
    },
    scene: {
      at: 'home:who', h, props: [['torchPost', 2, 0]],
      guests: [{ l: 'oldWoman', s: [1, 1], a: ['think<', 'bow<', 'wave<'] }],
      folk: [{ r: 'parentA', s: [-1, 1], a: ['think>', 'sulk>', 'bow>'] }, { r: 'parentB', s: [-2, 0], a: ['think>', 'think>', 'bow>'] }, { r: 'who', s: [0, 2], a: ['wave', 'laugh', 'peek'] }],
      say: [[['g0', 'Gündüz vakti fener mi yakılır?'], ['f0', 'Bizim gecemiz biraz uzun sürdü.']]],
    },
  },
  'bumperHarvest.feast': {
    was: 'bereketli hasadı şölene çevirmiştin',
    now: 'Şölende ödünç alınan tencere komşu köyden dolu geldi: "Bizde boş kap yola çıkmaz."',
    fx: { food: 8, fun: 1 },
    scene: {
      at: 'plaza', h, props: [['cauldron', 0, 0]],
      guests: [{ l: 'neighbor', s: [1, 1], a: ['wave<', 'give:soupPot<', 'laugh<', 'wave<'] }],
      folk: [{ s: [-1, 1], a: ['wave>', 'hold:soupPot>', 'clap>'] }, { s: [-2, 0], a: ['clap>', 'hold:bread>', 'laugh>'] }],
      say: [[['g0', 'Tencereniz bizde kalmış, içi de bizden.'], ['f0', 'Keşke üç tencere unutsaymışız.']]],
    },
  },
  'bumperHarvest.sell': {
    was: 'fazla hasadı kervana satmıştın',
    now: 'Kervan malı iyi fiyata satmış; kervancı kârın küçük bir payını getirdi.',
    fx: { gold: 14 },
    scene: {
      at: 'gate', h, props: [['crates', 0, 0]],
      guests: [{ l: 'trader', s: [1, 1], a: ['wave<', 'give:coins<', 'laugh<', 'wave<'], pull: 'cart', park: [3, 0] }],
      folk: [{ s: [-1, 1], a: ['think>', 'hold:coins>', 'cheer>'] }, { s: [-2, 0], a: ['wave>', 'clap>', 'laugh>'] }],
      say: [[['g0', 'Kabağınıza şiir yazan bile çıktı!'], ['f0', 'Biz yazmıştık zaten, bedavaya.']]],
    },
  },
  'bumperHarvest.give': {
    late: true,
    was: 'fazla hasadı ihtiyacı olana dağıtmıştın',
    now: 'O gün payını alan {who}, bugün {who2:dat} bir tencere çorba taşıdı: "Sıra bende."',
    need: ['who', 'soupFor'],
    fx: { who2: 4, who: 2 },
    scene: {
      at: 'home:who2', h, props: [['soup', 0, 0]],
      guests: [{ l: 'oldWoman', s: [2, 1], a: ['hold:basket<', 'laugh<', 'wave<'] }],
      folk: [{ r: 'who', s: [-1, 1], a: ['hold:soupPot>', 'give:soupPot>', 'bow>'] }, { r: 'who2', s: [1, 1], a: ['bow<', 'sip:cup<', 'laugh<'] }, { s: [-2, 0], a: ['clap>', 'clap>', 'wave>'] }],
      say: [[['g0', 'O sepetleri taşıyan bendim, hatırladın mı?'], ['f0', 'Unutur muyum? Şimdi ben taşıyorum.']]],
    },
  },
};
