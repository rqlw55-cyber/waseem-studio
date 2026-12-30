/** فيزياء الكرة. حتمية 100%: جمع وطرح وضرب وقسمة وجذر فقط، وكلها متطابقة بت ببت في كل محرك JavaScript. ممنوع هنا Math.sin وMath.random وDate. */
import { BALL, COURT, DT, HZ, PLAY, SURFACES, type Surface } from './config';
export interface Ball { x: number; y: number; z: number; vx: number; vy: number; vz: number; wx: number; wy: number; wz: number }
const A = 3.141592653589793 * BALL.r * BALL.r, KD = (0.5 * BALL.rho * A) / BALL.m, ALPHA = 2 / 3, R = BALL.r;
export const netAt = (x: number) => { const a = x < 0 ? -x : x; return COURT.net + (COURT.netPost - COURT.net) * (a > COURT.post ? 1 : a / COURT.post); };
/** خطوة في الهواء: جاذبية + مقاومة + ماغنوس. */
export function air(b: Ball, h = DT) {
  const v2 = b.vx * b.vx + b.vy * b.vy + b.vz * b.vz, v = Math.sqrt(v2), k = (v - 20) / 30, cd = 0.55 - 0.05 * (k < 0 ? 0 : k > 1 ? 1 : k), d = KD * cd * v;
  let ax = -d * b.vx, ay = -d * b.vy - BALL.g, az = -d * b.vz; const w = Math.sqrt(b.wx * b.wx + b.wy * b.wy + b.wz * b.wz);
  if (w > 0.5 && v > 0.1) { const cx = b.wy * b.vz - b.wz * b.vy, cy = b.wz * b.vx - b.wx * b.vz, cz = b.wx * b.vy - b.wy * b.vx, c = Math.sqrt(cx * cx + cy * cy + cz * cz); if (c > 1e-9) { let cl = 1 / (2 + v / (R * w)); if (cl > 0.35) cl = 0.35; const m = (KD * cl * v2) / c; ax += m * cx; ay += m * cy; az += m * cz; } }
  b.x += (b.vx + ax * h * 0.5) * h; b.y += (b.vy + ay * h * 0.5) * h; b.z += (b.vz + az * h * 0.5) * h; b.vx += ax * h; b.vy += ay * h; b.vz += az * h; const s = 1 - 0.01 * h; b.wx *= s; b.wy *= s; b.wz *= s;
}
/** ارتداد مع انزلاق ثم تدحرج: الدوران العلوي يدفع للأمام، والقطع يكبح ويزحف. */
export function bounce(b: Ball, surf: Surface) {
  const { e, mu } = SURFACES[surf], n = -b.vy; b.vy = n * e; const sx = b.vx + R * b.wz, sz = b.vz - R * b.wx, s = Math.sqrt(sx * sx + sz * sz); if (s < 1e-6) return;
  const roll = s / (1 + 1 / ALPHA), slide = mu * (1 + e) * n, J = roll < slide ? roll : slide, fx = (-J * sx) / s, fz = (-J * sz) / s; b.vx += fx; b.vz += fz; b.wx += -fz / (ALPHA * R); b.wz += fx / (ALPHA * R);
}
export const MAXN = HZ * 6;
/** مسار كامل محسوب مرة واحدة من بيانات الضربة. الزمن هنا زمن المحاكاة. */
export class Flight {
  p = new Float64Array(MAXN * 3); n = 0; /** ارتدادات الأرض: الخطوة، س، ع */ bn = 0; bt = new Float64Array(8); bx = new Float64Array(8); bz = new Float64Array(8); bv = new Float64Array(8);
  /** ملامسة الشبكة: 0 لا، 1 شريط علوي وعبرت، 2 قماش */ net = 0; netT = 0; /** ارتفاع الكرة فوق الشبكة لحظة العبور */ clear = 99; w: [number, number, number] = [0, 0, 0];
  run(b0: Ball, surf: Surface, maxBounce = 7): this {
    const b = { ...b0 }, p = this.p; this.n = this.bn = this.net = this.netT = 0; this.clear = 99; this.w = [b.wx, b.wy, b.wz];
    for (let i = 0; i < MAXN; i++) {
      p[i * 3] = b.x; p[i * 3 + 1] = b.y; p[i * 3 + 2] = b.z; this.n = i + 1; const ox = b.x, oy = b.y, oz = b.z; air(b);
      if (oz > 0 !== b.z > 0 && this.net !== 2) {
        const k = oz / (oz - b.z), y = oy + (b.y - oy) * k, x = ox + (b.x - ox) * k, h = netAt(x), out = x > COURT.post || x < -COURT.post; if (this.clear === 99) this.clear = out ? 98 : y - R - h;
        if (!out && y < h + R) {
          if (y > h - R * 1.2) { if (!this.net) { this.net = 1; this.netT = i; } b.vz *= 0.52; b.vx *= 0.7; b.vy = (b.vy < 0 ? -b.vy : b.vy) * 0.25 + 1.3; b.wx *= 0.4; b.wy *= 0.4; b.wz *= 0.4; b.x = x; b.y = h + R; b.z = b.vz > 0 ? 0.004 : -0.004; }
          else { this.net = 2; this.netT = i; b.vz *= -0.09; b.vx *= 0.25; b.vy *= 0.2; b.wx *= 0.1; b.wy *= 0.1; b.wz *= 0.1; b.x = x; b.z = oz > 0 ? R : -R; }
        }
      }
      if (b.y < R && b.vy < 0) {
        const k = oy - b.y > 1e-9 ? (oy - R) / (oy - b.y) : 1; if (this.bn < 8) { this.bt[this.bn] = i + (k < 0 ? 0 : k > 1 ? 1 : k); this.bx[this.bn] = ox + (b.x - ox) * k; this.bz[this.bn] = oz + (b.z - oz) * k; this.bv[this.bn] = -b.vy; } this.bn++; b.y = R; bounce(b, surf); if (b.vy < 0.25) b.vy = 0; if (this.bn >= maxBounce) break;
      }
    }
    return this;
  }
  /** الموضع عند ثانية المحاكاة t. */
  at(t: number, o: { x: number; y: number; z: number }) { let f = t * HZ; const m = this.n - 1; if (f < 0) f = 0; if (f > m) f = m; const i = f >= m ? (m > 0 ? m - 1 : 0) : Math.floor(f), k = m > 0 ? f - i : 0, p = this.p, a = i * 3; o.x = p[a]! + (p[a + 3]! - p[a]!) * k; o.y = p[a + 1]! + (p[a + 4]! - p[a + 1]!) * k; o.z = p[a + 2]! + (p[a + 5]! - p[a + 2]!) * k; return o; }
  /** زمن الارتداد رقم i بالثواني، أو ما لا نهاية. */
  bounceT(i: number) { return i < this.bn && i < 8 ? this.bt[i]! / HZ : Infinity; }
}
/** من ثواني الواقع إلى ثواني المحاكاة وبالعكس. */
export const toSim = (real: number) => real * PLAY.tempo, toReal = (sim: number) => sim / PLAY.tempo;

/** عشوائية مزروعة: خليط صحيح ثم مجموع منتظمات يقارب التوزيع الطبيعي. */
export function rand(seed: number, n: number) { let a = (Math.imul(seed ^ 0x9e3779b9, 0x85ebca6b) + Math.imul(n + 1, 0x6d2b79f5)) >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export const gauss = (r: () => number) => (r() + r() + r() + r() - 2) * 1.732;
