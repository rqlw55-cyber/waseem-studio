import type { FC } from 'react';
import type { RoomV } from '../net';
export interface P { r: RoomV; st: any; seat: number; my: boolean; act: (a: any) => void; onSeat: (i: number) => void }
export interface GameUI { View: FC<P>; info?: (r: RoomV, seat: number) => string; total?: number }
/** ألوان مقاعد اللعب، متباعدة سطوعًا وصبغةً لتُفرّق بسهولة. */
export const PC = ['#c81e4a', '#ffb02e', '#2bb8a0', '#6a4bc4'];
