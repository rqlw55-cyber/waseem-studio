/** نظام نقاط التنس: دوال نقية فوق حالة صغيرة. */
export type Mode = 'quick' | 'short' | 'full';
export const MODES: Record<Mode, { name: string; games: number; tieAt: number; hint: string }> = { quick: { name: 'سريعة', games: 4, tieAt: 3, hint: 'مجموعة من 4 أشواط، وكسر تعادل عند 3-3' }, short: { name: 'قصيرة', games: 1, tieAt: 0, hint: 'شوط فاصل واحد إلى 7 نقاط' }, full: { name: 'كاملة', games: 6, tieAt: 6, hint: 'مجموعة كاملة من 6 أشواط' } };
export interface Score { mode: Mode; pts: [number, number]; games: [number, number]; tie: boolean; /** من يرسل الشوط (أو أول من أرسل في كسر التعادل) */ first: number; winner: number; /** مجموع النقاط الملعوبة */ played: number }
export const fresh = (mode: Mode, first: number): Score => ({ mode, pts: [0, 0], games: [0, 0], tie: MODES[mode].tieAt === 0, first, winner: -1, played: 0 });
const total = (s: Score) => s.pts[0] + s.pts[1];
export const serverOf = (s: Score) => (s.tie ? (s.first + Math.floor((total(s) + 1) / 2)) % 2 : s.first);
/** 0 = جهة التعادل (يمين المرسل)، 1 = جهة الأفضلية. */
export const courtOf = (s: Score) => total(s) % 2;
/** جهة المقعد 0 من الملعب: 1 أو −1. تتبدل بعد كل شوط فردي، وكل 6 نقاط في كسر التعادل. */
export function sideOf(s: Score, seat: number) { const g = s.games[0] + s.games[1], flips = Math.floor((g + 1) / 2) + (s.tie ? Math.floor(total(s) / 6) : 0), a = flips % 2 ? -1 : 1; return seat === 0 ? a : -a; }
export function point(s0: Score, w: number): { s: Score; game: boolean; set: boolean; swap: boolean } {
  const s: Score = { ...s0, pts: [...s0.pts], games: [...s0.games], played: s0.played + 1 }, l = 1 - w, was = sideOf(s0, 0); s.pts[w]!++; let game = false, set = false; const M = MODES[s.mode];
  if (s.pts[w]! >= (s.tie ? 7 : 4) && s.pts[w]! - s.pts[l]! >= 2) {
    game = true; const tie = s.tie; s.games[w]!++; s.pts = [0, 0]; s.first = 1 - s.first; const a = s.games[w]!, b = s.games[l]!;
    if (tie || (a >= M.games && a - b >= 2) || (a >= M.games && M.tieAt < M.games && a > M.tieAt)) { set = true; s.winner = w; } else if (a === M.tieAt && b === M.tieAt) s.tie = true;
  }
  return { s, game, set, swap: !set && sideOf(s, 0) !== was };
}
const LAB = ['0', '15', '30', '40'];
export function label(s: Score, i: number): string { const a = s.pts[i]!, b = s.pts[1 - i]!; if (s.tie) return String(a); if (a >= 3 && b >= 3) return a === b ? 'تعادل' : a > b ? 'أفضلية' : '40'; return LAB[a]!; }
/** هل النقطة القادمة قد تنهي الشوط أو المباراة؟ */
export function stake(s: Score): { kind: '' | 'game' | 'match'; seat: number } { for (const w of [0, 1]) { const n = point(s, w); if (n.set) return { kind: 'match', seat: w }; } for (const w of [0, 1]) if (point(s, w).game) return { kind: 'game', seat: w }; return { kind: '', seat: -1 }; }
