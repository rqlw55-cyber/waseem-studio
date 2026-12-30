import { describe, expect, it } from 'vitest';
import { BALL, COURT, HZ, SHOTS, type Shot, type Surface } from '../src/shared/tennis/config';
import { Flight, bounce, rand, type Ball } from '../src/shared/tennis/sim';
import { solve } from '../src/shared/tennis/solve';
import { fresh, label, point, serverOf, sideOf, stake, type Score } from '../src/shared/tennis/rules';
const B = (o: Partial<Ball>): Ball => ({ x: 0, y: 1, z: 0, vx: 0, vy: 0, vz: 0, wx: 0, wy: 0, wz: 0, ...o });
const apex = (f: Flight, i = 0) => { let m = 0; for (let k = Math.ceil(f.bt[i]!); k < Math.min(f.n, i + 1 < f.bn ? f.bt[i + 1]! : f.n); k++) m = Math.max(m, f.p[k * 3 + 1]!); return m; };
describe('فيزياء التنس', () => {
  it('السقوط من 2.54م: الصلب بين 1.35 و1.47، والترابي أعلى، والعشب أوطى', () => { const h = (s: Surface) => apex(new Flight().run(B({ y: 2.54 + BALL.r, z: 5 }), s)) - BALL.r; expect(h('hard')).toBeGreaterThan(1.35); expect(h('hard')).toBeLessThan(1.47); expect(h('clay')).toBeGreaterThan(h('hard')); expect(h('grass')).toBeLessThan(h('hard')); });
  it('إرسال مستقيم 180 كم/س يعدّي الشبكة ويقع في المربع', () => { const s = solve({ x: 0.5, y: 2.78, z: 11.8 }, -1.6, -6, 'serve', (182 - 165) / 45), f = new Flight().run(s.b, 'hard'); expect(s.kmh).toBeGreaterThan(178); expect(s.kmh).toBeLessThan(212); expect(f.net).toBe(0); expect(f.clear).toBeGreaterThan(0); expect(-f.bz[0]!).toBeLessThanOrEqual(COURT.service); expect(f.bx[0]).toBeLessThan(0); });
  it('العلوية ترتد أعلى من المستقيمة، والقطع أوطى', () => { const h = (k: Shot) => { const s = solve({ x: 0, y: 1, z: 11.5 }, 1, -9.5, k, 0.4); return apex(new Flight().run(s.b, 'hard')); }; expect(h('top')).toBeGreaterThan(h('flat') * 1.1); expect(h('slice')).toBeLessThan(h('flat')); });
  it('الدوران العلوي يدفع الكرة للأمام بعد الارتداد', () => { const a = B({ vy: -8, vz: -20, wx: -600 }), b = B({ vy: -8, vz: -20 }); bounce(a, 'hard'); bounce(b, 'hard'); expect(a.vz).toBeLessThan(b.vz); });
  it('الحلّال يصيب الهدف بأقل من 15سم لكل نوع ضربة', () => { const r = rand(7, 1); let worst = 0; for (let i = 0; i < 400; i++) { const k = (['flat', 'top', 'slice', 'lob', 'drop', 'volley', 'smash'] as Shot[])[i % 7]!, hi = k === 'smash', from = { x: r() * 8 - 4, y: hi ? 2.4 + r() * 0.4 : 0.5 + r(), z: k === 'volley' || hi ? 2 + r() * 5 : 8 + r() * 5 }, tx = r() * 7.4 - 3.7, tz = -(k === 'drop' ? 2 + r() * 1.5 : 6 + r() * 5), s = solve(from, tx, tz, k, r()), f = new Flight().run(s.b, 'hard'); expect(f.net, `${k} ${JSON.stringify(from)} ${tx} ${tz}`).toBe(0); worst = Math.max(worst, Math.hypot(f.bx[0]! - tx, f.bz[0]! - tz)); expect(s.kmh).toBeLessThan(SHOTS[k].cap + 25); } expect(worst).toBeLessThan(0.15); });
  it('السرعات واقعية', () => { const s = solve({ x: 0, y: 1, z: 12 }, 2, -10.5, 'flat', 1); expect(s.kmh).toBeGreaterThan(105); expect(s.kmh).toBeLessThan(141); const f = new Flight().run(s.b, 'hard'); expect(f.bt[0]! / HZ).toBeGreaterThan(0.6); expect(f.bt[0]! / HZ).toBeLessThan(1.4); });
  it('الكرة في الشبكة تطيح قريبة منها، والشريط يعبر', () => { const f = new Flight().run(B({ y: 1, z: 10, vz: -30, vy: 0 }), 'hard'); expect(f.net).toBe(2); expect(Math.abs(f.bz[0]!)).toBeLessThan(1.5); expect(f.bz[0]!).toBeGreaterThan(0); const g = new Flight().run(B({ x: 0, y: COURT.net + 0.02, z: 0.05, vz: -20 }), 'hard'); expect(g.net).toBe(1); expect(g.bz[0]!).toBeLessThan(0); });
});
describe('قواعد التنس', () => {
  const win = (s: Score, ...w: number[]) => w.reduce((a, x) => point(a, x).s, s);
  it('15 و30 و40 وتعادل وأفضلية', () => { let s = fresh('full', 0); s = win(s, 0, 0, 1, 0); expect([label(s, 0), label(s, 1)]).toEqual(['40', '15']); s = win(s, 1, 1); expect(label(s, 0)).toBe('تعادل'); s = win(s, 1); expect([label(s, 0), label(s, 1)]).toEqual(['40', 'أفضلية']); s = win(s, 0); expect(label(s, 1)).toBe('تعادل'); s = win(s, 0, 0); expect(s.games).toEqual([1, 0]); expect(serverOf(s)).toBe(1); });
  const game = (s: Score, w: number) => win(s, w, w, w, w);
  it('السريعة: 4-2 تكسب، و3-3 كسر تعادل', () => { let s = fresh('quick', 0); for (const w of [0, 1, 0, 1, 0, 0]) s = game(s, w); expect(s.winner).toBe(0); expect(s.games).toEqual([4, 2]); s = fresh('quick', 0); for (const w of [0, 1, 0, 1, 0, 1]) s = game(s, w); expect(s.tie).toBe(true); expect(s.winner).toBe(-1); for (let i = 0; i < 7; i++) s = win(s, 1); expect(s.winner).toBe(1); expect(s.games).toEqual([3, 4]); });
  it('الكاملة: 6-5 ما تكفي، 7-5 تكفي، 6-6 كسر تعادل', () => { let s = fresh('full', 0); for (let i = 0; i < 10; i++) s = game(s, i % 2); s = game(s, 0); expect(s.winner).toBe(-1); expect(game(s, 0).winner).toBe(0); s = game(s, 1); expect(s.tie).toBe(true); });
  it('ترتيب الإرسال في كسر التعادل: 1 ثم 2 ثم 2، وتبديل الجهة كل 6', () => { let s = fresh('short', 0); const o = [serverOf(s)], side = [sideOf(s, 0)]; for (let i = 0; i < 6; i++) { s = win(s, i % 2); o.push(serverOf(s)); side.push(sideOf(s, 0)); } expect(o).toEqual([0, 1, 1, 0, 0, 1, 1]); expect(side[5]).toBe(1); expect(side[6]).toBe(-1); });
  it('نقطة المباراة تُكتشف', () => { const s = win(fresh('short', 0), 0, 0, 0, 0, 0, 0); expect(stake(s)).toEqual({ kind: 'match', seat: 0 }); expect(stake(win(fresh('full', 0), 1, 1, 1))).toEqual({ kind: 'game', seat: 1 }); });
});
import { TennisMatch, type Init, type Over } from '../src/shared/tennis/match';
import type { Mode } from '../src/shared/tennis/rules';
const seat = (bot: number) => ({ nick: 'ك', avatar: 0, table: '', bot, kit: 0, skin: 0 });
export function botMatch(mode: Mode, a: number, b: number, seed: number, surface: Surface = 'hard') {
  let over: Over | null = null; const init: Init = { id: 'x', seed, mode, surface, seats: [seat(a), seat(b)] }, m = new TennisMatch(init, { send() {}, mv() {}, over: (o) => { over = o; } }, 1); m.phase = 'dead'; let t = 1; const calls: Record<string, number> = {}; let len = 0, pts = 0; const io = (m as any).io; io.send = () => {}; const all = (m as any).all.bind(m); (m as any).all = (e: any) => { if (e.t === 'call') { calls[e.why] = (calls[e.why] ?? 0) + 1; if (e.winner >= 0) { pts++; len += e.rally; } } all(e); };
  while (!over && t < 9000) { t += 1 / 50; m.tick(t); } return { over: over as Over | null, calls, rally: len / pts, pts, t, m };
}
describe('مباريات كاملة بين كمبيوترين', () => {
  for (const mode of ['short', 'quick', 'full'] as Mode[]) it(`${mode}: تكتمل بنتيجة صحيحة`, () => { for (let s = 0; s < 4; s++) { const r = botMatch(mode, s % 3, (s + 1) % 3, 100 + s); expect(r.over, JSON.stringify(r.calls)).toBeTruthy(); expect(r.over!.why).toBe('score'); expect(r.over!.winner).toBe(r.over!.score.winner); } });
  it('المحترف يغلب السهل غالبًا', () => { let w = 0; for (let s = 0; s < 8; s++) w += botMatch('short', 0, 2, 500 + s).over!.winner; expect(w).toBeGreaterThanOrEqual(6); });
});

