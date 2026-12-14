// Verbindet Eingabe -> Simulation -> Darstellung. Feste 60 Ticks/s, Rendern so oft wie möglich.
// Vier Zustände: 'lobby' (Auswahl am Gerät), 'online' (Auswahl im Netz-Raum), 'book' (Lexikon), 'game'.
// Ein Spiel läuft lokal (alle Spieler an diesem Gerät), als Host (rechnet das Spiel, andere schicken Eingaben)
// oder als Mitspieler (zeigt eine Kopie des Zustands, die der Host füttert).
import { createGame, step, removePlayer, addPlayer, freeSlot, playerStats, freeChar, uniqueChars } from '../sim/game.js';
import { botInput } from '../sim/bot.js';
import { TICK_RATE, DIFFS, COUCH, SPECIALS, CHARACTERS, WEAPONS, UPGRADES, THEMES, altOf } from '../sim/data.js';
import { altFor } from '../sim/level.js';
import { connect, roomId } from '../net/relay.js';
import { createHost, packState, unpackState } from '../net/host.js';
import { createReplica } from '../net/replica.js';
import { encodeInputs, NET_VERSION, MSG_INPUT, MSG_SNAP } from '../net/codec.js';
import { createInput, initFullscreen } from './input.js';
import { createRenderer } from './render.js';
import { createAudio } from './audio.js';
import { createMusic } from './music.js';
import { retro } from './retro.js';
import { createLexikon } from './lexikon-view.js';
import { createPadCursor } from './padcursor.js';
import { createCrosshair } from './crosshair.js';

const params = new URLSearchParams(location.search);
const canvas = document.getElementById('game');
const input = createInput(canvas, { forceTouch: params.has('touch') });
const renderer = createRenderer(canvas);
const crosshair = createCrosshair(canvas);
// Auswahl unter den Charakteren. Mit dem Finger gibt es keinen Mauszeiger, dort zeigt der Renderer das Fadenkreuz beim Zielen.
const aims = () => ({ image: crosshair.images[crosshair.index] });
const audio = createAudio(), music = createMusic(audio.context);
const c64 = document.getElementById('c64'), git = document.getElementById('git');
music.bindButton(document.getElementById('snd'));
// C64-Modus: Bild und Musik wie früher. Vorgabe aus, der Browser merkt sich die Wahl. ?c64=1 schaltet ihn zum Prüfen ein.
function setRetro(on) {
  retro.on = on; music.setRetro(on);
  document.documentElement.classList.toggle('retro', on);
  c64.setAttribute('aria-pressed', on);
  c64.title = on ? 'Zurück zu normaler Grafik und Musik' : 'Grafik und Musik wie auf dem C64';
}
const KEY64 = 'couchfight-c64';
let was64 = false;
try { was64 = localStorage.getItem(KEY64) === 'an'; } catch { /* kein Speicher */ }
setRetro(params.has('c64') ? params.get('c64') !== '0' : was64);
c64.addEventListener('click', () => {
  setRetro(!retro.on); c64.blur();
  try { localStorage.setItem(KEY64, retro.on ? 'an' : 'aus'); } catch { /* kein Speicher */ }
});
// Ton darf erst nach einer Bedienung starten, auf manchen Handys nur direkt aus dem Ereignis heraus.
for (const ev of ['pointerdown', 'pointerup', 'touchend', 'keydown']) addEventListener(ev, audio.unlock, { capture: true, passive: true });
const fsReady = document.getElementById('fsready');
const canFullscreen = initFullscreen(document.getElementById('fs'), fsReady, () => { if (mode === 'game' && state.status === 'playing' && !asking()) askLeave(); });
const askBox = document.getElementById('ask'), [stayBtn, menuBtn] = askBox.querySelectorAll('button');
let askAt = 0;
const asking = () => !askBox.hidden, closeAsk = () => { askBox.hidden = true; stayBtn.blur(); menuBtn.blur(); };
const padBox = document.getElementById('pad'), [padAgain, padCancel] = padBox.querySelectorAll('button');
padAgain.addEventListener('click', () => { input.pads.restart(); padAgain.blur(); });
padCancel.addEventListener('click', () => { input.pads.cancel(); padCancel.blur(); });
input.onAuto = (on, p) => renderer.onEvents([{ t: 'msg', code: on ? 'Autofeuer an' : 'Autofeuer aus', x: p.x, y: p.y }]);
const demo = params.has('demo');
const MAX_PLAYERS = 4;
const CHAR_IDS = Object.keys(CHARACTERS);
const SUBTITLE = 'Räum Zimmer für Zimmer auf.';

// Mehrspieler: Relay und Raum. Lokal (localhost) der eigene Relay, sonst der auf Azure; ?relay= und ?room= zum Testen.
// Raumname und Passwort stehen offen im Quelltext: Der Raum ist öffentlich gemeint, das Passwort verhindert nur,
// dass die Kennung mit anderen Anwendungen auf dem Relay zusammenfällt. Die Version sorgt dafür, dass sich
// nur Stände mit gleichem Datenformat treffen.
const RELAY_PROD = 'wss://blindswitch.calmbush-df741883.swedencentral.azurecontainerapps.io';
const isLocal = ['localhost', '127.0.0.1', ''].includes(location.hostname);
const RELAY_URL = params.get('relay') || (isLocal ? 'ws://localhost:8090' : RELAY_PROD);
const ROOM = roomId((params.get('room') || 'CouchFight') + ' v' + NET_VERSION, 'bestGameEver!');
const SNAP_EVERY = 3;        // Schnappschuss alle 3 Ticks (20 je Sekunde)
const CROWD = 28;            // bei mehr Gegnern nur halb so oft, sonst wird es für den Relay zu viel
const CONNECT_SLOW = 12000;  // ab hier sagt die Auswahl, dass der Server auf sich warten lässt (ms)
const CONNECT_GIVE_UP = 45000;   // ab hier gilt der Server als nicht erreichbar
const HOLD_TICKS = 45;       // so lange gedrückt halten heißt „Bereit“
const CLOSED_TEXT = {
  connect: 'Der Mehrspieler-Server ist nicht erreichbar.',
  lost: 'Die Verbindung zum Mehrspieler-Server ist abgebrochen.',
  full: 'Der Raum ist voll.',
  busy: 'Der Mehrspieler-Server ist ausgelastet. Versuch es gleich noch einmal.',
  'rate-limited': 'Zu viele Versuche. Warte einen Moment.',
  banned: 'Diese Adresse ist auf dem Mehrspieler-Server vorübergehend gesperrt.',
  restart: 'Der Mehrspieler-Server startet neu. Versuch es gleich noch einmal.',
};

