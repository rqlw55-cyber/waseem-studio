import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { P } from './types';
import { Btn, PlayingCard, Suit, SUIT_AR } from '../ui';
import { SeatChip } from '../room';
import { sfx } from '../sound';
const BID: Record<string, string> = { hokm: 'حكم', hokm2: 'حكم', sun: 'صن', ashkal: 'أشكل', pass: 'بس', double: 'دبل' }, PJ: Record<string, string> = { sira: 'سرا', 50: 'خمسين', 100: 'مية', 400: 'أربعمية' }, MUL = ['', '', 'دبل', 'ثري', 'فور'], POS = ['bottom', 'right', 'top', 'left'];
const SO = 'SHCD', RO = '789TJQKA';
export function Baloot(p: P) { return <BalootTable {...p} />; }
/** نفس المزايدة والحساب والأوراق للعرضين. table يرسم وسط الطاولة مجسمًا إن وُجد. */
export function BalootTable({ r, st, seat, my, act, onSeat, table }: P & { table?: (held: any) => ReactNode }) {
  const me = Math.max(0, seat), rel = (s: number) => (s - me + 4) % 4, k = st.contract, team = me % 2, [held, setHeld] = useState<any>(null), [sum, setSum] = useState<any>(null), lt = useRef(st.lastTrick?.id), ls = useRef(st.summary?.round);
  useEffect(() => { if (st.lastTrick && st.lastTrick.id !== lt.current) { lt.current = st.lastTrick.id; setHeld(st.lastTrick); sfx.card(); const t = setTimeout(() => setHeld(null), 1250); return () => clearTimeout(t); } }, [st.lastTrick?.id]);
  useEffect(() => { if (st.summary && st.summary.round !== ls.current) { ls.current = st.summary.round; const a = setTimeout(() => setSum(st.summary), 1300), b = setTimeout(() => setSum(null), 6200); return () => { clearTimeout(a); clearTimeout(b); }; } }, [st.summary?.round]);
  useEffect(() => { if (st.trick.length) sfx.card(); }, [st.trick.length]);
  const cards = held ? held.cards : st.trick, hand = [...st.hand].sort((a: string, b: string) => SO.indexOf(a[0]!) - SO.indexOf(b[0]!) || RO.indexOf(b[1]!) - RO.indexOf(a[1]!)), bid = (s: number) => st.bids.filter((b: any) => b.seat === s).at(-1);
  const tag = (s: number) => { if (st.phase === 'bid') { const b = bid(s); return b ? BID[b.k] + (b.suit ? ` ${SUIT_AR[b.suit]}` : '') : s === st.dealer ? 'الموزع' : ''; } const p = st.projects.filter((x: any) => x.seat === s).map((x: any) => PJ[x.kind]); if (st.baloot === s) p.push('بلوت'); return p.join('، ') || (k?.buyer === s ? 'المشتري' : ''); };
  return <div className="bal"><div className="bscore"><span className="us">لنا <b>{st.scores[team]}</b></span><span className="kt">{k ? <>{k.type === 'sun' ? 'صن' : <>حكم <Suit s={k.suit} size={18} /></>}{k.gahwa ? ' قهوة' : k.mult > 1 ? ` ${MUL[k.mult]}` : ''}</> : `إلى ${st.target}`}</span><span>لهم <b>{st.scores[1 - team]}</b></span></div>
    <div className="btable">{[1, 2, 3].map((d) => { const s = (me + d) % 4; return <div key={d} className={`bs ${POS[d]}`}><SeatChip r={r} i={s} extra={tag(s)} onClick={() => onSeat(s)} /></div>; })}
      <div className={`felt ${table ? 'deep' : ''}`}>{table?.(held)}{!table && cards.map((c: any) => <div key={c.card} className={`tc ${POS[rel(c.seat)]} ${held?.winner === c.seat ? 'w' : ''}`}><PlayingCard c={c.card} /></div>)}{st.phase === 'bid' && st.up && <div className="up">{!table && <PlayingCard key={st.round} c={st.up} />}<span>{st.bidRound === 1 ? 'أول' : 'ثاني'}</span></div>}{st.phase === 'double' && <p className="dbl">{my ? 'تدبّل؟' : `${r.seats[st.turn]?.nick} يفكر بالدبل...`}</p>}</div></div>
    <p className="mytag">{tag(me)}</p>
    {my && st.phase === 'bid' && <div className="bids">{st.options.map((o: any) => <Btn key={o.k + (o.suit ?? '')} kind={o.k === 'pass' ? 'soft' : 'main'} className="sm" onClick={() => act(o)}>{BID[o.k]}{o.suit && <Suit s={o.suit} size={18} />}</Btn>)}</div>}
    {my && st.phase === 'double' && <div className="bids"><Btn className="sm" onClick={() => act({ k: 'double' })}>{st.dblStage === 4 ? 'قهوة' : MUL[st.dblStage + 1]}</Btn><Btn kind="soft" className="sm" onClick={() => act({ k: 'pass' })}>بس</Btn></div>}
    <div className="hand" dir="ltr" style={{ '--n': Math.max(2, hand.length) } as any}>{hand.map((c: string, i: number) => { const ok = st.legal.includes(c), q = i - (hand.length - 1) / 2; return <span key={c} className="fanc" style={{ '--q': q, '--w': i } as any}><PlayingCard c={c} dim={my && st.phase === 'play' && !ok} onClick={() => my && ok && act({ k: 'play', card: c })} /></span>; })}</div>
    {sum && st.phase !== 'end' && <div className="cover bsum" onClick={() => setSum(null)}><h2>{sum.note}</h2><table><thead><tr><th /><th>لنا</th><th>لهم</th></tr></thead><tbody><tr><td>الأوراق</td><td>{sum.cards[team]}</td><td>{sum.cards[1 - team]}</td></tr><tr><td>المشاريع</td><td>{sum.proj[team]}</td><td>{sum.proj[1 - team]}</td></tr><tr className="t"><td>المحسوب</td><td>{sum.got[team]}</td><td>{sum.got[1 - team]}</td></tr></tbody></table></div>}</div>;
}
