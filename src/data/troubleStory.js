// (57.1) Komşunun Gönlü: her seçimin aynı gün anı, birkaç günlük izi, sohbeti ve 4-8 gün sonraki dönüşü. Biçim 57'ninkiyle aynıdır
// (echoScenes / echoReturns / echoTalk); anahtar 'dert.seçenek', ters giden hâli 'dert.seçenek~'. Burada kısa yazılır:
//   d (an) / b (dönüş): { at, f: ['kim x y hareket...'], s: [['0 söz', '1 karşılık'], ...] }  kim: who | who2 | kid | young (genç ya da çocuk) | adult
//   alone: kasabada genç de çocuk da yokken değişen parçalar { d: {f, s}, card, now }
//   trace: { d: gün, p: [[eşya, x, y]], at? } · was / now: dönüş kartı · fx: küçük etki · short: Yıllık satırı
//   t: [açılış, karşılık, açılış, karşılık, devam, dönüş açılışı, dönüş karşılığı]
// (57.1 düzeltme) Anın vakti: d.when 'morning' | 'evening' | 'garden' | 'teach' (yoksa hemen; data/troubleHabits.js MOMENT). Asıl sonuç
// o an yaşanınca card ile gelir; later: sonraki sabahın ikinci kartı. Seçim penceresinin sonucu (troubles.js) yalnız o anı söyler.
// Dönüşlerde ikinci pencere yoktur: ters giden hikâye kendi içinde toparlanır (pencere sayısı artmaz).

const folk = (list) => list.map((line) => {
  const [who, x, y, ...a] = line.split(' ');
  return who === 'kid' || who === 'young' || who === 'adult' ? { ...(who !== 'adult' ? { f: who } : {}), s: [Number(x), Number(y)], a } : { r: who, s: [Number(x), Number(y)], a };
});
const say = (talks) => talks.map((talk) => talk.map((line) => [`f${line[0]}`, line.slice(2)]));

const S = {};
const R = {};
const T = {};
const SHORT = {};
// dönüşten önce ikili oyunun kendi akışıyla sevgili olduysa sahnede bu söz geçer
const PAIRED_SAY = [['0 Kim derdi böyle olacağını?', '1 Ben derdim de söylemezdim.']];

function story(key, { d, trace, was, now, fx = {}, need = ['who'], b, short, t, card, later, alone, paired, ...variants }) {
  const solo = alone ? { alone: { ...(alone.d ? { folk: folk(alone.d.f), say: say(alone.d.s) } : {}), ...(alone.card ? { card: alone.card } : {}) } } : {};
  S[key] = { ...solo, at: d.at, h: d.h ?? 2, when: d.when ?? null, ...(card ? { card } : {}), ...(later ? { later } : {}), need: 1, props: d.props ?? [], folk: folk(d.f), say: say(d.s), trace: { d: trace.d ?? 3, props: trace.p, ...(trace.at ? { at: trace.at } : {}) } };
  R[key] = { was, now, need, fx, ...variants, ...(alone?.now ? { alone: { now: alone.now } } : {}), ...(paired ? { paired: { now: paired, say: say(PAIRED_SAY) } } : {}), scene: { at: b.at, h: 2, props: b.props ?? [], folk: folk(b.f), say: say(b.s) } };
  SHORT[key] = short;
  const [o1, r1, o2, r2, f, back, br] = t;
  T[key] = { open: [o1, o2], reply: [r1, r2], follow: [f], back: [back], br: [br] };
}

// ------------------------------------------------------------------------------------------------ utangaç âşık
story('shy.tell', {
  d: { at: 'home:who2', f: ['who -1 0 think> peek> cheer> laugh>', 'who2 1 0 think< laugh< give:bouquet< wave<'], s: [['0 Sana bir şey iletmişler, duydum.', '1 Duydum. Ben de bekliyordum.'], ['0 Sahiden mi? Yüzüm alev alev.']] },
  trace: { d: 4, p: [['giftBox', 0, 0]], at: 'home:who2' },
  was: '{who:gen} sözünü {who2:dat} sen iletmiştin', now: '{who} ile {who2} bugün yan yana, aynı kâseden çekirdek çıtlatıyor.', need: ['who', 'who2'], fx: { who: 3, who2: 3 },
  b: { at: 'plaza', f: ['who -1 0 sit laugh> sit', 'who2 1 0 sit laugh< sit'], s: [['0 Çekirdekleri ben toplarım.', '1 Sen hep en irilerini alıyorsun!']] },
  short: '{who} ile {who2} yakınlaştı',
  t: ['{who} ile {who2} pek yakın, değil mi?', 'Yakışıyorlar, sakın takılma.', '{who} bu aralar ıslık çalıyor.', 'Bırak, keyfi yerinde olsun.', 'İçim ısındı vallahi.', 'O ikisi hep yan yana şimdi.', 'Görünce insan gülümsüyor.'],
});
story('shy.tell~', {
  d: { at: 'home:who2', f: ['who -1 0 peek> think> bow> think', 'who2 1 0 think< bow< wave< think'], s: [['0 Elçiyle mi olurdu bu, affet.', '1 Kızmadım. Sadece şaşırdım.'], ['1 Bir gün kendin anlat, olur mu?']] },
  trace: { d: 3, p: [['stool', 0, 0]], at: 'home:who' },
  was: '{who:gen} sözünü {who2:dat} sen iletmiştin', now: '{who2} {who:gen} kapısına uğradı: "Bu sefer kendin anlat, dinlerim."', need: ['who', 'who2'], fx: { rel: 8, who: 2 },
  paired: '{who} ile {who2} bu arada sözü kendileri bulmuş; artık sevgililer.',
  b: { at: 'home:who', f: ['who -1 0 think> cheer> laugh>', 'who2 1 0 wave< sit laugh<'], s: [['1 Çayını koy, vaktim çok.', '0 Bu sefer kekelemeden anlatacağım.']] },
  short: '{who} sözünü sonunda kendi söyledi',
  t: ['{who} biraz mahcup bu aralar.', 'Üstüne gitme, geçer.', '{who} ile {who2} selamı kısa tutuyor.', 'Zamanla ısınırlar yine.', 'Herkes kendi vaktinde konuşur.', 'Araları düzelmiş, gördün mü?', 'Sabır işi işte.'],
});
story('shy.table', {
  d: { when: 'evening', at: 'plaza', props: [['table', 0, 0]], f: ['who -1 0 sit give:bread> laugh> sit', 'who2 1 0 sit laugh< sip:cup< sit', 'adult 0 -1 sip:cupv laughv'], s: [['0 Ekmeğin ucu en güzel yeri.', '1 O zaman yarısı senin.']] },
  trace: { d: 3, p: [['petals', 0, 0]], at: 'home:who2' },
  was: '{who} ile {who2:acc} aynı sofraya denk getirmiştin', now: '{who} {who2:dat} kendi yaptığı bir tahta kaşığı uzatıyor.', need: ['who', 'who2'], fx: { rel: 6, fun: 2 },
  paired: '{who} ile {who2} o sofradan sonra ayrılmaz olmuş; artık sevgililer.',
  b: { at: 'home:who2', f: ['who -1 0 give:jar> laugh> wave>', 'who2 1 0 hold:jar< laugh< wave<'], s: [['0 Sofrada kaşığın kısaydı, fark ettim.', '1 Bunu hiç kaybetmem.']] },
  short: '{who} ile {who2} sofrada kaynaştı',
  t: ['Sofrada {who} ilk kez güldü, gördün mü?', 'Gördüm, {who2:da} güldü.', '{who} ekmeğin ucunu paylaştı.', 'Küçük iş ama büyük iş.', 'Sofra insanı açıyor.', '{who} tahta kaşık yontmuş.', 'Demek eli de işe yarıyor.'],
  card: 'Sofrada yan yana düştüler; çorba soğurken sohbet ısındı.',
});
story('shy.table~', {
  d: { when: 'evening', at: 'plaza', props: [['table', 0, 0]], f: ['who -1 0 sit think sit bow>', 'who2 1 0 laughv clapv laughv wave', 'adult 0 -1 laughv clapv', 'adult 2 0 laugh< clap<'], s: [['1 Bu sofrada herkes konuşsun bakalım!'], ['0 Ben... çorbayı beğendim.']] },
  trace: { d: 2, p: [['stool', 0, 0]], at: 'home:who' },
  was: '{who} ile {who2:acc} aynı sofraya denk getirmiştin', now: '{who2} o akşamki sessizliği fark etmiş; yürüyüşe davet etti.', need: ['who', 'who2'], fx: { rel: 8 },
  paired: '{who} ile {who2} kendi yollarından yakınlaşmış; artık sevgililer.',
  b: { at: 'plaza', f: ['who -1 0 bow> think> laugh>', 'who2 1 0 wave< laugh< wave<'], s: [['1 O akşam pek susmuştun. Yürüyelim mi?', '0 Yürüyelim. Yolda daha rahatım.']] },
  short: '{who} sofrada sustu, yolda açıldı',
  t: ['{who} sofrada hiç ses etmedi.', 'Kalabalık herkese göre değil.', 'Sofra pek gürültülüydü o akşam.', 'Evet, laf lafa karıştı.', 'Sessiz de güzeldir bazen.', '{who} ile {who2} yürüyüşe çıkmış.', 'Demek sırası gelmiş.'],
  card: 'Sofra kalabalıklaştı; {who2} herkesle konuştu, {who} sustu.',
});
story('shy.time', {
  d: { at: 'home:who', f: ['who 0 0 sit think sit think'], s: [['0 Acele yok. Bu mevsim de geçsin.']] },
  trace: { d: 3, p: [['sapling', 0, 0]], at: 'home:who' },
  was: '{who:dat} zamana bırak demiştin', now: '{who} kendi diktiği fidanın yanında {who2:acc} karşıladı; ilk kez lafı uzattı.', need: ['who', 'who2'], fx: { rel: 5 },
  paired: '{who} beklediği vakti bulmuş; {who2} ile artık sevgililer.',
  b: { at: 'home:who', f: ['who -1 0 work:hammer> laugh> wave>', 'who2 1 0 think< laugh< wave<'], s: [['1 Bu fidan ne ağacı?', '0 Bilmiyorum. Büyüyünce beraber bakarız.']] },
  short: '{who} kendi vaktini bekledi',
  t: ['{who} kapısına fidan dikmiş.', 'Beklemek de bir iştir.', 'Biri için sabır biriktiriyor sanki.', 'Olsun, güzel sabır.', 'Fidan tutarsa gerisi gelir.', '{who} nihayet {who2} ile konuştu.', 'Gördün mü, vakti varmış.'],
});

