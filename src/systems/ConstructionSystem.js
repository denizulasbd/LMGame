// İnşaat ve yıkım kuralları:
//   - checkPlacement : hayalet önizleme için "buraya kurulabilir mi, neden olmaz?"
//   - placeSite      : maliyeti öder, şantiye kurar ve inşaat işi açar
//   - paintTile      : yol ve köprü gibi zeminleri anında döşer
//   - demolishAt     : yapıyı yıkar (iade ile) ya da yolu/köprüyü kaldırır; (18. aşama) oyuncunun döşediği zemin
//                      harita üretildiğindeki hâline döner ve harcananın yarısı depoya iade edilir (küsurat birikir)
//   - inşaat işi bitince ('job:completed') şantiyeyi gerçek binaya çevirir
//   - startProject   : (8. aşama) var olan yapıyı Seviye 2'ye yükseltir ya da harabeyi onarır; maliyet
//                      peşin ödenir, inşaatçılar yapının çevresinde çalışır, yapı bu sırada işlemeye devam eder
//   - (34.4) startMove / completeMove / cancelMove: yapı taşıma. Yeni yerde yarım bedelli "Taşınıyor" şantiyesi (moveFor) kurulur, eski
//     yapı çalışmaya devam eder; şantiye bitince AYNI yapı nesnesi yeni yere geçer (kimlik, içindekiler, çalışanlar, stok korunur)
//   - proje bitince yapı Seviye 2 olur ('building:upgraded') ya da harabe onarılır ('ruin:restored';
//     erzak kampının hazinesi stoğa eklenir)
import { isGoldenAge } from './GoldenAge.js';
import { BUILDINGS, TILE_BUILDS, TILE_REMOVAL, TILE_BUILD_BY_RESULT, mendSpec, PROJECT_WORDS } from '../data/buildings.js';
import { STREET_NAMES } from '../data/landscape.js';
import { STORM } from '../data/dilemmas.js';
import { mendSpecFor } from './Crisis.js';
import { OBJECT_TYPES, TILE_TYPES, GROUND_TILES } from '../data/tiles.js';
import { formatCost } from '../data/resources.js';
import { Building } from '../entities/Building.js';
import { assignBridgeVariants } from '../world/WorldGenerator.js';
import { accessTiles, hasAccessRule } from '../world/footprint.js';
import { TOWN_TIERS } from '../data/town.js';
import { EXOTIC_ITEMS } from '../data/exploration.js';
import { itemCount } from './Exploration.js';
import { DECOR_TYPES } from '../data/townDecor.js';
import { royalGranted } from './Renown.js';
import { bagCount, takeFromBag, putInBag } from './StallBag.js'; // (54.1)
import { STALL_TEXT } from '../data/stall.js';
import { engineOn } from './Engines.js';
import { genitive } from '../utils/turkish.js';
import { PARCEL_TEXT } from '../data/parcels.js';
import { CLEARING_TEXT } from '../data/clearing.js';
import { clearingInfo, clearingNote } from './Clearing.js';
import { MOVE_TEXT } from '../data/moving.js';
import { moveCost, moveBlock } from './Moving.js';
import { missingText, paidUpgradeCost, upgradeSpecFor, completedUpgradeCost } from './UpgradeCost.js'; // (43.1)
import { HEARTH_MONUMENT_TEXT } from '../data/hearthMonument.js'; // (45.2, Bölüm 5)
import { monumentBlock, monumentCost, eligibleHearths, hearthMaxGen } from './HearthMonument.js'; // (45.2, Bölüm 5)

export const DEMOLISH_REFUND = 0.5;
const LOCKED_REASON = PARCEL_TEXT.locked; // (34.1) kilitli parsel

export class ConstructionSystem {
  /**
   * @param {import('../core/Game.js').Game} game
   * @param {import('../world/World.js').World} world
   * @param {import('./EconomySystem.js').EconomySystem} economy
   * @param {import('./JobSystem.js').JobSystem} jobs
   * @param {{ groundAt?: (x: number, y: number) => string|null, baseTileAt?: (x: number, y: number) => string|null }} options
   *   groundAt: harita üretildiğinde o karoda olan doğal zemin (yol kaldırılınca biyom geri gelsin)
   *   baseTileAt: (18. aşama) harita üretildiğinde o karoda olan zemin (oyuncunun döşediği zemin kaldırılınca geri gelir)
   */
  constructor(game, world, economy, jobs, { groundAt = null, baseTileAt = null } = {}) {
    this.events = game.events;
    this.world = world;
    this.economy = economy;
    this.jobs = jobs;
    this.groundAt = groundAt;
    this.baseTileAt = baseTileAt;
    const offJob = game.events.on('job:completed', ({ job }) => {
      if (job.type !== 'build') return;
      const building = this.world.getBuilding(job.buildingId);
      if (job.project) this.completeProject(building);
      else this.complete(building);
    });
    // (34.4) Taşınan yapı (aynı nesne) başka yolla kaybolursa (yangın, yıkım) yeni yerdeki şantiye de iptal olur, bedel döner
    const offRemoved = game.events.on('building:removed', (building) => {
      if (building?.move && !building.moveFor) this.dropMoveSite(building);
    });
    this.unsubscribers = [offJob, offRemoved];
  }

  destroy() {
    this.unsubscribers.forEach((off) => off());
  }

  /** Fare bir karonun üzerindeyken binanın sol üst karosu (fare ayak izinin ortasında kalsın). */
  anchorFor(type, tileX, tileY) {
    const def = BUILDINGS[type];
    if (!def) return { x: tileX, y: tileY };
    return { x: tileX - Math.floor((def.size.w - 1) / 2), y: tileY - Math.floor((def.size.h - 1) / 2) };
  }

  /**
   * (30.1) Konumdan bağımsız kurulamama nedeni (tek olabilen yapı, kasaba seviyesi, nüfus, Altın Çağ, Kraliyet Beratı, ganimet) ya da
   * null. checkPlacement bunu ilk sırada söyler; uygun karo boyaması bu nedenlerde hiç tarama yapmaz.
   */
  /** (45.2, Bölüm 5) Yapının kuruluş bedeli (Ocak Çeşmesi kasabadaki anıtlara göre ölçeklenir). */
  costFor(type) {
    return type === 'hearthMonument' ? monumentCost(this.world.state) : (BUILDINGS[type]?.cost ?? {});
  }

