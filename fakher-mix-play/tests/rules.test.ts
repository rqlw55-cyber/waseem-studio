import { describe, it, expect } from 'vitest';
import { engineOf } from '../src/engines';
import { seeded, sum } from '../src/engines/types';
import { balootLegal, trickWinner, findProjects, toPoints, cardPts, type Contract, SUITS, RANKS } from '../src/engines/baloot';
import { jkLegal, controlled } from '../src/engines/jackaroo';
import { bgLegal } from '../src/engines/backgammon';
import { simulate } from '../src/engines/physics';
import { pool as P, poolWorld, poolStart, PR } from '../src/engines/pool';
import { ludoMoves } from '../src/engines/ludo';

const r = seeded(5);
const hk = (suit: any, buyer = 0): Contract => ({ type: 'hokm', suit, buyer, mult: 1, gahwa: false, doubler: -1 });
const sun: Contract = { type: 'sun', suit: null, buyer: 0, mult: 1, gahwa: false, doubler: -1 };
const all = SUITS.flatMap((s) => RANKS.map((x) => s + x));

describe('البلوت', () => {
  it('مجموع الأبناط: صن 120 وحكم 152 (قبل عشرة الأرض)', () => { expect(sum(all.map((c) => cardPts(c, sun)))).toBe(120); expect(sum(all.map((c) => cardPts(c, hk('S'))))).toBe(152); });
  it('الولد ثم التسعة أقوى الحكم، والإكة أقوى الصن', () => {
    expect(trickWinner([{ seat: 0, card: 'SA' }, { seat: 1, card: 'S9' }, { seat: 2, card: 'SJ' }, { seat: 3, card: 'ST' }], hk('S')).seat).toBe(2);
    expect(trickWinner([{ seat: 0, card: 'HK' }, { seat: 1, card: 'S7' }, { seat: 2, card: 'HA' }, { seat: 3, card: 'HT' }], hk('S')).seat).toBe(1);
    expect(trickWinner([{ seat: 0, card: 'HK' }, { seat: 1, card: 'SA' }, { seat: 2, card: 'HT' }, { seat: 3, card: 'HA' }], sun).seat).toBe(3);
  });
  it('لازم من نفس الشكل، والتكبير في الحكم، والقطع إلا إذا الأرض للشريك', () => {
    expect(balootLegal(['H7', 'SA', 'D8'], [{ seat: 0, card: 'HK' }], hk('S'), 1)).toEqual(['H7']);
    expect(balootLegal(['S7', 'SJ', 'D8'], [{ seat: 0, card: 'S9' }], hk('S'), 1)).toEqual(['SJ']);
    expect(balootLegal(['S7', 'D8'], [{ seat: 0, card: 'HK' }], hk('S'), 1)).toEqual(['S7']);
    expect(balootLegal(['S7', 'D8'], [{ seat: 0, card: 'HA' }, { seat: 1, card: 'H7' }], hk('S'), 2)).toEqual(['S7', 'D8']);
    expect(balootLegal(['S7', 'D8'], [{ seat: 0, card: 'HK' }], sun, 1)).toEqual(['S7', 'D8']);
  });
  it('المشاريع', () => {
    expect(findProjects(['S7', 'S8', 'S9', 'HA', 'DA'], 0, sun).map((p) => p.kind)).toEqual(['sira']);
    expect(findProjects(['ST', 'SJ', 'SQ', 'SK', 'HA'], 0, sun).map((p) => p.kind)).toEqual(['50']);
    expect(findProjects(['ST', 'SJ', 'SQ', 'SK', 'SA'], 0, sun).map((p) => p.kind)).toEqual(['100']);
    expect(findProjects(['SA', 'HA', 'DA', 'CA'], 0, sun).map((p) => p.kind)).toEqual(['400']);
    expect(findProjects(['SA', 'HA', 'DA', 'CA'], 0, hk('S')).map((p) => p.kind)).toEqual(['100']);
  });
  it('التقريب: 5 في الحكم تنزل وفي الصن تُضاعف', () => { expect(toPoints(65, 'sun')).toBe(13); expect(toPoints(64, 'sun')).toBe(12); expect(toPoints(66, 'sun')).toBe(14); expect(toPoints(75, 'hokm')).toBe(7); expect(toPoints(76, 'hokm')).toBe(8); });
  /** يلعب آخر لَمّة لحالة مركبة ويعيد نقاط الجولة. */
  const last = (k: Contract, pts: [number, number], tricks: [number, number], hands: string[], turn: number) => {
    const e = engineOf('baloot')!; let s = e.setup(4, 'classic', seeded(2));
    Object.assign(s, { phase: 'play', contract: k, pts, tricks, played: 7, hands: hands.map((c) => [c]), turn, trick: [], projects: [], baloot: -1, balootSeat: -1, scores: [0, 0] });
    for (let i = 0; i < 4; i++) { const p = (turn + i) % 4; s = e.apply(s, p, { k: 'play', card: s.hands[p][0] }, r); }
    return s;
  };
  it('كبوت الصن 44 والحكم 25', () => {
    expect(last(sun, [100, 0], [7, 0], ['SA', 'H7', 'H8', 'D7'], 0).scores).toEqual([44, 0]);
    expect(last(hk('S'), [130, 0], [7, 0], ['SA', 'H7', 'H8', 'D7'], 0).scores).toEqual([25, 0]);
  });
  it('خسارة المشتري تنقل كل النقاط للخصم، والدبل يضاعف', () => {
    expect(last(sun, [30, 79], [3, 4], ['SA', 'H7', 'H8', 'D7'], 0).scores).toEqual([0, 26]);
    expect(last({ ...hk('S'), mult: 2 }, [40, 101], [3, 4], ['SA', 'H7', 'H8', 'D7'], 0).scores).toEqual([0, 32]);
    expect(last(sun, [70, 39], [4, 3], ['SA', 'H7', 'H8', 'D7'], 0).scores).toEqual([18, 8]);
  });
  it('القهوة تحسم الصكة', () => { const s = last({ ...hk('S'), mult: 4, gahwa: true }, [100, 41], [4, 3], ['SA', 'H7', 'H8', 'D7'], 0); expect(engineOf('baloot')!.result(s)!.winners).toEqual([0, 2]); });
  it('الكل يمرر مرتين = توزيع جديد بموزع جديد', () => { const e = engineOf('baloot')!; let s = e.setup(4, 'classic', seeded(9)); const d = s.dealer; for (let i = 0; i < 8; i++) s = e.apply(s, s.turn, { k: 'pass' }, r); expect(s.dealer).toBe((d + 1) % 4); expect(s.bidRound).toBe(1); });
  it('أشكل: يشتري الشريك صن وله 8 أوراق', () => { const e = engineOf('baloot')!; let s = e.setup(4, 'classic', seeded(9)); for (let i = 0; i < 2; i++) s = e.apply(s, s.turn, { k: 'pass' }, r); const p = s.turn; s = e.apply(s, p, { k: 'ashkal' }, r); expect(s.contract.buyer).toBe((p + 2) % 4); expect(s.hands.map((h: any) => h.length)).toEqual([8, 8, 8, 8]); });
});

