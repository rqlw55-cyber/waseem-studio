import { Chess } from 'chess.js';
import { type Engine, must } from './types';

interface S { fen: string; sans: string[]; seen: Record<string, number>; white: number; last: { from: string; to: string } | null; check: boolean; over: string; winner: number; resigned: boolean }
type A = { from: string; to: string; promotion?: string } | { k: 'resign' };
const VAL: Record<string, number> = { p: 100, n: 310, b: 325, r: 500, q: 900, k: 20000 };
const key = (fen: string) => fen.split(' ').slice(0, 4).join(' ');
const turnSeat = (s: S) => (s.fen.split(' ')[1] === 'w' ? s.white : 1 - s.white);
/** بحث الكمبيوتر يستخدم المولّد الداخلي السريع في chess.js (الإصدار مثبّت). الحكم على النقلات يبقى بالواجهة العامة. */
function evaluate(board: ({ type: string; color: string } | undefined)[]): number { // لصالح الأبيض
  let v = 0;
  for (let i = 0; i < 120; i++) {
    if (i & 0x88) { i += 7; continue; }
    const p = board[i]; if (!p) continue;
    const x = i & 7, y = i >> 4, cen = 3.5 - Math.max(Math.abs(x - 3.5), Math.abs(y - 3.5)), adv = p.color === 'w' ? 6 - y : y - 1;
    const q = VAL[p.type]! + (p.type === 'p' ? adv * 6 + cen * 5 : p.type === 'k' ? -cen * 8 : cen * 9);
    v += p.color === 'w' ? q : -q;
  }
  return v;
}
function search(c: any, d: number, al: number, be: number): number {
  const stand = d <= 0 ? evaluate(c._board) * (c._turn === 'w' ? 1 : -1) : -1e9;
  if (d <= 0) { if (stand >= be) return be; if (stand > al) al = stand; if (d <= -4) return al; }
  let ms = c._moves({ legal: false }) as { captured?: string; piece: string }[];
  if (d <= 0) ms = ms.filter((m) => m.captured); // إكمال تبادل القطع قبل التقييم
  ms.sort((a, b) => (b.captured ? VAL[b.captured]! * 10 - VAL[a.piece]! : 0) - (a.captured ? VAL[a.captured]! * 10 - VAL[a.piece]! : 0));
  for (const m of ms) {
    if (m.captured === 'k') return 20000 + d;
    c._makeMove(m); const v = -search(c, d - 1, -be, -al); c._undoMove();
    if (v >= be) return be; if (v > al) al = v;
  }
  return al;
}
export const chess: Engine<S, A> = {
  id: 'chess', name: 'شطرنج', tagline: 'حرّك بهدوء، واحسم بكش مات', bots: true,
  variants: [{ id: 'classic', name: 'كلاسيك', players: [2] }],
  setup: (_n, _v, rng) => { const fen = new Chess().fen(); return { fen, sans: [], seen: { [key(fen)]: 1 }, white: rng() < 0.5 ? 0 : 1, last: null, check: false, over: '', winner: -1, resigned: false }; },
  actors: (s) => (s.over ? [] : [turnSeat(s)]),
  apply(s, seat, a) {
    if ('k' in a && a.k === 'resign') { s.over = 'انسحاب'; s.winner = 1 - seat; s.resigned = true; return s; }
    const c = new Chess(s.fen), m = a as { from: string; to: string; promotion?: string };
    must(typeof m.from === 'string' && typeof m.to === 'string', 'نقلة غير صحيحة');
    let r; try { r = c.move({ from: m.from, to: m.to, promotion: ['q', 'r', 'b', 'n'].includes(m.promotion ?? '') ? m.promotion! : 'q' }); } catch { r = null; }
    must(r, 'نقلة غير قانونية');
    s.fen = c.fen(); s.sans.push(r.san); s.last = { from: r.from, to: r.to }; s.check = c.isCheck();
    const k = key(s.fen); s.seen[k] = (s.seen[k] ?? 0) + 1;
    if (c.isCheckmate()) { s.over = 'كش مات'; s.winner = seat; }
    else if (c.isStalemate()) s.over = 'تعادل، لا توجد نقلة';
    else if (c.isInsufficientMaterial()) s.over = 'تعادل، القطع لا تكفي للحسم';
    else if (s.seen[k]! >= 3) s.over = 'تعادل بتكرار الوضع ثلاث مرات';
    else if (Number(s.fen.split(' ')[4]) >= 100) s.over = 'تعادل بقاعدة الخمسين نقلة';
    return s;
  },
  view(s, seat) {
    const legal: Record<string, string[]> = {};
    if (!s.over && seat === turnSeat(s)) for (const m of new Chess(s.fen).moves({ verbose: true })) (legal[m.from] ??= []).includes(m.to) || legal[m.from]!.push(m.to);
    return { ...s, seen: undefined, legal };
  },
  bot(s, _seat, rng) {
    const c = new Chess(s.fen), root = c.moves({ verbose: true }); let best = -1e9, bm = root[0]!;
    for (const m of root) {
      const n = new Chess(m.after); let v: number;
      if (n.isCheckmate()) v = 1e6; else if (n.isStalemate()) v = -300;
      else v = -search(n, 1, -1e9, 1e9) + rng() * 18 - (s.seen[key(m.after)] ?? 0) * 40;
      if (v > best) { best = v; bm = m; }
    }
    return { from: bm.from, to: bm.to, promotion: bm.promotion };
  },
  result: (s) => (!s.over ? null : s.winner < 0 ? { winners: [], draw: true, reason: s.over } : { winners: [s.winner], reason: s.over }),
  turnMs: () => 90_000,
};
