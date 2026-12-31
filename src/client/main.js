// Verbindet Eingabe -> Simulation -> Darstellung. Feste 60 Ticks/s, Rendern so oft wie möglich.
// Vier Zustände: 'lobby' (Auswahl am Gerät), 'online' (Auswahl im Netz-Raum), 'book' (Lexikon), 'game'.
// Ein Spiel läuft lokal (alle Spieler an diesem Gerät), als Host (rechnet das Spiel, andere schicken Eingaben)
// oder als Mitspieler (zeigt eine Kopie des Zustands, die der Host füttert).
import { createGame, step, endRun, removePlayer, addPlayer, rejoinPlayer, freeSlot, playerStats, freeChar } from '../sim/game.js';
import { botInput } from '../sim/bot.js';
import { TICK_RATE, DIFFS, COUCH, SPECIALS, CHARACTERS, WEAPONS, UPGRADES, ARTIFACTS, THEMES, altOf } from '../sim/data.js';
import { altFor } from '../sim/level.js';
import { connect, STUN } from '../net/blindswitchClient/connect.js';   // Kopie der Bibliothek BlindSwitchClient
import { createHost, packState, unpackState } from '../net/host.js';
import { createReplica } from '../net/replica.js';
import { encodeInputs, inputPid, NET_VERSION, MSG_INPUT, MSG_SNAP } from '../net/codec.js';
import { MAX_SEATS, mergeSeats, playing, benched, queued, clashes, cleanPlayers, cleanSeats } from '../net/seats.js';
import { createInput, initFullscreen } from './input.js';
import { createRenderer, IRIS_MS } from './render.js';
import { createAudio } from './audio.js';
import { createMusic } from './music.js';
import { retro } from './retro.js';
import { createLexikon } from './lexikon-view.js';
import { createPadCursor } from './padcursor.js';
import { createCrosshair } from './crosshair.js';
import { watchUpdates } from './update.js';

const params = new URLSearchParams(location.search);
const canvas = document.getElementById('game');
const input = createInput(canvas, { forceTouch: params.has('touch') });
const renderer = createRenderer(canvas);
const crosshair = createCrosshair(canvas);
// Auswahl unter den Charakteren. Mit dem Finger gibt es keinen Mauszeiger, dort zeigt der Renderer das Fadenkreuz beim Zielen.
const aims = () => ({ image: crosshair.images[crosshair.index] });
const audio = createAudio(), music = createMusic(audio.context);
const c64 = document.getElementById('c64'), git = document.getElementById('git');
// Einstellungen (Zahnrad im Hauptmenü). Bisher: FPS oben links anzeigen, Vorgabe aus, der Browser merkt sich die Wahl
const cfgBtn = document.getElementById('cfg'), cfgBox = document.getElementById('cfgbox'), fpsOn = document.getElementById('fpson'), cfgDone = cfgBox.querySelector('nav button');
let showFps = false;
try { showFps = localStorage.getItem('cf-fps') === '1'; } catch { /* ohne Speicher: aus */ }
fpsOn.setAttribute('aria-pressed', showFps);
const inSettings = () => !cfgBox.hidden;
const closeSettings = () => { cfgBox.hidden = true; document.activeElement?.blur(); };
cfgBtn.addEventListener('click', () => { cfgBtn.blur(); cfgBox.hidden = false; nearOn.focus(); });
// Bildausschnitt „Nah“: Vorgabe an Touch-Geräten an, sonst aus; ?near=1/0 zum Prüfen
const nearOn = document.getElementById('nearon');
let near = params.has('near') ? params.get('near') !== '0' : null;
try { if (near === null && localStorage.getItem('cf-near')) near = localStorage.getItem('cf-near') === '1'; } catch { /* ohne Speicher: Vorgabe */ }
if (near === null) near = params.has('touch') || (input.touch.enabled && !matchMedia('(any-pointer: fine)').matches);   // wie PHONE weiter unten
renderer.setNear(near); nearOn.setAttribute('aria-pressed', near);
nearOn.addEventListener('click', () => {
  near = !near; renderer.setNear(near); nearOn.setAttribute('aria-pressed', near);
  try { localStorage.setItem('cf-near', near ? '1' : '0'); } catch { /* egal */ }
});
cfgDone.addEventListener('click', closeSettings);
cfgBox.addEventListener('click', e => { if (e.target === cfgBox) closeSettings(); });   // daneben getippt
fpsOn.addEventListener('click', () => {
  showFps = !showFps; fpsOn.setAttribute('aria-pressed', showFps);
  try { localStorage.setItem('cf-fps', showFps ? '1' : '0'); } catch { /* egal */ }
});
for (const ev of ['keydown', 'keyup']) cfgBox.addEventListener(ev, e => { if (e.code === 'Enter' || e.code === 'Space') e.preventDefault(); });   // kommt über cfgAct
function cfgAct(act) {
  if (act === 'back') return closeSettings();
  const list = [nearOn, fpsOn, cfgDone], at = Math.max(0, list.indexOf(document.activeElement));
  if (act === 'up' || act === 'left') list[Math.max(0, at - 1)].focus();
  else if (act === 'down' || act === 'right') list[Math.min(list.length - 1, at + 1)].focus();
  else if (act === 'join') list[at].click();
}
music.bindButton(document.getElementById('snd'));
// C64-Modus: Bild und Musik wie früher. Umschalten im Hauptmenü, im Spiel mit dem kleinen Knopf in der Reihe oben rechts oder in der Abfrage (auch am Gamepad).
const ask64 = document.getElementById('ask64');
// Vorgabe aus, der Browser merkt sich die Wahl. ?c64=1 schaltet ihn zum Prüfen ein.
function setRetro(on) {
  retro.on = on; music.setRetro(on);
  document.documentElement.classList.toggle('retro', on);
  c64.setAttribute('aria-pressed', on);
  ask64.setAttribute('aria-pressed', on); ask64.textContent = on ? 'C64 Modus ausschalten' : 'C64 Modus einschalten';
  c64.title = on ? 'C64 Modus aus: zurück zu normaler Grafik und Musik' : 'C64 Modus: Grafik und Musik wie auf dem C64';
  c64.setAttribute('aria-label', c64.title);
}
const KEY64 = 'couchfight-c64';
let was64 = false;
try { was64 = localStorage.getItem(KEY64) === 'an'; } catch { /* kein Speicher */ }
setRetro(params.has('c64') ? params.get('c64') !== '0' : was64);
const flip64 = () => {
  setRetro(!retro.on); c64.blur();
  try { localStorage.setItem(KEY64, retro.on ? 'an' : 'aus'); } catch { /* kein Speicher */ }
};
c64.addEventListener('click', flip64); ask64.addEventListener('click', flip64);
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
// Lokales Spiel: Das Gamepad eines Spielers ist weg. lostAt: sein Platz, sonst -1. So lange steht das Spiel still.
const lostBox = document.getElementById('padlost'), [lostDrop, lostMenu] = lostBox.querySelectorAll('button');
let lostAt = -1;
lostDrop.addEventListener('click', () => { lostDrop.blur(); if (lostAt >= 0) dropLocal(lostAt); });
lostMenu.addEventListener('click', () => { lostMenu.blur(); if (lostAt >= 0) { devices[lostAt].away = true; toMenu(); } });
const demo = params.has('demo');
const MAX_PLAYERS = MAX_SEATS;
const CHAR_IDS = Object.keys(CHARACTERS);
const SUBTITLE = 'Räum Zimmer für Zimmer auf.';

