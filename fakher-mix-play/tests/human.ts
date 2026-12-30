/** لاعب بشري تقريبي: يتأخر ويبدّر وأحيانًا ينسى يسحب. يلعب على نفس كود الجوال ضد الكمبيوتر، بساعة وهمية سريعة. */
let clock = 1000; Object.defineProperty(globalThis.performance, 'now', { value: () => clock, configurable: true });
import { LocalLink } from '../src/client/tennis/link'; import { Play } from '../src/client/tennis/play'; import { TennisMatch } from '../src/shared/tennis/match'; import { rand } from '../src/shared/tennis/sim'; import type { Shot, Surface } from '../src/shared/tennis/config'; import type { Mode } from '../src/shared/tennis/rules';
export interface Human { /** متوسط التأخير وتشتته بالثواني */ late: number; jit: number; /** نسبة نسيان السحب */ skip: number; edge: number; /** يرسل بسحبة واحدة بلا انتظار */ serveBlind?: boolean }
export const NEWBIE: Human = { late: 0.1, jit: 0.17, skip: 0.1, edge: 0.8 }, USED: Human = { late: 0.02, jit: 0.07, skip: 0.02, edge: 0.8 };
function brain(play: Play, H: Human, r: () => number) {
  const P = play as any, g = () => r() + r() + r() + r() - 2; let sw = 0, last = -1, hs = 0, hr = 1e18;
  return () => {
    if (play.serving && !play.toss && play.now > sw) { sw = play.now + 1.5; play.tapToss(); hs = play.now + 0.71 + H.late * 0.5 + g() * H.jit * 0.9; } if (play.serving && play.toss && hs && play.now >= hs) { hs = 0; play.release({ ax: g() * 0.5, d: 0.5, p: r() * 0.8, k: 'serve' }); }
    if (play.phase === 'rally' && play.hit && play.hit.seat !== P.seat && play.plan) { if (last !== play.hit.seq) { last = play.hit.seq; hr = r() < H.skip ? 1e18 : play.now + play.cue + H.late + g() * H.jit * 1.7; } if (play.now >= hr) { hr = 1e18; const k: Shot = r() < 0.6 ? 'top' : r() < 0.6 ? 'flat' : 'slice'; play.release({ ax: (r() * 2 - 1) * H.edge, d: 0.2 + r() * 0.8, p: 0.2 + r() * 0.7, k }); } }
  };
}
/** شخصان على جوالين (بلا تأخير شبكة): كم يطول التبادل ومن يفوز؟ */
export function duel(seed: number, A: Human, B: Human, mode: Mode = 'short') {
  const st = () => ({ nick: '', avatar: 0, table: '', bot: -1, kit: 0, skin: 0 }), P: Play[] = [], h: any[] = [0, 1].map((i) => ({ ev: (e: any) => P[i]!.ev(e), mv: (m: any) => P[i]!.mv(m), state: () => {} })), now = () => clock / 1000 + 100; let over: any = null, points = 0, rally = 0, max = 0; const ends: Record<string, number> = {};
  const m = new TennisMatch({ id: 'x', seed, mode, surface: 'night', seats: [st(), st()] } as any, { send: (i: number, e: any) => { if (i === 0 && e.t === 'call' && e.winner >= 0) { points++; rally += e.rally; max = Math.max(max, e.rally); ends[e.why] = (ends[e.why] ?? 0) + 1; } h[i].ev(structuredClone(e)); }, mv: (i: number, _f: number, p: any) => h[i].mv(p), over: (o: any) => { over = o; } } as any, now());
  for (const i of [0, 1]) P.push(new Play({ local: false, rtt: 0, now, pause() {}, paused: false, toss: (at: number) => m.startToss(i, at, now()), hit: (x: any) => { const why = m.tryHit(i, x, now()); if (why) h[i].ev({ t: 'rej', why }); }, move: (p: any) => m.move(i, { ...p, at: now() }, now()), quit() {}, pump() { if (!i) m.tick(now()); }, skip: () => now(), close() {} } as any, i, new Proxy({}, { get: () => () => {} }) as any));
  const r = [rand(seed, 7), rand(seed, 8)], go = [brain(P[0]!, A, r[0]!), brain(P[1]!, B, r[1]!)], t0 = clock; m.join(0, now()); m.join(1, now()); for (let i = 0; i < 400000 && !over; i++) { clock += 1000 / 60; for (const k of [0, 1]) { P[k]!.frame(1 / 60); go[k]!(); } }
  return { win: over?.winner === 0, points, rally, max, sec: (clock - t0) / 1000, ends };
}
export function duels(A: Human, B: Human, n = 20) { const a = Array.from({ length: n }, (_, i) => duel(500 + i * 31, A, B)), s = (f: (x: ReturnType<typeof duel>) => number) => a.reduce((x, y) => x + f(y), 0), e: Record<string, number> = {}; for (const x of a) for (const k in x.ends) e[k] = (e[k] ?? 0) + x.ends[k]!; return { 'فوز الأول': Math.round((100 * s((x) => +x.win)) / n), طول: +(s((x) => x.rally) / s((x) => x.points)).toFixed(1), أطول: Math.max(...a.map((x) => x.max)), ثواني: Math.round(s((x) => x.sec) / n), ends: e }; }
export function game(lv: number, seed: number, H: Human, mode: Mode = 'short', surface: Surface = 'night', /** إطارات بطيئة ومتقطعة (بالثواني) */ slow = 0) {
  const r = rand(seed, 99), st = (k: number) => ({ nick: '', avatar: 0, table: '', bot: k, kit: 0, skin: 0 }), out = { win: false, balls: 0, untouched: 0, mine: 0, err: 0, points: 0, rally: 0, serves: 0, faults: 0, sec: 0 }; let play!: Play, answered = true;
  const fx: any = new Proxy({}, { get: (_t, k) => (a: any, mine: boolean) => {
    if (k === 'hit' && a.seq >= 0) { if (mine) { answered = true; if (a.serve) out.serves++; else out.mine++; } else { answered = false; } }
    if (k === 'call') { out.points += a.winner >= 0 ? 1 : 0; out.rally += a.winner >= 0 ? a.rally : 0; const h = play.hit!; if (h.seat === 0) { if (h.serve) { if (a.why === 'fault' || a.why === 'double') out.faults++; } else if (a.why === 'out' || a.why === 'net') out.err++; } else if (a.in && a.winner === 1 && !answered) { out.balls++; out.untouched++; } }
  } });
  const h: any = { ev: (e: any) => { if (e.t === 'hit' && e.seat === 0 && !e.serve) out.balls++; play.ev(e); }, mv: (m: any) => play.mv(m), state: () => {} }, link = new LocalLink({ id: 'x', seed, mode, surface, seats: [st(-1), st(lv)] }, h); play = new Play(link, 0, fx); link.start(); const t0 = clock;
  const go = brain(play, H, r); for (let i = 0; i < 400000 && !play.over; i++) { const dt = slow ? 1 / 60 + r() * r() * slow : 1 / 60; clock += dt * 1000; play.frame(dt); go(); }
  out.win = play.over?.winner === 0; out.sec = (clock - t0) / 1000; return out;
}
export function many(lv: number, H: Human, n = 24, slow = 0) { const a = Array.from({ length: n }, (_, i) => game(lv, 1000 + i * 77, H, 'short', 'night', slow)), s = (k: keyof ReturnType<typeof game>) => a.reduce((x, y) => x + Number(y[k]), 0), p = (x: number, y: number) => Math.round((100 * x) / Math.max(1, y)); return { فوز: p(s('win'), n), 'كرات طافت %': p(s('untouched'), s('balls')), 'أخطاء ضربي %': p(s('err'), s('mine')), 'إرسال خطأ %': p(s('faults'), s('serves')), 'طول التبادل': +(s('rally') / s('points')).toFixed(1), ثواني: Math.round(s('sec') / n) }; }
