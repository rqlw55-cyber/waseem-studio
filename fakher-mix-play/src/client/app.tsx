import { useEffect, useMemo, useRef, useState } from 'react';
import { api, connect, device, getState, ls, send, set, signIn, signOut, toast, transport, useApp, type Msg, type Tour } from './net';
import { META, countLabel } from './meta';
import { warm } from './games';
import { Art, Avatar, Btn, Icon, Logo, Seg, Sheet, useNow } from './ui';
import { isMuted, setMuted, sfx } from './sound';
import { RoomScreen } from './room';
import { loadFamily, uiFonts } from './fonts';

export function applyBrand(b: { colors: Record<string, string>; displayFont: string }) {
  const r = document.documentElement.style; for (const [k, v] of Object.entries(b.colors)) r.setProperty(`--${k}`, v);
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', b.colors.ground!);
  if (b.displayFont.startsWith('data:')) { let s = document.getElementById('bf'); if (!s) { s = document.createElement('style'); s.id = 'bf'; document.head.append(s); } s.textContent = `@font-face{font-family:BrandFont;src:url(${b.displayFont})}`; r.setProperty('--display', 'BrandFont, Tajawal'); } else { void loadFamily(b.displayFont); r.setProperty('--display', `"${b.displayFont}", Tajawal`); }
}
export function App() {
  const brand = useApp((s) => s.brand), me = useApp((s) => s.me), room = useApp((s) => s.room), token = useApp((s) => s.token), preview = useApp((s) => s.preview), link = useApp((s) => s.link);
  const [intro, setIntro] = useState(true);
  useEffect(() => { let on = true; const t = setTimeout(() => void uiFonts.then(() => on && setIntro(false)), matchMedia('(prefers-reduced-motion: reduce)').matches ? 200 : 1150); return () => { on = false; clearTimeout(t); }; }, []);
  useEffect(() => { if (brand) applyBrand(brand); }, [brand]);
  const scanned = useMemo(() => new URLSearchParams(location.search).get('t') ?? '', []);
  if (intro || !brand || (token && !me && link === 'off' && !getState().ended)) return <Splash />;
  return <>{preview && <div className="ribbon" role="note">وضع المعاينة التجريبي</div>}{me ? (room ? <RoomScreen /> : <Hall />) : <Welcome scanned={scanned} />}<Overlays /></>;
}
const Splash = () => <main className="splash"><div className="splash-cups" aria-hidden>{[2, 1, 0].map((i) => <img key={i} src={`/art/av${i}.webp`} alt="" />)}</div><Logo big /><span className="frieze" /></main>;

function Overlays() {
  const t = useApp((s) => s.toast), link = useApp((s) => s.link), inv = useApp((s) => s.invites), now = useNow(1000, inv.length > 0), i = inv.find((x) => x.exp > now);
  const reply = (yes: boolean) => { send({ t: 'reply', id: i!.id, yes }); set({ invites: inv.filter((x) => x.id !== i!.id) }); };
  return <>{link === 'lost' && <div className="lost" role="status">انقطع الاتصال، نرجّعك الآن...</div>}{t && <div key={t.id} className={`toast ${t.bad ? 'bad' : ''}`} role="status">{t.msg}</div>}
    {i && <div className="invite" role="alertdialog" aria-label="دعوة"><Avatar n={i.avatar} s={56} /><div><b>{i.nick} {i.toTable ? 'يتحدى طاولتكم' : 'يتحداك'}</b><span>{META[i.gameId]!.name}، من {i.table}</span></div><div className="row"><Btn onClick={() => reply(true)}>قبول</Btn><Btn kind="soft" onClick={() => reply(false)}>اعتذار</Btn></div></div>}</>;
}

