// (58.0) Sen de Katıl: "Katıl" denince oyuncunun yeri ayrılır; yarışma perdesi başlayınca oyun açılır (TownScene oyun açıkken
// kasabayı durdurur). Oyun bitince sonuç süren sahnenin kaydına (run.play) yazılır ve yarışma onunla sonuçlanır. Atlanırsa hiçbir
// şey yazılmaz: yarışma kendi kuralıyla biter. Davet ekrandayken yarışma en çok birkaç saniye bekler (run.w). Zar yok.
//
// Olaylar: 'ui:joinFestival', 'ui:minigamePlayed' { play }, 'ui:minigameClose' -> 'minigame:opened', 'minigame:played', 'minigame:closed'.
import { MINIGAME, MINIGAME_TEXT } from '../data/minigame.js';
import { familyOf } from '../data/festivalScenes.js';
import { getSeason } from '../data/seasons.js';
import { yearInfo } from './Yearbook.js';
import { actAt, pastOf, sanitizePlay } from './FestivalScene.js';
import { canJoin, contestIndex, contestOver, gameKeyFor, pickHelped } from './Minigame.js';

export class MinigameSystem {
  constructor(game, world, { festivalScene }, { attract = false } = {}) {
    this.game = game;
    this.state = game.state;
    this.events = game.events;
    this.world = world;
    this.festivalScene = festivalScene;
    this.attract = attract;
    this.session = null; // açık oyunun bağlamı; varken kasaba durur
    this.reserved = null; // yeri ayrılan şenliğin günü
    this.shown = false; // davet son adımdan beri ekranda çizildi mi
    this.held = 0; // davetin yarışmayı beklettiği gerçek saniye
    this.day = null;
    this.off = [
      game.events.on('ui:joinFestival', () => this.join()),
      game.events.on('ui:minigamePlayed', ({ play } = {}) => this.record(play)),
      game.events.on('ui:minigameClose', () => this.close()),
      game.events.on('festival:ended', () => (this.reserved = null)),
    ];
  }

  destroy() {
    this.off.forEach((off) => off());
    this.session = null;
  }

  /** "Katıl" davetinin ekranda olduğunu arayüz haber verir (yalnızca o zaman beklenir). */
  noteInvite() {
    this.shown = true;
  }

  join() {
    if (this.attract || !canJoin(this.state)) return false;
    this.reserved = this.state.festivalScene.run.d;
    this.tryOpen();
    return true;
  }

  update(tick) {
    const shown = this.shown;
    this.shown = false;
    if (this.attract) return;
    const run = this.state.festivalScene?.run;
    if (!run || !gameKeyFor(run.k)) {
      this.reserved = null;
      return;
    }
    if (this.day !== run.d) {
      this.day = run.d;
      this.held = 0;
    }
    if (shown && this.reserved !== run.d && this.held < MINIGAME.inviteHoldSeconds && tick.gameMinutes > 0) {
      const info = actAt(run, this.state.totalMinutes);
      if (info.i < contestIndex(run.k)) {
        run.w = (run.w ?? 0) + tick.gameMinutes;
        this.held += tick.dtSeconds;
      }
    }
    this.tryOpen();
  }

  tryOpen() {
    const run = this.state.festivalScene?.run;
    if (!run || this.session || this.reserved !== run.d) return;
    const info = actAt(run, this.state.totalMinutes);
    if (info.i < contestIndex(run.k)) return;
    if (contestOver(run, this.state.totalMinutes)) return this.miss();
    if (info.t < MINIGAME.openAt) return;
    const lineup = this.festivalScene.lineup();
    if (!lineup) {
      if (info.t >= MINIGAME.openBy) this.miss();
      return;
    }
    this.open(run, lineup);
  }

  open(run, lineup) {
    const family = familyOf(run.k);
    const year = yearInfo(this.state).year;
    this.session = {
      key: gameKeyFor(run.k),
      kind: run.k,
      family,
      day: run.d,
      year,
      season: getSeason(this.state.time.day).key,
      weather: this.state.weather?.type ?? 'sunny',
      helped: pickHelped(this.state, family, lineup.players, year),
      past: pastOf(this.state, family).map((x) => ({ d: x.d, k: x.k, star: x.star })), // (58.0) galip her yıl değişsin
      ...lineup,
    };
    this.events.emit('minigame:opened', { session: this.session });
  }

  miss() {
    this.reserved = null;
    this.events.emit('toast', { text: MINIGAME_TEXT.missed, tone: 'info', icon: 'sparkle' });
  }

  /** Oyun bitti: sonuç yarışmanın kaydına yazılır (pencere anlatım bitene dek açık kalır). */
  record(play) {
    const run = this.state.festivalScene?.run;
    const clean = sanitizePlay(play);
    if (!this.session || !run || run.d !== this.session.day || !clean || run.star) return;
    run.play = clean;
    this.events.emit('minigame:played', { play: clean, session: this.session });
  }

  close() {
    if (!this.session) return;
    this.session = null;
    this.reserved = null;
    this.events.emit('minigame:closed', {});
  }
}
