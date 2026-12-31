// Möbel mit Wirkung: Wirkung, Nachladen und Abgleich mit den Mitspielern
import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, step, spawnEnemy, findInteractable } from '../src/sim/game.js';
import { botInput } from '../src/sim/bot.js';
import { gearSpot, gearReady, gearPress } from '../src/sim/gear.js';
import { GEAR, GEAR_WAIT, FURNITURE, THEMES, T, COLS, TILE } from '../src/sim/data.js';
import { createHost, packState, unpackState } from '../src/net/host.js';
import { createReplica } from '../src/net/replica.js';

// Leerer Raum mit einem Möbel in der Mitte, Spieler 0 steht davor, ein zäher Gegner daneben
function scene(kind, { floor = 1 } = {}) {
  const s = createGame({ seed: 3, chars: ['polster', 'flitzi'], floor }), [w, h] = FURNITURE[kind];
  s.room.tiles = s.room.tiles.map(t => (t === T.ROCK || t === T.CRATE ? T.FLOOR : t));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) s.room.tiles[(6 + y) * COLS + 14 + x] = T.ROCK;
  s.room.furni = [[kind, 14, 6]]; s.room.gear = {}; s.room.guaranteed = []; s.enemies = []; s.props = []; s.pickups = [];
  const g = gearSpot(s.room, 0), p = s.players[0];
  p.x = g.x; p.y = g.y + g.h / 2 + 8; p.invuln = 99999; s.players[1].x = g.x + 30; s.players[1].y = p.y; s.players[1].invuln = 0;
  const e = spawnEnemy(s, 'splitter', g.x - 28, p.y + 12, { hp: 500, maxHp: 500, spawnT: 0 });
  return { s, p, g, e };
}
// Drücken, wo man kramt; sonst fehlt nur noch der letzte Tick vom Danebenstehen
const use = s => {
  const p = s.players[0], press = gearPress(s.room.furni[0][0]);
  if (!press) { p.standI = 0; p.standT = GEAR_WAIT - 1; }
  step(s, [{ interact: press }]); step(s, []);
};

test('Möbel: bereit, benutzen, nachladen', () => {
  const { s, p } = scene('toilet');
  assert.equal(findInteractable(s, p), null);              // hier gibt es nichts zu drücken
  step(s, [{ interact: true }]); assert.ok(gearReady(s.room, 0), 'Drücken löst nichts aus');
  for (let i = 2; i < GEAR_WAIT; i++) step(s, []);
  assert.ok(gearReady(s.room, 0), 'noch keine Sekunde');
  p.x += 80; step(s, []); p.x -= 80; step(s, []);          // weggegangen: zählt von vorn
  assert.ok(gearReady(s.room, 0)); assert.equal(p.standT, 1);
  for (let i = 1; i < GEAR_WAIT; i++) step(s, []);
  assert.equal(s.room.gear[0].t > 0, true);
  step(s, []); assert.equal(p.standI, -1);                 // lädt nach
  for (let i = 0; i < GEAR.toilet.cd - 1; i++) { s.players.forEach(q => { q.hp = 4; }); step(s, []); }
  assert.ok(gearReady(s.room, 0));
});

test('Sofas und Kisten: nur mit „Benutzen“, Beute geht vor', () => {
  for (const kind of ['sofa', 'loveseat', 'toybox', 'trunk', 'seachest']) assert.ok(gearPress(kind), kind);
  const { s, p } = scene('sofa');
  for (let i = 0; i < GEAR_WAIT * 2; i++) step(s, []);
  assert.ok(gearReady(s.room, 0), 'geht nicht von selbst an');
  s.pickups.push({ id: 999, kind: 'weapon', ref: 'rocket', x: p.x, y: p.y, vx: 0, vy: 0 });
  p.x = gearSpot(s.room, 0).x; p.y = gearSpot(s.room, 0).y + 16; s.pickups[0].x = p.x; s.pickups[0].y = p.y;
  assert.equal(findInteractable(s, p).type, 'pickup');     // Beute geht vor
  s.pickups[0].x = p.x + 14;                               // Waffe daneben statt darunter: das Möbel ist dran
  assert.equal(findInteractable(s, p).type, 'gear');
});

