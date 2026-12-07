// (35.4) Büyük Tarla sistemi: ekim, saatlik büyüme, günlük bakım, toplu hasat, kış kaybı ve sıradaki ekim seçimi.
// (35.5) Çok yıllık ekinler (Meyve Bahçesi, Bağ): bir kez dikim, olgunlaşma, hasat mevsimlerinde kendiliğinden meyve bağlama,
// hasattan sonra nadasa dönmeden bekleme, kış uykusu ve dalda kalan ürünün donması.
// Saf hesaplar ./Fields.js'te, kurallar data/fields.js'te. Rastgelelik yok.
//   'time:hour'       : büyüyen tarla / bahçelerin ilerlemesi; 1'de olgunlaşır (çok yıllıkta gençlik -> olgun -> hasat)
//   'time:newDay'     : bakım / büyüme gün sayaçları, mevsim başında çok yıllık hasat hazırlığı ve kış kaybı
//   'ui:setFieldCrop' : sıradaki ekim seçimi (ekili ekine dokunmaz)
//   work(b, amount, c): BehaviorSystem'den çağrılır; ekim / dikim / bakım / hasat ilerletir, boşta kalınca false döner
import { FIELD, FIELD_CROPS, FIELD_TEXT } from '../data/fields.js';
import { RESOURCES } from '../data/resources.js';
import { getSeason } from '../data/seasons.js';
import { isRainActive } from '../data/weather.js';
import { clamp } from '../utils/math.js';
import { isPerennial, canSow, growthSpeed, harvestYield, fieldWorkLabel } from './Fields.js';
import { beeOrchardMultiplier } from './Decorations.js';

export class FieldSystem {
  /**
   * @param {import('../core/Game.js').Game} game
   * @param {import('../world/World.js').World} world
   * @param {{ economy: import('./EconomySystem.js').EconomySystem }} services
   */
  constructor(game, world, { economy }) {
    this.state = game.state;
    this.events = game.events;
    this.world = world;
    this.economy = economy;
    this.unsubscribers = [
      game.events.on('time:hour', () => this.onHour()),
      game.events.on('time:newDay', (day) => this.onNewDay(day)),
      game.events.on('ui:setFieldCrop', ({ buildingId, crop }) => this.setCrop(this.world.getBuilding(buildingId), crop)),
      game.events.on('building:completed', (building) => {
        if (building?.field) this.syncBuilding(building);
      }),
    ];
    this.update();
  }

  destroy() {
    this.unsubscribers.forEach((off) => off());
  }

  /** Her adımda tarlaların / bahçelerin boşta (idle) ve durum (processStatus) bilgisini güncel tutar. */
  update() {
    for (const b of this.world.buildings) {
      if (b.field) this.syncBuilding(b);
    }
  }

