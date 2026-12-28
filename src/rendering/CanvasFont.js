// (49.0) Canvas yazı tipi: ctx.font metni ve yükleme sürümü. Yazı tipi yüklenmeden ölçülen genişlik yedek yazı tipine aittir; ölçümü
// önbelleğe alanlar canvasFontVersion()'ı da saklar ve sürüm değişince (yazı tipi yüklenince) yeniden ölçer.
import { CANVAS_FONT } from '../data/fonts.js';

let version = 0;

export const canvasFont = (px) => `${px}px '${CANVAS_FONT.family}', ${CANVAS_FONT.fallback}`;
export const canvasFontVersion = () => version;

if (typeof document !== 'undefined' && document.fonts?.load) {
  document.fonts.addEventListener?.('loadingdone', () => { version++; });
  document.fonts.load(canvasFont(CANVAS_FONT.labelPx), CANVAS_FONT.sample).then(() => { version++; }, () => { /* dosya yoksa yedek yazı tipi */ });
}
