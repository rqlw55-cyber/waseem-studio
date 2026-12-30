import { useEffect, useRef, useState, type ReactNode } from 'react';
import { sfx } from './sound';
import { useApp, getState } from './net';

export const Art = ({ id, className = '' }: { id: string; className?: string }) => <img className={`art ${className}`} src={`/art/${id}.webp`} alt="" draggable={false} decoding="async" />;
export const Avatar = ({ n, s = 44 }: { n: number; s?: number }) => <span className="avatar" style={{ width: s, height: s }}>{n < 0 ? <svg viewBox="0 0 40 40"><rect x="8" y="13" width="24" height="18" rx="6" fill="var(--ink)" /><circle cx="15" cy="21" r="3" fill="var(--ground)" /><circle cx="25" cy="21" r="3" fill="var(--ground)" /><path d="M20 13V7" stroke="var(--ink)" strokeWidth="2.5" /><circle cx="20" cy="6" r="2.6" fill="var(--accent)" /><path d="M15 27h10" stroke="var(--ground)" strokeWidth="2" /></svg> : <img src={`/art/av${n}.webp`} alt="" />}</span>;
type B = { children: ReactNode; onClick?: () => void; kind?: 'main' | 'soft' | 'line' | 'bad'; disabled?: boolean; className?: string; type?: 'button' | 'submit'; label?: string };
export const Btn = ({ children, onClick, kind = 'main', disabled, className = '', type = 'button', label }: B) => <button type={type} aria-label={label} className={`btn ${kind} ${className}`} disabled={disabled} onClick={() => { sfx.tap(); onClick?.(); }}>{children}</button>;
const P: Record<string, ReactNode> = {
  home: <path d="M4 11l8-7 8 7v8a1.5 1.5 0 0 1-1.5 1.5H15v-6H9v6H5.500A1.500 1.500 0 0 1 4 19z" />, games: <><rect x="4" y="4" width="16" height="16" rx="4.500" /><circle cx="9" cy="9" r="1.500" className="dot" /><circle cx="15" cy="15" r="1.500" className="dot" /><circle cx="15" cy="9" r="1.500" className="dot" /><circle cx="9" cy="15" r="1.500" className="dot" /></>,
  cup: <path d="M7 4h10v6a5 5 0 0 1-10 0zM7 6H4v1.500A3.500 3.500 0 0 0 7.500 11M17 6h3v1.500a3.500 3.500 0 0 1-3.500 3.500M12 15v3M8.500 20.500h7" />, chat: <path d="M4 6.500A2.500 2.500 0 0 1 6.500 4h11A2.500 2.500 0 0 1 20 6.500v7a2.500 2.500 0 0 1-2.500 2.500H11l-5 4v-4.200A2.500 2.500 0 0 1 4 13.500z" />, user: <><circle cx="12" cy="8.500" r="4" /><path d="M4.500 20c.8-4 3.800-6 7.500-6s6.700 2 7.500 6" /></>,
  close: <path d="M6 6l12 12M18 6L6 18" />, sound: <path d="M4 9.500v5h3.500L12 19V5L7.500 9.500zM15.500 9a4 4 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11" />, mute: <path d="M4 9.500v5h3.500L12 19V5L7.500 9.500zM16 9.500l5 5M21 9.500l-5 5" />, more: <><circle cx="5" cy="12" r="1.400" className="dot" /><circle cx="12" cy="12" r="1.400" className="dot" /><circle cx="19" cy="12" r="1.400" className="dot" /></>,
  send: <path d="M20 4L3.500 11l6.500 2.500L12.500 20z" />, copy: <><rect x="8" y="8" width="12" height="12" rx="2.500" /><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" /></>, undo: <path d="M8 6L4 10l4 4M4 10h10a5 5 0 0 1 0 10h-3" />, view: <><path d="M12 3.500l7.500 4.200v8.600L12 20.500l-7.500-4.200V7.700z" /><path d="M4.500 7.700L12 12l7.500-4.300M12 12v8.500" /></>, help: <><circle cx="12" cy="12" r="8.500" /><path d="M9.500 9.500a2.500 2.500 0 1 1 3.500 2.300c-.7.3-1 .8-1 1.700M12 16.500v.2" /></>, back: <path d="M9 5l7 7-7 7" />, trash: <path d="M5 7h14M10 7V4.500h4V7M7 7l1 13h8l1-13" />,
};
export const Icon = ({ n, s = 24 }: { n: string; s?: number }) => <svg className="icon" width={s} height={s} viewBox="0 0 24 24" aria-hidden>{P[n]}</svg>;
export function Sheet({ children, onClose, title, className = '' }: { children: ReactNode; onClose: () => void; title: string; className?: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = ref.current!; if (!d.open) d.showModal(); }, []);
  return <dialog ref={ref} className={`sheet ${className}`} aria-label={title} onCancel={(e) => { e.preventDefault(); onClose(); }} onClick={(e) => { if (e.target === ref.current) onClose(); }}><div className="sheet-in"><button className="x" aria-label="إغلاق" onClick={onClose}><Icon n="close" /></button>{children}</div></dialog>;
}
export function Logo({ big }: { big?: boolean }) {
  const b = useApp((s) => s.brand); if (!b) return null;
  const src = big ? b.logo : b.mark || b.logo, word = <i>{b.tagline}</i>;
  return src ? <span className={`wordmark ${big ? 'big has-img' : ''}`}><img className={`logo-img ${big ? 'big' : ''}`} src={src} alt={b.name} />{word}</span> : <span className={`wordmark ${big ? 'big' : ''}`}><b>{b.name}</b>{word}</span>;
}
export function useNow(ms: number, on = true) { const [n, s] = useState(Date.now()); useEffect(() => { if (!on) return; const i = setInterval(() => s(Date.now()), ms); return () => clearInterval(i); }, [ms, on]); return n; }
export function Clock({ until, total = 25_000 }: { until: number; total?: number }) {
  const now = useNow(250, until > 0) + getState().skew, left = Math.max(0, until - now); if (!until) return null;
  return <span className={`clock ${left < 6000 ? 'hot' : ''}`} aria-label="الوقت المتبقي"><svg viewBox="0 0 36 36"><circle cx="18" cy="18" r="15" /><circle cx="18" cy="18" r="15" pathLength="1" strokeDasharray={`${Math.min(1, left / total)} 1`} className="arc" /></svg><b>{Math.ceil(left / 1000)}</b></span>;
}
export const Seg = <T extends string | number>({ v, set, items, label }: { v: T; set: (x: T) => void; items: [T, string][]; label: string }) => <div className="seg" role="radiogroup" aria-label={label}>{items.map(([k, t]) => <button key={k} role="radio" aria-checked={k === v} onClick={() => { sfx.tap(); set(k); }}>{t}</button>)}</div>;

