/** مباراة تنس عبر الشبكة. نفس الملف يعمل داخل Node وداخل نسخة منفصلة من الكائن الدائم. */
import { TennisMatch, type Init, type Over, type Stats } from '../shared/tennis/match';
import type { Score } from '../shared/tennis/rules';
import type { Conn } from './platform';
import { verify } from './auth';
export interface Spec { /** معرّف الغرفة في الصالة */ room: string; startedAt: number; key: string; init: Init; pids: [string, string] }
export interface Ticket { mid: string; seat: number; pid: string; at: number; exp: number; /** مظهر اللاعب المختار */ kit: number; skin: number }
export const TICKET_MS = 60_000, RATE = 30;
const R = (v: number) => Math.round(v * 1000) / 1000;
interface Link { c: Conn; seat: number; left: number; at: number }
export class TennisHost {
  m: TennisMatch; private links = new Map<Conn, Link>(); private seats: (Link | null)[] = [null, null]; over: Over | null = null; endedAt = 0;
  constructor(public spec: Spec, private cb: { score?(s: Score, st: [Stats, Stats]): void; over(o: Over): void }, private clock: () => number = () => Date.now() / 1000) {
    this.m = new TennisMatch(spec.init, { send: (i, e) => this.to(i, e), mv: (i, _f, m) => this.raw(i, JSON.stringify([R(m.at), R(m.x), R(m.z), R(m.vx), R(m.vz)])), score: (s, st) => this.cb.score?.(s, st), over: (o) => { this.over = o; this.endedAt = Date.now(); this.cb.over(o); } }, this.clock());
  }
  private raw(i: number, t: string) { const l = this.seats[i]; if (l) try { l.c.send(t); } catch { /* مغلق */ } }
  private to(i: number, e: unknown) { this.raw(i, JSON.stringify(e)); }
  /** لا يدخل أحد بلا تذكرة موقعة سارية لهذه المباراة وهذا المقعد. */
  async attach(c: Conn, ticket: string): Promise<boolean> {
    const t = await verify<Ticket>(ticket, this.spec.key), i = t?.seat ?? -1; if (!t || t.mid !== this.spec.init.id || (i !== 0 && i !== 1) || t.at !== this.spec.startedAt || t.pid !== this.spec.pids[i]) { try { c.send(JSON.stringify({ t: 'bye', msg: 'انتهت صلاحية الدخول للمباراة' })); } catch { /* مغلق */ } c.close(); return false; }
    const old = this.seats[i]; if (old && old.c !== c) { this.links.delete(old.c); try { old.c.send(JSON.stringify({ t: 'bye', msg: 'فتحت المباراة في صفحة ثانية' })); } catch { /* مغلق */ } old.c.close(); }
    const look = this.spec.init.seats[i]!; look.kit = t.kit; look.skin = t.skin; const l: Link = { c, seat: i, left: RATE, at: Date.now() }; this.links.set(c, l); this.seats[i] = l; this.m.join(i, this.clock()); return true;
  }
  /** 30 رسالة في الثانية لكل لاعب. الزائد يُهمل بدون قطع. */
  message(c: Conn, text: string) {
    const l = this.links.get(c); if (!l || text.length > 600) return; const n = Date.now(); l.left = Math.min(RATE * 1.3, l.left + ((n - l.at) / 1000) * RATE); l.at = n; if (l.left < 1) return; l.left--; let m: any; try { m = JSON.parse(text); } catch { return; } const now = this.clock(), i = l.seat; if (!m) return;
    if (Array.isArray(m)) { this.m.move(i, { at: m[0], x: m[1], z: m[2], vx: m[3], vz: m[4] }, now); return; }
    if (m.t === 'p') { if (typeof m.c === 'number') this.to(i, { t: 'p', c: m.c, s: now }); } else if (m.t === 'toss') { if (typeof m.at === 'number') this.m.startToss(i, m.at, now); } else if (m.t === 'hit') { const why = this.m.tryHit(i, m, now); if (why) this.to(i, { t: 'rej', why }); } else if (m.t === 'quit') this.m.quit(i);
  }
  closed(c: Conn) { const l = this.links.get(c); if (!l) return; this.links.delete(c); if (this.seats[l.seat] !== l) return; this.seats[l.seat] = null; this.m.drop(l.seat, this.clock()); }
  tick() { this.m.tick(this.clock()); }
  end(msg = 'انتهت المباراة') { for (const l of this.links.values()) { try { l.c.send(JSON.stringify({ t: 'bye', msg })); } catch { /* مغلق */ } l.c.close(); } this.links.clear(); this.seats = [null, null]; }
  get live() { return this.links.size; }
}
/** مضيف المباريات داخل عملية واحدة: خادم Node والاختبارات. */
export class TennisHub {
  private all = new Map<string, TennisHost>(); private timer: ReturnType<typeof setInterval> | null = null;
  onScore: (s: Spec, x: Score, st: [Stats, Stats]) => void = () => {}; onOver: (s: Spec, o: Over) => void = () => {};
  open(s: Spec) { const id = s.init.id; if (this.all.has(id)) return; this.all.set(id, new TennisHost(s, { score: (x, st) => this.onScore(s, x, st), over: (o) => this.onOver(s, o) })); this.timer ??= setInterval(() => this.tick(), 25); }
  get(id: string) { return this.all.get(id); }
  /** المباراة المنتهية تبقى دقيقة حتى يرى اللاعبان خاتمتها. */
  close(id: string) { const h = this.all.get(id); if (!h || h.over) return; this.drop(id); }
  private drop(id: string) { this.all.get(id)?.end(); this.all.delete(id); }
  private tick() { for (const [id, h] of this.all) { h.tick(); if (h.over && Date.now() - h.endedAt > 60_000) this.drop(id); } if (!this.all.size && this.timer) { clearInterval(this.timer); this.timer = null; } }
  stop() { for (const id of [...this.all.keys()]) this.drop(id); if (this.timer) clearInterval(this.timer); this.timer = null; }
}
