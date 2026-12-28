import { type Engine, type Rng, must, range, shuffle, sum } from './types';

export type Suit = 'S' | 'H' | 'D' | 'C';
export type Card = string; // مثل SA, HT
export const SUITS: Suit[] = ['S', 'H', 'D', 'C'];
export const RANKS = ['7', '8', '9', 'T', 'J', 'Q', 'K', 'A'];
const SUN_ORDER = '789JQKTA', HOKM_ORDER = '78QKTA9J';
const SUN_PTS: Record<string, number> = { A: 11, T: 10, K: 4, Q: 3, J: 2 };
const HOKM_PTS: Record<string, number> = { J: 20, 9: 14, A: 11, T: 10, K: 4, Q: 3 };

export interface Contract { type: 'sun' | 'hokm'; suit: Suit | null; buyer: number; mult: number; gahwa: boolean; doubler: number }
export interface Project { seat: number; kind: 'sira' | '50' | '100' | '400'; cards: Card[]; top: number }
export interface Summary { round: number; contract: Contract; cards: [number, number]; proj: [number, number]; got: [number, number]; note: string }
type Bid = { k: 'hokm' | 'sun' | 'ashkal' | 'pass' | 'hokm2'; suit?: Suit };
interface S {
  dealer: number; phase: 'bid' | 'double' | 'play' | 'end'; hands: Card[][]; deck: Card[]; up: Card | null; bidRound: 1 | 2; asked: number;
  turn: number; bids: { seat: number; k: string; suit?: Suit }[]; pending: { seat: number; type: 'hokm'; suit: Suit } | null;
  contract: Contract | null; dblStage: number; dblAsk: number[]; trick: { seat: number; card: Card }[]; tricks: [number, number]; pts: [number, number]; played: number;
  projects: Project[]; projTeam: number; baloot: number; balootSeat: number; scores: [number, number]; round: number; lastTrick: { cards: { seat: number; card: Card }[]; winner: number; id: number } | null; summary: Summary | null; winner: number; target: number;
}
const suitOf = (c: Card) => c[0] as Suit, rankOf = (c: Card) => c[1]!;
export const cardPts = (c: Card, k: { type: string; suit: Suit | null }) => (k.type === 'hokm' && suitOf(c) === k.suit ? HOKM_PTS : SUN_PTS)[rankOf(c)] ?? 0;
const power = (c: Card, k: Contract, led: Suit) => {
  if (k.type === 'hokm' && suitOf(c) === k.suit) return 100 + HOKM_ORDER.indexOf(rankOf(c));
  return suitOf(c) === led ? SUN_ORDER.indexOf(rankOf(c)) : -1;
};
export function trickWinner(trick: { seat: number; card: Card }[], k: Contract) {
  const led = suitOf(trick[0]!.card);
  return trick.reduce((b, t) => (power(t.card, k, led) > power(b.card, k, led) ? t : b));
}
export function balootLegal(hand: Card[], trick: { seat: number; card: Card }[], k: Contract, seat: number): Card[] {
  if (!trick.length) return hand;
  const led = suitOf(trick[0]!.card), best = trickWinner(trick, k), same = hand.filter((c) => suitOf(c) === led);
  const beats = (c: Card) => power(c, k, led) > power(best.card, k, led);
  if (same.length) {
    if (k.type === 'hokm' && led === k.suit) { const up = same.filter(beats); return up.length ? up : same; }
    return same;
  }
  if (k.type === 'sun' || best.seat % 2 === seat % 2) return hand;
  const tr = hand.filter((c) => suitOf(c) === k.suit && beats(c));
  return tr.length ? tr : hand; // عليه القطع إن قدر يكبّر، وإلا يرمي ما يشاء
}
export function findProjects(hand: Card[], seat: number, k: Contract): Project[] {
  const out: Project[] = [], used = new Set<Card>();
  for (const r of ['A', 'K', 'Q', 'J', 'T']) {
    const four = SUITS.map((s) => s + r);
    if (four.every((c) => hand.includes(c))) { four.forEach((c) => used.add(c)); out.push({ seat, kind: r === 'A' && k.type === 'sun' ? '400' : '100', cards: four, top: RANKS.indexOf(r) + 10 }); }
  }
  for (const s of SUITS) {
    let run: Card[] = [];
    for (const r of [...RANKS, '-']) {
      const c = s + r;
      if (r !== '-' && hand.includes(c) && !used.has(c)) { run.push(c); continue; }
      while (run.length >= 3) {
        const len = run.length >= 5 ? 5 : run.length; const cards = run.splice(run.length - len, len);
        out.push({ seat, kind: len === 5 ? '100' : len === 4 ? '50' : 'sira', cards, top: RANKS.indexOf(rankOf(cards.at(-1)!)) });
      }
      run = [];
    }
  }
  return out;
}
const KIND = { sira: 1, 50: 2, 100: 3, 400: 4 } as const;
export const projValue = (p: Project, k: Contract) => (k.type === 'sun' ? { sira: 4, 50: 10, 100: 20, 400: 40 } : { sira: 2, 50: 5, 100: 10, 400: 40 })[p.kind];

