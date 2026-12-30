/** طاولة ضرب مشتركة (كيرم وبلياردو): التصويب والسحب، وإعادة محاكاة ضربة الخادم نفسها خطوة بخطوة. */
import type { GameScene, Game3D } from './core';
import { Aim, firstHit } from './aim';
import { DT, stepWorld, type Body, type Ev, type World } from '../../engines/physics';
import { buzz } from '../sound';

export interface CueData { bodies: Body[]; shot: { id: number; start: Body[]; ms: number; seat?: number } | null; cue: { x: number; y: number; r: number } | null; my: boolean; /** مقعدي، لأعرف ضربة خصمي من ضربتي */ seat?: number; spin?: [number, number] }
export interface Skin { ox: number; oy: number; /** ارتفاع مركز القطع لتحويل اللمس */ y: number; /** قرص الضرب، لعرضه عند خصم ليس دوره */ cue: { r: number }; aimY: number; lead: number; draw(b: Body, dt: number): void; sink(b: Body): void; hide(id: number): void; stick?(o: CueData['cue'], dx: number, dy: number, pw: number, mode: 'aim' | 'hit' | 'off', k: number): void; sound(e: Ev): void; strike(p: number): void }
export interface Hooks { power(p: number, mode: 'pull' | 'none'): void; fire(dx: number, dy: number, p: number): void; run(on: boolean): void; /** تصويبي الحالي، ليراه خصمي */ aim?: (o: { x: number; y: number }, dx: number, dy: number, p: number) => void; place?: ((x: number, y: number) => void) | null }

