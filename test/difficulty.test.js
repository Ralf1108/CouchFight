// Schwierigkeit: mehr und stärkere Gegner, gleiche Beute
import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, step, spawnEnemy } from '../src/sim/game.js';
import { botInput } from '../src/sim/bot.js';
import { DIFFS, SPECIALS, ENEMIES } from '../src/sim/data.js';
import { createHost, packState, unpackState } from '../src/net/host.js';
import { createReplica } from '../src/net/replica.js';

function room(type, opt) {
  const s = createGame(opt);
  s.plan = ['combat', 'combat', type, 'combat', 'boss']; s.roomIndex = 1; s.enemies = []; s.room.cleared = true; s.room.left = 0;
  s.players.forEach(p => { p.y = 0; }); step(s, []);
  assert.equal(s.room.type, type);
  return s;
}

test('Schwierigkeit: mehr Gegner, aber gleich viele mit Beute', () => {
  for (const type of ['combat', 'maze', 'lava', 'haunt', 'nest', 'bubble', 'laundry', 'piggy', 'belt']) for (const floor of [1, 8]) {
    const list = DIFFS.map((_, diff) => room(type, { seed: 4, floor, diff }).enemies);
    const loot = list.map(l => l.filter(e => !e.summoned).length);
    assert.ok(loot.every(n => n === loot[0]), type + ' Beute ' + loot);
    for (let d = 1; d < 4; d++) assert.ok(list[d].length > list[d - 1].length, type + ' ' + list.map(l => l.length));
  }
  assert.equal(room('combat', { seed: 4, floor: 8, diff: 3 }).enemies.length, 3 * room('combat', { seed: 4, floor: 8, diff: 0 }).enemies.length);
});

test('Ungebetene Gäste: auf Unmöglich dreimal so viele je Welle, aber gleich viele mit Beute', () => {
  const [easy, hard] = [0, 3].map(diff => { const s = room('waves', { seed: 4, floor: 8, diff }); for (let i = 0; i < 90; i++) step(s, []); return s.enemies; });
  assert.equal(hard.length, easy.length * 3);
  assert.deepEqual([easy, hard].map(l => l.filter(e => !e.summoned).length), [3, 3]);
});

test('Schwierigkeit: Treffer kosten mehr Herzen, Lava nicht, Endgegner halten mehr aus', () => {
  DIFFS.forEach((d, diff) => {
    const s = createGame({ seed: 3, diff }), p = s.players[0];
    s.room.left = Infinity; s.enemies = []; p.hp = 9; p.invuln = 0;
    spawnEnemy(s, 'crawler', p.x, p.y, { spawnT: 0 }); step(s, []);
    assert.equal(p.hp, 9 - d.dmg, d.name);
    const b = spawnEnemy(s, 'boss', 200, 100);
    assert.equal(b.hp, Math.round(ENEMIES.boss.hp * d.boss));
  });
});

test('Schwierigkeit: voller Stand bleibt klein und läuft identisch weiter, Mitspieler kennen die Stufe', () => {
  for (const type of ['combat', ...SPECIALS]) {
    const s = room(type, { seed: 5, floor: 8, diff: 3, chars: ['polster', 'flitzi', 'brummer', 'kraemer'] });
    for (let i = 0; i < 200 && s.status === 'playing'; i++) step(s, s.players.map(p => botInput(s, p)));
    const text = packState(s); assert.ok(text.length < 15000, type + ' ' + text.length);
    const t = unpackState(text);
    assert.equal(t.diff, 3); assert.equal(t.enemies.length, s.enemies.length);
    s.enemies.forEach((e, i) => { for (const k of ['r', 'mode', 'next', 'cd2', 'cd3', 'summoned', 'dead']) assert.deepEqual(t.enemies[i][k], e[k], type + ' ' + k); });
    for (let i = 0; i < 60; i++) step(t, []);
  }
  const s = createGame({ seed: 1, diff: 2, chars: ['polster', 'flitzi'] }), h = createHost(s), r = createReplica({ chars: ['polster', 'flitzi'], localPid: 1 });
  h.collect(); h.resync(); r.apply(h.snapshot());
  assert.equal(r.state.diff, 2);
});
