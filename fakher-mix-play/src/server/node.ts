import { createServer, type IncomingMessage } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { WebSocketServer } from 'ws';
import { Platform, type Conn } from './platform';
import { MemoryStore, type Store } from './store';
import { PgStore } from './pg';

const env = process.env, PORT = Number(env.PORT ?? 3000), DIST = join(import.meta.dirname, '../../dist');
let store: Store;
if (env.DATABASE_URL) store = await new PgStore(env.DATABASE_URL).init();
else { console.warn('تنبيه: DATABASE_URL غير موجود، البيانات بالذاكرة وتضيع عند الإيقاف.'); store = new MemoryStore(); }
const app = new Platform(store, { adminPassword: env.ADMIN_PASSWORD, adminUser: env.ADMIN_USER, preview: env.PREVIEW !== '0', onAdminCreated: (u, p) => console.log(`\nحساب المدير (يظهر مرة واحدة)\n  المستخدم: ${u}\n  كلمة المرور: ${p}\n`) });
await app.init();

// لا يُقرأ عنوان العميل من الترويسات إلا خلف وكيل موثوق
const ipOf = (r: IncomingMessage) => (env.TRUST_PROXY === '1' && String(r.headers['x-forwarded-for'] ?? '').split(',').at(-1)?.trim()) || r.socket.remoteAddress?.replace(/^::ffff:/, '') || '';
const MIME: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.woff': 'font/woff', '.json': 'application/json', '.webmanifest': 'application/manifest+json' };
export const HEADERS = { 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer', 'x-frame-options': 'DENY', 'permissions-policy': 'camera=(), microphone=(), geolocation=()', 'content-security-policy': "default-src 'self'; img-src 'self' data: blob:; font-src 'self' data:; style-src 'self' 'unsafe-inline'; connect-src 'self' ws: wss:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'" };

const server = createServer(async (req, res) => {
  const path = new URL(req.url ?? '/', 'http://x').pathname;
  if (path.startsWith('/api/')) {
    let raw = ''; for await (const c of req) { raw += c; if (raw.length > 1_500_000) { res.writeHead(413).end(); return; } }
    let body: any = null; try { body = raw ? JSON.parse(raw) : null; } catch { /* يُعامل كفارغ */ }
    const r = await app.handle({ method: req.method ?? 'GET', path, body, auth: req.headers.authorization ?? '', ip: ipOf(req) });
    res.writeHead(r.status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...HEADERS }).end(JSON.stringify(r.body)); return;
  }
  const f = normalize(decodeURIComponent(path)).replace(/^(\.\.[/\\])+/, ''), ext = extname(f);
  try { const data = await readFile(join(DIST, ext ? f : 'index.html')); res.writeHead(200, { 'content-type': MIME[ext || '.html'] ?? 'application/octet-stream', 'cache-control': f.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache', ...HEADERS }).end(data); }
  catch { res.writeHead(404, HEADERS).end('404'); }
});
const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 32_000, perMessageDeflate: { threshold: 1024 } });
wss.on('connection', (ws, req) => {
  const o = req.headers.origin; if (o && new URL(o).host !== req.headers.host && env.NODE_ENV === 'production') { ws.close(); return; }
  const c: Conn = { ip: ipOf(req), send: (t) => ws.send(t), close: () => setTimeout(() => ws.close(), 50) }; let alive = true;
  ws.on('message', (d) => void app.message(c, d.toString())); ws.on('close', () => app.closed(c)); ws.on('error', () => {}); ws.on('pong', () => { alive = true; });
  const hb = setInterval(() => { if (!alive) { ws.terminate(); return; } alive = false; ws.ping(); }, 20_000); ws.on('close', () => clearInterval(hb));
});
setInterval(() => app.tick(), 150);
server.listen(PORT, () => console.log(`فاخر مكس بلاي على http://localhost:${PORT}`));
for (const s of ['SIGINT', 'SIGTERM'] as const) process.on(s, async () => { await app.flush(); await store.close?.(); process.exit(0); });