/** كم يظهر تجهيز ضربة الخصم قبل انطلاقها. */
const PRE = 850;
export interface Remote { x: number; y: number; dx: number; dy: number; p: number }
export class CueTable implements Game3D<CueData> {
  d!: CueData; dir: [number, number] = [0, -1]; pw = 0; aim: Aim; private bs: Body[] = []; private ev: Ev[] = []; private f = 0; private end = 0; private t = 0; private k = 0; private seen = -1; running = false; private drag: { kind: 'aim' | 'pull' | 'ball'; a: number; d: [number, number]; x: number; y: number; w: [number, number]; mv: boolean } | null = null; hooks: Hooks = { power() {}, fire() {}, run() {} };
  constructor(private s: GameScene, private world: World, private skin: Skin) {
    this.aim = new Aim(s, skin.aimY); const c = s.canvas; c.style.touchAction = 'none'; c.addEventListener('pointerdown', this.down); c.addEventListener('pointermove', this.move); c.addEventListener('pointerup', this.up); c.addEventListener('pointercancel', this.cancel); s.onView = () => this.d && this.guide();
  }
  update(d: CueData, first: boolean) {
    const was = this.d; this.d = d; if (d.my) this.clear(); if (first) this.seen = d.shot?.id ?? 0;
    if (d.shot && d.shot.id !== this.seen) { this.seen = d.shot.id; this.play(d.shot); return; }
    if (!this.running) { this.settle(); if (d.my && (!was?.my || first)) this.auto(); this.guide(); }
  }
  /* تصويب الخصم الحي: نقترب من آخر وضع وصل بنعومة. */
  private rem: Remote | null = null; private now: Remote | null = null; private pre = 0;
  remote(a: Remote) { if (this.d.my) return; const l = Math.hypot(a.dx, a.dy); if (l < 0.5) return; this.rem = { ...a, dx: a.dx / l, dy: a.dy / l }; this.now ??= { ...this.rem }; this.s.kick(); }
  private clear() { this.rem = this.now = null; }
  private ghost(a: Remote, bodies: Body[]) { const c = bodies.find((b) => b.id === 0), r = c?.r ?? this.skin.cue.r; const o = { x: a.x, y: a.y, r }; this.skin.draw({ ...(c ?? { id: 0, vx: 0, vy: 0, m: 1 }), ...o, in: false }, 0); this.aim.show(o, a.dx, a.dy, bodies.filter((b) => b.id !== 0), this.world, this.skin.ox, this.skin.oy); this.skin.stick?.(o, a.dx, a.dy, a.p, 'aim', 0); this.hooks.power(a.p, 'none'); this.s.canvas.dataset.opp = [a.x, a.y, a.dx, a.dy, a.p].map((v) => v.toFixed(3)).join(); }
  private follow(dt: number): boolean {
    const t = this.rem, n = this.now; if (!t || !n || this.d.my) return false; const k = 1 - Math.exp(-dt / 55); let a = Math.atan2(t.dx * n.dy - t.dy * n.dx, t.dx * n.dx + t.dy * n.dy); const far = Math.abs(a) + Math.abs(t.x - n.x) + Math.abs(t.y - n.y) + Math.abs(t.p - n.p);
    if (far < 0.002) this.now = { ...t }; else { a *= 1 - k; const c = Math.cos(a), s = Math.sin(a); this.now = { x: n.x + (t.x - n.x) * k, y: n.y + (t.y - n.y) * k, p: n.p + (t.p - n.p) * k, dx: t.dx * c - t.dy * s, dy: t.dx * s + t.dy * c }; }
    this.ghost(this.now, this.d.bodies); return far >= 0.002;
  }
  private settle() { for (const b of this.d.bodies) if (b.in) this.skin.hide(b.id); else this.skin.draw(b, 0); if (!this.d.bodies.some((b) => b.id === 0)) this.skin.hide(0); }
  /** توجيه مبدئي نحو أقرب قطعة. */
  private auto() { const c = this.d.cue; if (!c) return; let b: Body | null = null, bd = 1e9; for (const x of this.d.bodies) { if (x.in || x.id === 0) continue; const d = Math.hypot(x.x - c.x, x.y - c.y); if (d < bd) { bd = d; b = x; } } if (b) this.dir = [(b.x - c.x) / bd, (b.y - c.y) / bd]; }
  private play(shot: NonNullable<CueData['shot']>) {
    this.bs = shot.start.map((b) => ({ ...b })); this.ev = []; this.f = this.k = 0; const live = this.now, theirs = shot.seat !== undefined && shot.seat !== this.d.seat; this.clear(); this.pre = theirs ? (live ? 160 : PRE) : 0; this.t = -this.skin.lead - this.pre; this.end = Math.round(shot.ms / 1000 / DT) + 1; this.running = true; this.drag = null; this.pw = 0; this.hooks.run(true); this.aim.hide();
    for (const b of this.bs) if (b.in) this.skin.hide(b.id); else this.skin.draw(b, 0); const c = this.bs.find((b) => b.id === 0)!, v = Math.hypot(c.vx, c.vy) || 1; this.hit = { c: { x: c.x, y: c.y, r: c.r }, dx: c.vx / v, dy: c.vy / v, p: v / 250 }; if (!this.skin.lead) this.skin.strike(this.hit.p); this.s.kick();
  }
  private hit = { c: { x: 0, y: 0, r: 1 }, dx: 0, dy: 0, p: 0 };
  frame(dt: number): boolean {
    if (!this.running) return this.follow(dt); const was = this.t; this.t += Math.min(dt, 250); const h = this.hit, L = this.skin.lead;
    if (this.pre && this.t < -L) { const k = Math.min(1, (this.t + L + this.pre) / this.pre), turn = this.pre < PRE ? 0 : 0.22 * (1 - Math.min(1, k / 0.55)) ** 2, c = Math.cos(turn), s = Math.sin(turn); this.ghost({ x: h.c.x, y: h.c.y, dx: h.dx * c - h.dy * s, dy: h.dx * s + h.dy * c, p: Math.min(1, h.p) * (this.pre < PRE ? 1 : Math.max(0, (k - 0.45) / 0.55)) }, this.bs); return true; }
    if (this.pre) { this.pre = 0; this.aim.hide(); this.hooks.power(0, 'none'); }
    if (L && this.t < 420) this.skin.stick?.(h.c, h.dx, h.dy, h.p, 'hit', Math.max(0, (this.t + L) / L)); else this.skin.stick?.(null, 0, 0, 0, 'off', 0);
    if (this.t < 0) return true; if (was < 0) this.skin.strike(h.p);
    const to = Math.min(this.end, Math.floor(this.t / 1000 / DT)); while (this.f < to) { const live = this.bs.map((b) => b.in); stepWorld(this.bs, this.world, this.f++, this.ev); this.bs.forEach((b, i) => { if (b.in && !live[i]) this.skin.sink(b); }); if (this.skin.stick) for (const b of this.bs) if (!b.in && (b.vx || b.vy || b.rx || b.ry)) this.skin.draw(b, DT); }
    for (; this.k < this.ev.length; this.k++) this.skin.sound(this.ev[this.k]!); if (!this.skin.stick) for (const b of this.bs) if (!b.in) this.skin.draw(b, 0);
    if (this.f < this.end) return true; this.running = false; this.check(); this.settle(); this.hooks.run(false); if (this.d.my) this.auto(); this.guide(); return true;
  }
  /** فرق مواقع القطع بين محاكاة هذا الجهاز ونتيجة الخادم (تقرؤه الاختبارات). القطع التي يعيدها الحكم للوسط مستثناة. */
  private check() { let m = 0; for (const b of this.bs) { const s = this.d.shot && this.d.bodies.find((x) => x.id === b.id); if (s && b.id && !b.in && !s.in) m = Math.max(m, Math.hypot(b.x - s.x, b.y - s.y)); } this.s.canvas.dataset.drift = m.toFixed(6); this.s.canvas.dataset.shots = String(+(this.s.canvas.dataset.shots ?? 0) + 1); }
  ready() { return this.d.my && !!this.d.cue && !this.running; }
  guide() { const c = this.d.cue; this.s.canvas.dataset.dir = this.dir.map((v) => v.toFixed(5)).join(); if (this.running) return; if (!c || !this.d.my) { if (this.now && !this.d.my) { this.ghost(this.now, this.d.bodies); this.s.kick(); return; } this.aim.hide(); this.skin.stick?.(null, 0, 0, 0, 'off', 0); this.s.kick(); return; } this.aim.show(c, this.dir[0], this.dir[1], this.d.bodies.filter((b) => b.id !== 0), this.world, this.skin.ox, this.skin.oy); this.skin.stick?.(c, this.dir[0], this.dir[1], this.pw, 'aim', 0); this.hooks.aim?.(c, this.dir[0], this.dir[1], this.pw); this.s.kick(); }
  setPower(p: number) { this.pw = p; this.guide(); }
  /** نقطة التماس المحسوبة، للاختبار ولزاوية الكاميرا المنخفضة. */
  target() { const c = this.d.cue!; return firstHit(c, this.dir[0], this.dir[1], this.d.bodies.filter((b) => b.id !== 0), this.world); }
  shoot(p = this.pw) { if (!this.ready() || p < 0.04) { this.setPower(0); return; } const [x, y] = this.dir, l = Math.hypot(x, y); this.hooks.fire(x / l, y / l, Math.min(1, p)); buzz(12); this.setPower(0); }