let mode = 'lobby';
let devices = [];            // lokales Spiel: devices[i] steuert players[i]; jedes Gerät merkt sich seine Figur (char)
let state = null;
let overAt = 0, notice = '';
const overReady = () => renderer.now() - overAt >= 1200;   // Endbildschirm nimmt erst dann Eingaben an (wer noch schießt, soll ihn nicht wegklicken)
const net = {
  c: null, status: '', note: '', busy: false, open: false, busyPeer: 0, diff: 0, couch: false, since: 0,  // since: Beginn des Verbindungsversuchs (ms)
  me: 0, hostPeer: 0, members: [], roster: new Map(),     // roster: Peer -> { char }
  dev: null,                                              // das Gerät, mit dem ich online spiele
  role: null, pids: [], localPid: 0, gameHost: 0,         // laufendes Spiel: 'host' | 'client', Peer je Spielerplatz
  host: null, replica: null, outbox: [], frame: 0,
  backup: '',                                            // letzter voller Stand vom Host, falls ich übernehmen muss
  ready: null,                                           // Bereit-Runde vor dem ersten Raum: { pids: [bereite Plätze], hold, armed, sent }
  info: '', infoAt: 0, infoSent: 0, infoRecv: 0,
};
const lexikon = createLexikon(document.getElementById('book'), () => { mode = 'lobby'; }, input.pads);
// Ein gemeinsamer Zeiger für alle Gamepads
const cursor = createPadCursor({
  pads: input.pads, image: () => aims().image,
  home: () => {                                            // auf „Start“, in der Abfrage auf „Weiterspielen“
    const r = asking() && stayBtn.getBoundingClientRect();
    return r ? { x: r.x + r.width / 2, y: r.y + r.height / 2 } : renderer.lobbySpot('start');
  },
  tap: (dev, x, y) => menuAct({ dev, act: 'tap', x, y }),
});
function openBook(page, at, ff, cat) { document.getElementById('fps').textContent = ''; notice = ''; mode = 'book'; lexikon.open(page, at, ff, cat); }
const keyOf = d => d.type + (d.index ?? '');
const isHost = () => !!net.me && net.hostPeer === net.me;
const seedNow = () => (params.has('seed') ? Number(params.get('seed')) : (Date.now() & 0x7fffffff));
// ?theme=garage legt Thema und Ebene fest; sonst entscheidet der Seed, welches der beiden Themen einer Stufe zuerst kommt
const forcedTheme = THEMES.find(t => t.id === params.get('theme'));
const startFloor = () => (forcedTheme ? forcedTheme.floor : Number(params.get('floor')) || 1);
const altBit = th => 1 << ((th.floor - 1) / 2);
const themesFor = seed => (forcedTheme ? (altFor(seed) & ~altBit(forcedTheme)) | altOf(forcedTheme) : altFor(seed));
const newGame = chars => { const seed = seedNow(); return createGame({ seed, chars, floor: startFloor(), alt: themesFor(seed), diff, couch }); };

// Schwierigkeit: gilt lokal und wenn ich der Host bin; der Browser merkt sie sich. Online sagt der Host sie den anderen (net.diff).
const DIFF_KEY = 'couchfight-schwierigkeit';
let diff = 0;
try { diff = Math.max(0, DIFFS.findIndex(d => d.id === (params.get('diff') || localStorage.getItem(DIFF_KEY)))); } catch { /* kein Speicher */ }
// Ultra Couch Mode (COUCH in data.js): wie die Schwierigkeit, bestimmt vom Host. ?couch=1 schaltet ihn zum Prüfen ein.
const COUCH_KEY = 'couchfight-couch';
let couch = false;
try { couch = params.has('couch') ? params.get('couch') !== '0' : localStorage.getItem(COUCH_KEY) === 'an'; } catch { /* kein Speicher */ }
const sendDiff = to => { if (net.c && net.me && isHost()) net.c.send({ t: 'diff', v: diff, couch }, to); };
function setDiff(i) {
  if (!DIFFS[i] || i === diff) return;
  diff = i;
  try { localStorage.setItem(DIFF_KEY, DIFFS[i].id); } catch { /* kein Speicher */ }
  if (mode === 'online') sendDiff();
}
// Tasten hoch/runter und Tippen auf eine Stufe. Liefert true, wenn die Eingabe damit erledigt ist.
function diffAct(a, hit) {
  if (a.act === 'up' || a.act === 'down') setDiff(diff + (a.act === 'up' ? 1 : -1));
  else if (hit && hit.type === 'diff') setDiff(hit.i);
  else return false;
  return true;
}

// Blättern überspringt Figuren, die ein anderer schon hat. Die eigene zählt mit, damit es immer weitergeht.
function cycleChar(dev, dir) {
  dev.char = freeChar(dev.char, [dev.char, ...takenChars(dev)], dir);
}
const takenChars = dev => (mode === 'online' ? net.members.filter(m => m.peer !== net.me).map(m => net.roster.get(m.peer)?.char) : devices.filter(d => d !== dev).map(d => d.char));

// ---------------------------------------------------------------- lokales Spiel

function startLocal() {
  state = newGame(devices.map(d => d.char));
  // ?weapon=rocket und ?up=extra,ram: Startausrüstung zum Ausprobieren (nur im lokalen Spiel)
  for (const p of state.players) {
    if (WEAPONS[params.get('weapon')]) p.weapon = params.get('weapon');
    p.upgrades = (params.get('up') || '').split(',').filter(u => UPGRADES[u]);
    const st = playerStats(p);
    p.hp = st.maxHp; p.shield = st.shield;
  }
  // ?shop=1: gleich beim Händler, mit Münzen und vor einer Waffe. ?maze=1, ?lava=1 usw.: gleich in den Spezialraum
  const skipTo = type => {
    if (type === 'boss') state.plan = ['combat', type]; else state.plan[1] = type;
    state.roomIndex = 0; state.enemies = []; state.room.cleared = true; state.room.left = 0; state.players.forEach(p => { p.y = 0; });
    step(state, []);
  };
  const special = [...SPECIALS, 'boss'].find(t => params.has(t));   // ?boss=1 mit ?floor=3: direkt zum Endgegner
  if (special) skipTo(special);
  else if (params.has('shop')) {
    skipTo('shop');
    const w = state.pickups.find(p => p.kind === 'weapon') || state.pickups[0];
    state.players.forEach((p, i) => { p.coins = 200; p.x = w.x + i * 18; p.y = w.y + 12; p.invuln = 0; });
  }
  net.role = null;
  net.ready = demo ? null : newReady();                     // Bereit-Runde auch allein; der Bot im Demo-Modus spielt sofort
  renderer.reset();
  if (!net.ready) renderer.onEvents(state.events);
  mode = 'game';
}

