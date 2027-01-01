// (57.1) Dert alanının kayıt temizliği (state.echoes.t). Echoes.js ile döngü olmasın diye ayrı dosyada.
import { TROUBLE as R, TROUBLES } from '../data/troubles.js';
import { HABIT, HABIT_KEYS } from '../data/troubleHabits.js';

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
  // f: süren alışkanlıklar { e, w, a (ilk gün), b (son gün), n?, l? (son yapılan gün), x?, y?, f? (yapı kimlikleri) }
  const f = (Array.isArray(raw.f) ? raw.f : []).filter((h) => h && HABIT_KEYS.includes(h.e) && Number.isInteger(h.w) && Number.isInteger(h.a) && Number.isInteger(h.b) && h.b >= h.a)
    .map((h) => {
      const o = { e: h.e, w: h.w, a: h.a, b: h.b };
      for (const k of ['n', 'l', 'y', 'f']) if (Number.isInteger(h[k])) o[k] = h[k];
      if (Number.isInteger(h.x)) o.x = h.x;
      else if (Array.isArray(h.x)) { const x = h.x.filter(Number.isInteger).slice(0, 2); if (x.length) o.x = x; }
      return o;
    }).slice(-HABIT.max);
  if (f.length) out.f = f;
  // y: "günlerdir yorgun" sayımı (Troubles.tiredSample)
  if (Number.isInteger(raw.y?.d) && Array.isArray(raw.y.m)) out.y = { d: raw.y.d, m: raw.y.m.filter((x) => Array.isArray(x) && x.length === 2 && x.every(Number.isInteger)).slice(0, R.tiredKeep) };
  return out.n || out.h.length || out.c || out.f || out.y ? out : null;
}
