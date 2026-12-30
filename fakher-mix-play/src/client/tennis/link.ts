/** الوصلة بين اللعب والحَكَم. نفس الواجهة للمباراة المحلية ضد الكمبيوتر وللمباراة عبر الشبكة. */
import { TennisMatch, type Ev, type HitMsg, type Init, type Over } from '../../shared/tennis/match';
import type { Mover } from '../../shared/tennis/move';
export type In = Ev | { t: 'rej'; why: string } | { t: 'emote'; seat: number; e: number };
export interface Handlers { ev(e: In): void; mv(m: Mover & { at: number }): void; state(s: 'wait' | 'on' | 'lost' | 'dead', msg?: string): void }
export interface Link { local: boolean; now(): number; /** زمن الذهاب والعودة بالثواني */ rtt: number; toss(at: number): void; hit(m: HitMsg): void; move(m: Mover): void; quit(): void; pump(): void; close(): void }

export class LocalLink implements Link {
  local = true; rtt = 0; m: TennisMatch; private off = 0; private hold = 0; private h: Handlers; over: Over | null = null;
  constructor(init: Init, h: Handlers) { this.h = h; const io = { send: (_i: number, e: Ev) => h.ev(structuredClone(e)), mv: (_i: number, _f: number, p: Mover & { at: number }) => h.mv(p), over: (o: Over) => { this.over = o; } }; this.m = new TennisMatch(init, io, this.now()); }
  start() { this.h.state('on'); this.m.join(0, this.now()); }
  now() { return (this.hold || performance.now()) / 1000 - this.off + 100; }
  pause(on: boolean) { if (on && !this.hold) this.hold = performance.now(); else if (!on && this.hold) { this.off += (performance.now() - this.hold) / 1000; this.hold = 0; } }
  get paused() { return this.hold > 0; }
  toss(at: number) { this.m.startToss(0, at, this.now()); }
  hit(m: HitMsg) { const why = this.m.tryHit(0, m, this.now()); if (why) this.h.ev({ t: 'rej', why }); }
  move(p: Mover) { this.m.move(0, { ...p, at: this.now() }, this.now()); }
  quit() { this.m.quit(0); }
  /** الرجوع من تطبيق آخر: نوقف الساعة بدل ما تفوت النقطة. */
  pump() { if (!this.hold) this.m.tick(this.now(), 0.14); }
  skip() { this.m.hurry(this.now()); return this.now() + 0.5; }
  close() { /* لا شيء مفتوح */ }
}

export class WsLink implements Link {
  local = false; rtt = 0.12; private ws: WebSocket | null = null; private off = 0; private synced = 0; private beat = 0; private timer = 0; private tries = 0; private dead = false; private lastMv = 0; private heard = 0;
  constructor(private ticket: () => Promise<{ url: string } | null>, private h: Handlers) { addEventListener('online', this.wake); document.addEventListener('visibilitychange', this.wake); }
  private wake = () => { if (!document.hidden && this.ws?.readyState !== 1 && !this.dead) { clearTimeout(this.timer); void this.open(); } };
  async open() {
    if (this.dead || (this.ws && this.ws.readyState <= 1)) return; const t = await this.ticket().catch(() => null); if (this.dead) return; if (!t) { this.again(); return; }
    const s = new WebSocket(t.url); this.ws = s; /* نت المقهى قد يعلّق الاتصال بلا خطأ: نقفله ونحاول من جديد */ const slow = window.setTimeout(() => { if (this.ws !== s || s.readyState !== 0) return; this.ws = null; s.close(); this.again(); }, 7000); s.onopen = () => { clearTimeout(slow); this.tries = 0; this.synced = 0; this.heard = performance.now(); clearInterval(this.beat); this.ping(); for (const d of [60, 140, 260]) setTimeout(() => this.ping(), d); this.beat = window.setInterval(() => { this.ping(); if (performance.now() - this.heard > 6500) s.close(); }, 2000); };
    s.onmessage = (e) => { if (this.ws !== s) return; this.heard = performance.now(); const m = JSON.parse(e.data); if (Array.isArray(m)) { this.h.mv({ at: m[0], x: m[1], z: m[2], vx: m[3], vz: m[4] }); return; } if (m.t === 'p') { const n = performance.now() / 1000, r = n - m.c, o = m.s + r / 2 - n; if (!this.synced++) { this.off = o; this.rtt = r; this.h.state('on'); } else { const k = r < this.rtt * 1.5 ? 0.25 : 0.06; this.off += (o - this.off) * k; this.rtt += (r - this.rtt) * 0.2; } return; } if (m.t === 'bye') { this.dead = true; this.h.state('dead', m.msg); s.close(); return; } this.h.ev(m); };
    s.onclose = () => { if (this.ws !== s) return; this.ws = null; clearInterval(this.beat); if (this.dead) return; this.h.state('lost'); this.again(); };
  }
  private again() { clearTimeout(this.timer); this.timer = window.setTimeout(() => void this.open(), Math.min(4000, 350 * 1.6 ** this.tries++)); }
  private ping() { this.send({ t: 'p', c: performance.now() / 1000 }); }
  private send(m: unknown) { if (this.ws?.readyState === 1) this.ws.send(JSON.stringify(m)); }
  now() { return performance.now() / 1000 + this.off; }
  toss(at: number) { this.send({ t: 'toss', at }); }
  hit(m: HitMsg) { this.send({ t: 'hit', ...m }); }
  move(p: Mover) { const n = performance.now(); if (n - this.lastMv < 49) return; this.lastMv = n; const R = (v: number) => Math.round(v * 1000) / 1000; this.send([R(this.now()), R(p.x), R(p.z), R(p.vx), R(p.vz)]); }
  quit() { this.send({ t: 'quit' }); }
  pump() { /* الخادم يدير الساعة */ }
  close() { this.dead = true; clearTimeout(this.timer); clearInterval(this.beat); removeEventListener('online', this.wake); document.removeEventListener('visibilitychange', this.wake); this.ws?.close(); this.ws = null; }
}