/* ───── الدخول ───── */
function Welcome({ scanned }: { scanned: string }) {
  const brand = useApp((s) => s.brand)!, preview = useApp((s) => s.preview), ended = useApp((s) => s.ended);
  const [tok, setTok] = useState(scanned), [info, setInfo] = useState<{ branch: string; table: string; open: boolean } | null>(null), [err, setErr] = useState(''), [demo, setDemo] = useState<any>(null);
  const [nick, setNick] = useState(ls.get('fmp.nick')), [av, setAv] = useState(() => { const v = ls.get('fmp.av'); return v ? +v : Math.floor(Math.random() * 12); }), [code, setCode] = useState(new URLSearchParams(location.search).get('c') ?? ''), [busy, setBusy] = useState(false);
  useEffect(() => { if (tok) { setErr(''); api(`/api/t/${encodeURIComponent(tok)}`).then(setInfo, (e) => { setErr(e.message); setTok(''); }); } }, [tok]);
  useEffect(() => { if (preview) api('/api/demo').then(setDemo, () => {}); }, [preview, tok]);
  const join = async () => { setBusy(true); setErr(''); try { const r = await api('/api/join', { token: tok, code, nick, avatar: av, device: device() }); ls.set('fmp.nick', nick); ls.set('fmp.av', String(av)); history.replaceState(null, '', location.pathname); signIn(r.token); } catch (e: any) { setErr(e.message); } setBusy(false); };
  const hint = demo?.branches.flatMap((b: any) => b.tables).find((t: any) => t.token === tok)?.code;
  return <main className="welcome"><header><Logo big /><h1>{brand.welcome}</h1></header>
    {ended && <p className="notice">{ended}</p>}
    {tok && info ? <form className="join" onSubmit={(e) => { e.preventDefault(); void join(); }}>
      <p className="where"><b>فرع {info.branch}</b><span>{info.table}</span></p>
      <fieldset className="pick"><legend>اختر شخصيتك</legend><div className="avs">{Array.from({ length: 12 }, (_, i) => <button type="button" key={i} aria-label={`شخصية ${i + 1}`} aria-pressed={av === i} onClick={() => { sfx.tap(); setAv(i); }}><img src={`/art/av${i}.webp`} alt="" /></button>)}</div></fieldset>
      <label>اسمك المستعار<input id="nick" value={nick} onChange={(e) => setNick(e.target.value)} maxLength={16} placeholder="مثلًا: أبو سعد" autoComplete="off" required minLength={2} /></label>
      <label>كود الزيارة<input id="code" value={code} onChange={(e) => setCode(e.target.value.replace(/[^\d٠-٩]/g, ''))} inputMode="numeric" maxLength={5} placeholder="5 أرقام من الموظف" autoComplete="one-time-code" required /></label>
      {hint && <button type="button" className="hint" onClick={() => setCode(hint)}>معاينة: كود هذي الطاولة <b>{hint}</b>، اضغط لتعبئته</button>}
      {err && <p className="err" role="alert">{err}</p>}
      <Btn type="submit" disabled={busy || nick.trim().length < 2 || code.length < 5} className="wide">{busy ? 'لحظة...' : 'ادخل الصالة'}</Btn>
      <p className="fine">ما نطلب رقمك ولا بريدك. اسمك المستعار يظهر للاعبين في فرعك فقط.</p></form>
    : <section className="scan">{err && <p className="err" role="alert">{err}</p>}{!tok && <><p>امسح رمز الـQR على طاولتك بكاميرا جوالك، والصالة تنفتح لك على طول.</p>
      {preview && demo && <div className="demo"><h2>جرّب بدون مسح</h2><p>{transport.save ? 'اختر طاولة تجريبية وادخل الصالة بضغطة.' : 'اختر طاولة تجريبية، وافتح طاولة ثانية من جهاز آخر لتلعبوا مع بعض.'}</p>{demo.branches.map((b: any) => <div key={b.id}><h3>فرع {b.name}</h3><div className="chips">{b.tables.map((t: any) => <button key={t.token} onClick={() => { sfx.tap(); setTok(t.token); }}>{t.name}</button>)}</div></div>)}</div>}</>}</section>}
    <span className="frieze" /></main>;
}

