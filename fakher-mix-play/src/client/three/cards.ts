import * as T from 'three';
import type { GameScene } from './core';
import { rr } from './shapes';
import { SUIT_D } from '../ui';
export const CARD_W = 13, CARD_H = 18.6;
/** أوراق بسمك طفيف: وجه مقروء وظهر بنقش أصلي. */
export class Cards {
  private faces: Record<string, T.Material> = {}; private geo: T.BufferGeometry; private side: T.Material; private back: T.Material;
  constructor(private s: GameScene) {
    const g = new T.ExtrudeGeometry(rr(CARD_W, CARD_H, 1.3), { depth: 0.26, bevelEnabled: false, curveSegments: 6 }), p = g.attributes.position as T.BufferAttribute, uv = g.attributes.uv as T.BufferAttribute, gr: { start: number; count: number; m: number }[] = [], n = g.attributes.normal as T.BufferAttribute;
    for (let i = 0; i < p.count; i++) { const f = n.getZ(i); uv.setXY(i, f < -0.5 ? 0.5 - p.getX(i) / CARD_W : p.getX(i) / CARD_W + 0.5, p.getY(i) / CARD_H + 0.5); } for (let i = 0; i < p.count; i += 3) { const m = n.getZ(i) > 0.5 ? 0 : n.getZ(i) < -0.5 ? 1 : 2, l = gr.at(-1); if (l && l.m === m) l.count += 3; else gr.push({ start: i, count: 3, m }); } g.clearGroups(); gr.forEach((x) => g.addGroup(x.start, x.count, x.m)); g.rotateX(-Math.PI / 2); this.geo = g;
    this.side = s.mats.solid('#ddd5c6', 0.7); this.back = s.mats.solid('#ffffff', 0.55, 0, { map: s.mats.canvas(256, 366, (c) => { c.fillStyle = '#efe7d8'; c.fillRect(0, 0, 256, 366); c.fillStyle = '#5b2229'; c.beginPath(); c.roundRect(14, 14, 228, 338, 14); c.fill(); c.strokeStyle = '#c9a45c'; c.lineWidth = 3; c.beginPath(); c.roundRect(25, 25, 206, 316, 9); c.stroke(); c.globalAlpha = 0.5; c.lineWidth = 2; for (let y = 0; y < 8; y++) for (let x = 0; x < 5; x++) { const a = 48 + x * 40, b = 43 + y * 40; c.beginPath(); for (let i = 0; i <= 8; i++) { const r = i % 2 ? 7 : 17, t = (i * Math.PI) / 4; c.lineTo(a + Math.cos(t) * r, b + Math.sin(t) * r); } c.stroke(); } }) });
  }
  private face(c: string) { return (this.faces[c] ??= this.s.mats.solid('#ffffff', 0.5, 0, { map: this.s.mats.canvas(256, 366, (g) => { const r = c[1] === 'T' ? '10' : c[1]!, p = new Path2D(SUIT_D[c[0]!]); g.fillStyle = '#fbf7ee'; g.fillRect(0, 0, 256, 366); g.fillStyle = 'HD'.includes(c[0]!) ? '#a8202f' : '#17181a'; g.font = '700 84px "Thmanyah Sans", system-ui, sans-serif'; g.textAlign = 'center'; for (const k of [0, 1]) { g.save(); if (k) { g.translate(256, 366); g.rotate(Math.PI); } g.fillText(r, 50, 84); g.translate(24, 98); g.scale(2.2, 2.2); g.fill(p); g.restore(); } g.translate(68, 123); g.scale(5, 5); g.fill(p); }) })); }
  /** ورقة وجهها للأعلى. بدون اسم = ظهرها فقط، ولا يُعرف وجهها أصلًا على هذا الجهاز. */
  mesh(c: string | null) { const m = new T.Mesh(this.geo, [c ? this.face(c) : this.back, this.back, this.side]); m.castShadow = m.receiveShadow = true; return m; }
}
