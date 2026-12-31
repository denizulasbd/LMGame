// (57) Kararın aynı gün haritada görülen karşılığı ve birkaç gün kalan izi. Anahtar: 'karar.seçenek'.
//   at     : yer kuralı (EchoPlaces.js): gate (kasabanın girişi) | plaza | home:who | work:who | forest | bld:tür
//   till   : sahnenin bittiği saat · guests: dışarıdan gelenler (world.travelers) · folk: boştaki sakinlerin alabileceği yerler
//            { l: görünüş, r / rol, s: [x, y] karo, a: [hareketler], pull: çektiği araba, park: arabanın durduğu yer }
//            hareket: 'hareket:eşya' + yön (< > ^ v; yoksa ortaya bakar); 'sit' oturur, 'work:alet' çalışır
//   muster : yazılı bedeli enerji olan seferberlik: işteki sakin de çağrılır · props: [ad, x, y] · say: karşılıklı sözler (konuşanların hepsi oradaysa)
//   crowd  : bütün kasabanın kararı. Gündüz (say, folk) sahne kurulur ve hazırlık yapılır; akşam bölümünde (ECHO.crowd) boştaki sakinler toplanır.
//            { shape: 'stage' | 'round', acts, edge (içine kapanık ve huysuzlar), meal: sofrada yenir } · small: dar meydandaki düzen
//   later  : ikinci bölüm (akşam ya da çocuk bulununca) { say, guests: [hareketler], fest: o akşam sıradan şenlik varsa orada söylenen söz }
//   crew   : seferberlikte nüfusla artan yerler: 'chain' (kova zinciri) | 'search' (arama kolları) · find / start: kayıp çocuk (LostChild.js)
//            sözde x0, x1: o an sahnede olan sakinler (kalabalıktan) · soru sorulmadıysa karşılığı da söylenmez (aynı parantezdeki sözler bağlıdır)
//   trace  : { d: gün, props, at?: 'homes' (kapı önleri) | 'garden' | 'brace:plank' | 'brace:iron' | 'stakes', daily?: akşamüstü küçük an }
const kidsPlay = (extra) => ({ need: 2, ...extra });

