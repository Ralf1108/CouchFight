// Musik für Hauptmenü, Räume und Endgegner. Eigene kleine Stücke als Notentext, gespielt per WebAudio – keine Tondateien.
//
// Aufbau eines Stücks:
//   bpm, bar (Schritte je Takt: 16 = Vierviertel, 12 = Dreiviertel oder Sechsachtel), swing (0 bis 0.3), vol
//   voices: [{ i: Klang, v: Lautstärke, n: Noten }]   Noten: 'C4' Ton, 'C4+E4' Akkord, '-' halten, '.' Pause, '|' Taktstrich
//   drums:  'k' Trommel, 's' Snare, 'h' Becken, 'o' offenes Becken, 't' Ticken, 'a' Amboss, 'c' Klatschen, 'b' tiefer Schlag
// Jede Stimme wiederholt sich für sich, darf also kürzer sein als die anderen. rage: spielt nur, wenn es eng wird.
// hot: schweigt, solange es ruhig ist (Raum geschafft, Laden); das Schlagzeug wechselt dann zu `calm`.
import { isRun, ENEMIES, FLICKER } from '../sim/data.js';
import { createSidPlayer } from './sid.js';
import { arrange } from './c64.js';

const bars = (...a) => a.join(' | ');
const rep = (s, n) => new Array(n).fill(s).join(' | ');
const R16 = '. . . . . . . . . . . . . . . .', R12 = '. . . . . . . . . . . .';

