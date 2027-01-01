// (56) Mahalle Hayatı sahne yöneticisi: sıradan günlerde kasabada 2-6 kişilik, üç adımlı (toplanma, asıl olay, kapanış)
// sıcak mahalle sahnelerini yürütür. Kurallar src/systems/Mahalle.js'te, metinler src/data/mahalle*.js'tedir. Zar çekmez.
import { MAHALLE_RULES as R, MAHALLE_SCENES, MAHALLE_SCENE_IDS } from '../data/mahalle.js';
import { MAHALLE_TALE_COUNT, MAHALLE_LINES, MAHALLE_JOURNAL, MAHALLE_MEMORIES } from '../data/mahalleLines.js';
import { getSeason } from '../data/seasons.js';
import { isRainActive } from '../data/weather.js';
import { coverMap } from '../rendering/CoverMap.js';
import { gestureClock } from '../rendering/Gestures.js';
import { getBubbleSprite, BUBBLE_WIDTH, BUBBLE_HEIGHT } from '../art/ui/index.js';
import { queueMahalleProps } from '../rendering/MahalleProps.js';
import { clamp } from '../utils/math.js';
import { isOpen } from './StageLayout.js';
import { FACE } from './scenes/common.js';
import { canSayLine, canUseTemplate, recordTemplate, recordLine } from './SpeechFilter.js';
import { addMemory } from './MemorySystem.js';
import {
  speedTier,
  neededGameMinutes,
  isTownMahalleSilenced,
  isTownEventImminent,
  isEligibleForMahalle,
  personalityTagOf,
  isLowFun,
  sceneContext,
  selectBestMahalleScene,
  evaluateMahalleScene,
  fitMahalleBytes,
  lineMatchesContext,
  renderSceneLine,
} from './Mahalle.js';

const T = 16;
const MAX_LOG = 220;

export class MahalleSystem {
  /**
   * @param {import('../core/Game.js').Game} game
   * @param {import('../world/World.js').World} world
   * @param {{ relationships: object, conflicts: object, moodlets?: object }} services
   * @param {{ attract?: boolean }} opts
   */
  constructor(game, world, { relationships, conflicts, moodlets = null }, { attract = false } = {}) {
    this.game = game;
    this.state = game.state;
    this.events = game.events;
    this.world = world;
    this.relationships = relationships;
    this.conflicts = conflicts;
    this.moodlets = moodlets;
    this.attract = attract;

    this.active = [];                // süren sahneler (kaydedilmez)
    this.nextId = 1;
    this.scanAcc = 0;                // oyun dakikası tarama sayacı
    this.salt = 0;
    this.day = this.state.time?.day ?? 1;
    this.typeCountToday = new Map(); // sceneId -> bugün açılma sayısı
    this.personCountToday = new Map(); // charId -> bugün katıldığı sahne sayısı
    this.spotUsageToday = [];        // bugün kullanılan sahne merkezleri [{ x, y }]
    this.plazaToday = 0;             // bugün meydanda açılan sahne sayısı
    this.startedToday = 0;           // bugün toplam açılan sahne sayısı
    this.lastSeenByType = { ...(this.state.mahalle?.last ?? {}) };
    this.lastCatDayById = {};        // kedi kimliği -> son yüksekte kaldığı gün (haftada en çok 1)
    this.shownMasterworkIds = new Set(); // gösterilmiş eser kimlikleri (her eser bir kez gösterilir)
    this.memoriesToday = 0;
    this.journalToday = 0;
    this.storyCardsToday = 0;
    this.lastRainAt = isRainActive(this.state.weather) ? (this.state.totalMinutes ?? 0) : -Infinity;

    // Görünürlük önbelleği (CoverMap) ve nehir kıyısı adayları
    this.cover = null;
    this.doorTiles = null;
    this.riverAnchors = [];

    // Ölçüm ve playtest günlüğü (kaydedilmez)
    this.log = [];
    this.stats = {
      started: 0,
      completed: 0,
      dissolved: 0,
      byType: {},
      visibleChecks: 0,
      visibleOk: 0,
      mainStarts: 0,
      mainAllArrived: 0,
      plazaStarted: 0,
    };

    // Kayıt yüklemeden temiz başla: yarım kalmış mahalle görevi takılı kalmaz
    for (const c of this.world.characters) {
      c._inMahalle = null;
      c._mahalleBareHead = false;
      if (c.task?.activity === 'mahalle' || c.task?.mahalleId) {
        c.task = null;
        c.gesture = null;
        c.prop = null;
        c.tool = null;
        c.hurry = 1;
        c.clearPath?.();
        if (c.pose !== 'hidden') c.pose = 'stand';
      }
      if (c.speech?.mahalle) c.speech = null;
    }
    for (const a of this.state.animals ?? []) {
      if (a._mahalleId) a._mahalleId = null;
      if (a._mahalleYOffset) a._mahalleYOffset = 0;
    }

    const invalidateCover = () => {
      this.cover = null;
      this.doorTiles = null;
    };
    const dissolveAll = (reason) => this.dissolveAll(reason);

    const on = (name, fn) => game.events.on(name, fn);
    this.unsubscribers = [
      on('time:newDay', () => this.onNewDay()),
      on('time:seasonChanged', invalidateCover),
      on('building:placed', (e) => { invalidateCover(); this.checkBlockedBy(e?.building ?? e); }),
      on('building:completed', invalidateCover),
      on('building:removed', (b) => { invalidateCover(); this.onBuildingRemoved(b); }),
      on('building:moved', invalidateCover),
      on('weather:changed', ({ type, previous } = {}) => {
        if (type === 'rainy' || type === 'thunderstorm' || previous === 'rainy' || previous === 'thunderstorm') {
          this.lastRainAt = this.state.totalMinutes ?? 0;
        }
      }),
      on('crisis:fireStarted', () => dissolveAll('yangın')),
      on('crisis:raidWarning', () => dissolveAll('baskın')),
      on('revolt:started', () => dissolveAll('isyan')),
      on('festival:started', () => dissolveAll('şenlik')),
      on('rally:rung', () => dissolveAll('toplanma')),
      on('population:left', ({ character } = {}) => character && this.dropCharacter(character.id)),
      on('population:dying', ({ character } = {}) => character && this.dropCharacter(character.id)),
    ];

    world.mahalle = this;
  }

  destroy() {
    this.unsubscribers.forEach((off) => off());
    this.dissolveAll('kapanış');
    if (this.world.mahalle === this) this.world.mahalle = null;
  }

  onNewDay() {
    this.day = this.state.time?.day ?? (this.day + 1);
    this.typeCountToday.clear();
    this.personCountToday.clear();
    this.spotUsageToday = [];
    this.plazaToday = 0;
    this.startedToday = 0;
    this.memoriesToday = 0;
    this.journalToday = 0;
    this.storyCardsToday = 0;
    if (this.state.mahalle?.recent?.length) {
      this.state.mahalle.recent = this.state.mahalle.recent.filter((r) => this.day - r.d <= R.recentExpireDays);
      this.state.mahalle = fitMahalleBytes(this.state.mahalle);
    }
  }

  onBuildingRemoved(b) {
    if (!b) return;
    for (const s of [...this.active]) {
      if (s.buildingId === b.id) this.finishScene(s, false, 'yapı kalktı');
    }
  }

  checkBlockedBy(b) {
    if (!b) return;
    for (const s of [...this.active]) {
      if (s.anchor && Math.hypot(s.anchor.x - b.tileX, s.anchor.y - b.tileY) <= 4) {
        this.finishScene(s, false, 'alan kapandı');
      }
    }
  }

  /** CoverMap, kapı karoları ve nehir kıyısı noktalarını kasaba bazında tembel önbellekle. */
  /** Bankta oturan birinin ne kadarı örtülür? (Bankın kendisi sayılmaz; öndeki çatı ve ağaçlar sayılır.) */
  benchCover(bench) {
    const season = getSeason(this.state.time?.day ?? 1).key;
    // Örtü önbelleği yenilenince (bina / mevsim değişimi) bu da yenilenir
    this.ensureCover();
    const cached = (this.cover.benches ??= new Map()).get(bench.id);
    if (cached !== undefined) return cached;
    const world = { map: this.world.map, buildings: this.world.buildings.filter((b) => b !== bench) };
    const tiles = Array.from({ length: bench.definition?.size?.w ?? 1 }, (_v, i) => ({ x: bench.tileX + i, y: bench.tileY }));
    const value = Math.max(0, ...coverMap(world, tiles, season, []).values());
    this.cover.benches.set(bench.id, value);
    return value;
  }

