// Winzige Soundeffekte per WebAudio (keine Dateien nötig).
export function createAudio() {
  let ctx = null;
  function unlock() {
    if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; } }
    if (ctx && ctx.state === 'suspended') ctx.resume();
  }
  function beep(freq, dur, type = 'square', vol = 0.05, slide = 0) {
    if (!ctx || ctx.state !== 'running') return;
    const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime;
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + dur);
  }
  const SFX = {
    shot: () => beep(520, 0.06, 'square', 0.03, -250),
    hit: () => beep(220, 0.04, 'triangle', 0.04),
    die: () => beep(160, 0.15, 'sawtooth', 0.05, -110),
    explode: () => beep(90, 0.3, 'sawtooth', 0.08, -50),
    hurt: () => beep(300, 0.25, 'square', 0.07, -220),
    pickup: () => beep(880, 0.07, 'sine', 0.05, 400),
    zap: () => beep(1400, 0.07, 'sawtooth', 0.025, -900),
    dodge: () => beep(720, 0.12, 'triangle', 0.07, 260),
    shield: () => beep(380, 0.18, 'sine', 0.07, 160),
    heal: () => beep(620, 0.2, 'sine', 0.06, 500),
    sell: () => beep(660, 0.25, 'sine', 0.07, 600),
    clear: () => beep(440, 0.35, 'triangle', 0.07, 440),
    won: () => [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => beep(f, 0.4, 'triangle', 0.08), i * 170)),
    msg: () => beep(140, 0.1, 'square', 0.04),
    dash: () => beep(700, 0.08, 'sine', 0.03, -400),
  };
  function onEvents(events) {
    const done = new Set();
    for (const e of events) if (SFX[e.t] && !done.has(e.t)) { done.add(e.t); SFX[e.t](); }
  }
  return { unlock, onEvents, context: () => ctx };
}
