// Ana oyun sahnesi: kasaba haritası, yapılar, sakinler, kamera, seçim, yönetim araçları,
// zaman ve atmosfer. Sahne sistemleri doğru sırayla çalıştırır ve her şeyi derinlik
// sırasına göre çizer; oyun kuralları sistemlerde ve yapay zekâdadır.
import { Scene } from './Scene.js';
import { ToolController } from './ToolController.js';
import { CONFIG } from '../config.js';
import { safely, reportLoopError } from '../core/Safety.js';
import { MOVE } from '../data/moving.js';
import { Camera } from '../rendering/Camera.js';
import { DayNightOverlay, getAmbientColor } from '../rendering/DayNightOverlay.js';
import { WeatherEffects } from '../rendering/WeatherEffects.js';
import { FireflyField } from '../rendering/Fireflies.js';
import { RenderQueue } from '../rendering/RenderQueue.js';
import { GraphicsPipeline } from '../rendering/GraphicsPipeline.js'; // (G)
import { drawTileCursor, drawAreaCursor } from '../rendering/TileCursor.js';
import { drawJobMarkers } from '../rendering/JobMarkers.js';
import { generateTown } from '../world/WorldGenerator.js';
import { World } from '../world/World.js';
import { lifeSeedOf } from '../utils/lifeSeed.js';
import { captureTerrain, diffTerrain, applyTerrain } from '../world/TerrainSnapshot.js';
import { expandWorld, openParcel, reconcileParcels } from '../world/Expansion.js';
import { describeParcels, registerParcels } from '../systems/ParcelMarket.js';
import { ParcelSystem } from '../systems/ParcelSystem.js';
import { LOCKED_VIEW, PARCEL_VIEW, PARCEL_TEXT } from '../data/parcels.js';
import { BUILDINGS } from '../data/buildings.js';
import { fireflyIntensity, isRainActive } from '../data/weather.js';
import { getSeason } from '../data/seasons.js';
import { LeafFall } from '../rendering/SeasonalEffects.js';
import { createStartingResidents } from '../world/residents.js';
import { Building } from '../entities/Building.js';
import { TimeSystem } from '../systems/TimeSystem.js';
import { NeedsSystem } from '../systems/NeedsSystem.js';
import { MovementSystem } from '../systems/MovementSystem.js';
import { BehaviorSystem } from '../systems/BehaviorSystem.js';
import { StructureSystem } from '../systems/StructureSystem.js';
import { EconomySystem } from '../systems/EconomySystem.js';
import { JobSystem } from '../systems/JobSystem.js';
import { ConstructionSystem } from '../systems/ConstructionSystem.js';
import { ClearingSystem } from '../systems/ClearingSystem.js';
import { ForestSystem } from '../systems/ForestSystem.js';
import { FOREST_SEED_OFFSET } from '../data/forest.js';
import { NatureSystem, purgeStumps } from '../systems/NatureSystem.js';
import { PopulationSystem } from '../systems/PopulationSystem.js';
import { WeatherSystem } from '../systems/WeatherSystem.js';
import { RelationshipSystem } from '../systems/RelationshipSystem.js';
import { ChemistrySystem } from '../systems/ChemistrySystem.js';
import { MoodletSystem } from '../systems/MoodletSystem.js';
import { WantSystem } from '../systems/WantSystem.js';
import { EvolutionSystem } from '../systems/EvolutionSystem.js';
import { BondSystem } from '../systems/BondSystem.js';
import { LoyaltySystem } from '../systems/LoyaltySystem.js';
import { RiteSystem } from '../systems/RiteSystem.js';
import { LOYALTY_SEED_OFFSET } from '../data/loyalty.js';
import { DiscontentSystem } from '../systems/DiscontentSystem.js';
import { ConflictSystem } from '../systems/ConflictSystem.js';
import { FamilySystem } from '../systems/FamilySystem.js';
import { CraftingSystem } from '../systems/CraftingSystem.js';
import { EquipmentWearSystem } from '../systems/EquipmentWearSystem.js'; // (40.1)
import { MarketCycleSystem } from '../systems/MarketCycleSystem.js'; // (40.2)
import { UpkeepSystem } from '../systems/UpkeepSystem.js'; // (40.3)
import { StoryArcSystem } from '../systems/StoryArcSystem.js'; // (40.5)
import { JournalSystem } from '../systems/JournalSystem.js';
import { SaveSystem } from '../systems/SaveSystem.js';
import { GuideSystem } from '../systems/GuideSystem.js'; // (30.1) rehber kartları
import { YearbookSystem } from '../systems/YearbookSystem.js'; // (52)
import { StoryDirector } from '../systems/StoryDirector.js'; // (30.2) hikâye kartları
import { EventSystem } from '../systems/EventSystem.js';
import { HeatingSystem } from '../systems/HeatingSystem.js';
import { TownDecorSystem } from '../systems/TownDecorSystem.js';
import { CraftExhibitSystem } from '../systems/CraftExhibitSystem.js'; // (47.3)
import { MilestoneSystem } from '../systems/MilestoneSystem.js';
import { TownLevelSystem } from '../systems/TownLevelSystem.js';
import { HealthSystem } from '../systems/HealthSystem.js';
import { AnimalSystem } from '../systems/AnimalSystem.js';
import { CivicSystem } from '../systems/CivicSystem.js';
import { DilemmaSystem } from '../systems/DilemmaSystem.js';
import { ResearchSystem } from '../systems/ResearchSystem.js';
import { HarborSystem } from '../systems/HarborSystem.js';
import { LuxurySystem } from '../systems/LuxurySystem.js';
import { StatsSystem } from '../systems/StatsSystem.js';
import { relicMask } from '../systems/Luxury.js';
import { MinigameSystem } from '../systems/MinigameSystem.js'; // (58.0)
import { FestivalSceneSystem } from '../systems/FestivalSceneSystem.js'; // (53)
import { FestivalWatch } from '../systems/FestivalWatch.js'; // (54.3)
import { StallSystem } from '../systems/StallSystem.js'; // (54.1)
import { StallShow } from '../rendering/StallShow.js'; // (54.1)
import { getStallSprite, STALL_ART } from '../art/sprites/index.js';
import { SeasonFestivalSystem } from '../systems/SeasonFestivalSystem.js';
import { MemorySystem } from '../systems/MemorySystem.js';
import { RallySystem } from '../systems/RallySystem.js';
import { CraftsmanshipSystem } from '../systems/CraftsmanshipSystem.js';
import { ExpeditionSystem } from '../systems/ExpeditionSystem.js';
import { LandscapeSystem } from '../systems/LandscapeSystem.js';
import { SocialSystem } from '../systems/SocialSystem.js';
import { TalkSystem } from '../systems/TalkSystem.js'; // (55)
import { MahalleSystem } from '../systems/MahalleSystem.js'; // (56)
import { EchoSystem } from '../systems/EchoSystem.js'; // (57)
import { TroubleSystem } from '../systems/TroubleSystem.js'; // (57.1)
import { TroubleHabitSystem } from '../systems/TroubleHabitSystem.js';
import { TroubleOutcome } from '../systems/TroubleOutcome.js'; // (57.1)
import { drawTroubleMark, hitTrouble } from '../rendering/TroubleMark.js'; // (57.1)
import { freeSpot } from '../ui/freeArea.js'; // (57.1)
import { queueEchoes, collectEchoLights } from '../rendering/EchoProps.js'; // (57)
import { WeddingConfetti } from '../rendering/WeddingConfetti.js';
import { GoldenAgeSystem } from '../systems/GoldenAgeSystem.js';
import { ChimeWaves } from '../rendering/ChimeWaves.js';
import { towerOf } from '../systems/GoldenAge.js';
import { PurseSystem } from '../systems/PurseSystem.js';
import { TrustSystem } from '../systems/TrustSystem.js';
import { PetitionSystem } from '../systems/PetitionSystem.js';
import { TaxSystem } from '../systems/TaxSystem.js';
import { CrownSystem } from '../systems/CrownSystem.js';
import { DesertionSystem } from '../systems/DesertionSystem.js';
import { CrisisSystem } from '../systems/CrisisSystem.js';
import { GranarySystem } from '../systems/GranarySystem.js';
import { FieldSystem } from '../systems/FieldSystem.js'; // (35.4)
import { CellarSystem } from '../systems/CellarSystem.js'; // (35.6)
import { VintageSystem } from '../systems/VintageSystem.js'; // (35.6)
import { RecipeSystem } from '../systems/RecipeSystem.js'; // (35.3)
import { HerdSystem } from '../systems/HerdSystem.js'; // (35.2)
import { DietSystem } from '../systems/DietSystem.js';
import { RefinerySystem } from '../systems/RefinerySystem.js';
import { TradePostSystem } from '../systems/TradePostSystem.js';
import { getFestivalDecorSprite, getFestivalProp } from '../art/sprites/index.js';
import { SNOWMAN_STAGES } from '../data/festivals.js';
import { TILE_TYPES, TILE_BY_ID, isGround, OBJECT_TYPES } from '../data/tiles.js';
import { JOBS } from '../data/jobs.js';
import { TOWN_NAME_MAX_LENGTH } from '../data/town.js';
import { CHARACTER_NAME_MAX_LENGTH } from '../data/characters.js';
import { AudioSystem } from '../systems/AudioSystem.js';
import { advanceGestureClock } from '../rendering/Gestures.js'; // (53)
import { FestivalEffects } from '../rendering/FestivalEffects.js';
import { Random } from '../utils/random.js';
import { getSelectionRing, getTargetMarker } from '../art/ui/index.js';
import { LifecycleSystem } from '../systems/LifecycleSystem.js';
import { LifeStageSystem } from '../systems/LifeStageSystem.js';
import { ApprenticeshipSystem } from '../systems/ApprenticeshipSystem.js';
import { drawSpeechBubbles, updateSpeechBubbles } from '../rendering/SpeechBubbles.js';
import { ExpressionLayer, drawThoughtBubbles } from '../rendering/ExpressionLayer.js';
import { setExpressionContext } from '../rendering/BodyLanguage.js';
import { TemperamentSystem } from '../systems/TemperamentSystem.js';
import { LineageSystem } from '../systems/LineageSystem.js';
import { HeirloomSystem } from '../systems/HeirloomSystem.js';
import { FairSystem } from '../systems/FairSystem.js';
import { FeastSystem } from '../systems/FeastSystem.js';
import { GuestSystem } from '../systems/GuestSystem.js';
import { GuestEffects } from '../rendering/GuestEffects.js';
import { currentFeastOf } from '../systems/Feast.js';
import { FairDecor } from '../rendering/FairDecor.js';
import { currentFair, fairVenue } from '../systems/Fair.js';
import { CrimeSystem } from '../systems/CrimeSystem.js';
import { CrimeEchoSystem } from '../systems/CrimeEchoSystem.js';
import { CourtSystem } from '../systems/CourtSystem.js';
import { JUSTICE_SEED_OFFSET, COURT_SEED_OFFSET } from '../data/justice.js';
import { RenownSystem } from '../systems/RenownSystem.js';
import { RENOWN_SEED_OFFSET } from '../data/renown.js';
import { UniversitySystem } from '../systems/UniversitySystem.js'; // (32.4)
import { ClubSystem } from '../systems/ClubSystem.js'; // (32.5)
import { HireSystem } from '../systems/HireSystem.js'; // (39.0)
import { HIRE_SEED_OFFSET } from '../data/hire.js'; // (39.0)