  ensureCover() {
    const season = getSeason(this.state.time?.day ?? 1).key;
    if (this.cover && this.cover.season === season) return this.cover.map;

    const tiles = [];
    const seen = new Set();
    const doors = new Set();
    const rivers = [];
    const addTile = (x, y) => {
      const k = `${x},${y}`;
      if (seen.has(k) || !isOpen(this.world, x, y)) return;
      seen.add(k);
      tiles.push({ x, y });
    };

    const plaza = this.world.landmarks?.plaza;
    if (plaza) {
      for (let y = plaza.centerY - 14; y <= plaza.centerY + 14; y++) {
        for (let x = plaza.centerX - 14; x <= plaza.centerX + 14; x++) addTile(x, y);
      }
    }
    for (const b of this.world.buildings) {
      if (!b.functional || b.underConstruction) continue;
      for (const sp of this.world.getSpots(b)) doors.add(`${sp.x},${sp.y}`);
      const w = b.definition?.size?.w ?? 1;
      const h = b.definition?.size?.h ?? 1;
      for (let y = b.tileY - 3; y <= b.tileY + h + 5; y++) {
        for (let x = b.tileX - 3; x <= b.tileX + w + 4; x++) addTile(x, y);
      }
    }
    // Nehir kıyısı açık karolarını topla (kasaba çevresinde, yürünebilir suya komşu noktalar)
    const map = this.world.map;
    const ob = map.openBounds;
    const cx = plaza?.centerX ?? Math.floor((ob.x0 + ob.x1) / 2);
    const cy = plaza?.centerY ?? Math.floor((ob.y0 + ob.y1) / 2);
    for (let y = Math.max(ob.y0 + 2, cy - 24); y <= Math.min(ob.y1 - 3, cy + 24); y += 2) {
      for (let x = Math.max(ob.x0 + 2, cx - 24); x <= Math.min(ob.x1 - 3, cx + 24); x += 2) {
        if (!isOpen(this.world, x, y)) continue;
        const nearWater = map.get(x + 1, y) === 'water' || map.get(x - 1, y) === 'water'
          || map.get(x, y + 1) === 'water' || map.get(x, y - 1) === 'water'
          || map.get(x + 2, y) === 'water' || map.get(x - 2, y) === 'water';
        if (nearWater) {
          rivers.push({ x, y });
          for (let dy = -3; dy <= 3; dy++) {
            for (let dx = -3; dx <= 3; dx++) addTile(x + dx, y + dy);
          }
        }
      }
    }
    const cmap = tiles.length ? coverMap(this.world, tiles, season, []) : new Map();
    this.cover = { season, map: cmap };
    this.doorTiles = doors;
    this.riverAnchors = rivers;
    return cmap;
  }

  /** Kullanımdaki tüm sahne karoları. */
  usedTilesSet() {
    const set = new Set();
    for (const s of this.active) {
      if (s.anchor) set.add(`${s.anchor.x},${s.anchor.y}`);
      for (const m of s.members) {
        if (m.spot) set.add(`${m.spot.x},${m.spot.y}`);
      }
    }
    return set;
  }

  // ---------------------------------------------------------------------------
  // Güncelleme döngüsü
  // ---------------------------------------------------------------------------

  update(tick) {
    const dt = tick.dtSeconds ?? 0;
    const minutes = tick.gameMinutes ?? 0;
    if (dt <= 0 && minutes <= 0) return;

    if (isRainActive(this.state.weather)) {
      this.lastRainAt = this.state.totalMinutes ?? 0;
    }

    if (isTownMahalleSilenced(this.state)) {
      if (this.active.length) this.dissolveAll('kasaba sessiz');
      return;
    }

    for (const scene of [...this.active]) {
      this.stepScene(scene, tick);
    }

    if (minutes > 0 && this.active.length < R.maxConcurrent) {
      this.scanAcc += minutes;
      if (this.scanAcc >= R.scanMinutes) {
        this.scanAcc = 0;
        this.tryStartScene(tick);
      }
    }
  }

  /** Uygun sahne arar ve kuralla en iyisini başlatır. */
  tryStartScene(tick, onlySceneId = null) {
    if (this.active.length >= R.maxConcurrent && !onlySceneId) return null;
    if (isTownMahalleSilenced(this.state)) return null;

    const hour = tick?.hour ?? this.state.time?.hour ?? 12;
    const speed = this.state.time?.speed ?? 1;
    const needMin = neededGameMinutes(speed);
    if (!onlySceneId && isTownEventImminent(this.state, this.world, needMin)) return null;
    const free = this.world.characters.filter((c) =>
      isEligibleForMahalle(this.state, c, hour, needMin, this.personCountToday.get(c.id) ?? 0)
    );
    if (free.length < 2) return null;

    const cover = this.ensureCover();
    const ctx = sceneContext(this.state, this.lastRainAt);
    const env = {
      state: this.state,
      world: this.world,
      conflicts: this.conflicts,
      relationships: this.relationships,
      ctx,
      free,
      activeScenes: this.active,
      cover,
      benchCover: (b) => this.benchCover(b),
      usedTiles: this.usedTilesSet(),
      doorTiles: this.doorTiles,
      typeCountToday: this.typeCountToday,
      lastSeenByType: this.lastSeenByType,
      spotUsageToday: this.spotUsageToday,
      plazaToday: this.plazaToday,
      startedToday: this.startedToday,
      riverAnchors: this.riverAnchors,
      shownMasterworkIds: this.shownMasterworkIds,
      lastCatDayById: this.lastCatDayById,
      forceScene: Boolean(onlySceneId),
      salt: this.salt++,
    };

    const cand = onlySceneId
      ? evaluateMahalleScene(onlySceneId, env)
      : selectBestMahalleScene(MAHALLE_SCENE_IDS, env);
    if (!cand) return null;
    return this.startScene(cand, ctx);
  }

  /** Seçilen adayı canlı sahne olarak başlatır (MAHALLE_FORMATIONS rol-karo eşleşmesi korunur). */
  startScene(cand, ctx) {
    const def = MAHALLE_SCENES[cand.id];
    if (!def || !cand.members?.length) return null;
    const id = this.nextId++;

    // Rol sırası diziliş karolarıyla birebir eşleşir (çalgıcı önde, arabulucu arkada, atlayan ortada).
    // Yalnızca izleyici/konuk/dinleyici roller kendi aralarında içine kapanığı en dış karoya alır.
    const assignedSpots = cand.members.map((_m, idx) => cand.spots[idx] ?? cand.anchor);
    const flexRoles = new Set(['guest', 'listener', 'admirer', 'gazer', 'introvert', 'watcher', 'helper']);
    const flexIndices = cand.members
      .map((m, idx) => (flexRoles.has(m.role) ? idx : -1))
      .filter((idx) => idx >= 0);
    if (flexIndices.length >= 2) {
      const flexSpots = flexIndices
        .map((idx) => assignedSpots[idx])
        .sort((a, b) => Math.hypot(a.x - cand.anchor.x, a.y - cand.anchor.y) - Math.hypot(b.x - cand.anchor.x, b.y - cand.anchor.y));
      const introIdx = flexIndices.find((idx) => cand.members[idx].role === 'introvert' || personalityTagOf(cand.members[idx].c) === 'introvert');
      if (introIdx !== undefined) {
        assignedSpots[introIdx] = flexSpots.pop();
        for (const idx of flexIndices) {
          if (idx !== introIdx) assignedSpots[idx] = flexSpots.shift();
        }
      }
    }

    const members = cand.members.map((m, idx) => {
      const spot = assignedSpots[idx] ?? cand.anchor;
      return {
        id: m.c.id,
        role: m.role,
        personality: personalityTagOf(m.c),
        lowFunAtStart: isLowFun(m.c),
        spot: { x: spot.x, y: spot.y },
        arrived: false,
        goal: null,
        stuck: 0,
        hop: idx,
        subTimer: 0,
      };
    });

    const scene = {
      id,
      key: cand.id,
      name: def.name,
      category: def.category,
      icon: def.icon,
      anchor: { x: cand.anchor.x, y: cand.anchor.y },
      spots: assignedSpots.map((s) => ({ x: s.x, y: s.y })),
      isPlaza: Boolean(cand.isPlaza),
      buildingId: cand.building?.id ?? null,
      placeName: cand.placeName ?? cand.building?.name ?? (cand.isPlaza ? 'Kasaba Meydanı' : 'Sokak Arası'),
      extra: cand.extra ?? null,
      targetCharId: cand.targetCharId ?? null,
      masterworkId: cand.masterworkId ?? null,
      perchHeight: cand.perchHeight ?? 26,
      animalId: cand.animal?.id ?? null,
      flockRef: cand.flockRef ?? null,
      escapePath: cand.escapePath ?? null,
      escapeGate: cand.escapeGate ?? null,
      seats: cand.seats ?? null,
      tale: 1 + ((this.day + id) % MAHALLE_TALE_COUNT),
      variant: this.nextVariant(cand.id),
      members,
      memberMeta: cand.members.map((m) => ({
        id: m.c.id,
        name: m.c.name,
        role: m.role,
        traits: [...(m.c.traits ?? [])],
        quirk: m.c.quirk ?? null,
        stage: m.c.lifeStage ?? (m.c.isChild ? 'child' : 'adult'),
      })),
      phase: 'gather', // gather -> main -> close
      phaseReal: 0,
      mainReal: 0,
      totalReal: 0,
      startedDay: ctx.day,
      startedHour: Math.floor(ctx.hour),
      startedMinute: Math.floor((ctx.hour % 1) * 60),
      weather: ctx.wt,
      season: ctx.season,
      speechTimer: 0.3,
      speechIdx: 0,
      phaseBeat: 0,
      lastSpeakerId: null,
      usedLines: new Set(),
      steps: [`Toplanma (${def.name})`],
      lines: [],
      effectsApplied: false,
      reconciledDone: false,
      propState: {},
      visSamples: 0,
      visOk: 0,
      allArrivedAtMain: false,
    };

    // Katılımcıları sahneye al (boş zaman görevleri temizlenir)
    for (const m of members) {
      const c = this.world.getCharacter(m.id);
      if (!c) continue;
      this.world.releaseAll(c.id);
      c.clearPath();
      c.gesture = null;
      c.prop = null;
      c.tool = null;
      c.workEffect = null;
      c._mahalleBareHead = false;
      c.hurry = 1.4;
      if (c.pose !== 'hidden') c.pose = 'stand';
      c.task = {
        activity: 'mahalle',
        phase: 'perform',
        elapsed: 0,
        duration: 240,
        mahalleId: id,
        mahalleKey: cand.id,
      };
      c._inMahalle = id;
      c.activityLabel = def.travelLabel ?? def.label;
      this.personCountToday.set(c.id, (this.personCountToday.get(c.id) ?? 0) + 1);
    }

    // Bank sahnesinde bank ayrılır (bu sırada başkası oturmaya gelmesin)
    if (cand.seats && cand.building) {
      for (const sp of this.world.getSpots(cand.building)) this.world.reserve(sp.x, sp.y, members[0].id);
    }

    // Hayvan kilitli sahne varsa gerçek hayvanı sahneye bağla (ışınlama yok!)
    if (cand.animal) {
      cand.animal._mahalleId = id;
      cand.animal._mahalleHome = { x: cand.animal.x, y: cand.animal.y };
      cand.animal._mahalleYOffset = 0;
      cand.animal.clearPath?.();
      this.lastCatDayById[cand.animal.id] = ctx.day;
    }
    if (cand.flockRef) {
      cand.flockRef.animal._mahalleEscaped = true;
      const startTile = cand.escapeGate ?? cand.anchor;
      scene.propState.animalX = startTile.x * T + 8;
      scene.propState.animalY = startTile.y * T + 10;
      scene.propState.animalFacing = 'right';
      scene.propState.escapeIdx = 0;
    }

    this.active.push(scene);
    if (cand.id === 'neigh_bread_gift') this.markBread(cand.members.find((m) => m.role === 'newcomer')?.c.id, ctx.day);
    this.typeCountToday.set(cand.id, (this.typeCountToday.get(cand.id) ?? 0) + 1);
    this.spotUsageToday.push({ x: cand.anchor.x, y: cand.anchor.y });
    this.startedToday++;
    if (cand.isPlaza) {
      this.plazaToday++;
      this.stats.plazaStarted++;
    }
    this.lastSeenByType[cand.id] = ctx.day;
    this.stats.started++;
    this.stats.byType[cand.id] = (this.stats.byType[cand.id] ?? 0) + 1;
    this.events.emit('mahalle:started', { scene });
    return scene;
  }

