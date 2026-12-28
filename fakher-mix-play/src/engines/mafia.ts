import { type Engine, type Rng, must, isInt, pick, range, shuffle } from './types';

export type Role = 'mafia' | 'doctor' | 'detective' | 'citizen';
interface S { n: number; roles: Role[]; alive: boolean[]; phase: 'night' | 'day' | 'vote' | 'end'; day: number; acts: (number | null)[]; checks: { seat: number; target: number; mafia: boolean }[]; news: string; out: number; outRole: Role | null; votes: (number | null)[]; winner: '' | 'mafia' | 'town' }
type A = { k: 'target'; t: number } | { k: 'ready' } | { k: 'vote'; t: number };
const living = (s: S) => range(s.n).filter((i) => s.alive[i]);
const clear = (s: S) => { s.acts = Array(s.n).fill(null); s.votes = Array(s.n).fill(null); };
function check(s: S) { const m = living(s).filter((i) => s.roles[i] === 'mafia').length, t = living(s).length - m; if (!m) s.winner = 'town'; else if (m >= t) s.winner = 'mafia'; if (s.winner) s.phase = 'end'; return !!s.winner; }
function top(votes: number[], rng: Rng, tie: 'none' | 'random'): number { const c = new Map<number, number>(); votes.forEach((v) => v >= 0 && c.set(v, (c.get(v) ?? 0) + 1)); if (!c.size) return -1; const m = Math.max(...c.values()), w = [...c].filter(([, n]) => n === m).map(([k]) => k); return w.length === 1 ? w[0]! : tie === 'none' ? -1 : pick(w, rng); }
function dawn(s: S, rng: Rng) {
  const by = (r: Role) => living(s).filter((i) => s.roles[i] === r).map((i) => s.acts[i] ?? -1);
  const kill = top(by('mafia'), rng, 'random'), save = by('doctor')[0] ?? -1;
  range(s.n).forEach((i) => { if (s.alive[i] && s.roles[i] === 'detective' && s.acts[i] != null && s.acts[i]! >= 0) s.checks.push({ seat: i, target: s.acts[i]!, mafia: s.roles[s.acts[i]!] === 'mafia' }); });
  s.out = -1; s.outRole = null;
  if (kill >= 0 && kill !== save) { s.alive[kill] = false; s.out = kill; s.outRole = s.roles[kill]!; s.news = 'killed'; } else s.news = kill >= 0 ? 'saved' : 'quiet';
  clear(s); if (!check(s)) s.phase = 'day';
}
function count(s: S, rng: Rng) { const t = top(s.votes.map((v) => v ?? -1), rng, 'none'); s.out = t; s.outRole = t >= 0 ? s.roles[t]! : null; if (t >= 0) s.alive[t] = false; s.news = t >= 0 ? 'voted' : 'tie'; clear(s); if (!check(s)) { s.phase = 'night'; s.day++; } }

export const mafia: Engine<S, A> = {
  id: 'mafia', name: 'مافيا الجلسة', tagline: 'أدوار سرية ونقاش وتصويت', bots: false,
  variants: [{ id: 'classic', name: 'كلاسيك', players: [5, 6, 7, 8, 9, 10], hint: 'يفضل تكونون حول طاولة وحدة' }],
  setup(n, _v, rng) { const m = n >= 9 ? 3 : n >= 7 ? 2 : 1; const roles = shuffle<Role>([...range(m).map(() => 'mafia' as Role), 'doctor', 'detective', ...range(n - m - 2).map(() => 'citizen' as Role)], rng); const s: S = { n, roles, alive: Array(n).fill(true), phase: 'night', day: 1, acts: [], checks: [], news: '', out: -1, outRole: null, votes: [], winner: '' }; clear(s); return s; },
  actors: (s) => (s.phase === 'end' ? [] : living(s).filter((i) => (s.phase === 'vote' ? s.votes[i] === null : s.acts[i] === null && (s.phase === 'day' || s.roles[i] !== 'citizen')))),
  apply(s, seat, a, rng) {
    if (s.phase === 'day') { must(a?.k === 'ready', 'انتظر التصويت'); s.acts[seat] = 1; if (living(s).every((i) => s.acts[i] !== null)) { clear(s); s.phase = 'vote'; } return s; }
    must((a?.k === 'target' || a?.k === 'vote') && isInt(a.t, -1, s.n - 1) && (a.t === -1 || s.alive[a.t]), 'اختر لاعبًا موجودًا');
    if (s.phase === 'vote') { must(a.k === 'vote' && a.t !== seat, 'ما تصوّت على نفسك'); s.votes[seat] = a.t; if (living(s).every((i) => s.votes[i] !== null)) count(s, rng); return s; }
    must(a.k === 'target', 'اختر هدفك'); const r = s.roles[seat]!;
    must(r === 'doctor' || a.t !== seat, 'ما تختار نفسك'); must(r !== 'mafia' || a.t < 0 || s.roles[a.t] !== 'mafia', 'هذا من فريقك');
    s.acts[seat] = a.t; if (!mafia.actors(s).length) dawn(s, rng); return s;
  },
  timeout(s, rng) { if (s.phase === 'night') dawn(s, rng); else if (s.phase === 'day') { clear(s); s.phase = 'vote'; } else if (s.phase === 'vote') count(s, rng); return s; },
  view(s, seat) {
    const r = seat >= 0 ? s.roles[seat]! : null, all = s.phase === 'end';
    return { n: s.n, phase: s.phase, day: s.day, alive: s.alive, news: s.news, out: s.out, outRole: s.outRole, winner: s.winner, role: r, acted: seat >= 0 && (s.phase === 'vote' ? s.votes[seat] !== null : s.acts[seat] !== null), myPick: seat >= 0 ? s.acts[seat] : null,
      roles: s.roles.map((x, i) => (all || i === seat || (r === 'mafia' && x === 'mafia') ? x : null)), checks: s.checks.filter((c) => c.seat === seat || all), votes: s.phase === 'vote' ? s.votes.map((v) => v !== null) : [], pending: s.phase === 'night' ? 0 : mafia.actors(s).length };
  },
  bot(s, seat, rng) { if (s.phase === 'day') return { k: 'ready' }; const r = s.roles[seat]; const o = living(s).filter((i) => i !== seat && !(r === 'mafia' && s.roles[i] === 'mafia')); return { k: s.phase === 'vote' ? 'vote' : 'target', t: pick(o, rng) }; },
  result: (s) => (!s.winner ? null : { winners: range(s.n).filter((i) => (s.roles[i] === 'mafia') === (s.winner === 'mafia')), reason: s.winner === 'mafia' ? 'سيطرت المافيا' : 'كشف أهل الجلسة المافيا' }),
  turnMs: (s) => (s.phase === 'night' ? 30_000 : s.phase === 'day' ? 90_000 : 35_000),
};
