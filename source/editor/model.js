// Project document and timeline maths. Edits are descriptions only; source files are never modified.
import { uid, clone, clamp, lerp } from '../src/util.js';

export const RATIOS = { '9:16': [1080, 1920], '16:9': [1920, 1080], '1:1': [1080, 1080], '4:5': [1080, 1350], '3:4': [1080, 1440], '4:3': [1440, 1080], '2.35:1': [2538, 1080] };
export const newProject = (name, o = {}) => ({
  v: 2, id: 'p' + uid(), kind: 'video', name, created: Date.now(), modified: Date.now(), ratio: 'orig', size: [1080, 1920],
  bg: { type: 'color', color: '#000000', blur: 60 }, main: [], layers: [], audio: [], media: {}, muteMain: false, cover: null,
  exp: { res: 1080, fps: 30, q: 'mid' }, ...o,
});
export const upgrade = p => { const d = newProject(p.name); for (const k in d) if (!(k in p)) p[k] = d[k]; return p; };

export const visual = () => ({ x: 0, y: 0, s: 1, r: 0, o: 1, fx: false, fy: false, crop: [0, 0, 1, 1], blend: 'normal', mask: null, chroma: null, cut: false, adj: {}, hsl: null, curves: null, filt: null, anim: {}, kf: [], v: 1 });
export const mainItem = (m, o = {}) => ({ id: uid(), type: m.kind === 'image' ? 'image' : 'video', m: m.id, in: 0, out: m.kind === 'image' ? 0 : m.dur, dur: m.kind === 'image' ? 3 : undefined, speed: 1, curve: null, rev: false, pitch: true, fadeIn: 0, fadeOut: 0, tr: null, ...visual(), ...o });
export const layerItem = (type, start, dur, o = {}) => ({ id: uid(), type, start, dur, ...visual(), ...o });
export const audioItem = (m, start, o = {}) => ({ id: uid(), type: 'audio', m: m.id, start, in: 0, out: m.dur, speed: 1, curve: null, pitch: true, rev: false, v: 1, fadeIn: 0, fadeOut: 0, kf: [], ...o });

// ---- time mapping. Speed curves are [progress 0..1, speed] points over the source range.
const tables = new WeakMap(), N = 240;
export function speedAt(curve, x) { let i = 0; while (i < curve.length - 2 && x > curve[i + 1][0]) i++; const [a, u] = curve[i], [b, v] = curve[i + 1]; const k = clamp((x - a) / Math.max(1e-6, b - a), 0, 1); return Math.exp(lerp(Math.log(u), Math.log(v), k * k * (3 - 2 * k))); }
function table(c) { let t = tables.get(c); if (!t) { t = new Float64Array(N + 1); for (let i = 1; i <= N; i++) t[i] = t[i - 1] + 1 / N / speedAt(c, (i - .5) / N); tables.set(c, t); } return t; }
export const timed = it => it.m && it.out > it.in && it.freeze === undefined; // has a moving source
export const played = it => { const s = it.out - it.in; return it.curve ? s * table(it.curve)[N] : s / (it.speed || 1); }; // a clip can be held past its end: on its last picture, or again from the start
export function len(it) { return timed(it) ? played(it) + (it.hold || 0) : it.dur || 0; }
export function srcAt(it, t) { // local timeline seconds → source seconds
  if (it.freeze !== undefined) return it.freeze; if (!timed(it)) return 0; const s = it.out - it.in; let d; if (it.hold && it.again) t %= played(it);
  if (it.curve) { const T = table(it.curve), q = clamp(t / s, 0, T[N]); let a = 0, b = N; while (b - a > 1) { const m = a + b >> 1; if (T[m] <= q) a = m; else b = m; } d = (a + (q - T[a]) / Math.max(1e-9, T[b] - T[a])) / N * s; } else d = t * (it.speed || 1);
  d = clamp(d, 0, s); return it.rev ? it.out - d : it.in + d;
}
export function localOf(it, src) { const s = it.out - it.in, x = clamp((it.rev ? it.out - src : src - it.in) / s, 0, 1); if (!it.curve) return x * s / (it.speed || 1); const T = table(it.curve), i = Math.min(N - 1, Math.floor(x * N)); return lerp(T[i], T[i + 1], x * N - i) * s; }
function cutCurve(c, x, right) { if (!c) return null; const v = speedAt(c, x), r = right ? [[0, v], ...c.filter(p => p[0] > x + .01).map(p => [(p[0] - x) / (1 - x), p[1]])] : [...c.filter(p => p[0] < x - .01).map(p => [p[0] / x, p[1]]), [1, v]]; return r.length > 1 ? r : [[0, v], [1, v]]; }

