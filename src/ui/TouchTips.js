// (50.0) Dokunmatikte ipucu: düğmeye uzun basınca, farede üstüne gelince çıkan bilginin aynısı görünür; parmak kalkınca kaybolur ve o basış
// düğmeyi çalıştırmaz. Dock düğmeleri dock ipucunu (.dock-tip), ötekiler özel ipucunu (.hover-tip) kullanır; ipucu metni olmayan öğe etkilenmez.
import { TOUCH } from '../data/touch.js';
import { isTouchPointer } from '../core/PointerMode.js';

const TIPPED = '.dock-btn, [data-htip="1"], [title]';
const SKIP = 'input, select, textarea, .scroll-arrow'; // basılı tutmanın kendi işi olanlar

export class TouchTips {
  constructor(root, { hoverTip, dock }) {
    this.hoverTip = hoverTip;
    this.dock = dock;
    this.press = null; // { id, at, x, y, node, timer, shown }
    this.swallow = false;
    root.addEventListener('pointerdown', (e) => this.down(e));
    window.addEventListener('pointermove', (e) => {
      if (this.press?.id === e.pointerId && Math.hypot(e.clientX - this.press.x, e.clientY - this.press.y) > TOUCH.slopPx) this.end();
    });
    window.addEventListener('pointerup', (e) => {
      if (this.press?.id !== e.pointerId) return;
      if (e.timeStamp - this.press.at < TOUCH.tipHoldMs) this.swallow = false; // sayfa takıldı ama basış kısaydı: düğme çalışır
      this.end();
    });
    window.addEventListener('pointercancel', () => this.end());
    window.addEventListener('blur', () => this.end());
    // Uzun basıştan sonra gelen tıklama düğmeye ulaşmaz
    window.addEventListener('click', (e) => {
      if (!this.swallow) return;
      this.swallow = false;
      e.preventDefault();
      e.stopPropagation();
    }, true);
    root.addEventListener('contextmenu', (e) => {
      if (e.pointerType !== 'mouse' && !e.target.closest?.('input, textarea')) e.preventDefault(); // telefonun kendi menüsü çıkmasın
    });
  }

  down(e) {
    this.end();
    this.swallow = false;
    if (!isTouchPointer(e) || e.target.closest?.(SKIP)) return;
    const node = e.target.closest?.(TIPPED);
    if (!node) return;
    this.press = { id: e.pointerId, at: e.timeStamp, x: e.clientX, y: e.clientY, node, shown: false, timer: setTimeout(() => this.show(), TOUCH.tipHoldMs) };
  }

  show() {
    const { node } = this.press;
    if (node.matches('.dock-btn')) this.dock.showTip(node);
    else if (!this.hoverTip.showText(node, node.dataset.tip || node.title)) return;
    this.press.shown = true;
    this.swallow = true;
  }

  end() {
    if (!this.press) return;
    clearTimeout(this.press.timer);
    if (this.press.shown) {
      this.dock.showTip(null);
      this.hoverTip.hide();
    }
    this.press = null;
  }
}
