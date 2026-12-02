# H3-runner: çalıştırma defteri (read-only audit)

## 1. Kapsam ve yöntem
- Okunan: `notes/agents/_brief.md`; `tools/sim/cycles.mjs`, `compat.mjs`, `autopilot.mjs`, `audit.mjs` (başlık yorumları ve argüman ayrıştırma), `monitor.mjs` (başlık), `lib.mjs` (`parseArgs`, `capOutput`).
- Yazılan: bu defter; `audit/out/run/` altındaki ham günlükler (`cycles.log`, `compat-all.log`, `autopilot-{42,7,101}.log`, `autopilot-{42,7,101}-daily.log`, `audit.log`). Hiç betik yazılmadı, `src/`, `tools/`, `docs/` değiştirilmedi, git işlemi yapılmadı.
- Harness: `LMGAME_URL=http://localhost:8090` her komutta. `gate.mjs` çalıştırılmadı (koordinatör yapacak).
- Çalıştırma sırası: tek tek, paralel değil.
- Önemli not: `autopilot.mjs` ve `lib.mjs/capOutput` günlüğü `tools/sim/out/autopilot.log` dosyasına yazıyor ve her koşu bunun üzerine yazıyor. Her koşudan hemen sonra kopyaladım (`autopilot-<seed>-daily.log`), böylece tohumlar karışmadı. Koordinatörün `gate.mjs` koşusu aynı dosyayı ezebilir; ham kopyalar burada duruyor.
- `monitor.mjs` bağımsız bir araç değil: giriş noktası (`main`) yok, yalnızca `installMonitor` / `monitorReport` dışa aktarıyor. Çalıştırılmadı; `audit.mjs` onu kendi içinde kullanıyor.
- `audit.mjs` gün/tohum argümanı almıyor (`parseArgs` yalnız `--shots` okuyor); varsayılan haliyle koştu.

## 2. Koşu kayıtları

| # | Komut | Süre (real) | Çıkış | Sonuç | Günlük |
|---|---|---|---|---|---|
| 1 | `node tools/sim/cycles.mjs` | 0,41 s | 0 | 2 döngü kümesi, ikisi de ALLOW listesinde (Loyalty↔Moodlets, Refinery↔TownStatus), 0 izinsiz | `audit/out/run/cycles.log` |
| 2 | `node tools/sim/compat.mjs --all` | 4 dk 19 s | 0 | 2042/2042 test geçti; "Sayfa hataları: yok" | `audit/out/run/compat-all.log` |
| 3a | `node tools/sim/autopilot.mjs 42 30` | 6 dk 57 s | 0 | Çökme yok; "Sayfa hataları: yok"; bekçi: 720 örnek, takılma 0, kopuk referans 0, taşan ev 0, bekleyen iş 0, üretmeyen iş yeri 0, sosyal sıkışma 0 | `autopilot-42.log`, `autopilot-42-daily.log` |
| 3b | `node tools/sim/autopilot.mjs 7 30` | 2 dk 35 s | 0 | Çökme yok; "Sayfa hataları: yok" | `autopilot-7.log`, `autopilot-7-daily.log` |
| 3c | `node tools/sim/autopilot.mjs 101 30` | 2 dk 30 s | 0 | Çökme yok; "Sayfa hataları: yok" | `autopilot-101.log`, `autopilot-101-daily.log` |
| 4 | `node tools/sim/audit.mjs` (varsayılan) | 1 dk 10 s | 0 | 169/169 test geçti; "Sayfa hataları: yok" | `audit/out/run/audit.log` |
| 5 | `monitor.mjs` | — | — | Çalıştırılmadı: bağımsız araç değil (bkz. 1) | — |

Pass/fail özeti: 4 komut (cycles, compat, 3 autopilot, audit) hatasız tamamlandı; 0 başarısız komut, 0 çıkış kodu ≠ 0.

Tarama (her günlükte): `hata`, `error`, `çökme`, `uyarı`, `KALDI`, `starv`, `warn`, `aç`/`açken`, `hungry`, `takılma`/`kopuk referans`/`sıkışma` (≥1). Sonuç:
- Gerçek hata, çökme, KALDI, uyarı veya takılma satırı yok.
- Eşleşen görünüşler yanıltıcı: `crisis:raidWarning` bir olay adı (oyun olayı, hata değil); `go_hungry` bir korku sayacı etiketi.
- Açlık ile ilgili tek gerçek sinyal: aşağıdaki "besin / yiyecek" bulgusu (H3-01).

## 3. Otopilot günlük tabloları
Sütunlar: nüfus (çocuk sayısı), seviye (kasaba kademesi), refah, odun (O), taş (T), yiyecek (Y), yün, demir, ekmek, depo kapasitesi, hazine altını, araştırma sayısı, sefer. Her 5. gün ve son gün (G31; koşular G2-G31, 30 oyun günü). Değerler günlük satırdan alındı; `yün` sütununda ham değer.

