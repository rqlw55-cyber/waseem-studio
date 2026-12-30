/** المحرك المشترك: المشهد والكاميرا والإضاءة والجودة واللمس. لا يعرف شيئًا عن قواعد أي لعبة. */
import * as T from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Materials } from './materials';

export type V = [number, number, number];
export interface View { /** ارتفاع الكاميرا بالدرجات، 90 = من فوق تمامًا */ el: number; az: number; /** زاوية عدسة المنظور، 0 = متعامدة */ fov?: number }
export interface Spot { id: string; at: V; label: string; /** نصف قطر اللمس بالبكسل */ r?: number; cls?: string }
export interface Game3D<D = any> { update(d: D, first: boolean): void; frame?(dt: number): boolean; dispose?(): void }

/* ───── الجودة ───── */
const LEVELS = [{ dpr: 2, shadow: 2048 }, { dpr: 1.5, shadow: 1024 }, { dpr: 1.25, shadow: 512 }, { dpr: 1, shadow: 0 }];
class QualityManager {
  level: number; private acc = 0; private n = 0; private skip = 0;
  constructor(private apply: () => void) { let s = -1; try { s = Number(sessionStorage.getItem('fmp.q') ?? -1); } catch { /* خاص */ } this.level = s >= 0 && s < LEVELS.length ? s : ((navigator as any).deviceMemory ?? 8) <= 2 ? 2 : 0; }
  get v() { return LEVELS[this.level]!; }
  /** نخفض الدقة والظلال فقط إذا ثبت البطء على عشرات الإطارات المتتالية. */
  tick(ms: number) {
    if (this.skip-- > 0 || ms > 400) return; this.acc += ms; if (++this.n < 40) return;
    const avg = this.acc / this.n; this.acc = this.n = 0; if (avg > 22 && this.level < LEVELS.length - 1) { this.level++; this.skip = 12; try { sessionStorage.setItem('fmp.q', String(this.level)); } catch { /* خاص */ } this.apply(); }
  }
}
export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export const ease = { out: (t: number) => 1 - (1 - t) ** 3, inOut: (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2), in: (t: number) => t * t, line: (t: number) => t };
interface Tw { t: number; d: number; wait: number; f: (k: number) => void; e: (t: number) => number; end?: () => void }

export class GameScene {
  scene = new T.Scene(); root = new T.Group(); mats: Materials; canvas = document.createElement('canvas'); hotBox = document.createElement('div');
  r: T.WebGLRenderer; cam: T.Camera; q: QualityManager; view: View; w = 1; h = 1; upx = 0.1;
  private ortho = new T.OrthographicCamera(-1, 1, 1, -1, 1, 900); private persp = new T.PerspectiveCamera(20, 1, 1, 2500);
  private pts: T.Vector3[] = []; private margin = 1.02; private rig = new T.Group(); private sun = new T.DirectionalLight(0xfff1de, 1.9);
  private tws: Tw[] = []; private raf = 0; private last = 0; private dirty = true; private dead = false; private ro: ResizeObserver; private env: T.Texture; private spots: Spot[] = []; private pick: ((id: string) => void) | null = null; private down: [number, number] | null = null;
  private pose: { p: T.Vector3; look: T.Vector3; fov: number } | null = null; private poseK = 0; private ray = new T.Raycaster(); private run = { n: 0, ms: 0, worst: 0 };
  game: Game3D | null = null; /** اللوحات العمودية تُضاء من الأمام */ front = false; onMiss: (() => void) | null = null; /** يختار اتجاه الطاولة حسب شكل الشاشة */ turn: ((asp: number) => number) | null = null; onView: (() => void) | null = null;

