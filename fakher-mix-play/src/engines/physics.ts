/** محاكاة دوائر حتمية: تعمل نفسها على الخادم (مرجع الحكم) وعلى الجوال (للعرض). لا تستخدم إلا + - * / و sqrt. */
export interface Body { id: number; x: number; y: number; vx: number; vy: number; r: number; m: number; in: boolean; /** سرعة التدحرج على السطح، ودوران الجنب. للكرات فقط. */ rx?: number; ry?: number; rz?: number }
export interface World { w: number; h: number; pockets: { x: number; y: number; r: number }[]; friction: number; cushion: number; bounce: number; /** احتكاك الانزلاق للكرات: الكرة تنزلق ثم تتدحرج. بدونه يكون الجسم قرصًا ينزلق فقط. */ slide?: number }
export type Ev = { t: 'hit'; a: number; b: number; f: number; p: number } | { t: 'rail'; a: number; f: number; p: number } | { t: 'pot'; a: number; f: number };
export const DT = 1 / 240;

/** كرة على لباد: ما دامت نقطة التماس تنزلق يتحول جزء من السرعة إلى تدحرج (كرة مصمتة: 5/2)، ثم تتباطأ متدحرجة. */
function roll(b: Body, slide: number, friction: number): boolean {
  let rx = b.rx ?? 0, ry = b.ry ?? 0; const sx = b.vx - rx, sy = b.vy - ry, s = Math.sqrt(sx * sx + sy * sy);
  if (b.rz) { const k = 40 * DT; b.rz = b.rz > k ? b.rz - k : b.rz < -k ? b.rz + k : 0; }
  if (s === 0 && b.vx === 0 && b.vy === 0) return false;
  b.x += b.vx * DT; b.y += b.vy * DT; const g = slide * DT;
  if (s > g * 3.5) { b.vx -= (sx / s) * g; b.vy -= (sy / s) * g; rx += (sx / s) * g * 2.5; ry += (sy / s) * g * 2.5; }
  else { b.vx -= sx / 3.5; b.vy -= sy / 3.5; const v = Math.sqrt(b.vx * b.vx + b.vy * b.vy), n = v - friction * DT; if (n <= 0) { b.vx = b.vy = 0; } else { b.vx *= n / v; b.vy *= n / v; } rx = b.vx; ry = b.vy; }
  b.rx = rx; b.ry = ry; return b.vx !== 0 || b.vy !== 0 || rx !== 0 || ry !== 0;
}

