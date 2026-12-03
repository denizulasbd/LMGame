// (39.0) Kervan Ustaları ve Fazla Mesai sistemi.
// Herkes sabit işindeyken verilen inşaat / toplama emirlerinde uyarı kartı ('hire:offer' / 'hire:clear') çıkarır,
// Fazla Mesai (sabit çalışanlardan otomatik seçim) ve Kervan Ustaları (haritada görünen mevsimlik işçiler) çağrılarını yönetir.
// Veriler src/data/hire.js'te, saf hesaplar src/systems/Hire.js'te, kart src/ui/components/HireCard.js'tedir.
import { HIRE, HIRE_TEXT, formatNameList } from '../data/hire.js';
import { JOBS } from '../data/jobs.js';
import { ACTIVITIES } from '../data/activities.js';
import { Character } from '../entities/Character.js';
import { isWorkHours } from '../ai/TraitProfile.js';
import { clamp } from '../utils/math.js';
import { addMoodlet } from './Moodlets.js';
import { needsHireOffer, openJobs, workloadOf, crewSize, priceOf, overtimeRisk, pickOvertime } from './Hire.js';

const INTERRUPTIBLE_FOR_OVERTIME = new Set(['work', 'leisure', 'social', 'idle']);

export class HireSystem {
  /**
   * @param {import('../core/Game.js').Game} game
   * @param {import('../world/World.js').World} world
   * @param {import('../utils/random.js').Random} rng yalnızca bu sistemin üreteci (life + HIRE_SEED_OFFSET)
   * @param {{ jobs: import('./JobSystem.js').JobSystem, economy: import('./EconomySystem.js').EconomySystem, loyalty: import('./LoyaltySystem.js').LoyaltySystem, behavior: import('./BehaviorSystem.js').BehaviorSystem, attract?: boolean }} services
   */
  constructor(game, world, rng, { jobs, economy, loyalty, behavior, attract = false } = {}) {
    this.state = game.state;
    this.events = game.events;
    this.world = world;
    this.rng = rng;
    this.jobs = jobs;
    this.economy = economy;
    this.loyalty = loyalty;
    this.behavior = behavior;
    this.attract = Boolean(attract);

    this.offer = null;
    this.offerSig = '';
    this.snooze = null; // { until, jobIds: Set<number> }
    this.overtimeActive = new Set();
    this.crewEntries = []; // { slot, character, jobId, spot, stage: 'walk' | 'work' | 'wait' | 'leave', exit }
    this.crewCompletedAny = false;

    // Kayıttan yüklenen işlerdeki fazla mesai kimliklerini izlemeye al (kart açılmaz)
    for (const j of this.state.jobs) {
      for (const id of j.overtimeIds ?? []) this.overtimeActive.add(id);
    }

    const on = (name, fn) => game.events.on(name, fn);
    this.unsubscribers = [
      on('job:added', ({ job } = {}) => this.onJobAdded(job)),
      on('job:completed', ({ job } = {}) => this.onJobCompleted(job)),
      on('time:hour', (hour) => this.onHour(hour)),
      on('world:blocked', ({ tiles } = {}) => this.onTilesBlocked(tiles)),
      on('building:removed', () => {
        this.rerouteCrews();
        this.refreshIfOpen();
      }),
      on('worker:unpinned', () => this.refreshIfOpen()),
      on('worker:pinned', () => this.refreshIfOpen()),
      on('population:joined', () => this.refreshIfOpen()),
      on('health:recovered', () => this.refreshIfOpen()),
      on('health:cured', () => this.refreshIfOpen()),
      on('resources:changed', () => this.refreshIfOpen()),
      on('ui:callOvertime', () => this.callOvertime()),
      on('ui:callCrew', () => this.callCrew()),
      on('ui:snoozeHire', () => this.snoozeOffer()),
    ];

    // Kayıttan yüklenince çalışma saatindeysek ve bekleyen kervan işi varsa ustaları yeniden kur
    if (isWorkHours(this.state.time.hour) && this.hiredJobs().length > 0) {
      this.ensureCrews();
    }
  }

