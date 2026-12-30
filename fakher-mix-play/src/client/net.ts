import { useSyncExternalStore } from 'react';
import type { Brand } from '../server/model';
import { sfx } from './sound';

export interface SeatV { id: string | null; nick: string; avatar: number; bot: boolean; table: string; on: boolean }
export interface Msg { id: string; pid: string; nick: string; avatar: number; text: string; at: number }
export interface RoomV { code: string; gameId: string; variant: string; visibility: string; status: 'lobby' | 'playing' | 'ended'; quick: boolean; tour: string; host: boolean; seat: number; seq: number; turn: number; game: number; now: number; deadline: number; seats: (SeatV | null)[]; actors: number[]; state: any; result: { winners: number[]; scores?: number[]; reason: string; draw?: boolean } | null; points: number[]; again: number; voted: boolean; chat: Msg[] }
export interface Me { id: string; nick: string; avatar: number; table: string; tableId: string; branch: string; branchId: string; blocked: string[]; expiresAt: number }
export interface Board { players: { nick: string; avatar: number; pts: number; wins: number }[]; tables: { name: string; pts: number }[] }
export interface Tour { id: string; name: string; gameId: string; status: string; size: number; cross: boolean; players: { id: string; nick: string; avatar: number; branch: string }[]; rounds: { a: string; b: string; ids: string[]; winner: string; live: boolean }[][] }
export interface Lobby { online: number; playing: Record<string, number>; people: { id: string; nick: string; avatar: number; table: string; tableId: string; busy: boolean; wait: string }[]; rooms: { code: string; gameId: string; variant: string; host: string; table: string; taken: number; size: number }[]; board: { day: Board; week: Board }; tours: Tour[] }
export interface Invite { id: string; nick: string; avatar: number; table: string; gameId: string; exp: number; toTable: boolean }
export interface State {
  brand: Brand | null; preview: boolean; games: string[]; token: string; me: Me | null; menuUrl: string; branchChat: boolean; ads: string[]; lobby: Lobby | null; room: RoomV | null; skew: number; chat: Msg[]; unread: number; invites: Invite[];
  link: 'off' | 'on' | 'lost'; ended: string; toast: { id: number; msg: string; bad: boolean } | null; emotes: Record<number, { e: number; id: number }>; roomMsg: Msg | null;
}
const KEY = 'fmp.token';
const ls = { get: (k: string) => { try { return localStorage.getItem(k) ?? ''; } catch { return ''; } }, set: (k: string, v: string) => { try { v ? localStorage.setItem(k, v) : localStorage.removeItem(k); } catch { /* خاص */ } } };
export { ls };
let st: State = { brand: null, preview: false, games: [], token: ls.get(KEY), me: null, menuUrl: '', branchChat: true, ads: [], lobby: null, room: null, skew: 0, chat: [], unread: 0, invites: [], link: 'off', ended: '', toast: null, emotes: {}, roomMsg: null };
const subs = new Set<() => void>();
export const set = (p: Partial<State>) => { st = { ...st, ...p }; subs.forEach((f) => f()); };
export const getState = () => st;
export function useApp<T>(f: (s: State) => T): T { return useSyncExternalStore((cb) => { subs.add(cb); return () => subs.delete(cb); }, () => f(st)); }
let tid = 0;
export function toast(msg: string, bad = false) { const id = ++tid; set({ toast: { id, msg, bad } }); setTimeout(() => { if (st.toast?.id === id) set({ toast: null }); }, 3200); }
export function device() { let d = ls.get('fmp.device'); if (!d) { d = Array.from(crypto.getRandomValues(new Uint8Array(18)), (b) => b.toString(16).padStart(2, '0')).join(''); ls.set('fmp.device', d); } return d; }
/** طبقة النقل. تستبدلها المعاينة على جهاز واحد (deploy/solo) بمنصة تعمل داخل المتصفح. */
export const transport = {
  fetch: async (path: string, method: string, body: unknown, auth: string): Promise<{ ok: boolean; status: number; body: any }> => {
    const r = await fetch(path, { method, headers: { ...(body ? { 'content-type': 'application/json' } : {}), ...(auth ? { authorization: `Bearer ${auth}` } : {}) }, body: body ? JSON.stringify(body) : undefined });
    return { ok: r.ok, status: r.status, body: await r.json().catch(() => ({ error: 'الاتصال ضعيف، حاول مرة ثانية' })) };
  },
  open: (): WebSocket => new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`),
  save: null as null | (() => void),
};
export async function api<T = any>(path: string, body?: unknown, auth = ''): Promise<T> {
  const r = await transport.fetch(path, body ? 'POST' : 'GET', body, auth); if (!r.ok) throw Object.assign(new Error(r.body.error ?? 'خطأ'), { code: r.body.code, status: r.status }); return r.body;
}
let ws: WebSocket | null = null, heard = 0, tries = 0, timer = 0, beat = 0;
export function connect() {
  clearTimeout(timer); if (!st.token) return; if (ws && ws.readyState <= 1) return;
  const s = transport.open(); ws = s;
  s.onopen = () => { tries = 0; s.send(JSON.stringify({ t: 'hello', token: st.token })); clearInterval(beat); beat = window.setInterval(() => send({ t: 'ping', at: Date.now() }), 25_000); };
  s.onmessage = (e) => { heard = Date.now(); on(JSON.parse(e.data)); };
  s.onclose = () => { if (ws !== s) return; ws = null; clearInterval(beat); if (!st.token) return; set({ link: st.me ? 'lost' : 'off' }); timer = window.setTimeout(connect, Math.min(6000, 400 * 1.7 ** tries++)); };
}
export const send = (m: any) => { if (ws?.readyState === 1) ws.send(JSON.stringify(m)); else if (m.t !== 'ping') toast('نحاول إعادة الاتصال...', true); };
let lastAct = 0;
/** كل حركة تحمل: المباراة، الدور، إصدار الحالة، ورقمًا متسلسلًا يمنع تكرارها. */
export const act = (a: any) => { lastAct = Math.max(Date.now(), lastAct + 1); send({ t: 'act', a, game: st.room?.game, turn: st.room?.turn, v: st.room?.seq, n: lastAct }); };
/** التصويب الحي: يُرسل لصاحب الدور فقط، بحد 14 مرة في الثانية، ولا يمر بحالة المباراة. */
export interface AimMsg { x: number; y: number; dx: number; dy: number; p: number }
let aimT = 0, aimAt = 0, aimLast = ''; const aimSubs = new Set<(a: AimMsg) => void>();
export function sendAim(a: AimMsg) {
  clearTimeout(aimT); const go = () => { const r = st.room; if (!r || r.status !== 'playing' || !r.actors.includes(r.seat) || r.seats.every((s, i) => i === r.seat || !s || s.bot) || ws?.readyState !== 1) return; const R = (v: number) => Math.round(v * 1e4) / 1e4, m = JSON.stringify({ t: 'aim', a: { x: R(a.x), y: R(a.y), dx: R(a.dx), dy: R(a.dy), p: R(a.p) }, game: r.game, turn: r.turn }); if (m === aimLast) return; aimLast = m; aimAt = Date.now(); ws.send(m); };
  const wait = 70 - (Date.now() - aimAt); if (wait <= 0) go(); else aimT = window.setTimeout(go, wait);
}
export const onAim = (f: (a: AimMsg) => void) => { aimSubs.add(f); return () => { aimSubs.delete(f); }; };
/** تذكرة دخول مباراة التنس الحية من الصالة. */
const tickets = new Set<(m: { id: string; ticket: string }) => void>();
export const askTicket = (look: { kit: number; skin: number }) => new Promise<{ url: string } | null>((ok) => { const end = (v: { url: string } | null) => { tickets.delete(f); clearTimeout(t); ok(v); }, f = (m: { id: string; ticket: string }) => end({ url: `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws/tennis/${m.id}?ticket=${encodeURIComponent(m.ticket)}` }), t = window.setTimeout(() => end(null), 4000); if (ws?.readyState !== 1) { end(null); return; } tickets.add(f); ws.send(JSON.stringify({ t: 'ticket', ...look })); });
export function signIn(token: string) { ls.set(KEY, token); set({ token, ended: '' }); ws?.close(); ws = null; connect(); }
export function signOut(msg = '') { ls.set(KEY, ''); const w = ws; ws = null; w?.close(); set({ token: '', me: null, room: null, lobby: null, chat: [], invites: [], ended: msg, link: 'off' }); }
/** بعد الرجوع من واتساب أو قفل الشاشة قد يبقى الاتصال مفتوحًا شكلًا وهو ميت: نتأكد منه ونفتح غيره. */
function wake() {
  if (document.hidden) return; const s = ws, t = Date.now(); if (s?.readyState !== 1) { connect(); return; }
  send({ t: 'ping', at: t }); setTimeout(() => { if (ws !== s || heard >= t) return; ws = null; s.close(); connect(); }, 2500);
}
document.addEventListener('visibilitychange', wake); addEventListener('pageshow', wake); addEventListener('online', wake);
function on(m: any) {
  switch (m.t) {
    case 'me': set({ me: m.me, games: m.games, menuUrl: m.menuUrl, branchChat: m.branchChat, ads: m.ads, chat: m.chat, link: 'on' }); break;
    case 'lobby': set({ lobby: m }); break;
    case 'games': set({ games: m.games }); break;
    case 'room': { const p = st.room, r: RoomV | null = m.room; if (r && p?.code === r.code && p.game === r.game && r.seq < p.seq) return; if (r?.status === 'playing' && r.actors.includes(r.seat) && !(p?.status === 'playing' && p.actors.includes(r.seat))) sfx.turn(); set({ room: r, ...(r ? { skew: r.now - Date.now() } : { emotes: {}, roomMsg: null }) }); break; }
    case 'delta': if (st.room?.state) set({ room: { ...st.room, seq: m.seq, state: { ...st.room.state, strokes: [...st.room.state.strokes, m.a] } } }); break;
    case 'chat': if (m.scope === 'room') { if (st.room) set({ room: { ...st.room, chat: [...st.room.chat, m.msg].slice(-40) }, roomMsg: m.msg }); } else set({ chat: [...st.chat, m.msg].slice(-60), unread: m.msg.pid === st.me?.id ? st.unread : st.unread + 1 }); break;
    case 'blocked': if (st.me) set({ me: { ...st.me, blocked: m.blocked }, chat: m.chat }); break;
    case 'profile': if (st.me) set({ me: { ...st.me, nick: m.nick, avatar: m.avatar } }); toast('انحفظ ملفك'); break;
    case 'token': ls.set(KEY, m.token); set({ token: m.token, me: st.me && { ...st.me, expiresAt: m.expiresAt } }); toast('تم تمديد جلستكم'); break;
    case 'invite': sfx.note(); set({ invites: [...st.invites.filter((i) => i.exp > Date.now()), m.invite] }); break;
    case 'aim': { const r = st.room; if (r && r.game === m.game && r.turn === m.turn && m.seat !== r.seat) aimSubs.forEach((f) => f(m.a)); break; }
    case 'ticket': tickets.forEach((f) => f(m)); break;
    case 'emote': set({ emotes: { ...st.emotes, [m.seat]: { e: m.e, id: Date.now() + Math.random() } } }); break;
    case 'note': sfx.note(); toast(m.msg); break;
    case 'err': toast(m.msg, true); if (m.of === 'act' && st.room) set({ room: { ...st.room } }); break;
    case 'ended': signOut(m.msg); break;
    case 'replaced': { const w = ws; ws = null; w?.close(); set({ link: 'off', me: null, ended: 'فتحت اللعبة في صفحة ثانية. أغلقها أو حدّث هذي الصفحة.' }); break; }
  }
}
export async function boot() { for (let i = 0; ; i++) try { const c = await api('/api/config'); set({ brand: c.brand, preview: c.preview, games: c.games }); break; } catch { await new Promise((r) => setTimeout(r, Math.min(5000, 600 * (i + 1)))); } connect(); }
