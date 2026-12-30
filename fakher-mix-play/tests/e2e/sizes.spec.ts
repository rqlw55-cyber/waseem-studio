import { devices, expect, test } from '@playwright/test';
import { guest, open } from './kit';
const all = ['baloot', 'jackaroo', 'ludo', 'domino', 'pool', 'carrom', 'connect4', 'xo', 'chess', 'backgammon', 'lamma', 'trivia', 'memory'];
/** محاكاة مقاسات في كروميوم، وليست أجهزة حقيقية. */
for (const [i, d] of ['iPhone SE', 'iPhone 13', 'iPhone 14 Pro Max', 'Galaxy S9+', 'Pixel 7'].entries()) test(`مقاس ${d}: لا تمرير أفقي، والأزرار داخل الشاشة وكافية للمس`, async ({ browser }) => {
  const { defaultBrowserType: _, ...D } = devices[d]!; const p = await guest(browser, `مقاس${i}`, 1, i, { ...D, deviceScaleFactor: 1 }); const bad: string[] = [];
  const check = async (where: string, room = false) => bad.push(...(await p.evaluate(([where, room]) => { const W = innerWidth, H = innerHeight, out: string[] = []; if (document.documentElement.scrollWidth > W + 1) out.push(`${where}: تمرير أفقي ${document.documentElement.scrollWidth}`); for (const e of document.querySelectorAll<HTMLElement>(room ? '.room button:not(.hot), .room canvas, .power, .pw' : '.top button, .tabs button, .btn, .seg button, .chips button')) { const r = e.getBoundingClientRect(); if (!r.width || e.closest('.lhand,.dhand,.trivia,.opps,.emotes')) continue; const n = `${where}: ${e.className || e.tagName} ${Math.round(r.left)},${Math.round(r.top)} ${Math.round(r.width)}x${Math.round(r.height)}`; if (r.left < -1 || r.right > W + 1 || (room && r.bottom > H + 1)) out.push(`خارج ${n}`); if (r.height < 34 || r.width < 34) out.push(`صغير ${n}`); } return out; }, [where, room] as const)));
  for (let k = 1; k <= 5; k++) { await p.click(`.tabs button:nth-child(${k})`); await check(`تبويب${k}`); }
  for (const g of all) { await open(p, g); await p.waitForTimeout(80); await check(`ورقة ${g}`); await p.click('text=العب ضد الكمبيوتر'); await expect(p.locator('.room.playing')).toBeVisible(); await p.waitForTimeout(700); await check(g, true); await p.click('.rbar .ib'); await p.click('.sheet .btn.bad'); await expect(p.locator('.hall')).toBeVisible(); }
  expect(bad).toEqual([]); expect((p as any).errs).toEqual([]);
});
