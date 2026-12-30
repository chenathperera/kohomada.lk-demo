import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('.', import.meta.url));
const mime = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml' };
createServer(async (req, res) => {
  try {
    const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    const relative = pathname === '/' ? 'index.html' : pathname === '/kohomada-brand.png' ? 'public/kohomada-brand.png' : normalize(pathname.slice(1));
    const safe = relative.startsWith('..') ? 'index.html' : relative;
    const content = await readFile(join(root, safe));
    res.writeHead(200, { 'Content-Type': mime[extname(safe)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(content);
  } catch {
    const content = await readFile(join(root, 'index.html'));
    res.writeHead(200, { 'Content-Type': mime['.html'], 'Cache-Control': 'no-cache' });
    res.end(content);
  }
}).listen(4173, () => console.log('Kohomada.lk demo running at http://localhost:4173'));