const SIGN_NAME_MAX_LENGTH = 24; // (18. aşama) mahalle tabelasının adı
const FOLLOW_SMOOTHING = 5;      // büyük = kamera karaktere daha çabuk yetişir
const HOVER_REFRESH_SECONDS = 0.5;
const STALL_LIGHT = [255, 206, 130]; // (54.1)
const FESTIVAL_SPRITES = { decor: getFestivalDecorSprite, prop: getFestivalProp }; // (53)
const PATH_DOT_SPACING = 5;      // seçili karakterin rota noktaları arası (dünya pikseli)
const PATH_DOT_COLOR = '#fff3b0';
const PATH_DOT_SHADOW = 'rgba(27, 20, 35, 0.55)';

export class TownScene extends Scene {
  /**
   * @param {{ attract?: boolean }} params attract: başlangıç ekranının arkasında yaşayan tanıtım kasabası
   *   (girdi kapalı, kamera kendiliğinden süzülür, hiçbir şey kaydedilmez)
   */
  enter(params = {}) {
    const { state, renderer, events } = this.game;
    this.attract = Boolean(params.attract);
    if (this.attract) {
      state.time.speed = CONFIG.TIME_SPEEDS[0];
      state.time.paused = false;
    }
    const { width, height, generator } = state.map;
    const life = lifeSeedOf(state); // (33.1) haritanın DIŞINDAKİ bütün üreteçler hayat tohumundan; harita yalnızca state.seed'den
    const town = generateTown(width, height, new Random(state.seed), { biomes: generator >= 2 });
    const { landmarks, structures } = town;
    // (34.1) Çekirdek harita aynen üretilir, sonra çevresindeki parsel halkalarıyla (kilitli) tek dünyaya yerleşir; açılmış parseller açılır
    const expanded = expandWorld(town.map, state.seed);
    const map = expanded.map;
    const parcels = describeParcels(map, expanded.parcels, town.map); // (34.2) içerik, ad, kota (temiz haritadan)
    registerParcels(parcels);
    this.map = map;
    this.parcels = parcels;
    if (this.game.devOpenAllParcels) state.parcels = parcels.map((p) => p.id); // (34.1) ?parcels=all (yalnızca araçlar)
    // (34.2) Kayıttaki açık parseller bugünkü bölünmeye uyarlanır (eski v42 kimlikleri çevrilir; kilitli kalan karo ya da yapı olmaz)
    state.parcels = reconcileParcels(state.parcels, parcels, town.map, state.seed, [
      ...(state.pendingTerrain ?? []).map((c) => ({ x: c[0], y: c[1] })),
      ...state.buildings.flatMap((b) => {
        const size = BUILDINGS[b.type]?.size ?? { w: 1, h: 1 };
        return [{ x: b.tileX, y: b.tileY }, { x: b.tileX + size.w - 1, y: b.tileY + size.h - 1 }];
      }),
    ]);
    for (const id of state.parcels) {
      const parcel = parcels.find((p) => p.id === id);
      if (parcel) openParcel(map, parcel);
    }
    this.baseTerrain = captureTerrain(map); // kayıtta yalnızca bundan farklı karolar saklanır

    // Kayıttan yüklendiyse harita farkları ve yapılar kayıttan gelir, sakinler zaten durumdadır
    const restoring = state.pendingTerrain !== null;
    if (restoring) {
      applyTerrain(map, state.pendingTerrain);
      state.pendingTerrain = null;
      purgeStumps(map, state); // (34.3) eski kayıttaki kütükler kalkar, "kütük" aşamasındaki yeniden büyüme kayıtları düşer
      map.occupants.fill(0);
      map.passable.fill(0);
      for (const building of state.buildings) if (building.moveFor === null) this.occupyFootprint(building);
      for (const building of state.buildings) if (building.moveFor !== null) this.occupyFootprint(building); // (34.4) taşıma şantiyeleri en son
    } else {
      state.buildings = structures.map((record) => new Building(record));
    }
    // (34.4) Haritayla gelen başlangıç süsleri (meydan havuzu ve banklar) taşınamaz: kimliği, türü ve yeri haritadan üretilenle aynı olanlar
    // (kayıtta tutulmaz; her açılışta haritadan yeniden hesaplanır)
    for (const b of state.buildings) b.starter = MOVE.starterTypes.includes(b.type) && structures.some((r) => r.id === b.id && r.type === b.type && r.tileX === b.tileX && r.tileY === b.tileY);
    this.world = new World(map, state, landmarks);
    if (restoring) this.reattachResidents();
    else state.characters = createStartingResidents(this.world, new Random(life + 1), this.currentHour());

    // Servisler: birbirine ihtiyaç duyan sistemler
    this.timeSystem = new TimeSystem(this.game);
    this.economy = new EconomySystem(this.game, this.world);
    this.jobs = new JobSystem(this.game, this.world);
    this.construction = new ConstructionSystem(this.game, this.world, this.economy, this.jobs, {
      // Kaldırılan toprak yolun altından, harita üretildiğindeki biyom zemini geri gelir
      groundAt: (x, y) => {
        const tile = TILE_BY_ID[this.baseTerrain.tiles[map.index(x, y)]];
        return isGround(tile) ? tile : null;
      },
      // (18. aşama) Oyuncunun döşediği zemin kaldırılınca harita üretildiğindeki zemin geri gelir
      baseTileAt: (x, y) => TILE_BY_ID[this.baseTerrain.tiles[map.index(x, y)]] ?? null,
    });
    this.nature = new NatureSystem(this.game, this.world);
    this.clearing = new ClearingSystem(this.game, this.world, this.jobs); // (34.3) ağaç / kaya olan yere kurulan şantiyenin alan açması
    // (34.3) Orman kendiliğinden yenilenir (gün dönümü); başlangıç ağaç sayısı haritanın üretildiği hâlinden gelir
    this.forest = new ForestSystem(this.game, this.world, new Random(life + FOREST_SEED_OFFSET), { baseObjects: () => this.baseTerrain.objects });
    this.population = new PopulationSystem(this.game, this.world, new Random(life + 3));
    this.townEvents = new EventSystem(this.game, this.world, { population: this.population, economy: this.economy });
    this.audio = new AudioSystem(this.game, this.world, () => {
      const { width, height } = this.game.renderer;
      return this.camera.screenToWorld(width / 2, height / 2);
    });
    this.weather = new WeatherSystem(this.game);
    this.relationships = new RelationshipSystem(this.game, this.world, new Random(life + 5));
    this.conflicts = new ConflictSystem(this.game, this.world, this.relationships, new Random(life + 6));
    this.family = new FamilySystem(this.game, this.world, new Random(life + 7));
    // (29.1) Sosyal kimya ve duygusal etiketler (üreteci yok: kıvılcım kimlik çiftinden ve tohumdan türer, seed + 37 izole)
    this.chemistry = new ChemistrySystem(this.game, this.world, { relationships: this.relationships });
    // (29.2) Moodlet motoru, yas ve teselli (izole üreteç seed + 38: yalnızca sözler)
    this.moodlets = new MoodletSystem(this.game, this.world, new Random(life + 38), { relationships: this.relationships });
    // (29.3) Arzular, korkular ve yaşam doyumu (moodlet dinleyicilerinden SONRA kurulur; izole üreteç seed + 39: yalnızca sözler,
    // günlük seçim tohum / kimlik / gün karmasından durumsuz)
    this.wants = new WantSystem(this.game, this.world, new Random(life + 39), { moodlets: this.moodlets, relationships: this.relationships });
    // (29.4) Kalıcı kişilik evrimi (WantSystem'den hemen sonra; izole üreteç seed + 40: yalnızca sözler, evrim zar çekmez)
    this.evolution = new EvolutionSystem(this.game, this.world, new Random(life + 40), { moodlets: this.moodlets, relationships: this.relationships });
    // (29.5) Omuz Omuza: yan yana çalışma moodlet'leri (üreteci yok)
    this.bonds = new BondSystem(this.game, this.world, { moodlets: this.moodlets, relationships: this.relationships });
    // (29.6) Vefa ve Husumet: sadakat, isyan elebaşı, yağma kırgınlığı, anının kişisi (üreteci yok)
    this.loyalty = new LoyaltySystem(this.game, this.world, { chemistry: this.chemistry });
    // (29.7) Anma Töreni ve özel günler (izole üreteç seed + 41: yalnızca sözler; tören ve özel günler zar çekmez)
    // (30.3) Kararın Ağırlığı: Halkın Nabzı, anında geri bildirim, iş bırakma, homurdanma (söz üreteci RiteSystem ile ortak: tohum + 41).
    // Yönetim eylemlerinin ön dinleyicileri için eylemi işleyen sistemlerden (RiteSystem, Trust, Petition, Tax, Dilemma) ÖNCE kurulur.
    const speech41 = new Random(life + LOYALTY_SEED_OFFSET);
    this.discontent = new DiscontentSystem(this.game, this.world, speech41, { economy: this.economy });
    this.rites = new RiteSystem(this.game, this.world, speech41, { economy: this.economy, relationships: this.relationships, loyalty: this.loyalty });
    this.social = new SocialSystem(this.game, this.world, new Random(life + 19), { relationships: this.relationships });
    this.talk = new TalkSystem(this.game, this.world, { relationships: this.relationships, moodlets: this.moodlets }); // (55)
    this.mahalle = new MahalleSystem(this.game, this.world, { relationships: this.relationships, conflicts: this.conflicts, moodlets: this.moodlets }, { attract: this.attract }); // (56)
    this.crafting = new CraftingSystem(this.game, this.world, this.economy);
    this.equipmentWear = new EquipmentWearSystem(this.game, this.world, { attract: this.attract }); // (40.1)
    this.marketCycle = new MarketCycleSystem(this.game, { attract: this.attract }); // (40.2)
    this.upkeep = new UpkeepSystem(this.game, this.economy, { attract: this.attract }); // (40.3)
    this.health = new HealthSystem(this.game, this.world, new Random(life + 8));
    this.animals = new AnimalSystem(this.game, this.world, new Random(life + 9));
    this.civic = new CivicSystem(this.game, this.world, this.economy);
    this.journal = new JournalSystem(this.game);
    this.parcelSystem = new ParcelSystem(this.game, this, this.economy); // (34.2) parsel satın alma (yalnızca olay dinler)
    this.research = new ResearchSystem(this.game, this.world, this.economy, new Random(life + 12));
    this.harbor = new HarborSystem(this.game, this.world, this.economy, new Random(life + 13));
    this.luxury = new LuxurySystem(this.game, this.economy);
    this.stats = new StatsSystem(this.game);
    this.seasonFestivals = new SeasonFestivalSystem(this.game, this.world, new Random(life + 14), { attract: this.attract });
    this.memories = new MemorySystem(this.game, this.world, new Random(life + 15));
    // (20. aşama) Altın Çağ: anılardan sonra kurulur (Tarihçe'nin kurucuları ilk sakinlerin anısından çıkarılır)
    this.goldenAge = new GoldenAgeSystem(this.game, this.world, { attract: this.attract });
    this.rally = new RallySystem(this.game);
    this.craftsmanship = new CraftsmanshipSystem(this.game, this.world, this.economy, new Random(life + 16));
    // (21. aşama) Vatandaşlık katmanı: kişisel kese ve çanta, Yönetim Güveni ve isyan, vatandaş dilekçeleri (kendi üreteçleri)
    this.purse = new PurseSystem(this.game, this.world, this.economy, new Random(life + 21));
    this.trust = new TrustSystem(this.game, this.world, { economy: this.economy }, new Random(life + 22), { attract: this.attract });
    this.petitions = new PetitionSystem(this.game, this.world, { economy: this.economy, construction: this.construction, crafting: this.crafting, trust: this.trust }, new Random(life + 23), { attract: this.attract });
    // (22. aşama) Krallık katmanı: iç vergi ve öşür, Krallık Vergisi ve Kraliyet Fermanları, köyü terk etme
    this.tax = new TaxSystem(this.game, this.world, { economy: this.economy, trust: this.trust });
    this.crown = new CrownSystem(this.game, this.world, { economy: this.economy, trust: this.trust }, new Random(life + 24), { attract: this.attract });
    this.desertion = new DesertionSystem(this.game, this.world, { jobs: this.jobs }, new Random(life + 25), { attract: this.attract });
    // (23. aşama) Yönetilebilir krizler: yangın ve itfaiye, haydut baskınları, hasar / tamir, yaralanma (ana üretece dokunmaz)
    this.crisis = new CrisisSystem(this.game, this.world, { economy: this.economy, trust: this.trust, construction: this.construction, social: this.social }, new Random(life + 26), { attract: this.attract });
    // (24. aşama) Tarımsal çeşitlilik: bahçenin ekim tercihi, Ürün Silosu ve silosuz kasabada mahsul bozulması (rastgelelik yok)
    this.granary = new GranarySystem(this.game, this.world, { economy: this.economy });
    // (35.4) Büyük Tarla: ekim -> büyüme -> bakım -> toplu hasat, kış kaybı (rastgelelik yok)
    this.fields = new FieldSystem(this.game, this.world, { economy: this.economy });
    // (35.6) Şaraphane mahzeni: şarap payını fıçıya alır, gün dönümünde yıllanmış şarap çıkarır (rastgelelik yok)
    this.cellar = new CellarSystem(this.game, this.world, { economy: this.economy });
    // (35.6) Bağbozumu: bağ olgunlaşınca ek el, hasatta >= 1 saat çalışanlara keyif ve anı (rastgelelik yok)
    this.vintage = new VintageSystem(this.game, this.world, { moodlets: this.moodlets });
    // (35.3) İşleme yapılarında tarif seçimi (Mandıra; rastgelelik yok)
    this.recipes = new RecipeSystem(this.game, this.world);
    // (35.2) Yem: kümes gibi yem isteyen yapılar kilerden yer; kiler kıtken yiyecek yem verilmez (rastgelelik yok)
    this.herds = new HerdSystem(this.game, this.world, { economy: this.economy });
    // (35.1) Kasaba Sofrası: sakinlerin sofra hafızası ve kasabanın günlük sofra kaydı (rastgelelik yok)
    this.diet = new DietSystem(this.game, this.world);
    // (24.2) Katma değerli üretim: handa fıçı şerbeti, Şerbet Testisi (tezgâh ve mahzen işleme yapısıdır; rastgelelik yok)
    this.refinery = new RefinerySystem(this.game, this.world, { economy: this.economy });
    // (24.3) Dış ticaret: Ticaret İskelesi / Kervan Konağı, ihracat sözleşmeleri, pazar doygunluğu, ithalat (rastgelelik yok)
    this.tradePost = new TradePostSystem(this.game, this.world, { economy: this.economy });
    // (25.2) Usta-Çırak sistemi: çıraklık, Gururlu Usta, çırak işi, mezuniyet (kendi üreteci; çırak yokken hiçbir şeyi değiştirmez)
    this.apprenticeship = new ApprenticeshipSystem(this.game, this.world, new Random(life + 28));
    // (25.4) Aile Kütüğü, 2. kuşak düğünleri, Yeni Yuva ve Ocak Devri (kendi üreteci; ev değişiklikleri Altın Çağ'da)
    this.lineageSystem = new LineageSystem(this.game, this.world, new Random(life + 30), { petitions: this.petitions });
    // (25.5) Aile yadigârları, miras intikali ve Kuşak Şöleni (kendi üreteci; Altın Çağ'da)
    this.heirloomSystem = new HeirloomSystem(this.game, this.world, new Random(life + 31), { economy: this.economy });
    // (26.1) Mevsimlik panayırlar (kendi üreteci seed + 32; Altın Çağ'dan sonra, mevsimin son günü)
    this.fairSystem = new FairSystem(this.game, this.world, new Random(life + 32), { attract: this.attract });
    this.festivalScene = new FestivalSceneSystem(this.game, this.world, { relationships: this.relationships, conflicts: this.conflicts }, { attract: this.attract }); // (53)
    this.stall = new StallSystem(this.game, this.world, { economy: this.economy, relationships: this.relationships, conflicts: this.conflicts, seasonFestivals: this.seasonFestivals }, { attract: this.attract }); // (54.1)
    this.minigame = new MinigameSystem(this.game, this.world, { festivalScene: this.festivalScene, loyalty: this.loyalty }, { attract: this.attract }); // (58.0) Sen de Katıl
    // (26.2) Büyük Ziyafet Sofrası (kendi üreteci seed + 33; panayır günlerinde)
    this.feastSystem = new FeastSystem(this.game, this.world, new Random(life + 33), { crisis: this.crisis, attract: this.attract });
    // (25.3) Mizaç kalıtımı ve yeni nesil huylar (kendi üreteci; Altın Çağ'da açılır)
    this.temperament = new TemperamentSystem(this.game, this.world, new Random(life + 29));
    // (25.1) Yaşam evreleri: yaşlanma (rastgelelik yok), Kıdemli Bilge emekliliği ve Bilge Nasihati (kendi üreteci, yalnızca süs)
    this.lifeStages = new LifeStageSystem(this.game, this.world, new Random(life + 27));
    // (28.3) Saygın Büyük, doğal vefat ve kazalar (ömür kimlikten türer: seed + 30 izole üreteci; rastgelelik tüketmez). Yaşlanmadan SONRA kayıt olur.
    this.lifecycle = new LifecycleSystem(this.game, this.world, { jobs: this.jobs });
    // (32.4) Darülfünun: üreteci yok; gün dönümü dinleyicisi yaşlanmadan (LifeStageSystem) SONRA kurulur (mezuniyet önce, kabul sonra)
    this.university = new UniversitySystem(this.game, this.world, { moodlets: this.moodlets, apprenticeship: this.apprenticeship });
    // (32.5) Hobi evleri: üreteci yok; gün dönümü dinleyicisi Darülfünun'dan SONRA (üyelik), LandscapeSystem'den ÖNCE kurulur (ürün estetiği)
    this.clubs = new ClubSystem(this.game, this.world, { moodlets: this.moodlets, relationships: this.relationships });
    this.behavior = new BehaviorSystem(this.game, this.world, new Random(life + 2), {
      citizens: this.purse,
      crisis: this.crisis,
      economy: this.economy,
      jobs: this.jobs,
      relationships: this.relationships,
      crafting: this.crafting,
      health: this.health,
      research: this.research,
      apprenticeship: this.apprenticeship,
      university: this.university,
      clubs: this.clubs, // (32.5)
      herds: this.herds, // (35.2)
      fields: this.fields, // (35.4)
    });
    this.saves = new SaveSystem(this.game, {
      captureTerrain: () => diffTerrain(this.baseTerrain, this.map),
      reloadScene: (params) => this.game.scenes.switchTo('town', params),
      attract: this.attract,
    });
    this.milestones = new MilestoneSystem(this.game, this.world, TILE_TYPES.cobble.id);
    this.townLevel = new TownLevelSystem(this.game, this.world, this.economy, { attract: this.attract });
    this.storyArcs = new StoryArcSystem(this.game, { dilemmas: () => this.dilemmas }, { attract: this.attract }); // (40.5) sabah 10:00'da normal ikilemden önce çalışır (arka arkaya pencere olmasın)
    this.echoes = new EchoSystem(this.game, this.world, { loyalty: this.loyalty, behavior: this.behavior, population: this.population, mahalle: this.mahalle, dilemmas: () => this.dilemmas, townEvents: this.townEvents }, { attract: this.attract }); // (57) karar penceresi açılmadan önce kurulur (görüşler)
    this.dilemmas = new DilemmaSystem(this.game, this.world, new Random(life + 10), { economy: this.economy, population: this.population, loyalty: this.loyalty, chemistry: this.chemistry, moodlets: this.moodlets, health: this.health, desertion: this.desertion, relationships: this.relationships }, { attract: this.attract });
    // (57.1) Komşunun Gönlü: derdi olan sakin meydanda bekler (kararlar ve anlar kurulduktan sonra)
    const outcome = new TroubleOutcome(this.game, this.world, { relationships: this.relationships, family: this.family, behavior: this.behavior, apprenticeship: this.apprenticeship, animals: this.animals, echoes: () => this.echoes, habits: () => this.habits });
    this.habits = new TroubleHabitSystem(this.game, this.world, { behavior: this.behavior, apprenticeship: this.apprenticeship }); // (57.1) süren karşılıklar
    this.troubles = new TroubleSystem(this.game, this.world, { behavior: this.behavior, mahalle: this.mahalle, dilemmas: () => this.dilemmas, outcome }, { attract: this.attract });
    this.expeditions = new ExpeditionSystem(this.game, this.world, { economy: this.economy, health: this.health, dilemmas: this.dilemmas }, new Random(life + 17));
    // (26.3) Gezgin Konuklar: Seyyar Ozan, Nadir Takasçı, Yaşlı Seyyah (kendi üreteci seed + 34; Altın Çağ'dan sonra)
    this.guestSystem = new GuestSystem(this.game, this.world, new Random(life + 34), { expeditions: this.expeditions, economy: this.economy, attract: this.attract });

    // Sıra önemlidir: hava, yapı durumu ve kapasite, Bilgelik Evi ve liman durumu, iş temizliği, atölye durumu, ihtiyaç azalması,
    // yürüme, kararlar, ilişkiler (gruplar), atışma / barışma, aile, sonra olaylar, kasaba seviyesi ve doğa
    this.structures = new StructureSystem(this.game, this.world);
    this.landscape = new LandscapeSystem(this.game, this.world, new Random(life + 18));
    this.heating = new HeatingSystem(this.game, this.world, this.economy);
    // (31. aşama) Kasaba Süsleri: zar çekmez; görünüm durumu, konser, heykel gururu, ilan tahtasının dilekçe süresi
    this.townDecor = new TownDecorSystem(this.game, this.world, { economy: this.economy, trust: this.trust, moodlets: this.moodlets });
    // (32.1) Suç Motoru: yalnızca olay dinler (08:00 planı, eylem bitişi, saatlik kapanış); izole üreteç seed + 42, ana üreteçlere dokunmaz
    this.crime = new CrimeSystem(this.game, this.world, { economy: this.economy, relationships: this.relationships }, new Random(life + JUSTICE_SEED_OFFSET));
    // (47.0) Suçun Yankısı: dedikodu, tedirginlik, güven (zar çekmez)
    this.craftExhibit = new CraftExhibitSystem(this.game, this.world, { relationships: this.relationships, moodlets: this.moodlets }); // (47.3)
    this.crimeEcho = new CrimeEchoSystem(this.game, this.world, { social: this.social, moodlets: this.moodlets, trust: this.trust, relationships: this.relationships });
    // (32.2) Adalet Sarayı ve Dava: yalnızca olay dinler (karar, saatlik süre / tanık / yasak, hizmet ve sürgün bitişi); izole üreteç seed + 43
    this.court = new CourtSystem(this.game, this.world, { crime: this.crime, economy: this.economy, trust: this.trust, loyalty: this.loyalty, chemistry: this.chemistry, moodlets: this.moodlets, relationships: this.relationships, jobs: this.jobs }, new Random(life + COURT_SEED_OFFSET));
    // (32.3) Kasaba Şöhreti: yalnızca olay dinler (gün dönümünde itibar hedefe kayar: öteki gün dinleyicilerinden SONRA kurulur);
    // izole üreteç seed + 44 yalnızca Kraliyet Lütfu zarı
    this.renown = new RenownSystem(this.game, new Random(life + RENOWN_SEED_OFFSET), { attract: this.attract });
    // (39.0) Kervan Ustaları ve Fazla Mesai (izole üreteç life + 46)
    this.hire = new HireSystem(this.game, this.world, new Random(life + HIRE_SEED_OFFSET), {
      jobs: this.jobs,
      economy: this.economy,
      loyalty: this.loyalty,
      behavior: this.behavior,
      attract: this.attract,
    });
    // (52) Kasaba Yıllığı: yalnızca olay dinler, zar çekmez; gün dönümünde sayaçları tutan sistemlerden sonra kurulur
    this.yearbook = new YearbookSystem(this.game, { economy: this.economy, loyalty: this.loyalty, trust: this.trust, townEvents: this.townEvents }, { attract: this.attract });
    this.systems = [
      this.weather,
      this.structures,
      this.fields, // (35.4) tarlaların boşta / durum güncellemesi StructureSystem'den sonra gelir
      this.vintage, // (35.6) Bağbozumu: çalışan saatlerini ve toplanan üzümü izler
      this.landscape,
      this.research,
      this.university, // (32.4) yalnızca yapının boşta durumu (şalter kapalıyken hiçbir şey yapmaz)
      this.harbor,
      this.economy,
      this.jobs,
      this.crafting,
      this.equipmentWear, // (40.1)
      this.marketCycle, // (40.2)
      this.upkeep, // (40.3)
      new NeedsSystem(this.world),
      this.health,
      new MovementSystem(this.world),
      this.behavior,
      this.crisis,
      this.animals,
      this.relationships,
      this.clubs, // (32.5) buluşma (arkadaşlık gruplarından sonra), ürünler, görünüm
      this.conflicts,
      this.chemistry,
      this.moodlets,
      this.family,
      this.social,
      this.townEvents,
      this.seasonFestivals,
      this.memories,
      this.rites,
      this.goldenAge,
      this.rally,
      this.petitions,
      this.heating,
      this.milestones,
      this.townLevel,
      this.dilemmas,
      this.storyArcs, // (40.5)
      this.expeditions,
      this.nature,
      this.clearing,
      this.tradePost,
      this.lifeStages,
      this.temperament,
      this.fairSystem,
      this.stall, // (54.1) şenlik tezgâhı: sahneden hemen önce
      this.festivalScene, // (53) şenlik perdeleri: davranış ve şenlik sistemlerinden sonra
      this.minigame, // (58.0) sahnenin yarışmacıları yerini aldıktan sonra
      this.echoes, // (57) kararların aynı gün anı, akşamüstü anları ve dönüşleri
      this.troubles, // (57.1) meydanda seni bekleyen komşu
      this.mahalle, // (56) sıradan gün mahalle sahneleri (sohbet sisteminden önce: katılanlar sohbete alınmaz)
      this.talk, // (55) karşılıklı sohbetler (şenlik sahnesinden sonra: sahne varken susar)
      this.feastSystem,
      this.guestSystem,
      this.hire, // (39.0)
      this.townDecor,
      this.craftExhibit, // (47.3)
    ];

    this.tools = new ToolController(this.game, this.world, { construction: this.construction, jobs: this.jobs });
    this.game.input.touch.policy = () => (this.attract || this.cinematic ? 'pan' : this.tools.touch.policy); // (50.0) tek parmak haritayı mı kaydırır, araca mı gider
    this.guideSystem = new GuideSystem(this.game, { attract: this.attract }); // (30.1) güncelleme listesinde değil: yalnızca olay dinler
    this.storyDirector = new StoryDirector(this.game, { attract: this.attract }); // (30.2) güncelleme listesinde değil: yalnızca olay dinler
    this.discontent.attachLate(); // (30.3) yönetim eylemlerinin son dinleyicileri (eylemi işleyen bütün sistemlerden sonra)
    this.disposables = [
      this.guideSystem,
      this.storyDirector,
      this.yearbook, // (52)
      this.hire,
      this.timeSystem,
      this.construction,
      this.nature,
      this.forest,
      this.clearing,
      this.population,
      this.behavior,
      this.tools,
      this.journal,
      this.parcelSystem,
      this.saves,
      this.townEvents,
      this.audio,
      this.structures,
      this.heating,
      this.townDecor,
      this.craftExhibit, // (47.3)
      this.crime,
      this.crimeEcho,
      this.court,
      this.renown,
      this.university, // (32.4)
      this.clubs, // (32.5)
      this.milestones,
      this.relationships,
      this.chemistry,
      this.moodlets,
      this.wants,
      this.evolution,
      this.bonds,
      this.loyalty,
      this.discontent,
      this.rites,
      this.family,
      this.social,
      this.talk, // (55)
      this.mahalle, // (56)
      this.echoes, // (57)
      this.troubles, // (57.1)
      this.habits,
      this.crafting,
      this.equipmentWear, // (40.1)
      this.marketCycle, // (40.2)
      this.upkeep, // (40.3)
      this.townLevel,
      this.animals,
      this.civic,
      this.dilemmas,
      this.storyArcs, // (40.5)
      this.research,
      this.harbor,
      this.luxury,
      this.stats,
      this.seasonFestivals,
      this.festivalScene, // (53)
      this.minigame, // (58.0)
      this.stall, // (54.1)
      this.memories,
      this.goldenAge,
      this.rally,
      this.craftsmanship,
      this.expeditions,
      this.landscape,
      this.purse,
      this.trust,
      this.petitions,
      this.tax,
      this.crown,
      this.desertion,
      this.crisis,
      this.granary,
      this.fields,
      this.cellar,
      this.vintage,
      this.recipes,
      this.diet,
      this.refinery,
      this.tradePost,
      this.lifeStages,
      this.apprenticeship,
      this.temperament,
      this.lineageSystem,
      this.heirloomSystem,
      this.lifecycle,
    ];

    this.camera = new Camera();
    // (30.1) araçlar için görünen alan (boyama taraması): kamera ve çizim yüzeyinin güncel boyutu
    this.toolView = { camera: this.camera, get width() { return renderer.width; }, get height() { return renderer.height; } };
    const size = CONFIG.TILE_SIZE;
    this.camera.centerOn(landmarks.plaza.centerX * size, landmarks.plaza.centerY * size, renderer.width, renderer.height);
    this.clampCamera(this.camera);

    this.queue = new RenderQueue();
    this.dayNight = new DayNightOverlay();
    this.gfx = new GraphicsPipeline(); // (G) gölge, gerçek ışık, su, parıltı, renk (Ayarlar > Grafik)
    this.weatherFx = new WeatherEffects();
    this.fireflies = new FireflyField(life);
    this.festivalFx = new FestivalEffects();
    this.confetti = new WeddingConfetti(); // (19. aşama) meydandaki düğün kutlaması
    this.ageConfetti = new WeddingConfetti(); // (20. aşama) Çağ Kutlaması
    this.heirloomConfetti = new WeddingConfetti(); // (25.5) Kuşak Şöleni
    this.guestFx = new GuestEffects(); // (26.3) gezgin konuk aksesuarı ve ozan notaları
    this.stallShow = new StallShow(); // (54.1) akşam sürprizi (yalnızca çizim)
    this.fairDecor = new FairDecor(); // (26.1) panayır tentleri, flamalar ve mevsim süsleri (yalnızca çizim)
    this.chimeWaves = new ChimeWaves(); // (20. aşama) kule çanının ses dalgaları
    this.leaves = new LeafFall();
    this.animationTime = 0; // görsel animasyonlar için gerçek zaman (oyun duraklasa da akar)

    this.hovered = null;
    this.hoverKey = '';
    this.hoverRefresh = 0;
    this.hoveredCharacterId = null;
    this.selectedId = null;
    this.selectedBuildingId = null;
    this.guestSelected = false; // (27.3) gezgin konuk kartı açık mı (konuğun kimliği sabittir: GUEST_ID)
    this.followId = null;
    this.focusId = null;
    this.focusPlace = null; // (57)
    this.watch = new FestivalWatch(this.game, this.festivalScene); // (54.3) "İzle": kamera şenlik sahnesinde, hız 1x
    this.disposables.push(this.watch);
    this.expression = new ExpressionLayer(events); // (29.8) Duygu Katmanı (M) ve düşünce balonları
    this.cinematic = false; // (13. aşama) fotoğraf modu: arayüz gizli, haritada imleç ve seçim çizilmez

    this.hoverParcelId = null; // (34.2) üstüne gelinen kilitli parsel (çerçeve vurgusu)
    this.cardParcelId = null; // (34.2) parsel kartı açık olan parsel
    this.parcelFx = null; // (34.2) satın alma sevinci { parcel, t0 }
    this.unsubscribers = [
      events.on('ui:closeParcel', () => (this.cardParcelId = null)),
      events.on('parcel:bought', ({ parcel }) => {
        this.parcelFx = { parcel, t0: this.animationTime };
        if (this.cardParcelId === parcel.id) this.cardParcelId = null;
        events.emit('ui:closeParcel');
      }),
      events.on('goldenAge:chime', () => this.chimeWaves.ring()),
      events.on('ui:toggleEmotions', () => this.expression.setEnabled(!this.expression.enabled)), // (29.8)
      events.on('ui:setCinematic', (on) => {
        this.cinematic = Boolean(on);
        if (this.cinematic) this.tools.setTool('select');
      }),
      events.on('ui:selectCharacter', (id) => {
        this.select(id);
        this.focusId = id; // listeden seçilince kamera bir kez karaktere kayar
      }),
      // (57) karar kartındaki "Git": kamera olayın yerine bir kez kayar
      events.on('ui:focusPlace', ({ x, y } = {}) => { this.setFollow(null); this.focusId = null; this.watch.release(); this.focusPlace = Number.isFinite(x) && Number.isFinite(y) ? { x: x * CONFIG.TILE_SIZE + 8, y: y * CONFIG.TILE_SIZE } : null; }),
      events.on('camera:moved', () => (this.focusPlace = null)),
      events.on('ui:followCharacter', (id) => this.setFollow(id)),
      events.on('ui:selectBuilding', (id) => this.selectBuilding(id)),
      events.on('ui:selectGuest', (on) => this.selectGuest(on)), // (27.3)
      events.on('guest:left', () => this.selectGuest(false)),
      events.on('ui:demolishBuilding', (id) => {
        const building = this.world.getBuilding(id);
        const result = building ? this.construction.demolishAt(building.tileX, building.tileY) : null;
        if (result && !result.ok) events.emit('toast', { text: result.reason, tone: 'warn', icon: 'demolish' });
      }),
      events.on('ui:startProject', (id) => {
        const result = this.construction.startProject(this.world.getBuilding(id));
        if (!result.ok) events.emit('toast', { text: result.reason, tone: 'warn', icon: 'hammer' });
      }),
      events.on('ui:cancelProject', (id) => this.construction.cancelProject(this.world.getBuilding(id))),
      events.on('building:removed', (building) => {
        if (building.id === this.selectedBuildingId) this.selectBuilding(null);
      }),
      // (13. aşama) Sakinin adını değiştirmek: boş ya da başka bir sakinin adıyla aynı olamaz
      events.on('ui:renameCharacter', ({ id, name }) => {
        const c = this.world.getCharacter(id);
        const clean = String(name ?? '').trim().replace(/\s+/g, ' ').slice(0, CHARACTER_NAME_MAX_LENGTH);
        if (!c || !clean || clean === c.name) return;
        const taken = state.characters.some((o) => o !== c && o.name.toLocaleLowerCase('tr') === clean.toLocaleLowerCase('tr'));
        if (taken) {
          events.emit('toast', { text: `Kasabada zaten ${clean} adında biri var`, tone: 'warn', icon: 'heart' });
          return;
        }
        const from = c.name;
        c.name = clean;
        c.customName = true;
        events.emit('character:renamed', { character: c, from });
      }),
      // (18. aşama) Mahalle tabelasına ad vermek
      events.on('ui:renameSign', ({ id, name }) => {
        const sign = this.world.getBuilding(id);
        const clean = String(name ?? '').trim().replace(/\s+/g, ' ').slice(0, SIGN_NAME_MAX_LENGTH);
        if (!sign || sign.type !== 'signpost' || !clean || clean === sign.label) return;
        const from = sign.label;
        sign.label = clean;
        events.emit('sign:renamed', { building: sign, from, name: clean });
      }),
      events.on('ui:renameTown', (name) => {
        const clean = String(name ?? '').trim().slice(0, TOWN_NAME_MAX_LENGTH);
        if (!clean || clean === state.townName) return;
        state.townName = clean;
        events.emit('town:renamed', { name: clean });
      }),
    ];

    events.emit('camera:zoom', this.camera.zoom);
    events.emit('map:hover', null);
    events.emit('character:selected', null);
    events.emit('building:selected', null);
    events.emit('guest:selected', false); // (27.3)
    events.emit('camera:followChanged', null);
    events.emit('tool:changed', { tool: 'select', buildType: null });
    if (this.attract) this.game.tabLock?.release();
    else this.game.tabLock?.claim();
    events.emit(this.attract ? 'title:show' : 'title:hide', {});
  }

