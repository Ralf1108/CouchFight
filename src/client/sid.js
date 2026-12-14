// Kleiner eigener Nachbau des C64-Soundchips SID samt Player für Stücke im Stil von damals.
// Reines Rechnen ohne Browser: läuft im AudioWorklet (ganz unten) genauso wie in Node (Tests, Audiodateien).
//
// Wie beim Original: drei Stimmen (Dreieck, Sägezahn, Puls, Rauschen), ADSR-Hüllkurve mit 16 Stufen, Ringmodulation,
// ein gemeinsames Filter, und alle Klangänderungen passieren nur 50-mal je Sekunde.
// Vereinfacht: das Filter ist ein ideales, keine gemischten Wellenformen, keine Chip-Eigenheiten bei der Hüllkurve.

export const TRI = 1, SAW = 2, PULSE = 4, NOISE = 8, RING = 16;
const ATTACK_MS = [2, 8, 16, 24, 38, 56, 68, 80, 100, 250, 500, 800, 1000, 3000, 5000, 8000];
const OVER = 8, FULL = 2 ** 24;

export function createSid(rate) {
  const voices = [0, 1, 2].map(() => ({ freq: 0, wave: 0, pw: 2048, gate: false, a: 0, d: 0, s: 0, r: 0, filt: false,
    acc: 0, lfsr: 0x7ffff8, env: 0, rise: false }));
  const chip = { voices, cutoff: 1000, res: 0, mode: 'lp', sample };
  let low = 0, band = 0, dcIn = 0, dcOut = 0, smooth = 0;
  const step = ms => 255 / (ms / 1000) / rate;

  function envelope(v) {
    if (v.gate && v.rise) {
      v.env += step(ATTACK_MS[v.a]);
      if (v.env >= 255) { v.env = 255; v.rise = false; }
      return;
    }
    // Abklingen: der Chip wird in Stufen langsamer, das ergibt die typische geknickte Kurve
    const e = v.env, slow = e > 93 ? 1 : e > 54 ? 2 : e > 26 ? 4 : e > 14 ? 8 : e > 6 ? 16 : 30;
    const floor = v.gate ? v.s * 17 : 0;
    if (e > floor) v.env = Math.max(floor, e - step(ATTACK_MS[v.gate ? v.d : v.r]) / slow);
  }
  function wave(v, prev) {
    if (v.wave & NOISE) {
      const n = v.lfsr;
      return (((n >> 20 & 1) << 7 | (n >> 18 & 1) << 6 | (n >> 14 & 1) << 5 | (n >> 11 & 1) << 4 | (n >> 9 & 1) << 3 | (n >> 5 & 1) << 2 | (n >> 2 & 1) << 1 | (n & 1)) / 127.5) - 1;
    }
    if (v.wave & PULSE) return v.acc / 4096 >= v.pw ? 1 : -1;
    if (v.wave & SAW) return v.acc / FULL * 2 - 1;
    if (v.wave & TRI) {
      const p = v.acc / FULL, flip = (p >= 0.5) !== (!!(v.wave & RING) && prev.acc >= FULL / 2);
      const t = (p * 2) % 1;
      return (flip ? 1 - t : t) * 2 - 1;
    }
    return 0;
  }
  // ein Ausgabewert; innen wird achtfach feiner gerechnet, sonst klingen hohe Töne schief
  function sample() {
    for (const v of voices) envelope(v);
    const f = 2 * Math.sin(Math.PI * Math.min(chip.cutoff, 12000) / (rate * OVER)), damp = 1.4 - chip.res / 15 * 1.15;
    let sum = 0;
    for (let i = 0; i < OVER; i++) {
      let through = 0, direct = 0;
      for (const v of voices) {
        const old = v.acc;
        v.acc = (old + v.freq * FULL / (rate * OVER)) % FULL;
        if ((v.wave & NOISE) && Math.floor(old / 524288) !== Math.floor(v.acc / 524288) && Math.floor(v.acc / 524288) % 2)
          v.lfsr = (v.lfsr << 1 | (v.lfsr >> 22 ^ v.lfsr >> 17) & 1) & 0x7fffff;
      }
      for (let k = 0; k < 3; k++) {
        const v = voices[k];
        if (v.env <= 0) continue;
        const x = wave(v, voices[(k + 2) % 3]) * v.env / 255;
        if (v.filt) through += x; else direct += x;
      }
      low += f * band;
      const high = through - low - damp * band;
      band += f * high;
      sum += direct + (chip.mode === 'bp' ? band : chip.mode === 'hp' ? high : low);
    }
    const x = sum / OVER;
    dcOut = x - dcIn + 0.9985 * dcOut; dcIn = x;           // Gleichanteil weg
    smooth += (dcOut - smooth) * 0.8;                      // Ausgangsfilter des C64
    return Math.tanh(smooth * 0.42) * 0.75;
  }
  return chip;
}

