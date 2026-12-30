/** مكتبة الخامات: خشب، لباد، عاج، معدن، ورق. خامات الخشب من Poly Haven برخصة CC0، محفوظة كنِسب ضوء ليُطبَّق عليها أي لون بدقة. */
import * as T from 'three';
import walnut from './tex/walnut.webp';
import honey from './tex/honey.webp';

export const HEX = { walnut: '#35251F', honey: '#AC8A60', line: '#652A2B', ivory: '#E7DDCA', coal: '#242526', queen: '#A02839', felt: '#173D31', rail: '#382820', aim: '#F6EBDD', brass: '#B08D4F' };
/** قرمزي، ذهبي، أزرق، أخضر: بترتيب مقاعد اللعبة الحالي. */
export const TEAM = ['#9B343F', '#C69B43', '#285B86', '#396D4B'];
export class Materials {
  private tex: T.Texture[] = []; private mat: T.Material[] = []; private woods: Record<string, T.Texture> = {}; private grainT?: T.Texture; private blobT?: T.Texture; private dead = false;
  constructor(private aniso: number, private kick: () => void) {}
  keep<X extends T.Texture>(t: X): X { t.anisotropy = Math.min(8, this.aniso); this.tex.push(t); return t; }
  private own<X extends T.Material>(m: X): X { this.mat.push(m); return m; }
  private woodTex(k: 'walnut' | 'honey') { return (this.woods[k] ??= (() => { const t = this.keep(new T.TextureLoader().load(k === 'walnut' ? walnut : honey, () => { if (!this.dead) this.kick(); })); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; return t; })()); }
  wood(hex: string, k: 'walnut' | 'honey' = 'walnut', roughness = 0.5) { const t = this.woodTex(k); return this.own(new T.MeshStandardMaterial({ map: t, color: new T.Color(hex).multiplyScalar(2), roughness, bumpMap: t, bumpScale: 0.35 })); }
  solid(hex: string, roughness = 0.45, metalness = 0, extra: T.MeshStandardMaterialParameters = {}) { return this.own(new T.MeshStandardMaterial({ color: hex, roughness, metalness, ...extra })); }
  flat(hex: string, opacity = 1, extra: T.MeshBasicMaterialParameters = {}) { return this.own(new T.MeshBasicMaterial({ color: hex, transparent: opacity < 1, opacity, toneMapped: false, ...extra })); }
  /** لباد: نسيج دقيق منخفض التباين. */
  felt(hex: string) { this.grainT ??= this.canvas(256, 256, (g) => { const d = g.createImageData(256, 256); let s = 7; for (let i = 0; i < 65536; i++) { s = (s * 16807) % 2147483647; const x = i % 256, y = i >> 8, v = 206 + ((x + y) % 4 < 2 ? 7 : -7) + ((s % 1000) / 1000 - 0.5) * 34; d.data.set([v, v, v, 255], i * 4); } g.putImageData(d, 0, 0); }, true); return this.own(new T.MeshStandardMaterial({ map: this.grainT, color: new T.Color(hex).multiplyScalar(1.5), roughness: 0.96 })); }
  canvas(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, repeat = false) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')!); const t = this.keep(new T.CanvasTexture(c)); t.colorSpace = T.SRGBColorSpace; if (repeat) t.wrapS = t.wrapT = T.RepeatWrapping; return t; }
  /** طبقة مطبوعة فوق الخشب. */
  print(t: T.Texture, roughness = 0.55) { return this.own(new T.MeshStandardMaterial({ map: t, transparent: true, roughness, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })); }
  get blob() { this.blobT ??= this.canvas(64, 64, (g) => { const r = g.createRadialGradient(32, 32, 12, 32, 32, 32); r.addColorStop(0, 'rgba(0,0,0,.85)'); r.addColorStop(0.55, 'rgba(0,0,0,.42)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); }); return this.own(new T.MeshBasicMaterial({ map: this.blobT, transparent: true, opacity: 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 })); }
  dispose() { this.dead = true; this.tex.forEach((t) => t.dispose()); this.mat.forEach((m) => m.dispose()); }
}
