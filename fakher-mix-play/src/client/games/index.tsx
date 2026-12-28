import type { GameUI } from './types';
import { Connect4, Draw, Lamma, Mafia, Memory, Trivia, Xo } from './simple';
import { Backgammon, ChessView, Domino, Jackaroo, Ludo } from './board';
import { Baloot } from './baloot';
import { Carrom, Pool, carInfo, poolInfo } from './cue';
const cards = (n: number) => (n === 1 ? 'ورقة وحدة!' : `${n} أوراق`);
export const OWN_SEATS = new Set(['baloot', 'mafia', 'trivia']);
export const GAMES: Record<string, GameUI> = {
  baloot: { View: Baloot }, jackaroo: { View: Jackaroo, info: (r, i) => cards(r.state.counts[i]), total: 35_000 }, ludo: { View: Ludo, info: (r, i) => `وصل ${r.state.pos[i].filter((p: number) => p === 56).length} من 4` }, domino: { View: Domino, info: (r, i) => `${r.state.counts[i]} قطع` },
  pool: { View: Pool, info: (r, i) => poolInfo(r.state, i), total: 45_000 }, carrom: { View: Carrom, info: (r, i) => carInfo(r.state, i), total: 40_000 }, connect4: { View: Connect4 }, xo: { View: Xo }, chess: { View: ChessView, total: 90_000 }, backgammon: { View: Backgammon, info: (r, i) => `أخرج ${r.state.off[i]} من 15`, total: 40_000 },
  lamma: { View: Lamma, info: (r, i) => cards(r.state.counts[i]) }, draw: { View: Draw, info: (r, i) => `${r.state.score[i]} نقطة${r.state.drawer === i ? '، يرسم' : r.state.hits.includes(i) ? '، عرفها' : ''}`, total: 80_000 }, trivia: { View: Trivia, total: 15_000 }, memory: { View: Memory, info: (r, i) => `${r.state.score[i]} أزواج`, total: 20_000 }, mafia: { View: Mafia, total: 90_000 },
};
