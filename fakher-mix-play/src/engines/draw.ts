import { type Engine, type Rng, must, isInt, isNum, range, shuffle } from './types';

const WORDS = 'دلة،فنجان،نخلة،جمل،خيمة،صقر،قلعة،سيارة،طائرة،قارب،مظلة،نظارة،ساعة،مفتاح،كرة،دراجة،شمس،قمر،نجمة،سحابة،مطر،جبل،بحر،سمكة،قطة،أرنب،فيل،زرافة،أسد،ديك،فراشة،نحلة،سلحفاة،ثعبان،عنكبوت،وردة،شجرة،موز،تفاحة،بطيخ،عنب،ليمون،آيس كريم،بيتزا،برجر،شاورما،كيكة،بيضة،ملعقة،سكين،كوب،إبريق،ثلاجة،تلفزيون،جوال،كمبيوتر،كاميرا،مروحة،مكيف،لمبة،شمعة،كرسي،طاولة،سرير،باب،نافذة،مسجد،مدرسة،جسر،قطار،صاروخ،غواصة،إشارة مرور،مضرب،كأس،تاج،خاتم،شماغ،عقال،ثوب،حذاء،قبعة،شنطة،قلم،كتاب،مقص،مطرقة،منشار،بركان،جزيرة،كنز،خريطة،بوصلة،طبل،عود،بلياردو،نرد،شطرنج،هدية،بالون،روبوت،رجل ثلج'.split('،');
export type Stroke = { c: number; w: number; p: number[] };
interface S { n: number; order: number[]; at: number; phase: 'choose' | 'draw' | 'show' | 'end'; choices: string[]; word: string; strokes: Stroke[]; hits: number[]; log: { seat: number; text: string; ok: boolean }[]; score: number[]; used: string[] }
type A = { k: 'pick'; i: number } | ({ k: 'stroke' } & Stroke) | { k: 'clear' } | { k: 'undo' } | { k: 'guess'; text: string };
export const norm = (t: string) => t.replace(/[\u064B-\u0652\u0640]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/^ال/, '').replace(/[^\p{L}\p{N}]/gu, '').toLowerCase();
const drawer = (s: S) => s.order[s.at]!;
const offer = (s: S, rng: Rng) => { s.choices = shuffle(WORDS.filter((w) => !s.used.includes(w)), rng).slice(0, 3); s.phase = 'choose'; s.word = ''; s.strokes = []; s.hits = []; s.log = []; };
const start = (s: S, i: number) => { s.word = s.choices[i]!; s.used.push(s.word); s.phase = 'draw'; };

export const draw: Engine<S, A> = {
  id: 'draw', name: 'ارسم وخمّن', tagline: 'ارسم الكلمة وخلّ أصحابك يخمنون', bots: false,
  variants: [{ id: 'classic', name: 'كلاسيك', players: [2, 3, 4, 5, 6, 7, 8] }],
  setup(n, _v, rng) { const o = shuffle(range(n), rng); const s: S = { n, order: n <= 3 ? [...o, ...o] : o, at: 0, phase: 'choose', choices: [], word: '', strokes: [], hits: [], log: [], score: Array(n).fill(0), used: [] }; offer(s, rng); return s; },
  actors: (s) => (s.phase === 'choose' ? [drawer(s)] : s.phase === 'draw' ? range(s.n).filter((i) => !s.hits.includes(i)) : []),
  apply(s, seat, a) {
    const me = seat === drawer(s);
    if (a?.k === 'pick') { must(me && s.phase === 'choose' && isInt(a.i, 0, 2), 'اختر كلمة'); start(s, a.i); return s; }
    must(s.phase === 'draw', 'انتظر الجولة');
    if (a?.k === 'guess') {
      must(!me, 'الرسام ما يخمن'); must(typeof a.text === 'string' && a.text.trim().length > 0 && a.text.length <= 40, 'اكتب تخمينك');
      const ok = norm(a.text) === norm(s.word);
      s.log = [...s.log, { seat, text: ok ? '' : a.text.trim(), ok }].slice(-30);
      if (ok) { s.score[seat]! += Math.max(4, 12 - s.hits.length * 2); s.score[drawer(s)]! += 3; s.hits.push(seat); if (s.hits.length === s.n - 1) s.phase = 'show'; }
      return s;
    }
    must(me, 'الرسم للرسام فقط');
    if (a?.k === 'clear') { s.strokes = []; return s; }
    if (a?.k === 'undo') { s.strokes.pop(); return s; }
    must(a?.k === 'stroke' && isInt(a.c, 0, 7) && isNum(a.w, 1, 40) && Array.isArray(a.p) && a.p.length >= 2 && a.p.length <= 400 && a.p.length % 2 === 0 && a.p.every((v) => isInt(v, 0, 1000)), 'خط غير صحيح');
    must(s.strokes.length < 600, 'اللوحة ممتلئة'); s.strokes.push({ c: a.c, w: a.w, p: a.p }); return s;
  },
  isDelta: (a) => a?.k === 'stroke',
  timeout(s, rng) {
    if (s.phase === 'choose') start(s, 0); else if (s.phase === 'draw') s.phase = 'show';
    else if (s.at === s.order.length - 1) s.phase = 'end'; else { s.at++; offer(s, rng); }
    return s;
  },
  view: (s, seat) => ({ ...s, used: undefined, drawer: drawer(s), rounds: s.order.length, choices: seat === drawer(s) && s.phase === 'choose' ? s.choices : [], word: seat === drawer(s) || s.phase === 'show' || s.phase === 'end' || s.hits.includes(seat) ? s.word : '', mask: s.word.replace(/\S/g, '_') }),
  bot: (s, seat) => (s.phase === 'choose' ? { k: 'pick', i: 0 } : seat === drawer(s) ? { k: 'clear' } : { k: 'guess', text: s.word }),
  result(s) { if (s.phase !== 'end') return null; const m = Math.max(...s.score), w = range(s.n).filter((i) => s.score[i] === m); return { winners: w.length === s.n ? [] : w, draw: w.length === s.n, scores: s.score, reason: w.length === s.n ? 'تعادل' : 'أعلى نقاط' }; },
  turnMs: (s) => (s.phase === 'choose' ? 15_000 : s.phase === 'draw' ? 80_000 : 5_000),
};