// ------------------------------------------------------------------------------------------------ gece kuşu ile uykucu
story('night.quiet', {
  d: { at: 'home:who', f: ['who -1 0 think> clap> wave>', 'who2 1 0 think< bow< wave<'], s: [['1 Söz, akşam terlik giyeceğim.', '0 Terliğin sesi olmasın yeter.']] },
  trace: { d: 3, p: [['stool', 0, 0]], at: 'home:who' },
  was: '{who2:abl} gece sessizlik istemiştin', now: '{who} dinlenmiş yüzle {who2:dat} bir tas komposto götürdü.', need: ['who', 'who2'], fx: { rel: 6, who: 2 },
  b: { at: 'home:who2', f: ['who -1 0 give:jar> laugh> wave>', 'who2 1 0 hold:jar< laugh< wave<'], s: [['0 Üç gecedir deliksiz uyudum.', '1 Ben de parmak ucunda ustalaştım.']] },
  short: '{who2} gece terliğine alıştı',
  t: ['{who} bugün dinç görünüyor.', 'Gece sessizmiş, ondandır.', '{who2} terlikle dolaşıyormuş.', 'Komşuluk böyle böyle olur.', 'Uyku tatlı şey.', '{who} komposto götürmüş.', 'İyilik karşılık buldu.'],
  later: { card: 'Gece sessiz geçti; {who} deliksiz uyudu.' },
});
story('night.quiet~', {
  d: { at: 'home:who2', f: ['who -1 0 bow> think> think', 'who2 1 0 sulk< think< sulk<'], s: [['1 Evimde de mi fısıldayacağım?', '0 Yok, sadece uykum kaçıyor.']] },
  trace: { d: 2, p: [['basket', 0, 0]], at: 'home:who' },
  was: '{who2:abl} gece sessizlik istemiştin', now: '{who2} bir yastık pamuk getirdi: "Kulağına. Ben de yavaş yürürüm."', need: ['who', 'who2'], fx: { rel: 5, who: 2, who2: 2 },
  b: { at: 'home:who', f: ['who -1 0 think> laugh> wave>', 'who2 1 0 give:sack< laugh< wave<'], s: [['1 Dur, sana pamuk getirdim.', '0 Vay be, barış hediyesi!']] },
  short: '{who2} pamukla barış yaptı',
  t: ['{who2} pek bozulmuş o akşam.', 'Gece kuşuna laf dokunur.', '{who} ile {who2} selamı kısaydı.', 'İkisi de haklı aslında.', 'Küslük uzamaz bizde.', '{who2} pamuk götürmüş, duydun mu?', 'Aman ne ince iş!'],
});
story('night.move', {
  d: { at: 'home:who', props: [['bundle', 1, 0]], f: ['who -1 0 carry wave> laugh>', 'who2 1 0 clap< wave< think<'], s: [['1 Yatağını ben taşıyayım mı?', '0 Yastık hafif, onu al.']] },
  trace: { d: 4, p: [['luggage', 0, 0]], at: 'home:who' },
  was: '{who:gen} yatağını başka eve taşımıştın', now: '{who} deliksiz uyuyormuş artık; {who2:dat} taze ekmek götürdü.', need: ['who', 'who2'], fx: { who: 3, rel: 3 },
  b: { at: 'home:who2', f: ['who -1 0 give:bread> laugh> wave>', 'who2 1 0 hold:bread< laugh< wave<'], s: [['0 Uyku başka şeymiş, al taze ekmek.', '1 Ekmek kokusu, en güzel haber.']] },
  short: '{who} yeni yatağında uyudu',
  t: ['{who} yeni eve taşınmış.', 'Uykusu yerine gelir şimdi.', '{who2} gece yalnız dolaşıyor.', 'Herkes kendi saatinde.', 'İyi oldu, ikisi de rahat.', '{who} taze ekmek götürmüş.', 'Komşuluk baki demek.'],
  later: { card: '{who} yeni evde ilk gecesini deliksiz uyudu.' },
});
story('night.move~', {
  d: { when: 'evening', at: 'home:who2', props: [['bundle', 1, 0]], f: ['who -1 0 carry think> wave>', 'who2 1 0 think< think< bow<'], s: [['1 Ev sessiz kaldı şimdi.', '0 Gıcırtını özleyeceğim galiba.']] },
  trace: { d: 3, p: [['stool', 0, 0], ['stool', 1, 0]], at: 'home:who2' },
  was: '{who:gen} yatağını başka eve taşımıştın', now: 'İkisi kapının önüne iki tabure koyuyor; akşamları orada buluşacaklar.', need: ['who', 'who2'], fx: { rel: 8, fun: 2 },
  b: { at: 'home:who2', f: ['who -1 0 sit laugh> sit', 'who2 1 0 sit laugh< sit'], s: [['1 Yan yana değiliz ama akşam bizim.', '0 Yatmadan önce bir hikâye anlat.']] },
  short: '{who} ile {who2} akşamları aynı kapıda',
  t: ['{who} taşındı ama yine oraya gidiyor.', 'Alışkanlık, dostluk.', '{who2} akşamları kapıda bekliyor.', 'Ayrı evler, aynı akşam.', 'İnsan arkadaşını özler.', 'Kapıda iki tabure duruyor.', 'Güzel bir çözüm olmuş.'],
  card: 'Akşam oldu; {who} ile {who2} eski kapının önünde buluştular.',
});
story('night.walk', {
  d: { at: 'plaza', f: ['who2 0 0 hold:torch wave think', 'who -1 1 clap> wave> laugh>'], s: [['0 Bu gece yolu uzun tutacağım.', '1 Yıldızları benim için de say.']] },
  trace: { d: 3, p: [['torchPost', 0, 0]] },
  was: '{who2:dat} gece yürüyüşü için yol çizmiştin', now: '{who2} yürüyüşten bir avuç parlak taşla döndü; {who:dat} hediye etti.', need: ['who', 'who2'], fx: { rel: 5, fun: 2 },
  b: { at: 'home:who', f: ['who -1 0 think> laugh> clap>', 'who2 1 0 give:jar< wave<'], s: [['1 Bu taşlar ay ışığında parlıyor.', '0 Gece gezmen işe yaramış.']] },
  short: '{who2} gecelerini uzak yola taşıdı',
  t: ['{who2} gece uzun yürüyormuş.', 'Kapı gıcırtısı da azalmış.', '{who} rahat uyuyor şimdi.', 'Herkesin gecesi kendine.', 'Güzel akıl.', '{who2} parlak taş getirmiş.', 'Ay ışığında parlar onlar.'],
});