// ---------------------------------------------------------------- Mehrspieler: Raum

function goOnline(dev) {
  net.dev = devices[0] ? { ...devices[0] } : { ...dev, char: CHAR_IDS[0] };
  notice = ''; net.note = '';
  mode = 'online';
  enterRoom();
}

function enterRoom() {
  net.since = performance.now();
  net.status = 'connect'; net.me = 0; net.hostPeer = 0; net.members = []; net.roster.clear(); net.busy = false; net.role = null;
  net.c = connect({
    url: RELAY_URL, room: ROOM, name: 'Player',
    status: code => { net.status = code; },
    joined: c => { net.me = c.peer; net.status = ''; },
    members: onMembers, msg: onMsg, bin: onBin, closed: onClosed,
  });
}

function leaveOnline(text) {
  sendBackup();                                             // Host geht: frischer Stand für den Nachfolger
  if (net.c) net.c.close();
  net.c = null; net.role = null; state = null;
  notice = text || '';
  mode = 'lobby';
}

// Zwei im Raum haben dieselbe Figur (gleichzeitig gewählt oder gerade dazugekommen): Wer später kam, rückt weiter
function yieldChar() {
  const at = net.members.findIndex(m => m.peer === net.me);
  if (mode !== 'online' || !net.members.slice(0, Math.max(0, at)).some(m => net.roster.get(m.peer)?.char === net.dev.char)) return;
  net.dev.char = freeChar(net.dev.char, takenChars(net.dev));
  hello();
}
const hello = () => { if (net.c && net.me) net.c.send({ t: 'hello', char: net.dev.char }); };

function onMembers(list, host) {
  if (host !== net.hostPeer) net.busy = net.open = false;             // läuft die Runde weiter, meldet der neue Host gleich wieder „busy“
  net.members = list; net.hostPeer = host;
  for (const peer of [...net.roster.keys()]) if (!list.some(m => m.peer === peer)) net.roster.delete(peer);
  hello(); yieldChar();
  if (mode !== 'game') return;
  if (net.role === 'host') {
    dropPlayers();
    if (net.ready) checkReady();                             // auf wen wir nicht mehr warten müssen
  } else if (net.role === 'client' && !list.some(m => m.peer === net.gameHost)) {
    changeHost();
  }
  net.pids = net.pids.map(p => (present(p) ? p : 0));       // verlassene Plätze kann ein Neuer bekommen
}

// Figuren entfernen, deren Spieler nicht mehr im Raum sind (nur beim Host)
function dropPlayers() {
  const sent = state.events;                               // die des letzten Ticks sind schon verschickt
  state.events = [];
  net.pids.forEach((peer, pid) => { if (!net.members.some(m => m.peer === peer)) removePlayer(state, pid); });
  net.host.collect();
  state.events = [...sent, ...state.events];
  if (state.status !== 'playing') overAt = renderer.now();
}

// Der Host schickt seinem Nachfolger regelmäßig den vollen Stand. Nachfolger ist, wer von den Mitspielern am längsten im
// Raum ist (nicht der niedrigste Platz: den kann ein Neuer übernommen haben). Das rechnet jeder selbst aus, alle kommen auf denselben.
const present = peer => net.members.some(m => m.peer === peer);
const nextHost = () => (net.members.find(m => m.peer !== net.gameHost && net.pids.includes(m.peer)) || { peer: 0 }).peer;

// Jemand möchte in die laufende Runde einsteigen (nur beim Host)
function admit(peer, char) {
  if (net.pids.includes(peer)) return;
  const pid = freeSlot(state, MAX_PLAYERS);
  if (pid < 0 || !present(peer)) return net.c.send({ t: 'busy', open: false }, peer);
  char = freeChar(char, state.players.filter(q => !q.gone).map(q => q.char));   // falls die Wahl inzwischen vergeben ist
  const now = !!net.ready, p = addPlayer(state, char, pid, now);
  net.pids[pid] = peer; net.roster.set(peer, { char });
  if (now) net.ready.pids = net.ready.pids.filter(i => i !== pid);   // der Vorgänger auf diesem Platz war vielleicht schon bereit
  net.host.addSlot(pid);
  net.c.send({ t: 'joined', pid, peer, char: p.char, now });   // an alle; der Neue selbst ist noch in der Auswahl und überhört es
  net.c.send({ t: 'start', join: true, now, ready: now ? net.ready.pids : [], players: net.pids, chars: state.players.map(q => q.char) }, peer);
  net.c.sendBin(net.host.welcome(), peer);
  sendBackup();
  renderer.onEvents([{ t: 'join', pid, char: p.char, now }]);
}
const askJoin = () => { if (net.c && net.busy && net.open) net.c.send({ t: 'join', char: net.dev.char }, net.busyPeer); };
function sendBackup() {
  if (mode !== 'game' || net.role !== 'host' || !net.c) return;
  const next = nextHost();
  if (next) net.c.send({ t: 'backup', s: packState(state) }, next);
}
function changeHost() {
  net.gameHost = nextHost();
  net.outbox = [];
  if (net.gameHost !== net.me) {
    net.replica.rehost();
    if (net.ready && net.ready.sent) net.c.send({ t: 'ready' }, net.gameHost);
    renderer.onEvents([{ t: 'msg', code: 'newhost' }]);
    return;
  }
  net.role = 'host';
  if (!net.backup) return endNetGame('Der Host hat das Spiel verlassen.');   // Host weg, bevor ein Stand ankam
  const known = net.replica.state.players;
  state = unpackState(net.backup);
  net.backup = ''; net.replica = null; net.frame = 0;
  net.pids.forEach((peer, pid) => {                        // kam jemand erst nach diesem Stand dazu, steigt er hier noch einmal ein
    if (present(peer) && (!state.players[pid] || state.players[pid].gone)) addPlayer(state, known[pid].char, pid, !!net.ready);
  });
  net.host = createHost(state);
  dropPlayers();
  net.host.resync();
  net.c.sendBin(net.host.snapshot(), 0);
  sendBackup();
  renderer.onEvents([{ t: 'msg', code: 'youhost' }]);
  if (!net.ready) return;
  if (net.ready.sent) setReady(net.localPid);
  if (net.ready) checkReady();
}

