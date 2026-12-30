import type { Result } from '../engines/types';
export interface Brand { name: string; logo: string; mark?: string; welcome: string; tagline: string; colors: { ground: string; surface: string; ink: string; accent: string; support: string }; displayFont: string }
import type { Surface } from '../shared/tennis/config';
export interface Settings { id: 'main'; secret: string; look?: number; preview: boolean; brand: Brand; hidden: string[]; sessionMinutes: number; branchChat: boolean; badWords: string[]; ads: { id: string; branchId: string; text: string; on: boolean }[]; /** أرضية التنس الافتراضية للمباريات بين اللاعبين */ tennisSurface?: Surface }
export interface Admin { id: string; username: string; hash: string; role: 'manager' | 'staff'; branchId: string | null; v: number }
export interface Branch { id: string; name: string; active: boolean; menuUrl: string; presence: 'code' | 'code_ip'; ips: string[] }
export interface Table { id: string; branchId: string; name: string; token: string; active: boolean }
export interface Visit { id: string; tableId: string; branchId: string; code: string; openedAt: number; expiresAt: number; closedAt: number; by: string; demo?: boolean }
export interface Player { id: string; uid: string; nick: string; avatar: number; visitId: string; tableId: string; branchId: string; createdAt: number; blocked: string[]; muteUntil: number }
export interface Seat { pid: string | null; nick: string; avatar: number; bot: boolean; tableId: string; uid: string }
export interface ChatMsg { id: string; pid: string; nick: string; avatar: number; text: string; at: number }
export interface Room { id: string; code: string; gameId: string; variant: string; branchId: string; hostId: string; visibility: 'private' | 'table' | 'branch'; tableId: string; seats: (Seat | null)[]; status: 'lobby' | 'playing' | 'ended'; state: any; seq: number; /** رقم الدور داخل المباراة */ turn?: number; deadline: number; phaseKey: string; botAt: number; result: Result | null; points: number[]; again: string[]; chat: ChatMsg[]; quick: boolean; tour: { id: string; r: number; m: number } | null; createdAt: number; startedAt: number; emptyAt: number }
export interface Match { id: string; gameId: string; branchId: string; at: number; ms: number; vsBot: boolean; players: { uid: string; nick: string; avatar: number; tableId: string; branchId: string; points: number; won: boolean }[] }
export interface Report { id: string; branchId: string; at: number; by: string; target: string; targetNick: string; targetUid: string; text: string; reason: string; status: 'open' | 'done' }
export interface Ban { id: string; uid: string; nick: string; branchId: string; until: number; by: string }
export interface TPlayer { pid: string; uid: string; nick: string; avatar: number; tableId: string; branchId: string }
export interface Tournament { id: string; name: string; gameId: string; branchId: string; branchIds: string[]; status: 'open' | 'running' | 'done' | 'cancelled'; players: TPlayer[]; rounds: { a: TPlayer | null; b: TPlayer | null; roomId: string; winner: string }[][]; size: number; createdAt: number }
