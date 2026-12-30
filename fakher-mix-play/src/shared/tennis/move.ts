/** حركة اللاعب واختيار مكان الضربة ونافذة التوقيت. مشترك بين العميل والخادم والبوت. */
import { COURT, HZ, PLAY } from './config';
import type { Flight } from './sim';
export interface Mover { x: number; z: number; vx: number; vz: number }
/** تسارع وتوقف طبيعيان. لا انتقال فوري أبدًا. */
export function step(m: Mover, tx: number, tz: number, dt: number, max = PLAY.run) {
  const dx = tx - m.x, dz = tz - m.z, d = Math.sqrt(dx * dx + dz * dz); let wx = 0, wz = 0; if (d > 0.02) { let v = Math.sqrt(2 * PLAY.brake * 0.8 * d); if (v > max) v = max; if (v * dt > d) v = d / dt; wx = (dx / d) * v; wz = (dz / d) * v; }
  let ax = wx - m.vx, az = wz - m.vz; const a = Math.sqrt(ax * ax + az * az), slow = wx * m.vx + wz * m.vz < 0 || wx * wx + wz * wz < m.vx * m.vx + m.vz * m.vz, lim = (slow ? PLAY.brake : PLAY.accel) * dt; if (a > lim) { ax = (ax / a) * lim; az = (az / a) * lim; } m.vx += ax; m.vz += az; m.x += m.vx * dt; m.z += m.vz * dt;
}
export interface Win { first: number; last: number; ideal: number }
const near = (f: Flight, i: number, x: number, z: number, side: number) => { const y = f.p[i * 3 + 1]!, bx = f.p[i * 3]! - x, bz = f.p[i * 3 + 2]! - z; return f.p[i * 3 + 2]! * side > 0.05 && y < PLAY.high && y > 0.08 && bx * bx + bz * bz <= PLAY.reach * PLAY.reach; };
/** متى تكون الكرة في متناول لاعب واقف هنا؟ بثواني المحاكاة. */
export function windowOf(f: Flight, x: number, z: number, side: number, minB: number): Win | null {
  const a = minB ? f.bounceT(minB - 1) * HZ : 0, b = Math.min(f.n - 1, f.bounceT(1) * HZ); if (!(a < b)) return null; let first = -1, last = -1, ideal = -1; const line = z * side - PLAY.front;
  for (let i = Math.ceil(a); i <= b; i++) if (near(f, i, x, z, side)) { if (first < 0) first = i; last = i; if (ideal < 0 && f.p[i * 3 + 2]! * side >= line) ideal = i; } else if (first >= 0) break;
  if (first < 0) return null; if (ideal < 0) ideal = last; return { first: first / HZ, last: last / HZ, ideal: ideal / HZ };
}
export interface Plan { x: number; z: number; /** زمن اللقاء المتوقع بالمحاكاة */ t: number; hand: 1 | -1; y: number; ok: boolean; air: boolean }
/** أفضل مكان وزمن لملاقاة الكرة: يفضّل ارتفاع الخصر بعد الارتداد، ويراعي ما يقدر اللاعب يوصله. */
export function plan(f: Flight, tau: number, m: Mover, side: number, minB: number, run = PLAY.run): Plan | null {
  const a = Math.max(tau, minB ? f.bounceT(minB - 1) : 0) * HZ, b = Math.min(f.n - 1, f.bounceT(1) * HZ), b1 = f.bounceT(0) * HZ; let best: Plan | null = null, top = -1e9; if (!(a < b)) return null; const net = m.z * side < 7;
  for (let i = Math.ceil(a); i <= b; i += 3) {
    const x = f.p[i * 3]!, y = f.p[i * 3 + 1]!, z = f.p[i * 3 + 2]!, s = z * side; if (s < 0.6 || y < 0.22 || y > 2.75 || s > COURT.half + 5.2) continue; const pre = i < b1, hi = y > 1.95; if (!pre && hi) continue;
    for (const hand of [1, -1] as const) {
      if (hi && hand < 0) continue; const px = x - side * hand * (hi ? 0.3 : PLAY.side), pz = (s + PLAY.front) * side, dx = px - m.x, dz = pz - m.z, d = Math.sqrt(dx * dx + dz * dz), need = d < 0.15 ? 0 : (d < 0.75 ? 0.6 * d : d - 0.55) / run + 0.3, slack = (i / HZ - tau) / PLAY.tempo - need;
      const q = -(y > 1 ? y - 1 : 1 - y) * (hi ? 0.35 : 1.7) + (slack < 0 ? slack * 14 : Math.min(slack, 0.25) * 3) - (pre ? (net ? -0.35 : 2.1) : 0) - (hand < 0 ? 0.42 : 0) - d * 0.05; if (q > top) { top = q; best = { x: px, z: pz, t: i / HZ, hand, y, ok: slack > -0.12, air: pre }; }
    }
  }
  return best;
}
/** مكان الانتظار بعد ضربتك. */
export const home = (m: Mover, side: number, bx: number) => ({ x: bx * 0.14, z: side * (m.z * side < 6.2 ? 3.4 : COURT.half + 0.75) });