function onMsg(from, d) {
  if (!d || typeof d !== 'object') return;
  if (d.t === 'hello') {
    net.roster.set(from, { char: CHARACTERS[d.char] ? d.char : 'polster' });
    yieldChar();
    if (mode === 'game' && net.role === 'host') net.c.send({ t: 'busy', open: freeSlot(state, MAX_PLAYERS) >= 0, diff: state.diff, couch: state.couch }, from);   // Nachzügler: Runde läuft schon
    else if (mode === 'online') sendDiff(from);
  } else if (d.t === 'diff') {
    if (from === net.hostPeer && DIFFS[d.v]) { net.diff = d.v; net.couch = !!d.couch; }
  } else if (d.t === 'busy') {
    if (mode !== 'online') return;
    net.busy = true; net.open = !!d.open; net.busyPeer = from; if (DIFFS[d.diff]) { net.diff = d.diff; net.couch = !!d.couch; }
    if (demo) askJoin();                                    // Bots steigen von selbst ein
  } else if (d.t === 'join') {
    if (mode === 'game' && net.role === 'host') admit(from, CHARACTERS[d.char] ? d.char : 'polster');
  } else if (d.t === 'joined') {
    if (mode !== 'game' || net.role !== 'client' || from !== net.gameHost || !(d.pid >= 0 && d.pid < MAX_PLAYERS) || d.peer === net.me) return;
    net.pids[d.pid] = d.peer; net.roster.set(d.peer, { char: d.char });
    net.replica.addPlayer(d.pid, d.char, d.now);
    if (net.ready) net.ready.pids = net.ready.pids.filter(i => i !== d.pid);
    renderer.onEvents([{ t: 'join', pid: d.pid, char: d.char, now: d.now }]);
  } else if (d.t === 'start') {
    if (from !== (d.join ? net.busyPeer : net.hostPeer) || mode !== 'online' || !Array.isArray(d.players) || !Array.isArray(d.chars)) return;
    const pid = d.players.indexOf(net.me);
    if (pid < 0) { net.busy = true; hello(); return; }       // der Host antwortet, ob noch ein Platz frei ist
    net.replica = createReplica({ chars: d.chars, localPid: pid });
    state = net.replica.state;
    takeChars(d.players, d.chars);
    net.role = 'client'; net.pids = d.players; net.localPid = pid; net.gameHost = from; net.outbox = []; net.note = ''; net.backup = '';
    net.ready = d.join && !d.now ? null : newReady();
    if (net.ready && Array.isArray(d.ready)) net.ready.pids = d.ready;
    if (d.join && !d.now) Object.assign(state.players[pid], { alive: false, hp: 0, joining: true });
    renderer.reset();
    mode = 'game';
  } else if (d.t === 'ready') {
    if (mode !== 'game' || !net.ready) return;
    if (net.role === 'host') setReady(net.pids.indexOf(from));
    else if (from === net.gameHost && Array.isArray(d.pids)) net.ready.pids = d.pids;
  } else if (d.t === 'go') {
    if (mode === 'game' && net.role === 'client' && from === net.gameHost) net.ready = null;
  } else if (d.t === 'lobby') {
    net.busy = false;
    if (mode === 'game' && net.role === 'client' && from === net.gameHost) endNetGame('');
  } else if (d.t === 'backup') {
    if (mode === 'game' && net.role === 'client' && from === net.gameHost && typeof d.s === 'string') net.backup = d.s;
  } else if (d.t === 'sync') {
    if (mode === 'game' && net.role === 'host') net.host.resync();
  }
}

function onBin(from, bytes) {
  if (mode !== 'game') return;
  if (net.role === 'host') {
    const pid = net.pids.indexOf(from);
    if (pid >= 0 && pid !== net.localPid && bytes[0] === MSG_INPUT) net.host.pushInputs(pid, bytes);
  } else if (net.role === 'client' && from === net.gameHost && bytes[0] === MSG_SNAP) {
    net.replica.apply(bytes);
  }
}

// Keine Verbindung: in der Online-Auswahl bleiben, mit Knöpfen „Noch einmal versuchen“ und „Zurück zum Hauptmenü“
function connectFailed() {
  if (net.c) net.c.close();
  net.c = null; net.me = 0; net.members = []; net.status = 'failed';
}

function onClosed(why) {
  net.c = null;
  if (mode === 'lobby') return;
  if (why.code === 'connect' && mode === 'online') return connectFailed();
  if (why.code === 'idle' || why.code === 'expired') {     // Raum wegen Stille geschlossen: einfach wieder hinein
    net.role = null; state = null; mode = 'online';
    enterRoom();
    return;
  }
  leaveOnline(CLOSED_TEXT[why.code] || why.message || 'Die Verbindung wurde beendet.');
}

// ---------------------------------------------------------------- Mehrspieler: Spiel

// Was der Host verteilt hat, gilt – auch für die nächste Auswahl
function takeChars(pids, chars) {
  pids.forEach((p, i) => { if (p === net.me) net.dev.char = chars[i]; else if (p) net.roster.set(p, { char: chars[i] }); });
}

function hostStart() {
  if (!isHost() || net.busy || mode !== 'online') return;
  const pids = net.members.slice(0, MAX_PLAYERS).map(m => m.peer);
  if (!pids.includes(net.me)) return;
  const chars = uniqueChars(pids.map(p => (p === net.me ? net.dev.char : (net.roster.get(p)?.char || 'polster'))));
  takeChars(pids, chars);
  net.c.send({ t: 'start', players: pids, chars });
  state = newGame(chars);
  net.host = createHost(state);
  net.host.collect();
  net.role = 'host'; net.pids = pids; net.localPid = pids.indexOf(net.me); net.gameHost = net.me; net.frame = 0; net.note = '';
  net.ready = newReady();
  net.c.sendBin(net.host.snapshot(), 0);                    // alle sehen das Level, gespielt wird erst nach „Bereit“
  renderer.reset();
  mode = 'game';
  sendBackup();
}

// Bereit-Runde: Das Level ist zu sehen, aber es steht still, bis jeder Spieler „Bereit“ bestätigt hat.
// Jeder meldet sich beim Host, der Host schickt allen die Liste und am Ende den Start.
// Im lokalen Spiel bestätigt jeder Spieler an seinem eigenen Gerät (holds und arms je Platz).
const newReady = () => ({ pids: [], hold: 0, armed: false, sent: false, holds: [], arms: [] });

