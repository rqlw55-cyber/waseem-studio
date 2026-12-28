import { useEffect, useRef, useState } from 'react';
import type { P } from './types';
import { PC } from './types';
import { Btn, Die, Icon } from '../ui';
import { sfx } from '../sound';
import { act as sendAct } from '../net';

export function Xo({ st, my, act }: P) {
  useEffect(() => { if (st.last >= 0) sfx.place(); }, [st.last]);
  return <div className="xo" dir="ltr">{st.cells.map((c: number, i: number) => <button key={i} disabled={!my || c >= 0} aria-label={`خانة ${i + 1}${c >= 0 ? (c ? ' دائرة' : ' إكس') : ''}`} className={st.line?.includes(i) ? 'hit' : ''} onClick={() => act({ i })}>{c === 0 && <svg viewBox="0 0 40 40"><path d="M9 9l22 22M31 9L9 31" stroke={PC[0]} /></svg>}{c === 1 && <svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="11.500" stroke={PC[1]} /></svg>}</button>)}</div>;
}
export function Connect4({ st, my, act }: P) {
  useEffect(() => { if (st.last >= 0) setTimeout(sfx.place, 260); }, [st.last]);
  return <div className="c4" dir="ltr"><svg viewBox="0 0 70 60"><defs><mask id="c4m"><rect width="70" height="60" fill="#fff" />{st.cells.map((_: number, i: number) => <circle key={i} cx={(i % 7) * 10 + 5} cy={Math.floor(i / 7) * 10 + 5} r="4.100" fill="#000" />)}</mask></defs>
    {st.cells.map((c: number, i: number) => c >= 0 && <g key={i} className={i === st.last ? 'fall' : ''} style={{ '--h': `${-(Math.floor(i / 7) * 10 + 10)}px` } as any}><circle cx={(i % 7) * 10 + 5} cy={Math.floor(i / 7) * 10 + 5} r="4.500" fill={PC[c]} /><circle cx={(i % 7) * 10 + 5} cy={Math.floor(i / 7) * 10 + 5} r="2.900" fill="none" stroke="#0002" strokeWidth=".7" /></g>)}
    <rect width="70" height="60" rx="3" fill="#2f9c7c" mask="url(#c4m)" />{st.line?.map((i: number) => <circle key={i} className="ring" cx={(i % 7) * 10 + 5} cy={Math.floor(i / 7) * 10 + 5} r="4.200" />)}</svg>
    <div className="cols">{Array.from({ length: 7 }, (_, c) => <button key={c} aria-label={`عمود ${c + 1}`} disabled={!my || st.cells[c] >= 0} onClick={() => act({ c })} />)}</div></div>;
}
const ICONS = ['baloot', 'jackaroo', 'ludo', 'domino', 'pool', 'carrom', 'connect4', 'xo', 'chess', 'backgammon', 'lamma', 'draw', 'trivia', 'mafia', 'av1'];
export function Memory({ st, my, act }: P) {
  const [shut, setShut] = useState(false); useEffect(() => { setShut(false); if (st.miss) { const t = setTimeout(() => setShut(true), 1000); return () => clearTimeout(t); } }, [st]);
  useEffect(() => { if (st.open.length) sfx.card(); }, [st.open.length]);
  return <div className={`mem ${st.cards.length > 20 ? 'big' : ''}`} dir="ltr">{st.cards.map((c: number, i: number) => { const f = st.found[i], up = c >= 0 && !(shut && f < 0); return <button key={i} disabled={!my || f >= 0 || (up && !st.miss)} className={`${up ? 'up' : ''} ${f >= 0 ? 'got' : ''}`} style={f >= 0 ? { '--own': PC[f] } as any : undefined} aria-label={up ? `بطاقة ${c + 1}` : `بطاقة مغلقة ${i + 1}`} onClick={() => act({ i })}><span className="bk" /><span className="fr">{c >= 0 && <img src={`/art/${ICONS[c]}.webp`} alt="" />}</span></button>; })}</div>;
}
export function Trivia({ st, act, r }: P) {
  const [pick, setPick] = useState(-1); useEffect(() => setPick(-1), [st.at]); const show = st.phase !== 'ask', mine = st.mine >= 0 ? st.mine : pick;
  useEffect(() => { if (show && st.at >= 0) (st.right === mine ? sfx.win : sfx.lose)(); }, [show]);
  return <div className="trivia"><p className="tq-h"><span>{st.cat}</span><span>{st.at + 1} من {st.total}</span></p><h2>{st.q}</h2><div className="choices">{st.choices.map((c: string, i: number) => <button key={i} disabled={show || mine >= 0} className={`${mine === i ? 'pick' : ''} ${show && i === st.right ? 'ok' : ''} ${show && mine === i && i !== st.right ? 'no' : ''}`} onClick={() => { setPick(i); act({ c: i }); }}>{c}</button>)}</div>
    <ul className="tboard">{r.seats.map((s, i) => <li key={i} className={st.answered[i] ? 'done' : ''}><span>{i === r.seat ? 'أنت' : s?.nick ?? ''}</span><b>{st.score[i]}{show && st.gain[i] > 0 && <em>+{st.gain[i]}</em>}</b></li>)}</ul></div>;
}
const INK = ['#20110a', '#c8283c', '#f2ae45', '#2f9c7c', '#2456c9', '#5d55c4', '#8a4a2f', '#ffffff'];
export function Draw({ st, seat, my, act, r }: P) {
  const cv = useRef<HTMLCanvasElement>(null), cur = useRef<number[]>([]), [c, setC] = useState(0), [w, setW] = useState(8), [g, setG] = useState(''), me = st.drawer === seat, can = me && st.phase === 'draw', done = useRef(0);
  const line = (x: CanvasRenderingContext2D, s: any) => { x.strokeStyle = INK[s.c]!; x.lineWidth = s.w; x.lineCap = x.lineJoin = 'round'; x.beginPath(); x.moveTo(s.p[0], s.p[1]); for (let i = 2; i < s.p.length; i += 2) x.lineTo(s.p[i], s.p[i + 1]); if (s.p.length === 2) x.lineTo(s.p[0] + 0.1, s.p[1]); x.stroke(); };
  useEffect(() => { const x = cv.current!.getContext('2d')!; if (st.strokes.length < done.current || st.strokes.length === 0) { x.fillStyle = '#fff'; x.fillRect(0, 0, 1000, 1000); done.current = 0; } for (; done.current < st.strokes.length; done.current++) line(x, st.strokes[done.current]); }, [st.strokes]);
  const pt = (e: React.PointerEvent) => { const b = cv.current!.getBoundingClientRect(); return [Math.max(0, Math.min(1000, Math.round(((e.clientX - b.left) / b.width) * 1000))), Math.max(0, Math.min(1000, Math.round(((e.clientY - b.top) / b.height) * 1000)))]; };
  const flush = (keep: boolean) => { const p = cur.current; if (p.length >= 2) { done.current++; sendAct({ k: 'stroke', c, w, p }); } cur.current = keep ? p.slice(-2) : []; };
  const move = (e: React.PointerEvent) => { if (!can || !cur.current.length) return; const [a, b] = pt(e) as [number, number], p = cur.current; if (Math.abs(a - p.at(-2)!) + Math.abs(b - p.at(-1)!) < 6) return; line(cv.current!.getContext('2d')!, { c, w, p: [p.at(-2)!, p.at(-1)!, a, b] }); p.push(a, b); if (p.length >= 60) flush(true); };
  return <div className="draw"><p className="word">{st.phase === 'choose' ? (me ? 'اختر كلمة ترسمها' : `${r.seats[st.drawer]?.nick} يختار كلمة...`) : st.word ? <b>{st.word}</b> : <b dir="ltr" className="mask">{st.mask.split('').join(' ')}</b>}<span>الجولة {st.at + 1} من {st.rounds}</span></p>
    <div className="pad"><canvas ref={cv} width={1000} height={1000} aria-label="لوحة الرسم" style={{ touchAction: 'none' }} onPointerDown={(e) => { if (!can) return; e.currentTarget.setPointerCapture(e.pointerId); cur.current = pt(e); line(cv.current!.getContext('2d')!, { c, w, p: cur.current }); }} onPointerMove={move} onPointerUp={() => can && cur.current.length && flush(false)} onPointerCancel={() => { cur.current = []; }} />
      {st.phase === 'choose' && me && <div className="cover">{st.choices.map((x: string, i: number) => <Btn key={i} onClick={() => act({ k: 'pick', i })}>{x}</Btn>)}</div>}{st.phase === 'show' && <div className="cover"><h2>الكلمة: {st.word}</h2></div>}</div>
    {can ? <div className="tools">{INK.map((k, i) => <button key={i} aria-label={i === 7 ? 'ممحاة' : `لون ${i + 1}`} aria-pressed={c === i} style={{ background: k }} onClick={() => { setC(i); setW(i === 7 ? 36 : w === 36 ? 8 : w); }} />)}<button className="ib" aria-label="سماكة القلم" onClick={() => setW(w >= 22 ? 6 : w + 8)}><i className="nib" style={{ width: Math.min(22, w), height: Math.min(22, w) }} /></button><button className="ib" aria-label="تراجع" onClick={() => act({ k: 'undo' })}><Icon n="undo" /></button><button className="ib" aria-label="مسح اللوحة" onClick={() => act({ k: 'clear' })}><Icon n="trash" /></button></div>
      : <><ul className="glog">{st.log.slice(-4).map((l: any, i: number) => <li key={i} className={l.ok ? 'ok' : ''}><b>{r.seats[l.seat]?.nick}</b> {l.ok ? 'عرف الكلمة!' : l.text}</li>)}</ul>{my && !me && st.phase === 'draw' && <form className="guess" onSubmit={(e) => { e.preventDefault(); if (g.trim()) { act({ k: 'guess', text: g }); setG(''); } }}><input id="guess" value={g} maxLength={40} onChange={(e) => setG(e.target.value)} placeholder="اكتب تخمينك" aria-label="تخمينك" autoComplete="off" /><Btn type="submit">خمّن</Btn></form>}{st.hits.includes(seat) && <p className="cap">عرفتها! انتظر البقية.</p>}</>}</div>;
}
const ROLE: Record<string, [string, string]> = { mafia: ['أنت المافيا', 'اختاروا ضحيتكم في الليل، ولا تنكشفون في النهار.'], doctor: ['أنت الطبيب', 'اختر شخصًا تحميه كل ليلة، وتقدر تحمي نفسك.'], detective: ['أنت المحقق', 'اكشف كل ليلة هوية لاعب واحد.'], citizen: ['أنت من أهل الجلسة', 'راقب وناقش وصوّت لطرد المافيا.'] };
const RN: Record<string, string> = { mafia: 'مافيا', doctor: 'طبيب', detective: 'محقق', citizen: 'من أهل الجلسة' };
export function Mafia({ st, seat, my, act, r }: P) {
  const [hid, setHid] = useState(false), alive = st.alive[seat], nm = (i: number) => (i === seat ? 'أنت' : r.seats[i]?.nick ?? 'لاعب'), night = st.phase === 'night', vote = st.phase === 'vote', can = my && alive && ((night && st.role !== 'citizen' && !st.acted) || (vote && !st.acted));
  const canNight = night && alive && st.role !== 'citizen' && !st.acted, on = can || canNight, role = ROLE[st.role];
  const news = st.news === 'killed' ? `صحت الجلسة على فقدان ${nm(st.out)} (${RN[st.outRole]})` : st.news === 'saved' ? 'الطبيب أنقذ الضحية الليلة!' : st.news === 'quiet' ? 'ليلة هادئة، ما صار شيء.' : st.news === 'voted' ? `الجلسة طردت ${nm(st.out)} (${RN[st.outRole]})` : st.news === 'tie' ? 'تعادلت الأصوات، ما طلع أحد.' : '';
  return <div className={`mafia ${night ? 'night' : ''}`}><h2>{night ? `الليلة ${st.day}` : st.phase === 'day' ? 'وقت النقاش' : vote ? 'صوّتوا الآن' : 'انتهت اللعبة'}</h2>{news && <p className="news">{news}</p>}
    {role && <button className="role" onClick={() => setHid(!hid)}>{hid ? 'دورك مخفي، المس لإظهاره' : <><b>{role[0]}</b><span>{role[1]}</span><small>المس لإخفاء دورك</small></>}</button>}
    <p className="cap">{!alive ? 'خرجت من الجولة، تقدر تتفرج.' : canNight ? { mafia: 'اختر الضحية', doctor: 'من تحمي؟', detective: 'من تكشف؟' }[st.role as string] : vote ? (st.acted ? 'انحسب صوتك' : 'من تشك فيه؟') : night ? 'نام الحين... انتظر الصباح.' : ''}</p>
    <div className="mgrid">{r.seats.map((s, i) => { const ck = st.checks.find((c: any) => c.target === i && c.seat === seat), ok = on && st.alive[i] && (i !== seat || (night && st.role === 'doctor')) && !(night && st.role === 'mafia' && st.roles[i] === 'mafia'); return <button key={i} className={`${st.alive[i] ? '' : 'dead'} ${st.myPick === i && night ? 'pick' : ''}`} disabled={!ok} onClick={() => act({ k: vote ? 'vote' : 'target', t: i })}><img src={s && s.avatar >= 0 ? `/art/av${s.avatar}.webp` : '/art/mafia.webp'} alt="" /><b>{nm(i)}</b><i>{!st.alive[i] ? 'خرج' : !hid && st.roles[i] && i !== seat ? RN[st.roles[i]] : !hid && ck ? (ck.mafia ? 'مافيا!' : 'بريء') : vote && st.votes[i] ? 'صوّت' : ''}</i></button>; })}</div>
    {st.phase === 'day' && alive && <Btn className="wide" disabled={st.acted} onClick={() => act({ k: 'ready' })}>{st.acted ? `بانتظار ${st.pending}` : 'جاهز للتصويت'}</Btn>}{vote && alive && !st.acted && <Btn kind="line" className="wide" onClick={() => act({ k: 'vote', t: -1 })}>امتناع عن التصويت</Btn>}</div>;
}
export const LC: Record<string, string> = { r: '#c8283c', m: '#f2ae45', n: '#2f9c7c', b: '#5d55c4' }, LN: Record<string, string> = { r: 'رمان', m: 'مانجو', n: 'نعناع', b: 'توت' };
const face = (v: string) => ({ S: 'وقفة', R: 'لفّة', D: 'ضيافة +2', W: 'مكس', F: 'فاخر +3' })[v] ?? v;
function LCard({ c, onClick, dim, color }: { c: string; onClick?: () => void; dim?: boolean; color?: string }) { const El = onClick ? 'button' : 'div', wild = c[0] === 'x'; return <El className={`lcard ${wild ? 'wild' : ''} ${dim ? 'dim' : ''} ${face(c[1]!).length > 1 ? 'txt' : ''}`} style={{ '--c': wild ? color ?? '#20110a' : LC[c[0]!], '--t': c[0] === 'm' || (wild && color === LC.m) ? '#2a1609' : '#fff' } as any} onClick={onClick} aria-label={`${face(c[1]!)} ${LN[c[0]!] ?? ''}`}><b>{face(c[1]!)}</b></El>; }
export function Lamma({ st, my, act, r }: P) {
  const [w, setW] = useState(-1), top = st.pile.at(-1)!; useEffect(() => { setW(-1); if (st.last) sfx.card(); }, [st.turn, st.pile.length, st.hand.length]);
  const L = st.last, nm = (i: number) => (i === r.seat ? 'أنت' : r.seats[i]?.nick), hint = !L ? '' : L.what === 'draw' ? `${nm(L.seat)} سحب ورقة` : L.what === 'pass' ? `${nm(L.seat)} مرّر` : L.target !== undefined ? `${nm(L.target)} ${L.card[1] === 'S' ? 'تفوّت دوره' : L.card[1] === 'D' ? 'سحب ورقتين' : 'سحب 3 أوراق'}` : '';
  const order = st.hand.map((c: string, i: number) => ({ c, i })).sort((a: any, b: any) => a.c.localeCompare(b.c));
  return <div className="lamma"><p className="cap">{hint}</p><div className="mid"><button className="deck" disabled={!my || st.drew} onClick={() => act({ k: 'draw' })} aria-label="اسحب ورقة"><i /><span>اسحب</span></button><LCard key={st.pile.length + top + st.hand.length} c={top} color={LC[st.color]} /><div className="now"><i style={{ background: LC[st.color] }} /><span>{LN[st.color]}</span><svg viewBox="0 0 24 24" className={st.dir > 0 ? '' : 'rev'}><path d="M5 12a7 7 0 1 1 3 5.700M8 13.500v4.500H3.500" /></svg></div></div>
    {my && st.drew && <Btn kind="soft" onClick={() => act({ k: 'pass' })}>مرّر الدور</Btn>}{w >= 0 && <div className="colors"><p>اختر اللون</p>{Object.entries(LC).map(([k, v]) => <button key={k} style={{ background: v, color: k === 'm' ? '#2a1609' : '#fff' }} onClick={() => act({ k: 'play', i: w, color: k })}>{LN[k]}</button>)}</div>}
    <div className="lhand" dir="ltr">{order.map(({ c, i }: any) => { const ok = st.legal.includes(i); return <LCard key={`${c}-${i}`} c={c} dim={my && !ok} onClick={() => my && ok && (c[0] === 'x' ? setW(i) : act({ k: 'play', i }))} />; })}</div></div>;
}
export { Die };