/* ───── الصالة ───── */
type Tab = 'home' | 'games' | 'cup' | 'chat' | 'me';
function Hall() {
  const [tab, setTab] = useState<Tab>('home'), [open, setOpen] = useState(''), unread = useApp((s) => s.unread), me = useApp((s) => s.me)!, online = useApp((s) => s.lobby?.online ?? 1);
  const go = (t: Tab) => { sfx.tap(); setTab(t); scrollTo(0, 0); if (t === 'chat') set({ unread: 0 }); };
  useEffect(() => { if (tab === 'chat' && unread) set({ unread: 0 }); }, [tab, unread]);
  return <div className="hall"><header className="top"><Logo /><div className="here"><b>فرع {me.branch}، {me.table}</b><span className="live">{online === 1 ? 'أنت المتصل الآن' : `${online} متصلين الآن`}</span></div><button className="me" aria-label="حسابي" onClick={() => go('me')}><Avatar n={me.avatar} s={46} /></button></header>
    <main key={tab} className="page">{tab === 'home' && <Home open={setOpen} go={go} />}{tab === 'games' && <Games open={setOpen} />}{tab === 'cup' && <Challenges />}{tab === 'chat' && <Chat />}{tab === 'me' && <Mine />}</main>
    <nav className="tabs" aria-label="التنقل">{([['home', 'الرئيسية', 'home'], ['games', 'الألعاب', 'games'], ['cup', 'التحديات', 'cup'], ['chat', 'الدردشة', 'chat'], ['me', 'حسابي', 'user']] as const).map(([k, l, i]) => <button key={k} aria-current={tab === k ? 'page' : undefined} onClick={() => go(k)}><Icon n={i} />{l}{k === 'chat' && unread > 0 && <em>{Math.min(99, unread)}</em>}</button>)}</nav>
    {open && <GameSheet id={open} onClose={() => setOpen('')} />}</div>;
}
const GameCard = ({ id, onClick, wide }: { id: string; onClick: () => void; wide?: boolean }) => { const m = META[id]!, n = useApp((s) => s.lobby?.playing[id] ?? 0); return <button className={`gcard ${wide ? 'wide' : ''}`} style={{ background: m.cover, color: m.fg }} onClick={() => { sfx.tap(); onClick(); }}><Art id={id} /><span className="gc-t"><b>{m.name}</b><span>{wide ? m.tagline : countLabel(m.players)}</span></span>{n > 0 && <em>{n} يلعبون</em>}</button>; };
/** الغرف اللي تنتظر لاعبين. مع id تعرض غرف لعبة واحدة. */
export function OpenRooms({ id, skip, onJoin }: { id?: string; skip?: string; onJoin?: () => void }) {
  const rooms = useApp((s) => s.lobby?.rooms ?? NONE).filter((r) => (!id || r.gameId === id) && r.code !== skip); if (!rooms.length) return null;
  return <section className="open"><h2>{id ? 'ينتظرونك الآن' : 'غرف تنتظر لاعبين'}</h2><div className="rail">{rooms.map((r) => <button key={r.code} className="rcard" onClick={() => { send({ t: 'join', code: r.code }); onJoin?.(); }}><Art id={r.gameId} /><span><b>{id ? r.host : META[r.gameId]!.name}</b><span>{id ? r.table : `${r.host}، ${r.table}`}</span></span><i>{r.taken}/{r.size}</i></button>)}</div></section>;
}
const NONE: never[] = [];
export const NoOne = () => <p className="cap">ما فيه لاعبين متاحين الآن. تأكد أن أصحابك داخلين اللعبة ومختارين <b>نفس الفرع</b>.</p>;
export const PRow = ({ p, onClick }: { p: { nick: string; avatar: number; table: string; wait: string }; onClick: () => void }) => <button className="prow" onClick={onClick}><Avatar n={p.avatar} s={40} /><b>{p.nick}</b><i>{p.wait ? `ينتظر في ${META[p.wait]!.name}` : p.table}</i></button>;
function Home({ open, go }: { open: (id: string) => void; go: (t: Tab) => void }) {
  const games = useApp((s) => s.games), ads = useApp((s) => s.ads), [code, setCode] = useState(''), last = ls.get('fmp.last'), first = games.includes(last) ? last : games[0], rest = games.filter((g) => g !== first);
  return <>{ads.map((a, i) => <p key={i} className="ad">{a}</p>)}<OpenRooms />
    {first && <GameCard id={first} wide onClick={() => open(first)} />}
    <section><h2>اختر لعبتك</h2><div className="grid">{rest.slice(0, 8).map((g) => <GameCard key={g} id={g} onClick={() => open(g)} />)}</div>{rest.length > 8 && <Btn kind="soft" className="wide" onClick={() => go('games')}>كل الألعاب ({games.length})</Btn>}</section>
    <form className="codebox" onSubmit={(e) => { e.preventDefault(); if (code.length === 4) send({ t: 'join', code }); }}><label htmlFor="rc">معك رمز دعوة؟</label><input id="rc" dir="ltr" value={code} maxLength={4} placeholder="ABCD" autoCapitalize="characters" autoComplete="off" onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z]/g, ''))} /><Btn type="submit" disabled={code.length !== 4}>دخول</Btn></form></>;
}
function Games({ open }: { open: (id: string) => void }) {
  const games = useApp((s) => s.games), [f, setF] = useState('all'); const L = games.filter((g) => { const m = META[g]!; return f === 'all' || (f === 'solo' ? m.bots : f === 'two' ? m.players[0] <= 2 : m.players[1] >= 4); });
  return <><h1>الألعاب</h1><OpenRooms /><Seg label="تصفية" v={f} set={setF} items={[['all', 'الكل'], ['solo', 'فردي'], ['two', 'لاعبان'], ['four', '4 فأكثر']]} /><div className="grid">{L.map((g) => <GameCard key={g} id={g} onClick={() => open(g)} />)}</div></>;
}
function GameSheet({ id, onClose }: { id: string; onClose: () => void }) {
  useEffect(() => warm(id), [id]);
  const m = META[id]!, people = useApp((s) => s.lobby?.people ?? []), free = people.filter((p) => !p.busy), [v, setV] = useState(m.variants[0]!.id), vr = m.variants.find((x) => x.id === v)!, [n, setN] = useState(m.bots ? Math.max(2, vr.players.includes(4) && id === 'baloot' ? 4 : vr.players[0]!) : vr.players[0]!), [who, setWho] = useState(false);
  const num = vr.players.includes(n) ? n : vr.players[0]!; const go = (o: any) => { ls.set('fmp.last', id); send({ game: id, variant: v, players: num, ...o }); onClose(); };
  return <Sheet onClose={onClose} title={m.name} className="game"><div className="gs-hero" style={{ background: m.cover, color: m.fg }}><Art id={id} /><h2>{m.name}</h2><p>{m.tagline}</p></div>
    <div className="gs-body">{!who && <OpenRooms id={id} onJoin={onClose} />}{m.variants.length > 1 && <Seg label="النمط" v={v} set={setV} items={m.variants.map((x) => [x.id, x.name])} />}{vr.players.length > 1 && <Seg label="عدد اللاعبين" v={num} set={setN} items={vr.players.map((x) => [x, String(x)])} />}{vr.players.length > 1 && <p className="cap">عدد اللاعبين{vr.hint ? `. ${vr.hint}` : ''}</p>}
      {who ? <div className="who"><h3>تحدَّ لاعبًا أو طاولة في فرعك</h3>{!free.length && <NoOne />}{[...new Map(free.map((p) => [p.tableId, p.table]))].map(([t, name]) => <button key={t} className="prow" onClick={() => go({ t: 'invite', table: t })}><span className="tbl">{name.replace(/\D+/g, '') || 'ط'}</span><b>كل {name}</b><i>تحدّي طاولة</i></button>)}{free.map((p) => <PRow key={p.id} p={p} onClick={() => go({ t: 'invite', id: p.id })} />)}</div>
        : <div className="ways">{m.bots && <Btn className="wide" onClick={() => go({ t: 'create', bots: true })}>العب ضد الكمبيوتر</Btn>}<Btn kind={m.bots ? 'soft' : 'main'} className="wide" onClick={() => go({ t: 'create', visibility: 'table' })}>مع أصحابي على الطاولة</Btn><Btn kind="soft" className="wide" onClick={() => go({ t: 'quick' })}>مطابقة سريعة في الفرع</Btn><div className="row"><Btn kind="line" onClick={() => setWho(true)}>تحدّي لاعب</Btn><Btn kind="line" onClick={() => go({ t: 'create', visibility: 'private' })}>غرفة برمز</Btn></div></div>}</div></Sheet>;
}
function Challenges() {
  const lobby = useApp((s) => s.lobby), me = useApp((s) => s.me)!, [span, setSpan] = useState<'day' | 'week'>('day'), b = lobby?.board[span];
  return <><h1>التحديات</h1>{lobby?.tours.map((t) => <TourCard key={t.id} t={t} me={me.id} />)}{!lobby?.tours.length && <p className="empty">ما فيه بطولات مفتوحة الحين. تابع الإعلانات من الموظفين.</p>}
    <section><h2>لوحة الترتيب</h2><Seg label="المدة" v={span} set={setSpan} items={[['day', 'اليوم'], ['week', 'الأسبوع']]} />{!b?.players.length ? <p className="empty">أول مباراة تكسبها ترفع اسمك هنا.</p> : <ol className="board">{b.players.map((p, i) => <li key={i} className={i < 3 ? 'top3' : ''}><i>{i + 1}</i><Avatar n={p.avatar} s={i < 3 ? 48 : 38} /><b>{p.nick}</b><span>{p.wins} فوز</span><em>{p.pts}</em></li>)}</ol>}</section>
    {!!b?.tables.length && <section><h2>أقوى الطاولات</h2><ol className="board">{b.tables.map((t, i) => <li key={i}><i>{i + 1}</i><b>{t.name}</b><em>{t.pts}</em></li>)}</ol></section>}<p className="cap">النقاط رمزية للمنافسة فقط، ولا تُستبدل بمال ولا جوائز نقدية.</p></>;
}
export function TourCard({ t, me }: { t: Tour; me: string }) {
  const m = META[t.gameId]!, inIt = t.players.some((p) => p.id === me), g = t.rounds.flat().find((x) => x.live && x.ids.includes(me)), last = t.rounds.at(-1)?.[0], champ = t.status === 'done' && last ? (last.winner === last.ids[0] ? last.a : last.b) : '';
  return <article className="tour" style={{ background: m.bg, color: m.fg }}><Art id={t.gameId} /><h3>{t.name}</h3><p>{m.name}{t.cross ? '، بطولة مشتركة بين الفرعين' : ''}، {t.players.length} من {t.size}</p>
    {champ && <p className="champ">البطل: {champ}</p>}{t.rounds.length > 0 && <div className="rounds">{t.rounds.map((r, i) => <div key={i}>{r.map((x, j) => <span key={j} className={x.live ? 'live' : ''}><b className={x.winner && x.winner === x.ids[0] ? 'w' : ''}>{x.a}</b><b className={x.winner && x.winner === x.ids[1] ? 'w' : ''}>{x.b || 'تأهل مباشر'}</b></span>)}</div>)}</div>}
    {me && (g ? <Btn onClick={() => send({ t: 'tour', k: 'enter', id: t.id })}>ادخل مباراتك</Btn> : t.status === 'open' && (inIt ? <Btn kind="line" onClick={() => send({ t: 'tour', k: 'out', id: t.id })}>إلغاء تسجيلي</Btn> : <Btn disabled={t.players.length >= t.size} onClick={() => send({ t: 'tour', k: 'join', id: t.id })}>سجّلني، مجانًا</Btn>))}</article>;
}
function Chat() { const chat = useApp((s) => s.chat), on = useApp((s) => s.branchChat), me = useApp((s) => s.me)!; return <><h1>دردشة فرع {me.branch}</h1>{on ? <ChatBox msgs={chat} scope="branch" /> : <p className="empty">الدردشة العامة مغلقة حاليًا. تقدر تسولف داخل غرف اللعب.</p>}</>; }
export function ChatBox({ msgs, scope }: { msgs: Msg[]; scope: 'room' | 'branch' }) {
  const me = useApp((s) => s.me)!, [t, setT] = useState(''), [sel, setSel] = useState<Msg | null>(null), end = useRef<HTMLDivElement>(null);
  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }); }, [msgs.length]);
  return <div className="chatbox"><div className="msgs">{!msgs.length && <p className="empty">ابدأ السالفة. خلّ الكلام لطيف، ولا تشارك رقمك.</p>}{msgs.map((m) => <button key={m.id} className={`msg ${m.pid === me.id ? 'mine' : ''}`} onClick={() => m.pid !== me.id && setSel(m)}>{m.pid !== me.id && <Avatar n={m.avatar} s={34} />}<span>{m.pid !== me.id && <b>{m.nick}</b>}{m.text}</span></button>)}<div ref={end} /></div>
    <form onSubmit={(e) => { e.preventDefault(); if (t.trim()) { send({ t: 'chat', scope, text: t }); setT(''); } }}><input id={`chat-${scope}`} value={t} onChange={(e) => setT(e.target.value)} maxLength={160} placeholder="اكتب رسالة" aria-label="رسالة" autoComplete="off" /><button type="submit" className="send" aria-label="إرسال" disabled={!t.trim()}><Icon n="send" /></button></form>
    {sel && <PlayerSheet id={sel.pid} nick={sel.nick} avatar={sel.avatar} msg={sel} onClose={() => setSel(null)} />}</div>;
}
export function PlayerSheet({ id, nick, avatar, msg, onClose }: { id: string; nick: string; avatar: number; msg?: Msg; onClose: () => void }) {
  const blocked = useApp((s) => s.me!.blocked.includes(id)), [rep, setRep] = useState(false);
  return <Sheet onClose={onClose} title={nick}><div className="psheet"><Avatar n={avatar} s={84} /><h2>{nick}</h2>{msg && <blockquote>{msg.text}</blockquote>}{rep ? <><p>وش سبب البلاغ؟</p>{['كلام مسيء', 'إزعاج متكرر', 'اسم غير لائق', 'سلوك غير رياضي'].map((r) => <Btn key={r} kind="soft" className="wide" onClick={() => { send({ t: 'report', id, msg: msg?.id, reason: r }); onClose(); }}>{r}</Btn>)}</> : <><Btn kind="soft" className="wide" onClick={() => { send({ t: 'block', id, on: !blocked }); toast(blocked ? 'رجعت رسائله تظهر لك' : 'ما عاد تشوف رسائله ولا دعواته'); onClose(); }}>{blocked ? 'إلغاء الكتم والحظر' : 'كتم وحظر'}</Btn><Btn kind="bad" className="wide" onClick={() => setRep(true)}>إبلاغ الإدارة</Btn></>}</div></Sheet>;
}
export const MuteBtn = () => { const [m, s] = useState(isMuted()); return <button className="ib" aria-label={m ? 'تشغيل الصوت' : 'كتم الصوت'} aria-pressed={m} onClick={() => { setMuted(!m); s(!m); }}><Icon n={m ? 'mute' : 'sound'} /></button>; };
function Mine() {
  const me = useApp((s) => s.me)!, menu = useApp((s) => s.menuUrl), [nick, setNick] = useState(me.nick), [av, setAv] = useState(me.avatar), [mu, setMu] = useState(isMuted()), left = Math.max(0, Math.round((me.expiresAt - useNow(30_000)) / 60_000));
  return <><div className="mine"><Avatar n={av} s={120} /><h1>{me.nick}</h1><p>فرع {me.branch}، {me.table}. باقي على جلستكم {left >= 60 ? `${Math.floor(left / 60)} س ${left % 60} د` : `${left} دقيقة`}</p></div>
    <section className="form"><label>الاسم المستعار<input id="pn" value={nick} maxLength={16} onChange={(e) => setNick(e.target.value)} /></label><div className="avs">{Array.from({ length: 12 }, (_, i) => <button key={i} aria-label={`شخصية ${i + 1}`} aria-pressed={av === i} onClick={() => setAv(i)}><img src={`/art/av${i}.webp`} alt="" /></button>)}</div><Btn className="wide" disabled={nick.trim().length < 2 || (nick === me.nick && av === me.avatar)} onClick={() => send({ t: 'profile', nick, avatar: av })}>حفظ</Btn></section>
    <section className="list"><button onClick={() => { setMuted(!mu); setMu(!mu); }}><Icon n={mu ? 'mute' : 'sound'} />المؤثرات الصوتية<i>{mu ? 'مكتومة' : 'مفعّلة'}</i></button>{menu && <a href={menu} target="_blank" rel="noreferrer"><Icon n="cup" />منيو الفرع<i>يفتح بصفحة جديدة</i></a>}<button onClick={() => signOut('طلعت من الصالة. امسح رمز الطاولة متى ما ودّك ترجع.')}><Icon n="back" />خروج من الصالة</button></section>
    <p className="cap">نحفظ اسمك المستعار ونتائج مبارياتك لتسعة أيام للوحة الترتيب فقط. ما نجمع رقمك ولا موقعك.</p></>;
}
export { connect };
