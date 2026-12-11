// Verbindet Eingabe -> Simulation -> Darstellung. Feste 60 Ticks/s, Rendern so oft wie möglich.
import { createGame, step } from '../sim/game.js';
import { botInput } from '../sim/bot.js';
import { TICK_RATE } from '../sim/data.js';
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

let mode = 'lobby';          // 'lobby' | 'game'
let devices = [];            // devices[i] steuert players[i]
let state = null;
const keyOf = d => d.type + (d.index ?? '');

function startGame() {
  const seed = params.has('seed') ? Number(params.get('seed')) : (Date.now() & 0x7fffffff);
  state = createGame({ seed, players: devices.length });
  renderer.reset();
  renderer.onEvents(state.events);
  mode = 'game';
}

function handleJoins() {
  for (const d of input.pollJoins()) {
    audio.unlock();
    if (mode === 'lobby') {
      const known = devices.some(x => keyOf(x) === keyOf(d));
      if (!known && devices.length < MAX_PLAYERS) {
        devices.push(d);
        if (d.type === 'touch') startGame();   // am Handy sofort los
      } else if (known) startGame();
    } else if (state.status === 'gameover' && renderer.now() - overAt > 1200 && devices.some(x => keyOf(x) === keyOf(d))) {
      startGame();
    }
  }
}

// Demo: ein Bot spielt. ?ff=N spult N Ticks vor (praktisch für Screenshots und Fehlersuche).
if (demo) {
  devices = [{ type: params.has('touch') ? 'touch' : 'kb' }];
  startGame();
  for (let i = Number(params.get('ff')) || 0; i > 0 && state.status === 'playing'; i--) {
    step(state, state.players.map(p => botInput(state, p)));
    if (i < 90) renderer.onEvents(state.events);
  }
}

const STEP = 1000 / TICK_RATE;
let last = performance.now(), acc = 0, overAt = 0;
function frame(now) {
  acc += Math.min(now - last, 100);
  last = now;
  handleJoins();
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