import { shotsHash } from './e2e/tennis-hash';
it('الحساب ثابت بالبت: بصمة 10,000 ضربة لا تتغير بلا قصد', () => { expect(shotsHash()).toBe('44a47b25-e42eac6c'); }, 30_000);

describe('سهولة اللعب: لاعب توقيته مثل الناس', () => {
  it('الكرة لا تطوف من جنب اللاعب، والسهل للمبتدئ، والمحترف تحدٍ', async () => {
    const { many, NEWBIE, USED } = await import('./human'), a: any = many(0, NEWBIE), b: any = many(1, NEWBIE), c: any = many(2, NEWBIE), d: any = many(2, USED), idle: any = many(0, { late: 0, jit: 0, skip: 1, edge: 0 }, 30), early: any = many(0, { late: -0.6, jit: 0.1, skip: 0, edge: 0.8 }, 30);
    for (const x of [a, b, c, d, idle, early]) expect(x['كرات طافت %']).toBeLessThanOrEqual(5); expect(a['فوز']).toBeGreaterThanOrEqual(85); expect(b['فوز']).toBeGreaterThanOrEqual(40); expect(c['فوز']).toBeLessThanOrEqual(70); expect(early['فوز']).toBeGreaterThanOrEqual(85); for (const x of [a, b, d]) expect(x['أخطاء ضربي %']).toBeLessThanOrEqual(14);
  }, 60_000);
  it('شخص ضد شخص: التبادل له نهاية، والأمهر يفوز، والنقاط تُكسب بضربات', async () => {
    const { duels, NEWBIE, USED } = await import('./human'), a = duels(NEWBIE, NEWBIE, 10), b = duels(USED, NEWBIE, 14); for (const x of [a, b]) { expect(x['طول']).toBeLessThan(18); expect(x['أطول']).toBeLessThan(60); expect(x['ثواني']).toBeLessThan(420); } expect(b['فوز الأول']).toBeGreaterThanOrEqual(65); expect(b.ends['winner'] ?? 0).toBeGreaterThan(10);
  }, 60_000);
});
