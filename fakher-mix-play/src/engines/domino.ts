import { type Engine, type Rng, must, isInt, range, shuffle, sum } from './types';

type Tile = [number, number];
interface S { n: number; teams: boolean; target: number; hands: Tile[][]; stock: Tile[]; line: Tile[]; turn: number; passes: number; mustOpen: Tile | null; scores: number[]; round: number; last: { seat: number; what: 'play' | 'draw' | 'pass'; end?: 'L' | 'R' } | null; summary: { round: number; winner: number; pts: number; blocked: boolean; pips: number[] } | null; over: boolean }

const pips = (h: Tile[]) => sum(h.map(([a, b]) => a + b));
const side = (s: S, seat: number) => (s.teams ? seat % 2 : seat);

function deal(s: S, starter: number, rng: Rng) {
  const all: Tile[] = [];
  for (let a = 0; a <= 6; a++) for (let b = a; b <= 6; b++) all.push([a, b]);
  shuffle(all, rng);
  s.hands = range(s.n).map(() => all.splice(0, 7)); s.stock = all; s.line = []; s.passes = 0; s.round++; s.mustOpen = null;
  if (starter >= 0) { s.turn = starter; return; }
  // أول جولة: يبدأ صاحب أكبر دبل، ويفتح به. وإن لم يوجد دبل فأثقل قطعة.
  let best = -1;
  s.hands.forEach((h, i) => h.forEach((t) => { const v = t[0] === t[1] ? 100 + t[0] : t[0] + t[1]; if (v > best) { best = v; s.turn = i; s.mustOpen = t; } }));
}
export function dominoMoves(s: S, seat: number): { i: number; end: 'L' | 'R' }[] {
  const h = s.hands[seat]!;
  if (!s.line.length) return h.flatMap((t, i) => (!s.mustOpen || (t[0] === s.mustOpen[0] && t[1] === s.mustOpen[1]) ? [{ i, end: 'R' as const }] : []));
  const L = s.line[0]![0], R = s.line.at(-1)![1];
  return h.flatMap((t, i) => [
    ...(t.includes(L) ? [{ i, end: 'L' as const }] : []), ...(t.includes(R) ? [{ i, end: 'R' as const }] : []),
  ]);
}
function endRound(s: S, winner: number, blocked: boolean, rng: Rng) {
  const p = s.hands.map(pips), w = side(s, winner);
  const pts = sum(p.filter((_, i) => side(s, i) !== w));
  s.scores[w]! += pts;
  s.summary = { round: s.round, winner, pts, blocked, pips: p };
  if (s.scores[w]! >= s.target) { s.over = true; return; }
  deal(s, winner, rng);
}
export const domino: Engine<S, { k: 'play'; i: number; end: 'L' | 'R' } | { k: 'draw' } | { k: 'pass' }> = {
  id: 'domino', name: 'دومينو', tagline: 'طابق الأرقام واقفل الطاولة', bots: true,
  variants: [
    { id: 'quick', name: 'جولة سريعة', players: [2, 3, 4], hint: 'جولة وحدة تحسم' },
    { id: 'classic', name: 'فردي إلى 101', players: [2, 3, 4] },
    { id: 'teams', name: 'فريقين إلى 101', players: [4], hint: 'شريكك مقابلك' },
  ],
  setup(n, v, rng) {
    const s: S = { n, teams: v === 'teams', target: v === 'quick' ? 1 : 101, hands: [], stock: [], line: [], turn: 0, passes: 0, mustOpen: null, scores: Array(v === 'teams' ? 2 : n).fill(0), round: 0, last: null, summary: null, over: false };
    deal(s, -1, rng); return s;
  },
  actors: (s) => (s.over ? [] : [s.turn]),
  apply(s, seat, a, rng) {
    const legal = dominoMoves(s, seat);
    if (a?.k === 'play') {
      must(isInt(a.i, 0, s.hands[seat]!.length - 1) && legal.some((m) => m.i === a.i && m.end === a.end), 'القطعة ما تركب هنا');
      const [t] = s.hands[seat]!.splice(a.i, 1) as [Tile];
      if (!s.line.length) s.line.push(t);
      else if (a.end === 'L') s.line.unshift(t[1] === s.line[0]![0] ? t : [t[1], t[0]]);
      else s.line.push(t[0] === s.line.at(-1)![1] ? t : [t[1], t[0]]);
      s.passes = 0; s.mustOpen = null; s.last = { seat, what: 'play', end: a.end };
      if (!s.hands[seat]!.length) { endRound(s, seat, false, rng); return s; }
      s.turn = (seat + 1) % s.n; return s;
    }
    must(!legal.length, 'عندك قطعة تركب، العبها');
    if (a?.k === 'draw') {
      must(s.stock.length, 'المخزن فاضي'); s.hands[seat]!.push(s.stock.pop()!); s.last = { seat, what: 'draw' }; return s;
    }
    must(a?.k === 'pass' && !s.stock.length, 'اسحب من المخزن');
    s.last = { seat, what: 'pass' };
    if (++s.passes >= s.n) {
      const p = s.hands.map(pips); let w = 0;
      if (s.teams) { const t = [p[0]! + p[2]!, p[1]! + p[3]!]; w = t[0]! <= t[1]! ? 0 : 1; if (p[w + 2]! < p[w]!) w += 2; }
      else p.forEach((x, i) => { if (x < p[w]!) w = i; });
      endRound(s, w, true, rng); return s;
    }
    s.turn = (seat + 1) % s.n; return s;
  },
  view: (s, seat) => ({ ...s, stock: s.stock.length, hands: undefined, counts: s.hands.map((h) => h.length), hand: s.hands[seat] ?? [], legal: !s.over && seat === s.turn ? dominoMoves(s, seat) : [] }),
  bot(s, seat) {
    const m = dominoMoves(s, seat);
    if (!m.length) return s.stock.length ? { k: 'draw' } : { k: 'pass' };
    const h = s.hands[seat]!;
    const v = (i: number) => { const t = h[i]!; return t[0] + t[1] + (t[0] === t[1] ? 6 : 0) + h.filter((o, j) => j !== i && (o.includes(t[0]) || o.includes(t[1]))).length * 2; };
    m.sort((a, b) => v(b.i) - v(a.i));
    return { k: 'play', ...m[0]! };
  },
  result: (s) => {
    if (!s.over) return null;
    const w = side(s, s.summary!.winner);
    return { winners: range(s.n).filter((i) => side(s, i) === w), scores: range(s.n).map((i) => s.scores[side(s, i)]!), reason: s.summary!.blocked ? 'قفلت الطاولة بأقل مجموع' : 'خلّص قطعه' };
  },
  pause: (s) => (!s.line.length && s.summary ? 3500 : 0),
  turnMs: () => 25_000,
};