  globalBlock(type) {
    const def = BUILDINGS[type];
    // Kasabada tek olabilen yapı (anıt) zaten varsa önce bu söylenir
    // (31. aşama) Kasaba Süsleri şalteri kapalıyken bu yapılar kurulamaz
    if (DECOR_TYPES.includes(type) && !engineOn('townDecor')) return 'Bu yapı bu sürümde kapalı';
    if (type === 'courthouse' && !engineOn('court')) return 'Bu yapı bu sürümde kapalı'; // (32.2)
    if (type === 'university' && !engineOn('university')) return 'Bu yapı bu sürümde kapalı'; // (32.4)
    if (BUILDINGS[type]?.clubHouse && !engineOn('clubs')) return 'Bu yapı bu sürümde kapalı'; // (32.5) hobi evleri
    // (32.3) Kraliyet Lütfu: şalter kapalıyken ya da lütuf gelmeden kurulamaz (menüde de görünmez)
    if (def.royalGrant && !royalGranted(this.world.state, type)) return engineOn('renown') ? 'Bu yapı yalnızca bir Kraliyet Lütfu ile açılır' : 'Bu yapı bu sürümde kapalı';
    let reason = def.unique && this.world.getBuildingsOfType(type).length > 0 ? `Kasabada yalnızca bir ${def.name} olabilir` : null;
    // Kasaba seviyesiyle açılan yapılar (değirmen: Köy, belediye: Kasaba) önce bunu söyler
    if (!reason && def.requiresTier && (this.world.state.town?.tier ?? 1) < def.requiresTier) {
      reason = `${TOWN_TIERS[def.requiresTier - 1].name} seviyesine ulaşınca açılır`;
    }
    if (!reason && type === 'hearthMonument') reason = monumentBlock(this.world.state);
    // (20. aşama) Nüfusla açılan yapılar (Ulu Saat Kulesi: 20 sakin); Altın Çağ'la açılan prestij yapıları
    if (!reason && def.requiresPopulation && this.world.state.characters.length < def.requiresPopulation) {
      reason = `Kasaba ${def.requiresPopulation} sakine ulaşınca açılır (şu an ${this.world.state.characters.length})`;
    }
    if (!reason && def.requiresGoldenAge && !isGoldenAge(this.world.state)) reason = "Ulu Saat Kulesi tamamlanıp Altın Çağ başlayınca açılır";
    // (22. aşama) Kraliyet Beratı'yla açılan anıt (Kraliyet Fermanı ödülü)
    if (!reason && def.requiresRoyalRight && !this.world.state.crown?.statueRight) reason = 'Bir Kraliyet Fermanı ödülü olarak Kraliyet Beratı alınınca açılır';
    // (16. aşama) Seferden gelen egzotik ganimetle dikilen yapılar (üzüm asması, kadim meşale)
    if (!reason && def.item && itemCount(this.world.state, def.item) < 1) {
      reason = `Önce bir keşif seferinden ${EXOTIC_ITEMS[def.item].name} getirilmeli`;
    }
    // (54.1) Şenlik tezgâhından alınan süs: elde kalan adet kadar kurulur
    if (!reason && def.stallItem && bagCount(this.world.state, type) < 1) reason = STALL_TEXT.noItem;
    return reason;
  }

