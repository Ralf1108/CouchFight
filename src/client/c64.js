// C64-Fassung jedes Stücks aus music.js, neu gesetzt für die drei Stimmen des Chips (sid.js). Ohne Browser, darum prüfbar.
//
//   Stimme 1: Bass und Schlagzeug teilen sich einen Kanal, der Trommelschlag geht in den Basston über
//   Stimme 2: Begleitung aus der Akkordfolge unten (`ch`), als schnelles Arpeggio oder Einzeltöne nach den Mustern `by`
//   Stimme 3: Melodie. Schweigt die erste Stimme aus `lead`, füllt die nächste die Lücke
// Jeder Durchgang nimmt das nächste Muster und andere Melodieklänge, so ist die Fassung länger als das Original.
import { TRI, SAW, PULSE, NOISE, SID_TRACKS, parseVoice } from './sid.js';

// Muster je Takt: c Akkord, 0 bis 3 Einzelton daraus, - halten, . Pause
const BY = {
  16: { run: '0123212301232123', stab: 'c--c--c---c--c--', off: '..c-..c-..c-..c-', lounge: '....c--.c-....c-', pad: 'c--------------.', gallop: 'c.ccc.ccc.ccc.cc',
    pulse: 'c.c.c.c.c.c.c.c.', drip: '0--.2--.1--.3--.', sparse: 'c-......c-......', polka: '.c.c.c.c.c.c.c.c' },
  12: { run: '012321012321', pad: 'c----------.', waltz: '....c-..c-..', jig: 'c-.c-.c-.c-.', drip: '0--.2--.3--.' },
};

// ch: ein Akkord je Takt, „A/B“ teilt den Takt. bass: Klang und Stimme im Original (ohne Angabe Grundton). lead: Stimmen nach Vorrang, je Durchgang
const SCORE = {
  level: { ch: 'Dm Dm Bb C Dm F Gm A7 Gm C F Bb Gm C A7 A7', bass: ['warm', 0], by: ['off', 'run'], lead: [[2, 3]], calm: 'lounge' },
  maze: { ch: 'Cm Ab Fm G7', bass: ['round', 0], by: ['drip', 'sparse'], lead: [[1, 2]] },
  lava: { ch: 'E F G F/E', bass: ['acid', 0], by: ['gallop', 'run'], lead: [[2, 1]] },
  ice: { ch: 'F C7 Dm Am Bb F G7 C7', bass: ['round', 0], by: ['waltz', 'run'], lead: [[2, 3]] },
  swarm: { ch: 'Am Am Dm E7', bass: ['warm', 1], by: ['off', 'stab'], lead: [[0]] },
  treasure: { ch: 'C Am F G7', bass: ['warm', 0], by: ['lounge', 'run'], lead: [[3, 1], [1]] },
  locked: { ch: 'Cm Cdim Cm Ddim', bass: ['acid', 0], by: ['gallop', 'stab'], lead: [[2]] },
  belt: { ch: 'Dm Dm Bb A7', bass: ['acid', 1], by: ['pulse', 'run'], lead: [[3, 0]] },
  flicker: { ch: 'Bm Bdim Bm/Bdim Bdim', bass: ['round', 0], by: ['drip', 'pad'], lead: [[1]] },
  nest: { ch: 'Am F/E7', bass: ['acid', 0], by: ['off', 'run', 'pulse', 'run'], lead: [[1]] },
  haunt: { ch: 'Dm A7 Gm A7', bass: ['round'], by: ['pad', 'drip'], lead: [[1]] },
  bubble: { ch: 'C F G C', bass: ['round', 0], by: ['drip', 'run'], lead: [[1]] },
  pepper: { ch: 'Dm Bb/A7', bass: ['acid', 0], by: ['gallop', 'run', 'stab', 'run'], lead: [[1]] },
  laundry: { ch: 'F Bb/C7', bass: ['round', 0], by: ['off', 'lounge', 'off', 'run'], lead: [[1]] },
  piggy: { ch: 'G/C D/G', bass: ['warm', 0], by: ['off', 'polka', 'off', 'stab'], lead: [[1]] },
  dance: { ch: 'Am F G E', bass: ['acid', 0], by: ['off', 'pulse'], lead: [[1]] },
  brawl: { ch: 'G G7 C D7', bass: ['warm', 0], by: ['polka', 'stab'], lead: [[1]] },
  waves: { ch: 'Cm Ab Fm G7', bass: ['warm', 0], by: ['gallop', 'stab'], lead: [[2, 1]] },
  double: { ch: 'Dm Dm/C Bb A7', bass: ['round', 0], by: ['sparse', 'drip'], lead: [[1, 2]] },
  over: { ch: 'C5 C5/G Cm Cm/G Fm Cm/G Ab/G7 Cm', bass: ['round', 0], by: ['lounge', 'polka'], lead: [[1, 2, 3]] },
  fanfare: { ch: 'Dm/F Bb/C A A', bass: ['warm', 0], by: ['stab'], lead: [[2]] },
  boss: { ch: 'D5 D5/Bb D5/F Gm/A7', bass: ['acid', 0], by: ['pad', 'gallop'], lead: [[1]] },
  toaster: { ch: 'E5 E5/F5 E5 E5', bass: ['acid', 0], by: ['gallop', 'pulse'], lead: [[1, 2]] },
  duck: { ch: 'Gm Gm Eb D7', bass: ['round', 0], by: ['jig', 'run'], lead: [[1, 3]] },
  teddy: { ch: 'C Am F G7', bass: ['round', 0], by: ['lounge', 'run'], lead: [[1], [2]] },
  gnome: { ch: 'G C D G/D7', bass: ['round', 0], by: ['polka', 'run'], lead: [[1]] },
  ghost: { ch: 'Am F Dm E7', bass: ['round', 0], by: ['pad', 'waltz'], lead: [[2]] },
  magnet: { ch: 'Am Am/G F E', bass: ['acid', 0], by: ['gallop', 'run'], lead: [[2, 1]] },
  fishhead: { ch: 'Dm Bb Gm A7', bass: ['round', 0], by: ['waltz', 'drip'], lead: [[2]] },
};