  exit() {
    this.unsubscribers?.forEach((off) => off());
    // Olay aboneliği olan her sistem (güncelleme listesindekiler dahil) bir kez temizlenir; listeye eklemeyi
    // unutmak sahne her yeniden kurulduğunda (Yükle / Yeni Harita) dinleyici sızdırırdı.
    // (36.0) enter() yarım kalırsa disposables kurulmamış olabilir: o ana dek kurulan sistemleri de temizle.
    const owners = new Set([
      ...(this.disposables ?? []),
      ...(this.systems ?? []),
      ...Object.values(this).filter((v) => v && typeof v === 'object' && typeof v.destroy === 'function'),
    ]);
    for (const system of owners) {
      try {
        system?.destroy?.();
      } catch {
        /* yarıda kalan sistem temizlenirken hata döngüyü kesmesin */
      }
    }
    for (const key of Object.keys(this)) if (owners.has(this[key])) this[key] = null;
    this.unsubscribers = null;
    this.disposables = null;
    this.systems = null;
  }

  /** Kayıttan gelen yapının kapladığı karoları haritada işaretler. */
  occupyFootprint(building) {
    const { w, h } = BUILDINGS[building.type].size;
    // (34.3) Ağaç / kaya temizlenen şantiyenin karoları açık alan temizlenene kadar geçilebilir kalır (World.addBuilding ile aynı kural)
    let passable = Boolean(BUILDINGS[building.type].walkable);
    if (!passable && building.underConstruction) {
      for (let y = building.tileY; y < building.tileY + h; y++) {
        for (let x = building.tileX; x < building.tileX + w; x++) {
          const object = this.map.getObject(x, y);
          passable ||= object === 'oak' || object === 'pine' || object === 'rock';
        }
      }
    }
    for (let y = building.tileY; y < building.tileY + h; y++) {
      for (let x = building.tileX; x < building.tileX + w; x++) {
        // (34.4) Taşıma şantiyesi, taşınan eski yapının hâlâ kapladığı karolara dokunmaz (World.addBuilding ile aynı kural)
        if (building.moveFor !== null && this.map.getOccupant(x, y) !== 0) continue;
        this.map.setOccupant(x, y, building.id, passable);
      }
    }
  }

