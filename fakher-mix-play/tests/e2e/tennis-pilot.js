/* لاعب آلي للاختبار فقط: يرسل لمسات حقيقية (pointer) على الشاشة في وقت الضربة، بنفس طريق إصبع اللاعب. يعمل على localhost فقط. */
(() => { if (window.__pilot) return; const st = (window.__pilot = { hits: 0, serves: 0, on: true, err: 0.03, smash: 0 }); let lastSeq = -1, tossed = 0, busy = false;
  const el = () => document.querySelector('.tn'), fire = (t, x, y) => el().dispatchEvent(new PointerEvent(t, { pointerId: 7, pointerType: 'touch', clientX: x, clientY: y, bubbles: true, cancelable: true, isPrimary: true }));
  HTMLElement.prototype.setPointerCapture = () => {};
  const swipe = (dx, len, ms, done) => { busy = true; const w = innerWidth, h = innerHeight, x = w * 0.5, y = h * 0.8, t0 = performance.now(); fire('pointerdown', x, y); const f = () => { const k = Math.min(1, (performance.now() - t0) / (ms || 1)); fire('pointermove', x + dx * w * 0.22 * k, y - len * h * k); if (k < 1) setTimeout(f, 8); else { fire('pointerup', x + dx * w * 0.22, y - len * h); busy = false; done?.(); } }; f(); };
  setInterval(() => { const g = window.__tn; if (!g || !st.on || busy || !el()) return; const P = g.play, now = P.now; if (P.over) return;
    if (P.serving) { if (!P.toss) { if (now - tossed > 1.5) { tossed = now; swipe(0, 0, 0); } } else if (P.toss !== st.t && now >= P.toss + 0.62) { st.t = P.toss; st.serves++; swipe(Math.random() - 0.5, 0.35, 110); } return; }
    if (P.hit && P.hit.seat !== P.seat && P.plan && P.hit.seq !== lastSeq && now >= P.ideal - 0.17 + (Math.random() - 0.5) * st.err) { lastSeq = P.hit.seq; st.hits++; swipe((Math.random() - 0.5) * 1.8, 0.2 + Math.random() * 0.25, 100); }
  }, 8); })();