export const TRACKS = {
  // Hauptmenü: Das CouchFight-Thema, gemütlich auf dem Sofa gepfiffen
  menu: { bpm: 100, bar: 16, swing: 0.22, vol: 1,
    voices: [
      { i: 'bass', v: 0.42, n: bars('F2 - - . . . C3 . F2 - . . A2 . C3 .', 'D2 - - . . . A2 . D2 - . . F2 . A2 .', 'G2 - - . . . D3 . G2 - . . Bb2 . D3 .', 'C3 - - . . . G2 . C3 - . . Bb2 . G2 .',
        'F2 - - . . . C3 . F2 - . . A2 . C3 .', 'D2 - - . . . A2 . D2 - . . F2 . A2 .', 'Bb2 - - . . . F2 . C3 - . . G2 . E2 .', 'F2 - - . . . C3 . F2 - . . C3 . A2 .',
        'Bb2 - - . . . F2 . Bb2 - . . D3 . Bb2 .', 'A2 - - . . . E2 . A2 - . . C3 . A2 .', 'G2 - - . . . D3 . G2 - . . Bb2 . G2 .', 'C3 - - . . . G2 . C3 - . . G2 . C3 .',
        'Bb2 - - . . . F2 . Bb2 - . . D3 . Bb2 .', 'A2 - - . . . E2 . A2 - . . E3 . C3 .', 'G2 - - . . . D3 . G2 - . . A2 . Bb2 .', 'C3 - - . C3 . . . G2 - . . C2 . E2 .') },
      { i: 'pluck', v: 0.2, n: ['A3+C4+E4', 'F3+A3+C4', 'G3+Bb3+D4', 'G3+Bb3+E4', 'A3+C4+E4', 'F3+A3+C4', 'F3+Bb3+D4', 'A3+C4+F4', 'F3+Bb3+D4', 'G3+A3+C4', 'G3+Bb3+D4', 'G3+Bb3+E4', 'F3+Bb3+D4', 'G3+A3+C4', 'G3+Bb3+D4', 'G3+Bb3+E4']
        .map(c => `. . . . ${c} . . ${c} . . . . ${c} . . .`).join(' | ') },
      { i: 'whistle', v: 0.17, n: bars('C5 . F5 . A5 - - . G5 . F5 . D5 - - .', '. . F5 . D5 . C5 . A4 - - - - . . .', 'Bb4 . D5 . G5 - - . F5 . D5 . Bb4 - - .', '. . C5 . D5 . E5 . G5 - - - - . . .',
        'C5 . F5 . A5 - - . G5 . F5 . D5 - - .', '. . A5 . G5 . F5 . D5 - - - - . . .', 'Bb4 . D5 . F5 - D5 . E5 . G5 . Bb5 - G5 .', 'F5 - - - - - . . . . . . . . . .', rep(R16, 4), rep(R16, 4)) },
      { i: 'reed', v: 0.11, n: bars(rep(R16, 4), rep(R16, 4), 'D5 - - - F5 - D5 . Bb4 - - - - . . .', 'C5 - - - E5 - C5 . A4 - - - - . . .', 'Bb4 . A4 . Bb4 . D5 . G5 - - - F5 - . .', 'E5 - - - - . D5 . C5 - - - . . . .',
        'D5 - - - F5 - D5 . Bb4 - - - - . . .', 'C5 - - - E5 - G5 . A5 - - - - . . .', 'G5 . F5 . D5 . Bb4 . A4 . Bb4 . D5 . F5 .', 'E5 - - - - - . . . . . . . . . .') },
      { i: 'bell', v: 0.1, n: bars(R16, '. . . . . . . . . . . . E5 . C5 .', R16, '. . . . . . . . . . . . Bb5 . G5 .', R16, '. . . . . . . . . . . . A5 . F5 .', R16, '. . . . A5 . C6 . F5 . A5 . C5 . . .',
        rep(R16, 3), '. . . . . . . . . . G5 . E5 . C5 .', rep(R16, 3), '. . . . . . C5 . E5 . G5 . Bb5 . C6 .') },
    ],
    drums: 'k . h . t . h . k . h k t . h . | k . h . t . h k . . h . t . h h' },

  // Normale Räume: dasselbe Thema in Moll, mit Schwung. Ist der Raum geschafft (und im Laden), bleiben nur Bass und Akkorde.
  level: { bpm: 122, bar: 16, swing: 0.1, vol: 0.8,
    voices: [
      { i: 'bass', v: 0.48, n: bars('D2 . . D2 . . F2 . A2 . . D3 . C3 A2 .', 'D2 . . D2 . . F2 . A2 . . C3 . A2 F2 .', 'Bb1 . . Bb1 . . D2 . F2 . . Bb2 . A2 F2 .', 'C2 . . C2 . . E2 . G2 . . C3 . Bb2 G2 .',
        'D2 . . D2 . . F2 . A2 . . D3 . C3 A2 .', 'F2 . . F2 . . A2 . C3 . . F2 . A2 C3 .', 'G2 . . G2 . . Bb2 . D3 . . G2 . A2 Bb2 .', 'A2 . . A2 . . E2 . A2 . . G2 . E2 C#2 .',
        'G2 . . G2 . . Bb2 . D3 . . G2 . F2 D2 .', 'C2 . . C2 . . E2 . G2 . . C3 . Bb2 G2 .', 'F2 . . F2 . . A2 . C3 . . F2 . E2 C2 .', 'Bb1 . . Bb1 . . D2 . F2 . . Bb2 . A2 F2 .',
        'G2 . . G2 . . Bb2 . D3 . . G2 . F2 D2 .', 'C2 . . C2 . . E2 . G2 . . C3 . Bb2 G2 .', 'A2 . . A2 . . C#3 . E3 . . A2 . G2 E2 .', 'A2 . . A2 . . E2 . A2 . B2 . C#3 . E3 .') },
      { i: 'pluck', v: 0.19, n: ['F3+A3+D4', 'F3+A3+D4', 'F3+Bb3+D4', 'G3+C4+E4', 'F3+A3+D4', 'F3+A3+C4', 'G3+Bb3+D4', 'G3+A3+C#4', 'G3+Bb3+D4', 'G3+C4+E4', 'F3+A3+C4', 'F3+Bb3+D4', 'G3+Bb3+D4', 'G3+C4+E4', 'G3+A3+C#4', 'G3+A3+C#4']
        .map(c => `. . ${c} . . . ${c} . . . ${c} . . ${c} . .`).join(' | ') },
      { i: 'marimba', v: 0.27, hot: true, n: bars('A4 . D5 . F5 . . . E5 . D5 . A4 . . .', '. . D5 . C5 . A4 . F4 . . . . . . .', 'D5 . F5 . Bb5 . . . A5 . F5 . D5 . . .', '. . G5 . E5 . C5 . G4 . . . . . . .',
        'A4 . D5 . F5 . . . E5 . D5 . A4 . . .', '. . A5 . G5 . F5 . C5 . . . . . . .', 'Bb4 . D5 . G5 . F5 . D5 . Bb4 . G4 . . .', 'A4 . C#5 . E5 . . . . . . . . . . .', rep(R16, 4), rep(R16, 4)) },
      { i: 'brass', v: 0.12, hot: true, n: bars(rep(R16, 4), rep(R16, 4), 'D5 - - . . . Bb4 . G4 - - - . . . .', 'E5 - - . . . C5 . G4 - - - . . . .', 'C5 - - . . . A4 . F4 - - - . . . .', 'D5 - - . . . Bb4 . F4 - - - . . . .',
        'Bb4 . . D5 . . G5 - . . F5 . D5 . . .', 'C5 . . E5 . . G5 - . . E5 . C5 . . .', 'C#5 - - - E5 - - - A4 - - - . . . .', R16) },
    ],
    drums: 'k . h . s . h k . k h . s . h . | k . h . s . h . k k h . s . h h', calm: 't . . . h . . . t . . . h . . .' },

  // Labyrinth: auf Zehenspitzen durchs Dunkel
  maze: { bpm: 104, bar: 16, swing: 0.24, vol: 1.5,
    voices: [
      { i: 'pluck', v: 0.5, n: bars('C3 . . . G2 . . . C3 . . . G2 . . .', 'Ab2 . . . Eb3 . . . Ab2 . . . Eb3 . . .', 'F2 . . . C3 . . . F2 . . . C3 . . .', 'G2 . . . D3 . . . G2 . B2 . D3 . . .') },
      { i: 'reed', v: 0.24, n: bars('. . C4 . Eb4 . C4 . G4 - . . . . . .', '. . C4 . Eb4 . Ab4 . G4 - . . . . . .', '. . F4 . Ab4 . F4 . C5 - . . B4 - . .', 'Ab4 . G4 . F4 . D4 . G4 - - . . . . .',
        '. . G4 . F#4 . G4 . Eb4 - . . . . . .', '. . G4 . F#4 . G4 . C4 - . . . . . .', '. . Ab4 . G4 . F4 . Eb4 . D4 . C4 . . .', 'B3 . D4 . F4 . Ab4 . G4 - - - . . . .') },
      { i: 'bell', v: 0.1, n: bars(rep(R16, 3), '. . . . . . . . . . . . G5 . Ab5 .') },
    ],
    drums: 't . . t . . t . t . . t . . t t | t . . t . . t . t . . . h . t .' },

  // Lava: heißes Pflaster, immer in Bewegung
  lava: { bpm: 148, bar: 16, vol: 0.95,
    voices: [
      { i: 'bass', v: 0.5, n: bars('E2 . . E2 . . E3 . E2 . . E2 . . E3 .', 'F2 . . F2 . . F3 . F2 . . F2 . . F3 .', 'G2 . . G2 . . G3 . G2 . . G2 . . G3 .', 'F2 . . F2 . . F3 . E2 . . E2 . G#2 B2 .') },
      { i: 'marimba', v: 0.34, n: bars('E4 . B4 . G#4 . B4 E5 . B4 . G#4 B4 . G#4 .', 'F4 . C5 . A4 . C5 F5 . C5 . A4 C5 . A4 .', 'G4 . D5 . B4 . D5 G5 . D5 . B4 D5 . B4 .', 'A4 . C5 . F5 . E5 . B4 . G#4 . E4 . . .') },
      { i: 'brass', v: 0.17, n: bars(rep(R16, 4), 'E5 - - . F5 . E5 . D5 . C5 . B4 - . .', 'C5 - - . D5 . C5 . B4 . A4 . F4 - . .', 'B4 - . C5 - . D5 - - . E5 . F5 . D5 .', 'C5 - . A4 - . F4 - G#4 - . B4 E5 - - .') },
    ],
    drums: 'k . h . s . h k . k h . s . h h | k . h . s . h k . k h . s . s h' },

  // Rutschpartie: Eislauf-Walzer, der ständig ins Rutschen kommt
  ice: { bpm: 152, bar: 12, vol: 1.25,
    voices: [
      { i: 'tuba', v: 0.42, n: ['F2', 'C2', 'D2', 'A2', 'Bb2', 'F2', 'G2', 'C2'].map(b => b + ' - . . . . . . . . . .').join(' | ') },
      { i: 'organ', v: 0.14, n: ['A3+C4+F4', 'G3+Bb3+E4', 'A3+D4+F4', 'A3+C4+E4', 'Bb3+D4+F4', 'A3+C4+F4', 'G3+B3+F4', 'G3+Bb3+E4'].map(c => `. . . . ${c} - . . ${c} - . .`).join(' | ') },
      { i: 'bell', v: 0.26, n: bars('C5 - - - F5 - - - A5 - - -', 'G5 - - - - - E5 - C5 - - -', 'D5 - - - F5 - - - A5 - - -', 'G5 - F5 - E5 - - - . . . .', 'F5 - - - D5 - - - Bb4 - - -', 'C5 - D5 - C5 - A4 - F4 - - -', 'B4 - D5 - F5 - G5 - F5 - D5 -', 'C5 - E5 - G5 - C6 - - - . .') },
      { i: 'slide', v: 0.14, n: bars(rep(R12, 3), '. . . . . . . . C6 - - -', rep(R12, 3), '. . . . . . . . . . C5 -') },
    ],
    drums: '. . . . t . . . t . . .' },

  // Mottenalarm: ein Schwarm im Ohr
  swarm: { bpm: 164, bar: 16, vol: 0.9,
    voices: [
      { i: 'buzz', v: 0.22, n: bars('A4 G#4 G4 F#4 F4 F#4 G4 G#4 A4 Bb4 B4 Bb4 A4 G#4 G4 G#4', 'A4 Bb4 B4 C5 C#5 C5 B4 Bb4 A4 G#4 G4 F#4 F4 E4 F4 G4', 'D5 C#5 C5 B4 Bb4 B4 C5 C#5 D5 Eb5 E5 Eb5 D5 C#5 C5 C#5', 'E5 Eb5 D5 C#5 C5 B4 Bb4 A4 G#4 A4 B4 C5 B4 A4 G#4 E4') },
      { i: 'bass', v: 0.46, n: bars('A2 . A2 . E2 . A2 . A2 . A2 . E2 . G2 .', 'A2 . A2 . E2 . A2 . A2 . A2 . C3 . B2 .', 'D3 . D3 . A2 . D3 . D3 . D3 . A2 . C3 .', 'E3 . E3 . B2 . E3 . E2 . E2 . G#2 . B2 .') },
      { i: 'organ', v: 0.1, n: ['A3+C4+E4', 'A3+C4+E4', 'A3+D4+F4', 'G#3+B3+E4'].map(c => `. . ${c} . . . ${c} . . . ${c} . . . ${c} .`).join(' | ') },
    ],
    drums: 'k . h . s . h . k . h . s . h . | k . h . s . h . k k h . s . s s' },

  // Schatzkammer: alles glitzert
  treasure: { bpm: 126, bar: 16, vol: 1.05,
    voices: [
      { i: 'bass', v: 0.42, n: bars('C2 . C3 . C2 . C3 . C2 . C3 . C2 . C3 .', 'A1 . A2 . A1 . A2 . A1 . A2 . A1 . A2 .', 'F2 . F3 . F2 . F3 . F2 . F3 . F2 . F3 .', 'G2 . G3 . G2 . G3 . G2 . G3 . A2 . B2 .') },
      { i: 'bell', v: 0.2, n: bars('C5 E5 G5 C6 . G5 E5 . C5 E5 G5 C6 . . E6 .', 'A4 C5 E5 A5 . E5 C5 . A4 C5 E5 A5 . . C6 .', 'F4 A4 C5 F5 . C5 A4 . F4 A4 C5 F5 . . A5 .', 'G4 B4 D5 G5 . D5 B4 . G4 B4 D5 F5 . G5 B5 .') },
      { i: 'organ', v: 0.1, n: ['E4+G4+C5', 'E4+A4+C5', 'F4+A4+C5', 'F4+G4+B4'].map(c => `. . . . ${c} . . . . . . . ${c} . . .`).join(' | ') },
      { i: 'brass', v: 0.15, n: bars(rep(R16, 4), 'G4 - . G4 . A4 . C5 - - . . E5 . D5 .', 'C5 - . A4 . C5 . E5 - - . . . . . .', 'F5 - . E5 . D5 . C5 - - . . A4 . C5 .', 'D5 - . B4 . D5 . G5 - - - . . . . .') },
    ],
    drums: 'k . h . k+c . h . k . h . k+c . h o' },

  // Schatzkammer, nachdem die Tür zugefallen ist
  locked: { bpm: 144, bar: 16, vol: 1,
    voices: [
      { i: 'bass', v: 0.5, n: bars('C2 C2 . C2 C2 . C2 . C2 C2 . C2 Eb2 . D2 .', 'C2 C2 . C2 C2 . C2 . Ab2 Ab2 . Ab2 G2 . F#2 .') },
      { i: 'brass', v: 0.2, n: bars('C4+Eb4 . . . . . C4+Eb4 . . . . . . . . .', 'C4+F#4 . . . . . C4+F#4 . . . . . B3+G4 - - .', 'C4+Eb4 . . . . . C4+Eb4 . . . . . . . . .', 'D4+Ab4 . . . . . D4+Ab4 . . . . . B3+G4 - - .') },
      { i: 'bell', v: 0.12, n: bars('C6 . B5 . C6 . G5 . C6 . B5 . C6 . G5 .', 'C6 . B5 . C6 . F#5 . C6 . B5 . Ab5 . G5 .') },
    ],
    drums: 'k . h h s . h k . k h h s . h h' },

  // Fließband: Fabrik, in der etwas klemmt
  belt: { bpm: 116, bar: 16, vol: 1.05,
    voices: [
      { i: 'square', v: 0.14, n: bars('D4 . D4 F4 . D4 . A4 D4 . D4 F4 . G4 F4 .', 'D4 . D4 F4 . D4 . A4 C5 . A4 . G4 . F4 .', 'Bb3 . Bb3 D4 . Bb3 . F4 Bb3 . Bb3 D4 . F4 D4 .', 'A3 . A3 C#4 . A3 . E4 G4 . E4 . C#4 . A3 .') },
      { i: 'bass', v: 0.5, n: bars('D2 . . . D2 . . . D2 . . . D2 . A2 .', 'D2 . . . D2 . . . D2 . . . F2 . E2 .', 'Bb1 . . . Bb1 . . . Bb1 . . . Bb1 . F2 .', 'A1 . . . A1 . . . A1 . . . C#2 . E2 .') },
      { i: 'slide', v: 0.11, n: bars(rep(R16, 3), '. . . . . . . . A5 - - - - - - -') },
      { i: 'reed', v: 0.15, n: bars(rep(R16, 4), 'A4 - . F4 - . A4 - D5 - - - . . . .', 'C5 - . A4 - . F4 - G4 - A4 - . . . .', 'Bb4 - . D5 - . F5 - D5 - - - . . . .', 'E5 - . C#5 - . A4 - . . . . . . . .') },
    ],
    drums: 'k . t . a . t . k . t k a . t t' },

  // Kissenschlacht: Blaskapelle im Schlafanzug
  pillow: { bpm: 138, bar: 16, vol: 1.1,
    voices: [
      { i: 'tuba', v: 0.45, n: bars('G2 - . . D2 - . . G2 - . . D2 - . .', 'C2 - . . G2 - . . C2 - . . G2 - . .', 'D2 - . . A2 - . . D2 - . . A2 - . .', 'G2 - . . D2 - . . G2 - F#2 - E2 - D2 -') },
      { i: 'organ', v: 0.13, n: ['G3+B3+D4', 'G3+C4+E4', 'F#3+A3+C4', 'G3+B3+D4'].map(c => `. . ${c} . . . ${c} . . . ${c} . . . ${c} .`).join(' | ') },
      { i: 'kazoo', v: 0.17, n: bars('D5 - B4 . G4 . B4 . D5 . D5 . E5 - D5 .', 'C5 - E5 . G5 . E5 . C5 - - . . . . .', 'A4 . B4 . C5 . A4 . F#4 . A4 . D5 - - .', 'B4 . D5 . B4 . G4 . G4 - - . . . . .',
        'G5 - F#5 . E5 . D5 . B4 . D5 . G5 - - .', 'E5 - D5 . C5 . B4 . C5 . E5 . A4 - - .', 'D5 . C5 . B4 . A4 . F#4 . G4 . A4 . C5 .', 'B4 . G4 . A4 . F#4 . G4 - - . G5 . . .') },
    ],
    drums: 'k . h . s . h . k . h . s . h . | k . h . s . h . k . h . s . s s' },

  // Wackelkontakt: es knistert in der Leitung
  flicker: { bpm: 88, bar: 16, vol: 1.35,
    voices: [
      { i: 'bass', v: 0.42, n: bars('B1 - - - . . . . B1 . . . . . C2 .', 'B1 - - - . . . . F2 . . . E2 . . .') },
      { i: 'theremin', v: 0.17, n: bars('F#4 - - - - - G4 - F#4 - - - D4 - - -', 'F4 - - - - - - - B3 - - - . . . .', 'F#4 - - - - - A4 - G#4 - - - F4 - - -', 'D4 - - - F4 - - - B4 - - - - - . .') },
      { i: 'marimba', v: 0.17, n: bars('. . B4 . . D5 . . F5 . . D5 . . . .', '. . B4 . . D5 . . G#5 . . F5 . . . .') },
    ],
    drums: 'b . . t . t . . . . t . b . t t | b . . t . t . . . t t . a . . .' },

  // Mottennester: es summt und brummt
  nest: { bpm: 132, bar: 16, vol: 1.1,
    voices: [
      { i: 'bass', v: 0.45, n: bars('A2 . A2 . . . A2 . C3 . C3 . . . E3 .', 'F2 . F2 . . . F2 . E2 . E2 . . . G#2 .') },
      { i: 'kazoo', v: 0.16, n: bars('E5 . . E5 . D5 . C5 . . A4 . . . . .', 'F5 . . F5 . E5 . D5 . . B4 . . . G#4 .') },
    ],
    drums: 'k . t t s . t t k . t t s . t t' },

  // Geisterstunde: langsamer Spuk im Dreiertakt
  haunt: { bpm: 84, bar: 12, vol: 1.3,
    voices: [
      { i: 'organ', v: 0.16, n: bars('D3+F3+A3 - - - - - . . . . . .', 'C#3+E3+A3 - - - - - . . . . . .') },
      { i: 'theremin', v: 0.17, n: bars('A4 - - D5 - - F5 - - E5 - -', 'C#5 - - - - - A4 - - . . .', 'Bb4 - - D5 - - G5 - - F5 - -', 'E5 - - - - - C#5 - - . . .') },
    ],
    drums: 'b . . t . . t . . t . .' },

  // Schaumparty: es blubbert und perlt
  bubble: { bpm: 120, bar: 16, swing: 0.2, vol: 1.2,
    voices: [
      { i: 'pluck', v: 0.42, n: bars('C3 . . . G3 . . . E3 . . . G3 . . .', 'F3 . . . C4 . . . A3 . . . C4 . . .', 'G3 . . . D4 . . . B3 . . . D4 . . .', 'C3 . . . G3 . . . C4 . . . . . . .') },
      { i: 'bell', v: 0.22, n: bars('E5 . G5 . . . C6 . . . G5 . E5 . . .', 'F5 . A5 . . . C6 . . . A5 . F5 . . .', 'D5 . G5 . . . B5 . . . G5 . D5 . . .', 'E5 . . . G5 . . . C6 - - - . . . .') },
    ],
    drums: 'h . . h . . h . h . . h . . h .' },

  // Pfefferregen: scharf und schnell
  pepper: { bpm: 150, bar: 16, vol: 1,
    voices: [
      { i: 'bass', v: 0.48, n: bars('D2 . D2 D3 . D2 . D3 D2 . D2 D3 . D2 F2 A2', 'Bb1 . Bb1 Bb2 . Bb1 . Bb2 A1 . A1 A2 . A1 C#2 E2') },
      { i: 'brass', v: 0.17, n: bars('D5 . . F5 . . A5 . G5 . F5 . E5 . . .', 'D5 . . F5 . . Bb5 . A5 - - . C#5 . E5 .') },
    ],
    drums: 'k . h h s . h k . k h h s . h s' },

  // Waschtag: gemütliches Schleudern
  laundry: { bpm: 108, bar: 16, swing: 0.22, vol: 1.2,
    voices: [
      { i: 'tuba', v: 0.45, n: bars('F2 - . . C3 - . . F2 - . . C3 - . .', 'Bb2 - . . F2 - . . C3 - . . E2 - . .') },
      { i: 'reed', v: 0.22, n: bars('A4 . C5 . F5 - . . E5 . D5 . C5 - . .', 'D5 . F5 . Bb5 - . . G5 . E5 . C5 - . .') },
    ],
    drums: 'k . . h s . . h k . h . s . h .' },

  // Handgemenge: Saloon-Boogie, bei dem die Stühle fliegen
  brawl: { bpm: 156, bar: 16, swing: 0.18, vol: 1.05,
    voices: [
      { i: 'bass', v: 0.46, n: bars('G2 . B2 . D3 . E3 . F3 . E3 . D3 . B2 .', 'G2 . B2 . D3 . E3 . F3 . E3 . D3 . B2 .', 'C3 . E3 . G3 . A3 . Bb3 . A3 . G3 . E3 .', 'D3 . F#3 . A3 . C4 . A3 . F#3 . D3 . A2 .') },
      { i: 'brass', v: 0.17, n: bars('G4 . Bb4 B4 . D5 . . G4 . Bb4 B4 . D5 . .', 'F5 - . D5 . B4 . G4 . . Bb4 B4 - . . .', 'C5 . Eb5 E5 . G5 . . C5 . Eb5 E5 . G5 . .', 'A5 - . F#5 . D5 . C5 . A4 . F#4 D4 - . .') },
      { i: 'marimba', v: 0.15, n: bars('. . D5 . . . D5 . . . D5 . . . D5 .', '. . D5 . . . D5 . . . F5 . . . F5 .', '. . G5 . . . G5 . . . G5 . . . G5 .', '. . F#5 . . . F#5 . . . A5 . . . C6 .') },
    ],
    drums: 'k . h . s . h k k . h . s . h s' },

  // Tanzfläche: Disco mit Oktavbass
  dance: { bpm: 124, bar: 16, vol: 1.1,
    voices: [
      { i: 'bass', v: 0.46, n: bars('A2 A3 A2 A3 A2 A3 A2 A3 F2 F3 F2 F3 F2 F3 F2 F3', 'G2 G3 G2 G3 G2 G3 G2 G3 E2 E3 E2 E3 E2 E3 E2 E3') },
      { i: 'square', v: 0.16, n: bars('. . E5 . . . E5 . . . C5 . . . C5 .', '. . D5 . . . D5 . . . B4 . E5 . G#5 .') },
    ],
    drums: 'k . h . k s h . k . h . k s h h' },

  // Schweinejagd: Hetzjagd mit klimpernden Münzen
  piggy: { bpm: 160, bar: 16, vol: 1.05,
    voices: [
      { i: 'bass', v: 0.45, n: bars('G2 . D3 . G2 . D3 . C3 . G3 . C3 . G3 .', 'D3 . A3 . D3 . A3 . G2 . D3 . B2 . D3 .') },
      { i: 'marimba', v: 0.3, n: bars('B4 D5 G5 . D5 . B4 . C5 E5 G5 . E5 . C5 .', 'A4 D5 F#5 . D5 . A4 . B4 D5 G5 - - . . .') },
    ],
    drums: 'k . h . s . h . k k h . s . h h' },

  // Ungebetene Gäste: Es klingelt an der Tür, und draußen marschiert die ganze Verwandtschaft an
  waves: { bpm: 138, bar: 16, vol: 1.05,
    voices: [
      { i: 'bass', v: 0.46, n: bars('C3 . . C3 . . G2 . C3 . . C3 . . G2 .', 'Ab2 . . Ab2 . . Eb3 . Ab2 . . Ab2 . . Eb3 .', 'F2 . . F2 . . C3 . F2 . . F2 . . C3 .', 'G2 . . G2 . . D3 . G2 . B2 . D3 . G2 .') },
      { i: 'bell', v: 0.26, n: bars('G5 - - - Eb5 - - - . . . . . . . .', R16, 'C6 - - - Ab5 - - - . . . . . . . .', R16) },
      { i: 'brass', v: 0.17, n: bars(R16, '. . . . C4 . Eb4 . Ab4 - . G4 - . Eb4 .', '. . . . . . . . C5 - . Ab4 - . F4 .', 'G4 - - . F4 . D4 . B3 - . D4 - - . .') },
    ],
    drums: 'k . h k s . h . k . h k s . h h | k . h k s . h . k k h . s . s s' },
  // Doppelgänger: Duell zur Mittagsstunde, jede Phrase bekommt eine dunkle Antwort
  double: { bpm: 112, bar: 16, swing: 0.16, vol: 1.15,
    voices: [
      { i: 'pluck', v: 0.42, n: bars('D3 . A3 . F3 . A3 . D3 . A3 . F3 . A3 .', 'D3 . A3 . F3 . A3 . C3 . G3 . E3 . G3 .', 'Bb2 . F3 . D3 . F3 . Bb2 . F3 . D3 . F3 .', 'A2 . E3 . C#3 . E3 . A2 . E3 . G3 . E3 .') },
      { i: 'whistle', v: 0.2, n: bars('A5 - - D5 - . F5 - E5 - D5 - . . . .', R16, 'F5 - - D5 - . Bb4 - D5 - F5 - . . . .', R16) },
      { i: 'brass', v: 0.16, n: bars(R16, 'D4 - - A4 - . F4 - G4 - A4 - . . . .', R16, 'C#4 - - E4 - . G4 - E4 - C#4 - . . . .') },
    ],
    drums: 'k . . t . . t . k . . t s . . . | k . . t . . t . k . k . s . t t' },

  // Game Over: Die Posaune jault ab, dann torkelt ein Trauermarsch mit Kazoo und Tuba davon, der sich selbst nicht ernst nimmt
  over: { bpm: 116, bar: 16, swing: 0.2, vol: 1.1,
    voices: [
      { i: 'tuba', v: 0.42, n: bars('C2 - - . . . . . . . . . . . . .', 'C2 - - - - . . . G1 - . . B1 - . .', 'C2 - . . G1 - . . C2 - . . G1 - . .', 'C2 - . . G1 - . . G1 - . . B1 - . .',
        'F2 - . . C2 - . . F2 - . . C2 - . .', 'C2 - . . Eb2 - . . G1 - . . D2 - . .', 'Ab1 - . . Eb2 - . . G1 - . . D2 - . .', 'C2 - . . G1 - . . C2 - . . . . . .') },
      { i: 'womp', v: 0.34, n: bars('G4 - - . F#4 - - . F4 - - . E4 - - -', 'Eb4 - - - - - - - - . . . . . . .', rep(R16, 4), rep(R16, 2)) },
      { i: 'kazoo', v: 0.2, n: bars(R16, R16, 'C5 - . C5 . C5 Eb5 - . D5 . C5 - . . .', 'D5 - . D5 . Eb5 D5 - . B4 . G4 - . . .', 'F5 - . F5 . G5 Ab5 - . G5 . F5 - . . .', 'Eb5 - . C5 . Eb5 D5 - . B4 . G4 - . . .',
        'Ab4 . C5 . Eb5 . Ab5 - G5 . F5 . D5 . B4 .', 'C5 . . C5 . . C4 - - - . . . . . .') },
      { i: 'slide', v: 0.2, n: bars(R16, '. . . . . . . . . . C6 - - - . .', R16, '. . . . . . . . . . . . . . C6 .', R16, '. . . . . . . . . . . . . . C6 .', R16, '. . . . . . . . . . G5 - - - - .') },
      { i: 'pluck', v: 0.2, n: bars(R16, R16, ...['C4+Eb4', 'B3+F4', 'C4+Ab4', 'C4+Eb4', 'C4+F4'].map(c => `. . ${c} . . . ${c} . . . ${c} . . . ${c} .`), '. . C4+Eb4 . . . C4+Eb4 . . . . . . . . .') },
    ],
    drums: 'b . . . b . . . b . . . b . . . | b+o . . . . . . . . . . . s . s s | ' + rep('k . . t s . . t k . . t s . t t', 5) + ' | k . . s . . b+o . . . . . c . c .' },

  // ---------------------------------------------------------------- Endgegner

  // Kampfruf, bevor die Musik des Endgegners einsetzt: Tuba und Blech in d-Moll, Paukenwirbel, endet offen auf A-Dur.
  // Gespielt werden nur die ersten drei Takte (FANFARE_STEPS); der stille vierte ist für die Taktregel und den C64-Übergang.
  fanfare: { bpm: 112, bar: 16, vol: 1,
    voices: [
      { i: 'tuba', v: 0.6, n: bars('D2 - - . D2 . D2 . D2 - - - F2 - - -', 'Bb1 - - . Bb1 . Bb1 . Bb1 - - - C2 - - -', 'A1 - - - - - - - - - - - - - - .', R16) },
      { i: 'brass', v: 0.28, n: bars('D4+A4 - - . D4+A4 . D4+A4 . D4+A4 - - - F4+C5 - - -', 'D4+Bb4 - - . D4+Bb4 . D4+Bb4 . D4+Bb4 - - - E4+C5 - - -', 'C#4+E4+A4 - - - - - - - - - - - - - - .', R16) },
      { i: 'brass', v: 0.2, n: bars('A4 - - . A4 . A4 . D5 - - - F5 - - -', 'F5 - - . F5 . F5 . G5 - - - E5 - - -', 'E5 - - - - - - - - - - - - - - .', R16) },
      { i: 'choir', v: 0.12, n: bars(R16, R16, 'A3+E4 - - - - - - - - - - - - - - .', R16) },
    ],
    drums: 'b . . . b . b . b . . . s . s s | b . . . b . b . b . s s s s s s | b+o . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . .' },


  // Wollmaus-König: schwerer Marsch, der Boden bebt
  boss: { bpm: 108, bar: 16, vol: 0.95,
    voices: [
      { i: 'tuba', v: 0.55, n: bars('D2 - . D2 D2 - . . A1 - . A1 A1 - . .', 'D2 - . D2 D2 - . . Bb1 - . Bb1 C2 - C#2 -', 'D2 - . D2 D2 - . . F2 - . F2 E2 - . .', 'G1 - . G1 G#1 - . . A1 - . A1 C#2 - E2 -') },
      { i: 'brass', v: 0.22, n: bars('D4+F4 - - - . . D4+F4 . E4+G4 - - . F4+A4 - . .', 'D4+F4 - - - . . . . D4+Bb4 - - . E4+C5 - . .', 'F4+D5 - - - . . E4+C5 . D4+Bb4 - - . C4+A4 - . .', 'Bb3+G4 - - . B3+G#4 - - . C#4+A4 - - - - - . .') },
      { i: 'choir', v: 0.1, n: bars('D4+A4 - - - - - - - - - - - - - - -', 'D4+Bb4 - - - - - - - - - - - - - - -', 'F4+A4 - - - - - - - - - - - - - - -', 'E4+A4 - - - - - - - C#4+G4 - - - - - - -') },
      { i: 'buzz', v: 0.11, rage: true, n: bars('D5 . D5 D5 F5 . D5 . D5 . D5 D5 A5 . F5 .', 'D5 . D5 D5 F5 . D5 . Bb5 . A5 G5 F5 . E5 .') },
    ],
    drums: 'b . . s k . s . b . . s k . s s | b . . s k . s . b . s s k s s s' },

  // Toaster-Tyrann: glühende Maschinenmusik
  toaster: { bpm: 136, bar: 16, vol: 0.85,
    voices: [
      { i: 'acid', v: 0.36, n: bars('E2 E2 E3 E2 F2 E2 E2 G2 E2 E2 E3 E2 Bb2 . A2 G2', 'E2 E2 E3 E2 F2 E2 E2 G2 E2 D3 E3 E2 F3 . E3 D3') },
      { i: 'brass', v: 0.19, n: bars('E4+B4 . . . . . . . F4+C5 . . E4+B4 . . . .', '. . . . . . . . G4+D5 . . F4+C5 . . E4+Bb4 .', 'E4+B4 . . . . . . . F4+C5 . . E4+B4 . . . .', '. . . . Bb4+E5 . . . A4+Eb5 . . G4+D5 . . F4+C5 .') },
      { i: 'bell', v: 0.1, n: bars(rep(R16, 3), 'E6 . . . . . . . . . . . . . . .') },
      { i: 'buzz', v: 0.12, rage: true, n: 'E5 F5 E5 . E5 F5 G5 . E5 F5 E5 . Bb5 A5 G5 F5' },
    ],
    drums: 'k . h . k+a . h . k . h . k+a . h h | k . h . k+a . h . k . h k k+a . a a' },

  // Quietsche-Admiral: Seemannslied bei Sturmwarnung
  duck: { bpm: 168, bar: 12, vol: 1,
    voices: [
      { i: 'tuba', v: 0.5, n: bars('G2 - . . D2 . G2 - . . D2 .', 'G2 - . . D2 . G2 - . . Bb2 .', 'Eb2 - . . Bb2 . Eb2 - . . Bb2 .', 'D2 - . . A2 . D2 - . F#2 A2 .') },
      { i: 'reed', v: 0.24, n: bars('G4 - Bb4 D5 - Bb4 G4 - Bb4 D5 - .', 'C5 - Bb4 A4 - Bb4 G4 - - D4 - .', 'Eb4 - G4 Bb4 - G4 Eb5 - D5 C5 - Bb4', 'A4 - C5 D5 - C5 A4 - - F#4 - .',
        'G5 - F5 D5 - Bb4 G4 - Bb4 D5 - .', 'Eb5 - D5 C5 - Bb4 C5 - D5 G4 - .', 'G4 - A4 Bb4 - C5 D5 - Eb5 C5 - A4', 'Bb4 - A4 F#4 - A4 G4 - - - . .') },
      { i: 'choir', v: 0.09, n: ['G3+D4', 'G3+D4', 'G3+Eb4', 'F#3+D4'].map(c => c + ' - - - - - - - - - - -').join(' | ') },
      { i: 'squeak', v: 0.13, n: bars(rep(R12, 3), '. . . . . . . . . D6 . D6') },
      { i: 'brass', v: 0.15, rage: true, n: bars('G4+Bb4 . . . . . G4+Bb4 . . G4+Bb4 . .', 'G4+Bb4 . . . . . G4+Bb4 . . A4+C5 . .', 'G4+Eb5 . . . . . G4+Eb5 . . G4+Eb5 . .', 'F#4+D5 . . . . . F#4+D5 . . A4+D5 . .') },
    ],
    drums: 'b . . s . . k . . s . h | b . . s . . k . s s . h' },

  // Schleudergang: Vollwaschgang mit 1400 Umdrehungen
  washer: { bpm: 172, bar: 16, vol: 0.85,
    voices: [
      { i: 'acid', v: 0.34, n: bars('F1 - - . . . F2 . . . F1 - . . Ab1 .', 'F1 - - . . . F2 . . . C2 - . . Eb2 .', 'Db2 - - . . . Db3 . . . Db2 - . . C2 .', 'C2 - - . . . C3 . . . E2 - . . G2 .') },
      { i: 'square', v: 0.1, n: bars('F4 Ab4 C5 F5 C5 Ab4 F4 Ab4 C5 F5 C5 Ab4 F4 Ab4 C5 Ab4', 'F4 Ab4 C5 Eb5 C5 Ab4 F4 Ab4 C5 Eb5 C5 Ab4 F4 Ab4 C5 Ab4', 'Db4 F4 Ab4 Db5 Ab4 F4 Db4 F4 Ab4 Db5 Ab4 F4 Db4 F4 Ab4 F4', 'C4 E4 G4 C5 G4 E4 C4 E4 G4 Bb4 G4 E4 C5 Bb4 G4 E4') },
      { i: 'brass', v: 0.18, n: bars('F4+C5 - - - - - - - Ab4+Eb5 - - - - - . .', 'G4+D5 - - - - - . . F4+C5 - - - - - . .', 'F4+Db5 - - - - - - - Ab4+F5 - - - - - . .', 'G4+E5 - - - - - . . E4+C5 - - - - - . .') },
      { i: 'buzz', v: 0.1, rage: true, n: bars('F5 . . F5 . . F5 . . F5 . . E5 . F5 .', 'Ab5 . . Ab5 . . G5 . . G5 . . F5 . E5 .') },
    ],
    drums: 'k . h . s . h . h . k . s . h h | k . h . s . h k h . k . s . s h' },

  // Brummbär Balduin: Spieluhr-Marsch, der immer wütender wird
  teddy: { bpm: 120, bar: 16, vol: 0.95,
    voices: [
      { i: 'tuba', v: 0.5, n: bars('C2 - . . G2 - . . C2 - . . G2 - . .', 'A1 - . . E2 - . . A1 - . . E2 - . .', 'F1 - . . C2 - . . F1 - . . C2 - . .', 'G1 - . . D2 - . . G1 - . B1 D2 - . .') },
      { i: 'bell', v: 0.16, n: bars('E5 . G5 . C6 . G5 . E5 . G5 . C6 - . .', 'E5 . A5 . C6 . A5 . E5 . A5 . C6 - . .', 'F5 . A5 . C6 . A5 . F5 . A5 . D6 - . .', 'D5 . G5 . B5 . G5 . D5 . G5 . B5 - . .') },
      { i: 'reed', v: 0.2, n: bars('C4 - - - E4 - - - G4 - - - E4 - - -', 'A3 - - - C4 - - - E4 - - - C4 - - -', 'F3 - - - A3 - - - C4 - - - A3 - - -', 'G3 - - - B3 - - - D4 - - - F4 - - -') },
      { i: 'buzz', v: 0.1, rage: true, n: bars('C5 . C5 . E5 . C5 . G5 . E5 . C5 . . .', 'D5 . D5 . F5 . D5 . B5 . G5 . D5 . . .') },
    ],
    drums: 'b . . . s . . . b . b . s . . . | b . . . s . . . b . b . s . s s' },

  // Zwergenkönig Zipfel: flotte Gartenpolka
  gnome: { bpm: 150, bar: 16, vol: 0.9,
    voices: [
      { i: 'tuba', v: 0.5, n: bars('G2 . D3 . G2 . D3 . G2 . D3 . G2 . D3 .', 'C2 . G2 . C2 . G2 . C2 . G2 . C2 . G2 .', 'D2 . A2 . D2 . A2 . D2 . A2 . D2 . A2 .', 'G2 . D3 . G2 . D3 . D2 . A2 . D2 F#2 A2 .') },
      { i: 'whistle', v: 0.2, n: bars('B5 - D6 B5 G5 - B5 - A5 - G5 - D5 - . .', 'E5 - G5 E5 C5 - E5 - G5 - E5 - C5 - . .', 'F#5 - A5 F#5 D5 - F#5 - A5 - C6 - A5 - . .', 'B5 - A5 G5 F#5 - A5 - G5 - - - . . . .') },
      { i: 'pluck', v: 0.3, n: bars(rep('. G3+B3 . G3+B3 . G3+B3 . G3+B3 . G3+B3 . G3+B3 . G3+B3 . G3+B3', 1), '. E3+G3 . E3+G3 . E3+G3 . E3+G3 . E3+G3 . E3+G3 . E3+G3 . E3+G3',
        '. F#3+A3 . F#3+A3 . F#3+A3 . F#3+A3 . F#3+A3 . F#3+A3 . F#3+A3 . F#3+A3', '. G3+B3 . G3+B3 . G3+B3 . G3+B3 . F#3+A3 . F#3+A3 . F#3+A3 . F#3+A3') },
      { i: 'buzz', v: 0.1, rage: true, n: bars('G5 G5 . G5 . G5 A5 . B5 B5 . B5 . A5 G5 .', 'F#5 F#5 . F#5 . F#5 G5 . A5 A5 . A5 . G5 F#5 .') },
    ],
    drums: 'k . h . s . h . k . h . s . h h | k . h . s . h . k . k . s . s h' },

  // Laken-Lord: Spukwalzer auf dem Dachboden
  ghost: { bpm: 132, bar: 12, vol: 1.05,
    voices: [
      { i: 'pluck', v: 0.45, n: bars('A2 - . . E3 . . . E3 . . .', 'F2 - . . C3 . . . C3 . . .', 'D2 - . . A2 . . . A2 . . .', 'E2 - . . B2 . . . G#2 . . .') },
      { i: 'choir', v: 0.13, n: ['C4+E4', 'C4+F4', 'D4+F4', 'B3+E4'].map(c => c + ' - - - - - - - - - - -').join(' | ') },
      { i: 'whistle', v: 0.2, n: bars('E5 - - - C5 - - - A4 - - -', 'F5 - - - - - E5 - D5 - C5 -', 'D5 - - - F5 - - - A5 - - -', 'G#5 - - - - - E5 - - - . .') },
      { i: 'bell', v: 0.1, rage: true, n: bars('A5 . . E6 . . A5 . . E6 . .', 'F5 . . C6 . . F5 . . C6 . .', 'D5 . . A5 . . D5 . . A5 . .', 'E5 . . B5 . . G#5 . . B5 . .') },
    ],
    drums: 'b . . . h . . . h . . . | b . . . h . . . s . h .' },

  // Fischkopf Flossbert: blubbernder Tiefsee-Walzer
  fishhead: { bpm: 116, bar: 12, vol: 1.05,
    voices: [
      { i: 'round', v: 0.42, n: bars('D2 - . A2 . . D2 - . A2 . .', 'Bb1 - . F2 . . Bb1 - . F2 . .', 'G1 - . D2 . . G1 - . D2 . .', 'A1 - . E2 . . A1 - . C#2 . .') },
      { i: 'bell', v: 0.12, n: bars('. F4+A4 . . F4+A4 . . F4+A4 . . F4+A4 .', '. F4+Bb4 . . F4+Bb4 . . F4+Bb4 . . F4+Bb4 .', '. G4+Bb4 . . G4+Bb4 . . G4+Bb4 . . G4+Bb4 .', '. E4+A4 . . E4+A4 . . E4+G4 . . C#4+E4 .') },
      { i: 'whistle', v: 0.2, n: bars('A5 - - F5 - D5 E5 - F5 - - -', 'D5 - - F5 - Bb5 A5 - - F5 - -', 'G5 - - Bb5 - D6 C6 - Bb5 A5 - G5', 'A5 - - - E5 - G5 - - C#5 - -') },
      { i: 'buzz', v: 0.1, rage: true, n: bars('D5 . . F5 . . A5 . . D6 . .', 'Bb4 . . D5 . . F5 . . Bb5 . .', 'G4 . . Bb4 . . D5 . . G5 . .', 'A4 . . C#5 . . E5 . . A5 . .') },
    ],
    drums: 'k . . h . . s . . h . h | k . . h . k s . . h h h' },

  // Magnet-Magnus: stampfende Werkstatt
  magnet: { bpm: 128, bar: 16, vol: 0.85,
    voices: [
      { i: 'acid', v: 0.36, n: bars('A1 - . A1 . . A2 . A1 - . A1 . C2 . .', 'A1 - . A1 . . A2 . G1 - . G1 . B1 . .', 'F1 - . F1 . . F2 . F1 - . F1 . A1 . .', 'E1 - . E1 . . E2 . E1 - . G#1 . B1 . .') },
      { i: 'square', v: 0.1, n: bars('A4 . E5 . A4 . E5 . A4 . E5 . C5 . E5 .', 'A4 . E5 . A4 . E5 . G4 . D5 . B4 . D5 .', 'F4 . C5 . F4 . C5 . F4 . C5 . A4 . C5 .', 'E4 . B4 . E4 . B4 . E4 . B4 . G#4 . B4 .') },
      { i: 'brass', v: 0.18, n: bars('A3+E4 - - - . . . . C4+E4 - - - . . . .', 'A3+E4 - - - . . . . B3+D4 - - - . . . .', 'A3+F4 - - - . . . . C4+F4 - - - . . . .', 'G#3+E4 - - - . . . . B3+E4 - - - - - . .') },
      { i: 'buzz', v: 0.11, rage: true, n: bars('A5 . . A5 . . C6 . . A5 . . E5 . G5 .', 'F5 . . F5 . . A5 . . G#5 . . E5 . B5 .') },
    ],
    drums: 'k . h . k+a . h . k . h . k+a . h h | k . h . k+a . h k k . h . k+a . a a' },
};

