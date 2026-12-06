// (42.1) Kasaba Günlüğü: aynı çiftin aynı günkü art arda kayıtları tek satırda birleşir; eklenen kısmın fiili.
// Örnek: "Deniz ile Ece atıştı (Han)" + barışma -> "Deniz ile Ece atıştı (Han), sonra barıştı".
export const JOURNAL_PAIR_VERBS = {
  friend: 'dost oldu',
  bestFriend: 'yakın arkadaş oldu',
  quarrel: 'yeniden atıştı',
  reconcile: 'barıştı',
  partnered: 'birbirine aşık oldu',
  kindred: 'ruh ikizi oldu',
};

// (45.1) Günlükte rutin tekrar eden küçük satırların gün başına sınırı; fazlası aynı günün satırında birleşir.
// Önemli olaylar (doğum, düğün, vefat, yadigâr, kuşak, inşaat, seviye, ferman, kıtlık...) hiçbir zaman sınırlanmaz.
export const JOURNAL_ROUTINE = {
  maxPerDay: {
    friend: 2,
    bestFriend: 2,
    levelDown: 1,
    quarrel: 2,
    reconcile: 2,
    equip: 1,
    equipBroken: 1,
    gossip: 1,
    health: 1,
    clubWork: 1,
    harborCrate: 1,
    townBalance: 1,
    findLove: 1,
    consoled: 1,
    madeRoom: 1,
    taleTold: 1,
    immBlocked: 1,
  },
  moreSuffix: (n) => ` (bugün +${n} benzer olay)`,
};
