// (50.0) Dokunmatik harita girdisi: parmakları izler ve Input.js'in diline çevirir. Oyun kuralı içermez; aracın bir parmağı nasıl
// kullanacağını sahne söyler (policy): 'pan' haritayı kaydırır ve dokunuş seçer, 'tool' parmağı araca verir (scenes/TouchTools.js).
//   - İki parmak her zaman kaydırma ve yakınlaştırmadır. İkinci parmak değince başlamış sürükleme 'end' ile biter, henüz
//     başlamamışsa hiç başlamaz. Parmaklardan biri kalkınca kalan parmak yalnızca kaydırır.
//   - Kısa dokunuş: 'pan'da Input.pendingClick, 'tool'da { type: 'tap' }.
//   - Sürükleme: 'tool'da { type: 'start' | 'move' | 'end' } sırası; olaylar kareler arasında kuyrukta bekler, hiçbiri kaybolmaz.
//   - Uzun basma ('pan'): 'touch:hold' { x, y }, bitince 'touch:hold' null; o parmak seçim yapmaz.
import { TOUCH } from '../data/touch.js';
import { clamp } from '../utils/math.js';
import { isTouchPointer } from './PointerMode.js';

export class TouchInput {
  constructor(canvas, input, events = null) {
    this.canvas = canvas;
    this.input = input;
    this.events = events;
    this.policy = () => 'pan'; // sahne bağlar
    this.pointers = new Map(); // pointerId -> { x, y } (canvas pikseli)
    this.phase = 'idle'; // idle | pending (dokunuş mu, sürükleme mi belli değil) | pan | tool | hold | two
    this.queue = [];
    this.start = null;
    this.pinch = null; // { distance, ratio, x, y, base }
    this.holdTimer = 0;
    this.width = window.innerWidth;
    this.bind();
  }

  bind() {
    const { canvas } = this;
    const quiet = { passive: false };
    canvas.addEventListener('pointerdown', (e) => isTouchPointer(e) && this.down(e), quiet);
    window.addEventListener('pointermove', (e) => this.pointers.has(e.pointerId) && this.move(e));
    window.addEventListener('pointerup', (e) => this.pointers.has(e.pointerId) && this.up(e));
    window.addEventListener('pointercancel', (e) => this.pointers.has(e.pointerId) && this.reset());
    // Sahte fare olayları ve tarayıcının kendi hareketleri (kaydırma, çift dokunuşla büyütme) haritada hiç başlamasın
    for (const name of ['touchstart', 'touchmove', 'touchend']) canvas.addEventListener(name, (e) => e.cancelable && e.preventDefault(), quiet);
    document.addEventListener('gesturestart', (e) => e.preventDefault(), quiet); // iOS: sayfa kıstırmayla büyümesin
    window.addEventListener('orientationchange', () => this.reset());
    window.addEventListener('resize', () => {
      // Tarayıcı çubuğu yalnızca yüksekliği değiştirir; genişlik değiştiyse ekran dönmüştür
      if (window.innerWidth !== this.width) this.reset();
      this.width = window.innerWidth;
    });
  }

  get active() {
    return this.pointers.size > 0;
  }

