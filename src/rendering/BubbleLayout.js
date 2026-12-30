// (53) Kalabalıkta söz baloncuklarının yeri: aynı anda en çok birkaç söz, birbirini örtmeyecek biçimde kayık dizilir. SAF çizim hesabıdır:
// sözün süresine ve oyun durumuna dokunmaz; yalnızca sözün son yerini hatırlar (s.slot, s.shown: titremesin). Kare başına nesne ayırmaz.
export const SPEECH_LIMIT = { wide: 5, narrow: 3, narrowBelow: 700 };
const GAP = 4;
const MAX_RECTS = 24;
// Denenen kaymalar: [genişliğin oranı, satır]; önce olduğu yer, sonra üst sıralar, sonra yanlar
const SHIFTS = [[0, 0], [0, 1], [-0.4, 0], [0.4, 0], [-0.4, 1], [0.4, 1], [0, 2], [-0.45, 2], [0.45, 2], [0, 3], [0, 4]];

export class BubbleLayout {
  constructor() {
    this.rects = new Float64Array(MAX_RECTS * 4);
    this.count = 0;
    this.shown = 0; // bu karede çizilen söz
    this.width = 0;
    this.height = 0;
    this.limit = SPEECH_LIMIT.wide;
    this.x = 0;
    this.y = 0;
  }

  begin(width, height) {
    this.count = 0;
    this.shown = 0;
    this.width = width;
    this.height = height;
    this.limit = width < SPEECH_LIMIT.narrowBelow ? SPEECH_LIMIT.narrow : SPEECH_LIMIT.wide;
  }

  /** Nokta ekranda mı (dışındakiler bütçe harcamaz). */
  onScreen(sx, sy) {
    return sx >= 0 && sy >= 0 && sx <= this.width && sy <= this.height + 24;
  }

  isFree(x, y, w, h) {
    const r = this.rects;
    for (let i = 0; i < this.count * 4; i += 4) if (x < r[i] + r[i + 2] + GAP && x + w + GAP > r[i] && y < r[i + 1] + r[i + 3] + GAP && y + h + GAP > r[i + 1]) return false;
    return true;
  }

  add(x, y, w, h) {
    if (this.count >= MAX_RECTS) return;
    const i = this.count++ * 4;
    this.rects[i] = x;
    this.rects[i + 1] = y;
    this.rects[i + 2] = w;
    this.rects[i + 3] = h;
  }

  /** Söze yer bulur: this.x / this.y yazılır, true döner; yer yoksa false (söz bu kare gizli kalır). cx: konuşanın ortası, y: olağan üst kenar. */
  place(speech, cx, y, w, h) {
    const last = speech.slot ?? 0;
    for (let k = -1; k < SHIFTS.length; k++) {
      const at = k < 0 ? last : k;
      if (k === last) continue;
      const [dx, dy] = SHIFTS[at];
      const px = Math.max(3, Math.min(this.width - w - 3, Math.round(cx - w / 2 + dx * w)));
      const py = Math.max(3, y - dy * (h + GAP + 1));
      if (!this.isFree(px, py, w, h)) continue;
      speech.slot = at;
      this.x = px;
      this.y = py;
      this.add(px, py, w, h);
      this.shown++;
      return true;
    }
    return false;
  }
}

/** Öncelik: 0 zaten görünen, 1 sahne sözü / başrol, 2 süren sohbet, 3 ötekiler (seçili sakin ve konuştuğu kişi hepsinden önce ayrı çizilir). */
export function speechRank(c, s) {
  if (s.shown) return 0;
  if (s.mahalle || s.scene || c.starCrown || c.gesture === 'lead') return 1;
  return s.talk ? 2 : 3;
}
