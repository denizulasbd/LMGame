// (54.0) Perde dosyalarının ortak küçük yardımcıları.

/** Bakış yönü: hedefe giden fark (piksel) -> 'left' | 'right' | 'up' | 'down'. */
export const FACE = (dx, dy) => (Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up');