// ---------------------------------------------------------------- Klänge
//
// seq: je Fünfzigstelsekunde ein Eintrag [Wellenform, Halbtöne] oder [Wellenform, Hertz, 'hz'], ab loop wiederholt
// adsr wie im Chip (4 Stufen 0–15), pw: [Start, Schritt, min, max], vib: [Halbtöne, Tempo, Verzögerung]
// slide: Halbtöne je Bild, port: gleitet vom vorigen Ton herüber (Anteil je Bild), filt: [Art, Start-Hertz, Ziel-Hertz, Anteil je Bild, Resonanz]
const arp = (...n) => n.map(x => [PULSE, x]);
const KICK = [[NOISE, 1800, 'hz'], [PULSE, 230, 'hz'], [PULSE, 130, 'hz'], [PULSE, 75, 'hz']];
const SNARE = [[PULSE, 330, 'hz'], [NOISE, 2600, 'hz'], [PULSE, 190, 'hz'], [NOISE, 2200, 'hz'], [NOISE, 1900, 'hz'], [NOISE, 1700, 'hz']];
const ACID = ['lp', 3200, 320, 0.2, 13];

export const INSTRUMENTS = {
  b: { seq: [[PULSE, 12], [PULSE, 0]], adsr: [0, 8, 8, 4], pw: [1400, 55, 900, 3000], filt: ACID },              // Bass
  k: { seq: [...KICK, [PULSE, 0]], adsr: [0, 9, 8, 4], pw: [2048, 40, 1200, 2900], filt: ACID },                  // Trommel, dann Bass
  q: { seq: [...SNARE, [NOISE, 1600, 'hz']], adsr: [0, 7, 0, 4], pw: [2048] },                                     // Snare
  t: { seq: [[PULSE, 12], [TRI, 0]], adsr: [0, 9, 10, 5], pw: [2048] },                                            // Tuba
  o: { seq: [...KICK, [TRI, 0]], adsr: [0, 10, 10, 5], pw: [2048] },                                               // Trommel, dann Tuba
  s: { seq: [...SNARE.slice(0, 4), [TRI, 0]], adsr: [0, 9, 9, 5], pw: [2048] },                                    // Snare, dann Tuba
  h: { seq: [[NOISE, 3900, 'hz']], adsr: [0, 3, 0, 1] },                                                           // Becken
  m: { seq: arp(0, 3, 7), loop: 0, adsr: [0, 9, 6, 6], pw: [700, 45, 500, 2600] },                                 // Moll-Akkord
  j: { seq: arp(0, 4, 7), loop: 0, adsr: [0, 9, 6, 6], pw: [700, 45, 500, 2600] },                                 // Dur-Akkord
  d: { seq: arp(0, 4, 10), loop: 0, adsr: [0, 9, 6, 6], pw: [700, 45, 500, 2600] },                                // Septakkord
  p: { seq: [[PULSE, 12], [PULSE, 0]], adsr: [0, 7, 3, 6], pw: [500, 70, 400, 2000] },                             // Zupfton
  l: { seq: [[PULSE, 12], [PULSE, 0]], adsr: [0, 9, 10, 8], pw: [1100, 38, 700, 3300], vib: [0.22, 0.75, 9] },     // Melodie
  y: { seq: [[SAW, 12], [PULSE, 0]], adsr: [1, 10, 11, 9], pw: [2048, 26, 1000, 3100], vib: [0.35, 0.7, 14] },     // Melodie, lang
  z: { seq: [[PULSE, -2], [PULSE, -1], [PULSE, 0]], adsr: [1, 8, 10, 5], pw: [420, 14, 300, 800], vib: [0.45, 0.95, 5], filt: ['lp', 5200, 2600, 0.08, 10] }, // Kazoo
  u: { seq: [[PULSE, 0]], adsr: [1, 9, 11, 6], pw: [900, 30, 500, 1800], slide: -0.3, filt: ['lp', 1400, 900, 0.1, 10] },  // Posaune rutscht ab
  w: { seq: [[SAW, 0]], adsr: [8, 9, 11, 8], slide: 0.17, vib: [0.3, 1.1, 0] },                                    // Anlaufen der Trommel
  x: { seq: [[TRI | RING, 0], [TRI | RING, 7], [TRI | RING, 0]], adsr: [0, 8, 0, 8] },                             // Blech
  g: { seq: [[TRI, 0]], adsr: [0, 8, 4, 5], slide: 1.1 },                                                          // Quietscher
};