// ---------------------------------------------------------------- Klänge (Aufbau siehe INSTRUMENTS in sid.js)

const KICK = [[NOISE, 1800, 'hz'], [PULSE, 230, 'hz'], [PULSE, 130, 'hz'], [PULSE, 75, 'hz']];
const BOOM = [[NOISE, 1200, 'hz'], [TRI, 160, 'hz'], [TRI, 110, 'hz'], [TRI, 80, 'hz'], [TRI, 60, 'hz'], [TRI, 45, 'hz']];
const SNARE = [[PULSE, 330, 'hz'], [NOISE, 2600, 'hz'], [PULSE, 190, 'hz'], [NOISE, 2200, 'hz']];
const BASS = {
  round: { seq: [[PULSE, 12], [TRI, 0]], adsr: [0, 9, 10, 5], pw: [2048] },
  warm: { seq: [[PULSE, 12], [PULSE, 0]], adsr: [0, 8, 8, 4], pw: [1500, 30, 1200, 2600], filt: ['lp', 1500, 520, 0.12, 5] },
  acid: { seq: [[PULSE, 12], [SAW, 0]], adsr: [0, 8, 8, 4], pw: [1400], filt: ['lp', 3200, 320, 0.2, 13] },
};
const DRUMS = {
  k: { seq: KICK, adsr: [0, 6, 0, 4], pw: [2048] }, b: { seq: BOOM, adsr: [0, 9, 0, 7], pw: [2048] },
  s: { seq: [...SNARE, [NOISE, 1900, 'hz'], [NOISE, 1700, 'hz']], adsr: [0, 7, 0, 4], pw: [2048] },
  c: { seq: [[NOISE, 1500, 'hz'], [PULSE, 700, 'hz'], [NOISE, 1500, 'hz']], adsr: [0, 6, 0, 4], pw: [2048] },
  h: { seq: [[NOISE, 3900, 'hz']], adsr: [0, 3, 0, 1] }, o: { seq: [[NOISE, 3900, 'hz']], adsr: [0, 7, 0, 5] },
  t: { seq: [[PULSE, 1900, 'hz'], [PULSE, 1500, 'hz']], adsr: [0, 1, 0, 0], pw: [3500] },
  a: { seq: [[PULSE, 620, 'hz'], [PULSE, 917, 'hz'], [NOISE, 3500, 'hz'], [PULSE, 917, 'hz'], [PULSE, 620, 'hz']], loop: 3, adsr: [0, 7, 0, 5], pw: [1200] },
};
const HITS = { k: KICK, b: BOOM.slice(0, 5), s: SNARE, c: SNARE };
// Melodie: je Originalklang zwei Fassungen für die Durchgänge
const FLUTE = { seq: [[PULSE, 12], [TRI, 0]], adsr: [1, 9, 12, 7], pw: [2048], vib: [0.25, 0.7, 9] };
const PIPE = { seq: [[PULSE, 12], [PULSE, 0]], adsr: [0, 9, 10, 7], pw: [700, 22, 450, 1500], vib: [0.22, 0.75, 9] };
const LEAD = { seq: [[PULSE, 12], [PULSE, 0]], adsr: [0, 9, 10, 8], pw: [1100, 38, 700, 3300], vib: [0.22, 0.75, 9] };
const HORN = { seq: [[SAW, -1], [SAW, 0]], adsr: [2, 9, 10, 6], vib: [0.2, 0.7, 12] };
const CHIME = { seq: [[PULSE, 24], [PULSE, 12], [TRI, 12], [TRI, 0]], loop: 2, adsr: [0, 9, 0, 9], pw: [2048] };
const PING = { seq: [[PULSE, 12], [PULSE, 0]], adsr: [0, 8, 3, 7], pw: [500, 60, 400, 2000] };
const WOOD = { seq: [[PULSE, 12], [TRI, 0], [PULSE, 0]], adsr: [0, 8, 3, 5], pw: [1500, 40, 1000, 2500] };
const KAZOO = { seq: [[PULSE, -2], [PULSE, -1], [PULSE, 0]], adsr: [1, 8, 10, 5], pw: [420, 14, 300, 800], vib: [0.45, 0.95, 5] };
const WOMP = { seq: [[SAW, 0]], adsr: [2, 9, 12, 7], vib: [0.55, 0.6, 3], slide: -0.03 };       // Jammerposaune
const BUZZ = { seq: [[SAW, 0], [PULSE, 0]], loop: 0, adsr: [0, 7, 9, 4], pw: [900] };
const GHOST = { seq: [[TRI, 0]], adsr: [6, 9, 13, 9], vib: [0.45, 0.6, 5], port: 0.14 };
const SAWGHOST = { seq: [[SAW, 0]], adsr: [7, 9, 10, 9], vib: [0.4, 0.6, 5], port: 0.18 };
const SLIDE = { seq: [[TRI, 0]], adsr: [0, 9, 8, 5], slide: -0.4 }, SQUEAK = { seq: [[TRI, 0]], adsr: [0, 8, 4, 5], slide: 0.9 };
const SOUND = { whistle: [FLUTE, LEAD], reed: [PIPE, HORN], brass: [HORN, LEAD], bell: [CHIME, PING], marimba: [WOOD, PING], kazoo: [KAZOO, LEAD], buzz: [BUZZ, LEAD], womp: [WOMP, WOMP],
  theremin: [GHOST, SAWGHOST], square: [LEAD, PING], slide: [SLIDE, SLIDE], squeak: [SQUEAK, SQUEAK] };
