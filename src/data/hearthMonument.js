// (45.2, Bölüm 5) Ocak Çeşmesi: Gelişmiş Şehir'de 3.+ kuşağa ulaşmış ocaklar adına dikilen,
// artan bedelli ve bakım gideri olmayan kalıcı onur yapısı. Saf veri ve metinler burada;
// hesaplar src/systems/HearthMonument.js'te.

export const HEARTH_MONUMENT = {
  id: 'hearthMonument',
  name: 'Ocak Çeşmesi',
  minTier: 4, // Gelişmiş Şehir
  minGen: 3,  // En az 3. kuşağa ulaşmış bir ocak gerekir
  // İlk çeşme ~2.500 altın + taş + kumaş; her yeni çeşme ~1,5 katı pahalanır (bakım gideri 0)
  baseCost: { gold: 2500, stone: 40, cloth: 15 },
  costStep: 1.5,
  nearRadius: 8, // Çeşmenin 8 karo yakınındaki evlere çok küçük refah katkısı
  welfarePerHome: 0.5,
  maxWelfareBonus: 1.5, // Altın Çağ (×1,1) ile bile toplam refah artışı en çok +1,65 (<= +2)
  morningHour: 8,
  moodHours: 12,
};

export const HEARTH_MONUMENT_TEXT = {
  buildingName: (hearthName) => (hearthName ? `${hearthName} Çeşmesi` : HEARTH_MONUMENT.name),
  needGen3: 'En az 3. kuşağa ulaşmış bir ocak olunca açılır',
  allBuilt: '3. kuşağa ulaşan tüm ocakların çeşmesi dikildi',
  hearthAlready: 'Bu ocağın zaten bir Ocak Çeşmesi var',
  hearthIneligible: 'Bu ocak henüz 3. kuşağa ulaşmadı',
  stripLabel: 'Ocak:',
  chipSuffix: 'Ocak Çeşmesi',
  chronicleTitle: 'Ocak Çeşmeleri',
  chronicleEntry: (hearthName, monumentName) => `${hearthName} adına ${monumentName} dikildi`,
  journal: (hearthName, monumentName) => `${hearthName} adına ${monumentName} dikildi; ocağın adı meydanda yaşıyor`,
  toast: (monumentName) => `${monumentName} tamamlandı! Ocağın yaşayanları her sabah ferahlar`,
  panelHearth: (hearthName, livingCount) =>
    livingCount > 0
      ? `${hearthName} adına dikildi · yaşayan ${livingCount} ferdine her sabah hafif ferahlık verir`
      : `${hearthName} adına dikildi · ocağın anısı meydanda yaşıyor`,
  panelHomes: (count, bonus) =>
    count > 0
      ? `Yakındaki ${count} eve kalıcı refah (+${String(bonus).replace('.', ',')}, en çok +1,5)`
      : '8 karo yakınında ev yok; çevresine ev kurulunca küçük bir refah yayar',
  panelNoUpkeep: 'Bakım gideri yok: bedeli bir kez ödenir',
};