  // ---------------------------------------------------------------------------
  // Sahne yürütme (toplanma -> asıl olay -> kapanış)
  // ---------------------------------------------------------------------------

  stepScene(scene, tick) {
    const dt = tick.dtSeconds ?? 0;
    const spd = speedTier(this.state.time?.speed ?? 1);
    scene.phaseReal += dt;
    scene.totalReal += dt;

    // Katılımcılar hâlâ sahnede mi (acil ihtiyaç / uyku yüzünden ayrılan olduysa temizle)?
    const alive = [];
    for (const m of scene.members) {
      const c = this.world.getCharacter(m.id);
      const stillIn = c && c.visible && !c.away && !c.isSleeping && !c.mood?.grief
        && c.task?.activity === 'mahalle' && c.task?.mahalleId === scene.id;
      if (stillIn) alive.push({ m, c });
      else if (c && c._inMahalle === scene.id) {
        c._inMahalle = null;
        c._mahalleBareHead = false;
        if (c.speech?.mahalle === scene.id) c.speech = null;
      }
    }
    const def = MAHALLE_SCENES[scene.key];
    if (alive.length < Math.min(2, def.minPeople)) {
      this.finishScene(scene, false, 'katılımcı ayrıldı');
      return;
    }

    // 1) TOPLANMA: rolü olan HERKES yerine varınca asıl olay başlar (tek kişi vardı diye başlamaz!)
    if (scene.phase === 'gather') {
      let arrivedCount = 0;
      for (const { m, c } of alive) {
        c.hurry = 1.45;
        c.activityLabel = def.travelLabel ?? def.label;
        if (this.walkToTile(c, m, m.spot)) {
          m.arrived = true;
          arrivedCount++;
          c.pose = 'stand';
          c.faceToward(scene.anchor.x * T + 8, scene.anchor.y * T + 8);
          c.gesture = m.personality === 'socialButterfly' ? 'wave' : null;
        }
      }
      // Kedi sahnesinde kedi de ışınlanmadan çatının/ağacın dibine yürür
      let catReady = true;
      if (scene.key === 'mishap_cat_stuck' && scene.animalId) {
        const cat = (this.state.animals ?? []).find((a) => a.id === scene.animalId);
        if (cat) {
          const b = scene.buildingId ? this.world.getBuilding(scene.buildingId) : null;
          const tx = b ? (b.tileX + (b.definition?.size?.w ?? 1) / 2) * T : scene.anchor.x * T + 8;
          const ty = b ? (b.tileY + (b.definition?.size?.h ?? 1)) * T - 2 : scene.anchor.y * T + 6;
          const dx = tx - cat.x;
          const dy = ty - cat.y;
          const d = Math.hypot(dx, dy);
          const step = Math.max(1.2, (tick.simDt ?? dt) * 42);
          if (d > step) {
            cat.x += (dx / d) * step;
            cat.y += (dy / d) * step;
            cat.pose = 'walk';
            if (Math.abs(dx) > 0.3) cat.facing = dx < 0 ? 'left' : 'right';
            catReady = false;
          } else {
            cat.x = tx;
            cat.y = ty;
            cat.pose = 'sit';
          }
        }
      }

      const gatherMax = R.gatherMaxSeconds[spd] ?? 9.0;
      const allArrived = arrivedCount >= alive.length && catReady;
      if (allArrived) {
        scene.phase = 'main';
        scene.phaseReal = 0;
        scene.phaseBeat = 0;
        scene.speechTimer = 0.2;
        scene.allArrivedAtMain = true;
        this.stats.mainStarts++;
        this.stats.mainAllArrived++;
        scene.steps.push(`Asıl olay (${def.name})`);
        this.sampleVisibility(scene, alive);
      } else if (scene.phaseReal >= gatherMax) {
        // Süre dolduysa rolü olanlar (ör. küsler, çalgıcı, anlatan) yerindeyse başlayabilir, yoksa düzgünce dağıl
        const criticalMissing = alive.some(({ m }) => !m.arrived && !['watcher', 'grumpy', 'helper', 'listener', 'admirer', 'gazer', 'introvert'].includes(m.role));
        if (arrivedCount < Math.min(2, alive.length) || criticalMissing) {
          this.finishScene(scene, false, 'toplanamadı');
          return;
        }
        scene.phase = 'main';
        scene.phaseReal = 0;
        scene.phaseBeat = 0;
        scene.speechTimer = 0.2;
        scene.allArrivedAtMain = arrivedCount >= alive.length;
        this.stats.mainStarts++;
        if (scene.allArrivedAtMain) this.stats.mainAllArrived++;
        scene.steps.push(`Asıl olay (${def.name})`);
        this.sampleVisibility(scene, alive);
      } else {
        this.maybeSpeak(scene, alive, 'gather', dt, spd);
      }
      return;
    }

    // 2) ASIL OLAY
    if (scene.phase === 'main') {
      scene.mainReal += dt;
      this.playMainPhase(scene, alive, def, tick);
      this.maybeSpeak(scene, alive, 'main', dt, spd);
      const mainTarget = R.mainSeconds[spd] ?? 11.5;
      // Sorulan soru cevapsız kalmasın: cevap gelene kadar asıl olay kısa bir süre uzar
      const waiting = scene.awaitingReply && scene.phaseReal < mainTarget + 2 * (R.speechSeconds[spd] ?? 2.4);
      if (scene.phaseReal >= mainTarget && !waiting) {
        this.sampleVisibility(scene, alive);
        scene.phase = 'close';
        scene.phaseReal = 0;
        scene.phaseBeat = 0;
        scene.speechTimer = 0.2;
        scene.steps.push('Kapanış ve vedalaşma');
      }
      return;
    }

    // 3) KAPANIŞ
    this.playClosePhase(scene, alive, def, tick);
    this.maybeSpeak(scene, alive, 'close', dt, spd);
    const closeTarget = R.closeSeconds[spd] ?? 2.6;
    if (scene.phaseReal >= closeTarget) {
      this.finishScene(scene, true, 'tamamlandı');
    }
  }

