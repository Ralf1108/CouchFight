import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, step, playerStats, findInteractable } from '../src/sim/game.js';
import { removePlayer, rejoinPlayer, addPlayer, atDoor } from '../src/sim/game.js';
import { doorPos } from '../src/sim/level.js';
import { teamStats } from '../src/sim/stats.js';
import { botInput } from '../src/sim/bot.js';
import { ARTIFACTS, T, TILE } from '../src/sim/data.js';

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
  const door = s.room.tiles.indexOf(T.DOOR);
  assert.ok(door > 0);
  s.enemies = [];
  step(s, [{}]);
  assert.ok(s.room.cleared);
  assert.equal(s.room.tiles[door], T.DOOR_OPEN);
  for (let i = 0; i < 600 && s.roomIndex === 0; i++) step(s, [botInput(s, s.players[0])]);
  assert.equal(s.roomIndex, 1);
});

test('Verschlechterung schwächt, Händler kauft sie ab', () => {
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

test('Glasherz: ein Herz weniger, nach dem Verkauf hat es jeder gefüllt zurück', () => {
  const s = createGame({ seed: 5, chars: ['polster', 'knopf', 'flitzi'] }), [p, q, r] = s.players;
  s.enemies = []; s.pickups = [{ id: 999, kind: 'artifact', ref: 'glass', x: p.x, y: p.y, vx: 0, vy: 0 }];
  step(s, [{ interact: true }]);
  assert.deepEqual([p.hp, q.hp, r.hp], [3, 1, 2]); assert.equal(playerStats(p).maxHp, 3);
  p.hp = 1.5; r.alive = false; r.hp = 0;
  s.props.push({ id: 1000, kind: 'merchant', x: p.x, y: p.y });
  step(s, [{}]); step(s, [{ interact: true }]);
  assert.deepEqual([p.hp, q.hp, r.hp], [2.5, 2, 0]); assert.equal(playerStats(p).maxHp, 4);
});

test('erster Raum liefert garantiert Verschlechterung und Schlüssel', () => {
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
});

test('Übungsraum: Gegner stehen weit weg, rühren sich nicht und schießen langsam; danach geht es normal los', () => {
  for (const diff of [0, 3]) for (let seed = 1; seed <= 25; seed++) {
    const s = createGame({ seed, diff }), p = s.players[0], at = s.enemies.map(e => [e.x, e.y]);
    assert.equal(s.enemies.length, diff ? 15 : 5);
    assert.ok(s.enemies.every(e => e.still && Math.hypot(e.x - p.x, e.y - p.y) >= 165));
    let shots = 0, hits = 0;
    for (let i = 0; i < 600; i++) {
      p.invuln = 9;
      s.enemies[0].hp = 99; s.bullets.push({ ...s.bullets[0], id: 5e4 + i, owner: 'p', pid: 0, x: at[0][0] - 2, y: at[0][1], vx: 1, vy: 0, r: 3, dmg: 0.01, life: 2, age: 0, bounce: 0, explode: 0, chain: 0, knock: 5, hit: [], dead: false });
      step(s, [{}]);
      if (s.enemies[0].hp < 99) hits++;
      for (const e of s.events) if (e.t === 'eb') { shots++; assert.ok(e.v <= 0.8); }
    }
    assert.ok(hits > 300, 'Rückstoß geprüft');
    assert.deepEqual(s.enemies.map(e => [e.x, e.y]), at);
    assert.ok(shots >= s.enemies.length && shots <= s.enemies.length * 4, 'Schüsse: ' + shots);
  }
  const s = createGame({ seed: 4 });
  s.enemies = []; step(s, [{}]);
  for (let i = 0; i < 900 && s.roomIndex === 0; i++) step(s, [botInput(s, s.players[0])]);
  assert.ok(s.roomIndex === 1 && s.enemies.every(e => !e.still));
  assert.ok(createGame({ seed: 4, floor: 2 }).enemies.every(e => !e.still));
});

// ---------------------------------------------------------------- Figuren, Waffen, Themen
import { CHARACTERS, WEAPONS, THEMES, ENEMIES } from '../src/sim/data.js';
import { priceFor, sellValue } from '../src/sim/game.js';

test('Figuren starten mit eigenen Werten', () => {
  const s = createGame({ seed: 1, chars: ['polster', 'flitzi', 'brummer', 'kraemer'] });
  const [polster, flitzi, brummer, kraemer] = s.players;
  assert.equal(flitzi.hp, 3);
  assert.equal(brummer.hp, 5);
  assert.equal(brummer.weapon, 'shotgun');
  assert.equal(kraemer.keys, 1);
  assert.ok(playerStats(flitzi).speed > playerStats(polster).speed);
  for (const p of s.players) p.artifacts.push('lead');
  assert.equal(sellValue(s), Math.round(ARTIFACTS.lead.value * 1.25), 'der Krämer verbessert den Preis für alle');
  kraemer.gone = true;
  assert.equal(sellValue(s), ARTIFACTS.lead.value);
});

test('Noanator: Sprint geht 50 % weiter als bei den anderen, gleich lang', () => {
  const dash = char => {
    const s = createGame({ seed: 3, chars: [char] }), p = s.players[0];
    s.enemies = []; s.room.tiles = s.room.tiles.map(t => (t === T.ROCK || t === T.CRATE ? T.FLOOR : t)); p.x = 100; p.y = 136;
    step(s, [{ mx: 1, my: 0, aim: 0, dash: true }]); const x = p.x; let n = 0;
    while (p.dashT > 0) { step(s, [{ aim: 0 }]); n++; }
    return [Math.round((p.x - x) * 10) / 10, n];
  };
  const [a, n] = dash('polster'), [b, m] = dash('noanator');
  assert.equal(a, 45); assert.equal(b, 67.5); assert.equal(n, m);
});

test('Alle Figuren: gültige Ausstattung, Startwerte kommen an, Bots spielen sie ohne Absturz', () => {
  assert.equal(Object.keys(CHARACTERS).length, 18);
  for (const [id, c] of Object.entries(CHARACTERS)) {
    const s = createGame({ seed: 4, chars: [id] }), p = s.players[0];
    assert.ok(WEAPONS[c.weapon] && !WEAPONS[c.weapon].part, id);
    assert.deepEqual([p.char, p.hp, p.weapon, p.coins, p.keys], [id, c.hp, c.weapon, c.coins || 0, c.keys || 0]);
    for (const [k, v] of Object.entries(c.mods)) assert.equal(playerStats(p)[k], v, id + ' ' + k);
    for (let i = 0; i < 900 && s.status === 'playing'; i++) step(s, [botInput(s, p)]);
  }
  assert.equal(createGame({ seed: 4, chars: ['plumeau'] }).players[0].shield, 1);   // schon im ersten Raum geladen
});

test('Verschlechterungen gelten fürs ganze Team, beim Verkauf bekommt jeder den vollen Betrag', () => {
  const s = createGame({ seed: 5, chars: ['polster', 'flitzi', 'brummer'] });
  const [a, b, c] = s.players;
  s.enemies = [];
  s.pickups.push({ id: 998, kind: 'artifact', ref: 'glass', x: a.x, y: a.y, vx: 0, vy: 0 });
  step(s, [{ interact: true }]);
  for (const p of s.players) assert.deepEqual(p.artifacts, ['glass']);
  assert.deepEqual(s.players.map(p => p.hp), [3, 2, 4], 'Glasherz nimmt jedem ein Herz');
  assert.deepEqual(s.stats.players.map(p => p.arts), [1, 0, 0]);
  removePlayer(s, 2);
  s.players.forEach(p => { p.x = 100; p.y = 100; });
  s.props.push({ id: 1000, kind: 'merchant', x: 100, y: 100 });
  step(s, [{}, { interact: true }]);                       // ein anderer verkauft
  for (const p of s.players) assert.deepEqual(p.artifacts, []);
  assert.deepEqual([a.coins, b.coins, c.coins], [45, 45, 0], 'wer gegangen ist, bekommt nichts');
});

test('Lockvogel bringt zwei Gegner mehr, egal wie viele mitspielen', () => {
  const s = createGame({ seed: 5, players: 4 });
  for (const p of s.players) p.artifacts.push('lure');
  assert.equal(teamStats(s).extraEnemies, 2);
});

test('jede Waffe schießt und hat ihre eigene Reichweite', () => {
  const reach = {};
  for (const id of Object.keys(WEAPONS)) {
    const s = createGame({ seed: 2 });
    const p = s.players[0];
    s.enemies = []; s.room.tiles = s.room.tiles.map((t, i) => (t === 2 || t === 3 ? 0 : t));
    p.x = 40; p.y = 136; p.weapon = id;
    step(s, [{ aim: 0, fire: true }]);
    assert.ok(s.bullets.length >= WEAPONS[id].count, id);
    let max = 0;
    for (let i = 0; i < 400 && s.bullets.length; i++) {
      for (const b of s.bullets) max = Math.max(max, b.x - 40);
      step(s, [{ aim: 0 }]);
    }
    assert.equal(s.bullets.length, 0, id + ' Geschosse verschwinden');
    reach[id] = Math.round(max);
  }
  assert.ok(reach.flame < reach.shotgun && reach.shotgun < reach.pistol && reach.pistol < reach.needle, JSON.stringify(reach));
});

test('Nadelwerfer durchschlägt mehrere Gegner', () => {
  const s = createGame({ seed: 4 });
  const p = s.players[0];
  s.room.tiles = s.room.tiles.map(t => (t === 2 || t === 3 ? 0 : t));
  p.x = 60; p.y = 136; p.weapon = 'needle';
  s.enemies = s.enemies.slice(0, 3);
  s.enemies.forEach((e, i) => { e.kind = 'crawler'; e.x = 120 + i * 30; e.y = 136; e.spawnT = 0; e.hp = 99; e.maxHp = 99; });
  step(s, [{ aim: 0, fire: true }]);
  for (let i = 0; i < 40; i++) step(s, [{ aim: 0 }]);
  assert.equal(s.enemies.filter(e => e.hp < 99).length, 3);
});

test('Wucherzins verdoppelt Preise, Wadenkrampf sperrt den Sprint', () => {
  const s = createGame({ seed: 6 });
  const p = s.players[0];
  assert.equal(priceFor(p, { price: 10 }), 10);
  p.artifacts.push('usury', 'cramp');
  assert.equal(priceFor(p, { price: 10 }), 20);
  step(s, [{ mx: 1, dash: true }]);
  assert.equal(p.dashT, 0);
});

test('Ebene 3 ist die Küche mit eigenem Boss; Bot-Läufe dort stürzen nicht ab', () => {
  assert.equal(THEMES[1].boss, 'toaster');
  let bossSeen = false;
  for (let seed = 1; seed <= 12; seed++) {
    const s = createGame({ seed, floor: 3, chars: ['brummer', 'flitzi'] });
    assert.equal(s.room.theme, 'kitchen');
    for (let i = 0; i < 60 * 150 && s.status === 'playing'; i++) {
      step(s, s.players.map(p => botInput(s, p)));
      if (s.enemies.some(e => e.kind === 'toaster')) bossSeen = true;
      for (const e of s.enemies) assert.ok(ENEMIES[e.kind] && Number.isFinite(e.x + e.y));
    }
    JSON.stringify(s);
  }
  assert.ok(bossSeen, 'kein Lauf hat den Küchen-Boss erreicht');
});

test('Tür: weiter geht es erst, wenn alle lebenden Spieler darin stehen', () => {
  const s = createGame({ seed: 5, chars: ['polster', 'flitzi', 'brummer'] });
  s.enemies = []; s.room.left = 0;
  step(s, []);
  assert.equal(s.room.cleared, true);
  const room = s.roomIndex, [a, b, c] = s.players;
  a.y = 4; step(s, []);
  assert.equal(s.roomIndex, room);                       // einer allein reicht nicht
  b.y = 4; step(s, []);
  assert.equal(s.roomIndex, room);
  c.alive = false; c.hp = 0; step(s, []);                // Gefallene müssen nicht hin und kommen mit
  assert.equal(s.roomIndex, room + 1);
  assert.equal(s.players[2].alive, true);
  const solo = createGame({ seed: 5, chars: ['polster'] });
  solo.enemies = []; solo.room.left = 0; step(solo, []);
  solo.players[0].y = 4; step(solo, []);
  assert.equal(solo.roomIndex, 1);                       // allein wie bisher
});

test('Wucherzins: nach dem Verkauf beim Trödler bleibt die Ware dieses Ladens doppelt so teuer', () => {
  const s = createGame({ seed: 6, chars: ['polster', 'flitzi'] });
  s.plan[1] = 'shop'; s.enemies = []; s.room.cleared = true; s.room.left = 0;
  s.players.forEach(q => { q.y = 0; }); step(s, []);
  assert.equal(s.room.type, 'shop');
  const [p, q] = s.players, ware = s.pickups.find(k => k.price), base = ware.price;
  const merchant = s.props.find(k => k.kind === 'merchant');
  for (const x of s.players) x.artifacts.push('usury');
  assert.equal(priceFor(p, ware), base * 2);
  p.x = merchant.x; p.y = merchant.y + 14; p.coins = 0;
  step(s, [{ interact: true }]);
  assert.deepEqual(p.artifacts, []);
  assert.equal(p.coins, 60);
  assert.equal(priceFor(p, ware), base * 2);             // der Aufschlag steckt jetzt im Preis
  assert.equal(priceFor(q, ware), base * 2);
  // ohne Wucherzins ändert der Verkauf nichts an den Preisen
  for (const x of s.players) x.artifacts.push('cramp');
  step(s, [{}]); step(s, [{ interact: true }]);
  assert.equal(priceFor(p, ware), base * 2);
});

test('Laden: Verschlechterungen werden beim Betreten verkauft, der Trödler merkt sich was', () => {
  const s = createGame({ seed: 6, chars: ['polster', 'flitzi'] });
  s.plan[1] = 'shop'; s.enemies = []; s.room.cleared = true; s.room.left = 0;
  for (const x of s.players) { x.artifacts.push('usury', 'cramp'); x.coins = 0; }
  const value = sellValue(s);
  s.players.forEach(q => { q.y = 0; }); step(s, []);
  assert.equal(s.room.type, 'shop');
  assert.ok(value > 0);
  for (const x of s.players) { assert.deepEqual(x.artifacts, []); assert.equal(x.coins, value); }
  assert.deepEqual(s.room.sold, { arts: ['usury', 'cramp'], coins: value });
  const ware = s.pickups.find(k => k.price);
  assert.equal(priceFor(s.players[0], ware), ware.price);   // Wucherzins steckt im Preis
});

test('Truhe: immer Münzen, dazu Waffe, Verbesserung, Münzregen mit Herz oder Motten', () => {
  const seen = {};
  for (let seed = 1; seed <= 60; seed++) {
    const s = createGame({ seed });
    s.enemies = []; s.pickups = [];
    const p = s.players[0];
    s.props.push({ id: s.nextId++, kind: 'chest', x: p.x, y: p.y - 14, open: false });
    p.keys = 1;
    step(s, [{ interact: true }]);
    const e = s.events.find(x => x.t === 'chest');
    assert.ok(e, 'Truhe nicht geöffnet');
    seen[e.result] = (seen[e.result] || 0) + 1;
    const count = k => s.pickups.filter(x => x.kind === k).length;
    assert.ok(count('coin') >= 6, 'Münzen: ' + count('coin'));
    if (e.result === 'weapon') assert.equal(count('weapon'), 1);
    if (e.result === 'upgrade') assert.equal(count('upgrade'), 1);
    if (e.result === 'coins') { assert.ok(count('coin') >= 18); assert.equal(['heart', 'goldheart', 'blueheart'].reduce((n, k) => n + count(k), 0) + s.events.filter(x => x.t === 'pickup' && x.kind !== 'coin').length, 1); }
    if (e.result === 'swarm') { assert.equal(s.enemies.length, 5); assert.ok(count('coin') >= 12); }
  }
  assert.deepEqual(Object.keys(seen).sort(), ['coins', 'swarm', 'upgrade', 'weapon']);
  assert.ok(seen.weapon > seen.swarm);
});

test('Kombo: 10 Gegner in 2 Sekunden machen 5 Sekunden schneller, langsamer gesammelt zählt nicht', async () => {
  const { combo, movePlayer } = await import('../src/sim/game.js');
  const { COMBO } = await import('../src/sim/data.js');
  const s = createGame({ seed: 3, players: 1 }), p = s.players[0];
  for (let i = 0; i < COMBO.kills; i++) { s.tick += 20; combo(s, p); }   // 20 Ticks Abstand: zu langsam für alle zehn
  assert.equal(p.rush, 0);
  s.events = []; s.tick += 600;                                  // lange Pause: die alten Kills verfallen
  for (let i = 0; i < COMBO.kills; i++) { s.tick += 10; combo(s, p); }
  assert.equal(p.rush, COMBO.time);
  assert.equal(s.events.filter(e => e.t === 'combo').length, 1);
  assert.deepEqual(p.combo, []);                                 // danach zählt es von vorn
  const speed = rush => {
    const g = createGame({ seed: 3, players: 1 }), q = g.players[0];
    q.rush = rush; q.vx = q.vy = 0;
    movePlayer(g, q, { mx: 1, my: 0 });
    return q.vx;
  };
  assert.ok(Math.abs(speed(10) / speed(0) - COMBO.speed) < 1e-9);
});

test('Münzsorten: Kupfer, Silber, Gold, Rubin je zwei Ebenen zählen 1 bis 4', async () => {
  const { coinOf } = await import('../src/sim/data.js');
  assert.deepEqual([1, 2, 3, 4, 5, 6, 7, 8].map(f => coinOf(f).value), [1, 1, 2, 2, 3, 3, 4, 4]);
  for (const [floor, want] of [[1, 1], [3, 2], [6, 3], [8, 4]]) {
    const s = createGame({ seed: 3, players: 1 }), p = s.players[0];
    s.floor = floor; s.enemies = []; s.pickups = [{ id: s.nextId++, kind: 'coin', x: p.x, y: p.y, vx: 0, vy: 0 }];
    const before = p.coins;
    step(s, [{ mx: 0, my: 0, aim: 0, fire: false, dash: false, interact: false }]);
    assert.equal(p.coins - before, want, 'Ebene ' + floor);
  }
});

test('Münzen gehören allen, die leben: Wer eine aufhebt, bringt sie jedem lebenden Spieler, Ausgeknockte gehen leer aus', () => {
  const s = createGame({ seed: 3, players: 3 }), [a, b, c] = s.players;
  s.enemies = []; b.x = a.x + 120; c.x = a.x - 120; c.alive = false;
  s.pickups = [{ id: s.nextId++, kind: 'coin', x: a.x, y: a.y, vx: 0, vy: 0 }];
  const before = s.players.map(p => p.coins), idle = { mx: 0, my: 0, aim: 0, fire: false, dash: false, interact: false };
  step(s, [idle, idle, idle]);
  assert.deepEqual(s.players.map((p, i) => p.coins - before[i]), [1, 1, 0]);
  assert.equal(s.pickups.filter(k => k.kind === 'coin').length, 0, 'die Münze ist einmal weg, nicht dreimal da');
  assert.deepEqual(s.stats.players.map(q => q.coins), [1, 0, 0], 'die Statistik zählt sie dem, der sie aufgehoben hat');
});

test('Zweitlauf gibt es höchstens zweimal: aus einem Geschoss werden höchstens drei', async () => {
  const { maxedUpgrade } = await import('../src/sim/stats.js');
  const { weaponStats } = await import('../src/sim/stats.js');
  const s = createGame({ seed: 3, players: 1 }), p = s.players[0];
  p.upgrades = ['extra'];
  assert.equal(maxedUpgrade(p, 'extra'), false);
  p.upgrades = ['extra', 'extra'];
  assert.equal(maxedUpgrade(p, 'extra'), true);
  assert.equal(weaponStats(p, 'pistol').count, 3);
});

test('Countdown am Raumanfang: Gegner warten, Spieler stehen still und schießen nicht; Mitspieler zählen mit', async () => {
  const { COUNTDOWN } = await import('../src/sim/data.js');
  const { createHost } = await import('../src/net/host.js');
  const { createReplica } = await import('../src/net/replica.js');
  const s = createGame({ seed: 3, chars: ['polster', 'flitzi'], countdown: true });
  const total = COUNTDOWN.step * COUNTDOWN.from;
  assert.equal(s.room.count, total);
  assert.deepEqual(s.events.filter(e => e.t === 'count').map(e => e.n), [COUNTDOWN.from]);
  const host = createHost(s), rep = createReplica({ chars: ['polster', 'flitzi'], localPid: 1 });
  rep.apply(host.snapshot());
  const foes = JSON.stringify(s.enemies.map(e => [e.x, e.y, e.hp])), x0 = s.players[0].x, ns = [];
  for (let i = 0; i < total - 1; i++) {
    step(s, [{ mx: 1, my: 0, aim: 0, fire: true, dash: true }, {}]);
    ns.push(...s.events.filter(e => e.t === 'count').map(e => e.n));
    host.collect(); rep.apply(host.snapshot()); rep.tick({});
  }
  assert.equal(JSON.stringify(s.enemies.map(e => [e.x, e.y, e.hp])), foes, 'Gegner stehen still');
  assert.equal(s.players[0].x, x0, 'Spieler steht still');
  assert.equal(s.bullets.length, 0, 'kein Schuss');
  assert.ok(Math.abs(rep.state.room.count - s.room.count) <= 2, 'Kopie zählt mit');
  step(s, [{}, {}]);
  assert.equal(s.room.count, 0);
  assert.deepEqual([...ns, ...s.events.filter(e => e.t === 'count').map(e => e.n)], [1, 0]);
  step(s, [{ mx: 0, my: 0, aim: 0, fire: true }, {}]);
  assert.ok(s.bullets.length > 0, 'danach wird geschossen');
  const plain = createGame({ seed: 3 });
  assert.ok(!plain.room.count, 'ohne Option kein Countdown');
});

test('Wieder einsteigen: wer rausfliegt und zurückkommt, hat alles wieder, ein Neuer fängt frisch an', () => {
  const s = createGame({ seed: 5, chars: ['polster', 'flitzi', 'brummer'] });
  const p = s.players[1];
  Object.assign(p, { weapon: 'rocket', coins: 77, keys: 2, kills: 13, hp: 2, upgrades: ['extra', 'ram'] });
  removePlayer(s, 1);
  assert.equal(p.gone, true);
  s.players[0].artifacts.push('usury'); s.players[2].artifacts.push('usury');   // das Team hat inzwischen etwas Neues
  const back = rejoinPlayer(s, 1, false);
  assert.equal(back, p);
  assert.equal(p.gone, false); assert.equal(p.alive, false); assert.equal(p.joining, true);
  assert.deepEqual([p.weapon, p.coins, p.keys, p.kills, p.upgrades], ['rocket', 77, 2, 13, ['extra', 'ram']]);
  assert.deepEqual(p.artifacts, ['usury']);
  for (const e of s.enemies) e.dead = true;
  s.enemies = [];
  for (let i = 0; i < 2000 && s.roomIndex === 0; i++) step(s, s.players.map(q => (q.alive ? botInput(s, q) : {})));
  assert.ok(s.roomIndex > 0 && p.alive, 'im nächsten Raum wieder dabei');
  assert.equal(p.hp, 2, 'mit den Herzen von vorher');
  assert.equal(rejoinPlayer(s, 1), null, 'wer da ist, steigt nicht noch einmal ein');
  removePlayer(s, 2);
  const fresh = addPlayer(s, 'brummer', 2, true);
  assert.equal(fresh.kills, 0); assert.deepEqual(fresh.upgrades, []);
});

test('Tür: Wer knapp davor oder daneben steht, zählt mit; wer weit weg steht, nicht', () => {
  const s = createGame({ seed: 3, chars: ['polster', 'flitzi', 'brummer', 'knopf'] });
  s.enemies = []; s.room.cleared = true; s.room.left = 0;
  const d = doorPos(s.room.tiles);
  assert.equal(d.side, false);
  // vier Spieler nebeneinander vor der Öffnung, keiner steht in der Wand selbst
  s.players.forEach((p, i) => { p.x = d.x - 24 + i * 16; p.y = TILE * 2; p.invuln = 99; });
  for (const p of s.players) assert.ok(atDoor(s, p), `Spieler ${p.id} bei x ${p.x} zählt nicht`);
  s.players[3].y = TILE * 5;                             // einer hängt hinterher
  assert.equal(atDoor(s, s.players[3]), false);
  s.players[3].y = TILE * 2; s.players[3].x = d.x + TILE * 4;   // oder steht weit seitlich
  assert.equal(atDoor(s, s.players[3]), false);
  s.players[3].x = d.x;
  const i = s.roomIndex; step(s, []);
  assert.notEqual(s.roomIndex, i, 'alle vier stehen an der Tür, es geht weiter');
});
