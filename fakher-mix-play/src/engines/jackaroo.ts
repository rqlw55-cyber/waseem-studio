import { type Engine, type Rng, must, pick, range, same, shuffle } from './types';

/** المسار 76 حفرة. الموضع نسبي للاعب: 0 خانة الانطلاق، 74 مدخل البيت، 100..103 البيت، -1 القاعدة. */
export const TRACK = 76, GATE = 74, LANE = 100;
export type Opt =
  | { c: number; k: 'out' | 'fwd' | 'back'; s: number; i: number; n: number }
  | { c: number; k: 'five'; s: number; i: number; n: 5 }
  | { c: number; k: 'swap'; s: number; i: number; s2: number; i2: number }
  | { c: number; k: 'split'; s: number; i: number; n: number; i2: number; n2: number }
  | { c: number; k: 'burn' } | { c: number; k: 'discard' };
interface S { n: number; teams: boolean; colors: number[]; pos: number[][]; hands: string[][]; deck: string[]; cycle: number; dealer: number; turn: number; burned: number; last: { seat: number; card: string; k: string; note: string; hits: [number, number][] } | null; pile: string[]; winner: number }

export const jkAbs = (color: number, rel: number) => (color * 19 + rel) % TRACK;
const relOf = (color: number, abs: number) => (abs - color * 19 + TRACK) % TRACK;
const step = (r: number) => (r === GATE ? LANE : r >= LANE ? r + 1 : (r + 1) % TRACK);
const onTrack = (r: number) => r >= 0 && r < TRACK;

function at(s: S, abs: number): [number, number] | null {
  for (let p = 0; p < s.n; p++) for (let i = 0; i < 4; i++) { const r = s.pos[p]![i]!; if (onTrack(r) && jkAbs(s.colors[p]!, r) === abs) return [p, i]; }
  return null;
}
/** مسار الحركة أو null إن كانت ممنوعة. */
function path(s: S, p: number, i: number, n: number, mode: 'own' | 'five' | 'back'): number[] | null {
  let r = s.pos[p]![i]!; if (r < 0 || (mode !== 'own' && r >= LANE)) return null;
  const out: number[] = [];
  for (let k = 0; k < n; k++) {
    r = mode === 'back' ? (r - 1 + TRACK) % TRACK : mode === 'five' ? (r + 1) % TRACK : step(r);
    if (r > LANE + 3) return null;
    if (r >= LANE) { if (s.pos[p]!.includes(r)) return null; }
    else {
      const o = at(s, jkAbs(s.colors[p]!, r));
      if (o && !(o[0] === p && o[1] === i)) {
        if (o[0] === p) return null;                 // ما تتخطى بليتك
        if (s.pos[o[0]]![o[1]] === 0) return null;    // بلية على انطلاقها محصّنة وتسد الطريق
      }
    }
    out.push(r);
  }
  return out;
}
const FWD: Record<string, number[]> = { A: [1, 11], K: [13], Q: [12], J: [11], T: [10], 9: [9], 8: [8], 7: [7], 6: [6], 3: [3], 2: [2] };
const teamDone = (s: S, p: number) => s.pos[p]!.every((r) => r >= LANE);
export const controlled = (s: S, seat: number) => (s.teams && teamDone(s, seat) ? (seat + 2) % 4 : seat);

