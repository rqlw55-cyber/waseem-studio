export const uid = () => Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-4);
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const fmt = s => { s = Math.max(0, s || 0); const m = Math.floor(s / 60); return `${m}:${String(Math.floor(s % 60)).padStart(2, '0')}`; };
export const fmtMs = s => `${fmt(s)}.${Math.floor((s % 1) * 10)}`;
export const bytes = b => b > 1e9 ? (b / 1e9).toFixed(2) + ' GB' : b > 1e6 ? (b / 1e6).toFixed(1) + ' MB' : Math.max(1, Math.round((b || 0) / 1e3)) + ' KB';
export const debounce = (f, ms) => { let t; const g = (...a) => { clearTimeout(t); t = setTimeout(() => { t = 0; f(...a); }, ms); }; g.flush = () => { if (t) { clearTimeout(t); t = 0; return f(); } }; return g; };
export const sleep = ms => new Promise(r => setTimeout(r, ms));
export const clone = o => structuredClone(o);
export const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
// Arabic normalisation used only for matching, never for display
export const norm = s => (s || '').normalize('NFKC').replace(/[\u064B-\u065F\u0670\u0640\u06D6-\u06ED]/g, '').replace(/[إأآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي').replace(/[^\p{L}\p{N}]/gu, '').toLowerCase();
export function sim(a, b) { // 1 - normalised edit distance
  if (a === b) return 1; const n = a.length, m = b.length; if (!n || !m) return 0;
  let p = Array.from({ length: m + 1 }, (_, i) => i);
  for (let i = 1; i <= n; i++) { const c = [i]; for (let j = 1; j <= m; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] !== b[j - 1])); p = c; }
  return 1 - p[m] / Math.max(n, m);
}
const NOJOIN = new Set('اأإآٱدذرزوؤةىء');
const isAr = c => /[\u0621-\u064A]/.test(c || '');
// Adds n kashidas at the last joinable position of the longest word
export function kashida(text, n) {
  if (!n) return text;
  return text.split('\n').map(l => { const w = l.split(' '); let bi = -1, bl = 2; w.forEach((x, i) => { const L = norm(x).length; if (L > bl && isAr(x.replace(/[^\u0621-\u064A]/g, '')[0])) { bl = L; bi = i; } }); if (bi < 0) return l;
    const x = [...w[bi]]; for (let i = x.length - 2; i > 0; i--) { let j = i + 1; while (/[\u064B-\u0652]/.test(x[j] || '')) j++; if (isAr(x[i]) && !NOJOIN.has(x[i]) && isAr(x[j]) && x[j] !== 'ء' && !(x[i] === 'ل' && 'اأإآ'.includes(x[j]))) { x.splice(j, 0, 'ـ'.repeat(n)); break; } } w[bi] = x.join(''); return w.join(' '); }).join('\n');
}
let wl; export const wake = { async on() { try { wl = await navigator.wakeLock?.request('screen'); } catch {} }, off() { wl?.release?.().catch(() => {}); wl = null; } };
