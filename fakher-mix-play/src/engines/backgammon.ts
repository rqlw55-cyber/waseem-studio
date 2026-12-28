import { type Engine, must, isInt, range, sum } from './types';

/** المقعد 0 موجب ويتحرك من 23 إلى 0، المقعد 1 سالب ويتحرك من 0 إلى 23. */
interface S { pts: number[]; bar: [number, number]; off: [number, number]; dice: number[]; rolled: number[]; turn: 0 | 1; phase: 'roll' | 'move'; last: { seat: number; from: number; to: number; hit: boolean } | null; note: string; winner: number }
export type Step = { from: number; die: number }; // from = -1 من البار
type B = Pick<S, 'pts' | 'bar' | 'off'>;
const sg = (p: number) => (p === 0 ? 1 : -1);
const dest = (p: number, from: number, die: number) => (p === 0 ? (from === -1 ? 24 : from) - die : from + die);

function can(b: B, p: 0 | 1, from: number, die: number): boolean {
  const g = sg(p);
  if (b.bar[p] ? from !== -1 : from === -1) return false;
  if (from >= 0 && b.pts[from]! * g <= 0) return false;
  const to = dest(p, from, die);
  if (to >= 0 && to < 24) return b.pts[to]! * g >= -1;
  const home = (i: number) => (p === 0 ? i <= 5 : i >= 18);
  if (b.pts.some((v, i) => v * g > 0 && !home(i))) return false;
  const dist = p === 0 ? from + 1 : 24 - from; if (dist === die) return true;
  return !b.pts.some((v, i) => v * g > 0 && (p === 0 ? i > from : i < from)); // الأبعد فقط يخرج برقم أكبر
}
function play(b: B, p: 0 | 1, m: Step): { b: B; hit: boolean; to: number } {
  const pts = [...b.pts], bar: [number, number] = [...b.bar], off: [number, number] = [...b.off], g = sg(p), to = dest(p, m.from, m.die); let hit = false;
  if (m.from === -1) bar[p]--; else pts[m.from]! -= g;
  if (to < 0 || to > 23) off[p]++;
  else { if (pts[to]! * g < 0) { pts[to] = 0; bar[1 - p]!++; hit = true; } pts[to]! += g; }
  return { b: { pts, bar, off }, hit, to: to < 0 || to > 23 ? 24 : to };
}
const steps = (b: B, p: 0 | 1, dice: number[]): Step[] => [...new Set(dice)].flatMap((die) => range(25).map((i) => i - 1).filter((f) => can(b, p, f, die)).map((from) => ({ from, die })));
const without = (d: number[], x: number) => { const c = [...d]; c.splice(c.indexOf(x), 1); return c; };
function depth(b: B, p: 0 | 1, dice: number[]): number {
  let best = 0;
  for (const m of steps(b, p, dice)) { best = Math.max(best, 1 + depth(play(b, p, m).b, p, without(dice, m.die))); if (best === dice.length) break; }
  return best;
}
/** يلزم استخدام أكبر عدد ممكن من النرد، وإن أمكن واحد فقط فالأكبر. */
export function bgLegal(s: S): Step[] {
  const p = s.turn, all = steps(s, p, s.dice); if (s.dice.length < 2 || all.length < 2) return all;
  const ds = all.map((m) => 1 + depth(play(s, p, m).b, p, without(s.dice, m.die))), mx = Math.max(...ds);
  let r = all.filter((_, i) => ds[i] === mx);
  if (mx === 1) { const hi = Math.max(...r.map((m) => m.die)); r = r.filter((m) => m.die === hi); }
  return r;
}
const next = (s: S) => { s.turn = (1 - s.turn) as 0 | 1; s.phase = 'roll'; s.dice = []; };

