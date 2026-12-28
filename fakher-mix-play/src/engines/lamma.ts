import { type Engine, type Rng, must, isInt, range, shuffle } from './types';

/** «لمّة ألوان»: لعبة أصلية للمنصة. الورقة: لون + قيمة. الألوان r رمان، m ليمون، n توت أزرق، b لافندر، x حر. */
export const LAMMA_COLORS = ['r', 'm', 'n', 'b'];
interface S { n: number; hands: string[][]; deck: string[]; pile: string[]; color: string; turn: number; dir: 1 | -1; drew: boolean; last: { seat: number; what: string; card?: string; target?: number } | null; winner: number }
const build = () => [...LAMMA_COLORS.flatMap((c) => ['1', '2', '3', '4', '5', '6', '7', '8', 'S', 'R', 'D'].flatMap((v) => [c + v, c + v])), ...range(4).flatMap(() => ['xW', 'xF'])];
export const lammaOk = (s: Pick<S, 'pile' | 'color'>, c: string) => c[0] === 'x' || c[0] === s.color || (s.pile.at(-1)![0] !== 'x' && c[1] === s.pile.at(-1)![1]);
function draw(s: S, seat: number, k: number, rng: Rng) {
  for (let i = 0; i < k; i++) {
    if (!s.deck.length) { const top = s.pile.pop()!; s.deck = shuffle(s.pile, rng); s.pile = [top]; }
    if (s.deck.length) s.hands[seat]!.push(s.deck.pop()!);
  }
}
const go = (s: S, k = 1) => { s.turn = (((s.turn + s.dir * k) % s.n) + s.n) % s.n; s.drew = false; };

export const lamma: Engine<S, { k: 'play'; i: number; color?: string } | { k: 'draw' } | { k: 'pass' }> = {
  id: 'lamma', name: 'لمّة ألوان', tagline: 'طابق اللون أو الرقم وخلّص أوراقك', bots: true,
  variants: [{ id: 'classic', name: 'كلاسيك', players: [2, 3, 4, 5, 6] }],
  setup(n, _v, rng) {
    const deck = shuffle(build(), rng), hands = range(n).map(() => deck.splice(0, 7));
    const f = deck.findIndex((c) => '12345678'.includes(c[1]!)), [top] = deck.splice(f, 1) as [string];
    return { n, hands, deck, pile: [top], color: top[0]!, turn: Math.floor(rng() * n), dir: 1, drew: false, last: null, winner: -1 };
  },
  actors: (s) => (s.winner >= 0 ? [] : [s.turn]),
  apply(s, seat, a, rng) {
    const h = s.hands[seat]!;
    if (a?.k === 'draw') { must(!s.drew, 'سحبت خلاص، العبها أو مرّر'); draw(s, seat, 1, rng); s.drew = true; s.last = { seat, what: 'draw' }; if (!h.some((c) => lammaOk(s, c))) go(s); return s; }
    if (a?.k === 'pass') { must(s.drew, 'اسحب ورقة أولًا'); s.last = { seat, what: 'pass' }; go(s); return s; }
    must(a?.k === 'play' && isInt(a.i, 0, h.length - 1), 'اختر ورقة'); const c = h[a.i]!;
    must(lammaOk(s, c), 'الورقة ما تطابق'); must(c[0] !== 'x' || LAMMA_COLORS.includes(a.color ?? ''), 'اختر لون');
    h.splice(a.i, 1); s.pile.push(c); s.color = c[0] === 'x' ? a.color! : c[0]!; s.last = { seat, what: 'play', card: c };
    if (!h.length) { s.winner = seat; return s; }
    const nx = (((seat + s.dir) % s.n) + s.n) % s.n;
    if (c[1] === 'S') { s.last.target = nx; go(s, 2); }
    else if (c[1] === 'R') { s.dir = -s.dir as 1 | -1; if (s.n === 2) { s.drew = false; } else go(s); }
    else if (c[1] === 'D' || c[1] === 'F') { s.last.target = nx; draw(s, nx, c[1] === 'D' ? 2 : 3, rng); go(s, 2); }
    else go(s);
    return s;
  },
  view: (s, seat) => ({ ...s, deck: s.deck.length, pile: s.pile.slice(-3), hands: undefined, counts: s.hands.map((h) => h.length), hand: s.hands[seat] ?? [], legal: s.winner < 0 && seat === s.turn ? s.hands[seat]!.flatMap((c, i) => (lammaOk(s, c) ? [i] : [])) : [] }),
  bot(s, seat) {
    const h = s.hands[seat]!, L = h.flatMap((c, i) => (lammaOk(s, c) ? [i] : []));
    if (!L.length) return s.drew ? { k: 'pass' } : { k: 'draw' };
    const rank = (c: string) => (c[0] === 'x' ? 0 : 'SRD'.includes(c[1]!) ? 2 : 1); L.sort((a, b) => rank(h[b]!) - rank(h[a]!));
    const cnt = LAMMA_COLORS.map((c) => ({ c, n: h.filter((x) => x[0] === c).length })).sort((a, b) => b.n - a.n);
    return { k: 'play', i: L[0]!, ...(h[L[0]!]![0] === 'x' ? { color: cnt[0]!.c } : {}) };
  },
  result: (s) => (s.winner < 0 ? null : { winners: [s.winner], scores: s.hands.map((h) => 0 - h.length), reason: 'خلّص أوراقه' }),
  turnMs: () => 25_000,
};
