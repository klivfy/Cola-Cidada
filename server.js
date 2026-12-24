// Servidor estático mínimo, sem dependências. Uso: npm run dev  (http://localhost:5173)
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('.', import.meta.url));
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.webmanifest': 'application/manifest+json',
  '.txt': 'text/plain; charset=utf-8',
};
const port = process.env.PORT || 5173;

createServer(async (req, res) => {
  let path;
  try {
    path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  } catch {
    // "%" solto ou sequência UTF-8 inválida: sem isto a exceção derruba o servidor inteiro (e a suíte e2e com ele).
    res.writeHead(400).end('Bad request');
    return;
  }
  const file = normalize(join(root, path === '/' ? 'index.html' : path === '/anuncio' ? 'anuncio.html' : path));
  if (!file.startsWith(root) || file.includes('node_modules')) { res.writeHead(403).end(); return; }
  try {
    const data = await readFile(file);
    const headers = { 'Content-Type': types[extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' };
    // O iframe do anúncio roda em origem opaca (sandbox sem allow-same-origin): módulos precisam de CORS.
    if (path === '/src/anuncio.js' || path === '/src/brand.js') headers['Access-Control-Allow-Origin'] = '*';
    res.writeHead(200, headers).end(data);
  } catch {
    res.writeHead(404).end('Not found');
  }
}).listen(port, () => console.log(`Monitor Cidadão em http://localhost:${port}`));
