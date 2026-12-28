import { describe, it, expect } from 'vitest';
import { ENGINES, engineOf } from '../src/engines';
import { seeded, RuleError } from '../src/engines/types';

describe('الخادم يرفض المدخلات العبثية', () => {
  const junk = [null, undefined, 5, 'x', {}, { k: 'move' }, { i: -1 }, { i: 1e9 }, { k: 'play', i: 99, end: 'L' }, { k: 'play', card: 'ZZ' }, { dx: NaN, dy: 0, p: 1 }, { dx: 1, dy: 1, p: 1, b: 0 }, { dx: 1, dy: 0, p: 99, b: 0 }, { k: 'target', t: 99 }, { c: 77 }, { from: 'a1' }];
  for (const e of ENGINES) it(e.id, () => {
    const v = e.variants[0]!, s = e.setup(v.players[0]!, v.id, seeded(1));
    for (const j of junk) { const c = structuredClone(s); expect(() => e.apply(c, e.actors(c)[0]!, j as any, seeded(1)), JSON.stringify(j)).toThrow(); }
  });
});
describe('إخفاء المعلومات عن الخصوم', () => {
  const has = (o: unknown, t: string) => JSON.stringify(o).includes(t);
  it('البلوت: لا تظهر أوراق الآخرين ولا بقية الشدة', () => {
    const e = engineOf('baloot')!, s = e.setup(4, 'classic', seeded(3)), v = JSON.stringify(e.view(s, 0));
    for (const c of [...s.hands[1], ...s.hands[2], ...s.hands[3], ...s.deck]) expect(v.includes(`"${c}"`)).toBe(false);
    expect(e.view(s, 0).hand).toEqual(s.hands[0]);
  });
  it('جاكارو ولمّة: لا أيدي ولا سحب', () => { for (const id of ['jackaroo', 'lamma']) { const e = engineOf(id)!, s = e.setup(2, e.variants[0]!.id, seeded(3)), v = e.view(s, 0); expect(v.hands).toBeUndefined(); expect(Array.isArray(v.deck)).toBe(false); expect(v.hand).toEqual(s.hands[0]); } });
  it('الدومينو: المخزن عدد فقط', () => { const e = engineOf('domino')!, s = e.setup(2, 'quick', seeded(3)); expect(e.view(s, 0).stock).toBe(14); expect(e.view(s, 0).hands).toBeUndefined(); });
  it('الذاكرة: البطاقات المغلقة -1', () => { const e = engineOf('memory')!, s = e.setup(2, 'small', seeded(3)); expect(e.view(s, 0).cards.every((c: number) => c === -1)).toBe(true); });
  it('المعلومات: لا تُرسل الإجابة قبل الكشف', () => { const e = engineOf('trivia')!, s = e.setup(2, 'classic', seeded(3)); const v = e.view(s, 0); expect(v.right).toBe(-1); expect(v.order).toBeUndefined(); expect(v.qs).toBeUndefined(); });
  it('الرسم: الكلمة للرسام فقط', () => { const e = engineOf('draw')!; let s = e.setup(3, 'classic', seeded(3)); const d = s.order[0], o = (d + 1) % 3; expect(e.view(s, o).choices).toEqual([]); s = e.apply(s, d, { k: 'pick', i: 0 }, seeded(1)); expect(e.view(s, d).word).toBe(s.word); expect(has(e.view(s, o), s.word)).toBe(false); });
  it('المافيا: كل لاعب يرى دوره، والمافيا تعرف فريقها', () => {
    const e = engineOf('mafia')!, s = e.setup(7, 'classic', seeded(3));
    s.roles.forEach((r: string, i: number) => { const v = e.view(s, i); expect(v.role).toBe(r); expect(v.roles.filter(Boolean).length).toBe(r === 'mafia' ? 2 : 1); expect(v.acts).toBeUndefined(); });
  });
});
it('الأخطاء من نوع RuleError برسالة عربية', () => { const e = engineOf('xo')!, s = e.setup(2, 'classic', seeded(1)); try { e.apply(s, 0, { i: 44 }, seeded(1)); } catch (x) { expect(x).toBeInstanceOf(RuleError); expect((x as Error).message).toMatch(/[ء-ي]/); } });
