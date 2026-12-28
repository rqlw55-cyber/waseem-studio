/**
 * محوّل المعاينة على Cloudflare: المنصة كاملة داخل كائن واحد (Durable Object) يحفظ بياناته في SQLite الخاص به.
 * المنطق كله من src/server/platform.ts بلا أي اختلاف عن خادم Node.
 */
import { DurableObject } from 'cloudflare:workers';
import { Platform, type Conn } from '../../src/server/platform';
import { KINDS, type Kind, type Store } from '../../src/server/store';
import { ADMIN_HASH, ADMIN_PATH, ADMIN_USER } from './admin';
interface Env { ROOMS: DurableObjectNamespace; ASSETS: Fetcher }

class SqlStore implements Store {
  constructor(private sql: SqlStorage) { for (const k of KINDS) sql.exec(`create table if not exists ${k} (id text primary key, at integer not null, data text not null)`); }
  async load(k: Kind, since = 0) { return [...this.sql.exec(`select data from ${k} where at >= ? order by at`, since)].map((r) => JSON.parse(String(r.data))); }
  async put(k: Kind, id: string, d: unknown) { this.sql.exec(`insert into ${k} (id, at, data) values (?, ?, ?) on conflict (id) do update set data = excluded.data`, id, Date.now(), JSON.stringify(d)); }
  async del(k: Kind, id: string) { this.sql.exec(`delete from ${k} where id = ?`, id); }
}
export class Room extends DurableObject<Env> {
  private app: Platform; private live = 0; private timer: ReturnType<typeof setInterval> | null = null;
  constructor(ctx: DurableObjectState, env: Env) { super(ctx, env); this.app = new Platform(new SqlStore(ctx.storage.sql), { adminUser: ADMIN_USER, adminHash: ADMIN_HASH, preview: true, demoTables: 6, demoToken: (b, n) => `pv${b.slice(0, 3)}${n}k7m4x9` /* ثابت حتى تبقى بطاقات QR التجريبية صالحة. ليس سرًا: الدخول يحتاج كود الزيارة */ }); void ctx.blockConcurrencyWhile(() => this.app.init()); }
  /** الساعة تدور فقط وفيه متصلون، فلا استهلاك والمقهى مغلق. */
  private clock() { if (this.live && !this.timer) this.timer = setInterval(() => this.app.tick(), 150); if (!this.live && this.timer) { clearInterval(this.timer); this.timer = null; this.ctx.waitUntil(this.app.flush()); } }
  override async fetch(req: Request): Promise<Response> {
    const url = new URL(req.url), ip = req.headers.get('cf-connecting-ip') ?? '';
    if (url.pathname === '/ws') {
      const o = req.headers.get('origin'); if (o && new URL(o).host !== url.host) return new Response('origin', { status: 403 });
      const [client, ws] = Object.values(new WebSocketPair()) as [WebSocket, WebSocket]; ws.accept(); this.live++; this.clock(); let open = true;
      const conn: Conn = { ip, send: (t) => ws.send(t), close: () => { setTimeout(() => { try { ws.close(1000); } catch { /* مغلق */ } }, 50); } }, end = () => { if (!open) return; open = false; this.live--; this.app.closed(conn); this.clock(); };
      ws.addEventListener('message', (e) => { if (typeof e.data === 'string') void this.app.message(conn, e.data); }); ws.addEventListener('close', () => { end(); try { ws.close(); } catch { /* مغلق */ } }); ws.addEventListener('error', end);
      return new Response(null, { status: 101, webSocket: client });
    }
    if (Number(req.headers.get('content-length') ?? 0) > 1_500_000) return new Response(null, { status: 413 });
    const raw = req.method === 'POST' ? await req.text() : ''; if (raw.length > 1_500_000) return new Response(null, { status: 413 }); let body = null; try { body = raw ? JSON.parse(raw) : null; } catch { /* يُعامل كفارغ */ }
    const r = await this.app.handle({ method: req.method, path: url.pathname, body, auth: req.headers.get('x-admin') ?? req.headers.get('authorization') ?? '', ip });
    return Response.json(r.body, { status: r.status, headers: { 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer' } });
  }
}
export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const { pathname: p } = new URL(req.url);
    if (p === '/ws' || p.startsWith('/api/')) { if (p === '/ws' && req.headers.get('upgrade') !== 'websocket') return new Response('websocket', { status: 426 }); return env.ROOMS.get(env.ROOMS.idFromName('fakher-mix')).fetch(req); }
    if (req.method === 'GET' && !/\.\w+$/.test(p)) { const r = await env.ASSETS.fetch(new Request(new URL(p.replace(/\/$/, '') === `/${ADMIN_PATH}` ? `/${ADMIN_PATH}` : '/', req.url), { headers: req.headers })); const h = new Headers(r.headers); h.set('x-content-type-options', 'nosniff'); h.set('referrer-policy', 'no-referrer'); return new Response(r.body, { status: r.status, headers: h }); }
    return new Response('404', { status: 404 });
  },
} satisfies ExportedHandler<Env>;
