// (39.0) Kervan Ustaları ve Fazla Mesai sistemi.
// Herkes sabit işindeyken verilen inşaat / toplama emirlerinde uyarı kartı ('hire:offer' / 'hire:clear') çıkarır,
// Fazla Mesai (sabit çalışanlardan otomatik seçim) ve Kervan Ustaları (Bölüm 2: görünür mevsimlik işçiler) çağrılarını yönetir.
// Veriler src/data/hire.js'te, saf hesaplar src/systems/Hire.js'te, kart src/ui/components/HireCard.js'tedir.
import { HIRE, HIRE_TEXT, formatNameList } from '../data/hire.js';
import { ACTIVITIES } from '../data/activities.js';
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

    // Kayıttan yüklenen işlerdeki fazla mesai kimliklerini izlemeye al (kart açılmaz)
    for (const j of this.state.jobs) {
      for (const id of j.overtimeIds ?? []) this.overtimeActive.add(id);
    }

    const on = (name, fn) => game.events.on(name, fn);
    this.unsubscribers = [
      on('job:added', ({ job } = {}) => this.onJobAdded(job)),
      on('job:completed', ({ job } = {}) => this.onJobCompleted(job)),
      on('time:hour', () => this.onHour()),
      on('building:removed', () => this.refreshIfOpen()),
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
  }

  destroy() {
    this.unsubscribers.forEach((off) => off());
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

  onHour() {
    this.checkOvertimeCap();
    this.reconcileOvertime();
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
  // Kervan Ustaları (Bölüm 2'de doldurulacak)
  // ---------------------------------------------------------------------------

  callCrew() {
    return false;
  }

  update(_tick) {
    if (this.overtimeActive.size > 0) this.reconcileOvertime();
    if (this.offer) this.evaluate(false);
  }
}