/* ورق اللعب */
export function Suit({ s, size = 20 }: { s: string; size?: number }) {
  const d = SUIT_D;
  return <svg width={size} height={size} viewBox="0 0 24 24" className={s === 'H' || s === 'D' ? 'red' : 'blk'}><path d={d[s]} /></svg>;
}
export const SUIT_D: Record<string, string> = { H: 'M12 21C5 15.500 2.500 12 2.500 8.300A4.800 4.800 0 0 1 12 6.500a4.800 4.800 0 0 1 9.500 1.800C21.500 12 19 15.500 12 21z', D: 'M12 1.800L19.500 12 12 22.200 4.500 12z', S: 'M12 2C6 8 3 10.500 3 14.300a4.300 4.300 0 0 0 7.900 2.300L9.300 22h5.400l-1.600-5.400a4.300 4.300 0 0 0 7.900-2.300C21 10.500 18 8 12 2z', C: 'M12 2a4.600 4.600 0 0 0-3.900 7A4.700 4.700 0 1 0 10.900 16L9.300 22h5.400l-1.600-6a4.700 4.700 0 1 0 2.800-7A4.600 4.600 0 0 0 12 2z' };
export const SUIT_AR: Record<string, string> = { S: 'سبيت', H: 'هاص', D: 'ديمن', C: 'شيريا' };
export function PlayingCard({ c, onClick, dim, sel, small }: { c: string; onClick?: () => void; dim?: boolean; sel?: boolean; small?: boolean }) {
  const r = c[1] === 'T' ? '10' : c[1], s = c[0]!, El = onClick ? 'button' : 'div';
  return <El className={`pcard ${s === 'H' || s === 'D' ? 'red' : ''} ${dim ? 'dim' : ''} ${sel ? 'sel' : ''} ${small ? 'small' : ''}`} onClick={onClick} aria-label={`${r} ${SUIT_AR[s]}`}><span className="pc-r">{r}</span><span className="pc-s"><Suit s={s} size={14} /></span><span className="pc-m"><Suit s={s} size={small ? 20 : 32} /></span></El>;
}
export const Die = ({ v, roll, onClick, color = '' }: { v: number; roll?: boolean; onClick?: () => void; color?: string }) => { const p = { 0: [], 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] }[v] ?? []; const El = onClick ? 'button' : 'div'; return <El className={`die ${roll ? 'roll' : ''} ${color}`} onClick={onClick} aria-label={onClick ? 'ارمِ النرد' : `نرد ${v}`}>{Array.from({ length: 9 }, (_, i) => <i key={i} className={(p as number[]).includes(i) ? 'on' : ''} />)}</El>; };