function setReady(pid) {
  if (pid < 0 || net.ready.pids.includes(pid)) return;
  net.ready.pids.push(pid);
  net.c.send({ t: 'ready', pids: net.ready.pids });
  checkReady();
}
function checkReady() {
  if (state.players.some(p => !p.gone && !net.ready.pids.includes(p.id))) return;
  net.c.send({ t: 'go' });
  net.ready = null;
  renderer.onEvents(state.events);                          // jetzt erst die Meldung zum Raum
}
function tickReady() {
  const r = net.ready;
  if (net.role === 'host' && ++net.frame % 30 === 0) { net.c.sendBin(net.host.snapshot(), 0); sendBackup(); }
  if (r.sent) return;
  const held = demo || (!asking() && input.holding());
  if (!held) r.armed = true;                                // der Druck auf „Start“ zählt nicht mit
  r.hold = held && (r.armed || demo) ? r.hold + 1 : 0;
  if (r.hold < HOLD_TICKS) return;
  r.sent = true;
  if (net.role === 'host') setReady(net.localPid);
  else net.c.send({ t: 'ready' }, net.gameHost);
}

function tickLocalReady() {
  const r = net.ready;
  state.players.forEach((p, i) => {
    if (r.pids.includes(p.id)) return;
    const held = input.holding(devices[i]);
    if (!held) r.arms[i] = true;                            // der Druck auf „Start“ zählt nicht mit
    r.holds[i] = held && r.arms[i] ? (r.holds[i] || 0) + 1 : 0;
    if (r.holds[i] >= HOLD_TICKS) r.pids.push(p.id);
  });
  r.hold = Math.max(0, ...state.players.map((p, i) => (r.pids.includes(p.id) ? 0 : r.holds[i] || 0)));
  if (state.players.some(p => !r.pids.includes(p.id))) return;
  net.ready = null;
  renderer.onEvents(state.events);                          // jetzt erst die Meldung zum Raum
}

// Runde im Netz ist vorbei: zurück in die Online-Auswahl
function endNetGame(text) {
  if (net.role === 'host' && net.c) net.c.send({ t: 'lobby' });
  net.role = null; state = null; net.note = text || '';
  mode = 'online';
  hello();
}

function localInput(dev, p) {
  if (asking() && !demo) return { mx: 0, my: 0, aim: p.aim, fire: false, dash: false, interact: false };
  return demo ? botInput(state, p) : input.sample(dev, p, renderer.screenToWorld, state.enemies.length > 0);
}

function tickGame() {
  if (asking() && !net.role) return;                        // Abfrage offen: Das lokale Spiel wartet
  if (net.ready) return net.role ? tickReady() : tickLocalReady();
  if (net.role === 'client') {
    const me = state.players[net.localPid];
    net.outbox.push(net.replica.tick(localInput(net.dev, me)));
    if (net.outbox.length >= 2) { net.c.sendBin(encodeInputs(net.outbox), net.gameHost); net.outbox = []; }
    if (net.replica.lost) { net.replica.resetLost(); net.c.send({ t: 'sync' }, net.gameHost); }
  } else {
    const inputs = state.players.map((p, i) => {
      if (net.role !== 'host') return localInput(devices[i], p);
      return i === net.localPid ? localInput(net.dev, p) : net.host.inputFor(i);
    });
    step(state, inputs);
    if (net.role === 'host') {
      net.host.collect();
      // nach dem Ende der Runde nur noch selten senden
      if (++net.frame % (state.status !== 'playing' ? 30 : state.enemies.length > CROWD ? SNAP_EVERY * 2 : SNAP_EVERY) === 0) net.c.sendBin(net.host.snapshot(), 0);
      if (net.frame % 60 === 0 || state.events.some(e => e.t === 'room' || e.t === 'gameover' || e.t === 'won')) sendBackup();
    }
  }
  renderer.onEvents(state.events);
  audio.onEvents(state.events);
  if (state.events.some(e => e.t === 'gameover' || e.t === 'won')) overAt = renderer.now();
}

// ---------------------------------------------------------------- Menü

function handleActs() {
  const open = !demo && (mode === 'online' || (mode === 'lobby' && (devices.length < MAX_PLAYERS || input.pads.setup)));
  for (const a of input.pollActs(open)) {
    audio.unlock();
    if (input.pads.setup) { if (a.act === 'back') input.pads.cancel(); continue; }   // solange wartet die Auswahl
    if (a.dev.type === 'pad' && pointing()) {
      if (a.act === 'back') continue;                       // Select ist hier eine Taste wie jede andere
      const known = mode !== 'lobby' || devices.some(d => keyOf(d) === keyOf(a.dev));   // online eingerichtet, hier noch nicht dabei: tritt bei
      if (a.act === 'join' && known) { cursor.click(a.dev); continue; }
    }
    menuAct(a);
  }
}
const pointing = () => !input.pads.setup && (mode !== 'game' || asking());   // die Gamepads haben gerade einen Zeiger
function menuAct(a) {
  if (mode === 'lobby') lobbyAct(a);
  else if (mode === 'online') onlineAct(a);
  else if (mode === 'book') lexikon.act(a);
  else gameAct(a);
}

function lobbyAct(a) {
  const hit = a.act === 'tap' ? renderer.lobbyHit(a.x, a.y) : null;
  if (a.act === 'online' || (hit && hit.type === 'online')) return goOnline(a.dev);
  if (a.act === 'book' || (hit && hit.type === 'book')) return openBook();
  if (hit && hit.type === 'aim') return crosshair.turn(hit.dir);
  if (hit && hit.type === 'keys') return input.pads.restart(devices[hit.slot].index);
  if (a.act === 'back' || diffAct(a, hit)) return;
  const slot = devices.findIndex(d => keyOf(d) === keyOf(a.dev));
  if (slot < 0) {
    if (devices.length < MAX_PLAYERS) devices.push({ ...a.dev, char: freeChar(CHAR_IDS[0], devices.map(d => d.char)) });
    return;
  }
  const dev = devices[slot];
  if (a.act === 'ready') return;                           // gerade neu eingerichtet
  if (a.act === 'join' || (hit && hit.type === 'start')) startLocal();
  else if (a.act === 'left') cycleChar(dev, -1);
  else if (a.act === 'right') cycleChar(dev, 1);
  else if (hit && hit.type === 'char' && devices[hit.slot] && (hit.slot === slot || a.dev.type === 'pad')) cycleChar(devices[hit.slot], hit.dir);   // der Zeiger der Gamepads gehört allen
}

