/** الحَكَم: مباراة تنس كاملة لا تعرف شيئًا عن الشبكة ولا الرسم. تعمل كما هي على الخادم، وداخل المتصفح ضد الكمبيوتر. */
import { ACTIONS, BALL, COURT, HZ, PLAY, SERVES, SHOTS, type Shot, type Surface } from './config';
import { Flight, rand, toSim, type Ball } from './sim';
import { smear, solve } from './solve';
import { courtOf, fresh, label, point, serverOf, sideOf, stake, type Mode, type Score } from './rules';
import { home, plan, step, windowOf, type Mover, type Plan } from './move';
export type Grade = 'perfect' | 'good' | 'early' | 'late';
export interface SeatInfo { nick: string; avatar: number; table: string; bot: number; /** لون الطقم والبشرة */ kit: number; skin: number }
export interface Stats { aces: number; winners: number; errors: number; doubles: number; fast: number; first: [number, number]; points: number }
export interface Init { id: string; seed: number; mode: Mode; surface: Surface; seats: [SeatInfo, SeatInfo]; score?: Score; stats?: [Stats, Stats] }
export interface HitMsg { at: number; x: number; z: number; ax: number; d: number; p: number; k: Shot; run: number }
export interface HitEv { t: 'hit'; seq: number; at: number; seat: number; b: Ball; k: Shot; g: Grade; kmh: number; serve: boolean; x: number; z: number; hand: number; /** رقم الضربة في التبادل */ n: number }
export type Why = 'ace' | 'winner' | 'out' | 'net' | 'double' | 'left';
export interface CallEv { t: 'call'; why: Why | 'fault' | 'let'; winner: number; at: number; score: Score; stats: [Stats, Stats]; /** أول ارتداد، وبُعده عن أقرب خط */ x: number; z: number; near: number; in: boolean; game: boolean; set: boolean; swap: boolean; n: number; rally: number; next: number }
export interface Snap { t: 'snap'; now: number; init: Init; score: Score; stats: [Stats, Stats]; phase: Phase; n: number; toss: number; serveBy: number; hit: HitEv | null; pos: [Mover, Mover]; pause: { seat: number; until: number }[]; on: [boolean, boolean]; over: Over | null }
export interface Over { t: 'over'; winner: number; why: 'score' | 'left' | 'none'; score: Score; stats: [Stats, Stats] }
export type Phase = 'join' | 'serve' | 'rally' | 'dead' | 'pause' | 'over';
export type Ev = Snap | HitEv | CallEv | Over | { t: 'point'; score: Score; n: number; by: number } | { t: 'toss'; at: number; seat: number } | { t: 'pause'; seat: number; until: number } | { t: 'resume' } | { t: 'fix'; x: number; z: number; at: number };
export interface IO { send(seat: number, e: Ev): void; mv(seat: number, from: number, m: Mover & { at: number }): void; score?(s: Score, st: [Stats, Stats]): void; over(o: Over): void }

