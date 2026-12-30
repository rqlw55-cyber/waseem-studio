import { useEffect, useRef } from 'react';
import { GameScene, type Game3D, type View } from './core';
import { drop3d } from './support';
/** يربط حالة المباراة بالمشهد: المشهد يعرض فقط، والقرار دائمًا من الخادم. */
export function Scene<D>({ make, data, view, label, on }: { make: (g: GameScene) => Game3D<D>; data: D; view: View; label: string; on?: (g: GameScene | null) => void }) {
  const host = useRef<HTMLDivElement>(null), g = useRef<GameScene | null>(null), cur = useRef(data); cur.current = data;
  useEffect(() => { let s: GameScene | null = null; try { s = new GameScene(host.current!, label, view, drop3d); s.game = make(s); s.game.update(cur.current, true); s.resize(); g.current = s; on?.(s); } catch (e) { console.warn('3d', e); s?.dispose(); drop3d(); return; } return () => { g.current = null; on?.(null); s!.dispose(); }; }, []);
  const first = useRef(true); useEffect(() => { if (first.current) { first.current = false; return; } const s = g.current; if (s) { s.game!.update(data, false); s.kick(); } }, [data]);
  return <div ref={host} className="g3" />;
}