// ------------------------------------------------------------------------------------------------ durmayan çalışkan
story('tired.rest', {
  d: { when: 'morning', at: 'home:who', f: ['who 0 0 sit sip:cup sit think', 'adult 1 1 wave< clap<'], s: [['0 Oturarak çorba içmek varmış meğer.']] },
  trace: { d: 2, p: [['soup', 0, 0]], at: 'home:who' },
  was: '{who:dat} bir gün dinlen demiştin', now: '{who} "dinlenmek de işin parçasıymış" diyor, keyfi yerinde.', fx: { who: 4, all: 1 },
  b: { at: 'work:who', f: ['who -1 0 work:hammer> cheer laugh', 'adult 1 0 clap< wave<'], s: [['0 Dinlenmek de işin parçasıymış.', '1 Bunu bir yere kazıyalım!']] },
  short: '{who} dinlenmeyi öğrendi',
  t: ['{who} bugün erken kalkmamış.', 'İyi yapmış, hak etti.', '{who} oturup çorba içiyordu.', 'Dünya durmadı, gördün mü?', 'Biraz mola iyi gelir.', '{who} işi yarıda bitirmiş.', 'Dinlenmiş kol çabuk işler.'],
  card: '{who} bu sabah işe gitmedi; kapısının önünde çorbasını içiyor.',
});
story('tired.rest~', {
  d: { when: 'morning', at: 'home:who', f: ['who 0 0 work:hammer work:hammer sulk', 'adult 1 1 think< laugh<'], s: [['1 Dinlenecektin hani?', '0 Dinleniyorum! Ev işi sayılmaz.']] },
  trace: { d: 2, p: [['buckets', 0, 0]], at: 'home:who' },
  was: '{who:dat} bir gün dinlen demiştin', now: '{who} nihayet oturdu; "boş durmanın da usulü varmış" diyor.', fx: { fun: 3 },
  b: { at: 'home:who', f: ['who -1 0 sit laugh> sit', 'adult 1 0 sit laugh<'], s: [['0 Oturdum. Zor ama oturdum.', '1 Evin de pırıl pırıl olmuş ama!']] },
  short: '{who} dinlenirken ev işine girişti',
  t: ['{who} dinlenecekti, ev işine girişmiş.', 'Eli boş durmuyor bir türlü.', 'Evi pırıl pırıl olmuş.', 'Bir gün de oturmayı öğrenir.', 'Herkesin molası başka.', '{who} sonunda oturmuş.', 'Buna da şükür.'],
  card: '{who} bu sabah işe gitmedi ama boş da durmuyor; eve girişti.',
});
story('tired.help', {
  d: { at: 'work:who', f: ['who -1 0 work:hammer> think> laugh>', 'who2 1 0 carry bow< clap<'], s: [['0 Önce dinle, sonra tut şu ucundan.', '1 Usta, ben hazırım!']] },
  trace: { d: 4, p: [['toolRack', 0, 0]], at: 'work:who' },
  was: '{who:gen} yanına {who2:acc} çırak vermiştin', now: '{who2} artık işin ucundan tutuyor; {who} gururla bakıyor.', need: ['who', 'who2'], fx: { who: 3, who2: 3 },
  b: { at: 'work:who', f: ['who -1 0 clap> laugh>', 'who2 1 0 cheer bow< laugh<'], s: [['1 Usta, bunu ben yaptım!', '0 Gördüm. Köşesi benimkinden düz.']] },
  short: '{who}, {who2:dat} işi öğretti',
  t: ['{who} yanına çırak almış.', 'Yükü hafifler artık.', '{who2} hevesle koşturuyor.', 'Genç el iyidir.', 'Öğreten de dinlenir.', '{who2} işin ucundan tutuyormuş.', 'Maşallah, ele geldi.'],
});
story('tired.supper', {
  d: { h: 0.5, at: 'home:who', props: [['table', 0, 0]], f: ['who -1 0 think wave> clap>', 'adult 1 0 give:bread< laugh<'], s: [['1 Akşam sofrada bekleriz.', '0 Geleceğim, söz.']] },
  trace: { d: 2, p: [['tableClean', 0, 0]], at: 'home:who' },
  was: '{who:dat} akşam sofrası kurdurmuştun', now: '{who} "akşam sofrası iyi gelmiş" diyor; komşusu da kaşığını getirmiş.', fx: { who: 3, fun: 2 },
  b: { at: 'home:who', f: ['who -1 0 sit laugh> sit', 'adult 1 0 sit sip:cup< laugh<'], s: [['1 Yine sofradayız.', '0 Alıştım, yalnız yemek yetmiyor artık.']] },
  short: '{who} akşam sofrasına oturur oldu',
  t: ['{who} akşam sofraya oturuyormuş.', 'Yorgunluk tatlı, sofra sıcak.', 'Akşamları oturuyor artık.', 'Midesi doyunca kafa da dinlenir.', 'Sofra iyi ilaç.', '{who} sofrasız yemiyormuş.', 'İyi alışkanlık edinmiş.'],
});

// ------------------------------------------------------------------------------------------------ yalnız yeni gelen
story('lonely.host', {
  d: { when: 'evening', at: 'plaza', f: ['who -1 0 peek> laugh> clap>', 'who2 1 0 wave< laugh< clap<'], s: [['1 Bu kuyu, suyu pek serin.', '0 Her şeyin bir hikâyesi varmış.']] },
  trace: { d: 3, p: [['petals', 0, 0]], at: 'home:who' },
  was: '{who:acc} gezdirsin diye {who2:acc} yollamıştın', now: '{who2} {who:acc} akşam sofrasına çağırdı.', need: ['who', 'who2'], fx: { rel: 10, who: 4 },
  b: { at: 'home:who2', f: ['who -1 0 sit laugh> sit', 'who2 1 0 sit give:bread< laugh<'], s: [['1 Otur, senin kaşığın belli artık.', '0 İlk kez "bizim" dedim bu kasabaya.']] },
  short: '{who} ilk dostunu edindi',
  t: ['{who} kasabayı gezmiş.', '{who2} iyi rehberdir, sever anlatmayı.', '{who} gülerek dönüyordu.', 'Demek kaynaştılar.', 'Yeni gelene kapı açık olsun.', '{who} sofrada görülmüş.', 'Kasabalı oldu artık.'],
  card: '{who2} {who:acc} gezdiriyor; çeşme başında laf bitmiyor.',
});
story('lonely.host~', {
  d: { when: 'evening', at: 'plaza', f: ['who -1 0 think bow> think', 'who2 1 0 laugh< clap< wave<'], s: [['1 Bizim dedemin bir kazı vardı, bir gün...', '0 Biraz oturabilir miyim?']] },
  trace: { d: 2, p: [['stool', 0, 0]], at: 'home:who' },
  was: '{who:acc} gezdirsin diye {who2:acc} yollamıştın', now: '{who2} fazla konuştuğunu fark etti; bu kez yan yana sessizce oturdular.', need: ['who', 'who2'], fx: { rel: 7, who: 3 },
  b: { at: 'home:who', f: ['who -1 0 sit sit laugh>', 'who2 1 0 sit sit laugh<'], s: [['1 Bugün hiç konuşmayacağım.', '0 İşte bu çok güzel bir sohbet.']] },
  short: '{who} sessiz bir dost buldu',
  t: ['{who2} hiç susmamış o gün.', 'Yeni gelen yorulmuş olmalı.', '{who} pek yorgun dönüyordu.', 'Herkes aynı hızda yürümez.', 'Sessizlik de bir ikramdır.', '{who} ile {who2} sessizce oturmuş.', 'En iyisi o olmuş.'],
  card: '{who2} hiç susmuyor; {who} "biraz oturalım" dedi.',
});
story('lonely.work', {
  d: { when: 'morning', at: 'work:who', f: ['who -1 0 work:hammer> laugh> work:hammer>', 'adult 1 0 clap< think<'], s: [['1 Hoş geldin, şu ucu sen tut.', '0 Tutuyorum, bırakmam.']] },
  trace: { d: 3, p: [['toolRack', 0, 0]], at: 'work:who' },
  was: '{who:acc} bir işe ortak etmiştin', now: '{who} işe alıştı; iş arkadaşları adına bir tas aş koydu.', fx: { who: 4, fun: 2 },
  b: { at: 'work:who', f: ['who -1 0 bow> laugh> cheer', 'adult 1 0 give:jar< clap<'], s: [['1 Bu senin, hoş geldin diye.', '0 Adımı doğru söylediniz, yeter bu.']] },
  short: '{who} tezgâh arkadaşı buldu',
  t: ['{who} işe başlamış.', 'El birliği insanı kaynaştırır.', 'Çalışırken gülüyorlardı.', 'Yan yana iş, yan yana dost.', 'Hayırlı olsun.', '{who:dat} iş yeri aş koymuş.', 'Bizde adet böyle.'],
  card: 'İlk iş günü: {who} işin ucundan tuttu, gülümsedi.',
});
story('lonely.bench', {
  d: { when: 'evening', at: 'plaza', props: [['table', 0, 0]], f: ['who -1 0 sit think sit laugh', 'who2 1 0 give:bread< laugh<', 'adult 0 -1 sip:cupv clapv'], s: [['1 Sandalye boş, otur işte.', '0 Sessizce dinlesem olur mu?']] },
  trace: { d: 3, p: [['stool', 0, 0]], at: 'home:who' },
  was: '{who:dat} sofrada bir sandalye ayırmıştın', now: '{who} bugün sandalyesini kendi getirdi; yanında bir de tatlı vardı.', need: ['who', 'who2'], fx: { who: 4, fun: 2 },
  b: { at: 'plaza', f: ['who -1 0 hold:jar laugh> sit', 'who2 1 0 clap< laugh<'], s: [['0 Reçel yaptım. Belki tatlıdır.', '1 Belki mi? Kazanı sıyırırız!']] },
  short: '{who} sofraya alıştı',
  t: ['Sofraya yeni bir sandalye gelmiş.', '{who} az konuştu ama kaldı.', '{who} akşamları geliyor artık.', 'Gelen hoş gelsin.', 'Sofra herkese yeter.', '{who} reçel getirmiş.', 'Eli lezzetliymiş meğer.'],
  card: '{who2} sofrada yer açtı; {who} az konuştu ama kaldı.',
});