  /**
   * Bir yapının (sol üst köşesi tileX, tileY) buraya kurulup kurulamayacağı.
   * Dönüş: { ok, reason, footprint: [{x,y}], doors: [{x,y}], orientation? }
   */
  checkPlacement(type, tileX, tileY, { roads: removeRoads = false, moving = null, hearthId = null } = {}) {
    const def = BUILDINGS[type];
    const map = this.world.map;
    const allowed = def.allowedTiles ?? GROUND_TILES;
    const footprint = [];
    // Kasabada tek olabilen yapı, kasaba seviyesi, nüfus, Altın Çağ, Kraliyet Beratı, ganimet: konumdan bağımsız nedenler önce söylenir
    // (34.4) Taşınan yapı zaten kasabada: bu konumdan bağımsız kurallar uygulanmaz; yapının kendi eski yeri engel sayılmaz
    let reason = moving ? moveBlock(moving) : this.globalBlock(type);
    if (!reason && !moving && type === 'hearthMonument' && hearthId !== null) {
      reason = monumentBlock(this.world.state, hearthId);
    }
    if (!reason && moving && moving.tileX === tileX && moving.tileY === tileY) reason = MOVE_TEXT.same;
    const ownId = moving ? moving.id : 0;
    let orientation = 'right';
    const roads = []; // (34.3) üstüne kurulursa sökülecek yol karoları (yalnızca removeRoads: oyuncunun yerleşim aracı)

    for (let y = tileY; y < tileY + def.size.h; y++) {
      for (let x = tileX; x < tileX + def.size.w; x++) {
        footprint.push({ x, y });
        if (reason) continue;
        if (!map.inBounds(x, y)) reason = 'Harita dışına taşıyor';
        else if (!map.isOpen(x, y)) reason = LOCKED_REASON; // (34.1)
        else if (map.getOccupant(x, y) !== 0 && map.getOccupant(x, y) !== ownId) reason = 'Başka bir yapının üstüne kurulamaz';
        else if (!allowed.includes(map.get(x, y)) && !(removeRoads && this.removableRoad(def, x, y))) reason = `${TILE_TYPES[map.get(x, y)].name} üzerine kurulamaz`;
        else {
          if (!allowed.includes(map.get(x, y))) roads.push({ x, y }); // (34.3) yol üstüne inşa: onaylanınca sökülür
          // (34.3) Ağaç ve kaya engel değil: şantiye kurulur, içindekiler öncelikli toplanır. Fırçayla dizilen süslerde eski kural sürer.
          const object = map.getObject(x, y);
          if (object && !OBJECT_TYPES[object].clearable && (def.brush || !this.world.hasHarvestable(x, y))) reason = `Önce ${OBJECT_TYPES[object].name.toLowerCase()} temizlenmeli`;
        }
      }
    }
    const clears = clearingInfo(map, footprint);

    // Yakınında kaya gibi doğal nesneler isteyen yapılar (taş ocağı, demir madeni)
    if (!reason && def.requires) reason = this.checkRequirements(def, tileX, tileY, footprint);
    // Önce başka bir yapı gerektirenler (pazar yeri -> kiler)
    if (!reason && def.requiresBuilding && this.world.getCompleted(def.requiresBuilding.type).length === 0) {
      reason = def.requiresBuilding.reason;
    }
    // Asma: bir Sebze Bahçesi'nin ya da Ahşap Çardak'ın hemen yanına dikilir
    if (!reason && def.placement === 'nearGarden' && !this.touchesAny(tileX, tileY, def.size, ['garden', 'gazebo'])) {
      reason = 'Sebze Bahçesi ya da Ahşap Çardak kenarına dikilmeli';
    }

    // (24.3) Ticaret İskelesi / Kervan Konağı: ayak izinin bir kenarı suya ya da yola değmeli
    if (!reason && def.placement === 'tradeSite' && !this.touchesTile(tileX, tileY, def.size, ['water', 'path', 'cobble', 'plaza', 'bridge'])) {
      reason = 'Nehir kıyısına (iskele) ya da bir yolun kenarına (kervan konağı) kurulmalı';
    }
    // İskele: bir sütun kum, yanındaki sütun su olmalı; su yönü belirler
    if (!reason && def.placement === 'shore') {
      orientation = this.shoreOrientation(tileX, tileY) ?? null;
      if (!orientation) {
        reason = 'Nehir kıyısına, kumla suyun birleştiği yere kurulmalı';
        orientation = 'right';
      }
    }
    // Liman (12. aşama): kara yanı kum, kalanı su; suyun ötesinde teknelerin geçeceği açık bir su şeridi olmalı
    if (!reason && def.placement === 'harbor') {
      orientation = this.shoreOrientation(tileX, tileY, def.size.w) ?? null;
      if (!orientation) {
        reason = 'Nehir kıyısına kurulmalı: bir sütun kum, iki sütun su';
        orientation = 'right';
      } else {
        const channelX = orientation === 'right' ? tileX + def.size.w : tileX - 1;
        const open = [tileY, tileY + 1].every((y) => map.get(channelX, y) === 'water' && map.getOccupant(channelX, y) === 0);
        if (!open) reason = 'Limanın önünde teknelerin yanaşacağı açık su kalmalı (nehrin tamamını kapatma)';
      }
    }

    // Kapı / çalışma noktası yürünebilir ve yapı kurulduktan SONRA da kasabaya bağlı olmalı (önü yalnızca
    // kendi ayak izinin içinden bağlanan yapı kendi girişini koparmasın). Ulaşılabilirlik bir kez hesaplanır.
    const doors = accessTiles(type, tileX, tileY, orientation);
    let after = null;
    // Altından geçilebilen yapı (kemer) yolu kapatmaz
    const reachableAfter = () => (after ??= this.world.reachabilityWithout(def.walkable ? [] : footprint));
    const approachable = (x, y) => map.isWalkable(x, y) && map.inBounds(x, y) && reachableAfter()[map.index(x, y)] === 1;
    if (!reason && def.doorTiles && !doors.every((d) => approachable(d.x, d.y))) {
      reason = 'Kapının önü yola bağlı ve açık olmalı';
    }
    const roadCut = (name) => (roads.length > 0 ? CLEARING_TEXT.roadCutDoor(genitive(name)) : null);
    // Şantiyede herkes yapının çevresinde çalıştığı için çevresine ulaşılabilmesi her yapıda şarttır
    if (!reason && !def.doorTiles && !doors.some((d) => approachable(d.x, d.y))) {
      reason = def.spots === 'front' ? 'Önü açık ve yola bağlı olmalı' : def.spots === 'pier' ? 'Kıyıya ulaşılamıyor' : 'Çevresine ulaşılamıyor';
    }
    // Başka bir yapının kapısını ya da çalışma yerini kapatmasın (altından geçilebilen kemer kapatmaz)
    if (!reason && !def.walkable) {
      const covered = new Set(footprint.map((t) => `${t.x},${t.y}`));
      const blocked = this.world.buildings.find(
        (b) => hasAccessRule(BUILDINGS[b.type]) &&
          accessTiles(b.type, b.tileX, b.tileY, b.orientation).some((t) => covered.has(`${t.x},${t.y}`))
      );
      if (blocked) reason = roadCut(blocked.name) ?? `${blocked.name} girişinin önüne kurulamaz`;
    }
    // Başka bir yapıyı (ve onun önündeki yolu) kasabadan tamamen koparıp kapalı bir cepte bırakmasın
    if (!reason) {
      const isolated = this.world.wouldIsolate(footprint, reachableAfter());
      if (isolated) reason = roadCut(isolated.name) ?? `${isolated.name} kasabadan kopar: aradaki geçidi kapatma`;
    }
    // (29.2b) Yakındaki bir şantiyenin ya da iş yerinin SON açık çalışma karosunu kapatmasın (iş sonsuza dek beklemesin)
    if (!reason && !def.walkable) {
      const starved = this.wouldStarveWork(footprint, reachableAfter());
      if (starved) reason = `${starved.name} ${starved.underConstruction ? 'şantiyesinin' : 'iş yerinin'} son çalışma yerini kapatır: etrafında bir karo açık bırak`;
    }
    const price = moving ? moveCost(type) : this.costFor(type); // (34.4, 45.2) taşıma: yarım bedel; Ocak Çeşmesi: artan bedel
    if (!reason && !this.economy.canAfford(price)) {
      reason = this.economy.shortfall(price);
    }
    const note = reason ? '' : [clearingNote(clears), roads.length ? CLEARING_TEXT.roads(roads.length) : ''].filter(Boolean).join(' · ');
    return { ok: !reason, reason, footprint, doors, orientation, clears, roads: reason ? [] : roads, note };
  }

  /**
   * (34.3) Bu karodaki yol yeni yapının altında sökülebilir mi? Toprak patika, parke ve taş plaka (sökülebilenler: tileAfterRemoval)
   * sökülür; köprü ve meydan (haritanın merkez plazası) sökülmez. Yalnızca zemin kısıtı olmayan, fırçasız yapılar yol üstüne kurulur.
   */
  removableRoad(def, x, y) {
    if (def.allowedTiles || def.brush) return false;
    const tile = this.world.map.get(x, y);
    if (tile !== 'path' && tile !== 'cobble' && tile !== 'plaza') return false;
    const { plaza } = this.world.landmarks;
    if (plaza && x >= plaza.x && x < plaza.x + plaza.w && y >= plaza.y && y < plaza.y + plaza.h) return false;
    return this.tileAfterRemoval(x, y) !== null;
  }

  /**
   * (29.2b) Bu ayak izi kurulursa çalışma noktası (halka / kapı önü / ön cephe) bugün var ama kurulunca SIFIRA inecek yakın bir
   * şantiye ya da iş yeri var mı? İlkini döndürür (yoksa null). Yalnızca ayak izine iki karo yakın yapılara bakılır.
   */
  wouldStarveWork(footprint, after) {
    const map = this.world.map;
    const covered = new Set(footprint.map((t) => map.index(t.x, t.y)));
    const xs = footprint.map((t) => t.x);
    const ys = footprint.map((t) => t.y);
    const [x0, x1, y0, y1] = [Math.min(...xs) - 2, Math.max(...xs) + 2, Math.min(...ys) - 2, Math.max(...ys) + 2];
    const usableNow = (x, y) => map.inBounds(x, y) && map.isWalkable(x, y) && this.world.isReachable(x, y);
    const usableAfter = (x, y) => map.inBounds(x, y) && map.isWalkable(x, y) && !covered.has(map.index(x, y)) && after[map.index(x, y)] === 1;
    for (const b of this.world.buildings) {
      const { w, h } = BUILDINGS[b.type].size;
      if (b.tileX + w - 1 < x0 || b.tileX > x1 || b.tileY + h - 1 < y0 || b.tileY > y1) continue;
      if (!b.underConstruction && !b.workerSlots) continue; // yalnızca şantiye ve iş yerleri
      // Yalnızca doğrudan (1 karolu) çalışma noktalarına bakılır: iki karo uzaktan çalışma yedeği (World.getSpots) kuralı gevşetmez
      if (this.world.computeSpots(b, usableNow).length === 0) continue; // zaten kapalıysa bu yapının suçu değil
      if (this.world.computeSpots(b, usableAfter).length === 0) return b;
    }
    return null;
  }

