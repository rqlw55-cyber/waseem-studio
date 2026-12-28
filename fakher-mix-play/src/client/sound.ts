/** مؤثرات أصلية مولّدة بالكود. لا يبدأ الصوت إلا بعد أول لمسة، والكتم يشمل كل شيء. */
let ctx: AudioContext | null = null, muted = false;
try { muted = localStorage.getItem('fmp.mute') === '1'; } catch { /* خاص */ }
addEventListener('pointerdown', () => { if (!muted) { ctx ??= new AudioContext(); if (ctx.state === 'suspended') void ctx.resume(); } });
export const isMuted = () => muted;
export function setMuted(m: boolean) { muted = m; try { localStorage.setItem('fmp.mute', m ? '1' : '0'); } catch { /* خاص */ } if (m) void ctx?.suspend(); else { ctx ??= new AudioContext(); void ctx.resume(); } }
function tone(f: number, d: number, v = 0.12, type: OscillatorType = 'sine', at = 0, to = f) {
  if (!ctx || muted || ctx.state !== 'running') return; const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + d); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + d + 0.02);
}
function noise(d: number, v: number, f: number, at = 0) {
  if (!ctx || muted || ctx.state !== 'running') return; const n = Math.floor(ctx.sampleRate * d), b = ctx.createBuffer(1, n, ctx.sampleRate), x = b.getChannelData(0); for (let i = 0; i < n; i++) x[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2;
  const s = ctx.createBufferSource(), q = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = b; q.type = 'bandpass'; q.frequency.value = f; g.gain.value = v; s.connect(q).connect(g).connect(ctx.destination); s.start(ctx.currentTime + at);
}
export const sfx = {
  tap: () => tone(520, 0.06, 0.05, 'triangle'), card: () => noise(0.09, 0.35, 2600), place: () => { tone(210, 0.09, 0.16, 'sine', 0, 120); noise(0.04, 0.25, 1500); },
  dice: () => { for (let i = 0; i < 5; i++) noise(0.05, 0.4, 1800 + i * 200, i * 0.07); }, turn: () => { tone(660, 0.12, 0.09, 'triangle'); tone(880, 0.16, 0.09, 'triangle', 0.09); },
  hit: (p: number) => { tone(1500 + p * 4, 0.045, Math.min(0.2, 0.02 + p / 700), 'triangle', 0, 900); }, rail: (p: number) => tone(150, 0.07, Math.min(0.14, p / 900), 'sine', 0, 90), pot: () => { tone(240, 0.2, 0.18, 'sine', 0, 70); noise(0.12, 0.2, 500, 0.03); },
  win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.3, 0.11, 'triangle', i * 0.11)), lose: () => [392, 330, 262].forEach((f, i) => tone(f, 0.28, 0.09, 'triangle', i * 0.14)), note: () => tone(740, 0.14, 0.08, 'sine', 0, 990),
};
export const buzz = (ms = 18) => { if (!muted) navigator.vibrate?.(ms); };
