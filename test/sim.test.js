import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, step, playerStats, findInteractable } from '../src/sim/game.js';
import { botInput } from '../src/sim/bot.js';
import { ARTIFACTS, T, FLOOR_PLAN } from '../src/sim/data.js';

function run(seed, ticks, players = 1) {
  const s = createGame({ seed, players });
  for (let i = 0; i < ticks; i++) step(s, s.players.map(p => botInput(s, p)));
  return s;
}

test('gleicher Seed + gleiche Eingaben = gleicher Zustand', () => {
  assert.equal(JSON.stringify(run(42, 3000, 2)), JSON.stringify(run(42, 3000, 2)));
  assert.notEqual(JSON.stringify(run(42, 600)), JSON.stringify(run(43, 600)));
});

test('Zustand ist reines JSON (Snapshot kann weitergespielt werden)', () => {
  const a = run(7, 500);
  const b = JSON.parse(JSON.stringify(a));
  for (let i = 0; i < 500; i++) { step(a, [botInput(a, a.players[0])]); step(b, [botInput(b, b.players[0])]); }
  assert.equal(JSON.stringify(a), JSON.stringify(b));
});

test('Bot-Läufe über viele Seeds stürzen nicht ab und kommen voran', () => {
  let rooms = 0;
  for (let seed = 1; seed <= 25; seed++) {
    const s = run(seed, 60 * 90);
    rooms += s.stats.rooms;
    for (const p of s.players) assert.ok(Number.isFinite(p.x) && Number.isFinite(p.y));
  }
  assert.ok(rooms > 25, `nur ${rooms} Räume geschafft`);
});

test('Raum leer -> Tür offen -> nächster Raum', () => {
  const s = createGame({ seed: 3 });
  assert.equal(s.room.tiles[14], T.DOOR);
  s.enemies = [];
  step(s, [{}]);
  assert.ok(s.room.cleared);
  assert.equal(s.room.tiles[14], T.DOOR_OPEN);
  for (let i = 0; i < 600 && s.roomIndex === 0; i++) step(s, [botInput(s, s.players[0])]);
  assert.equal(s.roomIndex, 1);
});

test('Artefakt schwächt, Händler kauft es ab', () => {
  const s = createGame({ seed: 5 });
  const p = s.players[0];
  s.enemies = [];
  s.pickups.push({ id: 999, kind: 'artifact', ref: 'lead', x: p.x, y: p.y, vx: 0, vy: 0 });
  assert.equal(findInteractable(s, p).ref.id, 999);
  step(s, [{ interact: true }]);
  assert.deepEqual(p.artifacts, ['lead']);
  assert.equal(playerStats(p).speed, 0.75);
  step(s, [{}]);
  s.props.push({ id: 1000, kind: 'merchant', x: p.x, y: p.y });
  step(s, [{ interact: true }]);
  assert.deepEqual(p.artifacts, []);
  assert.equal(p.coins, ARTIFACTS.lead.value);
  assert.equal(playerStats(p).speed, 1);
});

test('erster Raum liefert garantiert Artefakt und Schlüssel, Raum 3 ist der Shop', () => {
  const s = createGame({ seed: 11 });
  const seen = new Set();
  for (const e of [...s.enemies]) { e.spawnT = 0; e.hp = 0.1; }
  // alle Gegner per Explosion-freiem Weg töten: Schaden über Geschosse des Spielers simulieren
  for (let i = 0; i < 4000 && !s.room.cleared; i++) {
    step(s, [botInput(s, s.players[0])]);
    for (const pk of s.pickups) seen.add(pk.kind);
    for (const ev of s.events) if (ev.t === 'pickup') seen.add(ev.kind);
  }
  assert.ok(s.room.cleared);
  assert.ok(seen.has('artifact') && seen.has('key'), [...seen].join(','));
  assert.equal(FLOOR_PLAN[2], 'shop');
});
