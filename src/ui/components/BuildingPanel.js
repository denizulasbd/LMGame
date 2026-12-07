// Yapı Bilgi Paneli: haritada bir yapıya (ya da harabeye) tıklayınca sağ sütunda açılır.
//   - küçük resim (seviyesine / yıkık hâline göre), ad, seviye rozeti, kategori ve açıklama
//   - orada çalışanlar ya da yaşayanlar: isme tıklayınca sakin seçilir ve kamera ona kayar
//   - üretim: kişi başı saatlik üretim ve verim çarpanları (mevsim, ağaçlar, yağmur, biyom, seviye)
//   - stok ve türüne özgü durum satırları (handaki sıcak yemek, çalıdaki meyve, kiler...)
//   - Yükselt / Onar (maliyet ve gerekçeyle), sürmekte olan işin ilerlemesi ve iptali, Yık
//   - (9. aşama) evde yaşayan aile (eşler, çocuklar); iş yerinde çalışanları "İşten Çıkar" ile görevden
//     alma ve geri alma; zanaat atölyesinde üretim seçimi, tezgâhtaki iş ve depodaki ekipman
//   - (11. aşama) şifacı kulübesinin ot ve iksir stoğu, belediye fermanları (ilan et düğmeleri), fırtına hasarı
//     ve onarımı
//   - (13. aşama) limanda "Lüks ve Egzotik Mallar" (altınla sipariş); Belediye Konağı'nda sergilenen yadigârlar ve
//     altın fermanları; iş yerlerinde "İşçi Ata" ile sakini sabitleme (yalnızca orada çalışır) ve sabitlemeyi kaldırma
//   - (12. aşama) Bilgelik Evi'nin araştırma kartları (Araştır düğmesi, ilerleme) ve okulu; limanın fazlalık
//     ihracatı sınırı, ihracat sandığı, tekne durumu ve Kasaba Hazinesi; harikanın aşamaları
//   - (23. aşama) kriz bölümü: yanan yapıda ilerleme ve "Acil Seferberlik" (28.1), hasarlı yapıda "Tamir Et" (maliyetin %50'si + 25 altın,
//     anında), Su Kuyusu'nun etkileri, Gözcü Kulesi'nde bekçiler ve bekleyen haydut baskınının üç çözüm yolu
//   - (10. aşama) yan ürün (ağılda yiyecek, madende taş), değirmen-fırının işleme satırları (1 yiyecek -> 1
//     ekmek), ekipmanın asıl (demir / yün) ve eski usul tarifi, ağıldaki koyunlar, belediyenin etkileri
// Panel oyun durumunu yalnızca okur; istekleri olay olarak yayınlar (ui:startProject, ui:cancelProject,
// ui:demolishBuilding, ui:selectCharacter, ui:dismissWorker, ui:rehireWorker, ui:setCraftMode, ui:civicProject,
// ui:startResearch, ui:setExportThreshold, ui:prepareCrate, ui:buyLuxury, ui:buyRelic, ui:goldDecree, ui:pinWorker,
// ui:unpinWorker, ui:emergencyMuster, ui:repairBuilding, ui:raidChoice). Ne
// değiştiğini anlamak için her karede kısa bir anahtar üretir; anahtar değişmedikçe DOM'a dokunmaz.
import { CLOCK_GEAR } from '../../data/goldenAge.js';
import { decorKey, decorSection } from './decorCards.js';
import { justiceKey, justiceSection } from './justiceCards.js'; // (32.2)
import { royalKey, royalSection } from './renownCards.js'; // (32.3)
import { CIVIC_TEXT } from '../../data/civic.js'; // (37.0)
import { universityKey, universitySection, academyUniversityLine } from './universityCards.js'; // (32.4)
import { clubKey, clubSection } from './clubCards.js'; // (32.5)
import { moveKey, moveSection } from './moveCards.js'; // (34.4)
import { herdLines } from './herdCards.js'; // (35.2)
import { MOVE_TEXT } from '../../data/moving.js';
import { HEARTH_MONUMENT, HEARTH_MONUMENT_TEXT } from '../../data/hearthMonument.js'; // (45.2, Bölüm 5)
import { nearbyHomesOfMonument } from '../../systems/HearthMonument.js'; // (45.2, Bölüm 5)
import { BUILDINGS, mendSpec, PROJECT_WORDS } from '../../data/buildings.js';
import { STORM } from '../../data/dilemmas.js';
import { RESOURCES, RESOURCE_KEYS, formatCost } from '../../data/resources.js';
import { TOWN_HALL, CIVIC_PROJECTS, CIVIC_PROJECT_KEYS, TOWN_BUFFS } from '../../data/town.js';
import { civicStatus, CivicSystem } from '../../systems/CivicSystem.js';
import { EQUIPMENT, EQUIPMENT_KEYS, CRAFT_MODES, WEAR_TEXT } from '../../data/equipment.js';
import { getSeason } from '../../data/seasons.js';
import { RESEARCH, RESEARCH_KEYS, SCHOOL } from '../../data/research.js';
import { EXPORT } from '../../data/trade.js';
import { researchStatus } from '../../systems/ResearchSystem.js';
import { portCargoValue, exportExcess, cratePreview, boatStatus, boatCapacity, grandVoyageStatus, harborVolume, shownDailyLimit } from '../../systems/HarborSystem.js';
import { relicExportValue } from '../../systems/Luxury.js';
import { rallyStatus, isRallyActive, RALLY } from '../../systems/RallySystem.js';
import { lacking } from '../../systems/Equipment.js';
import { countFailingEquipment } from '../../systems/EquipmentWear.js'; // (40.1)
import { arePartners } from '../../systems/RelationshipSystem.js';
import { getStructureSprite } from '../../art/sprites/index.js';
import { getIconDataURL, getAnyIconURL } from '../../art/ui/index.js';
import { el } from '../dom.js';
import { adoptTip } from './HoverTip.js';
import { LOYALTY_SOURCES } from '../../data/loyalty.js';
import { luxuryCards, relicShelf, goldDecreeCards } from './luxuryCards.js';
import { ACTIVITY_SKILLS, SKILL_LEVELS } from '../../data/skills.js';
import { skillLevel } from '../../systems/SkillSystem.js';
import { storedMasterworks, exhibitedMasterworks, masterworkHappiness, masterworkPrice } from '../../systems/Masterworks.js';
import { MASTERPIECE_BY_ACTIVITY, MASTERPIECES, MASTERWORK } from '../../data/masterpieces.js';
import { EXPLORATION, EXOTIC_ITEMS, INSCRIPTIONS, INSCRIPTION_KEYS, VINE } from '../../data/exploration.js';
import { expeditionLaunchStatus, pickParty, decodeStatus } from '../../systems/Exploration.js';
import { AESTHETIC, ORNAMENTAL_TREES, DARKNESS } from '../../data/landscape.js';
import { aestheticLevel } from '../../systems/Landscape.js';
import { RELIEF, REVOLT, PETITION_KINDS } from '../../data/citizens.js';
import { trustValue, trustLevel } from '../../systems/Citizens.js';
import { reliefStatus, trustWelfare } from '../../systems/TrustSystem.js';
import { formatRemaining } from '../../systems/Petitions.js';
import { TAX_RATES, TAX_RATE_KEYS, TAX, LEVY, DECREES, DECREE_ITEMS } from '../../data/crown.js';
import { estimateTax, levyAmount, levyPlan, decreeStatus, reputationLevel, taxLockLeft } from '../../systems/Crown.js';
import { mendSpecFor, instantRepairCost, wellNear, defenseStatus } from '../../systems/Crisis.js';
import { FIRE, WELL, GUARD, REPAIR } from '../../data/crisis.js';
import { raidCard } from './crisisCards.js';
import { productionOf, storageLimit, cropOf, hasGranary } from '../../systems/Granary.js';
import { processingOf } from '../../systems/Recipes.js';
import { recipeKey, recipeSection } from './recipeCards.js';
import { fieldKey, fieldSection } from './fieldCards.js'; // (35.4)
import { cellarKey, cellarSection } from './cellarCards.js'; // (35.6)
import { CROPS, AGRI_KEYS, SPOILAGE } from '../../data/crops.js';
import { INN_SHERBET, GARMENT, CLOTH_WELFARE } from '../../data/refinery.js';
import { CONTRACTS, MARKET, IMPORTS, IMPORT_KEYS } from '../../data/tradePost.js';
import { contractStatus, importStatus, priceMultiplier, shipDocked, marketSummary } from '../../systems/TradePost.js'; // (44) marketSummary: piyasa satırı + pazar doydu cümlesi
import { cycleSummary } from '../../systems/MarketCycle.js'; // (40.2)
import { upkeepBuildingLine } from '../../systems/Upkeep.js'; // (40.3)
import { aestheticPenaltyInfo } from '../../systems/Synergy.js'; // (40.4)
import { decorEffectLines } from '../../systems/Decorations.js'; // (46.0)
import { DECOR_TEXT } from '../../data/decorations.js'; // (46.0)
import { clothWelfare } from '../../systems/Refinery.js';
import { DOCTRINES, DOCTRINE_KEYS } from '../../data/doctrines.js';
import { GRANDMASTER, PROFESSIONS } from '../../data/apprenticeship.js';
import { grandmasterAt, grandmasterMasterworkMultiplier } from '../../systems/Grandmaster.js';
import { doorOpen, apprenticesAt, pickMaster, acceptsApprentice, canApprentice, apprenticeSlots } from '../../systems/Apprenticeship.js';
import { headOf } from '../../systems/Lineage.js';
import { FEAST, TIERS as FEAST_TIERS } from '../../data/feast.js';
import { currentFeastOf } from '../../systems/Feast.js';
import { currentFair } from '../../systems/Fair.js';
import { condolenceStatus, riteWindow } from '../../systems/Rites.js';
import { foodSupply } from '../../systems/TownStatus.js';
import { RITE_RULES } from '../../data/rites.js';
import { engineOn } from '../../systems/Engines.js';
import { missingText, missingHintText, upgradeSpecFor, hasFirstUpgradeDiscount } from '../../systems/UpgradeCost.js'; // (43.1)
import { LINK_TEXT } from '../../data/links.js'; // (43.1)

const thumbnailCache = new Map();

function thumbnailURL(type, level, ruined, wonderStage = 0) {
  const key = `${type}:${level}:${ruined}:${wonderStage}`;
  if (!thumbnailCache.has(key)) thumbnailCache.set(key, getStructureSprite(type, { level, ruined, wonderStage: wonderStage || undefined }).toDataURL());
  return thumbnailCache.get(key);
}

/** "120 odun, 40 taş" */
const cargoText = (cargo) =>
  Object.entries(cargo)
    .map(([r, v]) => `${v} ${RESOURCES[r].name.toLocaleLowerCase('tr')}`)
    .join(', ');

const percent = (value) => `%${Math.round(value * 100)}`;

const signed = (v) => `${v > 0 ? '+' : v < 0 ? '−' : '±'}${Math.abs(v)}`;

/** (30.3) Vergi kademesinin sadakat etkisi (düğme ipucu). */
export function taxLoyaltyText(rate, current) {
  const daily = LOYALTY_SOURCES.taxDaily[rate] ?? 0;
  const collected = LOYALTY_SOURCES.taxCollected[rate] ?? 0;
  const raise = rate === 'heavy' && current !== 'heavy' ? ` · geçişte ${signed(LOYALTY_SOURCES.taxRaisedToHeavy)}` : '';
  return `Günlük: herkes ${signed(daily)} sadakat · tahsilatta ${signed(collected)}${raise}`;
}

