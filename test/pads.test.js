import test from 'node:test';
import assert from 'node:assert/strict';
import { createPads, cross } from '../src/client/pads.js';

// Einfaches USB-Gamepad: rechter Stick auf Achse 2 und 5, Steuerkreuz auf Achse 9, kein „standard“
const cheap = (index = 0) => ({ index, id: 'USB', mapping: '', axes: [0, 0, 0, 0, 0, 0, 0, 0, 0, 1.2857], buttons: Array.from({ length: 12 }, () => ({ pressed: false })) });
const setups = (gp, pads) => {
  let t = 0;
  const poll = () => pads.poll(true, t += 16), tap = i => { gp.buttons[i].pressed = true; const a = poll(); gp.buttons[i].pressed = false; return [...a, ...poll()]; };
  return { poll, tap, wait: ms => { t += ms; } };
};

test('Gamepad: erster Druck öffnet die Einrichtung, danach gelten genau die gewählten Tasten', () => {
  const gp = cheap(), pads = createPads(() => [gp]), { poll, tap } = setups(gp, pads);
  assert.deepEqual(tap(6), []); assert.equal(pads.setup.step, 0, 'der erste Druck zählt noch nicht als Belegung');
  tap(5); assert.equal(pads.setup.step, 1);
  tap(5); assert.equal(pads.setup.step, 1); assert.match(pads.setup.note, /schon „Schießen“/);
  tap(3); tap(1); assert.equal(pads.setup.step, 3);
  gp.axes[0] = 1; poll(); assert.equal(pads.setup.step, 3, 'der linke Stick zählt nicht');
  gp.axes[0] = 0; gp.axes[2] = 1; poll(); assert.equal(pads.setup.step, 4);
  poll(); assert.equal(pads.setup.step, 4);
  gp.axes[2] = 0; gp.axes[5] = 1; assert.deepEqual(poll(), [{ dev: { type: 'pad', index: 0 }, act: 'ready' }]);
  gp.axes[5] = 0; assert.equal(pads.setup, null);
  assert.deepEqual(tap(1).map(a => a.act), ['join']); assert.deepEqual([...tap(3), ...tap(0)].map(a => a.act), ['join', 'join'], 'im Menü klickt jede Taste');

  pads.restart(0); assert.equal(pads.setup.step, 0, 'neu belegen'); tap(7); pads.cancel(); assert.deepEqual(pads.all(), [0], 'abgebrochen: alte Belegung bleibt');

  const use = enemies => { const inp = { aim: 0 }; pads.sample(0, inp, enemies); return inp; };
  gp.axes[5] = -1; assert.equal(use(false).aim, -Math.PI / 2); assert.equal(use(false).fire, false, 'Zielen allein schießt nicht'); gp.axes[5] = 0;
  assert.equal(use(false).fire, false); assert.equal(use(true).fire, true, 'von selbst, sobald Gegner da sind');
  gp.buttons[5].pressed = true; assert.equal(use(true).fire, false, 'gehalten: hört auf'); assert.equal(use(false).fire, true, 'ohne Gegner: schießt'); gp.buttons[5].pressed = false;
  assert.equal(use(true).fire, true, 'losgelassen: wieder von selbst');
  gp.buttons[3].pressed = true; assert.deepEqual([use(true).dash, use(true).interact, pads.holding(0)], [true, false, true]); gp.buttons[3].pressed = false;
  gp.axes[9] = -1 + 2 * 2 / 7; assert.deepEqual([use(true).mx, use(true).my], [1, 0], 'Steuerkreuz nach rechts läuft');
});

test('Gamepad: zwei gleiche Geräte bekommen eigene Belegungen, eines nach dem anderen', () => {
  const a = cheap(0), b = cheap(1), pads = createPads(() => [a, b]), A = setups(a, pads), B = setups(b, pads);
  A.tap(0); B.tap(0); assert.equal(pads.setup.index, 0, 'das zweite wartet');
  for (const i of [0, 1, 2]) A.tap(i);
  a.buttons[7].pressed = true; A.poll(); A.wait(1100); assert.equal(A.poll()[0].act, 'ready', 'ohne zweiten Stick: Taste halten'); a.buttons[7].pressed = false; A.poll();
  const inp = { aim: 0 }; a.axes[1] = 1; pads.sample(0, inp, true); assert.equal(inp.aim, Math.PI / 2, 'zielt in Laufrichtung'); a.axes[1] = 0;
  B.tap(4); assert.equal(pads.setup.index, 1);
  B.tap(4); B.tap(5); B.tap(6); b.axes[3] = -1; B.poll(); b.axes[3] = 0; b.axes[2] = 1; assert.equal(B.poll()[0].act, 'ready'); b.axes[2] = 0; B.poll();
  assert.deepEqual(B.tap(6).map(x => [x.dev.index, x.act]), [[1, 'join']]); assert.deepEqual(A.tap(6).map(x => [x.dev.index, x.act]), [[0, 'join']]);
  b.axes[3] = -1; pads.sample(1, inp, false); assert.equal(inp.aim, 0, 'umgekehrte Achse');
});

test('Gamepad weg und wieder da: eine Taste holt es zurück, auch unter anderer Nummer', () => {
  const gp = cheap(0); let here = [gp]; const pads = createPads(() => here), { poll, tap } = setups(gp, pads);
  assert.equal(pads.missing(0), false, 'nie eingerichtet: fehlt nicht');
  for (const i of [0, 1, 2, 3]) tap(i);
  gp.axes[2] = 1; poll(); gp.axes[2] = 0; gp.axes[5] = 1; poll(); gp.axes[5] = 0; poll();
  assert.equal(pads.missing(0), false);
  here = [null]; assert.equal(pads.missing(0), true); assert.equal(pads.back(0), -1);
  here = [gp]; assert.equal(pads.back(0), -1, 'erst eine Taste'); gp.buttons[1].pressed = true; assert.equal(pads.back(0), 0); gp.buttons[1].pressed = false;
  const other = { ...cheap(2) }; here = [null, null, other]; assert.equal(pads.missing(0), true);
  other.buttons[3].pressed = true; assert.equal(pads.back(0), 2); assert.deepEqual(pads.all(), [2]); assert.equal(pads.missing(2), false);
  assert.deepEqual(pads.poll(true, 9999), [], 'der Druck löst nichts weiter aus');
});

test('Gamepad: bekannte Belegung fragt den Stick nicht ab; Abziehen bricht ab; gesperrt öffnet sich nichts', () => {
  const gp = { ...cheap(), mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false })) };
  let here = [gp]; const pads = createPads(() => here), { poll, tap } = setups(gp, pads);
  gp.buttons[0].pressed = true; pads.poll(false, 0); assert.equal(pads.setup, null); gp.buttons[0].pressed = false; poll();
  tap(0); assert.equal(pads.setup.steps.length, 3); here = []; poll(); assert.equal(pads.setup, null);
  here = [gp]; tap(0); tap(7); tap(0);
  gp.buttons[2].pressed = true; assert.deepEqual(poll().map(a => a.act), ['ready']); assert.deepEqual(poll(), [], 'die letzte Taste startet nicht gleich das Spiel');
  gp.buttons[2].pressed = false; poll(); gp.buttons[14].pressed = true; assert.deepEqual(poll().map(a => a.act), ['left']); assert.deepEqual(cross(gp), { x: -1, y: 0 });
});
