// (52) Halkın üç dileği: yıl dönünce kasabanın hâline bakılarak (zar yok) seçilen üç dilekten biri kabul edilebilir. Seçim ve miktar
// hesabı src/systems/YearWishes.js'te (saf), durum değişikliği src/systems/YearbookSystem.js'te.
// Zorunlu değildir: seçilmezse ya da yetişmezse hiçbir şey kaybedilmez; verilen mal yıllıkta anılır.
export const YEAR_WISH = {
  count: 3,
  chooseDays: 7, // yılın ilk 7 günü seçim açıktır
  avoidYears: 2, // seçilen dilek sonraki iki yıl çıkmaz
  offeredPenalty: 0.25, // geçen yıl çıkıp seçilmeyen dilek biraz geri düşer (yasak değildir)
  // Mal miktarı: o malın depo sınırının payı (kademe 1-3); Şehir'de deponun doluluğuna göre üçte bir ile yarısı arası
  share: { 1: 0.12, 2: 0.18, 3: 0.26 },
  cityShare: [0.34, 0.5],
  minAmount: 10,
  roundTo: 5,
  // Gerçekleşince: herkesin gönlü ve Yönetim Güveni. Dilekçede sahibi +15, dostları +2 alır; burada bütün yetişkinler alır.
  // Ağır Vergi günde -3, her tahsilatta -7 götürür: bir dilek onu ancak birkaç gün dengeler.
  reward: { loyalty: 12, trust: 8 },
  party: { hours: 2, latestHour: 18 }, // çeşme başındaki kısa şenlik: o akşam 19:00'da (geç gerçekleştiyse ertesi akşam)
};

// kind: dileğin türü (üç dilek üç ayrı türden olur). res: depodan istenen mal. goal: davranış dileğinin hedefi (goalSmall: Mezra ve Köy).
// need(ctx): 0-1 arası "eksiklik"; kasabanın hangi dileğe daha çok ihtiyacı olduğu (YearWishes.wishContext verir).
export const YEAR_WISHES = {
  fountain: {
    name: 'Çeşme başına yeni taşlar', kind: 'yapı', icon: 'stone', res: 'stone',
    ask: 'Çeşmenin önü her yağmurda çamur. İki sıra taş döşesek pabuçlar da sevinir.',
    done: (n) => `Çeşme başına ${n} taş döşendi; artık pabuçlar tertemiz.`,
  },
  woodpile: {
    name: 'Yaşlılara odun yığını', kind: 'ocak', icon: 'wood', res: 'wood',
    ask: 'Büyüklerimizin kapısına odun yığalım; beli bükülen odun taşımasın.',
    done: (n) => `Büyüklerin kapısına ${n} odun yığıldı; dualar da çay da bol geldi.`,
  },
  ploughs: {
    name: 'Yeni saban demirleri', kind: 'yapı', icon: 'iron', res: 'iron',
    ask: 'Sabanların ucu kaşık gibi oldu. Biraz demirle tarlanın da yüzü güler.',
    done: (n) => `${n} demirden yeni saban uçları dövüldü; toprak bile şaşırdı.`,
  },
  scarves: {
    name: 'Herkese yün atkı', kind: 'dokuma', icon: 'wool', res: 'wool',
    ask: 'Boynu açık kalan kimse olmasın; örmesi bizden, yünü depodan.',
    done: (n) => `${n} yünden atkılar örüldü; kedi de payını aldı.`,
  },
  caravan: {
    name: 'Komşu köye ekmek kervanı', kind: 'sofra', icon: 'bread', res: 'bread',
    ask: 'Komşu köyün fırını çökmüş. Bir araba ekmek yollasak yolları ısınır.',
    done: (n) => `Komşu köye ${n} ekmek yollandı; araba teşekkür türküsüyle döndü.`,
  },
  banners: {
    name: 'Meydana renkli örtüler', kind: 'dokuma', icon: 'cloth', res: 'cloth',
    ask: 'Meydana renk renk örtüler gersek, güneş de bizimle otursun.',
    done: (n) => `Meydana ${n} top kumaştan örtüler gerildi; gölgesi bile renkli.`,
  },
  heard: {
    name: 'Üç dileğimiz duyulsun', kind: 'gönül', icon: 'scroll', goal: 3, unit: 'dilekçe',
    ask: 'Bu yıl üç dilekçemiz karşılansın. Mürekkep pahalı, boşa yazmayalım.',
    done: (n) => `${n} dilekçe karşılandı; mürekkep boşa gitmedi.`,
  },
  wedding: {
    name: 'Bir düğün olsa da oynasak', kind: 'düğün', icon: 'ring', goal: 1, unit: 'düğün',
    ask: 'Davulun derisi kurudu. Bu yıl bir çift evlensin, gerisi bizde.',
    done: () => 'Beklenen düğün oldu; davulun derisi yumuşadı.',
  },
  flowers: {
    name: 'Sokaklar süslensin', kind: 'güzellik', icon: 'flower', goal: 10, goalSmall: 6, unit: 'süs',
    ask: (n) => `Şuraya bir saksı, buraya bir bank... ${n} yeni süs dikelim, gezmesi keyifli olsun.`,
    done: (n) => `Sokaklara ${n} yeni süs kondu; yürüyüşler uzadı.`,
  },
  warmWinter: {
    name: 'Kimsenin ocağı sönmesin', kind: 'ocak', icon: 'fire', goal: 7, unit: 'kış günü', winter: true,
    ask: 'Bu kış hiçbir ocak sönmesin, kimse üşümesin. Odun derdi hepimizin derdi.',
    done: () => 'Kış boyu tek ocak sönmedi; kimse üşümedi.',
  },
};
export const YEAR_WISH_KEYS = Object.keys(YEAR_WISHES);