// ------------------------------------------------------------------------------------------------ gencin yolu
story('path.own', {
  d: { when: 'morning', at: 'work:who', f: ['who -1 0 work:hammer cheer work:hammer', 'who2 2 1 peek< clap< wave<'], s: [['0 İlk gün! Elim titriyor ama güzel.'], ['1 Gizlice baktım, fena tutmuyorsun.']] },
  trace: { d: 4, p: [['toolRack', 0, 0]], at: 'work:who' },
  was: '{who:dat} gönlündeki işi seçtirmiştin', now: '{who} ilk yaptığı parçayı {who2:dat} hediye etti.', need: ['who', 'who2'], fx: { who: 4, who2: 2 },
  b: { at: 'home:who2', f: ['who -1 0 give:jar> bow> laugh>', 'who2 1 0 hold:jar< laugh< clap<'], s: [['0 İlk işim sana.', '1 Ocağı bırakmadın, büyüttün demek.']] },
  short: '{who} gönlündeki işe başladı',
  t: ['{who} kendi yolunu seçmiş.', '{who2} biraz söylendi ama razı.', '{who} iş önlüğünü giymiş.', 'Yeni heves iyidir.', 'El yatkınlığı mühim.', '{who} ilk işini armağan etmiş.', '{who2:gen} gözü dolmuştur.'],
  card: 'İlk iş günü: {who} tezgâhta; {who2} kapıdan gizlice baktı.',
});
story('path.own~', {
  d: { when: 'evening', at: 'home:who2', f: ['who -1 0 think bow> think', 'who2 1 0 think< sulk< think<'], s: [['1 İyi. Ocak kendi kendine yanar artık.', '0 Küsme, akşam yine yanındayım.']] },
  trace: { d: 3, p: [['stool', 0, 0]], at: 'home:who2' },
  was: '{who:dat} gönlündeki işi seçtirmiştin', now: '{who2} {who:gen} iş yerine uğradı; kapıda uzun uzun seyretti.', need: ['who', 'who2'], fx: { rel: 6, who: 2, who2: 3 },
  b: { at: 'work:who', f: ['who -1 0 work:hammer laugh> cheer', 'who2 2 1 peek< think< clap<'], s: [['1 Elin yakışmış. Kabul.', '0 Bunu duymayı bekliyordum.']] },
  short: '{who2} sonunda razı geldi',
  t: ['{who2} pek suskun bu aralar.', 'Ocak yalnız kaldı diye üzgün.', '{who} mutlu ama içi buruk.', 'Zamanla alışır herkes.', 'Ana baba yüreği işte.', '{who2} işe uğramış, seyretmiş.', 'Yumuşadı demek.'],
  card: '"Küsme," dedi {who}; {who2} sofrada hiç konuşmadı.',
});
story('path.family', {
  d: { when: 'morning', at: 'work:who2', f: ['who -1 0 work:hammer laugh> work:hammer', 'who2 1 0 clap< laugh<'], s: [['1 İşte böyle, bileğini gevşek tut.', '0 Senden duymak başka güzelmiş.']] },
  trace: { d: 3, p: [['toolRack', 0, 0]], at: 'work:who2' },
  was: '{who:acc} bir mevsim aile ocağına vermiştin', now: '{who} ocakta yeni bir usul buldu; {who2} "Bunu bana da göster" diye şaşırdı.', need: ['who', 'who2'], fx: { rel: 6, who: 3, who2: 3 },
  b: { at: 'work:who2', f: ['who -1 0 cheer laugh> bow>', 'who2 1 0 think< clap< laugh<'], s: [['0 Şöyle yapınca yarı vakitte oluyor.', '1 Dur bir bakayım... Sahiden oluyormuş!']] },
  short: '{who} aile ocağında parladı',
  t: ['{who} aile ocağında çalışıyor.', '{who2:gen} yüzü güldü.', 'Yan yana pek güzel duruyorlar.', 'Ocak sönmeyecek demek.', 'Aile işi tatlı iş.', '{who} yeni usul bulmuş.', 'Gençlerin gözü açık.'],
  card: '{who} ocakta ilk gününü {who2:gen} yanında geçirdi.',
});
story('path.family~', {
  d: { when: 'morning', at: 'work:who2', f: ['who -1 0 think work:hammer think', 'who2 1 0 think< bow< think<'], s: [['1 Aklın başka yerde.', '0 Elim burada, gönlüm orada.']] },
  trace: { d: 3, p: [['stool', 0, 0]], at: 'work:who2' },
  was: '{who:acc} bir mevsim aile ocağına vermiştin', now: '{who2} lafı kendisi açtı: "Mevsim dolunca karar senin."', need: ['who', 'who2'], fx: { who: 5, rel: 4 },
  b: { at: 'home:who2', f: ['who -1 0 cheer laugh> clap>', 'who2 1 0 wave< laugh<'], s: [['1 Mevsim dolunca söz senin.', '0 Anlaştık! Elini öpeyim.']] },
  short: '{who2} son sözü {who:dat} bıraktı',
  t: ['{who} pek hevessiz çalışıyor.', 'Gönül başka yerde demek.', '{who2} fark etti galiba.', 'Zorla güzellik olmaz.', 'Yolunu bulur elbet.', 'Karar gençte kalmış.', 'Herkes kazandı böylece.'],
  card: '{who} ocakta ama gözü hep öteki işte.',
});
story('path.week', {
  d: { at: 'home:who', f: ['who 0 0 think cheer think', 'who2 1 1 think< clap<'], s: [['0 İki gün orada, iki gün burada.', '1 Yorulunca haber ver.']] },
  trace: { d: 3, p: [['crates', 0, 0]], at: 'home:who' },
  was: '{who:dat} iki işi de deneyin demiştin', now: '{who} {pick} tezgâhında kalmış; iki denemeyi de uzun uzun anlatıyor.', noPick: { now: '{who} iki işi de tatmış; ikisini de uzun uzun anlatıyor.' }, need: ['who', 'who2'], fx: { fun: 3, who: 2 },
  b: { at: 'home:who2', f: ['who -1 0 think> laugh> cheer', 'who2 1 0 sit laugh< clap<'], s: [['0 İkisinin de sırrı sabırmış.', '1 Onu ben yıllar önce söylemiştim!']] },
  short: '{who} iki işi de tattı',
  t: ['{who} bir orada bir burada.', 'Denemeden bilinmez.', 'Gençlik böyledir, dolaşır.', 'Elinin tuttuğu yerde kalır.', 'Acelesi yok.', '{who} ikisini de anlatıyor.', 'Güzel, gözü açılmış.'],
});