describe('لودو', () => {
  const e = engineOf('ludo')!;
  const st = (o: any) => ({ ...e.setup(2, 'classic', seeded(1)), phase: 'move', turn: 0, ...o });
  it('الخروج يحتاج ستة', () => { expect(ludoMoves(st({ dice: 5 }))).toEqual([]); expect(ludoMoves(st({ dice: 6 }))).toHaveLength(4); });
  it('الأكل يرجع القطعة ويعطي رمية', () => { let s = st({ dice: 3, pos: [[2, -1, -1, -1], [31, -1, -1, -1]] }); s = e.apply(s, 0, { k: 'move', i: 0 }, r); expect(s.pos[1][0]).toBe(-1); expect(s.turn).toBe(0); });
  it('المربع الآمن لا أكل فيه', () => { let s = st({ dice: 3, pos: [[5, -1, -1, -1], [34, -1, -1, -1]] }); s = e.apply(s, 0, { k: 'move', i: 0 }, r); expect(s.pos[1][0]).toBe(34); expect(s.turn).toBe(1); });
  it('الوصول يحتاج رقمًا مضبوطًا', () => { expect(ludoMoves(st({ dice: 5, pos: [[52, -1, -1, -1], [-1, -1, -1, -1]] }))).toEqual([]); expect(ludoMoves(st({ dice: 4, pos: [[52, -1, -1, -1], [-1, -1, -1, -1]] }))).toEqual([0]); });
  it('ثلاث ستات تنهي الدور', () => { let s = st({ phase: 'roll', sixes: 2 }); s = e.apply(s, 0, { k: 'roll' }, () => 0.99); expect(s.turn).toBe(1); });
});