// ---- main track layout. A transition overlaps its two neighbours.
export const trDur = (p, i) => { const a = p.main[i], b = p.main[i + 1]; return a?.tr && b ? Math.min(a.tr.d, len(a) * .48, len(b) * .48) : 0; };
export function starts(p) { const r = []; let t = 0; p.main.forEach((c, i) => { r.push(t); t += len(c) - trDur(p, i); }); return r; }
export const mainEnd = p => p.main.reduce((a, c, i) => a + len(c) - trDur(p, i), 0);
export const startOf = (p, it) => it.start ?? starts(p)[p.main.indexOf(it)] ?? 0;
export const endOf = (p, it) => startOf(p, it) + len(it);
export function duration(p) { let d = mainEnd(p); for (const l of [...p.layers, ...p.audio]) d = Math.max(d, l.start + len(l)); return d; }
export const all = p => [...p.main, ...p.layers, ...p.audio];
export const find = (p, id) => all(p).find(i => i.id === id);
export const listOf = (p, it) => p.main.includes(it) ? p.main : p.audio.includes(it) ? p.audio : p.layers;
export const mainAt = (p, t) => { const S = starts(p); let i = p.main.length - 1; while (i > 0 && t < S[i] - 1e-6) i--; return i; };
export const OVER = new Set(['video', 'image', 'color', 'region', 'scene']), WRITE = new Set(['text', 'cap', 'sticker', 'draw', 'gfx']), GLOBAL = new Set(['fx', 'filter', 'adjust']);

// ---- keyframes: each point stores every animatable value of the item at that time
const KP = ['x', 'y', 's', 'r', 'o', 'v'], MP = ['x', 'y', 'w', 'h', 'r'];
export const EASE = { linear: k => k, in: k => k * k * k, out: k => 1 - (1 - k) ** 3, both: k => k < .5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2, back: k => 1 + 2.70158 * (k - 1) ** 3 + 1.70158 * (k - 1) ** 2, hold: k => k < 1 ? 0 : 1 };
export function state(it, t) {
  const o = { x: it.x, y: it.y, s: it.s, r: it.r, o: it.o, v: it.v ?? 1, mask: it.mask }; const K = it.kf; if (!K?.length) return o;
  let i = K.findIndex(k => k.t > t); if (i < 0) i = K.length; const a = K[Math.max(0, i - 1)], b = K[Math.min(K.length - 1, i)], q = a === b ? 0 : EASE[a.e || 'linear']((clamp(t, a.t, b.t) - a.t) / (b.t - a.t));
  for (const k of KP) if (a[k] !== undefined) o[k] = lerp(a[k], b[k] ?? a[k], q);
  if (it.mask && a.mask) { o.mask = { ...it.mask }; for (const k of MP) o.mask[k] = lerp(a.mask[k], (b.mask || a.mask)[k], q); } return o;
}
export const keyAt = (it, t) => it.kf?.find(k => Math.abs(k.t - t) < .045);
export function addKey(it, t) { const s = state(it, t); let k = keyAt(it, t); if (!k) { k = { t, e: 'linear' }; it.kf.push(k); it.kf.sort((a, b) => a.t - b.t); } for (const p of KP) k[p] = s[p]; if (s.mask) { k.mask = {}; for (const p of MP) k.mask[p] = s.mask[p]; } return k; }
// Writes a value; when the item is animated the value lands on a keyframe at the playhead
export function setProp(it, o, t, mask) { const put = q => { if (mask) Object.assign(q.mask ||= {}, o); else Object.assign(q, o); }; if (it.kf?.length && t !== undefined) put(addKey(it, clamp(t, 0, len(it)))); if (mask) it.mask = { ...it.mask, ...o }; else Object.assign(it, o); }

