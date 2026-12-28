// (54.1) Şenlik tezgâhından bütün kasabaya alınan giysiler: bahar kurdelesi, hasır şapka, yaprak tacı, renkli atkı. Karakter karesine
// (12x18, characters.js) giysi, palto ve çantadan sonra işlenir; bu yüzden bütün hareketlerde ve yönlerde doğru yerde durur.
// Anahtar: 'tür:renk' (renk 0-2 ya da içine kapanıkların sade olanı 'p'). Çakışma kuralları:
//   kurdele : uzun ve topuz saçta saça, kısa saçta ya da meslek şapkası varken yakaya (papyon gibi) bağlanır
//   şapka   : o hafta meslek şapkasının yerini alır (iki şapka üst üste binmez) · taç: şapkanın kenarına da dolanır · atkı: boyunda
// Harfler: kişinin renklerini değiştiren rakamlar (0-8) ve arkadan görünümde saça çevrilen 'p' kullanılmaz.
const COLORS = {
  ribbon: { 0: ['o', 'U'], 1: ['P', 'O'], 2: ['i', 'n'], p: ['u', 'q'] },
  hat: { 0: ['o'], 1: ['B'], 2: ['v'], p: ['X'] },
  leaves: { 0: ['O', 'C', '9'], 1: ['P', 'O', 'v'], 2: ['o', 'U', 'O'], p: ['v', 'f', 'V'] },
  scarf: { 0: ['o', 'u'], 1: ['c', 'P'], 2: ['v', 'O'], p: ['q', 'r'] },
};
export const WEAR_KINDS = Object.keys(COLORS);

/** Bu giysi meslek şapkasının yerini alır mı? */
export const hidesHeadgear = (wear) => Boolean(wear?.startsWith('hat:'));

const LONG = new Set(['long', 'bun']);

/**
 * @param {string[][]} out kare (yerinde değiştirilir; yetişkin satır düzeni, çocukta da)
 * @param {'front'|'back'|'side'} view
 * @param {{ wear: string, child: boolean, hair: string, headgear: boolean }} info
 */
export function applyWear(out, view, { wear, child, hair, headgear }) {
  const [kind, tone] = wear.split(':');
  const colors = COLORS[kind]?.[tone];
  if (!colors) return;
  const [a, b = a, c = a] = colors;
  const set = (x, y, ch) => { if (out[y]?.[x] !== undefined) out[y][x] = ch; };
  const stamp = (rows, x, y) => rows.forEach((row, dy) => [...row].forEach((ch, dx) => { if (ch !== '.') set(x + dx, y + dy, ch === 'a' ? a : ch === 'b' ? b : ch === 'c' ? c : ch); }));
  const up = child ? 2 : 0; // çocukta ilk iki satır kesilir: baştaki her şey iki satır aşağıdan başlar
  if (kind === 'ribbon') {
    if (LONG.has(hair) && !headgear) {
      if (view === 'back') stamp(['Kaa..aaK', 'KabaabaK', 'Kaa..aaK', '..a..a..'], 2, 3);
      else if (view === 'side') stamp(['KaKaK', 'KabaK', 'KaKaK'], 0, Math.max(up, 2));
      else stamp(['aaKaa', 'aabaa', 'aaKaa'], 7, Math.max(up, 1));
      return;
    }
    if (view === 'back') { for (let x = 3; x < 9; x++) set(x, 10, a); set(5, 10, b); set(6, 10, b); return; }
    if (view === 'side') { stamp(['aba', 'a.a'], 6, 10); if (child) set(7, 13, a); return; }
    stamp(['aabbaa', 'a....a'], 3, 10);
    return;
  }
  if (kind === 'hat') {
    if (child) stamp(['...KKKKKK...', '..KPPPPPPK..', '..KaaaaaaK..', 'KPYPPPPPPYPK'], 0, 2);
    else stamp(['...KKKKKK...', '..KPPYPPPK..', '..KPPPPPPK..', '..KaaaaaaK..', 'KKPPPPPPPPKK', 'KPYPPYPPYPPK'], 0, 0);
    if (view !== 'side') set(3, child ? 4 : 3, 'y');
    return;
  }
  if (kind === 'leaves') {
    // Alnın üstünden dolanan yaprak sırası, üstünde üç ayrı yaprak ucu
    const y = child ? 3 : 2;
    stamp(['..KabcabcK..', '.KcabcabcaK.'], 0, y);
    if (!child) stamp(['..Ka..b..cK.', '...Ka.b.cK..'].slice(0, 1), 0, y - 1);
    if (view !== 'back') set(view === 'side' ? 9 : 5, y + 1, 'y'); // küçük bir palamut parıltısı
    return;
  }
  // Atkı: boyunda çizgili bant, ucu önde sarkar; yandan bakınca arkaya savrulur
  const neck = view === 'side' ? [4, 7] : [3, 8];
  for (let x = neck[0]; x <= neck[1]; x++) { set(x, 10, x % 2 ? a : b); if (view !== 'side' && x > 3 && x < 8) set(x, 9, x % 2 ? b : a); }
  if (view === 'side') { for (let x = 5; x < 8; x++) set(x, 9, x % 2 ? b : a); stamp(['aK', 'ba', '.b'], 2, 10); set(1, 10, 'K'); set(1, 11, 'K'); return; }
  const tail = view === 'back' ? 4 : 7;
  set(tail, 11, a); set(tail, 12, b);
  if (child) { set(tail, 13, a); }
}