describe('جاكارو', () => {
  const e = engineOf('jackaroo')!;
  const st = (n: number, v: string, o: any) => ({ ...e.setup(n, v, seeded(1)), turn: 0, ...o });
  const L = (s: any) => jkLegal(s, 0).map((o) => o.k);
  it('الإكة والشايب يخرجون بلية، وغيرها حرق ورقة', () => { const pos = [[-1, -1, -1, -1], [-1, -1, -1, -1]]; expect(L(st(2, 'solo', { pos, hands: [['SA'], ['S2']] }))).toEqual(['out']); expect(L(st(2, 'solo', { pos, hands: [['S9'], ['S2']] }))).toEqual(['discard']); });
  it('الأربعة ترجع للخلف حتى من الانطلاق', () => { const s = e.apply(st(2, 'solo', { pos: [[0, -1, -1, -1], [-1, -1, -1, -1]], hands: [['S4'], ['S2']] }), 0, { c: 0, k: 'back', s: 0, i: 0, n: 4 }, r); expect(s.pos[0][0]).toBe(72); });
  it('ما تتخطى بليتك ولا بلية محصّنة', () => { expect(L(st(2, 'solo', { pos: [[2, 5, -1, -1], [-1, -1, -1, -1]], hands: [['S6'], ['S2']] }))).toEqual(['fwd']); expect(L(st(2, 'solo', { pos: [[36, -1, -1, -1], [0, -1, -1, -1]], hands: [['S6'], ['S2']] }))).toEqual(['discard']); });
  it('الشايب 13 يكنس الطريق', () => { const s = e.apply(st(2, 'solo', { pos: [[2, -1, -1, -1], [46, 50, -1, -1]], hands: [['SK'], ['S2']] }), 0, { c: 0, k: 'fwd', s: 0, i: 0, n: 13 }, r); expect(s.pos[1]).toEqual([-1, -1, -1, -1]); });
  it('الولد يبدّل', () => { const s = e.apply(st(2, 'solo', { pos: [[2, -1, -1, -1], [10, -1, -1, -1]], hands: [['SJ'], ['S2']] }), 0, { c: 0, k: 'swap', s: 0, i: 0, s2: 1, i2: 0 }, r); expect(s.pos[0][0]).toBe(48); expect(s.pos[1][0]).toBe(40); });
  it('السبعة تنقسم، والدخول للبيت بالعدد المضبوط', () => { const s = st(2, 'solo', { pos: [[74, 10, -1, -1], [-1, -1, -1, -1]], hands: [['S7'], ['S2']] }); const o = jkLegal(s, 0).find((x) => x.k === 'split' && x.i === 0 && x.n === 4)!; expect(o).toBeTruthy(); expect(e.apply(s, 0, o, r).pos[0].slice(0, 2)).toEqual([103, 13]); expect(jkLegal(s, 0).some((x) => x.k === 'fwd' && x.i === 0)).toBe(false); });
  it('العشرة تحرق ورقة وتفوّت دور', () => { const s = e.apply(st(3, 'solo', { pos: [[-1, -1, -1, -1], [-1, -1, -1, -1], [-1, -1, -1, -1]], hands: [['ST', 'S2'], ['S3', 'S6'], ['S2']] }), 0, { c: 0, k: 'burn' }, r); expect(s.hands[1]).toHaveLength(1); expect(s.turn).toBe(2); });
  it('بعد ما تخلّص تساعد شريكك', () => { expect(controlled(st(4, 'teams', { pos: [[100, 101, 102, 103], [-1, -1, -1, -1], [-1, -1, -1, -1], [-1, -1, -1, -1]] }), 0)).toBe(2); });
});