function onlineAct(a) {
  if (a.act === 'back') return leaveOnline();
  if (a.act === 'up' || a.act === 'down') { if (isHost() && !net.busy) diffAct(a); return; }
  // das zuletzt benutzte Gerät steuert meine Figur
  if (keyOf(a.dev) !== keyOf(net.dev) && (a.act !== 'tap' || a.dev.type !== 'kb')) net.dev = { ...a.dev, char: net.dev.char };
  if (a.act === 'left' || a.act === 'right') { cycleChar(net.dev, a.act === 'left' ? -1 : 1); hello(); }
  else if (a.act === 'join') { if (net.status === 'failed') enterRoom(); else if (net.busy) askJoin(); else hostStart(); }
  else if (a.act === 'tap') {
    const hit = renderer.lobbyHit(a.x, a.y);
    if (!hit) return;
    if (hit.type === 'aim') crosshair.turn(hit.dir);
    else if (hit.type === 'diff') diffAct(a, hit);
    else if (hit.type === 'start') hostStart();
    else if (hit.type === 'retry') enterRoom();
    else if (hit.type === 'enter') askJoin();
    else if (hit.type === 'leave') leaveOnline();
    else if (hit.type === 'keys') input.pads.restart(net.dev.index);
    else if (hit.type === 'char') { cycleChar(net.dev, hit.dir); hello(); }
  }
}

function gameAct(a) {
  if (asking()) return askAct(a.act);
  if (a.act === 'back') return askLeave();
  if (state.status === 'playing' || !overReady() || (a.act !== 'join' && a.act !== 'tap')) return;
  if (!net.role) { if (devices.some(d => keyOf(d) === keyOf(a.dev))) mode = 'lobby'; }
  else if (net.role === 'host') endNetGame('');
}

// Zurück zum Hauptmenü (Esc, Select am Gamepad, Knopf oben rechts): erst nachfragen. Ein lokales Spiel steht so lange still,
// online geht es weiter und die eigene Figur bleibt stehen. HTML statt Canvas, damit die Knöpfe auch ohne Mauszeiger-Umrechnung gehen.
const toMenu = () => { if (net.role) leaveOnline(); else { net.ready = null; mode = 'lobby'; } };
function askLeave() {
  if (state.status !== 'playing') return toMenu();          // nach dem Ende gibt es nichts zu verlieren
  const others = net.role && net.members.length > 1;
  askBox.querySelector('p').textContent = others ? 'Das Spiel läuft weiter. Gehst du, spielen die anderen ohne dich.'
    : net.role ? 'Das Spiel läuft weiter. Gehst du, ist dieser Lauf vorbei.' : 'Das Spiel ist angehalten. Gehst du, ist dieser Lauf vorbei.';
  askBox.hidden = false; askAt = performance.now();
  stayBtn.focus();
}
function askAct(act) {
  if (act === 'left') stayBtn.focus();
  else if (act === 'right') menuBtn.focus();
  else if (act === 'join') (document.activeElement === menuBtn ? menuBtn : stayBtn).click();
  else if (act === 'back' && performance.now() - askAt > 400) closeAsk();   // Esc im Vollbild kann doppelt ankommen
}
stayBtn.addEventListener('click', closeAsk);
menuBtn.addEventListener('click', () => { closeAsk(); if (mode === 'game') toMenu(); });
// Enter und Leertaste kommen schon über askAct, der Browser soll den Knopf nicht noch einmal drücken
for (const ev of ['keydown', 'keyup']) askBox.addEventListener(ev, e => { if (e.code === 'Enter' || e.code === 'Space') e.preventDefault(); });
const quit = document.getElementById('quit');
quit.addEventListener('click', () => { quit.blur(); if (mode === 'game' && !asking()) askLeave(); });
addEventListener('pagehide', sendBackup);                  // Host schließt den Tab: Stand noch schnell übergeben

const deviceLabel = d => (d.type === 'kb' ? 'Tastatur + Maus' : d.type === 'pad' ? `Gamepad ${d.index + 1}` : 'Touch');

function lobbyUi() {
  const touch = input.touch;
  if (mode === 'lobby') {
    const cards = [0, 1, 2, 3].map(i => (devices[i] ? { char: devices[i].char, label: deviceLabel(devices[i]), pad: devices[i].type === 'pad', editable: true } : null));
    return {
      touch, cards, subtitle: SUBTITLE, status: notice, aims: aims(), diff: { at: diff, couch, editable: true },
      freeHint: touch.enabled ? 'Tippen zum Mitspielen' : 'Enter · Klick · Gamepad-Taste',
      buttons: [...(devices.length ? [{ id: 'start', label: 'Start', primary: true, color: '#9be564' }] : []), { id: 'online', label: 'Mehrspieler online', color: '#5bc0ff' }, { id: 'book', label: 'Lexikon', color: '#ff8a5b' }],
      hint: !devices.length ? (touch.enabled ? 'Zusammen an einem Gerät oder online mit anderen' : 'Zusammen an einem Gerät: Enter, Klick oder eine Taste am Gamepad · Online: Taste M · Lexikon: Taste L')
        : touch.enabled ? 'Auf deine Karte tippen: Charakter wechseln'
        : devices.some(d => d.type === 'pad') ? 'Gamepad: Stick bewegt den Zeiger, jede Taste klickt · Steuerkreuz: ◄ ► Charakter, ▲ ▼ Schwierigkeit · weitere Gamepads: eine Taste drücken'
        : '◄ ► wechselt den Charakter · ▲ ▼ die Schwierigkeit · Enter startet · Gamepads: eine Taste drücken',
    };
  }
  const players = net.members.slice(0, MAX_PLAYERS);
  const cards = [0, 1, 2, 3].map(i => {
    const m = players[i];
    if (!m) return null;
    const me = m.peer === net.me;
    return { char: me ? net.dev.char : (net.roster.get(m.peer)?.char || 'polster'), me, host: m.peer === net.hostPeer, editable: me, pad: me && net.dev.type === 'pad', label: me ? deviceLabel(net.dev) : 'Mitspieler' };
  });
  const joined = !!net.me && players.length > 0;
  const inRoom = players.some(m => m.peer === net.me);
  const waited = performance.now() - net.since;
  const status = net.status === 'failed' ? 'Der Mehrspieler-Server ist nicht erreichbar.'
    : !net.me && waited > CONNECT_SLOW ? 'Der Server antwortet noch nicht … Du kannst weiter warten oder zurück ins Hauptmenü.'
    : net.status === 'connect' ? 'Verbinde mit dem Server … (nach einer Pause dauert das bis zu 30 Sekunden)'
    : net.status === 'enter' ? 'Betrete den Raum …'
    : net.status === 'proof' ? 'Eröffne einen neuen Raum …'
    : !joined ? 'Betrete den Raum …'
    : net.busy && net.open ? 'Es läuft gerade eine Runde. Steig ein: Im nächsten Raum bist du dabei.'
    : net.busy ? 'Es läuft gerade eine Runde mit 4 Spielern. Wird ein Platz frei, kannst du einsteigen.'
    : !inRoom ? 'Der Raum ist voll (4 Spieler). Du rückst nach, sobald jemand geht.'
    : net.note ? net.note
    : isHost() ? (players.length < 2 ? 'Du bist der Host. Warte auf Mitspieler – oder starte allein.' : 'Du bist der Host: Du startest das Spiel.')
    : 'Warte, bis der Host startet …';
  return {
    touch, cards, aims: aims(), diff: joined ? { at: isHost() && !net.busy ? diff : net.diff, couch: isHost() && !net.busy ? couch : net.couch, editable: isHost() && !net.busy, host: !isHost() || net.busy } : null, subtitle: 'Mehrspieler online: Wer zuerst im Raum ist, ist der Host und startet das Spiel.', status,
    freeHint: joined ? 'wartet auf Mitspieler' : '',
    buttons: [...(joined && isHost() && !net.busy ? [{ id: 'start', label: `Start (${players.length} Spieler)`, primary: true, color: '#9be564' }] : []),
      ...(joined && net.busy && net.open ? [{ id: 'enter', label: 'Einsteigen', primary: true, color: '#9be564' }] : []),
      ...(net.status === 'failed' ? [{ id: 'retry', label: 'Erneut versuchen', primary: true }] : []),
      { id: 'leave', label: 'Zum Hauptmenü' }],
    hint: net.status === 'failed' ? (touch.enabled ? '' : 'Enter versucht es noch einmal · Esc führt zurück ins Hauptmenü')
      : !joined ? (touch.enabled ? '' : 'Esc führt zurück ins Hauptmenü')
      : touch.enabled ? 'Auf deine Karte tippen: Charakter wechseln' : (isHost() ? '◄ ► wechselt den Charakter · ▲ ▼ die Schwierigkeit · Esc führt zurück ins Hauptmenü' : '◄ ► wechselt den Charakter · Esc führt zurück ins Hauptmenü'),
  };
}

