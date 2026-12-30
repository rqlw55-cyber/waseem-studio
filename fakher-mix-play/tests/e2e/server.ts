/* خادم الاختبار فقط: نفس المنصة والخادم الحقيقيين، مع منفذ تحكم محلي يقرّب نهاية المباراة أو يسرّع انتهاء الجلسة.
   لا يُشحن هذا الملف مع التشغيل ولا يستورده أي ملف في src. */
process.env.TRUST_PROXY = '1'; const PORT = Number(process.env.E2E_PORT ?? 3100);
import { createServer } from 'node:http';
const { serve } = await import('../../src/server/http'); const { Platform } = await import('../../src/server/platform'); const { MemoryStore } = await import('../../src/server/store'); const { TennisHub } = await import('../../src/server/tennis');
const hub = new TennisHub(), app = new Platform(new MemoryStore(), { live: hub, adminUser: 'manager', adminPassword: 'e2e-password-1', preview: true, demoTables: 12 }); await app.init(); serve(app, PORT, hub);
createServer((q, r) => { const u = new URL(q.url!, 'http://x'), room = [...app.rooms.values()].find((x) => x.code === u.searchParams.get('code'));
  if (u.pathname === '/near') { // نهاية قريبة: آخر كرة على خط الجيب، والدور للمقعد الأول
    const s = room!.state; s.turn = 0;
    if (room!.gameId === 'pool') Object.assign(s, { balls: s.balls.map((b: any) => (b.id === 0 ? { ...b, x: 82, y: 32 } : b.id === 8 ? { ...b, x: 92, y: 42 } : { ...b, in: true })), group: ['solid', 'stripe'], hand: false, breaking: false });
    else Object.assign(s, { coins: s.coins.map((c: any) => (c.id === 1 ? { ...c, x: 16.18, y: 26.58 } : c.id === 11 ? { ...c, x: 40, y: 3 } : { ...c, in: true })), queen: 'white' });
    room!.seq++; (app as any).schedule(room); (app as any).push(room); r.end('ok'); return; }
  if (u.pathname === '/tables') { r.end(JSON.stringify([...app.branches.values()].map((b) => [...app.tables.values()].filter((t) => t.branchId === b.id).map((t) => ({ name: t.name, token: t.token, code: [...app.visits.values()].find((v) => v.tableId === t.id && !v.closedAt && v.expiresAt > Date.now())?.code ?? '' }))))); return; }
  if (u.pathname === '/state') { r.end(JSON.stringify({ seq: room!.seq, turn: room!.turn, game: room!.gameId, state: room!.state, result: room!.result })); return; }
  if (u.pathname === '/expire') { const p = [...app.players.values()].find((x) => x.nick === u.searchParams.get('nick'))!; app.visits.get(p.visitId)!.expiresAt = Date.now() + 1500; r.end('ok'); return; }
  r.end(); }).listen(PORT + 1);
