import * as T from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { ease, type GameScene, type V } from './core';
import { HEX } from './materials';
const PIP: Record<number, number[]> = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
const NORM: Record<number, V> = { 1: [0, 1, 0], 6: [0, -1, 0], 2: [0, 0, 1], 5: [0, 0, -1], 3: [1, 0, 0], 4: [-1, 0, 0] };
const UP = new T.Vector3(0, 1, 0);
/** قرص غائر: ظل داخلي أعلى اليسار ولمعة أسفل اليمين فيظهر النقش محفورًا. */
export const dimple = (s: GameScene, ink = '#1b1a19') => s.mats.canvas(64, 64, (g) => { const c = g.createRadialGradient(38, 38, 4, 32, 32, 27); c.addColorStop(0, '#4a4642'); c.addColorStop(0.7, ink); c.addColorStop(1, '#000'); g.fillStyle = c; g.beginPath(); g.arc(32, 32, 27, 0, 7); g.fill(); g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 2.5; g.beginPath(); g.arc(32, 32, 28, 0.1, 1.5); g.stroke(); });
/** نرد مكعب بحواف مدوّرة. النتيجة تأتي من الخادم، والدوران ينتهي عليها. */
export class Die {
  g = new T.Group(); value = 1; private stop: (() => void) | null = null; private yaw = 0.35;
  constructor(private s: GameScene, private size: number, private home: V, hex = HEX.ivory) {
    const b = new T.Mesh(new RoundedBoxGeometry(size, size, size, 4, size * 0.16), s.mats.solid(hex, 0.3)); this.g.add(b); const pm = s.mats.print(dimple(s)), geo = new T.CircleGeometry(size * 0.105, 24);
    for (const [v, n] of Object.entries(NORM)) { const q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 0, 1), new T.Vector3(...n)); for (const k of PIP[+v]!) { const p = new T.Mesh(geo, pm); p.quaternion.copy(q); p.position.set(((k % 3) - 1) * size * 0.25, (1 - Math.floor(k / 3)) * size * 0.25, size / 2 + 0.012).applyQuaternion(q); this.g.add(p); } }
    s.add(this.g, true, true); this.show(1);
  }
  private q(v: number) { return new T.Quaternion().setFromAxisAngle(UP, this.yaw).multiply(new T.Quaternion().setFromUnitVectors(new T.Vector3(...NORM[v]!), UP)); }
  at(p: V) { this.home = p; this.g.position.set(p[0], p[1] + this.size / 2, p[2]); }
  show(v: number) { this.stop?.(); this.stop = null; this.value = v; this.g.quaternion.copy(this.q(v)); this.at(this.home); this.g.visible = true; }
  /** من أين يُرمى النرد (إزاحة)، والمدة بين 500 و850 مللي ثانية. */
  roll(v: number, from: V = [-22, 0, 10], ms = 700) { this.stop?.(); this.value = v; this.yaw = (v * 1.7 + ms) % 1.2 - 0.5; const to = this.q(v), ax = new T.Vector3(-from[2] || 1, 0.35, from[0] || 1).normalize(), spin = new T.Quaternion(), [x, y, z] = this.home; this.stop = this.s.tween(ms, (k) => { const l = 1 - k, hop = Math.abs(Math.cos(Math.min(1, k * 1.08) * Math.PI * 2.5)) * l * l * 13; this.g.position.set(x + from[0] * l, y + this.size / 2 + hop + Math.sin(Math.min(1, l * 3) * Math.PI) * 0.6, z + from[2] * l); this.g.quaternion.copy(to).premultiply(spin.setFromAxisAngle(ax, l * Math.PI * 5.5)); }, ease.out, 0, () => { this.stop = null; this.show(v); }); }
}
