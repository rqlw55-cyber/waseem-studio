import { expect, type Browser, type BrowserContextOptions, type Page } from '@playwright/test';
export const PORT = Number(process.env.E2E_PORT ?? 3100), CTL = `http://localhost:${PORT + 1}`;
let ipN = 1; const ip = () => `10.${process.pid % 250}.${Math.floor(ipN / 250)}.${ipN++ % 250}`;
export const table = async (_p: Page, branch: number, i: number) => (await (await fetch(`${CTL}/tables`)).json())[branch][i] as { name: string; token: string; code: string };
export async function guest(browser: Browser, nick: string, branch = 0, t = 0, opt: BrowserContextOptions = {}) {
  const c = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce', extraHTTPHeaders: { 'x-forwarded-for': ip() }, ...opt }), p = await c.newPage(), errs: string[] = [];
  p.on('pageerror', (e) => errs.push(e.message)); (p as any).errs = errs; if (process.env.FLAT) await p.addInitScript(() => localStorage.setItem('fmp.2d', '1')); await p.goto('/'); const T = await table(p, branch, t);
  await p.goto(`/?t=${T.token}`); await p.fill('#nick', nick); await p.fill('#code', T.code); await p.click('button[type=submit]'); await expect(p.locator('.hall')).toBeVisible(); return p;
}
/** لمسة على المجسم نفسه: مكان الهدف على الشاشة ثم نقرة حقيقية على اللوحة. */
export async function touch(p: Page, sel: string) { const b = await p.locator(sel).first().evaluate((e) => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }); await p.mouse.click(b[0]!, b[1]!); }
export async function open(p: Page, game: string) { await p.click('.tabs button:nth-child(2)'); await p.click(`.grid .gcard:has(img[src="/art/${game}.webp"])`); }
export async function room(ps: Page[], game: string, variant = '') {
  const [h, ...o] = ps as [Page, ...Page[]]; await open(h, game); if (variant) await h.click(`.gs-body .seg >> text=${variant}`); const n = h.locator('[aria-label="عدد اللاعبين"] button', { hasText: String(ps.length) }); if (await n.count()) await n.click();
  await h.click('text=غرفة برمز'); const code = (await h.locator('.code b').textContent())!; for (const p of o) { await p.click('.tabs button:nth-child(1)'); await p.fill('#rc', code); await p.click('.codebox button'); await expect(p.locator('.room')).toBeVisible(); }
  await h.click('text=ابدأ المباراة'); for (const p of ps) await expect(p.locator('.room.playing')).toBeVisible(); return code;
}
export const admin = async (browser: Browser, u = 'manager', pw = 'e2e-password-1') => { const c = await browser.newContext({ viewport: { width: 1000, height: 900 }, acceptDownloads: true, extraHTTPHeaders: { 'x-forwarded-for': ip() } }), p = await c.newPage(); await p.goto('/admin'); await p.fill('#au', u); await p.fill('#ap', pw); await p.click('button[type=submit]'); await expect(p.locator('.adm')).toBeVisible(); return p; };
