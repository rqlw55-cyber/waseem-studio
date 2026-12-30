/** مؤشر التصويب: خط عاجي بحافة فحمية، قرص شبح عند نقطة التماس المحسوبة، واتجاه أول ارتداد. السماكة ثابتة بالبكسل. */
import * as T from 'three';
import type { GameScene } from './core';
import { HEX } from './materials';
import type { Body, World } from '../../engines/physics';
export interface Hit { t: number; ball: Body | null; rail: 'x' | 'y' | null }
/** أول اصطدام لقرص نصف قطره r يتحرك من o باتجاه d. */
export function firstHit(o: { x: number; y: number; r: number }, dx: number, dy: number, list: Body[], w: World): Hit {
  let t = 1e9, ball: Body | null = null, rail: Hit['rail'] = null;
  for (const b of list) { if (b.in) continue; const ex = b.x - o.x, ey = b.y - o.y, p = ex * dx + ey * dy, R = b.r + o.r, h = ex * ex + ey * ey - p * p; if (p > 0 && h < R * R) { const q = p - Math.sqrt(R * R - h); if (q < t && q > -0.01) { t = Math.max(0, q); ball = b; } } }
  for (const [v, d, m, k] of [[o.x, dx, w.w, 'x'], [o.y, dy, w.h, 'y']] as const) { const q = d > 0 ? (m - o.r - v) / d : d < 0 ? (o.r - v) / d : 1e9; if (q < t) { t = q; ball = null; rail = k; } }
  return { t, ball, rail };
}
const DASH = 7;
export class Aim {
  g = new T.Group(); private line: T.Mesh; private edge: T.Mesh; private tgt: T.Mesh; private tgtE: T.Mesh; private ghost = new T.Group(); private ring: T.Mesh; private ringE: T.Mesh; private dash: T.Mesh[] = [];
  constructor(private s: GameScene, private y: number) {
    const plane = new T.PlaneGeometry(1, 1); plane.rotateX(-Math.PI / 2); const m = (h: string, o = 1) => s.mats.flat(h, o, { depthTest: false, depthWrite: false, transparent: true }), mk = (geo: T.BufferGeometry, mat: T.Material, k: number, to: T.Object3D = this.g) => { const x = new T.Mesh(geo, mat); x.renderOrder = 50 + k; to.add(x); return x; };
    const iv = m(HEX.aim), ink = m('#17181a', 0.85); this.edge = mk(plane, ink, 0); this.tgtE = mk(plane, ink, 0); this.line = mk(plane, iv, 2); this.tgt = mk(plane, iv, 2); const disc = new T.CircleGeometry(1, 48); disc.rotateX(-Math.PI / 2); mk(disc, m(HEX.aim, 0.3), 1, this.ghost);
    const r = new T.RingGeometry(0.9, 1, 48); r.rotateX(-Math.PI / 2); this.ringE = mk(r.clone(), ink, 1, this.ghost); this.ring = mk(r, iv, 2, this.ghost); for (let i = 0; i < DASH; i++) { this.dash.push(mk(plane, ink, 0), mk(plane, iv, 2)); } this.g.add(this.ghost); this.g.visible = false; s.root.add(this.g);
  }
  private seg(m: T.Mesh, x0: number, z0: number, x1: number, z1: number, px: number) { const d = Math.hypot(x1 - x0, z1 - z0); m.visible = d > 0.05; if (!m.visible) return; m.position.set((x0 + x1) / 2, this.y, (z0 + z1) / 2); m.rotation.y = -Math.atan2(z1 - z0, x1 - x0); m.scale.set(d + (px > 4 ? this.s.upx : 0), 1, px * this.s.upx); }
  hide() { this.g.visible = false; }
  /** toW: من إحداثيات القواعد إلى المشهد. */
  show(o: { x: number; y: number; r: number }, dx: number, dy: number, list: Body[], w: World, ox: number, oy: number) {
    const h = firstHit(o, dx, dy, list, w), gx = o.x + dx * h.t, gy = o.y + dy * h.t; this.g.visible = true;
    const from = Math.min(h.t, o.r), end = Math.max(from, h.t - o.r); this.seg(this.edge, o.x + dx * from - ox, o.y + dy * from - oy, o.x + dx * end - ox, o.y + dy * end - oy, 5.6); this.seg(this.line, o.x + dx * from - ox, o.y + dy * from - oy, o.x + dx * end - ox, o.y + dy * end - oy, 3.6);
    this.ghost.position.set(gx - ox, this.y, gy - oy); this.ghost.scale.setScalar(o.r); this.ringE.scale.setScalar(1 + (1.2 * this.s.upx) / o.r);
    if (h.ball) { const ex = h.ball.x - gx, ey = h.ball.y - gy, d = Math.hypot(ex, ey) || 1, cut = Math.max(0.25, (ex * dx + ey * dy) / d), a = h.ball.r + 0.4, L = Math.min(3 + 8 * cut, Math.max(0, firstHit(h.ball, ex / d, ey / d, list.filter((b) => b !== h.ball), w).t - a + h.ball.r)); for (const [m, px] of [[this.tgtE, 4.6], [this.tgt, 2.6]] as const) this.seg(m, h.ball.x + (ex / d) * a - ox, h.ball.y + (ey / d) * a - oy, h.ball.x + (ex / d) * (a + L) - ox, h.ball.y + (ey / d) * (a + L) - oy, px); } else this.tgt.visible = this.tgtE.visible = false;
    // ارتداد الحافة: متقطع وقصير، ويقف عند أي قطعة في طريقه
    let rx = 0, ry = 0, room = 0; if (h.rail) { rx = h.rail === 'x' ? -dx * w.cushion : dx; ry = h.rail === 'y' ? -dy * w.cushion : dy; const l = Math.hypot(rx, ry); rx /= l; ry /= l; room = Math.min(15, firstHit({ x: gx, y: gy, r: o.r }, rx, ry, list, w).t); }
    for (let i = 0; i < DASH; i++) { const a = o.r + 0.4 + i * 2, b = a + 1.15, on = h.rail && b < room; for (const [k, px] of [[0, 4.4], [1, 2.4]] as const) { const m = this.dash[i * 2 + k]!; if (on) this.seg(m, gx + rx * a - ox, gy + ry * a - oy, gx + rx * b - ox, gy + ry * b - oy, px); else m.visible = false; } }
  }
}
