// يولّد رسومات الألعاب والصور الرمزية من مشاهد ثلاثية الأبعاد أصلية: node scripts/render-art.mjs [اسم...]
import { createServer } from 'node:http'; import { readFile, writeFile, mkdir } from 'node:fs/promises'; import { createRequire } from 'node:module';
const req = createRequire(import.meta.url); let pw; try { pw = req('playwright'); } catch { pw = req(process.env.PLAYWRIGHT_PATH ?? '/opt/node22/lib/node_modules/playwright'); }
const root = new URL('..', import.meta.url).pathname, files = { '/': ['scripts/art.html', 'text/html'], '/three.module.js': ['node_modules/three/build/three.module.js', 'text/javascript'], '/three.core.js': ['node_modules/three/build/three.core.js', 'text/javascript'], '/f.woff2': ['node_modules/@fontsource-variable/readex-pro/files/readex-pro-latin-wght-normal.woff2', 'font/woff2'] };
const srv = createServer(async (q, r) => { const f = files[q.url]; if (!f) return r.writeHead(404).end(); r.writeHead(200, { 'content-type': f[1] }).end(await readFile(root + f[0])); }).listen(0);
const b = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage(); p.on('console', (m) => m.type() === 'error' && console.log(m.text())); p.on('pageerror', (e) => console.log(e.message));
await p.goto(`http://localhost:${srv.address().port}/`); await p.addStyleTag({ content: "@font-face{font-family:Readex;src:url(/f.woff2);font-weight:100 900}" }); await p.waitForFunction('window.ready');
const names = process.argv.slice(2).length ? process.argv.slice(2) : [...(await p.evaluate('window.ready')), ...Array.from({ length: 12 }, (_, i) => `av${i}`)]; await mkdir(root + 'public/art', { recursive: true });
for (const n of names) { const d = await p.evaluate((x) => window.render(x), n); const buf = Buffer.from(d.split(',')[1], 'base64'); await writeFile(`${root}public/art/${n}.webp`, buf); console.log(n, Math.round(buf.length / 1024) + 'KB'); }
await b.close(); srv.close();
