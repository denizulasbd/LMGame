// (58.0) Sen de Katıl: "Katıl" denince oyuncunun yeri ayrılır; yarışma perdesi başlayınca oyun açılır (TownScene oyun açıkken
// kasabayı durdurur). Oyun bitince sonuç süren sahnenin kaydına (run.play) yazılır ve yarışma onunla sonuçlanır. Atlanırsa hiçbir
// şey yazılmaz: yarışma kendi kuralıyla biter. Davet ekrandayken yarışma en çok birkaç saniye bekler (run.w). Zar yok.
//
// Sonuç ilan edilince birlikte oynayanların sadakati az artar (anıyı MemorySystem sceneMemory ile yazar), günlüğe ve Yıllık'a bir
// satır düşer. Kaynak ve para ödülü yoktur.
//
// Olaylar: 'ui:joinFestival', 'ui:minigamePlayed' { play }, 'ui:minigameClose', 'festival:star' -> 'minigame:opened',
// 'minigame:played', 'minigame:closed', 'minigame:result' { title, text, icon }.
import { MINIGAME, MINIGAME_TEXT } from '../data/minigame.js';
import { familyOf, SCENE_STARS } from '../data/festivalScenes.js';
import { afterOf, playedKey, playersOf } from '../data/minigames/index.js';
import { pushNews } from './TalkNews.js';
import { genitive } from '../utils/turkish.js';
import { getSeason } from '../data/seasons.js';
import { yearInfo } from './Yearbook.js';
import { actAt, pastOf, sanitizePlay } from './FestivalScene.js';
import { canJoin, contestEnd, contestIndex, contestOver, gameKeyFor, pickHelped } from './Minigame.js';

export class MinigameSystem {
  constructor(game, world, { festivalScene, loyalty }, { attract = false } = {}) {
    this.game = game;
    this.state = game.state;
    this.events = game.events;
    this.world = world;
    this.festivalScene = festivalScene;
    this.loyalty = loyalty;
    this.attract = attract;
    this.session = null; // açık oyunun bağlamı; varken kasaba durur
    this.reserved = null; // yeri ayrılan şenliğin günü
    this.seen = 0; // davet en son çizildiğinden beri "ekranda" sayılacak kalan saniye
    this.held = 0; // davetin yarışmayı beklettiği gerçek saniye
    this.visible = 0; // davetin ekranda kaldığı gerçek saniye
    this.day = null;
    this.off = [
      game.events.on('ui:joinFestival', () => this.join()),
      game.events.on('ui:minigamePlayed', ({ play } = {}) => this.record(play)),
      game.events.on('ui:minigameClose', () => this.close()),
      game.events.on('festival:ended', () => (this.reserved = null)),
      game.events.on('festival:star', () => this.remember()),
    ];
  }

  destroy() {
    this.off.forEach((off) => off());
    this.session = null;
  }

  /** "Katıl" davetinin ekranda olduğunu arayüz haber verir (yalnızca o zaman beklenir). */
  noteInvite() {
    this.seen = MINIGAME.inviteSeenSeconds;
  }

  join() {
    if (this.attract || !canJoin(this.state)) return false;
    this.reserved = this.state.festivalScene.run.d;
    this.tryOpen();
    return true;
  }

  update(tick) {
    const shown = this.seen > 0;
    this.seen = Math.max(0, this.seen - tick.dtSeconds);
    if (this.attract) return;
    const run = this.state.festivalScene?.run;
    if (!run || !gameKeyFor(run.k)) {
      this.reserved = null;
      return;
    }
    if (this.day !== run.d) {
      this.day = run.d;
      this.held = 0;
      this.visible = 0;
    }
    if (shown && this.reserved !== run.d && tick.gameMinutes > 0) this.hold(run, tick);
    this.tryOpen();
  }

  /**
   * Davet ekranda ve yarışma başlamadı: bu hızda davet yeterince uzun görünmeyecekse toplanma biraz uzar. Gerekmiyorsa
   * şenliğe hiç dokunulmaz (uzayan toplanmada sakinler tezgâhtan daha çok alışveriş eder).
   */
  hold(run, tick) {
    if (this.held < MINIGAME.inviteHoldSeconds && actAt(run, this.state.totalMinutes).i < contestIndex(run.k)) {
      const left = ((contestEnd(run) - this.state.totalMinutes) * tick.dtSeconds) / tick.gameMinutes;
      if (this.visible + left < MINIGAME.inviteSeconds) {
        run.w = (run.w ?? 0) + tick.gameMinutes;
        this.held += tick.dtSeconds;
      }
    }
    this.visible += tick.dtSeconds;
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

  /** Yarışma kurulamadı (ör. oynayacak kimse yok): davet bu şenlikte bir daha görünmez. run.miss kayda yazılmaz. */
  miss() {
    this.reserved = null;
    if (this.state.festivalScene?.run) this.state.festivalScene.run.miss = true;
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

  /** Yarışma ilan edildi ve oyuncu da oynamıştı: birlikte oynayanlara küçük bir sadakat, günlüğe ve Yıllık'a bir satır. */
  remember() {
    const run = this.state.festivalScene?.run;
    if (this.attract || !run?.play) return;
    const family = familyOf(run.k);
    const after = afterOf(family, run.play);
    const person = (id) => {
      const c = this.world.getCharacter(id);
      return c ? { name: c.name, gen: genitive(c.name) } : null;
    };
    const helped = person(run.play.h) ?? person(run.play.w);
    const winner = person(run.play.w) ?? helped;
    if (!after || !helped) return;
    for (const id of playersOf(run.play)) {
      const c = this.world.getCharacter(id);
      if (c) this.loyalty?.adjust(c, MINIGAME.loyalty, 'minigame');
    }
    const text = (run.play.g ? after.journal : after.idle)(helped, winner);
    // Ertesi gün birlikte oynayanlar sohbette anar (haber birkaç günde kendiliğinden silinir)
    pushNews(this.state, { k: 'played', a: winner.name, p: playedKey(family, run.play), witnesses: playersOf(run.play) });
    this.events.emit('minigame:result', { title: after.title, text, icon: SCENE_STARS[family].icon });
  }

  close() {
    if (!this.session) return;
    this.session = null;
    this.reserved = null;
    this.events.emit('minigame:closed', {});
  }
}
