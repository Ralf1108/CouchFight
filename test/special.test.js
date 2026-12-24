// Raumfolge und Spezialräume: Labyrinth, Lava, Rutschpartie, Mottenalarm
import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, step, addPlayer } from '../src/sim/game.js';
import { botInput } from '../src/sim/bot.js';
import { generateRoom, distField, doorPos, tileIndex, planFloor, roomNumber, altFor } from '../src/sim/level.js';
import { DIFFS, MAZE, MELEE, SWARM, SPECIALS, T, W, TILE, COLS, THEMES, FURNITURE, FLOORS, altOf, themeFor, LOOT_LIFE } from '../src/sim/data.js';
import { createHost } from '../src/net/host.js';
import { createReplica } from '../src/net/replica.js';
import { createFurniture } from '../src/client/furniture.js';

const maze = (seed, opt) => special('maze', seed, opt);
function special(type, seed, opt = {}) {
  const s = createGame({ seed, ...opt });
  s.plan = ['combat', type, 'combat', 'shop', 'boss']; s.roomIndex = 0; s.room.type = 'combat'; s.room.left = 0; s.enemies = []; s.room.cleared = true; s.players.forEach(q => { q.y = 0; });
  step(s, []);
  assert.equal(s.room.type, type);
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
      here += s.events.filter(e => e.t === 'newheart').length;
      assert.ok(s.enemies.length <= MAZE.maxAlive);
    }
    assert.ok(spawned >= 8, `nur ${spawned} Gegner nachgekommen`);
    assert.ok(here <= MAZE.maxHearts);
    hearts += here;
  }
  assert.ok(hearts > 5);
});

