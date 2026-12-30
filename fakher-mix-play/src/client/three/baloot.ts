import * as T from 'three';
import { ease, type Game3D, type GameScene } from './core';
import { HEX } from './materials';
import { grain, rr, slab } from './shapes';
import { Cards } from './cards';
export interface TD { cards: { card: string; seat: number }[]; me: number; winner: number; up: string; counts: number[]; round: number }
const PL: [number, number][] = [[0, 9], [13, -1], [0, -11], [-13, -1]], OUT: [number, number][] = [[0, 60], [62, -2], [0, -58], [-62, -2]];
/** طاولة البلوت: لباد وإطار خشب، والأوراق تُرمى من جهة صاحبها. لا يوجد وجه لأي ورقة مخفية. */
export function baloot3d(s: GameScene): Game3D<TD> {
  const m = s.mats, cards = new Cards(s), W = 96, D = 84, fr = rr(W, D, 24), i2 = rr(W - 9, D - 9, 20); fr.holes.push(new T.Path(i2.getPoints(18).reverse())); const fg = grain(slab(fr, 4, 0.9, 5, 18), 36, 'ring'); fg.translate(0, -2.4, 0); s.add(new T.Mesh(fg, m.wood(HEX.rail, 'walnut', 0.34)), true, true); const f = new T.Mesh(grain(slab(rr(W - 8, D - 8, 20), 1), 7), m.felt(HEX.felt)); f.position.y = -1; s.add(f, false, true);
  const live = new Map<string, { o: T.Mesh; seat: number }>(), backs: T.Mesh[][] = [[], [], [], []]; let up: T.Mesh | null = null, upK = '', round = -1; s.frame({ x: W / 2, z: D / 2, y0: -2, y1: 2 }, 1.0);
  const fan = (r: number, n: number, deal: boolean) => { const L = backs[r]!; while (L.length > n) { s.root.remove(L.pop()!); } while (L.length < n) { const o = cards.mesh(null); o.scale.setScalar(0.62); s.root.add(o); L.push(o); } L.forEach((o, i) => { const q = i - (n - 1) / 2, a = q * 0.11, [x, z, ry] = r === 1 ? [37.5, 9 + q * 3, Math.PI / 2 + a] : r === 2 ? [-q * 3.4, -31, a] : [-37.5, 9 - q * 3, -Math.PI / 2 + a]; const to = [x, 0.15 + i * 0.12, z + Math.abs(q) * (r === 2 ? -0.35 : 0)] as const; o.rotation.y = ry; if (deal) s.tween(220, (k) => o.position.set(to[0] * k, to[1] + (1 - k) * 5, to[2] * k), ease.out, i * 34 + r * 60); else o.position.set(...to); }); };
  return { update(d, first) {
    const deal = !first && d.round !== round; round = d.round; for (const r of [1, 2, 3]) { const n = Math.min(8, d.counts[(d.me + r) % 4] ?? 0); if (deal || backs[r]!.length !== n) fan(r, n, deal); }
    const want = new Set(d.cards.map((c) => c.card)); for (const [k, v] of live) if (!want.has(k)) { live.delete(k); const o = v.o, w = d.winner >= 0 ? OUT[(d.winner - d.me + 4) % 4]! : OUT[0]!, x = o.position.x, z = o.position.z; s.tween(240, (e) => { o.position.set(x + (w[0] - x) * e, 1 + e * 3, z + (w[1] - z) * e); o.rotation.y += 0.05; }, ease.in, 0, () => s.root.remove(o)); }
    d.cards.forEach((c, i) => { if (live.has(c.card)) return; const r = (c.seat - d.me + 4) % 4, o = cards.mesh(c.card), [x, z] = PL[r]!, [a, b] = OUT[r]!, ry = [0.05, -0.16, -0.06, 0.14][r]!; live.set(c.card, { o, seat: c.seat }); s.root.add(o); const y = 0.2 + i * 0.3; s.tween(first ? 0 : 230, (k) => { o.position.set(a + (x - a) * k, y + Math.sin(k * Math.PI) * 7, b + (z - b) * k); o.rotation.y = ry + (1 - k) * 1.4; }); });
    const uk = d.up ? d.up + d.round : ''; if (uk !== upK) { if (up) { s.root.remove(up); up = null; } upK = uk; if (d.up) { const o = (up = cards.mesh(d.up)); o.scale.setScalar(1.2); s.root.add(o); s.tween(first ? 0 : 270, (k) => { o.rotation.z = (1 - k) * Math.PI; o.position.set(0, 0.3 + Math.sin(k * Math.PI) * 11, 1); }, ease.inOut, first ? 0 : 320); } }
  } };
}