  /** Kayıttan yüklenen sakinlerden içeride olanları binalarına geri yerleştirir; bina yoksa dışarı çıkarır. */
  reattachResidents() {
    for (const character of this.world.characters) {
      if (character.insideBuildingId === null) continue;
      const building = this.world.getBuilding(character.insideBuildingId);
      if (building) {
        building.occupants.add(character.id);
      } else {
        character.insideBuildingId = null;
        character.visible = true;
        character.pose = 'stand';
      }
    }
  }

  currentHour() {
    const { hour, minute } = this.game.state.time;
    return hour + minute / 60;
  }

  // ---------------------------------------------------------------------------
  // Seçim ve takip
  // ---------------------------------------------------------------------------

  select(id) {
    const valid = id !== null && this.world.getCharacter(id) ? id : null;
    if (valid !== null) {
      this.selectBuilding(null);
      this.selectGuest(false);
    }
    if (valid === this.selectedId) return;
    this.selectedId = valid;
    // Başka biri seçilince (ya da seçim kalkınca) eski takip biter
    if (this.followId !== null && this.followId !== valid) this.setFollow(null);
    if (valid === null) this.focusId = null;
    this.game.events.emit('character:selected', valid);
  }

  /** (27.3) Gezgin konuğu seç / bırak: sağ altta misafir kartı ('guest:selected' true / false). */
  selectGuest(on) {
    const next = Boolean(on) && Boolean(this.game.state.activeGuest) && this.world.guests.length > 0;
    if (next) {
      this.select(null);
      this.selectBuilding(null);
    }
    if (next === this.guestSelected) return;
    this.guestSelected = next;
    this.game.events.emit('guest:selected', next);
  }