/** تحويل أبناط الأوراق إلى نقاط. المدافع يُقرّب والمشتري يأخذ الباقي ليثبت المجموع 26 أو 16. */
export function toPoints(def: number, type: 'sun' | 'hokm'): number {
  const u = def % 10, t = Math.floor(def / 10);
  if (type === 'hokm') return t + (u > 5 ? 1 : 0);
  return u === 5 ? def / 5 : (t + (u > 5 ? 1 : 0)) * 2;
}
function deal(s: S, rng: Rng) {
  const deck = shuffle(SUITS.flatMap((x) => RANKS.map((r) => x + r)), rng);
  Object.assign(s, { phase: 'bid', bidRound: 1, asked: 0, bids: [], pending: null, contract: null, dblStage: 0, dblAsk: [], trick: [], tricks: [0, 0], pts: [0, 0], played: 0, projects: [], projTeam: -1, baloot: -1, balootSeat: -1 });
  s.hands = range(4).map(() => deck.splice(0, 5)); s.up = deck.shift()!; s.deck = deck; s.turn = (s.dealer + 1) % 4; s.round++;
}
function buy(s: S, buyer: number, type: 'sun' | 'hokm', suit: Suit | null) {
  s.contract = { type, suit, buyer, mult: 1, gahwa: false, doubler: -1 };
  for (let i = 1; i <= 4; i++) { const p = (s.dealer + i) % 4; s.hands[p]!.push(...s.deck.splice(0, p === buyer ? 2 : 3)); }
  s.hands[buyer]!.push(s.up!); s.up = null; s.deck = [];
  const a = (buyer + 1) % 4, b = (buyer + 3) % 4, bt = buyer % 2;
  // دبل الصن مسموح فقط إذا تجاوز المشتري 100 والخصم دونها
  if (type === 'hokm' || (s.scores[bt as 0 | 1] > 100 && s.scores[(1 - bt) as 0 | 1] < 100)) { s.phase = 'double'; s.dblStage = 1; s.dblAsk = [a, b]; s.turn = a; } else startPlay(s);
}
function startPlay(s: S) {
  const k = s.contract!; s.phase = 'play'; s.turn = (s.dealer + 1) % 4;
  const all = range(4).flatMap((i) => findProjects(s.hands[(s.turn + i) % 4]!, (s.turn + i) % 4, k));
  if (all.length) {
    // أعلى مشروع يحسم لفريقه كل مشاريعه، وعند التساوي الأسبق دورًا
    const best = all.reduce((b, p) => (KIND[p.kind] * 100 + p.top > KIND[b.kind] * 100 + b.top ? p : b));
    s.projTeam = best.seat % 2; s.projects = all.filter((p) => p.seat % 2 === s.projTeam);
  }
  if (k.type === 'hokm') s.hands.forEach((h, i) => {
    if (h.includes(k.suit + 'K') && h.includes(k.suit + 'Q') && !s.projects.some((p) => p.seat === i && p.kind === '100' && p.cards.includes(k.suit + 'K') && p.cards.includes(k.suit + 'Q'))) s.balootSeat = i;
  });
}
function finishRound(s: S, rng: Rng) {
  const k = s.contract!, b = (k.buyer % 2) as 0 | 1, d = (1 - b) as 0 | 1;
  const total = k.type === 'sun' ? 26 : 16, proj: [number, number] = [0, 0], bal: [number, number] = [0, 0];
  for (const p of s.projects) proj[(p.seat % 2) as 0 | 1] += projValue(p, k);
  if (s.baloot >= 0) bal[(s.baloot % 2) as 0 | 1] = 2;
  const cards: [number, number] = [0, 0], got: [number, number] = [0, 0]; let note = '';
  const kab = s.tricks[0] === 8 ? 0 : s.tricks[1] === 8 ? 1 : -1;
  if (kab >= 0) {
    const w = kab as 0 | 1; cards[w] = k.type === 'sun' ? 44 : 25;
    got[w] = (cards[w] + proj[0] + proj[1]) * k.mult; note = 'كبوت';
  } else {
    cards[d] = toPoints(s.pts[d], k.type); cards[b] = total - cards[d];
    const tb = s.pts[b] + (proj[b] + bal[b]) * (k.type === 'sun' ? 5 : 10), td = s.pts[d] + (proj[d] + bal[d]) * (k.type === 'sun' ? 5 : 10);
    if (tb < td || (tb === td && k.mult > 1)) { got[d] = (total + proj[0] + proj[1]) * k.mult; note = 'خسر المشتري'; }
    else if (k.mult > 1) { got[b] = (total + proj[0] + proj[1]) * k.mult; note = 'كسب المشتري الدبل'; }
    else { got[b] = cards[b] + proj[b]; got[d] = cards[d] + proj[d]; note = tb === td ? 'تعادل الجولة' : 'كسب المشتري'; }
  }
  got[0] += bal[0]; got[1] += bal[1]; // البلوت لصاحبه دائمًا ولا يتضاعف
  s.scores[0] += got[0]; s.scores[1] += got[1];
  s.summary = { round: s.round, contract: k, cards, proj: [proj[0] + bal[0], proj[1] + bal[1]], got, note };
  const [x, y] = s.scores;
  if (k.gahwa) s.winner = got[0] - bal[0] > got[1] - bal[1] ? 0 : 1;
  else if ((x >= s.target || y >= s.target) && x !== y) s.winner = x > y ? 0 : 1;
  if (s.winner >= 0) { s.phase = 'end'; return; }
  s.dealer = (s.dealer + 1) % 4; deal(s, rng);
}
export function bidOptions(s: S): Bid[] {
  const last = (s.dealer + 4 - s.turn) % 4 <= 1; // الموزع ومن قبله لهم أشكل
  if (s.pending) return [{ k: 'sun' }, { k: 'pass' }];
  if (s.bidRound === 1) return [{ k: 'hokm', suit: suitOf(s.up!) }, { k: 'sun' }, ...(last ? [{ k: 'ashkal' } as Bid] : []), { k: 'pass' }];
  return [...SUITS.filter((x) => x !== suitOf(s.up!)).map((suit) => ({ k: 'hokm2', suit }) as Bid), { k: 'sun' }, { k: 'pass' }];
}
const strength = (h: Card[], t: Suit) => h.reduce((v, c) => v + (suitOf(c) === t ? 1.2 + ({ J: 3, 9: 2, A: 1 }[rankOf(c)] ?? 0) : rankOf(c) === 'A' ? 1.3 : 0), 0);