// ---------------------------------------------------------------- Stücke
//
// Je Stimme Text mit 16 Schritten je Takt: Klang + Note ('bF1'), 'h' ohne Note, '-' halten, '.' loslassen, '|' Taktstrich.
// tempo: Fünfzigstelsekunden je Schritt, reihum (so entstanden damals krumme Tempi und Swing). Alle übrigen Stücke setzt c64.js.
const bars = (...a) => a.join(' | ');
const join = (list, fn) => list.map(c => fn(...c.split(' '))).join(' | ');

const spin = (r, up, last) => `k${r} - b${r} b${up} q - b${up} b${r} k${r} b${r} k${r} b${up} q - b${up} b${last}`;
const stab = c => `${c} - - ${c} - - ${c} - - - ${c} - - ${c} - -`;
const run = (a, b, c, d) => `p${a} p${b} p${c} p${d} p${c} p${b} p${a} p${b} p${c} p${d} p${c} p${b} p${a} p${b} p${c} p${b}`;
const oom = (a, b) => `o${a} - h . s${b} - h . o${a} - h . s${b} - h h`;
const pah = c => `. . ${c} - . . ${c} - . . ${c} - . . ${c} -`;

// Menü: Bass mit Trommel und Snare, Akkorde, Melodie. A1/B1 wie in music.js, A2/B2 der zweite Durchgang
const couch = (a, b, c) => `o${a} - h . s${a} - t${b} . o${a} - h t${c} s${a} - t${b} h`;
const COUCH_A = ['F2 C3 A2', 'D2 A2 F2', 'G2 D3 Bb2', 'C2 G2 Bb2', 'F2 C3 A2', 'D2 A2 F2'], COUCH_B = ['Bb2 F2 D3', 'A2 E2 C3', 'G2 D3 Bb2', 'C2 G2 E2', 'Bb2 F2 D3', 'A2 E2 C3', 'G2 D3 A2'];
const COUCH_BASS = bars(join(COUCH_A, couch), 'oBb2 - h . sBb2 - tF2 . oC2 - h tG2 sC2 - tE2 h', 'oF2 - h . sF2 - tC3 . oF2 - tC3 . sA2 - tF2 h', join(COUCH_B, couch), 'oC2 - h . sC2 - tG2 . oC2 - q . q . q q');
const lounge = c => `. . . . ${c} - - . ${c} - . . . . ${c} -`;
const LOUNGE_A = ['jF4', 'mD4', 'mG4', 'dC4', 'jF4', 'mD4'], LOUNGE_B = ['jBb3', 'mA3', 'mG4', 'dC4', 'jBb3', 'mA3', 'mG4'];
const hook = i => bars('@C5 . @F5 . @A5 - - . @G5 . @F5 . @D5 - - .', '. . @F5 . @D5 . @C5 . @A4 - - - pE5 . pC5 .', '@Bb4 . @D5 . @G5 - - . @F5 . @D5 . @Bb4 - - .', '. . @C5 . @D5 . @E5 . @G5 - - - pBb5 . pG5 .',
  '@C5 . @F5 . @A5 - - . @G5 . @F5 . @D5 - - .', '. . @A5 . @G5 . @F5 . @D5 - - - pA5 . pF5 .', '@Bb4 . @D5 . @F5 - @D5 . @E5 . @G5 . @Bb5 - @G5 .', '@F5 - - - - - . . pF5 pA5 pC6 pF6 pC6 pA5 pF5 .').replaceAll('@', i);