// ------------------------------------------------------------------------------------------------ kalabalık ev
story('crowded.move', {
  d: { at: 'home:who', props: [['bundle', 1, 0]], f: ['who -1 0 carry cheer wave', 'adult 1 0 clap< wave<'], s: [['0 Yastık, tencere, bir de umut.'], ['1 Yeni kapın hayırlı olsun!']] },
  trace: { d: 4, p: [['luggage', 0, 0]], at: 'home:who' },
  was: '{who:gen} taşınmasını sağlamıştın', now: '{who} yeni evinde ilk kez komşuları çaya çağırdı.', fx: { who: 5, fun: 2 },
  b: { at: 'home:who', f: ['who -1 0 give:jar> laugh> wave>', 'adult 1 0 sip:cup< clap<'], s: [['0 Buyurun, burada herkese yer var!', '1 Daha dün sığamıyordun.']] },
  short: '{who} yeni evine yerleşti',
  t: ['{who} yeni eve geçmiş.', 'Eski ev de rahatlamış.', '{who} pencere açıp şarkı söylüyor.', 'Yer dar olunca gönül daralır.', 'Hayırlı olsun.', '{who} çaya çağırdı.', 'Yeni ev, yeni tat.'],
});
story('crowded.move~', {
  d: { when: 'evening', at: 'home:who', props: [['bundle', 1, 0]], f: ['who -1 0 carry think sit', 'adult 1 0 think< wave<'], s: [['0 Yeni ev güzel ama pek sessiz.']] },
  trace: { d: 3, p: [['stool', 0, 0]], at: 'home:who' },
  was: '{who:gen} taşınmasını sağlamıştın', now: '{who} eski evden bir saksı getirdi; yeni pencere artık tanıdık.', fx: { who: 3, fun: 2 },
  b: { at: 'home:who', f: ['who -1 0 hold:jar laugh> wave>', 'adult 1 0 clap< laugh<'], s: [['1 Eski evin fesleğeni burada da büyür.', '0 Şimdi evim gibi kokuyor.']] },
  short: '{who} yeni evine yavaşça alıştı',
  t: ['{who} eski eşikte oturuyordu.', 'Alışmak vakit ister.', '{who:gen} evi pek sessizmiş.', 'Bir akşam uğrayalım.', 'Yalnız bırakmayalım.', '{who} saksı taşımış.', 'Yeni ev yurt olur böyle.'],
  card: '{who} akşam yeni evde sessiz oturdu; eski evi özlüyor.',
});
story('crowded.fix', {
  d: { at: 'home:who', props: [['planks', 0, 0]], f: ['who -1 0 work:hammer clap laugh', 'adult 1 0 work:hammer< clap<'], s: [['1 Şu perdeyi tut, çiviyi çakıyorum.', '0 Herkese bir köşe, ne saadet!']] },
  trace: { d: 4, p: [['planks', 0, 0]], at: 'home:who' },
  was: '{who:gen} evini sedir ve perdeyle düzenletmiştin', now: '{who} köşesini pek sevmiş; evde gürültü azalmış.', fx: { who: 4, fun: 2 },
  b: { at: 'home:who', f: ['who -1 0 think> laugh> sit', 'adult 1 0 wave< laugh<'], s: [['0 Perde çekince dünya küçülüyor.', '1 Horlaman küçülmedi ama!']] },
  short: '{who:gen} evi köşe köşe oldu',
  t: ['{who:gen} evine perde çekilmiş.', 'Aynı ev, ama başka ev.', 'Sedir de kurulmuş.', 'Akıl oldu mu yer bulunur.', 'Güzel olmuş.', '{who} köşesinden çıkmıyormuş.', 'Perde marifeti işte.'],
  later: { card: 'Perdenin arkasında ilk gece geçti; evde herkes daha rahat.' },
});
story('crowded.wait', {
  d: { at: 'home:who', f: ['who 0 0 think sit think', 'adult 1 0 laugh< wave<'], s: [['0 İdare ederiz. Çoraplar rafta.']] },
  trace: { d: 2, p: [['crates', 0, 0]], at: 'home:who' },
  was: '{who:dat} biraz daha idare edin demiştin', now: '{who} bahçeye bir tabure daha attı: "Gökyüzü geniş!"', fx: { fun: 4, all: 1 },
  b: { at: 'home:who', f: ['who -1 0 give:bread> laugh> clap>', 'adult 1 0 sit sip:cup< laugh<'], s: [['0 Ev dar, gökyüzü geniş!', '1 En iyisi burada yemek.']] },
  short: '{who} bahçeye tabure attı',
  t: ['{who:gen} evi hâlâ dar.', 'Dar da olsa neşeli.', 'Raflarda çorap gördüm.', 'Yaratıcılık işte.', 'Yakında bir çare çıkar.', '{who} bahçeye tabure atmış.', 'Gökyüzü en geniş oda.'],
});

// ------------------------------------------------------------------------------------------------ çocuğun bulduğu yavru
story('pup.keep', {
  d: { when: 'morning', at: 'home:who', props: [['pup', 0, 0]], f: ['who -1 0 cheer clap laugh cheer', 'who2 1 0 think< laugh< wave<'], s: [['0 Bak bak, kuyruk sallıyor!', '1 Sallasın bakalım, mamayı sen koy.']] },
  trace: { d: 5, p: [['dogBed', 0, 0]], at: 'home:who' },
  was: '{who:gen} yavruyu evde bakmasına izin vermiştin', now: '{who} yavruya ilk numarasını öğretti: otur! Yavru yattı.', need: ['who', 'who2'], fx: { fun: 4, who: 3 },
  b: { at: 'home:who', props: [['pup', 0, 0]], f: ['who -1 0 bend cheer clap', 'who2 1 0 clap< laugh<'], s: [['0 Otur dedim, yattı!', '1 Olsun, o da bir hüner.']] },
  short: '{who} yavrusuna bakıyor',
  t: ['{who} yavru bakıyormuş.', 'Sorumluluk öğrenir.', 'Sabah mama kabını doldurdu.', 'Sözünü tutuyor demek.', 'Ev şenlendi.', '{who} yavruya numara öğretti.', 'Yavru da az değil.'],
  card: '{who} sabah ilk iş {pet:gen} mama kabını doldurdu.',
});
story('pup.keep~', {
  d: { when: 'morning', at: 'home:who', props: [['pup', 0, 0]], f: ['who -1 0 think bend think', 'who2 1 0 think< sulk< think<'], s: [['1 Gece boyu ağladı bu ufaklık.', '0 Annesini arıyor, ben bekledim.']] },
  trace: { d: 3, p: [['dogBed', 0, 0]], at: 'home:who' },
  was: '{who:gen} yavruyu evde bakmasına izin vermiştin', now: '{who2} yavruya sıcak bir taş sarıp koyuyor: "Bu gece uyur belki."', need: ['who', 'who2'], fx: { who: 3, who2: 3 },
  b: { at: 'home:who', props: [['pup', 0, 0]], f: ['who -1 0 bend laugh> clap>', 'who2 1 0 give:sack< laugh<'], s: [['1 Sıcak taş, sarıp yanına koy.', '0 Uyuyor! Sen yavru ustasıymışsın.']] },
  short: '{who:gen} yavrusu sıcak taşla uyudu',
  t: ['{who:gen} evinde gece nöbeti varmış.', 'Yavru dediğin ağlar.', '{who2} uykusuz dolaşıyor.', 'Alışınca susar.', 'Sabır, biraz sabır.', 'Sıcak taş işe yaramış.', 'Eskiler bilirmiş.'],
  card: '{pet} gece boyu ağladı; evde kimse pek uyuyamadı.',
});
story('pup.town', {
  d: { at: 'plaza', props: [['pup', 0, 0]], f: ['who -1 0 cheer clap laugh', 'kid 1 1 clap peek cheer', 'adult -2 0 think> laugh>'], s: [['0 Herkesin yavrusu! Ama ben başkanım.']] },
  trace: { d: 4, p: [['dogBed', 0, 0]] },
  was: 'yavruyu kasabaya emanet etmiştin', now: 'Bakım listesi dolup taştı; {who} nöbet saatlerini kömürle duvara yazdı.', fx: { fun: 3, all: 1 },
  b: { at: 'plaza', props: [['pup', 0, 0]], f: ['who -1 0 work:hammer laugh> clap>', 'adult 1 0 hold:bread< laugh<'], s: [['0 Sabah fırıncı, akşam ben.', '1 Öğlen de ben. Adımı yazdım.']] },
  short: 'yavru kasabanın oldu',
  t: ['Meydanda bir yavru dolaşıyor.', '{who} bulmuş, herkes sahiplendi.', 'Mama nöbeti listesi asılmış.', 'Sıra bende yarın.', 'Kasabaya neşe geldi.', '{who} nöbet yazısı yazmış.', 'Küçük başkan pek ciddi.'],
});
story('pup.forest', {
  d: { at: 'forest', props: [['pup', 1, 0]], f: ['who -1 0 bend wave wave', 'who2 1 1 think< wave<'], s: [['0 Git, annen seni bekliyor.'], ['1 Koştu! Kuyruğu sallanıyor.']] },
  trace: { d: 3, p: [['paws', 0, 0]] },
  was: '{who} ile yavruyu annesine götürmüştün', now: '{who} hâlâ yavruyu anlatıyor: "Annesiyle yuvarlanıyordur şimdi."', need: ['who'], fx: { fun: 3, who: 3 },
  b: { at: 'plaza', f: ['who -1 0 cheer laugh> wave>', 'adult 1 0 clap< think<'], s: [['0 Şimdi annesiyle yuvarlanıyordur.', '1 En güzel yeri de orası.']] },
  short: '{who} yavruyu yuvasına götürdü',
  t: ['{who} yavruyu ormana bırakmış.', 'Büyük iş, küçük yürek.', 'Pati izleri duruyor orada.', 'Doğa doğaya dönsün.', 'Aferin ona.', '{who} yavruyu hâlâ anlatıyor.', 'Demek iyiymiş.'],
  card: 'Yavru annesine kavuştu; {who} uzun uzun el salladı.',
});
story('pup.forest~', {
  d: { at: 'forest', props: [['pup', 1, 0]], f: ['who -1 0 think bend think', 'who2 1 1 bow< wave<'], s: [['0 Hemen mi gitmek zorunda?'], ['1 Üzülme, annesi onu bekliyor.']] },
  trace: { d: 3, p: [['paws', 0, 0]], at: 'home:who' },
  was: '{who} ile yavruyu annesine götürmüştün', now: '{who2} {who:dat} tahtadan küçük bir yavru yonttu; {who} onu yastığının yanına koydu.', need: ['who', 'who2'], fx: { who: 4, who2: 2 },
  b: { at: 'home:who', f: ['who -1 0 hold:jar laugh> clap>', 'who2 1 0 wave< laugh<'], s: [['1 Bak, bu hiç ağlamaz.', '0 Adı yine aynı olacak!']] },
  short: '{who} tahta yavrusuna kavuştu',
  t: ['{who} pek üzgün dönüyordu.', 'Ayrılık küçüklere zor gelir.', '{who2} teselli ediyordu.', 'Zamanla anlar.', 'Bir hikâye anlatalım ona.', '{who} tahta yavru taşıyor.', 'Gönlü alınmış demek.'],
  card: 'Yavruyu bıraktık; {who} yol boyunca burnunu çekti.',
});

