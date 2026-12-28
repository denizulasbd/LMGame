// (54.3) "İzle" kipi: şenlik kartının düğmesine basılınca kamera sahnenin ortasına (çeşmeye değil, sakinlerin bulunduğu yere) yumuşakça
// kayar, sahneyi sığdıran yakınlığa geçer ve oyun 1x hıza iner. Perde değişince kamera yeni ortayı izler. Oyuncu kamerayı oynatırsa kamera
// bırakılır; hız şenlik bitince, oyuncu arada kendisi değiştirmediyse, eski değerine döner. Duraklatmaya dokunulmaz. Kayda girmez.
import { CONFIG } from '../config.js';
import { SCENE_RULES as R } from '../data/festivalScenes.js';

const T = CONFIG.TILE_SIZE;

export class FestivalWatch {
  /** @param {import('../core/Game.js').Game} game  @param {{ eye: () => ({ x: number, y: number } | null) }} scene */
  constructor(game, scene) {
    this.game = game;
    this.scene = scene;
    this.active = false; // kamera sahneyi izliyor
    this.speed = null; // { back: dönülecek hız } ya da null (hız bizde değil)
    this.zoomed = false;
    this.own = false; // hızı şu an biz değiştiriyoruz (kendi olayımızı oyuncununki sanmayalım)
    const on = (name, fn) => game.events.on(name, fn);
    this.unsubscribers = [
      on('ui:watchFestival', () => this.start()),
      on('camera:moved', () => this.release()),
      on('time:speedChanged', () => { if (!this.own) this.speed = null; }),
      on('time:setSpeed', () => { if (!this.own) this.speed = null; }), // oyuncu 1x'e kendisi bassa da artık onun seçimidir
      on('festival:ended', () => this.finish()),
    ];
  }

  destroy() {
    this.unsubscribers.forEach((off) => off());
  }

  start() {
    const { state } = this.game;
    if (!state.events.festival.active) return false;
    this.active = true;
    this.zoomed = false;
    const slow = CONFIG.TIME_SPEEDS[0];
    if (state.time.speed !== slow) {
      this.speed ??= { back: state.time.speed };
      this.setSpeed(slow);
    }
    return true;
  }

  /** Hızı değiştirir; duraklatmayı açmaz (TimeSystem.setSpeed açar, bu yüzden duraklıyken yalnızca değer yazılır). */
  setSpeed(speed) {
    const { state, events } = this.game;
    this.own = true;
    if (state.time.paused) {
      state.time.speed = speed;
      events.emit('time:speedChanged', speed);
    } else events.emit('time:setSpeed', speed);
    this.own = false;
  }

  release() {
    this.active = false;
  }

  finish() {
    this.active = false;
    const back = this.speed?.back;
    this.speed = null;
    if (back && this.game.state.time.speed === CONFIG.TIME_SPEEDS[0]) this.setSpeed(back);
  }

  /** Sahnenin penceresini (R.view karo) sığdıran tam sayı yakınlık. */
  zoomFor(renderer) {
    const [w, h] = R.view;
    const fit = Math.floor(Math.min(renderer.width / (w * T), renderer.height / (h * T)) + 0.15);
    return Math.max(CONFIG.MIN_ZOOM, Math.min(CONFIG.MAX_ZOOM - 1, fit));
  }

  /** Her karede: kamera sahnenin ortasına kayar. Dönüş: kamerayı oynattıysa true. */
  move(camera, renderer, dt) {
    if (!this.active) return false;
    const eye = this.scene.eye();
    if (!eye) return false;
    if (!this.zoomed) {
      this.zoomed = true;
      const zoom = this.zoomFor(renderer);
      if (camera.zoomAt(renderer.width / 2, renderer.height / 2, zoom)) this.game.events.emit('camera:zoom', camera.zoom);
    }
    const k = 1 - Math.exp(-dt * R.watchSmoothing);
    camera.x += (eye.x - renderer.width / camera.zoom / 2 - camera.x) * k;
    camera.y += (eye.y - 6 - renderer.height / camera.zoom / 2 - camera.y) * k;
    return true;
  }
}
