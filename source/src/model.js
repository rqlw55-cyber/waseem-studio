// Project document + timeline maths. Everything is a non-destructive description of edits.
import { uid, clone, clamp } from './util.js';
export const ASPECTS = { '9:16': [1080, 1920], '16:9': [1920, 1080], '1:1': [1080, 1080] };
export const DEF = {
  studio: { mode: 'none', set: 'podcast', desk: true, blur: 45, bgBlur: 18, bgExp: 0, bgTemp: 0, bgZoom: 1, bgX: 0, x: 0, y: 0, scale: 1, feather: 25, choke: 10, despill: 85, detail: 60, shadow: 45, customId: null, strokes: [] },
  light: { on: false, preset: '', shadow: 50, key: { az: 40, el: 30, i: 0, soft: 60, temp: 0 }, fill: { az: -45, el: 10, i: 0, soft: 90, temp: 0 }, rim: { az: 150, el: 25, i: 0, soft: 40, temp: 0 }, bg: { az: 180, el: 0, i: 50, soft: 80, temp: 0 } },
  color: { preset: '', strength: 80, exp: 0, con: 0, hi: 0, sh: 0, bl: 0, wh: 0, temp: 0, tint: 0, sat: 0, skin: 60, curves: { m: [[0, 0], [1, 1]], r: [[0, 0], [1, 1]], g: [[0, 0], [1, 1]], b: [[0, 0], [1, 1]] }, lut: null, lutMix: 100 },
  audio: { on: false, denoise: 60, dereverb: 25, clarity: 35, low: 0, mid: 0, high: 0, comp: 40, deess: 35, lufs: -14, voice: 100, music: 25, sfx: 80, duck: 60, tracks: [] },
  eyes: { on: false, amt: 50 },
  captions: { show: true, tpl: 'clean', mode: 'line', hl: 'color', y: 74, x: 50, size: 58, lh: 135, color: '#FFFFFF', hlColor: '#D1FE17', max: 5, words: [] },
  tp: { size: 34, x: 50, y: 6, w: 92, h: 38, op: 55, speed: 45, mode: 'local', count: 3, mirror: true, lang: 'ar-SA' },
  exp: { res: 1080, fps: 30, q: 'high' }, fonts: { title: 'thmanyah-display:700', caption: 'thmanyah-sans:700', sub: 'thmanyah-sans:400' },
};
export const newProject = name => ({ v: 1, id: uid(), name, created: Date.now(), modified: Date.now(), aspect: '9:16', script: '', media: {}, clips: [], trans: 'cut', titles: [], overlays: [], sources: [], dismissed: [], removed: [], ...clone(DEF) });
// Older/partial documents pick up new defaults without losing data
export const upgrade = p => { const m = (d, o) => { for (const k in d) if (o[k] === undefined) o[k] = clone(d[k]); else if (d[k] && typeof d[k] === 'object' && !Array.isArray(d[k]) && o[k]) m(d[k], o[k]); return o; }; return m({ ...newProject(p.name), id: p.id }, p); };
export const clipLen = c => c.out - c.in;
export const duration = p => p.clips.reduce((a, c) => a + clipLen(c), 0);
export const starts = p => { let t = 0; return p.clips.map(c => { const s = t; t += clipLen(c); return s; }); };
export function clipAt(p, t) { let s = 0; for (let i = 0; i < p.clips.length; i++) { const l = clipLen(p.clips[i]); if (t < s + l - 1e-6 || i === p.clips.length - 1) return { i, clip: p.clips[i], start: s, src: clamp(p.clips[i].in + t - s, p.clips[i].in, p.clips[i].out) }; s += l; } return null; }
export function toTime(p, m, src, snap) { // source → timeline; null when the moment was cut
  let s = 0, best = null, bd = 1e9; for (const c of p.clips) { if (c.m === m) { if (src >= c.in - 1e-4 && src < c.out + 1e-4) return s + clamp(src - c.in, 0, clipLen(c)); const d = src < c.in ? c.in - src : src - c.out; if (d < bd) { bd = d; best = src < c.in ? s : s + clipLen(c); } } s += clipLen(c); } return snap ? best : null; }