  destroy() {
    this.unsubscribers.forEach((off) => off());
    for (const e of this.crewEntries) this.world.releaseAll(e.character.id);
    this.crewEntries = [];
    this.world.crews = [];
    this.clearOffer();
  }

  // ---------------------------------------------------------------------------
  // Uyarı kartı ve erteleme
  // ---------------------------------------------------------------------------

  onJobAdded(job) {
    if (this.attract || !job) return;
    // Erteleme süresinde yeni bir iş eklendiyse erteleme kalkar
    if (this.snooze && !this.snooze.jobIds.has(job.id)) this.snooze = null;
    this.evaluate(true);
  }

  onJobCompleted(job) {
    if (job?.overtimeIds?.length) {
      for (const id of job.overtimeIds) {
        if (!this.hasRemainingOvertime(id)) this.finishOvertime(id);
      }
    }
    this.refreshIfOpen();
  }

  onHour(hour = this.state.time.hour) {
    this.checkOvertimeCap();
    this.reconcileOvertime();
    if (isWorkHours(hour)) {
      if (this.hiredJobs().length > 0) this.ensureCrews();
    } else if (this.crewEntries.length > 0) {
      this.sendAllCrewsHome();
    }
    this.evaluate(false);
  }

  refreshIfOpen() {
    if (!this.offer) return;
    this.evaluate(false);
  }

  /** Kervan Ustalarının girişten bütün açık işlere ulaşabilip ulaşamadığını ölçer (üreteç tüketmez). */
  canReachJobs(jobs) {
    if (!jobs || jobs.length === 0) return false;
    const entry = this.firstEntryTile();
    if (!entry) return false;
    for (const job of jobs) {
      const spots = this.jobs.spotsFor(job);
      if (spots.length === 0) return false;
      if (!spots.some((s) => Boolean(this.world.findPath(entry, s)))) return false;
    }
    return true;
  }

