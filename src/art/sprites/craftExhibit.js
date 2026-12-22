// (47.3) Zanaat Sergisi (3x2 karo, 48x48): çizgili tenteli ahşap vitrin; iki rafta en çok 6 eser. Eserler kendi simgeleriyle çizilir.
import { getSprite, CharGrid } from '../PixelSprite.js';
import { iconRows } from '../ui/index.js';
import { MASTERPIECES } from '../../data/masterpieces.js';

const SLOT_X = [6, 19, 33];
const SHELF_Y = [23, 38]; // rafların üst çizgisi (eser bunun hemen üstünde durur)

function blit(g, rows, x, y) {
  rows.forEach((row, dy) => [...row].forEach((ch, dx) => ch !== '.' && g.set(x + dx, y + dy, ch)));
}

function buildRows(works) {
  const g = new CharGrid(48, 48);
  // arka pano ve gözler
  g.rect(3, 9, 42, 33, 'K').rect(4, 9, 40, 32, 'w');
  for (const y of SHELF_Y) for (const x of SLOT_X) g.rect(x - 1, y - 12, 11, 12, 'z').rect(x, y - 11, 9, 11, 's');
  // raflar
  for (const y of SHELF_Y) g.hline(4, 43, y, 'E').hline(4, 43, y + 1, 'X').hline(4, 43, y + 2, 'K');
  // direkler
  for (const x of [1, 43]) {
    g.rect(x, 8, 4, 36, 'K').rect(x + 1, 8, 2, 35, 'X').vline(x + 2, 8, 42, 'w');
  }
  // eserler ve altın künyeler
  works.slice(0, 6).forEach((type, i) => {
    const x = SLOT_X[i % 3];
    const y = SHELF_Y[Math.floor(i / 3)];
    const rows = iconRows(MASTERPIECES[type]?.icon);
    if (!rows) return;
    let bottom = rows.length;
    while (bottom > 0 && /^\.*$/.test(rows[bottom - 1])) bottom -= 1; // simgenin altı rafa otursun
    blit(g, rows.slice(0, bottom), x, y - bottom);
    g.hline(x + 3, x + 5, y + 1, 'P');
  });
  // taş taban
  g.rect(0, 42, 48, 6, 'K').rect(1, 43, 46, 4, 'r').hline(1, 46, 43, 'q').hline(1, 46, 46, 'R');
  for (const x of [10, 22, 35]) g.vline(x, 44, 46, 'R');
  // tente: kırmızı ve krem şeritler, dişli etek
  g.rect(0, 1, 48, 8, 'K').rect(2, 0, 44, 1, 'K');
  for (let x = 1; x < 47; x++) {
    const red = Math.floor((x - 1) / 5) % 2 === 0;
    g.vline(x, 1, 7, red ? 'C' : 'S').set(x, 1, red ? 'Z' : 'u').set(x, 7, red ? 'U' : 's');
    if ((x - 1) % 5 > 0 && (x - 1) % 5 < 4) g.set(x, 8, red ? 'U' : 's').set(x, 9, 'K');
  }
  return g.toRows();
}

export function getCraftExhibitSprite(works = []) {
  return getSprite(`building:craftExhibit:${works.slice(0, 6).join(',')}`, () => buildRows(works));
}
