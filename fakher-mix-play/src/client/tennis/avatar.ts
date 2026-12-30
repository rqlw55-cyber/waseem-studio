/** لاعب واحد في الملعب: مجسم وهيكل، مزج حركات، ومعالجة ذراع حية حتى يلمس المضرب الكرة بالضبط. */
import * as T from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { BONES, buildClips, limb, type Rest } from './poses';
import type { Shot } from '../../shared/tennis/config';
export const SWEET = 0.42;
export interface Rig { scene: T.Group; rest: Rest; clips: ReturnType<typeof buildClips> }
/** تنزيل يراقب التقدم: لو تجمّد الملف 8 ثوانٍ يلغيه ويعيد، بدل ما تعلق شاشة التحميل. */
async function grab(url: string, progress?: (k: number) => void, left = 3): Promise<ArrayBuffer> {
  const c = new AbortController(); let t = 0; const live = () => { clearTimeout(t); t = window.setTimeout(() => c.abort(), 8000); };
  try { live(); const r = await fetch(url, { signal: c.signal }); if (!r.ok || !r.body) throw new Error(`${url} ${r.status}`); const total = Number(r.headers.get('content-length')) || 0, rd = r.body.getReader(), parts: Uint8Array[] = []; let n = 0; for (;;) { live(); const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; progress?.(total ? Math.min(1, n / total) : 0.5); } const out = new Uint8Array(n); let o = 0; for (const x of parts) { out.set(x, o); o += x.length; } return out.buffer; }
  catch (e) { if (left <= 1) throw e; return grab(url, progress, left - 1); } finally { clearTimeout(t); }
}
export async function loadRig(url: string, progress?: (k: number) => void): Promise<Rig> {
  const g = await new GLTFLoader().parseAsync(await grab(url, progress), ''); const pos: Rest['pos'] = {}, par: Rest['par'] = {}; g.scene.updateMatrixWorld(true); for (const b of BONES) { const o = g.scene.getObjectByName(b)!; pos[b] = o.getWorldPosition(new T.Vector3()); par[b] = o.parent && BONES.includes(o.parent.name) ? o.parent.name : ''; } const gr = g.scene.getObjectByName('grip')!; const rest = { pos, par, gripP: gr.position.clone(), gripQ: gr.quaternion.clone() }; return { scene: g.scene, rest, clips: buildClips(rest) };
}
export function racketGeometry() {
  const parts: [T.BufferGeometry, number][] = [], el = (rx: number, ry: number, cy: number, r: number) => { const pts: T.Vector3[] = []; for (let i = 0; i < 36; i++) { const a = (i / 36) * Math.PI * 2; pts.push(new T.Vector3(Math.cos(a) * rx, cy + Math.sin(a) * ry, 0)); } return new T.TubeGeometry(new T.CatmullRomCurve3(pts, true), 44, r, 6, true); };
  const tube = (a: T.Vector3, b: T.Vector3, r: number, r2 = r) => { const h = a.distanceTo(b), g = new T.CylinderGeometry(r2, r, h, 8); g.applyMatrix4(new T.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), b.clone().sub(a).normalize()), new T.Vector3(1, 1, 1))); return g; }, V = (x: number, y: number) => new T.Vector3(x, y, 0);
  parts.push([el(0.123, 0.163, SWEET, 0.0095), 0], [tube(V(0, 0.11), V(-0.066, 0.285), 0.009, 0.008), 0], [tube(V(0, 0.11), V(0.066, 0.285), 0.009, 0.008), 0], [tube(V(0, -0.1), V(0, 0.115), 0.0165, 0.0145), 1], [tube(V(0, -0.108), V(0, -0.096), 0.0195, 0.0195), 2]);
  let n = 0, m = 0; for (const [g] of parts) { n += g.attributes.position!.count; m += g.index!.count; } const p = new Float32Array(n * 3), q = new Float32Array(n * 3), c = new Float32Array(n * 3), ix = new Uint16Array(m), col = [new T.Color('#d1fe17'), new T.Color('#1b1d20'), new T.Color('#b5394b')]; let o = 0, i = 0; for (const [g, k] of parts) { p.set(g.attributes.position!.array, o * 3); q.set(g.attributes.normal!.array, o * 3); const P = g.attributes.position!; for (let j = 0; j < P.count; j++) { const cc = k === 0 && P.getY(j) > SWEET - 0.03 ? col[1]! : col[k]!; c.set([cc.r, cc.g, cc.b], (o + j) * 3); } for (let j = 0; j < g.index!.count; j++) ix[i + j] = g.index!.getX(j) + o; o += P.count; i += g.index!.count; g.dispose(); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('normal', new T.BufferAttribute(q, 3)); g.setAttribute('color', new T.BufferAttribute(c, 3)); g.setIndex(new T.BufferAttribute(ix, 1)); return g;
}
export function stringsMaterial() { const c = document.createElement('canvas'); c.width = 128; c.height = 160; const g = c.getContext('2d')!; g.beginPath(); g.ellipse(64, 80, 62, 78, 0, 0, 7); g.clip(); g.strokeStyle = 'rgba(240,244,230,.95)'; g.lineWidth = 1.6; for (let x = 4; x < 128; x += 8) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 160); g.stroke(); } for (let y = 4; y < 160; y += 8.5) { g.beginPath(); g.moveTo(0, y); g.lineTo(128, y); g.stroke(); } const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return new T.MeshBasicMaterial({ map: t, transparent: true, side: T.DoubleSide, depthWrite: false, opacity: 0.75, color: 0xcfd6c4 }); }

