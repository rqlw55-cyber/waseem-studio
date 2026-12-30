import { useEffect, useRef, useState } from 'react';
import { act, send, toast, useApp, type RoomV } from './net';
import { EMOTES, HELP, META } from './meta';
import { Art, Avatar, Btn, Clock, Icon, Seg, Sheet } from './ui';
import { ChatBox, MuteBtn, NoOne, OpenRooms, PRow, PlayerSheet } from './app';
import { sfx, buzz } from './sound';
import { GAMES, OWN_SEATS } from './games';

export function RoomScreen() {
  const r = useApp((s) => s.room)!, m = META[r.gameId]!, [sheet, setSheet] = useState<'' | 'leave' | 'chat' | 'help'>(''), [seen, setSeen] = useState(r.chat.length), [who, setWho] = useState(-1);
  const live = r.status === 'playing', fresh = Math.max(0, r.chat.length - seen); useEffect(() => { if (sheet === 'chat') setSeen(r.chat.length); }, [sheet, r.chat.length]);
  const p = who >= 0 ? r.seats[who] : null, back = () => (live ? setSheet('leave') : send({ t: 'leave' }));
  return <div className={`room g-${r.gameId} ${r.status}`} style={{ '--field': m.bg, '--onfield': m.fg } as any}>
    <header className="rbar"><button className="ib" aria-label="خروج من الغرفة" onClick={back}><Icon n="close" /></button><h1>{m.name}{r.tour && <small>{r.tour}</small>}</h1><button className="ib" aria-label="طريقة اللعب" onClick={() => setSheet('help')}><Icon n="help" /></button><button className="ib" aria-label="دردشة الغرفة" onClick={() => setSheet('chat')}><Icon n="chat" />{fresh > 0 && <em>{fresh}</em>}</button><MuteBtn /></header>
    {r.status === 'lobby' ? <LobbyView r={r} /> : <Table key={r.game} r={r} onSeat={setWho} />}
    {sheet === 'help' && <Sheet title="طريقة اللعب" onClose={() => setSheet('')}><h2>طريقة اللعب</h2><ul className="help">{HELP[r.gameId]!.map((x) => <li key={x}>{x}</li>)}</ul></Sheet>}
    {sheet === 'chat' && <Sheet title="الدردشة" className="tall" onClose={() => setSheet('')}><h2>سوالف الغرفة</h2><ChatBox msgs={r.chat} scope="room" /></Sheet>}
    {sheet === 'leave' && <Sheet title="خروج" onClose={() => setSheet('')}><h2>تطلع من المباراة؟</h2><p>{r.seats.length === 2 && !r.seats.some((s) => s?.bot) ? 'الانسحاب يُحسب فوز لخصمك.' : 'يكمل الكمبيوتر مكانك.'}</p><div className="row"><Btn onClick={() => setSheet('')}>كمّل اللعب</Btn><Btn kind="bad" onClick={() => { send({ t: 'leave' }); setSheet(''); }}>انسحاب</Btn></div></Sheet>}
    {p?.id && who !== r.seat && <PlayerSheet id={p.id} nick={p.nick} avatar={p.avatar} onClose={() => setWho(-1)} />}</div>;
}
function LobbyView({ r }: { r: RoomV }) {
  const m = META[r.gameId]!, [inv, setInv] = useState(false), people = useApp((s) => s.lobby?.people ?? []).filter((p) => !p.busy), full = !r.seats.includes(null), alone = !r.tour && r.seats.filter((s) => s?.id).length === 1, v = m.variants.find((x) => x.id === r.variant)!;
  const copy = async () => { try { await navigator.clipboard.writeText(r.code); toast('انتسخ الرمز'); } catch { toast(`الرمز: ${r.code}`); } };
  return <main className="wait"><Art id={r.gameId} className="bob" />{r.tour ? <p className="lead">بانتظار دخول خصمك لتبدأ المباراة تلقائيًا.</p> : <><button className="code" onClick={copy} aria-label={`رمز الغرفة ${r.code}، اضغط للنسخ`}><span>رمز الغرفة</span><b dir="ltr">{r.code}</b><Icon n="copy" /></button><p className="lead">{r.quick ? 'ندوّر لك خصم متصل في الفرع...' : full ? 'اكتمل العدد!' : 'شارك الرمز مع أصحابك في الفرع.'}</p></>}
    {alone && <OpenRooms id={r.gameId} skip={r.code} />}
    {r.host && !r.tour && v.players.length > 1 && <Seg label="عدد اللاعبين" v={r.seats.length} set={(n) => send({ t: 'size', variant: r.variant, players: n })} items={v.players.map((x) => [x, String(x)])} />}
    <ul className="seats">{r.seats.map((s, i) => <li key={i} className={s ? 'in' : ''}>{s ? <><Avatar n={s.avatar} s={62} /><b>{s.nick}</b><span>{s.bot ? 'كمبيوتر' : s.on ? s.table : 'غير متصل'}</span>{r.host && s.bot && <button className="rm" aria-label="إزالة الكمبيوتر" onClick={() => send({ t: 'bot', remove: i })}><Icon n="close" s={16} /></button>}</> : <><span className="hole" /><b>بانتظار لاعب</b></>}{(r.variant === 'teams' || r.gameId === 'baloot' || (r.gameId === 'carrom' && r.seats.length === 4)) && <i>فريق {i % 2 ? 'ب' : 'أ'}</i>}</li>)}</ul>
    {!r.tour && <div className="ways">{r.host && full && <Btn className="wide" onClick={() => send({ t: 'start' })}>ابدأ المباراة</Btn>}{!r.host && full && <p className="lead">المضيف يبدأ المباراة...</p>}{r.host && !full && m.bots && <Btn className="wide" kind={r.quick ? 'main' : 'soft'} onClick={() => { send({ t: 'bot', all: true }); send({ t: 'start' }); }}>{r.seats.filter(Boolean).length === 1 ? 'العب ضد الكمبيوتر الآن' : 'كمّل العدد بالكمبيوتر وابدأ'}</Btn>}{!full && <Btn kind="line" className="wide" onClick={() => setInv(true)}>دعوة لاعب من الفرع</Btn>}{r.host && !full && (r.visibility === 'branch' ? <p className="cap">غرفتك ظاهرة لكل المتصلين في الفرع.</p> : <Btn kind="line" className="wide" onClick={() => send({ t: 'open' })}>أظهرها لكل الفرع</Btn>)}</div>}
    {inv && <Sheet title="دعوة" onClose={() => setInv(false)}><h2>ادعُ لاعبًا</h2><div className="who">{!people.length && <NoOne />}{people.map((p) => <PRow key={p.id} p={p} onClick={() => send({ t: 'invite', id: p.id })} />)}</div></Sheet>}</main>;
}
export function SeatChip({ r, i, onClick, extra }: { r: RoomV; i: number; onClick?: () => void; extra?: string }) {
  const s = r.seats[i], on = r.actors.includes(i), em = useApp((x) => x.emotes[i]), msg = useApp((x) => x.roomMsg), [say, setSay] = useState(''), first = useRef(true);
  useEffect(() => { if (first.current) { first.current = false; return; } if (em) { setSay(EMOTES[em.e]!); const t = setTimeout(() => setSay(''), 2200); return () => clearTimeout(t); } }, [em?.id]);
  useEffect(() => { if (msg && s?.id === msg.pid && Date.now() - msg.at < 4000) { setSay(msg.text.slice(0, 40)); const t = setTimeout(() => setSay(''), 3200); return () => clearTimeout(t); } }, [msg?.id]);
  if (!s) return null;
  return <button className={`chip ${on ? 'on' : ''} ${s.on ? '' : 'off'} s${i}`} onClick={onClick}><Avatar n={s.avatar} s={42} /><span><b>{i === r.seat ? 'أنت' : s.nick}</b>{extra !== undefined ? <i>{extra}</i> : !s.on && <i>يرجع الآن...</i>}</span>{say && <q>{say}</q>}</button>;
}
function Table({ r, onSeat }: { r: RoomV; onSeat: (i: number) => void }) {
  const G = GAMES[r.gameId]!, my = r.status === 'playing' && r.actors.includes(r.seat), [em, setEm] = useState(false), [done, setDone] = useState(false), n = r.seats.length;
  useEffect(() => { if (my) buzz(); }, [my]);
  useEffect(() => { if (r.status !== 'ended') { setDone(false); return; } const s = r.state?.shot, t = setTimeout(() => { setDone(true); if (r.gameId === 'tennis') return; if (r.result?.winners.includes(r.seat)) { sfx.win(); buzz(60); } else sfx.lose(); }, (s?.ms ?? 700) + 500); return () => clearTimeout(t); }, [r.status]);
  const turn = r.status === 'ended' || r.gameId === 'tennis' ? '' : my ? 'دورك' : r.actors.length === 1 ? `دور ${r.seats[r.actors[0]!]?.nick}` : '', others = Array.from({ length: n - 1 }, (_, k) => (Math.max(0, r.seat) + k + 1) % n);
  return <main className="table">{!OWN_SEATS.has(r.gameId) && <div className={`opps n${n - 1}`}>{others.map((i) => <SeatChip key={i} r={r} i={i} onClick={() => onSeat(i)} extra={G.info?.(r, i)} />)}</div>}
    <div className="stage"><G.View r={r} st={r.state} seat={r.seat} my={my} act={act} onSeat={onSeat} /></div>
    <footer className="mybar"><SeatChip r={r} i={r.seat} extra={OWN_SEATS.has(r.gameId) ? undefined : G.info?.(r, r.seat)} /><b className={`turn ${my ? 'me' : ''}`} aria-live="polite">{turn}</b>{r.deadline > 0 && <Clock until={r.deadline} total={G.total ?? 25_000} />}<button className="ib" aria-label="تفاعل سريع" onClick={() => setEm(!em)}><Icon n="more" /></button>{em && <div className="emotes">{EMOTES.map((e, i) => <button key={i} onClick={() => { send({ t: 'emote', e: i }); setEm(false); }}>{e}</button>)}</div>}</footer>
    {done && r.result && r.gameId !== 'tennis' && <EndView r={r} />}</main>;
}
function EndView({ r }: { r: RoomV }) {
  const res = r.result!, win = res.winners.includes(r.seat), W = res.winners.map((i) => r.seats[i]).filter(Boolean), [hide, setHide] = useState(false), humans = r.seats.filter((s) => s?.id && s.on).length;
  if (hide) return <div className="endbar"><Btn onClick={() => setHide(false)}>النتيجة</Btn></div>;
  return <section className={`end ${res.draw ? 'draw' : win ? 'win' : 'loss'}`} role="dialog" aria-label="النتيجة">{win && <div className="confetti" aria-hidden>{Array.from({ length: 26 }, (_, i) => <i key={i} style={{ '--x': `${(i * 37) % 100}%`, '--d': `${(i % 9) * 0.13}s`, '--c': ['var(--accent)', 'var(--support)', '#ffffff', '#c69b43'][i % 4], '--r': `${(i * 53) % 360}deg` } as any} />)}</div>}
    <h2>{res.draw ? 'تعادل' : win ? 'كفو، فزت!' : 'هاردلك، الجاية لك'}</h2>{!res.draw && <div className="winners">{W.map((s, i) => <span key={i}><Avatar n={s!.avatar} s={W.length > 2 ? 64 : 92} /><b>{s!.nick}</b></span>)}</div>}<p>{res.reason}</p>
    {res.scores && <ul className="scores">{r.seats.map((s, i) => <li key={i} className={res.winners.includes(i) ? 'w' : ''}><span>{s?.nick ?? 'غادر'}</span><b dir="ltr">{res.scores![i]}</b></li>)}</ul>}
    {r.points[r.seat]! > 0 && <p className="pts">+{r.points[r.seat]} نقطة رمزية</p>}
    <div className="ways">{!r.tour && <Btn className="wide" disabled={r.voted} onClick={() => send({ t: 'again' })}>{r.voted ? `بانتظار البقية (${r.again} من ${humans})` : 'العب مرة ثانية'}</Btn>}<Btn kind="soft" className="wide" onClick={() => send({ t: 'leave' })}>العودة للصالة</Btn><button className="link" onClick={() => setHide(true)}>شوف الطاولة</button></div></section>;
}