export class BuildingPanel {
  constructor(game) {
    this.slot = 'cards'; // (17. aşama) sağ alt köşedeki bağımsız bilgi kartı
    this.events = game.events;
    this.buildingId = null;
    this.lastKey = '';

    this.thumb = el('img', { className: 'building-thumb', alt: '' });
    this.name = el('h2', { className: 'character-name' });
    this.badge = el('span', { className: 'building-badge' });
    this.meta = el('div', { className: 'character-meta' });
    this.description = el('div', { className: 'building-description' });
    this.progress = el('div', { className: 'need-bar building-progress' }, [el('span', { className: 'need-fill need-fun' })]);
    this.people = el('div', { className: 'building-people' });
    this.crafting = el('div', { className: 'building-crafting' });
    this.cropBox = el('div', { className: 'building-crafting building-crops' }); // (24. aşama) bahçenin ekim tercihi
    this.fieldBox = el('div', { className: 'building-crafting building-field', hidden: true }); // (35.4) Büyük Tarla
    this.recipeBox = el('div', { className: 'building-crafting building-recipes', hidden: true }); // (35.3) işleme tarif seçimi
    this.cellarBox = el('div', { className: 'building-crafting building-cellar', hidden: true }); // (35.6) Şaraphane mahzeni
    this.decrees = el('div', { className: 'building-decrees' });
    this.research = el('div', { className: 'building-decrees building-research' });
    this.harbor = el('div', { className: 'building-decrees building-harbor' });
    this.tradeBox = el('div', { className: 'building-decrees building-trade' }); // (24.3) Ticaret İskelesi / Kervan Konağı
    this.apprenticeBox = el('div', { className: 'building-decrees building-apprentice' }); // (25.2) çıraklık
    this.luxury = el('div', { className: 'building-decrees building-luxury' });
    this.bell = el('div', { className: 'building-decrees building-bell' });
    this.feastBox = el('div', { className: 'building-decrees building-feast', hidden: true }); // (27.3) Büyük Ziyafet Sofrası
    this.trustBox = el('div', { className: 'building-decrees building-trust' }); // (21. aşama) Yönetim Güveni
    this.riteBox = el('div', { className: 'building-decrees building-rite', hidden: true }); // (29.7) anma töreni, Taziye Sofrası, kitabe
    this.crownBox = el('div', { className: 'building-decrees building-crown' }); // (22. aşama) iç vergi ve Krallık
    this.crisisBox = el('div', { className: 'building-decrees building-crisis' }); // (23. aşama) yangın, tamir, kuyu, kule
    this.decorBox = el('div', { className: 'building-decrees building-decor', hidden: true }); // (31. aşama) Kasaba Süsleri
    this.justiceBox = el('div', { className: 'building-decrees building-justice', hidden: true }); // (32.2) Adalet Sarayı
    this.royalBox = el('div', { className: 'building-decrees building-royal', hidden: true }); // (32.3) Kraliyet Lütfu
    this.universityBox = el('div', { className: 'building-decrees building-university', hidden: true }); // (32.4) Darülfünun
    this.clubBox = el('div', { className: 'building-decrees building-club', hidden: true }); // (32.5) hobi evleri
    this.moveBox = el('div', { className: 'building-decrees building-move', hidden: true }); // (34.4) Taşı
    this.expedition = el('div', { className: 'building-decrees building-expedition' });
    this.inscriptions = el('div', { className: 'building-decrees building-inscriptions' });
    this.pickerFor = null; // "İşçi Ata" listesi açık olan yapı
    // (18. aşama) Mahalle tabelasının adı: yazıp Enter (ya da kutudan çıkınca) kaydedilir, Esc vazgeçer
    this.signInput = el('input', { className: 'sign-name-input', type: 'text', maxLength: 24, placeholder: 'Sokağa / semte bir ad ver' });
    this.signInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') this.signInput.blur();
      if (e.key === 'Escape') {
        this.signInput.value = this.signLabel ?? '';
        this.signInput.blur();
      }
      e.stopPropagation();
    });
    this.signInput.addEventListener('blur', () => {
      if (this.buildingId !== null && this.signInput.value.trim()) this.events.emit('ui:renameSign', { id: this.buildingId, name: this.signInput.value });
    });
    this.sign = el('div', { className: 'building-decrees building-sign', hidden: true }, [el('div', { className: 'decree-title', text: 'Tabelanın adı' }), this.signInput]);
    this.lines = el('div', { className: 'building-lines' });
    this.upgrade = el('div', { className: 'building-upgrade' });
    this.tradeButton = this.button('Takas Penceresini Aç', 'Gezgin tüccarla takas et', () => this.events.emit('ui:openTrade'));
    this.tradeButton.classList.add('building-demolish');
    this.demolishButton = this.button('Yık', 'Yapıyı yık (yarı maliyet iade edilir)', () =>
      this.events.emit('ui:demolishBuilding', this.buildingId)
    );
    this.demolishButton.classList.add('building-demolish');
    const close = this.button('✕', 'Kapat (Esc)', () => this.events.emit('ui:selectBuilding', null));
    close.classList.add('character-close');

    this.element = el('div', { className: 'panel character-panel building-panel ui-interactive', hidden: true }, [
      close,
      el('div', { className: 'character-header' }, [
        el('div', { className: 'building-thumb-frame' }, [this.thumb]),
        el('div', { className: 'character-identity' }, [this.name, this.badge, this.meta]),
      ]),
      this.description,
      this.progress,
      this.moveBox, // (34.4) Taşı: panelin üstünde, uzun panellerde kaydırmadan görünsün
      this.people,
      this.cropBox,
      this.fieldBox, // (35.4)
      this.recipeBox, // (35.3)
      this.cellarBox, // (35.6)
      this.crafting,
      this.decrees,
      this.research,
      this.harbor,
      this.tradeBox,
      this.apprenticeBox,
      this.luxury,
      this.feastBox,
      this.crownBox,
      this.trustBox,
      this.riteBox,
      this.crisisBox,
      this.decorBox,
      this.justiceBox,
      this.royalBox,
      this.universityBox,
      this.clubBox,
      this.bell,
      this.expedition,
      this.inscriptions,
      this.sign,
      this.lines,
      this.upgrade,
      this.tradeButton,
      this.demolishButton,
    ]);

    game.events.on('building:selected', (id) => {
      this.buildingId = id;
      this.element.hidden = id === null;
      this.lastKey = '';
    });
    // (33.0) Ferman / tahsildar çipi: paneli Krallık bölümüne kaydır (bölüm çizilince)
    game.events.on('ui:scrollToCrown', () => {
      this.crownScroll = true;
      this.lastKey = '';
    });
  }

  button(label, title, onClick) {
    const b = el('button', { className: 'hud-btn', type: 'button', text: label, title, tabIndex: -1 });
    b.addEventListener('mousedown', (e) => e.preventDefault());
    b.addEventListener('click', onClick);
    return b;
  }

  render(game) {
    if (this.buildingId === null) return;
    const state = game.state;
    const building = state.buildings.find((b) => b.id === this.buildingId);
    if (!building) {
      this.element.hidden = true;
      return;
    }
    this.lastState = state;
    const lines = this.describe(building, state);
    const people = this.peopleOf(building, state);
    const next = this.nextStep(building);
    const affordable = next ? Object.entries(next.spec.cost).every(([r, v]) => state.resources[r] >= v) : false;
    const craftKey = building.definition.crafting
      ? [building.craftMode, building.craft?.item, Math.floor(building.craftRatio * 20), building.craftStatus, countFailingEquipment(state.characters), EQUIPMENT_KEYS.map((k) => state.equipment[k]).join(',')].join(':')
      : '';
    const decreeKey = building.definition.civic
      ? CIVIC_PROJECT_KEYS.map((id) => {
          const st = civicStatus(state, id, building.functional);
          return `${st.ok}:${st.reason}:${st.level}`;
        }).join(',') + `:${state.doctrine?.chosen}`
      : '';
    const researchKey = building.definition.academy
      ? [
          state.research.active?.id,
          state.doctrine?.chosen,
          state.research.active ? Math.floor((state.research.active.progress / RESEARCH[state.research.active.id].work) * 100) : 0,
          RESEARCH_KEYS.map((id) => researchStatus(state, id, this.academyReady(building)).reason).join(','),
        ].join(':')
      : '';
    const harborKey =
      building.type === 'harbor'
        ? [
            building.exportThreshold,
            JSON.stringify(building.crate),
            JSON.stringify(cratePreview(state)),
            JSON.stringify(exportExcess(state, building.exportThreshold)),
            boatStatus(state),
            harborVolume(state).units,
            shownDailyLimit(state),
            JSON.stringify(grandVoyageStatus(state)),
            state.resources.gold,
            state.trade.shipments,
            cycleSummary(state).key,
            JSON.stringify(state.tradePost?.market), // (44) Liman satışı pazarı değiştirir
          ].join(':')
        : '';
    const luxuryKey =
      building.type === 'harbor' || building.definition.civic
        ? [JSON.stringify(state.luxury), state.resources.gold, Math.floor((state.buffs.spices ?? 0) / 60), Math.floor((state.buffs.goldBonus ?? 0) / 60), Math.floor((state.buffs.royalArchitects ?? 0) / 60), state.time.day, state.buildings.length].join(':')
        : '';
    const pickerKey = this.pickerFor === building.id ? this.workerCandidates(building, state).map((o) => `${o.character.id}:${o.character.name}:${o.level}:${o.pinnedTo}`).join(',') : '';
    const crownKey = building.type === 'fountain' || building.definition.civic ? JSON.stringify([state.tax?.rate, state.tax?.lockedUntil, Math.floor(taxLockLeft(state) / 60), state.tax?.last, Math.floor(((state.tax?.nextAt ?? 0) - state.totalMinutes) / 60), state.crown, Math.floor((state.crown?.nextLevyAt - state.totalMinutes) / 60), levyAmount(state), state.crown?.decree ? decreeStatus(state, state.crown.decree) : null, estimateTax(state), state.resources, this.heavyArmed === true, state.renown ?? null, engineOn('renown') ? state.time.hour : 0]) : '';
    const bellKey = (building.type === 'fountain' || building.definition.civic ? crownKey : '') + (building.type === 'fountain' || building.definition.civic ? `${JSON.stringify(rallyStatus(state))}:${isRallyActive(state)}:${Math.round(trustValue(state))}:${JSON.stringify(state.trust?.revolt?.rioters ?? null)}:${state.trust?.revolt?.raids?.length ?? 0}:${JSON.stringify(reliefStatus(state, 'food'))}:${JSON.stringify(reliefStatus(state, 'gold'))}:${(state.petitions?.list ?? []).map((p) => `${p.id}${p.status}${Math.floor((p.deadline - state.totalMinutes) / 60)}`).join(',')}` : '');
    // (16. aşama) keşif seferi (liman, belediye) ve kadim yazıtlar (Bilgelik Evi)
    const exploreKey =
      building.type === 'harbor' || building.type === 'townHall' || building.definition.academy
        ? JSON.stringify([
            state.exploration,
            state.dilemma.expedition ? [state.dilemma.expedition.members, state.dilemma.expedition.log?.length, Math.floor((state.dilemma.expedition.until - state.totalMinutes) / 60)] : null,
            expeditionLaunchStatus(state, building.type).reason,
          ])
        : '';
    // (23. aşama) kriz: yangın ilerlemesi, tamir bedeli, bekleyen baskın, kule ve bekçiler
    const crisisKey = this.crisisKeyOf(building, state);
    // (24. aşama) ekim tercihi ve silo / bozulma durumu
    const cropKey = cropOf(building) || building.definition.granary ? [building.crop, hasGranary(state), JSON.stringify(state.granary?.spoiled ?? {})].join(':') : '';
    // (24.3) dış ticaret: ziyaret, sözleşmeler, pazar, ithalat stoğu ve ilgili stoklar
    const tradeKey = building.type === 'tradingPost' ? JSON.stringify([state.tradePost, state.resources, Math.floor(state.totalMinutes / 60), cycleSummary(state).key]) : '';
    // (27.3) Büyük Ziyafet Sofrası (meydan havuzu, Belediye Konağı): sofra, evre, ikram sayacı ve bonus bitişleri (saat)
    const feastKey = building.type === 'fountain' || building.definition.civic ? JSON.stringify([state.currentFeast, currentFair(state)?.phase ?? null, ...FEAST.buffs.rich.map((k) => Math.ceil(((state.buffs[k] ?? 0) - state.totalMinutes) / 60))]) : '';
    // (29.7) anma töreni ve kitabe (anıt, meydan havuzu, Belediye Konağı)
    const riteKey = ['monument', 'fountain', 'townHall'].includes(building.type) || building.definition.civic ? JSON.stringify([state.rites?.active, state.rites?.names?.length, state.rites?.held, Math.floor(state.totalMinutes / 60), state.resources.gold, state.resources.food, [...(this.openStories ?? [])].join('|')]) : '';
    const key = [
      riteKey,
      feastKey,
      tradeKey,
      cropKey,
      crisisKey,
      exploreKey,
      bellKey,
      craftKey,
      decreeKey,
      researchKey,
      harborKey,
      luxuryKey,
      pickerKey,
      building.wonderStage,
      building.damaged,
      building.herbs ? Math.floor(building.herbs) : 0,
      building.remedies,
      building.processStatus,
      building.id,
      building.level,
      building.condition,
      building.underConstruction,
      Math.floor(building.buildRatio * 100),
      Math.floor(building.projectRatio * 100),
      building.project?.kind,
      people.title,
      people.list.map((p) => `${p.character.id}:${p.character.name}:${p.tag}:${p.here}:${p.pinned}`).join(','),
      people.canPin,
      (people.excluded ?? []).map((c) => c.id).join(','),
      affordable,
      lines.join('|'),
      decorKey(building, state), // (31. aşama)
      justiceKey(building, state), // (32.2)
      royalKey(building, state), // (32.3)
      universityKey(building, state), // (32.4)
      clubKey(building, state), // (32.5)
      moveKey(building, state), // (34.4)
      recipeKey(building, state), // (35.3)
      fieldKey(building, state), // (35.4)
      cellarKey(building, state), // (35.6)
    ].join('/');
    if (key === this.lastKey) return;
    this.lastKey = key;

    const def = BUILDINGS[building.type];
    this.thumb.src = thumbnailURL(building.type, building.upgraded ? 2 : 1, building.ruined, building.definition.wonder ? Math.max(1, building.wonderStage) : 0);
    this.name.textContent = building.underConstruction ? (building.moveFor !== null ? MOVE_TEXT.siteName(building.name) : `Şantiye: ${building.name}`) : building.name;
    this.badge.textContent = this.badgeText(building);
    this.badge.className = `building-badge${building.upgraded ? ' is-tier2' : ''}${building.ruined ? ' is-ruin' : ''}`;
    this.meta.textContent = def.category ?? 'Kasabanın doğal bir parçası';
    this.description.textContent = building.description ?? '';
    this.description.hidden = !building.description;

    const ratio = building.underConstruction ? building.buildRatio : building.projectRatio;
    this.progress.hidden = !(building.underConstruction || building.project);
    this.progress.firstElementChild.style.width = `${Math.floor(ratio * 100)}%`;

    this.renderPeople(building, people);
    this.renderCrops(building, state);
    { const nodes = fieldSection(building, state, { emit: (n, p) => this.events.emit(n, p) }); this.fieldBox.hidden = !nodes.length; this.fieldBox.replaceChildren(...nodes); } // (35.4) ui/components/fieldCards.js
    { const nodes = recipeSection(building, state, { emit: (n, p) => this.events.emit(n, p) }); this.recipeBox.hidden = !nodes.length; this.recipeBox.replaceChildren(...nodes); } // (35.3) ui/components/recipeCards.js
    { const nodes = cellarSection(building, state, { emit: (n, p) => this.events.emit(n, p) }); this.cellarBox.hidden = !nodes.length; this.cellarBox.replaceChildren(...nodes); } // (35.6) ui/components/cellarCards.js
    this.renderCrafting(building, state);
    this.renderDecrees(building, state);
    this.renderResearch(building, state);
    this.renderHarbor(building, state);
    this.renderTradePost(building, state);
    this.renderApprentices(building, state);
    this.renderLuxury(building, state);
    this.renderCrown(building, state);
    if (this.crownScroll && !this.crownBox.hidden) { this.crownScroll = false; this.crownBox.scrollIntoView({ block: 'start' }); }
    this.renderTrust(building, state);
    this.renderRite(building, state);
    this.renderCrisis(building, state);
    this.renderDecor(building, state);
    { const nodes = justiceSection(building, state, { emit: (n, p) => this.events.emit(n, p) }); this.justiceBox.hidden = !nodes.length; this.justiceBox.replaceChildren(...nodes); } // (32.2) ui/components/justiceCards.js
    { const nodes = royalSection(building, state); this.royalBox.hidden = !nodes.length; this.royalBox.replaceChildren(...nodes); } // (32.3) ui/components/renownCards.js
    { const nodes = universitySection(building, state); this.universityBox.hidden = !nodes.length; this.universityBox.replaceChildren(...nodes); } // (32.4) ui/components/universityCards.js
    { const nodes = clubSection(building, state, { emit: (n, p) => this.events.emit(n, p) }); this.clubBox.hidden = !nodes.length; this.clubBox.replaceChildren(...nodes); } // (32.5) ui/components/clubCards.js
    { const nodes = moveSection(building, state, { emit: (n, p) => this.events.emit(n, p) }); this.moveBox.hidden = !nodes.length; this.moveBox.replaceChildren(...nodes); } // (34.4) ui/components/moveCards.js
    this.renderBell(building, state);
    this.renderFeast(building, state);
    this.renderExpedition(building, state);
    this.renderInscriptions(building, state);
    // (18. aşama) Mahalle tabelası: ad kutusu (yazılırken üzerine yazılmaz)
    this.sign.hidden = building.type !== 'signpost';
    this.signLabel = building.label;
    if (building.type === 'signpost' && document.activeElement !== this.signInput) this.signInput.value = building.label ?? '';
    this.lines.replaceChildren(...lines.map((text) => el('div', { className: 'building-line', text })));
    this.lines.hidden = lines.length === 0;
    this.renderUpgrade(building, next, state);

    this.demolishButton.hidden = !def.demolishable && !building.underConstruction;
    this.tradeButton.hidden = !(building.type === 'market' && building.open);
    this.demolishButton.textContent = building.moveFor !== null ? MOVE_TEXT.cancelButton : building.underConstruction ? 'Şantiyeyi İptal Et' : 'Yık';
  }

  badgeText(building) {
    if (building.isBurning) return 'Yanıyor!';
    if (building.damaged) return building.project ? 'Hasarlı · onarılıyor' : 'Hasarlı · onarılmalı';
    if (building.ruined) return building.project ? 'Kadim Harabe · onarılıyor' : 'Kadim Harabe';
    if (building.definition.ruin) return 'Onarılmış Kadim Yapı';
    if (building.upgraded) return 'Seviye 2 · Gelişmiş';
    if (building.definition.upgrade) return building.project ? 'Seviye 1 · yükseltiliyor' : 'Seviye 1';
    if (building.definition.wonder && !building.underConstruction) {
      const n = building.definition.wonder.stages.length;
      if (building.wonderComplete) return `Aşama ${n}/${n} · Altın Çağ`;
      return `Aşama ${building.wonderStage}/${n}${building.project ? ' · yükseliyor' : ''}`;
    }
    return '';
  }

  /**
   * Panelde listelenen kişiler: inşaatçılar, ev sakinleri (aile rolleriyle) ya da iş yerinin çalışanları
   * (şu an çalışanlar ve son çalışanlar; oyuncu işten çıkarabilir). Dönüş:
   * { title, list: [{ character, tag, here }], empty, workplace, excluded }
   */
  peopleOf(building, state) {
    const byId = (id) => state.characters.find((c) => c.id === id);
    if (building.underConstruction || building.project) {
      const job = state.jobs.find((j) => j.type === 'build' && j.buildingId === building.id);
      const list = (job?.assignees ?? []).map(byId).filter(Boolean).map((character) => ({ character, tag: '', here: true }));
      return { title: 'İnşaatçılar', list, empty: 'İnşaatçı bekleniyor (mesai 08:00-17:00)' };
    }
    if (building.capacity) {
      const residents = state.characters.filter((c) => c.homeId === building.id);
      const list = residents.map((character) => ({ character, tag: this.familyTag(character, residents), here: building.occupants.has(character.id) }));
      return { title: `Burada yaşayan aile (${residents.length}/${building.capacity})`, list, empty: 'Boş, yeni sakin bekliyor' };
    }
    if (building.workerSlots) {
      // (13. aşama) Sabit çalışanlar en üstte, sonra şu an çalışanlar ve son çalışanlar
      const pinned = state.characters.filter((c) => c.workplaceId === building.id);
      const working = [...building.workerIds].map(byId).filter((c) => c && !pinned.includes(c));
      const recent = building.recentWorkers.map(byId).filter((c) => c && !working.includes(c) && !pinned.includes(c) && !building.excludedWorkers.has(c.id));
      const list = [
        ...pinned.map((character) => ({ character, tag: '', here: building.workerIds.has(character.id), pinned: true })),
        ...working.map((character) => ({ character, tag: '', here: true, pinned: false })),
        ...[...recent].reverse().map((character) => ({ character, tag: '', here: false, pinned: false })),
      ];
      const excluded = [...building.excludedWorkers].map(byId).filter(Boolean);
      const count = building.workerIds.size;
      const title = building.type === 'inn' ? `Aşçı (${count}/${building.workerSlots})` : `Çalışanlar (${count}/${building.workerSlots})`;
      const canPin = pinned.length < building.workerSlots && building.functional;
      return { title, list, empty: 'Şu an kimse yok; mesai saatinde biri gelir', workplace: true, excluded, canPin, building };
    }
    return { title: '', list: [], empty: '' };
  }

  /** Evdeki rolü: "eşi Mehmet", "sevgilisi Elif", "çocuk" ya da boş. */
  familyTag(character, residents) {
    if (character.isChild) return 'çocuk';
    const partner = residents.find((o) => arePartners(character, o));
    if (partner) return character.married ? 'evli' : 'sevgili';
    return '';
  }

  renderPeople(building, { title, list, empty, workplace = false, excluded = [], canPin = false }) {
    this.people.hidden = !title;
    if (!title) return;
    const rows = list.map(({ character, tag, here, pinned }) => {
      const label = tag ? `${character.name} · ${tag}` : character.name;
      const chip = this.button(label, `${character.name}: seç ve kamerayı ona kaydır`, () => this.events.emit('ui:selectCharacter', character.id));
      chip.classList.add('person-chip');
      if (!workplace) return chip;
      // İş yeri: çalışanın durumu, "Sabitle / Sabitlemeyi Kaldır" ve "İşten Çıkar" düğmeleri
      const dismiss = this.button('İşten Çıkar', `${character.name} bu yapıda bir daha çalışmasın (anlaşamayan çalışanları ayırmak için)`, () =>
        this.events.emit('ui:dismissWorker', { buildingId: building.id, characterId: character.id })
      );
      dismiss.classList.add('worker-dismiss');
      const pin = pinned
        ? this.button('Sabitlemeyi Kaldır', `${character.name} yeniden istediği işi seçebilsin`, () => this.events.emit('ui:unpinWorker', { characterId: character.id }))
        : this.button('Sabitle', `${character.name} yalnızca burada çalışsın, başka işlere kaymasın`, () => this.events.emit('ui:pinWorker', { buildingId: building.id, characterId: character.id }));
      pin.classList.add('worker-dismiss');
      if (!pinned && !canPin) pin.disabled = true;
      const stateText = pinned ? (here ? 'sabit · burada' : 'sabit çalışan') : here ? 'şu an burada' : 'son çalışan';
      return el('div', { className: 'worker-row' }, [chip, el('span', { className: `worker-state${pinned ? ' is-pinned' : ''}`, text: stateText }), pin, dismiss]);
    });
    const children = [
      el('div', { className: 'building-section-title', text: title }),
      el('div', { className: workplace ? 'worker-list' : 'person-chips' }, rows.length ? rows : [el('span', { className: 'person-empty', text: empty })]),
    ];
    // (13. aşama) İşçi Ata: yetişkin sakinlerden birini seçip bu iş yerine sabitle
    if (workplace && canPin) {
      const open = this.pickerFor === building.id;
      const toggle = this.button(open ? 'Listeyi Kapat' : 'İşçi Ata', 'Kasabadaki yetişkinlerden birini bu iş yerine sabit çalışan olarak ata', () => {
        this.pickerFor = open ? null : building.id;
        this.lastKey = '';
      });
      toggle.classList.add('upgrade-button');
      children.push(toggle);
      if (open) {
        const skill = ACTIVITY_SKILLS[building.definition.workActivity];
        const chips = this.workerCandidates(building, this.lastState).map(({ character, level, pinnedTo }) => {
          const levelName = skill ? SKILL_LEVELS.find((l) => l.level === level).name : '';
          const text = `${character.name}${levelName ? ` · ${levelName}` : ''}${pinnedTo ? ` · ${pinnedTo}` : ''}`;
          const chip = this.button(text, `${character.name} bu iş yerine sabitlensin`, () => {
            this.pickerFor = null;
            this.events.emit('ui:pinWorker', { buildingId: building.id, characterId: character.id });
          });
          chip.classList.add('person-chip');
          if (level >= 2) chip.classList.add('is-skilled');
          return chip;
        });
        children.push(el('div', { className: 'worker-picker' }, chips.length ? chips : [el('span', { className: 'person-empty', text: 'Atanabilecek yetişkin yok' })]));
      }
    }
    if (excluded.length) {
      children.push(el('div', { className: 'building-section-title is-sub', text: 'İşten çıkarılanlar (burada çalışmaz)' }));
      children.push(
        el(
          'div',
          { className: 'person-chips' },
          excluded.map((c) => {
            const undo = this.button(`${c.name} · Geri Al`, `${c.name} yeniden burada çalışabilsin`, () =>
              this.events.emit('ui:rehireWorker', { buildingId: building.id, characterId: c.id })
            );
            undo.classList.add('person-chip', 'is-excluded');
            // Yalnızca adın üstü çizilir; "Geri Al" okunur kalsın
            undo.replaceChildren(el('span', { className: 'excluded-name', text: c.name }), ' · Geri Al');
            return undo;
          })
        )
      );
    }
    this.people.replaceChildren(...children);
  }

  /**
   * (24. aşama) Sebze Bahçesi'nin ekim tercihi: Buğday / Sebze, Keten, Meyve / Şerbetçiotu. Seçilen mahsul bahçenin ürününü
   * ve saatlik verimini belirler; seçim hemen geçerlidir (bahçıvan yeni mahsulle çalışır, tarla yeni dokuyla çizilir).
   */
  renderCrops(building, state) {
    const crop = cropOf(building);
    const show = Boolean(crop) && !building.underConstruction && !building.ruined;
    this.cropBox.hidden = !show;
    if (!show) return;
    const buttons = building.definition.crops.map((key) => {
      const def = CROPS[key];
      const b = this.button(def.shortName, `${def.name}: ${def.description}\nSaatte ${def.perHour} ${RESOURCES[def.resource].name.toLocaleLowerCase('tr')} (kişi başı, tam verimde)`, () =>
        this.events.emit('ui:setCrop', { buildingId: building.id, crop: key })
      );
      b.classList.add('craft-mode', 'crop-mode');
      b.dataset.crop = key;
      b.classList.toggle('is-active', crop === key);
      return b;
    });
    const def = CROPS[crop];
    const note = hasGranary(state)
      ? 'Ürün Silosu var: hasat yağmurda ve kışın bozulmaz'
      : `Silo yok: yağmurda ve kışın kilerdeki ${SPOILAGE.safeStock}'i aşan ham mahsulün bir kısmı bozulur`;
    this.cropBox.replaceChildren(
      el('div', { className: 'building-section-title', text: 'Ekim Tercihi' }),
      el('div', { className: 'craft-modes crop-modes' }, buttons),
      el('div', { className: 'upgrade-text is-active', text: `Ekili: ${def.name} → ${RESOURCES[def.resource].name} (saatte ${def.perHour})` }),
      el('div', { className: 'upgrade-text', text: note })
    );
  }

  /** Zanaat atölyesi: üretim seçimi, tezgâhtaki iş ve depodaki ekipman (eksik sayısıyla). */
  renderCrafting(building, state) {
    const crafting = building.definition.crafting && building.functional;
    this.crafting.hidden = !crafting;
    if (!crafting) return;
    const modes = Object.entries(CRAFT_MODES).map(([mode, def]) => {
      const b = this.button(def.name, mode === 'auto' ? def.description : `Yalnızca ${EQUIPMENT[mode].name} üret`, () =>
        this.events.emit('ui:setCraftMode', { buildingId: building.id, mode })
      );
      b.classList.add('craft-mode');
      b.classList.toggle('is-active', building.craftMode === mode);
      return b;
    });
    const current = building.craft
      ? `Tezgâhta: ${(EQUIPMENT[building.craft.item] ?? CLOCK_GEAR).name}${building.craft.recipe === 'fallback' ? ' (eski usul)' : ''} · ${percent(building.craftRatio)}`
      : building.craftStatus ?? 'Zanaatkâr bekleniyor (mesai 08:00-17:00)';
    const stock = EQUIPMENT_KEYS.map((item) => {
      const def = EQUIPMENT[item];
      const missing = lacking(state.characters, item).length;
      const title = `${def.name}: ${def.description}\nTarif: ${formatCost(def.cost)}\nEski usul (${RESOURCES[def.material].name} üreten yapı yokken): ${formatCost(def.fallbackCost)}`;
      return el('div', { className: 'craft-stock', title }, [
        el('img', { src: getIconDataURL(def.icon), alt: '' }),
        el('span', { className: 'craft-stock-name', text: def.shortName }),
        el('span', { className: 'craft-stock-count', text: `depoda ${state.equipment[item]}` }),
        el('span', { className: 'craft-stock-need', text: missing ? `${missing} kişide yok` : 'herkeste var' }),
      ]);
    });
    const failing = countFailingEquipment(state.characters);
    this.crafting.replaceChildren(
      el('div', { className: 'building-section-title', text: 'Üretim' }),
      el('div', { className: 'craft-modes' }, modes),
      el('div', { className: `upgrade-text${building.craft ? ' is-active' : ''}`, text: current }),
      ...(failing > 0 ? [el('div', { className: 'craft-wear-note', text: WEAR_TEXT.workshopFailing(failing) })] : []),
      el('div', { className: 'craft-stock-list' }, stock)
    );
  }

  /** Belediye fermanları: her biri için açıklama, maliyet, durum ve "İlan Et" düğmesi. */
  renderDecrees(building, state) {
    const show = Boolean(building.definition.civic) && building.functional;
    this.decrees.hidden = !show;
    if (!show) return;
    const cards = CIVIC_PROJECT_KEYS.map((id) => {
      const project = CIVIC_PROJECTS[id];
      const st = civicStatus(state, id, true);
      const done = st.maxed;
      const levelText = project.levels ? `Kademe ${Math.min(st.level, project.levels.length)}/${project.levels.length}` : done ? 'İlan edildi' : project.cooldownDays ? 'Tekrarlanabilir' : 'Bir kez';
      const costs = Object.entries(st.cost).map(([r, v]) =>
        el('span', { className: `build-cost${state.resources[r] < v ? ' is-missing' : ''}` }, [el('img', { src: getIconDataURL(RESOURCES[r].icon), alt: RESOURCES[r].name }), String(v)])
      );
      if (st.provisions) {
        const stores = state.resources.bread + state.resources.food;
        costs.push(el('span', { className: `build-cost${stores < st.provisions ? ' is-missing' : ''}`, title: 'Erzak: önce ekmek, yetmezse yiyecek' }, [el('img', { src: getIconDataURL('bread'), alt: 'Erzak' }), `${st.provisions} erzak`]));
      }
      const go = this.button(done ? 'Tamamlandı' : 'Fermanı İlan Et', st.ok ? `${project.name}: ${CivicSystem.describeCost(st)}` : st.reason, () =>
        this.events.emit('ui:civicProject', { id })
      );
      go.classList.add('upgrade-button');
      go.disabled = !st.ok;
      return el('div', { className: `decree${done ? ' is-done' : ''}` }, [
        el('div', { className: 'decree-head' }, [el('img', { src: getIconDataURL(project.icon), alt: '' }), project.name, el('span', { className: 'decree-state', text: levelText })]),
        el('div', { className: 'upgrade-text', text: project.description }),
        ...(project.doctrine ? [el('div', { className: `upgrade-text doctrine-tag${!st.ok && st.reason?.startsWith('Doktrin kilitli') ? '' : ' is-active'}`, text: `Doktrin: ${DOCTRINES[project.doctrine].name}${st.reason?.startsWith('Doktrin kilitli') ? ' (kilitli)' : ''}` })] : []),
        ...(done ? [] : [el('div', { className: 'upgrade-row' }, [el('span', { className: 'build-costs' }, costs), go])]),
        ...(!st.ok && !done ? [el('div', { className: 'upgrade-text is-active', text: st.reason })] : []),
      ]);
    });
    this.decrees.replaceChildren(el('div', { className: 'building-section-title', text: 'Belediye Fermanları' }), this.doctrineSummary(state), ...cards);
  }

  /** İşçi Ata listesi: bu yapıya sabitli olmayan yetişkinler, bu işteki ustalığa göre (en usta önce). */
  workerCandidates(building, state) {
    if (!state) return [];
    const skill = ACTIVITY_SKILLS[building.definition.workActivity];
    return state.characters
      .filter((c) => !c.isChild && !c.away && c.workplaceId !== building.id)
      .map((c) => {
        const other = c.workplaceId !== null ? state.buildings.find((b) => b.id === c.workplaceId) : null;
        return { character: c, level: skill ? skillLevel(c, skill).level : 1, pinnedTo: other ? `${other.name}'a sabit` : '' };
      })
      .sort((a, b) => b.level - a.level || a.character.name.localeCompare(b.character.name, 'tr'));
  }

  /**
   * (22. aşama) Belediye Konağı ve meydan havuzu: iç vergi kademesi ('ui:setTaxRate'), sıradaki tahsilat ve tahmini; Krallık
   * İtibarı, sıradaki Krallık Vergisi (yoldaki tahsildar) ve süren Kraliyet Fermanı ('ui:deliverDecree' / 'ui:rejectDecree').
   */
  renderCrown(building, state) {
    const show = (building.type === 'fountain' || Boolean(building.definition.civic)) && building.functional;
    this.crownBox.hidden = !show;
    if (!show) return;
    const tax = state.tax;
    const rate = TAX_RATES[tax.rate];
    const est = estimateTax(state);
    const lockLeft = taxLockLeft(state);
    const buttons = TAX_RATE_KEYS.map((key) => {
      const def = TAX_RATES[key];
      const locked = lockLeft > 0 && key !== tax.rate;
      // (30.3) ipucunda beklenen sadakat etkisi: "Günlük: herkes −3 sadakat · tahsilatta −7"
      const effect = engineOn('discontent') ? `\n${taxLoyaltyText(key, tax.rate)}` : '';
      // (30.6) tıklamadan ÖNCE "3 gün değiştirilemez"; Ağır Vergi ilk tıklamada onay ister (ikinci tıklama uygular)
      const novice = engineOn('novicePath');
      const lockNote = novice && key !== tax.rate && !locked ? `\nSeçersen ${TAX.lockDays} gün değiştirilemez` : '';
      const armed = novice && key === 'heavy' && key !== tax.rate && this.heavyArmed === true;
      const label = armed ? 'Emin misin?' : def.short;
      const tip = armed ? `Ağır Vergi: çalışma hızı −%15, güven ve sadakat düşer, ${TAX.lockDays} gün değiştirilemez. Onaylamak için yeniden tıkla.` : locked ? `Ferman kilitli: ${formatRemaining(lockLeft)}${effect}` : `${def.name}: ${def.description}${effect}${lockNote}`;
      const b = adoptTip(this.button(label, tip, () => {
        if (novice && key === 'heavy' && tax.rate !== 'heavy' && this.heavyArmed !== true) {
          this.heavyArmed = true;
          clearTimeout(this.heavyTimer);
          this.heavyTimer = setTimeout(() => { this.heavyArmed = false; this.lastKey = ''; }, 6000);
          this.lastKey = '';
          return;
        }
        this.heavyArmed = false;
        this.events.emit('ui:setTaxRate', { rate: key });
      }));
      b.disabled = locked;
      b.classList.add('tax-rate-button', `is-${key}`);
      b.classList.toggle('is-active', key === tax.rate);
      b.dataset.rate = key;
      return b;
    });
    const last = tax.last ? `Son tahsilat (Gün ${tax.last.day}, ${TAX_RATES[tax.last.rate]?.short}): +${tax.last.gold} altın${Object.keys(tax.last.goods ?? {}).length ? `, öşür ${Object.values(tax.last.goods).reduce((a, b) => a + b, 0)} birim` : ''}` : 'Henüz tahsilat yapılmadı';
    const cr = state.crown;
    const rep = reputationLevel(cr.reputation);
    const amount = cr.notice?.amount ?? levyAmount(state);
    const plan = levyPlan(state, amount);
    const levyLeft = formatRemaining(cr.nextLevyAt - state.totalMinutes);
    const levyText = cr.notice
      ? `Kraliyet Tahsildarı yolda! ${levyLeft} sonra ${amount} altın ${plan.ok ? (Object.keys(plan.goods).length ? '(altın yetmiyor: bir kısmı malla ödenecek)' : '(hazine hazır)') : `— ${plan.short} altın eksik: ödenemezse hazineye el konur!`}`
      : `Sıradaki Krallık Vergisi ${levyLeft} sonra: yaklaşık ${amount} altın (seviye, nüfus ve Altın Çağ'la artar)`;
    const decree = cr.decree;
    const decreeNodes = [];
    if (decree) {
      const def = DECREES[decree.kind];
      const st = decreeStatus(state, decree);
      const needText = Object.entries(decree.need ?? {}).map(([r, v]) => `${RESOURCES[r].name} ${Math.min(state.resources[r] ?? 0, v)}/${v}`).join(' · ') || (def.kind === 'research' ? 'Süre içinde bir araştırma tamamla' : 'Depodaki bir usta işi eseri gönder');
      const reward = decree.reward ? `Ödül: ${decree.reward.gold} altın${decree.reward.item ? ` + ${DECREE_ITEMS[decree.reward.item].name}` : ''}` : '';
      const deliver = this.button('Teslim Et', st.ok ? 'Fermanı teslim et ve ödülü al' : st.reason, () => this.events.emit('ui:deliverDecree'));
      deliver.classList.add('upgrade-button');
      deliver.disabled = !st.ok;
      const reject = this.button('Reddet', 'Fermanı reddet: Krallık para / erzak cezası keser, itibar düşer', () => this.events.emit('ui:rejectDecree'));
      reject.classList.add('decree-reject');
      decreeNodes.push(
        el('div', { className: 'decree luxury-card royal-decree' }, [
          el('div', { className: 'decree-head' }, [el('img', { src: getAnyIconURL('decree'), alt: '' }), def.name, el('span', { className: 'decree-state', text: formatRemaining(decree.deadline - state.totalMinutes) })]),
          el('div', { className: 'upgrade-text', text: `"${def.text}"` }),
          el('div', { className: 'upgrade-text', text: needText }),
          el('div', { className: 'upgrade-text', text: reward }),
          el('div', { className: 'upgrade-row' }, [reject, deliver]),
        ])
      );
    }
    this.crownBox.replaceChildren(
      el('div', { className: 'building-section-title', text: 'İç Vergi ve Öşür' }),
      el('div', { className: `decree luxury-card tax-card is-${tax.rate}` }, [
        el('div', { className: 'decree-head' }, [el('img', { src: getAnyIconURL(rate.icon), alt: '' }), rate.name, el('span', { className: 'decree-state', text: `%${rate.percent}` })]),
        ...(engineOn('novicePath') ? [el('div', { className: `upgrade-text tax-lock-note${lockLeft > 0 ? ' is-active' : ''}`, text: lockLeft > 0 ? `Kilitli: ${formatRemaining(lockLeft)} sonra değiştirilebilir` : `Seçtiğin kademe ${TAX.lockDays} gün değiştirilemez` })] : []),
        el('div', { className: 'tax-rates' }, buttons),
        el('div', { className: 'upgrade-text', text: rate.description }),
        el('div', { className: `upgrade-text${lockLeft > 0 ? ' is-active' : ''}`, text: lockLeft > 0 ? `Ferman kilitli: ${formatRemaining(lockLeft)} (kademe ${TAX.lockDays} oyun günü boyunca değiştirilemez)` : `Kademeyi değiştirirsen ferman ${TAX.lockDays} gün kilitlenir (bir tam tahsilat döngüsü).` }),
        el('div', { className: 'upgrade-text', text: `Sıradaki tahsilat ${formatRemaining(tax.nextAt - state.totalMinutes)} sonra (${TAX.everyDays} günde bir, ${TAX.hour}:00): tahminen +${est.gold} altın${est.goods ? `, ${est.goods} birim öşür` : ''} (${est.payers} vergi veren)` }),
        el('div', { className: 'upgrade-text', text: last }),
      ]),
      el('div', { className: 'building-section-title', text: 'Krallık' }),
      el('div', { className: `decree luxury-card crown-card${cr.notice && !plan.ok ? ' is-revolt' : ''}` }, [
        el('div', { className: 'decree-head' }, [el('img', { src: getAnyIconURL('crown'), alt: '' }), `Krallık İtibarı %${Math.round(cr.reputation)}`, el('span', { className: 'decree-state', text: rep.name })]),
        ...(engineOn('renown') ? [
          el('div', { className: 'upgrade-row civic-summary-row' }, [
            el('span', { className: 'upgrade-text', text: CIVIC_TEXT.renown.panelSummary(Math.round(cr.reputation), rep.name) }),
            Object.assign(this.button(CIVIC_TEXT.buttons.details, CIVIC_TEXT.buttons.renownDetailsTip, () => this.events.emit('ui:openCivic', { section: 'renown' })), { className: 'hud-btn upgrade-button civic-details-btn' }),
          ]),
        ] : []),
        el('div', { className: `upgrade-text${cr.notice ? ' is-active' : ''}`, text: levyText }),
        el('div', { className: 'upgrade-text', text: `Ödenen vergi ${cr.paid}/${cr.levies} · teslim edilen ferman ${cr.delivered}${cr.statueRight ? " · Kraliyet Beratı: Aslanlı Heykel dikilebilir (İnşa Et → Peyzaj)" : ''}` }),
      ]),
      ...decreeNodes
    );
  }

  /**
   * (21. aşama) Meydan havuzu ve Belediye Konağı: Yönetim Güveni çubuğu, isyan durumu, açık dilekçeler ve acil erzak /
   * altın dağıtımı ('ui:relief' { kind }).
   */
  renderTrust(building, state) {
    const show = (building.type === 'fountain' || Boolean(building.definition.civic)) && building.functional;
    this.trustBox.hidden = !show;
    if (!show) return;
    const value = Math.round(trustValue(state));
    const level = trustLevel(value);
    const revolt = state.trust?.revolt ?? null;
    const welfare = Math.round(trustWelfare(state));
    const bar = el('span', { className: 'need-bar trust-bar' }, [el('span', { className: `need-fill trust-fill is-${revolt ? 'revolt' : level.key}`, style: `width: ${value}%` })]);
    const status = revolt
      ? CIVIC_TEXT.trust.panelStatusRevolt(revolt.rioters.length, revolt.raids.map((r) => r.target).join(', '))
      : CIVIC_TEXT.trust.panelStatus(level.name, welfare);
    const detailsBtn = this.button(CIVIC_TEXT.buttons.details, CIVIC_TEXT.buttons.trustDetailsTip, () => this.events.emit('ui:openCivic', { section: 'trust' }));
    detailsBtn.classList.add('upgrade-button', 'civic-details-btn');
    const reliefButton = (kind) => {
      const def = RELIEF[kind];
      const st = reliefStatus(state, kind);
      const b = this.button(def.name, st.ok ? `${kind === 'food' ? `${st.cost} yiyecek değeri` : `${st.cost} altın`} halka dağıtılır: güven +${def.trust}` : st.reason, () => this.events.emit('ui:relief', { kind }));
      b.classList.add('upgrade-button');
      b.disabled = !st.ok;
      return el('div', { className: 'upgrade-row' }, [
        el('span', { className: 'build-costs' }, [el('span', { className: `build-cost${st.ok ? '' : ' is-missing'}` }, [el('img', { src: getAnyIconURL(kind === 'food' ? 'food' : 'coin'), alt: '' }), String(st.cost)])]),
        b,
      ]);
    };
    const petitions = (state.petitions?.list ?? []).map((p) => {
      const row = this.button(`${p.name}: ${PETITION_KINDS[p.kind].name} · ${formatRemaining(p.deadline - state.totalMinutes)}`, `"${p.text}" · tıkla: sakini seç`, () => this.events.emit('ui:selectCharacter', p.characterId));
      row.classList.add('petition-row');
      return row;
    });
    this.trustBox.replaceChildren(
      el('div', { className: 'building-section-title', text: 'Yönetim Güveni' }),
      el('div', { className: `decree luxury-card${revolt ? ' is-revolt' : ''}` }, [
        el('div', { className: 'decree-head' }, [el('img', { src: getAnyIconURL(revolt ? 'torch' : 'trust'), alt: '' }), `Güven %${value}`, bar, el('span', { className: 'decree-state', text: revolt ? 'İsyan!' : level.name })]),
        el('div', { className: 'upgrade-row civic-summary-row' }, [
          el('div', { className: `upgrade-text${revolt ? ' is-active' : ''}`, text: status }),
          detailsBtn,
        ]),
        ...(petitions.length ? [el('div', { className: 'upgrade-text', text: 'Açık dilekçeler:' }), ...petitions] : []),
        reliefButton('food'),
        reliefButton('gold'),
      ])
    );
  }

  /** (29.7) Anma töreni: tören günü Taziye Sofrası düğmesi (anıt, meydan havuzu, Belediye Konağı); anıtta kitabe listesi. */
  renderRite(building, state) {
    const venue = ['monument', 'fountain'].includes(building.type) || Boolean(building.definition.civic);
    const rites = state.rites;
    const active = rites?.active ?? null;
    const w = active ? riteWindow(state, active) : null;
    const ceremony = Boolean(w) && state.totalMinutes >= w.prep && state.totalMinutes < w.end;
    const names = building.type === 'monument' ? rites?.names ?? [] : [];
    const show = engineOn('rites') && venue && building.functional && (ceremony || names.length > 0);
    this.riteBox.hidden = !show;
    if (!show) return this.riteBox.replaceChildren();
    const nodes = [el('div', { className: 'building-section-title', text: 'Anma Töreni' })];
    if (ceremony) {
      const st = condolenceStatus(state, foodSupply(state));
      const b = this.button(active.condolence ? 'Taziye Sofrası kuruldu' : 'Taziye Sofrası Kur', st.ok ? `${RITE_RULES.condolenceCost.food} yiyecek + ${RITE_RULES.condolenceCost.gold} altın: yas daha çok hafifler, katılanlar Yönetime ısınır` : st.reason, () => this.events.emit('ui:condolence'));
      b.classList.add('upgrade-button');
      b.disabled = !st.ok;
      nodes.push(
        el('div', { className: 'decree luxury-card' }, [
          el('div', { className: 'decree-head' }, [el('img', { src: getAnyIconURL('candle'), alt: '' }), `${active.names.join(', ')} için`, el('span', { className: 'decree-state', text: state.totalMinutes >= w.start ? 'Tören sürüyor' : 'Bugün 18:00' })]),
          el('div', { className: 'upgrade-text', text: `Yas tutanlar ve dostları 18:00-19:00 arasında anar; ${active.attendees.length} kişi katıldı.` }),
          el('div', { className: 'upgrade-row' }, [el('span', { className: 'build-costs' }, [el('span', { className: `build-cost${st.ok || active.condolence ? '' : ' is-missing'}` }, [el('img', { src: getAnyIconURL('coin'), alt: '' }), String(RITE_RULES.condolenceCost.gold)])]), b]),
        ])
      );
    }
    if (names.length) {
      // (29.9) Kitabede ada tıklayınca yaşam öyküsü açılır / kapanır (öykü vefat anında yazılır; eski kayıtlarda yoktur)
      const open = (this.openStories ??= new Set());
      const rows = [...names].reverse().slice(0, 12).flatMap((n) => {
        const id = `${n.name}:${n.day}`;
        const row = el('div', { className: `upgrade-text${n.story ? ' epitaph-row' : ''}`, text: `${n.name} (${n.age} yaş) · ${n.day}. gün`, title: n.story ? 'Yaşam öyküsünü aç / kapat' : '' });
        if (n.story) {
          row.addEventListener('click', () => {
            if (open.has(id)) open.delete(id);
            else open.add(id);
            this.lastKey = ''; // bölüm yeniden kurulsun
          });
        }
        return n.story && open.has(id) ? [row, el('div', { className: 'epitaph-story', text: n.story })] : [row];
      });
      nodes.push(el('div', { className: 'upgrade-text', text: 'Kitabe:' }), ...rows);
      if (names.length > 12) nodes.push(el('div', { className: 'upgrade-text', text: `... ve ${names.length - 12} ad daha` }));
    }
    this.riteBox.replaceChildren(...nodes);
  }

  /** (23. aşama) Panelin kriz bölümünün değişim anahtarı (anahtar değişmedikçe DOM'a dokunulmaz). */
  crisisKeyOf(building, state) {
    const raid = state.crisis?.raid;
    const parts = [building.isBurning, Math.floor(building.fireProgress / 5), building.fireWater, building.damaged, building.damageKind, building.emergencyMuster];
    if (building.damaged || building.type === 'well') parts.push(state.resources.wood, state.resources.stone);
    if (building.damaged || building.isBurning) parts.push(state.resources.gold);
    if (building.type === 'guardTower' || building.type === 'well') {
      parts.push(Math.floor(state.totalMinutes / 60), building.workerIds.size, building.guardSlots);
    }
    if (building.type === 'guardTower' || building.type === 'fountain' || building.definition.civic) {
      parts.push(JSON.stringify(raid), raid ? JSON.stringify(defenseStatus(state)) : '', raid ? state.resources.gold : '');
    }
    return parts.join(':');
  }

  /**
   * (23. aşama) Kriz bölümü: yanan yapıda "Acil Seferberlik", hasarlı yapıda "Tamir Et" (maliyetin %50'si + 25 altın), Su Kuyusu'nun
   * etkileri, Gözcü Kulesi'nin bekçileri ve bekleyen haydut baskınının üç çözüm yolu ('ui:raidChoice').
   */
  /** (31. aşama) Kasaba Süsleri: açık işler, odun yığını, korkuluk, Akşam Konseri, heykel künyesi (ui/components/decorCards.js). */
  renderDecor(building, state) {
    const nodes = decorSection(building, state, { button: (label, title, onClick) => this.button(label, title, onClick), emit: (name, payload) => this.events.emit(name, payload) });
    this.decorBox.hidden = nodes.length === 0;
    this.decorBox.replaceChildren(...nodes);
  }

  renderCrisis(building, state) {
    const children = [];
    const crisis = state.crisis;
    if (building.isBurning) {
      const bar = el('span', { className: 'need-bar trust-bar' }, [el('span', { className: 'need-fill trust-fill is-revolt', style: `width: ${Math.round(building.fireProgress)}%` })]);
      const needed = wellNear(state, building) ? FIRE.bucketsNearWell : FIRE.buckets;
      const mustered = building.emergencyMuster;
      const canPay = (state.resources.gold ?? 0) >= FIRE.muster.gold;
      const go = this.button(
        mustered ? 'Seferberlik ilan edildi' : 'Acil Seferberlik',
        mustered ? 'Kasabadan 8 kişi kovayla koşuyor' : canPay ? `${FIRE.muster.gold} altın: ${FIRE.muster.fighters} kişi, 2 kat hızlı kova taşır; kova atanlar sonra bitkin düşer (Enerji -${FIRE.muster.energy}, Keyif -${FIRE.muster.fun})` : `Yetersiz altın: ${FIRE.muster.gold} gerekir`,
        () => this.events.emit('ui:emergencyMuster', { buildingId: building.id })
      );
      go.classList.add('upgrade-button');
      go.disabled = mustered || !canPay;
      const musterCost = mustered ? [] : [el('span', { className: `build-cost${canPay ? '' : ' is-missing'}` }, [el('img', { src: getIconDataURL(RESOURCES.gold.icon), alt: RESOURCES.gold.name }), String(FIRE.muster.gold)])];
      children.push(
        el('div', { className: 'building-section-title', text: 'Yangın!' }),
        el('div', { className: 'decree luxury-card is-revolt' }, [
          el('div', { className: 'decree-head' }, [el('img', { src: getAnyIconURL('fire'), alt: '' }), `Yangın %${Math.round(building.fireProgress)}`, bar, el('span', { className: 'decree-state', text: `${building.fireWater}/${needed} kova` })]),
          el('div', { className: 'upgrade-text is-active', text: `Yakındaki sakinler Su Kuyusu'ndan (yoksa nehirden) kova taşıyor. Yangın %100'e varırsa yapı hasar alır (haritadan silinmez); ${needed} kova atılırsa hasarsız söner (Güven +${FIRE.trustOut}). ${mustered ? `Acil Seferberlik sürüyor: ${FIRE.muster.fighters} kişi ${FIRE.muster.speed} kat hızla kova taşıyor; yangın bitince kova atanlar çok yorulur.` : `Acil Seferberlik yangını söndürmez: ${FIRE.muster.fighters} kişiyi ${FIRE.muster.speed} kat hızla koşturur, bedeli ${FIRE.muster.gold} altın ve halkın yorgunluğudur.`}` }),
          el('div', { className: 'upgrade-row' }, [el('span', { className: 'build-costs' }, musterCost), go]),
        ])
      );
    } else if (building.damaged) {
      const cost = instantRepairCost(building.type);
      const missing = Object.entries(cost).filter(([r, v]) => (state.resources[r] ?? 0) < v).map(([r]) => RESOURCES[r].name);
      const costs = Object.entries(cost).map(([r, v]) =>
        el('span', { className: `build-cost${(state.resources[r] ?? 0) < v ? ' is-missing' : ''}` }, [el('img', { src: getIconDataURL(RESOURCES[r].icon), alt: RESOURCES[r].name }), String(v)])
      );
      const go = this.button('Tamir Et', missing.length ? `Yetersiz kaynak: ${missing.join(', ')}` : `Acil durum lüksü: inşa maliyetinin %${Math.round(REPAIR.instant.ratio * 100)}'i + ${REPAIR.instant.gold} altınla yapıyı anında onar (ustalar %${Math.round(REPAIR.costRatio * 100)}'ye onarır)`, () => this.events.emit('ui:repairBuilding', { buildingId: building.id }));
      go.classList.add('upgrade-button');
      go.disabled = missing.length > 0;
      const kindText = building.damageKind === 'fire' ? 'Yangında yanan kirişler' : building.damageKind === 'raid' ? 'Haydutların kırdığı yapı' : 'Fırtınanın kırdığı yapı';
      children.push(
        el('div', { className: 'building-section-title', text: 'Hasar ve Tamir' }),
        el('div', { className: 'decree luxury-card' }, [
          el('div', { className: 'decree-head' }, [el('img', { src: getAnyIconURL('repair'), alt: '' }), 'Hasarlı yapı', el('span', { className: 'decree-state', text: building.project ? 'Onarılıyor' : 'Üretim durdu' })]),
          el('div', { className: 'upgrade-text', text: `${kindText}: onarılana kadar kimse çalışamaz. "Tamir Et" anında düzeltir ama pahalıdır (%${Math.round(REPAIR.instant.ratio * 100)} maliyet + ${REPAIR.instant.gold} altın); acelen yoksa boştaki ustalar maliyetin yalnızca %${Math.round(REPAIR.costRatio * 100)}'siyle kendiliğinden onarmaya gelir.` }),
          el('div', { className: 'upgrade-row' }, [el('span', { className: 'build-costs' }, costs), go]),
        ])
      );
    }
    if (building.type === 'well' && building.functional) {
      children.push(
        el('div', { className: 'building-section-title', text: 'Su Kuyusu' }),
        el('div', { className: 'decree luxury-card' }, [
          el('div', { className: 'decree-head' }, [el('img', { src: getAnyIconURL('bucket'), alt: '' }), 'Yangın emniyeti', el('span', { className: 'decree-state', text: `${WELL.gardenRadius} karoya sulama` })]),
          el('div', { className: 'upgrade-text', text: `Çevresindeki ${FIRE.wellRadius} karoluk alanda yangın çıkma ihtimali %${Math.round(FIRE.wellReduction * 100)} azalır; yangında kova zinciri buradan ${FIRE.bucketsNearWell} kovayla söndürür. ${WELL.gardenRadius} karo yakınındaki bahçelere +%${Math.round(WELL.gardenBonus * 100)} sulama verimi verir.` }),
        ])
      );
    }
    if (building.type === 'guardTower' && building.functional) {
      const def = defenseStatus(state);
      const guards = [...building.workerIds].map((id) => state.characters.find((c) => c.id === id)).filter(Boolean);
      children.push(
        el('div', { className: 'building-section-title', text: 'Gözcü Kulesi' }),
        el('div', { className: 'decree luxury-card' }, [
          el('div', { className: 'decree-head' }, [el('img', { src: getAnyIconURL('shield'), alt: '' }), 'Asayiş ve gözetleme', el('span', { className: 'decree-state', text: `${guards.length}/${building.guardSlots} bekçi` })]),
          el('div', { className: 'upgrade-text', text: `Yönetim Güveni saat başı +${GUARD.trustPerHour} (nöbetteki her bekçi +${GUARD.trustPerGuard}). Gece çevresi aydınlık, yürümekten korkulmaz. Haydut baskınını ${GUARD.warnDaysWithTower} gün önceden haber verir. ${guards.length ? `Nöbette: ${guards.map((g) => g.name).join(', ')}.` : 'Şu an nöbette bekçi yok.'}` }),
          el('div', { className: `upgrade-text${def.ok ? '' : ' is-active'}`, text: def.ok ? 'Savunma yeterli: baskın püskürtülebilir.' : `Savunma yetersiz: ${def.reason}` }),
        ])
      );
    }
    const raid = building.type === 'guardTower' || building.type === 'fountain' || building.definition.civic ? raidCard(state, (name, payload) => this.events.emit(name, payload)) : null;
    if (raid) children.push(el('div', { className: 'building-section-title', text: 'Haydut Baskını' }), raid);
    this.crisisBox.hidden = children.length === 0;
    this.crisisBox.replaceChildren(...children);
  }

  /**
   * (27.3) Büyük Ziyafet Sofrası bilgi bloğu (meydan havuzu ve Belediye Konağı): sofranın kademesi (Sembolik / Mütevazı / Zengin Şölen),
   * evresi, kilerden ayrılan erzak / şerbet / kumaş, ikram sayacı ve sakinlere verdiği Gelenek Bağı / Bolluk Ziyafeti bonusları.
   */
  renderFeast(building, state) {
    const show = (building.type === 'fountain' || Boolean(building.definition.civic)) && building.functional;
    const info = show ? feastInfo(state) : null;
    this.feastBox.hidden = !info;
    if (!info) return;
    const row = (label, value) => el('div', { className: 'feast-row' }, [el('span', { text: label }), el('span', { text: value })]);
    this.feastBox.replaceChildren(
      el('div', { className: 'building-section-title', text: 'Büyük Ziyafet Sofrası' }),
      el('div', { className: 'decree luxury-card feast-scroll' }, [
        el('div', { className: 'decree-head' }, [el('img', { src: getAnyIconURL(info.icon), alt: '' }), info.name, el('span', { className: 'decree-state', text: info.phase })]),
        row('Kilerden ayrılan', info.contributions),
        row('İkram', info.servings),
        el('div', { className: 'feast-buffs' }, info.buffs.length ? info.buffs.map((b) => el('span', { className: `feast-buff${b.active ? '' : ' is-off'}`, title: b.hint, text: b.text })) : [el('span', { className: 'feast-buff is-off', text: 'Bonus yok: kiler idareli tutuluyor' })]),
        el('div', { className: 'upgrade-text', text: info.note }),
      ])
    );
  }

  /** (14. aşama) Meydan havuzu ve Belediye Konağı: Toplanma Zili. */
  renderBell(building, state) {
    const show = (building.type === 'fountain' || Boolean(building.definition.civic)) && building.functional;
    this.bell.hidden = !show;
    if (!show) return;
    const st = rallyStatus(state);
    const go = this.button('Zili Çal', st.ok ? 'Kasaba çanı çalar; uyanık herkes bir saatliğine meydanda toplanır' : st.reason, () => this.events.emit('ui:rallyBell'));
    go.classList.add('upgrade-button');
    go.disabled = !st.ok;
    this.bell.replaceChildren(
      el('div', { className: 'building-section-title', text: 'Toplanma Zili' }),
      el('div', { className: 'decree luxury-card' }, [
        el('div', { className: 'decree-head' }, [el('img', { src: getAnyIconURL('bell'), alt: '' }), 'Kasaba çanı', el('span', { className: 'decree-state', text: isRallyActive(state) ? 'Toplanıyorlar' : '3 saatte bir' })]),
        el('div', { className: 'upgrade-text', text: `Çan çalınca uyanık bütün sakinler elindekini bırakıp ${RALLY.minutes} dakikalığına meydanda toplanır (şenlikleri ya da kasabayı toplu seyretmek için). Uyuyanlar uyanmaz.` }),
        el('div', { className: 'upgrade-row' }, [el('span', { className: 'build-costs' }, []), go]),
        ...(st.ok ? [] : [el('div', { className: 'upgrade-text is-active', text: st.reason })]),
      ])
    );
  }

  /** (13. aşama) Liman: lüks mallar; Belediye Konağı: yadigâr rafı ve altın fermanları. */
  renderLuxury(building, state) {
    const harbor = building.type === 'harbor' && building.functional;
    const hall = Boolean(building.definition.civic) && building.functional;
    this.luxury.hidden = !(harbor || hall);
    if (harbor) {
      this.luxury.replaceChildren(el('div', { className: 'building-section-title', text: 'Lüks ve Egzotik Mallar (limandan sipariş)' }), ...luxuryCards(state, this.events, 'harbor'));
    } else if (hall) {
      this.luxury.replaceChildren(
        el('div', { className: 'building-section-title', text: 'Kasaba Yadigârları' }),
        relicShelf(state),
        el('div', { className: 'upgrade-text', text: 'Yadigârlar gezgin tüccardan (Lüks Mallar sekmesi) ya da Büyük Ticaret Limanı\'ndan altınla alınır ve burada sergilenir.' }),
        el('div', { className: 'building-section-title', text: `Altın Fermanları · Hazine ${state.resources.gold ?? 0} altın` }),
        ...goldDecreeCards(state, this.events)
      );
    }
  }

  /** Bilgelik Evi araştırma yapabilir mi (tamamlanmış ve hasarsız)? */
  academyReady(building) {
    return building.functional && !building.damaged;
  }

  /** (28.4) Kasaba Doktrini özeti: seçilmişse etkileri, değilse üç yol ve "ilk araştırma / ferman seçer" uyarısı. */
  doctrineSummary(state) {
    const chosen = state.doctrine?.chosen;
    if (chosen) {
      const d = DOCTRINES[chosen];
      return el('div', { className: 'decree doctrine-card is-done' }, [
        el('div', { className: 'decree-head' }, [el('img', { src: getIconDataURL(d.icon), alt: '' }), `Kasaba Doktrini: ${d.name}`, el('span', { className: 'decree-state', text: `Gün ${state.doctrine.day}` })]),
        el('div', { className: 'upgrade-text', text: d.description }),
        el('div', { className: 'upgrade-text', text: 'Öteki iki doktrinin araştırma ve fermanları kilitlidir.' }),
      ]);
    }
    return el('div', { className: 'decree doctrine-card' }, [
      el('div', { className: 'decree-head' }, [el('img', { src: getAnyIconURL('book'), alt: '' }), 'Kasaba Doktrini: henüz seçilmedi']),
      el('div', { className: 'upgrade-text is-active', text: 'Bir doktrine bağlı ilk araştırmayı ya da fermanı başlattığında o doktrin SEÇİLİR; ötekilerin yolları kalıcı olarak kilitlenir.' }),
      ...DOCTRINE_KEYS.map((k) => el('div', { className: 'upgrade-text', text: `${DOCTRINES[k].name}: ${DOCTRINES[k].short}` })),
    ]);
  }

  /** Bilgelik Evi: dört araştırmanın kartları (durum, maliyet, Araştır düğmesi) ve süren araştırmanın ilerlemesi. */
  renderResearch(building, state) {
    const show = Boolean(building.definition.academy) && building.functional;
    this.research.hidden = !show;
    if (!show) return;
    const ready = this.academyReady(building);
    const active = state.research.active;
    const cards = RESEARCH_KEYS.map((id) => {
      const def = RESEARCH[id];
      const st = researchStatus(state, id, ready);
      const stateText = st.done ? 'Tamamlandı' : st.active ? `Araştırılıyor · ${percent(Math.min(1, active.progress / def.work))}` : 'Araştırılmadı';
      const children = [
        el('div', { className: 'decree-head' }, [el('img', { src: getIconDataURL(def.icon), alt: '' }), def.name, el('span', { className: 'decree-state', text: stateText })]),
        el('div', { className: 'upgrade-text', text: def.description }),
        ...(def.doctrine ? [el('div', { className: `upgrade-text doctrine-tag${st.locked ? '' : ' is-active'}`, text: `Doktrin: ${DOCTRINES[def.doctrine].name}${st.locked ? ' (kilitli)' : ''}` })] : []),
      ];
      if (st.active) {
        children.push(el('div', { className: 'need-bar building-progress' }, [el('span', { className: 'need-fill need-fun', style: `width: ${Math.floor(Math.min(1, active.progress / def.work) * 100)}%` })]));
      } else if (!st.done) {
        const costs = Object.entries(def.cost).map(([r, v]) =>
          el('span', { className: `build-cost${state.resources[r] < v ? ' is-missing' : ''}` }, [el('img', { src: getIconDataURL(RESOURCES[r].icon), alt: RESOURCES[r].name }), String(v)])
        );
        const go = this.button('Araştır', st.ok ? `${def.name}: maliyet peşin ödenir, Bilge çalıştıkça ilerler` : st.reason, () => this.events.emit('ui:startResearch', { id }));
        go.classList.add('upgrade-button');
        go.disabled = !st.ok;
        children.push(el('div', { className: 'upgrade-row' }, [el('span', { className: 'build-costs' }, costs), go]));
        if (!st.ok) children.push(el('div', { className: 'upgrade-text is-active', text: st.reason }));
      }
      return el('div', { className: `decree${st.done ? ' is-done' : ''}` }, children);
    });
    this.research.replaceChildren(el('div', { className: 'building-section-title', text: 'Kasaba Araştırmaları' }), this.doctrineSummary(state), ...cards);
  }

  /**
   * (16. aşama) Liman ve Belediye Konağı: keşif seferi düzenleme (Sefere Çıkar), yoldaki kafile ve maceraları, son
   * seferlerin günlüğü ve kasabanın egzotik ganimetleri.
   */
  renderExpedition(building, state) {
    const show = (building.type === 'harbor' || building.type === 'townHall') && building.functional;
    this.expedition.hidden = !show;
    if (!show) return;
    const exp = state.dilemma.expedition;
    const ex = state.exploration;
    const children = [el('div', { className: 'building-section-title', text: 'Keşif Seferleri' })];
    if (exp) {
      const names = exp.members.map((id) => state.characters.find((c) => c.id === id)?.name).filter(Boolean);
      const left = Math.max(0, Math.ceil((exp.until - state.totalMinutes) / 60));
      children.push(el('div', { className: 'upgrade-text is-active', text: `Yolda: ${names.join(', ')} · dönüşe ≈${left} saat` }));
      for (const l of exp.log ?? []) children.push(el('div', { className: 'upgrade-text', text: `• ${l.text}` }));
      if ((exp.adventures?.length ?? 0) > (exp.next ?? 0)) children.push(el('div', { className: 'upgrade-text', text: 'Kafile yolda yeni bir maceraya doğru ilerliyor; kararını soracaklar' }));
    } else {
      const st = expeditionLaunchStatus(state, building.type);
      const cost = Object.entries(EXPLORATION.cost).map(([r, v]) =>
        el('span', { className: `build-cost${state.resources[r] < v ? ' is-missing' : ''}` }, [el('img', { src: getIconDataURL(RESOURCES[r].icon), alt: RESOURCES[r].name }), String(v)])
      );
      const party = pickParty(state.characters, EXPLORATION.partySize).map((c) => c.name);
      const go = this.button('Sefere Çıkar', st.ok ? `${EXPLORATION.partySize} kişilik kafile bir gün sürecek bir sefere çıkar; yolda iki kez kararını isteyecekler` : st.reason, () =>
        this.events.emit('ui:launchExpedition', { source: building.type })
      );
      go.classList.add('upgrade-button');
      go.disabled = !st.ok;
      children.push(el('div', { className: 'upgrade-text', text: `Kafile: ${party.join(', ') || '-'} (ustalar ve Sağlam Aletliler maceralarda riski azaltır)` }));
      children.push(el('div', { className: 'upgrade-row' }, [el('span', { className: 'build-costs' }, cost), go]));
      if (!st.ok) children.push(el('div', { className: 'upgrade-text is-active', text: st.reason }));
    }
    const last = ex.log[ex.log.length - 1];
    if (last) children.push(el('div', { className: 'upgrade-text', text: `Son sefer (Gün ${last.day}): ${last.route} Seferi · ${last.members.join(', ')}${last.finds.length ? ` · ${last.finds.length} ganimet` : ''}` }));
    const inv = [
      ...['vineSeed', 'ancientTorch', 'relicShard'].filter((k) => ex.items[k] > 0).map((k) => `${EXOTIC_ITEMS[k].name} ×${ex.items[k]}${k === 'relicShard' ? `/${EXPLORATION.shardsPerRelic}` : ''}`),
      ...(ex.cityMap ? [`${EXOTIC_ITEMS.cityMap.name} (tüccar iki kat sık gelir)`] : []),
    ];
    children.push(el('div', { className: 'upgrade-text', text: inv.length ? `Ganimet sandığı: ${inv.join(' · ')}` : `${ex.expeditions} sefer düzenlendi · ganimet sandığı boş` }));
    this.expedition.replaceChildren(...children);
  }

  /** (16. aşama) Bilgelik Evi: bulunan kadim yazıtlar, Çöz düğmesi, çözülmekte olanın ilerlemesi ve çözülen şemalar. */
  renderInscriptions(building, state) {
    const ex = state.exploration;
    const found = INSCRIPTION_KEYS.filter((id) => ex.inscriptions[id]);
    const show = Boolean(building.definition.academy) && building.functional;
    this.inscriptions.hidden = !show;
    if (!show) return;
    const cards = found.map((id) => {
      const def = INSCRIPTIONS[id];
      const st = decodeStatus(state, id);
      const status = ex.inscriptions[id].status;
      const ratio = status === 'decoding' && ex.decoding ? Math.min(1, ex.decoding.progress / def.work) : 0;
      const stateText = status === 'decoded' ? 'Çözüldü' : status === 'decoding' ? `Çözülüyor · ${percent(ratio)}` : 'Çözülmeyi bekliyor';
      const children = [
        el('div', { className: 'decree-head' }, [el('img', { src: getAnyIconURL(status === 'decoded' ? 'scheme' : 'inscription'), alt: '' }), def.name, el('span', { className: 'decree-state', text: stateText })]),
        el('div', { className: 'upgrade-text', text: def.description }),
      ];
      if (status === 'decoding') children.push(el('div', { className: 'need-bar building-progress' }, [el('span', { className: 'need-fill need-fun', style: `width: ${Math.floor(ratio * 100)}%` })]));
      else if (status === 'found') {
        const go = this.button('Çöz', st.ok ? 'Bilge araştırma yokken yazıtın başına oturur' : st.reason, () => this.events.emit('ui:decodeInscription', { id }));
        go.classList.add('upgrade-button');
        go.disabled = !st.ok;
        children.push(el('div', { className: 'upgrade-row' }, [el('span', { className: 'person-empty', text: state.research.active ? 'Araştırma bitince çözülür' : '' }), go]));
      }
      return el('div', { className: `decree${status === 'decoded' ? ' is-done' : ''}` }, children);
    });
    const hint = el('div', { className: 'upgrade-text', text: found.length ? 'Bilge, araştırma yokken yazıtları çözer.' : 'Kadim harabeler onarılınca ya da keşif seferlerinden kadim yazıtlar gelir; burada çözülür.' });
    this.inscriptions.replaceChildren(el('div', { className: 'building-section-title', text: 'Kadim Yazıtlar' }), hint, ...cards);
  }

  /** Liman: fazlalık ihracatı sınırı, ihracat sandığı, tekne ve hazine. */
  renderHarbor(building, state) {
    const show = building.type === 'harbor' && building.functional;
    this.harbor.hidden = !show;
    if (!show) return;
    const threshold = building.exportThreshold;
    const chips = EXPORT.thresholds.map((t) => {
      const b = this.button(t === null ? 'Kapalı' : `${t}+`, t === null ? 'Fazlalık ihracatını kapat: tekne yalnızca hazırlanan sandığı götürür' : `Stoğu ${t}'ü aşan mallar ihraç edilsin`, () =>
        this.events.emit('ui:setExportThreshold', { buildingId: building.id, threshold: t })
      );
      b.classList.add('craft-mode');
      b.classList.toggle('is-active', threshold === t);
      return b;
    });
    const market = marketSummary(state); // (44)
    const excess = exportExcess(state, threshold);
    const excessText = Object.keys(excess).length
      ? `Şu an sınırı aşan: ${cargoText(excess)} (≈${portCargoValue(state, excess, relicExportValue(state))} altın; tekne en çok ${boatCapacity(state)} birim alır)`
      : threshold === null
        ? 'Kapalı: tekne yalnızca rıhtımdaki sandığı götürür'
        : `Şu an ${threshold}'ü aşan stok yok`;
    const preview = cratePreview(state);
    const costs = Object.entries(preview).map(([r, v]) => el('span', { className: 'build-cost' }, [el('img', { src: getIconDataURL(RESOURCES[r].icon), alt: RESOURCES[r].name }), String(v)]));
    const keepVals = Object.values(EXPORT.crate.keep ?? {});
    const keepRule = keepVals.length
      ? `temel mallardan ${EXPORT.crate.minStock}, değerli mallardan ${Math.min(...keepVals)} birim kasabada kalır`
      : `her kaynaktan en az ${EXPORT.crate.minStock} stokta kalır`;
    const crate = this.button('İhracat Sandığı Hazırla', Object.keys(preview).length ? `Her kaynaktan en çok ${EXPORT.crate.perResource} birim rıhtıma konur (${keepRule})` : `Sandığa koyacak fazla mal yok (${keepRule})`, () =>
      this.events.emit('ui:prepareCrate', { buildingId: building.id })
    );
    crate.classList.add('upgrade-button');
    crate.disabled = Object.keys(preview).length === 0;
    const values = Object.entries(EXPORT.values).map(([r, v]) => `${RESOURCES[r].name.toLocaleLowerCase('tr')} ${v}`).join(' · ');
    const children = [
      el('div', { className: 'building-section-title', text: 'Nehir İhracatı' }),
      el('div', { className: `upgrade-text market-cycle-line${market.active ? ' is-active' : ''}`, text: market.line, title: market.tip }),
      el('div', { className: 'upgrade-text', text: 'Otomatik fazlalık ihracatı (stok sınırı):' }),
      el('div', { className: 'craft-modes' }, chips),
      el('div', { className: 'upgrade-text', text: excessText }),
      el('div', { className: 'upgrade-row' }, [el('span', { className: 'build-costs' }, costs.length ? costs : [el('span', { className: 'person-empty', text: 'Sandık için fazla mal yok' })]), crate]),
      el('div', { className: 'upgrade-text', text: `İhracat sandığıyla en çok ${EXPORT.crate.perResource} birim gider (${keepRule}).` }),
    ];
    if (building.crate) children.push(el('div', { className: 'upgrade-text is-active', text: `Rıhtımda bekleyen sandık: ${cargoText(building.crate)} (≈${portCargoValue(state, building.crate, relicExportValue(state))} altın)` }));
    children.push(el('div', { className: 'upgrade-text is-active', text: boatStatus(state) }));
    children.push(el('div', { className: 'upgrade-text harbor-volume-line', text: EXPORT.text.moved(harborVolume(state).units, shownDailyLimit(state)) })); // (44 düzeltme)
    // (14. aşama) Büyük İhracat Seferi fermanı
    const gv = grandVoyageStatus(state);
    const spec = EXPORT.grandVoyage;
    const grand = this.button('Büyük İhracat Seferi', gv.ok ? `${spec.price} altın: kervan teknesi hemen gelir` : gv.reason, () => this.events.emit('ui:grandVoyage', { buildingId: building.id }));
    grand.classList.add('upgrade-button');
    grand.disabled = !gv.ok;
    children.push(
      el('div', { className: 'decree luxury-card' }, [
        el('div', { className: 'decree-head' }, [el('img', { src: getIconDataURL('boat'), alt: '' }), 'Büyük İhracat Seferi', el('span', { className: 'decree-state', text: `${spec.cooldownDays} günde bir` })]),
        el('div', { className: 'upgrade-text', text: `Kervan teknesi saati beklemeden yola çıkar, ${spec.capacityMultiplier} kat yük alır ve ${spec.threshold}'ü aşan bütün malları götürür; yükün değeri %${Math.round((spec.valueBonus - 1) * 100)} fazladır; o gün günlük sınır ${EXPORT.daily.grandMultiplier} katına çıkar. Toplam ${state.trade.grandVoyages ?? 0} kervan seferi.` }),
        el('div', { className: 'upgrade-row' }, [el('span', { className: `luxury-price${(state.resources.gold ?? 0) < spec.price ? ' is-missing' : ''}` }, [el('img', { src: getIconDataURL('coin'), alt: 'Altın' }), String(spec.price)]), grand]),
        ...(gv.ok ? [] : [el('div', { className: 'upgrade-text is-active', text: gv.reason }) ]),
      ])
    );
    children.push(el('div', { className: 'upgrade-text', text: `Birim başına altın: ${values}` }));
    this.harbor.replaceChildren(...children);
  }

  /**
   * (24.3) Ticaret İskelesi / Kervan Konağı: gemi / kervan buradaysa ihracat sözleşmeleri (tek tıkla tamamlanır) ve ithalat
   * paketleri; değilse sıradaki varış. Pazar doygunluğu çarpanları ve son ziyaretler.
   */
  /** (25.2) Zanaat yapısında çıraklık: Çırak Kapısı, ustası, çırakları ve ilerlemeleri, boştaki gençler için "Çırak Al". */
  renderApprentices(building, state) {
    const prof = PROFESSIONS[building.type];
    const show = Boolean(prof) && building.functional;
    this.apprenticeBox.hidden = !show;
    if (!show) return;
    const open = doorOpen(state, building);
    const pupils = apprenticesAt(state, building);
    const master = pickMaster(state, building);
    const free = acceptsApprentice(state, building);
    const youths = state.characters.filter(canApprentice).slice(0, 3);
    const key = `${building.id}:${open}:${master?.id}:${pupils.map((p) => `${p.id}-${Math.floor(p.apprenticeship.progress)}`).join(',')}:${youths.map((y) => y.id).join(',')}:${free}`;
    if (key === this.lastApprenticeKey) return;
    this.lastApprenticeKey = key;
    const door = this.button(open ? 'Çırak Kapısı: Açık' : 'Çırak Kapısı: Kapalı', open ? 'Boştaki gençler her sabah 07:00\'de buraya çırak yazılır · kapatmak için tıkla' : 'Açınca boştaki gençler her sabah buraya çırak yazılır', () => this.events.emit('ui:toggleApprenticeDoor', { buildingId: building.id }));
    door.classList.add('craft-mode', 'apprentice-door');
    door.classList.toggle('is-active', open);
    const children = [
      el('div', { className: 'building-section-title', text: `Çıraklık · ${prof.name}` }),
      el('div', { className: 'upgrade-text', text: master ? `Ustası: ${master.name} (${prof.master})` : 'Bu meslekte deneyimli bir usta yok' }),
      door,
    ];
    for (const p of pupils) {
      const pct = Math.floor(p.apprenticeship.progress);
      children.push(
        el('div', { className: 'apprentice-progress' }, [
          el('span', { className: 'apprentice-name', text: p.name }),
          el('span', { className: 'apprentice-bar' }, [el('span', { className: 'apprentice-fill', style: `width: ${pct}%` })]),
          el('span', { className: 'apprentice-pct', text: `%${pct}` }),
        ])
      );
    }
    if (free && youths.length) {
      const picks = youths.map((y) => {
        const b = this.button(`Çırak Al: ${y.name}`, `${y.name} (Genç, ${y.age}) bu atölyeye çırak olur`, () => this.events.emit('ui:enrollApprentice', { characterId: y.id, buildingId: building.id }));
        b.classList.add('craft-mode', 'apprentice-pick');
        return b;
      });
      children.push(el('div', { className: 'craft-modes' }, picks));
    } else if (!free) {
      children.push(el('div', { className: 'upgrade-text', text: `Çırak kontenjanı dolu (${apprenticeSlots(building)})` }));
    }
    children.push(el('div', { className: 'upgrade-text', text: 'Çırak, ustası tezgâhtayken yanındaki taburede öğrenir; ustası yokken ya da kıtlıkta kasabanın işine koşar.' }));
    this.apprenticeBox.replaceChildren(...children);
  }

  renderTradePost(building, state) {
    const show = building.type === 'tradingPost' && building.functional;
    this.tradeBox.hidden = !show;
    if (!show) return;
    const tp = state.tradePost;
    const now = state.totalMinutes;
    const ship = shipDocked(state) ? tp.ship : null;
    const who = ship?.mode === 'caravan' ? 'Kervan' : 'Ticaret Gemisi';
    const market = marketSummary(state); // (44)
    const children = [
      el('div', { className: 'building-section-title', text: ship ? `${who} burada` : 'Dış Ticaret' }),
      el('div', { className: `upgrade-text market-cycle-line${market.active ? ' is-active' : ''}`, text: market.line, title: market.tip }),
    ];
    if (ship) {
      children.push(el('div', { className: 'upgrade-text is-active', text: `${who} ${Math.max(1, Math.ceil((ship.leavesAt - now) / 60))} saat daha kalacak · ziyaret ${tp.visits}` }));
      ship.contracts.forEach((c, index) => {
        const def = CONTRACTS[c.resource];
        const status = contractStatus(state, index);
        const mult = priceMultiplier(state, c.resource);
        const button = this.button(c.done ? 'Tamamlandı' : 'Sözleşmeyi Tamamla', status.ok ? `${c.qty} ${RESOURCES[c.resource].name.toLocaleLowerCase('tr')} yüklenir, hazineye ${status.gold} altın girer` : status.reason, () =>
          this.events.emit('ui:completeContract', { index })
        );
        button.classList.add('upgrade-button', 'contract-button');
        button.dataset.index = String(index);
        button.disabled = !status.ok;
        children.push(
          el('div', { className: `decree luxury-card trade-contract${c.done ? ' is-done' : ''}` }, [
            el('div', { className: 'decree-head' }, [el('img', { src: getIconDataURL('contract'), alt: '' }), def.title, el('span', { className: 'decree-state', text: def.buyer })]),
            el('div', { className: 'upgrade-row' }, [
              el('span', { className: 'build-costs' }, [
                el('span', { className: `build-cost${(state.resources[c.resource] ?? 0) < c.qty && !c.done ? ' is-missing' : ''}` }, [el('img', { src: getIconDataURL(RESOURCES[c.resource].icon), alt: RESOURCES[c.resource].name }), `${c.qty}`]),
                ' → ',
                el('span', { className: 'luxury-price' }, [el('img', { src: getIconDataURL('coin'), alt: 'Altın' }), String(c.done ? c.paid ?? status.gold : status.gold)]),
              ]),
              button,
            ]),
            el('div', { className: 'upgrade-text', text: c.done ? 'Mallar yüklendi' : mult < 1 ? `Pazar doygun: fiyat %${Math.round(mult * 100)} (taban ${c.gold} altın)` : status.ok ? `Depoda ${state.resources[c.resource]} var` : status.reason }),
          ])
        );
      });
      const packs = IMPORT_KEYS.map((kind) => {
        const def = IMPORTS[kind];
        const st = importStatus(state, kind);
        const [r, v] = Object.entries(def.get)[0];
        const b = this.button(`${def.name}: ${v} ${RESOURCES[r].name} → ${st.gold} Altın`, st.ok ? `Anında ambara iner · bu ziyarette ${ship.stock[kind]} paket kaldı` : st.reason, () => this.events.emit('ui:importPackage', { kind }));
        b.classList.add('craft-mode', 'import-button');
        b.dataset.kind = kind;
        b.disabled = !st.ok;
        return b;
      });
      children.push(el('div', { className: 'upgrade-text', text: 'Hammadde ithalatı (altınla, anında ambara):' }), el('div', { className: 'craft-modes' }, packs));
    } else {
      const at = tp.nextShipAt;
      const hoursLeft = at === null ? null : Math.max(0, Math.ceil((at - now) / 60));
      children.push(el('div', { className: 'upgrade-text is-active', text: at === null ? 'Gemi / kervan iskele tamamlanınca yola çıkar' : `Sıradaki gemi / kervan ${hoursLeft} saat sonra (Gün ${Math.floor(at / 1440) + 1}, 09:00)` }));
      children.push(el('div', { className: 'upgrade-text', text: `3-4 günde bir gelir, 24 saat kalır; her seferinde 3 ihracat talebi getirir (Kumaş, Fıçı Şerbeti ve sırayla Ekmek / Erzak / Yün)` }));
    }
    const low = Object.entries(tp.market).map(([r, m]) => `${RESOURCES[r].name} %${Math.round(m * 100)}`);
    children.push(el('div', { className: 'upgrade-text', text: low.length ? `Pazar fiyatları: ${low.join(' · ')} (aynı mal ${MARKET.streak} kez peş peşe satılınca %${Math.round(MARKET.drop * 100)} düşer; başka mal satılınca toparlanır)` : `Pazar fiyatları tam · aynı mal ${MARKET.streak} kez peş peşe satılınca %${Math.round(MARKET.drop * 100)} düşer` }));
    children.push(el('div', { className: 'upgrade-text', text: `Toplam ${tp.completed} sözleşme, +${tp.goldEarned} altın · ${tp.imports} ithalat paketi, -${tp.goldSpent} altın` }));
    this.tradeBox.replaceChildren(...children);
  }

  /** Sıradaki geliştirme: harabeyse onarım, yükseltilebiliyorsa Seviye 2, yoksa null. */
  nextStep(building) {
    const def = BUILDINGS[building.type];
    if (building.underConstruction) return null;
    if (building.ruined) return { kind: 'repair', spec: def.ruin };
    if (building.damaged) return { kind: 'mend', spec: mendSpecFor(building) };
    if (def.wonder && !building.wonderComplete) {
      const stage = def.wonder.stages[building.wonderStage];
      return { kind: 'stage', spec: { ...stage, buildWork: stage.work }, index: building.wonderStage };
    }
    if (def.upgrade && !building.upgraded) return { kind: 'upgrade', spec: upgradeSpecFor(building, this.lastState?.buildings ?? []) }; // (43.1) ilk yükseltme zincirsiz
    return null;
  }

  renderUpgrade(building, next, state) {
    this.upgrade.hidden = !next;
    if (!next) return;
    const { kind, spec } = next;
    const stages = building.definition.wonder?.stages.length ?? 0;
    const title =
      kind === 'repair'
        ? `Onarınca: ${building.definition.name}`
        : kind === 'mend'
          ? `${building.damageKind === 'fire' ? 'Yangın' : building.damageKind === 'raid' ? 'Baskın' : 'Fırtına'} hasarı: onarım gerekli`
          : kind === 'stage'
            ? `Aşama ${next.index + 1}/${stages}: ${spec.name}`
            : `Seviye 2: ${spec.name}`;
    const text = kind === 'repair' ? building.definition.description : spec.description;
    const children = [el('div', { className: 'building-section-title', text: title }), el('div', { className: 'upgrade-text', text })];

    if (building.project) {
      const verb = PROJECT_WORDS[kind].noun;
      children.push(el('div', { className: 'upgrade-text is-active', text: `${verb} sürüyor: ${percent(building.projectRatio)} tamamlandı` }));
      const cancelLabel = PROJECT_WORDS[kind].cancel;
      const cancel = this.button(cancelLabel, 'Hiç çalışılmadıysa tamamı, yoksa yarısı iade edilir', () =>
        this.events.emit('ui:cancelProject', building.id)
      );
      cancel.classList.add('building-demolish');
      children.push(cancel);
    } else {
      const costs = Object.entries(spec.cost).map(([r, v]) =>
        el('span', { className: `build-cost${state.resources[r] < v ? ' is-missing' : ''}` }, [
          el('img', { src: getIconDataURL(RESOURCES[r].icon), alt: RESOURCES[r].name }),
          String(v),
        ])
      );
      const missing = Object.entries(spec.cost).filter(([r, v]) => state.resources[r] < v).map(([r]) => RESOURCES[r].name);
      const missingWhy = kind === 'upgrade' ? missingText(spec.cost, state.resources) : null; // (43.1) "4 demir eksik"
      const label = PROJECT_WORDS[kind].start;
      const go = this.button(label, missing.length ? missingWhy ?? `Yetersiz kaynak: ${missing.join(', ')}` : 'İnşaatçılar gelip çalışmaya başlar', () =>
        this.events.emit('ui:startProject', building.id)
      );
      go.classList.add('upgrade-button');
      go.disabled = missing.length > 0;
      children.push(el('div', { className: 'upgrade-row' }, [el('span', { className: 'build-costs' }, costs), go]));
      if (kind === 'upgrade' && hasFirstUpgradeDiscount(building, state.buildings)) children.push(el('div', { className: 'upgrade-text', text: LINK_TEXT.firstUpgrade })); // (43.1) ilk yükseltme
      if (missingWhy) children.push(el('div', { className: 'upgrade-text is-missing', text: missingHintText(spec.cost, state.resources) }));
    }
    this.upgrade.replaceChildren(...children);
  }

  /** Türüne göre durum satırları (üretim ve verim çarpanları, stok, ışık...). */
  describe(building, state) {
    const def = BUILDINGS[building.type];
    const lines = [];
    if (building.underConstruction) {
      lines.push(`%${Math.floor(building.buildRatio * 100)} tamamlandı`);
      return lines;
    }
    if (building.ruined) {
      lines.push(building.project ? 'İnşaatçılar yosunlu taşları yeniden diziyor' : 'Yosunlu taşlar ve kırık parçalar: onarılmayı bekliyor');
      if (def.ruin.treasure) lines.push('İçinde bir hazine saklı olabilir...');
      return lines;
    }

    if (building.isBurning) lines.push(`Yanıyor: yangın %${Math.round(building.fireProgress)} (%100'de yapı hasar alır, silinmez) · ${building.fireWater} kova atıldı`);
    else if (building.damaged) lines.push(building.project ? 'Hasarlı: inşaatçılar onarıyor' : `Hasarlı (${building.damageKind === 'fire' ? 'yangın' : building.damageKind === 'raid' ? 'baskın' : 'fırtına'}): onarılana kadar kimse çalışamaz`);
    if (def.production && building.factors) lines.push(...this.productionLines(building, state));
    if (def.processing) lines.push(...this.processingLines(building, state));

    // (28.2) Çalışan bir Başusta varsa: tasarruf şansı ve yüksek eser ihtimali
    {
      const gm = state.characters.filter((c) => grandmasterAt(c, building) && (building.workerIds?.has(c.id) || c.workplaceId === building.id));
      if (gm.length) {
        const mw = gm.some((c) => grandmasterMasterworkMultiplier(c, Object.keys(MASTERPIECES).find((k) => MASTERPIECES[k].skill === PROFESSIONS[building.type]?.skill) ?? '') > 1);
        lines.push(`★ Başusta Üretimi: ${gm.map((c) => c.name).join(', ')} · her ${GRANDMASTER.saveEvery}. üretim hammaddesiz (Tasarruf Şansı)${mw ? ' · usta işi eser ihtimali 2 kat (Yüksek Eser İhtimali)' : ''}`);
      }
    }
    if (def.flock) lines.push(...herdLines(building, state)); // (35.2) sürü yapıları (koyun, tavuk, keçi): ui/components/herdCards.js
    switch (building.type) {
      case 'cabin': {
        const people = state.characters.filter((c) => c.homeId === building.id);
        const residents = people.length;
        const couple = people.find((c) => c.married && people.some((o) => arePartners(c, o)));
        if (couple) {
          const kids = people.filter((c) => c.isChild && c.parentIds.includes(couple.id));
          const spouse = people.find((o) => arePartners(couple, o));
          lines.push(`Aile: ${couple.name} ile ${spouse.name} evli${kids.length ? ` · çocukları ${kids.map((k) => k.name).join(', ')}` : ''}`);
          if (residents < building.capacity) lines.push('Boş yatak var: kasaba mutluysa aileye bir çocuk katılabilir');
        }
        // (25.4) Aile Kütüğü: ocak reisi (sembolik tapu) ve evdeki ocaklar
        const head = headOf(state, building);
        if (head) {
          const fams = [...new Set(people.map((c) => state.lineage?.families?.[c.familyId]?.name).filter(Boolean))];
          lines.push(`Ocak reisi: ${head.name}${state.lineage?.heads?.[building.id] === head.id ? ' (ocak devredildi)' : ''}${fams.length ? ` · ${fams.join(', ')}` : ''}`);
        }
        if (residents < building.capacity) lines.push('Boş yatak var: yarın 08:00\'de yeni sakin gelebilir');
        lines.push(`İçeride: ${building.occupants.size} kişi`);
        if (building.upgraded) {
          lines.push(`Yalıtımlı: kışın %${Math.round((1 - def.upgrade.heatingFactor) * 100)} daha az odun yakar`);
          lines.push('Burada uyuyanlar keyifle uyanır');
        }
        break;
      }
      case 'fishingPier':
        lines.push(building.lit ? 'Feneri yanıyor' : 'Feneri akşam yanar');
        break;
      case 'workshop':
        if (building.factors?.synergy > 1 && building.factors.synergyText) lines.push(building.factors.synergyText); // (40.4)
        lines.push(`Bugün üretilen: ${building.producedToday} ekipman`);
        lines.push('Alet demirden, palto ve çanta yünden yapılır; üreten yapı yoksa eski usulle odun, taş ve yiyecekten');
        lines.push('Sakinler boşta kalan ekipmanı buradan ya da kilerden alıp kuşanır');
        break;
      case 'healerHut': {
        const spec = def.apothecary;
        const nature = building.natureFactor ?? 1;
        lines.push(`İksir rafı: ${building.remedies}/${spec.maxRemedies} · şifalı ot: ${Math.floor(building.herbs)}/${spec.maxHerbs}`);
        lines.push(`Ot toplama verimi (çevredeki ağaçlar): %${Math.round(nature * 100)}`);
        lines.push(`Bugün hazırlanan: ${building.producedToday} iksir · tedavi edilen: ${building.treatedToday}`);
        const sick = state.characters.filter((c) => c.illness).map((c) => c.name);
        lines.push(sick.length ? `Kasabada hasta: ${sick.join(', ')}` : 'Kasabada şu an hasta yok');
        if (building.processStatus) lines.push(building.processStatus);
        break;
      }
      case 'academy': {
        const kids = state.characters.filter((c) => c.isChild);
        const pupils = kids.filter((c) => c.task?.activity === 'school' && c.task.buildingId === building.id && c.task.phase === 'perform');
        lines.push(`Okul (${String(SCHOOL.hours.from).padStart(2, '0')}:00-${SCHOOL.hours.to}:00): şu an derste ${pupils.length} çocuk`);
        if (kids.length) {
          const progress = kids.map((c) => {
            const ratio = Math.min(1, (c.schooling ?? 0) / SCHOOL.graduateMinutes);
            return ratio >= 1 ? `${c.name} hazır` : `${c.name} ${percent(ratio)}`;
          });
          lines.push(`Öğrenciler: ${progress.join(' · ')}`);
          lines.push('Okulu bitiren çocuk büyüyünce rastgele bir meslekte doğrudan Kalfa (Sv. 2) olur');
        } else {
          lines.push('Kasabada şu an okul çağında çocuk yok');
        }
        const educated = state.characters.filter((c) => c.educated).length;
        if (educated) lines.push(`Okuldan yetişen: ${educated} sakin`);
        if (academyUniversityLine()) lines.push(academyUniversityLine()); // (32.4)
        const done = RESEARCH_KEYS.filter((id) => state.research.done[id]).length;
        lines.push(`Tamamlanan araştırma: ${done}/${RESEARCH_KEYS.length}`);
        if (building.processStatus) lines.push(building.processStatus);
        break;
      }
      case 'harbor': {
        const trade = state.trade;
        lines.push(`Kasaba Hazinesi: ${state.resources.gold} altın`);
        lines.push(`Toplam: ${trade.shipments} sefer · ${trade.goldEarned} altın kazanıldı`);
        if (trade.last) lines.push(`Son sefer (Gün ${trade.last.day}): ${cargoText(trade.last.cargo)} → +${trade.last.gold} altın`);
        lines.push(`Ara sıra Ticaret Bereketi (%${Math.round(EXPORT.bonusChance * 100)}): kasabaya refah ve iş hızı`);
        lines.push(building.lit ? 'Liman feneri yanıyor' : 'Liman feneri akşam yanar');
        {
          // (15. aşama) usta işi eserler limandan tam değerine ihraç edilir (Kasaba Arşivi'nin vitrininden)
          const stored = storedMasterworks(state);
          if (stored.length) lines.push(`Usta işi eser: ${stored.length} eser ihraca hazır (${stored.reduce((a, i) => a + masterworkPrice(i.type, 'harbor'), 0)} altın değerinde) · Arşiv'den sat`);
        }
        break;
      }
      case 'wonder': {
        const stages = def.wonder.stages;
        stages.forEach((st, i) => lines.push(`${i < building.wonderStage ? '✓' : i === building.wonderStage && building.project ? '…' : '·'} Aşama ${i + 1}: ${st.name}`));
        if (building.wonderComplete) {
          lines.push(`Altın çağ: kasaba refahı +${def.townBonus.happiness}`);
          lines.push('Geceleri kule bir fener gibi vadiyi aydınlatır; ışığındaki sakinler üşümez');
          lines.push('Saat başı (07:00-22:00) çan çalar');
        } else {
          lines.push('Her aşama inşaatçıların emeğiyle yükselir; maliyet aşama başlarken ödenir');
          lines.push(`Tamamlanınca: refah +${def.townBonus.happiness}, gece feneri, saat başı çan`);
        }
        break;
      }
      case 'ironMine':
        lines.push(building.lit ? 'Girişteki fener yanıyor' : 'Girişteki fener akşam yanar');
        lines.push('Çıkan demir zanaatkârın çelik başlı aletlerine gider');
        break;
      case 'townHall':
        lines.push(`Bürokrasi düzende: kasabanın tüm iş ve inşaat verimi +%${Math.round((def.civic.workSpeed - 1) * 100)}`);
        lines.push(`Kalıcı refah: kasaba refahı +${def.townBonus.happiness}`);
        lines.push(
          `Her sabah ${String(TOWN_HALL.hour).padStart(2, '0')}:00: deposu %${Math.round(TOWN_HALL.richRatio * 100)} dolu olan temel kaynaktan en çok ${TOWN_HALL.max} birimi, %${Math.round(TOWN_HALL.poorRatio * 100)}'in altına düşene aktarır`
        );
        lines.push(state.town?.balanceDay === state.time.day ? 'Bugünün erzak defteri tutuldu' : 'Erzak defteri yarın sabah tutulacak');
        {
          // (15. aşama) zanaat vitrini
          const shown = exhibitedMasterworks(state);
          lines.push(
            shown.length
              ? `Zanaat vitrini: ${shown.map((i) => MASTERPIECES[i.type].name).slice(-3).join(', ')}${shown.length > 3 ? ` ve ${shown.length - 3} eser daha` : ''} · refah +${masterworkHappiness(state)}`
              : `Zanaat vitrini boş: ustaların eserleri Kasaba Arşivi'nden sergilenir (her biri refah +${MASTERWORK.exhibitHappiness})`
          );
        }
        break;
      // 13. aşama: peyzaj
      case 'cherryTree': {
        const look = { spring: 'pembe-beyaz çiçek açmış', summer: 'yeşil yapraklar arasında pembe çiçekli', autumn: 'altın ve kehribar yapraklı', winter: 'karlı dallarında pembe tomurcuklar' };
        lines.push(`Şu an ${look[getSeason(state.time.day).key]}; rüzgârda yaprakları savrulur`);
        lines.push('Yanından geçenlerin keyfi biraz yerine gelir');
        break;
      }
      case 'gazebo': {
        const sitting = state.characters.filter((c) => c.task?.activity === 'gazebo' && c.task.buildingId === building.id && c.task.phase === 'perform').map((c) => c.name);
        lines.push(sitting.length ? `Çardakta oturanlar: ${sitting.join(' ve ')}` : 'Şu an boş; iki kişilik banklar sohbet bekliyor');
        lines.push('Burada sohbet edenlerin arkadaşlığı %60 hızlı gelişir; bekârlar burada daha kolay aşık olur, çiftler evlenir');
        break;
      }
      case 'marbleArch':
        lines.push('Sakinler kemerin altından geçer; yolların üstüne de kurulabilir');
        break;
      case 'flowerFence':
        lines.push('Yan yana kurulan çitler birleşir; bahçe kenarlarını süsler');
        break;
      // 18. aşama: sokak eşyaları ve süs ağaçları
      case 'woodFence': {
        const c = building.connect ?? {};
        const n = ['left', 'right', 'up', 'down'].filter((k) => c[k]).length;
        lines.push(n ? `${n} yönde komşu çite / kapıya bağlı` : 'Tek başına duruyor: yanına çit ekleyince birleşir');
        lines.push('Sakinler çitten geçemez; içeri girilecek yere bir Çit Kapısı koy');
        break;
      }
      case 'fenceGate':
        lines.push('Sakinler kapıyı itip geçer; çitlerle birleşir, yolu kapatmaz');
        break;
      case 'ironLantern':
        lines.push(building.lit ? 'Yanıyor: sokak yumuşak sarı ışıkla aydınlık' : '18:30\'da yanar, 06:30\'da söner');
        lines.push(`Işığı ${Math.round(DARKNESS.lights.ironLantern / 16)} karoya ulaşır: gece buradan geçenler karanlıktan ürkmez`);
        break;
      case 'signpost':
        lines.push('İmleçle üzerine gelince adı tabelada okunur');
        lines.push('Yakınında güzel bir sokakta yürüyenlerin anılarında sokağın adı geçer');
        break;
      case 'parkBench':
        lines.push('Sakinler oturup manzarayı izler; çevresi güzelleştikçe keyifleri daha hızlı dolar');
        break;
      case 'planter':
        lines.push('Yanından geçenler çiçek kokusunu içine çeker; çevresindekiler burada çiçek koklar');
        break;
      case 'birchTree':
      case 'oakTree':
      case 'pineTree': {
        const left = building.plantedAt === null ? 0 : Math.max(0, Math.ceil(ORNAMENTAL_TREES.growHours - (state.totalMinutes - building.plantedAt) / 60));
        const stage = ['Fidan', 'Genç ağaç', 'Ulu ağaç'][building.growthStage];
        lines.push(building.growthStage === 2 ? `${stage}: gölgesinde sakinler oturup dinlenir` : `${stage} · büyüme %${Math.floor(building.growth * 100)} · ulu ağaç olmasına ${left} saat`);
        lines.push('Süs ağacıdır: kesilmez, odun vermez');
        break;
      }
      case 'flowerBed':
        lines.push('Yanından geçenlerin ve etrafında dinlenenlerin keyfi artar');
        lines.push('Gündüzleri çiçeklerin üstünde kelebekler uçar');
        break;
      case 'inn': {
        const kitchen = def.kitchen;
        lines.push(`Stok · sıcak yemek: ${building.meals}/${kitchen.capacity} porsiyon (saatte ${kitchen.perHour})`);
        lines.push('Burada yiyenler çabuk doyar, keyiflenir ve 8 saat yavaş acıkır');
        lines.push(building.lit ? 'Akşam açık: sakinler önünde toplanıp sohbet ediyor' : 'Akşam 17:00\'de kapısı sohbete açılır');
        lines.push(`Bugün pişen: ${building.producedToday} porsiyon`);
        // (24.2) Şerbethane'den taşınan fıçılar
        if (building.sherbet > 0 || state.buildings.some((b) => b.type === 'brewery' && b.functional)) {
          lines.push(`Fıçı şerbeti: ${building.sherbet}/${INN_SHERBET.capacity} · içen sakinin keyfi +${INN_SHERBET.fun}, handa keyif ve sosyallik iki kat hızlı dolar, güne Keyifli Damak'la başlar`);
        }
        break;
      }
      case 'market': {
        const m = state.events.merchant;
        if (building.open) lines.push(`${m.name} tezgâhta: 18:00'e kadar takas yapabilirsin`);
        else if (m.nextVisitDay) lines.push(`Gezgin tüccar Gün ${m.nextVisitDay} sabahı (09:00) bekleniyor`);
        else lines.push('Gezgin tüccar yakında haberi alıp gelecek');
        lines.push('Odun ve taşı yiyeceğe (ya da tersine) çevirir; Alet Paketi ve Kasaba İkramı satar');
        lines.push('Kasaba büyüdükçe tüccar yün, demir, ekmek ve kervan malları getirir; stoğu da artar');
        break;
      }
      case 'storage':
      case 'supplyCamp':
        lines.push(`Depo kapasitesine katkı: +${def.storageBonus}`);
        lines.push(`Stok: ${RESOURCE_KEYS.filter((r) => !RESOURCES[r].treasury).map((r) => `${RESOURCES[r].name} ${state.resources[r]}`).join(' · ')} / ${state.storageCapacity}`);
        if (building.type === 'supplyCamp') lines.push('Uzak yollarda yorulanlar burada soluklanır');
        break;
      case 'silo': {
        // (24. aşama) Ürün Silosu: tarımsal kaynakların depo sınırı ve bozulmaya karşı koruma
        lines.push(`Tarımsal depo katkısı: +${def.granary.capacity} (${AGRI_KEYS.map((r) => RESOURCES[r].name).join(', ')})`);
        lines.push(`Tarımsal stok: ${AGRI_KEYS.map((r) => `${RESOURCES[r].name} ${state.resources[r] ?? 0}/${storageLimit(state, r)}`).join(' · ')}`);
        lines.push('Kuru ve havadar ambar: yağmurda ve kışın mahsul çürümez');
        const spoiled = Object.entries(state.granary?.spoiled ?? {}).filter(([r, v]) => v > 0 && SPOILAGE.keys.includes(r));
        if (spoiled.length) lines.push(`Silodan önce bozulan mahsul: ${spoiled.map(([r, v]) => `${v} ${RESOURCES[r].name.toLocaleLowerCase('tr')}`).join(', ')}`);
        break;
      }
      case 'berryBush':
        if (getSeason(state.time.day).berries === 0) lines.push('Kış: çalı dondu, ilkbaharda yeniden meyve verir');
        lines.push(`Stok · porsiyon: ${building.berries}/${def.maxBerries}`);
        if (state.jobs.some((j) => j.buildingId === building.id)) lines.push('Toplama emri var: kilere taşınacak');
        break;
      case 'campfire':
        lines.push(building.lit ? 'Çıtır çıtır yanıyor; akşamları herkes burada' : 'Söndü, akşam 17:00\'de yakılacak');
        break;
      case 'lantern':
        lines.push(building.lit ? 'Yanıyor: çevresi sıcak sarı ışıkla aydınlık' : '19:00\'da yanar, 06:00\'da söner');
        lines.push('Gece yanından geçenlerin keyfini korur');
        break;
      case 'monument':
        lines.push(`Kalıcı prestij: kasaba refahı +${def.prestige.happinessBonus}, keyif %${Math.round((1 - def.prestige.funDecay) * 100)} daha yavaş düşer`);
        lines.push('Sakinler önünde gururla durup seyreder');
        break;
      case 'hearthMonument': {
        const living = building.hearthId !== null
          ? state.characters.filter((c) => !c.role && c.familyId === building.hearthId).length
          : 0;
        const homes = nearbyHomesOfMonument(state, building).length;
        const bonus = Math.min(HEARTH_MONUMENT.maxWelfareBonus, homes * HEARTH_MONUMENT.welfarePerHome);
        lines.push(HEARTH_MONUMENT_TEXT.panelHearth(building.hearthName ?? 'Bir ocak', living));
        lines.push(HEARTH_MONUMENT_TEXT.panelHomes(homes, bonus));
        lines.push(HEARTH_MONUMENT_TEXT.panelNoUpkeep);
        break;
      }
      case 'watchtower':
        lines.push(`Kalıcı refah: kasaba refahı +${def.townBonus.happiness}`);
        lines.push(building.lit ? 'Fener yanıyor: çevresi geniş bir ışık halkasıyla aydınlık' : 'Feneri 18:00\'de yanar, 06:00\'da söner');
        break;
      case 'ancientFountain':
        lines.push('Yanına gelenlerin keyfi ve enerjisi çok hızlı dolar');
        lines.push('Sakinler tazelenmek için buraya yürür');
        break;
      case 'fountain':
        lines.push('Gündüzleri sakinlerin buluşup sohbet ettiği yer');
        break;
      case 'bench':
        lines.push('Sakinler burada oturup dinlenir; çevresi güzelse manzarayı izleyip keyiflenir');
        break;
      // 16. aşama: keşif ganimetleri
      case 'grapeVine': {
        const gardens = state.buildings.filter((b) => b.type === 'garden' && b.factors?.vineCount > 0).length;
        lines.push(gardens ? `Yanındaki ${gardens} bahçenin verimine +%${Math.round(VINE.gardenBonus * 100)} katıyor` : 'Yanında bahçe yok: yalnızca süs ve keyif');
        lines.push('Handa yemek yiyenler soğuk üzüm şerbeti içer (keyif +5)');
        break;
      }
      case 'ancientTorch':
        lines.push(building.lit ? 'Mavi alev yanıyor: çevresindekilerin içi ısınıyor' : 'Mavi alevi 18:00\'de yanar, 06:00\'da söner');
        lines.push('Kışın yakınındakiler üşümez; gece yanından geçenlerin keyfi yerine gelir');
        break;
      default:
        break;
    }
    lines.push(...decorEffectLines(building, state));
    // (40.4) Taş Ocağı / Demir Madeni dibindeki ev ve hobi evleri için estetik düşüş satırı
    const penalty = aestheticPenaltyInfo(state.buildings, building);
    if (penalty.text) lines.push(penalty.text);
    // (18. aşama) Süsün çevreye kattığı estetik ve bulunduğu köşenin güzelliği
    if (AESTHETIC.values[building.type] && building.functional) {
      const here = state.landscapeAt?.(building.tileX, building.tileY) ?? null; // (34.1) dünya koordinatıyla (genişleyen harita)
      const level = here !== null ? aestheticLevel(here) : null;
      lines.push(`Çevre estetiği: +${AESTHETIC.values[building.type]} (yaklaşık ${Math.round(AESTHETIC.radius)} karoya yayılır)${level ? ` · burası ${level.toLocaleLowerCase('tr')}` : ''}`);
      lines.push(`Kasabanın estetiği ${state.landscape?.score ?? 0} puan · refah +%${state.landscape?.percent ?? 0}`);
    }
    // (15. aşama) Ustaların bu iş yerinde çıkarabileceği usta işi eser
    const masterpiece = MASTERPIECES[MASTERPIECE_BY_ACTIVITY[def.workActivity]];
    if (masterpiece && building.functional) {
      const low = Math.round(MASTERWORK.baseChance * 100);
      const high = Math.round((MASTERWORK.baseChance + MASTERWORK.pinnedBonus + MASTERWORK.toolBonus) * 100);
      lines.push(`Usta işi eser: Usta çalışanlar mesai sonunda %${low}-${high} şansla ${masterpiece.name} çıkarır`);
    }
    // (40.3) Kamu yapıları günlük bakım durumu (ödendi / ödenemedi)
    const upkeepLine = upkeepBuildingLine(state, building);
    if (upkeepLine) lines.push(upkeepLine.text);
    return lines;
  }

  /** Saatlik üretim ve onu oluşturan çarpanlar (StructureSystem her karede building.factors'a yazar). */
  productionLines(building, state) {
    const production = productionOf(building); // (24. aşama) bahçede seçili mahsul
    const season = getSeason(state.time.day);
    const f = building.factors;
    const resource = RESOURCES[production.resource].name;
    const lines = [`Saatlik üretim (kişi başı): +${(production.perHour * f.total).toFixed(1)} ${resource} · verim ${percent(f.total)}`];
    if (production.seasonal) {
      if (f.seasonalRaw === 0 && f.seasonal === 0) lines.push(`${season.name}: donmuş, ilkbahara kadar üretim yok`);
      else if (f.seasonal > f.seasonalRaw) lines.push(`${season.name}: ${percent(f.seasonal)} (${building.name} sayesinde; normalde ${percent(f.seasonalRaw)})`);
      else if (f.seasonal > 1) lines.push(`${season.name} ${production.seasonal === 'pasture' ? 'kırkımı' : 'hasadı'}: +${percent(f.seasonal - 1)}`);
      else if (f.seasonal < 1) lines.push(`${season.name} soğuğu: ${percent(f.seasonal)}`);
    }
    if (production.needsTrees) lines.push(`Çevredeki ağaçlar: ${percent(f.trees)}`);
    if (production.needsPasture) lines.push(`Çevredeki otlak: ${percent(f.pasture)}`);
    if (production.rainBonus) lines.push(f.rain > 1 ? `Yağmur yağıyor: +${percent(production.rainBonus)}` : `Yağmurda +${percent(production.rainBonus)}`);
    if (f.biome > 1) lines.push(`${f.biomeName}: +${percent(f.biome - 1)}${f.biomeFull ? '' : ' (kısmen biyomda)'}`);
    if (f.upgrade > 1) lines.push(`Seviye 2: +${percent(f.upgrade - 1)}`);
    lines.push(`Bugün üretilen: +${building.producedToday} ${resource}`);
    // Yan ürün: ağılda süt-peynir (ve sonbaharda et), madende taş
    for (const [extra, perHour] of Object.entries(production.extra ?? {})) {
      const seasons = production.extraSeasons?.[extra];
      if (seasons && !seasons.includes(season.key)) continue;
      const today = building.extraTodayBy?.[extra] ?? (Object.keys(production.extra).length === 1 ? (building.extraToday ?? 0) : 0);
      lines.push(`Yan ürün (kişi başı saatte): +${(perHour * f.total).toFixed(1)} ${RESOURCES[extra].name} · bugün +${today}`);
    }
    // (16. aşama) Antik Su Kemeri Şeması ve üzüm asmaları
    if (f.scheme > 1) lines.push(`Antik Su Kemeri Şeması: +${percent(f.scheme - 1)}`);
    if (f.vines > 1) lines.push(`Üzüm asmaları (${f.vineCount}): +${percent(f.vines - 1)}`);
    if (f.scarecrow > 1) lines.push(`Korkuluk: +${percent(f.scarecrow - 1)}`); // (31. aşama)
    if (f.bees > 1) lines.push(DECOR_TEXT.gardenPollinated(Math.round((f.bees - 1) * 100))); // (46.0)
    if (f.synergy > 1 && f.synergyText) lines.push(f.synergyText); // (40.4)
    return lines;
  }

  /** İşleme yapısı (değirmen-fırın): saatlik dönüşüm, yiyecek değeri, durum ve bugünkü üretim. */
  processingLines(building, state) {
    const processing = processingOf(building, state.resources);
    const { perHour, input, output } = processing;
    const scale = (cost) => Object.fromEntries(Object.entries(cost).map(([r, v]) => [r, v * perHour]));
    const value = Object.entries(output).reduce((sum, [r, v]) => sum + v * perHour * (RESOURCES[r].foodValue ?? 0), 0);
    const lines = [`Saatlik (${processing.worker ?? 'fırıncı'} başı): ${formatCost(scale(input))} → ${formatCost(scale(output))}${value ? ` (${String(value).replace('.', ',')} yiyecek değeri)` : ''}`];
    if (building.factors?.synergy > 1 && building.factors.synergyText) lines.push(building.factors.synergyText); // (40.4)
    lines.push(building.processStatus ?? (building.active ? processing.active ?? 'Değirmen öğütüyor, fırın yanıyor' : processing.ready ?? 'Hazır: fırıncı mesaide gelir'));
    lines.push(`Bugün çıkan: +${building.producedToday} ${RESOURCES[Object.keys(output)[0]].name.toLocaleLowerCase('tr')}`);
    if (building.type === 'mill') lines.push('Öğünlerde önce ekmek yenir: 1 ekmek 2,5 yiyecek sayılır ve biraz keyif verir');
    // (24.2) lüks işler
    if (building.type === 'loom') {
      lines.push(`Dokunan toplam kumaş: ${state.stats.goods?.cloth ?? 0} · refaha kalıcı katkı +${clothWelfare(state)} (her ${CLOTH_WELFARE.per} topta +1, en çok +${CLOTH_WELFARE.max})`);
      lines.push(`Pazar Yeri'nin terzisi kumaştan Dayanıklı Giysi diker (${GARMENT.price} altın): sonbaharda ve kışın soğuğa karşı korur · dikilen ${state.stats.garments ?? 0}`);
    }
    if (building.type === 'brewery') {
      const inns = state.buildings.filter((b) => b.type === 'inn' && b.functional);
      lines.push(inns.length ? `Hanlardaki fıçı: ${inns.map((b) => `${b.sherbet}/${INN_SHERBET.capacity}`).join(', ')} · içilen bardak ${state.stats.sherbetServed ?? 0}` : 'Fıçılar hana taşınır: kasabada bir Kasaba Hanı olmalı');
    }
    if (building.definition.luxury) lines.push('Lüks iş: fırıncı, çiftçi ve yapı ustası yuvaları doluyken çalışılır; kasaba açken durur');
    return lines;
  }
}

