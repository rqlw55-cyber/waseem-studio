/** طقم فاخر: رسم أصلي على خامة واحدة لكل لاعب. التقسيم مطابق لـ scripts/tennis-player.py. */
import * as T from 'three';
export interface Kit { name: string; base: string; trim: string; ink: string; short: string; cap: string; shoe: string }
export const KITS: Kit[] = [
  { name: 'ليلي', base: '#17191d', trim: '#d1fe17', ink: '#ffffff', short: '#0e1013', cap: '#101215', shoe: '#f2f4ee' },
  { name: 'أبيض', base: '#eef0ea', trim: '#b5394b', ink: '#15171a', short: '#1a1d22', cap: '#f4f5f1', shoe: '#e9ebe5' },
  { name: 'ليموني', base: '#c5ee1f', trim: '#15171a', ink: '#15171a', short: '#15171a', cap: '#15171a', shoe: '#1b1e23' },
  { name: 'عنابي', base: '#96293b', trim: '#f0f2ec', ink: '#ffffff', short: '#17191d', cap: '#8b2435', shoe: '#eceee8' },
];
export const SKINS = ['#dba781', '#c48a63', '#a46d4a', '#7a4d33', '#55351f'], HAIR = ['#2a1c14', '#1c1512', '#140f0d', '#100c0b', '#0d0a09'];
const N = 1024;
const shade = (hex: string, k: number) => { const c = new T.Color(hex); c.offsetHSL(0, 0, k); return `#${c.getHexString()}`; };
export function kitTexture(k: Kit, skin: number, o: { avatar?: HTMLImageElement | null; logo?: HTMLImageElement | null; font?: string; aniso?: number; name?: string } = {}) {
  const cv = document.createElement('canvas'); cv.width = cv.height = N; const g = cv.getContext('2d')!, sk = SKINS[skin] ?? SKINS[1]!, hair = HAIR[skin] ?? HAIR[1]!; const cell = (i: number, c: string) => { g.fillStyle = c; g.fillRect((i % 16) * 64 - 1, 768 + Math.floor(i / 16) * 64 - 1, 66, 66); };
  g.fillStyle = k.base; g.fillRect(0, 0, N, 512);
  for (const bx of [0, 512]) {
    g.save(); g.beginPath(); g.rect(bx, 0, 512, 512); g.clip(); // ظل خفيف للجانبين ثم شريط الكتف والأكمام
    const h = g.createLinearGradient(bx, 0, bx + 512, 0); h.addColorStop(0, 'rgba(0,0,0,.20)'); h.addColorStop(0.3, 'rgba(0,0,0,0)'); h.addColorStop(0.7, 'rgba(0,0,0,0)'); h.addColorStop(1, 'rgba(0,0,0,.20)'); g.fillStyle = h; g.fillRect(bx, 0, 512, 512);
    g.fillStyle = k.trim; for (const s of [-1, 1]) { g.beginPath(); const c = bx + 256; g.moveTo(c + s * 118, 512); g.quadraticCurveTo(c + s * 96, 330, c + s * 142, 170); g.lineTo(c + s * 153, 176); g.quadraticCurveTo(c + s * 110, 330, c + s * 134, 512); g.fill(); }
    g.fillStyle = 'rgba(255,255,255,.035)'; for (let y = 0; y < 512; y += 6) g.fillRect(bx, y, 512, 2); g.restore();
  }
  // الصدر: شعار فاخر يمين، وكوب اللاعب يسار. الظهر: الاسم بخط الموقع.
  if (o.logo) { const w = 58, h = (w * o.logo.height) / o.logo.width; g.save(); g.globalAlpha = 0.95; g.drawImage(o.logo, 178, 168, w, h); g.restore(); }
  if (o.avatar) { g.save(); g.beginPath(); g.arc(310, 196, 27, 0, 7); g.fillStyle = '#fff'; g.fill(); g.clip(); g.drawImage(o.avatar, 283, 169, 54, 54); g.restore(); g.strokeStyle = k.trim; g.lineWidth = 4; g.beginPath(); g.arc(310, 196, 28, 0, 7); g.stroke(); }
  g.fillStyle = k.ink; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl'; const f = o.font ?? 'sans-serif'; const nm = (o.name ?? '').slice(0, 14); if (nm) { let s = 46; do g.font = `900 ${s}px ${f}`; while (g.measureText(nm).width > 190 && --s > 18); g.fillText(nm, 768, 196); } g.font = `900 54px ${f}`; g.fillStyle = k.trim; g.fillText('بلاي', 768, 280);
  // الوجه: لون بشرة مع حواجب وشفاه وظل ذقن خفيف
  g.fillStyle = sk; g.fillRect(0, 512, 256, 256); const Y = (m: number) => 512 + 256 * m, ch = (x: number, y: number, rx: number, ry: number, c: string, a: number) => { g.save(); g.globalAlpha = a; g.fillStyle = c; g.filter = 'blur(3px)'; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fill(); g.restore(); };
  (cv as any).face = { Y, ch }; for (const s of [-1, 1]) { ch(128 + s * 45, Y(0.478), 21, 4.5, hair, 0.85); ch(128 + s * 45, Y(0.545), 22, 9, shade(sk, -0.12), 0.55); ch(128 + s * 58, Y(0.70), 18, 16, '#b4513f', 0.13); }
  ch(128, Y(0.795), 27, 6, '#8d3f38', 0.5); ch(128, Y(0.9), 62, 26, hair, 0.24); ch(128, Y(0.755), 30, 5, hair, 0.22);
  // الشورت والحذاء
  g.fillStyle = k.short; g.fillRect(256, 512, 256, 256); g.fillStyle = k.trim; g.fillRect(490, 512, 7, 256); g.fillStyle = 'rgba(255,255,255,.05)'; g.fillRect(256, 742, 256, 4); g.fillStyle = k.shoe; g.fillRect(512, 512, 256, 256); g.fillStyle = k.trim; g.beginPath(); for (const m of [0, 1]) { const y0 = m ? 768 : 512, d = m ? -1 : 1; g.moveTo(590, y0 + d * 26); g.lineTo(668, y0 + d * 74); g.lineTo(684, y0 + d * 74); g.lineTo(620, y0 + d * 26); g.closePath(); } g.fill(); g.strokeStyle = shade(k.shoe, k.shoe[1]! > '9' ? -0.3 : 0.4); g.lineWidth = 3; for (let i = 0; i < 5; i++) { const x = 640 + i * 15; g.beginPath(); g.moveTo(x, 616); g.lineTo(x + 6, 664); g.stroke(); }
  cell(0, sk); cell(1, hair); cell(2, k.cap); cell(3, k.trim === k.cap ? k.base : k.cap); cell(4, shade(k.cap, -0.05)); cell(6, '#e8eae2'); cell(7, '#f3f4ef'); const ex = 5 * 64 + 32, ey = 768 + 32; cell(5, '#efeae4'); g.fillStyle = '#3a2417'; g.beginPath(); g.arc(ex, ey, 13, 0, 7); g.fill(); g.fillStyle = '#080605'; g.beginPath(); g.arc(ex, ey, 6, 0, 7); g.fill();
  const t = new T.CanvasTexture(cv); t.flipY = false; t.colorSpace = T.SRGBColorSpace; t.anisotropy = o.aniso ?? 4; return t;
}