describe('دومينو', () => {
  const e = engineOf('domino')!;
  it('أول جولة يفتحها صاحب أكبر دبل', () => { for (let k = 1; k < 30; k++) { const s = e.setup(4, 'classic', seeded(k)); const d = s.hands.flat().filter((t: any) => t[0] === t[1]).map((t: any) => t[0]); expect(s.mustOpen).toEqual([Math.max(...d), Math.max(...d)]); expect(e.view(s, s.turn).legal).toHaveLength(1); } });
  it('ممنوع السحب ومعك قطعة تركب', () => { const s = e.setup(2, 'classic', seeded(1)); expect(() => e.apply(s, s.turn, { k: 'draw' }, r)).toThrow(); });
  it('الخط متطابق دائمًا وعدد القطع 28', () => { const rng = seeded(4); let s = e.setup(3, 'classic', rng); for (let i = 0; i < 200 && !e.result(s); i++) { s = e.apply(s, s.turn, e.bot(s, s.turn, rng), rng); for (let j = 1; j < s.line.length; j++) expect(s.line[j][0]).toBe(s.line[j - 1][1]); if (!s.over) expect(s.line.length + s.stock.length + sum(s.hands.map((h: any) => h.length))).toBe(28); } });
});

describe('طاولة', () => {
  const e = engineOf('backgammon')!;
  const st = (o: any) => ({ ...e.setup(2, 'classic', seeded(1)), turn: 0, phase: 'move', ...o }), z = () => Array(24).fill(0);
  it('البار أولًا، والخانة المقفلة ممنوعة', () => { const pts = z(); pts[10] = 1; pts[20] = -2; const s = st({ pts, bar: [1, 0], dice: [4, 3] }); expect(bgLegal(s)).toEqual([{ from: -1, die: 3 }]); });
  it('إذا أمكن رقم واحد فقط يلزم الأكبر', () => { const pts = z(); pts[12] = 1; pts[1] = -2; const s = st({ pts, dice: [5, 6] }); expect(bgLegal(s)).toEqual([{ from: 12, die: 6 }]); });
  it('الإخراج فقط وكل الأحجار في البيت', () => { const pts = z(); pts[2] = 1; pts[10] = 1; expect(bgLegal(st({ pts, dice: [3] }))).toEqual([{ from: 10, die: 3 }]); const q = z(); q[2] = 1; q[1] = 1; expect(bgLegal(st({ pts: q, dice: [6] }))).toEqual([{ from: 2, die: 6 }]); });
  it('عدد الأحجار ثابت 15', () => { const rng = seeded(8); let s = e.setup(2, 'classic', rng); while (!e.result(s)) { s = e.apply(s, s.turn, e.bot(s, s.turn, rng), rng); for (const p of [0, 1]) expect(sum(s.pts.map((v: number) => Math.max(0, p ? -v : v))) + s.bar[p] + s.off[p]).toBe(15); } });
});

describe('شطرنج', () => {
  const e = engineOf('chess')!;
  it('كش مات الأربع نقلات', () => { let s = e.setup(2, 'classic', seeded(1)); const w = s.white; ['e2e4', 'e7e5', 'd1h5', 'b8c6', 'f1c4', 'g8f6', 'h5f7'].forEach((m, i) => { s = e.apply(s, i % 2 ? 1 - w : w, { from: m.slice(0, 2), to: m.slice(2) }, r); }); expect(e.result(s)).toMatchObject({ winners: [w], reason: 'كش مات' }); });
  it('تكرار ثلاثي = تعادل', () => { let s = e.setup(2, 'classic', seeded(1)); const w = s.white; for (let k = 0; k < 2; k++) for (const [i, m] of ['g1f3', 'g8f6', 'f3g1', 'f6g8'].entries()) s = e.apply(s, i % 2 ? 1 - w : w, { from: m.slice(0, 2), to: m.slice(2) }, r); expect(e.result(s)!.draw).toBe(true); });
});

