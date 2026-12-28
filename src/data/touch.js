// (50.0) Dokunmatik kullanım: sayılar ve metinler. Kurallar core/TouchInput.js (parmaklar), scenes/TouchTools.js (araçlar), ui/TouchTips.js (ipuçları).
export const TOUCH = {
  slopPx: 10, // parmak bu kadar kayana dek dokunuş sayılır
  brushArmMs: 90, // sürükleme bu süreden önce başlamaz: iki parmak hiçbir zaman aynı anda değmez, ilki fırça sayılmasın
  holdMs: 420, // haritada uzun basma (ipucu kendi gecikmesiyle birlikte yaklaşık yarım saniyede görünür)
  tipHoldMs: 480, // düğmelerde uzun basma
  zoomHysteresis: 0.1, // kıstırmada iki tam sayı adım arasında titremesin
  tipLiftPx: 28, // harita ipucu parmağın bu kadar üstünde
  modeClassDelayMs: 350, // fareden dokunmaya geçişte düğmeler, parmak kalkıp tıklama işlendikten sonra büyür
};

// (51) Telefon: dokunmatik ve bir kenarı dar ekran. Üst çubuk en çok üç satır, önemli çipler en çok phoneChips; gerisi "Olaylar" listesinde
export const PHONE = { maxWidth: 620, maxHeight: 480, chips: 2 }; // sınırlar styles/ui.css'teki 620 / 480 px kurallarıyla aynı

export const TOUCH_TEXT = {
  place: 'Kur',
  move: 'Taşı',
  cancel: 'Vazgeç',
  demolish: 'Yık',
  placeRoads: 'Yolu sök ve kur',
  moveRoads: 'Yolu sök ve taşı',
  pick: 'Yerini göstermek için haritaya dokun',
  ready: 'Burası uygun',
  refund: (cost) => `iade: ${cost}`,
  noRefund: 'iade yok',
  // Ayarlar > Kontroller
  controls: [
    [['Dokun'], 'sakini / yapıyı seç, ağaca dokununca öncelikli kesim'],
    [['Parmakla sürükle'], 'haritayı kaydır; Topla, yol, süs ve Yık araçlarında fırça'],
    [['İki parmak'], 'her araçta haritayı kaydır, kıstırarak yakınlaştır / uzaklaştır'],
    [['Uzun bas'], 'haritada ve düğmelerde bilgi göster'],
  ],
  titleHint: 'İpucu: haritayı parmağınla sürükle, iki parmakla yakınlaştır; bir düğmeye uzun basınca ne işe yaradığı görünür.',
};
