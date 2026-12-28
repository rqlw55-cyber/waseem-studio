/** محاكاة دوائر حتمية: تعمل نفسها على الخادم (مرجع الحكم) وعلى الجوال (للعرض). لا تستخدم إلا + - * / و sqrt. */
export interface Body { id: number; x: number; y: number; vx: number; vy: number; r: number; m: number; in: boolean }
export interface World { w: number; h: number; pockets: { x: number; y: number; r: number }[]; friction: number; cushion: number; bounce: number }
export type Ev = { t: 'hit'; a: number; b: number; f: number; p: number } | { t: 'rail'; a: number; f: number; p: number } | { t: 'pot'; a: number; f: number };
const DT = 1 / 240;

export function stepWorld(bs: Body[], w: World, f: number, ev: Ev[]): boolean {
  let moving = false;
  for (const b of bs) {
    if (b.in || (b.vx === 0 && b.vy === 0)) continue;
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
    if (b.x < b.r) { b.x = b.r; if (b.vx < 0) { hit = -b.vx; b.vx *= -w.cushion; } } else if (b.x > w.w - b.r) { b.x = w.w - b.r; if (b.vx > 0) { hit = b.vx; b.vx *= -w.cushion; } }
    if (b.y < b.r) { b.y = b.r; if (b.vy < 0) { hit = -b.vy; b.vy *= -w.cushion; } } else if (b.y > w.h - b.r) { b.y = w.h - b.r; if (b.vy > 0) { hit = b.vy; b.vy *= -w.cushion; } }
    if (hit) ev.push({ t: 'rail', a: b.id, f, p: hit });
  }
  for (let i = 0; i < bs.length; i++) for (let j = i + 1; j < bs.length; j++) {
    const a = bs[i]!, b = bs[j]!; if (a.in || b.in) continue;
    const dx = b.x - a.x, dy = b.y - a.y, R = a.r + b.r, d2 = dx * dx + dy * dy;
    if (d2 >= R * R || d2 === 0) continue;
    const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, M = a.m + b.m, o = R - d;
    a.x -= nx * o * (b.m / M); a.y -= ny * o * (b.m / M); b.x += nx * o * (a.m / M); b.y += ny * o * (a.m / M);
    const vn = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny; if (vn <= 0) continue;
    const J = ((1 + w.bounce) * vn) / M;
    a.vx -= J * b.m * nx; a.vy -= J * b.m * ny; b.vx += J * a.m * nx; b.vy += J * a.m * ny;
    ev.push({ t: 'hit', a: a.id, b: b.id, f, p: vn }); moving = true;
  }
  return moving;
}
export function simulate(start: Body[], w: World, max = 240 * 20): { bodies: Body[]; events: Ev[]; frames: number } {
  const bodies = start.map((b) => ({ ...b })), events: Ev[] = []; let f = 0;
  while (f < max && stepWorld(bodies, w, f, events)) f++;
  for (const b of bodies) { b.vx = 0; b.vy = 0; }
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