  /**
   * Yakında yeterince kaya / çakıl var mı? Yoksa gerekçe metni döner. requires.biome verilmişse ayak izinin
   * en az min karosu o biyomdaysa (demir madeni: kayalık tepe) yakında nesne aranmaz.
   */
  checkRequirements(def, tileX, tileY, footprint = []) {
    const { nearObjects, radius, min, reason, biome } = def.requires;
    if (biome) {
      let tiles = 0;
      for (let y = tileY; y < tileY + def.size.h; y++) {
        for (let x = tileX; x < tileX + def.size.w; x++) if (this.world.map.get(x, y) === biome.tile) tiles++;
      }
      if (tiles >= biome.min) return null;
    }
    const cx = tileX + Math.floor(def.size.w / 2);
    const cy = tileY + Math.floor(def.size.h / 2);
    let count = 0;
    const covered = new Set(footprint.map((t) => `${t.x},${t.y}`)); // (34.3) ayak izindeki kayalar alan açılırken yok olur: sayılmaz
    for (let y = cy - radius; y <= cy + radius; y++) {
      for (let x = cx - radius; x <= cx + radius; x++) {
        if (nearObjects.includes(this.world.map.getObject(x, y)) && !covered.has(`${x},${y}`)) count++;
      }
    }
    return count >= min ? null : reason;
  }

  /**
   * 2x2 iskele ayak izi için su yönü: sol sütun kum + sağ sütun su ise 'right', tersi ise 'left'.
   * Her iki satırın da aynı olması gerekir. Uygun değilse null.
   */
  shoreOrientation(tileX, tileY, width = 2) {
    const map = this.world.map;
    const column = (x) => [map.get(x, tileY), map.get(x, tileY + 1)];
    const all = (tiles, type) => tiles.every((t) => t === type);
    const columns = Array.from({ length: width }, (_, i) => column(tileX + i));
    // 'right': sol sütun kum, diğerleri su; 'left': sağ sütun kum, diğerleri su
    if (all(columns[0], 'sand') && columns.slice(1).every((c) => all(c, 'water'))) return 'right';
    if (all(columns[width - 1], 'sand') && columns.slice(0, -1).every((c) => all(c, 'water'))) return 'left';
    return null;
  }

  /** (24.3) Ayak izinin dört yanındaki karolardan biri verilen zeminlerden mi (çaprazlar hariç)? */
  touchesTile(tileX, tileY, size, tiles) {
    const map = this.world.map;
    const around = [];
    for (let x = tileX; x < tileX + size.w; x++) around.push([x, tileY - 1], [x, tileY + size.h]);
    for (let y = tileY; y < tileY + size.h; y++) around.push([tileX - 1, y], [tileX + size.w, y]);
    return around.some(([x, y]) => map.inBounds(x, y) && tiles.includes(map.get(x, y)));
  }

  /** Ayak izi, verilen türlerden bir yapıya (şantiye dahil) bitişik mi (çaprazlar dahil)? */
  touchesAny(tileX, tileY, size, types) {
    return this.world.buildings.some((b) => {
      if (!types.includes(b.type)) return false;
      const { w, h } = b.definition.size;
      const dx = Math.max(b.tileX - (tileX + size.w - 1), 0, tileX - (b.tileX + w - 1));
      const dy = Math.max(b.tileY - (tileY + size.h - 1), 0, tileY - (b.tileY + h - 1));
      return Math.max(dx, dy) === 1;
    });
  }

  /** Şantiye kurar. quiet: (18. aşama fırçası) bildirim çıkmaz. Dönüş: { ok, reason, building } */
  placeSite(type, tileX, tileY, { quiet = false, roads = false, hearthId = null } = {}) {
    let resolvedHearth = null;
    if (type === 'hearthMonument') {
      const eligible = eligibleHearths(this.world.state);
      resolvedHearth = hearthId !== null && hearthId !== undefined ? eligible.find((h) => h.id === hearthId) ?? null : eligible[0] ?? null;
    }
    const check = this.checkPlacement(type, tileX, tileY, {
      roads,
      ...(type === 'hearthMonument' && hearthId !== null && hearthId !== undefined ? { hearthId } : {}),
    });
    if (!check.ok) return check;
    const def = BUILDINGS[type];
    const cost = this.costFor(type);
    this.economy.spend(cost);
    const refund = this.removeRoads(check.roads);
    if (def.item) this.world.state.exploration.items[def.item] -= 1; // (16. aşama) egzotik ganimet harcanır

    const cabins = this.world.getBuildingsOfType('cabin').length;
    // tone: kulübede çatı rengi, çiçek tarhında renk düzeni; yapı sayısına göre dönüşür
    const tone = type === 'flowerBed' ? this.world.getBuildingsOfType('flowerBed').length : def.stallItem ? takeFromBag(this.world.state, type) : cabins; // (54.1) tezgâh süsünün yılı
    // (18. aşama) Mahalle tabelası önerilen bir sokak adıyla dikilir (oyuncu panelden değiştirir)
    const label = type === 'signpost' ? this.suggestStreetName() : null;
    const building = new Building({
      type,
      tileX,
      tileY,
      tone,
      orientation: check.orientation,
      underConstruction: true,
      label,
      ...(type === 'hearthMonument' && resolvedHearth
        ? { hearthId: resolvedHearth.id, hearthName: resolvedHearth.name, paidCost: { ...cost } }
        : {}),
    });
    this.world.addBuilding(building);
    this.jobs.createBuildJob(building);
    // (34.3) Ayak izindeki ağaç ve kayalar için öncelikli toplama işleri açılır; temizlenince inşaat başlar
    const cleared = this.jobs.designateSite(building, check.clears.tiles);
    this.events.emit('world:blocked', { tiles: check.footprint });
    this.events.emit('building:placed', { building });
    if (!quiet) this.events.emit('toast', { text: `Şantiye kuruldu: ${building.name} (${formatCost(cost)})`, tone: 'info', icon: 'hammer' });
    if (!quiet && cleared > 0) this.events.emit('toast', { text: CLEARING_TEXT.toastClearing(cleared), tone: 'info', icon: 'axe' });
    if (!quiet && check.roads.length > 0) {
      const back = Object.keys(refund).length ? ` (iade: ${formatCost(refund)})` : '';
      this.events.emit('toast', { text: `${CLEARING_TEXT.toastRoads(check.roads.length)}${back}`, tone: 'info', icon: 'demolish' });
    }
    return { ok: true, building, cleared, roads: check.roads.length, refund };
  }