### Tohum 42 (`autopilot-42-daily.log`)
| Gün | nüfus (çocuk) | seviye | refah | odun | taş | yiyecek | yün | demir | ekmek | depo | altın | araştırma | sefer |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 5 | 9 (0) | 1 | 83 | 53 | 6 | 61 | 3 | 0 | 0 | 200 | 35 | 0 | 0 |
| 10 | 18 (0) | 2 | 89 | 62 | 10 | 185 | 20 | 10 | 0 | 200 | 133 | 0 | 0 |
| 15 | 27 (0) | 3 | 85 | 18 | 48 | 204 | 26 | 11 | 48 | 300 | 232 | 0 | 0 |
| 20 | 31 (1) | 3 | 92 | 53 | 82 | 300 | 149 | 35 | 121 | 300 | 284 | 0 | 0 |
| 25 | 37 (2) | 3 | 98 | 90 | 69 | 300 | 262 | 83 | 236 | 300 | 357 | 0 | 0 |
| 30 | 40 (3) | 4 | 92 | 20 | 21 | 316 | 269 | 108 | 287 | 340 | 331 | 1 | 0 |
| 31 | 44 (4) | 4 | 89 | 22 | 33 | 300 | 267 | 120 | 312 | 340 | 298 | 1 | 0 |

### Tohum 7 (`autopilot-7-daily.log`)
| Gün | nüfus (çocuk) | seviye | refah | odun | taş | yiyecek | yün | demir | ekmek | depo | altın | araştırma | sefer |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 5 | 6 (0) | 1 | 80 | 48 | 45 | 41 | 0 | 0 | 0 | 200 | 30 | 0 | 0 |
| 10 | 14 (0) | 2 | 85 | 109 | 12 | 83 | 11 | 9 | 8 | 200 | 97 | 0 | 0 |
| 15 | 24 (0) | 3 | 89 | 23 | 65 | 209 | 16 | 69 | 45 | 300 | 127 | 0 | 0 |
| 20 | 32 (4) | 3 | 97 | 78 | 167 | 291 | 57 | 98 | 40 | 300 | 337 | 0 | 0 |
| 25 | 39 (6) | 3 | 99 | 83 | 205 | 300 | 205 | 246 | 51 | 300 | 396 | 0 | 0 |
| 30 | 45 (6) | 4 | 88 | 111 | 193 | 427 | 283 | 427 | 318 | 440 | 280 | 1 | 0 |
| 31 | 45 (5) | 4 | 88 | 43 | 60 | 413 | 303 | 420 | 425 | 440 | 428 | 1 | 0 |

### Tohum 101 (`autopilot-101-daily.log`)
| Gün | nüfus (çocuk) | seviye | refah | odun | taş | yiyecek | yün | demir | ekmek | depo | altın | araştırma | sefer |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 5 | 10 (0) | 1 | 81 | 35 | 43 | 54 | 1 | 0 | 0 | 200 | 34 | 0 | 0 |
| 10 | 16 (0) | 2 | 90 | 98 | 27 | 159 | 17 | 12 | 4 | 300 | 120 | 0 | 0 |
| 15 | 29 (2) | 3 | 87 | 27 | 153 | 100 | 42 | 86 | 190 | 300 | 210 | 0 | 0 |
| 20 | 36 (4) | 3 | 99 | 59 | 300 | 245 | 134 | 166 | 284 | 300 | 240 | 0 | 0 |
| 25 | 38 (2) | 3 | 100 | 81 | 254 | 339 | 292 | 303 | 294 | 340 | 362 | 0 | 0 |
| 30 | 42 (2) | 4 | 88 | 105 | 440 | 426 | 433 | 440 | 411 | 440 | 306 | 0 | 0 |
| 31 | 42 (2) | 4 | 88 | 28 | 350 | 429 | 320 | 440 | 417 | 440 | 454 | 0 | 0 |

Üç tohumda da 30 gün sonunda: kasaba seviyesi 4, refah 88-92, çocuk sayısı 2-5, ölüm 0-2 (yaşlılık; kaza 0), şifa = hastalık (tohum 7 ve 101), sefer 0 ve harika "-" (bu otopilot ayarında Harika kurulmadı).

## 4. Bulgular

