import { ENGINES, engineOf, playersOf } from '../engines';
import { RuleError, isInt, type Engine } from '../engines/types';
import { checkPassword, hashPassword, newSecret, randomId, randomRng, shortHash, sign, verify, visitCode } from './auth';
import { cleanText, hasAbuse, maskPrivate } from './filter';
import type { Admin, Ban, Branch, ChatMsg, Match, Player, Report, Room, Seat, Settings, Table, Tournament, TPlayer, Visit } from './model';
import type { Kind, Store } from './store';
import type { Spec, Ticket } from './tennis'; import { TICKET_MS } from './tennis';
import type { Over, Stats } from '../shared/tennis/match'; import type { Score } from '../shared/tennis/rules'; import { isSurface } from '../engines/tennis';

export interface Conn { send(text: string): void; close(): void; ip: string; pid?: string; bucket?: number; at?: number }
export interface Req { method: string; path: string; body: any; auth: string; ip: string }
export interface Res { status: number; body: any }
class Fail extends Error { constructor(msg: string, public status = 400, public code = '') { super(msg); } }
const need: (c: unknown, msg: string, status?: number, code?: string) => asserts c = (c, msg, status = 400, code = '') => { if (!c) throw new Fail(msg, status, code); };
const MIN = 60_000, HOUR = 60 * MIN, DAY = 24 * HOUR;
export const AVATARS = 12;
export const DEFAULT_BRAND: Settings['brand'] = {
  name: 'فاخر مكس', logo: '/brand/logo.webp', mark: '/brand/mark.webp', welcome: 'حيّاك في فاخر مكس. خلّ جلستك أحلى', tagline: 'بلاي',
  colors: { ground: '#090a0c', surface: '#202329', ink: '#ffffff', accent: '#d1fe17', support: '#b5394b' }, displayFont: 'Thmanyah Sans Black',
};
/** ألوان افتراضية سابقة: من لم يغيّرها من اللوحة ينتقل للوحة الجديدة تلقائيًا. */
const OLD_GROUNDS = ['#2b190e'], OLD_V2 = JSON.stringify({ ground: '#000000', surface: '#1c1e21', ink: '#ffffff', accent: '#d1fe17', support: '#ff005b' });
/** بداية اليوم بتوقيت الرياض. */
const riyadhDay = (t: number) => Math.floor((t + 3 * HOUR) / DAY) * DAY - 3 * HOUR;
export interface Options { adminUser?: string; adminHash?: string; adminPassword?: string; preview?: boolean; demoTables?: number; demoToken?: (branchId: string, n: number) => string; onAdminCreated?: (u: string, p: string) => void; /** مضيف مباريات التنس الحية */ live?: { open(s: Spec): void | Promise<void>; close(id: string): void } }

export class Platform {
  settings!: Settings;
  admins = new Map<string, Admin>(); branches = new Map<string, Branch>(); tables = new Map<string, Table>(); visits = new Map<string, Visit>();
  players = new Map<string, Player>(); rooms = new Map<string, Room>(); matches: Match[] = []; reports = new Map<string, Report>(); bans = new Map<string, Ban>(); tournaments = new Map<string, Tournament>();
  audit: { id: string; at: number; by: string; op: string; what: string }[] = [];
  private conns = new Map<string, Conn>(); private roomOf = new Map<string, string>(); private chat = new Map<string, ChatMsg[]>();
  private invites = new Map<string, { id: string; roomId: string; from: string; to: string; exp: number }>();
  private hits = new Map<string, { n: number; until: number }>(); private dirtyRooms = new Set<string>(); private lobbyDirty = new Set<string>(); private boardCache = new Map<string, any>();
  private lastSweep = 0; private lastLobby = 0; private lastSave = 0; private pending: Promise<unknown> = Promise.resolve();

  constructor(private store: Store, private opt: Options = {}) {}

  // ───────── التهيئة والحفظ ─────────
  async init() {
    const L = (k: Kind, since = 0) => this.store.load(k, since);
    const [st, ad, br, ta, vi, pl, ro, ma, re, ba, to] = await Promise.all([L('settings'), L('admins'), L('branches'), L('tables'), L('visits'), L('players'), L('rooms'), L('matches', Date.now() - 9 * DAY), L('reports'), L('bans'), L('tournaments')]);
    if (st[0]) { this.settings = st[0]; if (OLD_GROUNDS.includes(this.settings.brand.colors.ground)) { this.settings.brand.colors = { ...DEFAULT_BRAND.colors }; await this.store.put('settings', 'main', this.settings); } if (!this.settings.look) { if (this.settings.brand.displayFont === 'Tajawal') this.settings.brand.displayFont = DEFAULT_BRAND.displayFont; this.settings.look = 2; await this.store.put('settings', 'main', this.settings); }
      if (this.settings.look === 2) { const c = this.settings.brand.colors; if (JSON.stringify({ ground: c.ground, surface: c.surface, ink: c.ink, accent: c.accent, support: c.support }) === OLD_V2) this.settings.brand.colors = { ...DEFAULT_BRAND.colors }; this.settings.look = 3; await this.store.put('settings', 'main', this.settings); } }
    else {
      this.settings = { id: 'main', look: 3, secret: newSecret(), preview: this.opt.preview ?? true, brand: structuredClone(DEFAULT_BRAND), hidden: [], sessionMinutes: 120, branchChat: true, badWords: [], ads: [] };
      await this.store.put('settings', 'main', this.settings);
    }
    const fill = (m: Map<string, any>, rows: any[]) => rows.forEach((r) => m.set(r.id, r));
    fill(this.admins, ad); fill(this.branches, br); fill(this.tables, ta); fill(this.visits, vi); fill(this.players, pl); fill(this.rooms, ro); fill(this.reports, re); fill(this.bans, ba); fill(this.tournaments, to); this.matches = ma;
    if (!this.branches.size) for (const [id, name, menu] of [['buraydah', 'بريدة', 'fakhermix'], ['unayzah', 'عنيزة', 'fakhermix2']] as const) {
      this.save('branches', this.branches, { id, name, active: true, menuUrl: `https://${menu}.menus-sa.com/ar`, presence: 'code', ips: [] } satisfies Branch);
      for (let i = 1; i <= (this.opt.demoTables ?? 4); i++) { const t: Table = { id: randomId(8), branchId: id, name: `طاولة ${i}`, token: this.opt.demoToken?.(id, i) ?? randomId(14), active: true }; this.save('tables', this.tables, t); }
    }
    if (!this.admins.size) {
      const pw = this.opt.adminPassword ?? randomId(14), username = this.opt.adminUser ?? 'manager';
      this.save('admins', this.admins, { id: randomId(8), username, hash: this.opt.adminHash ?? (await hashPassword(pw)), role: 'manager', branchId: null, v: 1 } satisfies Admin);
      if (!this.opt.adminHash && !this.opt.adminPassword) this.opt.onAdminCreated?.(username, pw);
    }
    // استعادة المباريات بعد إعادة التشغيل: اللاعب يعود لمقعده فور اتصاله
    for (const r of this.rooms.values()) { r.seats.forEach((s) => s?.pid && this.roomOf.set(s.pid, r.id)); if (r.status === 'playing' && !engineOf(r.gameId)?.realtime) { r.deadline = Date.now() + 30_000; r.botAt = Date.now() + 1500; } r.emptyAt = Date.now(); }
    this.ensureDemo(); await this.flush();
  }
  private write(k: Kind, id: string, d: any | null) { const v = d && structuredClone(d); this.pending = this.pending.then(() => (v ? this.store.put(k, id, v) : this.store.del(k, id))).catch((e) => console.error('store', k, id, e)); }
  private save<T extends { id: string }>(k: Kind, m: Map<string, T>, o: T) { m.set(o.id, o); this.write(k, o.id, o); }
  private drop(k: Kind, m: Map<string, any>, id: string) { m.delete(id); this.write(k, id, null); }
  async flush() { for (const id of this.dirtyRooms) { const r = this.rooms.get(id); this.write('rooms', id, r ?? null); } this.dirtyRooms.clear(); await this.pending; }
  private ensureDemo() {
    if (!this.settings.preview) return; const now = Date.now();
    for (const t of this.tables.values()) if (t.active && this.branches.get(t.branchId)?.active && !this.openVisit(t.id)) this.openTable(t, 'معاينة', 12 * HOUR, now, true);
  }
  private openTable(t: Table, by: string, ms: number, now = Date.now(), demo = false): Visit {
    const old = this.openVisit(t.id); if (old) this.closeVisit(old);
    const v: Visit = { id: randomId(10), tableId: t.id, branchId: t.branchId, code: visitCode(), openedAt: now, expiresAt: now + ms, closedAt: 0, by, ...(demo ? { demo } : {}) };
    this.save('visits', this.visits, v); return v;
  }
  openVisit(tableId: string) { const n = Date.now(); for (const v of this.visits.values()) if (v.tableId === tableId && !v.closedAt && v.expiresAt > n) return v; return null; }
  private closeVisit(v: Visit, msg = 'انتهت جلسة الطاولة. شرّفتونا!') {
    v.closedAt = Date.now(); this.save('visits', this.visits, v);
    for (const p of [...this.players.values()]) if (p.visitId === v.id) this.kick(p.id, msg);
  }
  private kick(pid: string, msg: string) { const c = this.conns.get(pid); this.leave(pid); if (c) { this.raw(c, { t: 'ended', msg }); c.pid = undefined; this.conns.delete(pid); c.close(); } this.drop('players', this.players, pid); }
  private limit(key: string, max: number, ms: number) { const n = Date.now(), h = this.hits.get(key); if (!h || h.until < n) { this.hits.set(key, { n: 1, until: n + ms }); return true; } return ++h.n <= max; }

