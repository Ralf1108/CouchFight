// Host-Seite des Netz-Mehrspielers: sammelt, was seit dem letzten Schnappschuss passiert ist, und verwaltet
// die Eingaben der Mitspieler. Der Host rechnet das Spiel mit step() wie im lokalen Spiel. Ohne DOM.
import { encodeSnapshot, decodeInputs } from './codec.js';
import { ENEMIES } from '../sim/data.js';

const SILENT = 30;                                         // so viele Ticks ohne neue Eingabe (0,5 s), dann bleibt die Figur stehen
const round = v => Math.round(v * 10) / 10;

// Felder eines Gegners, die meist auf diesem Wert stehen: Sie bleiben im vollen Stand weg (bei vielen Gegnern wäre er sonst zu groß).
const REST = { roam: 0, back: false, spawnT: 0, flash: 0, t: 0, dx: 0, dy: 0, stuck: 0, detour: 0, next: 'spiral', ang: 0, n: 0, cd2: 70, cd3: 240, mode: 'idle',
  summoned: false, dead: false, kx: 0, ky: 0, gox: 0, goy: 0, slowT: 0, burnT: 0 };
const slim = e => Object.fromEntries(Object.entries(e).filter(([k, v]) => k !== 'r' && REST[k] !== v));

// Voller Spielstand für den Nachfolger des Hosts. Geschosse bleiben weg (sie sind in einer Sekunde ohnehin verflogen),
// Zahlen werden gerundet. Der Relay nimmt höchstens 16 kB je Nachricht: Im Notfall bleiben Münzen liegen.
export function packState(state) {
  const pack = pickups => JSON.stringify({ ...state, pickups, enemies: state.enemies.map(slim), bullets: [], events: [], room: { ...state.room, tiles: state.room.tiles.join('') } },
    (k, v) => (typeof v === 'number' ? Math.round(v * 1000) / 1000 : v));
  const text = pack(state.pickups);
  return text.length < 15000 ? text : pack(state.pickups.filter(p => p.kind !== 'coin'));
}
export function unpackState(text) {
  const s = JSON.parse(text);
  s.room.tiles = Array.from(s.room.tiles, Number);
  s.enemies = s.enemies.map(e => ({ ...REST, r: ENEMIES[e.kind].r, ...e }));
  for (const p of s.players) p.invuln = Math.max(p.invuln, 60);   // kurzer Schutz, bis alle den neuen Host haben
  return s;
}

export function createHost(state) {
  const n = state.players.length;
  const queues = Array.from({ length: n }, () => []);      // noch nicht verbrauchte Eingaben je Spieler
  const last = Array.from({ length: n }, () => ({}));      // zuletzt verbrauchte Eingabe (gilt weiter, wenn nichts kommt)
  const quiet = new Array(n).fill(0);                      // Ticks seit der letzten neuen Eingabe
  const acks = new Array(n).fill(0);
  const invSig = new Array(n).fill('');
  let pend = { shots: [], ebullets: [], removals: [], events: [] };
  let pickSig = '';

  const roomEvent = () => ({
    t: 'room', type: state.room.type, theme: state.room.theme, floor: state.floor, diff: state.diff, couch: state.couch, index: state.roomIndex,
    nr: state.room.nr, next: state.room.next, left: state.room.left, wave: state.room.wave, waves: state.room.waves, from: state.room.from,
    belt: state.room.belt, dance: state.room.dance, count: state.room.count, plan: state.plan, weapon: state.room.weapon, doubles: state.room.doubles, sold: state.room.sold, cleared: state.room.cleared, tiles: state.room.tiles.join(''), furni: state.room.furni, gear: state.room.gear,
    props: state.props.map(p => ({ id: p.id, kind: p.kind, x: p.x, y: p.y, open: !!p.open })),
  });
  const invEvent = p => ({ t: 'inv', pid: p.id, artifacts: p.artifacts, upgrades: p.upgrades });

  // Nach createGame() und nach jedem step() aufrufen.
  function collect() {
    for (const e of state.events) {
      if (e.t === 'shot') pend.shots.push(e);
      else if (e.t === 'eb') pend.ebullets.push(e);
      else if (e.t === 'bx') pend.removals.push(e.id);
      else if (e.t === 'hit' || e.t === 'spark') continue;  // erzeugt jeder Mitspieler selbst aus seinen Geschossen
      else if (e.t === 'room') pend.events.push(roomEvent());
      else {
        const c = { ...e };
        if (typeof c.x === 'number') c.x = round(c.x);
        if (typeof c.y === 'number') c.y = round(c.y);
        pend.events.push(c);
      }
    }
    for (const p of state.players) {                         // Verschlechterungen und Verbesserungen nur bei Änderung
      const sig = p.artifacts.join() + '|' + p.upgrades.join();
      if (sig !== invSig[p.id]) { invSig[p.id] = sig; pend.events.push(invEvent(p)); }
    }
  }

  // Ein Mitspieler hat den Anschluss verloren: Raum und Inventare kommen im nächsten Schnappschuss noch einmal.
  function resync() {
    pend.events.push(roomEvent());
    for (const p of state.players) pend.events.push(invEvent(p));
    if (state.status !== 'playing') pend.events.push({ t: state.status, stats: state.stats });
    pickSig = '';
  }

  // Neuer Spieler auf diesem Platz: seine Zähler beginnen von vorn. Sein Inventar geht mit dem nächsten Schnappschuss an alle.
  function addSlot(pid) {
    queues[pid] = []; last[pid] = {}; quiet[pid] = 0; acks[pid] = 0; invSig[pid] = '';
  }

  // Voller Schnappschuss nur für einen Neuen. Was für die anderen noch aussteht, bleibt unberührt.
  function welcome() {
    return encodeSnapshot(state, { acks, pickups: true, shots: [], ebullets: [], removals: [], events: [roomEvent(), ...state.players.map(invEvent)] });
  }

  function pushInputs(pid, bytes) {
    const q = queues[pid];
    if (!q) return;
    for (const it of decodeInputs(bytes)) q.push(it);
    if (q.length > 8) q.splice(0, q.length - 3);             // Mitspieler läuft voraus: Rückstand verwerfen
  }

  // Eingabe eines Mitspielers für diesen Tick. Kommt länger nichts (App im Hintergrund, Funkloch), steht die Figur still,
  // statt weiterzulaufen und zu schießen, bis der Relay die Leitung aufgibt.
  function inputFor(pid) {
    const q = queues[pid];
    if (q.length) { const it = q.shift(); last[pid] = it.inp; acks[pid] = it.seq; quiet[pid] = 0; }
    else if (++quiet[pid] > SILENT) return { ...last[pid], mx: 0, my: 0, fire: false, dash: false, interact: false };
    return last[pid];
  }

  function snapshot() {
    let sig = String(state.pickups.length);
    for (const p of state.pickups) sig += ',' + p.id + ':' + Math.round(p.x) + ':' + Math.round(p.y) + (p.fade ? 'f' : '');
    const pickups = sig !== pickSig;
    pickSig = sig;
    const bytes = encodeSnapshot(state, { acks, pickups, ...pend });
    pend = { shots: [], ebullets: [], removals: [], events: [] };
    return bytes;
  }

  return { collect, resync, addSlot, welcome, pushInputs, inputFor, snapshot };
}
