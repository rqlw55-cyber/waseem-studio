/**
 * محوّل المعاينة على Cloudflare: المنصة كاملة داخل كائن واحد (Durable Object) يحفظ بياناته في SQLite الخاص به.
 * المنطق كله من src/server/platform.ts بلا أي اختلاف عن خادم Node.
 * الصنف نفسه Room يعمل بوضعين: «صالة» للنسخة fakher-mix، و«مباراة تنس» لكل نسخة اسمها tennis:<id>.
 * مباراة التنس لا تنشئ منصة ولا جداول، ولا يصلها من الخارج إلا /ws/tennis/<id> بتذكرة موقعة.
 */
import { DurableObject } from 'cloudflare:workers';
import { Platform, type Conn } from '../../src/server/platform';
import { KINDS, type Kind, type Store } from '../../src/server/store';
import { TennisHost, type Spec } from '../../src/server/tennis';
import type { Over } from '../../src/shared/tennis/match';
import { ADMIN_HASH, ADMIN_PATH, ADMIN_USER } from './admin';
interface Env { ROOMS: DurableObjectNamespace; ASSETS: Fetcher }

class SqlStore implements Store {
  constructor(private sql: SqlStorage) { for (const k of KINDS) sql.exec(`create table if not exists ${k} (id text primary key, at integer not null, data text not null)`); }
  async load(k: Kind, since = 0) { return [...this.sql.exec(`select data from ${k} where at >= ? order by at`, since)].map((r) => JSON.parse(String(r.data))); }
  async put(k: Kind, id: string, d: unknown) { this.sql.exec(`insert into ${k} (id, at, data) values (?, ?, ?) on conflict (id) do update set data = excluded.data`, id, Date.now(), JSON.stringify(d)); }
  async del(k: Kind, id: string) { this.sql.exec(`delete from ${k} where id = ?`, id); }
}
export class Room extends DurableObject<Env> {
  private app!: Platform; private live = 0; private ready: Promise<void> | null = null; private host: TennisHost | null = null; private beat: ReturnType<typeof setInterval> | null = null; private timer: ReturnType<typeof setInterval> | null = null;
  constructor(ctx: DurableObjectState, env: Env) { super(ctx, env); }
  private hall() { return (this.ready ??= this.ctx.blockConcurrencyWhile(async () => { const { ctx } = this, live = (id: string) => this.env.ROOMS.get(this.env.ROOMS.idFromName(`tennis:${id}`)); this.app = new Platform(new SqlStore(ctx.storage.sql), { live: { open: async (s) => { await live(s.init.id).fetch('https://live/init', { method: 'POST', body: JSON.stringify(s) }); }, close: (id) => { ctx.waitUntil(live(id).fetch('https://live/close', { method: 'POST' }).then(() => {}, () => {})); } }, adminUser: ADMIN_USER, adminHash: ADMIN_HASH, preview: true, demoTables: 6, demoToken: (b, n) => `pv${b.slice(0, 3)}${n}k7m4x9` /* ثابت حتى تبقى بطاقات QR التجريبية صالحة. ليس سرًا: الدخول يحتاج كود الزيارة */ }); await this.app.init(); })); }
  /** الساعة تدور فقط وفيه متصلون، فلا استهلاك والمقهى مغلق. */
  private clock() { if (this.live && !this.timer) this.timer = setInterval(() => this.app.tick(), 150); if (!this.live && this.timer) { clearInterval(this.timer); this.timer = null; this.ctx.waitUntil(this.app.flush()); } }
  // ───── وضع المباراة
  private boot(s: Spec) {
    this.host = new TennisHost(s, { score: (score, stats) => { s.init.score = score; s.init.stats = stats; void this.ctx.storage.put('spec', s); void this.lobby().fetch('https://hall/live/score', { method: 'POST', body: JSON.stringify({ room: s.room, id: s.init.id, score, stats }) }).catch(() => {}); }, over: (o) => this.ctx.waitUntil(this.report(s, o)) });
    this.beat ??= setInterval(() => { this.host?.tick(); if (this.host?.over && Date.now() - this.host.endedAt > 60_000) this.shut(); }, 25);
  }
  private lobby() { return this.env.ROOMS.get(this.env.ROOMS.idFromName('fakher-mix')); }
  private async report(s: Spec, o: Over) { for (let i = 0; i < 6; i++) { try { const r = await this.lobby().fetch('https://hall/live/over', { method: 'POST', body: JSON.stringify({ room: s.room, id: s.init.id, over: o }) }); if (r.ok) { await this.ctx.storage.deleteAll(); return; } } catch { /* نعيد المحاولة */ } await new Promise((r) => setTimeout(r, 400 * 2 ** i)); } }
  private shut() { if (this.beat) clearInterval(this.beat); this.beat = null; this.host?.end(); this.host = null; void this.ctx.storage.deleteAll(); }
  /** تنبيه احتياطي: لو أُخلي الكائن وكلا اللاعبين غائب، نرجع نحسم المباراة. */
  override async alarm() { const s = this.host ? this.host.spec : await this.ctx.storage.get<Spec>('spec'); if (!s) return; if (!this.host) this.boot(s); if (!this.host!.over) await this.ctx.storage.setAlarm(Date.now() + 30_000); }
  private async match(req: Request, url: URL): Promise<Response> {
    if (url.hostname === 'live') { if (url.pathname === '/init') { const s = (await req.json()) as Spec; if (!this.host) { const old = await this.ctx.storage.get<Spec>('spec'); await this.ctx.storage.put('spec', old ?? s); if (!this.host) this.boot(old ?? s); await this.ctx.storage.setAlarm(Date.now() + 45_000); } return new Response('ok'); } if (this.host && !this.host.over) this.shut(); return new Response('ok'); }
    if (!this.host) { const s = await this.ctx.storage.get<Spec>('spec'); if (!s) return new Response('404', { status: 404 }); if (!this.host) this.boot(s); }
    const h = this.host!, [client, ws] = Object.values(new WebSocketPair()) as [WebSocket, WebSocket], early: string[] = []; ws.accept(); let ok = false; const c: Conn = { ip: '', send: (t) => ws.send(t), close: () => { setTimeout(() => { try { ws.close(1000); } catch { /* مغلق */ } }, 50); } };
    ws.addEventListener('message', (e) => { if (typeof e.data !== 'string') return; if (ok) h.message(c, e.data); else if (early.length < 20) early.push(e.data); }); ws.addEventListener('close', () => { h.closed(c); try { ws.close(); } catch { /* مغلق */ } }); ws.addEventListener('error', () => h.closed(c));
    this.ctx.waitUntil(h.attach(c, url.searchParams.get('ticket') ?? '').then((r) => { ok = r; if (r) early.forEach((t) => h.message(c, t)); })); return new Response(null, { status: 101, webSocket: client });
  }
  override async fetch(req: Request): Promise<Response> {
    const url = new URL(req.url); if (url.hostname === 'live' || url.pathname.startsWith('/ws/tennis/')) return this.match(req, url); await this.hall();
    if (url.hostname === 'hall') { const b = (await req.json()) as any; if (url.pathname === '/live/score') this.app.liveScore(b.room, b.id, b.score, b.stats); else this.app.liveOver(b.room, b.id, b.over); return new Response('ok'); }
    const ip = req.headers.get('cf-connecting-ip') ?? '';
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
    const { pathname: p, hostname } = new URL(req.url); if (hostname === 'live' || hostname === 'hall') return new Response('404', { status: 404 }); // عنوانان داخليان بين النسخ فقط
    const live = /^\/ws\/tennis\/([a-z0-9]{16})$/.exec(p); if (live) { const o = req.headers.get('origin'); if (req.headers.get('upgrade') !== 'websocket') return new Response('websocket', { status: 426 }); if (o && new URL(o).host !== new URL(req.url).host) return new Response('origin', { status: 403 }); return env.ROOMS.get(env.ROOMS.idFromName(`tennis:${live[1]}`)).fetch(req); }
    if (p === '/ws' || p.startsWith('/api/')) { if (p === '/ws' && req.headers.get('upgrade') !== 'websocket') return new Response('websocket', { status: 426 }); return env.ROOMS.get(env.ROOMS.idFromName('fakher-mix')).fetch(req); }
    if (req.method === 'GET' && !/\.\w+$/.test(p)) { const r = await env.ASSETS.fetch(new Request(new URL(p.replace(/\/$/, '') === `/${ADMIN_PATH}` ? `/${ADMIN_PATH}` : '/', req.url), { headers: req.headers })); const h = new Headers(r.headers); h.set('x-content-type-options', 'nosniff'); h.set('referrer-policy', 'no-referrer'); return new Response(r.body, { status: r.status, headers: h }); }
    return new Response('404', { status: 404 });
  },
} satisfies ExportedHandler<Env>;