function gameUi() {
  if (!net.role) {
    const kinds = new Set(devices.map(d => d.type));
    return { devices, touch: input.touch, over: { ready: overReady() }, ready: net.ready && { pids: net.ready.pids, hold: net.ready.hold / HOLD_TICKS, sent: false, fs: canFullscreen(), device: kinds.size > 1 ? 'mix' : devices[0].type } };
  }
  const map = [];
  map[net.localPid] = net.dev;
  const t = renderer.now();
  if (net.c && t - net.infoAt > 1000) {                    // Datenmenge der letzten Sekunde
    const k = 1000 / (t - net.infoAt) / 1024;
    net.info = `Netz ↑ ${((net.c.sent - net.infoSent) * k).toFixed(1)} ↓ ${((net.c.received - net.infoRecv) * k).toFixed(1)} kB/s`;
    net.infoAt = t; net.infoSent = net.c.sent; net.infoRecv = net.c.received;
  }
  return {
    devices: map, touch: input.touch, localPid: net.localPid, netInfo: net.info,
    ready: net.ready && { pids: net.ready.pids, hold: net.ready.hold / HOLD_TICKS, sent: net.ready.sent, fs: canFullscreen(), device: net.dev.type },
    over: net.role === 'host' ? { ready: overReady() } : { wait: 'Warte auf den Host …' },
  };
}

// ---------------------------------------------------------------- Prüf-Parameter

// ?demo=1: ein Bot spielt. ?ff=N spult N Ticks vor, ?char=flitzi wählt die Figur, ?floor=2 die Start-Ebene.
// ?mp=1: geht sofort in den Mehrspieler-Raum; ?autostart=N: der Host startet, sobald N Spieler im Raum sind.
if (params.has('mp')) {
  const char = CHARACTERS[params.get('char')] ? params.get('char') : CHAR_IDS[0];
  devices = [{ type: params.has('touch') ? 'touch' : 'kb', char }];
  goOnline(devices[0]);
} else if (demo) {
  const char = CHARACTERS[params.get('char')] ? params.get('char') : 'polster';
  devices = [{ type: params.has('touch') ? 'touch' : 'kb', char }];
  startLocal();
  for (let i = Number(params.get('ff')) || 0; i > 0 && state.status === 'playing'; i--) {
    step(state, state.players.map(p => botInput(state, p)));
    if (i === 90) renderer.reset();            // nur die Effekte der letzten 1,5 s zeigen
    if (i < 90) renderer.onEvents(state.events);
  }
  // ?win=1: danach durch die letzte Tür, zeigt den Siegbildschirm
  if (params.has('win') && state.status === 'playing') { state.room.cleared = true; state.room.next = 'win'; state.players.forEach(p => { p.y = 0; }); step(state, []); }
}
// ?start=2: startet sofort ein lokales Spiel mit so vielen Plätzen, ohne Bot – zeigt die Bereit-Runde
if (params.has('start') && !demo && !params.has('mp')) {
  const n = Math.max(1, Math.min(MAX_PLAYERS, Number(params.get('start')) || 1));
  devices = Array.from({ length: n }, (_, i) => (i ? { type: 'pad', index: i - 1, char: CHAR_IDS[i % CHAR_IDS.length] } : { type: params.has('touch') ? 'touch' : 'kb', char: CHAR_IDS[0] }));
  startLocal();
}
// ?lobby=3 füllt drei Plätze vor (nur zum Prüfen der Auswahl-Ansicht)
if (params.has('lobby'))
  for (let i = 0; i < Math.min(MAX_PLAYERS, Number(params.get('lobby')) || 1); i++)
    devices.push(i === 0 ? { type: params.has('touch') ? 'touch' : 'kb', char: CHAR_IDS[0] } : { type: 'pad', index: i - 1, char: CHAR_IDS[i] });
// ?lexikon=waffen öffnet diese Seite (leer: Übersicht), &at=rocket springt zu einem Eintrag, &cat=nahkampf wählt die Kategorie, &ff=300 spult die Szenen vor
if (params.has('lexikon')) openBook(params.get('lexikon'), params.get('at'), Number(params.get('ff')), params.get('cat'));
const autostart = Number(params.get('autostart')) || 0;

// ---------------------------------------------------------------- Schleife

const STEP = 1000 / TICK_RATE;
let last = performance.now(), acc = 0;

