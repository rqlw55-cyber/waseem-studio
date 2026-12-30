/** كل أرقام التنس القابلة للضبط في مكان واحد. الأطوال بالمتر، والسرعات في المحاكاة م/ث. */
export type Surface = 'hard' | 'clay' | 'grass' | 'night';
export const SURFACES: Record<Surface, { name: string; e: number; mu: number }> = {
  night: { name: 'فاخر الليلي', e: 0.76, mu: 0.55 }, hard: { name: 'صلب', e: 0.76, mu: 0.55 }, clay: { name: 'ترابي', e: 0.8, mu: 0.75 }, grass: { name: 'عشب', e: 0.7, mu: 0.4 },
};
export const isSurface = (v: unknown): v is Surface => typeof v === 'string' && Object.hasOwn(SURFACES, v);
export const HZ = 240, DT = 1 / HZ;
export const COURT = { half: 11.885, single: 4.115, double: 5.485, service: 6.4, post: 6.399, net: 0.914, netPost: 1.07 };
export const BALL = { m: 0.057, r: 0.0335, g: 9.81, rho: 1.2 };
export const PLAY = {
  /** قابلية اللعب: نبطّئ ساعة الكرة كلها بنسبة ثابتة، فيبقى شكل المسار كما هو تمامًا */ tempo: 0.82,
  reach: 1.6, high: 2.95, run: 6.5, accel: 9, brake: 12,
  /** المسافة الجانبية المريحة بين الجسم والكرة، وكم تكون الكرة قدّام الجسم */ side: 0.78, front: 0.42,
  /** زمن وصول المضرب بعد رفع الإصبع */ lead: 0.07, perfect: 0.06, good: 0.14, /** سحبة أبكر من اللحظة بأقل من هذا تُحسب مثالية */ snap: 0.2, /** بلا سحبة: كم ننتظر بعد اللحظة المثالية قبل ضربة الأمان */ auto: 0.16,
  /** مهلة وصول ضربة متأخرة بالشبكة قبل إعلان النقطة */ grace: 0.45, /** أقدم ضربة نقبلها ما دامت النقطة لم تُعلن (رسالة ضاعت وأعيد إرسالها) */ late: 0.9,
  /** صعوبة الضربة غير المثالية، وأثر الجري والمغامرة عليها، ومكافأة القوة للتوقيت المثالي */ goodU: 0.6, runU: 2, runP: 0.5, risk: 0.5, bonus: 0.2,
  /** تسخن الكرة كلما طال التبادل: من أي ضربة تبدأ، وكم تزيد الصعوبة والقوة كل ضربة، والحد الأعلى */ hotFrom: 3, hotU: 0.12, hotP: 0.05, /** أثرها على الضربة المثالية */ hotG: 0.5, hotMax: 20, /** ضربة الخصم المثالية تفاجئك: كم يتأخر تحرك لاعبك */ stun: 0.42, /** ومن الكمبيوتر أخف: لكل درجة صعوبة */ stunBot: 0.08, /** وتعب التبادل الطويل يؤخره قليلًا كل ضربة ساخنة */ tire: 0.04, tireBot: 0,
  toss: 0.78, /** ارتفاع يد الرمي، وارتفاع نقطة الإرسال */ hand: 1.7, serve: 2.78, serveClock: 20, between: 2.6, /** وقت إضافي للإعادة البطيئة وعرض خط الملعب */ show: 2.6, hawk: 1.6, away: 20, join: 60,
};
export type Shot = 'flat' | 'top' | 'slice' | 'lob' | 'drop' | 'volley' | 'smash' | 'serve' | 'kick' | 'sslice';
/** السرعة كم/س من أضعف إلى أقوى سحبة، دوران علوي (+) أو قطع (−) وجانبي بالراديان/ث، وهامش فوق الشبكة. */
export const SHOTS: Record<Shot, { v: [number, number]; top: number; side: number; clear: number; cap: number }> = {
  flat: { v: [92, 140], top: 70, side: 0, clear: 0.16, cap: 140 }, top: { v: [80, 126], top: 290, side: 0, clear: 0.45, cap: 135 }, slice: { v: [66, 102], top: -210, side: 40, clear: 0.14, cap: 110 },
  lob: { v: [46, 58], top: 90, side: 0, clear: 2.6, cap: 100 }, drop: { v: [38, 46], top: -190, side: 0, clear: 0.22, cap: 70 }, volley: { v: [62, 108], top: -40, side: 0, clear: 0.12, cap: 120 }, smash: { v: [120, 168], top: 50, side: 0, clear: 0.12, cap: 170 },
  serve: { v: [165, 210], top: 40, side: 20, clear: 0.05, cap: 210 }, kick: { v: [140, 172], top: 330, side: 90, clear: 0.3, cap: 180 }, sslice: { v: [150, 184], top: 60, side: 260, clear: 0.1, cap: 190 },
};
export const ACTIONS: Shot[] = ['flat', 'top', 'slice', 'lob', 'drop'], SERVES: Shot[] = ['serve', 'kick', 'sslice'];
export const SPIN_MAX = 420;
