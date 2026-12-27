// (49.0) Üst çubuğun sığdırılması: içerik gerçekten ölçülür, sabit piksel eşiği yoktur. Sıra: tam görünüm -> kısa etiketler gizli
// (is-compact) -> mallar ve halk bölgesi ikinci satırda (is-stacked); ikinci satırda yer varsa etiketler geri gelir. Yerleşim CSS'te (ui.css, .hud.topbar).
// Ölçüm yalnızca pencere genişliği ya da içeriğin biçimi (hane sayısı, sözcükler, görünen öğeler) değişince yapılır.
import { TOPBAR_FIT } from '../data/topbar.js';

/** İçeriğin biçimi: rakamlar tek kalıba iner, böylece saat ve altın her değiştiğinde yeniden ölçülmez. */
function shapeOf(zones) {
  return zones.map((z) => z.textContent.replace(/\d/g, '0') + [...z.children].map((c) => (c.hidden ? '-' : '+')).join('')).join('|');
}

/** Bölge tek satırda, daralmadan kaç piksel ister? */
function naturalWidth(zone) {
  const kids = [...zone.children].map((c) => c.getBoundingClientRect().width).filter((w) => w > 0);
  const gap = Number.parseFloat(getComputedStyle(zone).columnGap) || 0;
  return kids.reduce((a, w) => a + w, 0) + Math.max(0, kids.length - 1) * gap;
}

export class TopbarFit {
  /** @param {HTMLElement} bar üst çubuk  @param {HTMLElement[]} zones bölgeler (kasaba, zaman, mallar ve halk) */
  constructor(bar, zones) {
    this.bar = bar;
    this.zones = zones;
    this.key = '';
    if (typeof document !== 'undefined') document.fonts?.addEventListener?.('loadingdone', () => { this.key = ''; });
  }

  update() {
    const width = this.bar.clientWidth;
    if (!width) return; // gizli (başlangıç ekranı, fotoğraf modu)
    const key = `${width}|${shapeOf(this.zones)}`;
    if (key === this.key) return;
    this.key = key;
    const { classList } = this.bar;
    classList.remove('is-compact', 'is-stacked');
    classList.add('is-measuring'); // "DURDU" rozetinin yeri de sayılır: duraklatınca çubuk zıplamasın
    if (!this.fits(width)) {
      classList.add('is-compact');
      if (!this.fits(width)) {
        classList.add('is-stacked');
        classList.remove('is-compact');
        if (!this.fits(width, this.zones.slice(-1))) classList.add('is-compact');
      }
    }
    classList.remove('is-measuring');
  }

  /** Verilen bölgeler tek satıra sığar mı? */
  fits(width, zones = this.zones) {
    const style = getComputedStyle(this.bar);
    const inner = width - Number.parseFloat(style.paddingLeft) - Number.parseFloat(style.paddingRight);
    const gaps = (Number.parseFloat(style.columnGap) || 0) * (zones.length - 1);
    return zones.reduce((a, z) => a + naturalWidth(z), 0) + gaps + TOPBAR_FIT.slackPx <= inner;
  }
}
