import { lazy, Suspense, type FC } from 'react';
import type { GameUI, P } from './types';
import { can3d, use3d } from '../three/support';
import { Connect4, Draw, Lamma, Mafia, Memory, Trivia, Xo } from './simple';
import { Backgammon, ChessView, Domino, Jackaroo, Ludo } from './board';
import { Baloot } from './baloot';
import { Carrom, Pool, carInfo, poolInfo } from './cue';
/** ملفات ثلاثي الأبعاد لا تُحمَّل إلا عند فتح لعبة تحتاجها، والنسخة المسطحة بديل كامل. */
const cue = () => import('./Cue3d'), boards = () => import('./Boards3d'), court = () => import('../tennis/Tennis');
const DEEP: Record<string, () => Promise<unknown>> = { tennis: () => court().then((m) => m.warm()), pool: cue, carrom: cue, ludo: boards, jackaroo: boards, domino: boards, baloot: boards, connect4: boards, xo: boards, chess: boards, backgammon: boards };
const with3d = (Flat: FC<P>, load: () => Promise<FC<P>>): FC<P> => { const Deep = lazy(() => load().then((v) => ({ default: v }))); return (p) => (use3d() ? <Suspense fallback={<div className="g3wait" role="status">نجهّز الطاولة...</div>}><Deep {...p} /></Suspense> : <Flat {...p} />); };
/** تحميل مسبق عند فتح ورقة اللعبة، فيدخل اللاعب بدون انتظار. */
export const warm = (id: string) => { if (can3d()) void DEEP[id]?.().catch(() => {}); };
const Carrom3 = with3d(Carrom, () => cue().then((m) => m.Carrom3)), Pool3 = with3d(Pool, () => cue().then((m) => m.Pool3)), B = (k: 'Ludo3' | 'Jackaroo3' | 'Domino3' | 'Baloot3' | 'Four3' | 'Xo3' | 'Chess3' | 'Back3', F: FC<P>) => with3d(F, () => boards().then((m) => m[k]));
const cards = (n: number) => (n === 1 ? 'ورقة وحدة!' : `${n} أوراق`);
export const OWN_SEATS = new Set(['baloot', 'mafia', 'trivia']);
/** التنس لعبة حركة ثلاثية الأبعاد فقط: لا توجد نسخة مسطحة منها. */
const Tennis = lazy(() => court().then((m) => ({ default: m.Tennis }))), TennisView: FC<P> = (p) => (use3d() ? <Suspense fallback={<div className="g3wait" role="status">نجهّز الملعب...</div>}><Tennis {...p} /></Suspense> : <div className="g3wait" role="status">جهازك ما يدعم الرسم ثلاثي الأبعاد لهذي اللعبة. جرّب متصفح ثاني أو العب لعبة ثانية من الصالة.</div>);
export const GAMES: Record<string, GameUI> = {
  tennis: { View: TennisView },
  baloot: { View: B('Baloot3', Baloot) }, jackaroo: { View: B('Jackaroo3', Jackaroo), info: (r, i) => cards(r.state.counts[i]), total: 35_000 }, ludo: { View: B('Ludo3', Ludo), info: (r, i) => `وصل ${r.state.pos[i].filter((p: number) => p === 56).length} من 4` }, domino: { View: B('Domino3', Domino), info: (r, i) => `${r.state.counts[i]} قطع` },
  pool: { View: Pool3, info: (r, i) => poolInfo(r.state, i), total: 45_000 }, carrom: { View: Carrom3, info: (r, i) => carInfo(r.state, i), total: 40_000 }, connect4: { View: B('Four3', Connect4) }, xo: { View: B('Xo3', Xo) }, chess: { View: B('Chess3', ChessView), total: 90_000 }, backgammon: { View: B('Back3', Backgammon), info: (r, i) => `أخرج ${r.state.off[i]} من 15`, total: 40_000 },
  lamma: { View: Lamma, info: (r, i) => cards(r.state.counts[i]) }, draw: { View: Draw, info: (r, i) => `${r.state.score[i]} نقطة${r.state.drawer === i ? '، يرسم' : r.state.hits.includes(i) ? '، عرفها' : ''}`, total: 80_000 }, trivia: { View: Trivia, total: 15_000 }, memory: { View: Memory, info: (r, i) => `${r.state.score[i]} أزواج`, total: 20_000 }, mafia: { View: Mafia, total: 90_000 },
};
