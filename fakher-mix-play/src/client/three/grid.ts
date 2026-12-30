import * as T from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { ease, type Game3D, type GameScene } from './core';
import { HEX } from './materials';
import { Many, grain, hole, puck, quad, rr, slab } from './shapes';
import type { P } from '../games/types';
import { sfx } from '../sound';

/** أربع بصف: لوح فحمي عمودي فيه 42 فتحة، والأقراص تسقط بين وجهيه بتسارع الجاذبية. */
export function four3d(s: GameScene): Game3D<P> {
  s.front = true; const m = s.mats, X = (i: number) => ((i % 7) - 3) * 10, Y = (i: number) => (5 - Math.floor(i / 7)) * 10 + 5, sh = rr(74, 64, 4); for (let i = 0; i < 42; i++) sh.holes.push(hole(X(i), Y(i) - 30, 4.1));
  const g = new T.ExtrudeGeometry(sh, { depth: 0.9, bevelEnabled: true, bevelSize: 0.3, bevelThickness: 0.3, bevelOffset: -0.3, bevelSegments: 1, curveSegments: 20 }), metal = m.solid('#3b4047', 0.5, 0.1); for (const z of [1.7, -3.2]) { const p = new T.Mesh(g, metal); p.position.set(0, 30, z); s.add(p, true, true); }
  const base = new T.Mesh(grain(slab(rr(86, 22, 5), 4, 0.8), 40), m.wood(HEX.walnut, 'walnut', 0.4)); base.position.y = -6; s.add(base, true, true); for (const x of [-1, 1]) { const l = new T.Mesh(new RoundedBoxGeometry(3, 66, 6.4, 3, 0.8), metal); l.position.set(x * 38, 30.5, 0); s.add(l, true, true); }
  const disc = puck(4.55, 2.4, [0.72, 0.4], 30); disc.translate(0, -1.2, 0); const d = new Many(disc, m.solid('#ffffff', 0.35), 42), col = ['#A02839', '#C69B43']; s.root.add(d.mesh); const ringG = new T.TorusGeometry(4.35, 0.34, 10, 40), ringM = m.flat(HEX.aim); let cells: number[] = Array(42).fill(-1), p!: P, won = false;
  const put = (i: number, y: number) => d.set(i, X(i), y, 0, { rx: Math.PI / 2 }), arrow = Array.from({ length: 7 }, (_, c) => { const a = s.add(new T.Mesh(new T.ConeGeometry(1.5, 2.6, 24).rotateX(Math.PI), m.flat(HEX.aim, 0.9))); a.position.set(X(c), 66, 0); a.visible = false; return a; });
  s.frame({ x: 43, z: 11, y0: -6, y1: 69 }, 1.02);
  return { update(v, first) { p = v; const st = v.st; st.cells.forEach((c: number, i: number) => { if (c < 0) { d.hide(i); return; } if (cells[i] === c) return; d.tint(i, col[c]!); if (first) { put(i, Y(i)); return; } const h = 70 - Y(i), ms = Math.sqrt(h / 70) * 470; s.tween(ms * 1.3, (k) => { const t = k * 1.3; put(i, t < 1 ? 70 - h * t * t : Y(i) + Math.sin(((t - 1) / 0.3) * Math.PI) * Math.min(3, h * 0.05)); }, ease.line, 0, () => put(i, Y(i))); setTimeout(() => sfx.edge(120), ms); }); cells = [...st.cells];
    if (st.line && !won) { won = true; for (const i of st.line) { const r = s.add(new T.Mesh(ringG, ringM)); r.position.set(X(i), Y(i), 3.3); r.visible = false; s.tween(1, () => {}, ease.line, first ? 0 : 620, () => { r.visible = true; s.kick(); }); } }
    const open = [0, 1, 2, 3, 4, 5, 6].filter((c) => v.my && st.cells[c] < 0); arrow.forEach((a, c) => (a.visible = open.includes(c))); s.setSpots(open.map((c) => ({ id: String(c), at: [X(c), 66, 0], label: `عمود ${c + 1}`, r: 900 })), (id) => p.act({ c: +id }));
  } };
}
/** إكس أو: تسع بلاطات خشبية بينها أخاديد حقيقية. */
export function xo3d(s: GameScene): Game3D<P> {
  const m = s.mats, base = new T.Mesh(grain(slab(rr(72, 72, 6), 5, 1, 5), 40, 'ring'), m.wood(HEX.walnut, 'walnut', 0.4)); base.position.y = -5.6; s.add(base, true, true); const well = new T.Mesh(quad(64, 64), m.solid('#1a120e', 0.9)); well.position.y = -0.55; s.add(well, false, true);
  const tile = grain(slab(rr(20, 20, 1.6), 1.5, 0.45, 4), 46), wd = m.wood('#8f6d49', 'honey', 0.45), X = (i: number) => ((i % 3) - 1) * 21, Z = (i: number) => (Math.floor(i / 3) - 1) * 21; for (let i = 0; i < 9; i++) { const g = tile.clone(), uv = g.attributes.uv as T.BufferAttribute; for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) + i * 0.29, uv.getY(k) + i * 0.17); const t = new T.Mesh(g, wd); t.position.set(X(i), -0.55, Z(i)); s.add(t, true, true); }
  const steel = m.solid('#2f343a', 0.28, 0.75, { envMapIntensity: 2.2 }), brass = m.solid('#caa15a', 0.26, 0.7, { envMapIntensity: 2 }), bar = new RoundedBoxGeometry(17.5, 2.4, 3.6, 4, 1.1), tor = new T.TorusGeometry(5.9, 1.7, 18, 48).rotateX(Math.PI / 2), pc: (T.Object3D | null)[] = Array(9).fill(null); let p!: P, done = false; s.frame({ x: 36, z: 36, y0: -5, y1: 3 }, 1.06);
  return { update(v, first) { p = v; const st = v.st; st.cells.forEach((c: number, i: number) => { if (c < 0 || pc[i]) return; const o = new T.Group(); if (c === 0) for (const a of [1, -1]) { const b = new T.Mesh(bar, steel); b.rotation.y = (a * Math.PI) / 4; o.add(b); } else o.add(new T.Mesh(tor, brass)); pc[i] = o; o.position.set(X(i), 2.2, Z(i)); s.add(o, true, true); if (!first) { s.tween(240, (k) => { o.position.y = 2.2 + (1 - k) * 22; }, ease.in, 0, () => { o.position.y = 2.2; sfx.place(); }); } });
    if (st.line && !done) { done = true; const [a, , b] = [...st.line].sort((x: number, y: number) => x - y), x0 = X(a), z0 = Z(a), x1 = X(b), z1 = Z(b), l = Math.hypot(x1 - x0, z1 - z0) + 15, w = new T.Mesh(new RoundedBoxGeometry(1, 0.7, 1.9, 2, 0.3), m.flat(HEX.aim)); w.position.set((x0 + x1) / 2, 4.6, (z0 + z1) / 2); w.rotation.y = -Math.atan2(z1 - z0, x1 - x0); s.add(w); s.tween(280, (k) => w.scale.set(Math.max(0.01, l * k), 1, 1), ease.out, first ? 0 : 280); }
    s.setSpots(v.my ? st.cells.flatMap((c: number, i: number) => (c < 0 ? [{ id: String(i), at: [X(i), 1, Z(i)] as [number, number, number], label: `خانة ${i + 1}`, r: 70 }] : [])) : [], (id) => p.act({ i: +id }));
  } };
}