export const blank = (): Stats => ({ aces: 0, winners: 0, errors: 0, doubles: 0, fast: 0, first: [0, 0], points: 0 });
export interface Verdict { t: number; why: Why | 'fault' | 'let'; lose: 0 | 1; /** 1: الضارب يخسر */ x: number; z: number; near: number; in: boolean }
/** قرار الضربة من مسارها فقط. */
export function judge(f: Flight, side: number, serve: boolean, court: number): Verdict {
  const o = -side, x = f.bx[0]!, z = f.bz[0]!, s = z * o, r = BALL.r, ax = x < 0 ? -x : x, end = (f.n - 1) / HZ, T = f.bn ? f.bt[0]! / HZ : end;
  if (serve) { const sx = -side * (court ? -1 : 1), good = f.bn > 0 && s > 0 && s <= COURT.service + r && x * sx >= -r && ax <= COURT.single + r, near = Math.min(Math.abs(s - COURT.service), Math.abs(ax - COURT.single), Math.abs(x)); if (!good) return { t: T, why: 'fault', lose: 1, x, z, near: s > 0 ? near : 9, in: false }; if (f.net === 1) return { t: T, why: 'let', lose: 0, x, z, near: 9, in: true }; return { t: f.bn > 1 ? f.bt[1]! / HZ : end, why: 'ace', lose: 0, x, z, near, in: true }; }
  const good = f.bn > 0 && s > 0 && s <= COURT.half + r && ax <= COURT.single + r, near = Math.min(Math.abs(s - COURT.half), Math.abs(ax - COURT.single)); if (!good) return { t: T, why: s > 0 ? 'out' : 'net', lose: 1, x, z, near: s > 0 ? near : 9, in: false };
  return { t: f.bn > 1 ? f.bt[1]! / HZ : end, why: 'winner', lose: 0, x, z, near, in: true };
}
export const LEVELS = [{ name: 'سهل', run: 4.7, react: [0.3, 0.35], time: 0.13, u: 1.05, p: [-0.1, 0.4], sv: [-0.9, -0.3], edge: 0.45, miss: 0.12, press: 0.15, punish: 0, wild: 0.04 }, { name: 'متوسط', run: 5.7, react: [0.24, 0.31], time: 0.075, u: 0.75, p: [0.2, 0.6], sv: [-0.1, 0.5], edge: 0.8, miss: 0.08, press: 0.15, punish: 0.2, wild: 0.004 }, { name: 'محترف', run: 6.4, react: [0.18, 0.25], time: 0.04, u: 0.35, p: [0.45, 0.8], sv: [0.35, 1], edge: 0.96, miss: 0.05, press: 0.12, punish: 0.25, wild: 0 }] as const;
/** تقييم التوقيت بالثواني الحقيقية: سالب = بدري. */
export const gradeOf = (dt: number): Grade => { const a = dt < 0 ? -dt : dt; return a <= PLAY.perfect ? 'perfect' : a <= PLAY.good ? 'good' : dt < 0 ? 'early' : 'late'; };
export const serveSpot = (s: Score) => { const seat = serverOf(s), side = sideOf(s, seat); return { x: side * (courtOf(s) ? -0.75 : 0.75), z: side * (COURT.half + 0.25) }; };
export const receiveSpot = (s: Score) => { const seat = 1 - serverOf(s), side = sideOf(s, seat); return { x: side * (courtOf(s) ? -3.1 : 3.1), z: side * (COURT.half + 1.1) }; };
/** ارتفاع كرة الرمي بعد t ثانية. القمة عند PLAY.toss. */
export const tossY = (t: number) => { const d = t - PLAY.toss, h = PLAY.serve + 0.1 - PLAY.hand; return PLAY.serve + 0.1 - (h * d * d) / (PLAY.toss * PLAY.toss); };
const isN = (v: unknown, lo: number, hi: number): v is number => typeof v === 'number' && v >= lo && v <= hi;
export function validHit(m: any, bot = false): m is HitMsg { return !!m && isN(m.at, 0, 1e15) && isN(m.x, -20, 20) && isN(m.z, -25, 25) && isN(m.ax, -1, 1) && isN(m.d, 0, 1) && isN(m.p, bot ? -1.2 : 0, 1) && isN(m.run, 0, 1) && typeof m.k === 'string' && Object.hasOwn(SHOTS, m.k); }