  /** Tek bir tarla / bahçenin işçi çağırıp çağırmayacağını (idle) ve nedenini yazar. */
  syncBuilding(building) {
    if (!building?.field) return;
    if (!building.functional || building.isBurning || building.damaged) return;
    const f = building.field;
    const season = getSeason(this.state.time.day);
    const winter = season.key === 'winter';
    const crop = FIELD_CROPS[f.crop ?? f.next];

    if (isPerennial(crop)) {
      const p = crop.perennial;
      const productLower = (RESOURCES[crop.resource]?.name ?? p.fruitName).toLocaleLowerCase('tr');
      if (winter) {
        building.idle = true;
        if (f.stage === 'ripe' || f.stage === 'harvesting') building.processStatus = FIELD_TEXT.perennialIdleWinterRipe(productLower);
        else if (f.stage === 'fallow' || f.stage === 'sowing') building.processStatus = FIELD_TEXT.perennialIdleWinterFallow;
        else building.processStatus = f.mature ? FIELD_TEXT.perennialIdleWinterMature(p.matureNoun) : FIELD_TEXT.perennialIdleWinterYoung;
        return;
      }
      if (f.stage === 'fallow') {
        if (canSow(this.state, f)) {
          building.idle = false;
          building.processStatus = null;
        } else {
          building.idle = true;
          building.processStatus = FIELD_TEXT.perennialIdleOffSeason;
        }
        return;
      }
      if (f.stage === 'sowing') {
        building.idle = false;
        building.processStatus = null;
        return;
      }
      if (f.stage === 'growing') {
        if (f.tendedToday) {
          building.idle = true;
          building.processStatus = f.mature ? FIELD_TEXT.perennialIdleTendedMature(p.matureNoun) : FIELD_TEXT.perennialIdleTendedYoung;
        } else {
          building.idle = false;
          building.processStatus = null;
        }
        return;
      }
      if (f.stage === 'ripe' || f.stage === 'harvesting') {
        const product = crop.resource;
        if (!product || this.economy.room(product) <= 0) {
          building.idle = true;
          building.processStatus = FIELD_TEXT.idleFull;
        } else {
          building.idle = false;
          building.processStatus = null;
        }
      }
      return;
    }

    if (winter) {
      building.idle = true;
      building.processStatus = f.stage === 'ripe' || f.stage === 'harvesting' ? FIELD_TEXT.idleWinterSnow : FIELD_TEXT.idleWinter;
      return;
    }
    if (f.stage === 'fallow') {
      if (canSow(this.state, f)) {
        building.idle = false;
        building.processStatus = null;
      } else {
        building.idle = true;
        building.processStatus = FIELD_TEXT.idleOffSeason;
      }
      return;
    }
    if (f.stage === 'sowing') {
      building.idle = false;
      building.processStatus = null;
      return;
    }
    if (f.stage === 'growing') {
      if (f.tendedToday) {
        building.idle = true;
        building.processStatus = FIELD_TEXT.idleTended;
      } else {
        building.idle = false;
        building.processStatus = null;
      }
      return;
    }
    if (f.stage === 'ripe' || f.stage === 'harvesting') {
      const product = FIELD_CROPS[f.crop]?.resource;
      if (!product || this.economy.room(product) <= 0) {
        building.idle = true;
        building.processStatus = FIELD_TEXT.idleFull;
      } else {
        building.idle = false;
        building.processStatus = null;
      }
    }
  }

  /** Tarlayı nadasa döndürür (sıradaki ekim tercihi korunur). */
  resetToFallow(building) {
    const f = building.field;
    const perennial = isPerennial(f.crop ?? f.next);
    f.crop = null;
    f.stage = 'fallow';
    f.progress = 0;
    f.tendedToday = false;
    f.tendedDays = 0;
    f.grownDays = 0;
    f.sownDay = null;
    f.yieldLeft = 0;
    if (perennial) {
      f.plantedDay = null;
      f.mature = false;
      f.harvestsThisSeason = 0;
    }
    building.fieldTend = 0;
    building.fieldHarvestBuf = 0;
  }

  /** Çok yıllık bahçeyi kış uykusuna geçirir (dalda kalan meyve donunca ağaçlar / asmalar korunur). */
  enterPerennialDormancy(building) {
    const f = building.field;
    f.stage = 'growing';
    f.mature = true;
    f.progress = 0;
    f.yieldLeft = 0;
    f.tendedToday = false;
    f.tendedDays = 0;
    f.grownDays = 0;
    f.harvestsThisSeason = 0;
    building.fieldTend = 0;
    building.fieldHarvestBuf = 0;
  }

  /** Olgunlaşan ekin / meyve hasada hazır hâle gelir (yieldLeft = harvestYield). */
  ripenField(building) {
    const f = building.field;
    if (f.tendedToday) {
      f.tendedDays += 1;
      f.grownDays += 1;
      f.tendedToday = false;
    }
    f.stage = 'ripe';
    f.progress = 1;
    const beeMul = building.type === 'orchard' ? beeOrchardMultiplier(this.state, building) : 1;
    f.yieldLeft = harvestYield(f, beeMul);
    building.fieldTend = 0;
    building.fieldHarvestBuf = 0;
    this.syncBuilding(building);
    this.events.emit('field:stage', { building, stage: 'ripe', crop: f.crop });
  }