// ---------------------------------------------------------------- Notentext lesen (ohne Browser prüfbar)

const SEMI = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
export function freqOf(name) {
  const m = /^([A-G])([#b]?)(\d)$/.exec(name);
  if (!m) throw new Error('Unbekannte Note: ' + name);
  return 440 * 2 ** ((SEMI[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (Number(m[3]) - 4) * 12 - 9) / 12);
}
const tokens = str => str.split(/\s+/).filter(t => t && t !== '|');

// Liefert je Stimme eine Liste: Schritt -> null oder { f: Frequenzen, len: Schritte }
export function parseTrack(track) {
  const voices = track.voices.map(v => {
    const tk = tokens(v.n);
    return { ...v, size: tk.length, steps: tk.map((t, i) => {
      if (t === '.' || t === '-') return null;
      let len = 1;
      while (tk[i + len] === '-') len++;
      return { f: t.split('+').map(freqOf), len };
    }) };
  });
  const beat = str => tokens(str).map(t => (t === '.' ? null : t.split('+')));
  return { ...track, voices, drumSteps: beat(track.drums), calmSteps: beat(track.calm || track.drums) };
}

// Welches Stück passt zum Spielzustand? Nach dem Game Over das eigene, nach dem Sieg Stille. fast: es wird eng (wütender Boss, Zeit läuft ab). dull: Licht ist aus. calm: gerade ist es ruhig.
// 'menu' statt eines Zustands: Hauptmenü, Lexikon, Warteraum und Bereit-Runde.
export function musicFor(state) {
  const none = { id: null, fast: false, dull: false };
  if (state === 'menu') return { ...none, id: 'menu' };
  if (state && state.status === 'gameover') return { ...none, id: 'over' };
  if (!state || state.status !== 'playing') return none;
  const r = state.room, level = { ...none, id: 'level', calm: r.cleared };   // läuft über mehrere Räume ohne Neuanfang weiter
  if (r.type === 'boss') {
    const e = state.enemies.find(q => ENEMIES[q.kind].boss);
    return e && !r.cleared ? { id: e.kind, fast: e.hp < e.maxHp / 2, dull: false } : level;
  }
  if (r.type === 'treasure') {
    if (r.left > 0) return { id: 'treasure', fast: r.left < 300, dull: false };
    return r.cleared ? level : { id: 'locked', fast: false, dull: false };
  }
  if (!TRACKS[r.type] || (r.cleared && !isRun(r.type))) return level;
  const k = state.tick % FLICKER.period;
  return { id: r.type, fast: (r.type === 'swarm' && r.left < 300) || (r.type === 'waves' && r.wave === r.waves), dull: r.type === 'flicker' && k >= FLICKER.dark && k < FLICKER.back };
}

// ---------------------------------------------------------------- Klänge

// wave: Grundklang, a: Einschwingen, d: Abklingen (0 = Ton hält so lange wie die Note), cut: Filter als Vielfaches
// der Tonhöhe, q: Schärfe des Filters, over: Oberton [Vielfaches, Anteil], vib: Vibrato [Hz, Cent], glide: rutscht
const SOUNDS = {
  pluck:    { wave: 'triangle', a: 0.004, d: 0.28 },
  marimba:  { wave: 'sine', a: 0.003, d: 0.22, over: [4, 0.25] },
  bell:     { wave: 'sine', a: 0.003, d: 0.7, over: [3, 0.3] },
  bass:     { wave: 'triangle', a: 0.006, d: 0, over: [2, 0.2] },
  tuba:     { wave: 'sawtooth', a: 0.02, d: 0, cut: 4 },
  brass:    { wave: 'sawtooth', a: 0.025, d: 0, cut: 5, detune: 7 },
  organ:    { wave: 'triangle', a: 0.008, d: 0, over: [2, 0.4] },
  reed:     { wave: 'square', a: 0.015, d: 0, cut: 4, vib: [5, 5] },
  kazoo:    { wave: 'sawtooth', a: 0.02, d: 0, cut: 6, q: 5, vib: [6.5, 18] },
  womp:     { wave: 'sawtooth', a: 0.05, d: 0, cut: 4, q: 4, vib: [5.5, 55], glide: 0.94 },   // Jammerposaune: sackt ab und eiert
  square:   { wave: 'square', a: 0.004, d: 0.14, cut: 8 },
  buzz:     { wave: 'sawtooth', a: 0.004, d: 0, cut: 7, vib: [28, 25] },
  acid:     { wave: 'sawtooth', a: 0.004, d: 0, cut: 9, q: 9, sweep: 0.22 },
  theremin: { wave: 'sine', a: 0.09, d: 0, vib: [5.5, 28], over: [2, 0.15] },
  whistle:  { wave: 'sine', a: 0.04, d: 0, vib: [5.5, 14] },
  choir:    { wave: 'sawtooth', a: 0.18, d: 0, cut: 2.5, detune: 11 },
  slide:    { wave: 'sine', a: 0.02, d: 0, glide: 0.45 },
  squeak:   { wave: 'triangle', a: 0.004, d: 0, glide: 1.5 },
};

function tone(ctx, out, name, f, t, dur, vol) {
  const s = SOUNDS[name], g = ctx.createGain(), len = s.d || dur, end = t + len + 0.06;
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol, t + s.a);
  if (s.d) g.gain.exponentialRampToValueAtTime(vol * 0.002, t + s.d);
  else { g.gain.setValueAtTime(vol, Math.max(t + s.a, t + len - 0.02)); g.gain.linearRampToValueAtTime(0, t + len + 0.04); }
  let into = g;
  if (s.cut) {
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.Q.value = s.q || 0.7; lp.frequency.setValueAtTime(Math.min(9000, f * s.cut), t);
    if (s.sweep) lp.frequency.exponentialRampToValueAtTime(f * 1.5, t + s.sweep);
    lp.connect(g); into = lp;
  }
  const osc = (freq, amp, detune) => {
    const o = ctx.createOscillator();
    o.type = s.wave; o.frequency.setValueAtTime(freq, t); o.detune.value = detune;
    if (s.glide) o.frequency.exponentialRampToValueAtTime(freq * s.glide, t + len);
    if (s.vib) {
      const l = ctx.createOscillator(), lg = ctx.createGain();
      l.frequency.value = s.vib[0]; lg.gain.value = s.vib[1];
      l.connect(lg).connect(o.detune); l.start(t); l.stop(end);
    }
    if (amp === 1) o.connect(into);
    else { const a = ctx.createGain(); a.gain.value = amp; o.connect(a).connect(into); }
    o.start(t); o.stop(end);
  };
  osc(f, s.detune ? 0.5 : 1, s.detune || 0);
  if (s.detune) osc(f, 0.5, -s.detune);
  if (s.over) osc(f * s.over[0], s.over[1], 0);
  g.connect(out);
}

const noises = new WeakMap();
function noise(ctx) {
  if (!noises.has(ctx)) {
    const b = ctx.createBuffer(1, Math.round(ctx.sampleRate * 0.7), ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    noises.set(ctx, b);
  }
  return noises.get(ctx);
}
function drum(ctx, out, c, t) {
  const hiss = (type, freq, len, vol) => {
    const n = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    n.buffer = noise(ctx); f.type = type; f.frequency.value = freq;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0005, t + len);
    n.connect(f).connect(g).connect(out); n.start(t, Math.random() * 0.4); n.stop(t + len);
  };
  const thump = (wave, f0, f1, len, vol) => {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = wave; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len * 0.6);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0005, t + len);
    o.connect(g).connect(out); o.start(t); o.stop(t + len);
  };
  if (c === 'k') thump('sine', 150, 45, 0.18, 0.6);
  else if (c === 'b') { thump('sine', 95, 32, 0.42, 0.75); hiss('lowpass', 300, 0.12, 0.2); }
  else if (c === 's') { hiss('highpass', 1400, 0.12, 0.2); thump('triangle', 220, 130, 0.08, 0.14); }
  else if (c === 'c') hiss('bandpass', 1500, 0.11, 0.4);
  else if (c === 'h') hiss('highpass', 7000, 0.035, 0.1);
  else if (c === 'o') hiss('highpass', 6500, 0.16, 0.09);
  else if (c === 't') thump('square', 1900, 1500, 0.02, 0.05);
  else if (c === 'a') { thump('square', 620, 600, 0.14, 0.05); thump('square', 917, 900, 0.1, 0.04); hiss('highpass', 4000, 0.04, 0.1); }
}