  /** (34.3) Yol üstüne inşa: alttaki yol karoları sökülür, iade yıkımdaki oranla (küsurat birikir). Dönüş: depoya dönen { kaynak: adet }. */
  removeRoads(roads) {
    const refund = {};
    for (const { x, y } of roads) {
      const tile = this.world.map.get(x, y);
      const removed = this.tileAfterRemoval(x, y);
      for (const [r, v] of Object.entries(this.refundFractional(this.tileRefund(x, y)))) refund[r] = (refund[r] ?? 0) + v;
      this.world.map.set(x, y, removed);
      this.events.emit('terrain:painted', { x, y, type: null, tile: removed, removed: tile });
    }
    return refund;
  }

  // ---------------------------------------------------------------------------
  // (34.4) Yapı taşıma
  // ---------------------------------------------------------------------------

  /** Yapı taşınabilir mi? Taşınamıyorsa nedeni, taşınabiliyorsa null (panel düğmesi ve araç bunu kullanır). */
  moveBlocker(building) {
    return moveBlock(building);
  }

  /** Yapının (sol üst köşesi tileX, tileY olacak şekilde) buraya taşınıp taşınamayacağı: inşa önizlemesiyle aynı kurallar. */
  checkMove(building, tileX, tileY, { roads = false } = {}) {
    return this.checkPlacement(building.type, tileX, tileY, { roads, moving: building });
  }

  /**
   * Taşıma başlatır: bedelin yarısı peşin ödenir, yeni yerde "Taşınıyor" şantiyesi kurulur; eski yapı yerinde çalışmaya devam eder.
   * Dönüş: { ok, reason, building: şantiye, cost }
   */
  startMove(building, tileX, tileY, { quiet = false, roads = false } = {}) {
    if (!building) return { ok: false, reason: 'Yapı bulunamadı' };
    const check = this.checkMove(building, tileX, tileY, { roads });
    if (!check.ok) return check;
    const cost = moveCost(building.type);
    if (!this.economy.spend(cost)) return { ok: false, reason: this.economy.shortfall(cost) };
    const refund = this.removeRoads(check.roads);
    const site = new Building({ type: building.type, tileX, tileY, tone: building.tone, orientation: check.orientation, underConstruction: true, moveFor: building.id, moveCost: cost });
    this.world.addBuilding(site);
    building.move = { siteId: site.id };
    this.jobs.createBuildJob(site);
    const cleared = this.jobs.designateSite(site, check.clears.tiles);
    this.events.emit('world:blocked', { tiles: check.footprint });
    this.events.emit('building:placed', { building: site });
    if (!quiet) {
      this.events.emit('toast', { text: MOVE_TEXT.placed(building.name, formatCost(cost)), tone: 'info', icon: 'hammer' });
      if (cleared > 0) this.events.emit('toast', { text: CLEARING_TEXT.toastClearing(cleared), tone: 'info', icon: 'axe' });
      if (check.roads.length > 0) this.events.emit('toast', { text: CLEARING_TEXT.toastRoads(check.roads.length), tone: 'info', icon: 'demolish' });
    }
    return { ok: true, building: site, original: building, cost, cleared, roads: check.roads.length, refund };
  }

  /** Bu yapının yeni yerdeki taşıma şantiyesi (yoksa null). */
  moveSiteOf(building) {
    return building?.move ? this.world.getBuilding(building.move.siteId) : null;
  }

  /** Taşıma iptali: şantiye kalkar, bedel yıkım iadesi oranında döner, eski yapı yerinde kalır. Dönüş: { ok, refund } */
  cancelMove(building, { quiet = false } = {}) {
    const site = this.moveSiteOf(building);
    if (!site) {
      if (building) building.move = null;
      return { ok: false, reason: 'Taşınan yapı yok' };
    }
    const result = this.demolish(site, { quiet });
    return { ...result, ok: true };
  }

  /** (34.4) Taşınan yapı kayboldu (yıkıldı / yandı): bekleyen taşıma şantiyesi iptal edilir, bedel iade edilir. */
  dropMoveSite(original) {
    const site = this.moveSiteOf(original);
    original.move = null;
    if (site) this.demolish(site, { quiet: true });
  }

  /**
   * Taşıma şantiyesi bitti: AYNI yapı nesnesi yeni yere geçer (kimlik, içindekiler, çalışanlar, sabitlenmiş işçiler, sakinlerin evi, stoklar,
   * seviye, süs verisi, kulüp, sayaçlar korunur). Eski ayak izi boşalır, içerideki sakinler yeni kapıya alınır, o yapıya giden işler
   * yeniden planlanır ('building:moved' olayını BehaviorSystem ve JobSystem dinler).
   */
  completeMove(site) {
    const original = this.world.getBuilding(site.moveFor);
    this.jobs.cancelForBuilding(site.id);
    const { tileX, tileY, orientation } = site;
    this.world.removeBuilding(site);
    this.events.emit('building:removed', site);
    if (!original) return; // asıl yapı yok (bozuk kayıt): şantiye sessizce kalkar
    const from = { tileX: original.tileX, tileY: original.tileY, orientation: original.orientation };
    original.move = null;
    this.world.relocateBuilding(original, tileX, tileY, orientation);
    // İçerideki sakinler yeni kapıya alınır (içeridekiler gizli: konumları yeni kapı noktası)
    for (const id of original.occupants) {
      const c = this.world.getCharacter(id);
      if (!c) continue;
      c.x = original.entrancePoint.x;
      c.y = original.entrancePoint.y;
      c.clearPath();
    }
    for (const job of this.jobs.jobs) if (job.buildingId === original.id) Object.assign(job, { x: tileX, y: tileY }); // o yapıya giden işler yeni yerde
    original.visitor = null; // (24.3) yanaşmış gemi / kervan yeni yerde yeniden yanaşır
    this.world.invalidateSpots(original);
    this.events.emit('world:blocked', { tiles: [] });
    this.events.emit('building:moved', { building: original, from });
    this.events.emit('toast', { text: MOVE_TEXT.done(original.name), tone: 'success', icon: 'hammer' });
  }

  /** Kasabada henüz kullanılmayan ilk sokak adı (hepsi kullanıldıysa numaralı). */
  suggestStreetName() {
    const used = new Set(this.world.getBuildingsOfType('signpost').map((b) => b.label));
    const free = STREET_NAMES.find((n) => !used.has(n));
    return free ?? `${STREET_NAMES[used.size % STREET_NAMES.length]} ${Math.floor(used.size / STREET_NAMES.length) + 1}`;
  }