  selectBuilding(id) {
    const valid = id !== null && this.world.getBuilding(id) ? id : null;
    if (valid !== null) {
      this.select(null);
      this.selectGuest(false);
    }
    if (valid === this.selectedBuildingId) return;
    this.selectedBuildingId = valid;
    this.game.events.emit('building:selected', valid);
  }

  setFollow(id) {
    const valid = id !== null && this.world.getCharacter(id) ? id : null;
    if (valid !== null) this.select(valid);
    if (valid === this.followId) return;
    this.followId = valid;
    this.focusId = null;
    this.game.events.emit('camera:followChanged', valid);
  }

  // ---------------------------------------------------------------------------
  // Güncelleme
  // ---------------------------------------------------------------------------

  update(dt) {
    // (58.0) Şenlik oyunu açıkken kasaba durur: saat, sistemler, kamera ve girdi olduğu yerde bekler
    if (this.minigame?.session) return this.drainInput();
    this.animationTime += dt;
    // (34.4) Döngü güvenliği: her bölüm kendi başına korunur; biri hata fırlatırsa o bölüm bu adım atlanır, oyun durmaz
    safely('kamera denetimi', () => this.validateCamera());
    safely('kamera ve zaman girdisi', () => {
      if (this.attract) this.driftCamera();
      else {
        this.handleTimeControls();
        this.handleCamera(dt);
      }
    });

    let tick = null;
    try {
      this.timeSystem.update(dt);
      tick = this.timeSystem.getTick(dt);
      advanceGestureClock(tick.dtSeconds); // (53) hareketler ve şenlik ezgisi gerçek saniyeyle yürür
    } catch (error) {
      reportLoopError('zaman sistemi', error);
    }
    if (tick) {
      for (const system of this.systems) {
        try {
          system.update(tick);
        } catch (error) {
          reportLoopError(`sistem: ${system?.constructor?.name ?? '?'}`, error);
        }
      }
      // (27.1) Konuşma balonlarının süresi çizimde değil simülasyonda düşer (başsız ve çizimli koşu aynı adımda biter)
      safely('konuşma balonları', () => updateSpeechBubbles(this.world.characters, this.world.guests, tick.dtSeconds, this.world.travelers));
      safely('hava ve ortam', () => {
        const { renderer } = this.game;
        const season = getSeason(this.game.state.time.day);
        this.weatherFx.update(dt, this.game.state.weather, this.camera, renderer, this.map, season.key, tick.gameMinutes);
        if (this.weatherFx.takeLightning()) this.game.events.emit('weather:lightning', {});
        this.leaves.update(dt, season.key === 'autumn', this.camera, renderer, this.map);
        this.fireflies.update(dt, this.map);
        this.audio.update(dt, tick.hour);
      });
      safely('otomatik kayıt', () => this.saves.flushAutosave()); // (36.3, SAV-05) 06:00 dinleyicilerinin tamamından sonra
    }

    safely('hikâye kartı kuyruğu', () => this.storyDirector.sync()); // (30.2) hikâye kartı kuyruğu (oyun saati işleri); zar çekmez, simülasyona yazmaz
    safely('araçlar ve seçim', () => this.updateInteraction(dt));
  }

  /** Araçlar, seçim ve imleç (güncellemenin girdiye bağlı kısmı). */
  updateInteraction(dt) {
    if (this.attract) {
      this.drainInput();
      return;
    }
    // (13. aşama) Fotoğraf modu: kamera ve zaman kullanılır, haritaya tıklamak bir şey seçmez; Esc ya da F çıkar
    if (this.cinematic) {
      if (this.game.input.wasPressed('cancel')) this.game.events.emit('ui:toggleCinematic');
      this.game.input.consumeClick();
      this.game.input.consumeLeftPress();
      this.game.input.consumeLeftRelease();
      this.updateCameraTarget(dt);
      return;
    }
    this.guideSystem.sync(); // (30.1) yalnızca state.guide'ı günceller; zar çekmez
    const hovered = this.hoveredTile();
    const escapeUsed = this.tools.handleKeys();
    this.tools.update(hovered, this.toolView);
    if (!this.tools.isActive) this.handleSelectionInput(escapeUsed);

    this.updateCameraTarget(dt);
    this.updateHover(dt, hovered);
  }

  /** Başlangıç ekranında kamera meydanın çevresinde yavaşça süzülür. */
  driftCamera() {
    const { renderer } = this.game;
    const { plaza } = this.world.landmarks;
    const t = this.animationTime;
    const size = CONFIG.TILE_SIZE;
    this.camera.centerOn(
      plaza.centerX * size + Math.cos(t * 0.045) * 150,
      plaza.centerY * size + Math.sin(t * 0.06) * 90,
      renderer.width,
      renderer.height
    );
    this.clampCamera(this.camera);
  }

  /** Başlangıç ekranında haritaya gelen tıklama ve sürüklemeler yok sayılır. */
  drainInput() {
    const { input } = this.game;
    input.consumeClick();
    input.consumeDrag();
    input.consumeZoomSteps();
    input.consumeLeftPress();
    input.consumeLeftRelease();
    input.touch.drain(); // (50.0)
  }

  handleTimeControls() {
    const { input, events } = this.game;
    if (input.wasPressed('pause')) events.emit('time:togglePause');
    if (input.wasPressed('toggleJournal')) events.emit('ui:toggleJournal');
    if (input.wasPressed('toggleGoals')) events.emit('ui:toggleGoals');
    if (input.wasPressed('toggleStats')) events.emit('ui:toggleStats');
    if (input.wasPressed('toggleGoods')) events.emit('ui:toggleGoods');
    if (input.wasPressed('toggleCivic')) events.emit('ui:toggleCivic');
    if (input.wasPressed('toggleCinematic')) events.emit('ui:toggleCinematic');
    if (input.wasPressed('toggleEmotions') && !this.cinematic) events.emit('ui:toggleEmotions'); // (29.8)
    ['speed1', 'speed2', 'speed3'].forEach((action, i) => {
      if (input.wasPressed(action)) events.emit('time:setSpeed', CONFIG.TIME_SPEEDS[i]);
    });
  }