  /** Asıl olay hareketleri ve etiketleri (türe göre). */
  playMainPhase(scene, alive, def, tick) {
    const cx = scene.anchor.x * T + 8;
    const cy = scene.anchor.y * T + 10;
    const mainTarget = R.mainSeconds[speedTier(this.state.time?.speed ?? 1)] ?? 11.5;
    const progress = clamp(scene.phaseReal / Math.max(0.1, mainTarget), 0, 1);

    // Kardan adam ve kartopu aşamalarını ilerlet
    if (scene.key === 'kids_snow') {
      scene.propState.snowStage = progress < 0.25 ? 0 : progress < 0.55 ? 1 : 2;
      scene.propState.snowballActive = progress >= 0.55;
    }

    // Çocuk listesini sırayla oynama için ayır
    const kidsInScene = alive.filter(({ c }) => c.isChild);
    const activeKidIdx = kidsInScene.length ? Math.floor(progress * Math.max(2, kidsInScene.length * 2)) % kidsInScene.length : 0;

    for (let idx = 0; idx < alive.length; idx++) {
      const { m, c } = alive[idx];
      c.hurry = 1.15;
      c.prop = null;
      c.activityLabel = def.roleLabels?.[m.role] ?? def.label;

      // İzleyici yetişkinler kenardan izler (güler ya da huysuzsa söylenir)
      if (m.role === 'watcher' || m.role === 'grumpy') {
        if (!this.walkToTile(c, m, m.spot)) {
          c.gesture = null;
          continue;
        }
        c.pose = 'gather';
        c.facing = FACE(cx - c.x, cy - c.y);
        c.gesture = m.role === 'grumpy' ? (progress < 0.65 ? 'sulk' : 'clap') : (progress > 0.5 ? 'laugh' : 'clap');
        continue;
      }

      switch (scene.key) {
        case 'kids_hopscotch': {
          const kIdx = kidsInScene.findIndex((x) => x.c.id === c.id);
          const myTurn = kIdx === activeKidIdx;
          const targetTile = myTurn ? scene.anchor : m.spot;
          c.hurry = myTurn ? 1.35 : 1.1;
          c.activityLabel = myTurn ? def.roleLabels.hopper : def.roleLabels.kid;
          if (!this.walkToTile(c, m, targetTile)) { c.gesture = null; break; }
          c.pose = 'gather';
          c.facing = myTurn ? 'down' : FACE(cx - c.x, cy - c.y);
          c.gesture = myTurn ? (Math.floor(gestureClock.t * 3) % 2 === 0 ? 'stomp' : 'cheer') : 'clap';
          break;
        }

        case 'kids_hide': {
          if (m.role === 'seeker') {
            if (progress < 0.32) {
              // Gözlerini kapayıp sayıyor
              if (this.walkToTile(c, m, scene.anchor)) {
                c.pose = 'gather';
                c.facing = 'up';
                c.gesture = 'peek';
              }
            } else {
              // Saklananları tek tek bulmaya koşuyor
              const hiders = alive.filter((x) => x.m.role === 'hider');
              const hIdx = hiders.length ? Math.min(hiders.length - 1, Math.floor(((progress - 0.32) / 0.68) * hiders.length)) : 0;
              const target = hiders[hIdx]?.m.spot ?? scene.anchor;
              c.hurry = 1.38;
              if (this.walkToTile(c, m, target)) {
                c.pose = 'gather';
                c.gesture = 'cheer';
                if (hiders[hIdx]) hiders[hIdx].m.found = true;
              } else {
                c.gesture = null;
              }
            }
          } else {
            // Saklananlar: köşelerinde çömelip kıkırdar, bulununca güler
            c.hurry = 1.35;
            if (!this.walkToTile(c, m, m.spot)) { c.gesture = null; break; }
            c.pose = 'gather';
            c.facing = FACE(cx - c.x, cy - c.y);
            c.gesture = m.found ? 'laugh' : 'peek';
          }
          break;
        }

        case 'kids_tag': {
          // Çocuklar görünür karolar arasında gerçekten koşuşur, yarıda ebe değişir
          const spots = scene.spots.length >= 2 ? scene.spots : [scene.anchor];
          const phaseSlot = Math.floor(scene.phaseReal / Math.max(0.8, mainTarget / 5));
          const chaserIdx = progress < 0.5 ? 0 : Math.min(1, kidsInScene.length - 1);
          const kIdx = kidsInScene.findIndex((x) => x.c.id === c.id);
          const isChaser = kIdx === chaserIdx;
          c.activityLabel = isChaser ? def.roleLabels.chaser : def.roleLabels.runner;
          c.hurry = isChaser ? 1.48 : 1.4;
          const slot = (phaseSlot + (isChaser ? 0 : kIdx + 1)) % spots.length;
          if (!this.walkToTile(c, m, spots[slot])) {
            c.gesture = null;
          } else {
            c.pose = 'gather';
            c.gesture = isChaser ? 'wave' : 'laugh';
          }
          break;
        }

        case 'kids_jumprope': {
          const jumperTurn = progress < 0.5 ? 'jumper' : 'kid';
          const hasAlt = alive.some((x) => x.m.role === 'kid');
          const isJumping = m.role === (hasAlt ? jumperTurn : 'jumper');
          if (m.role === 'turner') {
            if (!this.walkToTile(c, m, m.spot)) { c.gesture = null; break; }
            c.pose = 'gather';
            c.facing = FACE(cx - c.x, cy - c.y);
            c.gesture = 'pull';
          } else if (isJumping) {
            c.activityLabel = def.roleLabels.jumper;
            if (!this.walkToTile(c, m, scene.anchor)) { c.gesture = null; break; }
            c.pose = 'gather';
            c.facing = 'down';
            c.gesture = Math.floor(gestureClock.t * 3.5) % 2 === 0 ? 'stomp' : 'cheer';
          } else {
            c.activityLabel = def.roleLabels.kid;
            if (!this.walkToTile(c, m, m.spot)) { c.gesture = null; break; }
            c.pose = 'gather';
            c.facing = FACE(cx - c.x, cy - c.y);
            c.gesture = 'clap';
          }
          break;
        }

        case 'kids_kite': {
          if (m.role === 'flyer') {
            const spots = scene.spots.length >= 2 ? scene.spots : [scene.anchor];
            const leg = Math.floor(progress * 4) % Math.min(2, spots.length);
            c.hurry = 1.32;
            if (!this.walkToTile(c, m, spots[leg])) {
              c.gesture = null;
            } else {
              c.pose = 'gather';
              c.facing = 'up';
              c.gesture = 'cheer';
            }
          } else {
            if (!this.walkToTile(c, m, m.spot)) { c.gesture = null; break; }
            c.pose = 'gather';
            c.facing = FACE(cx - c.x, cy - c.y);
            c.gesture = progress > 0.4 ? 'cheer' : 'wave';
          }
          break;
        }

        case 'kids_puddles': {
          const kIdx = kidsInScene.findIndex((x) => x.c.id === c.id);
          const myTurn = kIdx === activeKidIdx;
          const targetTile = myTurn ? scene.anchor : m.spot;
          c.hurry = myTurn ? 1.35 : 1.1;
          c.activityLabel = myTurn ? def.roleLabels.splasher : def.roleLabels.kid;
          if (!this.walkToTile(c, m, targetTile)) { c.gesture = null; break; }
          c.pose = 'gather';
          c.facing = myTurn ? 'down' : FACE(cx - c.x, cy - c.y);
          c.gesture = myTurn ? 'splash' : 'laugh';
          break;
        }

        case 'kids_snow': {
          if (!this.walkToTile(c, m, m.spot)) { c.gesture = null; break; }
          c.pose = 'gather';
          c.facing = FACE(cx - c.x, cy - c.y);
          if (progress < 0.55) {
            c.gesture = 'roll';
            c.prop = 'snowball';
          } else {
            c.gesture = idx % 2 === 0 ? 'throw' : 'laugh';
            c.prop = idx % 2 === 0 ? 'snowball' : null;
          }
          break;
        }

        case 'kids_story': {
          if (!this.walkToTile(c, m, m.spot)) { c.gesture = null; break; }
          if (m.role === 'teller') {
            c.pose = 'sit';
            c.facing = 'down';
            c.gesture = progress > 0.5 ? 'sitclap' : null;
          } else {
            c.pose = 'gather';
            c.facing = FACE(cx - c.x, cy - c.y);
            c.gesture = progress < 0.4 ? 'think' : progress < 0.8 ? 'cheer' : 'laugh';
          }
          break;
        }

        case 'neigh_porch_tea': {
          if (!this.walkToTile(c, m, m.spot)) { c.gesture = null; break; }
          c.facing = FACE(cx - c.x, cy - c.y);
          if (Math.hypot(cx - c.x, cy - c.y) < 3) c.facing = 'down';
          if (m.role === 'introvert') {
            c.pose = 'stand';
            c.gesture = 'think';
          } else if (m.personality === 'grumpy' && progress < 0.45) {
            c.pose = 'stand';
            c.gesture = 'sulk';
          } else if (m.role === 'host') {
            c.pose = 'gather';
            c.gesture = progress < 0.35 ? 'give' : 'sip';
            c.prop = 'cup';
          } else {
            c.pose = 'sit';
            c.gesture = progress > 0.65 ? 'sitclap' : null;
          }
          break;
        }

        case 'neigh_sweep': {
          if (!this.walkToTile(c, m, m.spot)) { c.gesture = null; c.tool = null; break; }
          c.facing = 'down';
          if (m.personality === 'grumpy' && progress < 0.25) {
            c.pose = 'gather';
            c.tool = null;
            c.gesture = 'sulk';
          } else {
            // Gerçek süpürge aleti (kamu hizmetindeki c.tool = 'broom')
            c.pose = 'work';
            c.tool = 'broom';
            c.gesture = null;
          }
          break;
        }

        case 'neigh_musician': {
          if (!this.walkToTile(c, m, m.spot)) { c.gesture = null; break; }
          c.facing = m.role === 'musician' ? 'down' : FACE(cx - c.x, cy - c.y);
          if (Math.hypot(cx - c.x, cy - c.y) < 3 && m.role !== 'musician') c.facing = 'down';
          c.pose = 'gather';
          if (m.role === 'musician') {
            c.prop = 'lute';
            c.gesture = 'hold';
          } else if (m.role === 'introvert') {
            c.gesture = 'think';
          } else if (m.role === 'grumpy') {
            c.gesture = progress < 0.45 ? 'sulk' : 'clap';
          } else {
            c.gesture = progress > 0.55 && m.personality === 'socialButterfly' ? 'dance' : (progress > 0.4 ? 'clap' : 'sway');
          }
          break;
        }

        case 'neigh_bread_gift': {
          if (!this.walkToTile(c, m, m.spot)) { c.gesture = null; break; }
          c.facing = m.role === 'giver' ? 'right' : m.role === 'newcomer' ? 'left' : FACE(cx - c.x, cy - c.y);
          c.pose = 'gather';
          if (m.role === 'giver') {
            c.prop = 'bread';
            c.gesture = progress < 0.45 ? 'hold' : 'give';
          } else if (m.role === 'newcomer') {
            c.prop = progress >= 0.6 ? 'bread' : null;
            c.gesture = progress < 0.5 ? 'wave' : 'cheer';
          } else {
            c.gesture = m.personality === 'glutton' ? 'sip' : 'clap';
          }
          break;
        }

        case 'neigh_soup_sick': {
          if (!this.walkToTile(c, m, m.spot)) { c.gesture = null; break; }
          c.facing = 'up'; // hasta komşunun kapısına dönük
          c.pose = 'gather';
          if (m.role === 'carrier') {
            c.prop = progress < 0.55 ? 'soupPot' : null;
            c.gesture = progress < 0.4 ? 'hold' : progress < 0.7 ? 'give' : 'bow';
          } else {
            c.gesture = progress < 0.5 ? 'wave' : 'bow';
          }
          break;
        }

        case 'neigh_masterwork': {
          if (!this.walkToTile(c, m, m.spot)) { c.gesture = null; break; }
          c.facing = m.role === 'maker' ? 'down' : FACE(cx - c.x, cy - c.y);
          if (Math.hypot(cx - c.x, cy - c.y) < 3 && m.role !== 'maker') c.facing = 'down';
          c.pose = 'gather';
          if (m.role === 'maker') {
            c.prop = 'rosette';
            c.gesture = progress < 0.5 ? 'wave' : 'bow';
          } else if (m.role === 'introvert') {
            c.gesture = 'think';
          } else {
            c.gesture = progress < 0.45 ? 'think' : 'clap';
          }
          break;
        }

        case 'neigh_stargaze': {
          if (!this.walkToTile(c, m, m.spot)) { c.gesture = null; break; }
          c.pose = 'gather';
          c.facing = 'up';
          if (m.role === 'spotter') {
            c.gesture = progress < 0.5 ? 'wave' : 'think';
          } else if (m.role === 'introvert') {
            c.gesture = 'think';
          } else {
            c.gesture = progress > 0.6 ? 'cheer' : 'think';
          }
          break;
        }

        case 'neigh_reconcile': {
          if (!this.walkToTile(c, m, m.spot)) { c.gesture = null; break; }
          // İki küs yan yana birbirine dönük, arabulucu aralarında bir adım geride aşağı dönük
          c.facing = m.role === 'sideA' ? 'right' : m.role === 'sideB' ? 'left' : 'down';
          c.pose = 'gather';
          if (m.role === 'mediator') {
            c.gesture = progress < 0.55 ? 'wave' : 'clap';
          } else {
            c.gesture = progress < 0.55 ? 'sulk' : 'bow';
          }
          // Barışma ancak iki küs de yerindeyken var olan ConflictSystem.reconcile ile yapılır
          if (!scene.reconciledDone && progress >= 0.55 && this.conflicts) {
            const pairA = alive.find((x) => x.m.role === 'sideA');
            const pairB = alive.find((x) => x.m.role === 'sideB');
            if (pairA?.m.arrived && pairB?.m.arrived && this.conflicts.canReconcile(pairA.c, pairB.c)) {
              this.conflicts.reconcile(pairA.c, pairB.c, 'chat');
              scene.reconciledDone = true;
              scene.steps.push(`${pairA.c.name} ile ${pairB.c.name} el sıkışıp barıştı`);
            }
          }
          break;
        }

        // --- Küçük aksilikler ---
        case 'mishap_spill': {
          scene.propState.itemsLeft = Math.max(0, 5 - Math.floor(progress * 5.2));
          if (!this.walkToTile(c, m, m.spot)) { c.gesture = null; break; }
          c.facing = FACE(cx - c.x, cy - c.y);
          if (Math.hypot(cx - c.x, cy - c.y) < 3) c.facing = 'down';
          c.pose = 'gather';
          if (m.role === 'carrier') {
            c.prop = progress >= 0.45 ? 'basket' : null;
            c.gesture = progress < 0.18 ? 'tumble' : progress < 0.7 ? 'bend' : 'cheer';
          } else {
            c.prop = progress >= 0.5 && progress < 0.85 ? 'apple' : null;
            c.gesture = m.role === 'grumpy' && progress < 0.25 ? 'sulk' : progress < 0.72 ? 'bend' : 'give';
          }
          break;
        }

        case 'mishap_cat_stuck': {
          const cat = scene.animalId ? (this.state.animals ?? []).find((a) => a.id === scene.animalId) : null;
          if (cat) {
            const b = scene.buildingId ? this.world.getBuilding(scene.buildingId) : null;
            const bx = b ? (b.tileX + (b.definition?.size?.w ?? 1) / 2) * T : cx;
            const by = b ? (b.tileY + (b.definition?.size?.h ?? 1)) * T - 2 : cy - 4;
            const hTop = scene.perchHeight ?? 28;
            cat.x = bx;
            cat.y = by;
            cat.pose = 'sit';
            cat.facing = progress < 0.6 ? 'right' : 'left';
            // İlk %12 yukarı çıkar, %12..%60 çatı/ağaç tepesinde kalır, %60..%85 usulca iner, sonunda yerde sevinir
            if (progress < 0.12) {
              cat._mahalleYOffset = Math.round(hTop * (progress / 0.12));
            } else if (progress < 0.6) {
              cat._mahalleYOffset = hTop;
            } else if (progress < 0.85) {
              const u = (progress - 0.6) / 0.25;
              cat._mahalleYOffset = Math.round(hTop * (1 - u));
            } else {
              cat._mahalleYOffset = 0;
              if (!scene.propState.catCheered) {
                cat.cheer = 1.2;
                scene.propState.catCheered = true;
              }
            }
          }
          if (!this.walkToTile(c, m, m.spot)) { c.gesture = null; break; }
          c.facing = 'up';
          c.pose = 'gather';
          if (m.role === 'rescuer') {
            c.gesture = progress < 0.55 ? 'wave' : progress < 0.85 ? 'pull' : 'cheer';
          } else if (m.role === 'grumpy') {
            c.gesture = progress < 0.4 ? 'sulk' : progress < 0.82 ? 'wave' : 'clap';
          } else {
            c.gesture = progress < 0.78 ? 'wave' : 'clap';
          }
          break;
        }

        case 'mishap_escape_animal': {
          // Yalnızca gerçek yürünebilir escapePath karoları boyunca ilerler; sonunda ağıl kapısından içeri yürür
          const ep = scene.escapePath && scene.escapePath.length >= 2 ? scene.escapePath : [scene.anchor];
          const segCount = Math.max(1, ep.length - 1);
          const uPath = clamp(progress / 0.92, 0, 1) * segCount;
          const sIdx = Math.min(segCount - 1, Math.floor(uPath));
          const frac = clamp(uPath - sIdx, 0, 1);
          const tA = ep[sIdx];
          const tB = ep[Math.min(ep.length - 1, sIdx + 1)];
          const nx = (tA.x + (tB.x - tA.x) * frac) * T + 8;
          const ny = (tA.y + (tB.y - tA.y) * frac) * T + 10;
          const prevX = scene.propState.animalX ?? nx;
          if (Math.abs(nx - prevX) > 0.2) scene.propState.animalFacing = nx < prevX ? 'left' : 'right';
          scene.propState.animalX = nx;
          scene.propState.animalY = ny;
          scene.propState.animalTileX = Math.floor(nx / T);
          scene.propState.animalTileY = Math.floor(ny / T);

          // Kovalayanlar da yalnızca yürünebilir karolarda peşinden koşar
          const chaseTile = ep[Math.max(0, Math.min(ep.length - 1, sIdx - idx))];
          c.hurry = 1.42;
          if (!this.walkToTile(c, m, progress > 0.84 ? m.spot : chaseTile)) {
            c.gesture = null;
          } else {
            c.pose = 'gather';
            c.facing = FACE(nx - c.x, ny - c.y);
            c.gesture = progress > 0.84 ? 'laugh' : 'wave';
          }
          break;
        }

        case 'mishap_laundry_rain': {
          scene.propState.laundryLeft = Math.max(0, 3 - Math.floor(progress * 3.5));
          c.hurry = 1.38;
          if (!this.walkToTile(c, m, m.spot)) { c.gesture = null; break; }
          c.facing = FACE(cx - c.x, cy - c.y);
          if (Math.hypot(cx - c.x, cy - c.y) < 3) c.facing = 'down';
          c.pose = 'gather';
          c.prop = progress > 0.6 ? 'basket' : null;
          c.gesture = m.role === 'grumpy' && progress < 0.25 ? 'sulk' : progress < 0.72 ? 'pull' : 'cheer';
          break;
        }

        case 'mishap_wind_hat': {
          const spots = scene.spots.length >= 2 ? scene.spots : [scene.anchor];
          const s0 = spots[0]; // owner (-2,0)
          const s1 = spots[1]; // catcher (2,0)
          const flight = clamp(progress / 0.74, 0, 1);
          scene.propState.hatVisible = progress < 0.84;
          scene.propState.hatX = (s0.x + (s1.x - s0.x) * flight) * T + 8;
          scene.propState.hatY = (s0.y + (s1.y - s0.y) * flight) * T + 8 - Math.abs(Math.sin(flight * Math.PI * 2.5)) * 7;

          c.hurry = 1.38;
          if (m.role === 'owner') {
            // Şapka havadayken sahibi başında şapka taşımaz
            c._mahalleBareHead = progress < 0.84;
            const chaseMid = { x: Math.round((s0.x + s1.x) / 2), y: s0.y };
            if (!this.walkToTile(c, m, progress < 0.72 ? chaseMid : m.spot)) { c.gesture = null; break; }
            c.pose = 'gather';
            c.facing = 'right';
            c.gesture = progress < 0.72 ? 'wave' : 'laugh';
          } else if (m.role === 'catcher') {
            if (!this.walkToTile(c, m, s1)) { c.gesture = null; break; }
            c.pose = 'gather';
            c.facing = 'left';
            c.prop = progress >= 0.74 && progress < 0.86 ? 'strawHat' : null;
            c.gesture = progress < 0.65 ? 'bend' : progress < 0.86 ? 'give' : 'laugh';
          } else {
            if (!this.walkToTile(c, m, m.spot)) { c.gesture = null; break; }
            c.pose = 'gather';
            c.facing = FACE(cx - c.x, cy - c.y);
            c.gesture = 'laugh';
          }
          break;
        }

        case 'mishap_same_bench': {
          const seat = scene.seats?.[scene.members.indexOf(m)];
          if (!m.seated) {
            if (!this.walkToTile(c, m, m.spot)) { c.gesture = null; break; }
            m.seated = Boolean(seat);
          }
          if (seat) {
            c.x = seat.x;
            c.y = seat.y;
          }
          c.pose = 'sit';
          c.facing = 'down';
          c.gesture = progress > 0.7 ? 'sitclap' : null;
          break;
        }

        default: {
          if (!this.walkToTile(c, m, m.spot)) { c.gesture = null; break; }
          c.facing = FACE(cx - c.x, cy - c.y);
          if (Math.hypot(cx - c.x, cy - c.y) < 3) c.facing = 'down';
          c.pose = 'gather';
          c.gesture = this.defaultGestureFor(m, progress);
          break;
        }
      }
    }
  }