  /** Yol / köprü döşenebilir mi? */
  checkPaint(type, x, y) {
    const def = TILE_BUILDS[type];
    const map = this.world.map;
    if (!map.inBounds(x, y)) return { ok: false, reason: 'Harita dışı' };
    if (!map.isOpen(x, y)) return { ok: false, reason: LOCKED_REASON }; // (34.1)
    const tile = map.get(x, y);
    if (tile === def.result) return { ok: false, reason: `Zaten ${def.name.toLowerCase()}`, already: true };
    if (map.getOccupant(x, y) !== 0) return { ok: false, reason: 'Yapının üstüne döşenemez' };
    if (!def.allowedTiles.includes(tile)) return { ok: false, reason: `${TILE_TYPES[tile].name} üzerine döşenemez` };
    const object = map.getObject(x, y);
    if (object && !OBJECT_TYPES[object].clearable) return { ok: false, reason: `Önce ${OBJECT_TYPES[object].name.toLowerCase()} temizlenmeli` };
    if (!this.economy.canAfford(def.cost)) return { ok: false, reason: this.economy.shortfall(def.cost) };
    return { ok: true };
  }

  /** Zemini anında döşer. Ulaşılabilirlik güncellemesini çağıran (fırça bitince) yapar. */
  paintTile(type, x, y) {
    const check = this.checkPaint(type, x, y);
    if (!check.ok) return check;
    const def = TILE_BUILDS[type];
    this.economy.spend(def.cost);
    this.world.map.setObject(x, y, null);
    this.world.map.set(x, y, def.result);
    if (def.result === 'bridge') assignBridgeVariants(this.world.map);
    this.events.emit('terrain:painted', { x, y, type, tile: def.result });
    return { ok: true };
  }

  /** (30.1) Yapıyı yıkınca depoya dönecek miktar ({ kaynak: adet }): demolish() ile aynı hesap (yükseltme maliyetinin yarısı dahil). */
  demolishRefund(building) {
    const def = BUILDINGS[building.type];
    const out = {};
    if (building.moveFor !== null) {
      // (34.4) Taşıma şantiyesi: ödenen taşıma bedeli yıkım iadesi oranıyla döner
      for (const [r, v] of Object.entries(building.moveCost ?? {})) {
        const n = Math.floor(v * (building.buildProgress === 0 ? 1 : DEMOLISH_REFUND));
        if (n > 0) out[r] = n;
      }
      return out;
    }
    const add = (cost, ratio) => {
      for (const [r, v] of Object.entries(cost ?? {})) {
        const n = Math.floor(v * ratio);
        if (n > 0) out[r] = (out[r] ?? 0) + n;
      }
    };
    add(building.paidCost ?? def.cost, building.underConstruction && building.buildProgress === 0 ? 1 : DEMOLISH_REFUND);
    if (building.project?.kind === 'upgrade') add(paidUpgradeCost(building), DEMOLISH_REFUND); // (43.1) eski kayıtta ödenmemiş demir / yün iade edilmez
    else if (def.upgrade && building.upgraded) add(completedUpgradeCost(building), DEMOLISH_REFUND); // (43.1) ödeme kaydı yok: eski odun / taş bedeli
    return out;
  }

  /** Bu karoda yıkılabilecek bir şey var mı (önizleme için)? */
  describeDemolish(x, y) {
    const building = this.world.getBuilding(this.world.map.getOccupant(x, y));
    if (building) {
      const reason = this.demolishBlocker(building);
      return { ok: !reason, reason: reason ?? `${building.moveFor !== null ? 'Taşımayı iptal et' : building.underConstruction ? 'Şantiyeyi iptal et' : 'Yık'}: ${building.name}`, building };
    }
    const tile = this.world.map.get(x, y);
    const removed = this.tileAfterRemoval(x, y);
    if (removed) {
      if (this.world.charactersOnTile(x, y).length > 0) return { ok: false, reason: 'Üzerinde biri var' };
      const refund = this.tileRefund(x, y);
      const back = Object.keys(refund).length ? ` (%50 iade: ${formatCost(refund)})` : '';
      return { ok: true, reason: `Kaldır: ${TILE_TYPES[tile].name}${back}`, tile };
    }
    return { ok: false, reason: 'Burada yıkılacak bir şey yok' };
  }

  /**
   * (18. aşama) Kaldırılınca karonun döneceği zemin ya da null (kaldırılacak bir şey yok). Oyuncunun döşediği zemin
   * harita üretildiğindeki hâline döner (taş plakanın altından patika ya da çimen); haritayla gelen yollar eski
   * kurala göre bir alt kademeye iner (parke -> patika -> doğal zemin, köprü -> su).
   */
  tileAfterRemoval(x, y) {
    const tile = this.world.map.get(x, y);
    const base = this.baseTileAt?.(x, y) ?? null;
    if (base && base !== tile && TILE_BUILD_BY_RESULT[tile]) return base;
    if (!TILE_REMOVAL[tile]) return null;
    return TILE_REMOVAL[tile] === 'grass' ? this.groundAt?.(x, y) ?? 'grass' : TILE_REMOVAL[tile];
  }

  /** (18. aşama) Oyuncunun döşediği zemin kaldırılınca harcananın yarısı: { kaynak: miktar (küsuratlı) } */
  tileRefund(x, y) {
    const tile = this.world.map.get(x, y);
    const base = this.baseTileAt?.(x, y) ?? null;
    const build = TILE_BUILDS[TILE_BUILD_BY_RESULT[tile]];
    if (!build || base === tile) return {};
    return Object.fromEntries(Object.entries(build.cost).map(([r, v]) => [r, v * DEMOLISH_REFUND]));
  }

  /** Küsuratlı iadeyi biriktirir; birikim bir birimi geçince depoya ekler (iki karo patika = 1 odun). */
  refundFractional(cost) {
    const credit = (this.world.state.landscape ??= { refundCredit: {} }).refundCredit ??= {};
    const added = {};
    for (const [r, v] of Object.entries(cost)) {
      credit[r] = (credit[r] ?? 0) + v;
      const whole = Math.floor(credit[r] + 1e-9);
      if (whole > 0) {
        credit[r] -= whole;
        this.economy.add(r, whole);
        added[r] = whole;
      }
      if (credit[r] < 1e-9) delete credit[r];
    }
    return added;
  }

  demolishBlocker(building) {
    // Yıkılamayan yapının (harika) şantiyesi yine de iptal edilebilir
    if (!BUILDINGS[building.type].demolishable && !building.underConstruction) return `${building.name} yıkılamaz`;
    const residents = this.world.getResidents(building);
    if (residents.length > 0) return `Bu evde ${residents.map((c) => c.name).join(' ve ')} yaşıyor`;
    if (building.occupants.size > 0) return 'İçeride biri var';
    return null;
  }

