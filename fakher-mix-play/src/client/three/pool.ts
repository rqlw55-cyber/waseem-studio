import * as T from 'three';
import type { GameScene } from './core';
import { HEX } from './materials';
import { Many, grain, quad, rr, slab } from './shapes';
import { CueTable, type Skin } from './table';
import { PH, PR, PW, poolWorld } from '../../engines/pool';
import type { Body } from '../../engines/physics';
import { sfx } from '../sound';

const X = PW / 2, Z = PH / 2, C = 2.3, F = 3.6, TOP = 2.6, OX = X + C + F, OZ = Z + C + F;
/** ألوان 8-Ball القياسية بدرجات عميقة */
const COL = ['#f4eee0', '#d9a21b', '#1f4a94', '#b3262d', '#55307f', '#cf5f1c', '#1d6b45', '#74202b', '#141414'];
type Pt = [number, number];
/** محيط السطح: مستطيل تدخل عليه الجيوب (للباد) أو يخرج منها (لفتحة الإطار). */
function outline(e: number, out: boolean): Pt[] {
  const P = poolWorld.pockets.map((p) => [p.x - X, p.y - Z, p.r] as const), hx = X + e, hz = Z + e, pts: Pt[] = [];
  const arc = (p: readonly [number, number, number], from: Pt, to: Pt) => { let a = Math.atan2(from[1] - p[1], from[0] - p[0]), b = Math.atan2(to[1] - p[1], to[0] - p[0]); const mid = Math.atan2(-p[1], -p[0]), n = 20, inw = (x: number) => Math.cos(x - mid) > 0; let d = b - a; d = ((d % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI); if (inw(a + d / 2) === out) d -= 2 * Math.PI; for (let i = 0; i <= n; i++) pts.push([p[0] + Math.cos(a + (d * i) / n) * p[2], p[1] + Math.sin(a + (d * i) / n) * p[2]]); };
  const on = (p: readonly [number, number, number], z: number, s: number): Pt => [p[0] + s * Math.sqrt(p[2] ** 2 - (z - p[1]) ** 2), z], onx = (p: readonly [number, number, number], x: number, s: number): Pt => [x, p[1] + s * Math.sqrt(p[2] ** 2 - (x - p[0]) ** 2)];
  const [tl, tm, tr, bl, bm, br] = P as any; arc(tl, onx(tl, -hx, 1), on(tl, -hz, 1)); arc(tm, on(tm, -hz, -1), on(tm, -hz, 1)); arc(tr, on(tr, -hz, -1), onx(tr, hx, 1)); arc(br, onx(br, hx, -1), on(br, hz, -1)); arc(bm, on(bm, hz, 1), on(bm, hz, -1)); arc(bl, on(bl, hz, 1), onx(bl, -hx, -1)); return pts;
}
const poly = (p: Pt[], S: T.Shape | T.Path) => { p.forEach(([x, z], i) => (i ? S.lineTo(x, -z) : S.moveTo(x, -z))); S.closePath(); return S as T.Shape; };
export function pool3d(s: GameScene): CueTable {
  const m = s.mats; s.turn = (a) => (a < 1 ? -90 : 0);
  const felt = m.felt(HEX.felt), fg = grain(slab(poly(outline(C, false), new T.Shape()), 1), 7); fg.translate(0, -1, 0); s.add(new T.Mesh(fg, felt), false, true);
  const fr = rr(OX * 2, OZ * 2, 4); fr.holes.push(poly(outline(C, true).reverse(), new T.Path())); const wg = grain(slab(fr, TOP + 3, 0.5, 5, 14), 40, 'ring', OZ / OX); wg.translate(0, -3, 0); s.add(new T.Mesh(wg, m.wood(HEX.rail, 'walnut', 0.32)), true, true);
  const well = m.solid('#080807', 1, 0, { side: T.BackSide }), pit = m.solid('#0b0a09', 1), lip = m.solid('#15110f', 0.38);
  for (const p of poolWorld.pockets) { const x = p.x - X, z = p.y - Z, w = new T.Mesh(new T.CylinderGeometry(p.r, p.r * 0.9, 7, 40, 1, true), well); w.position.set(x, -3.6, z); const b = new T.Mesh(new T.CircleGeometry(p.r, 32), pit); b.rotation.x = -Math.PI / 2; b.position.set(x, -7, z); s.add(w); s.add(b);
    // طوق جلدي داكن حول الجيب من جهة الخشب فقط
    const mid = Math.atan2(z, x), side = Math.abs(x) < 1, half = side ? 1.12 : 1.95, a0 = (side ? (z < 0 ? -Math.PI / 2 : Math.PI / 2) : Math.atan2(Math.sign(z), Math.sign(x))) - half; void mid; const t = new T.Mesh(new T.TorusGeometry(p.r + 0.08, 0.3, 10, 40, half * 2), lip); t.rotation.set(Math.PI / 2, 0, 0); const h = new T.Group(); h.add(t); t.rotation.z = a0; h.position.set(x, TOP - 0.05, z); s.add(h, false, true); }
  // مطاط الحواف: أغمق من اللباد، ومقصوص بزاوية عند كل جيب
  const rub = m.felt('#0f2a22'), cush = (a: number, b: number, a2: number, b2: number, turn: number, d: number) => { const S = new T.Shape(); S.moveTo(a2, 0); S.lineTo(b2, 0); S.lineTo(b, C + 0.3); S.lineTo(a, C + 0.3); S.closePath(); const g = grain(slab(S, 2.15, 0.22, 3), 7); g.rotateY(turn); const q = new T.Mesh(g, rub); q.position.set(Math.sin(turn) * -d, 0.02, Math.cos(turn) * -d); s.add(q, true, true); };
  for (const t of [0, Math.PI]) for (const k of [-1, 1]) { const a = k < 0 ? -X + 1.7 : 2.6, b = k < 0 ? -2.6 : X - 1.7, a2 = k < 0 ? -X + 3.5 : 3.25, b2 = k < 0 ? -3.25 : X - 3.5; cush(a, b, a2, b2, t, Z); } for (const t of [Math.PI / 2, -Math.PI / 2]) cush(-Z + 1.7, Z - 1.7, -Z + 3.5, Z - 3.5, t, X);
  // علامات عاجية على الإطار، وخط البداية
  const dia = new Many(new T.CylinderGeometry(0.42, 0.42, 0.1, 4), m.solid(HEX.ivory, 0.3), 18, false); let n = 0; for (const q of [12.5, 25, 37.5, 62.5, 75, 87.5]) for (const z of [-1, 1]) dia.set(n++, q - X, TOP, z * (Z + C + F / 2)); for (const q of [12.5, 25, 37.5]) for (const x of [-1, 1]) dia.set(n++, x * (X + C + F / 2), TOP, q - Z); s.root.add(dia.mesh);
  const ch = m.flat('#b9cfc4', 0.22, { depthWrite: false }), ln = new T.Mesh(quad(0.22, PH), ch); ln.position.set(-25, 0.02, 0); s.add(ln); const sp = new T.Mesh(new T.CircleGeometry(0.42, 20).rotateX(-Math.PI / 2), ch); sp.position.set(25, 0.02, 0); s.add(sp);

  // 16 كرة: أرقام حادة على خامة لامعة غير مرآوية
  const geo = new T.SphereGeometry(PR, 36, 26), big = s.q.level < 2, W = big ? 512 : 256, balls = Array.from({ length: 16 }, (_, i) => { const t = m.canvas(W, W / 2, (g) => { g.scale(W / 512, W / 512); const c = COL[i > 8 ? i - 8 : i]!; g.fillStyle = i > 8 ? COL[0]! : c; g.fillRect(0, 0, 512, 256); if (i > 8) { g.fillStyle = c; g.fillRect(0, 62, 512, 132); } if (i) for (const x of [128, 384]) { g.fillStyle = COL[0]!; g.beginPath(); g.arc(x, 128, 41, 0, 7); g.fill(); g.fillStyle = '#121212'; g.font = `700 ${i > 9 ? 48 : 56}px "Thmanyah Sans", system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(i), x, 131); } else { g.fillStyle = '#8d2b33'; for (const x of [128, 384]) { g.beginPath(); g.arc(x, 128, 7, 0, 7); g.fill(); } } }), b = new T.Mesh(geo, m.solid('#ffffff', 0.13, 0, { map: t, envMapIntensity: 1.5 })); b.quaternion.setFromEuler(new T.Euler(-Math.PI / 2 + 0.3 - (i % 3) * 0.3, 0, 0.25 - (i % 4) * 0.17)); return s.add(b, true, true); });
  const blobs = new Many(quad(2, 2), m.blob, 16, false, false); blobs.mesh.renderOrder = 1; s.root.add(blobs.mesh);
  // العصا: قيقب، مقبض داكن، ورأس أزرق
  const stick = new T.Group(), cyl = (r0: number, r1: number, l: number, at: number, mat: T.Material) => { const c = new T.Mesh(new T.CylinderGeometry(r0, r1, l, 20), mat); c.rotation.z = Math.PI / 2; c.position.x = -at - l / 2; stick.add(c); }; const maple = m.wood('#c9a26c', 'honey', 0.3); cyl(0.4, 0.42, 0.5, 0, m.solid('#2f6fa8', 0.85)); cyl(0.43, 0.45, 1.3, 0.5, m.solid(HEX.ivory, 0.3)); cyl(0.45, 0.78, 34, 1.8, maple); cyl(0.79, 0.8, 0.7, 35.8, m.solid(HEX.brass, 0.3, 0.8)); cyl(0.8, 1.02, 19, 36.5, m.wood('#3a221a', 'walnut', 0.28)); cyl(1.03, 0.9, 0.9, 55.5, m.solid('#121212', 0.7)); s.add(stick, true, false); stick.visible = false;

  const ax = new T.Vector3(), dq = new T.Quaternion(), at = (b: Body): Pt => [b.x - X, b.y - Z], sinking = new Map<number, () => void>();
  const skin: Skin = {
    ox: X, oy: Z, y: PR, cue: { r: PR }, aimY: PR, lead: 110,
    draw(b, dt) { sinking.get(b.id)?.(); sinking.delete(b.id); const o = balls[b.id]!, [x, z] = at(b); o.visible = true; o.position.set(x, PR, z); if (dt) { const rx = b.rx ?? 0, ry = b.ry ?? 0, v = Math.hypot(rx, ry); if (v > 0.01) { ax.set(ry / v, 0, -rx / v); o.quaternion.premultiply(dq.setFromAxisAngle(ax, (v * dt) / PR)); } if (b.rz) o.quaternion.premultiply(dq.setFromAxisAngle(ax.set(0, 1, 0), (-b.rz * dt) / PR)); } blobs.set(b.id, x + 0.3, 0.03, z + 0.3, { s: PR * 1.2 }); },
    hide(id) { if (!sinking.has(id)) balls[id]!.visible = false; blobs.hide(id); },
    sink(b) { const o = balls[b.id]!, x = o.position.x, z = o.position.z, p = poolWorld.pockets.map((q) => [q.x - X, q.y - Z] as Pt).reduce((a, q) => (Math.hypot(q[0] - x, q[1] - z) < Math.hypot(a[0] - x, a[1] - z) ? q : a)); blobs.hide(b.id); const stop = s.tween(320, (k) => { const q = Math.min(1, k * 1.6); o.position.set(x + (p[0] - x) * q, PR - 7.5 * k * k, z + (p[1] - z) * q); }, (t) => t, 0, () => { sinking.delete(b.id); o.visible = false; }); sinking.set(b.id, stop); },
    stick(o, dx, dy, pw, mode, k) { stick.visible = mode !== 'off' && !!o; if (!o) return; const back = mode === 'aim' ? PR + 0.9 + pw * 13 : PR + 0.2 + (1 - Math.min(1, k)) * (1 + pw * 13) - Math.max(0, Math.min(1, k - 1)) * 1.4 + Math.max(0, k - 2) * 6; const tilt = 0.09; stick.position.set(o.x - X - dx * back, PR + 0.25 + back * tilt, o.y - Z - dy * back); stick.rotation.set(0, -Math.atan2(dy, dx), 0); stick.rotateZ(-tilt); },
    sound(e) { if (e.t === 'pot') sfx.pocket(); else if (e.p > 4) e.t === 'hit' ? sfx.ball(e.p) : sfx.cushion(e.p); }, strike: (p) => sfx.cue(p),
  };
  s.frame({ x: OX, z: OZ, y0: 0, y1: TOP }, 1.02); return new CueTable(s, poolWorld, skin);
}