test('Waffe am Boden: nur wer darauf steht, tauscht – und die alte landet außer Reichweite', () => {
  const { s, p } = scene('toilet');
  s.room.furni = []; s.room.gear = {};
  p.x = 200; p.y = 150; p.aim = 0;
  const old = p.weapon;
  s.pickups.push({ id: 999, kind: 'weapon', ref: 'rocket', x: p.x + 16, y: p.y, vx: 0, vy: 0 });
  assert.equal(findInteractable(s, p), null);              // daneben: kein Angebot
  step(s, [{ mx: 0, my: 0, aim: 0, interact: true }]);
  assert.equal(p.weapon, old);
  step(s, [{ mx: 0, my: 0, aim: 0 }]);
  s.pickups[0].x = p.x + 4;                                // darauf
  assert.equal(findInteractable(s, p).ref.ref, 'rocket');
  step(s, [{ mx: 0, my: 0, aim: 0, interact: true }]);
  assert.equal(p.weapon, 'rocket');
  const dropped = s.pickups.find(k => k.kind === 'weapon' && !k.dead);
  assert.equal(dropped.ref, old);
  assert.equal(findInteractable(s, p), null);              // die alte liegt hinter dem Spieler
  step(s, [{ mx: 0, my: 0, aim: 0 }]);
  step(s, [{ mx: 0, my: 0, aim: 0, interact: true }]);     // noch einmal drücken tauscht nicht zurück
  assert.equal(p.weapon, 'rocket');
});

test('Möbel: jedes hat die beschriebene Wirkung und verletzt nie einen Mitspieler', () => {
  for (const kind of Object.keys(GEAR)) {
    const { s, p, g, e } = scene(kind), def = GEAR[kind];
    if (def.heal) p.hp = 2;
    const hp = p.hp, x0 = e.x;
    use(s);
    if (kind === 'tv' || kind === 'fridge') assert.ok(e.slowT > 200, kind);
    for (let i = 0; i < 130; i++) {
      s.players[1].x = g.x + 30; s.players[1].y = p.y + 4;
      if (Math.hypot(e.x - s.players[1].x, e.y - s.players[1].y) < 24) e.x = x0;
      if (def.boost && i === 60) assert.ok(p.boost > 0);
      step(s, []);
    }
    assert.equal(s.players[1].hp, 3, `${kind} verletzt Mitspieler`);
    if (def.dmg) assert.ok(e.hp < 500, `${kind} trifft nicht`);
    if (def.heal) { assert.equal(p.hp, hp + 1, kind); assert.ok(!gearReady(s.room, 0)); }
    if (def.once === 'piece') assert.ok(s.pickups.length + p.coins + s.players[1].coins >= 3, kind);
  }
});

test('Möbel: Heilen kostet nichts bei vollen Herzen und geht nur einmal je Raum', () => {
  const { s, p } = scene('tub');
  s.room.furni.push(['tub', 5, 12]);
  use(s);
  assert.ok(gearReady(s.room, 0), 'bei vollen Herzen nicht verbraucht');
  p.hp = 1; use(s);
  assert.equal(p.hp, 2);
  assert.ok(!gearReady(s.room, 0) && !gearReady(s.room, 1));
});