// ------------------------------------------------------------------------------------------------ boş kese
story('purse.tell', {
  d: { when: 'evening', at: 'home:who', f: ['who -1 0 think bow> laugh>', 'who2 1 0 give:coins< wave<'], s: [['1 Al şunu, hesabı sonra bakarız.', '0 Unutmam bunu.']] },
  trace: { d: 3, p: [['giftBox', 0, 0]], at: 'home:who' },
  was: '{who:gen} derdini {who2:dat} usulca çıtlatmıştın', now: '{who} bir kavanoz turşu yapıp {who2:gen} kapısına bıraktı.', need: ['who', 'who2'], fx: { rel: 8, who: 2 },
  b: { at: 'home:who2', f: ['who -1 0 give:jar> bow> wave>', 'who2 1 0 hold:jar< laugh< wave<'], s: [['0 Borç değil bu, ağız tadı.', '1 Turşun meşhur olacak bak.']] },
  short: 'iki dost el ele verdi',
  t: ['{who} ile {who2} iyi dostlar.', 'Dar günde belli olur.', '{who2} {who:gen} kapısına uğradı.', 'Komşu komşunun külüne muhtaç.', 'Sessiz iyilik güzel.', '{who} turşu götürmüş.', 'Eli boş dönmemiş.'],
  card: '{who2} akşam kapıya bir kese bıraktı: "Ben de zor günler gördüm."',
  none: '{who2} akşam kapıya bir tencere aş bıraktı: "Ben de zor günler gördüm."',
});
story('purse.tell~', {
  d: { when: 'evening', at: 'home:who', f: ['who -1 0 think bow> think', 'who2 1 0 give:coins< think< wave<'], s: [['1 Neden bana söylemedin?', '0 Söyleyemedim işte.']] },
  trace: { d: 2, p: [['stool', 0, 0]], at: 'home:who' },
  was: '{who:gen} derdini {who2:dat} usulca çıtlatmıştın', now: '{who2} "sana bir iş borçluyum" deyip {who:acc} birlikte odun dizmeye çağırdı.', need: ['who', 'who2'], fx: { rel: 7, who: 3 },
  b: { at: 'plaza', f: ['who -1 0 work:hammer laugh> clap>', 'who2 1 0 work:hammer< laugh<'], s: [['1 Bu odunlar seni bekliyordu.', '0 Şimdi yüzüm gülüyor.']] },
  short: '{who} alın teriyle toparladı',
  t: ['{who} biraz çekingen bu aralar.', 'Kimsenin yüzü kızarmasın.', '{who2} yanında duruyor.', 'İyi dost böyle olur.', 'Yavaş yavaş düzelir.', '{who} ile {who2} odun diziyordu.', 'Gülüşü geri gelmiş.'],
  card: '{who2} verdi; {who} aldı ama gözlerini kaçırdı.',
  none: '{who2} akşam bir tencere aş getirdi; {who} aldı ama gözlerini kaçırdı.',
});
story('purse.job', {
  d: { at: 'plaza', f: ['who 0 0 think cheer wave', 'adult 1 1 clap< wave<'], s: [['0 Akşama çiti elden geçireceğim.', '1 Bitince paranı say bakalım.']] },
  trace: { d: 3, p: [['crates', 0, 0]] },
  was: '{who:dat} akşam işi vermiştin', now: '{who} kazandığıyla bir somun ekmek alıp komşularıyla bölüştü.', fx: { food: 4, who: 3 },
  b: { at: 'plaza', f: ['who -1 0 give:bread> laugh> wave>', 'adult 1 0 hold:bread< laugh<'], s: [['0 Kendi paramla aldım, buyurun!', '1 Afiyet olsun, helal kazanç.']] },
  short: '{who} kendi kesesini doldurdu',
  t: ['{who} akşamları çit onarıyor.', 'Çalışkanlık güzel şey.', 'Kesesi şıkırdıyordu.', 'Alın teri helaldir.', 'Aferin ona.', '{who} ekmek dağıtıyordu.', 'Eli açıkmış meğer.'],
});
story('purse.loan', {
  d: { at: 'home:who', f: ['who 0 0 bow laugh think'], s: [['0 Elime geçer geçmez ödeyeceğim, söz.']] },
  trace: { d: 3, p: [['receipt', 0, 0]], at: 'home:who' },
  was: '{who:dat} kasadan küçük bir borç vermiştin', now: '{who} borcunun {coins} akçesini kasaya getirdi; aranızda kaldı.', fx: {},
  part: { now: '{who} borcun {coins} akçesini getirebildi; kalanı için "sonra" dedi.', short: 'borcun bir kısmı döndü' },
  none: { now: '{who} bu kez ödeyemedi; "Biraz daha bekler misin?" dedi.', short: 'küçük bir borç sonraya kaldı' },
  b: { at: 'home:who', f: ['who 0 0 think> bow> laugh>'], s: [['0 Aramızda kalsın, olur mu?']] },
  short: 'küçük bir borç kapandı',
  t: ['{who} kasadan borç almış.', 'Sırrı kimseye demeyelim.', 'Herkes dara düşer bazen.', 'Kasaba yanında durur.', 'Sessiz tutalım.', '{who} borcunu ödemiş.', 'Sözünün eri çıktı.'],
});

