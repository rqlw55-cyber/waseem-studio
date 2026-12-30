import { type Engine, must, isNum } from './types';
import { type Body, type World, simulate, free, freeSpot } from './physics';

export const CW = 74, CR = 1.6, SR = 2.05, BASE = 11, BX = 24, CMAX = 260;
export const carromWorld: World = { w: CW, h: CW, friction: 60, cushion: 0.72, bounce: 0.86, pockets: [[2.3, 2.3], [71.7, 2.3], [2.3, 71.7], [71.7, 71.7]].map(([x, y]) => ({ x: x!, y: y!, r: 2.6 })) };
/** 0 المضرب، 1..9 أبيض، 10 الملكة، 11..19 أسود */
export const coin = (id: number) => (id === 0 ? 'striker' : id < 10 ? 'white' : id === 10 ? 'queen' : 'black');
interface S { n: number; coins: Body[]; turn: number; queen: 'board' | 'pending' | 'white' | 'black'; shot: { id: number; seat: number; start: Body[]; note: string; ms: number } | null; shots: number; winner: number; pts: number; why: string }
export type CarromShot = { b: number; dx: number; dy: number; p: number };
const colorOf = (seat: number) => (seat % 2 === 0 ? 'white' : 'black');
/** جهة جلوس المقعد: 0 أسفل، 1 يمين، 2 أعلى، 3 يسار. */
export const seatSide = (n: number, seat: number) => (n === 2 ? seat * 2 : seat);
export function strikerPos(side: number, b: number): [number, number] {
  const o = CW / 2 + b * BX * (side < 2 ? 1 : -1);
  return side === 0 ? [o, CW - BASE] : side === 1 ? [CW - BASE, CW - o] : side === 2 ? [o, BASE] : [BASE, CW - o];
}
export function carromStart(s: Pick<S, 'coins' | 'n'>, seat: number, a: CarromShot): Body[] {
  const [x, y] = strikerPos(seatSide(s.n, seat), a.b);
  return [{ id: 0, x, y, vx: a.dx * a.p * CMAX, vy: a.dy * a.p * CMAX, r: SR, m: 2.6, in: false }, ...s.coins.map((c) => ({ ...c, vx: 0, vy: 0 }))];
}
const count = (s: S, c: string) => s.coins.filter((x) => !x.in && coin(x.id) === c).length;
const back = (s: S, id: number) => { const c = s.coins.find((x) => x.id === id)!; [c.x, c.y] = freeSpot(s.coins, CW / 2, CW / 2, CR, id); c.in = false; };