export function toSource(p, t) { const c = clipAt(p, t); return c ? { m: c.clip.m, t: c.src } : null; }
export function split(p, t) { const c = clipAt(p, t); if (!c) return false; if (c.src - c.clip.in < .08 || c.clip.out - c.src < .08) return false; const b = { ...clone(c.clip), id: uid(), in: c.src }; c.clip.out = c.src; p.clips.splice(c.i + 1, 0, b); return true; }
// Removes a source range from every clip that contains it and closes the gap
export function cutSource(p, m, a, b, why = '') {
  const out = []; let hit = false;
  for (const c of p.clips) { if (c.m !== m || b <= c.in + 1e-3 || a >= c.out - 1e-3) { out.push(c); continue; } hit = true;
    if (a - c.in > .06) out.push({ ...clone(c), id: uid(), out: a }); if (c.out - b > .06) out.push({ ...clone(c), id: uid(), in: b }); }
  if (hit) { p.clips = out; p.removed.push({ id: uid(), m, a, b, why }); } return hit; }
export function restoreSource(p, r) { // put a removed range back where it belongs in source order
  p.removed = p.removed.filter(x => x.id !== r.id);
  const L = p.clips.findIndex(c => c.m === r.m && Math.abs(c.out - r.a) < .02), R = p.clips.findIndex(c => c.m === r.m && Math.abs(c.in - r.b) < .02);
  if (L >= 0 && R === L + 1) { p.clips[L].out = p.clips[R].out; p.clips.splice(R, 1); }
  else if (L >= 0) p.clips[L].out = r.b; else if (R >= 0) p.clips[R].in = r.a;
  else { let i = p.clips.findIndex(c => c.m === r.m && c.in >= r.b); if (i < 0) i = p.clips.length; p.clips.splice(i, 0, { id: uid(), m: r.m, in: r.a, out: r.b, zoom: 1, cx: 0, cy: 0 }); } }
// Timed items (titles, overlays) are anchored to the source so they follow edits
export const itemStart = (p, it) => it.m ? toTime(p, it.m, it.t, true) ?? 0 : it.t;
// Captions visible on the timeline
export function timelineWords(p) { const o = []; let s = 0; const W = p.captions.words; for (const c of p.clips) { for (const w of W) if (w.m === c.m) { const mid = (w.a + w.b) / 2; if (mid >= c.in && mid < c.out) o.push({ w, a: s + Math.max(w.a, c.in) - c.in, b: s + Math.min(w.b, c.out) - c.in, clip: c.id }); } s += clipLen(c); } return o; }
export function captionLines(p, words = timelineWords(p)) { const max = p.captions.mode === 'word' ? 1 : p.captions.max, L = []; let cur = null; for (const x of words) { if (!cur || cur.w.length >= max || cur.brk || x.a - cur.b > .7) { cur = { w: [], a: x.a, b: x.b }; L.push(cur); } cur.w.push(x); cur.b = x.b; cur.brk = !!x.w.br; } for (let i = 0; i < L.length; i++) { const n = L[i + 1]; L[i].end = n ? Math.min(n.a, L[i].b + .35) : L[i].b + .35; } return L; }
// Undo history of whole documents (small JSON; media live elsewhere)
export class History { constructor() { this.u = []; this.r = []; } push(p) { this.u.push(JSON.stringify(p)); if (this.u.length > 120) this.u.shift(); this.r = []; } undo(p) { if (!this.u.length) return null; this.r.push(JSON.stringify(p)); return JSON.parse(this.u.pop()); } redo(p) { if (!this.r.length) return null; this.u.push(JSON.stringify(p)); return JSON.parse(this.r.pop()); } }
