import * as T from 'three';
import { ease, type Game3D, type GameScene, type Spot } from './core';
import { HEX, TEAM } from './materials';
import { Many, grain, lathe, quad, rr, slab } from './shapes';
import { Die } from './dice';
import { BS, IN, LN, TR, ludoXY } from '../games/board';
import { HOME, SAFE } from '../../engines/ludo';
import type { P } from '../games/types';
import { sfx } from '../sound';
const U = 5, H = 7.5 * U, RIM = 2.4, STEP = 135, at = (x: number, y: number): [number, number] => [(x - 7) * U, (y - 7) * U];
export const ludoAz = (c: number) => [-90, 180, 90, 0][c]!;
export function ludo3d(s: GameScene): Game3D<P> {
  const m = s.mats, body = grain(slab(rr(H * 2 + RIM * 2, H * 2 + RIM * 2, 4), 4.4, 0.7, 5), 34, 'ring'); body.translate(0, -4.4, 0); s.add(new T.Mesh(body, m.wood(HEX.walnut, 'walnut', 0.4)), true, true);
  const N = s.q.level > 1 ? 1024 : 2048, art = (on: number[]) => m.canvas(N, N, (g) => { g.scale(N / 15, N / 15); const box = (x: number, y: number, w: number, h: number, r: number, c: string) => { g.fillStyle = c; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); }, star = (x: number, y: number, c: string) => { g.fillStyle = c; g.beginPath(); for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4, r = i % 2 ? 0.13 : 0.32; g.lineTo(x + 0.5 + Math.sin(a) * r, y + 0.5 - Math.cos(a) * r); } g.fill(); };
    box(0, 0, 15, 15, 0.35, '#4a382c'); for (let c = 0; c < 4; c++) { const [x, y] = BS[c]!, t = on.includes(c) ? TEAM[c]! : '#6d6258'; box(x + 0.08, y + 0.08, 5.84, 5.84, 0.5, t); box(x + 0.75, y + 0.75, 4.5, 4.5, 0.6, '#D8C9B6'); g.strokeStyle = '#0004'; g.lineWidth = 0.05; g.stroke(); for (const [a, b] of IN) { g.fillStyle = t; g.beginPath(); g.arc(x + a + 0.5, y + b + 0.5, 0.6, 0, 7); g.fill(); g.fillStyle = '#0003'; g.beginPath(); g.arc(x + a + 0.5, y + b + 0.5, 0.46, 0, 7); g.fill(); } for (let k = 0; k < 5; k++) box(LN[c]![0] + LN[c]![2] * k + 0.04, LN[c]![1] + LN[c]![3] * k + 0.04, 0.92, 0.92, 0.1, t); }
    TR.forEach(([x, y], i) => { const own = i % 13 === 0 && on.includes(i / 13); box(x + 0.04, y + 0.04, 0.92, 0.92, 0.1, own ? TEAM[i / 13]! : '#D8C9B6'); if (SAFE.has(i)) star(x, y, own ? '#F6EBDD' : '#8d7a64'); });
    ([[6, 6, 6, 9], [6, 6, 9, 6], [9, 6, 9, 9], [6, 9, 9, 9]] as const).forEach(([a, b, c, d], i) => { g.fillStyle = on.includes(i) ? TEAM[i]! : '#6d6258'; g.beginPath(); g.moveTo(a, b); g.lineTo(7.5, 7.5); g.lineTo(c, d); g.fill(); g.strokeStyle = '#4a382c'; g.lineWidth = 0.07; g.stroke(); }); });
  let top: T.Mesh | null = null; const G = lathe([[0, 0], [1.75, 0], [1.85, 0.25], [1.78, 0.6], [1.35, 0.85], [1.05, 1.5], [0.72, 2.9], [0.64, 3.35], [1, 3.6], [1, 3.8], [0.7, 3.95], [1.02, 4.3], [1.22, 4.85], [1.18, 5.4], [0.85, 5.9], [0.4, 6.1], [0, 6.14]], 28);
  const paint = TEAM.map((c) => m.solid(c, 0.24, 0, { envMapIntensity: 1.6 })), blobs = new Many(quad(2, 2), m.blob, 16, false, false); blobs.mesh.renderOrder = 1; s.root.add(blobs.mesh); const halo = m.flat(HEX.aim, 1, { depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5 }), hg = new T.RingGeometry(2.05, 2.4, 36).rotateX(-Math.PI / 2);
  const pawns: { o: T.Mesh; h: T.Mesh }[][] = []; let die: Die, cur: number[][] = [], colors: number[] = [], p!: P, lastRoll = '', free = true, tm = 0;
  const spot = (c: number, i: number, k: number, all: number[][], seat: number): [number, number] => { const [x, y] = ludoXY(c, i, Math.min(k, HOME)); if (k < 0) return at(x, y); let n = 0, me = 0; all.forEach((ps, a) => ps.forEach((q, b) => { if (q < 0) return; const [u, v] = ludoXY(colors[a]!, b, Math.min(q, HOME)); if (u === x && v === y) { if (a === seat && b === i) me = n; n++; } })); const [X, Z] = at(x, y), off = n > 1 ? 1.15 : 0, t = (me * 2 * Math.PI) / Math.max(1, n) + 0.8; return [X + Math.cos(t) * off, Z + Math.sin(t) * off]; };
  const put = (a: number, i: number, x: number, y: number, z: number, sq = 1) => { const { o, h } = pawns[a]![i]!; o.position.set(x, y, z); o.scale.set(1 + (1 - sq) * 0.6, sq, 1 + (1 - sq) * 0.6); h.position.set(x, 0.04, z); blobs.set(a * 4 + i, x + 0.3, 0.03, z + 0.3, { s: y > 0.3 ? 1.5 : 1.95 }); };
  const rest = (all: number[][]) => all.forEach((ps, a) => ps.forEach((k, i) => { const [x, z] = spot(colors[a]!, i, k, all, a); put(a, i, x, 0.02, z); }));
  const hop = (a: number, i: number, to: [number, number], ms: number, high: number, wait: number, end?: () => void) => { let f: T.Vector3 | null = null; s.tween(ms, (k) => { f ??= pawns[a]![i]!.o.position.clone(); put(a, i, f.x + (to[0] - f.x) * k, 0.02 + Math.sin(k * Math.PI) * high, f.z + (to[1] - f.z) * k, k > 0.9 ? 0.9 + Math.abs(k - 0.95) * 2 : 1); }, ease.line, wait, () => { put(a, i, to[0], 0.02, to[1]); end?.(); }); };
  const marks = () => { const { st, my, seat } = p, list: Spot[] = []; pawns.forEach((ps, a) => ps.forEach((w, i) => { const go = free && my && a === seat && st.legal.includes(i); w.h.visible = go; if (go) list.push({ id: `t${i}`, at: [w.o.position.x, 2.5, w.o.position.z], label: `حرّك القطعة ${i + 1}`, r: 30 }); })); if (my && st.phase === 'roll' && free) list.push({ id: 'roll', at: [die.g.position.x, 2, die.g.position.z], label: 'ارمِ النرد', r: 60 }); ring.visible = my && st.phase === 'roll' && free; s.setSpots(list, (id) => p.act(id === 'roll' ? { k: 'roll' } : { k: 'move', i: +id.slice(1) })); s.kick(); };
  const ring = new T.Mesh(new T.RingGeometry(4.9, 5.4, 48).rotateX(-Math.PI / 2), halo); s.add(ring);
  return {
    update(d, first) {
      p = d; const st = d.st; if (first) {
        colors = st.colors; const c = colors[Math.max(0, d.seat)]!, a = (ludoAz(c) * Math.PI) / 180, sx = Math.round(Math.sin(a)), cz = Math.round(Math.cos(a)), E = 8.4; top = new T.Mesh(quad(H * 2, H * 2), m.print(art(colors), 0.5)); top.position.y = 0.01; s.add(top, false, true); const tray = new T.Mesh(slab(rr(30, 13, 5), 1.6, 0.4), m.felt(HEX.felt)); tray.rotation.y = a; const k = H + RIM + 10.2; tray.position.set(sx * k, -5.6, cz * k); s.add(tray, true, true); die = new Die(s, 5.4, [sx * k, -4, cz * k]); ring.position.set(sx * k, -3.96, cz * k);
        s.frame({ x: H + RIM + Math.abs(sx) * E, z: H + RIM + Math.abs(cz) * E, cx: sx * E, cz: cz * E, y0: -4, y1: 2 }, 1.02); colors.forEach((col, x) => { pawns.push([0, 1, 2, 3].map(() => { const o = s.add(new T.Mesh(G, paint[col]!), true, true), h = s.add(new T.Mesh(hg, halo)); return { o, h }; })); void x; }); cur = st.pos; rest(cur); die.show(st.dice || st.last?.dice || 1); lastRoll = `${st.last?.seat}|${d.r.seq}`; marks(); return;
      }
      const key = `${st.last?.seat}|${d.r.seq}`; if (st.last && !st.moved && key !== lastRoll) { free = false; clearTimeout(tm); const sg = Math.sign(die.g.position.z || 1); die.roll(st.last.dice, [-20 * sg, 0, -4 * sg], 700); sfx.roll(); s.tween(720, () => {}, ease.line, 0, () => { free = true; marks(); }); } lastRoll = key;
      const mv = st.moved, was = cur; cur = st.pos; if (mv && was[mv.seat]?.[mv.i] === mv.from) {
        free = false; let wait = 0; const n = mv.from < 0 ? 1 : mv.to - mv.from; for (let k = 1; k <= n; k++) { const pos = mv.from < 0 ? 0 : mv.from + k, tgt = k === n ? spot(colors[mv.seat]!, mv.i, pos, cur, mv.seat) : at(...ludoXY(colors[mv.seat]!, mv.i, Math.min(pos, HOME))), ms = n === 1 && mv.from < 0 ? 300 : STEP; hop(mv.seat, mv.i, tgt, ms, mv.from < 0 ? 6 : 1.7, wait, () => sfx.place()); wait += ms; }
        if (st.hit) { const h = st.hit; hop(h.seat, h.i, at(...ludoXY(colors[h.seat]!, h.i, -1)), 420, 11, wait, () => sfx.lose()); wait += 420; } s.tween(1, () => {}, ease.line, wait + 20, () => { rest(cur); free = true; marks(); });
      } else if (JSON.stringify(was) !== JSON.stringify(cur)) rest(cur);
      marks();
    }, dispose() { clearTimeout(tm); },
  };
}
