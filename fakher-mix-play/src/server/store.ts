export const KINDS = ['settings', 'admins', 'branches', 'tables', 'visits', 'players', 'rooms', 'matches', 'reports', 'bans', 'tournaments', 'audit'] as const;
export type Kind = (typeof KINDS)[number];
export interface Store { load(kind: Kind, since?: number): Promise<any[]>; put(kind: Kind, id: string, data: any): Promise<void>; del(kind: Kind, id: string): Promise<void>; close?(): Promise<void> }

/** للاختبارات: يحاكي قرصًا يبقى بعد إعادة التشغيل. */
export class MemoryStore implements Store {
  data = new Map<Kind, Map<string, string>>(KINDS.map((k) => [k, new Map()]));
  async load(k: Kind) { return [...this.data.get(k)!.values()].map((v) => JSON.parse(v)); }
  async put(k: Kind, id: string, d: any) { this.data.get(k)!.set(id, JSON.stringify(d)); }
  async del(k: Kind, id: string) { this.data.get(k)!.delete(id); }
}