/**
 * (27.3) Süren Büyük Ziyafet Sofrasının arayüz özeti (saf; test ve panel aynı metni kullanır) ya da null.
 * { tier, name, icon, phase, contributions, servings, buffs: [{ key, text, active, hint }], note }
 */
export function feastInfo(state) {
  const cur = currentFeastOf(state);
  if (!cur) return null;
  const f = cur.feast;
  const tier = FEAST_TIERS[cur.tier];
  const fair = currentFair(state);
  const phase = fair?.phase === 'party' ? 'Şenlik saati (22:00\'ye kadar)' : 'Hazırlık: sofra 18:00\'de açılır';
  const parts = [];
  const c = f.contributions;
  if (c.food) parts.push(`Yiyecek ${c.food}`);
  if (c.bread) parts.push(`Ekmek ${c.bread}`);
  if (c.sherbet) parts.push(`Fıçı Şerbeti ${c.sherbet}`);
  if (c.cloth) parts.push(`Kumaş ${c.cloth}`);
  const now = state.totalMinutes;
  const buffs = (FEAST.buffs[cur.tier] ?? []).map((key) => {
    const def = TOWN_BUFFS[key];
    const end = state.buffs?.[key] ?? 0;
    const active = end > now;
    const left = Math.ceil((end - now) / 60);
    return { key, active, text: active ? `${def.name} · ${left} sa` : `${def.name} · 18:00'de`, hint: active ? `${def.name} etkin: yaklaşık ${left} saat daha` : `${def.name} şenlik saatinde başlar` };
  });
  const note =
    cur.tier === 'rich'
      ? 'Zengin sofrada şerbet içenler Keyifli Damak ile güne başlar; yenmeyen erzak 22:00\'de kilere döner.'
      : cur.tier === 'modest'
        ? 'Dans eden her sakin sofradan bir ikram alır; yenmeyen erzak 22:00\'de kilere döner.'
        : 'Kişi başı besin güvencesi için kilerden bir şey ayrılmadı: yalnızca hafif bir ikram.';
  return { tier: cur.tier, name: tier.name, icon: tier.icon, phase, contributions: parts.length ? parts.join(' · ') : 'Hiçbir şey (kiler korunuyor)', servings: `${f.served}/${f.servings} verildi · ${cur.left} kaldı`, buffs, note };
}