// ---- edits
export function split(p, it, t) { // t: timeline time
  const s = startOf(p, it), d = t - s, L = len(it); if (d < .06 || d > L - .06) return null; const b = clone(it); b.id = uid();
  if (it.hold && timed(it) && d >= played(it) - .02) { it.hold = d - played(it); b.dur = L - d; delete b.hold; if (it.again) { b.out = Math.min(b.out, b.in + b.dur * (b.speed || 1)); b.hold = Math.max(0, L - d - played(b)); } else b.freeze = it.rev ? it.in : it.out; } else if (timed(it)) { delete it.hold; const x = srcAt(it, d), u = (it.rev ? it.out - x : x - it.in) / (it.out - it.in); if (it.rev) { it.in = x; b.out = x; } else { it.out = x; b.in = x; } if (it.curve) { b.curve = cutCurve(it.curve, u, true); it.curve = cutCurve(it.curve, u, false); } } else { it.dur = d; b.dur = L - d; }
  if (it.start !== undefined) b.start = t; it.tr = null; it.fadeOut = 0; b.fadeIn = 0; if (it.anim) { delete it.anim.out; delete b.anim.in; }
  if (it.kf?.length) { const st = state(b, d); b.kf = b.kf.filter(k => k.t >= d).map(k => ({ ...k, t: k.t - d })); if (b.kf.length && b.kf[0].t > .05) b.kf.unshift({ t: 0, e: 'linear', ...Object.fromEntries(KP.map(k => [k, st[k]])), ...(st.mask ? { mask: { ...st.mask } } : {}) }); it.kf = it.kf.filter(k => k.t <= d); for (const k of KP) b[k] = st[k]; }
  if (it.words) { b.words = it.words.filter(w => (w.a + w.b) / 2 >= d).map(w => ({ ...w, a: Math.max(0, w.a - d), b: w.b - d })); it.words = it.words.filter(w => (w.a + w.b) / 2 < d); it.text = it.words.map(w => w.t).join(' '); b.text = b.words.map(w => w.t).join(' '); }
  const l = listOf(p, it); l.splice(l.indexOf(it) + 1, 0, b); return b;
}
export function removeRange(p, a, b) { // cuts [a,b] out of every track (used by silence and transcript editing)
  if (b - a < .04) return; const d = b - a; for (const t of [b, a]) { const S = starts(p); for (let i = p.main.length - 1; i >= 0; i--) if (t > S[i] + .06 && t < S[i] + len(p.main[i]) - .06) { split(p, p.main[i], t); break; } }
  const S = starts(p); p.main = p.main.filter((c, i) => { const m = S[i] + len(c) / 2; return m < a || m > b; });
  for (const k of ['layers', 'audio']) p[k] = p[k].filter(l => { const s = l.start, e = s + len(l); if (s >= a - .01 && e <= b + .01) return false; if (s >= b) l.start -= d; else if (s >= a) { l.start = a; } return true; });
}
export function lanes(items) { const R = []; for (const it of [...items].sort((a, b) => a.start - b.start)) { let i = R.findIndex(e => e <= it.start + .001); if (i < 0) i = R.push(0) - 1; R[i] = it.start + len(it); it._l = i; } return R.length; }
export function setSize(p) { if (p.ratio === 'orig') { const m = p.media[p.main[0]?.m]; if (m?.w) { const k = 1080 / Math.min(m.w, m.h), e = v => Math.min(2560, Math.round(v * k / 2) * 2); p.size = Object.values(RATIOS).find(q => q && Math.abs(q[0] / q[1] / (m.w / m.h) - 1) < .008)?.slice() || [e(m.w), e(m.h)]; } } else p.size = RATIOS[p.ratio].slice(); }
export const outSize = (p, res) => p.size.map(v => Math.round(v * res / 1080 / 2) * 2);

export class History {
  constructor(p) { this.cur = JSON.stringify(p); this.u = []; this.r = []; this.key = null; }
  push(p, key) { const s = JSON.stringify(p); if (s === this.cur) return; if (!(key && key === this.key && Date.now() - this.at < 1200)) this.u.push(this.cur); if (this.u.length > 80) this.u.shift(); this.r = []; this.cur = s; this.key = key; this.at = Date.now(); }
  undo() { if (!this.u.length) return null; this.r.push(this.cur); this.key = null; return JSON.parse(this.cur = this.u.pop()); }
  redo() { if (!this.r.length) return null; this.u.push(this.cur); this.key = null; return JSON.parse(this.cur = this.r.pop()); }
}
