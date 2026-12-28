import { type Engine, type Rng, type Result, must, isInt, pick, range } from './types';

interface GridState { w: number; h: number; k: number; cells: number[]; turn: number; last: number; line: number[] | null; over: boolean }

function findLine(s: GridState, i: number): number[] | null {
  const p = s.cells[i]!; const x = i % s.w, y = Math.floor(i / s.w);
  for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [1, -1]] as const) {
    const line = [i];
    for (const d of [1, -1]) {
      let a = x + dx * d, b = y + dy * d;
      while (a >= 0 && b >= 0 && a < s.w && b < s.h && s.cells[b * s.w + a] === p) { line.push(b * s.w + a); a += dx * d; b += dy * d; }
    }
    if (line.length >= s.k) return line;
  }
  return null;
}
function place(s: GridState, i: number) {
  s.cells[i] = s.turn; s.last = i; s.line = findLine(s, i);
  s.over = !!s.line || s.cells.every((c) => c >= 0);
  if (!s.over) s.turn = 1 - s.turn;
}
const result = (s: GridState): Result | null => !s.over ? null
  : s.line ? { winners: [s.turn], reason: 'اكتمل الخط' } : { winners: [], draw: true, reason: 'تعادل، امتلأت اللوحة' };
const base = {
  actors: (s: GridState) => (s.over ? [] : [s.turn]),
  view: (s: GridState) => s,
  result, turnMs: () => 25_000,
};
const fresh = (w: number, h: number, k: number, rng: Rng): GridState =>
  ({ w, h, k, cells: Array(w * h).fill(-1), turn: rng() < 0.5 ? 0 : 1, last: -1, line: null, over: false });

export const xo: Engine<GridState, { i: number }> = {
  ...base, id: 'xo', name: 'إكس أو', tagline: 'ثلاثة على خط واحد', bots: true,
  variants: [{ id: 'classic', name: 'كلاسيك', players: [2] }],
  setup: (_n, _v, rng) => fresh(3, 3, 3, rng),
  apply(s, _seat, a) {
    must(isInt(a?.i, 0, 8) && s.cells[a.i] === -1, 'الخانة غير متاحة');
    place(s, a.i); return s;
  },
  bot(s, seat, rng) {
    const free = range(9).filter((i) => s.cells[i] === -1);
    if (rng() < 0.15) return { i: pick(free, rng) };
    if (free.length === 9) return { i: pick([0, 2, 4, 6, 8], rng) };
    const solve = (t: GridState): number => {
      if (t.over) return t.line ? (t.turn === seat ? 10 : -10) : 0;
      const v = range(9).filter((i) => t.cells[i] === -1).map((i) => { const c = { ...t, cells: [...t.cells] }; place(c, i); return solve(c) * 0.9; });
      return t.turn === seat ? Math.max(...v) : Math.min(...v);
    };
    const scored = free.map((i) => { const c = { ...s, cells: [...s.cells] }; place(c, i); return { i, v: solve(c) }; });
    const best = Math.max(...scored.map((x) => x.v));
    return { i: pick(scored.filter((x) => x.v === best), rng).i };
  },
};

const drop = (s: GridState, c: number) => { for (let y = s.h - 1; y >= 0; y--) if (s.cells[y * s.w + c] === -1) return y * s.w + c; return -1; };
function heur(s: GridState, me: number): number {
  let v = 0;
  for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [1, -1]] as const) {
    if (x + dx * 3 >= s.w || y + dy * 3 >= s.h || y + dy * 3 < 0) continue;
    let a = 0, b = 0;
    for (let k = 0; k < 4; k++) { const c = s.cells[(y + dy * k) * s.w + x + dx * k]; if (c === me) a++; else if (c === 1 - me) b++; }
    if (!b) v += [0, 1, 6, 30, 0][a]!; if (!a) v -= [0, 1, 6, 34, 0][b]!;
  }
  return v;
}
export const connect4: Engine<GridState, { c: number }> = {
  ...base, id: 'connect4', name: 'أربع بصف', tagline: 'أسقط قرصك واسبق خصمك', bots: true,
  variants: [{ id: 'classic', name: 'كلاسيك', players: [2] }],
  setup: (_n, _v, rng) => fresh(7, 6, 4, rng),
  apply(s, _seat, a) {
    must(isInt(a?.c, 0, 6), 'عمود غير صحيح');
    const i = drop(s, a.c); must(i >= 0, 'العمود ممتلئ');
    place(s, i); return s;
  },
  bot(s, seat, rng) {
    const order = [3, 2, 4, 1, 5, 0, 6];
    const search = (t: GridState, d: number, al: number, be: number): number => {
      if (t.over) return t.line ? (t.turn === seat ? 1000 + d : -1000 - d) : 0;
      if (!d) return heur(t, seat);
      const max = t.turn === seat; let best = max ? -1e9 : 1e9;
      for (const c of order) {
        const i = drop(t, c); if (i < 0) continue;
        const n = { ...t, cells: [...t.cells] }; place(n, i);
        const v = search(n, d - 1, al, be);
        if (max) { best = Math.max(best, v); al = Math.max(al, v); } else { best = Math.min(best, v); be = Math.min(be, v); }
        if (be <= al) break;
      }
      return best;
    };
    let best = -1e9, bc = 0;
    for (const c of order) {
      const i = drop(s, c); if (i < 0) continue;
      const n = { ...s, cells: [...s.cells] }; place(n, i);
      const v = search(n, 4, -1e9, 1e9) + rng() * 4;
      if (v > best) { best = v; bc = c; }
    }
    return { c: bc };
  },
};