// Mehrspieler: Relay und Raum. Lokal (localhost) der eigene Relay, sonst der auf Azure; ?relay= und ?room= zum Testen.
// Raumname und Passwort stehen offen im Quelltext: Der Raum ist öffentlich gemeint, das Passwort verhindert nur,
// dass die Kennung mit anderen Anwendungen auf dem Relay zusammenfällt. Die Version sorgt dafür, dass sich
// nur Stände mit gleichem Datenformat treffen.
const RELAY_PROD = 'wss://blindswitch.icyfield-924dbacc.germanywestcentral.azurecontainerapps.io';
const isLocal = ['localhost', '127.0.0.1', ''].includes(location.hostname);
const RELAY_URL = params.get('relay') || (isLocal ? 'ws://localhost:8090' : RELAY_PROD);
// Feste Kennung dieses Tabs: übersteht Neuladen und den Wechsel aus der App, ein neuer Tab oder Browser ist ein neuer Spieler
const WHO = (() => { try { return sessionStorage.getItem('couchfight.who') || (sessionStorage.setItem('couchfight.who', Math.random().toString(36).slice(2, 12)), sessionStorage.getItem('couchfight.who')) || ''; } catch { return ''; } })();
const keyFor = id => (WHO ? `${WHO}:${id}` : '');
const DIRECT = params.get('direct') !== '0';               // ?direct=0: alles über den Relay wie früher
// Raumname und Passwort: Mit dem Passwort verschlüsselt die Bibliothek alles Ende zu Ende (secure.js), der Relay sieht nur eine
// abgeleitete Raumkennung und versiegelte Bytes. Beides steht offen im Quelltext, der Raum ist öffentlich gemeint.
const ROOM = (params.get('room') || 'CouchFight') + ' v' + NET_VERSION;
const PASSWORD = 'bestGameEver!';
const ROOM_DEVICES = 6;      // so viele Geräte passen in den Raum (prüft der Relay): Es spielen höchstens MAX_SEATS, die anderen warten
const SNAP_EVERY = 3;        // Schnappschuss alle 3 Ticks (20 je Sekunde)
const CROWD = 28;            // bei mehr Gegnern nur halb so oft, sonst wird es für den Relay zu viel
const JOIN_MAX = 60000;      // so lange kann Verbinden oder Einsteigen dauern, wenn der Server erst aufwacht (ms); der Wartebalken zeigt es
const CONNECT_SLOW = 12000;  // ab hier sagt die Auswahl, dass der Server auf sich warten lässt (ms)
const CONNECT_GIVE_UP = 120000;  // so lange wird neu versucht, dann gilt der Server als nicht erreichbar (Azure braucht beim Aufwachen meist bis 60 s)
const RECONNECT_GIVE_UP = 60000; // Verbindung weg: so lange neu versuchen. Startet der Server neu (Update), braucht er bis etwa 25 s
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
let devices = [];            // Spieler an diesem Browser, lokal und online: Gerät, Figur (char) und Nummer (id). Lokal steuert devices[i] players[i]
let lastId = 0;
const addDevice = (dev, taken) => devices.push({ ...dev, id: ++lastId, char: freeChar(CHAR_IDS[0], taken) });
// Handy oder Tablet: Touch und keine feine Zeigeeingabe (Maus, Touchpad). Ein Laptop mit Touchscreen zählt als PC.
const PHONE = params.has('touch') || (input.touch.enabled && !matchMedia('(any-pointer: fine)').matches);
const padsThere = () => [...(navigator.getGamepads ? navigator.getGamepads() : [])].some(Boolean);
addDevice({ type: PHONE ? 'touch' : 'kb' }, []);       // gleich beim Laden ist ein Spieler da: am PC Tastatur und Maus, am Handy Touch
let state = null;
let overAt = 0, notice = '';
let lastUp = [];   // wer im letzten Tick vor dem Game Over noch stand: Auf ihn zieht sich die Kreisblende zu
const markOver = () => { overAt = renderer.now() + (state.status === 'gameover' ? IRIS_MS : 0); };   // Game Over: Text und Musik erst nach der Kreisblende
const irisLeft = () => (state.status === 'gameover' ? Math.max(0, overAt - renderer.now()) : 0);
const overNow = () => ({ ready: overReady(), iris: irisLeft(), at: lastUp });
const overReady = () => renderer.now() - overAt >= 1200;   // Endbildschirm nimmt erst dann Eingaben an (wer noch schießt, soll ihn nicht wegklicken)
const net = {
  c: null, status: '', note: '', busy: false, open: false, busyPeer: 0, diff: 0, couch: false, since: 0,  // since: Beginn des Verbindungsversuchs (ms)
  me: 0, hostPeer: 0, members: [], roster: new Map(),     // roster: Peer -> { n, players: [{ id, char }] }, n zählt seine Meldungen
  seats: [], n: 0,                                        // Reihenfolge aller Spieler im Raum laut Host (seats.js); n: meine letzte Meldung
  role: null, pids: [], ids: [], mine: [], gameHost: 0,   // laufendes Spiel: 'host' | 'client', Peer und Geräte-Nummer je Spielerplatz, meine Figuren [{ pid, dev }]
  host: null, replica: null, outbox: [], frame: 0,
  backup: '',                                            // letzter voller Stand vom Host, falls ich übernehmen muss
  ready: null,                                           // Bereit-Runde vor dem ersten Raum, siehe newReady()
};
const lexikon = createLexikon(document.getElementById('book'), () => { mode = 'lobby'; }, input.pads);
// Ein gemeinsamer Zeiger für alle Gamepads
const cursor = createPadCursor({
  pads: input.pads, image: () => aims().image,
  home: () => {                                            // auf „Start“, in der Abfrage auf „Weiterspielen“
    const r = (asking() ? stayBtn : lostAt >= 0 ? lostMenu : inSettings() ? cfgDone : null)?.getBoundingClientRect();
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
const newGame = chars => { const seed = seedNow(); return createGame({ seed, chars, floor: startFloor(), alt: themesFor(seed), diff, couch, countdown: true }); };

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
  dev.ready = false;                                       // anderer Charakter: noch einmal „Bereit“
}
// Online-Auswahl: Mitspieler melden „Bereit“, erst dann kann der Host starten. Der Host selbst ist mit „Start“ bereit.
const othersReady = players => players.filter(s => s.peer !== net.me).filter(s => s.ready).length;
const allReady = players => othersReady(players) === players.filter(s => s.peer !== net.me).length;
function toggleReady() {
  if (isHost() || net.busy || mode !== 'online') return;
  const on = !devices.filter(d => !d.out).every(d => d.ready);
  if (on && myClash()) return;                              // erst eine freie Figur wählen
  for (const d of devices) d.ready = on && !d.out;
  hello();
}
const takenChars = dev => (mode === 'online' ? roomSeats().filter(s => s.peer !== net.me || s.id !== dev.id) : devices.filter(d => d !== dev)).map(d => d.char);
// Knopf „Aus dem Spiel nehmen“ (nicht beim Touch-Spieler: am Handy spielt ohnehin nur einer): Am Gerät ist die Karte wieder frei, online rückt der Nächste aus der Warteschlange nach.
function benchDevice(dev, out) {
  if (mode === 'online') { dev.out = out; hello(); } else devices = devices.filter(d => d !== dev);
}

// ---------------------------------------------------------------- lokales Spiel

let jumped = false;                                         // ?maze=1, ?shop=1, ?boss=1 gelten nur für den ersten Start: Wer danach im Menü „Starten“ drückt, beginnt im Übungsraum
function startLocal() {
  state = newGame(devices.map(d => d.char));
  // ?weapon=rocket und ?up=extra,ram: Startausrüstung zum Ausprobieren (nur im lokalen Spiel)
  for (const p of state.players) {
    if (WEAPONS[params.get('weapon')]) p.weapon = params.get('weapon');
    p.upgrades = (params.get('up') || '').split(',').filter(u => UPGRADES[u]);
    p.artifacts = (params.get('bad') || '').split(',').filter(a => ARTIFACTS[a]);   // ?bad=usury,moth: Verschlechterungen zum Start
    const st = playerStats(p);
    p.hp = st.maxHp; p.shield = st.shield;
    if (params.has('combo')) p.rush = 1e6;                 // ?combo=1: Kombo läuft den ganzen Lauf (zum Ansehen)
  }
  // ?shop=1: gleich beim Händler, mit Münzen und vor einer Waffe. ?maze=1, ?lava=1 usw.: gleich in den Spezialraum
  const skipTo = type => {
    if (type === 'boss') state.plan = ['combat', type]; else state.plan[1] = type;
    state.roomIndex = 0; state.enemies = []; state.room.cleared = true; state.room.left = 0; state.room.count = 0; state.players.forEach(p => { p.y = 0; });
    step(state, []);
  };
  const jump = demo || !jumped; jumped = true;
  const special = jump && [...SPECIALS, 'boss'].find(t => params.has(t));   // ?boss=1 mit ?floor=3: direkt zum Endgegner
  if (special) skipTo(special);
  else if (jump && params.has('shop')) {
    skipTo('shop');
    const w = state.pickups.find(p => p.kind === 'weapon') || state.pickups[0];
    state.players.forEach((p, i) => { p.coins = 200; p.x = w.x + i * 18; p.y = w.y + 12; p.invuln = 0; });
  }
  net.role = null;
  net.ready = demo ? null : newReady();                     // Bereit-Runde auch allein; der Bot im Demo-Modus spielt sofort
  if (net.ready && SPECIALS.includes(special)) net.ready.room = special;   // ?maze=1 & Co. ohne Bot: wie vor jedem Spezialraum
  lexikon.forget();                                         // Spielstart: die Böden des Lexikons freigeben
  renderer.reset();
  if (!net.ready) renderer.onEvents(state.events);
  mode = 'game';
}

// ---------------------------------------------------------------- Mehrspieler: Raum

function goOnline(dev) {
  if (!devices.length) addDevice(dev, []);
  for (const d of devices) d.id ??= ++lastId;
  notice = ''; net.note = '';
  mode = 'online';
  enterRoom();
}

// Den Raum betreten. Die Bibliothek (Option retry) versucht es bis CONNECT_GIVE_UP immer wieder und kommt nach einem
// Abbruch bis RECONNECT_GIVE_UP von selbst zurück: onLost() heißt „kurz weg“, onClosed() erst „endgültig vorbei“.
function enterRoom() {
  if (net.c) net.c.close();
  forgetRoom(false);
  net.c = connect({                                         // wählt selbst: direkt im WLAN, direkt übers Internet oder über den Relay
    direct: DIRECT, stun: params.get('stun') === '0' ? [] : STUN,
    url: RELAY_URL, room: ROOM, password: PASSWORD, name: 'Player', maxMembers: ROOM_DEVICES,
    retry: { first: CONNECT_GIVE_UP, again: RECONNECT_GIVE_UP, waits: [1000, 2000, 4000, 6000] },
    status: code => { net.status = code; },
    joined: c => { net.me = c.peer; net.status = ''; },
    members: onMembers, msg: onMsg, bin: onBin, lost: onLost, closed: onClosed,
  });
}
// Noch nicht (oder nicht mehr) im Raum. rejoin: Es lief eine Runde, danach gleich wieder einsteigen
function forgetRoom(rejoin) {
  net.since = performance.now(); net.joinAt = 0; net.rejoin = rejoin;
  net.status = 'connect'; net.me = 0; net.hostPeer = 0; net.members = []; net.roster.clear(); net.seats = []; net.busy = false; net.role = null;
}

function leaveOnline(text) {
  sendBackup();                                             // Host geht: frischer Stand für den Nachfolger
  if (net.c) net.c.close();
  net.c = null; net.role = null; state = null;
  for (const d of devices) d.out = d.ready = false;
  notice = text || '';
  mode = 'lobby';
}

// Jeder meldet seine Spieler an alle, der Host macht daraus die gemeinsame Reihenfolge und schickt sie zurück (`seats`).
// Mehr als vier: Wer zuletzt kam, steht in der Warteschlange und spielt nicht mit.
const myPlayers = () => devices.map(d => ({ id: d.id, char: d.char, out: !!d.out, key: keyFor(d.id), ready: !!(d.ready || demo) }));   // Bots sind immer bereit
function hello() {
  if (!net.c || !net.me) return;
  net.c.send({ t: 'hello', n: ++net.n, players: myPlayers() });
  arrange();
}
function arrange() {
  if (!isHost() || mode !== 'online') return;
  if (devices.every(d => d.out)) devices[0].out = false;    // gerade Host geworden: Er rechnet das Spiel, also spielt er mit
  net.roster.set(net.me, { n: net.n, players: myPlayers() });
  net.seats = mergeSeats(net.seats, net.members.map(m => m.peer), net.roster, net.me);
  adopt(net.seats);
  net.c.send({ t: 'seats', list: net.seats, seen: [...net.roster].map(([peer, r]) => [peer, r.n]) });
}
// Was der Host verteilt hat, gilt: Beim Start bekommt, wer eine vergebene Figur behalten hat, eine freie
function adopt(seats) {
  for (const s of seats) { const d = s.peer === net.me && devices.find(d => d.id === s.id); if (d) d.char = s.char; }
}
// Reihenfolge, wie ich sie anzeige: die des Hosts, die eigenen Spieler schon auf dem neuesten Stand
function roomSeats() {
  const own = s => devices.find(d => s.peer === net.me && d.id === s.id);
  const mine = d => ({ peer: net.me, id: d.id, char: d.char, out: !!d.out, ...(d.ready || demo ? { ready: true } : {}) });
  return queued([...net.seats.filter(s => s.peer !== net.me || own(s)).map(s => (own(s) ? mine(own(s)) : s)), ...devices.filter(d => !net.seats.some(s => own(s) === d)).map(mine)]);
}
// Wer neu in den Raum kommt, hat oft eine Figur, die schon jemand vor ihm hat: Er nimmt gleich die nächste freie,
// statt „Schon in Benutzung“ zu sehen. Nur meine eigenen Spieler; danach meldet hello() die neue Wahl.
function dodge() {
  const seats = roomSeats(), c = clashes(seats);
  let moved = false;
  seats.forEach((s, i) => {
    const dev = c[i] && s.peer === net.me && !s.out && devices.find(d => d.id === s.id);
    if (!dev) return;
    const next = freeChar(dev.char, takenChars(dev));
    if (next !== dev.char) { dev.char = next; dev.ready = false; moved = true; }
  });
  if (moved) hello();
}
// Hat einer meiner Spieler, die mitspielen wollen, eine Figur, die schon jemand vor ihm hat?
const myClash = () => { const seats = roomSeats(), c = clashes(seats); return seats.some((s, i) => c[i] && s.peer === net.me && !s.out); };
// Die Plätze der laufenden Runde in derselben Form
const gameSeats = () => net.pids.map((peer, pid) => ({ peer, id: net.ids[pid], char: state.players[pid].char, out: false })).filter((s, pid) => s.peer && !state.players[pid].gone);

function onMembers(list, host) {
  if (host !== net.hostPeer) net.busy = net.open = false;             // läuft die Runde weiter, meldet der neue Host gleich wieder „busy“
  net.members = list; net.hostPeer = host;
  for (const peer of [...net.roster.keys()]) if (!list.some(m => m.peer === peer)) net.roster.delete(peer);
  hello();
  if (mode !== 'game') return;
  if (net.role === 'host') {
    dropPlayers();
    if (net.ready) checkReady();                             // auf wen wir nicht mehr warten müssen
  } else if (net.role === 'client' && !list.some(m => m.peer === net.gameHost)) {
    changeHost();
  }
  net.pids = net.pids.map(p => (present(p) ? p : 0));       // verlassene Plätze kann ein Neuer bekommen
}

// Figuren entfernen, deren Spieler nicht mehr im Raum sind oder (peer) die Runde verlassen haben (nur beim Host)
function dropPlayers(peer) {
  const sent = state.events;                               // die des letzten Ticks sind schon verschickt
  state.events = [];
  net.pids.forEach((p, pid) => { if (peer ? p === peer : !net.members.some(m => m.peer === p)) removePlayer(state, pid); });
  net.host.collect();
  state.events = [...sent, ...state.events];
  if (state.status !== 'playing') markOver();
}

// Der Host schickt seinem Nachfolger regelmäßig den vollen Stand. Nachfolger ist, wer von den Mitspielern am längsten im
// Raum ist (nicht der niedrigste Platz: den kann ein Neuer übernommen haben). Das rechnet jeder selbst aus, alle kommen auf denselben.
const present = peer => net.members.some(m => m.peer === peer);
const nextHost = () => (net.members.find(m => m.peer !== net.gameHost && net.pids.includes(m.peer)) || { peer: 0 }).peer;

// Jemand möchte in die laufende Runde einsteigen (nur beim Host)
// Von seinen Spielern kommen so viele mit, wie Plätze frei sind; der Rest bleibt draußen.
function admit(peer, players) {
  if (net.pids.includes(peer) || !present(peer)) return;
  const now = !!net.ready, came = [];
  for (const { id, char, out, key } of players) {
    if (out) continue;
    // Kurz rausgeflogen: zurück auf den alten Platz, mit allem. Sonst lieber ein neuer Platz als einer, auf den noch jemand zurückkommen könnte
    const back = key ? state.players.findIndex(q => q.gone && q.key === key) : -1;
    const pid = back >= 0 ? back : state.status === 'playing' && state.players.length < MAX_PLAYERS ? state.players.length : freeSlot(state, MAX_PLAYERS);
    if (pid < 0) break;
    const p = back >= 0 ? rejoinPlayer(state, pid, now) : addPlayer(state, freeChar(char, state.players.filter(q => !q.gone).map(q => q.char)), pid, now);   // falls die Wahl inzwischen vergeben ist
    p.key = key;
    net.pids[pid] = peer; net.ids[pid] = id;
    if (now) net.ready.pids = net.ready.pids.filter(i => i !== pid);   // der Vorgänger auf diesem Platz war vielleicht schon bereit
    net.host.addSlot(pid);
    net.c.send({ t: 'joined', pid, peer, id, char: p.char, now });   // an alle; der Neue selbst ist noch in der Auswahl und überhört es
    came.push({ t: 'join', pid, char: p.char, now });
  }
  if (came.length) {
    net.c.send({ t: 'start', join: true, now, ready: now ? net.ready.pids : [], room: now ? net.ready.room : undefined, players: net.pids, ids: net.ids, chars: state.players.map(q => q.char) }, peer);
    net.c.sendBin(net.host.welcome(), peer);
    sendBackup();
    renderer.onEvents(came);
  }
  tellBusy(0);                                              // auch die übrigen Wartenden sehen, was noch frei ist
}
const tellBusy = to => net.c.send({ t: 'busy', open: freeSlot(state, MAX_PLAYERS) >= 0, seats: gameSeats(), diff: state.diff, couch: state.couch }, to);
const askJoin = () => { if (net.c && net.busy && net.open && !myClash()) { net.c.send({ t: 'join', players: myPlayers() }, net.busyPeer); net.joinAt ||= performance.now(); } };
function sendBackup() {
  if (mode !== 'game' || net.role !== 'host' || !net.c) return;
  const next = nextHost();
  if (next) net.c.send({ t: 'backup', s: packState(state) }, next);
}
function changeHost() {
  // Wer die Runde verlassen hat, sitzt noch im Raum, spielt aber nicht mehr: Er wird weder Nachfolger noch wieder eingesetzt
  net.pids = net.pids.map((peer, pid) => (net.replica.state.players[pid]?.gone ? 0 : peer));
  net.gameHost = nextHost();
  net.outbox = [];
  if (net.gameHost !== net.me) {
    net.replica.rehost();
    if (net.ready && net.ready.done.length) net.c.send({ t: 'ready', pids: net.ready.done }, net.gameHost);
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
  tellBusy(0);                                              // wer in der Auswahl wartet, fragt ab jetzt mich
  if (!net.ready) return;
  for (const pid of net.ready.done) setReady(pid);
  checkReady();
}

function onMsg(from, d) {
  if (!d || typeof d !== 'object') return;
  if (d.t === 'hello') {
    net.roster.set(from, { n: d.n, players: cleanPlayers(d.players) });
    if (mode === 'game' && net.role === 'host') tellBusy(from);   // Nachzügler: Runde läuft schon
    else if (mode === 'online') { arrange(); sendDiff(from); }
  } else if (d.t === 'seats') {
    if (from !== net.hostPeer || mode !== 'online' || net.busy) return;
    net.seats = cleanSeats(d.list);
    if (Array.isArray(d.seen) && d.seen.some(s => s[0] === net.me && s[1] === net.n)) { adopt(net.seats); dodge(); }   // sonst kennt er meine letzte Änderung noch nicht
  } else if (d.t === 'diff') {
    if (from === net.hostPeer && DIFFS[d.v]) { net.diff = d.v; net.couch = !!d.couch; }
  } else if (d.t === 'busy') {
    if (mode !== 'online') return;
    net.busy = true; net.open = !!d.open; net.busyPeer = from; if (!net.open) net.joinAt = 0; net.seats = cleanSeats(d.seats); if (DIFFS[d.diff]) { net.diff = d.diff; net.couch = !!d.couch; }
    if (demo) { for (const d of devices) d.char = freeChar(d.char, takenChars(d)); askJoin(); }   // Bots nehmen einfach eine freie Figur
    else if (net.rejoin) askJoin();                         // nach einem Verbindungsabbruch: zurück an den alten Platz, mit allen Sachen
  } else if (d.t === 'join') {
    if (mode === 'game' && net.role === 'host') admit(from, cleanPlayers(d.players));
  } else if (d.t === 'quit') {                              // ein Mitspieler geht zurück in die Auswahl, bleibt aber im Raum
    if (mode === 'game' && net.role === 'host' && net.pids.includes(from)) {
      dropPlayers(from);
      net.pids = net.pids.map(p => (p === from ? 0 : p));
      sendBackup();
      tellBusy(0);                                          // sein Platz ist frei, das sehen auch die übrigen Wartenden
      if (net.ready) checkReady();
    }
  } else if (d.t === 'joined') {
    if (mode !== 'game' || net.role !== 'client' || from !== net.gameHost || !(d.pid >= 0 && d.pid < MAX_PLAYERS) || d.peer === net.me) return;
    net.pids[d.pid] = d.peer; net.ids[d.pid] = d.id;
    net.replica.addPlayer(d.pid, d.char, d.now);
    if (net.ready) net.ready.pids = net.ready.pids.filter(i => i !== d.pid);
    renderer.onEvents([{ t: 'join', pid: d.pid, char: d.char, now: d.now }]);
  } else if (d.t === 'start') {
    if (from !== (d.join ? net.busyPeer : net.hostPeer) || mode !== 'online' || !Array.isArray(d.players) || !Array.isArray(d.chars)) return;
    if (!d.players.includes(net.me) || !Array.isArray(d.ids)) { net.busy = true; hello(); return; }   // der Host antwortet, ob noch ein Platz frei ist
    seatMine(d.players, d.ids);
    net.replica = createReplica({ chars: d.chars, locals: net.mine.map(m => m.pid) });
    state = net.replica.state;
    net.role = 'client'; net.gameHost = from; adopt(gameSeats()); net.outbox = []; net.note = ''; net.backup = ''; net.rejoin = false; net.joinAt = 0;
    net.ready = d.go || (d.join && !d.now) ? null : newReady();
    if (net.ready && Array.isArray(d.ready)) net.ready.pids = d.ready;
    if (net.ready && d.room) net.ready.room = d.room;      // eingestiegen, während alle vor einem Spezialraum warten
    if (d.join && !d.now) for (const { pid } of net.mine) Object.assign(state.players[pid], { alive: false, hp: 0, joining: true });
    lexikon.forget();
    renderer.reset();
    mode = 'game';
  } else if (d.t === 'ready') {
    if (mode !== 'game' || !net.ready) return;
    if (net.role === 'host') { for (const pid of Array.isArray(d.pids) ? d.pids : []) if (net.pids[pid] === from) setReady(pid); }
    else if (from === net.gameHost && Array.isArray(d.pids)) net.ready.pids = d.pids;
  } else if (d.t === 'hold') {                             // der Host wartet vor einem Spezialraum auf alle
    if (mode === 'game' && net.role === 'client' && from === net.gameHost && !net.ready) net.ready = { ...newReady(), room: d.room };
  } else if (d.t === 'go') {
    if (mode === 'game' && net.role === 'client' && from === net.gameHost) net.ready = null;
  } else if (d.t === 'lobby') {
    net.busy = false;
    if (mode === 'game' && net.role === 'client' && from === net.gameHost) endNetGame(d.quit ? 'Der Host hat die Runde beendet. Ihr seid wieder im Raum und könnt neu starten.' : '');
  } else if (d.t === 'backup') {
    if (mode === 'game' && net.role === 'client' && from === net.gameHost && typeof d.s === 'string') net.backup = d.s;
  } else if (d.t === 'sync') {
    if (mode === 'game' && net.role === 'host') net.host.resync();
  }
}

function onBin(from, bytes) {
  if (mode !== 'game') return;
  if (net.role === 'host') {
    if (bytes[0] === MSG_INPUT && net.pids[inputPid(bytes)] === from) net.host.pushInputs(inputPid(bytes), bytes);
  } else if (net.role === 'client' && from === net.gameHost && bytes[0] === MSG_SNAP) {
    net.replica.apply(bytes);
  }
}

// Keine Verbindung: in der Online-Auswahl bleiben, mit Knöpfen „Erneut versuchen“ und „Zum Hauptmenü“
function connectFailed() {
  if (net.c) net.c.close();
  net.c = null; net.me = 0; net.members = []; net.status = 'failed';
}

// Kurz weg (Funkloch, App im Hintergrund, Neustart des Servers, Raum abgelaufen): in die Online-Auswahl, die Bibliothek verbindet neu
function onLost(why) {
  if (mode === 'lobby') return;
  for (const d of devices) d.ready = false;                 // „Bereit“ gilt nur für den Raum, in dem es gedrückt wurde
  forgetRoom(mode === 'game' && (why.code === 'lost' || why.code === 'restart'));
  state = null; mode = 'online';
}

function onClosed(why) {
  net.c = null;
  if (mode === 'lobby') return;
  for (const d of devices) d.ready = false;
  if (['connect', 'lost', 'restart'].includes(why.code)) return connectFailed();
  leaveOnline(CLOSED_TEXT[why.code] || why.message || 'Die Verbindung wurde beendet.');
}

// ---------------------------------------------------------------- Mehrspieler: Spiel

// Wer sitzt wo, und welche Plätze steuern meine Geräte?
function seatMine(pids, ids) {
  net.pids = pids; net.ids = ids;
  net.mine = pids.flatMap((peer, pid) => (peer === net.me ? [{ pid, dev: devices.find(d => d.id === ids[pid]) || devices[0] }] : []));
}

// Doppelte Figur beim Start: Wer später kam, bekommt eine zufällige freie
function randomFree(taken) {
  const free = CHAR_IDS.filter(c => !taken.includes(c));
  return free[Math.floor(Math.random() * free.length)] || CHAR_IDS[0];
}

function hostStart() {
  if (!isHost() || net.busy || mode !== 'online') return;
  arrange();
  if (!demo && !allReady(playing(roomSeats()))) return;     // erst wenn alle Mitspieler bereit sind
  const seats = playing(net.seats), chars = seats.reduce((out, s) => [...out, out.includes(s.char) ? randomFree([...out, ...seats.map(q => q.char)]) : s.char], []);   // die übrigen bleiben in der Auswahl
  if (!seats.some(s => s.peer === net.me)) return;
  seatMine(seats.map(s => s.peer), seats.map(s => s.id));
  net.c.send({ t: 'start', players: net.pids, ids: net.ids, chars, go: true });   // go: in der Auswahl waren alle bereit, keine zweite Bereit-Runde
  state = newGame(chars);
  seats.forEach((s, i) => { state.players[i].key = s.peer === net.me ? keyFor(s.id) : (net.roster.get(s.peer)?.players.find(p => p.id === s.id) || {}).key || ''; });
  net.host = createHost(state);
  net.host.collect();
  net.role = 'host'; net.gameHost = net.me; net.frame = 0; net.note = '';
  net.ready = null;                                         // es geht sofort los, mit dem Countdown des ersten Raums
  net.c.sendBin(net.host.snapshot(), 0);
  lexikon.forget();
  renderer.reset();
  renderer.onEvents(state.events);
  mode = 'game';
  sendBackup();
}

// Bereit-Runde: Das Level ist zu sehen, aber es steht still, bis jeder Spieler „Bereit“ bestätigt hat.
// Jeder meldet sich beim Host, der Host schickt allen die Liste und am Ende den Start.
// Jeder Spieler bestätigt an seinem eigenen Gerät. pids: alle bereiten Plätze, done: davon die an diesem Browser,
// holds und arms je Platz (wie lange gedrückt, seit dem Start schon einmal losgelassen), hold: der Balken
const newReady = () => ({ pids: [], done: [], hold: 0, holds: [], arms: [] });

function setReady(pid) {
  if (!net.ready || net.ready.pids.includes(pid)) return;
  net.ready.pids.push(pid);
  net.c.send({ t: 'ready', pids: net.ready.pids });
  checkReady();
}
function checkReady() {
  if (!net.ready || state.players.some(p => !p.gone && !net.ready.pids.includes(p.id))) return;
  net.c.send({ t: 'go' });
  net.ready = null;
  renderer.onEvents(state.events);                          // jetzt erst die Meldung zum Raum
}
function tickReady() {
  const r = net.ready;
  if (net.role === 'host' && ++net.frame % 30 === 0) { net.c.sendBin(net.host.snapshot(), 0); sendBackup(); }
  const fresh = holdReady(net.mine, net.mine.length > 1);   // allein an diesem Browser zählt jedes Gerät
  if (!fresh.length) return;
  if (net.role === 'host') fresh.forEach(setReady);
  else net.c.send({ t: 'ready', pids: r.done }, net.gameHost);
}
// Wer drückt gerade? Liefert die Plätze, die in diesem Tick fertig geworden sind.
function holdReady(team, strict) {
  const r = net.ready, fresh = [];
  for (const { pid, dev } of team) {
    if (r.done.includes(pid)) continue;
    const held = demo || (!asking() && input.holding(strict ? dev : undefined));
    if (!held) r.arms[pid] = true;                          // der Druck auf „Start“ zählt nicht mit
    r.holds[pid] = held && (r.arms[pid] || demo) ? (r.holds[pid] || 0) + 1 : 0;
    if (r.holds[pid] >= HOLD_TICKS) { r.done.push(pid); fresh.push(pid); }
  }
  r.hold = Math.max(0, ...team.map(({ pid }) => (r.done.includes(pid) ? 0 : r.holds[pid] || 0)));
  return fresh;
}

function tickLocalReady() {
  const r = net.ready;
  // Finger auf dem Display, obwohl Spieler 1 auf Tastatur und Maus steht (Handy mit Stift, Laptop mit Touch): Dann spielt er mit Touch
  if (devices[0].type === 'kb' && !devices.some(d => d.type === 'touch') && !asking() && input.holding({ type: 'touch' })) devices[0].type = 'touch';
  r.pids.push(...holdReady(state.players.map((p, i) => ({ pid: p.id, dev: devices[i] })).filter(o => !state.players[o.pid].gone), true));
  if (state.players.some(p => !p.gone && !r.pids.includes(p.id))) return;
  net.ready = null;
  renderer.onEvents(state.events);                          // jetzt erst die Meldung zum Raum
}

// Runde im Netz ist vorbei: zurück in die Online-Auswahl
function endNetGame(text, quit) {
  if (net.role === 'host' && net.c) net.c.send({ t: 'lobby', quit: !!quit });
  net.seats = gameSeats();                                  // wer gespielt hat, behält seinen Platz
  net.role = null; state = null; net.note = text || '';
  mode = 'online';
  for (const d of devices) d.ready = false;                // für die nächste Runde wieder „Bereit“ drücken
  hello();
}

function localInput(dev, p) {
  if (asking() && !demo) return { mx: 0, my: 0, aim: p.aim, fire: false, dash: false, interact: false };
  return demo ? botInput(state, p) : input.sample(dev, p, renderer.screenToWorld, state.enemies.length > 0);
}

function tickGame() {
  if ((asking() || lostAt >= 0) && !net.role) return;       // Abfrage offen oder Gamepad weg: Das lokale Spiel wartet
  if (net.ready) return net.role ? tickReady() : tickLocalReady();
  if (net.role === 'client') {
    net.outbox.push(net.replica.tick(net.mine.map(m => localInput(m.dev, state.players[m.pid]))));
    if (net.outbox.length >= 2) {                           // je Figur ein Paket
      net.mine.forEach((m, k) => net.c.sendBin(encodeInputs(net.outbox.map(o => o[k]), m.pid), net.gameHost));
      net.outbox = [];
    }
    if (net.replica.lost) { net.replica.resetLost(); net.c.send({ t: 'sync' }, net.gameHost); }
  } else {
    const inputs = state.players.map((p, i) => {
      if (net.role !== 'host') return localInput(devices[i], p);
      const m = net.pids[i] === net.me && net.mine.find(m => m.pid === i);
      return m ? localInput(m.dev, p) : net.host.inputFor(i);
    });
    step(state, inputs);
    if (net.role === 'host') {
      net.host.collect();
      // nach dem Ende der Runde nur noch selten senden
      if (++net.frame % (state.status !== 'playing' ? 30 : state.enemies.length > CROWD ? SNAP_EVERY * 2 : SNAP_EVERY) === 0) net.c.sendBin(net.host.snapshot(), 0);
      if (net.frame % 60 === 0 || state.events.some(e => e.t === 'room' || e.t === 'gameover' || e.t === 'won')) sendBackup();
    }
    // Spezialraum: erst eine Bereit-Runde mit seiner Erklärung, damit jeder sie in Ruhe lesen kann (der Bot im Demo-Modus spielt durch).
    // Die Meldungen zum Raum kommen wie beim Spielstart erst, wenn alle bereit sind.
    const special = !demo && state.events.find(e => e.t === 'room' && SPECIALS.includes(e.type));
    if (special) {
      net.ready = { ...newReady(), room: special.type };
      if (net.role === 'host') net.c.send({ t: 'hold', room: special.type });
      return;
    }
  }
  renderer.onEvents(state.events);
  audio.onEvents(state.events);
  if (state.events.some(e => e.t === 'gameover' || e.t === 'won')) markOver();
  if (state.status === 'playing') lastUp = state.players.filter(p => p.alive).map(p => p.id);
}

// ---------------------------------------------------------------- Menü

// Fehlt das Gamepad eines Mitspielers? Es kommt mit einem Tastendruck zurück; ein anderes, das niemand benutzt, kann übernehmen.
function checkLost() {
  const on = mode === 'game' && !net.role && !demo && state.status === 'playing' && !asking();
  // einmal weg, bleibt es dabei, bis eine Taste kommt: Nur wieder eingesteckt heißt noch nicht, dass jemand bereit ist
  if (!on) lostAt = -1;
  else if (lostAt < 0) lostAt = devices.findIndex((d, i) => d.type === 'pad' && state.players[i] && !state.players[i].gone && input.pads.missing(d.index));
  if (lostAt >= 0) {
    const at = input.pads.back(devices[lostAt].index);
    if (at >= 0) takeOver(at);
  }
  const show = lostAt >= 0 && !input.pads.setup;            // beim Einrichten eines anderen liegt dessen Kasten darüber
  if (lostBox.hidden === show) lostBox.hidden = !show;
  if (!show) return;
  const who = `Spieler ${lostAt + 1}`, title = `Gamepad von ${who} fehlt`, h2 = lostBox.querySelector('h2');
  lostDrop.hidden = state.players.filter(p => !p.gone).length < 2;
  if (h2.textContent === title) return;
  h2.textContent = title;
  lostBox.querySelector('p').textContent = 'Das Spiel ist angehalten. Schließ es wieder an und drück eine Taste. Mit einem anderen Gamepad geht es auch: Taste drücken und einrichten.';
  lostDrop.textContent = `${who} fällt raus`;
}
function takeOver(index) { devices[lostAt].index = index; lostAt = -1; }
// Ein Spieler verlässt das lokale Spiel, die anderen spielen weiter. In der Auswahl ist seine Karte danach frei.
function dropLocal(i) {
  devices[i].away = true; lostAt = -1;
  // In der Bereit-Runde warten die Meldungen zum Raum noch: dazulegen, tickLocalReady zeigt sie dann alle
  if (!net.ready) state.events = [];
  removePlayer(state, i);
  if (!net.ready) { renderer.onEvents(state.events); audio.onEvents(state.events); }
  if (state.status !== 'playing') markOver();
}
function toLobby() {
  devices = devices.filter(d => !d.away);
  if (!devices.length) addDevice({ type: PHONE ? 'touch' : 'kb' }, []);
  mode = 'lobby';
}

function handleActs() {
  checkLost();
  const open = lostAt >= 0 || (!demo && !inSettings() && (mode === 'online' || mode === 'lobby') && (devices.length < MAX_PLAYERS || !!input.pads.setup));
  for (const a of input.pollActs(open)) {
    audio.unlock();
    if (input.pads.setup) { if (a.act === 'back') input.pads.cancel(); continue; }   // solange wartet die Auswahl
    if (lostAt >= 0 && a.dev.type === 'pad' && (a.act === 'join' || a.act === 'ready') && !devices.some(d => !d.away && keyOf(d) === keyOf(a.dev))) { takeOver(a.dev.index); continue; }
    if (a.dev.type === 'pad' && pointing()) {
      if (a.act === 'back') continue;                       // Select ist hier eine Taste wie jede andere
      const known = (mode !== 'lobby' && mode !== 'online') || devices.some(d => keyOf(d) === keyOf(a.dev));   // schon eingerichtet, aber nicht dabei: tritt bei
      if (a.act === 'join' && known) { cursor.click(a.dev); continue; }
    }
    menuAct(a);
  }
}
const pointing = () => !input.pads.setup && (mode !== 'game' || asking() || lostAt >= 0);   // die Gamepads haben gerade einen Zeiger
function menuAct(a) {
  if (inSettings()) return cfgAct(a.act);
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
  if (hit && hit.type === 'keys') return input.pads.restart(hit.dev.index);
  if (hit && hit.type === 'drop') return benchDevice(hit.dev, true);
  if (a.act === 'back' || diffAct(a, hit)) return;
  const slot = devices.findIndex(d => keyOf(d) === keyOf(a.dev));
  if (slot < 0) {
    if (devices.length < MAX_PLAYERS) addDevice(a.dev, devices.map(d => d.char));
    return;
  }
  const dev = devices[slot];
  if (a.act === 'ready') return;                           // gerade neu eingerichtet
  if (a.act === 'join' || (hit && hit.type === 'start')) startLocal();
  else if (a.act === 'left') cycleChar(dev, -1);
  else if (a.act === 'right') cycleChar(dev, 1);
  else if (hit && hit.type === 'char' && (hit.dev === dev || a.dev.type === 'pad')) cycleChar(hit.dev, hit.dir);   // der Zeiger der Gamepads gehört allen
}

function onlineAct(a) {
  if (a.act === 'back') return leaveOnline();
  if (a.act === 'up' || a.act === 'down') { if (isHost() && !net.busy) diffAct(a); return; }
  const dev = devices.find(d => keyOf(d) === keyOf(a.dev)), hit = a.act === 'tap' ? renderer.lobbyHit(a.x, a.y) : null;
  // Ein neues Gerät ist ein weiterer Spieler: mit einer Taste, mit Maus oder Finger über eine freie Karte
  if (!dev && net.status !== 'failed' && (a.act !== 'tap' || (hit && hit.type === 'free'))) {
    if (devices.length < MAX_PLAYERS) { addDevice(a.dev, roomSeats().map(s => s.char)); hello(); }
    return;
  }
  if (a.act === 'left' || a.act === 'right') { if (dev) { cycleChar(dev, a.act === 'left' ? -1 : 1); hello(); } }
  else if (a.act === 'join') { if (net.status === 'failed') enterRoom(); else if (net.busy) askJoin(); else if (isHost()) hostStart(); else toggleReady(); }
  else if (a.act === 'tap') {
    if (!hit) return;
    if (hit.type === 'aim') crosshair.turn(hit.dir);
    else if (hit.type === 'diff') diffAct(a, hit);
    else if (hit.type === 'start') hostStart();
    else if (hit.type === 'ready') toggleReady();
    else if (hit.type === 'retry') enterRoom();
    else if (hit.type === 'enter') askJoin();
    else if (hit.type === 'leave') leaveOnline();
    else if (hit.type === 'keys') input.pads.restart(hit.dev.index);
    else if (hit.type === 'drop' || hit.type === 'back') benchDevice(hit.dev, hit.type === 'drop');
    else if (hit.type === 'char') { cycleChar(hit.dev, hit.dir); hello(); }
  }
}

function gameAct(a) {
  if (asking()) return askAct(a.act);
  if (a.act === 'back') return askLeave();
  if (state.status === 'playing' || !overReady() || (a.act !== 'join' && a.act !== 'tap')) return;
  if (!net.role) { if (devices.some(d => keyOf(d) === keyOf(a.dev))) toLobby(); }
  else if (net.role === 'host') endNetGame('');
}

// Zurück zum Hauptmenü (Esc, Select am Gamepad, Knopf oben rechts): erst nachfragen. Ein lokales Spiel steht so lange still,
// online geht es weiter und die eigene Figur bleibt stehen. HTML statt Canvas, damit die Knöpfe auch ohne Mauszeiger-Umrechnung gehen.
// Der Host beendet die laufende Runde für alle: Alle landen wieder in der Auswahl desselben Raums und können neu starten
// Ein Mitspieler (Client) kommt in die Online-Auswahl des Raums zurück; die anderen spielen weiter. Den Raum verlässt er dort erst mit
// „Zum Hauptmenü“ (also noch einmal bestätigt); bis dahin kann er auch wieder einsteigen.
const toMenu = () => {
  if (net.role === 'host' && state.status === 'playing' && net.members.length > 1) endNetGame('Runde beendet. Alle sind wieder im Raum und können neu starten.', true);
  else if (net.role === 'client') quitNetGame();
  else if (net.role) leaveOnline(); else { net.ready = null; toLobby(); }
};
function quitNetGame() {
  if (net.c && net.gameHost) net.c.send({ t: 'quit' }, net.gameHost);   // der Host nimmt meine Figuren heraus
  net.role = null; state = null; net.ready = null; net.busy = true; net.open = false; net.rejoin = false; net.joinAt = 0;
  net.note = 'Du hast die Runde verlassen, die anderen spielen weiter. Du kannst wieder einsteigen oder mit „Zum Hauptmenü“ den Raum verlassen.';
  for (const d of devices) d.ready = false;
  mode = 'online';
  hello();                                                  // der Host antwortet mit „busy“: was läuft und was frei ist
}
function askLeave() {
  if (state.status !== 'playing') return toMenu();          // nach dem Ende gibt es nichts zu verlieren
  const others = net.role && net.members.length > 1, end = others && net.role === 'host';
  // Mit anderen online geht es nur zurück in die Auswahl des Raums, also nicht „Hauptmenü“ versprechen
  askBox.querySelector('h2').textContent = end ? 'Runde für alle beenden?' : others ? 'Runde verlassen?' : 'Zurück zum Hauptmenü?';
  menuBtn.textContent = end ? 'Runde beenden' : others ? 'Runde verlassen' : 'Zum Hauptmenü';
  askBox.querySelector('p').textContent = end ? 'Du bist Host. Gehst du, endet die Runde für alle, und alle kommen zurück in die Auswahl dieses Raums.'
    : others ? 'Das Spiel läuft weiter. Gehst du, spielen die anderen ohne dich, und du kommst zurück in die Auswahl dieses Raums.'
    : net.role ? 'Das Spiel läuft weiter. Gehst du, ist dieser Lauf vorbei.' : 'Das Spiel ist angehalten. Gehst du, ist dieser Lauf vorbei.';
  askBox.hidden = false; askAt = performance.now();
  stayBtn.focus();
}
function askAct(act) {
  if (act === 'left' || act === 'up') stayBtn.focus();
  else if (act === 'right') menuBtn.focus();
  else if (act === 'down') ask64.focus();
  else if (act === 'join') ([menuBtn, ask64].find(b => b === document.activeElement) || stayBtn).click();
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

// Wie die Leitungen zu den Mitspielern laufen – nur in der Online-Auswahl, im Spiel stört es
function connLabel() {
  const w = net.c && net.me ? net.c.ways() : { way: '' };
  if (!w.way) return '';
  if (w.way !== 'mixed') return 'Verbindung: ' + { lan: 'WLAN (direkt)', internet: 'Internet (direkt)', relay: 'Internet (über den Server)' }[w.way];
  const parts = { lan: 'WLAN', internet: 'Internet direkt', relay: 'über den Server' };
  return 'Verbindung: gemischt – ' + Object.keys(parts).filter(k => w[k]).map(k => `${w[k]} ${parts[k]}`).join(', ');
}
// ?netinfo=1: unter der Verbindung je Mitspieler, welchen Weg die Leitung nimmt und warum (zur Fehlersuche)
const NETINFO = params.get('netinfo') === '1';
let netDiag = [], netDiagAt = 0;
const kinds = o => Object.entries(o || {}).filter(([k]) => k !== 'mdns').map(([k, n]) => `${k} ${n}${k === 'host' && o.mdns ? ` (.local ${o.mdns})` : ''}`).join(', ') || 'keine';
const way = s => (s ? `${s.type}/${s.protocol}` : '?');
function pollNetDiag() {
  const now = performance.now();
  if (!NETINFO || !net.c || !net.me || now - netDiagAt < 1000) return;
  netDiagAt = now;
  const peers = net.members.map(m => m.peer).filter(p => p && p !== net.me);
  Promise.all(peers.map(p => net.c.info(p).then(i => [p, i]))).then(list => {
    netDiag = list.flatMap(([p, i]) => [
      `Partner ${p}: ${i.state}${i.lan ? ' (WLAN)' : ''} · ICE ${i.ice || '?'}${i.pair ? ` · Weg ${way(i.pair.local)} → ${way(i.pair.remote)}${i.pair.rtt != null ? ` · ${Math.round(i.pair.rtt * 1000)} ms` : ''}` : ''}${i.why ? ` · zurück auf Server: ${i.why}` : ''}`,
      `eigene: ${kinds(i.mine)} · fremde: ${kinds(i.theirs)}`,
    ]);
  }, () => {});
}
function lobbyUi() {
  pollNetDiag();
  const touch = input.touch;
  if (mode === 'lobby') {
    const cards = [0, 1, 2, 3].map(i => (devices[i] ? { char: devices[i].char, label: deviceLabel(devices[i]), pad: devices[i].type === 'pad', editable: true, dev: devices[i], drop: devices.length > 1 && devices[i].type !== 'touch' } : null));
    const solo = PHONE && devices.length === 1 && devices[0].type === 'touch' && !padsThere();   // am Handy nur eine große Karte, bis ein Gamepad da ist
    return {
      touch, cards, solo, subtitle: SUBTITLE, status: notice, aims: aims(), diff: { at: diff, couch, editable: true },
      freeHint: devices.length ? 'Gamepad: eine Taste drücken' : touch.enabled ? 'Tippen zum Mitspielen' : 'Enter · Klick · Gamepad-Taste',
      buttons: [...(devices.length ? [{ id: 'start', label: 'Starten\n(Lokal)', primary: true, big: true, color: '#9be564' }] : []), { id: 'online', label: 'Online\n(Mehrspieler)', color: '#5bc0ff' }, { id: 'book', label: 'Lexikon', color: '#ff8a5b' }],
      hint: !devices.length ? (touch.enabled ? 'Zusammen an einem Gerät oder online mit anderen' : 'Zusammen an einem Gerät: Enter, Klick oder eine Taste am Gamepad · Online: Taste M · Lexikon: Taste L')
        : touch.enabled ? 'Auf deine Karte tippen: Charakter wechseln'
        : devices.some(d => d.type === 'pad') ? 'Gamepad: Stick bewegt den Zeiger, jede Taste klickt · Steuerkreuz: ◄ ► Charakter, ▲ ▼ Schwierigkeit · weitere Gamepads: eine Taste drücken'
        : '◄ ► wechselt den Charakter · ▲ ▼ die Schwierigkeit · Enter startet · Gamepads: eine Taste drücken',
    };
  }
  const seats = net.me ? roomSeats() : [], players = playing(seats), several = devices.length > 1;
  const last = isHost() && players.filter(s => s.peer === net.me).length < 2;   // der Host muss mit einem Spieler dabei bleiben
  const clash = clashes(seats), mineClash = net.me && myClash();
  const card = s => {
    const dev = s.peer === net.me ? devices.find(d => d.id === s.id) : null, me = !!dev;
    return { char: s.char, me, ready: s.peer === net.hostPeer || !net.me || !net.members.length || net.busy ? undefined : !!s.ready, tag: several ? 'HIER' : 'DU', host: s.peer === net.hostPeer && players.find(o => o.peer === s.peer) === s, editable: me, dev, drop: me && !last && dev.type !== 'touch', out: s.out, clash: clash[seats.indexOf(s)], pad: me && dev.type === 'pad', label: me ? deviceLabel(dev) : 'Mitspieler' };
  };
  const cards = [0, 1, 2, 3].map(i => (players[i] ? card(players[i]) : null));
  const extra = benched(seats).map(card).sort((a, b) => b.me - a.me), active = devices.some(d => !d.out);   // nicht dabei: eigene zuerst
  const joined = !!net.me && net.members.length > 0;
  const inRoom = players.some(s => s.peer === net.me);
  const myReady = devices.filter(d => !d.out).every(d => d.ready);
  const waited = performance.now() - net.since;
  const status = net.status === 'failed' ? (net.rejoin ? 'Die Verbindung ist weg und kam nicht wieder.' : 'Der Mehrspieler-Server ist nicht erreichbar.')
    : net.rejoin && !net.me ? 'Verbindung kurz weg – verbinde neu …'
    : !net.me && waited > CONNECT_SLOW ? 'Der Server wacht wohl gerade erst auf … Du kannst weiter warten oder zurück ins Hauptmenü.'
    : net.status === 'connect' ? 'Verbinde mit dem Server …'
    : net.status === 'keys' ? 'Verschlüssele …'
    : net.status === 'enter' ? 'Betrete den Raum …'
    : net.status === 'proof' ? 'Eröffne einen neuen Raum …'
    : !joined ? 'Betrete den Raum …'
    : mineClash && !net.busy ? 'Charakter schon in Benutzung – wähl einen anderen. Wer zuerst da war, behält ihn.'
    : net.busy && net.open && active && mineClash ? 'Charakter schon in Benutzung – wähl einen anderen, dann kannst du einsteigen.'
    : net.busy && net.open && active && net.joinAt ? 'Du steigst ein – der Host nimmt dich gleich auf …'
    : net.busy && net.open && active ? 'Es läuft gerade eine Runde. Steig ein: Im nächsten Raum bist du dabei.'
    : net.busy && !active ? 'Es läuft gerade eine Runde. Mit + meldest du dich wieder an.'
    : net.busy ? 'Es läuft gerade eine Runde mit 4 Spielern. Wird ein Platz frei, kannst du einsteigen.'
    : !active ? 'Du spielst gerade nicht mit. Mit + stellst du dich wieder an.'
    : !inRoom ? 'Alle 4 Plätze sind besetzt. Du rückst nach, sobald einer frei wird.'
    : net.note ? net.note
    : isHost() ? (players.length < 2 ? 'Du bist der Host. Warte auf Mitspieler – oder starte allein.' : allReady(players) ? 'Alle sind bereit: Du startest das Spiel.' : `Warte, bis alle bereit sind (${othersReady(players)}/${players.filter(s => s.peer !== net.me).length}) …`)
    : inRoom && !myReady ? 'Wähl deinen Charakter und drück „Bereit“.'
    : 'Du bist bereit. Warte, bis der Host startet …';
  const wait = net.status !== 'failed' && !joined ? net.since : net.joinAt && net.busy && net.open ? net.joinAt : null;
  return {
    progress: wait ? { sec: (performance.now() - wait) / 1000, max: (net.rejoin && !net.me ? RECONNECT_GIVE_UP : JOIN_MAX) / 1000 } : null,
    touch, cards, extra, aims: aims(), diff: joined ? { at: isHost() && !net.busy ? diff : net.diff, couch: isHost() && !net.busy ? couch : net.couch, editable: isHost() && !net.busy, host: !isHost() || net.busy } : null, subtitle: 'Mehrspieler online: Wer zuerst im Raum ist, ist der Host und startet das Spiel.', status,
    freeHint: !joined ? '' : touch.enabled ? 'wartet auf Mitspieler' : 'online · Gamepad-Taste',
    buttons: [...(joined && isHost() && !net.busy ? [allReady(players) ? { id: 'start', label: `Start (${players.length} Spieler)`, primary: true, color: '#9be564' } : { id: 'start', label: `Start (${players.length} Spieler)`, off: true }] : []),   // grau, bis alle bereit sind
      ...(joined && !isHost() && !net.busy && inRoom ? [myReady || !mineClash ? { id: 'ready', label: myReady ? 'Doch nicht bereit' : 'Bereit', primary: !myReady, color: '#9be564' } : { id: 'ready', label: 'Bereit', off: true }] : []),
      ...(joined && net.busy && net.open && active && !mineClash ? [{ id: 'enter', label: 'Einsteigen', primary: true, color: '#9be564' }] : []),
      ...(net.status === 'failed' ? [{ id: 'retry', label: 'Erneut versuchen', primary: true }] : []),
      { id: 'leave', label: 'Zum Hauptmenü' }],
    conn: [connLabel(), ...(NETINFO ? netDiag : [])].filter(Boolean),
    hint: net.status === 'failed' ? (touch.enabled ? '' : 'Enter versucht es noch einmal · Esc führt zurück ins Hauptmenü')
      : !joined ? (touch.enabled ? '' : 'Esc führt zurück ins Hauptmenü')
      : touch.enabled ? 'Auf deine Karte tippen: Charakter wechseln' : (isHost() ? '◄ ► wechselt den Charakter · ▲ ▼ die Schwierigkeit · Esc führt zurück ins Hauptmenü' : '◄ ► wechselt den Charakter · Esc führt zurück ins Hauptmenü'),
  };
}

function gameUi() {
  if (!net.role) {
    const kinds = new Set(devices.map(d => d.type));
    return { devices, touch: input.touch, over: overNow(), ready: net.ready && { pids: net.ready.pids, hold: net.ready.hold / HOLD_TICKS, sent: false, room: net.ready.room, fs: !net.ready.room && canFullscreen(), device: kinds.size > 1 ? 'mix' : devices[0].type } };
  }
  const map = [], r = net.ready, kinds = new Set(net.mine.map(m => m.dev.type));
  for (const m of net.mine) map[m.pid] = m.dev;
  return {
    devices: map, touch: input.touch, locals: net.mine.map(m => m.pid),
    ready: r && { pids: [...new Set([...r.pids, ...r.done])], hold: r.hold / HOLD_TICKS, sent: net.mine.every(m => r.done.includes(m.pid)), room: r.room, fs: !r.room && canFullscreen(), device: kinds.size > 1 ? 'mix' : net.mine[0].dev.type },
    over: { ...overNow(), ...(net.role !== 'host' && { wait: 'Warte auf den Host …' }) },
  };
}

// ---------------------------------------------------------------- Prüf-Parameter

// ?demo=1: ein Bot spielt. ?ff=N spult N Ticks vor, ?char=flitzi wählt die Figur, ?floor=2 die Start-Ebene.
// ?mp=1: geht sofort in den Mehrspieler-Raum, mit &hier=2 gleich mit so vielen Spielern an diesem Browser; ?autostart=N: der Host startet, sobald N Spieler im Raum sind.
if (params.has('mp')) {
  const char = CHARACTERS[params.get('char')] ? params.get('char') : CHAR_IDS[0];
  devices = [{ type: PHONE ? 'touch' : 'kb', char }];
  for (let i = 1; i < Math.min(MAX_PLAYERS, Number(params.get('hier')) || 1); i++) devices.push({ type: 'pad', index: i - 1, char: freeChar(char, devices.map(d => d.char)) });
  goOnline(devices[0]);
} else if (demo) {
  const char = CHARACTERS[params.get('char')] ? params.get('char') : 'polster';
  devices = [{ type: PHONE ? 'touch' : 'kb', char }];
  startLocal();
  for (let i = Number(params.get('ff')) || 0; i > 0 && state.status === 'playing'; i--) {
    step(state, state.players.map(p => botInput(state, p)));
    if (i === 90) renderer.reset();            // nur die Effekte der letzten 1,5 s zeigen
    if (i < 90) renderer.onEvents(state.events);
  }
  // ?win=1: danach durch die letzte Tür, zeigt den Siegbildschirm
  if (params.has('win') && state.status === 'playing') { state.room.cleared = true; state.room.next = 'win'; state.players.forEach(p => { p.y = 0; }); step(state, []); }
  if (params.has('over') && state.status === 'playing') { state.players.forEach(p => { p.alive = false; p.hp = 0; }); lastUp = [0]; endRun(state, 'gameover'); markOver(); }   // ?over=1: Game Over mit Kreisblende und seiner Musik
}
// ?start=2: startet sofort ein lokales Spiel mit so vielen Plätzen, ohne Bot – zeigt die Bereit-Runde
if (params.has('start') && !demo && !params.has('mp')) {
  const n = Math.max(1, Math.min(MAX_PLAYERS, Number(params.get('start')) || 1));
  devices = Array.from({ length: n }, (_, i) => (i ? { type: 'pad', index: i - 1, char: CHAR_IDS[i % CHAR_IDS.length] } : { type: PHONE ? 'touch' : 'kb', char: CHAR_IDS[0] }));
  startLocal();
}
// ?lobby=3 füllt drei Plätze vor (nur zum Prüfen der Auswahl-Ansicht)
// Der erste Platz (Tastatur oder Touch) ist schon vorausgewählt; dazu kommen Gamepads mit den nächsten Charakteren.
if (params.has('lobby')) {
  devices.length = 0;
  for (let i = 0; i < Math.min(MAX_PLAYERS, Number(params.get('lobby')) || 1); i++)
    devices.push(i === 0 ? { type: PHONE ? 'touch' : 'kb', char: CHAR_IDS[0] } : { type: 'pad', index: i - 1, char: CHAR_IDS[i] });
}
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
  if (autostart && mode === 'online' && isHost() && playing(net.seats).length >= autostart) hostStart();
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
  fsReady.style.left = b.x + 'px'; fsReady.style.top = b.y + 'px'; fsReady.style.height = b.h + 'px'; fsReady.style.fontSize = Math.max(15, b.h * 0.385) + 'px';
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
  const step = s.steps[s.step], seats = mode === 'online' ? roomSeats() : devices, slot = devices.findIndex(d => d.type === 'pad' && d.index === s.index);
  const again = input.pads.all().includes(s.index), at = slot < 0 ? seats.length : mode === 'online' ? seats.findIndex(o => o.peer === net.me && o.id === devices[slot].id) : slot, n = at < MAX_PLAYERS ? at + 1 : 0;
  padBox.querySelector('h2').textContent = `${again ? 'Tasten neu belegen' : 'Gamepad gefunden'}${n > 0 ? ` für Spieler ${n}` : ''}`;
  padBox.querySelector('b').textContent = step.ask;
  const hot = document.createElement('strong');
  hot.textContent = step.hot || '';
  padBox.querySelector('p').replaceChildren(...(s.note ? [s.note] : [hot, step.info]));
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
  const zoom = b.z > 1 ? `scale(${b.z.toFixed(3)})` : '';   // großes Fenster: mit dem Menü vergrößert, von oben links aus
  if (couchBtn.style.transform !== zoom) { couchBtn.style.transform = zoom; couchBtn.style.transformOrigin = '0 0'; }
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
  fpsBox.textContent = mode === 'book' || !showFps ? '' : Math.round(fpsFrames * 1000 / (now - fpsFrom)) + ' FPS';
  fpsFrom = now; fpsFrames = 0;
}

const musicState = () => (mode === 'game' && !net.ready ? (irisLeft() ? null : state) : 'menu');

let drawnAt = performance.now();
function frame(now) {
  requestAnimationFrame(frame);                             // zuerst: Ein Fehler in einem Bild hält das Spiel sonst für immer an
  countFrame(now);
  advance(now);
  if (mode === 'game') renderer.draw(state, { ...gameUi(), aimImage: aims().image });
  else if (mode === 'book') lexikon.update(now);
  else { const ui = lobbyUi(); renderer.drawLobby(ui); placeCouch(ui.diff); }
  showPad();
  cursor.update(now - drawnAt, pointing(), mode === 'book' && lexikon.reading); drawnAt = now;
  music.update(musicState());
  if (!couchBtn.hidden && mode !== 'lobby' && mode !== 'online') couchBtn.hidden = true;
  placeFsReady(mode === 'game' && net.ready && !net.ready.room && canFullscreen());
  const menu = mode === 'lobby' || mode === 'online';
  if (git.hidden === menu) git.hidden = cfgBtn.hidden = !menu;
  const mini = mode === 'game';                             // im Spiel klein in der Reihe der Knöpfe oben rechts
  if (c64.hidden !== (!menu && !mini)) c64.hidden = !menu && !mini;
  if (c64.classList.contains('mini') !== mini) { c64.classList.toggle('mini', mini); c64.textContent = mini ? 'C64' : 'C64 Modus'; if (mini) { c64.classList.remove('mid'); c64.style.top = ''; } }
  if (!menu && inSettings()) closeSettings();
  const c64Y = renderer.view.c64Y, c64Top = c64Y == null ? '' : c64Y + 'px';
  if (menu && c64.style.top !== c64Top) { c64.style.top = c64Top; c64.classList.toggle('mid', !!c64Top); }
  if (quit.hidden !== (mode !== 'game')) quit.hidden = mode !== 'game';
  if (mode !== 'game' && asking()) closeAsk();              // die Runde endete, während die Abfrage offen war
}
requestAnimationFrame(frame);
watchUpdates(() => mode === 'lobby' && !asking() && !inSettings() && padBox.hidden);   // neue Version: im Hauptmenü neu laden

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
