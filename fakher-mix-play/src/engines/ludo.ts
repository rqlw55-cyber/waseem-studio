import { type Engine, must, isInt, range } from './types';

/** موضع القطعة: -1 بالبيت، 0..50 على المسار (نسبي)، 51..55 الممر، 56 وصل. */
export const HOME = 56;
export const SAFE = new Set([0, 8, 13, 21, 26, 34, 39, 47]);
export const ludoColors = (n: number) => (n === 2 ? [0, 2] : range(n));
export const ludoAbs = (color: number, rel: number) => (color * 13 + rel) % 52;

interface S { n: number; colors: number[]; pos: number[][]; turn: number; dice: number; phase: 'roll' | 'move'; sixes: number; last: { seat: number; dice: number; note: string } | null; moved: { seat: number; i: number; from: number; to: number } | null; hit: { seat: number; i: number } | null; winner: number }

export function ludoMoves(s: S, seat = s.turn, d = s.dice): number[] {
  return range(4).filter((i) => {
    const p = s.pos[seat]![i]!;
    if (p === HOME) return false;
    if (p === -1) return d === 6;
    const to = p + d;
    if (to > HOME) return false;
    if (to <= 50) {
      const abs = ludoAbs(s.colors[seat]!, to);
      // قطعتان لخصم واحد خارج المربعات الآمنة تشكلان حاجزًا لا يُنزل عليه
      if (!SAFE.has(abs)) for (let o = 0; o < s.n; o++) if (o !== seat &&
        s.pos[o]!.filter((q) => q >= 0 && q <= 50 && ludoAbs(s.colors[o]!, q) === abs).length >= 2) return false;
    }
    return true;
  });
}
const next = (s: S) => { s.turn = (s.turn + 1) % s.n; s.phase = 'roll'; s.sixes = 0; s.dice = 0; };

export const ludo: Engine<S, { k: 'roll' } | { k: 'move'; i: number }> = {
  id: 'ludo', name: 'لودو', tagline: 'ارمِ النرد وأوصل قطعك', bots: true,
  variants: [{ id: 'classic', name: 'كلاسيك', players: [2, 3, 4] }],
  setup: (n, _v, rng) => ({ n, colors: ludoColors(n), pos: range(n).map(() => [-1, -1, -1, -1]), turn: Math.floor(rng() * n), dice: 0, phase: 'roll', sixes: 0, last: null, moved: null, hit: null, winner: -1 }),
  actors: (s) => (s.winner >= 0 ? [] : [s.turn]),
  apply(s, seat, a, rng) {
    if (a?.k === 'roll') {
      must(s.phase === 'roll', 'حرّك قطعة أولًا');
      s.dice = 1 + Math.floor(rng() * 6); s.moved = null; s.hit = null;
      s.last = { seat, dice: s.dice, note: '' };
      if (s.dice === 6 && ++s.sixes === 3) { s.last.note = 'ثلاث ستّات متتالية، راح الدور'; next(s); return s; }
      if (!ludoMoves(s).length) { s.last.note = 'ما فيه حركة متاحة'; next(s); return s; }
      s.phase = 'move'; return s;
    }
    must(a?.k === 'move' && s.phase === 'move', 'ارمِ النرد أولًا');
    must(isInt(a.i, 0, 3) && ludoMoves(s).includes(a.i), 'حركة غير مسموحة');
    const from = s.pos[seat]![a.i]!, to = from === -1 ? 0 : from + s.dice;
    s.pos[seat]![a.i] = to; s.moved = { seat, i: a.i, from, to };
    let bonus = s.dice === 6 || to === HOME;
    if (to <= 50) {
      const abs = ludoAbs(s.colors[seat]!, to);
      if (!SAFE.has(abs)) for (let o = 0; o < s.n; o++) if (o !== seat) s.pos[o]!.forEach((q, i) => {
        if (q >= 0 && q <= 50 && ludoAbs(s.colors[o]!, q) === abs) { s.pos[o]![i] = -1; s.hit = { seat: o, i }; bonus = true; }
      });
    }
    if (s.pos[seat]!.every((p) => p === HOME)) { s.winner = seat; return s; }
    if (bonus) { s.phase = 'roll'; s.dice = 0; } else next(s);
    return s;
  },
  view: (s, seat) => ({ ...s, legal: s.winner < 0 && seat === s.turn && s.phase === 'move' ? ludoMoves(s) : [] }),
  bot(s, seat) {
    if (s.phase === 'roll') return { k: 'roll' };
    const score = (i: number) => {
      const p = s.pos[seat]![i]!, to = p === -1 ? 0 : p + s.dice; let v = to;
      if (to === HOME) v += 60; if (p === -1) v += 45;
      if (to <= 50) {
        const abs = ludoAbs(s.colors[seat]!, to);
        if (SAFE.has(abs)) v += 15;
        else for (let o = 0; o < s.n; o++) if (o !== seat) for (const q of s.pos[o]!) if (q >= 0 && q <= 50) {
          const qa = ludoAbs(s.colors[o]!, q); if (qa === abs) v += 80 + q; else if ((abs - qa + 52) % 52 <= 6) v -= 12;
        }
      } else v += 20;
      return v;
    };
    return { k: 'move', i: ludoMoves(s).sort((a, b) => score(b) - score(a))[0]! };
  },
  result: (s) => (s.winner < 0 ? null : { winners: [s.winner], scores: s.pos.map((p) => p.filter((x) => x === HOME).length), reason: 'أوصل كل قطعه' }),
  turnMs: () => 25_000,
};
