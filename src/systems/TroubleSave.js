// (57.1) Dert alanının kayıt temizliği (state.echoes.t). Echoes.js ile döngü olmasın diye ayrı dosyada.
import { TROUBLE as R, TROUBLES } from '../data/troubles.js';

const int = (v) => (Number.isInteger(v) ? v : null);

export function sanitizeTroubles(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const out = {};
  if (Number.isInteger(raw.n) && raw.n >= 1) out.n = raw.n;
  out.h = (Array.isArray(raw.h) ? raw.h : [])
    .filter((x) => Array.isArray(x) && TROUBLES[x[0]] && Number.isInteger(x[1]) && Number.isInteger(x[2]) && x[2] >= 1)
    .map(([k, id, d, id2]) => (Number.isInteger(id2) ? [k, id, d, id2] : [k, id, d])).slice(-R.perWindow - 1);
  const c = raw.c;
  // c: bekleyen dert. v: tamamlanan geliş, l: bugün gelişin günü (0: ertelendi, yine gelebilir)
  if (c && TROUBLES[c.k] && Number.isInteger(c.w) && Number.isInteger(c.d)) out.c = { k: c.k, w: c.w, w2: int(c.w2), d: c.d, v: c.v === 1 ? 1 : 0, l: Number.isInteger(c.l) ? c.l : 0 };
  return out.n || out.h.length || out.c ? out : null;
}