  /** Kapanış: el sallama, alkış, gülüşme. */
  playClosePhase(scene, alive, def) {
    const cx = scene.anchor.x * T + 8;
    const cy = scene.anchor.y * T + 10;
    for (const { m, c } of alive) {
      c.prop = null;
      c.activityLabel = def.roleLabels?.[m.role] ?? def.label;
      if (c.waypoints) continue;
      c.facing = FACE(cx - c.x, cy - c.y);
      if (Math.hypot(cx - c.x, cy - c.y) < 3) c.facing = 'down';
      if (c.pose === 'sit') {
        c.gesture = 'sitclap';
      } else {
        c.pose = 'gather';
        c.gesture = m.personality === 'introvert' ? 'bow' : m.personality === 'grumpy' ? 'clap' : 'wave';
      }
    }
  }

  defaultGestureFor(m, progress) {
    if (m.personality === 'introvert') return 'think';
    if (m.personality === 'grumpy') return progress < 0.45 ? 'sulk' : 'clap';
    if (m.personality === 'socialButterfly') return progress < 0.5 ? 'wave' : 'cheer';
    if (m.personality === 'child') return progress < 0.5 ? 'cheer' : 'laugh';
    return progress < 0.5 ? 'wave' : 'clap';
  }

  /** Sahne içi söz: rolüne ve duruma uyan, sırayla ilerleyen (olay -> tepki -> kapanış), tekrarsız ve kesilmemiş (<=45 harf). */
  maybeSpeak(scene, alive, phase, dt, spd) {
    for (const { c } of alive) {
      if (c.speech && c.speech.mahalle === scene.id) return;
    }
    scene.speechTimer -= dt;
    if (scene.speechTimer > 0) return;

    const candidates = alive.filter(({ m, c }) => !c.speech && (phase === 'gather' || m.arrived || scene.phaseReal > 1.0));
    if (!candidates.length) {
      scene.speechTimer = 0.5;
      return;
    }

    const ctx = sceneContext(this.state, this.lastRainAt);
    const chosen = this.pickSceneTurn(scene, candidates, phase, ctx);
    if (!chosen) {
      scene.speechTimer = 0.8;
      return;
    }

    const { pick, text, raw, step } = chosen;
    const dur = R.speechSeconds[spd] ?? 2.4;
    pick.c.speech = { text, at: -1, duration: dur, scene: true, mahalle: scene.id };
    recordTemplate(this.state, raw);
    recordLine(this.state, pick.c, text);
    scene.usedLines.add(text);
    scene.lastSpeakerId = pick.c.id;
    scene.phaseBeat++;
    scene.speechIdx++;
    if (step === 0) scene.openerN = chosen.n;
    // Açan söz, soru ve masalda çocuğun merakı cevap bekler
    const asks = step === 0 || text.endsWith('?') || (scene.key === 'kids_story' && phase === 'main' && step === 1);
    scene.awaitingReply = asks && phase === 'main' && scene.members.length > 1;
    scene.lines.push({
      who: pick.c.id,
      name: pick.c.name,
      role: pick.m.role,
      phase,
      step: step ?? null,
      text,
      weather: ctx.wt,
      season: ctx.season,
      sunnyDay: ctx.sunnyDay,
      raining: ctx.raining,
      isPlaza: scene.isPlaza,
    });
    scene.speechTimer = dur + (R.speechGapSeconds[spd] ?? 0.5);
  }