function run(s: S, o: Opt, card: string): [number, number][] {
  const hits: [number, number][] = [];
  const land = (p: number, i: number, r: number, sweep: number[] = []) => {
    for (const q of [...sweep, r]) if (onTrack(q)) { const h = at(s, jkAbs(s.colors[p]!, q)); if (h && !(h[0] === p && h[1] === i)) { s.pos[h[0]]![h[1]] = -1; hits.push(h); } }
    s.pos[p]![i] = r;
  };
  if (o.k === 'out') land(o.s, o.i, 0);
  else if (o.k === 'fwd') { const w = path(s, o.s, o.i, o.n, 'own')!; land(o.s, o.i, w.at(-1)!, card[1] === 'K' ? w : []); }
  else if (o.k === 'back') land(o.s, o.i, path(s, o.s, o.i, 4, 'back')!.at(-1)!);
  else if (o.k === 'five') land(o.s, o.i, path(s, o.s, o.i, 5, 'five')!.at(-1)!);
  else if (o.k === 'swap') {
    const a = jkAbs(s.colors[o.s]!, s.pos[o.s]![o.i]!), b = jkAbs(s.colors[o.s2]!, s.pos[o.s2]![o.i2]!);
    s.pos[o.s]![o.i] = relOf(s.colors[o.s]!, b); s.pos[o.s2]![o.i2] = relOf(s.colors[o.s2]!, a);
  } else if (o.k === 'split') {
    land(o.s, o.i, path(s, o.s, o.i, o.n, 'own')!.at(-1)!);
    land(o.s, o.i2, path(s, o.s, o.i2, o.n2, 'own')!.at(-1)!);
  }
  return hits;
}
export function jkLegal(s: S, seat: number): Opt[] {
  const p = controlled(s, seat), out: Opt[] = [], h = s.hands[seat]!;
  h.forEach((card, c) => {
    const r = card[1]!;
    if (h.findIndex((x) => x[1] === r) !== c) { // نفس الرتبة نفس الخيارات
      out.push(...out.filter((o) => h[o.c]![1] === r && h.findIndex((x) => x[1] === r) === o.c).map((o) => ({ ...o, c }))); return;
    }
    if (r === 'A' || r === 'K') {
      const i = s.pos[p]!.indexOf(-1), own = at(s, jkAbs(s.colors[p]!, 0));
      if (i >= 0 && !(own && own[0] === p)) out.push({ c, k: 'out', s: p, i, n: 0 });
    }
    for (const n of FWD[r] ?? []) for (let i = 0; i < 4; i++) if (path(s, p, i, n, 'own')) out.push({ c, k: 'fwd', s: p, i, n });
    if (r === '4') for (let i = 0; i < 4; i++) if (path(s, p, i, 4, 'back')) out.push({ c, k: 'back', s: p, i, n: 4 });
    if (r === '5') for (let q = 0; q < s.n; q++) for (let i = 0; i < 4; i++) {
      if (q !== p && s.pos[q]![i] === 0) continue; // المحصّنة ما يحركها غير صاحبها
      if (path(s, q, i, 5, 'five')) out.push({ c, k: 'five', s: q, i, n: 5 });
    }
    if (r === 'T' && s.hands[(seat + 1) % s.n]!.length) out.push({ c, k: 'burn' });
    if (r === 'J') for (let i = 0; i < 4; i++) if (onTrack(s.pos[p]![i]!)) for (let q = 0; q < s.n; q++) if (q !== p) for (let j = 0; j < 4; j++)
      if (onTrack(s.pos[q]![j]!) && s.pos[q]![j] !== 0) out.push({ c, k: 'swap', s: p, i, s2: q, i2: j });
    if (r === '7') for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) if (i !== j) for (let n = 1; n < 7; n++) {
      const w = path(s, p, i, n, 'own'); if (!w || s.pos[p]![j]! < 0) continue;
      const t = { ...s, pos: s.pos.map((x) => [...x]) }; run(t, { c, k: 'fwd', s: p, i, n }, card);
      if (path(t, p, j, 7 - n, 'own')) out.push({ c, k: 'split', s: p, i, n, i2: j, n2: 7 - n });
    }
  });
  return out.length ? out : h.map((_, c) => ({ c, k: 'discard' }));
}
function dealRound(s: S, rng: Rng) {
  const size = [5, 4, 4][s.cycle % 3]!;
  if (s.deck.length < size * s.n) s.deck = shuffle(['S', 'H', 'D', 'C'].flatMap((x) => [...'23456789TJQKA'].map((r) => x + r)), rng);
  s.hands = range(s.n).map(() => s.deck.splice(0, size));
  if (s.cycle > 0) s.dealer = (s.dealer + 1) % s.n;
  s.cycle++; s.turn = (s.dealer + 1) % s.n;
}
const progress = (r: number) => (r < 0 ? 0 : r >= LANE ? 95 + (r - LANE) * 4 : r === 75 ? 6 : 8 + r);