  /* اللمس: من المضرب نفسه = سحب للخلف وإطلاق. من أي مكان آخر = توجيه فقط. */
  private pt(e: PointerEvent): [number, number] | null { const p = this.s.toPlane(e.clientX, e.clientY, this.skin.y); return p && [p.x + this.skin.ox, p.z + this.skin.oy]; }
  private down = (e: PointerEvent) => { if (!this.ready() || this.drag) return; const p = this.pt(e); if (!p) return; const c = this.d.cue!, near = Math.hypot(p[0] - c.x, p[1] - c.y) / this.s.upx < Math.max(30, (c.r / this.s.upx) * 1.5); this.s.canvas.setPointerCapture(e.pointerId); this.drag = { kind: near ? (this.hooks.place ? 'ball' : 'pull') : 'aim', a: Math.atan2(p[1] - c.y, p[0] - c.x), d: [...this.dir], x: e.clientX, y: e.clientY, w: p, mv: false }; };
  private move = (e: PointerEvent) => {
    const d = this.drag; if (!d || !this.ready()) return; const p = this.pt(e); if (!p) return; const c = this.d.cue!, px = Math.hypot(e.clientX - d.x, e.clientY - d.y);
    if (d.kind === 'ball') { if (px > 4) { d.mv = true; this.hooks.place?.(p[0], p[1]); } return; }
    if (d.kind === 'pull') { if (px < 9) { this.pw = 0; this.hooks.power(0, 'pull'); this.guide(); return; } d.mv = true; const x = d.w[0] - p[0], y = d.w[1] - p[1], l = Math.hypot(x, y) || 1; this.dir = [x / l, y / l]; this.pw = this.out(e) ? 0 : Math.min(1, (px - 9) / 125); this.hooks.power(this.pw, 'pull'); this.guide(); return; }
    const r = Math.atan2(p[1] - c.y, p[0] - c.x) - d.a; if (px > 5) d.mv = true; if (!d.mv) return; const q = Math.cos(r), s = Math.sin(r); this.dir = [d.d[0] * q - d.d[1] * s, d.d[0] * s + d.d[1] * q]; this.guide();
  };
  private out(e: PointerEvent) { const b = (this.s.host.closest('.stage') ?? this.s.host).getBoundingClientRect(); return e.clientX < b.left + 2 || e.clientX > b.right - 2 || e.clientY < b.top || e.clientY > b.bottom; }
  private up = (e: PointerEvent) => { const d = this.drag; this.drag = null; if (!d || !this.ready()) return; if (d.kind === 'pull') { const p = this.out(e) ? 0 : this.pw; this.hooks.power(0, 'none'); if (p >= 0.04) this.shoot(p); else this.setPower(0); return; } if (d.kind === 'aim' && !d.mv) { const p = this.pt(e), c = this.d.cue!; if (p) { const x = p[0] - c.x, y = p[1] - c.y, l = Math.hypot(x, y); if (l > 1) { this.dir = [x / l, y / l]; this.guide(); } } } };
  private cancel = () => { this.drag = null; this.pw = 0; this.hooks.power(0, 'none'); this.guide(); };
}
