import * as T from 'three';
import type { GameScene } from './core';
import { HEX } from './materials';
import { Many, grain, hole, lathe, puck, quad, rr, slab } from './shapes';
import { CueTable, type Skin } from './table';
import { BASE, BX, CR, CW, SR, carromWorld, coin } from '../../engines/carrom';
import type { Body } from '../../engines/physics';
import { sfx } from '../sound';
import mark from '../../../public/brand/mark.webp?url';

const H = CW / 2, F = 6, TOP = 1.7, HC = 0.85, OUT = H + F;
export const carromBox = { x: OUT, z: OUT, y0: 0, y1: TOP };
export function carrom3d(s: GameScene): CueTable {
  const m = s.mats, P = carromWorld.pockets.map((p) => [p.x - H, p.y - H, p.r] as const);
  // سطح اللعب بسماكة حقيقية وأربع فتحات محفورة فيه
  const top = rr(CW + 3, CW + 3, 0.1); for (const [x, z, r] of P) top.holes.push(hole(x, -z, r)); const play = grain(slab(top, 1.2, 0, 1, 48), 62, 'x'); play.translate(0, -1.2, 0); s.add(new T.Mesh(play, m.wood(HEX.honey, 'honey', 0.42)), false, true);
  const well = m.solid('#0d0b0a', 0.95, 0, { side: T.BackSide }), net = m.solid('#1d1512', 0.8), lip = m.solid('#17100d', 0.5);
  for (const [x, z, r] of P) { const w = new T.Mesh(new T.CylinderGeometry(r, r * 0.92, 5, 40, 1, true), well); w.position.set(x, -2.52, z); const b = new T.Mesh(new T.CircleGeometry(r, 32), net); b.rotation.x = -Math.PI / 2; b.position.set(x, -5, z); const t = new T.Mesh(new T.TorusGeometry(r + 0.06, 0.13, 10, 48), lip); t.rotation.x = Math.PI / 2; t.position.set(x, 0.01, z); s.add(w); s.add(b, false, true); s.add(t); }
  // إطار جوز بحواف مشطوفة وزوايا مستديرة
  const fr = rr(OUT * 2, OUT * 2, 4.2), inn = new T.Path(); inn.moveTo(-H, -H); inn.lineTo(-H, H); inn.lineTo(H, H); inn.lineTo(H, -H); inn.closePath(); fr.holes.push(inn); const fg = grain(slab(fr, TOP + 1.6, 0.42, 5, 12), 34, 'ring'); fg.translate(0, -1.6, 0); s.add(new T.Mesh(fg, m.wood(HEX.walnut, 'walnut', 0.4)), true, true);
  const base = new T.Mesh(slab(rr(OUT * 2 - 1, OUT * 2 - 1, 4), 1.4), m.solid('#1b1310', 0.8)); base.position.y = -6.4; s.add(base);
  // خطوط اللعب المطبوعة
  const N = s.q.level > 1 ? 1024 : 2048, art = m.canvas(N, N, (g) => {
    g.scale(N / CW, N / CW); g.translate(H, H); g.strokeStyle = g.fillStyle = HEX.line; const arc = (x: number, y: number, r: number, f = false) => { g.beginPath(); g.arc(x, y, r, 0, 7); f ? g.fill() : g.stroke(); };
    for (let k = 0; k < 4; k++) { g.save(); g.rotate((k * Math.PI) / 2); const y = H - BASE, a = SR + 0.25; g.lineWidth = 0.42; g.beginPath(); g.moveTo(-BX - 0.6, y + a); g.lineTo(BX + 0.6, y + a); g.stroke(); g.lineWidth = 0.2; g.beginPath(); g.moveTo(-BX, y - a); g.lineTo(BX, y - a); g.stroke();
      g.lineWidth = 0.22; arc(BX + 1, BX + 1, a + 0.45); arc(BX + 1, BX + 1, a - 0.45, true);
      g.lineWidth = 0.2; const c = 15.2, e = 31.6; g.beginPath(); g.moveTo(c, c); g.lineTo(e, e); g.stroke(); g.beginPath(); g.moveTo(e + 0.7, e + 0.7); g.lineTo(e - 1.4, e - 0.1); g.lineTo(e - 0.1, e - 1.4); g.fill(); g.beginPath(); g.arc(c + 1.9, c + 1.9, 2.7, Math.PI * 0.4, Math.PI * 2.1); g.stroke(); g.restore(); }
    g.lineWidth = 0.42; arc(0, 0, 8.6); g.lineWidth = 0.16; arc(0, 0, 8); arc(0, 0, CR + 0.15); for (let i = 0; i < 8; i++) { g.save(); g.rotate((i * Math.PI) / 4); g.globalAlpha = i % 2 ? 0.5 : 0.85; g.beginPath(); g.moveTo(0, -7.6); g.quadraticCurveTo(1.5, -4.4, 0.95, -2.3); g.lineTo(0, -1.9); g.lineTo(-0.95, -2.3); g.quadraticCurveTo(-1.5, -4.4, 0, -7.6); g.fill(); g.restore(); }
  }); const pr = new T.Mesh(quad(CW, CW), m.print(art, 0.45)); pr.position.y = 0.012; s.add(pr, false, true);
  // شعار المقهى محفور صغيرًا على الإطار، خارج منطقة التصويب
  const lt = m.keep(new T.TextureLoader().load(mark, (t) => { const i = t.image as HTMLImageElement, w = 3.1 * (i.width / i.height); for (const [k, x] of logos.entries()) { x.scale.set(w, 1, 3.1); x.rotation.y = (k * Math.PI) / 2; } s.kick(); })); lt.colorSpace = T.SRGBColorSpace; const lm = m.solid('#a88a63', 0.5, 0.1, { map: lt, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }); const logos = [0, 1, 2, 3].map((k) => { const x = new T.Mesh(quad(1, 1), lm), a = (k * Math.PI) / 2; x.position.set(Math.sin(a) * (H + F / 2), TOP + 0.01, Math.cos(a) * (H + F / 2)); return s.add(x, false, true); });

  const coins = new Many(puck(CR, HC, [0.72, 0.5, 0.2]), m.solid('#ffffff', 0.34), 20), blobs = new Many(quad(2, 2), m.blob, 20, false, false); blobs.mesh.renderOrder = 1; s.root.add(blobs.mesh, coins.mesh); for (let i = 1; i < 20; i++) { const k = coin(i); coins.tint(i, k === 'white' ? HEX.ivory : k === 'black' ? HEX.coal : HEX.queen); } coins.tint(0, HEX.ivory);
  const st = new T.Group(), sh = 1; st.add(new T.Mesh(puck(SR, sh, [], 56), m.solid('#F0E2C8', 0.26))); const coal = m.solid(HEX.coal, 0.4), ring = (r: number, w: number) => { const g = new T.RingGeometry(r - w, r, 56); g.rotateX(-Math.PI / 2); const x = new T.Mesh(g, coal); x.position.y = sh + 0.012; st.add(x); }; ring(SR * 0.76, 0.11); ring(SR * 0.6, 0.11); const acc = m.canvas(64, 64, (g) => { g.translate(32, 32); g.fillStyle = '#6d5a34'; g.beginPath(); for (let i = 0; i < 8; i++) g.lineTo(Math.cos((i * Math.PI) / 4) * (i % 2 ? 11 : 30), Math.sin((i * Math.PI) / 4) * (i % 2 ? 11 : 30)); g.fill(); }), star = new T.Mesh(quad(1.3, 1.3), m.print(acc)); star.position.y = sh + 0.014; st.add(star); s.add(st, true, true);

  const at = (b: Body): [number, number] => [b.x - H, b.y - H], put = (id: number, x: number, y: number, z: number, rx = 0, rz = 0) => { if (id === 0) { st.visible = true; st.position.set(x, y, z); st.rotation.set(rx, 0, rz); } else coins.set(id, x, y, z, { rx, rz }); }, sinking = new Map<number, () => void>(), last = new Map<number, [number, number]>();
  const skin: Skin = {
    ox: H, oy: H, y: HC, cue: { r: SR }, aimY: HC + 0.35, lead: 0,
    draw(b) { sinking.get(b.id)?.(); sinking.delete(b.id); const [x, z] = at(b); last.set(b.id, [x, z]); put(b.id, x, 0.01, z); blobs.set(b.id, x + 0.22, 0.02, z + 0.22, { s: b.r * 1.24 }); },
    hide(id) { if (sinking.has(id)) return; if (id === 0) st.visible = false; else coins.hide(id); blobs.hide(id); },
    sink(b) { const [x, z] = last.get(b.id) ?? at(b), p = P.reduce((a, q) => (Math.hypot(q[0] - x, q[1] - z) < Math.hypot(a[0] - x, a[1] - z) ? q : a)), dx = p[0] - x, dz = p[1] - z; blobs.hide(b.id); const stop = s.tween(300, (k) => { const q = Math.min(1, k * 1.7), y = -4.4 * k * k, t = Math.sin(Math.min(1, k * 1.6) * Math.PI) * 0.55, l = Math.hypot(dx, dz) || 1; put(b.id, x + dx * q, y, z + dz * q, (dz / l) * t, (-dx / l) * t); }, (t) => t, 0, () => { sinking.delete(b.id); if (b.id === 0) st.visible = false; else coins.hide(b.id); }); sinking.set(b.id, stop); },
    sound(e) { if (e.t === 'pot') sfx.drop(); else if (e.p > 5) e.t === 'hit' ? sfx.wood(e.p) : sfx.edge(e.p); }, strike: (p) => sfx.wood(120 + p * 140),
  };
  s.frame(carromBox, 1.03); void lathe; return new CueTable(s, carromWorld, skin);
}
