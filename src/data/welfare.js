// (51 "Kararın Bedeli") Refahın üç yeni kuralı: halkın gönlü, yumuşayan üst uç ve eski kayıtta yavaş geçiş. Hesap src/systems/Welfare.js'te (saf).
export const WELFARE = {
  // Halkın gönlü: yetişkinlerin sadakat ortalaması (-100..+100) refaha puan olarak katılır.
  heart: {
    calmAt: -10, // bu ve üstü "Sakin": düşüş yok (data/loyalty.js -> DISCONTENT.faceAt.grumbling ile aynı eşik)
    maxLoss: 38, // ortalama -100 iken düşen puan
    lossCurve: 1.4, // ilk kırgınlıklar hafif, derin kırgınlık ağır basar: uyarı erken gelir, isyan erkene çekilmez
    maxGain: 3, // memnun halkın katkısı küçük kalır
    gainAt: 60, // artı katkı bu ortalamada en çoğa ulaşır
    floor: 40, // gönül payı refahı tek başına bunun altına indirmez: isyan ve terk ediş eşiklerine (%20-25) kısır döngü olmaz
  },
  // Yapılar mutluluğu destekler, yaratmaz: güzellik, yapı / olay bonusları ve Altın Çağ birlikte refahı ihtiyaç ortalamasının en çok bu kadar
  // üstüne çıkarır. Pay, ihtiyaç ortalaması fullFrom'un altına indikçe her puan için shrink kadar daralır (en az min).
  support: { max: 15, fullFrom: 80, shrink: 0.5, min: 5 },
  // Üst uç: from'un üstünde her puan giderek daha az sayılır (scale) ve zirve ancak sakinler gerçekten iyiyken açılır: ihtiyaç ortalaması
  // needsFrom'dayken yapı ve bonuslar refahı from'da bırakır, needsFull'a çıkınca (bayram, şenlik) %100 görülebilir; curve büyüdükçe zirve geç açılır.
  top: { from: 85, scale: 30, needsFrom: 84, needsFull: 94, curve: 2 },
  // Eski kayıt: yeni pay bu kadar oyun dakikasında (2 gün) yavaşça yerine oturur
  settleMinutes: 2880,
  // Dökümde gösterilen neden sayısı
  reasons: 2,
};
