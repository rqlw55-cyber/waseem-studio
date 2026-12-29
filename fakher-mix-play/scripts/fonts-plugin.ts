import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Plugin } from 'vite';
/**
 * خط ثمانية: رخصته تسمح به داخل منتج مُجمّع أو مموّه، وتمنع نشر ملفاته أو تعديلها.
 * الملفات الأصلية في private/fonts (خارج المستودع). تُدمج هنا كحزم مموّهة، وتعود كما هي داخل المتصفح.
 * إذا غابت الملفات يكتمل البناء بالخطوط المفتوحة: تجوّل وريدكس.
 */
const FACES: [file: string, family: string, weight: string][] = [
  ['thmanyahsans-Regular', 'Thmanyah Sans', '400'], ['thmanyahsans-Medium', 'Thmanyah Sans', '500 600'], ['thmanyahsans-Bold', 'Thmanyah Sans', '700'],
  ['thmanyahsans-Black', 'Thmanyah Sans Black', '100 900'], ['thmanyahserifdisplay-Black', 'Thmanyah Serif Black', '100 900'],
];
export function licensedFonts(): Plugin {
  const dir = join(import.meta.dirname, '../private/fonts'), ID = 'virtual:licensed-fonts'; let serve = false;
  return {
    name: 'licensed-fonts', configResolved(c) { serve = c.command === 'serve'; }, resolveId: (id) => (id === ID ? `\0${ID}` : null),
    load(id) {
      if (id !== `\0${ID}`) return null; const key = [0x5c, 0xa7, 0x31, 0xe9, 0x12, 0x8d, 0x66], has = FACES.every(([f]) => existsSync(join(dir, `${f}.woff2`)));
      if (serve || !has) { if (!serve) this.warn('private/fonts ناقص: البناء بالخطوط المفتوحة'); return 'export const key = [], faces = [];'; }
      const faces = FACES.map(([f, family, weight], n) => { const b = readFileSync(join(dir, `${f}.woff2`)), ref = this.emitFile({ type: 'asset', name: `ui${n}.bin`, source: Uint8Array.from(b, (x, i) => x ^ key[i % key.length]! ^ (i & 255)) }); return `{family:${JSON.stringify(family)},weight:${JSON.stringify(weight)},url:import.meta.ROLLUP_FILE_URL_${ref}}`; });
      return `export const key = ${JSON.stringify(key)}, faces = [${faces.join(',')}];`;
    },
  };
}