  point(e) {
    const rect = this.canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  down(e) {
    e.preventDefault();
    if (document.activeElement instanceof HTMLElement && document.activeElement !== document.body) document.activeElement.blur(); // açık metin kutusu (kasaba adı) kapansın
    if (this.pointers.size >= 2) return; // üçüncü parmak sayılmaz
    this.input.dropMouse();
    const p = this.point(e);
    this.pointers.set(e.pointerId, p);
    if (this.pointers.size === 2) {
      this.beginTwo();
      return;
    }
    this.phase = 'pending';
    this.start = { ...p, at: e.timeStamp, policy: this.policy() }; // süreler olayın kendi saatinden: takılan sayfa kısa dokunuşu uzatmasın
    clearTimeout(this.holdTimer);
    if (this.start.policy === 'pan') this.holdTimer = setTimeout(() => this.beginHold(), TOUCH.holdMs);
  }

  move(e) {
    const p = this.pointers.get(e.pointerId);
    const next = this.point(e);
    if (this.phase === 'two') {
      p.x = next.x;
      p.y = next.y;
      this.moveTwo();
      return;
    }
    const dx = next.x - p.x;
    const dy = next.y - p.y;
    p.x = next.x;
    p.y = next.y;
    if (this.phase === 'pan') this.input.addDrag(dx, dy);
    else if (this.phase === 'tool') this.queue.push({ type: 'move', x: p.x, y: p.y });
    else this.maybeStart(p, e.timeStamp);
  }

  /** Dokunuş payını aşan parmak: 'pan'da ve uzun basmadan sonra harita kayar, 'tool'da araç sürüklemesi başlar. */
  maybeStart(p, now) {
    const s = this.start;
    if (!s || Math.hypot(p.x - s.x, p.y - s.y) <= TOUCH.slopPx) return;
    if (s.policy === 'pan') {
      this.endHold();
      this.phase = 'pan';
      this.input.addDrag(p.x - s.x, p.y - s.y); // harita parmağın altında kalsın
      return;
    }
    if (now - s.at < TOUCH.brushArmMs) return;
    this.phase = 'tool';
    this.queue.push({ type: 'start', x: s.x, y: s.y }, { type: 'move', x: p.x, y: p.y });
  }

  up(e) {
    this.move(e);
    this.pointers.delete(e.pointerId);
    const s = this.start;
    if (this.phase === 'hold' && e.timeStamp - s.at < TOUCH.holdMs) {
      this.endHold(); // zamanlayıcı geç işlenen parmak kalkışından önce davrandı: bu kısa bir dokunuştu
      this.phase = 'pending';
    }
    if (this.phase === 'two') {
      if (this.pinch) this.pinch.done = true; // son oran bir sonraki karede okunur
      this.phase = this.pointers.size ? 'pan' : 'idle';
      return;
    }
    if (this.phase === 'pending' && s) {
      const quick = Math.hypot(this.point(e).x - s.x, this.point(e).y - s.y) > TOUCH.slopPx; // brushArmMs dolmadan biten hızlı çizgi
      if (s.policy === 'pan') this.input.pendingClick = { x: s.x, y: s.y };
      else if (quick) this.queue.push({ type: 'start', x: s.x, y: s.y }, { type: 'move', ...this.point(e) }, { type: 'end' });
      else this.queue.push({ type: 'tap', x: s.x, y: s.y });
    } else if (this.phase === 'tool') this.queue.push({ type: 'end' });
    this.endHold();
    this.phase = 'idle';
    this.start = null;
  }

  beginTwo() {
    if (this.phase === 'tool') this.queue.push({ type: 'end' });
    this.endHold();
    this.start = null;
    this.phase = 'two';
    const m = this.middle();
    this.pinch = { ...m, from: m.distance, ratio: 1, base: null, panning: false };
  }

  moveTwo() {
    if (this.pointers.size < 2) return;
    const m = this.middle();
    const p = this.pinch;
    // Küçük titremeler kaydırma sayılmaz (sakin takibi yalnızca yakınlaştırırken bırakılmasın)
    if (!p.panning && Math.hypot(m.x - p.x, m.y - p.y) > TOUCH.slopPx) p.panning = true;
    if (p.panning) {
      this.input.addDrag(m.x - p.x, m.y - p.y);
      p.x = m.x;
      p.y = m.y;
    }
    p.ratio = m.distance / p.from;
  }

  middle() {
    const [a, b] = [...this.pointers.values()];
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, distance: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)) };
  }

  /**
   * Kıstırmanın istediği tam sayı yakınlık adımı ve sabit noktası: { steps, x, y } ya da null. Hedef, parmaklar değdiği andaki yakınlık ×
   * parmak aralığının oranıdır; sınırda (min / max) fazlası birikmez, ters yöne dönünce hemen tepki verir.
   */
  takeZoom(zoom, min, max) {
    const p = this.pinch;
    if (!p) return null;
    if (p.done) this.pinch = null;
    p.base ??= zoom;
    const target = clamp(p.base * p.ratio, min, max);
    p.base = target / p.ratio;
    if (Math.abs(target - zoom) < 0.5 + TOUCH.zoomHysteresis && target !== min && target !== max) return null;
    const steps = Math.round(target) - zoom;
    return steps ? { steps, x: p.x, y: p.y } : null;
  }

  beginHold() {
    if (this.phase !== 'pending') return;
    this.phase = 'hold';
    const { x, y } = this.start;
    this.input.pointAt(x, y);
    this.events?.emit('touch:hold', { x, y });
  }

  endHold() {
    clearTimeout(this.holdTimer);
    if (this.phase !== 'hold') return;
    this.input.mouse.inside = false;
    this.events?.emit('touch:hold', null);
  }

  /** Araca giden dokunuş ve sürükleme olayları (okununca boşalır). */
  takeEvents() {
    return this.queue.length ? this.queue.splice(0) : this.queue;
  }

  /** Bütün parmaklar bırakılmış sayılır (pointercancel, sekme değişimi, ekran döndürme): sürükleme biter, dokunuş işlenmez. */
  reset() {
    if (this.phase === 'tool') this.queue.push({ type: 'end' });
    this.endHold();
    this.pointers.clear();
    this.phase = 'idle';
    this.start = null;
    this.pinch = null;
  }

  drain() {
    this.queue.length = 0;
    this.pinch = null;
  }
}