  /** Verilen evrede rolüne, sırasına (phaseBeat) ve hava/yer şartına uyan ilk taze (kişi, söz) çiftini seçer. */
  pickSceneTurn(scene, candidates, phase, ctx) {
    const bank = MAHALLE_LINES[scene.key] ?? {};
    const persBank = MAHALLE_LINES.personality ?? {};
    const vars = { place: scene.placeName, extra: scene.extra ?? '' };
    const beat = scene.phaseBeat ?? 0;

    // Karşılıklı akış: ilk adımdan sonra son konuşan susar, sıra ötekilere geçer (soru ve ikram karşılıksız kalmasın)
    const orderedCands = candidates
      .filter(({ c }) => beat === 0 || c.id !== scene.lastSpeakerId)
      .sort((a, b) => a.c.id - b.c.id);
    if (!orderedCands.length) return null;

    const tryPool = (entries, cands, startOffset = 0) => {
      if (!Array.isArray(entries) || !entries.length) return null;
      const n = entries.length;
      const base = ((Math.floor(startOffset) % n) + n) % n;
      for (let i = 0; i < n; i++) {
        const entry = entries[(base + i) % n];
        if (!entry || !canUseTemplate(this.state, entry.t)) continue;
        if (phase === 'close' && entry.t.endsWith('?')) continue; // vedalaşırken cevapsız kalacak soru sorulmaz
        const text = renderSceneLine(entry.t, vars, R.maxSpeechChars);
        if (!text || scene.usedLines.has(text)) continue;
        for (const pick of cands) {
          if (!lineMatchesContext(entry, pick.m.role, ctx, scene)) continue;
          if (!canSayLine(this.state, pick.c, text)) continue;
          return { pick, text, raw: entry.t, step: entry.step ?? null, n: entry.n };
        }
      }
      return null;
    };

    const seedOff = scene.variant + scene.speechIdx * 2; // aynı türün her sahnesi sıradaki sözle başlar
    const phaseEntries = Array.isArray(bank[phase]) ? bank[phase] : [];
    // Cevap, sorulan soruyla aynı sıradaki (n) sözden başlar
    const atStep = (s) => phaseEntries.filter((e) => (e.step ?? 0) === s);
    const maxStep = Math.max(0, ...phaseEntries.map((e) => e.step ?? 0));

    // 1) Kapanışta keyfi düşük katılımcı biraz toparlandığını söyleyebilir
    if (phase === 'close' && beat === 1 && persBank.lowMoodRecover) {
      const lowCands = orderedCands.filter(({ m }) => m.lowFunAtStart);
      const res = lowCands.length ? tryPool(persBank.lowMoodRecover, lowCands, seedOff) : null;
      if (res) return res;
    }

    // 2) Sıradaki adım (açan söz ya da ona cevap), yoksa daha sonraki adımlar
    for (let n = Math.min(beat, maxStep); n <= maxStep; n++) {
      const list = atStep(n);
      const answer = n === 1 && beat > 0 ? list.find((e) => e.n === scene.openerN) : null;
      // Açan soru, karşısındakinin cevabını şimdi söyleyebileceği sorulardan seçilir (yoksa bütün havuz)
      const opening = phase === 'main' && n === 0 && beat === 0 ? list.filter((q) => {
        const reply = atStep(1).find((e) => e.n === q.n);
        return !reply || tryPool([reply], orderedCands);
      }) : null;
      const res = (answer && tryPool([answer], orderedCands)) || (opening && tryPool(opening, orderedCands, seedOff)) || tryPool(list, orderedCands, seedOff);
      if (res) return res;
      if (beat === 0) return null; // açan kişi henüz hazır değilse bekle
    }

    // 3) Asıl olayda cevaplardan sonra izleyici / huysuz ya da kişilik tepkisi
    if (phase === 'main') {
      for (const wc of orderedCands.filter(({ m }) => (m.role === 'watcher' || m.role === 'grumpy') && bank[m.role])) {
        const res = tryPool(bank[wc.m.role], [wc], seedOff + wc.c.id);
        if (res) return res;
      }
      const persRolesBlocked = new Set(['teller', 'musician', 'sideA', 'sideB', 'mediator']);
      for (const pc of orderedCands) {
        const pPool = persRolesBlocked.has(pc.m.role) ? null : persBank[pc.m.personality];
        const res = pPool ? tryPool(pPool, [pc], seedOff + pc.c.id) : null;
        if (res) return res;
      }
    }

    // 4) Sohbet sürerse ilk adım dışındaki sözler (açan söz yeniden söylenmez)
    return tryPool(phaseEntries.filter((e) => (e.step ?? 0) > 0), orderedCands, seedOff);
  }

