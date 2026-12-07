// (40.5) Çok Günlü Hikâye Zincirleri sistemi (durum değiştirir).
// Sabah DILEMMA_SCHEDULE.hour'da (ya da başka bir karar penceresi kapandıktan sonra aynı gün) sıradaki bölümü
// DilemmaSystem üzerinden açar, seçimi kaydeder ve final bölümünde kalıcı Dünya İzi'ni yazar.
// Saf hesaplar src/systems/StoryArcs.js, sayılar ve metinler src/data/storyArcs.js içindedir.
import { STORY_ARCS, STORY_ARC_SCHEDULE, WORLD_TRACES, STORY_ARC_TEXT } from '../data/storyArcs.js';
import { DILEMMA_SCHEDULE } from '../data/dilemmas.js';
import { nextArc, chapterDue, routeTrace, arcChapterDef, emptyStoryArcs, pickArcVars } from './StoryArcs.js';

export class StoryArcSystem {
  /**
   * @param {import('../core/Game.js').Game} game
   * @param {{ dilemmas: import('./DilemmaSystem.js').DilemmaSystem }} services
   * @param {{ attract?: boolean }} [options]
   */
  constructor(game, { dilemmas }, { attract = false } = {}) {
    this.state = game.state;
    this.events = game.events;
    this._dilemmas = dilemmas;
    this.attract = attract;
    this.pendingOpen = false;
    this.unsubscribers = [
      game.events.on('time:hour', (hour) => {
        if (hour !== DILEMMA_SCHEDULE.hour) return;
        if (this.state.dilemma?.active) this.pendingOpen = true;
        else this.maybeOpen();
      }),
      game.events.on('storyArc:chosen', (payload) => this.onChosen(payload)),
    ];
  }

  get dilemmas() {
    return typeof this._dilemmas === 'function' ? this._dilemmas() : this._dilemmas;
  }

  destroy() {
    this.unsubscribers.forEach((off) => off());
  }

  update() {
    // Başka bir karar penceresi sabah saat 10:00'da açık idiyse, kapanır kapanmaz bekleyen bölüm açılır
    if (this.attract || !this.pendingOpen) return;
    if (this.state.dilemma?.active) return;
    this.pendingOpen = false;
    this.maybeOpen();
  }

  maybeOpen() {
    if (this.attract) return false;
    if (this.state.dilemma?.active) return false;

    const sa = this.state.storyArcs;
    if (sa?.current) {
      if (!chapterDue(this.state)) return false;
      return this.openCurrent();
    }

    const arcId = nextArc(this.state);
    if (!arcId) return false;
    const store = (this.state.storyArcs ??= emptyStoryArcs());
    const prev = store.done?.[arcId];
    const variant = prev ? (prev.runs ?? 1) : 0;
    const vars = variant >= 1 || arcId === 'generations' ? pickArcVars(this.state, arcId) : null;
    store.current = {
      id: arcId,
      chapter: 0,
      dueDay: this.state.time.day,
      choices: [],
      ...(variant >= 1 ? { variant } : {}),
      ...(vars ? { vars } : {}),
    };
    return this.openCurrent();
  }

  openCurrent() {
    const cur = this.state.storyArcs?.current;
    if (!cur || !this.dilemmas) return false;
    const arc = STORY_ARCS[cur.id];
    if (!arc) {
      this.state.storyArcs.current = null;
      return false;
    }
    const isFinal = cur.chapter >= STORY_ARC_SCHEDULE.totalChapters - 1;
    const traceId = isFinal ? routeTrace(cur.id, cur.choices) : null;
    const variant = cur.variant ?? 0;
    const vars = cur.vars ?? null;
    const def = arcChapterDef(cur.id, cur.chapter, traceId, variant, vars);
    if (!def) return false;
    if (!this.dilemmas.openArcChapter(cur.id, cur.chapter, traceId, variant, vars)) return false;
    this.events.emit('storyArc:chapter', { arcId: cur.id, arc, chapter: cur.chapter, traceId, variant, def });
    return true;
  }

  onChosen({ arcId, chapter, optionId, option, auto }) {
    const sa = this.state.storyArcs;
    if (!sa?.current || sa.current.id !== arcId || sa.current.chapter !== chapter) return;
    const arc = STORY_ARCS[arcId];
    if (!arc) return;

    if (chapter < STORY_ARC_SCHEDULE.totalChapters - 1) {
      sa.current.choices = [...sa.current.choices.slice(0, chapter), optionId];
      sa.current.chapter = chapter + 1;
      sa.current.dueDay = this.state.time.day + arc.chapterGaps[chapter];
      this.events.emit('toast', { text: `${auto ? 'Süre doldu: ' : ''}${option.result}`, tone: 'info', icon: arc.icon });
      return;
    }

    const prev = sa.done[arcId];
    const repeat = Boolean(prev);
    const variant = sa.current.variant ?? 0;
    const vars = sa.current.vars ?? null;
    const traceId = prev?.trace ?? routeTrace(arcId, sa.current.choices);
    const trace = WORLD_TRACES[traceId];
    const day = this.state.time.day;
    const choices = [...sa.current.choices];
    const runs = (prev ? (prev.runs ?? 1) : 0) + 1;
    sa.done[arcId] = { choices, trace: traceId, day, ...(runs > 1 ? { runs } : {}) };
    sa.current = null;
    sa.nextAllowedDay = day + STORY_ARC_SCHEDULE.cooldownDays;
    this.events.emit('storyArc:finished', { arcId, arc, choices, traceId, trace, day, auto, repeat, variant, result: option.result });
    this.events.emit('toast', {
      text: repeat ? STORY_ARC_TEXT.repeatToast(arc.title, vars?.hearth ?? 'kasaba') : STORY_ARC_TEXT.finishedToast(arc.title, trace.name, trace.effectText),
      tone: 'success',
      icon: repeat ? arc.icon : trace.icon,
    });
  }
}
