/** أدوات نمذجة: ألواح بسماكة وحواف مشطوفة، مخاريط مخروطة، ونسخ متكررة. */
import * as T from 'three';
export function rr(w: number, h: number, r: number, S: T.Shape | T.Path = new T.Shape()) { const x = -w / 2, y = -h / 2; S.moveTo(x + r, y); S.lineTo(x + w - r, y); S.absarc(x + w - r, y + r, r, -Math.PI / 2, 0, false); S.lineTo(x + w, y + h - r); S.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2, false); S.lineTo(x + r, y + h); S.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI, false); S.lineTo(x, y + r); S.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5, false); return S as T.Shape; }
export const hole = (x: number, y: number, r: number) => { const p = new T.Path(); p.absarc(x, y, r, 0, Math.PI * 2, true); return p; };
/** يبثق الشكل للأعلى: أسفله عند 0 وأعلاه عند h، والحافة مشطوفة إلى الداخل. */
export function slab(s: T.Shape, h: number, bevel = 0, seg = 3, curve = 24) { const g = new T.ExtrudeGeometry(s, { depth: h - bevel * 2, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelOffset: -bevel, bevelSegments: seg, curveSegments: curve }); g.translate(0, 0, bevel); g.rotateX(-Math.PI / 2); return g; }
/** إحداثيات خامة بحجم حقيقي. اتجاه العروق على محور ثابت، أو يتبع أضلاع الإطار مثل نجارة 45 درجة. */
export function grain(g0: T.BufferGeometry, size: number, dir: 'x' | 'z' | 'ring' = 'x', ratio = 1) {
  const g = g0.index ? g0.toNonIndexed() : g0, p = g.attributes.position as T.BufferAttribute, uv = new Float32Array(p.count * 2), a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3(), n = new T.Vector3(), m = new T.Vector3();
  for (let i = 0; i < p.count; i += 3) { a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2); n.crossVectors(m.subVectors(b, a), c.clone().sub(a)); const cx = (a.x + b.x + c.x) / 3, cz = (a.z + b.z + c.z) / 3, z = dir === 'z' || (dir === 'ring' && Math.abs(cx) * ratio > Math.abs(cz)), flat = Math.abs(n.y) > Math.max(Math.abs(n.x), Math.abs(n.z)) * 0.6, off = dir === 'ring' ? (z ? (cx > 0 ? 0.31 : 0.67) : cz > 0 ? 0.13 : 0.83) : 0; [a, b, c].forEach((v, k) => { uv[(i + k) * 2] = (z ? v.z : v.x) / size + off; uv[(i + k) * 2 + 1] = (flat ? (z ? v.x : v.z) : v.y) / size + off; }); }
  g.setAttribute('uv', new T.BufferAttribute(uv, 2)); if (g !== g0) g0.dispose(); return g;
}
export const lathe = (pts: [number, number][], seg = 40) => new T.LatheGeometry(pts.map(([x, y]) => new T.Vector2(x, y)), seg);
/** قرص بحافة مستديرة وأخاديد دائرية أعلاه. */
export function puck(r: number, h: number, grooves: number[], seg = 44) { const b = h * 0.24, P: [number, number][] = [[0, 0], [r - b, 0], [r - b * 0.3, b * 0.3], [r, b], [r, h - b], [r - b * 0.3, h - b * 0.3], [r - b, h]]; for (const k of grooves) { const q = r * k, w = r * 0.045; P.push([q + w, h], [q + w * 0.4, h - w * 0.9], [q - w * 0.4, h - w * 0.9], [q - w, h]); } P.push([0, h]); return lathe(P, seg); }
export const quad = (w: number, h: number) => { const g = new T.PlaneGeometry(w, h); g.rotateX(-Math.PI / 2); return g; };
const D = new T.Object3D();
/** مجموعة نسخ من مجسم واحد: نداء رسم واحد مهما كان العدد. */
export class Many {
  mesh: T.InstancedMesh;
  constructor(g: T.BufferGeometry, m: T.Material, public n: number, cast = true, recv = true) { this.mesh = new T.InstancedMesh(g, m, n); this.mesh.castShadow = cast; this.mesh.receiveShadow = recv; this.mesh.frustumCulled = false; for (let i = 0; i < n; i++) this.hide(i); }
  set(i: number, x: number, y: number, z: number, o: { s?: number; ry?: number; rx?: number; rz?: number; q?: T.Quaternion; sx?: number; sz?: number } = {}) { D.position.set(x, y, z); if (o.q) D.quaternion.copy(o.q); else D.rotation.set(o.rx ?? 0, o.ry ?? 0, o.rz ?? 0); D.scale.set((o.s ?? 1) * (o.sx ?? 1), o.s ?? 1, (o.s ?? 1) * (o.sz ?? 1)); D.updateMatrix(); this.mesh.setMatrixAt(i, D.matrix); this.mesh.instanceMatrix.needsUpdate = true; }
  hide(i: number) { this.set(i, 0, -999, 0, { s: 0.0001 }); }
  tint(i: number, c: string) { this.mesh.setColorAt(i, new T.Color(c)); if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true; }
}
export { T };