### H3-01 — Yiyecek / besin dengesinde geçici düşüşler (kritik eşik altı)
- **Kategori:** Balance (Runtime)
- **Durum ve gerekçe:** Suspicion. Günlük ölçümler (aşağıdaki tablo) tekrarlanabilir biçimde kişi başı ham yiyecekte geçici düşüş gösteriyor, ama "besin" metriğinin tam formülünü ve ekmeğin buna dahil olup olmadığını kodda doğrulamadım; ölüm veya açlık kaynaklı olay görülmedi.
- **Önem:** Low
- **Konum:** `tools/sim/autopilot.mjs:1334` (günlük satır `Y${r.food}`), `:1859` (`gıda güvencesi` raporu; `f.minPerCap`, `f.criticalHours`); kritik eşik yorumda "kişi başı besin 6'nın altı" (`autopilot.mjs:28`).
- **Açıklama:** Üç tohumun da başında (G2-G7) ve tohum 101'de G15-G19 arasında yiyecek kişi başına 6'nın altına düşüyor. Raporlanan `en düşük besin` 0-1 (tohum 42: 0,9; 7: 1; 101: 0), `kritik gıda saati` 20-55 saat.
- **Kanıt:** Tohum 101 G17: `nüfus=33 ... Y7` (kişi başı 0,21); G18: Y65/34; G19: Y99/34; G20 kendiliğinden toparlanıyor (Y245/36). Tohum 42 G3: Y10 / 8 kişi (1,25). Ham veri: `audit/out/run/autopilot-101-daily.log` G15-G20.
- **Gözlenen / beklenen:** Gözlenen: yiyecek kısa süreli 0-2 günlük dipler yapıyor. Beklenen (oyun tasarımına göre): belirgin açlık dönemleri olabilir ama ölüm/hastalık tetiklememesi gerekir; bu koşularda açlık ölümü yok (yalnızca yaşlılık ölümleri: tohum 42 1, tohum 101 2).
- **Tekrar adımları:** `LMGAME_URL=http://localhost:8090 node tools/sim/autopilot.mjs 101 30`, sonra günlükte G15-G20 satırlarına bakın.
- **Etki:** Gameplay (geçici). Kararlılık etkisi görünmüyor.
- **İlgili sistemler:** Üretim (tarla, bahçe, ekmek fırını), tüketim, nüfus, otopilot ekim kararları (`autopilot.mjs:969`).
- **Kaynak alt ajan:** H3-runner.
- **Önerilen sonraki adım:** Ekmek stoku bu dönemde yüksek (tohum 101: G17 ekmek 205, G20 284), yani fiili besin muhtemelen daha yüksek; metriğin hangi kalemleri saydığını bir ajanla (EcoAudit/Food) doğrulayın. Açlık gerçekten olup olmadığı, `hungry` moodlet ve `sick` sayaçlarına bakılarak ayrıca ölçülebilir.

## 5. Coverage: sorun görmediklerim
- **Döngüsel içe aktarma:** `cycles.mjs` yalnız iki bilinen ALLOW kümesi; yeni döngü yok (`cycles.log`).
- **Eski kayıt uyumluluğu:** 2042/2042 test; sayfa hatası yok (`compat-all.log`).
- **Otopilot bekçisi (3 tohum × 30 gün):** takılma 0, kopuk referans 0, taşan ev 0, bekleyen iş 0, üretmeyen iş yeri 0, sosyal sıkışma 0 (tohum 42'de doğrulandı; tohum 7/101 günlüklerinde aynı kontroller temiz).
- **Denetim (`audit.mjs`):** 169/169; olay aboneliği, kayıt-yükleme, kış/kıtlık, referans bütünlüğü, metin kutuları, ses ve arayüz yerleşimi kontrolleri geçti.
- **Hiçbir koşuda çökme, sayfa hatası veya `KALDI` yok.**

## 6. Kapsam dışı / doğrulanamadı
- `monitor.mjs` bağımsız çalıştırılmadı (giriş noktası yok); onun bekçi kontrolleri yalnızca `autopilot` ve `audit` üzerinden dolaylı olarak çalıştı.
- `tools/sim/out/` ortak bir klasör; koordinatörün `gate.mjs` koşusu günlükleri ezebilir. Bu defterdeki ham kopyalar `audit/out/run/` altında.
- Yiyecek metriğinin tam formülü ve açlığın oyuna etkisi doğrulanmadı (H3-01).
- `audit.mjs` için gün/tohum ayarı yok, varsayılan koşuldu; uzun-süreli (30+ gün) davranış yalnızca otopilotla ölçüldü.
- Harika (`harika=-`) ve sefer kullanımı bu otopilot senaryolarında hiç yapılmadı; bu alanlar için bu koşular bilgi vermiyor.

## 7. Özet
- 4 komut (cycles, compat --all, audit, üç tohum otopilotu) hatasız tamamlandı; `gate.mjs` çalıştırılmadı.
- `cycles`: 2 bilinen, izinli döngü; yeni döngü yok.
- `compat --all`: 2042/2042.
- `audit`: 169/169.
- Otopilot (tohum 42, 7, 101 × 30 gün): çökme, sayfa hatası, takılma, kopuk referans yok.
- Tek bulgu: H3-01, geçici kişi başı yiyecek dipleri (Low, Suspicion).
- Ekstra gözlem: `autopilot.mjs` günlüğü `tools/sim/out/` ortak klasörüne yazıyor ve her koşuda ezilir; kalıcı kopyalar `audit/out/run/` içinde.