export const ECHO_SCENES = {
  // ------------------------------------------------------------------------------------------------ Sığınmacı Kafilesi
  'refugees.feed': {
    at: 'gate', till: 18, props: [['cauldron', 0, 0]],
    guests: [
      { l: 'oldWoman', s: [-2, 0], a: ['sit', 'sit', 'sit', 'wave'] },
      { l: 'father', s: [2, 0], a: ['hold:soupPot', 'sip:cup', 'laugh', 'wave'], pull: 'cart', park: [4, 0] },
      { l: 'mother', s: [-1, 1], a: ['sip:cup', 'hold:bread', 'clap', 'wave'] },
      { l: 'boy', s: [1, 1], a: ['hold:bread', 'cheer', 'laugh', 'wave'] },
    ],
    folk: [{ s: [-3, 1], a: ['give:bread>', 'clap>', 'wave>'] }, { s: [3, 1], a: ['give:soupPot<', 'clap<', 'wave<'] }, { s: [-4, 0], a: ['think>', 'clap>', 'wave>'] }],
    say: [[['g0', 'Üç gündür sıcak bir şey yememiştik.'], ['f0', 'Buyurun, kazan daha dolu.']], [['g3', 'Anne, bu çorbada et var!'], ['g2', 'Yavaş ye oğlum, kaçmıyor.']], [['g1', 'Bu iyiliği unutmayız.']], [['g0', 'Haydi, yolumuz uzun. Sağ olun!'], ['f1', 'Yolunuz açık olsun!']]],
    trace: { d: 4, props: [['cairn', 0, 0]] },
  },
  'refugees.recruit': {
    at: 'gate', till: 15, props: [],
    guests: [
      { l: 'father', s: [2, 0], a: ['wave<', 'bow<', 'wave<'], pull: 'cart', park: [4, 0] },
      { l: 'oldWoman', s: [1, 1], a: ['give:bouquet<', 'wave<', 'wave<'] },
      { l: 'boy', s: [3, 1], a: ['cheer', 'wave<', 'wave<'] },
    ],
    folk: [{ r: 'who', s: [-1, 0], a: ['bow>', 'hold:bouquet>', 'wave>'] }, { s: [-2, 1], a: ['clap>', 'wave>', 'cheer>'] }, { s: [-3, 0], a: ['wave>', 'clap>', 'wave>'] }],
    say: [[['g1', 'Elin değer bilsin, gönlün rahat olsun.']], [['g0', 'Ona iyi bakın, en iyi ustamızdır.'], ['f1', 'Gözünüz arkada kalmasın.']], [['g2', 'Bize mektup yazsın ama!']]],
    trace: { d: 3, at: 'home:who', props: [['luggage', 0, 0]] },
  },
  'refugees.decline': {
    at: 'gate', till: 13, brief: true, props: [],
    guests: [
      { l: 'father', s: [1, 0], a: ['bow<', 'think'], pull: 'cart', park: [3, 0] },
      { l: 'oldWoman', s: [0, 1], a: ['think', 'bow<'] },
      { l: 'mother', s: [2, 1], a: ['think', 'bow<'] },
      { l: 'boy', s: [-1, 0], a: ['peek<', 'wave<'] },
    ],
    folk: [{ s: [-4, 1], a: ['think>', 'think>'] }, { s: [-5, 0], a: ['think>', 'bow>'] }, { s: [-3, 0], a: ['think>', 'wave>'] }],
    say: [[['g0', 'Anlıyoruz. Bir sonraki köye sorarız.']], [['g3', 'Bebeğim düştü, geri dönelim mi?'], ['g2', 'Yürü oğlum, akşama kalmayalım.']], [['f0', 'İçim burkuldu, ne yalan söyleyeyim.']]],
    trace: { d: 3, props: [['tracks', 1, 0], ['doll', -1, 0]] },
  },

  // ------------------------------------------------------------------------------------------------ Gezgin Ozanlar
  'bards.fair': {
    at: 'plaza', till: 20, props: [['smallStage', 0, -1], ['bunting', 4, -1]],
    small: { props: [['smallStage', 0, -1]], guests: [
      { l: 'bardA', s: [-1, 0], a: ['hold:lutev', 'work:hammer^', 'hold:lutev'] }, { l: 'bardB', s: [1, 0], a: ['pull^', 'work:hammer^', 'clapv'] }, { l: 'bardC', s: [0, 1], a: ['bendv', 'hold:lutev', 'dancev'] },
    ] },
    guests: [
      { l: 'bardA', s: [-1, 0], a: ['hold:lutev', 'work:hammer^', 'hold:lutev'] },
      { l: 'bardB', s: [1, 0], a: ['pull^', 'work:hammer^', 'clapv'], pull: 'theaterCart', park: [-4, 0] },
      { l: 'bardC', s: [0, 1], a: ['bendv', 'hold:lutev', 'dancev'] },
    ],
    folk: [{ s: [-2, 2], a: ['work:hammer^', 'clap', 'dance'] }, { s: [2, 2], a: ['pull', 'laugh', 'dance'] }, { s: [-3, 1], a: ['think>', 'clap>', 'laugh>'] }],
    say: [[['g0', 'Fenerler asılsın, teller akort edilsin!']], [['g1', 'Asıl panayır akşama. Şimdi çekiç vakti!'], ['f0', 'Flamayı ben asarım, boyum yeter.']]],
    crowd: { shape: 'stage', acts: ['dance', 'clap^', 'dance', 'cheer^', 'laugh^', 'dance'], edge: ['clap^', 'think^', 'sway^'] },
    later: {
      guests: [['hold:lutev', 'dancev', 'hold:lutev'], ['clapv', 'hold:lutev', 'dancev'], ['dancev', 'cheerv', 'dancev']],
      say: [[['g1', 'Bu meydan oynamaya değer, yalan yok!'], ['x0', 'Çal usta, ayağım kendi oynuyor!']], [['x1', 'Bir halay daha! Yoruldum diyen otursun!']], [['g2', 'Bu kasabaya bir türkü borçluyuz.']]],
      fest: 'Şenlik varmış! Saz bizden, halay sizden!',
    },
    trace: { d: 4, props: [['bunting', 0, 0], ['sazRest', -2, 0]], daily: kidsPlay({ who: 'kid', s: [[-1, 1], [1, 1], [0, 2]], a: ['dance', 'clap', 'laugh'], say: [['f0', 'Ben ozan oldum, sen davulcusun!'], ['f1', 'Davulum yok ki, tencere çalarım.']] }) },
  },
  'bards.show': {
    at: 'plaza', till: 20, props: [['campfire', 0, 0]],
    small: { guests: [{ l: 'bardA', s: [-1, -1], a: ['hold:lutev', 'bendv', 'hold:lutev'] }, { l: 'bardC', s: [1, -1], a: ['bendv', 'pullv', 'swayv'] }] },
    guests: [
      { l: 'bardA', s: [-1, -1], a: ['hold:lutev', 'bendv', 'hold:lutev'] },
      { l: 'bardC', s: [1, -1], a: ['bendv', 'pullv', 'swayv'], pull: 'theaterCart', park: [4, -1] },
    ],
    folk: [{ s: [-2, 1], a: ['pull', 'bend', 'clap'] }, { s: [2, 1], a: ['think', 'bend', 'sway'] }, { s: [-1, 2], a: ['think', 'sway', 'clap'] }],
    say: [[['g0', 'Bir akşamlık yeriniz, bir türkülük yolumuz.']], [['g1', 'Odunu biz dizelim, türkü akşama kalsın.'], ['f0', 'Çırası benden, bol bol getiririm.']]],
    crowd: { shape: 'round', acts: ['sway', 'clap', 'sway', 'laugh', 'clap'], edge: ['sway', 'think', 'clap'] },
    later: {
      guests: [['hold:lutev', 'swayv', 'hold:lutev'], ['swayv', 'clapv', 'bowv']],
      say: [[['g1', 'Bilen varsa nakarata katılsın!'], ['x0', 'Sesim kötü ama katılırım.']], [['x1', 'Bu türküyü ninem de söylerdi.']], [['g0', 'Güzel dinlediniz. Dinlemek de ustalıktır.']]],
      fest: 'Şenliğe denk geldik, türkümüz de gelsin!',
    },
    trace: { d: 3, props: [['songSheet', 0, 0], ['petals', 1, 1]], daily: kidsPlay({ who: 'kid', s: [[-1, 1], [1, 1]], a: ['sway', 'clap', 'laugh'], say: [['f0', 'Nakaratı hatırlıyor musun?'], ['f1', 'La la la kısmını biliyorum.']] }) },
  },
  'bards.decline': {
    at: 'gate', till: 13, brief: true, props: [],
    guests: [
      { l: 'bardB', s: [1, 0], a: ['wave<', 'wave<'], pull: 'theaterCart', park: [4, 0] },
      { l: 'bardA', s: [0, 1], a: ['hold:lute<', 'wave<'] },
      { l: 'bardC', s: [2, 1], a: ['laugh', 'wave<'] },
    ],
    folk: [{ f: 'kid', s: [-2, 0], a: ['peek>', 'wave>'] }, { f: 'kid', s: [-3, 1], a: ['think>', 'wave>'] }, { s: [-4, 0], a: ['think>', 'wave>'] }],
    say: [[['g0', 'Olsun! Yol da bir seyircidir.']], [['g1', 'Kısa bir nağme bizden, bedava.']], [['f0', 'Gitmeseler olmaz mıydı?'], ['g2', 'Biz hep bir yerlere gideriz ufaklık.']]],
    trace: { d: 3, props: [['petals', 1, 0], ['tracks', 2, 1]] },
  },

  // ------------------------------------------------------------------------------------------------ Fırtına Uyarısı
  'storm.fortifyIron': {
    at: 'brace', till: 16, props: [['anvil', 0, 0]],
    guests: [{ l: 'shepherd', s: [1, 1], a: ['work:hammer<', 'pull^', 'work:hammer<', 'wave'] }],
    folk: [{ s: [-1, 1], a: ['hold:wrench>', 'work:hammer>', 'cheer>'] }, { s: [2, 0], a: ['pull<', 'pull<', 'clap<'] }],
    say: [[['g0', 'Kuşağı şuradan geçir, rüzgâr oradan vurur.'], ['f0', 'Sık sık! Bir diş daha!']], [['g0', 'Bu dam artık yerinden kıpırdamaz.']]],
    trace: { d: 4, at: 'brace:iron', props: [['anvil', 0, 0]] },
  },
  'storm.fortifyStone': {
    at: 'brace', till: 16, props: [['planks', 0, 0]],
    guests: [{ l: 'shepherd', s: [1, 1], a: ['work:hammer^', 'pull^', 'work:hammer^', 'wave'] }],
    folk: [{ s: [-1, 1], a: ['pull', 'work:hammer^', 'cheer'] }, { s: [-2, 0], a: ['bend>', 'pull>', 'clap>'] }],
    say: [[['g0', 'Kalası çapraz çakın, düz tutmaz.'], ['f0', 'Parmağıma değil, çiviye vur ama!']], [['g0', 'Üstüne de taş. Rüzgâr taşla kavga etmez.']]],
    trace: { d: 4, at: 'brace:plank', props: [['planks', 0, 0]] },
  },
  'storm.risk': {
    at: 'plaza', till: 15, props: [['weathercock', 0, 0]],
    guests: [{ l: 'shepherd', s: [1, 1], a: ['think^', 'sulk^', 'wave'] }],
    folk: [{ s: [-1, 1], a: ['think^', 'think^', 'sulk^'] }, { s: [2, 0], a: ['think^', 'peek^', 'think^'] }, { s: [-2, 0], a: ['peek^', 'think^', 'think^'] }],
    say: [[['g0', 'Horoz dönüp duruyor. Ben söyleyeyim de.'], ['f0', 'Belki yanımızdan geçer gider.'], ['g0', 'Siz bilirsiniz. Ben ağılı bağlarım.']]],
    trace: { d: 4, props: [['weathercock', 0, 0]], hurt: [['branches', 0, 0], ['tiles', 2, 1]] },
  },

  // ------------------------------------------------------------------------------------------------ Kurt Sürüsü
  'wolves.fence': {
    at: 'bld:sheepFarm', till: 16, props: [['planks', 0, 0]],
    guests: [{ l: 'shepherd', s: [1, 0], a: ['work:hammer^', 'pull^', 'work:hammer^', 'wave'] }],
    folk: [{ s: [-1, 0], a: ['work:hammer^', 'pull^', 'cheer'] }, { s: [2, 1], a: ['bend<', 'pull<', 'clap'] }],
    say: [[['g0', 'Kurt iki adam boyu atlar, çiti ona göre.'], ['f0', 'O zaman üç adam boyu yapalım!']], [['g0', 'Sürgü de tamam. Koyunlar rahat uyur.']]],
    trace: { d: 5, at: 'stakes', props: [] },
  },
  'wolves.dogs': {
    at: 'bld:sheepFarm', till: 19, dog: [1, 0], props: [['watchFire', -1, 0]],
    guests: [{ l: 'shepherd', s: [-2, 1], a: ['think>', 'sip:cup>', 'think>'] }],
    folk: [{ f: 'kid', s: [2, 1], a: ['bend<', 'laugh<', 'wave<'] }, { s: [0, 1], a: ['hold:torch', 'think', 'hold:torch'] }],
    say: [[['g0', 'Kulakları dikti. Kokuyu aldı bu.']], [['f0', 'Aferin sana! Kocaman kemik getiririm.'], ['g0', 'Nöbetten önce değil, uykusu gelir.']]],
    trace: { d: 3, props: [['dogBed', 1, 0], ['campfire', -1, 0]], daily: { need: 1, who: 'kid', s: [[2, 1], [0, 1]], a: ['bend', 'laugh', 'wave'], say: [['f0', 'Nöbetçi, rapor ver bakalım!']] } },
  },
  'wolves.risk': {
    at: 'bld:sheepFarm', till: 15, props: [['paws', 0, 1]],
    guests: [{ l: 'shepherd', s: [1, 0], a: ['bendv', 'thinkv', 'sulk'] }],
    folk: [{ s: [-1, 0], a: ['thinkv', 'peek<', 'think'] }, { s: [-2, 1], a: ['peek<', 'think', 'think'] }],
    say: [[['g0', 'İz taze. Pençesi avucum kadar.'], ['f0', 'Belki koca bir köpektir?'], ['g0', 'Köpek gece uluyup ormana dönmez.']]],
    trace: { d: 4, props: [['paws', 0, 1], ['paws', 2, 0]], hurt: [['paws', 0, 1], ['branches', 1, 0]] },
  },

  // ------------------------------------------------------------------------------------------------ Şehirden İş Teklifi
  'masterOffer.pay': {
    at: 'work:who', till: 16, props: [['plaque', 0, 0]],
    guests: [{ l: 'guildMaster', s: [2, 0], a: ['hold:scroll<', 'think<', 'bow<', 'wave<'] }],
    folk: [{ r: 'who', s: [-1, 1], a: ['bow', 'cheer', 'hold:coins'] }, { s: [1, 1], a: ['clap', 'clap', 'cheer'] }, { s: [-2, 0], a: ['clap>', 'laugh>', 'clap>'] }],
    say: [[['g0', 'Teklifim cazipti ama sizinki de tatlıymış.']], [['f0', 'Alıştığım tezgâhı bırakamazdım zaten.'], ['g0', 'Yine de adresim cebinde dursun.']]],
    trace: { d: 4, props: [['plaque', 0, 0]] },
  },
  'masterOffer.feast': {
    at: 'plaza', till: 20, props: [['longTable', 0, 0], ['longTable', 0, 3]],
    small: { props: [['longTable', 0, 0]] },
    guests: [{ l: 'guildMaster', s: [2, 1], a: ['think', 'sip:cup', 'hold:bread'] }],
    folk: [{ r: 'who', soft: true, s: [0, -1], a: ['bowv', 'laughv', 'toast:cupv'] }, { s: [-1, 1], a: ['hold:bread', 'give:soupPot', 'hold:cup'] }, { s: [1, 1], a: ['hold:soupPot', 'bend', 'give:bread'] }, { s: [-2, -1], a: ['bendv', 'hold:breadv', 'sip:cupv'] }],
    say: [[['g0', 'Bu kokuya hangi lonca dayanır ki?']], [['g0', 'Ben de bir ucundan tutayım, sofra uzun.'], ['f1', 'Tabakları dizin, akşama kalabalığız.']]],
    crowd: { shape: 'round', acts: ['toast:cup', 'laugh', 'hold:bread', 'clap', 'sip:cup'], edge: ['sip:cup', 'hold:bread', 'think'], meal: true },
    later: {
      guests: [['toast:cup', 'laugh', 'sip:cup', 'wave']],
      say: [[['g0', 'Şehirde böyle sofra yok, itiraf edeyim.'], ['x0', 'Bir tabak daha al, belki sen kalırsın!']], [['f0', 'Bunca emeği görünce insan gidemiyor.']], [['x1', 'Ustamıza! Tezgâhı hiç soğumasın!']]],
      fest: 'Sofradan şenliğe! Şehirde bu da yok.',
    },
    trace: { d: 3, props: [['tableClean', 0, 0]] },
  },
  'masterOffer.release': {
    at: 'gate', till: 16, props: [['luggage', -1, 0]],
    guests: [{ l: 'guildMaster', s: [1, 0], a: ['wave<', 'hold:scroll<', 'wave<'], pull: 'cart', park: [3, 0] }],
    folk: [{ s: [-2, 1], a: ['wave', 'hold:hanky', 'wave'] }, { s: [-3, 0], a: ['bow>', 'wave>', 'wave>'] }, { s: [0, 1], a: ['wave', 'bow', 'wave'] }],
    say: [[['g0', 'Yolda anlatırım, şehir büyüktür ama iyidir.']], [['f0', 'Arada bir satır yazsın, yeter.'], ['g0', 'Yazdırırım, söz.']]],
    trace: { d: 4, at: 'work:who', props: [['toolRack', 0, 0]] },
  },

  // ------------------------------------------------------------------------------------------------ Komşu Husumeti
  'neighborFeud.side': {
    at: 'pair', h: 1.6, props: [['fold', 0, 0]],
    guests: [],
    folk: [{ r: 'who', s: [-2, 0], a: ['cheer', 'laugh<', 'clap'] }, { r: 'who2', s: [3, 0], a: ['sulk>', 'sulk>', 'sulk>'] }, { s: [-3, 1], a: ['clap>', 'laugh>', 'think>'] }, { s: [-1, 1], a: ['laugh', 'clap', 'think>'] }],
    say: [[['f0', 'Çit nerede bitiyormuş, gördünüz işte.']], [['f1', 'Beni dinleyen olmadı, not ettim.']]],
    trace: { d: 4, props: [['fold', 0, 0], ['stool', 3, 0]], daily: { need: 1, who: 'who2', s: [[3, 1]], a: ['sulk>', 'think>', 'sulk>'], say: [['f0', 'Bir özür çok mu zor?']] } },
  },
  'neighborFeud.scold': {
    at: 'pair', h: 1.6, props: [['stool', -2, 0], ['stool', 2, 0]],
    guests: [],
    folk: [{ r: 'who', s: [-1, 1], a: ['sulk<', 'think<', 'sulk<'] }, { r: 'who2', s: [1, 1], a: ['sulk>', 'think>', 'sulk>'] }, { s: [-3, 1], a: ['think>', 'laugh>', 'think>'] }],
    say: [[['f0', 'Bu yaşta azar işittik senin yüzünden.'], ['f1', 'Benim mi? Çiti eğri çakan sensin!'], ['f2', 'En azından konuşuyorlar.']]],
    trace: { d: 3, props: [['stool', -1, 0], ['stool', 1, 0]], daily: { need: 2, who: 'pair', s: [[-1, 1], [1, 1]], a: ['think<', 'peek>', 'think'], say: [['f0', 'Hava da güzel bugün.'], ['f1', 'Hı. Fena değil.']] } },
  },
  'neighborFeud.reconcile': {
    at: 'plaza', h: 1.6, props: [['table', 0, 0]],
    guests: [],
    folk: [{ r: 'who', s: [-1, 1], a: ['bow>', 'toast:cup>', 'laugh>'] }, { r: 'who2', s: [1, 1], a: ['bow<', 'toast:cup<', 'laugh<'] }, { s: [-2, 0], a: ['clap>', 'clap>', 'hold:bread>'] }, { s: [2, 0], a: ['clap<', 'laugh<', 'clap<'] }],
    say: [[['f0', 'Çit senin olsun, komşuluk kalsın.'], ['f1', 'Çiti de paylaşırız, ekmeği de.']], [['f2', 'Oh be, sokak rahat bir nefes aldı.']]],
    trace: { d: 4, props: [['tableClean', 0, 0]], daily: { need: 2, who: 'pair', s: [[-1, 1], [1, 1]], a: ['sip:cup>', 'laugh', 'sip:cup'], say: [['f0', 'Çayı sen demledin, belli. Güzel.'], ['f1', 'Yarın da sen demle bakalım.']] } },
  },

  // ------------------------------------------------------------------------------------------------ Kuraklık
  'drought.muster': {
    at: 'garden', h: 1.6, muster: true, crew: 'chain', props: [['wet', 0, 0]],
    guests: [], folk: [],
    acts: ['give:pail', 'hold:pail', 'pull', 'hold:pail'],
    say: [[['x1', 'Dökmeden ver, her damla fide demek!'], ['x2', 'Benimki yarım geldi, kim içti bunu?']], [['x0', 'Toprak içtikçe rengi dönüyor, bakın!']], [['x3', 'Kollarım koptu ama değdi.']]],
    trace: { d: 4, props: [['wet', 0, 0], ['buckets', 2, 0]] },
  },
  'drought.buy': {
    at: 'gate', till: 16, props: [['sacks', 0, 0]],
    guests: [
      { l: 'trader', s: [1, 1], a: ['hold:sack', 'give:sack<', 'hold:coins', 'wave'], pull: 'sackCart', park: [4, 0] },
      { l: 'traderB', s: [2, 0], a: ['bend<', 'pull', 'hold:sack<', 'wave<'] },
    ],
    folk: [{ s: [-1, 1], a: ['hold:sack', 'pull', 'clap'] }, { s: [-2, 0], a: ['think>', 'hold:sack>', 'clap>'] }],
    say: [[['g0', 'Kuraklıkta un altın eder, kusura bakmayın.'], ['f0', 'Bakıyoruz ama alıyoruz da.']], [['g1', 'Son çuval! Belime de bir şey verin.']]],
    trace: { d: 3, props: [['sacks', 0, 0], ['tracks', 2, 1]] },
  },
  'drought.wait': {
    at: 'garden', till: 15, props: [['cracked', 0, 0], ['scarecrow', 2, 0]],
    guests: [],
    folk: [{ s: [-1, 1], a: ['think^', 'bend^', 'sulk'] }, { s: [1, 1], a: ['think^', 'sulk', 'think^'] }, { s: [-2, 0], a: ['bend>', 'think>', 'think^'] }],
    say: [[['f0', 'Toprak konuşsa su ister, başka söz etmez.'], ['f1', 'Gökyüzü de duymazdan geliyor.']]],
    trace: { d: 5, at: 'garden', props: [['cracked', 0, 0], ['scarecrow', 2, 0]] },
  },

  // ------------------------------------------------------------------------------------------------ Kraliyet Sayımı
  'census.send': {
    at: 'plaza', h: 2.4, muster: true, musterMax: 3, props: [['royalBanner', 2, -1]],
    guests: [
      { l: 'clerk', s: [1, 0], a: ['hold:scroll<', 'bow<', 'wave<'] },
      { l: 'recruitA', s: [-1, 0], a: ['cheer', 'hold:sack', 'wave'] },
      { l: 'recruitB', s: [0, 1], a: ['laugh', 'hold:bread', 'wave'] },
    ],
    folk: [{ s: [-2, 1], a: ['give:bread>', 'wave>', 'cheer>'] }, { s: [2, 1], a: ['clap<', 'hold:hanky<', 'wave<'] }, { s: [-3, 0], a: ['wave>', 'clap>', 'wave>'] }],
    say: [[['g0', 'Gönüllüler defterde. Güzel yazılı isimler.']], [['f0', 'Azığın hepsini ilk gün yemeyin!'], ['g1', 'Söz veremem, börek kokuyor.']], [['g2', 'Dönüşte uğrarız, torbayı da getiririz!']]],
    trace: { d: 3, props: [['royalBanner', 0, 0]] },
  },
  'census.pay': {
    at: 'plaza', till: 15, props: [['desk', 0, 0], ['royalBanner', 2, 0]],
    guests: [{ l: 'clerk', s: [0, -1], a: ['hold:coinsv', 'hold:scrollv', 'thinkv', 'bowv'] }],
    folk: [{ s: [-1, 1], a: ['give:coins^', 'think^', 'wave^'] }, { s: [1, 1], a: ['think^', 'sulk', 'think^'] }],
    say: [[['g0', 'Yüz on sekiz, yüz on dokuz... Şaşırtmayın.'], ['f0', 'Bir daha sayın, acelemiz yok.']], [['g0', 'Hesap tamam. Kimse askere gitmiyor.']]],
    trace: { d: 3, props: [['receipt', 0, 0]] },
  },
  'census.refuse': {
    at: 'plaza', till: 14, props: [['decree', 0, 0]],
    guests: [{ l: 'clerk', s: [2, 0], a: ['sulk<', 'hold:scroll<', 'sulk>'] }],
    folk: [{ s: [-1, 1], a: ['cheer', 'clap', 'wave>'] }, { s: [-2, 0], a: ['clap>', 'cheer>', 'laugh>'] }, { s: [1, 1], a: ['think', 'clap', 'laugh'] }],
    say: [[['g0', 'Bunu deftere büyük harfle yazacağım!'], ['f0', 'Mürekkebiniz bol olsun efendim.']], [['g0', 'Hıh. Yolda bir ayran bile vermediler.']]],
    trace: { d: 4, props: [['decree', 0, 0]] },
  },

  // ------------------------------------------------------------------------------------------------ Salgın Söylentisi
  'plagueRumor.close': {
    at: 'gate', till: 17, props: [['barrier', 0, 0]],
    guests: [{ l: 'trader', s: [2, 1], a: ['wave<', 'think<', 'hold:bread<', 'bow<'], pull: 'cart', park: [4, 1] }],
    folk: [{ s: [-2, 0], a: ['bow>', 'give:bread>', 'wave>'] }, { s: [-3, 1], a: ['think>', 'wave>', 'think>'] }],
    say: [[['g0', 'Hapşırmadım bile! Vallahi toz kaçtı.'], ['f0', 'Bugün giriş yok, ekmeğini uzatalım.'], ['g0', 'Haklısınız. Yarın olmazsa öbür gün.']]],
    trace: { d: 3, props: [['sign', 0, 0]] },
  },
  'plagueRumor.herbs': {
    at: 'bld:healerHut', till: 17, props: [['cauldron', 0, 0], ['herbRack', 3, 0]],
    guests: [{ l: 'healer', s: [1, 1], a: ['pull<', 'think<', 'give:cup<', 'wave'] }],
    folk: [{ s: [-1, 1], a: ['hold:bouquet>', 'sip:cup', 'sulk'] }, { s: [-2, 0], a: ['think>', 'sip:cup>', 'laugh>'] }],
    say: [[['g0', 'Üç kaynat, bir süz. Acıysa iyidir.'], ['f0', 'O hâlde çok iyi bu.']], [['g0', 'Gerisini gölgede asın, güneşe değil.']]],
    trace: { d: 5, props: [['herbRack', 0, 0]] },
  },
  'plagueRumor.ignore': {
    at: 'home:sick', till: 16, props: [['soup', 0, 0]],
    guests: [{ l: 'healer', s: [1, 1], a: ['think^', 'hold:jar^', 'bow^'] }],
    folk: [{ s: [-1, 1], a: ['hold:soupPot^', 'bow^', 'think^'] }, { s: [-2, 0], a: ['think>', 'think^', 'wave^'] }],
    say: [[['g0', 'Üç gün yatak, bol çorba. Telaş yok.'], ['f0', 'Çorbayı kapıya koydum, soğutmasın.']]],
    trace: { d: 3, at: 'homes', props: [['soup', 0, 0]] },
  },

  // ------------------------------------------------------------------------------------------------ Seyyar Tiyatro
  'travelingTheater.pay': {
    at: 'plaza', till: 20, props: [['stage', 0, -1]],
    small: { props: [['smallStage', 0, -1]], guests: [
      { l: 'actorA', s: [-1, 0], a: ['work:hammer^', 'hold:mask', 'bowv'], up: 7 }, { l: 'actorB', s: [1, 0], a: ['pull^', 'sulk<', 'tumblev'], up: 7 }, { l: 'actorC', s: [2, 1], a: ['think<', 'hold:lute<', 'clap<'] },
    ] },
    guests: [
      { l: 'actorA', s: [-1, 0], a: ['work:hammer^', 'hold:mask', 'bowv'], up: 14 },
      { l: 'actorB', s: [1, 0], a: ['pull^', 'sulk<', 'tumblev'], up: 14 },
      { l: 'actorC', s: [4, 0], a: ['think<', 'hold:lute<', 'clap<'], pull: 'theaterCart', park: [-5, 0] },
    ],
    folk: [{ s: [-2, 2], a: ['work:hammer^', 'think^', 'clap^'] }, { s: [2, 2], a: ['pull^', 'laugh^', 'clap^'] }, { f: 'kid', s: [0, 1], a: ['peek^', 'cheer^', 'clap^'] }],
    say: [[['g1', 'Prova bu! Gülmek akşama, şimdi çivi.'], ['f0', 'Çiviyi tuttum, sen repliğe bak.']], [['g2', 'Perde akşamüstü açılır, yerinizi ayırın!']]],
    crowd: { shape: 'stage', acts: ['clap^', 'laugh^', 'cheer^', 'laugh^', 'clap^'], edge: ['think^', 'clap^', 'laugh^'] },
    later: {
      guests: [['cheerv', 'bowv', 'dancev', 'bowv'], ['sulk<', 'tumblev', 'laughv', 'bowv'], ['hold:lute<', 'clap<', 'hold:lute<', 'wave<']],
      say: [[['g0', 'Ey halk! Kral tacını çorbaya düşürdü!'], ['g1', 'Düşürmedim, tadına bakıyordu!'], ['x0', 'Tacı ben gördüm, kepçede!']], [['x1', 'Soytarı düştükçe benim de belim ağrıyor!']], [['g0', 'Perde kapanır, tencere kaynar. Sağ olun!']]],
      fest: 'Kral da şenliğe iner! Yol verin!',
    },
    trace: { d: 4, props: [['stageBoards', 0, 0]], daily: kidsPlay({ who: 'kid', s: [[-1, 1], [1, 1], [2, 1]], a: ['cheer', 'bow', 'laugh'], say: [['f0', 'Ben kralım, tacımı bulun!'], ['f1', 'Çorbada efendimiz, yine çorbada!']] }) },
  },
  'travelingTheater.feed': {
    at: 'plaza', till: 18, props: [['table', 0, 0]],
    guests: [
      { l: 'actorB', s: [-1, 1], a: ['hold:bread', 'tumble', 'laugh', 'bow'] },
      { l: 'actorA', s: [1, 1], a: ['sip:cup', 'hold:mask', 'dance', 'bow'], pull: 'theaterCart', park: [4, 0] },
    ],
    folk: [{ s: [-3, 1], a: ['laugh>', 'clap>', 'clap>'] }, { s: [-2, 0], a: ['give:bread>', 'laugh>', 'clap>'] }, { f: 'kid', s: [2, 1], a: ['laugh<', 'cheer<', 'clap<'] }],
    say: [[['g0', 'Aç ayı oynamaz, tok ayı uyur. Biz ikisi!'], ['f0', 'Önce ye, sonra düş!']], [['g1', 'Küçük sofraya küçük oyun, büyük alkış!']]],
    trace: { d: 3, props: [['costumeBox', 0, 0]], daily: kidsPlay({ who: 'kid', s: [[-1, 1], [1, 1]], a: ['hold:mask', 'laugh', 'bow'], say: [['f0', 'Bu şapka bana kral diyor.'], ['f1', 'Bana da soytarı diyor, oldu mu?']] }) },
  },
  'travelingTheater.refuse': {
    at: 'gate', till: 13, brief: true, props: [],
    guests: [
      { l: 'actorC', s: [1, 0], a: ['bow<', 'wave<'], pull: 'theaterCart', park: [4, 0] },
      { l: 'actorA', s: [0, 1], a: ['hold:mask<', 'wave<'] },
      { l: 'actorB', s: [2, 1], a: ['tumble', 'wave<'] },
    ],
    folk: [{ f: 'kid', s: [-2, 0], a: ['think>', 'wave>'] }, { f: 'kid', s: [-2, 1], a: ['peek>', 'wave>'] }, { s: [-4, 0], a: ['think>', 'wave>'] }],
    say: [[['g0', 'Seyircisiz oyun olmaz, yolsuz da kumpanya.']], [['f0', 'Azıcık oynasalardı ya...'], ['g1', 'Al bu düşüşüm sana, hediye!']]],
    trace: { d: 4, props: [['puppetBox', 0, 0]], daily: kidsPlay({ who: 'kid', s: [[-1, 1], [1, 1]], a: ['laugh^', 'clap^', 'hold:puppet'], say: [['f0', 'Bu kukla kral, bu da tavuğu.'], ['f1', 'Tavuk niye kraldan akıllı?']] }) },
  },

  // ------------------------------------------------------------------------------------------------ Kayıp Çocuk
  'lostChild.all': {
    at: 'forest', h: 2.1, muster: true, crew: 'search', find: 'after', props: [['torchPost', -2, 0]],
    guests: [],
    folk: [{ r: 'who', lost: true, s: [0, 0], a: ['sit', 'peekv', 'wavev'] }, { r: 'parentA', soft: true, s: [-1, 1], a: ['wave', 'cheer', 'bow'], seek: ['peek', 'think', 'hold:torch'] }, { r: 'parentB', soft: true, s: [1, 1], a: ['wave', 'cheer', 'laugh'], seek: ['think', 'peek', 'hold:torch'] }],
    acts: ['hold:torch', 'cheer', 'hold:torch', 'clap'], seek: ['hold:torch', 'peek', 'hold:torch', 'think'],
    say: [[['x0', '{who}! Neredesin?']], [['x1', 'Şşt! Şurada bir dal çıtırdadı sanki.']]],
    later: { say: [[['x0', 'Buldum! Kovukta uyuyor, sessiz olun!']], [['f0', 'Sincabı takip ettim, o da beni takip etti.'], ['x1', 'Bir daha sincaba haber ver de git.']], [['x2', 'Herkes burada da, ocakta çorba vardı!']]] },
    trace: { d: 3, props: [['torchPost', 0, 0], ['cairn', 1, 0]] },
  },
  'lostChild.guards': {
    at: 'forest', till: 31.5, find: 'dawn', roam: true, props: [['torchPost', -2, 0]],
    guests: [
      { l: 'guard', s: [1, 1], a: ['hold:torch<', 'peek<', 'hold:torch', 'think'] },
      { l: 'guardB', s: [2, 0], a: ['hold:torch<', 'think', 'hold:torch', 'peek'] },
    ],
    folk: [{ r: 'who', lost: true, s: [0, 0], a: ['sit', 'hold:breadv', 'wavev'] }, { r: 'parentA', soft: true, s: [-1, 1], a: ['wave', 'bow>', 'laugh'], seek: ['think', 'peek'] }, { r: 'parentB', soft: true, s: [-2, 1], a: ['wave', 'bow>', 'clap'], seek: ['peek', 'think'] }],
    say: [[['g0', 'Siz evde bekleyin, orman bizim işimiz.']], [['g1', 'Şu iz küçük, yanında da sincap izi var.'], ['g0', 'O hâlde sincabı takip ediyoruz.']]],
    later: {
      guests: [['give:bread<', 'laugh<', 'wave<'], ['laugh<', 'hold:torch<', 'wave<']],
      say: [[['g0', 'İşte burada. Üşümemiş, acıkmış.'], ['f0', 'Azıcık üşüdüm de.']], [['g1', 'Rapor: bir çocuk, bir sincap, sıfır korku.']]],
    },
    trace: { d: 3, props: [['torchPost', 0, 0], ['sign', 1, 0]] },
  },
  'lostChild.wait': {
    at: 'home:who', h: 1.3, start: true, find: 'start', patience: 35, props: [['torchPost', 2, 0]],
    guests: [],
    folk: [{ r: 'parentA', s: [-1, 1], a: ['think>', 'cheer>', 'bow>'] }, { r: 'parentB', soft: true, s: [-2, 0], a: ['think>', 'wave>', 'bow>'] }, { r: 'who', lost: true, s: [0, 1], a: ['bow<', 'think<', 'laugh<'] }],
    say: [[['f0', 'Sabaha kadar şu kapıya baktım.'], ['f2', 'Ağaçta kaldım. Aşağısı çok aşağıdaydı.']]],
    trace: { d: 4, at: 'home:who', props: [['torchPost', 1, 0]] },
  },

  // ------------------------------------------------------------------------------------------------ Bereketli Hasat
  'bumperHarvest.feast': {
    at: 'plaza', till: 20, props: [['longTable', 0, 0], ['longTable', 0, 3], ['sheaf', -3, 0], ['sheaf', 3, 0]],
    small: { props: [['longTable', 0, 0], ['sheaf', -3, 0]] },
    guests: [{ l: 'bardB', s: [2, -1], a: ['hold:lutev', 'hold:applev', 'hold:lutev'] }, { l: 'oldMan', s: [-2, 1], a: ['hold:basket', 'bend', 'hold:bread'] }],
    folk: [{ s: [-1, 1], a: ['give:bread', 'bend', 'hold:soupPot'] }, { s: [1, 1], a: ['hold:basket', 'give:apple', 'bend'] }, { s: [0, -1], a: ['bendv', 'hold:breadv', 'clapv'] }],
    say: [[['g1', 'Yoldan geçiyordum, kokuya takıldım.'], ['f0', 'Doğru yere takılmışsın, kabak soy!']], [['g0', 'Siz pişirin, ben türküsünü yazarım.']]],
    crowd: { shape: 'round', acts: ['hold:bread', 'toast:cup', 'laugh', 'hold:apple', 'clap'], edge: ['hold:bread', 'sip:cup', 'think'], meal: true },
    later: {
      guests: [['hold:lutev', 'swayv', 'hold:lutev'], ['hold:bread', 'laugh', 'clap']],
      say: [[['g0', 'Kabak dolmasına bir türkü yazdım!'], ['x0', 'Nakaratında tabak isterim ben!']], [['x1', 'Kemerimi bir delik gevşettim, sır kalsın.']], [['g1', 'Böyle hasada böyle sofra yakışır.']]],
      fest: 'Sofra şenliğe karıştı, saz da karışsın!',
    },
    trace: { d: 3, props: [['sheaf', -1, 0], ['basket', 0, 0], ['sheaf', 1, 0]] },
  },
  'bumperHarvest.sell': {
    at: 'gate', till: 16, props: [['crates', 0, 0]],
    guests: [
      { l: 'trader', s: [1, 1], a: ['hold:coins<', 'hold:sack', 'give:coins<', 'wave'], pull: 'sackCart', park: [4, 0] },
      { l: 'traderB', s: [2, 0], a: ['pull<', 'hold:sack>', 'pull<', 'wave<'] },
    ],
    folk: [{ s: [-1, 1], a: ['give:sack>', 'hold:coins', 'wave>'] }, { s: [-2, 0], a: ['pull>', 'pull>', 'clap>'] }],
    say: [[['g0', 'Böyle kabağı pazarda kapışırlar.'], ['f0', 'Adını da söyle, bizim oradan de!']], [['g1', 'Araba gıcırdıyor, demek ki dolu.']]],
    trace: { d: 3, props: [['crates', 0, 0], ['tracks', 2, 1]] },
  },
  'bumperHarvest.give': {
    at: 'home:who', till: 16, props: [['basket', 0, 0], ['basket', 2, 0]],
    guests: [{ l: 'oldWoman', s: [-1, 1], a: ['hold:basket>', 'give:bread>', 'laugh>', 'wave'] }],
    folk: [{ r: 'who', s: [1, 1], a: ['bow<', 'hold:basket<', 'laugh<'] }, { s: [-2, 0], a: ['hold:basket>', 'clap>', 'wave>'] }, { s: [2, 1], a: ['hold:apple<', 'laugh<', 'clap<'] }],
    say: [[['g0', 'Yoldan geçiyordum, bir sepet de ben taşıdım.']], [['f0', 'Hepsi bana mı? Paylaşırım vallahi.'], ['g0', 'Zaten o yüzden sana verdik.']]],
    trace: { d: 3, at: 'homes', props: [['basket', 0, 0]] },
  },
};
