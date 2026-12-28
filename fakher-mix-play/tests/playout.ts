import { describe, it, expect } from 'vitest';
import { ENGINES } from '../src/engines';
import { seeded, type Engine } from '../src/engines/types';

const SEEDS: Record<string, number> = { chess: 3, pool: 12, carrom: 8, backgammon: 15, connect4: 6, jackaroo: 25 };
function playOut(e: Engine, n: number, v: string, seed: number) {
  const rng = seeded(seed); let s = e.setup(n, v, rng), moves = 0;
  while (!e.result(s)) {
    if (++moves > 6000) throw new Error('المباراة لا تنتهي');
    const a = e.actors(s); s = structuredClone(s);
    if (!a.length) { s = e.timeout!(s, rng); continue; }
    const seat = a[Math.floor(rng() * a.length)]!;
    const act = JSON.parse(JSON.stringify(e.bot(s, seat, rng)));
    s = e.apply(s, seat, act, rng);
  }
  return { s, r: e.result(s)!, moves };
}
export const playouts = (ids: string[]) => describe('مباراة كاملة لكل لعبة ولكل نمط', () => {
  for (const e of ENGINES.filter((x) => ids.includes(x.id))) for (const v of e.variants) for (const n of v.players)
    it(`${e.id}/${v.id}/${n}`, () => {
      let total = 0; const k = SEEDS[e.id] ?? 40;
      for (let seed = 1; seed <= k; seed++) {
        const { s, r, moves } = playOut(e, n, v.id, seed * 7919); total += moves;
        expect(JSON.parse(JSON.stringify(s))).toEqual(s);
        expect(r.draw ? r.winners.length : r.winners.length > 0).toBe(r.draw ? 0 : true);
        for (const w of r.winners) expect(w).toBeLessThan(n);
        expect(e.actors(s)).toEqual([]);
      }
      if (process.env.STATS) console.log(e.id, v.id, n, 'متوسط الحركات', Math.round(total / k));
    }, 120_000);
});