const CHORD = { adsr: [0, 9, 6, 6], pw: [700, 45, 500, 2600] }, PAD = { adsr: [5, 9, 6, 8], pw: [900, 20, 600, 2800] };

// Jeder Klang nur einmal, damit der Stand klein bleibt
const made = new Map();
const once = (key, make) => { if (!made.has(key)) made.set(key, make()); return made.get(key); };
const hitBass = (kind, hit) => once(`b ${kind} ${hit}`, () => ({ ...BASS[kind], seq: [...HITS[hit], BASS[kind].seq[1]] }));
const arpOf = (soft, iv) => once(`c ${soft} ${iv}`, () => ({ ...(soft ? PAD : CHORD), seq: iv.map(x => [PULSE, x]), loop: 0 }));
const both = (name, pass, iv) => once(`d ${name} ${pass} ${iv}`, () => ({ ...SOUND[name][pass], seq: iv.flatMap(x => [[SAW, x], [SAW, x]]), loop: 0 }));   // Zweiklang

// ---------------------------------------------------------------- Setzen

const ROOT = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }, KIND = { '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 10], dim: [0, 3, 6], 5: [0, 7, 12] };
export function chordOf(name) {
  const m = /^([A-G])([#b]?)(m|7|dim|5)?$/.exec(name);
  if (!m) throw new Error('Unbekannter Akkord: ' + name);
  const n = ROOT[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
  return { root: 53 + (n - 5 + 12) % 12, iv: KIND[m[3] || ''] };         // Grundton zwischen F3 und E4
}
const midi = f => Math.round(69 + 12 * Math.log2(f / 440));
const RINGS = ['pluck', 'marimba', 'bell', 'square'];                     // klingen im Original länger als notiert
const ringing = (v, at) => { let n = 1; while (n < 4 && !v.steps[(at + n) % v.size]) n++; return n; };

function place(row, at, token, len) {
  if (row[at] !== '.') return;
  row[at] = token;
  for (let k = 1; k < len && at + k < row.length && row[at + k] === '.'; k++) row[at + k] = '-';
}
function tune(track, list, size, pass) {
  const row = new Array(size).fill('.');
  for (const v of list.map(i => track.voices[i])) for (let i = 0; i < size; i++) {
    const n = v.steps[i % v.size];
    if (!n) continue;
    const low = midi(n.f[0]), iv = n.f.map(f => midi(f) - low);
    place(row, i, { ins: iv.length > 1 ? both(v.i, pass % 2, iv) : SOUND[v.i][pass % 2], note: low }, RINGS.includes(v.i) ? Math.max(n.len, ringing(v, i % v.size)) : n.len);
  }
  return row;
}
const chordAt = (ch, i, bar) => { const c = ch[Math.floor(i / bar) % ch.length]; return c[Math.floor((i % bar) * c.length / bar)]; };
function backing(ch, bar, size, name) {
  const by = BY[bar][name], soft = name === 'pad';
  return Array.from({ length: size }, (_, i) => {
    const t = by[i % bar], c = chordAt(ch, i, bar);
    if (t === '-' && c !== chordAt(ch, i - 1, bar)) return { ins: arpOf(soft, c.iv), note: c.root };   // Akkord wechselt mitten im Ton
    if (t === '-' || t === '.') return t;
    return t === 'c' ? { ins: arpOf(soft, c.iv), note: c.root } : { ins: PING, note: c.root + [...c.iv, 12][t] };
  });
}
function rhythm(track, [kind, at], ch, beat, size) {
  const bar = track.bar, v = track.voices[at], row = new Array(size).fill('.');
  for (let i = 0; i < size; i++) {
    const n = v && v.steps[i % v.size];
    if (n) place(row, i, { ins: BASS[kind], note: midi(n.f[0]) }, v.i === 'pluck' ? ringing(v, i % v.size) : n.len);
    else if (!v && i % bar === 0) place(row, i, { ins: BASS[kind], note: chordAt(ch, i, bar).root - 12 }, Math.round(bar / 2));
  }
  let last = null;
  return row.map((t, i) => {
    const d = beat[i % beat.length] || [], hit = d.find(c => HITS[c]);
    if (t !== '.' && t !== '-') last = t.note;
    if (t === '.') return d.length ? { ins: DRUMS[d.includes('a') ? 'a' : hit || d[0]], note: 60 } : '.';
    return hit && last !== null ? { ins: hitBass(kind, hit), note: last } : t;
  });
}

// Liefert das Stück für createSidPlayer: drei Stimmen, dazu eigene Fassungen für „es wird eng“ (rage) und „es ist ruhig“ (calm)
export function arrange(id, track) {
  const own = SID_TRACKS[id];
  if (own) return { ...own, voices: own.voices.map(parseVoice) };         // von Hand gesetzt
  const { ch: names, bass, by, lead, calm } = SCORE[id], bar = track.bar;
  const ch = names.split(' ').map(c => c.split('/').map(chordOf));
  const size = Math.max(ch.length * bar, ...track.voices.map(v => v.size)), passes = Math.max(2, by.length, Math.ceil(8 * bar / size));
  const all = fn => Array.from({ length: passes }, (_, p) => fn(p)).flat();
  const voices = [all(() => rhythm(track, bass, ch, track.drumSteps, size)), all(p => backing(ch, bar, size, by[p % by.length])), all(p => tune(track, lead[p % lead.length], size, p))];
  // Zwei Schritte zusammen ergeben eine ganze Zahl von Bildern; den Rest bis zum Tempo des Originals macht die Bildrate (hz)
  const pair = 1500 / track.bpm, sum = Math.round(pair), long = Math.ceil(sum / 2 * (1 + (track.swing || 0)) - 0.01);
  const out = { bar, tempo: [long, sum - long], hz: 50 * sum / pair, voices };
  const angry = track.voices.findIndex(v => v.rage);
  if (angry >= 0) {
    const cry = all(p => tune(track, [angry], size, p));
    out.rage = [voices[0], voices[1].map((t, i) => (cry[i] === '.' ? (t === '-' && cry[i - 1] !== '.' ? '.' : t) : cry[i])), voices[2]];
  }
  if (calm) out.calm = [all(() => rhythm(track, bass, ch, track.calmSteps, size)), all(() => backing(ch, bar, size, calm)), new Array(size * passes).fill('.')];
  return out;
}
export const C64_IDS = [...Object.keys(SCORE), ...Object.keys(SID_TRACKS)];
