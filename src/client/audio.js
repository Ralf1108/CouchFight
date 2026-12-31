// Winzige Soundeffekte per WebAudio (keine Dateien nötig).
export function createAudio() {
  let ctx = null;
  function unlock() {
    if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; } }
    if (ctx && ctx.state !== 'running' && ctx.state !== 'closed') ctx.resume().catch(() => {});   // iOS meldet nach einem Anruf „interrupted“
  }
  function beep(freq, dur, type = 'square', vol = 0.05, slide = 0) {
    if (!ctx || ctx.state !== 'running') return;
    const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime;
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + dur);
  }
  const FIRE = () => { beep(140, 0.5, 'sawtooth', 0.06, 160); beep(70, 0.7, 'square', 0.04, 40); };
  const USE = {                                          // Möbel benutzen
    stove: FIRE, hearth: FIRE, heal: () => beep(620, 0.25, 'sine', 0.06, 500),
    toilet: () => { beep(420, 0.9, 'triangle', 0.07, -330); beep(190, 1.1, 'sine', 0.07, -130); },
    shower: () => beep(1900, 0.6, 'triangle', 0.03, -900), fridge: () => { beep(1700, 0.5, 'sine', 0.05, -1300); beep(2300, 0.3, 'sine', 0.03, -900); },
    tv: () => { beep(980, 0.12, 'square', 0.04); beep(60, 0.5, 'sawtooth', 0.04); }, boiler: () => beep(110, 0.5, 'sawtooth', 0.1, -70),
    barrel: () => beep(900, 0.9, 'square', 0.02, 900), bench: () => { beep(1250, 0.08, 'triangle', 0.07); setTimeout(() => beep(1600, 0.1, 'triangle', 0.07), 110); },
    sofa: () => beep(300, 0.15, 'triangle', 0.06, 200), loveseat: () => beep(300, 0.15, 'triangle', 0.06, 200),
  };
  const SFX = {
    shot: () => beep(520, 0.06, 'square', 0.03, -250),
    hit: () => beep(220, 0.04, 'triangle', 0.04),
    die: () => beep(160, 0.15, 'sawtooth', 0.05, -110),
    explode: () => beep(90, 0.3, 'sawtooth', 0.08, -50),
    hurt: () => beep(300, 0.25, 'square', 0.07, -220),
    pickup: e => (e.kind === 'goldheart' || e.kind === 'totem' ? beep(740, 0.4, 'sine', 0.07, 900) : beep(880, 0.07, 'sine', 0.05, 400)),
    zap: () => beep(1400, 0.07, 'sawtooth', 0.025, -900),
    dodge: () => beep(720, 0.12, 'triangle', 0.07, 260),
    shield: () => beep(380, 0.18, 'sine', 0.07, 160),
    blue: () => beep(520, 0.2, 'triangle', 0.08, -200),
    revive: () => [392, 523, 784].forEach((f, i) => setTimeout(() => beep(f, 0.45, 'triangle', 0.09, 40), i * 130)),
    use: e => (USE[e.kind] || USE.heal)(),
    heal: () => beep(620, 0.2, 'sine', 0.06, 500),
    sell: () => beep(660, 0.25, 'sine', 0.07, 600),
    clear: () => beep(440, 0.35, 'triangle', 0.07, 440),
    won: () => [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => beep(f, 0.4, 'triangle', 0.08), i * 170)),
    gameover: () => { setTimeout(() => beep(1100, 1.15, 'sine', 0.05, -880), 350); setTimeout(() => beep(260, 0.14, 'triangle', 0.1, -190), 2200); },   // zur Kreisblende: Pfiff nach unten, dann schnappt sie zu
    msg: () => beep(140, 0.1, 'square', 0.04),
    dash: () => beep(700, 0.08, 'sine', 0.03, -400),
    count: e => (e.n ? beep(660, 0.12, 'square', 0.05) : beep(990, 0.3, 'square', 0.06, 330)),
    dance: e => (e.d.phase === 'warn' ? beep(880, 0.14, 'square', 0.045, 220) : e.d.phase === 'fire' && e.d.kind !== 'wall' ? beep(110, 0.5, 'sawtooth', 0.08, -40) : e.d.phase === 'fire' ? beep(160, 0.6, 'sawtooth', 0.06, 120) : null),
  };
  function onEvents(events) {
    const done = new Set();
    for (const e of events) if (SFX[e.t] && !done.has(e.t)) { done.add(e.t); SFX[e.t](e); }
  }
  return { unlock, onEvents, context: () => ctx };
}