// ------------------------------------------------------------------------------------------------ en iyi çorba
story('soup.a', {
  d: { at: 'plaza', props: [['cauldron', 0, 0]], f: ['who -1 0 cheer laugh cheer', 'who2 1 0 sip:cup< laugh< clap<', 'adult 0 1 sip:cup clap'], s: [['1 Tarifini ver, yoksa kazanı alırım.', '0 Tarif: sabır ve bir tutam nane.']] },
  trace: { d: 3, p: [['soup', 0, 0]], at: 'home:who' },
  was: 'çorba iddiasında {who:acc} seçmiştin', now: '{who2} nane eken bir saksı getirdi; ikinci turda iddialı olacakmış.', need: ['who', 'who2'], fx: { fun: 4, rel: 4 },
  b: { at: 'home:who', f: ['who -1 0 laugh> wave>', 'who2 1 0 give:jar< laugh<'], s: [['1 Nane ektim, sırrın bitti.', '0 Nane yetmez, bir de sevgi lazım.']] },
  short: '{who:gen} çorbası kazandı',
  t: ['{who:gen} çorbası kazanmış.', '{who2} güldü geçti.', 'Kâseleri sıyırdılar.', 'Nanesi tam kıvamında.', 'Afiyet olsun.', '{who2} nane ekmiş.', 'Bu iş bitmez, belli.'],
  card: '{who2} tarifi istedi; ikisi de güldü.',
});
story('soup.a~', {
  d: { at: 'plaza', props: [['cauldron', 0, 0]], f: ['who -1 0 cheer think bow>', 'who2 1 0 sulk< sulk< think<'], s: [['1 Hakem çorbadan anlamıyor.', '0 Alınma, seninki de güzeldi.']] },
  trace: { d: 2, p: [['soup', 0, 0]], at: 'home:who2' },
  was: 'çorba iddiasında {who:acc} seçmiştin', now: '{who} bir tas çorbayla {who2:gen} kapısına gitti; ikisi aynı tencereden yedi.', need: ['who', 'who2'], fx: { rel: 7, fun: 3 },
  b: { at: 'home:who2', f: ['who -1 0 give:jar> laugh> sit', 'who2 1 0 sip:cup< laugh< sit'], s: [['0 Barış çorbası, reddedilmez.', '1 Eh, bu seferlik güzel olmuş.']] },
  short: '{who2} barış çorbasını kabul etti',
  t: ['{who2} pek bozulmuş.', 'Gurur meselesi olmuş.', '{who:da} üzüldü.', 'Çorba bu, kavga değil.', 'Geçer, tencere kaynar.', '{who} çorba götürmüş.', 'Güzel barışma yolu.'],
  card: '{who2} tencereyi kapatıp söylendi.',
});
story('soup.b', {
  d: { at: 'plaza', props: [['cauldron', 0, 0]], f: ['who -1 0 sip:cup> laugh> clap>', 'who2 1 0 cheer laugh cheer', 'adult 0 1 sip:cup clap'], s: [['0 Kepçe senin, usta sensin.', '1 Kepçeyi verdin mi geri almam!']] },
  trace: { d: 3, p: [['soup', 0, 0]], at: 'home:who2' },
  was: 'çorba iddiasında {who2:acc} seçmiştin', now: '{who} gizlice tarif denemiş; {who2} kokuyu alıp kapısına dayandı.', need: ['who', 'who2'], fx: { fun: 4, rel: 4 },
  b: { at: 'home:who', f: ['who -1 0 bend laugh> wave>', 'who2 1 0 peek< laugh<'], s: [['1 O koku benim tarifim değil mi?', '0 Benzer, ama benimki daha acılı.']] },
  short: '{who2:gen} çorbası kazandı',
  t: ['{who2:gen} çorbası kazanmış.', '{who} kepçeyi teslim etti.', 'Güle oynaya bitti.', 'Kâseler boşaldı.', 'Ağzınıza sağlık.', '{who} gizli deneme yapıyor.', 'Rövanş yakındır.'],
  card: '{who} "bir dahakine" deyip kepçeyi verdi.',
});
story('soup.b~', {
  d: { at: 'plaza', props: [['cauldron', 0, 0]], f: ['who -1 0 sulk sulk think', 'who2 1 0 cheer think bow<'], s: [['0 Benim kazan bugün küstü.', '1 Küsme, yarın beraber kaynatırız.']] },
  trace: { d: 2, p: [['soup', 0, 0]], at: 'home:who' },
  was: 'çorba iddiasında {who2:acc} seçmiştin', now: '{who2} tarifini {who:dat} kendi eliyle yazdırdı; somurtma bitti.', need: ['who', 'who2'], fx: { rel: 7, fun: 3 },
  b: { at: 'home:who', f: ['who -1 0 sip:cup> laugh> clap>', 'who2 1 0 give:jar< laugh<'], s: [['1 Al, tarifin tamamı bu.', '0 Naneyi niye sakladın bunca yıl?']] },
  short: '{who2} tarifini paylaştı',
  t: ['{who} kazanını alıp gitmiş.', 'Yenilgi ağır geldi.', '{who2} arkasından bakakaldı.', 'Yarına unutulur.', 'Çorbaya küsülmez.', '{who2} tarifi paylaşmış.', 'Cömertlik kazandı.'],
  card: '{who} kazanını alıp somurttu.',
});
story('soup.both', {
  d: { when: 'evening', at: 'plaza', props: [['cauldron', 0, 0]], f: ['who -1 0 work:hammer> laugh> cheer', 'who2 1 0 work:hammer< laugh< cheer', 'adult 0 1 sip:cup clap', 'kid 2 1 peek cheer'], s: [['0 Sen tuzu koy, ben naneyi.', '1 İlk kez aynı kazandayız.']] },
  trace: { d: 4, p: [['soup', 0, 0]] },
  was: 'iki komşuyu bir kazana koymuştun', now: '{who} ile {who2} söz verdikleri gibi kazanı bir kez daha birlikte kurdu.', need: ['who', 'who2'], fx: { rel: 8, fun: 4 },
  b: { at: 'plaza', props: [['cauldron', 0, 0]], f: ['who -1 0 cheer clap laugh', 'who2 1 0 cheer clap laugh', 'adult 0 1 sip:cup clap'], s: [['0 Söz verdik, yine aynı kazan!', '1 Gelen kâsesini getirsin.']] },
  short: 'ortak kazan ikinci kez kuruldu',
  t: ['Tek kazanda iki tarif, duydun mu?', 'Tadı damağımda kaldı.', '{who} ile {who2} ortak pişirdi.', 'İki kepçe bir kazan.', 'Kasaba doydu o akşam.', 'Kazanı bir daha kurmuşlar.', 'Yine doyduk vallahi.'],
  card: 'Tek kazanda iki tarif: kasaba bayıldı. İkisi "bir kez daha" diye sözleşti.',
});
story('soup.both~', {
  d: { when: 'evening', at: 'plaza', props: [['cauldron', 0, 0]], f: ['who -1 0 think work:hammer> think', 'who2 1 0 think< work:hammer< think<', 'adult 0 1 sip:cup clap'], s: [['0 Hakem kaçtı resmen!', '1 Kaçtı ama kazan kaynıyor.']] },
  trace: { d: 3, p: [['soup', 0, 0]] },
  was: 'iki komşuyu bir kazana koymuştun', now: '{who} ile {who2} kazanı bir daha birlikte kurdu; bu kez kim daha çok kâse doldurdu diye saydılar.', need: ['who', 'who2'], fx: { rel: 5, fun: 4 },
  b: { at: 'plaza', props: [['cauldron', 0, 0]], f: ['who -1 0 cheer laugh> clap>', 'who2 1 0 cheer laugh< clap<'], s: [['0 Ben on iki kâse saydım!', '1 On üç! Biri iki kez geldi.']] },
  short: 'yarış kâse saymaya döndü',
  t: ['{who} "hakem kaçtı" diyor.', 'Ama çorba pek güzeldi.', 'İkisi de somurttu biraz.', 'Yarışsız yemek olmazmış.', 'Gülüp geçelim.', 'Şimdi kâse sayıyorlar.', 'Bunlar hiç uslanmaz.'],
  card: '"Hakem kaçtı!" diye söylendiler; çorba yine de güzel oldu.',
});

