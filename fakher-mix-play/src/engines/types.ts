/** عقد موحّد لكل الألعاب: دوال نقية فوق حالة قابلة للتسلسل JSON. */
export type Rng = () => number;

export interface Variant { id: string; name: string; players: number[]; hint?: string }
export interface Result { winners: number[]; scores?: number[]; reason: string; draw?: boolean }

export interface Engine<S = any, A = any> {
  id: string;
  name: string;
  tagline: string;
  /** هل يمكن اللعب ضد الكمبيوتر؟ */
  bots: boolean;
  /** لعبة حركة لحظية: مباراتها تعمل خارج نبض الصالة، والصالة تستلم النتيجة فقط. */
  realtime?: boolean;
  variants: Variant[];
  setup(players: number, variant: string, rng: Rng): S;
  /** المقاعد التي يحق لها التصرف الآن. */
  actors(s: S): number[];
  /** يعدّل نسخة من الحالة أو يرمي RuleError. الغرفة تمرر نسخة دائمًا. */
  apply(s: S, seat: number, action: A, rng: Rng): S;
  /** ما يحق لهذا المقعد رؤيته فقط. -1 = مشاهد. */
  view(s: S, seat: number): any;
  bot(s: S, seat: number, rng: Rng): A;
  result(s: S): Result | null;
  /** وقت العرض قبل احتساب مهلة الدور التالي (حركة الكرات، كشف اللمّة...). */
  pause?(s: S): number;
  /** مهلة الدور بالمللي ثانية. */
  turnMs(s: S): number;
  /** عند انتهاء المهلة. الافتراضي: يلعب الكمبيوتر عن المتأخر. */
  timeout?(s: S, rng: Rng): S;
  /** حركة خفيفة تُبث كما هي بدل إعادة إرسال الحالة كاملة (الرسم). */
  isDelta?(a: A): boolean;
}

export class RuleError extends Error {}
export function must(cond: unknown, msg: string): asserts cond { if (!cond) throw new RuleError(msg); }
export const isInt = (v: unknown, lo: number, hi: number): v is number =>
  typeof v === 'number' && Number.isInteger(v) && v >= lo && v <= hi;
export const isNum = (v: unknown, lo: number, hi: number): v is number =>
  typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi;

export function shuffle<T>(a: T[], rng: Rng): T[] {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}
export const pick = <T,>(a: T[], rng: Rng): T => a[Math.floor(rng() * a.length)]!;
export const range = (n: number) => Array.from({ length: n }, (_, i) => i);
export const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);
export const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** مولّد عشوائي حتمي للاختبارات. */
export function seeded(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