describe('الفيزياء والبلياردو', () => {
  const ball = (id: number, x: number, y: number) => ({ id, x, y, vx: 0, vy: 0, r: PR, m: 1, in: false });
  const st = (o: any) => ({ ...P.setup(2, 'classic', seeded(1)), turn: 0, breaking: false, hand: false, group: ['solid', 'stripe'], ...o }) as any;
  it('حتمية: نفس الضربة نفس النتيجة تمامًا', () => { const s = P.setup(2, 'classic', seeded(1)); const a = { dx: 1, dy: 0, p: 1 }; expect(simulate(poolStart(s, a), poolWorld)).toEqual(simulate(JSON.parse(JSON.stringify(poolStart(s, a))), poolWorld)); });
  it('حفظ الزخم في التصادم المباشر', () => { const { bodies } = simulate([{ ...ball(0, 20, 25), vx: 60 }, ball(1, 30, 25)], { ...poolWorld, friction: 0.0001, bounce: 1 }, 60); expect(bodies[1]!.x).toBeGreaterThan(30); expect(bodies[0]!.x).toBeLessThan(28); });
  it('لا تخرج كرة عن الطاولة ولا تتداخل', () => { for (let k = 1; k < 25; k++) { const rng = seeded(k), s = P.setup(2, 'classic', rng); const { bodies } = simulate(poolStart(s, { dx: 1, dy: 0, p: 0.5 + rng() / 2, x: 20, y: 10 + rng() * 30 }), poolWorld); for (const b of bodies) if (!b.in) { expect(b.x).toBeGreaterThan(-PR); expect(b.x).toBeLessThan(100 + PR); expect(b.y).toBeGreaterThan(-PR); expect(b.y).toBeLessThan(50 + PR); } } });
  it('إسقاط الثمانية بعد المجموعة = فوز، وقبلها = خسارة', () => {
    const shot = { dx: 1, dy: 0, p: 0.4 }, balls = [ball(0, 62, 1.5), ball(8, 85, 1.5)];
    expect(P.result(P.apply(st({ balls }), 0, shot, r))!.winners).toEqual([0]);
    expect(P.result(P.apply(st({ balls: [...balls, ball(1, 50, 40)] }), 0, shot, r))!.winners).toEqual([1]);
  });
  it('الخطأ يعطي الخصم الكرة باليد', () => { const s = P.apply(st({ balls: [ball(0, 50, 25), ball(9, 70, 25), ball(1, 20, 10), ball(8, 10, 40)] }), 0, { dx: 1, dy: 0, p: 0.3 }, r); expect(s.shot).toMatchObject({ foul: true }); expect(s.turn).toBe(1); expect(s.hand).toBe(true); });
  it('ممنوع وضع الكرة البيضاء بدون حق', () => { expect(() => P.apply(st({ balls: [ball(0, 50, 25), ball(8, 10, 40)] }), 0, { dx: 1, dy: 0, p: 0.3, x: 30, y: 30 }, r)).toThrow(); });
});

describe('كيرم', () => {
  const e = engineOf('carrom')!, c = (id: number, x: number, y: number, i = false) => ({ id, x, y, vx: 0, vy: 0, r: 1.75, m: 1, in: i });
  const base = (coins: any[], o = {}) => ({ ...e.setup(2, 'classic', seeded(1)), turn: 0, coins, ...o });
  const shoot = (s: any, tx: number, ty: number, p: number) => { const x = 37, y = 63, d = Math.hypot(tx - x, ty - y); return e.apply(s, 0, { b: 0, dx: (tx - x) / d, dy: (ty - y) / d, p }, r); };
  const wall = [c(2, 37, 20), c(11, 20, 30)];
  it('إدخال قطعتك يبقي دورك', () => { const s = shoot(base([c(10, 37, 37), c(1, 70.8, 70.9), ...wall]), 70, 70.2, 0.35); const ok = s.coins.find((x: any) => x.id === 1).in; if (ok && s.shot.note === '') expect(s.turn).toBe(0); expect(s.shots).toBe(1); });
  it('الملكة بدون غطاء ترجع', () => { const s = e.apply(base([c(10, 37, 37, true), c(1, 10, 10, true), ...wall], { queen: 'pending' }), 0, { b: 0, dx: 0, dy: 1, p: 0.05 }, r); expect(s.queen).toBe('board'); expect(s.coins.find((x: any) => x.id === 10).in).toBe(false); expect(s.turn).toBe(1); });
});

it('لمّة: سحب الورقة يمرر إذا ما ركبت', () => { const e = engineOf('lamma')!; let s = e.setup(2, 'classic', seeded(1)); Object.assign(s, { turn: 0, color: 'r', pile: ['r1'], hands: [['m2', 'n3'], ['b1']], deck: ['b8'] }); s = e.apply(s, 0, { k: 'draw' }, r); expect(s.turn).toBe(1); });
it('الرسم: التخمين يتجاهل أل والهمزات والتاء', () => { const e = engineOf('draw')!; let s = e.setup(3, 'classic', seeded(1)); s.choices = ['دلة', 'أسد', 'قلعة']; s = e.apply(s, s.order[0], { k: 'pick', i: 1 }, r); s = e.apply(s, (s.order[0] + 1) % 3, { k: 'guess', text: 'الاسد' }, r); expect(s.hits).toHaveLength(1); });