test('Labyrinth: Gegner bleiben in ihrem Revier, um einen stehenden Spieler sammelt sich keine Horde', () => {
  let sum = 0, count = 0, attacked = 0;
  for (let seed = 1; seed <= 12; seed++) {
    const s = maze(seed, { chars: ['polster', 'flitzi', 'brummer', 'kraemer'], floor: 2 });
    for (let i = 0; i < 60 * 40; i++) {
      for (const p of s.players) { p.hp = 4; p.invuln = 5; }
      step(s, []);
      for (const e of s.enemies) assert.ok(Math.hypot(e.x - e.hx, e.y - e.hy) < MAZE.home * 1.8, `${e.kind} zu weit weg, Seed ${seed}`);
      const near = s.enemies.filter(e => s.players.some(p => Math.hypot(p.x - e.x, p.y - e.y) < 60)).length;
      sum += near; count++; if (near) attacked++;
    }
  }
  assert.ok(sum / count < 1.5, 'im Mittel zu viele: ' + sum / count);
  assert.ok(attacked > 0, 'niemand greift an');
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

test('Raumfolge: drei Räume, ein Laden dazwischen, am Ende der Boss', () => {
  const shopAt = new Set(), kinds = new Set();
  for (let seed = 1; seed <= 200; seed++) {
    let before = null;
    for (let floor = 1; floor <= 5; floor++) {
      const plan = planFloor(seed, floor);
      assert.deepEqual(plan, planFloor(seed, floor));
      assert.equal(plan.length, 5);
      assert.equal(plan[4], 'boss');
      assert.equal(plan.filter(t => t === 'shop').length, 1);
      assert.notEqual(plan[0], 'shop');
      assert.equal(roomNumber(plan, 4), 3);
      const sp = plan.filter(t => SPECIALS.includes(t));
      assert.ok(sp.length >= 1 && sp.length <= 2 && new Set(sp).size === sp.length);
      if (before) assert.ok(!sp.some(t => before === t), 'Hauptraum wiederholt sich nicht sofort');
      if (floor === 1) { assert.equal(plan[0], 'combat'); assert.equal(sp.length, 1); }
      before = sp.length === 1 ? sp[0] : null;
      shopAt.add(plan.indexOf('shop')); sp.forEach(t => kinds.add(t));
    }
  }
  assert.deepEqual([...shopAt].sort(), [1, 2, 3]);
  assert.equal(kinds.size, SPECIALS.length);
});

test('Raumfolge: Der erste Raum eines Laufs ist auf jeder Stufe der Übungsraum, nie ein Spezialraum', () => {
  for (const d of Object.values(DIFFS)) for (let seed = 1; seed <= 2000; seed++) assert.equal(planFloor(seed, 1, d.rooms)[0], 'combat', `Seed ${seed}, ${d.rooms} Räume`);
});

test('Raumfolge: kein Spezialraum kommt in einem Lauf doppelt vor', () => {
  for (let seed = 1; seed <= 500; seed++) {
    const all = Array.from({ length: FLOORS }, (_, i) => i + 1).flatMap(f => planFloor(seed, f)).filter(t => SPECIALS.includes(t));
    assert.equal(new Set(all).size, all.length, `Seed ${seed}: ${all}`);
  }
});

test('Türschild: room.next stimmt mit dem Raum dahinter überein, auch nach dem Boss', () => {
  const s = createGame({ seed: 12 });
  for (let k = 0; k < 14; k++) {
    const next = s.room.next;
    s.enemies = []; s.room.cleared = true; s.room.left = 0; s.players.forEach(q => { q.y = 0; });
    step(s, []);
    assert.equal(s.room.type, next);
  }
  assert.equal(s.floor, 3);
});

test('Lava: Stege verbinden alles, Lava verletzt, Sprint nicht, Bodengegner bleiben auf den Inseln', () => {
  for (let seed = 1; seed <= 40; seed++) {
    const s = special('lava', seed, { chars: ['polster', 'flitzi', 'brummer', 'kraemer'], floor: 1 + (seed % 2) });
    const door = doorPos(s.room.tiles), exit = distField(s.room.tiles, [tileIndex(door.x, door.y)]);
    s.room.tiles.forEach((t, i) => { if (t === T.FLOOR) assert.ok(exit[i] >= 0); });
    for (const p of s.players) assert.equal(s.room.tiles[tileIndex(p.x, p.y)], T.FLOOR);
    for (let i = 0; i < 900 && s.status === 'playing'; i++) {
      step(s, []);
      for (const e of s.enemies) if (e.kind !== 'buzzer') assert.equal(s.room.tiles[tileIndex(e.x, e.y)], T.FLOOR, e.kind);
    }
  }
  const s = special('lava', 1), p = s.players[0];
  s.enemies = []; s.room.tiles = s.room.tiles.map(t => (t === T.FLOOR ? T.LAVA : t));
  p.invuln = 0; p.x = 100; p.y = 100;
  step(s, [{ mx: 1, dash: true }]);
  step(s, [{ mx: 1, dash: true }]);
  assert.equal(p.hp, 4);
  for (let i = 0; i < 20; i++) step(s, [{}]);
  assert.equal(p.hp, 3);
});

test('Rutschpartie: Spieler gleiten nach', () => {
  const glide = type => {
    const s = special(type, 3), p = s.players[0];
    s.room.tiles = s.room.tiles.map(t => (t === T.ROCK || t === T.CRATE ? T.FLOOR : t));
    for (let i = 0; i < 40; i++) step(s, [{ mx: 1 }]);
    const x = p.x;
    for (let i = 0; i < 40; i++) step(s, [{}]);
    return p.x - x;
  };
  assert.ok(glide('ice') > 10);
  assert.ok(glide('combat') < 0.01);
});

test('Mottenalarm: Tür geht erst nach Ablauf der Zeit auf, auch beim Mitspieler', () => {
  const chars = ['polster', 'flitzi'], s = special('swarm', 8, { chars }), host = createHost(s), rep = createReplica({ chars, localPid: 1 });
  host.collect(); rep.apply(host.snapshot());
  let most = 0;
  for (let i = 1; i <= SWARM.time + 6; i++) {
    for (const p of s.players) p.invuln = 99;
    assert.equal(s.room.cleared, i > SWARM.time, 'Tick ' + i);
    step(s, []); host.collect(); rep.tick({});
    most = Math.max(most, s.enemies.length);
    if (i % 3 === 0) { rep.apply(host.snapshot()); assert.ok(Math.abs(rep.state.room.left - s.room.left) <= 3); }
  }
  assert.ok(most >= 8);
  assert.equal(s.enemies.length, 0);
  assert.ok(s.pickups.some(p => p.kind === 'artifact'));
  assert.ok(rep.state.room.cleared);
  assert.equal(rep.state.room.next, s.room.next);
});

test('Ungebetene Gäste: drei bis fünf Wellen, erst nach der letzten geht die Tür auf, auch beim Mitspieler', () => {
  const counts = new Set(), from = new Set();
  for (const floor of [1, 8]) for (let seed = 1; seed <= 12; seed++) {
    const chars = ['polster', 'flitzi'], s = special('waves', seed, { chars, floor }), host = createHost(s), rep = createReplica({ chars, localPid: 1 }), total = s.room.waves;
    host.collect(); rep.apply(host.snapshot());
    counts.add(total); assert.equal(rep.state.room.waves, total);
    const sizes = []; let before = '';
    for (let i = 0; i < 1500 && !s.room.cleared; i++) {
      for (const p of s.players) p.invuln = 99;
      step(s, []);
      const w = s.events.find(e => e.t === 'wave');
      if (w) {
        sizes.push(s.enemies.length); from.add(w.from);
        assert.notEqual(w.from, before); before = w.from;
        assert.equal(w.n, sizes.length); assert.equal(w.from === 'all' || w.n < total, true);
        for (const e of s.enemies) {
          assert.ok(s.players.every(p => Math.hypot(p.x - e.x, p.y - e.y) > 60), 'nicht neben einem Spieler');
          assert.equal(s.room.tiles[Math.floor(e.y / TILE) * COLS + Math.floor(e.x / TILE)], T.FLOOR);
          if (w.from === 'left') assert.ok(e.x < 4 * TILE); if (w.from === 'right') assert.ok(e.x > W - 4 * TILE);
        }
      }
      host.collect(); rep.apply(host.snapshot());
      assert.equal(rep.state.room.wave, s.room.wave);
      if (s.enemies.length && s.enemies.every(e => e.spawnT <= 0)) s.enemies = [];   // Welle besiegt
    }
    assert.ok(s.room.cleared && rep.state.room.cleared);
    assert.equal(sizes.length, total);
    sizes.forEach((n, i) => assert.equal(n, sizes[0] + i));
  }
  assert.deepEqual([...counts].sort(), [3, 4, 5]); assert.equal(from.size, 6);
});

test('Ungebetene Gäste: die Verbesserung fällt erst in der letzten Welle', () => {
  const s = special('waves', 3), p = s.players[0]; p.weapon = 'laser'; let early = 0;
  for (let i = 0; i < 9000 && !s.room.cleared; i++) {
    p.invuln = 99; p.x = W / 2; p.y = 130;
    for (const e of s.enemies) { e.hp = Math.min(e.hp, 1); if (Math.hypot(e.x - p.x, e.y - p.y) < 14) { e.x = 60; e.y = 60; } }   // wer auf der Figur sitzt, wird nicht getroffen
    const e = s.enemies.find(q => q.spawnT <= 0);
    step(s, [{ aim: e ? Math.atan2(e.y - p.y, e.x - p.x) : 0, fire: !!e }]);
    if (s.room.wave < s.room.waves && s.pickups.some(q => q.kind === 'upgrade')) early++;
  }
  assert.ok(s.room.cleared); assert.equal(early, 0);
  assert.ok(s.pickups.some(q => q.kind === 'upgrade'));
});

// ---------------------------------------------------------------- weitere Räume, Endgegner, Sieg
import { WEAPONS, TREASURE, ENEMIES } from '../src/sim/data.js';

test('Schatzkammer: rechtzeitig raus geht, sonst fällt die Tür zu, bis alle Gegner besiegt sind', () => {
  const early = special('treasure', 2);
  assert.ok(early.room.cleared);
  early.players.forEach(q => { q.y = 5; }); step(early, [{}]);
  assert.equal(early.room.type, 'combat');
  const chars = ['polster', 'flitzi'], s = special('treasure', 2, { chars }), host = createHost(s), rep = createReplica({ chars, localPid: 1 });
  host.collect(); rep.apply(host.snapshot());
  s.players[0].x = doorPos(s.room.tiles).x; s.players[0].y = 20;   // steht halb in der Tür
  for (let i = 0; i < TREASURE.time; i++) { for (const p of s.players) p.invuln = 99; step(s, []); host.collect(); rep.tick({}); if (i % 3 === 2) rep.apply(host.snapshot()); }
  assert.ok(!s.room.cleared && !rep.state.room.cleared);
  assert.ok(s.enemies.length >= 8);
  assert.deepEqual(rep.state.room.tiles, s.room.tiles);
  assert.ok(!s.room.tiles.includes(T.DOOR_OPEN));
  const p = s.players[0], y = p.y;
  for (let i = 0; i < 10; i++) step(s, [{ my: 1 }]);
  assert.ok(p.y > y + 5, 'steckt nicht in der Tür fest');
  s.enemies = []; step(s, []);
  assert.ok(s.room.cleared);
});

test('Tür sitzt oben links, in der Mitte oder rechts, ist immer erreichbar, und die Rückwand bleibt möbliert', () => {
  const seen = {};
  for (const type of ['combat', 'boss', 'shop', 'treasure', 'swarm', 'double', 'nest', 'ice', 'piggy'])
    for (const floor of [1, 3, 5, 7]) for (const alt of [0, 15]) for (let seed = 1; seed <= 12; seed++) {
      const s = createGame({ seed, floor, alt });
      s.plan = [type, 'combat']; s.roomIndex = 0;
      const room = generateRoom(s), where = `${type} ${floor}/${alt} Seed ${seed}`, cols = room.tiles.flatMap((t, i) => (t === T.DOOR ? [i] : []));
      assert.equal(cols.length, 2, where); assert.equal(cols[1], cols[0] + 1, where);
      assert.ok([7, 14, 21].includes(cols[0]), where);
      if (type === 'double') assert.equal(cols[0], 14); else (seen[type] ||= new Set()).add(cols[0]);
      const dist = distField(room.tiles, [tileIndex(W / 2, TILE * 14.5)]);
      for (const c of cols) for (const r of [1, 2]) assert.ok(dist[c + r * 30] > 0, `Weg zur Tür: ${where}`);
      const theme = themeFor(floor, alt);
      if (type !== 'boss') for (const kind of theme.wall.slice(0, 2)) assert.ok(room.furni.some(f => f[0] === kind && f[2] === 1), `${kind} fehlt: ${where}`);
      const used = new Set();
      for (const [kind, c, r] of room.furni) for (let k = 0; k < FURNITURE[kind][0]; k++) { assert.ok(c + k > 0 && c + k < 29 && !used.has(c + k + r * 30), `${kind} überlappt: ${where}`); used.add(c + k + r * 30); }
    }
  for (const [type, set] of Object.entries(seen)) assert.equal(set.size, 3, type);
});

test('Fließband schiebt stehende Spieler, Mitspieler kennt die Richtung', () => {
  const chars = ['polster', 'flitzi'], s = special('belt', 5, { chars }), host = createHost(s), rep = createReplica({ chars, localPid: 1 });
  s.enemies.forEach(e => { e.spawnT = 99999; });
  s.room.tiles = s.room.tiles.map(t => (t === T.ROCK || t === T.CRATE ? T.FLOOR : t));
  const p = s.players[0], x = p.x, y = p.y, seen = new Set([s.room.belt]);
  host.collect(); rep.apply(host.snapshot());
  for (let i = 0; i < 20; i++) step(s, []);
  assert.ok(Math.hypot(p.x - x, p.y - y) > 8);
  for (let i = 0; i < 3000; i++) { step(s, []); host.collect(); rep.tick({}); if (i % 3 === 0) { rep.apply(host.snapshot()); assert.equal(rep.state.room.belt, s.room.belt); } seen.add(s.room.belt); }
  assert.ok(seen.size >= 3);
});

test('Kissenschlacht: alle haben dieselbe Waffe und bekommen danach ihre eigene zurück', () => {
  const s = special('pillow', 9, { chars: ['polster', 'flitzi', 'brummer'] });
  assert.equal(new Set(s.players.map(p => p.weapon)).size, 1);
  assert.ok(WEAPONS[s.players[0].weapon].price > 0);
  s.enemies = []; s.room.cleared = true; s.players.forEach(q => { q.y = 0; }); step(s, []);
  assert.deepEqual(s.players.map(p => p.weapon), ['pistol', 'twin', 'shotgun']);
});

test('Handgemenge: jeder hat eine andere Nahkampfwaffe und bekommt danach seine eigene zurück', () => {
  const chars = ['polster', 'flitzi', 'brummer'], seen = new Set();
  for (let seed = 1; seed <= 40; seed++) {
    const s = special('brawl', seed, { chars });
    for (const p of s.players) { assert.ok(MELEE.includes(p.weapon)); seen.add(p.weapon); }
    assert.equal(new Set(s.players.map(p => p.weapon)).size, 3);
    assert.ok(!s.props.some(p => p.kind === 'chest'));       // keine Fundwaffe, die nach dem Raum weg wäre
    addPlayer(s, 'smutje', 3, true);                         // steigt noch in der Bereit-Runde ein
    assert.ok(MELEE.includes(s.players[3].weapon));
    s.enemies = []; s.room.cleared = true; s.players.forEach(q => { q.y = 0; }); step(s, []);
    assert.deepEqual(s.players.map(p => p.weapon), ['pistol', 'twin', 'shotgun', 'pan']);
  }
  assert.equal(seen.size, MELEE.length);
});

test('Doppelgänger: einer je Spieler, mit Figur und Waffe, für jede Waffe lauffähig', () => {
  const s = special('double', 3, { chars: ['polster', 'brummer'] });
  assert.deepEqual(s.enemies.map(e => e.dup.weapon), ['pistol', 'shotgun']);
  const host = createHost(s), rep = createReplica({ chars: ['polster', 'brummer'], localPid: 1 });
  host.collect(); rep.apply(host.snapshot());
  for (const e of rep.state.enemies) assert.ok(rep.state.room.doubles[e.id]);
  for (const id of Object.keys(WEAPONS)) {
    const q = special('double', 4);
    q.enemies[0].dup.weapon = id;
    let shot = false;
    for (let i = 0; i < 600; i++) { q.players[0].invuln = 99; step(q, []); shot ||= q.bullets.some(b => b.owner === 'e'); }
    assert.ok(shot, id);
    assert.ok(Number.isFinite(q.enemies[0].x));
  }
});

test('Endgegner aller Ebenen bleiben im Raum und wechseln ihre Angriffe', () => {
  assert.equal(FLOORS, 9);
  THEMES.forEach((th, i) => {
    const s = special('boss', 7, { floor: th.floor, alt: altOf(th) }), modes = new Set();
    assert.equal(s.room.theme, th.id);
    assert.equal(s.enemies[0].kind, th.boss);
    for (let k = 0; k < 4000; k++) {
      const p = s.players[0]; p.invuln = 99; p.x = 60 + (k % 360); p.y = 200;
      if (k === 2000) s.enemies[0].hp = s.enemies[0].maxHp * 0.4;
      step(s, []);
      const e = s.enemies.find(q => ENEMIES[q.kind].boss);
      assert.ok(e.x > TILE && e.x < W - TILE && e.y > TILE && e.y < 16 * TILE, th.boss);
      modes.add(e.mode);
    }
    if (i) assert.ok(modes.size >= 3, [...modes].join());
  });
});

test('Nach dem letzten Endgegner ist der Lauf gewonnen, Statistik kommt beim Mitspieler an', () => {
  const chars = ['polster', 'flitzi'], s = createGame({ seed: 3, chars, floor: FLOORS }), host = createHost(s), rep = createReplica({ chars, localPid: 1 });
  s.roomIndex = s.plan.length - 2; s.enemies = []; s.room.cleared = true; s.players.forEach(q => { q.y = 0; }); step(s, []);
  host.collect(); rep.apply(host.snapshot());
  assert.equal(s.room.type, 'boss');
  assert.equal(s.room.next, 'win');
  s.enemies[0].hp = 1; s.enemies[0].spawnT = 0; s.enemies[0].x = s.players[1].x; s.enemies[0].y = s.players[1].y - 40;
  for (const p of s.players) p.invuln = 999;
  for (let i = 0; i < 60 && !s.room.cleared; i++) { step(s, [{}, { aim: -Math.PI / 2, fire: true }]); host.collect(); }
  assert.ok(s.room.cleared);
  assert.equal(s.stats.bosses, 1);
  assert.equal(s.stats.players[1].kills, 1);
  s.players.forEach(q => { q.y = 0; }); step(s, []); host.collect();
  assert.equal(s.status, 'won');
  rep.apply(host.snapshot());
  assert.equal(rep.state.status, 'won');
  assert.deepEqual(rep.state.stats, JSON.parse(JSON.stringify(s.stats)));
  const late = createReplica({ chars, localPid: 1 }); host.resync(); late.apply(host.snapshot());
  assert.equal(late.state.status, 'won');
});

test('Möbel: jedes feste Hindernis gehört zu einem Möbelstück, die typischen stehen immer an der Wand', () => {
  const kinds = createFurniture({}).kinds;
  assert.deepEqual([...kinds].sort(), Object.keys(FURNITURE).sort());   // jedes Möbel hat ein Aussehen
  for (const th of THEMES) for (const k of [...th.wall, ...th.free, ...th.bossSet.map(b => b[0])]) assert.ok(FURNITURE[k], k);
  for (const type of ['combat', 'shop', 'boss', ...SPECIALS]) for (let seed = 1; seed <= 24; seed++) {
    const th = THEMES[seed % THEMES.length], floor = th.floor, s = special(type, seed, { floor, alt: altOf(th), chars: ['polster', 'flitzi', 'brummer', 'kraemer'] });
    const covered = new Set();
    for (const [kind, c, r] of s.room.furni) for (let y = 0; y < FURNITURE[kind][1]; y++) for (let x = 0; x < FURNITURE[kind][0]; x++) {
      const i = (r + y) * COLS + c + x;
      assert.ok(!covered.has(i), `${kind} steht in einem anderen Möbel`);
      covered.add(i);
    }
    s.room.tiles.forEach((t, i) => assert.equal(t === T.ROCK, covered.has(i), `${type}, Seed ${seed}, Kachel ${i}`));
    if (!['boss', 'maze', 'lava'].includes(type)) for (const k of th.wall.slice(0, 2)) assert.ok(s.room.furni.some(f => f[0] === k && f[2] === 1), `${th.id}: ${k} fehlt`);
    for (const e of s.enemies) assert.notEqual(s.room.tiles[tileIndex(e.x, e.y)], T.ROCK, `${e.kind} steht im Möbel`);
    const host = createHost(s), rep = createReplica({ chars: s.players.map(p => p.char), localPid: 1 });
    host.collect(); rep.apply(host.snapshot());
    for (let k = 0; k < 20; k++) { step(s, []); host.collect(); rep.apply(host.snapshot()); rep.tick({}); }
    assert.deepEqual(rep.state.room.furni, s.room.furni);
  }
});

test('Themen: ein Lauf zeigt jedes genau einmal, der Seed tauscht die Paare, Magnet-Magnus zieht heran', () => {
  assert.equal(THEMES.length, FLOORS);
  const first = new Set();
  for (let seed = 1; seed <= 60; seed++) {
    const alt = altFor(seed), run = Array.from({ length: FLOORS }, (_, i) => themeFor(i + 1, alt));
    assert.ok(alt >= 0 && alt < 16);
    assert.equal(new Set(run.map(t => t.id)).size, FLOORS, 'Seed ' + seed);
    assert.equal(new Set(run.map(t => t.boss)).size, FLOORS);
    run.forEach((t, i) => assert.ok(i + 1 === t.floor || i === t.floor));
    assert.equal(createGame({ seed, alt }).room.theme, run[0].id);
    first.add(run[0].id);
  }
  assert.deepEqual([...first].sort(), ['kids', 'living']);
  for (const t of THEMES) assert.equal(themeFor(t.floor, altOf(t)).id, t.id);
  // ganzer Lauf: alle Endgegner, erst nach dem achten ist Schluss
  const run = createGame({ seed: 9, alt: 5 }), bosses = [];
  for (let k = 0; k < 60 && run.status === 'playing'; k++) {
    if (run.room.type === 'boss') bosses.push(run.enemies[0].kind);
    run.enemies = []; run.room.cleared = true; run.room.left = 0; run.room.tiles = run.room.tiles.map(t => (t === T.DOOR ? T.DOOR_OPEN : t));
    const p = run.players[0], d = doorPos(run.room.tiles); p.x = d.x; p.y = d.y; if (d.x < W - TILE * 2) p.y = 0; else p.x = W;
    step(run, []);
  }
  assert.equal(run.status, 'won');
  assert.equal(new Set(bosses).size, FLOORS);
  const garage = THEMES.find(t => t.id === 'garage'), s = special('boss', 7, { floor: garage.floor, alt: altOf(garage) });
  const e = s.enemies[0], p = s.players[0];
  assert.equal(e.kind, 'magnet');
  e.spawnT = 0; e.mode = 'wind'; e.t = 60; p.x = e.x; p.y = e.y + 110; p.invuln = 999;
  const d0 = Math.hypot(p.x - e.x, p.y - e.y);
  for (let i = 0; i < 40; i++) step(s, [{}]);
  assert.ok(Math.hypot(p.x - e.x, p.y - e.y) < d0 - 25, 'zieht nicht');
  for (let i = 0; i < 30; i++) step(s, [{}]);
  assert.ok(s.events.length >= 0 && e.mode === 'rest', 'stampft nicht: ' + e.mode);
});

// ---------------------------------------------------------------- Räume mit eigenen Gegnern
import { PIGGY } from '../src/sim/data.js';
import { spawnEnemy } from '../src/sim/game.js';

const calm = s => { s.players.forEach(p => { p.invuln = 99999; }); return s; };
const lone = (type, kind) => {                            // Raum dieses Typs, nur noch ein Gegner dieser Art
  const s = calm(special(type, 5)), e = s.enemies.find(x => x.kind === kind);
  assert.ok(e, kind + ' fehlt in ' + type);
  s.enemies = [e]; e.spawnT = 0; s.room.guaranteed = [];
  return { s, e, p: s.players[0] };
};

test('Neue Spezialräume: Besetzung stimmt, Bots stürzen nicht ab', () => {
  const want = { nest: 'nest', haunt: 'spook', bubble: 'bubble', pepper: 'shaker', laundry: 'pile', piggy: 'piggy' };
  for (const [type, kind] of Object.entries(want)) for (let seed = 1; seed <= 12; seed++) {
    const s = special(type, seed, { chars: ['polster', 'flitzi'], floor: 1 + seed % 8 });
    assert.ok(s.enemies.some(e => e.kind === kind), type + ' ohne ' + kind);
    assert.equal(s.room.cleared, false);
    for (let i = 0; i < 900 && s.status === 'playing' && s.room.type === type; i++) step(s, s.players.map(p => botInput(s, p)));
  }
});

test('Mottennest: steht fest, brütet Motten aus und hört damit auf, wenn es zerstört ist', () => {
  const { s, e } = lone('nest', 'nest'), x = e.x, y = e.y;
  s.players[0].x = e.x > W / 2 ? 40 : W - 40;
  e.hp = e.maxHp = 9999; e.cd = 1;
  let moths = 0;
  for (let i = 0; i < 400; i++) { step(s, []); moths = Math.max(moths, s.enemies.filter(q => q.kind === 'buzzer').length); }
  assert.ok(moths >= 1, 'keine Motte');
  assert.equal(e.x, x); assert.equal(e.y, y);
  s.enemies = [e]; e.hp = 0; e.dead = true;
  for (let i = 0; i < 400; i++) step(s, []);
  assert.equal(s.enemies.length, 0);
  assert.equal(s.room.cleared, true);
});

test('Seifenblase platzt in sechs Spritzer, Wäscheberg entlässt zwei Socken und wirft Knäuel', () => {
  const b = lone('bubble', 'bubble');
  b.p.x = 60; b.p.y = 250; b.e.x = 400; b.e.y = 150; b.e.hp = 1;
  b.s.bullets.push({ id: 9000, owner: 'p', pid: 0, x: b.e.x - 4, y: b.e.y, vx: 2, vy: 0, r: 3, dmg: 5, life: 30, age: 0, bounce: 0, explode: 0, pierce: 0, dead: false, hit: [] });
  for (let i = 0; i < 4 && !b.e.dead; i++) step(b.s, []);
  assert.equal(b.s.bullets.filter(q => q.owner === 'e').length, 6);

  const l = lone('laundry', 'pile');
  l.p.x = l.e.x + 90; l.p.y = l.e.y; l.e.cd2 = 1;
  step(l.s, []);
  assert.equal(l.s.hazards.length, 1);
  l.e.hp = 0; l.s.enemies = [l.e];
  l.s.bullets = [{ id: 9001, owner: 'p', pid: 0, x: l.e.x - 4, y: l.e.y, vx: 2, vy: 0, r: 3, dmg: 5, life: 30, age: 0, bounce: 0, explode: 0, pierce: 0, dead: false, hit: [] }];
  for (let i = 0; i < 4; i++) step(l.s, []);
  assert.equal(l.s.enemies.filter(q => q.kind === 'sock').length, 2);
});

test('Pfefferstreuer steht fest und streut in Schüben, Staubgespenst huscht neben den Spieler', () => {
  const { s, e, p } = lone('pepper', 'shaker'), x = e.x;
  p.x = e.x > W / 2 ? 60 : W - 60; p.y = 250;
  let shots = 0, quiet = 0;
  for (let i = 0; i < 600; i++) { step(s, []); const n = s.events.filter(v => v.t === 'eb').length; shots += n; if (e.mode === 'rest') quiet++; s.bullets = []; }
  assert.ok(shots >= 40, 'Schüsse: ' + shots);
  assert.ok(quiet > 100, 'keine Pause');
  assert.equal(e.x, x);

  const h = lone('haunt', 'spook');
  h.p.x = 100; h.p.y = 250; h.e.x = 500; h.e.y = 100; h.e.cd = 1; h.e.mode = 'idle';
  step(h.s, []);
  assert.equal(h.e.mode, 'leap');
  for (let i = 0; i < 46; i++) step(h.s, []);
  assert.ok(Math.hypot(h.e.x - h.p.x, h.e.y - h.p.y) < 75, 'nicht beim Spieler');
  assert.equal(h.s.bullets.filter(q => q.owner === 'e').length, 3);
});

test('Sparschwein: flieht, verliert Münzen bei Treffern, türmt nach Ablauf, besiegt gibt es eine Verbesserung', () => {
  const { s, e, p } = lone('piggy', 'piggy');
  s.room.tiles = s.room.tiles.map(t => (t === T.ROCK || t === T.CRATE ? T.FLOOR : t)); s.props = [];
  p.x = e.x - 40; p.y = e.y + 30;
  const d0 = Math.hypot(e.x - p.x, e.y - p.y);
  for (let i = 0; i < 40; i++) step(s, []);
  assert.ok(Math.hypot(e.x - p.x, e.y - p.y) > d0 + 20, 'flieht nicht');
  s.pickups = []; e.hp = e.maxHp / 2;
  step(s, []);
  assert.equal(s.pickups.filter(k => k.kind === 'coin').length, PIGGY.coins / 2);
  e.life = PIGGY.hurry - 1; step(s, []);
  assert.equal(e.mode, 'rest');
  e.life = 1; step(s, []);
  assert.equal(s.enemies.length, 0);
  assert.equal(s.room.cleared, true);
  assert.equal(s.pickups.some(k => k.kind === 'upgrade'), false);

  const k = lone('piggy', 'piggy');
  k.p.x = 60; k.p.y = 250; k.e.hp = 1; k.s.pickups = [];
  k.s.bullets.push({ id: 9002, owner: 'p', pid: 0, x: k.e.x - 4, y: k.e.y, vx: 2, vy: 0, r: 3, dmg: 5, life: 30, age: 0, bounce: 0, explode: 0, pierce: 0, dead: false, hit: [] });
  for (let i = 0; i < 4; i++) step(k.s, []);
  assert.ok(k.s.pickups.some(q => q.kind === 'upgrade'), 'keine Verbesserung');
});

test('Start in Labyrinth und Lava: niemand steckt zu viert in Wand, Lava oder Möbeln fest', () => {
  for (const type of ['maze', 'lava']) for (let seed = 1; seed <= 40; seed++) {
    const s = special(type, seed, { chars: ['polster', 'flitzi', 'brummer', 'kraemer'] });
    const at = s.players.map(p => [p.x, p.y]), moved = [0, 0, 0, 0];
    for (const [mx, my] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const c = JSON.parse(JSON.stringify(s));
      for (let i = 0; i < 6; i++) step(c, c.players.map(() => ({ mx, my })));
      c.players.forEach((p, i) => { moved[i] = Math.max(moved[i], Math.hypot(p.x - at[i][0], p.y - at[i][1])); });
    }
    assert.ok(Math.min(...moved) > 3, `${type}, Seed ${seed}: ${moved}`);
  }
});

test('Gegner schlüpfen nie in der Außenwand', () => {
  const s = createGame({ seed: 1 });
  for (const [x, y] of [[0, 0], [475, 268], [470, 100]]) {
    const e = spawnEnemy(s, 'buzzer', x, y);
    assert.ok(e.x - e.r > 16 && e.x + e.r < 464 && e.y - e.r > 16 && e.y + e.r < 256);
  }
});

test('Beute: nur fallen gelassene Münzen verschwinden, ausgelegte Münzen, Verschlechterungen und alles andere bleiben', () => {
  const s = createGame({ seed: 3 }), p = s.players[0];
  s.room.left = Infinity; s.room.guaranteed = []; s.enemies = []; s.pickups = []; p.x = 40; p.y = 240;
  const put = (kind, x, extra = {}) => { const k = { id: s.nextId++, kind, x, y: 60, vx: 0, vy: 0, ...extra }; s.pickups.push(k); return k; };
  const coin = put('coin', 300, { life: LOOT_LIFE.coin.time }), art = put('artifact', 320, { ref: 'lead' });
  const laid = put('coin', 340), key = put('key', 360);
  const run = n => { for (let i = 0; i < n; i++) step(s, []); };
  run(LOOT_LIFE.coin.time - LOOT_LIFE.coin.fade); assert.ok(!coin.fade);
  run(1); assert.ok(coin.fade, 'Münze blinkt nicht'); assert.ok(!art.fade);
  run(LOOT_LIFE.coin.fade - 1); assert.ok(!s.pickups.includes(coin), 'Münze noch da'); assert.ok(s.pickups.includes(art));
  run(2000); assert.ok(s.pickups.includes(art) && !art.fade, 'Verschlechterung bleibt liegen');
  assert.ok(s.pickups.includes(laid) && s.pickups.includes(key));
  const near = put('coin', p.x + 35, { life: 2 }); near.y = p.y;
  const had = p.coins; run(30);
  assert.equal(p.coins, had + 1, 'Münze verschwindet im Magneten');
});

test('Schwer hat vier Räume je Ebene, Unmöglich fünf, Leicht und Mittel drei; die Anzeige zählt mit', () => {
  for (const [diff, rooms] of [[0, 3], [1, 3], [2, 4], [3, 5]]) {
    const s = createGame({ seed: 4, diff });
    assert.equal(s.plan.filter(t => t !== 'shop' && t !== 'boss').length, rooms, 'Stufe ' + diff);
    assert.equal(s.plan.filter(t => t === 'shop').length, 1);
    assert.equal(s.plan.at(-1), 'boss');
    assert.equal(roomNumber(s.plan, s.plan.length - 2), rooms);
  }
  assert.deepEqual(planFloor(9, 3), planFloor(9, 3, 3), 'drei Räume bleiben wie bisher');
});

import { DANCE } from '../src/sim/data.js';
import { cellCenter, safeAt, wallNormal } from '../src/sim/dance.js';
const toPhase = (s, phase, kind) => { for (let i = 0; i < 3000 && !(s.room.dance.phase === phase && s.room.dance.kind === kind); i++) step(s, s.players.map(() => ({}))); return s.room.dance; };

test('Tanzfläche: keine Gegner, Farbe, Zielfeld und Feuerwand, am Ende Münzen und Verbesserung', () => {
  const s = special('dance', 4, { players: 2, floor: 3 });
  assert.equal(s.enemies.length, 0);
  assert.equal(s.room.cleared, false);
  s.players.forEach(p => { p.hp = 99; });
  // Farbe: Wer auf einem Feld der Farbe steht, bleibt heil, wer daneben steht, verbrennt
  let d = toPhase(s, 'fire', 'color'), [a, b] = s.players;
  const good = [...d.cells].findIndex(c => Number(c) === d.target), bad = [...d.cells].findIndex(c => Number(c) !== d.target);
  Object.assign(a, cellCenter(good), { invuln: 0, dashT: 0 }); Object.assign(b, cellCenter(bad), { invuln: 0, dashT: 0 });
  let ha = a.hp, hb = b.hp;
  step(s, [{}, {}]);
  assert.equal(a.hp, ha, 'auf der Farbe sicher'); assert.equal(b.hp, hb - 1, 'daneben brennt es');
  // Zielfeld: nur das eine Feld ist sicher
  d = toPhase(s, 'fire', 'spot');
  assert.ok(safeAt(d, cellCenter(d.target).x, cellCenter(d.target).y));
  assert.ok(!safeAt(d, cellCenter((d.target + 1) % d.cells.length).x, cellCenter((d.target + 1) % d.cells.length).y));
  // Feuerwand: trifft, wer stehen bleibt, nicht aber, wer gerade sprintet; ab Ebene 3 sind es zwei
  d = toPhase(s, 'fire', 'wall');
  assert.equal(d.wall.n, 2);
  const n = wallNormal(d.wall.a), at = d.wall.d0 + (d.max - d.t + 1) * d.wall.v;   // dort steht die Wand im nächsten Tick
  const spot = { x: W / 2 + n.x * (at - (n.x * W / 2 + n.y * 150)), y: 150 + n.y * (at - (n.x * W / 2 + n.y * 150)) };
  Object.assign(a, spot, { invuln: 0, dashT: 0 }); Object.assign(b, spot, { invuln: 0, dashT: 5 });
  ha = a.hp; hb = b.hp;
  step(s, [{}, {}]);
  assert.equal(a.hp, ha - 1, 'Wand trifft'); assert.equal(b.hp, hb, 'im Sprint drüber');
  // bis zum Ende: Tür offen, Münzen und eine Verbesserung liegen da
  for (let i = 0; i < 6000 && !s.room.cleared; i++) step(s, [{}, {}]);
  assert.ok(s.room.cleared);
  assert.equal(s.room.dance.round, DANCE.rounds + 1);
  assert.ok(s.pickups.some(k => k.kind === 'upgrade'));
  assert.ok(s.pickups.filter(k => k.kind === 'coin').length >= DANCE.coins);
});

test('Tanzfläche: Bots kommen durch, der Mitspieler sieht dieselben Runden', () => {
  for (let seed = 1; seed <= 6; seed++) {
    const s = special('dance', seed, { players: 2, floor: 1 + seed });
    let hurt = 0;
    for (let i = 0; i < 4000 && !s.room.cleared && s.status === 'playing'; i++) { step(s, s.players.map(p => botInput(s, p))); hurt += s.events.filter(e => e.t === 'hurt').length; }
    assert.ok(s.room.cleared, 'Seed ' + seed);
    assert.ok(hurt <= 6, `Seed ${seed}: ${hurt} Treffer`);
  }
  const s = special('dance', 2, { players: 2, chars: ['polster', 'flitzi'] }), host = createHost(s), rep = createReplica({ chars: ['polster', 'flitzi'], localPid: 1 });
  host.resync(); host.collect(); rep.apply(host.snapshot());
  for (let i = 0; i < 400; i++) {
    step(s, s.players.map(() => ({})));
    host.collect(); rep.tick({});
    if (i % 3 === 0) rep.apply(host.snapshot());
  }
  rep.apply(host.snapshot());
  const rd = rep.state.room.dance;
  assert.deepEqual([rd.round, rd.kind, rd.phase, rd.cells, rd.target], [s.room.dance.round, s.room.dance.kind, s.room.dance.phase, s.room.dance.cells, s.room.dance.target]);
});

test('Kein Gegner erscheint im Möbel oder in der Wand (sonst bliebe die Tür für immer zu)', () => {
  const inside = (s, e) => { const t = s.room.tiles[tileIndex(e.x, e.y)]; return t === T.WALL || t === T.DOOR || (!ENEMIES[e.kind].flying && (t === T.ROCK || t === T.CRATE)); };
  for (const type of ['double', 'piggy', 'haunt', 'nest', 'brawl']) for (let seed = 1; seed <= 60; seed++) {
    const s = special(type, seed, { chars: ['polster', 'flitzi', 'brummer', 'kraemer'], floor: 1 + seed % 9, diff: 3 });
    for (const e of s.enemies) assert.ok(!inside(s, e), `${type} ${e.kind}, Seed ${seed}`);
  }
});

test('Spuki landet nie in einer Wand, auch nicht nach einem Rückstoß im Sprung', () => {
  const { s, e, p } = lone('haunt', 'spook');
  e.spawnT = 0; e.hp = e.maxHp = 1e6; e.cd = 1;
  for (let i = 0; i < 1500; i++) {
    p.alive = true; p.hp = 4; p.x = TILE * 1.5; p.y = TILE * 8;
    const jumping = e.mode === 'leap';
    if (!jumping) e.x = W - 60;
    if (jumping) { e.kx = -6; e.ky = 0; }
    step(s, [{}]);
    if (jumping && e.mode !== 'leap') { assert.ok(e.x >= TILE + e.r - 1 && e.x <= W - TILE - e.r + 1, 'gelandet bei ' + e.x); e.cd = 1; e.kx = 0; }
  }
});

test('Zwei Spieler greifen im selben Tick zu: Nur einer bekommt die Beute', () => {
  const s = special('combat', 3, { chars: ['polster', 'flitzi'] }), [a, b] = s.players;
  a.x = b.x = 240; a.y = b.y = 200; a.prevInteract = b.prevInteract = false;
  s.pickups = [{ id: s.nextId++, kind: 'upgrade', ref: 'magnet', x: 240, y: 200, vx: 0, vy: 0 }];
  step(s, [{ interact: true }, { interact: true }]);
  assert.equal(a.upgrades.length + b.upgrades.length, 1);
});
