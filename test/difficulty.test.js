// Schwierigkeit: mehr und stärkere Gegner, gleiche Beute
import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, step, spawnEnemy } from '../src/sim/game.js';
import { botInput } from '../src/sim/bot.js';
import { DIFFS, SPECIALS, ENEMIES, T, TILE, COLS, BOSS_CROWD } from '../src/sim/data.js';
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

test('Mehr Spieler, mehr Gegner: je weiterer Spieler 35 % mehr, gleich viele mit Beute, höchstens viermal so viele', () => {
  const chars = ['polster', 'flitzi', 'brummer', 'kraemer'];
  for (const type of ['combat', 'haunt', 'bubble', 'laundry']) for (const floor of [1, 8]) {
    const list = [1, 2, 4].map(n => room(type, { seed: 4, floor, diff: 0, chars: chars.slice(0, n) }).enemies);
    assert.ok(list[1].length > list[0].length && list[2].length > list[1].length, type + ' ' + list.map(l => l.length));
    const loot = list.map(l => l.filter(e => !e.summoned).length);
    assert.ok(loot.every(n => n === loot[0]), type + ' Beute ' + loot);
  }
  const base = room('combat', { seed: 4, floor: 8, diff: 0 }).enemies.length;
  assert.equal(room('combat', { seed: 4, floor: 8, diff: 0, chars }).enemies.length, Math.round(base * 2.05));
  assert.equal(room('combat', { seed: 4, floor: 8, diff: 3, chars }).enemies.length, 4 * base, 'Unmöglich zu viert: gedeckelt');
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

test('Ultra Couch Mode: Gegner halb so schnell, ihre Schüsse 30 % langsamer, Spieler unverändert', () => {
  const run = (kind, couch, ticks) => {
    const s = createGame({ seed: 3, floor: 2, couch }), p = s.players[0];
    s.room.tiles = s.room.tiles.map(t => (t === T.ROCK || t === T.CRATE ? T.FLOOR : t)); s.room.left = Infinity; s.enemies = [];
    const e = spawnEnemy(s, kind, 60, 60, { spawnT: 0, phase: 0, strafe: 1, cd: 9999, cd2: 9999, cd3: 9999 });
    let way = 0, shot = null;
    for (let i = 0; i < ticks; i++) {
      p.x = 400; p.y = 200; p.invuln = 9;
      const x = e.x, y = e.y; step(s, []); way += Math.hypot(e.x - x, e.y - y);
      shot ||= s.events.find(v => v.t === 'eb');
    }
    return { s, e, way, shot };
  };
  for (const kind of ['crawler', 'buzzer', 'spitter', 'charger', 'boss']) {
    const a = run(kind, false, 120).way, b = run(kind, true, 120).way;
    assert.ok(Math.abs(b / a - 0.5) < 0.06, `${kind} ${a} ${b}`);
  }
  const [fast, slow] = [false, true].map(couch => {
    const s = createGame({ seed: 3, couch });             // Übungsraum: alle Schüsse gleich schnell
    for (let i = 0; i < 900; i++) { s.players[0].invuln = 9; step(s, []); const v = s.events.find(q => q.t === 'eb'); if (v) return v.v; }
  });
  assert.ok(Math.abs(slow / fast - 0.7) < 1e-9);
  const px = couch => { const s = createGame({ seed: 3, couch }), p = s.players[0], x = p.x; for (let i = 0; i < 30; i++) step(s, [{ mx: 1, my: 0 }]); return p.x - x; };
  assert.equal(px(true), px(false));
});

test('Ultra Couch Mode: alle Räume und Endgegner laufen fehlerfrei, niemand steckt in der Wand, Mitspieler und neuer Host kennen ihn', () => {
  for (const type of ['combat', 'boss', ...SPECIALS]) for (const floor of type === 'boss' ? [1, 2, 3, 4, 5, 6, 7, 8] : [1, 6]) {
    const s = room(type, { seed: 5, floor, couch: true });
    for (let i = 0; i < 900 && s.status === 'playing'; i++) {
      s.players[0].hp = 4; step(s, s.players.map(p => botInput(s, p)));
      const inDoor = e => s.room.tiles[Math.floor(e.y / TILE) * COLS + Math.floor(e.x / TILE)] === T.DOOR_OPEN;   // im offenen Ausgang (Labyrinth) darf er stehen
      for (const e of s.enemies) assert.ok(inDoor(e) || e.x > 8 && e.y > 8 && e.x < 472 && e.y < 264, `${type} ${floor} ${e.kind} ${e.x} ${e.y}`);
    }
    assert.equal(unpackState(packState(s)).couch, true);
  }
  const s = createGame({ seed: 1, couch: true, chars: ['polster', 'flitzi'] }), h = createHost(s), r = createReplica({ chars: ['polster', 'flitzi'], localPid: 1 });
  h.collect(); h.resync(); r.apply(h.snapshot());
  assert.equal(r.state.couch, true);
});

test('Endgegner zu mehreren: 60 % mehr Leben je weiterem Spieler und ein Nebenangriff auf alle, die er nicht verfolgt', () => {
  const boss = n => { const s = room('boss', { seed: 4, players: n }); return { s, e: s.enemies.find(q => ENEMIES[q.kind].boss) }; };
  const one = boss(1), four = boss(4);
  assert.ok(Math.abs(four.e.maxHp / one.e.maxHp - (1 + 3 * BOSS_CROWD.hp)) < 0.02, `${four.e.maxHp} / ${one.e.maxHp}`);
  // Wie viele Kugeln fliegen in 300 Ticks? Spieler sind unverwundbar und stehen still.
  const shots = ({ s }) => {
    let n = 0;
    for (let i = 0; i < 300; i++) { s.players.forEach(p => { p.invuln = 99; }); step(s, []); n += s.events.filter(ev => ev.t === 'eb').length; }
    return n;
  };
  const alone = boss(1), two = boss(2);
  two.s.players[1].x = alone.s.players[0].x + 120;                 // der zweite steht woanders
  const a = shots(alone), b = shots(two);
  assert.ok(b >= a + 2 * BOSS_CROWD.shots, `allein ${a}, zu zweit ${b}`);
});