  /**
   * Yıkım aracı: yapıyı yıkar ya da yolu / köprüyü kaldırır. (18. aşama) options: { quiet: bildirim çıkmaz (fırça),
   * refresh: false ise ulaşılabilirlik fırça bitince bir kez yenilenir }. Dönüş: { ok, reason, kind, refund }
   */
  demolishAt(x, y, { quiet = false, refresh = true } = {}) {
    const check = this.describeDemolish(x, y);
    if (!check.ok) return check;
    const building = this.world.getBuilding(this.world.map.getOccupant(x, y));
    if (building) return { ...this.demolish(building, { quiet }), kind: 'building', building };

    const tile = this.world.map.get(x, y);
    const removed = this.tileAfterRemoval(x, y);
    const refund = this.refundFractional(this.tileRefund(x, y));
    this.world.map.set(x, y, removed);
    if (tile === 'bridge' || removed === 'bridge') assignBridgeVariants(this.world.map);
    if (refresh) this.world.refreshStaticData();
    this.events.emit('terrain:painted', { x, y, type: null, tile: removed, removed: tile });
    return { ok: true, kind: 'tile', tile, refund };
  }

  demolish(building, { quiet = false } = {}) {
    const def = BUILDINGS[building.type];
    const ratio = building.underConstruction && building.buildProgress === 0 ? 1 : DEMOLISH_REFUND;
    const name = building.name;
    // (34.4) Yıkılan yapı taşınıyorsa önce yeni yerdeki şantiyesi iptal edilir (bedeli iade olur)
    if (building.move && !building.moveFor) this.dropMoveSite(building);
    this.jobs.cancelForBuilding(building.id);
    this.world.removeBuilding(building);
    if (building.moveFor !== null) {
      // (34.4) Taşıma iptali: ödenen taşıma bedeli döner, eski yapı yerinde kalır ve taşıma kaydı silinir
      const paid = building.moveCost ?? {};
      this.economy.refund(paid, ratio);
      const original = this.world.getBuilding(building.moveFor);
      if (original) original.move = null;
      const back = {};
      for (const [r, v] of Object.entries(paid)) {
        const n = Math.floor(v * ratio);
        if (n > 0) back[r] = n;
      }
      this.events.emit('building:removed', building);
      if (!quiet) this.events.emit('toast', { text: MOVE_TEXT.cancelled(original?.name ?? name, Object.keys(back).length ? formatCost(back) : ''), tone: 'info', icon: 'demolish' });
      return { ok: true, ratio };
    }
    this.economy.refund(building.paidCost ?? def.cost, ratio);
    // (16. aşama) Asma / meşale sökülünce fide / meşale sandığa geri döner
    if (def.item) this.world.state.exploration.items[def.item] = (this.world.state.exploration.items[def.item] ?? 0) + 1;
    if (def.stallItem) putInBag(this.world.state, building.type, building.tone); // (54.1) sökülen süs elde kalır, yeniden kurulabilir
    // Yükseltilmiş ya da yükseltilmekte olan yapıda yükseltme maliyetinin de yarısı geri gelir
    if (building.project?.kind === 'upgrade') {
      const upgradeCost = paidUpgradeCost(building); // (43.1)
      if (upgradeCost) this.economy.refund(upgradeCost, DEMOLISH_REFUND);
    } else if (def.upgrade && building.upgraded) {
      this.economy.refund(completedUpgradeCost(building), DEMOLISH_REFUND); // (43.1)
    }
    this.events.emit('building:removed', building);
    if (!quiet) {
      this.events.emit('toast', {
        text: `${building.underConstruction ? 'Şantiye iptal edildi' : 'Yıkıldı'}: ${name} (%${Math.round(ratio * 100)} iade)`,
        tone: 'info',
        icon: 'demolish',
      });
    }
    return { ok: true, ratio };
  }

  /** İnşaat işi bitti: şantiye gerçek binaya dönüşür. */
  complete(building) {
    if (!building || !building.underConstruction) return;
    if (building.moveFor !== null) return this.completeMove(building); // (34.4) taşıma şantiyesi: yapı yeni yere geçer
    building.underConstruction = false;
    building.buildProgress = building.definition.buildWork;
    // (18. aşama) Süs fidanı dikildiği andan itibaren iki günde büyür
    if (building.definition.ornamentalTree) {
      building.plantedAt = this.world.state.totalMinutes;
      building.growth = 0;
    }
    if (building.type === 'hearthMonument') {
      building.builtDay = this.world.state.time.day;
    }
    // Çok aşamalı harika: şantiye ilk aşamaydı (Temel); sonraki aşamalar panelden başlatılır
    if (building.definition.wonder) building.wonderStage = 1;
    this.world.refreshStaticData();
    this.events.emit('building:completed', building);
    if (building.type === 'hearthMonument') {
      this.events.emit('hearthMonument:built', {
        building,
        hearthId: building.hearthId,
        hearthName: building.hearthName,
        gen: hearthMaxGen(this.world.state, building.hearthId),
        cost: building.paidCost ?? building.definition.cost,
      });
      this.events.emit('toast', { text: HEARTH_MONUMENT_TEXT.toast(building.name), tone: 'success', icon: 'sparkle' });
      return;
    }
    if (building.definition.wonder) {
      const [first, second] = building.definition.wonder.stages;
      this.events.emit('wonder:stageCompleted', { building, stage: first, index: 1 });
      this.events.emit('toast', { text: `${building.name}: ${first.name} atıldı! Sıradaki aşamayı (${second.name}) panelden başlatabilirsin.`, tone: 'success', icon: 'wonder' });
      return;
    }
    const extra = building.type === 'cabin' ? ' Yarın sabah yeni sakinler gelebilir.' : '';
    if (building.definition.brush) return; // (18. aşama) fırçayla dizilen çit, saksı ve fidanlar tek tek bildirilmez
    this.events.emit('toast', { text: `İnşaat tamamlandı: ${building.name}!${extra}`, tone: 'success', icon: 'hammer' });
  }

  // ---------------------------------------------------------------------------
  // Yükseltme (Seviye 2) ve harabe onarımı
  // ---------------------------------------------------------------------------

  /** Yapının sıradaki geliştirmesi: harabeyse onarım, yükseltilebiliyorsa yükseltme, yoksa null. */
  projectFor(building) {
    const def = BUILDINGS[building.type];
    if (building.ruined) return def.ruin ? { kind: 'repair', spec: def.ruin } : null;
    // Fırtınada / kurt saldırısında hasar gören yapı önce onarılır (11. aşama)
    // (23. aşama) Yangın / baskın hasarı %25 maliyet + kısa iş; fırtına hasarı eski kural
    if (building.damaged) return { kind: 'mend', spec: mendSpecFor(building) };
    // Çok aşamalı harika: sıradaki aşama (Gövde, Görkemli Kule)
    if (def.wonder && !building.wonderComplete) {
      const stage = def.wonder.stages[building.wonderStage];
      return { kind: 'stage', spec: { ...stage, buildWork: stage.work } };
    }
    if (def.upgrade && !building.upgraded) return { kind: 'upgrade', spec: upgradeSpecFor(building, this.world.state.buildings) }; // (43.1) ilk yükseltme zincirsiz
    return null;
  }