const bridge = i => bars('@D5 - - - @F5 - @D5 . @Bb4 - - - - - . .', '@C5 - - - @E5 - @C5 . @A4 - - - - - . .', '@Bb4 . @A4 . @Bb4 . @D5 . @G5 - - - @F5 - . .', '@E5 - - - - . @D5 . @C5 - - - pG5 pE5 pC5 .',
  '@D5 - - - @F5 - @D5 . @Bb4 - - - - - . .', '@C5 - - - @E5 - @G5 . @A5 - - - - - . .', '@G5 . @F5 . @D5 . @Bb4 . @A4 . @Bb4 . @D5 . @F5 .', '@E5 - - - - - pC5 pE5 pG5 pBb5 pC6 pBb5 pG5 pE5 pC5 .').replaceAll('@', i);

export const SID_TRACKS = {
  // Hauptmenü: das CouchFight-Thema aus music.js
  menu: { tempo: [9, 6], bar: 16, voices: [
    bars(COUCH_BASS, COUCH_BASS),
    bars(join(LOUNGE_A, lounge), '. . . . jBb3 - - . dC4 - - . dC4 - - .', lounge('jF4'), join(LOUNGE_B, lounge), '. . . . dC4 - - . dC4 - - . dC4 - dC4 -',
      join(['F4 A4 C5 F5', 'D4 F4 A4 D5', 'G4 Bb4 D5 G5', 'C4 E4 G4 Bb4', 'F4 A4 C5 F5', 'D4 F4 A4 D5', 'D4 F4 Bb4 D5', 'F4 A4 C5 F5'], run), join(LOUNGE_B, lounge), '. . . . dC4 - - . dC4 - - . dC4 - dC4 -'),
    bars(hook('l'), bridge('y'), hook('y'), bridge('l'))] },

  // Schleudergang: anlaufen, Schleudern, Vollgas
  washer: { tempo: [5, 4], bar: 16, voices: [
    bars(join(['F1 F2 Ab1', 'F1 F2 C2', 'F1 F2 Ab1', 'C2 C3 E2'], spin),
      join(['F1 F2 Ab1', 'F1 F2 C2', 'Db2 Db3 C2', 'C2 C3 E2', 'F1 F2 G1', 'Ab1 Ab2 A1', 'Bb1 Bb2 B1', 'C2 C3 E2'], spin),
      join(['F1 F2 Ab1', 'F1 F2 C2', 'Db2 Db3 Ab1', 'Db2 Db3 C2', 'Bb1 Bb2 Db2', 'Bb1 Bb2 B1', 'C2 C3 G1', 'C2 C3 E2'], spin)),
    bars('xF5 . . . . . xC6 . xF5 . . . . . xAb5 .', 'xF5 . . . . . xC6 . xF5 . xF5 . xC6 . xAb5 .', 'xF5 . . . . . xC6 . xF5 . . . . . xAb5 .', 'xG5 . xG5 . xC6 . xG5 . xE5 xE5 xG5 xG5 xC6 xC6 xE6 xE6',
      join(['mF4', 'mF4', 'jDb4', 'jC4', 'mF4', 'jAb4', 'mBb3', 'dC4'], stab),
      join(['F4 Ab4 C5 F5', 'F4 Ab4 C5 Eb5', 'F4 Ab4 Db5 F5', 'F4 Ab4 Db5 Ab5', 'F4 Bb4 Db5 F5', 'F4 Bb4 Db5 Ab5', 'E4 G4 C5 E5', 'E4 G4 Bb4 C5'], run)),
    bars('wF2 - - - - - - - - - - - - - - -', '- - - - - - - - - - - - - - . .', 'wAb2 - - - - - - - - - - - - - - -', '- - - - - - - - lC5 lDb5 lE5 lF5 lG5 lAb5 lBb5 lB5',
      'lC6 - - lF5 - - lG5 - lAb5 - - - lG5 - lF5 -', 'lG5 - - lF5 - - lC5 - - - - - . . lC5 lEb5', 'lF5 - - lAb5 - - lDb6 - lC6 - lAb5 - lF5 - lAb5 -', 'lG5 - - - - - lE5 - lC5 - lE5 - lG5 - lBb5 -',
      'lAb5 - - lG5 - - lF5 - lC6 - - - lAb5 - lF5 -', 'lEb5 - - lAb5 - - lC6 - lBb5 - - lAb5 - - lG5 -', 'lF5 - lBb5 - lDb6 - - lC6 - - lBb5 - lAb5 - lF5 -', 'lG5 - - lE5 - - lC5 - lE5 lG5 lBb5 lC6 lBb5 lG5 lE5 lDb5',
      'yC6 - - - - - - - - - - - yAb5 - yBb5 -', 'yC6 - - yBb5 - - yAb5 - yF5 - - - - - - -', 'yDb6 - - - - - - - - - - - yAb5 - yC6 -', 'yDb6 - - yC6 - - yAb5 - yF5 - - - - - - -',
      'yBb5 - yDb6 - yF6 - - - - - yEb6 - yDb6 - yC6 -', 'yDb6 - - yC6 - - yBb5 - - - - - . . . .', 'yC6 - - yE6 - - yG6 - - - - - - - yE6 -', 'lG5 lE5 lG5 lBb5 lG5 lBb5 lC6 lBb5 lC6 lE6 lC6 lE6 lG6 - - .')] },

  // Kissenschlacht: Blaskapelle im Schlafanzug
  pillow: { tempo: [6, 5], bar: 16, voices: [
    bars(join(['G2 D2', 'C2 G2', 'D2 A2', 'G2 D2', 'G2 D2', 'C2 G2', 'D2 A2'], oom), 'oG2 - h . sD2 - h . oG2 - tF#2 - tE2 - tD2 -',
      join(['C2 G2', 'C2 G2', 'G2 D2', 'G2 D2', 'A2 E2', 'A2 E2', 'D2 A2'], oom), 'oD2 - h . sA2 - h . q . . . q . q q'),
    bars(join(['jG4', 'jC4', 'dD4', 'jG4', 'jG4', 'jC4', 'dD4'], pah), '. . jG4 - . . jG4 - . . jG4 - gG5 - . .',
      '. . jC4 - . . jC4 - . . jC4 - pE5 . pG5 .', '. . jC4 - . . jC4 - . . jC4 - pG5 . pC6 .', '. . jG4 - . . jG4 - . . jG4 - pD5 . pG5 .', '. . jG4 - . . jG4 - . . jG4 - gD5 - gG5 -',
      join(['dA3', 'dA3', 'dD4'], pah), '. . dD4 - . . dD4 - . . . . gC5 - gF#5 -'),
    bars('zD5 - zB4 . zG4 . zB4 . zD5 . zD5 . zE5 - zD5 .', 'zC5 - zE5 . zG5 . zE5 . zC5 - - . . . . .', 'zA4 . zB4 . zC5 . zA4 . zF#4 . zA4 . zD5 - - .', 'zB4 . zD5 . zB4 . zG4 . zG4 - - . . . . .',
      'zG5 - zF#5 . zE5 . zD5 . zB4 . zD5 . zG5 - - .', 'zE5 - zD5 . zC5 . zB4 . zC5 . zE5 . zA4 - - .', 'zD5 . zC5 . zB4 . zA4 . zF#4 . zG4 . zA4 . zC5 .', 'zB4 . zG4 . zA4 . zF#4 . zG4 - - . . . . .',
      'zE5 - zE5 - zG5 - zE5 - zC5 - - . . . . .', 'zE5 - zE5 - zG5 - zE5 - zC6 - - . . . . .', 'zD5 - zD5 - zG5 - zD5 - zB4 - - . . . . .', 'zB4 zC5 zD5 zE5 zD5 - zB4 - zG4 - - . . . . .',
      'zE5 - zC#5 - zA4 - zC#5 - zE5 - zG5 - zE5 - - .', 'zA5 - - zG5 - zE5 - . zC#5 - zE5 - zA4 - - .', 'zD5 . zD5 . zF#5 . zD5 . zA5 . zF#5 . zD5 . zC5 .', 'zD5 zE5 zF#5 zG5 zA5 - - . uD4 - - - - - - .')] },
};

