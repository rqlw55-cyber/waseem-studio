import type { Engine } from './types';
import { baloot } from './baloot'; import { jackaroo } from './jackaroo'; import { ludo } from './ludo'; import { domino } from './domino';
import { pool } from './pool'; import { carrom } from './carrom'; import { connect4, xo } from './grid'; import { chess } from './chess';
import { backgammon } from './backgammon'; import { lamma } from './lamma'; import { memory } from './memory'; import { trivia } from './trivia';
import { draw } from './draw'; import { mafia } from './mafia'; import { tennis } from './tennis';

/** لإضافة لعبة: أنشئ محركًا يحقق Engine، أضفه هنا، وأضف شاشته في client/games/index.tsx. */
export const ENGINES: Engine[] = [baloot, jackaroo, ludo, domino, pool, carrom, tennis, connect4, xo, chess, backgammon, lamma, draw, trivia, memory, mafia];
export const engineOf = (id: string): Engine | undefined => ENGINES.find((e) => e.id === id);
export const playersOf = (e: Engine) => { const p = e.variants.flatMap((v) => v.players); return [Math.min(...p), Math.max(...p)] as const; };
