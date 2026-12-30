import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { P } from './types';
import { free, type Body } from '../../engines/physics';
import { SR, BX, strikerPos, seatSide } from '../../engines/carrom';
import { PH, PR, PW, legalFirst } from '../../engines/pool';
import { Scene } from '../three/Scene';
import type { GameScene } from '../three/core';
import type { CueTable } from '../three/table';
import { carrom3d } from '../three/carrom';
import { pool3d } from '../three/pool';
import { Icon } from '../ui';
import { onAim, sendAim } from '../net';

const mix = (p: number) => (p < 0.5 ? `color-mix(in oklab, #c08a3a ${p * 200}%, #a9ad7c)` : `color-mix(in oklab, #8a2f3a ${(p - 0.5) * 200}%, #c08a3a)`);
/** شريط القوة: يعرض القوة أثناء سحب المضرب، ويمكن سحبه هو نفسه كطريقة بديلة. */
function Power({ p, ready, run, set, fire, tall }: { p: number; ready: boolean; run: boolean; set: (p: number) => void; fire: (p: number) => void; tall?: boolean }) {
  const bar = useRef<HTMLDivElement>(null), at = (e: React.PointerEvent) => { const b = bar.current!.getBoundingClientRect(); return Math.max(0, Math.min(1, tall ? (e.clientY - b.top - 16) / (b.height - 32) : (b.right - e.clientX - 16) / (b.width - 32))); }, out = (e: React.PointerEvent) => { const b = bar.current!.getBoundingClientRect(); return tall ? e.clientX < b.left - 90 || e.clientX > b.right + 90 : e.clientY < b.top - 90 || e.clientY > b.bottom + 90; }, held = useRef(0);
  return <div ref={bar} className={`pw ${tall ? 'tall' : ''} ${ready ? '' : 'off'}`} style={{ '--p': p, '--pc': mix(p) } as any} role="slider" aria-label="قوة الضربة، اسحب ثم اترك" aria-valuenow={Math.round(p * 100)} aria-valuemin={0} aria-valuemax={100} tabIndex={0}
    onKeyDown={(e) => { if (!ready) return; if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') set(Math.min(1, p + 0.05)); if (e.key === 'ArrowRight' || e.key === 'ArrowDown') set(Math.max(0, p - 0.05)); if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fire(p); } }}
    onPointerDown={(e) => { if (ready) { e.currentTarget.setPointerCapture(e.pointerId); set((held.current = at(e))); } }} onPointerMove={(e) => { if (ready && e.currentTarget.hasPointerCapture(e.pointerId)) set((held.current = out(e) ? 0 : at(e))); }} onPointerUp={(e) => { if (!ready) return; const v = out(e) ? 0 : held.current; held.current = 0; fire(v); }} onPointerCancel={() => { held.current = 0; set(0); }}>
    <i /><b dir="ltr">{run ? '' : `${Math.round(p * 100)}%`}</b></div>;
}
interface CP { make: (g: GameScene) => CueTable; view: { el: number; az: number; fov?: number }; label: string; bodies: Body[]; shot: any; cue: { x: number; y: number; r: number } | null; my: boolean; seat: number; note: string; onShoot: (dx: number, dy: number, p: number) => void; place?: (x: number, y: number) => void; below?: ReactNode; side?: (t: CueTable | null) => ReactNode; low?: boolean; tall?: boolean; hint: string }
function CueView({ make, view, label, bodies, shot, cue, my, seat, note, onShoot, place, below, side, low, tall, hint }: CP) {
  const [p, setP] = useState(0), [run, setRun] = useState(false), [cam, setCam] = useState<'main' | 'top' | 'low'>('main'), tb = useRef<CueTable | null>(null), gs = useRef<GameScene | null>(null), sent = useRef(false), hold = useRef(onShoot); hold.current = (dx, dy, q) => { if (!sent.current) { sent.current = true; onShoot(dx, dy, q); } };
  useEffect(() => { sent.current = false; }, [bodies, my]); const data = useMemo(() => ({ bodies, shot, cue, my, seat }), [bodies, shot, cue?.x, cue?.y, my, seat]), ready = my && !run;
  if (tb.current) tb.current.hooks.place = place ?? null; useEffect(() => { if (tb.current) tb.current.hooks.place = place ?? null; });
  useEffect(() => { if ((run || !my) && cam === 'low') { setCam('main'); gs.current?.low(null); } }, [run, my]);
  useEffect(() => onAim((a) => tb.current?.remote(a)), []); useEffect(() => { if (my) setP(0); }, [my]);
  const set = (q: number) => { setP(q); tb.current?.setPower(q); }, fire = (q: number) => { tb.current?.shoot(q); setP(0); };
  const next = () => { const c = cam === 'main' ? 'top' : cam === 'top' && low && ready ? 'low' : 'main', s = gs.current, t = tb.current; if (!s || !t) return; if (c === 'low' && t.d.cue) { const o = t.d.cue, [dx, dy] = t.dir, x = o.x - PW / 2, z = o.y - PH / 2; s.low({ p: [x - dx * 26, 13, z - dy * 26], look: [x + dx * 22, 0, z + dy * 22], fov: 48 }); } else { s.low(null); s.look({ el: c === 'top' ? 90 : view.el }); } setCam(c); };
  return <div className={`cue3 ${tall ? 'tall' : ''}`}><Scene make={(g) => { const t = make(g); tb.current = t; t.hooks = { power: (q) => setP(q), fire: (a, b, c) => hold.current(a, b, c), run: setRun, place: place ?? null, aim: (o, dx, dy, q) => sendAim({ x: o.x, y: o.y, dx, dy, p: q }) }; return t; }} data={data} view={view} label={label} on={(g) => { gs.current = g; if (!g) tb.current = null; }} />
    <div className="cctl">{side?.(tb.current)}<Power p={p} ready={ready} run={run} set={set} fire={fire} tall={tall} />{below}</div>
    <div className="cnote"><p aria-live="polite">{run ? '' : note || (ready ? hint : '')}</p><button className="ib" aria-label={{ main: 'رؤية من فوق', top: low && ready ? 'رؤية من خلف العصا' : 'الرؤية المائلة', low: 'الرؤية الأساسية' }[cam]} onClick={next}><Icon n="view" /></button></div></div>;
}
export function Carrom3({ st, seat, my, act }: P) {
  const [b, setB] = useState(0), side = seatSide(st.n, Math.max(0, seat)), [x, y] = strikerPos(side, b), ok = free(st.coins, x, y, SR);
  useEffect(() => { if (my) for (const v of [0, 0.15, -0.15, 0.3, -0.3, 0.5, -0.5, 0.8, -0.8]) if (free(st.coins, ...strikerPos(side, v), SR)) { setB(v); break; } }, [my, st.shots]);
  const bodies = useMemo(() => (my ? [{ id: 0, x, y, vx: 0, vy: 0, r: SR, m: 2.6, in: false }, ...st.coins] : st.coins), [st.coins, my, x, y]), tr = useRef<HTMLDivElement>(null), mv = (e: React.PointerEvent) => { const r = tr.current!.getBoundingClientRect(); setB(Math.max(-1, Math.min(1, ((e.clientX - r.left - 15) / (r.width - 30)) * 2 - 1))); };
  void BX; return <CueView make={carrom3d} view={{ el: 76, az: [0, 90, 180, 270][side]! }} label="لوح الكيرم، اسحب المضرب للخلف ثم اتركه، أو اسحب على اللوح للتوجيه" bodies={bodies} shot={st.shot} cue={my ? { x, y, r: SR } : null} my={my && ok} seat={seat} hint="اسحب ثم اترك" note={my && !ok ? 'المضرب فوق قطعة، حرّكه' : st.shot?.note || ''} onShoot={(dx, dy, p) => act({ b, dx, dy, p })}
    below={<div ref={tr} className={`slide ${my ? '' : 'off'}`} role="slider" dir="ltr" tabIndex={0} aria-label="مكان المضرب على الخط" aria-valuemin={-100} aria-valuemax={100} aria-valuenow={Math.round(b * 100)} style={{ '--b': (b + 1) / 2 } as any} onKeyDown={(e) => { if (my) { if (e.key === 'ArrowLeft') setB((v) => Math.max(-1, v - 0.05)); if (e.key === 'ArrowRight') setB((v) => Math.min(1, v + 0.05)); } }} onPointerDown={(e) => { if (my) { e.currentTarget.setPointerCapture(e.pointerId); mv(e); } }} onPointerMove={(e) => { if (my && e.currentTarget.hasPointerCapture(e.pointerId)) mv(e); }}><i /></div>} />;
}
/** أين تضرب العصا على الكرة: فوق = تتقدم، تحت = ترجع، الجنب = دوران مع الحافة. */
function Spin({ v, set, on }: { v: [number, number]; set: (v: [number, number]) => void; on: boolean }) {
  const el = useRef<HTMLButtonElement>(null), at = (e: React.PointerEvent) => { const b = el.current!.getBoundingClientRect(); let x = ((e.clientX - b.left) / b.width) * 2 - 1, y = 1 - ((e.clientY - b.top) / b.height) * 2; const l = Math.hypot(x, y), k = l > 0.8 ? 0.8 / l : 1; x *= k * 1.25; y *= k * 1.25; if (Math.hypot(x, y) < 0.18) x = y = 0; set([Math.round(x * 100) / 100, Math.round(y * 100) / 100]); };
  return <button ref={el} type="button" className="spin" disabled={!on} aria-label={`موضع الضرب على الكرة: ${v[0] || v[1] ? `${v[1] > 0 ? 'فوق' : v[1] < 0 ? 'تحت' : ''} ${v[0] > 0 ? 'يمين' : v[0] < 0 ? 'يسار' : ''}` : 'الوسط'}`} onPointerDown={(e) => { if (on) { e.currentTarget.setPointerCapture(e.pointerId); at(e); } }} onPointerMove={(e) => { if (on && e.currentTarget.hasPointerCapture(e.pointerId)) at(e); }} onKeyDown={(e) => { const d = { ArrowUp: [0, 0.2], ArrowDown: [0, -0.2], ArrowRight: [0.2, 0], ArrowLeft: [-0.2, 0] }[e.key]; if (d) { const x = v[0] + d[0]!, y = v[1] + d[1]!; if (Math.hypot(x, y) <= 1) set([x, y]); } }}><i style={{ left: `${50 + v[0] * 40}%`, top: `${50 - v[1] * 40}%` }} /></button>;
}
export function Pool3({ st, seat, my, act }: P) {
  const [xy, setXy] = useState<[number, number] | null>(null), [sp, setSp] = useState<[number, number]>([0, 0]); useEffect(() => { setXy(null); setSp([0, 0]); }, [st.shots]);
  const w = st.balls.find((b: Body) => b.id === 0)!, cx = xy?.[0] ?? w.x, cy = xy?.[1] ?? w.y, bs = useMemo(() => (xy ? st.balls.map((b: Body) => (b.id === 0 ? { ...b, x: cx, y: cy, in: false } : b)) : st.balls), [st.balls, cx, cy]), need = seat >= 0 ? legalFirst(st, seat) : 'open', who = st.shot && st.shot.seat === seat;
  const place = my && st.hand ? (x: number, y: number) => { const X = Math.max(PR, Math.min(st.breaking ? 25 : PW - PR, x)), Y = Math.max(PR, Math.min(PH - PR, y)); if (free(st.balls, X, Y, PR, 0)) setXy([X, Y]); } : undefined;
  const note = st.shot?.note ? `${st.shot.foul ? `${who ? 'خطأ عليك' : 'خطأ على خصمك'}: ` : ''}${st.shot.note}${my && st.hand ? '. الكرة بيدك' : ''}` : my && st.hand ? 'اسحب الكرة البيضاء لمكانها' : my ? { open: 'الطاولة مفتوحة', solid: 'عليك السادة (1 إلى 7)', stripe: 'عليك المخططة (9 إلى 15)', eight: 'أسقط الثمانية!' }[need as string]! : '';
  return <CueView make={pool3d} tall low view={{ el: 82, az: -90, fov: 14 }} label="طاولة البلياردو، اسحب للتصويب" bodies={bs} shot={st.shot} cue={{ x: cx, y: cy, r: PR }} my={my} seat={seat} place={place} note={note} hint="اسحب ثم اترك" onShoot={(dx, dy, p) => act({ dx, dy, p, ...(sp[0] || sp[1] ? { sx: sp[0], sy: sp[1] } : {}), ...(xy ? { x: cx, y: cy } : {}) })} side={() => <Spin v={sp} set={setSp} on={my} />} />;
}
