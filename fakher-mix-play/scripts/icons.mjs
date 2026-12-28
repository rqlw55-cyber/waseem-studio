/* يرسم أيقونات التطبيق من الشعار المختصر الرسمي: node scripts/icons.mjs */
import { createRequire } from 'node:module'; import { readFileSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright'); const b = await chromium.launch(), p = await b.newPage(), im = readFileSync('public/brand/mark.webp').toString('base64');
for (const s of [192, 512]) { await p.setViewportSize({ width: s, height: s }); await p.setContent(`<body style="margin:0;background:#000000;display:grid;place-items:center;height:100vh"><img style="width:72%" src="data:image/webp;base64,${im}">`); await p.waitForTimeout(200); await p.screenshot({ path: `public/icon-${s}.png` }); } await b.close();
