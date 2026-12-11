// Verbindet Eingabe -> Simulation -> Darstellung. Feste 60 Ticks/s, Rendern so oft wie möglich.
import { createGame, step } from '../sim/game.js';
import { botInput } from '../sim/bot.js';
import { TICK_RATE, CHARACTERS } from '../sim/data.js';
import { createInput } from './input.js';
import { createRenderer } from './render.js';
import { createAudio } from './audio.js';

const params = new URLSearchParams(location.search);
const canvas = document.getElementById('game');
const input = createInput(canvas, { forceTouch: params.has('touch') });
const renderer = createRenderer(canvas);
const audio = createAudio();
const demo = params.has('demo');
const MAX_PLAYERS = 4;
const CHAR_IDS = Object.keys(CHARACTERS);

let mode = 'lobby';          // 'lobby' | 'game'
let devices = [];            // devices[i] steuert players[i]; jedes Gerät merkt sich seine Figur (char)
let state = null;
let overAt = 0;
const keyOf = d => d.type + (d.index ?? '');

function startGame() {
  const seed = params.has('seed') ? Number(params.get('seed')) : (Date.now() & 0x7fffffff);
  state = createGame({ seed, chars: devices.map(d => d.char), floor: Number(params.get('floor')) || 1 });
  renderer.reset();
  renderer.onEvents(state.events);
  mode = 'game';
}

function cycleChar(dev, dir) {
  const i = CHAR_IDS.indexOf(dev.char);
  dev.char = CHAR_IDS[(i + dir + CHAR_IDS.length) % CHAR_IDS.length];
}

// Menü-Aktionen aller Geräte: beitreten, Figur wählen, starten
function handleActs() {
  for (const a of input.pollActs()) {
    audio.unlock();
    const slot = devices.findIndex(d => keyOf(d) === keyOf(a.dev));
    if (mode === 'lobby') {
      if (slot < 0) {
        if (devices.length < MAX_PLAYERS) devices.push({ ...a.dev, char: CHAR_IDS[devices.length % CHAR_IDS.length] });
        continue;
      }
      const dev = devices[slot];
      if (a.act === 'join') startGame();
      else if (a.act === 'left') cycleChar(dev, -1);
      else if (a.act === 'right') cycleChar(dev, 1);
      else if (a.act === 'tap') {
        const hit = renderer.lobbyHit(a.x, a.y);
        if (hit && hit.type === 'start') startGame();
        else if (hit && hit.type === 'char' && hit.slot === slot) cycleChar(dev, hit.dir);
      }
    } else if (state.status === 'gameover' && slot >= 0 && (a.act === 'join' || a.act === 'tap') && renderer.now() - overAt > 1200) {
      mode = 'lobby';         // nach der Runde zurück zur Auswahl
    }
  }
}

// Demo: ein Bot spielt. ?ff=N spult N Ticks vor (praktisch für Screenshots und Fehlersuche),
// ?char=flitzi wählt die Figur, ?floor=2 die Start-Ebene.
if (demo) {
  const char = CHARACTERS[params.get('char')] ? params.get('char') : 'polster';
  devices = [{ type: params.has('touch') ? 'touch' : 'kb', char }];
  startGame();
  for (let i = Number(params.get('ff')) || 0; i > 0 && state.status === 'playing'; i--) {
    step(state, state.players.map(p => botInput(state, p)));
    if (i === 90) renderer.reset();            // nur die Effekte der letzten 1,5 s zeigen
    if (i < 90) renderer.onEvents(state.events);
  }
}
// ?lobby=3 füllt drei Plätze vor (nur zum Prüfen der Auswahl-Ansicht)
if (params.has('lobby'))
  for (let i = 0; i < Math.min(MAX_PLAYERS, Number(params.get('lobby')) || 1); i++)
    devices.push(i === 0 ? { type: params.has('touch') ? 'touch' : 'kb', char: CHAR_IDS[0] } : { type: 'pad', index: i - 1, char: CHAR_IDS[i] });

const STEP = 1000 / TICK_RATE;
let last = performance.now(), acc = 0;
function frame(now) {
  acc += Math.min(now - last, 100);
  last = now;
  handleActs();
  while (acc >= STEP) {
    acc -= STEP;
    if (mode !== 'game') continue;
    const inputs = state.players.map((p, i) =>
      demo ? botInput(state, p) : input.sample(devices[i], p, renderer.screenToWorld));
    step(state, inputs);
    renderer.onEvents(state.events);
    audio.onEvents(state.events);
    if (state.events.some(e => e.t === 'gameover')) overAt = renderer.now();
  }
  if (mode === 'game') renderer.draw(state, { devices, touch: input.touch });
  else renderer.drawLobby({ devices, touch: input.touch });
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
