import { createServer, type IncomingMessage } from 'node:http';
import { readFile } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import { extname, join, normalize } from 'node:path';
import { WebSocketServer } from 'ws';
import type { Conn, Platform } from './platform';

const env = process.env, DIST = join(import.meta.dirname, '../../dist');
/** مسار لوحة الإدارة. غيّره لعنوان لا يُخمَّن: ADMIN_PATH=idara-xxxx */
const ADMIN = `/${(env.ADMIN_PATH || 'admin').replace(/^\/+|\/+$/g, '')}`;
// لا يُقرأ عنوان العميل من الترويسات إلا خلف وكيل موثوق
const IPH = (env.CLIENT_IP_HEADER ?? '').toLowerCase(); // ترويسة يضبطها الوسيط نفسه، مثل cf-connecting-ip
const ipOf = (r: IncomingMessage) => (IPH && String(r.headers[IPH] ?? '').trim()) || (env.TRUST_PROXY === '1' && String(r.headers['x-forwarded-for'] ?? '').split(',').at(-1)?.trim()) || r.socket.remoteAddress?.replace(/^::ffff:/, '') || '';
const MIME: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.woff': 'font/woff', '.json': 'application/json', '.webmanifest': 'application/manifest+json' };
/** ملفات الواجهة المضغوطة: أسماؤها تتغير مع كل بناء، فتبقى في الذاكرة. */
const GZ = new Map<string, Buffer>();
export const HEADERS = { 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer', 'x-frame-options': 'DENY', 'permissions-policy': 'camera=(), microphone=(), geolocation=()', 'content-security-policy': "default-src 'self'; img-src 'self' data: blob:; font-src 'self' data:; style-src 'self' 'unsafe-inline'; connect-src 'self' ws: wss:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'" };

/** يشغّل المنصة على منفذ واحد: الواجهة وواجهة البرمجة و WebSocket. */
export function serve(app: Platform, port: number) {
  const server = createServer(async (req, res) => {
    const path = new URL(req.url ?? '/', 'http://x').pathname;
    if (path.startsWith('/api/')) {
      let raw = ''; for await (const c of req) { raw += c; if (raw.length > 1_500_000) { res.writeHead(413).end(); return; } }
      let body: any = null; try { body = raw ? JSON.parse(raw) : null; } catch { /* يُعامل كفارغ */ }
      const r = await app.handle({ method: req.method ?? 'GET', path, body, auth: req.headers.authorization ?? '', ip: ipOf(req) });
      res.writeHead(r.status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...HEADERS }).end(JSON.stringify(r.body)); return;
    }
    const f = normalize(decodeURIComponent(path)).replace(/^(\.\.[/\\])+/, ''), ext = extname(f);
    try { const data = await readFile(join(DIST, path.replace(/\/$/, '') === ADMIN ? 'admin.html' : f === '/admin.html' ? '404' : ext ? f : 'index.html')); const zip = f.startsWith('/assets/') && (ext === '.js' || ext === '.css') && /\bgzip\b/.test(String(req.headers['accept-encoding'] ?? '')); if (zip && !GZ.has(f)) GZ.set(f, gzipSync(data)); res.writeHead(200, { 'content-type': MIME[ext || '.html'] ?? 'application/octet-stream', 'cache-control': f.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache', ...(zip ? { 'content-encoding': 'gzip', vary: 'accept-encoding' } : {}), ...HEADERS }).end(zip ? GZ.get(f)! : data); }
    catch { res.writeHead(404, HEADERS).end('404'); }
  });
  const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 32_000, perMessageDeflate: { threshold: 1024 } });
  wss.on('connection', (ws, req) => {
    const o = req.headers.origin; if (o && new URL(o).host !== req.headers.host && env.NODE_ENV === 'production') { ws.close(); return; }
    const c: Conn = { ip: ipOf(req), send: (t) => ws.send(t), close: () => setTimeout(() => ws.close(), 50) }; let alive = true;
    ws.on('message', (d) => void app.message(c, d.toString())); ws.on('close', () => app.closed(c)); ws.on('error', () => {}); ws.on('pong', () => { alive = true; });
    const hb = setInterval(() => { if (!alive) { ws.terminate(); return; } alive = false; ws.ping(); }, 20_000); ws.on('close', () => clearInterval(hb));
  });
  const timer = setInterval(() => app.tick(), 150); server.on('close', () => clearInterval(timer));
  return server.listen(port, () => console.log(`فاخر مكس بلاي على http://localhost:${port}`));
}