export const baloot: Engine<S, any> = {
  id: 'baloot', name: 'بلوت', tagline: 'صن، حكم، ودبل. أنت وخويك', bots: true,
  variants: [
    { id: 'classic', name: 'صكة إلى 152', players: [4], hint: 'شريكك مقابلك' },
    { id: 'short', name: 'صكة قصيرة إلى 52', players: [4], hint: 'أسرع للجلسات الخفيفة' },
  ],
  setup(_n, v, rng) {
    const s = { dealer: Math.floor(rng() * 4), scores: [0, 0], round: 0, lastTrick: null, summary: null, winner: -1, target: v === 'short' ? 52 : 152 } as unknown as S;
    deal(s, rng); return s;
  },
  actors: (s) => (s.phase === 'end' ? [] : [s.turn]),
  apply(s, seat, a, rng) {
    if (s.phase === 'bid') {
      must(bidOptions(s).some((o) => o.k === a?.k && (!o.suit || o.suit === a.suit)), 'مزايدة غير متاحة');
      s.bids.push({ seat, k: a.k, ...(a.k.startsWith('hokm') ? { suit: a.suit } : {}) }); s.asked++;
      if (a.k === 'sun') { buy(s, seat, 'sun', null); return s; }
      if (a.k === 'ashkal') { buy(s, (seat + 2) % 4, 'sun', null); return s; }
      if (a.k !== 'pass') s.pending = { seat, type: 'hokm', suit: a.suit };
      s.turn = (s.turn + 1) % 4;
      if (s.asked < 4) return s;
      if (s.pending) { buy(s, s.pending.seat, 'hokm', s.pending.suit); return s; }
      if (s.bidRound === 1) { s.bidRound = 2; s.asked = 0; return s; }
      s.dealer = (s.dealer + 1) % 4; deal(s, rng); return s;
    }
    if (s.phase === 'double') {
      const k = s.contract!;
      must(a?.k === 'double' || a?.k === 'pass', 'اختر دبل أو بس');
      if (a.k === 'pass') { s.dblAsk.shift(); if (s.dblAsk.length) s.turn = s.dblAsk[0]!; else startPlay(s); return s; }
      if (s.dblStage === 1) k.doubler = seat;
      if (s.dblStage === 4) { k.gahwa = true; startPlay(s); return s; }
      k.mult = s.dblStage + 1; s.dblStage++;
      if (k.type === 'sun') { startPlay(s); return s; } // دبل الصن لا يُرد عليه
      s.dblAsk = [s.dblStage % 2 === 0 ? k.buyer : k.doubler]; s.turn = s.dblAsk[0]!; return s;
    }
    const k = s.contract!, h = s.hands[seat]!;
    must(a?.k === 'play' && h.includes(a.card), 'الورقة مو بيدك');
    must(balootLegal(h, s.trick, k, seat).includes(a.card), 'لازم تلعب حسب القاعدة: من نفس الشكل أو تقطع');
    h.splice(h.indexOf(a.card), 1); s.trick.push({ seat, card: a.card });
    if (seat === s.balootSeat && !h.includes(k.suit + 'K') && !h.includes(k.suit + 'Q')) s.baloot = seat;
    if (s.trick.length < 4) { s.turn = (seat + 1) % 4; return s; }
    const w = trickWinner(s.trick, k).seat, t = (w % 2) as 0 | 1;
    s.pts[t] += sum(s.trick.map((c) => cardPts(c.card, k))); s.tricks[t]++; s.played++;
    s.lastTrick = { cards: s.trick, winner: w, id: s.round * 10 + s.played }; s.trick = []; s.turn = w;
    if (s.played === 8) { s.pts[t] += 10; finishRound(s, rng); }
    return s;
  },
  view(s, seat) {
    const mine = s.phase !== 'end' && seat === s.turn;
    return {
      ...s, deck: undefined, hands: undefined, balootSeat: undefined, hand: s.hands[seat] ?? [], counts: s.hands.map((h) => h.length),
      projects: s.phase === 'play' ? s.projects.map((p) => (s.played >= 1 ? p : { ...p, cards: [] })) : [],
      options: mine && s.phase === 'bid' ? bidOptions(s) : [],
      legal: mine && s.phase === 'play' ? balootLegal(s.hands[seat]!, s.trick, s.contract!, seat) : [],
    };
  },
  bot(s, seat, rng) {
    const h = s.hands[seat]!;
    if (s.phase === 'bid') {
      const o = bidOptions(s), hh = [...h, s.up!];
      const sun = sum(hh.map((c) => ({ A: 3, T: 1.6, K: 0.8 }[rankOf(c)] ?? 0)));
      if (sun > 8.6) return { k: 'sun' };
      const hk = o.filter((x) => x.suit).map((x) => ({ x, v: strength(hh, x.suit!) })).sort((a, b) => b.v - a.v)[0];
      if (hk && hk.v + rng() > 8.2 - (s.bidRound === 2 ? 0.7 : 0)) return hk.x;
      return { k: 'pass' };
    }
    if (s.phase === 'double') {
      const k = s.contract!;
      return { k: s.dblStage === 1 && k.suit && strength(h, k.suit) > 11 ? 'double' : 'pass' };
    }
    const k = s.contract!, L = balootLegal(h, s.trick, k, seat), pv = (c: Card) => cardPts(c, k) + power(c, k, suitOf(c)) / 200;
    const low = [...L].sort((a, b) => pv(a) - pv(b));
    if (!s.trick.length) {
      const aces = L.filter((c) => rankOf(c) === 'A' && suitOf(c) !== k.suit);
      if (k.suit && k.buyer % 2 === seat % 2) { const j = L.find((c) => c === k.suit + 'J'); if (j) return { k: 'play', card: j }; }
      return { k: 'play', card: aces[0] ?? low[0] };
    }
    const led = suitOf(s.trick[0]!.card), best = trickWinner(s.trick, k), wins = low.filter((c) => power(c, k, led) > power(best.card, k, led));
    if (best.seat % 2 === seat % 2) return { k: 'play', card: s.trick.length === 3 ? low.filter((c) => suitOf(c) !== k.suit).at(-1) ?? low[0] : low[0] };
    return { k: 'play', card: (s.trick.length === 3 ? wins[0] : wins.at(-1)) ?? low[0] };
  },
  result: (s) => (s.winner < 0 ? null : { winners: [s.winner, s.winner + 2], scores: range(4).map((i) => s.scores[(i % 2) as 0 | 1]), reason: s.summary?.contract.gahwa ? 'قهوة!' : `وصل فريقكم ${s.scores[s.winner as 0 | 1]}` }),
  pause: (s) => (s.phase === 'bid' && !s.bids.length && s.summary ? 4500 : s.phase === 'play' && !s.trick.length && s.played ? 1300 : 0),
  turnMs: (s) => (s.phase === 'play' ? 20_000 : 25_000),
};
