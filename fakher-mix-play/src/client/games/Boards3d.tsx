import { useEffect, useMemo, useRef, useState } from 'react';
import type { P } from './types';
import { Btn, Die, PlayingCard } from '../ui';
import { sfx } from '../sound';
import { Scene } from '../three/Scene';
import type { Game3D, GameScene, View } from '../three/core';
import { ludo3d, ludoAz } from '../three/ludo';
import { jack3d } from '../three/jackaroo';
import { domino3d } from '../three/domino';
import { four3d, xo3d } from '../three/grid';
import { chess3d } from '../three/chess';
import { back3d } from '../three/backgammon';
import { baloot3d } from '../three/baloot';
import { CARD_TIP, ChessView, Tile, jkLab, useJack } from './board';
import { BalootTable } from './baloot';
import { Icon } from '../ui';

const wrap = (make: (g: GameScene) => Game3D<P>, view: View, label: string) => (p: P) => { const d = useMemo(() => p, [p.r, p.my]); return <div className="b3"><Scene make={make} data={d} view={view} label={label} /></div>; };
export const Four3 = wrap(four3d, { el: 9, az: 0, fov: 20 }, 'لوحة أربع بصف، المس العمود');
export const Xo3 = wrap(xo3d, { el: 66, az: 0 }, 'لوحة إكس أو، المس الخانة');
export function Ludo3(p: P) { const { st, my, seat } = p, d = useMemo(() => p, [p.r, p.my]), roll = st.phase === 'roll'; return <div className="b3"><Scene make={ludo3d} data={d} view={{ el: 66, az: ludoAz(st.colors[Math.max(0, seat)]) }} label="لوحة لودو" /><p className="say" aria-live="polite">{my ? (roll ? 'المس النرد للرمي' : 'اختر قطعة تحركها') : st.last?.note ?? ''}</p></div>; }
export function Jackaroo3(p: P) {
  const { st, my, act } = p, j = useJack(p), d = useMemo(() => ({ ...p, next: my ? [...j.nextM] as string[] : [], picks: j.picks, tap: j.tap }), [p.r, my, j.c, j.picks]);
  return <div className="b3 jk3"><Scene make={jack3d} data={d} view={{ el: 74, az: 0 }} label="لوح الجاكارو" /><div className="opts">{my && j.c >= 0 && j.full.length > 0 ? j.full.map((o: any, i: number) => <Btn key={i} className="sm" onClick={() => act(o)}>{jkLab(o)}</Btn>) : <p>{!my ? st.last?.note : j.must ? 'ما عندك حركة، اختر ورقة ترميها' : j.c < 0 ? 'اختر ورقة' : j.picks.length ? 'اختر البلية الثانية' : CARD_TIP[st.hand[j.c]?.[1]] ?? 'اختر البلية'}</p>}</div>
    <div className="hand" dir="ltr">{st.hand.map((x: string, i: number) => <PlayingCard key={x + i} c={x} sel={j.c === i} dim={my && !(st.legal as any[]).some((o) => o.c === i)} onClick={() => my && j.pickCard(i)} />)}</div></div>;
}
export function Domino3(p: P) {
  const { st, my, act, r } = p, [sel, setSel] = useState(-1), [see, setSee] = useState(0), S = st.summary; useEffect(() => setSel(-1), [st]); const ends = (i: number) => st.legal.filter((m: any) => m.i === i).map((m: any) => m.end);
  const tap = (i: number) => { const e = [...new Set(ends(i))]; if (!e.length) return; const same = st.line.length && st.line[0][0] === st.line.at(-1)[1]; if (e.length === 1 || same) act({ k: 'play', i, end: e[0] }); else { sfx.tap(); setSel(i === sel ? -1 : i); } }, d = useMemo(() => ({ ...p, sel, pickEnd: (end: 'L' | 'R') => act({ k: 'play', i: sel, end }) }), [p.r, my, sel]);
  // الترتيب للعرض فقط: القطع التي تركب أولًا ثم الأثقل، والرقم المرسل هو ترتيب الخادم
  const order = st.hand.map((_: any, i: number) => i).sort((a: number, b: number) => (my ? +!!ends(b).length - +!!ends(a).length : 0) || st.hand[b][0] + st.hand[b][1] - st.hand[a][0] - st.hand[a][1]);
  return <div className="b3 domi"><div className="felt"><Scene make={domino3d} data={d} view={{ el: 68, az: 0 }} label="طاولة الدومينو" />{!st.line.length && <p className="mid3">{my ? 'افتح الجولة بقطعتك' : 'بانتظار فتح الجولة'}</p>}{S && !st.line.length && !st.over && see !== S.round && <div className="cover" onClick={() => setSee(S.round)}><h2>{S.winner === r.seat ? 'كسبت الجولة!' : `${r.seats[S.winner]?.nick} كسب الجولة`}</h2><p>{S.blocked ? 'قفلت الطاولة. ' : ''}+{S.pts} نقطة</p></div>}</div>
    {sel >= 0 && <div className="row" dir="ltr"><Btn className="sm" onClick={() => d.pickEnd('L')}>عند {st.line[0][0]}</Btn><Btn className="sm" onClick={() => d.pickEnd('R')}>عند {st.line.at(-1)[1]}</Btn></div>}
    <div className="dscore">{st.target > 1 && st.scores.map((x: number, i: number) => <span key={i}>{st.teams ? (i === r.seat % 2 ? 'فريقكم' : 'الخصم') : i === r.seat ? 'أنت' : r.seats[i]?.nick} <b>{x}</b></span>)}<span>المخزن <b>{st.stock}</b></span></div>
    {my && !st.legal.length && <Btn className="wide" onClick={() => act({ k: st.stock ? 'draw' : 'pass' })}>{st.stock ? 'اسحب من المخزن' : 'ما عندي، مرّر'}</Btn>}
    <div className="dhand" dir="ltr">{order.map((i: number) => { const [a, b] = st.hand[i]; return <button key={`${a}${b}`} aria-label={`قطعة ${a} ${b}`} className={`${my && !ends(i).length ? 'dim' : ''} ${sel === i ? 'sel' : ''}`} onClick={() => my && tap(i)}><svg viewBox="0 0 1 2.080"><Tile a={a} b={b} /></svg></button>; })}</div></div>;
}
export function Chess3(p: P) {
  const { st, seat, my, act } = p, [sel, setSel] = useState(''), [flat, setFlat] = useState(false), [res, setRes] = useState(false), cur = useRef(sel); cur.current = sel; useEffect(() => setSel(''), [st.fen]);
  const tap = (q: string) => { const s = cur.current; if (s && (st.legal[s] ?? []).includes(q)) act({ from: s, to: q, promotion: 'q' }); else { sfx.tap(); setSel(st.legal[q] && q !== s ? q : ''); } }, d = useMemo(() => ({ ...p, sel, tap }), [p.r, my, sel]);
  const cam = <button className="ib" aria-label={flat ? 'رؤية مجسمة' : 'رؤية من فوق'} onClick={() => { sfx.tap(); setFlat(!flat); }}><Icon n="view" /></button>; if (flat) return <div className="b3 flat3"><ChessView {...p} />{cam}</div>;
  return <div className="b3"><Scene make={chess3d} data={d} view={{ el: 63, az: 0, fov: 18 }} label="رقعة الشطرنج" />{!st.over && res ? <div className="row res"><Btn kind="bad" className="sm" onClick={() => act({ k: 'resign' })}>تأكيد الاستسلام</Btn><Btn kind="soft" className="sm" onClick={() => setRes(false)}>رجوع</Btn></div> : <div className="cinfo"><span>{st.white === Math.max(0, seat) ? 'تلعب بالأبيض' : 'تلعب بالأسود'}</span>{st.check && !st.over && <b>كش!</b>}<span dir="ltr">{st.sans.slice(-2).join('  ')}</span>{my && !st.over && <button className="link" onClick={() => setRes(true)}>استسلام</button>}{cam}</div>}</div>;
}
export function Back3(p: P) {
  const { st, seat, my, act } = p, [sel, setSel] = useState<number | null>(null), me = Math.max(0, seat), legal = st.legal as { from: number; die: number; to: number }[], srcs = [...new Set(legal.map((m) => m.from))], dst = new Map(legal.filter((m) => m.from === sel).map((m) => [m.to, m])); useEffect(() => setSel(srcs.length === 1 ? srcs[0]! : null), [st]);
  const tap = (q: number) => { const m = dst.get(q); if (m) act({ k: 'step', from: m.from, die: m.die }); else if (srcs.includes(q)) { sfx.tap(); setSel(q === sel ? null : q); } else setSel(null); }, d = useMemo(() => ({ ...p, sel, srcs, dsts: [...dst.keys()], tap }), [p.r, my, sel]);
  return <div className="b3"><div className="bgoff"><span>أخرج خصمك <b>{st.off[1 - me]}</b></span><span>أخرجت <b>{st.off[me]}</b></span></div><Scene make={back3d} data={d} view={{ el: 74, az: 0 }} label="لوح الطاولة" /><div className="dbar">{st.phase === 'roll' && my ? <Btn onClick={() => act({ k: 'roll' })}>ارمِ النرد</Btn> : <div className="row dice" dir="ltr">{(st.dice.length ? st.dice : st.rolled).map((x: number, i: number) => <Die key={i} v={x} color={st.dice.length ? '' : 'off'} />)}</div>}{dst.has(24) && <Btn className="sm dst" onClick={() => tap(24)}>أخرج الحجر</Btn>}<p>{st.note || (my && st.phase === 'move' ? (sel === null ? 'اختر حجرًا' : 'اختر وجهته') : '')}</p></div></div>;
}
export function Baloot3(p: P) {
  const { st, seat } = p; return <BalootTable {...p} table={(held) => { const cards = held ? held.cards : st.trick; return <BalTable k={cards.map((c: any) => c.card).join() + (st.phase === 'bid' ? st.up : '') + st.round + st.counts?.join()} d={{ cards, me: Math.max(0, seat), winner: st.lastTrick?.winner ?? -1, up: st.phase === 'bid' ? st.up ?? '' : '', counts: st.counts ?? [], round: st.round }} />; }} />;
}
function BalTable({ k, d }: { k: string; d: any }) { const v = useMemo(() => d, [k]); return <Scene make={baloot3d} data={v} view={{ el: 63, az: 0 }} label="طاولة البلوت" />; }