  constructor(public host: HTMLElement, label: string, view: View, private onLost: () => void) {
    this.view = { ...view }; this.canvas.setAttribute('role', 'img'); this.canvas.setAttribute('aria-label', label); this.canvas.className = 'g3c'; this.hotBox.className = 'g3h'; host.append(this.canvas, this.hotBox);
    const gl = this.canvas.getContext('webgl2', { antialias: true, alpha: true, powerPreference: 'high-performance' }); if (!gl) throw new Error('no webgl2');
    this.r = new T.WebGLRenderer({ canvas: this.canvas, context: gl, antialias: true, alpha: true }); this.r.toneMapping = T.NeutralToneMapping; this.r.toneMappingExposure = 1; this.r.shadowMap.type = T.PCFShadowMap; this.r.setClearColor(0, 0);
    this.q = new QualityManager(() => { this.quality(); this.resize(); }); this.mats = new Materials(this.r.capabilities.getMaxAnisotropy(), () => this.kick());
    const pm = new T.PMREMGenerator(this.r), room = new RoomEnvironment(); this.env = pm.fromScene(room, 0.05).texture; pm.dispose(); room.dispose(); this.scene.environment = this.env; this.scene.environmentIntensity = 0.3;
    // ضوء رئيسي دافئ من أعلى اليسار بزاوية 45 درجة، وتعبئة خفيفة من اليمين. يدوران مع الكاميرا فتبقى الإضاءة ثابتة لكل لاعب.
    const fill = new T.DirectionalLight(0xe4ebff, 0.55); this.sun.position.set(-70, 100, -70); fill.position.set(90, 60, 30); this.sun.castShadow = true; this.sun.shadow.bias = -0.0006; this.sun.shadow.normalBias = 0.05; this.sun.shadow.radius = 3; this.rig.add(this.sun, this.sun.target, fill, fill.target, new T.HemisphereLight(0xfff8ef, 0x4a4038, 0.5)); this.scene.add(this.rig, this.root);
    this.cam = this.ortho; this.quality();
    this.canvas.addEventListener('webglcontextlost', this.lost); this.canvas.addEventListener('webglcontextrestored', this.back);
    this.canvas.addEventListener('pointerdown', this.pd); this.canvas.addEventListener('pointerup', this.pu); document.addEventListener('visibilitychange', this.vis);
    this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(host);
  }
  /* فقد سياق الرسم: المتصفح يعيده غالبًا خلال لحظات، وإلا ننتقل للنسخة المسطحة القابلة للعب. */
  private lostT = 0; private lost = (e: Event) => { e.preventDefault(); cancelAnimationFrame(this.raf); this.raf = 0; this.lostT = window.setTimeout(this.onLost, 2500); };
  private back = () => { clearTimeout(this.lostT); this.kick(); };
  private vis = () => { if (document.hidden) { cancelAnimationFrame(this.raf); this.raf = 0; } else { this.last = 0; this.kick(); } };
  private quality() { const s = this.q.v.shadow; this.r.shadowMap.enabled = this.sun.castShadow = s > 0; if (s) { this.sun.shadow.map?.dispose(); this.sun.shadow.map = null; this.sun.shadow.mapSize.set(s, s); } this.scene.traverse((o) => { const m = (o as T.Mesh).material; if (m) for (const x of Array.isArray(m) ? m : [m]) x.needsUpdate = true; }); }