export const YEAR_WISH_TEXT = {
  section: (y) => `${y}. Yıl için halkın üç dileği`,
  intro: (left) => `Birini seçebilirsin; seçmezsen de kimse darılmaz. ${left > 1 ? `Seçim ${left} gün daha açık.` : 'Seçim için son gün.'}`,
  easy: 'Şimdiden yapılabilir',
  long: 'Yıla yayılır',
  choose: 'Bunu seç',
  rest: 'Bu yıl dinlenelim',
  resting: (y) => `${y}. Yıl için "dinlenelim" dendi. Çay koyuldu bile.`,
  closed: (y) => `${y}. Yılın dilekleri geçti; seneye yenileri gelir.`,
  active: (y) => `${y}. Yılın dileği`,
  wants: (n, res) => `${n} ${res}`,
  progress: (have, n, unit) => `${have}/${n} ${unit}`,
  give: (n, res) => `Depodan ver: ${n} ${res}`,
  giveNone: 'Depodan ver',
  giveTip: 'Mal yalnızca bu düğmeyle gider; parça parça verebilirsin. Kış payına dokunulmaz.',
  empty: (res) => `Şu an verilecek ${res} yok.`,
  reserved: (res) => `Kalan ${res} kış payı; ona dokunulmaz.`,
  coldSlip: 'Bu kış bir ocak söndü. Olsun, seneye bakarız.',
  hopeful: 'Yıl bitene kadar vakit var; yetişmezse de ceza yok.',
  // Yıllığa yazılan kalıcı cümleler
  record: 'Yılın dileği',
  missed: 'Bu yıl olmadı, seneye bakarız.',
  missedGiven: (n, res) => `Verilen ${n} ${res} de boşa gitmedi, ihtiyacı olana ulaştı.`,
  recordRest: 'Bu yıl dilek seçilmedi; herkes biraz dinlendi.',
  // Hedefler penceresindeki tek satır
  goal: (name, progress) => `Yılın dileği: ${name} · ${progress}`,
  goalDone: (name) => `Yılın dileği gerçekleşti: ${name}`,
  toastChosen: (name) => `Yılın dileği seçildi: ${name}`,
  toastGiven: (n, res, left) => (left > 0 ? `${n} ${res} verildi, ${left} kaldı` : `${n} ${res} verildi`),
  toastDone: (name) => `Halkın dileği gerçekleşti: ${name}! Akşama çeşme başında şenlik var.`,
  journalChosen: (name) => `Halk yılın dileğini duydu: ${name}`,
  journalDone: (name) => `Halkın yıl dileği gerçekleşti: ${name}`,
};