/** يحوّل نية اللاعب إلى كرة. نفس الدالة للتوقع في الجوال وللحكم على الخادم. */
/** كم سخنت الكرة في هذا التبادل. */
export const heat = (n: number) => (n < PLAY.hotFrom ? 0 : n - PLAY.hotFrom > PLAY.hotMax ? PLAY.hotMax : n - PLAY.hotFrom);
export function strike(m: HitMsg, f: Flight, tau: number, side: number, minB: number, seed: number, seq: number, extra = 0, n = 0): { b: Ball; k: Shot; g: Grade; kmh: number; hand: 1 | -1 } | null {
  const w = windowOf(f, m.x, m.z, side, minB); if (!w || tau < w.first - 0.012 || tau > w.last + 0.012) return null; const c = f.at(tau, { x: 0, y: 0, z: 0 }), dt = (tau - w.ideal) / PLAY.tempo, g = gradeOf(dt), pre = tau < f.bounceT(0), a = dt < 0 ? -dt : dt, hand: 1 | -1 = (c.x - m.x) * side >= 0 ? 1 : -1;
  let k = m.k; if (!ACTIONS.includes(k)) k = 'flat'; if (c.y > 1.95) k = 'smash'; else if (pre && k !== 'lob' && k !== 'drop') k = 'volley';
  const dx = c.x - m.x, dz = c.z - m.z, far = Math.sqrt(dx * dx + dz * dz), i = Math.min(f.n - 2, Math.floor(tau * HZ)), vx = (f.p[i * 3 + 3]! - f.p[i * 3]!) * HZ, vz = (f.p[i * 3 + 5]! - f.p[i * 3 + 2]!) * HZ, inc = Math.sqrt(vx * vx + vz * vz), low = c.y < 0.5 ? 0.5 - c.y : c.y > 1.5 && k !== 'smash' ? c.y - 1.5 : 0;
  const wide = m.ax < 0 ? -m.ax : m.ax; let u = g === 'perfect' ? 0.06 : g === 'good' ? PLAY.goodU : 1 + (a > PLAY.good ? a - PLAY.good : 0) * 5; if (u > 2.3) u = 2.3; /* الضرب وأنت ممدود من الجري أصعب، والمغامرة على الخط بلا توقيت أصعب */ u += m.run * (g === 'perfect' ? PLAY.runP : PLAY.runU) + (g === 'perfect' ? 0 : wide * m.p * PLAY.risk); if (g !== 'perfect') u += low * 0.5 + (inc > 16 ? (inc - 16) * 0.02 : 0) + (far > 1.25 ? 0.35 : 0); const hot = heat(n); u += hot * PLAY.hotU * (g === 'perfect' ? PLAY.hotG : 1); u += extra + (m.p > 0.85 && g !== 'perfect' ? 0.2 : 0);
  const o = -side, tx = m.ax * side * 3.75, tz = o * (k === 'drop' ? 1.9 + m.d * 1.6 : k === 'lob' ? 8.8 + m.d * 2 : k === 'smash' ? 6 + m.d * 3.6 : 5.6 + m.d * 5.35), s = solve(c, tx, tz, k, Math.min(1.25, (g === 'perfect' && m.p > 0 ? Math.min(1, m.p + PLAY.bonus) : m.p) + (k === 'lob' || k === 'drop' ? 0 : hot * PLAY.hotP))); smear(s.b, u, g === 'early' ? -hand : g === 'late' ? hand : 0, rand(seed, seq));
  return { b: s.b, k, g, kmh: Math.sqrt(s.b.vx ** 2 + s.b.vy ** 2 + s.b.vz ** 2) * 3.6, hand };
}
/** الإرسال: التوقيت حول قمة الرمية. */
export function strikeServe(m: HitMsg, tossDt: number, side: number, court: number, seed: number, seq: number, second: boolean, extra = 0): { b: Ball; k: Shot; g: Grade; kmh: number; hand: 1 } | null {
  if (tossDt < 0.3 || tossDt > PLAY.toss + 0.42) return null; const dt = tossDt - PLAY.toss, g = gradeOf(dt), a = dt < 0 ? -dt : dt, k: Shot = SERVES.includes(m.k) ? m.k : 'serve', y = tossY(tossDt); let u = g === 'perfect' ? 0.05 : g === 'good' ? 0.3 : 0.7 + (a - PLAY.good) * 3.2; u += extra + (second ? 0 : 0.12 * m.p);
  const p = g === 'perfect' ? m.p : m.p * 0.85, sx = -side * (court ? -1 : 1), w = ((m.ax * side * sx + 1) / 2) * 3.35 + 0.3, s = solve({ x: m.x + side * 0.25, y: y < 1.9 ? 1.9 : y, z: m.z - side * 0.45 }, sx * w, -side * (5.35 + m.d * 0.55), k, p); smear(s.b, u * 0.62, 0, rand(seed, seq)); return { b: s.b, k, g, kmh: Math.sqrt(s.b.vx ** 2 + s.b.vy ** 2 + s.b.vz ** 2) * 3.6, hand: 1 };
}

