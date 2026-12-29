import QRCode from 'qrcode';
import { transport } from './net';
import { loadFamily } from './fonts';
import type { Brand } from '../server/model';
/** بطاقة الطاولة المطبوعة (A6 بدقة 300 نقطة). الرمز داكن على فاتح مع هامش هادئ ليُقرأ في إضاءة المقهى. */
const W = 1240, H = 1748;
export async function qrCard(brand: Brand, branch: string, table: string, token: string) {
  const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d')!, C = brand.colors; g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle';
  const D = brand.displayFont.startsWith('data:') ? 'BrandFont' : brand.displayFont, disp = (n: number) => `${n}px "${D}", Tajawal, sans-serif`, ui = (n: number, w = 500) => `${w} ${n}px "Thmanyah Sans", "Readex Pro Variable"`;
  await Promise.all([loadFamily('Thmanyah Sans'), loadFamily(D)]); await Promise.all([document.fonts.load(disp(80), 'فاخر'), document.fonts.load(ui(40), 'طاولة')]).catch(() => {});
  g.fillStyle = C.ground; g.fillRect(0, 0, W, H); g.fillStyle = C.accent; for (let x = 0; x < W; x += 62) for (const [y, d] of [[0, 1], [H, -1]] as const) { g.beginPath(); g.arc(x + 31, y, 23, 0, Math.PI, d < 0); g.fill(); }
  if (brand.logo) { const im = new Image(); im.src = brand.logo; await im.decode().catch(() => {}); if (im.width) { const k = Math.min(620 / im.width, 250 / im.height); g.drawImage(im, W / 2 - (im.width * k) / 2, 205 - (im.height * k) / 2, im.width * k, im.height * k); } } else { g.fillStyle = C.ink; g.font = disp(150); g.fillText(`${brand.name} ${brand.tagline}`, W / 2, 210); }
  g.fillStyle = C.ink; g.font = ui(50); g.fillText('امسح الرمز والعب مع طاولتك', W / 2, 375);
  g.fillStyle = '#ffffff'; g.beginPath(); g.roundRect(170, 460, 900, 900, 70); g.fill(); const q = document.createElement('canvas'); await QRCode.toCanvas(q, `${location.origin}/?t=${token}`, { errorCorrectionLevel: 'M', margin: 0, width: 740, color: { dark: '#131517', light: '#ffffff' } }); g.drawImage(q, 250, 540, 740, 740);
  g.fillStyle = C.accent; g.font = disp(130); g.fillText(table, W / 2, 1465); g.fillStyle = C.ink; g.font = ui(46); g.fillText(`فرع ${branch}. اطلب كود الزيارة من الموظف`, W / 2, 1590); return c;
}
export const save = (b: Blob, name: string) => { if (transport.save) return transport.save(); const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); };
export const png = async (c: HTMLCanvasElement, name: string) => save(await new Promise<Blob>((r) => c.toBlob((b) => r(b!), 'image/png')), name);
/** PDF صغير بلا مكتبة: صفحة A6 لكل بطاقة، والبطاقة صورة JPEG مضمّنة. */
export async function pdf(cards: HTMLCanvasElement[], name: string) {
  const enc = new TextEncoder(), parts: Uint8Array[] = [], off: number[] = []; let len = 0; const put = (x: string | Uint8Array) => { const b = typeof x === 'string' ? enc.encode(x) : x; parts.push(b); len += b.length; }, obj = (n: number, head: string, data?: Uint8Array) => { off[n] = len; put(`${n} 0 obj\n${head}`); if (data) { put('\nstream\n'); put(data); put('\nendstream'); } put('\nendobj\n'); };
  put('%PDF-1.4\n'); obj(1, '<</Type/Catalog/Pages 2 0 R>>'); obj(2, `<</Type/Pages/Count ${cards.length}/Kids[${cards.map((_, i) => `${3 + i * 3} 0 R`).join(' ')}]>>`);
  for (const [i, c] of cards.entries()) { const j = new Uint8Array(await (await new Promise<Blob>((r) => c.toBlob((b) => r(b!), 'image/jpeg', 0.93))).arrayBuffer()), n = 3 + i * 3, s = enc.encode('q 297.64 0 0 419.53 0 0 cm /I Do Q'); obj(n, `<</Type/Page/Parent 2 0 R/MediaBox[0 0 297.64 419.53]/Contents ${n + 1} 0 R/Resources<</XObject<</I ${n + 2} 0 R>>>>>>`); obj(n + 1, `<</Length ${s.length}>>`, s); obj(n + 2, `<</Type/XObject/Subtype/Image/Width ${c.width}/Height ${c.height}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${j.length}>>`, j); }
  const x = len, N = 3 + cards.length * 3; put(`xref\n0 ${N}\n0000000000 65535 f \n${off.slice(1).map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<</Size ${N}/Root 1 0 R>>\nstartxref\n${x}\n%%EOF`); save(new Blob(parts as BlobPart[], { type: 'application/pdf' }), name);
}
