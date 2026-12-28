import { type Engine, must, isInt, pick, range, shuffle } from './types';

interface S { n: number; cards: number[]; found: number[]; open: number[]; seen: number[]; turn: number; score: number[]; miss: boolean }
export const memory: Engine<S, { i: number }> = {
  id: 'memory', name: 'لقطة وذاكرة', tagline: 'اكشف بطاقتين وتذكّر أماكنها', bots: true,
  variants: [{ id: 'small', name: '20 بطاقة', players: [2, 3, 4] }, { id: 'big', name: '30 بطاقة', players: [2, 3, 4] }],
  setup(n, v, rng) { const p = v === 'big' ? 15 : 10; return { n, cards: shuffle(range(p * 2).map((i) => i >> 1), rng), found: Array(p * 2).fill(-1), open: [], seen: [], turn: Math.floor(rng() * n), score: Array(n).fill(0), miss: false }; },
  actors: (s) => (s.found.every((f) => f >= 0) ? [] : [s.turn]),
  apply(s, seat, a) {
    if (s.miss) { s.open = []; s.miss = false; }
    must(isInt(a?.i, 0, s.cards.length - 1) && s.found[a.i] === -1 && !s.open.includes(a.i), 'اختر بطاقة مغلقة');
    if (s.open.length === 2) s.open = [];
    s.open.push(a.i); if (!s.seen.includes(a.i)) s.seen.push(a.i);
    if (s.open.length === 2) {
      const [x, y] = s.open as [number, number];
      if (s.cards[x] === s.cards[y]) { s.found[x] = s.found[y] = seat; s.score[seat]!++; s.open = []; }
      else { s.miss = true; s.turn = (s.turn + 1) % s.n; }
    }
    return s;
  },
  view: (s) => ({ ...s, seen: undefined, cards: s.cards.map((c, i) => (s.found[i]! >= 0 || s.open.includes(i) ? c : -1)) }),
  bot(s, _seat, rng) {
    const cur = s.miss ? [] : s.open, shut = range(s.cards.length).filter((i) => s.found[i] === -1 && !cur.includes(i)), know = s.seen.filter((i) => shut.includes(i) && rng() < 0.6);
    if (cur.length === 1) { const m = know.find((i) => s.cards[i] === s.cards[cur[0]!]); return { i: m ?? pick(shut, rng) }; }
    const pair = know.find((i) => know.some((j) => j !== i && s.cards[i] === s.cards[j])); return { i: pair ?? pick(shut, rng) };
  },
  result(s) { if (s.found.some((f) => f < 0)) return null; const m = Math.max(...s.score), w = range(s.n).filter((i) => s.score[i] === m); return { winners: w.length === s.n ? [] : w, draw: w.length === s.n, scores: s.score, reason: w.length === s.n ? 'تعادل' : 'أكثر أزواج' }; },
  pause: (s) => (s.miss ? 900 : 0),
  turnMs: () => 20_000,
};
