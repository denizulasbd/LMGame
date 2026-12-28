// (50.2) Ön yükleme listesi: src/main.js'ten başlayan içe aktarma ağacını okur, index.html'e <link rel="modulepreload"> satırları olarak yazar.
// Tarayıcı dosyaları basamak basamak keşfetmek yerine hepsini baştan ister. Derleme adımı değildir: oyun liste olmadan da çalışır.
//   node tools/preload.mjs           listeyi index.html'e yazar (dosya ekleyip çıkarınca çalıştır)
//   node tools/preload.mjs --check   yalnızca denetler; liste eskiyse çıkış kodu 1 (kapıda: tests/50.2-boot.mjs)
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { scanImports } from './sim/cycles.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const page = path.join(root, 'index.html');
const BLOCK = /( *)<!-- preload:start[^>]*-->[\s\S]*?<!-- preload:end -->/;

/** Oyunun açılışta istediği bütün modüller (göreli yol, en yakın basamak önce). */
export function moduleList(entry = 'src/main.js') {
  const graph = scanImports();
  const start = path.join(root, entry);
  const seen = new Set([start]);
  for (const file of seen) for (const dep of graph.get(file) ?? []) seen.add(dep);
  return [...seen].map((f) => path.relative(root, f).split(path.sep).join('/'));
}

export const listedModules = (html = fs.readFileSync(page, 'utf8')) => [...html.matchAll(/<link rel="modulepreload" href="([^"]+)"/g)].map((m) => m[1]);

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const html = fs.readFileSync(page, 'utf8');
  if (!BLOCK.test(html)) throw new Error('index.html içinde preload:start / preload:end işaretleri yok');
  const list = moduleList();
  const next = html.replace(BLOCK, (_, pad) => [`${pad}<!-- preload:start (elle düzenleme: node tools/preload.mjs) -->`, ...list.map((f) => `${pad}<link rel="modulepreload" href="${f}" />`), `${pad}<!-- preload:end -->`].join('\n'));
  if (process.argv.includes('--check')) {
    console.log(next === html ? `ön yükleme listesi güncel (${list.length} modül)` : 'ön yükleme listesi eski: node tools/preload.mjs çalıştır');
    process.exit(next === html ? 0 : 1);
  }
  fs.writeFileSync(page, next);
  console.log(`${list.length} modül index.html'e yazıldı`);
}
