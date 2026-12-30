import { type Engine, must, isNum } from './types';
import { type Body, type World, type Ev, simulate, free, freeSpot } from './physics';

export const PR = 1.7, PW = 100, PH = 50, MAXV = 230;
export const poolWorld: World = {
  w: PW, h: PH, friction: 32, slide: 150, cushion: 0.76, bounce: 0.95,
  pockets: [{ x: -0.4, y: -0.4, r: 3.3 }, { x: 50, y: -1.2, r: 3.05 }, { x: 100.4, y: -0.4, r: 3.3 }, { x: -0.4, y: 50.4, r: 3.3 }, { x: 50, y: 51.2, r: 3.05 }, { x: 100.4, y: 50.4, r: 3.3 }],
};
interface S { balls: Body[]; turn: number; group: ('solid' | 'stripe' | null)[]; hand: boolean; breaking: boolean; shot: { id: number; seat: number; start: Body[]; note: string; ms: number; foul: boolean } | null; shots: number; winner: number; why: string }
export type PoolShot = { dx: number; dy: number; p: number; x?: number; y?: number; /** موضع رأس العصا على الكرة: جانبي ورأسي، من -1 إلى 1 */ sx?: number; sy?: number };
export const kind = (id: number) => (id === 0 ? 'cue' : id === 8 ? 'eight' : id < 8 ? 'solid' : 'stripe');
const left = (s: S, seat: number) => s.balls.filter((b) => !b.in && kind(b.id) === s.group[seat]).length;
export const legalFirst = (s: S, seat: number) => (s.group[seat] ? (left(s, seat) ? s.group[seat]! : 'eight') : 'open');

export function poolStart(s: Pick<S, 'balls'>, a: PoolShot): Body[] {
  const b = s.balls.map((x) => ({ ...x, vx: 0, vy: 0 })), c = b.find((x) => x.id === 0)!;
  if (a.x !== undefined) { c.x = a.x; c.y = a.y!; }
  c.in = false; c.vx = a.dx * a.p * MAXV; c.vy = a.dy * a.p * MAXV;
  if (a.sy) { c.rx = c.vx * a.sy * 0.9; c.ry = c.vy * a.sy * 0.9; }
  if (a.sx) c.rz = -a.sx * a.p * MAXV * 0.7;
  return b;
}
const first = (ev: Ev[]) => { const h = ev.find((e) => e.t === 'hit' && (e.a === 0 || e.b === 0)); return h?.t === 'hit' ? (h.a === 0 ? h.b : h.a) : -1; };

