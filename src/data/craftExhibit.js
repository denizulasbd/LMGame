// (47.3) Zanaat Sergisi: sergilenen usta işi eserlerin haritada gerçekten durduğu yapı. Sayılar ve metinler burada; saf hesaplar
// systems/CraftExhibit.js, olaylar systems/CraftExhibitSystem.js, görsel art/sprites/craftExhibit.js, panel ui/components/exhibitCards.js.
export const CRAFT_EXHIBIT = {
  type: 'craftExhibit',
  slots: 6, // bir sergide en çok bu kadar eser durur (ötekiler Kasaba Arşivi'nin vitrininde)
  meetupKind: 'exhibit', // data/meetups.js'teki buluşma türü
  leisure: { base: 2, ownWork: 1.6, friendWork: 1.3, winterMul: 0.6 }, // boş zaman ağırlığı (boş sergiye kimse gitmez)
  friendScore: 30, // ustasıyla arası bu puanın üstündeyse onun eserini görmeye daha isteklidir
  bond: 1.5, // eseri inceleyen ile ustası arasında ilişki puanı (ikili başına günde bir)
};

export const CRAFT_EXHIBIT_TEXT = {
  describe: (n, slots) => (n ? `${n}/${slots} eser sergileniyor` : 'Raflar boş: ustaların eserlerini bekliyor'),
  title: 'Sergideki Eserler',
  storedTitle: 'Depoda Bekleyen Eserler',
  empty: "Raflar boş. Usta (Lv.3) sakinler kendi işlerinde çalışırken nadiren eser yapar; eser çıkınca buradan ya da Kasaba Arşivi'nden sergilersin.",
  meta: (maker, day) => `Usta ${maker} · Gün ${day}`,
  bonus: (n, max) => `Sergilenen eserlerin kasaba refahına katkısı: +${n} (en çok +${max})`,
  overflow: (n) => `${n} eser rafta yer olmadığı için Kasaba Arşivi'nde duruyor. İkinci bir sergi kurabilirsin.`,
  show: 'Sergile',
  showTip: (bonus) => `Rafa koy: herkes görür, kasaba refahına kalıcı +${bonus}`,
  archive: 'Arşivi aç',
  onStand: 'Zanaat Sergisi rafında',
  inArchive: 'Arşiv vitrininde',
  noStand: "Sergilenen eserlerin haritada görünmesi için Zanaat Sergisi kur: sakinler gelip bakar, ustalar gururlanır.",
  build: 'Zanaat Sergisi kur',
  toastStand: (piece) => `${piece} Zanaat Sergisi'nin rafına kondu: kasaba refahına kalıcı +1`,
  toastArchive: (piece) => `${piece} Kasaba Arşivi'nin vitrininde: refaha kalıcı +1. Zanaat Sergisi kurarsan herkes görür.`,
  journalStand: (piece) => `${piece} Zanaat Sergisi'nde sergilenmeye başladı`,
  created: (maker, piece, stand) => `${maker} usta işi bir eser ortaya koydu: ${piece}! ${stand ? "Zanaat Sergisi'nden" : "Kasaba Arşivi'nden (I)"} sergileyebilir ya da satabilirsin.`,
  visitMemory: (maker, piece) => `Zanaat Sergisi'nde ${maker} ustanın eserine hayran kaldı: ${piece}`,
  ownMemory: (piece) => `Sergideki eserinin önünde durup gururlandı: ${piece}`,
};