export const carrom: Engine<S, CarromShot> = {
  id: 'carrom', name: 'كيرم', tagline: 'انقر المضرب واجمع قطعك والملكة', bots: true,
  variants: [{ id: 'classic', name: 'كلاسيك', players: [2, 4], hint: 'الأربعة يلعبون فريقين' }],
  setup(n, _v, rng) {
    const coins: Body[] = [], c = CW / 2, add = (id: number, x: number, y: number) => coins.push({ id, x, y, vx: 0, vy: 0, r: CR, m: 1, in: false });
    add(10, c, c);
    const H = [[1, 0], [0.5, 0.8660254], [-0.5, 0.8660254], [-1, 0], [-0.5, -0.8660254], [0.5, -0.8660254]] as const, d = CR * 2.03; let w = 1, b = 11;
    H.forEach(([x, y], i) => add(i % 2 ? b++ : w++, c + x * d, c + y * d));
    H.forEach(([x, y], i) => { const [x2, y2] = H[(i + 1) % 6]!; add(w++, c + x * 2 * d, c + y * 2 * d); add(b++, c + (x + x2) * d, c + (y + y2) * d); });
    return { n, coins, turn: Math.floor(rng() * n), queen: 'board', shot: null, shots: 0, winner: -1, pts: 0, why: '' };
  },
  actors: (s) => (s.winner >= 0 ? [] : [s.turn]),
  apply(s, seat, a) {
    must(a && isNum(a.b, -1, 1) && isNum(a.dx, -1.001, 1.001) && isNum(a.dy, -1.001, 1.001) && isNum(a.p, 0.03, 1) && Math.abs(a.dx * a.dx + a.dy * a.dy - 1) < 0.01, 'ضربة غير صحيحة');
    const [x, y] = strikerPos(seatSide(s.n, seat), a.b); must(free(s.coins, x, y, SR), 'المضرب فوق قطعة، حرّكه');
    const start = carromStart(s, seat, a), { bodies, events, frames } = simulate(start, carromWorld);
    const pots = events.filter((e) => e.t === 'pot').map((e) => e.a), me = colorOf(seat), op = me === 'white' ? 'black' : 'white';
    s.coins = bodies.filter((b) => b.id !== 0); s.shots++;
    const own = pots.filter((i) => coin(i) === me), foul = pots.includes(0); let note = '', again = own.length > 0 && !foul;
    const wasPending = s.queen === 'pending';
    if (foul) {
      note = 'سقط المضرب، ترجع لك قطعة'; own.forEach((i) => back(s, i));
      const old = s.coins.find((c) => c.in && coin(c.id) === me); if (old) back(s, old.id);
      if (pots.includes(10) || wasPending) { back(s, 10); s.queen = 'board'; }
    } else if (pots.includes(10)) {
      const had = s.coins.some((c) => c.in && coin(c.id) === me);
      if (own.length) { s.queen = me; note = 'أخذ الملكة وغطّاها'; }
      else if (had) { s.queen = 'pending'; again = true; note = 'الملكة تحتاج غطاء'; }
      else { back(s, 10); note = 'لازم تدخل قطعة قبل الملكة'; }
    } else if (wasPending) {
      if (own.length) { s.queen = me; note = 'تغطّت الملكة'; } else { back(s, 10); s.queen = 'board'; note = 'رجعت الملكة بدون غطاء'; }
    }
    for (const c of [me, op]) if (!count(s, c)) {
      if (s.queen === 'board' || s.queen === 'pending') { const id = pots.filter((i) => coin(i) === c).at(-1) ?? s.coins.find((x) => coin(x.id) === c)!.id; back(s, id); note = 'لازم تنحسم الملكة قبل آخر قطعة'; if (c === me) again = false; }
      else if (s.winner < 0) { s.winner = c === 'white' ? 0 : 1; s.pts = count(s, c === 'white' ? 'black' : 'white') + (s.queen === c ? 3 : 0); s.why = 'خلّص قطعه'; }
    }
    if (s.winner < 0 && s.shots >= 160) { s.winner = count(s, 'white') <= count(s, 'black') ? 0 : 1; s.why = 'انتهى حد الضربات، الأقل قطعًا يكسب'; }
    if (!again) s.turn = (seat + 1) % s.n;
    s.shot = { id: s.shots, seat, start, note, ms: Math.round((frames / 240) * 1000) }; return s;
  },
  view: (s) => s,
  bot(s, seat, rng) {
    const me = colorOf(seat), side = seatSide(s.n, seat); let best: CarromShot | null = null, bv = -1e9; const C: { a: CarromShot; v: number }[] = [];
    for (const b of [-0.8, -0.4, 0, 0.4, 0.8]) {
      const [x, y] = strikerPos(side, b); if (!free(s.coins, x, y, SR)) continue;
      for (const c of s.coins) if (!c.in && (coin(c.id) === me || c.id === 10)) for (const p of carromWorld.pockets) {
        const px = p.x - c.x, py = p.y - c.y, pd = Math.sqrt(px * px + py * py), gx = c.x - (px / pd) * (CR + SR), gy = c.y - (py / pd) * (CR + SR), dx = gx - x, dy = gy - y, d = Math.sqrt(dx * dx + dy * dy);
        const cut = (dx * px + dy * py) / (d * pd); if (cut < 0.25) continue;
        C.push({ a: { b, dx: dx / d, dy: dy / d, p: Math.min(1, 0.32 + (d + pd / cut) / 200) }, v: cut * 50 - (d + pd) * 0.3 });
      }
    }
    C.sort((a, b) => b.v - a.v);
    const [sx, sy] = strikerPos(side, 0), t = s.coins.find((c) => !c.in && coin(c.id) === me)!, l = Math.sqrt((t.x - sx) ** 2 + (t.y - sy) ** 2);
    for (const a of [...C.slice(0, 12).map((x) => x.a), { b: free(s.coins, sx, sy, SR) ? 0 : 0.3, dx: (t.x - sx) / l, dy: (t.y - sy) / l, p: 0.7 }]) {
      const pots = simulate(carromStart(s, seat, a), carromWorld).events.filter((e) => e.t === 'pot').map((e) => e.a); let v = 0;
      for (const i of pots) v += i === 0 ? -60 : coin(i) === me ? 30 : i === 10 ? 25 : -12;
      const [x, y] = strikerPos(side, a.b); if (!free(s.coins, x, y, SR)) v = -1e8;
      if (v > bv) { bv = v; best = a; }
    }
    const e = (rng() - 0.5) * 0.03, a = best!, x = a.dx - a.dy * e, y = a.dy + a.dx * e, k = Math.sqrt(x * x + y * y);
    let b = a.b; for (let q = 0; q < 41 && !free(s.coins, ...strikerPos(side, b), SR); q++) b = -1 + q * 0.05;
    return { b, dx: x / k, dy: y / k, p: a.p };
  },
  result: (s) => (s.winner < 0 ? null : { winners: s.n === 4 ? [s.winner, s.winner + 2] : [s.winner], scores: Array.from({ length: s.n }, (_, i) => (i % 2 === s.winner ? s.pts : 0)), reason: s.why }),
  pause: (s) => (s.shot ? s.shot.ms + 1200 : 0),
  turnMs: () => 40_000,
};
