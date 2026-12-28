// (50.0) Araçların dokunmatik kullanımı. ToolController'ın yanında durur; kurma, taşıma ve yıkma yine onun işlevleriyle yapılır.
//   - Topla, yol / zemin, çit, saksı, fidan: tek parmak fare sol tuşu gibi boyar.
//   - Yapı kurma ve taşıma: parmak yalnızca önizlemeyi yerleştirir; "Kur" / "Taşı" düğmesi onaylar, "Vazgeç" aracı bırakır.
//   - Yık: dokunulan yapı yalnızca işaretlenir, "Yık" düğmesi onaylar; sürükleme yol ve küçük süsleri kaldırır.
// Onay çubuğu (ui/components/TouchConfirm.js) 'touch:confirm' ile haber alır; düğmeleri 'ui:touchConfirm' / 'ui:touchCancel' yayınlar.
import { CONFIG } from '../config.js';
import { pointerMode } from '../core/PointerMode.js';
import { TOUCH_TEXT } from '../data/touch.js';
import { formatCost } from '../data/resources.js';

export class TouchTools {
  /** @param {import('./ToolController.js').ToolController} tools */
  constructor(tools) {
    this.tools = tools;
    this.input = tools.game.input.touch;
    this.tile = null; // önizlemenin (ya da işaretli yapının) karosu
    this.askId = null; // yıkım onayı bekleyen yapı
    this.sweep = null; // Yık sürüklemesinin ilk karosu: parmak başka karoya geçene dek hiçbir şey kaldırılmaz
    this.last = '';
    this.unsubscribers = [
      tools.events.on('ui:touchConfirm', () => this.confirm()),
      tools.events.on('ui:touchCancel', () => this.cancel()),
    ];
  }

  destroy() {
    this.unsubscribers.forEach((off) => off());
    this.tools.events.emit('touch:confirm', null);
  }

  /** Parmak haritayı mı kaydırır, araca mı gider? (TouchInput.policy) */
  get policy() {
    return this.tools.isActive ? 'tool' : 'pan';
  }

  /** Yapı kurma / taşıma: tek yer seçilir, düğmeyle onaylanır. */
  get placing() {
    const t = this.tools;
    return t.tool === 'build' && Boolean(t.buildType) && !t.isTileBuild() && !t.isBrushBuild();
  }

  reset() {
    this.tile = null;
    this.askId = null;
    this.sweep = null;
    this.input.takeEvents();
  }

  /** Karede bir kez, önizlemeden önce: parmak olaylarını araca uygular. Dönüş: aracın üzerinde olduğu karo. */
  update(hovered) {
    if (!pointerMode.touch) {
      // Fareye geçildi: parmakla başlayan sürükleme biter, bekleyen onay düşer
      if (this.input.phase === 'tool') {
        this.input.reset();
        this.tools.finishStroke();
      }
      if (this.askId !== null) this.tools.demolishArm = null;
      if (this.tile || this.input.queue.length) this.reset();
      return hovered;
    }
    const events = this.input.takeEvents();
    if (this.tools.isActive) for (const e of events) this.handle(e);
    return this.tile;
  }

  tileAt(e) {
    const { camera } = this.tools.game.scenes.current;
    const world = camera.screenToWorld(e.x, e.y);
    const tileX = Math.floor(world.x / CONFIG.TILE_SIZE);
    const tileY = Math.floor(world.y / CONFIG.TILE_SIZE);
    return this.tools.world.map.inBounds(tileX, tileY) ? { tileX, tileY } : null;
  }

  handle(e) {
    const { tools } = this;
    const tile = e.type === 'end' ? null : this.tileAt(e);
    if (this.placing) {
      if (!tile) return;
      this.tile = tile;
      if (tools.listOpen) tools.setListOpen(false); // yapı listesi önizlemeyi örtmesin
      return;
    }
    if (tools.tool === 'demolish') {
      this.handleDemolish(e, tile);
      return;
    }
    if (e.type === 'end') {
      tools.finishStroke();
      this.tile = null;
    } else if (tile) {
      if (tools.stroke) tools.continueStroke(tile);
      else tools.beginStroke(tile);
      if (e.type === 'tap') tools.finishStroke();
      else this.tile = tile;
    }
  }