  /** Sıradaki ekimi değiştirir (ekili ekine dokunmaz). Dönüş: değişti mi. */
  setCrop(building, crop) {
    if (!building?.field || !building.definition.field) return false;
    const allowed = building.definition.field.crops ?? Object.keys(FIELD_CROPS);
    if (!allowed.includes(crop) || !FIELD_CROPS[crop]) return false;
    if (building.field.next === crop) return false;
    const from = building.field.next;
    building.field.next = crop;
    this.syncBuilding(building);
    this.events.emit('field:cropChanged', { building, crop, from });
    this.events.emit('toast', { text: FIELD_TEXT.toastCrop(building.name, FIELD_CROPS[crop].name), tone: 'info', icon: FIELD_CROPS[crop].icon });
    return true;
  }

  /** Saatlik büyüme (sadece growing aşamasındaki tarla ve çok yıllık bahçeler). */
  onHour() {
    const season = getSeason(this.state.time.day);
    const raining = isRainActive(this.state.weather);
    for (const b of this.world.buildings) {
      if (!b.functional || !b.field || b.damaged || b.isBurning) continue;
      const f = b.field;
      if (f.stage !== 'growing') continue;
      const crop = FIELD_CROPS[f.crop];
      if (!crop) continue;

      if (isPerennial(crop)) {
        if (season.key === 'winter' || season.cold) continue;
        const p = crop.perennial;
        if (!f.mature) {
          const speed = growthSpeed(f, raining, season);
          if (speed <= 0) continue;
          f.progress = Math.min(1, f.progress + speed / (p.matureDays * 24));
          if (f.progress >= 1 - 1e-9) {
            f.mature = true;
            f.harvestsThisSeason = 0;
            if (p.harvestSeasons.includes(season.key) && p.regrowDays <= 0) {
              this.ripenField(b);
            } else {
              f.progress = 0;
              f.grownDays = 0;
              f.tendedDays = 0;
              this.syncBuilding(b);
              this.events.emit('field:stage', { building: b, stage: 'mature', crop: f.crop });
            }
          }
        } else if (p.harvestSeasons.includes(season.key) && (f.harvestsThisSeason ?? 0) === 0) {
          if (p.regrowDays <= 0) {
            this.ripenField(b);
          } else {
            const speed = growthSpeed(f, raining, season);
            if (speed <= 0) continue;
            f.progress = Math.min(1, f.progress + speed / (p.regrowDays * 24));
            if (f.progress >= 1 - 1e-9) this.ripenField(b);
          }
        }
        continue;
      }

      const speed = growthSpeed(f, raining, season);
      if (speed <= 0) continue;
      f.progress = Math.min(1, f.progress + speed / (crop.growDays * 24));
      if (f.progress >= 1 - 1e-9) this.ripenField(b);
    }
  }

