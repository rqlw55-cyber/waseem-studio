import { type Engine, must, isInt, range, shuffle } from './types';
import { QUESTIONS } from './questions';

interface S { n: number; qs: number[]; order: number[]; at: number; phase: 'ask' | 'show' | 'end'; ans: number[]; when: number[]; score: number[]; gain: number[] }
const N = 10;
function advance(s: S) { s.phase = 'show'; const right = s.when.filter((p) => s.ans[p] === 0); s.gain = range(s.n).map((p) => { const k = right.indexOf(p); return k < 0 ? 0 : 10 + Math.max(0, 5 - k * 2); }); s.gain.forEach((g, i) => { s.score[i]! += g; }); }
/** الإجابة الصحيحة في بنك الأسئلة هي الأولى دائمًا، وتُخلط في order لكل سؤال على الخادم. */
export const trivia: Engine<S, { c: number }> = {
  id: 'trivia', name: 'تحدي المعلومات', tagline: 'عشرة أسئلة، والأسرع يكسب أكثر', bots: true,
  variants: [{ id: 'classic', name: '10 أسئلة', players: [2, 3, 4, 5, 6, 7, 8] }],
  setup: (n, _v, rng) => ({ n, qs: shuffle(range(QUESTIONS.length), rng).slice(0, N), order: range(N).map(() => Math.floor(rng() * 24)), at: 0, phase: 'ask', ans: Array(n).fill(-1), when: [], score: Array(n).fill(0), gain: [] }),
  actors: (s) => (s.phase === 'ask' ? range(s.n).filter((i) => s.ans[i] === -1) : []),
  apply(s, seat, a) { must(isInt(a?.c, 0, 3) && s.ans[seat] === -1, 'جاوبت خلاص'); s.ans[seat] = perm(s.order[s.at]!)[a.c]!; s.when.push(seat); if (s.when.length === s.n) advance(s); return s; },
  timeout(s) {
    if (s.phase === 'ask') { s.ans = s.ans.map((x) => (x === -1 ? -2 : x)); advance(s); return s; }
    if (s.at === N - 1) { s.phase = 'end'; return s; }
    s.at++; s.phase = 'ask'; s.ans = Array(s.n).fill(-1); s.when = []; s.gain = []; return s;
  },
  view(s, seat) {
    const q = QUESTIONS[s.qs[s.at]!]!, p = perm(s.order[s.at]!), open = s.phase !== 'ask';
    return { n: s.n, at: s.at, total: N, phase: s.phase, score: s.score, gain: s.gain, answered: range(s.n).map((i) => s.ans[i] !== -1), cat: q[0], q: q[1], choices: p.map((i) => q[2 + i]), right: open ? p.indexOf(0) : -1, mine: seat >= 0 && s.ans[seat]! >= 0 ? p.indexOf(s.ans[seat]!) : -1 };
  },
  bot: (s, _seat, rng) => { const p = perm(s.order[s.at]!); return { c: rng() < 0.55 ? p.indexOf(0) : Math.floor(rng() * 4) }; },
  result(s) { if (s.phase !== 'end') return null; const m = Math.max(...s.score), w = range(s.n).filter((i) => s.score[i] === m); return { winners: w.length === s.n ? [] : w, draw: w.length === s.n, scores: s.score, reason: w.length === s.n ? 'تعادل' : 'أعلى نقاط' }; },
  turnMs: (s) => (s.phase === 'ask' ? 15_000 : 3_500),
};
function perm(k: number): number[] { const a = [0, 1, 2, 3], out: number[] = []; let r = k; for (let i = 4; i > 0; i--) { out.push(a.splice(r % i, 1)[0]!); r = Math.floor(r / i); } return out; }