// Einen Schritt (Sechzehntel) eines gelesenen Stücks zum Zeitpunkt t einplanen. dur: Länge eines Schritts in Sekunden
export function playStep(ctx, out, track, step, t, dur, fast, calm) {
  if (track.swing && step % 2) t += dur * track.swing;
  for (const v of track.voices) {
    if ((v.rage && !fast) || (v.hot && calm)) continue;
    const n = v.steps[step % v.size];
    if (n) for (const f of n.f) tone(ctx, out, v.i, f, t, n.len * dur * 0.9, v.v * track.vol * 0.5);
  }
  const beat = calm ? track.calmSteps : track.drumSteps;
  for (const c of beat[step % beat.length] || []) drum(ctx, out, c, t);
}
export const stepLength = (track, fast) => 60 / (track.bpm * (fast ? 1.12 : 1)) / 4;

// ---------------------------------------------------------------- Abspielen

const KEY = 'couchfight-musik', LOUD = 0.3, AHEAD = 0.25, SID_VOL = 0.4, FANFARE_STEPS = 48;

// getCtx: liefert den AudioContext der Soundeffekte (null, solange der Browser keinen Ton erlaubt)
export function createMusic(getCtx) {
  let on = true, cur = null, master = null, retro = false, sidCode = null, fanfareRoom = null;
  try { on = localStorage.getItem(KEY) !== 'aus'; } catch { /* kein Speicher */ }
  const parsed = {}, read = id => (parsed[id] ||= parseTrack(TRACKS[id]));

  function stop(ctx) {
    if (!cur) return;
    const g = cur.gain;
    cur.sid?.stop();
    g.gain.setTargetAtTime(0, ctx.currentTime, 0.12);      // kurz ausblenden
    setTimeout(() => g.disconnect(), 1200);
    cur = null;
  }

  // C64-Fassung: rechnet im AudioWorklet. Den gibt es nur über https und auf localhost, sonst (Handy im Heimnetz) rechnet die Seite selbst.
  function playSid(ctx, out, id) {
    let node = null, dead = false, player = null, mood = { fast: false, calm: false };
    const track = arrange(id, read(id));
    const here = () => {
      if (dead) return;
      player = Object.assign(createSidPlayer(track, ctx.sampleRate), mood);
      node = ctx.createScriptProcessor(4096, 0, 1);
      node.onaudioprocess = e => player.render(e.outputBuffer.getChannelData(0));
      node.connect(out);
    };
    if (ctx.audioWorklet) (sidCode ||= ctx.audioWorklet.addModule(new URL('./sid.js', import.meta.url))).then(() => {
      if (dead) return;
      node = new AudioWorkletNode(ctx, 'couch-sid', { numberOfInputs: 0, outputChannelCount: [1], processorOptions: { track } });
      node.port.postMessage(mood);
      node.connect(out);
    }).catch(here);
    else here();
    const set = (fast, calm) => {
      if (fast === mood.fast && calm === mood.calm) return;
      mood = { fast, calm };
      if (player) Object.assign(player, mood); else node?.port.postMessage(mood);
    };
    return { set, stop: () => { dead = true; setTimeout(() => { node?.port?.postMessage?.({ stop: true }); node?.disconnect(); }, 800); } };
  }
  // Im Hintergrund bekommt update() keine Aufrufe mehr, der Worklet liefe aber weiter
  document.addEventListener('visibilitychange', () => { if (document.hidden && cur && cur.sid) stop(getCtx()); });

  // Einmal je Bild aufrufen. Plant die Noten der nächsten Viertelsekunde. Im Hintergrund ruft der Browser
  // keine Bilder auf, dann verstummt die Musik von selbst.
  function update(state) {
    const ctx = getCtx();
    if (!ctx || ctx.state !== 'running') return;
    const want = musicFor(on ? state : null);
    if (cur && (cur.id !== want.id || !!cur.sid !== retro)) stop(ctx);
    if (!want.id) return;
    if (!master) {
      master = ctx.createDynamicsCompressor();
      const g = ctx.createGain(); g.gain.value = LOUD;
      master.connect(g).connect(ctx.destination);
    }
    if (!cur) {
      const gain = ctx.createGain(), lp = ctx.createBiquadFilter();
      lp.type = 'lowpass'; lp.frequency.value = 16000;
      lp.connect(gain).connect(master);
      cur = { id: want.id, gain, lp, step: 0, at: ctx.currentTime + 0.08, dull: false, intro: 0 };
      if (ENEMIES[want.id]?.boss && state.room !== fanfareRoom) { fanfareRoom = state.room; cur.intro = FANFARE_STEPS; }   // einmal je Endgegner-Raum
      if (retro) {
        gain.gain.value = SID_VOL; cur.sid = playSid(ctx, lp, cur.intro ? 'fanfare' : want.id);
        if (cur.intro) cur.introEnd = cur.at + FANFARE_STEPS * stepLength(read('fanfare'));
      }
    }
    if (want.dull !== cur.dull) {                          // Licht aus: Musik klingt dumpf
      cur.dull = want.dull;
      cur.lp.frequency.setTargetAtTime(want.dull ? 380 : 16000, ctx.currentTime, 0.04);
    }
    if (cur.sid && cur.introEnd && ctx.currentTime >= cur.introEnd) { cur.sid.stop(); cur.sid = playSid(ctx, cur.lp, cur.id); cur.introEnd = 0; }
    if (cur.sid) return cur.sid.set(want.fast, !!want.calm);
    const track = read(cur.id), dur = stepLength(track, want.fast);
    if (cur.at < ctx.currentTime) cur.at = ctx.currentTime + 0.03;
    while (cur.at < ctx.currentTime + AHEAD) {
      if (cur.intro) {                                     // erst der Kampfruf, dann das Stück von vorn
        const f = read('fanfare'), d = stepLength(f, false);
        playStep(ctx, cur.lp, f, FANFARE_STEPS - cur.intro, cur.at, d, false, false);
        cur.intro--; cur.at += d; continue;
      }
      playStep(ctx, cur.lp, track, cur.step, cur.at, dur, want.fast, want.calm);
      cur.step++; cur.at += dur;
    }
  }

  // Knopf Musik an/aus. Die Wahl merkt sich der Browser.
  function bindButton(btn) {
    const show = () => {
      btn.classList.toggle('off', !on);
      btn.title = on ? 'Musik ausschalten' : 'Musik einschalten';
      btn.setAttribute('aria-label', btn.title);
    };
    btn.addEventListener('click', () => {
      on = !on;
      try { localStorage.setItem(KEY, on ? 'an' : 'aus'); } catch { /* kein Speicher */ }
      show();
      btn.blur();                                          // sonst löst die Leertaste (Sprint) den Knopf erneut aus
    });
    show();
  }
  return { update, bindButton, setRetro: v => { retro = v; }, get playing() { return cur && cur.id; } };
}