  /** Yükseltme / onarım başlatılabilir mi? Dönüş: { ok, reason, kind?, spec? } */
  checkProject(building) {
    if (!building) return { ok: false, reason: 'Yapı bulunamadı' };
    const next = this.projectFor(building);
    if (!next) return { ok: false, reason: building.upgraded ? 'Zaten Seviye 2' : 'Bu yapı geliştirilemez' };
    const { kind, spec } = next;
    let reason = null;
    if (building.underConstruction) reason = 'Önce inşaatı bitmeli';
    else if (building.project) reason = PROJECT_WORDS[kind].busy;
    else if (!this.hasReachableRing(building)) reason = 'Çevresine ulaşılamıyor: önce bir yol aç';
    else if (!this.economy.canAfford(spec.cost)) reason = kind === 'upgrade' ? missingText(spec.cost, this.world.state.resources) : this.economy.shortfall(spec.cost); // (43.1) "4 demir eksik"
    return { ok: !reason, reason, kind, spec };
  }

  /** İnşaatçıların duracağı halkada kasabaya bağlı en az bir karo var mı? */
  hasReachableRing(building) {
    const { w, h } = BUILDINGS[building.type].size;
    for (let y = building.tileY - 1; y <= building.tileY + h; y++) {
      for (let x = building.tileX - 1; x <= building.tileX + w; x++) {
        const inside = x >= building.tileX && x < building.tileX + w && y >= building.tileY && y < building.tileY + h;
        if (!inside && this.world.map.isWalkable(x, y) && this.world.isReachable(x, y)) return true;
      }
    }
    return false;
  }

  /** Yükseltmeyi ya da onarımı başlatır: maliyeti öder ve inşaat işi açar. Dönüş: { ok, reason } */
  startProject(building) {
    const check = this.checkProject(building);
    if (!check.ok) return check;
    const { kind, spec } = check;
    this.economy.spend(spec.cost);
    const before = building.name;
    building.project = { kind, progress: 0, work: spec.buildWork, paid: { ...spec.cost } }; // (36.1, NPC-02) ödenen bedel saklanır (isteğe bağlı alan)
    this.world.invalidateSpots(building);
    this.jobs.createProjectJob(building);
    this.events.emit('building:projectStarted', { building, kind });
    this.events.emit('toast', {
      text:
        kind === 'upgrade'
          ? `Yükseltme başladı: ${before} → ${spec.name} (${formatCost(spec.cost)})`
          : kind === 'stage'
            ? `${before}: ${spec.name} aşaması başladı (${formatCost(spec.cost)})`
            : `Onarım başladı: ${before} (${formatCost(spec.cost)})`,
      tone: 'info',
      icon: 'hammer',
    });
    return { ok: true };
  }

  /** Sürmekte olan yükseltmeyi / onarımı iptal eder (hiç çalışılmadıysa tamamı, yoksa yarısı iade). */
  cancelProject(building) {
    if (!building?.project) return { ok: false, reason: 'Sürmekte olan bir iş yok' };
    // (36.1, NPC-02) Ödenen bedel varsa onu iade et; eski kayıtta (paid yok) canlı hesapla; projectFor null ise iadesiz güvenle iptal et
    const cost = building.project.paid ?? (building.project.kind === 'upgrade' ? (this.projectFor(building) ? paidUpgradeCost(building) : null) : this.projectFor(building)?.spec?.cost ?? null); // (43.1) eski kayıtta (paid yok) 43.1 öncesi bedel; projectFor null ise iadesiz
    const ratio = building.project.progress === 0 ? 1 : DEMOLISH_REFUND;
    for (const job of [...this.jobs.jobs]) if (job.buildingId === building.id && job.project) this.jobs.cancel(job);
    building.project = null;
    this.world.invalidateSpots(building);
    if (cost) this.economy.refund(cost, ratio);
    this.events.emit('toast', {
      text: cost ? `İptal edildi: ${building.name} (%${Math.round(ratio * 100)} iade)` : `İptal edildi: ${building.name}`,
      tone: 'info',
      icon: 'demolish',
    });
    return { ok: true };
  }

  /** Yükseltme / onarım işi bitti. */
  completeProject(building) {
    if (!building?.project) return;
    const { kind } = building.project;
    const before = building.name;
    building.project = null;
    if (kind === 'stage') {
      building.wonderStage += 1;
      this.world.invalidateSpots(building);
      this.world.refreshStaticData();
      const stage = building.definition.wonder.stages[building.wonderStage - 1];
      this.events.emit('wonder:stageCompleted', { building, stage, index: building.wonderStage });
      if (building.wonderComplete) {
        this.events.emit('wonder:completed', { building, townName: this.world.state.townName });
        this.events.emit('toast', { text: `${building.name} tamamlandı! Kasaba altın çağını yaşıyor.`, tone: 'success', icon: 'wonder' });
      } else {
        this.events.emit('toast', { text: `${building.name}: ${stage.name} aşaması tamamlandı. Sıradaki aşamayı panelden başlatabilirsin.`, tone: 'success', icon: 'wonder' });
      }
      return;
    }
    if (kind === 'mend') {
      const damageKind = building.damageKind;
      building.isDamaged = false;
      this.world.invalidateSpots(building);
      this.events.emit('building:mended', { building, kind: damageKind, instant: false });
      this.events.emit('toast', { text: `${building.name} onarıldı, yeniden çalışıyor`, tone: 'success', icon: 'hammer' });
      return;
    }
    if (kind === 'repair') {
      building.condition = 'restored';
      this.economy.recalculateCapacity(); // onarılan kampın depo katkısı hazineden önce gelsin
      const treasure = BUILDINGS[building.type].ruin.treasure ?? null;
      const found = {};
      let spilled = false;
      for (const [resource, amount] of Object.entries(treasure ?? {})) {
        const added = this.economy.add(resource, amount);
        if (added > 0) found[resource] = added;
        if (added < amount) spilled = true;
      }
      this.world.invalidateSpots(building);
      this.world.refreshStaticData();
      this.events.emit('ruin:restored', { building, from: before, treasure: treasure ? found : null });
      const full = spilled ? ' (depo dolu olduğu için bir kısmı sığmadı)' : '';
      const loot = treasure ? ` İçinden çıkan hazine: ${formatCost(found)}${full}!` : '';
      this.events.emit('toast', { text: `${before} onarıldı: ${building.name} yeniden hayat buldu!${loot}`, tone: 'success', icon: 'star' });
      return;
    }
    building.level = 2;
    this.world.invalidateSpots(building);
    this.world.refreshStaticData();
    this.events.emit('building:upgraded', { building, from: before });
    this.events.emit('toast', { text: `Yükseltme tamamlandı: ${before} artık bir ${building.name}!`, tone: 'success', icon: 'star' });
  }
}
