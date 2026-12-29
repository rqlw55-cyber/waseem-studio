// Builds the published site into the repository root (or OUT=dir). Models, fonts pack and wasm runtimes already live there and are left untouched.
import { build } from 'esbuild'; import fs from 'fs'; import path from 'path'; import { createHash } from 'crypto';
const O = path.resolve(process.env.OUT || '..'), R = path.resolve('..');
if (O !== R) { fs.rmSync(O, { recursive: true, force: true }); fs.mkdirSync(O, { recursive: true }); for (const d of ['assets', 'models', 'mp', 'ort', 'studios']) fs.cpSync(`${R}/${d}`, `${O}/${d}`, { recursive: true }); }
const common = { bundle: true, format: 'esm', target: ['safari16.4', 'chrome110'], minify: true, legalComments: 'none', logLevel: 'warning', loader: { '.wasm': 'binary' } };
await build({ ...common, entryPoints: { app: 'editor/app.js' }, outdir: O, define: { WS_DB: '"waseem-editor"' } }); // the editor
await build({ ...common, entryPoints: { studio: 'src/app.js' }, outdir: O }); // presenter studio
fs.rmSync(`${O}/workers`, { recursive: true, force: true }); await build({ ...common, entryPoints: { dsp: 'src/workers/dsp.js', asr: 'src/workers/asr.js', seg: 'src/workers/seg.js', sound: 'editor/sound.worker.js' }, outdir: O + '/workers', splitting: true, chunkNames: 'rt-[hash]' });
for (const f of fs.readdirSync('public')) if (fs.statSync('public/' + f).isFile() && f !== 'sw.js') fs.copyFileSync('public/' + f, `${O}/${f}`);
const OL = []; for (const d of ['mp', 'ort', 'models', 'studios']) for (const f of fs.readdirSync(`${O}/${d}`)) if (!f.startsWith('w-')) OL.push([`${d}/${f}`, fs.statSync(`${O}/${d}/${f}`).size]); fs.writeFileSync(`${O}/offline.json`, JSON.stringify(OL));
const S = ['app.js', 'app.css', 'studio.html', 'studio.js', 'studio.css', 'assets/type.bin', 'manifest.webmanifest', 'offline.json', 'licenses.txt', 'icon-192.png', ...fs.readdirSync(`${O}/workers`).map(f => 'workers/' + f)], v = createHash('sha1'); for (const f of ['index.html', ...S]) v.update(f).update(fs.readFileSync(`${O}/${f}`));
fs.writeFileSync(`${O}/sw.js`, fs.readFileSync('public/sw.js', 'utf8').replace('__SHELL__', JSON.stringify(['./', ...S])).replace('__V__', v.digest('hex').slice(0, 10))); console.log('built', O, S.length + 1, 'shell files', (S.reduce((a, f) => a + fs.statSync(`${O}/${f}`).size, 0) / 1e6).toFixed(1), 'MB');