  /** Gün dönümü: bakım sayaçları, çok yıllık mevsim başlangıcı ve kış kayıpları. */
  onNewDay(day = this.state.time.day) {
    const season = getSeason(day);
    const winter = season.key === 'winter';
    const firstWinter = winter && season.dayOfSeason === 1;
    const prevWinter = day > 1 && getSeason(day - 1).key === 'winter';
    for (const b of this.world.buildings) {
      if (!b.functional || !b.field) continue;
      const f = b.field;
      b.fieldTend = 0;
      const crop = FIELD_CROPS[f.crop ?? f.next];

      if (isPerennial(crop)) {
        const p = crop.perennial;
        const productLower = (RESOURCES[crop.resource]?.name ?? p.fruitName).toLocaleLowerCase('tr');
        if (f.stage === 'growing') {
          if (winter) {
            f.tendedToday = false;
            if (firstWinter) {
              f.harvestsThisSeason = 0;
              if (f.mature) f.progress = 0;
            }
          } else {
            if (!prevWinter) {
              f.grownDays += 1;
              if (f.tendedToday) f.tendedDays += 1;
            }
            f.tendedToday = false;
            if (season.dayOfSeason === 1) {
              f.harvestsThisSeason = 0;
              if (f.mature) {
                f.progress = 0;
                if (p.harvestSeasons.includes(season.key) && p.regrowDays <= 0) {
                  this.ripenField(b);
                }
              }
            }
          }
        } else if (f.stage === 'sowing') {
          if (winter) {
            this.resetToFallow(b);
            this.events.emit('toast', { text: FIELD_TEXT.winterGrowingLoss(crop.name.toLocaleLowerCase('tr')), tone: 'warn', icon: crop.icon });
          }
        } else if (f.stage === 'ripe' || f.stage === 'harvesting') {
          if (firstWinter && f.yieldLeft > 0) {
            const before = f.yieldLeft;
            f.yieldLeft = Math.floor(before * FIELD.winterLoss);
            const lost = before - f.yieldLeft;
            if (f.yieldLeft <= 0) this.enterPerennialDormancy(b);
            if (lost > 0) this.events.emit('toast', { text: FIELD_TEXT.perennialWinterRipeLoss(crop.genitive), tone: 'warn', icon: crop.icon });
          } else if (winter) {
            const had = f.yieldLeft > 0;
            this.enterPerennialDormancy(b);
            if (had) this.events.emit('toast', { text: FIELD_TEXT.perennialWinterFreeze(productLower), tone: 'warn', icon: crop.icon });
          } else if (season.dayOfSeason === 1) {
            f.harvestsThisSeason = 0;
          }
        }
        this.syncBuilding(b);
        continue;
      }

      if (f.stage === 'growing') {
        if (winter) {
          const cur = FIELD_CROPS[f.crop];
          this.resetToFallow(b);
          if (cur) this.events.emit('toast', { text: FIELD_TEXT.winterGrowingLoss(cur.name.toLocaleLowerCase('tr')), tone: 'warn', icon: cur.icon });
        } else {
          f.grownDays += 1;
          if (f.tendedToday) f.tendedDays += 1;
          f.tendedToday = false;
        }
      } else if (f.stage === 'sowing') {
        if (winter) {
          const cur = FIELD_CROPS[f.crop];
          this.resetToFallow(b);
          if (cur) this.events.emit('toast', { text: FIELD_TEXT.winterGrowingLoss(cur.name.toLocaleLowerCase('tr')), tone: 'warn', icon: cur.icon });
        }
      } else if (f.stage === 'ripe' || f.stage === 'harvesting') {
        if (firstWinter && f.yieldLeft > 0) {
          const cur = FIELD_CROPS[f.crop];
          const before = f.yieldLeft;
          f.yieldLeft = Math.floor(before * FIELD.winterLoss);
          const lost = before - f.yieldLeft;
          if (f.yieldLeft <= 0) this.resetToFallow(b);
          if (cur && lost > 0) this.events.emit('toast', { text: FIELD_TEXT.winterRipeLoss(cur.genitive), tone: 'warn', icon: cur.icon });
        }
      }
      this.syncBuilding(b);
    }
  }