// Rechnet alle Ticks, die seit dem letzten Aufruf fällig geworden sind.
function advance(now) {
  // Im Netzspiel gibt es keine Pause: Rückstand (bis 1 s) wird nachgeholt. Lokal höchstens 100 ms.
  acc += Math.min(now - last, net.role ? 1000 : 100);
  last = now;
  handleActs();
  if (mode === 'online' && net.c && !net.me && now - net.since > CONNECT_GIVE_UP) connectFailed();   // hängt: aufgeben
  if (autostart && mode === 'online' && isHost() && net.members.length >= autostart && net.roster.size >= autostart - 1) hostStart();
  while (acc >= STEP) {
    acc -= STEP;
    if (mode === 'game') tickGame();
  }
}

// Vollbild-Knopf im Bereit-Kasten: Den vergisst man beim Start am leichtesten. Den Platz gibt der Renderer vor.
function placeFsReady(on) {
  const b = on && renderer.view.fsReady;
  if (fsReady.hidden !== !b) fsReady.hidden = !b;
  if (!b) return;
  fsReady.style.left = b.x + 'px'; fsReady.style.top = b.y + 'px'; fsReady.style.height = b.h + 'px';
  const label = input.touch.enabled ? 'Vollbild einschalten' : 'Vollbild einschalten (V)';
  if (fsReady.textContent !== label) fsReady.textContent = label;
}

// Ein neues Gamepad einrichten: Kasten über der Auswahl, die Schritte kommen aus pads.js
let padShown = '';
function showPad() {
  const s = input.pads.setup, key = s ? [s.index, s.step, s.note, devices.length].join() : '';
  if (key === padShown) return;
  padShown = key; padBox.hidden = !s;
  if (!s) return;
  const step = s.steps[s.step], at = net.members.findIndex(m => m.peer === net.me), slot = devices.findIndex(d => d.type === 'pad' && d.index === s.index);
  const again = input.pads.all().includes(s.index), n = mode === 'online' ? at + 1 : slot < 0 ? devices.length + 1 : slot + 1;
  padBox.querySelector('h2').textContent = `${again ? 'Tasten neu belegen' : 'Gamepad gefunden'}${n > 0 ? ` für Spieler ${n}` : ''}`;
  padBox.querySelector('b').textContent = step.ask;
  padBox.querySelector('p').textContent = s.note || step.info;
  padBox.querySelector('p').classList.toggle('bad', !!s.note);
  padBox.querySelector('ol').replaceChildren(...s.steps.map((o, i) => {
    const li = document.createElement('li');
    li.textContent = (i < s.step ? '✓ ' : '') + o.name; li.className = i < s.step ? 'done' : i === s.step ? 'now' : '';
    return li;
  }));
}

// Schalter für den Ultra Couch Mode, rechts neben dem Fadenkreuz. Den Platz gibt auch hier der Renderer vor. d: ui.diff der Auswahl
const couchBtn = document.getElementById('couch');
couchBtn.addEventListener('click', () => {
  couchBtn.blur();                                         // sonst löst die Leertaste ihn erneut aus
  couch = !couch;
  try { localStorage.setItem(COUCH_KEY, couch ? 'an' : 'aus'); } catch { /* kein Speicher */ }
  if (mode === 'online') sendDiff();
});
function placeCouch(d) {
  const b = renderer.view.couch;
  if (couchBtn.hidden !== !b) couchBtn.hidden = !b;
  if (!b) return;
  for (const [k, v] of [['left', b.x], ['top', b.y], ['width', b.w], ['height', b.h]]) if (couchBtn.style[k] !== v + 'px') couchBtn.style[k] = v + 'px';
  if (couchBtn.disabled === d.editable) couchBtn.disabled = !d.editable;
  if (couchBtn.getAttribute('aria-pressed') !== String(d.couch)) couchBtn.setAttribute('aria-pressed', d.couch);
  const tip = `${COUCH.info}. Zum gemütlichen Spielen, auch ohne schnelle Reaktionen.${d.editable ? '' : ' Das bestimmt der Host.'}`;
  if (couchBtn.dataset.tip !== tip) { couchBtn.dataset.tip = tip; couchBtn.setAttribute('aria-description', tip); }
}

// Bilder je Sekunde, oben links. Zweimal je Sekunde neu, sonst flimmert die Zahl. Im Lexikon sitzt dort der Zurück-Knopf.
const fpsBox = document.getElementById('fps');
let fpsFrom = performance.now(), fpsFrames = 0;
function countFrame(now) {
  fpsFrames++;
  if (now - fpsFrom < 500) return;
  fpsBox.textContent = mode === 'book' ? '' : Math.round(fpsFrames * 1000 / (now - fpsFrom)) + ' FPS';
  fpsFrom = now; fpsFrames = 0;
}

const musicState = () => (mode === 'game' && !net.ready ? state : 'menu');

let drawnAt = performance.now();
function frame(now) {
  countFrame(now);
  advance(now);
  if (mode === 'game') renderer.draw(state, { ...gameUi(), aimImage: aims().image });
  else if (mode === 'book') lexikon.update(now);
  else { const ui = lobbyUi(); renderer.drawLobby(ui); placeCouch(ui.diff); }
  showPad();
  cursor.update(now - drawnAt, pointing(), mode === 'book' && lexikon.reading); drawnAt = now;
  music.update(musicState());
  if (!couchBtn.hidden && mode !== 'lobby' && mode !== 'online') couchBtn.hidden = true;
  placeFsReady(mode === 'game' && net.ready && canFullscreen());
  const menu = mode === 'lobby' || mode === 'online';
  if (c64.hidden === menu) c64.hidden = git.hidden = !menu;
  const c64Y = renderer.view.c64Y, c64Top = c64Y == null ? '' : c64Y + 'px';
  if (menu && c64.style.top !== c64Top) { c64.style.top = c64Top; c64.classList.toggle('mid', !!c64Top); }
  if (quit.hidden !== (mode !== 'game')) quit.hidden = mode !== 'game';
  if (mode !== 'game' && asking()) closeAsk();              // die Runde endete, während die Abfrage offen war
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Liegt das Fenster im Hintergrund, ruft der Browser frame() nicht mehr auf. Ein Netzspiel läuft trotzdem
// weiter – beim Host (sonst stünde es für alle) wie beim Mitspieler: Dann gibt der Worker den Takt.
// Ein lokales Spiel pausiert im Hintergrund wie bisher.
try {
  const ticker = new Worker(new URL('./ticker.js', import.meta.url));
  ticker.onmessage = () => {
    if (!document.hidden || !net.role) return;
    advance(performance.now());
    music.update(musicState());                             // auch der Ton läuft weiter
  };
} catch { /* ohne Worker bleibt es beim Takt des Fensters */ }
