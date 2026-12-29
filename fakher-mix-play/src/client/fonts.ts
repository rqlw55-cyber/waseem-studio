import './tajawal.css'; import '@fontsource/lalezar/arabic-400.css'; import '@fontsource/lalezar/latin-400.css'; import '@fontsource-variable/readex-pro/wght.css';
import { faces, key } from 'virtual:licensed-fonts';

const done = new Map<string, Promise<unknown>>();
/** يحمّل عائلة من خط ثمانية مرة واحدة. لا يفعل شيئًا لو كان البناء بلا الخط المرخّص. */
export function loadFamily(family: string) {
  let p = done.get(family); if (p) return p;
  p = Promise.all(faces.filter((f) => f.family === family).map(async (f) => {
    const r = await fetch(f.url); if (!r.ok) return; const b = new Uint8Array(await r.arrayBuffer()); for (let i = 0; i < b.length; i++) b[i]! ^= key[i % key.length]! ^ (i & 255);
    document.fonts.add(await new FontFace(f.family, b.buffer, { weight: f.weight }).load());
  })).catch(() => { done.delete(family); }); done.set(family, p); return p;
}
/** جاهزية خط الواجهة، أو ثانيتان ونصف أيهما أسبق، حتى لا يوقف الاتصال الضعيف الدخول. */
export const uiFonts = Promise.race([Promise.all([loadFamily('Thmanyah Sans'), loadFamily('Thmanyah Sans Black')]), new Promise((r) => setTimeout(r, 2500))]);