export const pool: Engine<S, PoolShot> = {
  id: 'pool', name: 'بلياردو ٨', tagline: 'صوّب، اضبط القوة، وأسقط الثمانية', bots: true,
  variants: [{ id: 'classic', name: '8-Ball', players: [2] }],
  setup(_n, _v, rng) {
    const order = [1, 9, 2, 10, 8, 3, 11, 4, 12, 5, 13, 6, 14, 7, 15], balls: Body[] = [{ id: 0, x: 25, y: 25, vx: 0, vy: 0, r: PR, m: 1, in: false }];
    let k = 0;
    for (let row = 0; row < 5; row++) for (let j = 0; j <= row; j++) balls.push({ id: order[k++]!, x: 73 + row * PR * 1.75, y: 25 + (j - row / 2) * PR * 2.02 + (rng() - 0.5) * 0.02, vx: 0, vy: 0, r: PR, m: 1, in: false });
    return { balls, turn: rng() < 0.5 ? 0 : 1, group: [null, null], hand: true, breaking: true, shot: null, shots: 0, winner: -1, why: '' };
  },
  actors: (s) => (s.winner >= 0 ? [] : [s.turn]),
  apply(s, seat, a) {
    must(a && isNum(a.dx, -1.001, 1.001) && isNum(a.dy, -1.001, 1.001) && isNum(a.p, 0.02, 1), 'ضربة غير صحيحة');
    must(Math.abs(a.dx * a.dx + a.dy * a.dy - 1) < 0.01, 'اتجاه غير صحيح');
    must((a.sx === undefined || isNum(a.sx, -1, 1)) && (a.sy === undefined || isNum(a.sy, -1, 1)) && (a.sx ?? 0) ** 2 + (a.sy ?? 0) ** 2 <= 1.01, 'دوران غير صحيح');
    if (a.x !== undefined || a.y !== undefined) {
      must(s.hand, 'الكرة البيضاء مو بيدك');
      must(isNum(a.x, PR, s.breaking ? 25 : PW - PR) && isNum(a.y, PR, PH - PR) && free(s.balls, a.x, a.y, PR, 0), 'مكان الكرة غير مسموح');
    }
    const start = poolStart(s, a), need = legalFirst(s, seat), { bodies, events, frames } = simulate(start, poolWorld);
    const potted = events.filter((e) => e.t === 'pot').map((e) => e.a), f = first(events), opp = 1 - seat, wasBreak = s.breaking;
    s.balls = bodies; s.shots++; s.hand = false; s.breaking = false;
    const contact = events.findIndex((e) => e.t === 'hit' && (e.a === 0 || e.b === 0));
    let foul = '';
    if (potted.includes(0)) foul = 'سقطت الكرة البيضاء';
    else if (f < 0) foul = 'ما لمست أي كرة';
    else if (need === 'open' ? !wasBreak && f === 8 : kind(f) !== need) foul = 'لمست كرة غير كرتك أولًا';
    else if (!potted.length && !events.slice(contact + 1).some((e) => e.t === 'rail')) foul = 'ما وصلت أي كرة للحافة';
    let note = foul;
    if (potted.includes(8)) {
      if (wasBreak) { const b = s.balls.find((x) => x.id === 8)!; [b.x, b.y] = freeSpot(s.balls, 75, 25, PR, 8); b.in = false; note = 'رجعت الثمانية بعد كسرة البداية'; }
      else { s.winner = !foul && need === 'eight' ? seat : opp; s.why = s.winner === seat ? 'أسقط الثمانية' : 'سقطت الثمانية قبل وقتها'; }
    }
    const mine = potted.filter((i) => i !== 0 && i !== 8);
    if (!s.group[0] && mine.length && !foul && !wasBreak) {
      const g = kind(mine[0]!) as 'solid' | 'stripe'; s.group[seat] = g; s.group[opp] = g === 'solid' ? 'stripe' : 'solid'; note = g === 'solid' ? 'لك السادة' : 'لك المخططة';
    }
    const go = !foul && mine.some((i) => wasBreak || !s.group[seat] || kind(i) === s.group[seat]);
    if (foul) { s.hand = true; const c = s.balls[0]!; if (c.in) { c.in = false; [c.x, c.y] = freeSpot(s.balls, 25, 25, PR, 0); } }
    if (!go) s.turn = opp;
    s.shot = { id: s.shots, seat, start, note, ms: Math.round((frames / 240) * 1000), foul: !!foul };
    if (s.winner < 0 && s.shots >= 150) { const a0 = s.balls.filter((b) => !b.in && kind(b.id) === s.group[0]).length, a1 = s.balls.filter((b) => !b.in && kind(b.id) === s.group[1]).length; s.winner = a0 <= a1 ? 0 : 1; s.why = 'انتهى حد الضربات'; }
    return s;
  },
  view: (s, seat) => ({ ...s, need: seat >= 0 ? legalFirst(s, seat) : 'open' }),
  bot(s, seat, rng) {
    const need = legalFirst(s, seat);
    if (s.breaking) return { x: 24, y: 24 + rng() * 2, dx: 1, dy: 0, p: 0.95 };
    const cue = s.balls[0]!, T = s.balls.filter((b) => !b.in && b.id !== 0 && (need === 'open' ? b.id !== 8 : kind(b.id) === need));
    const C: { a: PoolShot; v: number }[] = [];
    for (const t of T) for (const p of poolWorld.pockets) {
      const px = p.x - t.x, py = p.y - t.y, pd = Math.sqrt(px * px + py * py), gx = t.x - (px / pd) * PR * 2, gy = t.y - (py / pd) * PR * 2;
      const dx = gx - cue.x, dy = gy - cue.y, d = Math.sqrt(dx * dx + dy * dy); if (d < 0.1) continue;
      const cut = (dx * px + dy * py) / (d * pd); if (cut < 0.2) continue;
      C.push({ a: { dx: dx / d, dy: dy / d, p: Math.min(0.9, 0.25 + (d + pd / cut) / 190) }, v: cut * 60 - (d + pd) * 0.4 });
    }
    C.sort((a, b) => b.v - a.v);
    let best: PoolShot | null = null, bv = -1e9;
    const tries = C.slice(0, 10).map((x) => x.a);
    for (const t of T.slice(0, 4)) { const dx = t.x - cue.x, dy = t.y - cue.y, d = Math.sqrt(dx * dx + dy * dy); tries.push({ dx: dx / d, dy: dy / d, p: 0.45 }); }
    for (const a of tries) {
      const r = simulate(poolStart(s, a), poolWorld), pots = r.events.filter((e) => e.t === 'pot').map((e) => e.a), f = first(r.events);
      let v = 0; if (pots.includes(0) || f < 0 || (need !== 'open' && kind(f) !== need)) v -= 50;
      for (const i of pots) v += i === 8 ? (need === 'eight' ? 200 : -300) : i === 0 ? 0 : need === 'open' || kind(i) === need ? 40 : -15;
      if (v > bv) { bv = v; best = a; }
    }
    if (!best) best = { dx: 1, dy: 0, p: 0.5 };
    const e = (rng() - 0.5) * 0.03, x = best.dx - best.dy * e, y = best.dy + best.dx * e, l = Math.sqrt(x * x + y * y); // خطأ بشري بسيط
    return { dx: x / l, dy: y / l, p: best.p };
  },
  result: (s) => (s.winner < 0 ? null : { winners: [s.winner], reason: s.why }),
  pause: (s) => (s.shot ? s.shot.ms + 1200 : 0),
  turnMs: () => 45_000,
};
