/** هل نعرض ثلاثي الأبعاد؟ إذا الجهاز ما يدعمه أو تعطل الرسم ننتقل للنسخة المسطحة القابلة للعب. */
import { useSyncExternalStore } from 'react';
let ok: boolean | null = null; const subs = new Set<() => void>();
export function can3d() { if (ok === null) { try { if (new URLSearchParams(location.search).get('2d') === '1' || localStorage.getItem('fmp.2d') === '1') ok = false; else { const c = document.createElement('canvas'), g = c.getContext('webgl2'); ok = !!g; g?.getExtension('WEBGL_lose_context')?.loseContext(); } } catch { ok = false; } } return ok; }
export function drop3d() { ok = false; subs.forEach((f) => f()); }
export const use3d = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, can3d);
