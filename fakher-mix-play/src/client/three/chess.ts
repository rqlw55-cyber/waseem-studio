import * as T from 'three';
import { SVGLoader } from 'three/examples/jsm/loaders/SVGLoader.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ease, type Game3D, type GameScene, type Spot } from './core';
import { HEX } from './materials';
import { Many, grain, lathe, quad, rr, slab } from './shapes';
import { PIECE } from '../games/board';
import type { P } from '../games/types';
import { sfx } from '../sound';
export interface CD extends P { sel: string; tap: (s: string) => void }
const foot: [number, number][] = [[0, 0], [3.5, 0], [3.65, 0.4], [3.55, 0.95], [3.05, 1.25], [3.05, 1.6], [2.3, 2.2]];
const merge = (a: T.BufferGeometry[]) => { const g = mergeGeometries(a.map((x) => { const n = x.index ? x.toNonIndexed() : x; n.deleteAttribute('uv'); return n; }))!; g.computeBoundingBox(); return g; };
/** قطع ستونتون: لكل نوع ظل مميز من أعلى: صليب، تاج، شق، رأس حصان، أبراج. */
function shapes(): Record<string, T.BufferGeometry> {
  const L = (p: [number, number][]) => lathe([...foot, ...p], 22), at = (g: T.BufferGeometry, x: number, y: number, z: number, ry = 0) => { if (ry) g.rotateY(ry); g.translate(x, y, z); return g; }, ring = <X,>(n: number, f: (a: number) => X) => Array.from({ length: n }, (_, i) => f((i * 2 * Math.PI) / n));
  const data = new SVGLoader().parse(`<svg xmlns="http://www.w3.org/2000/svg"><path d="${PIECE.n}"/></svg>`), h = data.paths[0]!.toShapes()[0]!, ng = new T.ExtrudeGeometry(h, { depth: 9, bevelEnabled: true, bevelSize: 1, bevelThickness: 1.6, bevelSegments: 2, curveSegments: 5 }); ng.scale(0.29, -0.29, 0.29); const ix = ng.index; if (!ix) { const p = ng.attributes.position as T.BufferAttribute; for (let i = 0; i < p.count; i += 3) for (const k of ['getX', 'getY', 'getZ'] as const) { const a = p[k](i + 1), b = p[k](i + 2), set = k.replace('get', 'set') as 'setX'; p[set](i + 1, b); p[set](i + 2, a); } ng.computeVertexNormals(); } ng.computeBoundingBox(); const b = ng.boundingBox!; ng.translate(-(b.min.x + b.max.x) / 2, 1.2 - b.min.y, -(b.min.z + b.max.z) / 2); ng.rotateY(-0.55);
  return {
    p: L([[1.45, 3.2], [1.15, 4.6], [1.9, 5], [1.9, 5.3], [1.2, 5.6], [1.75, 6.2], [1.95, 7], [1.7, 7.9], [1.1, 8.5], [0, 8.75]]),
    r: merge([L([[2.05, 3.4], [1.85, 6.2], [2.7, 6.9], [2.8, 7.6], [2.8, 8.4], [1.7, 8.4], [1.7, 7.9], [0, 7.9]]), ...ring(5, (a) => at(new T.BoxGeometry(1.15, 1.1, 1.5), Math.sin(a) * 2.25, 8.9, Math.cos(a) * 2.25, a))]),
    n: merge([L([[2.1, 2.4], [0, 2.5]]), ng]),
    b: merge([L([[1.5, 3.6], [1.15, 6.4], [2.1, 6.9], [2.1, 7.2], [1.3, 7.6], [1.95, 8.6], [2, 9.4], [1.5, 10.7], [0.6, 11.7], [0.45, 11.9], [0.7, 12.3], [0.45, 12.8], [0, 12.9]]), at(new T.BoxGeometry(0.4, 2.3, 2.6).rotateZ(-0.7), 1.15, 10.1, 0)]),
    q: merge([L([[1.6, 3.8], [1.25, 8], [2.3, 8.5], [2.3, 8.9], [1.45, 9.3], [2.75, 11.7], [2.3, 11.9], [1.1, 11.6], [0.55, 12.3], [0.75, 12.9], [0.45, 13.5], [0, 13.6]]), ...ring(8, (a) => at(new T.SphereGeometry(0.55, 8, 6), Math.sin(a) * 2.5, 11.95, Math.cos(a) * 2.5))]),
    k: merge([L([[1.75, 3.8], [1.35, 8.6], [2.45, 9.1], [2.45, 9.5], [1.55, 9.9], [2.35, 12.1], [2.1, 12.5], [0, 13.1]]), at(new T.BoxGeometry(0.85, 3, 0.85), 0, 14.4, 0), at(new T.BoxGeometry(2.5, 0.85, 0.85), 0, 14.7, 0)]),
  };
}
export function chess3d(s: GameScene): Game3D<CD> {
  const m = s.mats, fr = rr(90, 90, 2.5), inn = new T.Path(); inn.moveTo(-40, -40); inn.lineTo(-40, 40); inn.lineTo(40, 40); inn.lineTo(40, -40); inn.closePath(); fr.holes.push(inn); const fg = grain(slab(fr, 5.5, 0.7, 4), 40, 'ring'); fg.translate(0, -4.9, 0); s.add(new T.Mesh(fg, m.wood(HEX.walnut, 'walnut', 0.38)), true, true); const bs = new T.Mesh(slab(rr(88, 88, 2), 1), m.solid('#17100d')); bs.position.y = -4.8; s.add(bs);
  const lite = grain(quad(80, 80), 70), sq = new T.Mesh(lite, m.wood('#C9AB7E', 'honey', 0.4)); s.add(sq, false, true); const darkS = Array.from({ length: 32 }, (_, i) => [((i * 2) % 8) + (Math.floor(i / 4) % 2 ? 0 : 1), Math.floor(i / 4)] as const), dg = mergeGeometries(darkS.map(([x, y]) => quad(10, 10).translate(x * 10 - 35, 0.012, y * 10 - 35)))!; s.add(new T.Mesh(grain(dg, 55), Object.assign(m.wood('#6A4B36', 'walnut', 0.42), { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })), false, true);
  const G = shapes(), W = m.solid('#EFE3CB', 0.32, 0, { envMapIntensity: 1.8 }), B = m.solid('#2A2625', 0.26, 0, { envMapIntensity: 2.4 }), sets: Record<string, Many> = {}; for (const k of 'prnbqk') { sets[k.toUpperCase()] = new Many(G[k]!, W, 10); sets[k] = new Many(G[k]!, B, 10); s.root.add(sets[k]!.mesh, sets[k.toUpperCase()]!.mesh); }
  const over = { depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }, lastM = m.flat('#C69B43', 0.42, over), selM = m.flat(HEX.aim, 0.55, over), chkM = m.flat('#9B2A36', 0.75, over), cell = quad(10, 10), tint = (mat: T.Material) => { const x = s.add(new T.Mesh(cell, mat)); x.position.y = 0.03; x.visible = false; return x; }, last = [tint(lastM), tint(lastM)], sel = tint(selM), chk = tint(chkM), dots = new Many(new T.CircleGeometry(1.65, 28).rotateX(-Math.PI / 2), m.flat('#2f4a2c', 0.85, over), 28, false, false), caps = new Many(new T.RingGeometry(4, 4.7, 40).rotateX(-Math.PI / 2), m.flat('#8E2A38', 0.95, over), 16, false, false); dots.mesh.renderOrder = caps.mesh.renderOrder = 3; s.root.add(dots.mesh, caps.mesh);
  const xz = (q: string): [number, number] => ['abcdefgh'.indexOf(q[0]!) * 10 - 35, (8 - +q[1]!) * 10 - 35]; interface Pc { t: string; q: string; i: number; x: number; y: number; z: number } let men: Pc[] = [], face = 0;
  const draw = (p: Pc) => sets[p.t]!.set(p.i, p.x, p.y, p.z, { ry: face, s: 1.14 }), parse = (fen: string) => { const o: Record<string, string> = {}; fen.split(' ')[0]!.split('/').forEach((r, y) => { let x = 0; for (const c of r) if (+c) x += +c; else o['abcdefgh'[x++]! + (8 - y)] = c; }); return o; }, add = (t: string, q: string) => { const used = men.filter((p) => p.t === t).map((p) => p.i); let i = 0; while (used.includes(i)) i++; const [x, z] = xz(q), p = { t, q, i, x, y: 0, z }; men.push(p); draw(p); return p; };
  return { update(d, first) {
    const st = d.st; if (first) { const w = st.white === Math.max(0, d.seat); face = w ? 0 : Math.PI; s.view.az = w ? 0 : 180; s.frame({ x: 45, z: 45, y0: -4.5, y1: 7 }, 1.0); }
    const now = parse(st.fen), gone = men.filter((p) => now[p.q] !== p.t), need = Object.entries(now).filter(([q, t]) => !men.some((p) => p.q === q && p.t === t)); let moved = false;
    for (const [q, t] of need) { const pr = st.last?.to === q ? st.last.from : '', k = gone.findIndex((p) => p.t === t && (!pr || p.q === pr)), k2 = k >= 0 ? k : gone.findIndex((p) => p.q === pr && p.t.toLowerCase() === 'p' && (p.t === 'P') === (t === t.toUpperCase())), g = k2 >= 0 ? gone.splice(k2, 1)[0]! : null;
      if (!g) { add(t, q); continue; } moved = true; const [x, z] = xz(q), x0 = g.x, z0 = g.z; g.q = q; const up = 'nN'.includes(g.t) || (t.toLowerCase() === 'r') ? 11 : 4; if (first) { g.x = x; g.z = z; draw(g); } else s.tween(300, (e) => { g.x = x0 + (x - x0) * e; g.z = z0 + (z - z0) * e; g.y = Math.sin(e * Math.PI) * up; draw(g); }, ease.inOut, 0, () => { g.y = 0; draw(g); if (g.t !== t) { sets[g.t]!.hide(g.i); men = men.filter((p) => p !== g); add(t, q); } sfx.place(); }); }
    for (const g of gone) { men = men.filter((p) => p !== g); if (first || !moved) sets[g.t]!.hide(g.i); else { const h = g.i, t = g.t; s.tween(200, (e) => sets[t]!.set(h, g.x, -e * 0.5, g.z, { s: 1.14 * (1 - e * 0.98), ry: face }), ease.in, 170, () => { if (!men.some((p) => p.t === t && p.i === h)) sets[t]!.hide(h); }); } }
    const mark = (o: T.Mesh, q?: string) => { o.visible = !!q; if (q) { const [x, z] = xz(q); o.position.set(x, 0.03, z); } }; mark(last[0]!, st.last?.from); mark(last[1]!, st.last?.to); mark(sel, d.sel || undefined); mark(chk, st.check ? Object.keys(now).find((q) => now[q] === (st.fen.split(' ')[1] === 'w' ? 'K' : 'k')) : undefined);
    const dst: string[] = d.sel ? st.legal[d.sel] ?? [] : []; let a = 0, b = 0; for (const q of dst) { const [x, z] = xz(q); if (now[q]) { if (b < 16) caps.set(b++, x, 0.05, z); } else dots.set(a++, x, 0.05, z); } for (; a < 28; a++) dots.hide(a); for (; b < 16; b++) caps.hide(b);
    const own = d.my && !st.over ? Object.keys(st.legal) : [], list: Spot[] = [...new Set([...dst, ...own])].map((q) => { const [x, z] = xz(q); return { id: q, at: [x, now[q] ? 3 : 0, z], label: `${q}${now[q] ? ` ${now[q]}` : ''}`, r: 26 }; }); s.setSpots(d.my ? list : [], (q) => d.tap(q)); s.onMiss = () => d.tap('');
  } };
}
