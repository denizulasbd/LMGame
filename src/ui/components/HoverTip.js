// (30.3) Özel ipucu bileşeni: üst çubuğun çipleri, Halkın Nabzı, kaynak sayaçları, nüfus ibareleri ve vergi düğmeleri yerel
// `title` yerine bunu kullanır. Fare üstüne gelince 300 ms sonra açılır, öğenin altında (sığmazsa üstünde) ekrandan taşmadan durur
// ve DOM'da olduğu için ekran görüntüsünde görünür. Görünüşü araç çubuğunun ipucuyla (.dock-tip) aynıdır; sınıfı ayrıdır (.hover-tip).
//
// adoptTip(el): öğenin `title` özelliğini data-tip'e yönlendirir. Böylece `el.title = metin` yazan eski kod ve `el.title` okuyan
// eski testler değişmeden çalışır, ama tarayıcının kendi ipucu çıkmaz. İlk satır ipucunun başlığı olarak kalın yazılır.
// Tek örnek: HoverTip.instance (UIManager serbest katmana ekler). Durum yazmaz, oyunu etkilemez.
import { el } from '../dom.js';
import { pointerMode, touchWords } from '../../core/PointerMode.js'; // (50.0)

export const TIP_DELAY_MS = 300;
const GAP = 8;

/** Öğenin `title` özelliğini özel ipucuna yönlendirir (data-tip). Öğeyi döndürür. */
export function adoptTip(node, text = null) {
  if (!node || node.dataset.htip === '1') {
    if (node && text !== null) node.title = text;
    return node;
  }
  const initial = text ?? node.getAttribute('title') ?? '';
  node.removeAttribute('title');
  node.dataset.htip = '1';
  Object.defineProperty(node, 'title', {
    configurable: true,
    get() {
      return this.dataset.tip ?? '';
    },
    set(v) {
      const t = v === null || v === undefined ? '' : String(v);
      if (this.dataset.tip === t) return;
      this.dataset.tip = t;
      HoverTip.instance?.refresh(this);
    },
  });
  node.title = initial;
  return node;
}

export class HoverTip {
  constructor() {
    HoverTip.instance = this;
    this.title = el('div', { className: 'hover-tip-title' });
    this.text = el('div', { className: 'hover-tip-text' });
    this.box = el('div', { className: 'hover-tip', hidden: true }, [this.title, this.text]);
    this.floating = [this.box]; // serbest katmanda (UIManager)
    this.target = null;
    this.timer = 0;
    document.addEventListener('mouseover', (e) => this.over(e.target));
    document.addEventListener('mousedown', () => this.hide());
    window.addEventListener('blur', () => this.hide());
  }

  over(node) {
    if (pointerMode.touch) return; // (50.0) dokunmatikte ipucu uzun basınca çıkar (ui/TouchTips.js)
    const t = node?.closest?.('[data-htip="1"]') ?? null;
    if (t === this.target) return;
    this.hide();
    if (!t) return;
    this.target = t;
    this.timer = setTimeout(() => this.show(t), TIP_DELAY_MS);
  }

  /** Hemen gösterir (testler ve klavye için de). */
  show(t) {
    clearTimeout(this.timer);
    this.target = t;
    const tip = touchWords(t?.dataset.tip ?? '');
    if (!t || !tip || !t.isConnected) {
      this.box.hidden = true;
      return;
    }
    this.fill(t, tip);
  }

  /** (50.0) Verilen metni öğenin yanında gösterir (dokunmatikte uzun basma). Dönüş: gösterilecek metin var mı? */
  showText(t, text) {
    const tip = touchWords(text ?? '');
    if (!tip || !t?.isConnected) return false;
    clearTimeout(this.timer);
    this.target = t;
    this.fill(t, tip);
    return true;
  }

  fill(t, tip) {
    const [first, ...rest] = tip.split('\n');
    this.title.textContent = first;
    this.text.textContent = rest.join('\n');
    this.text.hidden = rest.length === 0;
    this.box.hidden = false;
    this.place(t);
  }

  /** İpucu açıkken öğenin metni değişirse yerinde tazelenir. */
  refresh(t) {
    if (t === this.target && !this.box.hidden) this.show(t);
  }

  place(t) {
    const r = t.getBoundingClientRect();
    const w = this.box.offsetWidth;
    const h = this.box.offsetHeight;
    const area = this.box.parentElement.getBoundingClientRect(); // (50.0) çentik ve köşe payı düşülmüş ekran
    const x = Math.max(area.left + GAP, Math.min(r.left + r.width / 2 - w / 2, area.right - w - GAP));
    let y = r.bottom + GAP;
    if (y + h > area.bottom - GAP) y = Math.max(area.top + GAP, r.top - h - GAP);
    this.box.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
  }

  hide() {
    clearTimeout(this.timer);
    this.target = null;
    this.box.hidden = true;
  }

  get visible() {
    return !this.box.hidden;
  }
}