  handleDemolish(e, tile) {
    const { tools } = this;
    if (e.type !== 'move') this.clearAsk();
    if (e.type === 'end') {
      tools.finishStroke();
      this.tile = null;
      this.sweep = null;
      return;
    }
    if (!tile) return;
    if (e.type === 'start') this.sweep = tile;
    else if (e.type === 'move') {
      if (tools.stroke) tools.continueStroke(tile);
      else if (!this.sweep || tile.tileX !== this.sweep.tileX || tile.tileY !== this.sweep.tileY) {
        tools.beginStroke(this.sweep ?? tile, { sweep: true });
        tools.continueStroke(tile);
      }
      this.tile = tile;
    } else if (this.buildingAt(tile)) {
      this.tile = tile;
      this.askId = this.buildingAt(tile).id;
      tools.demolishArm = { id: this.askId, until: Infinity }; // haritada kırmızı çerçeve
    } else {
      tools.beginStroke(tile);
      tools.finishStroke();
    }
  }

  /** Bu karoda yıkılabilecek yapı (toplama emri varsa önce emir iptal edilir: null). */
  buildingAt(tile) {
    const { construction, jobs } = this.tools;
    const job = jobs.jobAt(tile.tileX, tile.tileY);
    if (job && job.type !== 'build') return null;
    const check = construction.describeDemolish(tile.tileX, tile.tileY);
    return check.ok ? check.building ?? null : null;
  }

  clearAsk() {
    if (this.askId === null) return;
    this.askId = null;
    this.tile = null;
    this.tools.demolishArm = null;
  }

  /** "Kur" / "Taşı" / "Yık" düğmesi. */
  confirm() {
    const { tools, tile } = this;
    if (!tile) return;
    if (this.placing) {
      if (!tools.preview.ok) return;
      const anchor = tools.construction.anchorFor(tools.buildType, tile.tileX, tile.tileY);
      tools.roadArm = { key: tools.roadKey(anchor), until: Infinity }; // yol sökümü düğmede yazılıydı: ikinci dokunuş istenmez
      this.tile = null;
      tools.beginStroke(tile);
    } else if (this.askId !== null) {
      const same = this.buildingAt(tile)?.id === this.askId;
      if (same) {
        tools.beginStroke(tile); // demolishArm işaretli: yıkar
        tools.finishStroke();
      }
      this.clearAsk();
    }
  }

  /** "Vazgeç": kurma / taşımada aracı, yıkımda yalnızca işareti bırakır. */
  cancel() {
    if (this.askId !== null) this.clearAsk();
    else this.tools.setTool('select');
  }

  /** Önizlemeden sonra: onay çubuğunun içeriği (değiştiyse) yayınlanır. */
  publish() {
    const info = pointerMode.touch ? this.describe() : null;
    const key = info ? JSON.stringify(info) : '';
    if (key === this.last) return;
    this.last = key;
    this.tools.events.emit('touch:confirm', info);
  }

  describe() {
    const { tools } = this;
    if (this.placing) {
      if (tools.listOpen && !this.tile) return null; // önce listeden seçilir
      const moving = Boolean(tools.moving);
      const { ok, text, note, synergy, roads } = tools.preview;
      const label = moving ? TOUCH_TEXT.move : TOUCH_TEXT.place;
      if (!this.tile) return { kind: 'place', label, enabled: false, text: TOUCH_TEXT.pick, tone: 'info' };
      if (!ok) return { kind: 'place', label, enabled: false, text, tone: 'bad' };
      const withRoads = moving ? TOUCH_TEXT.moveRoads : TOUCH_TEXT.placeRoads;
      return { kind: 'place', label: roads?.length ? withRoads : label, enabled: true, text: [note, synergy].filter(Boolean).join(' · ') || TOUCH_TEXT.ready, tone: 'ok' };
    }
    if (this.askId === null) return null;
    const building = tools.world.getBuilding(this.askId);
    if (!building) return null;
    const refund = tools.construction.demolishRefund(building);
    const back = Object.keys(refund).length ? TOUCH_TEXT.refund(formatCost(refund)) : TOUCH_TEXT.noRefund;
    return { kind: 'demolish', label: TOUCH_TEXT.demolish, enabled: true, text: `${building.name} · ${back}`, tone: 'bad' };
  }
}