export function stepWorld(bs: Body[], w: World, f: number, ev: Ev[]): boolean {
  let moving = false;
  for (const b of bs) {
    if (b.in) continue;
    if (w.slide) { if (roll(b, w.slide, w.friction)) moving = true; continue; }
    if (b.vx === 0 && b.vy === 0) continue;
    b.x += b.vx * DT; b.y += b.vy * DT;
    const v = Math.sqrt(b.vx * b.vx + b.vy * b.vy), n = v - w.friction * DT;
    if (n <= 0) { b.vx = 0; b.vy = 0; } else { b.vx *= n / v; b.vy *= n / v; moving = true; }
  }
  for (const b of bs) {
    if (b.in) continue;
    let near = false;
    for (const p of w.pockets) {
      const dx = b.x - p.x, dy = b.y - p.y, d = dx * dx + dy * dy;
      if (d < p.r * p.r) { b.in = true; b.vx = b.vy = 0; ev.push({ t: 'pot', a: b.id, f }); break; }
      if (d < (p.r + b.r * 0.35) * (p.r + b.r * 0.35)) near = true;
    }
    if (b.in) continue;
    if (near && b.x > -b.r && b.y > -b.r && b.x < w.w + b.r && b.y < w.h + b.r) continue; // داخل فم الجيب
    let hit = 0;
    const e = w.cushion, z = b.rz ? b.rz * 0.2 : 0, X = w.w - b.r, Y = w.h - b.r; let spun = false;
    if (b.x < b.r) { if (b.vx < 0) { b.x = b.r + (b.r - b.x) * e; hit = -b.vx; b.vx *= -e; b.vy += z; spun = true; } else b.x = b.r; } else if (b.x > X) { if (b.vx > 0) { b.x = X - (b.x - X) * e; hit = b.vx; b.vx *= -e; b.vy -= z; spun = true; } else b.x = X; }
    if (b.y < b.r) { if (b.vy < 0) { b.y = b.r + (b.r - b.y) * e; hit = -b.vy; b.vy *= -e; b.vx -= z; spun = true; } else b.y = b.r; } else if (b.y > Y) { if (b.vy > 0) { b.y = Y - (b.y - Y) * e; hit = b.vy; b.vy *= -e; b.vx += z; spun = true; } else b.y = Y; }
    if (spun && b.rz) b.rz *= 0.6;
    if (hit) ev.push({ t: 'rail', a: b.id, f, p: hit });
  }
  for (let i = 0; i < bs.length; i++) for (let j = i + 1; j < bs.length; j++) {
    const a = bs[i]!, b = bs[j]!; if (a.in || b.in) continue;
    const dx = b.x - a.x, dy = b.y - a.y, R = a.r + b.r, d2 = dx * dx + dy * dy;
    if (d2 >= R * R || d2 === 0) continue;
    // تصادم مستمر: نرجع للحظة التماس الفعلية داخل الخطوة فيطلع اتجاه الارتداد مطابقًا لخط التصويب
    const ux = a.vx - b.vx, uy = a.vy - b.vy, A = ux * ux + uy * uy, B = dx * ux + dy * uy; let t = 0;
    if (B > 0) { t = (Math.sqrt(B * B - A * (d2 - R * R)) - B) / A; if (t > DT) t = DT; a.x -= a.vx * t; a.y -= a.vy * t; b.x -= b.vx * t; b.y -= b.vy * t; }
    const ex = b.x - a.x, ey = b.y - a.y, d = Math.sqrt(ex * ex + ey * ey), nx = ex / d, ny = ey / d, M = a.m + b.m, o = R - d;
    if (o > 0) { a.x -= nx * o * (b.m / M); a.y -= ny * o * (b.m / M); b.x += nx * o * (a.m / M); b.y += ny * o * (a.m / M); }
    const vn = ux * nx + uy * ny; if (vn <= 0) { a.x += a.vx * t; a.y += a.vy * t; b.x += b.vx * t; b.y += b.vy * t; continue; }
    const J = ((1 + w.bounce) * vn) / M;
    a.vx -= J * b.m * nx; a.vy -= J * b.m * ny; b.vx += J * a.m * nx; b.vy += J * a.m * ny;
    a.x += a.vx * t; a.y += a.vy * t; b.x += b.vx * t; b.y += b.vy * t;
    ev.push({ t: 'hit', a: a.id, b: b.id, f, p: vn }); moving = true;
  }
  return moving;
}
export function simulate(start: Body[], w: World, max = 240 * 20): { bodies: Body[]; events: Ev[]; frames: number } {
  const bodies = start.map((b) => ({ ...b })), events: Ev[] = []; let f = 0;
  while (f < max && stepWorld(bodies, w, f, events)) f++;
  for (const b of bodies) { b.vx = 0; b.vy = 0; delete b.rx; delete b.ry; delete b.rz; }
  return { bodies, events, frames: f };
}
export const free = (bs: Body[], x: number, y: number, r: number, skip = -1) => bs.every((b) => b.in || b.id === skip || (b.x - x) ** 2 + (b.y - y) ** 2 >= (b.r + r) ** 2);
/** أقرب نقطة خالية حول موضع مطلوب. */
export function freeSpot(bs: Body[], x: number, y: number, r: number, skip = -1): [number, number] {
  if (free(bs, x, y, r, skip)) return [x, y];
  const D = [[1, 0], [0.7, 0.7], [0, 1], [-0.7, 0.7], [-1, 0], [-0.7, -0.7], [0, -1], [0.7, -0.7]] as const;
  for (let k = 1; k < 60; k++) for (const [a, b] of D) { const px = x + a * r * 0.5 * k, py = y + b * r * 0.5 * k; if (free(bs, px, py, r, skip)) return [px, py]; }
  return [x, y];
}
