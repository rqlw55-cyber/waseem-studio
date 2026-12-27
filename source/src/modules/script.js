// Script parsing: sentences, words and performance cues that are never read or captioned.
import { norm } from '../util.js';
const CUE = /\[([^\]\n]{1,40})\]/g;
export const CUES = ['وقفة 1 ثانية', 'تنفس', 'سكوت', 'نبرة منخفضة', 'شدد على الكلمة', 'ارفع النظر'];
export const digits = s => s.replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace('٫', '.');
export function cueOf(s) { const x = digits(s.trim()); const n = parseFloat((x.match(/[\d.]+/) || [])[0]); const ps = /^(وقفة|وقفه|pause)/i.test(x) || /ثاني|sec/i.test(x);
  if (ps) return { type: 'pause', sec: n || 1, label: s }; if (/^(تنفس|breath)/i.test(x)) return { type: 'breath', sec: n || .6, label: s }; if (/^(سكوت|silence)/i.test(x)) return { type: 'silence', sec: n || 1.5, label: s };
  if (/منخفض|low/i.test(x)) return { type: 'low', sec: 0, label: s }; if (/شدد|emph/i.test(x)) return { type: 'emph', sec: 0, label: s }; if (/النظر|look/i.test(x)) return { type: 'look', sec: 0, label: s }; return { type: 'note', sec: 0, label: s }; }
export function parse(text, maxWords = 14) {
  const sents = []; let cur = null, wi = 0; const start = () => { cur = { i: sents.length, items: [], w0: wi, n: 0 }; sents.push(cur); };
  const end = () => { if (cur && !cur.items.length) sents.pop(); cur = null; };
  for (const line of (text || '').split(/\n+/)) { let last = 0; const parts = []; line.replace(CUE, (m, c, o) => { parts.push(line.slice(last, o), { cue: cueOf(c), raw: m }); last = o + m.length; return m; }); parts.push(line.slice(last));
    for (const p of parts) { if (typeof p === 'object') { if (!cur) { if (sents.length && p.cue.sec) { sents.at(-1).items.push(p); continue; } start(); } cur.items.push(p); continue; }
      for (const w of p.split(/\s+/).filter(Boolean)) { if (!norm(w)) { if (cur) { const l = cur.items.findLast(x => x.w); if (l) l.w += ' ' + w; } if (/[.!?؟]/.test(w)) end(); continue; } if (!cur) start(); cur.items.push({ w, i: wi++ }); cur.n++; if (/[.!?؟…]["»”)]*$/.test(w) || (cur.n >= maxWords / 2 && /[،؛:,;]$/.test(w)) || cur.n >= maxWords) end(); } }
    end(); }
  // a cue-only leftover joins the previous sentence
  const out = []; for (const s of sents) { if (!s.n && out.length) out.at(-1).items.push(...s.items); else out.push(s); } out.forEach((s, i) => { s.i = i; s.text = s.items.filter(x => x.w).map(x => x.w).join(' '); });
  const words = out.flatMap(s => s.items.filter(x => x.w).map(x => ({ w: x.w, n: norm(x.w), i: x.i, s: s.i })));
  // deliberate pauses: after which word index, and how long
  const pauses = []; let lw = -1; for (const s of out) for (const it of s.items) { if (it.w) lw = it.i; else if (it.cue.sec) pauses.push({ after: lw, sec: it.cue.sec, type: it.cue.type }); }
  return { sents: out, words, pauses };
}
export const syll = w => Math.max(1, Math.round(norm(w).length * .55));