  /** Bu türden kaçıncı sahne olduğu (kayda girmez; günden başlar ki her açılışta aynı sözle başlamasın). */
  nextVariant(key) {
    this.variants ??= new Map();
    const v = this.variants.get(key) ?? this.day;
    this.variants.set(key, v + 1);
    return v;
  }

  /** Görünürlük örneklemesi (CoverMap ile ölçülür). */
  sampleVisibility(scene, alive) {
    const cov = this.ensureCover();
    for (const { c } of alive) {
      const val = cov.get(`${c.tileX},${c.tileY}`) ?? 0;
      const ok = val < 0.35;
      scene.visSamples++;
      this.stats.visibleChecks++;
      if (ok) {
        scene.visOk++;
        this.stats.visibleOk++;
      }
    }
  }

  /** Hedef karoya yürütür; oradaysa true. */
  walkToTile(c, m, tile) {
    const goal = this.world.standPoint(tile.x, tile.y);
    if (Math.hypot(goal.x - c.x, goal.y - c.y) < 2) {
      if (c.waypoints) c.clearPath();
      c.x = goal.x;
      c.y = goal.y;
      return true;
    }
    if (c.waypoints && m.goal && m.goal.x === goal.x && m.goal.y === goal.y) return false;
    const now = this.state.totalMinutes ?? 0;
    if (m.stuck && now < m.stuck) return true;
    m.goal = { x: goal.x, y: goal.y };
    let from = { x: c.tileX, y: c.tileY };
    const points = [];
    if (!this.world.map.isWalkable(from.x, from.y)) {
      const step = [[0, 1], [1, 0], [-1, 0], [0, -1]]
        .map(([dx, dy]) => ({ x: from.x + dx, y: from.y + dy }))
        .find((s) => isOpen(this.world, s.x, s.y));
      if (step) {
        from = step;
        points.push(this.world.standPoint(step.x, step.y));
      }
    }
    const path = this.world.findPath(from, tile);
    if (!path) {
      m.stuck = now + 8;
      return true;
    }
    for (const s of path.slice(1)) points.push(this.world.standPoint(s.x, s.y));
    if (points.length > 1) points.pop();
    points.push(goal);
    c.setWaypoints(points);
    c.pose = 'walk';
    return false;
  }

  // ---------------------------------------------------------------------------
  // Sahneyi bitirme ve temizleme
  // ---------------------------------------------------------------------------

  /** Ekmek hakkını kayda işler (kime, hangi gün). */
  markBread(id, day) {
    if (!id) return;
    const store = (this.state.mahalle ??= { last: {}, recent: [] });
    store.bread = [...(store.bread ?? []).filter(([, d]) => day - d < R.breadNewcomerDays), [id, day]].slice(-R.breadNewcomerDays);
    this.state.mahalle = fitMahalleBytes(store);
  }

