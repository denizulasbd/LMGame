// (35.1) Kasaba Sofrası: besin grupları, öğün çeşitliliği, Zengin Sofra. Saf hesaplar systems/Diet.js, olaylar systems/DietSystem.js.
// Yeni gıda eklemek: data/resources.js'te foodValue + foodGroup. Yeni grup: buraya bir satır (order ile sıralanır).
//   icon        : arayüz simgesi (getAnyIconURL'ın bildiği adlar; 35.2+ yeni simgeler çizecek)
//   order       : öğünde eşit sayıda yenmiş gruplardan önce gelen (küçük önce)
export const FOOD_GROUPS = {
  grain: { name: 'Tahıl', icon: 'bread', order: 1 },
  dairy: { name: 'Süt Ürünleri', icon: 'food', order: 2 },
  protein: { name: 'Et ve Yumurta', icon: 'food', order: 3 },
  produce: { name: 'Meyve ve Sebze', icon: 'apple', order: 4 },
};
// (43.1) İşleyicisi tamamlanmış ham gıda öğünde en sona kalır (kıtlıkta yine yenir, kimse yüzünden aç kalmaz):
// Kasap ve Tütsühane (butcher) tamamlanmışken taze et pastırmaya çevrilebilsin diye diğer gıdalardan sonra yenir.
export const DEFERRED_FOODS = [{ key: 'meat', building: 'butcher' }];
export const DEFAULT_FOOD_GROUP = 'grain'; // foodValue'su olup foodGroup'u yazılmamış gıda bu gruba sayılır

export const DIET = {
  memory: 6, // sakinin hatırladığı son öğün grubu sayısı (c.diet uzunluğu)
  richWindow: 3, // Zengin Sofra için bakılan son öğün grubu sayısı ...
  richGroups: 3, // ... bunlarda en az bu kadar farklı grup
};

// Mallar penceresindeki "Sofra" ipucu satırları (başlık metni data/goods.js -> GOODS_TEXT.dietHeader)
export const DIET_TEXT = {
  groupEaten: (name, n) => `✓ ${name} · dün ${n} öğün`,
  groupNoFood: (name) => `✗ ${name} · henüz bu gruptan gıda yok`,
  groupNotStocked: (name) => `✗ ${name} · kilerde yok`,
  groupInStock: (name) => `✗ ${name} · kilerde var, dün yenmedi`,
  tipFooter: 'Sakinler en az yedikleri gruptan yer; çeşitli yiyen "Zengin Sofra" keyfi alır.',
};
