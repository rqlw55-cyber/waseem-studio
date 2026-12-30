import { isInt, isNum, must, type Engine } from './types';
import { isSurface, type Surface } from '../shared/tennis/config';
import { MODES, fresh, type Mode, type Score } from '../shared/tennis/rules';
import type { Over, Stats } from '../shared/tennis/match';
/** محرك خفيف: الصالة تعرف منه الوضع والنتيجة فقط. اللعب نفسه في src/shared/tennis ومباراته تعمل خارج نبض الصالة. */
export interface TennisState { mode: Mode; surface: Surface; /** معرّف المباراة الحية */ id: string; seed: number; /** مفتاح توقيع التذاكر، لا يخرج من الخادم */ key: string; /** مقعد الكمبيوتر أو -1 */ bot: number; score: Score; over: Over | null }
const A = 'abcdefghjkmnpqrstuvwxyz23456789', stat = (s: any): s is Stats => !!s && ['aces', 'winners', 'errors', 'doubles', 'points'].every((k) => isInt(s[k], 0, 999)) && isInt(s.fast, 0, 230) && Array.isArray(s.first) && s.first.length === 2 && isInt(s.first[0], 0, 999) && isInt(s.first[1], 0, 999);
/** نتيجة مجموعة منتهية فعلًا حسب قواعد الوضع؟ */
export function finished(mode: Mode, g: unknown, w: number): g is [number, number] { if (!Array.isArray(g) || g.length !== 2 || !isInt(g[0], 0, 7) || !isInt(g[1], 0, 7)) return false; const M = MODES[mode], a = g[w] as number, b = g[1 - w] as number; if (mode === 'short') return a === 1 && b === 0; return (a === M.games && a - b >= 2) || (a === M.games && b === M.tieAt && M.tieAt < M.games) || (mode === 'full' && a === 7 && (b === 5 || b === 6)); }
export const tennis: Engine<TennisState, any> = {
  id: 'tennis', name: 'تنس فاخر', tagline: 'اسحب، صوّب، واكسب النقطة', bots: true, realtime: true,
  variants: (Object.keys(MODES) as Mode[]).map((id) => ({ id, name: MODES[id].name, players: [2], hint: MODES[id].hint })),
  setup(_n, variant, rng) { const mode = (variant in MODES ? variant : 'quick') as Mode, seed = Math.floor(rng() * 4294967296); return { mode, surface: 'night', id: Array.from({ length: 16 }, () => A[Math.floor(rng() * A.length)]).join(''), seed, key: '', bot: -1, score: fresh(mode, seed & 1), over: null }; },
  actors: (s) => (s.over ? [] : [0, 1]),
  /** ضد الكمبيوتر فقط يبلّغ الجوال بالنهاية، وبدون نقاط ترتيب. ضد لاعب حقيقي النتيجة من خادم المباراة وحده. */
  apply(s, seat, a) {
    must(!s.over, 'انتهت المباراة'); must(a.k === 'end' && s.bot >= 0 && seat !== s.bot, 'النتيجة من خادم المباراة فقط'); must(isInt(a.winner, 0, 1), 'نتيجة غير صحيحة'); must(finished(s.mode, a.games, a.winner), 'نتيجة غير مكتملة'); must(isNum(a.played, 0, 2000), 'نتيجة غير صحيحة'); const st = a.stats; must(Array.isArray(st) && st.length === 2 && stat(st[0]) && stat(st[1]), 'إحصاءات غير صحيحة');
    s.score = { ...s.score, games: [a.games[0], a.games[1]], pts: [0, 0], winner: a.winner, played: a.played }; s.over = { t: 'over', winner: a.winner, why: 'score', score: s.score, stats: [st[0], st[1]] }; return s;
  },
  view: (s) => ({ mode: s.mode, surface: s.surface, id: s.id, seed: s.bot >= 0 ? s.seed : 0, bot: s.bot, score: s.score, over: s.over }),
  bot: () => ({ k: 'none' }),
  result(s) { const o = s.over; if (!o) return null; if (o.winner < 0) return { winners: [], reason: 'انقطع اللاعبان', draw: true }; const g = o.score.games; return { winners: [o.winner], reason: o.why === 'left' ? 'انسحاب الخصم' : s.mode === 'short' ? 'انتهى الشوط الفاصل' : `انتهت المجموعة ${Math.max(g[0], g[1])} - ${Math.min(g[0], g[1])}`, scores: [g[0], g[1]] }; },
  turnMs: () => 3_600_000,
};
export { isSurface };