// ------------------------------------------------------------------------------------------------ emeklinin boş günleri
story('retired.tales', {
  d: { when: 'evening', at: 'plaza', f: ['who 0 0 sit think laugh wave', 'young -1 1 sit clap cheer', 'young 1 1 sit peek laugh'], s: [['0 Bir varmış, bir yokmuş, bizim dere...'], ['0 Gerisi yarına. Uykunuz geldi.']] },
  trace: { d: 5, p: [['stool', 0, 0], ['stool', 1, 0]] },
  was: '{who:dat} akşam masalı işi vermiştin', now: '{Kids} meydanda erkenden toplandı; {who:acc} beklerken masalın sonunu tartışıyorlar.', fx: { fun: 4, who: 5 },
  b: { at: 'plaza', f: ['who 0 0 sit cheer laugh', 'young -1 1 sit cheer clap', 'young 1 1 sit laugh cheer'], s: [['0 Ejderha mı dediniz? O yarın.', '1 Bu akşam olsun ne olur!']] },
  short: '{who} masal saatini başlattı',
  t: ['{who} akşamları masal anlatıyor.', 'Dinleyen bayılıyor.', 'Dün gece dereli masaldı.', 'Sonunu yarına bıraktı.', 'Ocak başı gibi.', 'Herkes {who:acc} bekliyor.', 'İşe yarar, hem nasıl!'],
  card: '{Kids} halka oldu; {who} "bir varmış" diye başladı.',
  alone: { card: 'Komşular halka oldu; {who} "bir varmış" diye başladı.', now: 'Komşular meydanda erkenden toplandı; {who:acc} beklerken masalın sonunu tartışıyorlar.' },
});
story('retired.tales~', {
  d: { when: 'evening', at: 'plaza', f: ['who 0 0 sit think bow think', 'young -1 1 sit peek think', 'young 1 1 sit clap wave'], s: [['0 Sonunu unuttum galiba...'], ['1 Biz bitirelim, sen dinle!']] },
  trace: { d: 3, p: [['stool', 0, 0]] },
  was: '{who:dat} akşam masalı işi vermiştin', now: '{Kids} masalı kendileri bitirdi; {who} dinleyip üç yerde güldü.', fx: { fun: 3, who: 4 },
  alone: { now: 'Dinleyenler masalı kendileri bitirdi; {who} dinleyip üç yerde güldü.' },
  b: { at: 'home:who', f: ['who 0 0 sit laugh clap', 'young 1 1 cheer clap laugh'], s: [['1 Ejderha sonunda fırıncı oldu!', '0 İşte en güzel son bu!']] },
  short: '{who:gen} masalını dinleyenler bitirdi',
  t: ['{who} masalın sonunu unutmuş.', 'Dinleyenler tamamlamış.', '{who} biraz mahcup oldu.', 'Kalabalık karşısı zordur.', 'Olsun, güzeldi.', 'Yeni bir son uydurmuşlar.', 'Fırıncı ejderha, gülerim.'],
  card: '{who} masalın ortasında sustu: "Sonunu unuttum."',
});
story('retired.garden', {
  d: { when: 'garden', at: 'garden', props: [['sapling', 0, 0]], f: ['who -1 0 bend work:hammer cheer', 'adult 1 1 clap< wave<'], s: [['0 Adı Çınar olsun. Torun gibi.'], ['1 Her sabah sulamaya gelirsin.']] },
  trace: { d: 5, p: [['sapling', 0, 0], ['buckets', 1, 0]] },
  was: '{who:dat} bahçede bir köşe vermiştin', now: 'Fidan tutmuş; {who} her gün boyunu ölçüp herkese gösteriyor.', fx: { fun: 3, who: 5 },
  b: { at: 'garden', f: ['who -1 0 cheer clap laugh', 'kid 1 1 peek clap'], s: [['0 Bak, bir parmak uzamış!', '1 Ben iki parmak ölçtüm!']] },
  short: '{who:gen} fidanı tuttu',
  t: ['{who} bahçede fidan dikmiş.', 'Adını koymuş bile.', 'Her sabah suluyor.', 'Toprak insanı diriltir.', 'Eli değmiş, tutar.', 'Fidan tutmuş diyorlar.', 'Emek boşa gitmez.'],
  card: '{who} bir fidan dikti, adını koydu.',
});
story('retired.garden~', {
  d: { when: 'garden', at: 'garden', f: ['who -1 0 bend think sit', 'adult 1 1 think< laugh<'], s: [['0 Toprak uzakta kalmış, belim tuttu.'], ['1 Saksıya ekelim, masada dursun.']] },
  trace: { d: 3, p: [['crates', 0, 0]], at: 'home:who' },
  was: '{who:dat} bahçede bir köşe vermiştin', now: '{who} toprağı bırakmadı: pencere önünde saksılarda fesleğen yetiştiriyor.', fx: { fun: 3, who: 4 },
  b: { at: 'home:who', f: ['who -1 0 hold:jar laugh> wave>', 'adult 1 0 clap< laugh<'], s: [['0 Belim rahat, fesleğen mutlu.', '1 Kokusu sokağın başından geliyor.']] },
  short: '{who} saksı bahçıvanı oldu',
  t: ['{who} bahçede belini tutmuş.', 'Dizler genç değil artık.', 'Yine de heveslendi.', 'Başka yolu bulunur.', 'Bir saksı verelim ona.', '{who} fesleğen yetiştiriyor.', 'Mis gibi kokuyor.'],
  card: '{who} bir sıra ekti, belini tuttu: "Toprak uzakta kalmış."',
});
story('retired.teach', {
  d: { when: 'teach', at: 'plaza', f: ['who 0 0 think cheer laugh', 'young -1 1 clap> think>', 'young 1 1 think< clap<'], s: [['0 Önce dinle, sonra eline al.', '1 Dinliyoruz usta.']] },
  trace: { d: 4, p: [['toolRack', 0, 0]] },
  was: '{who:dat} ustalığını göstersin demiştin', now: 'Gençlerden biri {who:gen} öğrettiğiyle kendi başına bir tabure çaktı.', fx: { who: 5 },
  b: { at: 'plaza', props: [['seat', 0, 0]], f: ['who -1 0 clap> laugh> cheer', 'young 1 0 cheer bow<'], s: [['1 Usta, sallanmıyor bile!', '0 Demek beni dinlemişsin.']] },
  short: '{who} ustalığını aktardı',
  t: ['{who} meydanda ders vermiş.', 'Bildiği çok, anlatsın.', '"Önce dinle" diyormuş.', 'Haklı da.', 'Yaşın bilgisi başka.', 'Biri tabure çakmış.', 'Öğretene bak sen.'],
  card: 'Gençler toplandı; {who} "önce dinle" diye başladı.',
  alone: { card: 'Komşular toplandı; {who} "önce dinle" diye başladı.', now: 'Komşulardan biri {who:gen} öğrettiğiyle kendi başına bir tabure çaktı.' },
});

export const TROUBLE_SCENES = S;
export const TROUBLE_RETURNS = R;
export const TROUBLE_TALK = T;
export const TROUBLE_SHORT = SHORT;

// Çocukların ağzından (aşk ve para dertleri çocuklara konuşulmaz)
export const TROUBLE_TALK_KID = {
  night: ['Geceleri baykuş mu geziyormuş?', 'Komşular fısıldayarak yürüyor artık!'],
  tired: ['Büyükler de mola vermeli, değil mi?', 'Ben de yorulunca otururum.'],
  lonely: ['Yeni komşuya selam verdim bugün!', 'Bizim oyuna da gelir mi acaba?'],
  path: ['Ben büyüyünce kendi işimi seçeceğim!', 'İş seçmek zor mu acaba?'],
  crowded: ['Taşınmak macera gibi!', 'Ben ranzada yatmak isterdim!'],
  pup: ['Yavruyu gördün mü? Minicik!', 'Ben de bir yavru bulmak istiyorum!'],
  soup: ['Ben iki kâse içtim!', 'O çorbanın kokusu hâlâ burnumda!'],
  retired: ['Akşam yine masal var mı?', 'Bize de bir şeyler öğretsin!'],
};

// Karar sohbetinde dinleyen yorgun ya da kederliyse bile konuyu unutmaz (Aşama 57.1, Bölüm 4). Anahtar: karar ya da dert adı.
export const DECISION_LOW = {
  refugees: ['Yorgunum ama o kazan aklımda.', 'Dalgınım, yine de kafileyi andım.'],
  bards: ['Halim yok ama o türkü kulağımda.', 'Yorgunum, ozanları duyunca gülümsedim.'],
  storm: ['Yorgunum; o fırtına hazırlığı yordu.', 'Aklım hâlâ damlarda, kusura bakma.'],
  wolves: ['Halim yok ama koyunlar aklımda.', 'Yorgunum, gece ağılı düşündüm.'],
  masterOffer: ['Dalgınım, o teklif hâlâ aklımda.', 'Yorgunum ama ustayı düşünüyorum.'],
  neighborFeud: ['Yorgunum, komşu kavgası uzadı bana.', 'Pek halim yok, o çiti düşünüyorum.'],
  drought: ['Yorgunum, hâlâ kova taşıyorum sanki.', 'Dalgınım, toprağın susuzluğu aklımda.'],
  census: ['Halim yok, memuru düşününce yoruldum.', 'Dalgınım ama o sayımı unutmadım.'],
  plagueRumor: ['Yorgunum; o söylenti hâlâ aklımda.', 'Halim az, elimi yıkayıp duruyorum.'],
  travelingTheater: ['Yorgunum ama o oyunu düşününce güldüm.', 'Dalgınım, kumpanya aklıma takıldı.'],
  lostChild: ['Yorgunum, o geceyi unutamıyorum.', 'Halim yok ama iyi ki bulundu.'],
  bumperHarvest: ['Yorgunum, hasat belimi büktü.', 'Dalgınım, o ambar aklımda.'],
  shy: ['Yorgunum ama o ikisine sevindim.', 'Halim yok, yine de gülümsetti beni.'],
  night: ['Yorgunum, ben de az uyudum.', 'Dalgınım, o gece hikâyesi tanıdık.'],
  tired: ['Yorgunum, {who} gibi oldum.', 'Halim yok; mola lafı iyi geldi.'],
  lonely: ['Yorgunum ama {who:acc} selamlarım.', 'Halim yok, yine de yalnız kalmasın.'],
  path: ['Yorgunum; genç işi, sabır ister.', 'Dalgınım, ben de iş seçerken zorlandım.'],
  crowded: ['Yorgunum, bizim ev de dar sayılır.', 'Halim yok, yer lafı içime dokundu.'],
  pup: ['Yorgunum ama yavruyu görünce güldüm.', 'Dalgınım, o minik aklımda.'],
  purse: ['Yorgunum; dar gün herkese gelir.', 'Halim yok, yine de yanında dururum.'],
  soup: ['Yorgunum, bir kâse iyi giderdi.', 'Halim yok ama o çorbayı özledim.'],
  retired: ['Yorgunum, bankta oturmak cazip geliyor.', 'Dalgınım, {who:gen} sözü aklımda.'],
};
