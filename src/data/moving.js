// (34.4) Yapı taşıma: sayılar ve metinler. Kurallar systems/Moving.js (saf), uygulama systems/ConstructionSystem.js.
// Bedel: yapı türünün kuruluş maliyetinin yarısı (yukarı yuvarlanır; yükseltme maliyeti dahil değil), peşin alınır.
// Süre: türün buildWork değerinin yarısı. İptalde bedel yıkımdaki oranla döner (hiç ilerlememişse tamamı, değilse yarısı).
export const MOVE = {
  costRatio: 0.5,
  workRatio: 0.5,
  // Haritayla gelen başlangıç süsleri (meydan havuzu, meydan bankları): kimliği ve yeri haritadan üretilenle aynı olan bu türler taşınmaz
  starterTypes: ['fountain', 'bench'],
  // Taşınamayan türler (Ulu Saat Kulesi)
  immovableTypes: ['wonder'],
};

export const MOVE_TEXT = {
  button: 'Taşı',
  cancelButton: 'Taşımayı İptal Et',
  siteName: (name) => `Taşınıyor: ${name}`,
  buttonTip: (cost) => `Taşı: ${cost} · inşa süresinin yarısı`,
  cancelTip: 'Taşımayı iptal et: bedel iade edilir, yapı yerinde kalır',
  hint: (name, cost) => `${name} · taşı: ${cost} · tıkla ve taşı`,
  touchHint: (name, cost) => `${name} · taşı: ${cost}`, // (50.0) onay Taşı düğmesiyle
  moving: 'Taşınıyor · eski yer çalışmaya devam ediyor',
  strip: 'Taşı',
  same: 'Yapı zaten burada',
  placed: (name, cost) => `Taşıma başladı: ${name} (${cost})`,
  done: (name) => `Taşındı: ${name} yeni yerine kavuştu`,
  cancelled: (name, refund) => `Taşıma iptal edildi: ${name} yerinde kalıyor${refund ? ` (iade: ${refund})` : ''}`,
  journalStart: (name) => `${name} taşınmaya başladı`,
  journalDone: (name) => `${name} yeni yerine taşındı`,
  reasons: {
    wonder: 'Ulu Saat Kulesi taşınamaz',
    ruin: 'Kadim harabeler taşınamaz',
    starter: 'Haritayla gelen başlangıç süsleri taşınamaz',
    construction: 'İnşaatı sürüyor: önce bitmeli',
    moving: 'Zaten taşınıyor',
    damaged: 'Hasarlı: önce onarılmalı',
    burning: 'Yanıyor: önce söndürülmeli',
    project: 'Yükseltme ya da onarım sürüyor: önce bitmeli',
    stage: 'Aşaması sürüyor: önce bitmeli',
  },
};