const LOCO = ['idle', 'run', 'back', 'shl', 'shr'] as const; type Name = string;
/** طول خطوة كل دورة بالمتر، فلا تنزلق القدم */ const STRIDE: Record<string, number> = { run: 1.95, back: 1.45, shl: 0.95, shr: 0.95 };
export class Avatar {
  root = new T.Group(); mix: T.AnimationMixer; bone: Record<string, T.Bone> = {}; grip: T.Object3D; private up: Record<Name, T.AnimationAction> = {}; private low: Record<Name, T.AnimationAction> = {}; private w: Record<string, number> = { idle: 1, run: 0, back: 0, shl: 0, shr: 0 };
  /** الحركة الحالية فوق المشي */ act: Name = ''; private aw = 0; private at = 0; private phase = 0; private idleT = 0; private yaw = 0; private hold = false; private rate = 1; private lowK = 1; private out: { n: Name; w: number; t: number }[] = [];
  /** نقطة تلامس عالمية ولحظتها بساعة العرض */ private con = new T.Vector3(); private conT = -9; private conOn = false; speed = 0; mesh: T.SkinnedMesh; racket = new T.Group(); step = 0; private lastPh = 0;
  private R; private da: T.Vector3; private db: T.Vector3; private n0: T.Vector3; look = new T.Vector3(0, 1, 0); lookK = 0;
  constructor(private rig: Rig, mat: T.Material, rk: { g: T.BufferGeometry; m: T.Material; s: T.BufferGeometry; sm: T.Material } | null) {
    const c = clone(rig.scene) as T.Group; this.root.add(c); this.mesh = c.getObjectByProperty('isSkinnedMesh', true) as T.SkinnedMesh; this.mesh.material = mat; this.mesh.frustumCulled = false; this.mesh.castShadow = this.mesh.receiveShadow = true; for (const b of BONES) this.bone[b] = c.getObjectByName(b) as T.Bone; this.grip = c.getObjectByName('grip')!;
    if (rk) { const a = new T.Mesh(rk.g, rk.m), s = new T.Mesh(rk.s, rk.sm); s.position.y = SWEET; a.castShadow = true; a.frustumCulled = s.frustumCulled = false; this.racket.add(a, s); this.grip.add(this.racket); }
    this.mix = new T.AnimationMixer(c); for (const [k, v] of Object.entries(rig.clips)) for (const part of ['up', 'low'] as const) { const a = this.mix.clipAction(v[part]); a.setLoop(T.LoopRepeat, Infinity); a.clampWhenFinished = true; a.play(); a.paused = true; a.setEffectiveWeight(0); a.enabled = false; this[part][k] = a; }
    const r = (this.R = rig.rest), P = r.pos; this.da = P.lowerarm_r!.clone().sub(P.upperarm_r!); this.db = P.hand_r!.clone().sub(P.lowerarm_r!); this.n0 = new T.Vector3().crossVectors(this.da, this.db).normalize();
  }
  /** يبدأ حركة. hold: يتوقف عند نهاية السحب للخلف وينتظر الضربة. */
  play(n: Name, o: { hold?: boolean; from?: number; low?: number; rate?: number } = {}) { const c = this.rig.clips[n]; if (!c) return; if (this.act === n && o.hold && this.hold) return; if (this.act && this.aw > 0.02) this.out.push({ n: this.act, w: this.aw, t: this.at }); if (this.out.length > 3) this.out.shift(); const cont = this.act === n; this.act = n; this.at = cont ? this.at : (o.from ?? 0); if (!cont) this.aw = 0; this.hold = !!o.hold; this.rate = o.rate ?? 1; this.lowK = o.low ?? 1; }
  stop() { if (this.act) { this.out.push({ n: this.act, w: this.aw, t: this.at }); this.act = ''; this.aw = 0; } }
  get busy() { return !!this.act; }
  get swinging() { const c = this.rig.clips[this.act]; return !!c?.def.hit && !this.hold && this.at < c.def.hit + 0.25; }
  /** الضربة: يصل المضرب للنقطة p بعد `inS` ثانية (سالب = وصلت الضربة متأخرة بالشبكة). */
  strike(n: Name, p: { x: number; y: number; z: number }, now: number, inS: number, low = 1) { const c = this.rig.clips[n]!, hit = c.def.hit!; const keep = this.act === n ? this.at : Math.max(0, c.def.back! - 0.02); if (this.act !== n) { this.play(n, { from: keep, low }); this.aw = 0.55; } this.hold = false; this.lowK = low; const d = Math.max(0.045, inS); this.at = Math.min(this.at, hit - 0.01); this.rate = (hit - this.at) / d; this.con.set(p.x, p.y, p.z); this.conT = now + d; this.conOn = true; }
  /** تقدّم بطيء للمضرب قبل وصول الكرة حتى لا تبدو الضربة قفزة. */
  anticipate(k: number) { const c = this.rig.clips[this.act]; if (this.hold && c?.def.back) this.pre = c.def.back + (c.def.hit! - c.def.back) * 0.4 * Math.min(1, Math.max(0, k)); } private pre = 0;
  private want: Record<string, number> = { idle: 1, run: 0, back: 0, shl: 0, shr: 0 }; private acts: string[] | null = null;
  place(x: number, z: number, vx: number, vz: number, face: number, dt: number) {
    // الجسم يلتف باتجاه الجري السريع ثم يعود مواجهًا للشبكة
    const sp = Math.hypot(vx, vz); this.speed += (sp - this.speed) * Math.min(1, dt * 14); const s = Math.sin(face), c = Math.cos(face), fwd = vx * s + vz * c, lat = vx * c - vz * s; const turn = sp > 2.6 && fwd > -0.6 * sp && !this.act ? Math.atan2(lat, Math.max(0.15, fwd)) * Math.min(1, (sp - 2.6) / 2) * 0.85 : sp > 3.4 && this.act && !this.swinging && fwd > -0.5 * sp ? Math.atan2(lat, Math.max(0.15, fwd)) * 0.5 : 0; this.yaw += (turn - this.yaw) * Math.min(1, dt * 9);
    this.root.position.set(x, 0, z); this.root.rotation.y = face + this.yaw; const cy = Math.cos(this.yaw), sy = Math.sin(this.yaw), f2 = fwd * cy + lat * sy, l2 = lat * cy - fwd * sy, k = Math.min(1, sp / 0.9), t = this.want; t.idle = 1 - k; t.run = t.back = t.shl = t.shr = 0; if (sp > 0.05) { const a = Math.abs(f2) / (Math.abs(f2) + Math.abs(l2)); t[f2 > 0 ? 'run' : 'back'] = a * k; t[l2 > 0 ? 'shl' : 'shr'] = (1 - a) * k; }
    let str = 0, tot = 0; for (const n of LOCO) { this.w[n]! += (t[n]! - this.w[n]!) * Math.min(1, dt * 11); if (n !== 'idle') { str += STRIDE[n]! * this.w[n]!; tot += this.w[n]!; } } this.phase = (this.phase + (sp * dt) / (tot > 0.05 ? str / tot : 1.6)) % 1; this.idleT += dt; const h = Math.floor(this.phase * 2); if (h !== this.lastPh && sp > 1.2) this.step++; this.lastPh = h;
  }
  private set(a: T.AnimationAction, w: number, t: number) { a.enabled = w > 0.001; a.setEffectiveWeight(w > 0.001 ? w : 0); a.time = t; }
  private T1 = new T.Vector3(); private T2 = new T.Vector3(); private T3 = new T.Vector3(); private Q1 = new T.Quaternion(); private Q2 = new T.Quaternion(); private Q3 = new T.Quaternion(); private Q4 = new T.Quaternion(); private E = new T.Vector3();
  update(now: number, dt: number) {
    const C = this.rig.clips, c = C[this.act]; let cover = 0, coverL = 0;
    if (c) { this.aw += (1 - this.aw) * Math.min(1, dt * 16); if (this.hold && c.def.back) { const to = Math.max(c.def.back, this.pre); this.at += Math.max(-dt, Math.min(dt * 1.15, to - this.at)); } else { this.at += dt * this.rate; if (c.def.hit && this.at >= c.def.hit) this.rate = 1; if (c.def.loop) this.at %= c.dur; else if (this.at >= c.dur - 0.12) { this.out.push({ n: this.act, w: this.aw, t: this.at }); this.act = ''; this.pre = 0; } } } else this.pre = 0;
    this.acts ??= Object.keys(C).filter((k) => !(LOCO as readonly string[]).includes(k)); for (const k of this.acts) { this.set(this.up[k]!, 0, 0); this.set(this.low[k]!, 0, 0); }
    for (const o of this.out) { o.w -= dt * 7; o.t = Math.min(C[o.n]!.dur - 0.001, o.t + dt * 0.6); } for (let i = this.out.length - 1; i >= 0; i--) if (this.out[i]!.w <= 0.01) this.out.splice(i, 1);
    const move = Math.min(1, this.speed / 2.4), lk = this.lowK * (1 - move); if (this.act) { const e = this.aw * this.aw * (3 - 2 * this.aw); this.set(this.up[this.act]!, e, Math.min(this.at, c!.dur - 0.001)); this.set(this.low[this.act]!, e * lk, Math.min(this.at, c!.dur - 0.001)); cover = e; coverL = e * lk; } for (const o of this.out) { if (o.n === this.act) continue; const e = Math.min(1 - cover, o.w), l = Math.min(1 - coverL, o.w * (1 - move)); this.set(this.up[o.n]!, e, o.t); this.set(this.low[o.n]!, l, o.t); cover += e; coverL += l; }
    let sum = 0; for (const n of LOCO) sum += this.w[n]!; for (const n of LOCO) { const w = this.w[n]! / (sum || 1), d = C[n]!.dur, t = n === 'idle' ? this.idleT % d : this.phase * d * 0.9999; this.set(this.up[n]!, w * (1 - cover), t); this.set(this.low[n]!, w * (1 - coverL), t); }
    this.mix.update(0);
    if (this.lookK > 0) this.headTo(); this.root.updateMatrixWorld(true); if (this.conOn) this.arm(now);
  }
  private headTo() { const h = this.bone.head!, n = this.bone.neck_01!; this.root.updateMatrixWorld(true); this.T1.setFromMatrixPosition(h.matrixWorld); this.T2.copy(this.look).sub(this.T1); const yaw = Math.atan2(this.T2.x, this.T2.z) - this.root.rotation.y, pit = -Math.atan2(this.T2.y, Math.hypot(this.T2.x, this.T2.z)); let y = Math.atan2(Math.sin(yaw), Math.cos(yaw)); y = Math.max(-1.15, Math.min(1.15, y)); this.Q1.setFromEuler(EU.set(Math.max(-0.7, Math.min(0.6, pit)), y, 0, 'YXZ')); this.root.getWorldQuaternion(this.Q2); this.Q1.premultiply(this.Q2); n.parent!.getWorldQuaternion(this.Q3); n.getWorldQuaternion(this.Q4); this.Q4.slerp(this.Q1, 0.4 * this.lookK); n.quaternion.copy(this.Q3.invert()).multiply(this.Q4); h.quaternion.copy(this.Q4.invert()).multiply(this.Q1); }
  /** يزيح المعصم بالفرق بين مركز الشبك والكرة، بوزن يعلو حول لحظة التلامس، ويحرك الجسم بالباقي إن لم تكفِ الذراع. */
  private arm(now: number) {
    const d = now - this.conT; if (d > 0.22) { this.conOn = false; return; } const k = d < 0 ? Math.max(0, 1 + d / 0.13) : 1 - d / 0.22, w = k * k * (3 - 2 * k); if (w < 0.01) return; const B = this.bone, up = B.upperarm_r!, lo = B.lowerarm_r!, ha = B.hand_r!; this.T1.set(0, SWEET, 0).applyMatrix4(this.grip.matrixWorld); this.T2.subVectors(this.con, this.T1).multiplyScalar(w); const L = this.T2.length(); if (L > 0.9) this.T2.multiplyScalar(0.9 / L);
    const wrist = this.T3.setFromMatrixPosition(ha.matrixWorld).add(this.T2); ha.getWorldQuaternion(this.Q4); const root = new T.Vector3().setFromMatrixPosition(up.matrixWorld), pole = new T.Vector3().setFromMatrixPosition(lo.matrixWorld).sub(root); if (pole.lengthSq() < 1e-4) return;
    limb(root, wrist, pole, this.da, this.db, this.n0, this.Q1, this.Q2, this.E); const miss = wrist.clone().sub(this.E); if (miss.lengthSq() > 1e-5) { this.root.position.add(miss); } up.parent!.getWorldQuaternion(this.Q3); up.quaternion.copy(this.Q3.invert()).multiply(this.Q1); lo.quaternion.copy(this.Q1.invert()).multiply(this.Q2); ha.quaternion.copy(this.Q2.invert()).multiply(this.Q4); this.root.updateMatrixWorld(true);
  }
  sweet(o: T.Vector3) { return o.set(0, SWEET, 0).applyMatrix4(this.grip.matrixWorld); }
  hand(o: T.Vector3) { return o.setFromMatrixPosition(this.bone.hand_l!.matrixWorld); }
  /** يجمد الوضعية في مجسم ثابت: للحكم وجامعي الكرات. */
  bake(): T.BufferGeometry { this.root.updateMatrixWorld(true); const src = this.mesh.geometry, g = new T.BufferGeometry(), n = src.attributes.position!.count, p = new Float32Array(n * 3), v = new T.Vector3(); for (let i = 0; i < n; i++) { this.mesh.getVertexPosition(i, v); v.applyMatrix4(this.mesh.matrixWorld); p.set([v.x, v.y, v.z], i * 3); } g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('uv', src.attributes.uv!); g.setIndex(src.index); g.computeVertexNormals(); return g; }
  dispose() { this.mix.stopAllAction(); this.mix.uncacheRoot(this.mix.getRoot() as T.Object3D); this.mesh.skeleton.dispose(); }
}
const EU = new T.Euler();
/** أي حركة تناسب هذه الضربة؟ */
export function clipFor(k: Shot, hand: number, x: number, far: number, y: number): string { const f = hand > 0; if (k === 'serve' || k === 'kick' || k === 'sslice') return 'serve'; if (k === 'smash' || (y > 1.95 && f)) return 'smash'; if (far > 1.12 || y < 0.42) return f ? 'stf' : 'stb'; if (k === 'volley') return f ? 'vf' : 'vb'; if (k === 'lob') return f ? 'lobf' : 'lobb'; if (k === 'slice' || k === 'drop') return f ? 'slf' : 'slb'; return f ? 'fh' : 'bh'; }