  /* ───── الكاميرا ───── */
  /** النقاط التي يجب أن تبقى كلها ظاهرة. الأبعاد تُحسب من مساحة الشاشة الفعلية. */
  frame(b: { x: number; z: number; y0?: number; y1?: number; cx?: number; cz?: number }, margin = 1.02) {
    this.margin = margin; const { x, z, y0 = 0, y1 = 0, cx = 0, cz = 0 } = b; this.pts = []; for (const a of [-1, 1]) for (const c of [-1, 1]) for (const y of [y0, y1]) this.pts.push(new T.Vector3(cx + a * x, y, cz + c * z));
    const R = Math.hypot(x, z) + 4, c = this.sun.shadow.camera; c.left = c.bottom = -R; c.right = c.top = R; c.near = 1; c.far = 420; c.updateProjectionMatrix(); this.sun.target.position.set(cx, 0, cz); this.sun.position.set(cx - R * 1.1, R * 1.75, cz + R * (this.front ? 1.5 : -1.1)); this.place();
  }
  look(v: Partial<View>, ms = 260) { const a = { ...this.view }, b = { ...a, ...v }; let d = b.az - a.az; d = ((((d + 180) % 360) + 360) % 360) - 180; if (!ms || calm()) { this.view = b; this.place(); this.kick(); return; } this.tween(ms, (k) => { this.view = { el: a.el + (b.el - a.el) * k, az: a.az + d * k, fov: (a.fov ?? 0) + ((b.fov ?? 0) - (a.fov ?? 0)) * k }; this.place(); }, ease.inOut, 0, () => { this.view = b; this.place(); }); }
  /** زاوية حرة مؤقتة (خلف العصا). null يرجع للرؤية الأساسية بسلاسة. */
  low(pose: { p: V; look: V; fov: number } | null, ms = 320) { const from = this.poseK, to = pose ? 1 : 0; if (pose) this.pose = { p: new T.Vector3(...pose.p), look: new T.Vector3(...pose.look), fov: pose.fov }; if (from === to || calm()) { this.poseK = to; this.place(); this.kick(); return; } this.tween(ms, (k) => { this.poseK = from + (to - from) * k; this.place(); }, ease.inOut); }
  private place() {
    if (!this.pts.length || this.w < 2) return; if (this.turn) this.view.az = this.turn(this.w / this.h); const el = this.view.el * (Math.PI / 180), az = this.view.az * (Math.PI / 180), dir = new T.Vector3(Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az)), up = this.view.el < 45 ? new T.Vector3(0, 1, 0) : new T.Vector3(-Math.sin(az), 0, -Math.cos(az)), asp = this.w / this.h;
    this.rig.rotation.y = az; const c = new T.Vector3(); for (const p of this.pts) c.addScaledVector(p, 1 / this.pts.length); const right = new T.Vector3().crossVectors(up, dir).normalize(), top = new T.Vector3().crossVectors(dir, right);
    if (!this.view.fov) {
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const p of this.pts) { const x = p.dot(right), y = p.dot(top); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
      const k = Math.max((x1 - x0) / asp, y1 - y0) * this.margin * 0.5, o = this.ortho; c.addScaledVector(right, (x0 + x1) / 2 - c.dot(right)).addScaledVector(top, (y0 + y1) / 2 - c.dot(top)); o.left = -k * asp; o.right = k * asp; o.top = k; o.bottom = -k; o.up.copy(up); o.position.copy(c).addScaledVector(dir, 400); o.lookAt(c); o.updateProjectionMatrix(); o.updateMatrixWorld(); this.cam = o; this.upx = (2 * k) / this.h;
    } else {
      const o = this.persp, v = new T.Vector3(); o.fov = this.view.fov; o.aspect = asp; o.up.copy(up); o.updateProjectionMatrix(); let d = 100;
      for (let i = 0; i < 14; i++) { o.position.copy(c).addScaledVector(dir, d); o.lookAt(c); o.updateMatrixWorld(); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const p of this.pts) { v.copy(p).project(o); x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); } const hh = Math.tan((o.fov * Math.PI) / 360) * d; c.addScaledVector(right, ((x0 + x1) / 2) * hh * asp).addScaledVector(top, ((y0 + y1) / 2) * hh); d *= (Math.max(x1 - x0, y1 - y0) / 2) * this.margin; }
      o.near = this.poseK > 0 ? 2 : Math.max(2, d * 0.35); o.far = d * 2 + 400; o.updateProjectionMatrix(); o.position.copy(c).addScaledVector(dir, d); o.lookAt(c); this.upx = (2 * d * Math.tan((o.fov * Math.PI) / 360)) / this.h;
      if (this.poseK > 0 && this.pose) { const k = this.poseK, q0 = o.quaternion.clone(), p0 = o.position.clone(); o.up.set(0, 1, 0); o.position.copy(this.pose.p); o.lookAt(this.pose.look); o.quaternion.slerpQuaternions(q0, o.quaternion.clone(), k); o.position.lerpVectors(p0, this.pose.p, k); o.fov += (this.pose.fov - o.fov) * k; o.updateProjectionMatrix(); this.upx *= 1 - 0.55 * k; }
      o.updateMatrixWorld(); this.cam = o;
    }
    this.layHot(); this.onView?.();
  }
  resize() { const w = this.host.clientWidth, h = this.host.clientHeight; if (w < 2 || h < 2 || this.dead) return; this.w = w; this.h = h; this.r.setPixelRatio(Math.min(devicePixelRatio || 1, this.q.v.dpr)); this.r.setSize(w, h, false); this.place(); if (this.game) { cancelAnimationFrame(this.raf); this.raf = 0; this.dirty = true; this.loop(performance.now()); } }

  /* ───── اللمس ───── */
  /** تحويل نقطة على الشاشة إلى موضع على سطح اللعب بارتفاع y. */
  toPlane(cx: number, cy: number, y = 0): { x: number; z: number } | null { const b = this.canvas.getBoundingClientRect(); this.ray.setFromCamera(new T.Vector2(((cx - b.left) / b.width) * 2 - 1, 1 - ((cy - b.top) / b.height) * 2), this.cam); const o = this.ray.ray, t = (y - o.origin.y) / o.direction.y; return Number.isFinite(t) && t > 0 ? { x: o.origin.x + o.direction.x * t, z: o.origin.z + o.direction.z * t } : null; }
  toScreen(p: V): [number, number] { const v = new T.Vector3(...p).project(this.cam); return [((v.x + 1) / 2) * this.w, ((1 - v.y) / 2) * this.h]; }
  /** الأماكن القابلة للمس الآن. لكل مكان زر شفاف لقارئ الشاشة ولوحة المفاتيح. */
  setSpots(list: Spot[], pick: (id: string) => void) { this.spots = list; this.pick = pick; const foc = (document.activeElement as HTMLElement | null)?.dataset?.id; this.hotBox.replaceChildren(...list.map((s) => { const b = document.createElement('button'); b.type = 'button'; b.className = `hot ${s.cls ?? ''}`; b.dataset.id = s.id; b.setAttribute('aria-label', s.label); b.addEventListener('click', () => this.pick?.(s.id)); return b; })); if (foc) this.hotBox.querySelector<HTMLElement>(`[data-id="${CSS.escape(foc)}"]`)?.focus({ preventScroll: true }); this.layHot(); this.canvas.style.cursor = list.length ? 'pointer' : ''; }
  private layHot() { const c = this.hotBox.children; for (let i = 0; i < this.spots.length; i++) { const [x, y] = this.toScreen(this.spots[i]!.at), s = (c[i] as HTMLElement).style; s.left = `${x.toFixed(1)}px`; s.top = `${y.toFixed(1)}px`; } }
  private pd = (e: PointerEvent) => { this.down = [e.clientX, e.clientY]; };
  private pu = (e: PointerEvent) => { const d = this.down; this.down = null; if (!d || Math.hypot(e.clientX - d[0], e.clientY - d[1]) > 14 || !this.pick) return; const b = this.canvas.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top; let best: Spot | null = null, bd = 1e9; for (const s of this.spots) { const [a, c] = this.toScreen(s.at), k = Math.hypot(a - x, c - y); if (k < Math.max(24, s.r ?? 0) && k < bd) { bd = k; best = s; } } if (best) this.pick(best.id); else this.onMiss?.(); };

  /* ───── الحركة والرسم عند الحاجة فقط ───── */
  tween(d: number, f: (k: number) => void, e = ease.out, wait = 0, end?: () => void): () => void { const t: Tw = { t: 0, d: calm() ? Math.min(d, 1) : d, wait: calm() ? 0 : wait, f, e, end }; this.tws.push(t); if (!wait) f(0); this.kick(); return () => { this.tws = this.tws.filter((x) => x !== t); }; }
  kick() { this.dirty = true; if (!this.raf && !this.dead && !document.hidden) this.raf = requestAnimationFrame(this.loop); }
  private loop = (now: number) => {
    this.raf = 0; if (this.dead || !this.game) return; const dt = this.last ? now - this.last : 16; let busy = false;
    for (const t of [...this.tws]) { if (!this.tws.includes(t)) continue; t.t += Math.min(dt, 100); if (t.t < t.wait) { busy = true; continue; } const k = t.d ? Math.min(1, (t.t - t.wait) / t.d) : 1; t.f(t.e(k)); this.dirty = true; if (k >= 1) { this.tws = this.tws.filter((x) => x !== t); t.end?.(); } else busy = true; }
    if (this.game.frame?.(dt)) { busy = true; this.dirty = true; }
    if (this.dirty && this.w > 1) { this.dirty = false; this.r.render(this.scene, this.cam); const d = this.canvas.dataset, i = this.r.info.render; d.ready = '1'; d.calls = String(i.calls); d.tris = String(i.triangles); d.q = String(this.q.level); }
    if (busy || this.tws.length) { if (this.last) { this.q.tick(dt); if (dt < 400) { this.run.n++; this.run.ms += dt; this.run.worst = Math.max(this.run.worst, dt); } } this.last = now; this.raf ||= requestAnimationFrame(this.loop); }
    else { if (this.run.n > 20) { this.canvas.dataset.fps = ((this.run.n * 1000) / this.run.ms).toFixed(1); this.canvas.dataset.worst = this.run.worst.toFixed(0); } this.run = { n: 0, ms: 0, worst: 0 }; this.last = 0; if (this.dirty) this.kick(); }
  };
  add<O extends T.Object3D>(o: O, cast = false, recv = false): O { o.traverse((x) => { x.castShadow = cast; x.receiveShadow = recv; }); this.root.add(o); return o; }
  dispose() {
    this.dead = true; cancelAnimationFrame(this.raf); clearTimeout(this.lostT); this.ro.disconnect(); document.removeEventListener('visibilitychange', this.vis); this.canvas.removeEventListener('webglcontextlost', this.lost); this.game?.dispose?.(); this.tws = [];
    this.scene.traverse((o) => { const m = o as T.Mesh; m.geometry?.dispose(); if ((o as T.InstancedMesh).isInstancedMesh) (o as T.InstancedMesh).dispose(); }); this.mats.dispose(); this.env.dispose(); this.sun.shadow.map?.dispose(); this.r.dispose(); this.r.forceContextLoss(); this.canvas.remove(); this.hotBox.remove();
  }
}