const SEMI = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
export function parseVoice(text) {
  return text.split(/\s+/).filter(t => t && t !== '|').map(t => {
    if (t === '-' || t === '.') return t;
    const m = /^([a-z])(?:([A-G])([#b]?)(\d))?$/.exec(t);
    if (!m || !INSTRUMENTS[m[1]]) throw new Error('Unbekannt: ' + t);
    return { ins: INSTRUMENTS[m[1]], note: m[2] ? SEMI[m[2]] + (m[3] === '#' ? 1 : m[3] === 'b' ? -1 : 0) + (Number(m[4]) + 1) * 12 : 60 };
  });
}

// ---------------------------------------------------------------- Player

// track.voices: Text oder fertig gelesen. rage und calm (gleich lang) ersetzen sie, solange player.fast oder player.calm gilt.
export function createSidPlayer(track, rate) {
  const sid = createSid(rate), rows = track.voices.map(v => (typeof v === 'string' ? parseVoice(v) : v)), frameLen = rate / (track.hz || 50);
  const st = rows.map(() => ({ ins: null, note: 0, age: 0, pw: 2048, dir: 1, from: 0 }));
  const player = { sid, fast: false, calm: false, render, steps: rows[0].length, step: -1 };
  let wait = 0, toFrame = 0, cut = null;

  function frame() {
    if (wait <= 0) {
      player.step = (player.step + 1) % player.steps;
      wait = track.tempo[player.step % track.tempo.length];
      ((player.calm && track.calm) || (player.fast && track.rage) || rows).forEach((row, i) => {
        const n = row[player.step], v = sid.voices[i], s = st[i];
        if (n === '-') return;
        if (n === '.') { v.gate = false; return; }
        s.from = n.ins.port && s.ins === n.ins ? s.from : n.note;
        s.ins = n.ins; s.note = n.note; s.age = 0; s.dir = 1;
        if (n.ins.pw) s.pw = n.ins.pw[0];
        [v.a, v.d, v.s, v.r] = n.ins.adsr;
        v.gate = v.rise = true; v.filt = !!n.ins.filt;
        if (n.ins.filt) { const [mode, from, to, part, res] = n.ins.filt; sid.mode = mode; sid.res = res; sid.cutoff = from; cut = { to, part }; }
      });
    }
    wait--;
    st.forEach((s, i) => {
      const q = s.ins, v = sid.voices[i];
      if (!q) return;
      const last = q.seq.length - 1;
      const [wave, pitch, hz] = q.seq[s.age <= last ? s.age : q.loop === undefined ? last : q.loop + (s.age - q.loop) % (q.seq.length - q.loop)];
      s.from += (s.note - s.from) * (q.port || 1);
      let n = s.from + (hz ? 0 : pitch) + (q.slide || 0) * s.age;
      if (q.vib && s.age > q.vib[2]) n += Math.sin((s.age - q.vib[2]) * q.vib[1]) * q.vib[0];
      v.wave = wave;
      v.freq = Math.min(3995, hz ? pitch : 440 * 2 ** ((n - 69) / 12));      // höher kann der Chip nicht
      if (q.pw && q.pw[1]) {
        s.pw += q.pw[1] * s.dir;
        if (s.pw > q.pw[3]) s.dir = -1; else if (s.pw < q.pw[2]) s.dir = 1;
      }
      v.pw = s.pw;
      s.age++;
    });
    if (cut) sid.cutoff += (cut.to - sid.cutoff) * cut.part;
  }
  function render(out) {
    for (let i = 0; i < out.length; i++) {
      if (toFrame <= 0) { frame(); toFrame += frameLen / (player.fast ? 1.12 : 1); }
      toFrame--;
      out[i] = sid.sample();
    }
    return out;
  }
  return player;
}

// Im AudioWorklet: new AudioWorkletNode(ctx, 'couch-sid', { processorOptions: { track } }), port: { fast, calm } oder { stop }
if (typeof registerProcessor === 'function') {
  registerProcessor('couch-sid', class extends AudioWorkletProcessor {
    constructor(o) {
      super();
      this.player = createSidPlayer(o.processorOptions.track, sampleRate);
      this.port.onmessage = e => { if ('fast' in e.data) Object.assign(this.player, e.data); if (e.data.stop) this.done = true; };
    }
    process(_, outputs) {
      const [first, ...rest] = outputs[0];
      this.player.render(first);
      for (const c of rest) c.set(first);
      return !this.done;
    }
  });
}