export const jackaroo: Engine<S, Opt> = {
  id: 'jackaroo', name: 'جاكارو', tagline: 'أوراق وبليات، وكل ورقة لها حيلة', bots: true,
  variants: [
    { id: 'solo', name: 'فردي', players: [2, 3, 4], hint: 'كل لاعب لنفسه' },
    { id: 'teams', name: 'فريقين', players: [4], hint: 'شريكك مقابلك' },
  ],
  setup(n, v, rng) {
    const s: S = { n, teams: v === 'teams', colors: n === 2 ? [0, 2] : range(n), pos: range(n).map(() => [-1, -1, -1, -1]), hands: [], deck: [], cycle: 0, dealer: Math.floor(rng() * n), turn: 0, burned: -1, last: null, pile: [], winner: -1 };
    dealRound(s, rng); return s;
  },
  actors: (s) => (s.winner >= 0 ? [] : [s.turn]),
  apply(s, seat, a, rng) {
    const o = jkLegal(s, seat).find((x) => same(x, a)); must(o, 'حركة غير مسموحة');
    const [card] = s.hands[seat]!.splice(o.c, 1) as [string]; s.pile = [...s.pile, card].slice(-4);
    const hits = run(s, o, card); let note = '';
    if (o.k === 'burn') { const nx = (seat + 1) % s.n, h = s.hands[nx]!; const [b] = h.splice(Math.floor(rng() * h.length), 1) as [string]; s.pile = [...s.pile, b].slice(-4); s.burned = nx; note = 'أحرق ورقة على اللي بعده'; }
    s.last = { seat, card, k: o.k, note, hits };
    for (let p = 0; p < s.n; p++) if (teamDone(s, p) && (!s.teams || teamDone(s, (p + 2) % 4))) s.winner = p;
    if (s.winner >= 0) return s;
    if (s.hands.every((h) => !h.length)) { dealRound(s, rng); s.burned = -1; return s; }
    for (let k = 1; k <= s.n * 2; k++) {
      const nx = (seat + k) % s.n;
      if (nx === s.burned) { s.burned = -1; continue; }
      if (s.hands[nx]!.length) { s.turn = nx; return s; }
    }
    return s;
  },
  view: (s, seat) => ({ ...s, deck: undefined, hands: undefined, hand: s.hands[seat] ?? [], counts: s.hands.map((h) => h.length), mine: seat >= 0 ? controlled(s, seat) : -1, legal: s.winner < 0 && seat === s.turn ? jkLegal(s, seat) : [] }),
  bot(s, seat, rng) {
    const L = jkLegal(s, seat); if (L[0]!.k === 'discard') return pick(L, rng);
    const team = (p: number) => p === seat || (s.teams && p % 2 === seat % 2);
    const val = (o: Opt) => {
      if (o.k === 'burn') return 7;
      const t = { ...s, pos: s.pos.map((x) => [...x]) }; run(t, o, s.hands[seat]![o.c]!);
      let v = o.k === 'out' ? 18 : 0;
      t.pos.forEach((ps, p) => ps.forEach((r, i) => { v += (progress(r) - progress(s.pos[p]![i]!)) * (team(p) ? 1 : -0.7); }));
      return v + rng();
    };
    return L.map((o) => ({ o, v: val(o) })).sort((a, b) => b.v - a.v)[0]!.o;
  },
  result: (s) => (s.winner < 0 ? null : { winners: s.teams ? [s.winner, (s.winner + 2) % 4].sort() : [s.winner], scores: s.pos.map((p) => p.filter((r) => r >= LANE).length), reason: 'أدخل كل البليات' }),
  turnMs: () => 35_000,
};