  handleCamera(dt) {
    const { input, renderer } = this.game;
    const camera = this.camera;
    if (input.wasPressed('homeCamera')) this.returnToTown(); // (34.4) Home: kasabaya dön

    // Klavye: ekranda sabit hızda kaysın diye yakınlaştırmaya bölünür
    // (30.6) hız pencere genişliğiyle ölçeklenir (geniş ekranda yavaş kalmaz) ve bir tuşa tek basış bile en az PAN_MIN_TILES karo kaydırır
    // (kısa dokunuş bir kareden kısa sürse de: kalan mesafe tuş bırakılsa da tamamlanır)
    const scale = Math.max(CONFIG.CAMERA_SCALE_MIN, Math.min(CONFIG.CAMERA_SCALE_MAX, renderer.width / CONFIG.CAMERA_REF_WIDTH));
    const speed = (CONFIG.CAMERA_SPEED * scale * dt) / camera.zoom;
    let manual = false;
    const moves = { left: [-speed, 0], right: [speed, 0], up: [0, -speed], down: [0, speed] };
    this.panOwed ??= { left: 0, right: 0, up: 0, down: 0 };
    for (const [action, [dx, dy]] of Object.entries(moves)) {
      if (input.wasPressed(action)) this.panOwed[action] = CONFIG.PAN_MIN_TILES * CONFIG.TILE_SIZE;
      const step = Math.abs(dx || dy);
      if (input.isDown(action)) {
        camera.move(dx, dy);
        this.panOwed[action] = Math.max(0, this.panOwed[action] - step);
        manual = true;
      } else if (this.panOwed[action] > 0) {
        const part = Math.min(step, this.panOwed[action]);
        camera.move(Math.sign(dx) * part, Math.sign(dy) * part);
        this.panOwed[action] -= part;
        manual = true;
      }
    }

    // Sağ tık sürükleme: harita imleci takip eder
    const drag = input.consumeDrag();
    if (drag.x || drag.y) {
      camera.move(-drag.x / camera.zoom, -drag.y / camera.zoom);
      manual = true;
    }
    // Elle kaydırma takibi bırakır
    if (manual) {
      this.setFollow(null);
      this.focusId = null;
      this.game.events.emit('camera:moved', {}); // (30.1) rehber: kamera elle gezildi
    }

    // Tekerlek imleç etrafında, klavye ekran merkezinde yakınlaştırır
    let zoomSteps = input.consumeZoomSteps();
    if (input.wasPressed('zoomIn')) zoomSteps++;
    if (input.wasPressed('zoomOut')) zoomSteps--;
    if (zoomSteps !== 0) {
      const anchorX = input.mouse.inside && !this.followId ? input.mouse.x : renderer.width / 2;
      const anchorY = input.mouse.inside && !this.followId ? input.mouse.y : renderer.height / 2;
      if (camera.zoomAt(anchorX, anchorY, camera.zoom + zoomSteps)) {
        this.game.events.emit('camera:zoom', camera.zoom);
        this.game.events.emit('camera:moved', {}); // (30.1)
      }
    }

    // (50.0) Kıstırma: tam sayı adımlar, sabit nokta parmakların ortası (takipte ekranın ortası)
    const pinch = input.touch.takeZoom(camera.zoom, CONFIG.MIN_ZOOM, CONFIG.MAX_ZOOM);
    const centered = this.followId !== null;
    if (pinch && camera.zoomAt(centered ? renderer.width / 2 : pinch.x, centered ? renderer.height / 2 : pinch.y, camera.zoom + pinch.steps)) {
      this.game.events.emit('camera:zoom', camera.zoom);
      this.game.events.emit('camera:moved', {});
    }

    this.clampCamera(camera);
  }

  /** (34.1) Kameranın gidebileceği dikdörtgen (piksel): açık alanın LOCKED_VIEW.cameraMargin karo ötesi, dünyanın kenarında durur. */
  cameraRect() {
    const map = this.map;
    const m = LOCKED_VIEW.cameraMargin;
    const o = map.openBounds;
    const T = CONFIG.TILE_SIZE;
    const x0 = Math.max(map.x0, o.x0 - m);
    const y0 = Math.max(map.y0, o.y0 - m);
    const x1 = Math.min(map.x1, o.x1 + m);
    const y1 = Math.min(map.y1, o.y1 + m);
    return { left: x0 * T, top: y0 * T, width: (x1 - x0) * T, height: (y1 - y0) * T };
  }

  clampCamera(camera) {
    const { renderer } = this.game;
    const r = this.cameraRect();
    camera.clamp(r.width, r.height, renderer.width, renderer.height, r.left, r.top);
  }

  /**
   * (34.4) Kamera bozulduysa (x / y / yakınlaştırma sayı değil, ya da görünümün ortası izinli dikdörtgenin dışında) kasaba meydanına
   * döner. Normal gezintide kamera hep sınırlandığı için bu yalnızca bir hatadan sonra çalışır. Dönüş: sıfırlandıysa true.
   */
  validateCamera() {
    const camera = this.camera;
    const { renderer } = this.game;
    let bad = !Number.isFinite(camera.x) || !Number.isFinite(camera.y) || !Number.isFinite(camera.zoom) || camera.zoom < CONFIG.MIN_ZOOM || camera.zoom > CONFIG.MAX_ZOOM;
    if (!bad) {
      const r = this.cameraRect();
      const cx = camera.x + renderer.width / camera.zoom / 2;
      const cy = camera.y + renderer.height / camera.zoom / 2;
      bad = cx < r.left || cx > r.left + r.width || cy < r.top || cy > r.top + r.height;
    }
    if (!bad) return false;
    if (!Number.isFinite(camera.zoom) || camera.zoom < CONFIG.MIN_ZOOM || camera.zoom > CONFIG.MAX_ZOOM) camera.zoom = CONFIG.DEFAULT_ZOOM;
    this.returnToTown();
    return true;
  }

  /** (34.4) Kamerayı kasaba meydanına getirir (Home kısayolu ve bozulma kurtarması); takip bırakılır. */
  returnToTown() {
    const { renderer } = this.game;
    const { plaza } = this.world.landmarks;
    const size = CONFIG.TILE_SIZE;
    this.setFollow(null);
    this.focusId = null;
    this.camera.centerOn(plaza.centerX * size, plaza.centerY * size, renderer.width, renderer.height);
    this.clampCamera(this.camera);
    this.game.events.emit('camera:moved', {});
  }

  /**
   * (34.1) Bir parseli açar (34.1'de yalnızca geliştirici / test yolu: sim.unlockParcel). Dönüş: açıldıysa true.
   * Açılan toprak yürünür ve inşa edilir; ulaşılabilirlik, yol bulma ızgarası ve estetik yeniden hesaplanır.
   */
  unlockParcel(id) {
    const parcel = this.parcels.find((p) => p.id === id);
    const state = this.game.state;
    if (!parcel || state.parcels.includes(id)) return false;
    state.parcels.push(id);
    openParcel(this.map, parcel);
    this.world.refreshStaticData();
    this.game.events.emit('map:parcelOpened', { parcel });
    return true;
  }

  /** (34.2) Bu karonun parseli (çekirdekte null). */
  parcelAt(x, y) {
    return this.parcels.find((p) => x >= p.x && y >= p.y && x < p.x + p.w && y < p.y + p.h) ?? null;
  }

  /** (34.2) İpucu için parsel özeti: { id, name, w, h, label, price, quota, tip }. */
  parcelTip(parcel) {
    const status = this.parcelSystem.status(parcel.id);
    const price = status?.price ?? 0;
    return { id: parcel.id, name: parcel.name, w: parcel.w, h: parcel.h, label: parcel.kindLabel, price, quota: parcel.quota, tip: PARCEL_TEXT.tip({ name: parcel.name, w: parcel.w, h: parcel.h, label: parcel.kindLabel, price, quota: parcel.quota }) };
  }

  /** (34.2) Parsel çerçevesi (üstüne gelince / kart açıkken) ve satın alma sevinci (parlayan çerçeve, yükselen pırıltılar). */
  drawParcelFrames(renderer) {
    const size = CONFIG.TILE_SIZE;
    const frame = (parcel, fill, border) => {
      const x = parcel.x * size;
      const y = parcel.y * size;
      const w = parcel.w * size;
      const h = parcel.h * size;
      if (fill) renderer.fillRect(x, y, w, h, fill);
      const b = PARCEL_VIEW.borderWidth;
      renderer.fillRect(x, y, w, b, border);
      renderer.fillRect(x, y + h - b, w, b, border);
      renderer.fillRect(x, y, b, h, border);
      renderer.fillRect(x + w - b, y, b, h, border);
    };
    for (const id of new Set([this.cardParcelId, this.hoverParcelId])) {
      const parcel = id ? this.parcels.find((p) => p.id === id) : null;
      if (parcel && !this.game.state.parcels.includes(parcel.id)) frame(parcel, PARCEL_VIEW.hoverFill, PARCEL_VIEW.hoverBorder);
    }
    const fx = this.parcelFx;
    if (!fx) return;
    const age = this.animationTime - fx.t0;
    if (age > PARCEL_VIEW.fx.seconds) {
      this.parcelFx = null;
      return;
    }
    const k = 1 - age / PARCEL_VIEW.fx.seconds;
    const p = fx.parcel;
    renderer.ctx.globalAlpha = k;
    frame(p, PARCEL_VIEW.fx.glow, PARCEL_VIEW.fx.spark);
    for (let i = 0; i < PARCEL_VIEW.fx.sparks; i++) {
      const hx = ((i * 7919) % 97) / 97;
      const hy = ((i * 104729) % 89) / 89;
      const rise = age * (18 + (i % 5) * 9);
      renderer.fillRect(p.x * size + hx * p.w * size, p.y * size + hy * p.h * size - rise, 2 + (i % 3), 2 + (i % 3), PARCEL_VIEW.fx.spark);
    }
    renderer.ctx.globalAlpha = 1;
  }

  hoveredTile() {
    const tile = this.game.input.getHoveredTile(this.camera);
    return tile && this.map.inBounds(tile.tileX, tile.tileY) ? tile : null;
  }

