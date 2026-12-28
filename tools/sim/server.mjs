// (54.1) Testlerin dosya sunucusu: kapı (gate.mjs) kendi içinde açar. tools/serve.py her dosya için yeni bağlantı açtığı ve tek çekirdekte
// kaldığı için dört iş yan yana sayfa açarken beklemeye neden oluyordu; bu sunucu bağlantıyı açık tutar ve değişmeyen dosyayı bellekten verir.
import fs from 'fs';
import http from 'http';
import path from 'path';

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.webmanifest': 'application/manifest+json', '.txt': 'text/plain; charset=utf-8', '.md': 'text/plain; charset=utf-8' };

/** Kökü boş bir kapıda sunar. Dönüş: { url, close }. */
export function serve(root) {
  const cache = new Map();
  const read = (file) => {
    const { mtimeMs, size } = fs.statSync(file);
    let entry = cache.get(file);
    if (!entry || entry.mtimeMs !== mtimeMs || entry.size !== size) cache.set(file, (entry = { mtimeMs, size, body: fs.readFileSync(file) }));
    return entry.body;
  };
  const server = http.createServer((req, res) => {
    let file = path.normalize(path.join(root, decodeURIComponent(req.url.split('?')[0])));
    try {
      if (file !== root && !file.startsWith(root + path.sep)) throw new Error('kök dışı');
      if (fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
      const body = read(file);
      res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] ?? 'application/octet-stream', 'Content-Length': body.length, 'Cache-Control': 'no-store' });
      res.end(req.method === 'HEAD' ? undefined : body);
    } catch {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end('yok');
    }
  });
  server.keepAliveTimeout = 30000;
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve({ url: `http://localhost:${server.address().port}`, close: () => { server.close(); server.closeAllConnections?.(); } })));
}
