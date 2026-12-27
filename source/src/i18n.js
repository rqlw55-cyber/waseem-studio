import { EN } from './en.js'; export let lang = (() => { try { return localStorage.getItem('ws-lang') || 'ar'; } catch { return 'ar'; } })();
export const t = (s, v) => { let r = lang === 'en' ? EN[s] ?? s : s; if (v) for (const k in v) r = r.replace('{' + k + '}', v[k]); return r; };
export const L = o => o[lang] ?? o.ar; export const L2 = a => lang === 'en' ? a[1] : a[0];
export function setLang(l) { lang = l; try { localStorage.setItem('ws-lang', l); } catch {} apply(); } export const apply = () => { document.documentElement.lang = lang; document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr'; };