  /** Seç aracında: karaktere, yoksa yapıya tıklamak onu seçer; boş yere tıklamak seçimi bırakır. */
  handleSelectionInput(escapeUsed) {
    const { input } = this.game;
    if (input.wasPressed('cancel') && !escapeUsed) {
      if (this.cardParcelId) this.game.events.emit('ui:closeParcel');
      this.select(null);
      this.selectBuilding(null);
      this.selectGuest(false);
    }

    const click = input.consumeClick();
    if (!click) return;
    const point = this.camera.screenToWorld(click.x, click.y);
    // (34.2) Kilitli toprağa tıklamak küçük parsel kartını açar; başka bir yere tıklamak kartı kapatır
    const clickedParcel = this.map.inBounds(Math.floor(point.x / CONFIG.TILE_SIZE), Math.floor(point.y / CONFIG.TILE_SIZE)) && !this.map.isOpen(Math.floor(point.x / CONFIG.TILE_SIZE), Math.floor(point.y / CONFIG.TILE_SIZE)) ? this.parcelAt(Math.floor(point.x / CONFIG.TILE_SIZE), Math.floor(point.y / CONFIG.TILE_SIZE)) : null;
    if (clickedParcel) {
      this.cardParcelId = clickedParcel.id;
      this.game.events.emit('ui:openParcel', { id: clickedParcel.id, x: click.x, y: click.y });
      return;
    }
    if (this.cardParcelId) this.game.events.emit('ui:closeParcel');
    // Gezgin tüccara tıklamak takas penceresini açar
    if (this.world.findVisitorAt(point.x, point.y)) {
      this.game.events.emit('ui:openTrade');
      return;
    }
    // (57.1) Meydanda bekleyen komşuya ya da işaretine dokunmak derdini dinlemektir (geniş dokunma alanı)
    if (hitTrouble(this.troubles, this.camera, click, this.animationTime)) {
      this.game.events.emit('ui:talkTrouble');
      return;
    }
    // (14. aşama) Kediye / köpeğe tıklamak onu sever: sevinçle zıplar, kalpler uçuşur
    const pet = this.game.state.animals.find((a) => a.hitTest?.(point.x, point.y));
    if (pet) {
      this.game.events.emit('ui:petAnimal', { id: pet.id });
      return;
    }
    const character = this.world.findCharacterAt(point.x, point.y);
    // (54.1) Şenlik tezgâhına (ya da başındaki tezgâhtara) dokunmak pencereyi açar
    if (this.stall.hitTest(point.x, point.y) && (!character || character.id === this.stall.today?.by)) {
      this.game.events.emit('ui:openStall');
      return;
    }
    if (character?.isGuest) {
      this.selectGuest(true); // (27.3) gezgin konuk: misafir kartı
      return;
    }
    if (character) {
      this.select(character.id);
      return;
    }
    const buildingId = this.map.getOccupant(Math.floor(point.x / CONFIG.TILE_SIZE), Math.floor(point.y / CONFIG.TILE_SIZE));
    if (buildingId) {
      this.selectBuilding(buildingId);
      if (this.world.getBuilding(buildingId)?.open) this.game.events.emit('ui:openTrade');
      return;
    }
    // (14. aşama) Ağaca ya da kayaya tıklamak onu öncelikli kesme / kırma hedefi yapar
    const tx = Math.floor(point.x / CONFIG.TILE_SIZE);
    const ty = Math.floor(point.y / CONFIG.TILE_SIZE);
    const object = this.map.getObject(tx, ty);
    if (object && OBJECT_TYPES[object]?.harvest) {
      const job = this.jobs.prioritize(tx, ty);
      if (job) {
        const verb = job.type === 'chop' ? 'kesilecek' : job.type === 'mine' ? 'kırılacak' : 'toplanacak';
        this.game.events.emit('toast', { text: `Öncelikli hedef: bu ${OBJECT_TYPES[object].name.toLocaleLowerCase('tr')} ilk iş olarak ${verb}; boştaki işçiler koşuyor`, tone: 'info', icon: JOBS[job.type].marker });
      }
      this.select(null);
      this.selectBuilding(null);
      this.selectGuest(false);
      return;
    }
    this.select(null);
    this.selectBuilding(null);
    this.selectGuest(false);
  }

  /** Takip edilen (ya da listeden seçilip odaklanılan) karaktere kamerayı yumuşakça kaydırır. */
  updateCameraTarget(dt) {
    const targetId = this.followId ?? this.focusId;
    if (targetId !== null) this.focusPlace = null;
    if (this.focusPlace) {
      this.glideTo(this.focusPlace, dt);
      return;
    }
    if (targetId === null) {
      if (this.watch.move(this.camera, this.game.renderer, dt)) this.clampCamera(this.camera); // (54.3)
      return;
    }
    this.watch.release(); // bir sakine odaklanmak da kamerayı oynatmaktır
    const character = this.world.getCharacter(targetId);
    if (!character) {
      this.setFollow(null);
      this.focusId = null;
      return;
    }
    const { renderer } = this.game;
    const viewW = renderer.width / this.camera.zoom;
    const viewH = renderer.height / this.camera.zoom;
    const spot = this.followId === null ? freeSpot(renderer.canvas) : { x: 0.5, y: 0.5 }; // (57.1) kartların altında kalmasın
    const tx = character.x - viewW * spot.x;
    const ty = character.y - 8 - viewH * spot.y;
    const k = 1 - Math.exp(-dt * FOLLOW_SMOOTHING);
    this.camera.x += (tx - this.camera.x) * k;
    this.camera.y += (ty - this.camera.y) * k;
    this.clampCamera(this.camera);

    // Tek seferlik odaklanma hedefe varınca biter
    if (this.focusId !== null && Math.hypot(tx - this.camera.x, ty - this.camera.y) < 1) this.focusId = null;
  }

  /** (57) Kamera verilen noktaya (dünya pikseli) yumuşakça kayar; varınca bırakır. */
  glideTo(place, dt) {
    const { camera, game: { renderer } } = this;
    const k = 1 - Math.exp(-dt * FOLLOW_SMOOTHING);
    const spot = freeSpot(renderer.canvas);
    const tx = place.x - (renderer.width / camera.zoom) * spot.x;
    const ty = place.y - 8 - (renderer.height / camera.zoom) * spot.y;
    const from = { x: camera.x, y: camera.y };
    camera.x += (tx - camera.x) * k;
    camera.y += (ty - camera.y) * k;
    this.clampCamera(camera);
    if (Math.hypot(tx - camera.x, ty - camera.y) < 1 || (dt > 0 && Math.hypot(from.x - camera.x, from.y - camera.y) < 0.02)) this.focusPlace = null;
  }

  updateHover(dt, hovered) {
    const { input, renderer } = this.game;
    const point = input.getWorldPosition(this.camera);
    const visitor = point && !this.tools.isActive ? this.world.findVisitorAt(point.x, point.y) : null;
    const character = visitor ?? (point && !this.tools.isActive ? this.world.findCharacterAt(point.x, point.y) : null);
    const crew = !character && point && !this.tools.isActive ? this.world.findCrewAt(point.x, point.y) : null;
    const target = character ?? crew;
    const pet = point && !this.tools.isActive && this.game.state.animals.some((a) => a.hitTest?.(point.x, point.y));
    renderer.canvas.classList.toggle('is-pointing', Boolean(character) || Boolean(pet));

    this.hovered = hovered;
    this.hoveredCharacterId = character?.id ?? null;
    this.hoverRefresh -= dt;
    const key = hovered ? `${hovered.tileX},${hovered.tileY},${target?.id ?? ''}` : '';
    // Karo değişince ya da yapı durumu (meyve, ateş, inşaat) güncellensin diye arada bir yayınla
    if (key === this.hoverKey && (key === '' || this.hoverRefresh > 0)) return;
    this.hoverKey = key;
    this.hoverRefresh = HOVER_REFRESH_SECONDS;

    let info = hovered ? this.world.getTileInfo(hovered.tileX, hovered.tileY) : null;
    if (info && target) info = { ...info, character: { id: target.id, name: target.name, visitor: Boolean(visitor), guest: Boolean(target.isGuest), crew: Boolean(crew), label: target.isGuest || crew ? target.activityLabel : null } };
    if (info) info.job = this.jobs.jobAt(hovered.tileX, hovered.tileY)?.type ?? null;
    // (34.2) kilitli toprakta parsel ipucu (ad, boyut, içerik, fiyat, kota) ve çerçeve vurgusu
    const lockedParcel = info?.locked && !this.tools.isActive && !this.cinematic ? this.parcelAt(hovered.tileX, hovered.tileY) : null;
    this.hoverParcelId = lockedParcel?.id ?? null;
    if (info && lockedParcel) info.parcel = this.parcelTip(lockedParcel);
    this.game.events.emit('map:hover', info);
  }

  // ---------------------------------------------------------------------------
  // Çizim
  // ---------------------------------------------------------------------------

  /**
   * (34.4) Bir çizim katmanı: hata fırlatırsa konsola bir kez yazılır, o kare için yalnızca bu katman atlanır; çizim durumu
   * (dönüşüm, saydamlık) bir sonraki katman için temizlenir. space: 'world' (kamera uygulanır) ya da 'screen' (ekran koordinatı).
   */
  layer(name, space, draw) {
    const renderer = this.game.renderer;
    try {
      if (space === 'screen') renderer.resetCamera();
      else renderer.applyCamera(this.camera);
      draw();
    } catch (error) {
      reportLoopError(`çizim katmanı: ${name}`, error);
      renderer.ctx.globalAlpha = 1;
      renderer.resetCamera();
    }
  }