export const backgammon: Engine<S, { k: 'roll' } | ({ k: 'step' } & Step)> = {
  id: 'backgammon', name: 'طاولة', tagline: 'نرد وأحجار وحسبة', bots: true,
  variants: [{ id: 'classic', name: 'فرنجية', players: [2] }],
  setup(_n, _v, rng) {
    const pts = Array(24).fill(0); pts[23] = 2; pts[12] = 5; pts[7] = 3; pts[5] = 5; pts[0] = -2; pts[11] = -5; pts[16] = -3; pts[18] = -5;
    return { pts, bar: [0, 0], off: [0, 0], dice: [], rolled: [], turn: rng() < 0.5 ? 0 : 1, phase: 'roll', last: null, note: '', winner: -1 };
  },
  actors: (s) => (s.winner >= 0 ? [] : [s.turn]),
  apply(s, seat, a, rng) {
    const p = seat as 0 | 1;
    if (a?.k === 'roll') {
      must(s.phase === 'roll', 'حرّك أحجارك أولًا');
      const x = 1 + Math.floor(rng() * 6), y = 1 + Math.floor(rng() * 6);
      s.rolled = [x, y]; s.dice = x === y ? [x, x, x, x] : [x, y]; s.phase = 'move'; s.last = null; s.note = '';
      if (!bgLegal(s).length) { s.note = 'ما فيه حركة متاحة، راح الدور'; next(s); }
      return s;
    }
    must(a?.k === 'step' && s.phase === 'move' && isInt(a.from, -1, 23) && isInt(a.die, 1, 6), 'ارمِ النرد أولًا');
    must(bgLegal(s).some((m) => m.from === a.from && m.die === a.die), 'حركة غير مسموحة');
    const r = play(s, p, a); Object.assign(s, r.b); s.dice = without(s.dice, a.die); s.last = { seat, from: a.from, to: r.to, hit: r.hit };
    if (s.off[p] === 15) { s.winner = p; return s; }
    if (!s.dice.length || !bgLegal(s).length) next(s);
    return s;
  },
  view: (s, seat) => ({ ...s, legal: s.winner < 0 && seat === s.turn && s.phase === 'move' ? bgLegal(s).map((m) => { const t = dest(seat, m.from, m.die); return { ...m, to: t < 0 || t > 23 ? 24 : t }; }) : [] }),
  bot(s, seat, rng) {
    if (s.phase === 'roll') return { k: 'roll' };
    const p = seat as 0 | 1, g = sg(p);
    const val = (b: B) => {
      let v = b.off[p] * 12 - b.bar[p] * 20 + b.bar[1 - p]! * 14;
      b.pts.forEach((c, i) => { const n = c * g, prog = p === 0 ? 23 - i : i; if (n > 0) v += n * prog * 0.35 + (n >= 2 ? 3 + (prog >= 17 ? 2 : 0) : 0) - (n === 1 && b.pts.some((o, j) => o * g < 0 && (p === 0 ? j < i : j > i)) ? 4 + prog * 0.15 : 0) - Math.max(0, n - 4) * 1.2; });
      return v;
    };
    const look = (b: B, dice: number[], d: number): number => {
      if (!dice.length || !d) return val(b); let best = -1e9;
      for (const m of steps(b, p, dice)) best = Math.max(best, look(play(b, p, m).b, without(dice, m.die), d - 1)); return best < -1e8 ? val(b) : best;
    };
    const L = bgLegal(s).map((m) => ({ m, v: look(play(s, p, m).b, without(s.dice, m.die), 1) + rng() })).sort((a, b) => b.v - a.v);
    return { k: 'step', ...L[0]!.m };
  },
  result: (s) => (s.winner < 0 ? null : { winners: [s.winner], scores: [...s.off], reason: s.off[1 - s.winner] ? 'أخرج كل أحجاره' : 'مارس! خصمك ما أخرج أي حجر' }),
  turnMs: () => 40_000,
};
export const pipCount = (pts: number[], bar: number[], p: number) => sum(pts.map((c, i) => (c * sg(p) > 0 ? Math.abs(c) * (p === 0 ? i + 1 : 24 - i) : 0))) + bar[p]! * 25;
