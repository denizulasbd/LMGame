// Tüm alt sistemleri bir araya getiren merkez. Sahneler buna "game" olarak erişir.
import { CONFIG } from '../config.js';
import { EventBus } from './EventBus.js';
import { GameLoop } from './GameLoop.js';
import { Input } from './Input.js';
import { SceneManager } from './SceneManager.js';
import { AssetLoader } from './AssetLoader.js';
import { SoundEngine } from './SoundEngine.js';
import { Renderer } from '../rendering/Renderer.js';
import { GameState } from '../state/GameState.js';
import { bindCalendar } from '../data/seasons.js';
import { UIManager } from '../ui/UIManager.js';
import { TabLock } from '../systems/TabLock.js';
import { safely, reportLoopError, setLoopErrorNotifier } from './Safety.js';

export class Game {
  constructor({ canvas, uiRoot }) {
    this.events = new EventBus();
    this.input = new Input(canvas, this.events);
    this.assets = new AssetLoader();
    this.sound = new SoundEngine({ storageKey: CONFIG.AUDIO_MUTE_KEY, volume: CONFIG.AUDIO_MASTER_VOLUME });
    this.renderer = new Renderer(canvas);
    this.scenes = new SceneManager();
    this.state = new GameState();
    bindCalendar(this.state); // (42.0) getSeason takvim kaymasını canlı durumdan okur (yükleme durumu yerinde değiştirir)
    this.ui = new UIManager(uiRoot, this);
    this.tabLock = new TabLock(this); // (48.1) iki sekme sahipliği ve devir koruması
    // (36.0, PERF-03) Oturumdaki ilk döngü / olay hatası oyuncuya bir kez sakin bir bildirimle gösterilir
    setLoopErrorNotifier(() => {
      this.events.emit('toast', {
        text: "Küçük bir hata oluştu, oyun sürüyor. Ayarlar'dan hata kaydını görebilirsin",
        tone: 'warn',
        icon: 'demolish',
      });
    });

    this.loop = new GameLoop({
      tickRate: CONFIG.TICK_RATE,
      update: (dt) => this.update(dt),
      render: (alpha) => this.render(alpha),
    });
  }

  start(sceneName, params = {}) {
    this.scenes.switchTo(sceneName, params);
    this.loop.start();
  }

  // (34.4) Sahne ya da arayüz hata fırlatsa da tuş durumu temizlenir ve ötekisi çalışır (döngü kilitlenmez)
  update(dt) {
    try {
      this.scenes.update(dt);
    } catch (error) {
      reportLoopError('sahne güncellemesi', error);
    } finally {
      this.input.endFrame();
    }
  }

  render(alpha) {
    safely('kare başlangıcı', () => this.renderer.beginFrame());
    safely('sahne çizimi', () => this.scenes.render(this.renderer, alpha));
    safely('arayüz çizimi', () => this.ui.render());
  }
}