  // ───────── الصلاحية: تُفحص عند الاتصال وعند كل رسالة ─────────
  private authorized(p: Player): string {
    const v = this.visits.get(p.visitId), t = this.tables.get(p.tableId), b = this.branches.get(p.branchId);
    if (!v || v.closedAt || v.expiresAt <= Date.now()) return 'انتهت جلسة الطاولة. اطلب كودًا جديدًا من الموظف.';
    if (!t?.active || !b?.active) return 'الطاولة غير متاحة حاليًا.';
    if (this.banOf(p.uid)) return 'تم إيقاف مشاركتك من الإدارة.';
    return '';
  }
  private banOf(uid: string) { const n = Date.now(); for (const b of this.bans.values()) if (b.uid === uid && b.until > n) return b; return null; }
  private netOk(b: Branch, ip: string) { return b.presence !== 'code_ip' || b.ips.includes(ip); }

  // ───────── HTTP ─────────
  async handle(q: Req): Promise<Res> {
    try { return { status: 200, body: await this.route(q) }; }
    catch (e) { if (e instanceof Fail) return { status: e.status, body: { error: e.message, code: e.code } }; if (e instanceof RuleError) return { status: 400, body: { error: e.message } }; console.error(e); return { status: 500, body: { error: 'خطأ غير متوقع' } }; }
  }
  private async route({ method, path, body, auth, ip }: Req): Promise<any> {
    need(this.limit(`http:${ip}`, 600, MIN), 'طلبات كثيرة، انتظر شوي', 429);
    const s = this.settings;
    if (method === 'GET' && path === '/api/health') return { ok: true, rooms: this.rooms.size, online: this.conns.size };
    if (method === 'GET' && path === '/api/config') return { brand: s.brand, preview: s.preview, games: this.visibleGames(), avatars: AVATARS };
    if (method === 'GET' && path === '/api/demo') { need(s.preview, 'وضع المعاينة مغلق', 404); return { branches: [...this.branches.values()].filter((b) => b.active).map((b) => ({ id: b.id, name: b.name, tables: [...this.tables.values()].filter((t) => t.branchId === b.id && t.active && this.openVisit(t.id)?.demo).slice(0, 8).map((t) => ({ name: t.name, token: t.token, code: this.openVisit(t.id)?.code ?? '' })) })) }; }
    if (method === 'GET' && path.startsWith('/api/t/')) {
      need(this.limit(`t:${ip}`, 60, MIN), 'محاولات كثيرة', 429);
      const t = [...this.tables.values()].find((x) => x.token === path.slice(7) && x.active), b = t && this.branches.get(t.branchId); need(t && b?.active, 'هذا الرمز غير معروف. امسح رمز طاولتك من جديد.', 404);
      return { branch: b.name, table: t.name, open: !!this.openVisit(t.id), menuUrl: b.menuUrl };
    }
    if (method === 'POST' && path === '/api/join') return this.join(body, ip);
    if (method === 'POST' && path === '/api/admin/login') {
      const u = cleanText(body?.username, 40);
      need(this.limit(`al:${ip}`, 12, 15 * MIN) && this.limit(`au:${u}`, 12, 15 * MIN), 'محاولات كثيرة، جرّب بعد ربع ساعة', 429);
      const a = [...this.admins.values()].find((x) => x.username === u);
      const ok = await checkPassword(String(body?.password ?? '').slice(0, 200), a?.hash ?? 'AAAAAAAAAAAAAAAAAAAAAA:AAAA'); need(a && ok, 'اسم المستخدم أو كلمة المرور غير صحيحة', 401);
      return { token: await sign({ aid: a.id, v: a.v, exp: Date.now() + 10 * HOUR }, `${s.secret}:admin`), role: a.role };
    }
    if (path.startsWith('/api/admin/')) {
      const d = await verify<{ aid: string; v: number; exp: number }>(auth.replace(/^Bearer /, ''), `${s.secret}:admin`), a = d && this.admins.get(d.aid);
      need(a && a.v === d.v, 'سجّل الدخول من جديد', 401, 'auth');
      if (method === 'GET' && path === '/api/admin/state') return this.adminState(a);
      if (method === 'POST' && path === '/api/admin/do') return this.adminDo(a, body ?? {});
    }
    throw new Fail('غير موجود', 404);
  }
  private async join(b: any, ip: string) {
    const t = [...this.tables.values()].find((x) => x.token === b?.token && x.active), br = t && this.branches.get(t.branchId); need(t && br?.active, 'هذا الرمز غير معروف. امسح رمز طاولتك من جديد.', 404);
    const device = cleanText(b.device, 64); need(device.length >= 16, 'أعد تحميل الصفحة'); const uid = await shortHash(device, this.settings.secret);
    need(!this.banOf(uid), 'تم إيقاف مشاركتك من الإدارة.', 403);
    need(this.netOk(br, ip), 'اتصل بشبكة واي فاي الفرع ثم حاول مرة ثانية.', 403, 'net');
    const v = this.openVisit(t.id); need(v, 'الطاولة ما بعد انفتحت. اطلب كود الزيارة من الموظف.', 403, 'closed');
    need(this.limit(`code:${t.id}:${ip}`, 8, 10 * MIN) && this.limit(`code:${ip}`, 30, 10 * MIN), 'محاولات كثيرة، انتظر عشر دقائق', 429);
    need(String(b.code ?? '').replace(/[٠-٩]/g, (d: string) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))) === v.code, 'كود الزيارة غير صحيح', 403, 'code');
    this.hits.delete(`code:${t.id}:${ip}`);
    const nick = this.nick(b.nick, t.branchId, uid), avatar = isInt(b.avatar, 0, AVATARS - 1) ? b.avatar : 0;
    let p = [...this.players.values()].find((x) => x.uid === uid);
    if (p && p.visitId !== v.id) { this.kick(p.id, 'انتقلت إلى طاولة ثانية.'); p = undefined; }
    p = p ? { ...p, nick, avatar } : { id: randomId(12), uid, nick, avatar, visitId: v.id, tableId: t.id, branchId: t.branchId, createdAt: Date.now(), blocked: [], muteUntil: 0 };
    this.save('players', this.players, p); this.lobbyDirty.add(p.branchId);
    return { token: await sign({ pid: p.id, vid: v.id, exp: v.expiresAt }, this.settings.secret), expiresAt: v.expiresAt };
  }
  private nick(raw: unknown, branchId: string, uid: string) {
    let n = maskPrivate(cleanText(raw, 16)); need(n.length >= 2, 'اختر اسمًا من حرفين على الأقل'); need(!hasAbuse(n, this.settings.badWords) && !n.includes('['), 'اختر اسمًا ثانيًا مناسبًا للجميع');
    const taken = new Set([...this.players.values()].filter((p) => p.branchId === branchId && p.uid !== uid).map((p) => p.nick)); const base = n;
    for (let i = 2; taken.has(n); i++) n = `${base.slice(0, 13)} ${i}`; return n;
  }
  visibleGames() { return ENGINES.filter((e) => !this.settings.hidden.includes(e.id)).map((e) => e.id); }

  // ───────── WebSocket ─────────
  private raw(c: Conn, m: any) { try { c.send(JSON.stringify(m)); } catch { /* اتصال مغلق */ } }
  private to(pid: string, m: any) { const c = this.conns.get(pid); if (c) this.raw(c, m); }
  closed(c: Conn) {
    if (!c.pid || this.conns.get(c.pid) !== c) return; this.conns.delete(c.pid);
    const p = this.players.get(c.pid), r = this.rooms.get(this.roomOf.get(c.pid) ?? '');
    if (p) this.lobbyDirty.add(p.branchId);
    if (r) { if (!r.seats.some((s) => s?.pid && this.conns.has(s.pid))) r.emptyAt = Date.now(); if (r.status === 'playing' && this.eng(r).actors(r.state).some((i) => r.seats[i]?.pid === c.pid)) r.deadline = Math.min(r.deadline, Date.now() + 15_000); this.push(r); }
  }
  async message(c: Conn, text: string) {
    const now = Date.now(); c.bucket = Math.min(60, (c.bucket ?? 60) + ((now - (c.at ?? now)) / 1000) * 25) - 1; c.at = now;
    if (c.bucket < 0) { if (c.bucket < -200) c.close(); return; }
    let m: any; try { if (text.length > 16_000) return; m = JSON.parse(text); } catch { return; }
    if (!m || typeof m.t !== 'string') return;
    try {
      if (m.t === 'hello') { await this.hello(c, m.token); return; }
      const p = c.pid ? this.players.get(c.pid) : undefined; need(p, 'ادخل من رمز الطاولة', 401, 'auth');
      const bad = this.authorized(p); if (bad) { this.kick(p.id, bad); return; }
      this.on(p, m);
    } catch (e) { if (e instanceof Fail || e instanceof RuleError) this.raw(c, { t: 'err', msg: e.message, of: m.t }); else { console.error(e); this.raw(c, { t: 'err', msg: 'صار خطأ، جرّب مرة ثانية', of: m.t }); } }
  }
  private async hello(c: Conn, token: unknown) {
    const d = await verify<{ pid: string; vid: string; exp: number }>(token, this.settings.secret), p = d && this.players.get(d.pid);
    if (!p || p.visitId !== d.vid) { this.raw(c, { t: 'ended', msg: 'انتهت جلستك. امسح رمز الطاولة من جديد.' }); c.close(); return; }
    const bad = this.authorized(p) || (this.netOk(this.branches.get(p.branchId)!, c.ip) ? '' : 'اتصل بشبكة واي فاي الفرع ثم حاول مرة ثانية.');
    if (bad) { this.raw(c, { t: 'ended', msg: bad }); c.close(); return; }
    const old = this.conns.get(p.id); if (old && old !== c) { this.raw(old, { t: 'replaced' }); old.pid = undefined; old.close(); }
    c.pid = p.id; this.conns.set(p.id, c); const b = this.branches.get(p.branchId)!, t = this.tables.get(p.tableId)!;
    this.raw(c, { t: 'me', me: { id: p.id, nick: p.nick, avatar: p.avatar, table: t.name, tableId: t.id, branch: b.name, branchId: b.id, blocked: p.blocked, expiresAt: this.visits.get(p.visitId)!.expiresAt }, games: this.visibleGames(), menuUrl: b.menuUrl, branchChat: this.settings.branchChat, ads: this.settings.ads.filter((a) => a.on && a.branchId === b.id).map((a) => a.text), chat: this.chatFor(p, this.chat.get(p.branchId) ?? []) });
    this.lobbyDirty.add(p.branchId); this.raw(c, this.lobbyMsg(p)); const r = this.rooms.get(this.roomOf.get(p.id) ?? '');
    if (r) { r.emptyAt = 0; this.tourStart(r); this.push(r); } else this.raw(c, { t: 'room', room: null });
  }
  private chatFor(p: Player, l: ChatMsg[]) { return l.filter((m) => !p.blocked.includes(m.pid)); }
  /** ينتظر وحده في غرفة لم تبدأ: ما زال متاحًا للدعوة. */
  private alone(r: Room | undefined, pid: string) { return !!r && !r.tour && r.status === 'lobby' && r.seats.every((s) => !s?.pid || s.pid === pid); }
  private free(pid: string) { const r = this.rooms.get(this.roomOf.get(pid) ?? ''); return !r || this.alone(r, pid); }
  private waitsFor(pid: string) { const r = this.rooms.get(this.roomOf.get(pid) ?? ''); return r && this.alone(r, pid) ? r.gameId : ''; }
  private lobbyMsg(p: Player) {
    const on = [...this.conns.keys()].map((id) => this.players.get(id)).filter((x): x is Player => !!x && x.branchId === p.branchId);
    const open = [...this.rooms.values()].filter((r) => r.branchId === p.branchId && r.status === 'lobby' && !r.tour && (r.visibility === 'branch' || (r.visibility === 'table' && r.tableId === p.tableId)) && r.seats.some((s) => !s) && r.seats.some((s) => s?.pid && this.conns.has(s.pid)));
    const playing: Record<string, number> = {}; for (const x of on) { const r = this.rooms.get(this.roomOf.get(x.id) ?? ''); if (r) playing[r.gameId] = (playing[r.gameId] ?? 0) + 1; }
    return { t: 'lobby', online: on.length, playing, people: on.filter((x) => x.id !== p.id && !x.blocked.includes(p.id) && !p.blocked.includes(x.id)).slice(0, 80).map((x) => ({ id: x.id, nick: x.nick, avatar: x.avatar, table: this.tables.get(x.tableId)?.name ?? '', tableId: x.tableId, busy: !this.free(x.id), wait: this.waitsFor(x.id) })),
      rooms: open.slice(0, 30).map((r) => ({ code: r.code, gameId: r.gameId, variant: r.variant, host: r.seats.find((s) => s?.pid === r.hostId)?.nick ?? '', table: this.tables.get(r.tableId)?.name ?? '', taken: r.seats.filter(Boolean).length, size: r.seats.length })),
      board: this.board(p.branchId), tours: [...this.tournaments.values()].filter((x) => x.branchIds.includes(p.branchId) && (x.status !== 'done' && x.status !== 'cancelled' || (x.status === 'done' && x.createdAt > Date.now() - DAY))).map((x) => this.tourView(x)) };
  }
  board(branchId: string) {
    const k = branchId, c = this.boardCache.get(k); if (c && c.day === riyadhDay(Date.now())) return c.v;
    const day = riyadhDay(Date.now()), week = day - 6 * DAY;
    const agg = (from: number) => { const m = new Map<string, { nick: string; avatar: number; pts: number; wins: number }>(), t = new Map<string, number>(); for (const g of this.matches) if (g.at >= from) for (const x of g.players) if (x.branchId === branchId) { const e = m.get(x.uid) ?? { nick: '', avatar: 0, pts: 0, wins: 0 }; e.nick = x.nick; e.avatar = x.avatar; e.pts += x.points; e.wins += x.won ? 1 : 0; m.set(x.uid, e); t.set(x.tableId, (t.get(x.tableId) ?? 0) + x.points); } return { players: [...m.values()].sort((a, b) => b.pts - a.pts).slice(0, 20), tables: [...t].map(([id, pts]) => ({ name: this.tables.get(id)?.name ?? '', pts })).sort((a, b) => b.pts - a.pts).slice(0, 10) }; };
    const v = { day: agg(day), week: agg(week) }; this.boardCache.set(k, { day, v }); return v;
  }

  // ───────── أوامر اللاعب ─────────
  private on(p: Player, m: any) {
    const mine = this.rooms.get(this.roomOf.get(p.id) ?? '');
    switch (m.t) {
      case 'ping': this.to(p.id, { t: 'pong', at: m.at }); return;
      case 'create': { need(!mine, 'اطلع من غرفتك الحالية أولًا'); need(this.limit(`cr:${p.id}`, 15, MIN), 'هدّ اللعب شوي', 429); const r = this.create(p, m.game, m.variant, m.players, ['private', 'table', 'branch'].includes(m.visibility) ? m.visibility : 'private'); if (m.bots) this.fillBots(r); if (m.bots && !r.seats.includes(null)) this.start(r); this.push(r); return; }
      case 'quick': return this.quick(p, m, mine);
      case 'join': { const r = [...this.rooms.values()].find((x) => x.code === String(m.code ?? '').trim().toUpperCase()); need(this.limit(`jr:${p.id}`, 20, MIN), 'محاولات كثيرة', 429); need(r, 'ما لقينا غرفة بهذا الرمز'); if (mine === r) return this.push(r); need(!mine || this.alone(mine, p.id), 'اطلع من غرفتك الحالية أولًا'); this.enter(r, p); return; }
      case 'open': need(mine && mine.hostId === p.id && mine.status === 'lobby' && !mine.tour, 'المضيف فقط'); mine.visibility = 'branch'; this.push(mine); this.lobbyDirty.add(p.branchId); return;
      case 'leave': if (mine) this.leave(p.id); this.to(p.id, { t: 'room', room: null }); return;
      case 'bot': { need(mine && mine.hostId === p.id && mine.status !== 'playing' && !mine.tour, 'المضيف فقط يضيف الكمبيوتر'); need(this.eng(mine).bots, 'هذي اللعبة تحتاج لاعبين حقيقيين'); if (m.remove !== undefined) { if (mine.seats[m.remove]?.bot) mine.seats[m.remove] = null; } else if (m.all) this.fillBots(mine); else { const i = mine.seats.indexOf(null); need(i >= 0, 'الغرفة مكتملة'); mine.seats[i] = this.botSeat(mine); } this.push(mine); this.lobbyDirty.add(p.branchId); return; }
      case 'size': { need(mine && mine.hostId === p.id && mine.status !== 'playing' && !mine.tour, 'المضيف فقط'); const v = this.eng(mine).variants.find((x) => x.id === m.variant); need(v && v.players.includes(m.players), 'عدد غير متاح'); const s = mine.seats.filter((x): x is Seat => !!x), humans = s.filter((x) => !x.bot); need(humans.length <= m.players, 'عدد اللاعبين الموجودين أكبر'); mine.variant = v.id; mine.seats = [...humans, ...s.filter((x) => x.bot)].slice(0, m.players); while (mine.seats.length < m.players) mine.seats.push(null); mine.status = 'lobby'; mine.state = null; mine.result = null; this.push(mine); this.lobbyDirty.add(p.branchId); return; }
      case 'swap': { need(mine && mine.hostId === p.id && mine.status !== 'playing' && !mine.tour, 'المضيف فقط'); const n = mine.seats.length; need(isInt(m.a, 0, n - 1) && isInt(m.b, 0, n - 1), 'مقعد غير صحيح'); [mine.seats[m.a], mine.seats[m.b]] = [mine.seats[m.b]!, mine.seats[m.a]!]; this.push(mine); return; }
      case 'start': need(mine && mine.hostId === p.id && !mine.tour, 'المضيف يبدأ المباراة'); need(mine.status === 'lobby', 'المباراة بدأت'); need(!mine.seats.includes(null), 'انتظر اكتمال اللاعبين أو أضف الكمبيوتر'); this.start(mine); return;
      case 'again': { need(mine && mine.status === 'ended' && !mine.tour, 'المباراة ما انتهت'); if (!mine.again.includes(p.id)) mine.again.push(p.id); const hs = mine.seats.filter((s) => s?.pid && this.conns.has(s.pid)); if (hs.every((s) => mine.again.includes(s!.pid!))) { if (mine.seats.includes(null)) { mine.status = 'lobby'; mine.state = null; mine.result = null; mine.again = []; this.push(mine); } else this.start(mine); } else this.push(mine); this.lobbyDirty.add(p.branchId); return; }
      case 'act': { need(mine?.status === 'playing', 'المباراة غير شغالة'); need(m.game === undefined || m.game === mine.startedAt, 'مباراة قديمة'); const seat = mine.seats.findIndex((s) => s?.pid === p.id); if (this.stale(mine, p.id, m)) return this.pushTo(mine, p.id); if (this.eng(mine).realtime && mine.state.bot >= 0) need(Date.now() - mine.startedAt > Number(m.a?.played) * 2500, 'نتيجة غير صحيحة'); this.act(mine, seat, m.a); return; }
      case 'ticket': { need(mine?.status === 'playing' && this.eng(mine).realtime && mine.state.bot < 0, 'ما فيه مباراة جارية'); need(this.limit(`tk:${p.id}`, 60, MIN), 'محاولات كثيرة', 429); void this.ticket(p, mine, m).catch((e) => console.error('ticket', e)); return; }
      case 'aim': { // عرض تصويب صاحب الدور عند خصمه. لا يدخل في الحكم ولا يُحفظ، وغير الصحيح يُهمل بصمت
        const seat = mine ? mine.seats.findIndex((s) => s?.pid === p.id) : -1, a = m.a, num = (v: unknown, lo: number, hi: number) => typeof v === 'number' && v >= lo && v <= hi;
        if (!mine || mine.status !== 'playing' || (mine.gameId !== 'carrom' && mine.gameId !== 'pool') || m.game !== mine.startedAt || m.turn !== (mine.turn ?? 0) || !this.eng(mine).actors(mine.state).includes(seat) || !this.limit(`aim:${p.id}`, 40, 2000)) return;
        if (!a || !num(a.dx, -1.01, 1.01) || !num(a.dy, -1.01, 1.01) || !num(a.p, 0, 1) || !num(a.x, 0, 100) || !num(a.y, 0, 100)) return;
        const out = { t: 'aim', seat, game: mine.startedAt, turn: m.turn, a: { x: a.x, y: a.y, dx: a.dx, dy: a.dy, p: a.p } }; for (const s of mine.seats) if (s?.pid && s.pid !== p.id) this.to(s.pid, out); return; }
      case 'emote': { need(mine && isInt(m.e, 0, 7), 'تفاعل غير صحيح'); need(this.limit(`em:${p.id}`, 6, 10_000), 'شوي شوي'); const seat = mine.seats.findIndex((s) => s?.pid === p.id); this.cast(mine, { t: 'emote', seat, e: m.e }, p); return; }
      case 'invite': return this.invite(p, m, mine);
      case 'reply': { const i = this.invites.get(m.id), r = i && this.rooms.get(i.roomId); need(i && i.to === p.id && i.exp > Date.now() && r, 'انتهت الدعوة'); this.invites.delete(i.id); if (!m.yes) { this.to(i.from, { t: 'note', msg: `${p.nick} اعتذر عن التحدي` }); return; } this.enter(r, p); this.to(i.from, { t: 'note', msg: `${p.nick} قبل التحدي` }); return; }
      case 'chat': return this.say(p, m, mine);
      case 'block': { need(typeof m.id === 'string' && m.id !== p.id, 'لاعب غير صحيح'); p.blocked = m.on === false ? p.blocked.filter((x) => x !== m.id) : [...new Set([...p.blocked, m.id])].slice(-100); this.save('players', this.players, p); this.to(p.id, { t: 'blocked', blocked: p.blocked, chat: this.chatFor(p, this.chat.get(p.branchId) ?? []) }); this.raw(this.conns.get(p.id)!, this.lobbyMsg(p)); if (mine) this.push(mine); return; }
      case 'report': { const t = this.players.get(m.id); need(t && t.id !== p.id && (t.branchId === p.branchId || mine?.seats.some((s) => s?.pid === t.id)), 'اللاعب غير موجود'); need(this.limit(`rp:${p.uid}`, 6, 10 * MIN), 'وصلتنا بلاغاتك، شكرًا لك'); const msg = [...(mine?.chat ?? []), ...(this.chat.get(p.branchId) ?? [])].find((x) => x.id === m.msg && x.pid === t.id); this.save('reports', this.reports, { id: randomId(10), branchId: t.branchId, at: Date.now(), by: p.nick, target: t.id, targetNick: t.nick, targetUid: t.uid, text: msg?.text ?? '', reason: cleanText(m.reason, 80) || 'سلوك غير لائق', status: 'open' }); this.to(p.id, { t: 'note', msg: 'وصل بلاغك للإدارة' }); return; }
      case 'profile': { p.nick = this.nick(m.nick, p.branchId, p.uid); if (isInt(m.avatar, 0, AVATARS - 1)) p.avatar = m.avatar; this.save('players', this.players, p); if (mine) { const s = mine.seats.find((x) => x?.pid === p.id); if (s) { s.nick = p.nick; s.avatar = p.avatar; this.push(mine); } } this.to(p.id, { t: 'profile', nick: p.nick, avatar: p.avatar }); this.lobbyDirty.add(p.branchId); return; }
      case 'tour': return this.tourOn(p, m, mine);
      default: return;
    }
  }
  private say(p: Player, m: any, mine?: Room) {
    need(p.muteUntil < Date.now(), 'تم كتمك مؤقتًا من الإدارة'); need(this.limit(`ch:${p.id}`, 5, 10_000), 'رسائل كثيرة، انتظر ثواني');
    const text = maskPrivate(cleanText(m.text, 160)); need(text, 'اكتب رسالة'); need(!hasAbuse(text, this.settings.badWords), 'خلّ الكلام لطيف، ما أرسلنا رسالتك');
    const msg: ChatMsg = { id: randomId(8), pid: p.id, nick: p.nick, avatar: p.avatar, text, at: Date.now() };
    if (m.scope === 'room') {
      need(mine, 'ادخل غرفة أولًا'); if (mine.gameId === 'mafia' && mine.status === 'playing') { const i = mine.seats.findIndex((s) => s?.pid === p.id); need(mine.state.alive[i], 'المتفرج ما يتكلم'); need(mine.state.phase !== 'night', 'الكل نايم الحين'); }
      if (mine.gameId === 'draw' && mine.status === 'playing') need(mine.state.phase !== 'draw', 'اكتب تخمينك في خانة التخمين');
      mine.chat = [...mine.chat, msg].slice(-40); this.dirtyRooms.add(mine.id); this.cast(mine, { t: 'chat', scope: 'room', msg }, p);
    } else {
      need(this.settings.branchChat, 'دردشة الفرع مغلقة'); this.chat.set(p.branchId, [...(this.chat.get(p.branchId) ?? []), msg].slice(-60));
      for (const id of this.conns.keys()) { const q = this.players.get(id); if (q?.branchId === p.branchId && !q.blocked.includes(p.id)) this.to(id, { t: 'chat', scope: 'branch', msg }); }
    }
  }
  private cast(r: Room, m: any, from?: Player) { for (const s of r.seats) if (s?.pid && !(from && this.players.get(s.pid)?.blocked.includes(from.id))) this.to(s.pid, m); }
  private invite(p: Player, m: any, mine?: Room) {
    need(this.limit(`iv:${p.id}`, 10, MIN), 'دعوات كثيرة، انتظر دقيقة'); let r = mine;
    if (!r) { r = this.create(p, m.game, m.variant, m.players, 'private'); this.push(r); }
    need(r.status === 'lobby' && !r.tour && r.seats.includes(null), 'الغرفة مكتملة');
    const targets = [...this.conns.keys()].map((id) => this.players.get(id)!).filter((q) => q && q.id !== p.id && q.branchId === p.branchId && !q.blocked.includes(p.id) && !p.blocked.includes(q.id) && !r.seats.some((s) => s?.pid === q.id) && (m.table ? q.tableId === m.table : q.id === m.id));
    need(targets.length, m.table ? 'ما فيه أحد متصل من هذي الطاولة' : 'اللاعب غير متصل الآن');
    for (const q of targets) { const i = { id: randomId(8), roomId: r.id, from: p.id, to: q.id, exp: Date.now() + 60_000 }; this.invites.set(i.id, i); this.to(q.id, { t: 'invite', invite: { id: i.id, nick: p.nick, avatar: p.avatar, table: this.tables.get(p.tableId)?.name, gameId: r.gameId, exp: i.exp, toTable: !!m.table } }); }
    this.to(p.id, { t: 'note', msg: targets.length > 1 ? `أرسلنا التحدي لـ ${targets.length} لاعبين` : 'أرسلنا الدعوة' });
  }

  // ───────── الغرف ─────────
  private eng(r: Room): Engine { return engineOf(r.gameId)!; }
  private seat(p: Player | TPlayer): Seat { return { pid: 'pid' in p ? p.pid : p.id, nick: p.nick, avatar: p.avatar, bot: false, tableId: p.tableId, uid: p.uid }; }
  private botSeat(r: Room): Seat { const n = r.seats.filter((s) => s?.bot).length; return { pid: null, nick: n || r.seats.length > 2 ? `كمبيوتر ${n + 1}` : 'الكمبيوتر', avatar: -1, bot: true, tableId: '', uid: '' }; }
  private fillBots(r: Room) { need(this.eng(r).bots, 'هذي اللعبة تحتاج لاعبين حقيقيين'); for (let i = 0; i < r.seats.length; i++) if (!r.seats[i]) r.seats[i] = this.botSeat(r); }
  private create(p: Player | null, gameId: any, variant: any, players: any, visibility: Room['visibility'], branchId = p!.branchId): Room {
    const e = engineOf(String(gameId)); need(e && this.visibleGames().includes(e.id), 'اللعبة غير متاحة'); const v = e.variants.find((x) => x.id === variant) ?? e.variants[0]!; const n = v.players.includes(players) ? players : v.players[0]!;
    let code = ''; do code = randomId(4, 'ABCDEFGHJKLMNPRSTUVWXYZ'); while ([...this.rooms.values()].some((r) => r.code === code));
    const r: Room = { id: randomId(10), code, gameId: e.id, variant: v.id, branchId, hostId: p?.id ?? '', visibility, tableId: p?.tableId ?? '', seats: Array(n).fill(null), status: 'lobby', state: null, seq: 0, deadline: 0, phaseKey: '', botAt: 0, result: null, points: [], again: [], chat: [], quick: false, tour: null, createdAt: Date.now(), startedAt: 0, emptyAt: 0 };
    if (p) { r.seats[0] = this.seat(p); this.roomOf.set(p.id, r.id); } this.rooms.set(r.id, r); this.dirtyRooms.add(r.id); this.lobbyDirty.add(branchId); return r;
  }
  private enter(r: Room, p: Player) {
    need(r.branchId === p.branchId, 'هذي الغرفة في فرع ثاني. اللعب بين الفرعين في البطولات المشتركة فقط.', 403, 'branch');
    need(!r.tour, 'هذي غرفة بطولة'); // من معه الرمز أو الدعوة يدخل من أي طاولة في الفرع
    need(r.status !== 'playing', 'المباراة بدأت'); const host = this.players.get(r.hostId); need(!host?.blocked.includes(p.id), 'ما تقدر تدخل هذي الغرفة');
    const i = r.seats.indexOf(null); need(i >= 0, 'الغرفة مكتملة'); if (this.roomOf.has(p.id)) this.leave(p.id); r.seats[i] = this.seat(p); this.roomOf.set(p.id, r.id); r.emptyAt = 0; this.lobbyDirty.add(r.branchId);
    if (r.status === 'ended') { r.status = 'lobby'; r.state = null; r.result = null; r.again = []; }
    if (r.quick && !r.seats.includes(null)) this.start(r); else this.push(r);
  }
  private quick(p: Player, m: any, mine?: Room) {
    need(!mine, 'اطلع من غرفتك الحالية أولًا'); const e = engineOf(String(m.game)); need(e, 'اللعبة غير متاحة');
    const r = [...this.rooms.values()].find((x) => x.gameId === e.id && x.branchId === p.branchId && x.status === 'lobby' && (x.visibility === 'branch' || (x.visibility === 'table' && x.tableId === p.tableId)) && !x.tour && x.seats.includes(null) && x.seats.some((s) => s?.pid && this.conns.has(s.pid) && !this.players.get(s.pid)?.blocked.includes(p.id) && !p.blocked.includes(s.pid)) && (!m.variant || x.variant === m.variant));
    if (r) return this.enter(r, p); const n = this.create(p, m.game, m.variant, m.players, 'branch'); n.quick = true; this.push(n);
  }
  private leave(pid: string) {
    const r = this.rooms.get(this.roomOf.get(pid) ?? ''); this.roomOf.delete(pid); if (!r) return;
    const i = r.seats.findIndex((s) => s?.pid === pid), s = r.seats[i]; if (!s) return; this.lobbyDirty.add(r.branchId); r.again = r.again.filter((x) => x !== pid);
    if (r.status === 'playing') {
      const others = r.seats.filter((x, j) => j !== i && x?.pid && this.roomOf.get(x.pid) === r.id);
      if (r.seats.length === 2 && !r.seats[1 - i]!.bot) { this.finish(r, { winners: [1 - i], reason: `${s.nick} انسحب` }); }
      else { r.seats[i] = { ...s, pid: null, bot: true, nick: `${s.nick} (كمبيوتر)`, uid: '' }; r.botAt = Date.now() + 1200; if (!others.length) { this.close(r); return; } this.push(r); }
    }
    if (r.status !== 'playing') { r.seats[i] = null; if (r.tour) { this.tourLeft(r, pid); return; } }
    const h = r.seats.find((x) => x?.pid && this.roomOf.get(x.pid) === r.id); if (!h) { this.close(r); return; } if (r.hostId === pid) r.hostId = h.pid!; this.push(r);
  }
  private close(r: Room) { for (const s of r.seats) if (s?.pid && this.roomOf.get(s.pid) === r.id) { this.roomOf.delete(s.pid); this.to(s.pid, { t: 'room', room: null }); } this.rooms.delete(r.id); this.dirtyRooms.add(r.id); this.lobbyDirty.add(r.branchId); }
  private start(r: Room) { const e = this.eng(r); r.state = e.setup(r.seats.length, r.variant, randomRng); r.status = 'playing'; r.result = null; r.points = []; r.again = []; r.startedAt = Date.now(); r.seq = 0; r.turn = 1; r.phaseKey = ''; if (e.realtime) this.goLive(r); this.schedule(r); this.push(r); this.lobbyDirty.add(r.branchId); }
  // ───────── المباريات اللحظية (التنس) ─────────
  private goLive(r: Room) { const s = r.state, bot = r.seats.findIndex((x) => x?.bot); s.surface = this.settings.tennisSurface ?? 'night'; s.bot = bot; s.key = newSecret(); if (bot < 0) this.openLive(r); }
  private openLive(r: Room) { const s = r.state, seat = (i: number) => { const x = r.seats[i]!; return { nick: x.nick, avatar: x.avatar, table: this.tables.get(x.tableId)?.name ?? '', bot: -1, kit: i ? 1 : 0, skin: (x.avatar % 3) + (i ? 1 : 0) }; }; return this.opt.live?.open({ room: r.id, startedAt: r.startedAt, key: s.key, pids: [r.seats[0]!.pid!, r.seats[1]!.pid!], init: { id: s.id, seed: s.seed, mode: s.mode, surface: s.surface, seats: [seat(0), seat(1)], score: s.score, stats: s.stats } }); }
  /** تذكرة 60 ثانية تربط اللاعب بمقعده في مباراته الحالية. */
  private async ticket(p: Player, r: Room, m: any) { const seat = r.seats.findIndex((x) => x?.pid === p.id), s = r.state; await this.openLive(r); const t = await sign({ mid: s.id, seat, pid: p.id, at: r.startedAt, exp: Date.now() + TICKET_MS, kit: isInt(m.kit, 0, 3) ? m.kit : seat, skin: isInt(m.skin, 0, 4) ? m.skin : 1 } satisfies Ticket, s.key); this.to(p.id, { t: 'ticket', id: s.id, ticket: t }); }
  liveScore(room: string, id: string, score: Score, stats: [Stats, Stats]) { const r = this.rooms.get(room); if (r?.status !== 'playing' || r.state?.id !== id) return; r.state.score = score; r.state.stats = structuredClone(stats); this.dirtyRooms.add(r.id); }
  /** النتيجة تصل من مضيف المباراة فقط، ثم تمر بنفس منطق النقاط والترتيب والبطولات. */
  liveOver(room: string, id: string, o: Over) { const r = this.rooms.get(room); if (r?.status !== 'playing' || r.state?.id !== id || r.state.over) return false; r.state.over = o; r.state.score = o.score; r.seq++; const res = this.eng(r).result(r.state)!; if (o.why === 'left' && o.winner >= 0) res.reason = `${r.seats[1 - o.winner]?.nick ?? 'الخصم'} انسحب`; this.finish(r, res); return true; }
  private lastN = new Map<string, number>();
  /** حركة مكررة أو مبنية على حالة قديمة (ضغطة مزدوجة، شبكة متأخرة): نتجاهلها ونعيد الحالة المعتمدة. */
  private stale(r: Room, pid: string, m: any): boolean {
    const k = `${pid}:${r.id}`;
    if (typeof m.n === 'number') { if (m.n <= (this.lastN.get(k) ?? 0)) return true; this.lastN.set(k, m.n); if (this.lastN.size > 5000) this.lastN.delete(this.lastN.keys().next().value!); }
    if (this.eng(r).timeout) return false; // ألعاب الإجابات المتزامنة: كل لاعب مستقل عن حركة غيره
    return (typeof m.turn === 'number' && m.turn !== (r.turn ?? 0)) || (typeof m.v === 'number' && m.v !== r.seq);
  }
  private act(r: Room, seat: number, a: any) {
    const e = this.eng(r); need(seat >= 0, 'لست في المباراة'); need(e.actors(r.state).includes(seat), 'مو دورك'); need(a && typeof a === 'object', 'حركة غير صحيحة');
    const was = String(e.actors(r.state)); r.state = e.apply(structuredClone(r.state), seat, a, randomRng); r.seq++; if (String(e.actors(r.state)) !== was) r.turn = (r.turn ?? 0) + 1;
    if (r.gameId === 'draw' && a.k === 'guess') { const l = r.state.log.at(-1); if (!l.ok) l.text = hasAbuse(l.text, this.settings.badWords) ? '•••' : maskPrivate(l.text); }
    this.after(r, e.isDelta?.(a) ? { seat, a } : undefined);
  }
  private after(r: Room, delta?: { seat: number; a: any }) {
    const res = this.eng(r).result(r.state); this.dirtyRooms.add(r.id); if (res) { this.finish(r, res); return; }
    this.schedule(r); if (delta) this.cast(r, { t: 'delta', seq: r.seq, ...delta }); else this.push(r);
  }
  private schedule(r: Room) {
    if (this.eng(r).realtime) { r.deadline = r.botAt = 0; return; }
    const e = this.eng(r), s = r.state, now = Date.now(), pause = e.pause?.(s) ?? 0, k = e.timeout ? `${s.phase}|${s.at}|${s.day}` : String(r.seq);
    if (k !== r.phaseKey || !r.deadline) { r.phaseKey = k; r.deadline = now + pause + e.turnMs(s); }
    r.botAt = now + pause + 700 + randomRng() * 700;
    if (!e.timeout) { const a = e.actors(s)[0], p = a === undefined ? null : r.seats[a]?.pid; if (p && !this.conns.has(p)) r.deadline = Math.min(r.deadline, now + pause + 15_000); }
  }
  private finish(r: Room, res: NonNullable<Room['result']>) {
    r.status = 'ended'; r.result = res; r.deadline = 0; const now = Date.now(), vsBot = r.seats.some((s) => s?.bot), day = riyadhDay(now);
    r.points = r.seats.map((s, i) => {
      if (!s?.pid) return 0; const won = res.winners.includes(i); if (!vsBot) return res.draw ? (this.eng(r).realtime ? 0 : 5) : won ? 10 : 2; if (this.eng(r).realtime) return 0; /* نتيجة الكمبيوتر تأتي من الجوال، فلا نقاط عليها */ if (!won) return 0;
      const got = this.matches.filter((m) => m.vsBot && m.at >= day).reduce((t, m) => t + (m.players.find((x) => x.uid === s.uid)?.points ?? 0), 0); return got >= 20 ? 0 : 2; // سقف يومي يمنع تجميع النقاط ضد الكمبيوتر
    });
    const m: Match = { id: randomId(12), gameId: r.gameId, branchId: r.branchId, at: now, ms: now - r.startedAt, vsBot, players: r.seats.flatMap((s, i) => (s?.pid ? [{ uid: s.uid, nick: s.nick, avatar: s.avatar, tableId: s.tableId, branchId: this.tables.get(s.tableId)?.branchId ?? r.branchId, points: r.points[i]!, won: res.winners.includes(i) }] : [])) };
    if (this.eng(r).realtime && r.state?.id) this.opt.live?.close(r.state.id);
    this.matches.push(m); this.write('matches', m.id, m); this.boardCache.clear(); this.lobbyDirty.add(r.branchId); if (r.tour) this.tourDone(r); this.push(r);
  }
  roomView(r: Room, pid: string) {
    const seat = r.seats.findIndex((s) => s?.pid === pid), p = this.players.get(pid), e = this.eng(r);
    return { code: r.code, gameId: r.gameId, variant: r.variant, visibility: r.visibility, status: r.status, quick: r.quick, tour: r.tour ? this.tournaments.get(r.tour.id)?.name ?? '' : '', host: r.hostId === pid, seat, seq: r.seq, turn: r.turn ?? 0, game: r.startedAt, now: Date.now(), deadline: r.deadline,
      seats: r.seats.map((s) => (s ? { id: s.pid, nick: s.nick, avatar: s.avatar, bot: s.bot, table: this.tables.get(s.tableId)?.name ?? '', on: s.bot || (!!s.pid && this.conns.has(s.pid)) } : null)),
      actors: r.status === 'playing' && !(r.gameId === 'mafia' && r.state.phase === 'night') ? e.actors(r.state) : [], state: r.state ? e.view(r.state, seat) : null, result: r.result, points: r.points, again: r.again.length, voted: r.again.includes(pid), chat: p ? this.chatFor(p, r.chat) : [] };
  }
  private pushTo(r: Room, pid: string) { this.to(pid, { t: 'room', room: this.roomView(r, pid) }); }
  private push(r: Room) { this.dirtyRooms.add(r.id); for (const s of r.seats) if (s?.pid && this.conns.has(s.pid) && this.roomOf.get(s.pid) === r.id) this.to(s.pid, { t: 'room', room: this.roomView(r, s.pid) }); }

  // ───────── البطولات ─────────
  private tourView(t: Tournament) { return { id: t.id, name: t.name, gameId: t.gameId, status: t.status, size: t.size, cross: t.branchIds.length > 1, players: t.players.map((p) => ({ id: p.pid, nick: p.nick, avatar: p.avatar, branch: this.branches.get(p.branchId)?.name ?? '' })), rounds: t.rounds.map((r) => r.map((m) => ({ a: m.a?.nick ?? '', b: m.b?.nick ?? '', ids: [m.a?.pid, m.b?.pid], winner: m.winner, live: !!m.roomId && !m.winner }))) }; }
  private touchTour(t: Tournament) { this.save('tournaments', this.tournaments, t); t.branchIds.forEach((b) => this.lobbyDirty.add(b)); }
  private tourOn(p: Player, m: any, mine?: Room) {
    const t = this.tournaments.get(m.id); need(t && t.branchIds.includes(p.branchId), 'البطولة غير موجودة');
    if (m.k === 'join') { need(t.status === 'open', 'التسجيل مغلق'); need(t.players.length < t.size, 'اكتمل العدد'); need(!t.players.some((x) => x.uid === p.uid), 'أنت مسجل'); t.players.push({ pid: p.id, uid: p.uid, nick: p.nick, avatar: p.avatar, tableId: p.tableId, branchId: p.branchId }); this.touchTour(t); return; }
    if (m.k === 'out') { need(t.status === 'open', 'بدأت البطولة'); t.players = t.players.filter((x) => x.pid !== p.id); this.touchTour(t); return; }
    if (m.k === 'enter') {
      const g = t.rounds.flat().find((x) => !x.winner && x.roomId && (x.a?.pid === p.id || x.b?.pid === p.id)), r = g && this.rooms.get(g.roomId); need(r, 'ما عندك مباراة جاهزة الآن');
      if (mine && mine !== r) { need(mine.status !== 'playing', 'كمّل مباراتك الحالية أولًا'); this.leave(p.id); } this.roomOf.set(p.id, r.id); r.emptyAt = 0; this.tourStart(r); this.push(r);
    }
  }
  private tourStart(r: Room) { if (r.tour && r.status === 'lobby' && r.seats.every((s) => s?.pid && this.conns.has(s.pid) && this.roomOf.get(s.pid) === r.id)) this.start(r); }
  private tourRound(t: Tournament, ps: TPlayer[]) {
    const next: Tournament['rounds'][number] = []; for (let i = 0; i < ps.length; i += 2) next.push({ a: ps[i]!, b: ps[i + 1] ?? null, roomId: '', winner: ps[i + 1] ? '' : ps[i]!.pid }); t.rounds.push(next);
    next.forEach((m, i) => { if (m.b) this.tourRoom(t, t.rounds.length - 1, i); }); this.touchTour(t);
  }
  private tourRoom(t: Tournament, r: number, i: number) {
    const m = t.rounds[r]![i]!, e = engineOf(t.gameId)!, v = e.variants.find((x) => x.players.includes(2))!, room = this.create(null, t.gameId, v.id, 2, 'private', t.branchId);
    room.seats = [this.seat(m.a!), this.seat(m.b!)]; room.tour = { id: t.id, r, m: i }; m.roomId = room.id; for (const p of [m.a!, m.b!]) this.to(p.pid, { t: 'note', msg: `مباراتك في «${t.name}» جاهزة، ادخل من التحديات` });
  }
  private tourDone(r: Room) {
    const t = this.tournaments.get(r.tour!.id), m = t?.rounds[r.tour!.r]?.[r.tour!.m]; if (!t || !m || m.winner || t.status !== 'running') return;
    if (r.result!.draw) { this.tourRoom(t, r.tour!.r, r.tour!.m); this.touchTour(t); return; } // التعادل يُعاد
    this.tourAdvance(t, m, r.result!.winners[0] === 0 ? m.a!.pid : m.b!.pid);
  }
  private tourLeft(r: Room, pid: string) { for (const s of r.seats) if (s?.pid && s.pid !== pid && this.roomOf.get(s.pid) === r.id) { this.push(r); return; } if (r.status === 'ended') this.close(r); else { const m = this.tournaments.get(r.tour!.id)?.rounds[r.tour!.r]?.[r.tour!.m]; r.seats = [m?.a ? this.seat(m.a) : null, m?.b ? this.seat(m.b) : null]; } }
  private tourAdvance(t: Tournament, m: Tournament['rounds'][number][number], pid: string) {
    m.winner = pid; const last = t.rounds.at(-1)!; if (last.every((x) => x.winner)) { const w = last.map((x) => (x.winner === x.a?.pid ? x.a! : x.b!)); if (w.length === 1) t.status = 'done'; else { this.tourRound(t, w); return; } } this.touchTour(t);
  }

  // ───────── النبض ─────────
  tick(now = Date.now()) {
    for (const r of [...this.rooms.values()]) {
      if (r.status === 'playing' && !this.eng(r).realtime) {
        const e = this.eng(r);
        try {
          if (now >= r.botAt) { const b = e.actors(r.state).filter((i) => r.seats[i]?.bot); if (b.length && e.bots) { const i = b[Math.floor(randomRng() * b.length)]!; this.act(r, i, e.bot(r.state, i, randomRng)); continue; } }
          if (r.deadline && now >= r.deadline) {
            if (e.timeout) { r.state = e.timeout(structuredClone(r.state), randomRng); r.seq++; this.after(r); }
            else { const i = e.actors(r.state)[0]!; this.act(r, i, e.bot(r.state, i, randomRng)); }
          }
        } catch (x) { console.error('tick', r.gameId, x); r.deadline = now + 5000; r.botAt = now + 5000; }
      }
      if (r.emptyAt && now - r.emptyAt > (r.tour ? 20 : 4) * MIN && !r.seats.some((s) => s?.pid && this.conns.has(s.pid))) { if (r.tour && !r.result) { r.emptyAt = now; continue; } this.close(r); }
    }
    if (now - this.lastLobby > 700 && this.lobbyDirty.size) { this.lastLobby = now; for (const id of this.conns.keys()) { const p = this.players.get(id); if (p && this.lobbyDirty.has(p.branchId)) this.to(id, this.lobbyMsg(p)); } this.lobbyDirty.clear(); }
    if (now - this.lastSave > 1000 && this.dirtyRooms.size) { this.lastSave = now; void this.flush(); }
    if (now - this.lastSweep > 5000) {
      this.lastSweep = now;
      for (const v of [...this.visits.values()]) { if (!v.closedAt && v.expiresAt <= now) this.closeVisit(v, 'انتهى وقت الجلسة. اطلب كودًا جديدًا إذا ودّك تكمل.'); if (v.closedAt && now - v.closedAt > 2 * DAY) this.drop('visits', this.visits, v.id); }
      for (const p of [...this.players.values()]) if (!this.conns.has(p.id) && this.authorized(p)) { this.leave(p.id); this.drop('players', this.players, p.id); }
      for (const [k, h] of this.hits) if (h.until < now) this.hits.delete(k); for (const [k, i] of this.invites) if (i.exp < now) this.invites.delete(k);
      for (const b of [...this.bans.values()]) if (b.until < now) this.drop('bans', this.bans, b.id);
      this.matches = this.matches.filter((m) => m.at > now - 9 * DAY); this.ensureDemo();
    }
  }

  // ───────── الإدارة ─────────
  private adminState(a: Admin) {
    const ok = (b: string | null | undefined) => a.role === 'manager' || a.branchId === b, day = riyadhDay(Date.now()), M = this.matches.filter((m) => ok(m.branchId)), byGame: Record<string, number> = {}; for (const m of M) if (m.at >= day) byGame[m.gameId] = (byGame[m.gameId] ?? 0) + 1;
    const online = [...this.conns.keys()].map((i) => this.players.get(i)).filter((p): p is Player => !!p && ok(p.branchId)), { secret: _s, ...settings } = this.settings;
    const hours = Array(24).fill(0) as number[]; for (const m of M) if (m.at >= day) hours[Math.min(23, Math.floor((m.at - day) / HOUR))]!++;
    return { me: { username: a.username, role: a.role, branchId: a.branchId }, settings: a.role === 'manager' ? settings : { ...settings, badWords: [] }, games: ENGINES.map((e) => ({ id: e.id, name: e.name, on: !this.settings.hidden.includes(e.id), two: e.variants.some((v) => v.players.includes(2)), players: playersOf(e) })),
      branches: [...this.branches.values()].filter((b) => ok(b.id)).map((b) => ({ ...b, online: online.filter((p) => p.branchId === b.id).length })),
      tables: [...this.tables.values()].filter((t) => ok(t.branchId)).map((t) => { const v = this.openVisit(t.id); return { ...t, visit: v && { id: v.id, code: v.code, expiresAt: v.expiresAt, openedAt: v.openedAt, demo: !!v.demo }, players: online.filter((p) => p.tableId === t.id).length }; }),
      players: online.map((p) => ({ id: p.id, nick: p.nick, table: this.tables.get(p.tableId)?.name, branchId: p.branchId, muted: p.muteUntil > Date.now() })), rooms: [...this.rooms.values()].filter((r) => ok(r.branchId)).map((r) => ({ id: r.id, code: r.code, gameId: r.gameId, status: r.status, branchId: r.branchId, players: r.seats.filter((s) => s && !s.bot).length, bots: r.seats.filter((s) => s?.bot).length })),
      stats: { online: online.length, today: M.filter((m) => m.at >= day).length, week: M.filter((m) => m.at >= day - 6 * DAY).length, uniqueToday: new Set(M.filter((m) => m.at >= day).flatMap((m) => m.players.map((p) => p.uid))).size, byGame, hours, avgMin: M.length ? Math.round(M.reduce((s, m) => s + m.ms, 0) / M.length / 6000) / 10 : 0 },
      reports: [...this.reports.values()].filter((r) => ok(r.branchId)).sort((x, y) => y.at - x.at).slice(0, 100).map(({ targetUid: _u, ...r }) => r), bans: [...this.bans.values()].filter((b) => ok(b.branchId)).map(({ uid: _u, ...b }) => b), tournaments: [...this.tournaments.values()].filter((t) => a.role === 'manager' || t.branchIds.includes(a.branchId!)).sort((x, y) => y.createdAt - x.createdAt).slice(0, 30).map((t) => this.tourView(t)),
      boards: Object.fromEntries([...this.branches.keys()].filter(ok).map((b) => [b, this.board(b)])), admins: a.role === 'manager' ? [...this.admins.values()].map((x) => ({ id: x.id, username: x.username, role: x.role, branchId: x.branchId })) : [], audit: a.role === 'manager' ? this.audit.slice(-40).reverse() : [] };
  }
  private async adminDo(a: Admin, m: any): Promise<any> {
    const mgr = () => need(a.role === 'manager', 'هذي الصلاحية للمدير فقط', 403), scope = (b: string | undefined) => need(b && (a.role === 'manager' || a.branchId === b), 'هذا الفرع خارج صلاحيتك', 403);
    const table = () => { const t = this.tables.get(m.id); need(t, 'الطاولة غير موجودة', 404); scope(t.branchId); return t; }; const log = (what: string) => { const e = { id: randomId(10), at: Date.now(), by: a.username, op: String(m.op), what }; this.audit = [...this.audit, e].slice(-200); this.write('audit', e.id, e); };
    switch (m.op) {
      case 'visit.open': { const t = table(); need(t.active && this.branches.get(t.branchId)?.active, 'الطاولة موقوفة'); const min = isInt(m.minutes, 1, 720) ? m.minutes : this.settings.sessionMinutes, v = this.openTable(t, a.username, min * MIN); log(t.name); return { code: v.code, expiresAt: v.expiresAt }; }
      case 'visit.close': { const t = table(), v = this.openVisit(t.id); if (v) this.closeVisit(v); log(t.name); return { ok: true }; }
      case 'visit.extend': { const t = table(), v = this.openVisit(t.id); need(v, 'الجلسة مغلقة'); v.expiresAt += (isInt(m.minutes, 5, 240) ? m.minutes : 30) * MIN; this.save('visits', this.visits, v); for (const p of this.players.values()) if (p.visitId === v.id) this.to(p.id, { t: 'token', token: await sign({ pid: p.id, vid: v.id, exp: v.expiresAt }, this.settings.secret), expiresAt: v.expiresAt }); log(t.name); return { expiresAt: v.expiresAt }; }
      case 'table.add': { scope(m.branchId); mgr(); need(this.branches.has(m.branchId), 'الفرع غير موجود'); const name = cleanText(m.name, 24); need(name, 'اكتب اسم الطاولة'); need(![...this.tables.values()].some((t) => t.branchId === m.branchId && t.name === name), 'الاسم مستخدم في هذا الفرع'); const t: Table = { id: randomId(8), branchId: m.branchId, name, token: randomId(14), active: true }; this.save('tables', this.tables, t); this.ensureDemo(); log(name); return t; }
      case 'table.set': { mgr(); const t = table(); if (m.name) t.name = cleanText(m.name, 24) || t.name; if (typeof m.active === 'boolean') { t.active = m.active; const v = this.openVisit(t.id); if (!m.active && v) this.closeVisit(v); } if (m.rotate) t.token = randomId(14); this.save('tables', this.tables, t); this.ensureDemo(); log(t.name); return t; }
      case 'branch.add': { mgr(); const name = cleanText(m.name, 30); need(name, 'اكتب اسم الفرع'); const b: Branch = { id: randomId(8), name, active: true, menuUrl: '', presence: 'code', ips: [] }; this.save('branches', this.branches, b); log(name); return b; }
      case 'branch.set': { mgr(); const b = this.branches.get(m.id); need(b, 'الفرع غير موجود'); if (m.name) b.name = cleanText(m.name, 30) || b.name; if (typeof m.menuUrl === 'string') { need(!m.menuUrl || /^https:\/\/[^\s"'<>]{4,300}$/.test(m.menuUrl), 'رابط المنيو يبدأ بـ https'); b.menuUrl = m.menuUrl; } if (Array.isArray(m.ips)) b.ips = m.ips.map((x: unknown) => cleanText(x, 45)).filter((x: string) => /^[0-9a-f.:]+$/i.test(x)).slice(0, 20); if (m.presence === 'code' || m.presence === 'code_ip') { need(m.presence === 'code' || b.ips.length, 'أضف عنوان شبكة الفرع أولًا'); b.presence = m.presence; } if (typeof m.active === 'boolean') { b.active = m.active; if (!b.active) for (const v of [...this.visits.values()]) if (v.branchId === b.id && !v.closedAt) this.closeVisit(v, 'الفرع مغلق حاليًا.'); } this.save('branches', this.branches, b); this.ensureDemo(); log(b.name); return b; }
      case 'game': { mgr(); need(engineOf(m.id), 'لعبة غير معروفة'); const h = new Set(this.settings.hidden); m.on ? h.delete(m.id) : h.add(m.id); this.settings.hidden = [...h]; this.saveSettings(); for (const id of this.conns.keys()) this.to(id, { t: 'games', games: this.visibleGames() }); log(`${m.id} ${m.on ? 'تفعيل' : 'إخفاء'}`); return { ok: true }; }
      case 'settings': return this.adminSettings(a, m, mgr, log);
      case 'report.done': { const r = this.reports.get(m.id); need(r, 'البلاغ غير موجود'); scope(r.branchId); r.status = 'done'; this.save('reports', this.reports, r); log(r.targetNick); return { ok: true }; }
      case 'ban': { const r = this.reports.get(m.report), p = this.players.get(m.player); need(r || p, 'اللاعب غير موجود'); const uid = r?.targetUid ?? p!.uid, nick = r?.targetNick ?? p!.nick, branchId = r?.branchId ?? p!.branchId; scope(branchId); const b: Ban = { id: randomId(8), uid, nick, branchId, until: Date.now() + (isInt(m.hours, 1, 24 * 90) ? m.hours : 24) * HOUR, by: a.username }; this.save('bans', this.bans, b); if (r) { r.status = 'done'; this.save('reports', this.reports, r); } for (const q of [...this.players.values()]) if (q.uid === uid) this.kick(q.id, 'تم إيقاف مشاركتك من الإدارة.'); log(nick); return { ok: true }; }
      case 'unban': { const b = this.bans.get(m.id); need(b, 'غير موجود'); scope(b.branchId); this.drop('bans', this.bans, b.id); log(b.nick); return { ok: true }; }
      case 'mute': { const p = this.players.get(m.player); need(p, 'اللاعب غير متصل'); scope(p.branchId); p.muteUntil = m.on === false ? 0 : Date.now() + 30 * MIN; this.save('players', this.players, p); log(p.nick); return { ok: true }; }
      case 'room.close': { const r = this.rooms.get(m.id); need(r, 'الغرفة غير موجودة'); scope(r.branchId); this.cast(r, { t: 'note', msg: 'أغلقت الإدارة هذه الغرفة' }); this.close(r); log(r.code); return { ok: true }; }
      case 'tour.add': { mgr(); const e = engineOf(String(m.gameId)), ids = [...new Set((Array.isArray(m.branchIds) ? m.branchIds : []).filter((x: any) => this.branches.has(x)))] as string[]; need(e?.variants.some((v) => v.players.includes(2)), 'اختر لعبة ثنائية'); need(ids.length, 'اختر الفرع'); const name = cleanText(m.name, 40); need(name, 'اكتب اسم البطولة'); const t: Tournament = { id: randomId(8), name, gameId: e!.id, branchId: ids[0]!, branchIds: ids, status: 'open', players: [], rounds: [], size: [4, 8, 16, 32].includes(m.size) ? m.size : 8, createdAt: Date.now() }; this.touchTour(t); log(name); return this.tourView(t); }
      case 'tour.start': { mgr(); const t = this.tournaments.get(m.id); need(t?.status === 'open', 'البطولة غير مفتوحة'); need(t.players.length >= 2, 'تحتاج لاعبين على الأقل'); t.status = 'running'; const ps = [...t.players]; for (let i = ps.length - 1; i > 0; i--) { const j = Math.floor(randomRng() * (i + 1)); [ps[i], ps[j]] = [ps[j]!, ps[i]!]; } this.tourRound(t, ps); log(t.name); return this.tourView(t); }
      case 'tour.pass': { mgr(); const t = this.tournaments.get(m.id), g = t?.rounds.at(-1)?.find((x) => !x.winner && (x.a?.pid === m.pid || x.b?.pid === m.pid)); need(t?.status === 'running' && g, 'المباراة غير موجودة'); const r = this.rooms.get(g.roomId); this.tourAdvance(t, g, m.pid); if (r) this.close(r); log(t.name); return this.tourView(t); }
      case 'tour.cancel': { mgr(); const t = this.tournaments.get(m.id); need(t, 'غير موجودة'); t.status = 'cancelled'; for (const g of t.rounds.flat()) { const r = this.rooms.get(g.roomId); if (r && !g.winner) this.close(r); } this.touchTour(t); log(t.name); return { ok: true }; }
      case 'admin.add': { mgr(); const u = cleanText(m.username, 30); need(/^[\w.\-ء-ي]{3,30}$/.test(u), 'اسم المستخدم 3 أحرف فأكثر بدون مسافات'); need(![...this.admins.values()].some((x) => x.username === u), 'الاسم مستخدم'); need(String(m.password ?? '').length >= 10, 'كلمة المرور 10 أحرف فأكثر'); const role = m.role === 'manager' ? 'manager' : 'staff'; need(role === 'manager' || this.branches.has(m.branchId), 'اختر فرع الموظف'); this.save('admins', this.admins, { id: randomId(8), username: u, hash: await hashPassword(String(m.password).slice(0, 200)), role, branchId: role === 'staff' ? m.branchId : null, v: 1 }); log(u); return { ok: true }; }
      case 'admin.del': { mgr(); need(m.id !== a.id, 'ما تحذف حسابك'); const x = this.admins.get(m.id); need(x, 'غير موجود'); this.drop('admins', this.admins, x.id); log(x.username); return { ok: true }; }
      case 'password': { need(await checkPassword(String(m.old ?? ''), a.hash), 'كلمة المرور الحالية غير صحيحة'); need(String(m.password ?? '').length >= 10, 'كلمة المرور 10 أحرف فأكثر'); a.hash = await hashPassword(String(m.password).slice(0, 200)); a.v++; this.save('admins', this.admins, a); log('تغيير كلمة المرور'); return { relogin: true }; }
      default: throw new Fail('أمر غير معروف');
    }
  }
  private saveSettings() { this.write('settings', 'main', this.settings); }
  private adminSettings(_a: Admin, m: any, mgr: () => void, log: (w: string) => void) {
    mgr(); const s = this.settings;
    if (m.brand) {
      const b = m.brand, c = b.colors ?? {}; for (const k of ['ground', 'surface', 'ink', 'accent', 'support'] as const) if (c[k] !== undefined) { need(/^#[0-9a-f]{6}$/i.test(c[k]), 'لون غير صحيح'); s.brand.colors[k] = c[k]; }
      if (b.name !== undefined) s.brand.name = cleanText(b.name, 30) || s.brand.name; if (b.welcome !== undefined) s.brand.welcome = cleanText(b.welcome, 90) || s.brand.welcome; if (b.tagline !== undefined) s.brand.tagline = cleanText(b.tagline, 30);
      for (const k of ['logo', 'mark'] as const) if (b[k] !== undefined) { const v = b[k]; need(v === '' || v === DEFAULT_BRAND[k] || (typeof v === 'string' && /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(v) && v.length < 400_000), 'الشعار PNG أو JPG أو WebP بحجم أقل من 300KB'); s.brand[k] = v; }
      if (b.displayFont !== undefined) { need(['Thmanyah Sans Black', 'Thmanyah Serif Black', 'Tajawal', 'Lalezar', 'Readex Pro Variable'].includes(b.displayFont) || /^data:font\/(woff2|woff|ttf|otf);base64,[A-Za-z0-9+/=]+$/.test(b.displayFont) && b.displayFont.length < 700_000, 'ملف الخط غير صحيح'); s.brand.displayFont = b.displayFont; }
    }
    if (m.sessionMinutes !== undefined) { need(isInt(m.sessionMinutes, 15, 720), 'المدة بين 15 و720 دقيقة'); s.sessionMinutes = m.sessionMinutes; } if (typeof m.branchChat === 'boolean') s.branchChat = m.branchChat; if (m.tennisSurface !== undefined) { need(isSurface(m.tennisSurface), 'أرضية غير معروفة'); s.tennisSurface = m.tennisSurface; }
    if (Array.isArray(m.badWords)) s.badWords = m.badWords.map((x: unknown) => cleanText(x, 30)).filter(Boolean).slice(0, 200);
    if (Array.isArray(m.ads)) s.ads = m.ads.slice(0, 20).map((x: any) => ({ id: randomId(6), branchId: this.branches.has(x?.branchId) ? x.branchId : '', text: cleanText(x?.text, 90), on: x?.on !== false })).filter((x: any) => x.branchId && x.text);
    if (typeof m.preview === 'boolean' && m.preview !== s.preview) { s.preview = m.preview; if (!m.preview) for (const v of [...this.visits.values()]) if (v.demo && !v.closedAt) this.closeVisit(v, 'انتهى وضع المعاينة.'); else {} this.ensureDemo(); }
    this.saveSettings(); log('الإعدادات'); return { ok: true };
  }
}
