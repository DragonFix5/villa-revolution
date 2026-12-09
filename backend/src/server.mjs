import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { initSchema, seedIfEmpty } from './db.mjs';
import { loadEnvFile } from './midtrans.mjs';
import { handleApi } from './routes.mjs';

loadEnvFile();
initSchema();
seedIfEmpty();

const PORT = Number(process.env.PORT || 4100);
const HOST = process.env.HOST || '127.0.0.1';
const PUBLIC_DIR = path.resolve(process.env.VR_PUBLIC_DIR || path.join(process.cwd(), '..', 'web', 'public'));

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.apk': 'application/vnd.android.package-archive',
  '.zip': 'application/zip',
  '.pdf': 'application/pdf',
  '.txt': 'text/plain; charset=utf-8',
};

function serveStatic(req, res, pathname) {
  let rel = pathname === '/' ? '/index.html' : pathname;
  // Clean SPA routes: /v/<slug>, /villa/<slug>, /admin, /staff, /superadmin, /instay, /partner-join, /login
  const safePath = path.normalize(path.join(PUBLIC_DIR, decodeURIComponent(rel)));
  let filePath = safePath;
  if (!safePath.startsWith(PUBLIC_DIR) || !fs.existsSync(safePath) || fs.statSync(safePath).isDirectory()) {
    // Only fallback to index.html for non-asset navigation routes
    if (pathname.startsWith('/assets/') || pathname.startsWith('/downloads/')) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('Not found');
    }
    filePath = path.join(PUBLIC_DIR, 'index.html');
  }
  const ext = path.extname(filePath).toLowerCase();
  const mime = MIME[ext] || 'application/octet-stream';
  const stat = fs.statSync(filePath);
  const headers = {
    'Content-Type': mime,
    'Content-Length': stat.size,
    'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=3600',
  };
  if (ext === '.apk') {
    headers['Content-Disposition'] = `attachment; filename="${path.basename(filePath)}"`;
  }
  res.writeHead(200, headers);
  if (req.method === 'HEAD') return res.end();
  fs.createReadStream(filePath).pipe(res);
}

const server = http.createServer(async (req, res) => {
  const urlObj = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  if (urlObj.pathname.startsWith('/api/')) {
    return handleApi(req, res, urlObj);
  }
  return serveStatic(req, res, urlObj.pathname);
});

server.listen(PORT, HOST, () => {
  console.log(`[Villa Revolution API] listening on http://${HOST}:${PORT} | public=${PUBLIC_DIR}`);
});