test('Möbel: Werkbank verdoppelt die Schussfolge, Dampf löst Kugeln auf, Fass platzt am Ende', () => {
  const shots = boost => { const { s, p } = scene('bench'); if (boost) use(s); else s.room.furni = []; const n = s.stats.players[0].shots; for (let i = 0; i < 240; i++) step(s, [{ fire: true, aim: 0 }]); return s.stats.players[0].shots - n; };
  assert.ok(Math.abs(shots(true) / shots(false) - 2) < 0.2);
  const { s, g } = scene('shower'); s.enemies[0].x = 400; use(s);
  s.bullets.push({ id: 7, owner: 'e', x: g.x + 40, y: g.y + 10, vx: 0, vy: 0, r: 3, dmg: 1, life: 100, age: 0, bounce: 0, explode: 0, dead: false },
    { id: 8, owner: 'e', x: g.x + 90, y: g.y + 10, vx: 0, vy: 0, r: 3, dmg: 1, life: 100, age: 0, bounce: 0, explode: 0, dead: false });
  step(s, []);
  assert.deepEqual(s.bullets.map(b => b.id), [8]);
  const b = scene('barrel'); use(b.s); let at = 0;
  for (let i = 1; i < 120 && !at; i++) { step(b.s, []); if (b.s.events.some(e => e.t === 'explode')) at = i; }
  assert.ok(at > 60 && at < 80, 'Fass platzt nach ' + at);
});

test('Möbel: typische Geräte stehen in jedem Thema, Mitspieler und neuer Host sehen denselben Stand', () => {
  for (const t of THEMES) assert.ok([...t.wall.slice(0, 2)].some(k => GEAR[k]), t.id);
  const { s } = scene('stove', { floor: 3 }), host = createHost(s), rep = createReplica({ chars: ['polster', 'flitzi'], localPid: 1 });
  host.resync(); rep.apply(host.snapshot());
  const run = n => { for (let i = 0; i < n; i++) { step(s, [{ interact: i === 3 }]); host.collect(); rep.apply(host.snapshot()); rep.tick({}); } };
  run(80);
  assert.ok(rep.state.room.gear[0].t > 0 && Math.abs(rep.state.room.gear[0].t - s.room.gear[0].t) <= 2);
  const next = unpackState(packState(s));
  assert.deepEqual(next.room.gear, s.room.gear);
  const late = createReplica({ chars: ['polster', 'flitzi'], localPid: 1 });   // neu dazugekommen: Stand kommt mit dem Raum
  host.resync(); late.apply(host.snapshot());
  assert.equal(late.state.room.gear[0].cd, s.room.gear[0].cd);
});

test('Möbel: der Bot benutzt sie im Kampf, jedes Thema', () => {
  const seen = new Set();
  for (let seed = 1; seed <= 60; seed++) {
    const s = createGame({ seed, floor: 1 + seed % 8, chars: ['polster', 'brummer'] });
    for (let i = 0; i < 1500 && s.status === 'playing'; i++) { for (const p of s.players) p.hp = 3; step(s, s.players.map(p => botInput(s, p))); for (const e of s.events) if (e.t === 'use') seen.add(e.kind); }
  }
  assert.ok(seen.size >= 6, [...seen].join());
});

test('Möbel der neuen Themen wirken wie ihr Vorbild', () => {
  const grill = scene('grill'); use(grill.s);
  for (let i = 0; i < 30; i++) step(grill.s, []);
  assert.ok(grill.e.hp < 500 && grill.e.burnT > 0, 'Grill brennt nicht');
  const drum = scene('drum'); use(drum.s);
  assert.ok(drum.e.slowT > 200, 'Trommel bremst nicht');
  const fan = scene('fan'), x0 = fan.e.x; use(fan.s);
  for (let i = 0; i < 20; i++) step(fan.s, []);
  assert.ok(fan.e.x < x0 - 10, 'Ventilator schiebt nicht');
  const can = scene('canister'); use(can.s); let at = 0;
  for (let i = 1; i < 120 && !at; i++) { step(can.s, []); if (can.s.events.some(e => e.t === 'explode')) at = i; }
  assert.ok(at > 60 && at < 80, 'Kanister platzt nach ' + at);
  const bunk = scene('bunk'); bunk.p.hp = 2; use(bunk.s);
  assert.equal(bunk.p.hp, 3);
  const trunk = scene('trunk'); use(trunk.s);
  assert.ok(trunk.p.coins + trunk.s.players[1].coins + trunk.s.pickups.filter(k => k.kind === 'coin').length > 0, 'Koffer gibt keine Münzen');
});
