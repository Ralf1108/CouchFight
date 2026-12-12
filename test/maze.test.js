// Labyrinth: Erzeugung, Nachschub, Herzen, Ausgang, Netz
import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, step } from '../src/sim/game.js';
import { botInput } from '../src/sim/bot.js';
import { distField, doorPos, tileIndex } from '../src/sim/level.js';
import { FLOOR_PLAN, MAZE, T, W, TILE } from '../src/sim/data.js';
import { createHost } from '../src/net/host.js';
import { createReplica } from '../src/net/replica.js';

function maze(seed, opt = {}) {
  const s = createGame({ seed, ...opt });
  s.roomIndex = FLOOR_PLAN.indexOf('maze') - 1; s.enemies = []; s.room.cleared = true; s.players[0].y = 0;
  step(s, []);
  assert.equal(s.room.type, 'maze');
  return s;
}

test('Labyrinth: Ausgang rechts, offen und von jedem Startplatz erreichbar', () => {
  for (let seed = 1; seed <= 80; seed++) {
    const s = maze(seed, { chars: ['polster', 'flitzi', 'brummer', 'kraemer'], floor: 1 + (seed % 3) });
    const door = doorPos(s.room.tiles);
    assert.ok(door.side);
    assert.ok(!s.room.tiles.includes(T.DOOR));
    const exit = distField(s.room.tiles, [tileIndex(door.x, door.y)]);
    for (const p of s.players) {
      assert.ok(p.x < TILE * 5);
      assert.ok(exit[tileIndex(p.x, p.y)] >= MAZE.minPath - 8, 'Weg zu kurz, Seed ' + seed);
    }
    s.room.tiles.forEach((t, i) => { if (t === T.FLOOR) assert.ok(exit[i] >= 0, 'abgeschnittene Kachel'); });
  }
});

test('Labyrinth: Gegner kommen nach, Herzen erscheinen, beides begrenzt', () => {
  let hearts = 0;
  for (let seed = 1; seed <= 10; seed++) {
    const s = maze(seed);
    let spawned = 0, here = 0;
    for (let i = 0; i < 60 * 60; i++) {
      s.players[0].hp = 4; s.players[0].invuln = 99;
      if (i % 600 === 599) { s.enemies = []; }
      const before = s.nextId;
      step(s, [{}]);
      spawned += s.enemies.filter(e => e.id >= before).length;
      here += s.events.filter(e => e.t === 'mazeheart').length;
      assert.ok(s.enemies.length <= MAZE.maxAlive);
    }
    assert.ok(spawned >= 8, `nur ${spawned} Gegner nachgekommen`);
    assert.ok(here <= MAZE.maxHearts);
    hearts += here;
  }
  assert.ok(hearts > 5);
});

test('Labyrinth: durch den Ausgang geht es in den nächsten Raum, auch mit lebenden Gegnern', () => {
  const s = maze(4), door = doorPos(s.room.tiles), p = s.players[0];
  assert.ok(s.enemies.length > 0);
  p.x = W - TILE * 1.5; p.y = door.y;
  for (let i = 0; i < 60 && s.room.type === 'maze'; i++) step(s, [{ mx: 1 }]);
  assert.equal(s.room.type, 'combat');
  assert.equal(s.stats.rooms, 1);
});

test('Labyrinth: Mitspieler sieht dieselben Wände, Gegner und denselben Raumwechsel', () => {
  const s = maze(6, { chars: ['polster', 'flitzi'] }), host = createHost(s), rep = createReplica({ chars: ['polster', 'flitzi'], localPid: 1 });
  host.collect(); rep.apply(host.snapshot());
  let checked = 0;
  for (let i = 1; i < 60 * 60 && s.room.type === 'maze'; i++) {
    for (const p of s.players) p.hp = 3;
    step(s, s.players.map(p => botInput(s, p)));
    host.collect(); rep.tick({});
    if (i % 3) continue;
    rep.apply(host.snapshot());
    if (s.room.type !== rep.state.room.type) continue;
    assert.deepEqual(rep.state.room.tiles, s.room.tiles);
    assert.deepEqual(rep.state.enemies.map(e => e.id), s.enemies.map(e => e.id & 65535));
    checked++;
  }
  assert.ok(checked > 20);
  assert.equal(s.room.type, 'combat');
  rep.apply(host.snapshot());
  assert.equal(rep.state.room.type, 'combat');
});