  render(renderer) {
    // (34.4) Kamera bozulduysa (NaN, dünya dışı) çizimden önce meydana döner
    safely('kamera denetimi', () => this.validateCamera());
    const hour = this.timeSystem.getHourFloat();
    const weather = this.game.state.weather;
    const season = getSeason(this.game.state.time.day);
    const freezing = this.game.state.heating.cold; // kışın odun bitti: ocaklar söndü
    // Çizim ortamı kareler arasında yeniden kullanılır (her karede yeni nesne ve küme üretilmez)
    const env = this.renderEnv ?? (this.renderEnv = { sleepingHomes: new Set(), smokingHomes: new Set() });
    setExpressionContext(this.game.state); // (29.8) beden dili çizim bağlamı (oyun durumu değil)
    env.time = this.animationTime;
    env.hour = hour;
    env.season = season.key;
    env.butterflies = season.butterflies;
    env.windowsLit = hour >= 18.5 || hour < 6.5;
    env.raining = isRainActive(weather);
    env.sleepingHomes.clear();
    env.smokingHomes.clear(); // odun bitince bacalardan duman tütmez
    for (const c of this.world.characters) {
      if (c.isSleeping && c.insideBuildingId) env.sleepingHomes.add(c.insideBuildingId);
      if (!freezing && c.homeId !== null) env.smokingHomes.add(c.homeId);
    }
    env.relics = relicMask(this.game.state); // (13. aşama) Belediye Konağı'nda sergilenen yadigârlar
    // (14. aşama) süren mevsim festivalinin teması (kışın fenerler parıldar, şölen ateşi harlanır)
    env.festivalTheme = this.game.state.events.festival.active ? this.game.state.events.festival.theme ?? null : null;
    const view = this.camera.getViewBounds(renderer.width, renderer.height);
    const queue = this.queue;
    const layer = (name, space, draw) => this.layer(name, space, draw);

    layer('zemin', 'world', () => {
      this.map.renderGround(renderer, this.camera, this.animationTime, season.key, { wet: env.raining });
      this.weatherFx.drawGround(renderer);
      if (!this.cinematic) this.drawSelectionGround(renderer);
    });

    // Derinlik sıralı katman: ağaçlar, kayalar, yapılar ve karakterler birlikte sıralanır
    layer('nesneler', 'world', () => this.map.queueObjects(queue, renderer, this.camera, season.key));
    layer('yapılar', 'world', () => {
      for (const building of this.world.buildings) {
        if (!building.isVisible(view)) continue;
        try {
          building.queueDraw(queue, env);
        } catch (error) {
          reportLoopError(`yapı çizimi: ${building.type}`, error); // bir yapının hatası ötekileri saklamaz
        }
      }
    });
    layer('canlılar', 'world', () => {
      for (const character of this.world.characters) character.queueDraw(queue);
      for (const visitor of this.world.visitors) visitor.queueDraw(queue);
      for (const guest of this.world.guests) {
        guest.queueDraw(queue);
        this.guestFx.queue(queue, guest, this.game.state.activeGuest?.type, env.time);
      }
      for (const crew of this.world.crews) crew.queueDraw(queue); // (39.0) Kervan Ustaları
      for (const t of this.world.travelers) t.queueDraw(queue); // (57)
      for (const animal of this.game.state.animals) animal.queueDraw(queue, env);
      for (const boat of this.world.boats ?? []) boat.queueDraw(queue, env);
    });
    layer('şenlik süsleri', 'world', () => {
      this.queueFestivalDecor(env);
      this.mahalle.queueDraw(queue, env); // (56) mahalle sahnelerinin küçük görselleri
      queueEchoes(queue, this.echoes, this.world, env.time); // (57) kararların anı ve izi
    });
    layer('güneş gölgeleri', 'screen', () => this.gfx.beforeObjects(renderer, this.camera, queue, hour, weather)); // (G) gölgeler ve su aynası
    layer('derinlik kuyruğu', 'world', () => {
      try {
        queue.flush(renderer);
      } finally {
        queue.clear(); // kuyruk yarıda kalırsa bir sonraki kareye artık öğe taşınmasın
      }
    });

    layer('yapı efektleri', 'world', () => {
      for (const building of this.world.buildings) building.drawEffects(renderer, env);
    });
    layer('karakter efektleri', 'world', () => {
      for (const character of this.world.characters) character.drawEffects(renderer, this.animationTime);
      for (const crew of this.world.crews) crew.drawEffects(renderer, this.animationTime); // (39.0)
      for (const boat of this.world.boats ?? []) boat.drawEffects(renderer, this.animationTime);
    });
    layer('yapraklar ve bulutlar', 'world', () => {
      this.leaves.draw(renderer);
      this.weatherFx.drawClouds(renderer, this.camera, weather, this.map, this.animationTime);
      this.weatherFx.drawMist(renderer, this.camera, weather, this.map, this.animationTime);
    });
    layer('kilitli parseller', 'world', () => {
      this.map.renderLocked(renderer, this.camera); // (34.1) kilitli parseller soluk ve sisli, açık alanın kenarında ince çizgi
      if (!this.cinematic) this.drawParcelFrames(renderer); // (34.2) üstüne gelinen / kart açık parsel çerçevesi, satın alma sevinci
    });

    layer('gece ve ışıklar', 'world', () => {
      const lights = this.lights ?? (this.lights = []);
      lights.length = 0;
      for (const building of this.world.buildings) building.collectLights(lights, env);
      const festivalVenue = this.festivalVenue();
      if (festivalVenue) this.festivalFx.collectLights(lights, festivalVenue, env.festivalTheme, this.game.state.seasonFestival);
      if (festivalVenue) this.festivalScene.collectLights(lights); // (54.0) sahnenin üstündeki fenerler
      this.collectStallLights(lights, hour);
      collectEchoLights(lights, this.echoes, hour); // (57)
      const fair = currentFair(this.game.state);
      const fairSite = fair ? fairVenue(this.world) : null;
      if (fair && fairSite) this.fairDecor.collectLights(lights, fairSite, fair.type, fair.phase, currentFeastOf(this.game.state));
      // (G) efektler kapalıysa klasik örtü (DayNightOverlay), açıksa WebGL kanalı
      this.gfx.drawAtmosphere(renderer, { camera: this.camera, hour, lights, weather, seasonTint: season.tint, map: this.map, time: this.animationTime, dayNight: this.dayNight, snow: season.key === 'winter' });
    });

    // Atmosferin üstü: ateşböcekleri, yağmur, balonlar, iş işaretleri, araç önizlemesi ve imleç gece de net görünsün
    layer('atmosfer üstü', 'world', () => {
      const festivalVenue = this.festivalVenue();
      const fair = currentFair(this.game.state);
      const fairSite = fair ? fairVenue(this.world) : null;
      this.fireflies.draw(renderer, view, fireflyIntensity(weather, hour), this.animationTime, season.fireflies);
      if (festivalVenue) this.festivalFx.draw(renderer, festivalVenue, this.animationTime, env.festivalTheme, this.game.state.seasonFestival);
      if (fair && fairSite) this.fairDecor.draw(renderer, fairSite, this.animationTime, fair.type, fair.phase, currentFeastOf(this.game.state));
      this.stallShow.draw(this.stall.show, renderer, this.animationTime); // (54.1)
      const party = this.game.state.social.party;
      if (party && this.game.state.totalMinutes < party.until) this.confetti.draw(renderer, party, this.animationTime, view);
      const ageParty = this.game.state.goldenAge?.celebration;
      if (ageParty && this.game.state.totalMinutes < ageParty.until) this.ageConfetti.draw(renderer, ageParty, this.animationTime, view);
      const feast = this.game.state.heirloom?.feast;
      if (feast && this.game.state.totalMinutes < feast.until) this.heirloomConfetti.draw(renderer, feast, this.animationTime, view);
      for (const guest of this.world.guests) this.guestFx.drawNotes(renderer, guest, this.animationTime);
      this.chimeWaves.draw(renderer, towerOf(this.game.state), this.animationTime);
    });
    layer('yağmur ve şimşek', 'screen', () => {
      const daylight = 1 - Math.min(1, getAmbientColor(hour).a / 0.55);
      this.weatherFx.drawRain(renderer, this.camera, weather, daylight);
      this.weatherFx.drawLightning(renderer);
    });
    layer('yapı üst katmanı', 'world', () => {
      for (const building of this.world.buildings) building.drawOverlay(renderer, env);
      if (!this.cinematic) drawJobMarkers(renderer, this.jobs.jobs, this.animationTime);
      for (const character of this.world.characters) character.drawOverlay(renderer);
      for (const visitor of this.world.visitors) visitor.drawOverlay(renderer);
      for (const guest of this.world.guests) guest.drawOverlay(renderer);
      for (const crew of this.world.crews) crew.drawOverlay(renderer); // (39.0) Kervan Ustaları
      for (const animal of this.game.state.animals) animal.drawOverlay(renderer);
      if (!this.cinematic) this.mahalle.drawOverlay(renderer, this.animationTime); // (56)
      if (!this.cinematic) drawTroubleMark(renderer, this.troubles, this.animationTime); // (57.1)
    });
    // (25.2) Usta / çırak / bilge konuşma baloncukları (ekran koordinatında, net yazı)
    layer('balonlar', 'screen', () => {
      // (29.8) balon sınırı 12: öncelik seçili sakin (konuşma, düşünce), sonra konuşmalar, sonra düşünceler
      const budget = this.expression.beginFrame(renderer);
      const sel = this.selectedId;
      budget.priorityIds = sel !== null ? this.talk.partnersOf(sel) : null; // (55) seçili sakin ve konuştuğu kişi öncelikli
      const minutes = this.game.state.totalMinutes;
      drawSpeechBubbles(renderer, this.camera, this.world.characters, budget, sel, 1);
      drawThoughtBubbles(renderer, this.camera, this.world.characters, minutes, budget, sel, 1);
      drawSpeechBubbles(renderer, this.camera, this.world.characters, budget, sel, 2);
      if (this.world.travelers.length) drawSpeechBubbles(renderer, this.camera, this.world.travelers, budget, sel, 2); // (57)
      drawSpeechBubbles(renderer, this.camera, this.world.guests, budget, sel, 2); // (26.3) ozanın şarkıları, seyyahın masalları
      drawThoughtBubbles(renderer, this.camera, this.world.characters, minutes, budget, sel, 2);
      if (!this.cinematic) this.expression.draw(renderer, this.camera, this.game.state, this.animationTime, sel, this.hoveredCharacterId);
    });
    if (this.cinematic) {
      renderer.resetCamera();
      return; // fotoğraf modunda imleç, seçim ve araç önizlemesi çizilmez
    }
    layer('seçim, araç ve imleç', 'world', () => {
      this.drawSelectedBuilding(renderer);
      if (this.tools.isActive) {
        this.tools.render(renderer, env, this.camera);
      } else if (this.hovered && this.hoveredCharacterId === null) {
        const { tileX, tileY } = this.hovered;
        drawTileCursor(renderer, tileX, tileY, this.animationTime, this.map.isBuildable(tileX, tileY));
      }
    });
    renderer.resetCamera();
  }

  /** (14. aşama) Mevsim festivalinin süslemeleri: çiçek kemerleri, sofralar, hasat sepeti, kardan adam... */
  queueFestivalDecor(env) {
    this.queueStall(); // (54.1)
    this.festivalScene.queueDraw(this.queue, FESTIVAL_SPRITES); // (53) yarışın sepeti ve çiçekleri
    const sf = this.game.state.seasonFestival;
    if (sf.stage !== 'active') return;
    const elapsed = this.game.state.totalMinutes - (sf.startedAt ?? 0);
    const made = this.festivalScene.snowStage(); // (54.2) sakinlerin yaptığı kadarı; perdesiz şenlikte eski saat kuralı
    const snowStage = made?.stage ?? SNOWMAN_STAGES.filter((m) => elapsed >= m).length - 1;
    for (const d of sf.decor) {
      if (d.kind === 'snowman' && snowStage < 0) continue;
      const sprite = getFestivalDecorSprite(d.kind, { frame: Math.floor(env.time * 3), stage: snowStage, bare: made?.bare, season: env.season });
      if (!sprite) continue;
      this.queue.addImage(d.y, sprite, Math.round(d.x - sprite.width / 2), Math.round(d.y - sprite.height + 2));
    }
  }

  /** (54.1) Şenlik tezgâhı ve sürprizin haritadaki parçası (kazan). Tezgâhtar gelene dek tabela durur. */
  queueStall() {
    const { site, today, show } = this.stall;
    if (today && site) this.queue.addImage(site.py - 2, getStallSprite(today.k, !this.stall.sellerHere), site.px - (STALL_ART.width >> 1), site.py - STALL_ART.height + 1);
    this.stallShow.queueDraw(show, this.queue, this.animationTime);
  }

  collectStallLights(lights, hour) {
    const { site, today, show } = this.stall;
    if (today && site && hour >= 17.5) lights.push(Object.assign((this.stallLight ??= {}), { x: site.px, y: site.py - 14, radius: 44, color: STALL_LIGHT, intensity: 0.7, glow: 0.18 }));
    this.stallShow.collectLights(show, lights, this.animationTime);
  }

  /** Şenlik sürüyorsa yapıldığı yer, yoksa null. */
  festivalVenue() {
    const festival = this.game.state.events.festival;
    return festival.active ? this.world.getBuilding(festival.venueId) : null;
  }

  drawSelectedBuilding(renderer) {
    const building = this.selectedBuildingId !== null ? this.world.getBuilding(this.selectedBuildingId) : null;
    if (!building) return;
    const { w, h } = building.definition.size;
    drawAreaCursor(renderer, building.tileX, building.tileY, w, h, this.animationTime, true, false);
  }

  /** Seçili karakterin (ya da 27.3: seçili gezgin konuğun) ayak altı halkası ve gideceği yolun noktalı çizgisi. */
  drawSelectionGround(renderer) {
    const character = this.selectedId !== null ? this.world.getCharacter(this.selectedId) : this.guestSelected ? this.world.guests[0] ?? null : null;
    if (!character) return;

    const points = character.remainingWaypoints();
    if (points.length > 0) {
      const offset = (this.animationTime * 12) % PATH_DOT_SPACING;
      let travelled = 0;
      let prev = { x: character.x, y: character.y };
      for (const point of points) {
        const dx = point.x - prev.x;
        const dy = point.y - prev.y;
        const length = Math.hypot(dx, dy);
        const start = (((offset - travelled) % PATH_DOT_SPACING) + PATH_DOT_SPACING) % PATH_DOT_SPACING;
        for (let d = start; d < length; d += PATH_DOT_SPACING) {
          const x = Math.round(prev.x + (dx * d) / length);
          const y = Math.round(prev.y + (dy * d) / length);
          renderer.fillRect(x, y + 1, 1, 1, PATH_DOT_SHADOW); // her zeminde okunsun diye gölgeli
          renderer.fillRect(x, y, 1, 1, PATH_DOT_COLOR);
        }
        travelled += length;
        prev = point;
      }
      const last = points[points.length - 1];
      renderer.drawImage(getTargetMarker(), Math.round(last.x) - 2, Math.round(last.y) - 2);
    }

    if (character.visible) {
      const ring = getSelectionRing(Math.floor(this.animationTime * 2.5));
      renderer.drawImage(ring, Math.round(character.x) - 7, Math.round(character.y) - 3);
    }
  }
}
