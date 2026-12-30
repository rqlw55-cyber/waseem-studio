/** حالة اللعب في الجوال: توقّع فوري لضربتي، تنعيم حركة الخصم، وتحريك تلقائي. لا رسم هنا. */
import { COURT, PLAY, type Shot } from '../../shared/tennis/config';
import { Flight, toReal, toSim } from '../../shared/tennis/sim';
import { gradeOf, heat, judge, receiveSpot, serveSpot, strike, strikeServe, tossY, type CallEv, type Grade, type HitEv, type HitMsg, type Over, type Snap } from '../../shared/tennis/match';
import { home, plan, step, windowOf, type Mover, type Plan } from '../../shared/tennis/move';
import { courtOf, serverOf, sideOf, type Score } from '../../shared/tennis/rules';
import type { In, Link } from './link';
export interface Swing { ax: number; d: number; p: number; k: Shot }
/** ضربة الأمان حين لا يسحب اللاعب: هادئة وفي وسط الملعب. */
const SAFE: Swing = { ax: 0, d: 0.25, p: 0.1, k: 'top' }, SAFE_SERVE: Swing = { ax: 0, d: 0.4, p: 0.2, k: 'kick' };
export interface Fx { hit(e: HitEv, mine: boolean, inS: number): void; prep(seat: number, p: Plan, shot: Shot): void; bounce(x: number, z: number, v: number, n: number): void; net(tape: boolean): void; toss(seat: number, at: number): void; point(sc: Score, n: number): void; call(c: CallEv): void; swap(): void; grade(g: Grade | 'miss'): void; whiff(k: Shot, hand: number): void; snap(s: Snap): void; pause(p: { seat: number; until: number } | null): void; over(o: Over): void; emote(seat: number, e: number): void }
const zero = (): Mover => ({ x: 0, z: 0, vx: 0, vz: 0 });
export class Play {
  now = 0; score!: Score; snap: Snap | null = null; phase: Snap['phase'] = 'join'; n = 1; court = 0; hit: HitEv | null = null; f = new Flight(); toss = 0; serveBy = 0; next = 0; call: CallEv | null = null; over: Over | null = null; pause: { seat: number; until: number } | null = null;
  me = zero(); opp = zero(); ball = { x: 0, y: 1, z: 0, on: false, held: -1, tau: 0 }; plan: Plan | null = null; /** لحظة رفع الإصبع المثالية */ ideal = 0; stick = { x: 0, z: 0, on: false }; auto = true; charging = false; aim: Swing | null = null;
  private oppPlan: Plan | null = null; private buf: (Mover & { at: number })[] = []; private pend: (Swing & { at: number; own: boolean }) | null = null; /** آخر سحبة محفوظة حتى تصل الكرة */ private want: (Swing & { rel: number }) | null = null; private leave = false; /** متى يبدأ لاعبي يتحرك للكرة */ private held = 0; private lag = 0; private lagT = 0; private lagD = 0.2; private fix = { x: 0, y: 0, z: 0, t: -9 }; private seen = 0; private netSeen = false; private last = 0; private o = { x: 0, y: 0, z: 0 }; private tail = 0; private sentAt = 0; private swapAt = 0; private flip = false; private pendScore: Score | null = null; private spin = 0;
  constructor(public link: Link, public seat: number, private fx: Fx) {}
  get other() { return 1 - this.seat; }
  /** جهتي من الملعب: ثابتة أثناء النقطة، وتتبدل مع تبديل الجهات. */
  side = 1; get serving() { return this.phase === 'serve' && serverOf(this.score) === this.seat; }
  ev(e: In) {
    const now = this.link.now(); switch (e.t) {
      case 'snap': { this.snap = e; this.score = e.score; this.phase = e.phase; this.n = e.n; this.toss = e.toss; this.serveBy = e.serveBy; this.over = e.over; this.court = courtOf(e.score); this.side = sideOf(e.score, this.seat); this.buf = []; this.pend = this.want = null; this.plan = null; const a = e.pos[this.seat]!, b = e.pos[this.other]!; Object.assign(this.me, { x: a.x, z: a.z, vx: 0, vz: 0 }); Object.assign(this.opp, { x: b.x, z: b.z, vx: 0, vz: 0 }); this.fx.snap(e); if (e.hit) this.take(e.hit, now); else this.hit = null; if (e.over) this.fx.over(e.over); break; }
      case 'point': this.fixSide(); this.score = e.score; this.court = courtOf(e.score); this.side = sideOf(e.score, this.seat); this.n = e.n; this.phase = 'serve'; this.serveBy = e.by; this.toss = 0; this.hit = null; this.call = null; this.plan = null; this.pend = this.want = null; this.buf = []; this.pause = null; this.fx.point(e.score, e.n); break;
      case 'toss': if (e.seat === this.seat && this.toss) { this.toss = e.at; break; } this.toss = e.at; this.fx.toss(e.seat, e.at); break;
      case 'hit': this.take(e, now); break;
      case 'call': this.call = e; this.pendScore = e.score; this.phase = 'dead'; this.next = e.next; this.pend = this.want = null; this.plan = null; this.swapAt = e.swap ? e.next - 1.1 : 0; this.fx.call(e); if (!e.swap) this.score = e.score; else this.flip = true; break;
      case 'pause': this.pause = { seat: e.seat, until: e.until }; this.phase = 'pause'; this.hit = null; this.toss = 0; this.pend = this.want = null; this.plan = null; this.fx.pause(this.pause); break;
      case 'resume': this.pause = null; this.phase = 'dead'; this.next = now + 1.6; this.fx.pause(null); break;
      case 'over': this.over = e; this.phase = 'over'; this.pend = null; this.fx.over(e); break;
      case 'fix': if (e.x !== this.me.x) { this.me.x += (e.x - this.me.x) * 0.5; this.me.z += (e.z - this.me.z) * 0.5; } break;
      case 'rej': if (this.hit?.seat === this.seat && this.pred && this.prev) { const p = this.prev; this.pred = false; this.hit = p; this.f.run(p.b, this.snap!.init.surface); this.lag = 0; } break;
      case 'emote': this.fx.emote(e.seat, e.e); break;
    }
  }
  private fixSide() { if (this.flip) { this.flip = false; this.score = this.pendScore!; this.side = sideOf(this.score, this.seat); for (const [m, i] of [[this.me, this.seat], [this.opp, this.other]] as const) { const g = this.spot(i); Object.assign(m, { x: g.x, z: g.z + Math.sign(g.z) * 0.8, vx: 0, vz: 0 }); } this.fx.swap(); } this.swapAt = 0; }
  mv(m: Mover & { at: number }) { if (this.buf.length && m.at <= this.buf[this.buf.length - 1]!.at) return; this.buf.push({ ...m }); if (this.buf.length > 14) this.buf.shift(); }
  hurry(at: number) { this.next = Math.min(this.next, at); if (this.swapAt) this.swapAt = Math.min(this.swapAt, at - 0.4); }
  private pred = false; private prev: HitEv | null = null;
  private take(h: HitEv, now: number) {
    if (this.hit && h.seq === this.hit.seq && this.pred) { // تأكيد ضربتي: لو اختلفت قليلًا نصححها بنعومة خلال 150ms
      this.pred = false; const a = this.hit.b, b = h.b, d = Math.abs(a.vx - b.vx) + Math.abs(a.vy - b.vy) + Math.abs(a.vz - b.vz) + Math.abs(a.x - b.x) + Math.abs(a.z - b.z) + Math.abs(h.at - this.hit.at); if (d > 1e-6) { const x = this.ball.x, y = this.ball.y, z = this.ball.z; this.hit = h; this.f.run(h.b, this.snap!.init.surface); this.f.at(toSim(now - h.at), this.o); this.fix = { x: x - this.o.x, y: y - this.o.y, z: z - this.o.z, t: now }; } return; }
    const mine = h.seat === this.seat; this.hit = h; this.phase = 'rally'; this.toss = 0; this.seen = 0; this.netSeen = false; this.pend = this.want = null; this.f.run(h.b, this.snap!.init.surface); this.lag = mine ? 0 : Math.max(0, now - h.at); this.lagT = now; this.lagD = Math.max(0.2, this.lag * 2); this.tail = 0; this.fx.hit(h, mine, mine ? 0 : 0.045);
    if (!mine) { this.think(now); this.oppPlan = null; } else { this.plan = null; this.oppThink(now); }
  }
  private think(now: number) { const h = this.hit!, v = judge(this.f, -this.side, h.serve, this.court); /* كرة طالعة بوضوح: لا نلمسها إلا إذا سحب اللاعب */ this.leave = !v.in && v.near > 0.12; const bot = this.snap!.init.seats[this.other]!.bot; this.held = h.serve ? 0 : h.at + (h.g !== 'perfect' ? 0 : bot < 0 ? PLAY.stun : bot * PLAY.stunBot) + heat(h.n) * (bot < 0 ? PLAY.tire : PLAY.tireBot); this.plan = plan(this.f, toSim(Math.max(now, this.held) - h.at), this.me, this.side, h.serve ? 1 : 0); if (this.plan) { this.ideal = h.at + toReal(this.plan.t); this.fx.prep(this.seat, this.plan, this.plan.y > 1.95 ? 'smash' : this.plan.air ? 'volley' : 'top'); } }
  private oppThink(now: number) { const h = this.hit!; this.oppPlan = plan(this.f, Math.max(0, toSim(now - h.at)), this.opp, -this.side, h.serve ? 1 : 0); if (this.oppPlan) this.fx.prep(this.other, this.oppPlan, this.oppPlan.y > 1.95 ? 'smash' : this.oppPlan.air ? 'volley' : 'top'); }
  /** كم باقي على ضربة اللاعب المتوقعة، بالثواني. */
  until(seat: number) { const p = seat === this.seat ? this.plan : this.oppPlan; return p && this.hit ? this.hit.at + toReal(p.t) - this.now : 9; }
  tapToss() { if (!this.serving || this.toss || this.now < this.serveBy - PLAY.serveClock + 0.35) return false; const at = this.now; this.toss = at; this.link.toss(at); this.fx.toss(this.seat, at); return true; }
  /** رفع الإصبع: السحبة تُحفظ وتُنفذ وقت وصول الكرة. لا تضيع سحبة لأنها بدري. */
  release(s: Swing) {
    if (this.serving) { if (!this.toss && !this.tapToss()) return; } else if (this.phase !== 'rally' || !this.hit || this.hit.seat === this.seat) return;
    if (!this.pend) this.want = { ...s, rel: this.now };
  }
  /** السحبة المحفوظة: نبقي علامة الهدف على الملعب حتى تُنفذ. */
  get queued(): Swing | null { return this.want ?? (this.pend?.own ? this.pend : null); }
  /** متى نضرب؟ مع سحبة: لحظة الكمال إن كان توقيتها قريبًا، وبعدها بقليل واللاعب واقف مرتاح إن كانت بدري، وفورًا إن تأخرت. بلا سحبة: ننتظر آخر لحظة مريحة ثم نرد ضربة أمان. */
  private decide(now: number) {
    if (this.pend) return; const L = PLAY.lead, sv = this.serving, w = this.want; let ideal: number, last: number;
    if (sv) { if (!this.toss) return; ideal = this.toss + PLAY.toss; last = ideal + 0.34; }
    else { const p = this.plan, h = this.hit; if (this.phase !== 'rally' || !h || h.seat === this.seat || !p) return; const v = windowOf(this.f, p.x, p.z, this.side, h.serve ? 1 : 0); ideal = v ? h.at + toReal(v.ideal) : this.ideal; last = v ? h.at + toReal(v.last) - 0.02 : ideal + 0.1; }
    let s: Swing, at: number; if (w) { const early = ideal - L - w.rel; s = early > PLAY.snap && !sv ? { ...w, ax: w.ax * 0.8, p: w.p * 0.7 } : w; at = early > PLAY.snap ? Math.min(last, ideal + PLAY.good * 0.55) : ideal; }
    else { const wait = Math.min(last, ideal + (this.charging ? 0.3 : PLAY.auto)); if (now + L < wait) return; if (this.charging && this.aim) s = this.aim; else { if (!sv && this.leave) return; s = sv ? SAFE_SERVE : SAFE; } at = wait; }
    if (now + L < at) return; /* لو علّقت الصورة لحظة الضرب لا تضيع الكرة: نضرب بآخر وقت كان ممكنًا (ربع ثانية كحد أقصى) */ at = Math.min(Math.max(at, now + L), Math.max(last, now - 0.25)); this.want = null; this.pend = { ax: s.ax, d: s.d, p: s.p, k: s.k, at, own: s !== SAFE && s !== SAFE_SERVE }; if (sv) return;
    this.f.at(toSim(at - this.hit!.at), this.o); this.fx.hit({ t: 'hit', seq: -1, at, seat: this.seat, b: { ...this.o, vx: 0, vy: 0, vz: 0, wx: 0, wy: 0, wz: 0 }, k: this.kind(s.k, this.o.y, toSim(at - this.hit!.at)), g: 'good', kmh: 0, serve: false, x: this.me.x, z: this.me.z, hand: (this.o.x - this.me.x) * this.side >= 0 ? 1 : -1, n: 0 }, true, Math.max(0, at - now));
  }
  private kind(k: Shot, y: number, tau: number): Shot { return y > 1.95 ? 'smash' : tau < this.f.bounceT(0) && k !== 'lob' && k !== 'drop' ? 'volley' : k; }
  private fire(now: number) {
    const s = this.pend!, R = (v: number) => Math.round(v * 1e4) / 1e4, m: HitMsg = { at: Math.min(now, s.at), x: R(this.me.x), z: R(this.me.z), ax: R(s.ax), d: R(s.d), p: R(s.p), k: s.k, run: R(Math.min(1, Math.hypot(this.me.vx, this.me.vz) / PLAY.run)) }, init = this.snap!.init, seq = (this.last = Math.max(this.last, this.hit?.seq ?? 0)) + 1;
    if (this.serving) { this.pend = null; const r = strikeServe({ ...m, x: this.me.x, z: this.me.z }, m.at - this.toss, this.side, this.court, init.seed, seq, this.n === 2); if (!r) return; if (s.own) this.fx.grade(r.g); this.predict({ t: 'hit', seq, at: m.at, seat: this.seat, b: r.b, k: r.k, g: r.g, kmh: Math.round(r.kmh), serve: true, x: this.me.x, z: this.me.z, hand: 1, n: 1 }, now); this.link.hit(m); return; }
    const h = this.hit!, tau = toSim(m.at - h.at), min = h.serve ? 1 : 0, w = windowOf(this.f, m.x, m.z, this.side, min); /* لم تدخل المتناول بعد: نؤجل وقت الضربة نفسه، حتى لا تُرسل بوقت قديم فيرفضها الخادم */ if (w && tau < w.first) { s.at = h.at + toReal(w.first) + 0.005; return; } if (!w && this.plan && tau < this.plan.t + 0.2) { s.at = now + 0.001; return; }
    this.pend = null; const r = strike(m, this.f, tau, this.side, min, init.seed, seq, 0, h.n); if (!r) { this.plan = null; this.fx.grade('miss'); this.fx.whiff(s.k, 1); return; } this.f.at(tau, this.o); r.b.x = this.o.x; r.b.y = this.o.y; r.b.z = this.o.z; if (s.own) this.fx.grade(r.g); this.prev = h; this.predict({ t: 'hit', seq, at: m.at, seat: this.seat, b: r.b, k: r.k, g: r.g, kmh: Math.round(r.kmh), serve: false, x: m.x, z: m.z, hand: r.hand, n: h.n + 1 }, now); this.link.hit(m);
  }
  private predict(h: HitEv, now: number) { this.pred = false; this.take(h, now); this.pred = true; this.last = Math.max(this.last, h.seq); }
  /** تأخير مؤشر التوقيت: كم باقي على لحظة الرفع المثالية (ثوانٍ). */
  get cue() { return this.serving ? (this.toss ? this.toss + PLAY.toss - PLAY.lead * 0.5 - this.now : 9) : this.phase === 'rally' && this.hit && this.hit.seat !== this.seat && this.plan ? this.ideal - PLAY.lead - this.now : 9; }
  preview(): Grade { return gradeOf(-this.cue); }
  frame(dt: number) {
    this.link.pump(); const now = (this.now = this.link.now()); if (!this.score) return; const me = this.me, s = this.side; if (this.hit) this.last = Math.max(this.last, this.hit.seq);
    if (this.swapAt && now > this.swapAt) this.fixSide();
    // ───── حركتي
    let tx = me.x, tz = me.z, max: number = PLAY.run; if (this.phase === 'rally' && this.hit) { if (this.hit.seat !== this.seat && this.plan) { if (now >= this.held) { tx = this.plan.x; tz = this.plan.z; } } else if (this.hit.seat === this.seat) { const g = home(me, s, this.f.bn ? this.f.bx[0]! : 0); tx = g.x; tz = g.z; if (now - this.hit.at < 0.28) { tx = me.x + me.vx * 0.1; tz = me.z + me.vz * 0.1; } } }
    else if (this.phase === 'dead' && this.call && !this.over && now > this.next - 1.9 && !this.swapAt) { const g = this.spot(this.seat); tx = g.x; tz = g.z; max = 3.6; } else if (this.phase === 'serve') { const g = this.spot(this.seat); if (Math.hypot(g.x - me.x, g.z - me.z) > 0.02 && !this.stick.on) { tx = g.x; tz = g.z; } }
    const free = this.phase === 'rally' || (this.phase === 'serve' && !this.serving); if (free && this.stick.on) { if (this.auto && this.plan && this.hit?.seat !== this.seat) { tx += this.stick.x * s * 0.9; tz += this.stick.z * s * 0.9; } else { tx = me.x + this.stick.x * s * 3; tz = me.z + this.stick.z * s * 3; } } else if (free && !this.auto) { tx = me.x; tz = me.z; }
    for (let left = Math.min(dt, 0.1); left > 1e-4; left -= 1 / 120) step(me, tx, tz, Math.min(left, 1 / 120), max); if (me.z * s < 0.5) { me.z = 0.5 * s; me.vz = 0; } if (free && !this.serving) this.link.move(me);
    // ───── الخصم: نعرضه متأخرًا 100ms وبتنعيم، مع تقدير محدود عند انقطاع التحديثات
    const op = this.opp, B = this.buf; if (B.length && (this.phase === 'rally' || this.phase === 'serve')) { const t = now - (this.link.local ? 0 : 0.1 + this.link.rtt / 2); let a = B[0]!, b = B[B.length - 1]!; for (let i = B.length - 1; i > 0; i--) if (B[i - 1]!.at <= t) { a = B[i - 1]!; b = B[i]!; break; } let x: number, z: number; if (t >= b.at) { const e = Math.min(0.15, t - b.at); x = b.x + b.vx * e; z = b.z + b.vz * e; } else { const k = b.at > a.at ? Math.max(0, (t - a.at) / (b.at - a.at)) : 1; x = a.x + (b.x - a.x) * k; z = a.z + (b.z - a.z) * k; } this.glide(op, x, z, dt, 18); }
    else if ((this.phase === 'dead' && this.call && !this.over && now > this.next - 1.9 && !this.swapAt) || this.phase === 'serve') { const g = this.spot(this.other); step(op, g.x, g.z, Math.min(dt, 0.05), 3.6); } else if (this.phase !== 'rally') step(op, op.x, op.z, Math.min(dt, 0.05)); else step(op, op.x + op.vx * 0.1, op.z + op.vz * 0.1, Math.min(dt, 0.05));
    this.decide(now); if (this.pend && now >= this.pend.at) this.fire(now);
    if (this.phase === 'rally' && this.hit?.seat !== this.seat && this.plan && !this.pend && now > this.ideal + 0.5) this.plan = null;
    this.ballAt(now, dt);
  }
  private glide(m: Mover, x: number, z: number, dt: number, k: number) { const e = 1 - Math.exp(-k * dt), nx = m.x + (x - m.x) * e, nz = m.z + (z - m.z) * e, d = Math.max(dt, 1e-3), vx = (nx - m.x) / d, vz = (nz - m.z) / d, u = 1 - Math.exp(-14 * dt); m.vx += (vx - m.vx) * u; m.vz += (vz - m.vz) * u; m.x = nx; m.z = nz; }
  spot(seat: number) { return serverOf(this.score) === seat ? serveSpot(this.score) : receiveSpot(this.score); }
  private ballAt(now: number, dt: number) {
    const b = this.ball; if (this.hit) {
      const h = this.hit; if (h.seat !== this.seat) { const k = Math.min(1, (now - this.lagT) / this.lagD); this.tail = this.lag * (1 - k); } else if (!this.link.local && this.oppPlan && this.phase === 'rally') { const t = toSim(now - h.at), a = Math.max(0, this.oppPlan.t - 0.6), k = Math.min(1, Math.max(0, (t - a) / 0.6)); this.tail = Math.min(0.35, this.link.rtt) * k; } else this.tail *= Math.exp(-6 * dt);
      const tau = Math.max(0, toSim(now - h.at - this.tail)); this.f.at(tau, b); b.tau = tau; b.on = true; b.held = -1; const e = (now - this.fix.t) / 0.15; if (e < 1) { const k = (1 - e) * (1 - e); b.x += this.fix.x * k; b.y += this.fix.y * k; b.z += this.fix.z * k; }
      while (this.seen < Math.min(8, this.f.bn) && this.f.bounceT(this.seen) <= tau) { this.fx.bounce(this.f.bx[this.seen]!, this.f.bz[this.seen]!, this.f.bv[this.seen]!, this.seen); this.seen++; } if (!this.netSeen && this.f.net && tau * 240 >= this.f.netT) { this.netSeen = true; this.fx.net(this.f.net === 1); } return;
    }
    if (this.phase === 'serve') { const sv = serverOf(this.score), m = sv === this.seat ? this.me : this.opp, sd = sv === this.seat ? this.side : -this.side, t = this.toss ? now - this.toss : -1; b.on = true; if (t < 0) { b.held = sv; return; } b.held = -1; const k = Math.min(1, t / PLAY.toss); b.x = m.x + sd * (-0.12 + 0.37 * k); b.z = m.z - sd * (0.42 + 0.03 * k); b.y = Math.max(0.0335, tossY(t)); return; }
    b.on = false;
  }
  get baseline() { return COURT.half; }
}
