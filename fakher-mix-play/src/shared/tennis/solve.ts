/** حلّال الضربة: من نقطة هدف ونوع إلى سرعة ودوران، على نفس الفيزياء بالضبط. */
import { BALL, COURT, DT, HZ, SHOTS, SPIN_MAX, type Shot } from './config';
import { air, gauss, netAt, type Ball } from './sim';
export interface Solved { b: Ball; kmh: number; clear: number; err: number }
const t0: Ball = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, wx: 0, wy: 0, wz: 0 };
/** يطير بدون أرض حتى الخطوة n، ويسجل ارتفاع العبور فوق الشبكة. */
function reach(b: Ball, n: number, o: Ball) { Object.assign(o, b); let clear = 99; for (let i = 0; i < n; i++) { const z = o.z, y = o.y, x = o.x; air(o, DT); if (z > 0 !== o.z > 0) { const k = z / (z - o.z), nx = x + (o.x - x) * k; clear = nx > COURT.post || nx < -COURT.post ? 98 : y + (o.y - y) * k - BALL.r - netAt(nx); } } return clear; }
export function solve(from: { x: number; y: number; z: number }, tx: number, tz: number, shot: Shot, power: number): Solved {
  const S = SHOTS[shot], dx = tx - from.x, dz = tz - from.z, dist = Math.sqrt(dx * dx + dz * dz) || 1, ux = dx / dist, uz = dz / dist, kmh = S.v[0] + (S.v[1] - S.v[0]) * power;
  let top = S.top, side = S.side * (from.x * uz > 0 ? 1 : -1); if (top > SPIN_MAX) top = SPIN_MAX; if (side > SPIN_MAX) side = SPIN_MAX;
  const b: Ball = { x: from.x, y: from.y, z: from.z, vx: 0, vy: 0, vz: 0, wx: uz * top, wy: side, wz: -ux * top }; let T = dist / ((kmh / 3.6) * 0.82), best = 99, clear = 0;
  for (let tries = 0; tries < 12; tries++) {
    let n = Math.round(T * HZ); if (n < 24) n = 24; if (n > 1000) n = 1000; const t = n * DT; b.vx = (dx / t) * 1.15; b.vz = (dz / t) * 1.15; b.vy = (BALL.r - from.y) / t + 0.5 * BALL.g * t;
    for (let i = 0; i < 9; i++) { clear = reach(b, n, t0); const ex = tx - t0.x, ey = BALL.r - t0.y, ez = tz - t0.z; best = Math.sqrt(ex * ex + ey * ey + ez * ez); if (best < 0.004) break; b.vx += (ex / t) * 1.12; b.vy += (ey / t) * 1.05; b.vz += (ez / t) * 1.12; }
    const sp = Math.sqrt(b.vx * b.vx + b.vy * b.vy + b.vz * b.vz) * 3.6; if (clear >= S.clear && sp <= S.cap) break; T *= 1.07;
  }
  return { b, kmh: Math.sqrt(b.vx * b.vx + b.vy * b.vy + b.vz * b.vz) * 3.6, clear, err: best };
}
/** يضيف خطأ البشر: انحراف جانبي وعمق، بلا دوال مثلثية. u هو حجم الخطأ (0 = مثالية). */
export function smear(b: Ball, u: number, bias: number, r: () => number) {
  const v = Math.sqrt(b.vx * b.vx + b.vz * b.vz) || 1, gx = gauss(r), gy = gauss(r), a = (0.045 * gx + 0.05 * bias) * u, lx = -b.vz / v, lz = b.vx / v; const k = 1 / Math.sqrt(1 + a * a), vx = (b.vx + lx * v * a) * k, vz = (b.vz + lz * v * a) * k, f = 1 + 0.035 * gauss(r) * u; b.vx = vx * f; b.vz = vz * f; b.vy = b.vy * f + 0.62 * gy * u;
}