  /**
   * İşçi çalışması (BehaviorSystem çağırır; amount = dakika × çarpanlar).
   * Dönüş: false ise görev biter (bakım tamamlandı, kiler doldu, kış geldi ya da hasat bitti).
   */
  work(building, amount, worker = null) {
    const f = building?.field;
    if (!f || !building.functional || building.damaged || building.isBurning) return false;
    const season = getSeason(this.state.time.day);
    if (season.key === 'winter') {
      this.syncBuilding(building);
      return false;
    }

    const hours = amount / 60;
    const refreshLabel = () => {
      const label = fieldWorkLabel(f);
      if (worker && label) worker.activityLabel = label;
    };

    // 1. Nadas -> ekime / dikime başla
    if (f.stage === 'fallow') {
      if (!canSow(this.state, f)) {
        this.syncBuilding(building);
        return false;
      }
      f.stage = 'sowing';
      f.crop = f.next;
      f.progress = 0;
      f.tendedToday = false;
      f.tendedDays = 0;
      f.grownDays = 0;
      f.sownDay = null;
      f.yieldLeft = 0;
      if (isPerennial(f.crop)) {
        f.plantedDay = null;
        f.mature = false;
        f.harvestsThisSeason = 0;
      }
      building.fieldTend = 0;
      building.fieldHarvestBuf = 0;
      refreshLabel();
    }

    // 2. Ekim / dikim
    if (f.stage === 'sowing') {
      const crop = FIELD_CROPS[f.crop];
      if (!crop) return false;
      f.progress = Math.min(1, f.progress + hours / crop.sowWork);
      if (f.progress >= 1 - 1e-9) {
        f.stage = 'growing';
        f.progress = 0;
        f.sownDay = this.state.time.day;
        if (isPerennial(crop)) {
          f.plantedDay = this.state.time.day;
          f.mature = false;
          f.harvestsThisSeason = 0;
        }
        f.tendedToday = false;
        f.tendedDays = 0;
        f.grownDays = 0;
        building.fieldTend = 0;
        this.events.emit('field:stage', { building, stage: 'growing', crop: f.crop });
        refreshLabel();
        this.syncBuilding(building);
      }
      return true;
    }

    // 3. Büyüme: günlük bakım (FIELD.tendHours saat çalışınca o gün için biter -> idle)
    if (f.stage === 'growing') {
      if (f.tendedToday) {
        this.syncBuilding(building);
        return false;
      }
      building.fieldTend = (building.fieldTend ?? 0) + hours;
      if (building.fieldTend >= FIELD.tendHours - 1e-9) {
        f.tendedToday = true;
        building.fieldTend = 0;
        this.syncBuilding(building);
        return false;
      }
      return true;
    }

    // 4-5. Olgun / Hasat: kilerde yer varsa yieldLeft parça parça kilere gider
    if (f.stage === 'ripe' || f.stage === 'harvesting') {
      const crop = FIELD_CROPS[f.crop];
      if (!crop) return false;
      const product = crop.resource;
      if (this.economy.room(product) <= 0) {
        this.syncBuilding(building);
        return false;
      }
      if (f.stage === 'ripe') {
        if (f.yieldLeft <= 0) f.yieldLeft = harvestYield(f);
        f.stage = 'harvesting';
        f.progress = 0;
        building.fieldHarvestBuf = 0;
        refreshLabel();
      }
      const totalYield = Math.max(1, harvestYield(f));
      building.fieldHarvestBuf = (building.fieldHarvestBuf ?? 0) + (totalYield / crop.harvestWork) * hours;
      const want = Math.floor(building.fieldHarvestBuf + 1e-9);
      if (want > 0) {
        const room = this.economy.room(product);
        const take = Math.min(want, f.yieldLeft, room);
        if (take > 0) {
          const added = this.economy.produce(product, take, building);
          building.producedToday += added;
          f.yieldLeft = Math.max(0, f.yieldLeft - added);
          building.fieldHarvestBuf = Math.max(0, building.fieldHarvestBuf - added);
        }
        if (room < want) building.fieldHarvestBuf = 0;
      }
      f.progress = clamp(1 - f.yieldLeft / totalYield, 0, 1);
      if (f.yieldLeft <= 0) {
        const harvestedCrop = f.crop;
        if (isPerennial(crop)) {
          f.stage = 'growing';
          f.mature = true;
          f.progress = 0;
          f.yieldLeft = 0;
          f.tendedToday = true;
          f.tendedDays = 0;
          f.grownDays = 0;
          f.harvestsThisSeason = (f.harvestsThisSeason ?? 0) + 1;
          building.fieldTend = 0;
          building.fieldHarvestBuf = 0;
        } else {
          this.resetToFallow(building);
        }
        this.syncBuilding(building);
        this.events.emit('field:harvested', { building, crop: harvestedCrop });
        return false;
      }
      if (this.economy.room(product) <= 0) {
        this.syncBuilding(building);
        return false;
      }
      return true;
    }

    return false;
  }
}
