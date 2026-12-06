// (25. aşama, 25.4) Aile Kütüğü, yeni evlilikler ve konut mirası. Hesaplar src/systems/Lineage.js (saf) ve LineageSystem.js'te;
// burada yalnızca adlar ve sayılar var.
//
// Soy verisi (her sakinde): generation (1: kurucular ve göçmenler, 2: onların kasabada doğan çocukları, 3: torunlar...),
// parents (doğum ebeveynleri; köyden ayrılsalar da kayıtta kalır: kardeş evliliği engeli bunu kullanır), familyId (soyun ocak
// kimliği; çocuk ilk ebeveyninin ocağını taşır), children (kasabada doğan çocukları).
//
// Yeni Yuva (Altın Çağ kuşağı): kasabanın Altın Çağı başladıktan sonra evlenen ve en az biri 2. kuşak olan çift, kasabada boş bir
// kulübe varsa oraya taşınır; yoksa ebeveyn evinde "Geniş Aile" olarak yaşar ya da (aynı çatı altında yer yoksa) Belediye
// Konağı'na "Yeni Konut Talebi" dilekçesi verir. Ocak Devri: Kıdemli Bilge olan ocak reisi, evli yetişkin çocuğuna reisliği devreder.
// Bu katman KENDİ tohumlanmış üretecini kullanır (TownScene -> seed + 30); yalnızca eşit uzaklıktaki boş kulübeler arasında seçer.

// Kartta kuşak adı: [kurucu, göçmen] / 2. kuşak / 3. ve sonrası
export const GENERATION_NAMES = {
  founder: '1. Kuşak Kurucu',
  settler: '1. Kuşak Göçmen',
  second: '2. Kuşak Kasabalı',
  later: (n) => `${n}. Kuşak Torun`,
};

export const NEW_HOME = {
  // Geniş Aile: ebeveynlerden birinin evinde yaşayan evli 2. kuşak çift; ev doluysa (ya da ayrı kaldılarsa) dilekçe verirler
  petitionKind: 'newHome',
};

// Ocak adı: soyun kurucusunun adından ("Zeynep Ocağı")
export function familyName(founderName) {
  return `${founderName} Ocağı`;
}

// (45.1) Ata özeti ve soluk çip metinleri (güler yüzlü, kasvetsiz)
export const ANCESTOR_TEXT = {
  reasons: {
    vefat: 'rahmetli',
    sürgün: 'uzakta',
  },
  grandparentsLabel: 'Dede ve Nine',
  chipLabel: (anc) => `${anc.name} (${ANCESTOR_TEXT.reasons[anc.neden] ?? 'rahmetli'})`,
  summary: (anc, famName, parentNames = []) => {
    const status = ANCESTOR_TEXT.reasons[anc.neden] ?? 'rahmetli';
    const parts = [`${anc.name} · ${status}`, `${anc.generation ?? 1}. Kuşak`];
    if (famName) parts.push(famName);
    if (Number.isFinite(anc.day)) parts.push(anc.neden === 'sürgün' ? `Gün ${anc.day}'de ayrıldı` : `Gün ${anc.day}'de göçtü`);
    if (parentNames.length) parts.push(`Ebeveyn: ${parentNames.join(', ')}`);
    return parts.join(' · ');
  },
};

// (45.1) Ocak bilgisi ipucu / satır içi özet metinleri
export const HEARTH_TEXT = {
  noLiving: 'Bu ocaktan yaşayan kimse kalmadı',
  summary: (fam, livingNames = []) => {
    const parts = [fam.name];
    if (fam.founderName) parts.push(`Kurucu: ${fam.founderName} (Gün ${fam.since ?? 1})`);
    else if (Number.isFinite(fam.since)) parts.push(`Kuruluş: Gün ${fam.since}`);
    parts.push(livingNames.length ? `Yaşayanlar (${livingNames.length}): ${livingNames.join(', ')}` : HEARTH_TEXT.noLiving);
    return parts.join(' · ');
  },
};

// (45.1) Yaşam Öyküsü için kuşak, ocak ve yadigâr cümleleri
export const LIFE_STORY_LINEAGE = {
  hearth: (genLabel, famName, dead) => (dead ? `${genLabel}; ${famName} soyundan geldi` : `${genLabel}; ${famName} soyundan geliyor`),
  genOnly: (genLabel, dead) => (dead ? `${genLabel} olarak yaşadı` : `${genLabel} olarak yaşıyor`),
  heirloom: (itemName, dead) => (dead ? `Aile yadigârı ${itemName} emanetini taşıdı` : `Aile yadigârı ${itemName} emanetini taşıyor`),
};

// (45.1) Tarihçe Kütüğü kuşak başlıkları ve süregiden kuşak olayları
export const CHRONICLE_GEN_TEXT = {
  sections: {
    1: '1. Kuşak — Kuruluş',
    2: '2. Kuşak — Kök Salanlar',
    3: '3. Kuşak — Yeni Filizler',
    later: (n) => `${n}. Kuşak — Süren Soy`,
  },
  firstGen3BirthTitle: 'İlk 3. Kuşak Doğumu',
  firstGen3BirthPending: 'Henüz üçüncü kuşaktan bir bebek dünyaya gelmedi',
  firstGenWeddingTitle: (g) => `Kasabanın ${g}. Kuşak İlk Düğünü`,
  firstGenWeddingPending: (g) => `${g}. kuşaktan henüz kimse evlenmedi`,
  ongoingTitle: 'Kuşak Olayları',
  log: {
    birth: (name, gen, parents) => `${gen}. kuşaktan ${name} dünyaya geldi${parents ? ` (${parents})` : ''}`,
    wedding: (a, b, gen) => `${gen}. kuşak düğünü: ${a} ile ${b} evlendi`,
    newHome: (a, b) => `${a} ile ${b} yeni yuvalarını kurdu`,
    handover: (elder, heir) => `${elder}, ocağın reisliğini ${heir} adlı yeni reise devretti`,
    heirloomPassed: (from, to, item) => `${from}, ${item} yadigârını ${to} adlı mirasçısına teslim etti`,
  },
};

// (45.1) Yeni Yuva ve aile yadigârı Altın Çağ yerine Kasaba (kademe 3) ile açılır
export const LINEAGE_UNLOCK = {
  minTier: 3,
};

// (45.1) Soy hikâye kartı metinleri (sol alt hikâye kartları + akşam özeti)
export const LINEAGE_STORY_TEXT = {
  gen2Wedding: (a, b, gen) =>
    gen >= 3 ? `${gen}. kuşak düğünü: ${a} ile ${b} kasabanın yeni neslini büyütüyor.` : `Yeni kuşaktan ${a} ile ${b} yuva kurdu.`,
  handover: (elder, heir) => `${elder}, ocağın reisliğini ${heir} adlı yeni reise devretti.`,
  newHome: (a, b) => `${a} ile ${b} yeni kulübelerine taşınıp kendi yuvalarını kurdu.`,
  housingPetition: (a, b) => `${a} ile ${b} kendi yuvaları için yeni bir kulübe istiyor.`,
};

// (45.2) Bağlar sekmesinde 2.+ kuşak aile mesleği satırı
export const FAMILY_TRADE_TEXT = {
  label: 'Aile mesleği',
  line: (title, gen) => `Aile mesleği: ${title} (${gen}. kuşak)`,
};