export class TennisMatch {
  phase: Phase = 'join'; score: Score; stats: [Stats, Stats]; n = 1; seq = 0; toss = 0; serveBy = 0; hit: HitEv | null = null; f = new Flight(); over: Over | null = null; rally = 0; court = 0;
  pos: [Mover & { at: number }, Mover & { at: number }]; on: [boolean, boolean] = [false, false]; private out: [number, number]; private v: Verdict | null = null; private next = 0; private bots: (Bot | null)[]; private paused = false;
  constructor(public init: Init, private io: IO, now: number) {
    this.score = init.score ?? fresh(init.mode, init.seed & 1); this.stats = init.stats ?? [blank(), blank()]; const b = init.seats.map((s) => s.bot >= 0) as [boolean, boolean]; this.on = [...b]; this.out = [now + PLAY.join, now + PLAY.join]; this.bots = init.seats.map((s, i) => (s.bot >= 0 ? new Bot(this, i, s.bot) : null)); this.pos = [{ x: 0, z: 0, vx: 0, vz: 0, at: now }, { x: 0, z: 0, vx: 0, vz: 0, at: now }]; this.place(now);
  }
  side(i: number) { return sideOf(this.score, i); }
  private place(now: number) { const sv = serverOf(this.score), a = serveSpot(this.score), b = receiveSpot(this.score); this.pos[sv] = { ...a, vx: 0, vz: 0, at: now }; this.pos[1 - sv] = { ...b, vx: 0, vz: 0, at: now }; }
  private all(e: Ev) { for (const i of [0, 1]) if (this.on[i] && !this.bots[i]) this.io.send(i, e); }
  snap(now: number): Snap { return { t: 'snap', now, init: this.init, score: this.score, stats: this.stats, phase: this.phase, n: this.n, toss: this.toss, serveBy: this.serveBy, hit: this.phase === 'rally' ? this.hit : null, pos: this.pos, pause: [0, 1].filter((i) => !this.on[i]).map((i) => ({ seat: i, until: this.out[i]! })), on: this.on, over: this.over }; }
  join(i: number, now: number) {
    this.on[i] = true; this.io.send(i, this.snap(now)); if (this.over) return; if (!this.on[1 - i]) { this.io.send(i, { t: 'pause', seat: 1 - i, until: this.out[1 - i]! }); return; }
    if (this.phase === 'join' || this.paused) { const was = this.paused; this.paused = false; this.all(was ? { t: 'resume' } : this.snap(now)); this.phase = 'dead'; this.next = now + (was ? 1.6 : 2.2); }
  }
  drop(i: number, now: number) { if (!this.on[i] || this.over) return; this.on[i] = false; this.out[i] = now + PLAY.away; if (this.phase === 'join') return; this.paused = true; this.phase = 'pause'; this.hit = null; this.v = null; this.toss = 0; this.all({ t: 'pause', seat: i, until: this.out[i]! }); }
  quit(i: number) { if (!this.over) this.finish(1 - i, 'left'); }
  private finish(w: number, why: Over['why']) { this.phase = 'over'; this.over = { t: 'over', winner: w, why, score: this.score, stats: this.stats }; this.all(this.over); this.io.over(this.over); }
  private serve(now: number, n: number) { this.n = n; this.phase = 'serve'; this.toss = 0; this.hit = null; this.v = null; this.rally = 0; this.court = courtOf(this.score); this.serveBy = now + PLAY.serveClock; this.place(now); this.all({ t: 'point', score: this.score, n, by: this.serveBy }); }
  move(i: number, m: any, now: number) {
    if (this.phase !== 'rally' && this.phase !== 'serve') return; if (!m || !isN(m.x, -20, 20) || !isN(m.z, -25, 25) || !isN(m.vx, -9, 9) || !isN(m.vz, -9, 9) || !isN(m.at, 0, 1e15)) return; const l = this.pos[i]!, at = Math.min(Math.max(m.at, l.at), now + 0.1), dt = at - l.at; if (dt <= 0) return;
    if (this.phase === 'serve' && i === serverOf(this.score)) return; const dx = m.x - l.x, dz = m.z - l.z, d = Math.sqrt(dx * dx + dz * dz), lim = PLAY.run * 1.15 * dt + 0.12, s = this.side(i); let x = m.x, z = m.z, bad = false; if (d > lim) { x = l.x + (dx / d) * lim; z = l.z + (dz / d) * lim; bad = d > lim + 0.35; } if (z * s < 0.45) z = 0.45 * s;
    this.pos[i] = { x, z, vx: m.vx, vz: m.vz, at }; if (bad) this.io.send(i, { t: 'fix', x, z, at }); if (this.on[1 - i] && !this.bots[1 - i]) this.io.mv(1 - i, i, this.pos[i]!);
  }
  startToss(i: number, at: number, now: number) { if (this.phase !== 'serve' || i !== serverOf(this.score) || (this.toss && now < this.toss + PLAY.toss + 0.9)) return false; this.toss = Math.min(Math.max(at, now - 0.4), now + 0.05); this.all({ t: 'toss', at: this.toss, seat: i }); return true; }
  /** يرجع سببًا نصيًا عند الرفض، أو null عند القبول. */
  tryHit(i: number, m: HitMsg, now: number, extra = 0): string | null {
    if (!validHit(m, !!this.bots[i])) return 'bad'; if (m.at > now + 0.75 || m.at < now - PLAY.late) return 'time'; const s = this.side(i); let r: ReturnType<typeof strike>, serve = false;
    if (this.phase === 'serve') { if (i !== serverOf(this.score) || !this.toss) return 'turn'; const at = this.pos[i]!; r = strikeServe({ ...m, x: at.x, z: at.z }, m.at - this.toss, s, this.court, this.init.seed, this.seq + 1, this.n === 2, extra); serve = true; m = { ...m, x: at.x, z: at.z }; if (!r) return 'miss'; if (this.n === 1) this.stats[i]!.first[1]++; }
    else {
      if (this.phase !== 'rally' || !this.hit || this.hit.seat === i) return 'turn'; const l = this.pos[i]!, dx = m.x - l.x, dz = m.z - l.z, dt = m.at - l.at; if (Math.sqrt(dx * dx + dz * dz) > PLAY.run * 1.15 * (dt > 0 ? dt : 0) + 0.45 || m.z * s < 0.3) return 'far';
      const tau = toSim(m.at - this.hit.at); if (tau < 0.08) return 'soon'; r = strike(m, this.f, tau, s, this.hit.serve ? 1 : 0, this.init.seed, this.seq + 1, extra, this.rally); if (!r) return 'miss';
    }
    const from = serve ? { x: r.b.x, y: r.b.y, z: r.b.z } : this.f.at(toSim(m.at - this.hit!.at), { x: 0, y: 0, z: 0 }); r.b.x = from.x; r.b.y = from.y; r.b.z = from.z;
    this.hit = { t: 'hit', seq: ++this.seq, at: m.at, seat: i, b: r.b, k: r.k, g: r.g, kmh: Math.round(r.kmh), serve, x: m.x, z: m.z, hand: r.hand, n: this.rally + 1 }; this.phase = 'rally'; this.toss = 0; this.rally++; if (serve && r.kmh > this.stats[i]!.fast) this.stats[i]!.fast = Math.round(r.kmh);
    this.pos[i] = { ...this.pos[i]!, x: m.x, z: m.z, at: Math.max(this.pos[i]!.at, m.at) }; this.f.run(r.b, this.init.surface); this.v = judge(this.f, s, serve, this.court); this.all(this.hit); for (const b of this.bots) b?.seen(this.hit, now); return null;
  }
  private rule(now: number) {
    const h = this.hit!, v = this.v!, S = h.seat, base = { t: 'call' as const, at: now, x: v.x, z: v.z, near: v.near, in: v.in, rally: this.rally }; this.phase = 'dead'; this.v = null;
    if (v.why === 'let' || (v.why === 'fault' && this.n === 1)) { this.next = now + 1.7; this.nextN = v.why === 'let' ? this.n : 2; if (v.why === 'let' && this.n === 1) this.stats[S]!.first[1]--; this.all({ ...base, why: v.why, winner: -1, score: this.score, stats: this.stats, game: false, set: false, swap: false, n: this.n, next: this.next }); return; }
    let why: Why = v.why === 'fault' ? 'double' : (v.why as Why), w = v.lose ? 1 - S : S; if (why === 'ace' && !h.serve) why = 'winner'; const st = this.stats; if (this.n === 1 && (this.rally > 1 || v.why !== 'fault')) st[serverOf(this.score)]!.first[0]++; if (why === 'ace') st[S]!.aces++; else if (why === 'winner') st[S]!.winners++; else if (why === 'double') st[S]!.doubles++; else st[S]!.errors++;
    st[w]!.points++; const r = point(this.score, w); this.score = r.s; this.nextN = 1; this.next = now + PLAY.between + (r.game || this.rally >= 9 ? PLAY.show : v.near < 0.1 ? PLAY.hawk : 0) + (r.swap ? 1.2 : 0); this.all({ ...base, why, winner: w, score: r.s, stats: st, game: r.game, set: r.set, swap: r.swap, n: this.n, next: this.next }); this.io.score?.(this.score, st); if (r.set) this.done = this.next;
  }
  /** ضد الكمبيوتر فقط: تخطي الإعادة. */
  hurry(now: number) { if (this.phase !== 'dead') return; this.next = Math.min(this.next, now + 0.5); if (this.done) this.done = this.next; }
  private nextN = 1; private done = 0;
  tick(now: number, grace = PLAY.grace) {
    if (this.over) return; const gone = [0, 1].filter((i) => !this.on[i] && now >= this.out[i]!); if (gone.length) { const other = [0, 1].filter((i) => !this.on[i]); if (other.length === 2) { if (this.out[0] === this.out[1]) { this.finish(-1, 'none'); return; } this.finish(this.out[0] > this.out[1] ? 0 : 1, 'left'); return; } this.finish(1 - gone[0]!, 'left'); return; }
    if (this.done && now >= this.done) { this.finish(this.score.winner, 'score'); return; }
    if (this.phase === 'dead' && !this.done && now >= this.next) this.serve(now, this.nextN);
    for (const b of this.bots) b?.tick(now);
    if (this.phase === 'serve') { const i = serverOf(this.score); if (this.toss && now > this.toss + PLAY.toss + 0.95) { this.toss = 0; } if (now > this.serveBy && !this.toss && !this.bots[i]) this.startToss(i, now, now); if (this.toss && now > this.serveBy + 0.3 && now >= this.toss + PLAY.toss + 0.4) { const p = this.pos[i]!; this.tryHit(i, { at: this.toss + PLAY.toss, x: p.x, z: p.z, ax: 0, d: 0.3, p: 0, k: 'kick', run: 0 }, now); } }
    if (this.phase === 'rally' && this.v && now >= this.hit!.at + this.v.t / PLAY.tempo + (this.v.why === 'fault' || this.v.why === 'let' ? 0.05 : this.bots[1 - this.hit!.seat] ? 0.12 : grace)) this.rule(now);
  }
  stakes() { return stake(this.score); }
  labels(): [string, string] { return [label(this.score, 0), label(this.score, 1)]; }
}