  /** Açık alan kenarındaki ilk ulaşılabilir giriş karosu (yollar öncelikli; üreteç kullanmaz). */
  firstEntryTile() {
    const map = this.world.map;
    const { x0, y0, x1, y1 } = map.openBounds;
    let border = null;
    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) {
        if (map.isOpen(x, y - 1) && map.isOpen(x, y + 1) && map.isOpen(x - 1, y) && map.isOpen(x + 1, y)) continue;
        if (!this.world.isReachable(x, y)) continue;
        const tile = map.get(x, y);
        if (tile === 'path' || tile === 'cobble') return { x, y };
        if (!border) border = { x, y };
      }
    }
    return border ?? this.world.strollSpots[0] ?? null;
  }

  /** Uyarı koşullarını ve açık işleri değerlendirir; gerekirse 'hire:offer' veya 'hire:clear' yayınlar. */
  evaluate(forceEmit = false) {
    if (this.attract) {
      this.clearOffer();
      return null;
    }
    if (!needsHireOffer(this.state)) {
      this.snooze = null;
      this.clearOffer();
      return null;
    }
    const open = openJobs(this.state, (j) => this.jobs.isValid(j));
    if (open.length === 0) {
      this.clearOffer();
      return null;
    }
    const now = this.state.totalMinutes;
    if (this.snooze) {
      const hasNew = open.some((j) => !this.snooze.jobIds.has(j.id));
      if (!hasNew && now < this.snooze.until) {
        this.clearOffer();
        return null;
      }
      this.snooze = null;
    }

    const totalWork = workloadOf(open);
    const n = crewSize(totalWork);
    const picked = pickOvertime(this.state, this.world, n, open);
    const risk = overtimeRisk(this.state);
    const price = priceOf(open);
    const gold = this.state.resources?.gold ?? 0;
    const affordable = gold >= price;
    const reachable = this.canReachJobs(open);

    const payload = {
      jobs: open.map((j) => ({ id: j.id, type: j.type, work: j.work, progress: j.progress })),
      overtime: {
        workers: picked.map((c) => ({ id: c.id, name: c.name })),
        risk,
      },
      crew: {
        n,
        price,
        affordable,
        missing: Math.max(0, price - gold),
        reachable,
      },
    };
    const sig = `${payload.jobs.map((j) => j.id).join(',')}|${payload.overtime.workers.map((w) => w.id).join(',')}|${risk.heavy}|${risk.count}|${price}|${affordable}|${reachable}`;
    const changed = sig !== this.offerSig;
    this.offer = payload;
    this.offerSig = sig;
    if (forceEmit || changed) this.events.emit('hire:offer', payload);
    return payload;
  }

  clearOffer() {
    if (!this.offer) return;
    this.offer = null;
    this.offerSig = '';
    this.events.emit('hire:clear', {});
  }

  snoozeOffer() {
    const open = openJobs(this.state, (j) => this.jobs.isValid(j));
    if (open.length > 0) {
      this.snooze = {
        until: this.state.totalMinutes + HIRE.snoozeHours * 60,
        jobIds: new Set(open.map((j) => j.id)),
      };
    }
    this.clearOffer();
  }

  // ---------------------------------------------------------------------------
  // Fazla Mesai
  // ---------------------------------------------------------------------------

  callOvertime() {
    const open = openJobs(this.state, (j) => this.jobs.isValid(j));
    if (open.length === 0) {
      this.clearOffer();
      return false;
    }
    const n = crewSize(workloadOf(open));
    const workers = pickOvertime(this.state, this.world, n, open);
    if (workers.length === 0) {
      if (!this.attract) this.events.emit('toast', { text: HIRE_TEXT.toastOvertimeNone, tone: 'warn', icon: 'sweat' });
      return false;
    }

    const risk = overtimeRisk(this.state);
    const now = this.state.totalMinutes;
    const ids = workers.map((c) => c.id);
    const idSet = new Set(ids);

    for (const job of open) {
      job.overtimeIds = [...ids];
      job.overtimeSince = now;
    }

    const delta = risk.heavy ? HIRE.overtime.loyaltyHeavy : HIRE.overtime.loyaltyEach;
    for (const c of workers) {
      this.overtimeActive.add(c.id);
      addMoodlet(c, 'overtime', now, { hours: HIRE.overtime.tiredMoodletHours, reason: 'overtime' });
      this.loyalty?.adjust(c, delta, 'overtime');
      const kind = c.task ? ACTIVITIES[c.task.activity]?.kind : 'idle';
      if (!c.away && INTERRUPTIBLE_FOR_OVERTIME.has(kind)) {
        this.behavior?.endTask(c);
        c.activityLabel = HIRE_TEXT.overtimeCallLabel;
        if (c.visible) c.showBubble('sweat', 2);
      }
    }
    if (risk.heavy && HIRE.overtime.townGrumble) {
      for (const other of this.state.characters) {
        if (!idSet.has(other.id)) this.loyalty?.adjust(other, HIRE.overtime.townGrumble, 'overtime');
      }
    }

    this.snooze = null;
    this.clearOffer();
    const names = formatNameList(workers.map((c) => c.name));
    this.events.emit('hire:overtimeCalled', {
      workers: workers.map((c) => ({ id: c.id, name: c.name })),
      names,
      heavy: risk.heavy,
      jobs: open,
    });
    if (!this.attract) {
      this.events.emit('toast', {
        text: risk.heavy ? HIRE_TEXT.toastOvertimeHeavy(names) : HIRE_TEXT.toastOvertime(names),
        tone: risk.heavy ? 'warn' : 'info',
        icon: 'sweat',
      });
    }
    return true;
  }

  /** Bir karakterin hâlâ geçerli bir fazla mesai işi var mı? */
  hasRemainingOvertime(characterId) {
    return this.state.jobs.some((j) => Array.isArray(j.overtimeIds) && j.overtimeIds.includes(characterId) && this.jobs.isValid(j));
  }

  /** Fazla mesaisi biten çalışana yorgunluk / keyif düşüşü uygular ve olay yayınlar. */
  finishOvertime(characterId) {
    this.overtimeActive.delete(characterId);
    const c = this.world.getCharacter(characterId);
    if (!c || c.away || c.emigrating) return;
    c.needs.energy = clamp(c.needs.energy + HIRE.overtime.energyAfter, 0, 100);
    c.needs.fun = clamp(c.needs.fun + HIRE.overtime.funAfter, 0, 100);
    if (c.visible) c.showBubble('sweat', 2.2);
    this.events.emit('hire:overtimeEnded', { character: c });
  }

  /** Güvenlik tavanı: 24 oyun saatini aşan fazla mesaileri serbest bırakır. */
  checkOvertimeCap() {
    const now = this.state.totalMinutes;
    const capMinutes = HIRE.overtime.capHours * 60;
    const released = new Set();
    for (const job of this.state.jobs) {
      if (!job.overtimeIds?.length) continue;
      if (Number.isFinite(job.overtimeSince) && now - job.overtimeSince >= capMinutes) {
        for (const id of job.overtimeIds) {
          released.add(id);
          const c = this.world.getCharacter(id);
          if (c && c.task?.jobId === job.id) this.behavior?.endTask(c);
        }
        delete job.overtimeIds;
        delete job.overtimeSince;
      }
    }
    for (const id of released) {
      if (!this.hasRemainingOvertime(id)) this.finishOvertime(id);
    }
  }

  /** Hasta, seferde, yola çıkan ya da silinen sakinleri fazla mesai listesinden çıkarır; iptal edilen işleri kapatır. */
  reconcileOvertime() {
    let reopened = false;
    const dropped = new Set();
    for (const job of this.state.jobs) {
      if (!job.overtimeIds?.length) continue;
      if (!this.jobs.isValid(job)) {
        delete job.overtimeIds;
        delete job.overtimeSince;
        continue;
      }
      const keep = [];
      for (const id of job.overtimeIds) {
        const c = this.world.getCharacter(id);
        const unable = !c || c.illness || c.away || c.emigrating || c.sentence?.exile || c.retired;
        if (unable) {
          dropped.add(id);
          if (c && c.task?.jobId === job.id) this.behavior?.endTask(c);
        } else {
          keep.push(id);
        }
      }
      if (keep.length !== job.overtimeIds.length) {
        if (keep.length > 0) job.overtimeIds = keep;
        else {
          delete job.overtimeIds;
          delete job.overtimeSince;
          reopened = true;
        }
      }
    }
    for (const id of dropped) {
      if (!this.hasRemainingOvertime(id)) this.overtimeActive.delete(id);
    }
    for (const id of [...this.overtimeActive]) {
      if (!this.hasRemainingOvertime(id)) this.finishOvertime(id);
    }
    if (reopened) this.evaluate(false);
  }

  // ---------------------------------------------------------------------------
  // Kervan Ustaları (görünür mevsimlik işçiler)
  // ---------------------------------------------------------------------------

  /** Geçerli ve Kervan Ustalarına verilmiş bütün işler. */
  hiredJobs() {
    return this.state.jobs.filter((j) => Boolean(j.crew) && this.jobs.isValid(j));
  }

  syncWorldCrews() {
    this.world.crews = this.crewEntries.map((e) => e.character);
  }

  removeCrewEntry(entry) {
    this.world.releaseAll(entry.character.id);
    const idx = this.crewEntries.indexOf(entry);
    if (idx >= 0) this.crewEntries.splice(idx, 1);
    this.syncWorldCrews();
  }

  activeCrewCountForJob(jobId) {
    let count = 0;
    for (const e of this.crewEntries) {
      if (e.stage !== 'leave' && e.jobId === jobId) count++;
    }
    return count;
  }

  /** Sabit negatif kimlikle (Entity sayacını ilerletmeden) ve Math.random tüketmeden usta kurar. */
  spawnCrewWorker(slot, entryTile) {
    const id = HIRE.crew.idBase - slot;
    const appearance = HIRE.crew.appearances[slot % HIRE.crew.appearances.length];
    const name = HIRE_TEXT.crewNames[slot % HIRE_TEXT.crewNames.length];
    const point = this.world.standPoint(entryTile.x, entryTile.y);
    const realRandom = Math.random;
    Math.random = () => 0;
    let c;
    try {
      c = new Character({ id, name, age: 34, traits: [], appearance, x: point.x, y: point.y });
    } finally {
      Math.random = realRandom;
    }
    c.animTime = slot * 0.4;
    c.bubbleCooldown = 4;
    c.role = 'crew';
    c.isGuest = false;
    c.visible = true;
    c.pose = 'walk';
    c.activityLabel = HIRE_TEXT.crewWalkIn;
    return c;
  }

  /** Oyuncu "Kervan Ustaları" seçti: yol ve altın kontrolünden sonra ücreti alır, işleri işaretler. */
  callCrew() {
    const open = openJobs(this.state, (j) => this.jobs.isValid(j));
    if (open.length === 0) {
      this.clearOffer();
      return false;
    }
    const n = crewSize(workloadOf(open));
    const price = priceOf(open);
    if (!this.canReachJobs(open)) {
      if (!this.attract) this.events.emit('toast', { text: HIRE_TEXT.toastCrewNoPath, tone: 'warn', icon: 'hammer' });
      return false;
    }
    const gold = this.state.resources?.gold ?? 0;
    if (gold < price || !this.economy.spend({ gold: price })) {
      if (!this.attract) {
        this.events.emit('toast', { text: HIRE_TEXT.toastCrewNoGold(Math.max(1, price - gold)), tone: 'warn', icon: 'coin' });
      }
      return false;
    }

    for (const job of open) job.crew = { n, price };
    this.snooze = null;
    this.clearOffer();
    this.events.emit('hire:crewCalled', { n, price, jobs: open });

    if (isWorkHours(this.state.time.hour)) {
      this.ensureCrews();
      if (!this.attract) this.events.emit('toast', { text: HIRE_TEXT.toastCrewCalled(price), tone: 'info', icon: 'hammer' });
    } else if (!this.attract) {
      this.events.emit('toast', { text: HIRE_TEXT.toastCrewNight(price), tone: 'info', icon: 'hammer' });
    }
    return true;
  }

  /** Çalışma saatindeyken bekleyen kervan işleri için gereken sayıda ustayı haritaya çıkarır. */
  ensureCrews() {
    const hired = this.hiredJobs();
    if (hired.length === 0 || !isWorkHours(this.state.time.hour)) return;

    // Çıkışa yürüyen usta varsa geri çağır
    for (const e of [...this.crewEntries]) {
      if (e.stage === 'leave') {
        e.stage = 'wait';
        e.exit = null;
        this.assignCrew(e);
      }
    }

    const needed = crewSize(workloadOf(hired));
    const usedSlots = new Set(this.crewEntries.map((e) => e.slot));
    while (this.crewEntries.length < needed && this.crewEntries.length < HIRE.crew.maxWorkers) {
      let slot = 0;
      while (usedSlots.has(slot)) slot++;
      const entryTile = this.world.findEntryTile(this.rng) ?? this.firstEntryTile();
      if (!entryTile) break;
      const character = this.spawnCrewWorker(slot, entryTile);
      const rec = { slot, character, jobId: null, spot: null, stage: 'wait', exit: null };
      usedSlots.add(slot);
      this.crewEntries.push(rec);
      this.assignCrew(rec);
    }
    this.syncWorldCrews();
  }

  /** Ustaya sıradaki uygun kervan işini atar; iş kalmadıysa çıkışa gönderir. */
  assignCrew(entry) {
    const c = entry.character;
    this.world.releaseAll(c.id);
    entry.jobId = null;
    entry.spot = null;

    const hired = this.hiredJobs();
    if (hired.length === 0) {
      if (!this.sendCrewToExit(entry)) this.removeCrewEntry(entry);
      return false;
    }

    const origin = { x: c.tileX, y: c.tileY };
    const candidates = [];
    for (const job of hired) {
      if (job.type === 'build' && !job.project && this.jobs.isSiteClearing(job)) continue;
      const busy = (job.assignees?.length ?? 0) + this.activeCrewCountForJob(job.id);
      if (busy >= JOBS[job.type].maxWorkers) continue;
      const spots = this.jobs.spotsFor(job).filter((s) => !this.world.isReserved(s.x, s.y, c.id));
      if (spots.length === 0) continue;
      spots.sort((a, b) => Math.hypot(a.x - origin.x, a.y - origin.y) - Math.hypot(b.x - origin.x, b.y - origin.y));
      for (const spot of spots.slice(0, 3)) {
        const path = this.world.findPath(origin, spot);
        if (path) {
          candidates.push({
            priority: job.urgent ? -1 : JOBS[job.type].priority,
            d: Math.hypot(spot.x - origin.x, spot.y - origin.y),
            job,
            spot,
            path,
          });
          break;
        }
      }
    }

    candidates.sort((a, b) => a.priority - b.priority || a.d - b.d);
    const chosen = candidates[0];
    if (chosen) {
      entry.jobId = chosen.job.id;
      entry.spot = chosen.spot;
      this.world.reserve(chosen.spot.x, chosen.spot.y, c.id);
      c.tool = null;
      c.workEffect = null;
      if (chosen.path.length > 1) {
        c.setWaypoints(chosen.path.slice(1).map((s) => this.world.standPoint(s.x, s.y)));
        c.pose = 'walk';
        c.activityLabel = HIRE_TEXT.crewWalkIn;
        entry.stage = 'walk';
      } else {
        this.startCrewWork(entry, chosen.job);
      }
      return true;
    }

    // İşler hâlâ sürüyor (ör. şantiye alan açıyor ya da işler dolu): şimdilik bekle
    c.clearPath();
    c.pose = 'stand';
    c.tool = null;
    c.workEffect = null;
    c.activityLabel = HIRE_TEXT.crewName;
    entry.stage = 'wait';
    return false;
  }

  /** Usta hedefine vardı: etkinlik pozunu, aletini ve efektini uygula. */
  startCrewWork(entry, job) {
    const c = entry.character;
    const act = ACTIVITIES[job.type];
    c.clearPath();
    c.pose = act?.pose ?? 'work';
    c.tool = act?.tool ?? null;
    c.workEffect = act?.effect ?? null;
    const center = this.jobs.targetCenter(job);
    c.faceToward(center.x, center.y);
    c.activityLabel = HIRE_TEXT.crewWork[job.type] ?? HIRE_TEXT.crewName;
    entry.stage = 'work';
  }

  /** Karakterin açık alan kenarındaki en yakın ulaşılabilir çıkış karosu (34.1 açık alan sınırlarıyla uyumlu). */
  nearestExitTile(c) {
    const map = this.world.map;
    const { x0, y0, x1, y1 } = map.openBounds;
    let best = null;
    let bestD = Infinity;
    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) {
        if (map.isOpen(x, y - 1) && map.isOpen(x, y + 1) && map.isOpen(x - 1, y) && map.isOpen(x + 1, y)) continue;
        if (!this.world.isReachable(x, y)) continue;
        const d = c ? (x - c.tileX) ** 2 + (y - c.tileY) ** 2 : 0;
        if (d < bestD) {
          bestD = d;
          best = { x, y };
        }
      }
    }
    return best;
  }

  /** Ustayı harita kenarına yürütür; yol yoksa ya da zaten çıkıştaysa false (çağıran hemen siler). */
  sendCrewToExit(entry) {
    const c = entry.character;
    this.world.releaseAll(c.id);
    entry.jobId = null;
    entry.spot = null;
    c.tool = null;
    c.workEffect = null;
    entry.stage = 'leave';
    c.activityLabel = HIRE_TEXT.crewWalkOut;
    const exit = this.nearestExitTile(c);
    entry.exit = exit;
    if (!exit || (c.tileX === exit.x && c.tileY === exit.y)) return false;
    const path = this.world.findPath({ x: c.tileX, y: c.tileY }, exit);
    if (!path || path.length <= 1) return false;
    c.setWaypoints(path.slice(1).map((s) => this.world.standPoint(s.x, s.y)));
    c.pose = 'walk';
    return true;
  }

  sendAllCrewsHome() {
    for (const entry of [...this.crewEntries]) {
      if (entry.stage === 'leave') continue;
      if (!this.sendCrewToExit(entry)) this.removeCrewEntry(entry);
    }
    this.syncWorldCrews();
  }

  /** Haritada yollar kapandıysa (yeni şantiye / alan kapandı) ustaları kenara alıp rotayı yeniler. */
  onTilesBlocked(tiles) {
    if (this.crewEntries.length === 0 || !tiles?.length) return;
    const blocked = new Set(tiles.map((t) => `${t.x},${t.y}`));
    for (const entry of this.crewEntries) {
      const c = entry.character;
      if (!blocked.has(`${c.tileX},${c.tileY}`)) continue;
      const free = this.nearestFreeTile(c.tileX, c.tileY);
      if (free) {
        const p = this.world.standPoint(free.x, free.y);
        c.x = p.x;
        c.y = p.y;
      }
    }
    this.rerouteCrews();
  }

  nearestFreeTile(x, y) {
    for (let r = 1; r <= 4; r++) {
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
          if (this.world.map.isWalkable(x + dx, y + dy) && this.world.isReachable(x + dx, y + dy)) return { x: x + dx, y: y + dy };
        }
      }
    }
    return null;
  }

  /** Harita değişti: ustaların rotalarını yeniden hesaplar. */
  rerouteCrews() {
    if (this.crewEntries.length === 0) return;
    for (const entry of [...this.crewEntries]) {
      if (entry.stage === 'leave') {
        if (!this.sendCrewToExit(entry)) this.removeCrewEntry(entry);
      } else if (entry.stage === 'walk') {
        this.assignCrew(entry);
      } else if (entry.stage === 'work') {
        const job = this.jobs.getJob(entry.jobId);
        if (!job || !job.crew || !this.jobs.isValid(job)) this.assignCrew(entry);
      }
    }
    this.syncWorldCrews();
  }

  updateCrews(tick) {
    const workNow = isWorkHours(this.state.time.hour);
    if (!workNow) {
      if (this.crewEntries.length > 0) this.sendAllCrewsHome();
    } else if (this.crewEntries.length === 0 && this.hiredJobs().length > 0) {
      this.ensureCrews();
    }

    if (this.crewEntries.length === 0) return;

    for (const entry of [...this.crewEntries]) {
      const c = entry.character;
      if (entry.stage === 'leave') {
        if (!c.isMoving) this.removeCrewEntry(entry);
        continue;
      }
      if (entry.stage === 'wait') {
        if (this.hiredJobs().length === 0) {
          if (!this.sendCrewToExit(entry)) this.removeCrewEntry(entry);
        } else {
          this.assignCrew(entry);
        }
        continue;
      }

      const job = this.jobs.getJob(entry.jobId);
      if (!job || !job.crew || !this.jobs.isValid(job)) {
        this.assignCrew(entry);
        continue;
      }

      if (entry.stage === 'walk') {
        if (!c.isMoving) this.startCrewWork(entry, job);
        continue;
      }

      // stage === 'work'
      if (!(tick.gameMinutes > 0)) continue;
      const amount = tick.gameMinutes * HIRE.crew.speed;
      if (!this.jobs.applyWork(job, amount)) continue;
      this.crewCompletedAny = true;
      const { yields } = this.jobs.complete(job);
      // Hasat doğrudan kasaba stoğuna eklenir; yevmiye ('work:jobDone') YAYINLANMAZ
      for (const [resource, qty] of Object.entries(yields ?? {})) {
        if (qty > 0) this.economy.add(resource, qty);
      }
      this.assignCrew(entry);
    }

    // Bekleyen bütün kervan işleri bitti mi?
    const remaining = this.hiredJobs();
    if (remaining.length === 0 && this.crewCompletedAny) {
      this.crewCompletedAny = false;
      this.events.emit('hire:crewDone', {});
      if (!this.attract) this.events.emit('toast', { text: HIRE_TEXT.toastCrewDone, tone: 'success', icon: 'hammer' });
    } else if (remaining.length > 0 && this.crewEntries.length > 0) {
      // Bütün ustalar 'wait' durumundaysa ve hiçbir iş alan açmıyorsa (yol tamamen kapandıysa) ustalar çıkabilsin
      const anyActive = this.crewEntries.some((e) => e.stage === 'walk' || e.stage === 'work');
      const anyClearing = remaining.some((j) => j.type === 'build' && !j.project && this.jobs.isSiteClearing(j));
      if (!anyActive && !anyClearing && !this.canReachJobs(remaining)) {
        this.sendAllCrewsHome();
      }
    }

    this.syncWorldCrews();
  }

  update(tick) {
    if (this.overtimeActive.size > 0) this.reconcileOvertime();
    this.updateCrews(tick);
    if (this.offer) this.evaluate(false);
  }
}
