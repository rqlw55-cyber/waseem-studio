import { describe, expect, it } from 'vitest';
import { carrom, carromStart, carromWorld } from '../src/engines/carrom';
import { poolStart, poolWorld, pool } from '../src/engines/pool';
import { simulate, stepWorld, type Body, type Ev, type World } from '../src/engines/physics';
import { seeded } from '../src/engines/types';
const body = (id: number, x: number, y: number, vx = 0, vy = 0, r = 1.6, m = 1): Body => ({ id, x, y, vx, vy, r, m, in: false });
const inside = (b: Body, w: World) => b.in || (b.x > -b.r && b.y > -b.r && b.x < w.w + b.r && b.y < w.h + b.r);

describe('الكيرم: 20 ضربة متوسطة وعالية', () => {
  const kinds = new Set<string>();
  for (let k = 0; k < 20; k++) it(`ضربة ${k + 1}`, () => {
    const s = carrom.setup(2, 'classic', seeded(k + 1)), p = 0.45 + (k % 12) * 0.05, a = -Math.PI / 2 + (k - 9.5) * 0.115, b = ((k % 5) - 2) / 5, start = carromStart(s, 0, { b, dx: Math.cos(a), dy: Math.sin(a), p });
    const x = simulate(start, carromWorld), y = simulate(start, carromWorld); expect(x).toEqual(y); expect(x.frames).toBeLessThan(240 * 20);
    for (const q of x.bodies) { expect(inside(q, carromWorld), `القطعة ${q.id} خرجت`).toBe(true); expect(q.vx || q.vy).toBe(0); }
    for (let i = 0; i < x.bodies.length; i++) for (let j = i + 1; j < x.bodies.length; j++) { const u = x.bodies[i]!, v = x.bodies[j]!; if (!u.in && !v.in) expect(Math.hypot(u.x - v.x, u.y - v.y)).toBeGreaterThan(u.r + v.r - 0.02); }
    const pots = x.events.filter((e) => e.t === 'pot').map((e) => e.a); expect(new Set(pots).size).toBe(pots.length); expect(pots.sort()).toEqual(x.bodies.filter((q) => q.in).map((q) => q.id).sort()); x.events.forEach((e) => kinds.add(e.t));
  });
  it('شملت تصادمًا وحافة وجيبًا', () => expect([...kinds].sort()).toEqual(['hit', 'pot', 'rail']));
});
describe('الفيزياء', () => {
  it('ارتداد القطع بين 0.85 و0.93 والحافة بين 0.65 و0.8', () => {
    for (const w of [carromWorld]) { const e: Ev[] = [], a = [body(1, 30, 37, 100), body(2, 34, 37)]; const v0 = 100; for (let f = 0; f < 6; f++) stepWorld(a, { ...w, friction: 0 }, f, e); expect((a[1]!.vx - a[0]!.vx) / v0).toBeGreaterThanOrEqual(0.85); expect((a[1]!.vx - a[0]!.vx) / v0).toBeLessThanOrEqual(0.93); }
    for (const w of [carromWorld, poolWorld]) { const e: Ev[] = [], a = [body(1, 3, w.h * 0.3, -100)]; for (let f = 0; f < 12; f++) stepWorld(a, { ...w, friction: 0, slide: undefined }, f, e); expect(a[0]!.vx / 100).toBeGreaterThanOrEqual(0.65); expect(a[0]!.vx / 100).toBeLessThanOrEqual(0.8); }
  });
  it('أسرع ضربة لا تخترق قطعة ولا حافة', () => { for (let i = 0; i < 40; i++) { const r = simulate([body(0, 37, 63, 0, -260, 2.05, 2.6), body(1, 37 + i * 0.09, 20 + i * 0.13)], carromWorld), h = r.events.find((e) => e.t === 'hit'); expect(h, `إزاحة ${i}`).toBeTruthy(); r.bodies.forEach((b) => expect(inside(b, carromWorld)).toBe(true)); } });
  it('الاتجاه بعد التصادم يطابق خط التصويب المعروض', () => { for (const off of [0.4, 1.2, 2.4, 3]) { const r: Ev[] = [], a = [body(0, 37, 63, 0, -200, 2.05, 2.6), body(1, 37 + off, 30)]; for (let f = 0; f < 240 && !r.length; f++) stepWorld(a, { ...carromWorld, friction: 0 }, f, r); const want = Math.atan2(-Math.sqrt(3.65 ** 2 - off ** 2), off); expect(Math.atan2(a[1]!.vy, a[1]!.vx)).toBeCloseTo(want, 3); } });
  it('البلياردو: ضربة تحت ترجع، وفوق تتقدم، والجنب يغيّر زاوية الحافة', () => {
    const s = pool.setup(2, 'classic', seeded(3)), balls = s.balls.map((b: Body) => (b.id === 0 ? { ...b, x: 30, y: 25 } : b.id === 1 ? { ...b, x: 50, y: 25 } : { ...b, in: true })), go = (a: any) => simulate(poolStart({ balls }, { dx: 1, dy: 0, p: 0.55, ...a }), poolWorld), x = (a: any) => go(a).bodies.find((b) => b.id === 0)!;
    expect(x({ sx: 0, sy: -0.9 }).x).toBeLessThan(x({}).x - 1); expect(x({ sx: 0, sy: 0.9 }).x).toBeGreaterThan(x({}).x + 1);
    const solo = s.balls.map((b: Body) => (b.id === 0 ? { ...b, x: 50, y: 25 } : { ...b, in: true })), y = (sx: number) => simulate(poolStart({ balls: solo }, { dx: 1, dy: 0, p: 0.45, ...(sx ? { sx, sy: 0 } : {}) }), poolWorld).bodies.find((b) => b.id === 0)!.y; expect(y(0)).toBeCloseTo(25, 5); expect(Math.abs(y(0.9) - 25)).toBeGreaterThan(1); expect(y(0.9) - 25).toBeCloseTo(25 - y(-0.9), 5);
  });
  it('دوران خارج الكرة أو قوة زائدة مرفوضان', () => { const s = pool.setup(2, 'classic', seeded(3)), seat = pool.actors(s)[0]!; for (const bad of [{ sx: 2, sy: 0 }, { sx: NaN, sy: 0 }, { p: 1.4 }]) expect(() => pool.apply(structuredClone(s), seat, { dx: 1, dy: 0, p: 0.5, ...bad } as any, seeded(1))).toThrow(); });
});