/** الكمبيوتر: يرى الضربة بعد زمن رد بشري، ويضرب بنفس الحلّال ونفس الأخطاء. */
class Bot {
  private r: () => number; private wake = 0; private go: Plan | null = null; private at = 0; private last = 0; private dead = false; private tossAt = 0; private L: (typeof LEVELS)[number]; private tick0 = 0; private soft = false;
  constructor(private m: TennisMatch, private i: number, lv: number) { this.L = LEVELS[lv] ?? LEVELS[1]; this.r = rand(m.init.seed ^ 0x51ab, i); }
  private mix(a: readonly [number, number] | readonly number[]) { return a[0]! + (a[1]! - a[0]!) * this.r(); }
  seen(h: HitEv, now: number) { this.go = null; this.wake = Math.max(now, h.at) + this.mix(this.L.react); /* كرة قوية أو بعيدة عن الكمبيوتر تربكه أكثر */ const q = h.seat === this.i || h.serve ? 0 : (h.g === 'perfect' ? 0.4 : 0) + Math.max(0, Math.min(1, (h.kmh - 85) / 50)) * 0.6; this.dead = this.r() < this.L.miss * (h.kmh < 95 && !h.serve ? 0.5 : 1) + this.L.press * q; this.soft = h.kmh < 95 && !h.serve; this.at = 0; }
  tick(now: number) {
    const m = this.m, i = this.i, p = m.pos[i]!, dt = Math.min(0.1, now - (this.last || now)); this.last = now; const s = m.side(i), h = m.hit;
    if (m.phase === 'serve') { if (serverOf(m.score) !== i) { this.go = null; return; } if (!m.toss) { if (!this.tossAt) this.tossAt = now + 1 + this.r() * 0.9; else if (now >= this.tossAt) { this.tossAt = 0; m.startToss(i, now, now); this.tick0 = now + PLAY.toss + (this.r() + this.r() - 1) * this.L.time * 0.9; } } else if (now >= this.tick0) m.tryHit(i, { at: this.tick0, x: p.x, z: p.z, ax: (this.r() * 2 - 1) * this.L.edge, d: 0.5, p: m.n === 2 ? Math.min(0.1, this.L.sv[0]) : this.mix(this.L.sv), k: m.n === 2 || this.L.sv[1] < 0 ? 'kick' : this.r() < 0.65 ? 'serve' : 'sslice', run: 0 }, now, m.n === 2 ? this.L.u * 0.1 : 0.55 + this.L.u * 0.5); return; }
    if (m.phase !== 'rally' || !h) return; let tx: number, tz: number;
    if (h.seat === i) { const g = home(p, s, m.f.bn ? m.f.bx[0]! : 0); tx = g.x; tz = g.z; } else {
      if (now < this.wake) { step(p, p.x, p.z, dt, this.L.run); p.at = now; this.relay(); return; }
      const tau = toSim(now - h.at), v = judge(m.f, m.side(h.seat), h.serve, m.court); if (!this.go) { this.go = plan(m.f, tau, p, s, h.serve ? 1 : 0, this.L.run); if (this.go) this.at = this.go.t + (this.r() + this.r() - 1) * this.L.time * PLAY.tempo; }
      if (!this.go || (!v.in && v.near > 0.35 && m.f.net !== 2)) { step(p, p.x, p.z, dt); p.at = now; this.relay(); return; } tx = this.go.x; tz = this.go.z;
      if (tau >= this.at && !this.dead) { const w = windowOf(m.f, p.x, p.z, s, h.serve ? 1 : 0); if (w && tau >= w.first) { const me = m.pos[1 - i]!, far = me.z * -s, r = this.r(), k: Shot = far < 6 ? (r < 0.45 ? 'lob' : 'top') : r < 0.07 && this.L.edge > 0.6 ? 'drop' : r < 0.25 ? 'slice' : r < 0.6 ? 'top' : 'flat', open = me.x * s > 0 ? -1 : 1, ax = (this.r() < 0.62 ? open : -open) * (this.soft ? Math.min(1, this.L.edge + this.L.punish * 0.5) * (0.75 + 0.25 * this.r()) : this.L.edge * (0.45 + 0.55 * this.r())); m.tryHit(i, { at: now, x: p.x, z: p.z, ax, d: 0.35 + this.r() * 0.6, p: Math.min(1, this.mix(this.L.p) + (this.soft ? this.L.punish : 0)), k, run: Math.min(1, Math.sqrt(p.vx * p.vx + p.vz * p.vz) / PLAY.run) }, now, this.L.u * 0.32 + this.L.wild * Math.min(m.seq > 0 ? m.rally : 0, 16)); return; } }
    }
    step(p, tx, tz, dt, this.L.run); p.at = now; this.relay();
  }
  private relay() { const m = this.m; (m as any).io.mv(1 - this.i, this.i, m.pos[this.i]!); }
}