  finishScene(scene, completed, reason = '') {
    const idx = this.active.indexOf(scene);
    if (idx >= 0) this.active.splice(idx, 1);

    // Toplanırken dağılan ekmek sahnesinde ekmek ulaşmadı: günün hakkı gider, kişi başka gün alabilir
    if (!completed && scene.key === 'neigh_bread_gift' && scene.phase === 'gather') {
      const id = scene.members.find((m) => m.role === 'newcomer')?.id;
      const entry = [...(this.state.mahalle?.bread ?? [])].reverse().find((e) => e[0] === id); // (57) findLast eski iPhone'larda yok
      if (entry) entry[0] = 0;
    }

    const participants = [];
    for (const m of scene.members) {
      const c = this.world.getCharacter(m.id);
      if (!c) continue;
      if (c._inMahalle === scene.id) c._inMahalle = null;
      c._mahalleBareHead = false;
      if (c.task?.mahalleId === scene.id) {
        this.world.releaseAll(c.id);
        c.clearPath();
        c.task = null;
        c.gesture = null;
        c.prop = null;
        c.tool = null;
        c.hurry = 1;
        if (m.seated) Object.assign(c, this.world.standPoint(m.spot.x, m.spot.y)); // banktan kalkar
        if (c.pose !== 'hidden') c.pose = 'stand';
      }
      if (!completed && c.speech?.mahalle === scene.id) c.speech = null;
      participants.push({ m, c });
    }

    // Hayvanı serbest bırak ve gerçek yerine döndür
    if (scene.animalId) {
      const animal = (this.state.animals ?? []).find((a) => a.id === scene.animalId);
      if (animal && animal._mahalleId === scene.id) {
        animal._mahalleId = null;
        animal._mahalleYOffset = 0;
        const p = this.world.standPoint(scene.anchor.x, scene.anchor.y);
        if (this.world.map.isWalkable(scene.anchor.x, scene.anchor.y)) {
          animal.x = p.x;
          animal.y = p.y;
        }
        animal.mode = 'idle';
        animal.pose = 'sit';
        animal.timer = 1.5;
      }
    }
    if (scene.flockRef?.animal) {
      // Ağıl kapısından içeri yürüyerek girmiş gibi kapı kenarına bırak
      const pen = scene.buildingId ? this.world.getBuilding(scene.buildingId) : null;
      if (pen?.flock?.art?.pen) {
        const area = pen.flock.art.pen;
        scene.flockRef.animal.x = (area.left + area.right) * 0.5;
        scene.flockRef.animal.y = area.bottom - 1;
        scene.flockRef.animal.tx = scene.flockRef.animal.x;
        scene.flockRef.animal.ty = area.top + (area.bottom - area.top) * 0.5;
        scene.flockRef.animal.state = 'walk';
      }
      scene.flockRef.animal._mahalleEscaped = false;
    }

    let journalText = null;
    if (completed) {
      this.stats.completed++;
      if (scene.masterworkId !== null && scene.masterworkId !== undefined) {
        this.shownMasterworkIds.add(scene.masterworkId);
      }
      this.applyCompletionEffects(scene, participants);
      this.recordHistory(scene, participants);
      const def = MAHALLE_SCENES[scene.key];
      const names = participants.map((p) => p.c.name);
      const tmpl = MAHALLE_JOURNAL[scene.key];
      const formatted = tmpl ? tmpl(names[0] ?? 'Bir sakin', names[1] ?? 'komşusu', scene.extra ?? '', scene.placeName ?? '') : null;
      if (def?.journal && formatted && this.journalToday < R.maxJournalPerDay) {
        this.journalToday++;
        journalText = formatted;
      }
      if (def?.rare && formatted && this.storyCardsToday < R.maxStoryCardsPerDay) {
        this.storyCardsToday++;
        this.events.emit('mahalle:special', {
          scene,
          text: formatted,
          people: participants.map((p) => p.c).slice(0, 3),
        });
      }
    } else {
      this.stats.dissolved++;
    }

    const visRatio = scene.visSamples > 0 ? scene.visOk / scene.visSamples : 1;
    this.log.push({
      id: scene.id,
      key: scene.key,
      name: scene.name,
      category: scene.category,
      day: scene.startedDay,
      hour: scene.startedHour,
      minute: scene.startedMinute,
      weather: scene.weather,
      season: scene.season,
      place: scene.placeName,
      isPlaza: scene.isPlaza,
      anchor: scene.anchor,
      spots: scene.spots,
      members: scene.memberMeta,
      steps: scene.steps,
      lines: scene.lines,
      completed,
      reason,
      allArrivedAtMain: scene.allArrivedAtMain,
      mainRealSeconds: Math.round(scene.mainReal * 10) / 10,
      visibleRatio: Math.round(visRatio * 100) / 100,
    });
    if (this.log.length > MAX_LOG) this.log.splice(0, this.log.length - MAX_LOG);

    this.events.emit('mahalle:ended', {
      scene,
      completed,
      participants: participants.map((p) => p.c),
      journalText,
      icon: scene.icon,
    });
  }

  /** Küçük ve gerçek etkiler: yalnızca var olan keyif, ilişki ve anı sistemleriyle. */
  applyCompletionEffects(scene, participants) {
    if (scene.effectsApplied) return;
    scene.effectsApplied = true;
    const def = MAHALLE_SCENES[scene.key];
    for (const { m, c } of participants) {
      const gain = m.lowFunAtStart ? R.funGainLowMood : R.funGainBase;
      c.needs.fun = clamp((c.needs.fun ?? 50) + gain, 0, 100);
    }
    if (scene.key === 'neigh_soup_sick' && scene.targetCharId) {
      const target = this.world.getCharacter(scene.targetCharId);
      if (target) target.needs.fun = clamp((target.needs.fun ?? 50) + 3, 0, 100);
    }
    for (let i = 0; i < participants.length; i++) {
      for (let j = i + 1; j < participants.length; j++) {
        const a = participants[i].c;
        const b = participants[j].c;
        this.relationships?.add(a, b, def?.rare ? R.relGainWarm : R.relGainBase);
      }
    }
    // Anı: yalnızca özel sahnelerde, günde en çok 2 anı (her sahne için düzgün Türkçe cümle)
    if (def?.memorable && this.memoriesToday < R.maxMemoriesPerDay && participants.length >= 2) {
      const [first, second] = participants;
      const memTmpl = MAHALLE_MEMORIES[scene.key];
      const text = memTmpl
        ? memTmpl(second.c.name, scene.extra ?? '', scene.placeName ?? '')
        : `${second.c.name} ile mahallede güzel bir an paylaştı`;
      addMemory(this.state, first.c, text, def.icon ?? 'heart', { kind: 'life', fond: true, whoId: second.c.id });
      this.memoriesToday++;
    }
  }

  /** Tamamlanan sahneyi state.mahalle'ye (≤ 0,5 KB) işler (sohbet ve uzun süredir görülmeyen hesabı için). */
  recordHistory(scene, participants) {
    const store = (this.state.mahalle ??= { last: {}, recent: [] });
    store.last ??= {};
    store.recent ??= [];
    store.last[scene.key] = this.day;

    const who = participants.map((p) => p.c.id);
    const names = participants.map((p) => p.c.name).slice(0, 3);
    const seen = new Set(who);
    const ax = scene.anchor.x * T + 8;
    const ay = scene.anchor.y * T + 8;
    for (const c of this.world.characters) {
      if (!c.visible || c.away || c.isSleeping || c.role) continue;
      if (Math.hypot(c.x - ax, c.y - ay) <= 10 * T) seen.add(c.id);
    }
    const entry = {
      k: scene.key,
      d: this.day,
      h: scene.startedHour,
      who: who.slice(0, 6),
      seen: [...seen].slice(0, 12),
      names,
    };
    if (scene.extra) entry.extra = String(scene.extra).slice(0, 22);
    store.recent.push(entry);
    if (store.recent.length > R.recentKeep) store.recent.splice(0, store.recent.length - R.recentKeep);
    this.state.mahalle = fitMahalleBytes(store);
  }

  dissolveAll(reason = 'dağıldı') {
    for (const s of [...this.active]) this.finishScene(s, false, reason);
  }

  dropCharacter(id) {
    for (const s of [...this.active]) {
      const idx = s.members.findIndex((m) => m.id === id);
      if (idx < 0) continue;
      s.members.splice(idx, 1);
      const def = MAHALLE_SCENES[s.key];
      if (s.members.length < Math.min(2, def?.minPeople ?? 2)) {
        this.finishScene(s, false, 'katılımcı ayrıldı');
      }
    }
  }

  // ---------------------------------------------------------------------------
  // Çizim: sahne içi küçük görseller ve üstteki ikon balonu
  // ---------------------------------------------------------------------------

  /** Derinlik kuyruğuna sahnenin küçük yer/el görsellerini ekler (yalnızca çizim). */
  queueDraw(queue, env) {
    if (!this.active.length) return;
    for (const scene of this.active) {
      queueMahalleProps(queue, this.world, scene, env);
    }
  }

  /** Sahnenin üstünde var olan ikon balonu diliyle küçük bir işaret çizer (kimsenin yüzünü ya da sözünü kapatmaz). */
  drawOverlay(renderer, time) {
    if (!this.active.length) return;
    for (const scene of this.active) {
      if (scene.phase === 'gather' && scene.phaseReal < 0.3) continue;
      // Sahnede o an konuşan varsa ikon balonu sözü kapatmasın diye gizlenir
      let someoneSpeaking = false;
      let minY = scene.anchor.y * T;
      for (const m of scene.members) {
        const c = this.world.getCharacter(m.id);
        if (!c || !c.visible) continue;
        if (c.speech && c.speech.mahalle === scene.id) { someoneSpeaking = true; break; }
        if (c.y < minY) minY = c.y;
      }
      if (someoneSpeaking) continue;
      const sprite = getBubbleSprite(scene.icon ?? 'sparkle');
      if (!sprite) continue;
      const bob = Math.round(Math.sin(time * 2.4 + scene.id) * 1.2);
      const sx = Math.round(scene.anchor.x * T + 8 - BUBBLE_WIDTH / 2);
      const extraLift = scene.key === 'mishap_cat_stuck' && scene.phase !== 'gather' ? (scene.perchHeight ?? 32) + 12 : 0;
      const sy = Math.round(minY - 30 - extraLift - BUBBLE_HEIGHT + bob);
      renderer.drawImage(sprite, sx, sy);
    }
  }

  /** Ölçüm özeti (testler ve playtest için). */
  metrics() {
    const finished = this.stats.completed + this.stats.dissolved;
    return {
      active: this.active.length,
      started: this.stats.started,
      completed: this.stats.completed,
      dissolved: this.stats.dissolved,
      completionRate: finished > 0 ? this.stats.completed / finished : 1,
      visibleRate: this.stats.visibleChecks > 0 ? this.stats.visibleOk / this.stats.visibleChecks : 1,
      arrivalRate: this.stats.mainStarts > 0 ? this.stats.mainAllArrived / this.stats.mainStarts : 1,
      plazaShare: this.stats.started > 0 ? this.stats.plazaStarted / this.stats.started : 0,
      distinctTypes: Object.keys(this.stats.byType).length,
      byType: { ...this.stats.byType },
    };
  }
}
